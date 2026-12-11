// MIT — Sandbox (free mode): user-chosen flight condition, input scenario and controller, with guard rails.
// Everything is computed by the same engine as the lessons; all numbers are UNVALIDATED vs MATLAB/Simulink.
import type { Lab, LinPoint, LatPoint } from '../core/lab';
import { LESSON_CONDITION } from '../core/lab';
import type { Mode, LatMode } from '../core/linear';
import { lqr, brysonWeights, eigs, LON_XMAX, LON_UMAX, LAT_XMAX, LAT_UMAX } from '../core/ctl';
import { ACT } from '../core/actuators';
import type { SurfaceCmd, LatRun } from '../core/lat';
import { FT } from '../core/units';
import { LESSONS, lonFromLat, staticLat, type StepCtx, type StepData, type Pole } from './lessons';

export type SbInput = 'de' | 'da' | 'dr' | 'thr' | 'gust';
export type SbKind = 'step' | 'doublet' | 'pulse';
export type SbCtl = 'ol' | 'sas' | 'lqr';
export interface SbState { V: number; hFt: number; cg: number; input: SbInput; kind: SbKind; amp: number; width: number; ctl: SbCtl; T: number; lag: boolean }
export const SB_DEFAULT: SbState = { V: 45, hFt: 800, cg: 21.99, input: 'de', kind: 'doublet', amp: 1, width: 0.5, ctl: 'ol', T: 20, lag: false };
/** Input bounds of the sandbox (project choices, not NASA limits — except where noted in the UI). */
export const SB_BOUNDS = {
  V: [20, 80], hFt: [0, 10000], cg: [15, 35], width: [0.1, 10], T: [5, 120],
  amp: { de: 40, da: 30, dr: 40, thr: 50, gust: 5 } // commands may exceed the servo limits on purpose (saturation is shown) as Record<SbInput, number>,
} as const;
const UNITS: Record<SbInput, string> = { de: '°', da: '°', dr: '°', thr: '%', gust: 'm/s' };
export const sbUnit = (i: SbInput) => UNITS[i];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (s: string | null, d: number) => { const v = s === null || s === '' ? NaN : Number(s); return Number.isFinite(v) ? v : d; };
export function decodeSb(q: URLSearchParams): SbState {
  const D = SB_DEFAULT, B = SB_BOUNDS;
  const input = (['de', 'da', 'dr', 'thr', 'gust'] as const).find((k) => k === q.get('in')) ?? D.input;
  const kind = (['step', 'doublet', 'pulse'] as const).find((k) => k === q.get('k')) ?? D.kind;
  const ctl = (['ol', 'sas', 'lqr'] as const).find((k) => k === q.get('c')) ?? D.ctl;
  return {
    V: clamp(num(q.get('V'), D.V), B.V[0], B.V[1]), hFt: clamp(num(q.get('h'), D.hFt), B.hFt[0], B.hFt[1]), cg: clamp(num(q.get('cg'), D.cg), B.cg[0], B.cg[1]),
    input, kind, amp: clamp(num(q.get('a'), D.amp), -B.amp[input], B.amp[input]), width: clamp(num(q.get('w'), D.width), B.width[0], B.width[1]),
    ctl, T: clamp(num(q.get('T'), D.T), B.T[0], B.T[1]), lag: q.get('lag') === '1',
  };
}
export function encodeSb(s: SbState): string {
  return `V=${+s.V.toFixed(2)}&h=${+s.hFt.toFixed(0)}&cg=${+s.cg.toFixed(2)}&in=${s.input}&k=${s.kind}&a=${+s.amp.toFixed(3)}&w=${+s.width.toFixed(2)}&c=${s.ctl}&T=${+s.T.toFixed(0)}&lag=${+s.lag}`;
}

export interface SbResult {
  ok: boolean; errors: string[]; warnings: string[]; state: SbState;
  trim?: { alphaDeg: number; thetaDeg: number; phiDeg: number; de: number; thr: number; da: number; dr: number; residual: number };
  lonModes: Mode[]; latModes: LatMode[]; ol: Pole[]; cl?: Pole[]; ctlNote: string; limitPct?: { de: number; da: number; dr: number };
}

