// MIT — lateral-directional runs: full 6-DOF nonlinear simulation (no frozen states) from a full trim.
import { NX, airState, type Eom } from './eom';
import type { FullTrimResult } from './trim';
import { DT, gustUp, type Gust } from './sim';
import { ACT, servoStep } from './actuators';
import { D2R, R2D } from './units';

/** Surface command in degrees added to the trim value. */
/** 'step' = finite step of length widthS (lesson 8); 'hold' = step held to the end of the run. */
export interface SurfaceCmd { kind: 'none' | 'pulse' | 'doublet' | 'step' | 'hold'; ampDeg: number; widthS: number; t0: number }
export function surfaceDeg(c: SurfaceCmd | undefined, t: number): number {
  if (!c || c.kind === 'none') return 0;
  const s = t - c.t0;
  if (s < 0) return 0;
  if (c.kind === 'hold') return c.ampDeg;
  if (c.kind === 'step') return s < c.widthS ? c.ampDeg : 0;
  if (c.kind === 'pulse') return s < c.widthS ? c.ampDeg : 0;
  return s < c.widthS ? c.ampDeg : s < 2 * c.widthS ? -c.ampDeg : 0; // doublet
}

export interface LatRun {
  trim: FullTrimResult; duration: number;
  aileron?: SurfaceCmd; rudder?: SurfaceCmd; elevator?: SurfaceCmd;
  throttle?: SurfaceCmd; // percentage points added to trim throttle (clamped 0–100 %)
  gust?: Gust; // 1−cos vertical gust (positive up), air-relative
  x0Delta?: { betaRad?: number; p?: number; r?: number; phiRad?: number };
  sampleEvery?: number;
  /** state feedback [δa, δr] = trim + cmd − K·[β, p, r, φ−φ_trim] (rad, rad/s → rad); β from body velocity */
  feedback?: { K: number[][] };
  /** longitudinal state feedback δe = trim + cmd − K·[ΔV, Δα, q, Δθ] (inertial V, α) */
  lonFeedback?: { K: number[] };
  servoLag?: boolean; // NASA 5 Hz first-order servos (position and 300 °/s rate limits always on)
}
export interface LatTrace {
  t: Float64Array; beta: Float64Array; p: Float64Array; r: Float64Array; phi: Float64Array; psi: Float64Array; // deg, deg/s
  V: Float64Array; alpha: Float64Array; q: Float64Array; theta: Float64Array; da: Float64Array; dr: Float64Array; de: Float64Array;
  h: Float64Array; xN: Float64Array; yE: Float64Array; vb: Float64Array; ub: Float64Array; wb: Float64Array;
  thr: Float64Array; wg: Float64Array;
  satE: Uint8Array; satA: Uint8Array; satR: Uint8Array; // 1 = surface at its position or rate limit (NASA servo limits)
}