const TABLE = { alpha: [-5, 85], beta: [-45, 45], elev: [-30, 20], ail: [-30, 30] }; // NASA aero table breakpoint ranges (manifest)

/** Guard rails on a trim point. Errors refuse the point; warnings are shown but the run proceeds. */
export function checkTrim(p: LinPoint, sb: SbState): { errors: string[]; warnings: string[] } {
  const t = p.trim, e: string[] = [], w: string[] = [];
  const vals = [t.alphaDeg, t.de, t.thr, t.da ?? 0, t.dr ?? 0, t.residual];
  if (vals.some((v) => !Number.isFinite(v))) e.push('trim failed (non-finite result)');
  else {
    if (!t.converged) e.push(`trim did not converge (residual ${t.residual.toExponential(1)})`);
    if (t.thr < ACT.throttle.lo || t.thr > ACT.throttle.hi) e.push(`trim needs throttle ${t.thr.toFixed(1)} % (outside 0–100 %)`);
    if (Math.abs(t.de) > ACT.elevator.hi) e.push(`trim needs elevator ${t.de.toFixed(1)}° (outside ±30°)`);
    if (Math.abs(t.da ?? 0) > ACT.aileron.hi) e.push(`trim needs aileron ${(t.da ?? 0).toFixed(1)}° (outside ±20°, NASA servo)`);
    if (Math.abs(t.dr ?? 0) > ACT.rudder.hi) e.push(`trim needs rudder ${(t.dr ?? 0).toFixed(1)}° (outside ±30°, NASA servo)`);
    if (t.alphaDeg < TABLE.alpha[0] || t.alphaDeg > TABLE.alpha[1]) e.push(`trim α ${t.alphaDeg.toFixed(1)}° outside the NASA table range (−5…85°)`);
    if (t.de > TABLE.elev[1] || t.de < TABLE.elev[0]) w.push(`trim elevator ${t.de.toFixed(1)}° outside the elevator table (−30…+20°): extrapolated`);
    if (t.alphaDeg > 10) w.push(`trim α = ${t.alphaDeg.toFixed(1)}° > 10°: nonlinear aerodynamics (stall region); linear model, SAS and LQR designs are not trustworthy`);
    else if (t.alphaDeg > 8) w.push(`trim α = ${t.alphaDeg.toFixed(1)}° > 8°: beyond the lessons’ linear-validity range`);
  }
  if (sb.hFt > 3000) w.push('altitude > 3000 ft: outside the band used in the lessons (800 ft); thrust pressure-ratio scaling unverified there');
  if (sb.cg > 31) w.push(`CG ${sb.cg.toFixed(1)} % MAC is aft of the lessons’ CG range (≤ 31 %)`);
  return { errors: e, warnings: w };
}

function cmd(sb: SbState): Partial<LatRun> {
  const t0 = 1;
  if (sb.input === 'gust') return { gust: { ampMps: sb.amp, lengthM: sb.V * sb.width, t0 } };
  const c: SurfaceCmd = { kind: sb.kind === 'step' ? 'hold' : sb.kind, ampDeg: sb.amp, widthS: sb.width, t0 };
  return { de: { elevator: c }, da: { aileron: c }, dr: { rudder: c }, thr: { throttle: c } }[sb.input];
}

export function sandboxCompute(lab: Lab, sb: SbState): StepData {
  const cond = { V0: sb.V, cgPctMac: sb.cg, hM: sb.hFt * FT };
  let p: LinPoint | null = null, errs: string[] = [], warns: string[] = [];
  try { p = lab.point(cond); ({ errors: errs, warnings: warns } = checkTrim(p, sb)); } catch (x) { errs = [`trim failed: ${(x as Error).message}`]; }
  const res: SbResult = { ok: false, errors: errs, warnings: warns, state: sb, lonModes: [], latModes: [], ol: [], ctlNote: '' };
  if (!p || errs.length) {
    // refuse: show the default lesson point, frozen, with the reasons
    const lp0 = lab.point(LESSON_CONDITION), la0 = lab.latPoint(LESSON_CONDITION), tr = staticLat(lab, la0);
    return { point: lp0, poles: lp0.modes, playback: lonFromLat(lp0, tr, 'no run — condition refused'), lat: { point: la0, trace: tr, label: 'trim (static)', camHint: 'side' }, sandbox: res };
  }
  const la: LatPoint = lab.latPoint(cond);
  const t = p.trim;
  res.trim = { alphaDeg: t.alphaDeg, thetaDeg: t.thetaDeg, phiDeg: t.phiDeg ?? 0, de: t.de, thr: t.thr, da: t.da ?? 0, dr: t.dr ?? 0, residual: t.residual };
  res.lonModes = p.modes; res.latModes = la.modes;
  res.ol = [...eigs(p.A), ...eigs(la.A)];
  const unstable = res.ol.filter((q) => q.re > 1e-6);
  if (unstable.length) warns.push(`open loop unstable: ${unstable.map((q) => `λ = ${q.re.toFixed(3)}${Math.abs(q.im) > 1e-9 ? ` ± ${Math.abs(q.im).toFixed(3)}j` : ''}`).join(', ')}`);
  let run: Partial<LatRun> = { ...cmd(sb), servoLag: sb.lag };
  if (sb.ctl === 'sas') {
    if (p.modes.length < 2 || p.modes[0].name !== 'SP') { warns.push('SAS needs a complex short-period pair at this condition — running open loop'); res.ctlNote = 'open loop (SAS not designable)'; }
    else { const s = lab.sas(p); run.lonFeedback = { K: s.K }; res.cl = [...eigs(s.Acl), ...eigs(la.A)]; res.ctlNote = 'pitch SAS (Ackermann, ζ_SP 0.7, lesson 5); lateral open loop'; }
  } else if (sb.ctl === 'lqr') {
    const w0 = [0, 0, 0, 0, 0];
    const L1 = brysonWeights(LON_XMAX, LON_UMAX, w0), L2 = brysonWeights(LAT_XMAX, LAT_UMAX, w0);
    const dl = lqr(p.A, p.B.map((b) => [b]), L1.Q, L1.R), dt = lqr(la.A, la.B, L2.Q, L2.R);
    run.lonFeedback = { K: dl.K[0] }; run.feedback = { K: dt.K };
    res.cl = [...dl.poles, ...dt.poles]; res.ctlNote = 'LQR, Bryson weights of lessons 9–10 (lon + lat)';
  } else res.ctlNote = 'open loop';
  const tr = lab.latRun(la, { duration: sb.T, ...run });
  // run-time guard rails
  let aMax = -1e9, aMin = 1e9, bMax = 0;
  for (let i = 0; i < tr.t.length; i++) { aMax = Math.max(aMax, tr.alpha[i]); aMin = Math.min(aMin, tr.alpha[i]); bMax = Math.max(bMax, Math.abs(tr.beta[i])); }
  if (!Number.isFinite(aMax)) res.errors.push('run diverged (non-finite state)');
  if (aMax > TABLE.alpha[1] || aMin < TABLE.alpha[0] || bMax > TABLE.beta[1]) warns.push(`run leaves the NASA table range (α ${aMin.toFixed(1)}…${aMax.toFixed(1)}°, |β| ≤ ${bMax.toFixed(1)}°): extrapolated — results not meaningful`);
  else if (aMax > 10) warns.push(`α reaches ${aMax.toFixed(1)}° during the run (> 10°, nonlinear region)`);
  const pct = (m: Uint8Array) => (100 * m.reduce((s, v) => s + v, 0)) / m.length;
  res.limitPct = { de: pct(tr.satE), da: pct(tr.satA), dr: pct(tr.satR) };
  res.ok = res.errors.length === 0;
  const label = `nonlinear 6-DOF · ${res.ctlNote}`;
  return { point: p, poles: p.modes, playback: lonFromLat(p, tr, label), lat: { point: la, trace: tr, label, camHint: 'side' }, sandbox: res };
}

export const SANDBOX_N = 12;
LESSONS.push({
  n: SANDBOX_N, title: 'Sandbox (free mode)', promise: 'Pick the condition, the input and the controller; guard rails included.', minutes: 'open-ended',
  steps: [{ title: 'Sandbox', text: 'Free mode: all six degrees of freedom, NASA servo limits on every surface. Nothing here is a lesson claim — check the warnings.', compute: (c: StepCtx) => sandboxCompute(c.lab, c.sb ?? SB_DEFAULT) }],
});