/** Full 6-DOF nonlinear run (nothing frozen) with NASA servo limits on every surface. */
export function simulateLateral(eom: Eom, run: LatRun): LatTrace {
  const tr = run.trim, x = Float64Array.from(tr.x);
  const d = run.x0Delta ?? {};
  if (d.betaRad) { const V = Math.hypot(x[0], x[1], x[2]); const a = tr.alphaDeg * D2R; x[0] = V * Math.cos(a) * Math.cos(d.betaRad); x[1] = V * Math.sin(d.betaRad); x[2] = V * Math.sin(a) * Math.cos(d.betaRad); }
  if (d.p) x[3] += d.p; if (d.r) x[5] += d.r; if (d.phiRad) x[6] += d.phiRad;
  const steps = Math.round(run.duration / DT), every = run.sampleEvery ?? 2, n = Math.floor(steps / every) + 1;
  const F = () => new Float64Array(n), U = () => new Uint8Array(n);
  const out: LatTrace = { t: F(), beta: F(), p: F(), r: F(), phi: F(), psi: F(), V: F(), alpha: F(), q: F(), theta: F(), da: F(), dr: F(), de: F(), h: F(), xN: F(), yE: F(), vb: F(), ub: F(), wb: F(), thr: F(), wg: F(), satE: U(), satA: U(), satR: U() };
  const k1 = new Float64Array(NX), k2 = new Float64Array(NX), k3 = new Float64Array(NX), k4 = new Float64Array(NX), xs = new Float64Array(NX);
  const V0 = Math.hypot(tr.x[0], tr.x[2]), a0 = Math.atan2(tr.x[2], tr.x[0]);
  const lag = !!run.servoLag;
  let pos = { de: tr.de, da: tr.da, dr: tr.dr }, flags = { e: false, a: false, r: false };
  const wind = (t: number): [number, number, number] => [0, 0, -gustUp(run.gust, t, V0)];
  // surfaces (and throttle) held over each RK4 step (zero-order hold); feedback evaluated at the step start
  const actuate = (t: number, xx: Float64Array) => {
    let fa = 0, fr = 0, fe = 0;
    if (run.feedback) {
      const a = airState(xx), z = [a.betaDeg * D2R, xx[3], xx[5], xx[6] - tr.x[6]];
      [fa, fr] = run.feedback.K.map((row) => -row.reduce((s, k, i) => s + k * z[i], 0) * R2D);
    }
    if (run.lonFeedback) {
      const z = [Math.hypot(xx[0], xx[2]) - V0, Math.atan2(xx[2], xx[0]) - a0, xx[4], xx[7] - tr.x[7]];
      fe = -run.lonFeedback.K.reduce((s, k, i) => s + k * z[i], 0) * R2D;
    }
    const e = servoStep(pos.de, tr.de + surfaceDeg(run.elevator, t) + fe, ACT.elevator, DT, lag);
    const a = servoStep(pos.da, tr.da + surfaceDeg(run.aileron, t) + fa, ACT.aileron, DT, lag);
    const r = servoStep(pos.dr, tr.dr + surfaceDeg(run.rudder, t) + fr, ACT.rudder, DT, lag);
    pos = { de: e.y, da: a.y, dr: r.y }; flags = { e: e.posSat || e.rateSat, a: a.posSat || a.rateSat, r: r.posSat || r.rateSat };
  };
  const thr = (t: number) => Math.max(ACT.throttle.lo, Math.min(ACT.throttle.hi, tr.thr + surfaceDeg(run.throttle, t)));
  const u = (t: number) => ({ de: pos.de, thr: thr(t), da: pos.da, dr: pos.dr, windNED: wind(t) });
  let j = 0;
  for (let k = 0; k <= steps; k++) {
    const t = k * DT;
    actuate(t, x);
    if (k % every === 0) {
      const a = airState(x, wind(t)), uu = u(t);
      out.t[j] = t; out.beta[j] = a.betaDeg; out.alpha[j] = a.alphaDeg; out.V[j] = a.V;
      out.p[j] = x[3] * R2D; out.q[j] = x[4] * R2D; out.r[j] = x[5] * R2D; out.phi[j] = x[6] * R2D; out.theta[j] = x[7] * R2D; out.psi[j] = x[8] * R2D;
      out.da[j] = uu.da; out.dr[j] = uu.dr; out.de[j] = uu.de; out.xN[j] = x[9]; out.yE[j] = x[10]; out.h[j] = x[11];
      out.ub[j] = x[0]; out.vb[j] = x[1]; out.wb[j] = x[2]; out.thr[j] = uu.thr; out.wg[j] = -uu.windNED[2];
      out.satE[j] = +flags.e; out.satA[j] = +flags.a; out.satR[j] = +flags.r;
      j++;
    }
    if (k === steps) break;
    eom.f(x, u(t), k1);
    for (let i = 0; i < NX; i++) xs[i] = x[i] + 0.5 * DT * k1[i];
    eom.f(xs, u(t + DT / 2), k2);
    for (let i = 0; i < NX; i++) xs[i] = x[i] + 0.5 * DT * k2[i];
    eom.f(xs, u(t + DT / 2), k3);
    for (let i = 0; i < NX; i++) xs[i] = x[i] + DT * k3[i];
    eom.f(xs, u(t + DT), k4);
    for (let i = 0; i < NX; i++) x[i] += (DT / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }
  return out;
}
