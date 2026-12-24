// MIT — the six MVP lessons. Every number shown comes from the engine (Lab); only lesson *settings*
// (pulse size, gust size, CG steps, targets) are defined here.
import type { Lab, LinPoint, SasDesign, LatPoint } from '../core/lab';
import type { LatTrace, SurfaceCmd } from '../core/lat';
import { trimFull } from '../core/trim';
import { lateralModel, latModes } from '../core/linear';
import { LESSON_CONDITION, PULSE, GUST, CG_STEPS } from '../core/lab';
import type { Mode } from '../core/linear';
import type { Trace } from '../core/sim';
import { D2R, R2D } from '../core/units';
import { lqr, eigs, brysonWeights, costMatrix, LON_XMAX, LON_UMAX, LAT_XMAX, LAT_UMAX, type Mat } from '../core/ctl';
import { buildKf, kfNonlinear, kfMonteCarlo, chi2Band, NASA_BIAS, type KfTrace } from '../core/kf';

export interface Playback {
  label: string; // e.g. "nonlinear 6-DOF" or "linear model"
  t: Float64Array; alpha: Float64Array; theta: Float64Array; q: Float64Array; V: Float64Array; de: Float64Array;
  h: Float64Array; xN: Float64Array; wg: Float64Array; deFb: Float64Array; sat: Uint8Array; CL: Float64Array;
  ghosts?: { sp: { alpha: Float64Array; theta: Float64Array; V: Float64Array; q: Float64Array }; ph: { alpha: Float64Array; theta: Float64Array; V: Float64Array; q: Float64Array } };
  compare?: Playback; // light overlay (e.g. SAS off)
  compareLabel?: string; // legend of the overlay (default 'SAS off')
  autoRate?: boolean; // ×1 for the SP part, then ease to ×10 for the PH part
}
export interface StepCtx { lab: Lab; sas: boolean; cgIndex: number; lqrS?: number[] | null; sb?: import("./sandbox").SbState }
export interface StepData {
  point: LinPoint; poles: Mode[]; polesCl?: Mode[]; poleTrail?: { cg: number; modes: Mode[] }[];
  sasDesign?: SasDesign; playback: Playback; trimCompare?: LinPoint; showEquation?: boolean; showController?: boolean; viewHint?: 'free';
  ghostsAvailable?: boolean;
  lat?: LatData; // lateral-directional lessons (7–8, 10)
  ctl?: CtlData; // LQR lessons (9–10)
  kf?: KfData; // Kalman filter lesson (11)
  sandbox?: import("./sandbox").SbResult; // free mode
}
export interface Pole { re: number; im: number }
export interface CtlData {
  kind: 'lon' | 'lat'; s: number[]; labels: string[]; K: Mat; P: Mat; poles: Pole[]; ol: Pole[]; sas?: Pole[];
  J?: { lqr: number; sas: number; x0: string }; peak: { label: string; lqr: number; ref: number; refLabel: string };
}
export interface KfData {
  view: 'sensors' | 'filter' | 'bias' | 'nees' | 'unmodelled'; kf: KfTrace;
  mc?: { t: Float64Array; nees: Float64Array; nis: Float64Array; band: [number, number]; bandNis: [number, number]; runs: number };
}
export interface LatData {
  point: LatPoint; trace: LatTrace; label: string; compare?: LatTrace; compareLabel?: string; camHint?: 'rear' | 'top' | 'side'; showExample1?: boolean;
}
export interface Step { title: string; text: string; predict?: string; answer?: string; takeaway?: string; compute: (c: StepCtx) => StepData; lqrPreset?: number[] }
export interface Lesson { n: number; title: string; promise: string; minutes: string; steps: Step[] }

function fromTrace(tr: Trace, label: string): Playback {
  return { label, t: tr.t, alpha: tr.alpha, theta: tr.theta, q: tr.q, V: tr.V, de: tr.de, h: tr.h, xN: tr.xN, wg: tr.wg, deFb: tr.deFb, sat: tr.sat, CL: tr.CL };
}
function trimCL(p: LinPoint): number {
  const ax = p.eom.aux(p.trim.x, { de: p.trim.de, thr: p.trim.thr, da: p.trim.da ?? 0, dr: p.trim.dr ?? 0 }) as any, a = ax.alphaDeg * D2R;
  return -ax.CZ * Math.cos(a) + ax.CX * Math.sin(a);
}
function staticPlayback(p: LinPoint, dur = 4): Playback {
  const n = 2, t = Float64Array.from([0, dur]);
  const f = (v: number) => new Float64Array(n).fill(v);
  return { label: 'trim (static)', t, alpha: f(p.trim.alphaDeg), theta: f(p.trim.thetaDeg), q: f(0), V: f(p.trim.V), de: f(p.trim.de), h: f(p.trim.x[11]), xN: Float64Array.from([0, p.trim.V * dur]), wg: f(0), deFb: f(0), sat: new Uint8Array(n), CL: f(trimCL(p)) };
}
/** Linear (perturbation) response turned into absolute playback around the trim. */
function linearPlayback(p: LinPoint, t: Float64Array, X: Float64Array[], label: string): Playback {
  const n = t.length, a0 = p.trim.alphaDeg, th0 = p.trim.thetaDeg, V0 = p.trim.V;
  const V = Float64Array.from(X[0], (v) => V0 + v), alpha = Float64Array.from(X[1], (v) => a0 + v * R2D), q = Float64Array.from(X[2], (v) => v * R2D), theta = Float64Array.from(X[3], (v) => th0 + v * R2D);
  // kinematics for the free-flight view (small-perturbation integration of h and x)
  const h = new Float64Array(n), xN = new Float64Array(n); h[0] = p.trim.x[11];
  for (let k = 1; k < n; k++) {
    const dt = t[k] - t[k - 1], gam = (theta[k] - alpha[k]) * D2R;
    h[k] = h[k - 1] + V[k] * Math.sin(gam) * dt; xN[k] = xN[k - 1] + V[k] * Math.cos(gam) * dt;
  }
  const de = new Float64Array(n).fill(p.trim.de);
  // CL is held at the trim value for linear playbacks (the linear model has no CL output)
  return { label, t, alpha, theta, q, V, de, h, xN, wg: new Float64Array(n), deFb: new Float64Array(n), sat: new Uint8Array(n), CL: new Float64Array(n).fill(trimCL(p)) };
}
function modalPlayback(p: LinPoint, x0: number[], dur: number, label: string): Playback {
  const lab = (p as any).__lab as Lab;
  const r = lab.modal(p, x0, dur, 0.01);
  const pb = linearPlayback(p, r.t, r.total, label);
  const g = (X: Float64Array[]) => ({ V: Float64Array.from(X[0], (v) => p.trim.V + v), alpha: Float64Array.from(X[1], (v) => p.trim.alphaDeg + v * R2D), q: Float64Array.from(X[2], (v) => v * R2D), theta: Float64Array.from(X[3], (v) => p.trim.thetaDeg + v * R2D) });
  pb.ghosts = { sp: g(r.sp), ph: g(r.ph) };
  return pb;
}
const pt = (c: StepCtx, extra: Partial<typeof LESSON_CONDITION> = {}) => {
  const p = c.lab.point({ ...LESSON_CONDITION, ...extra }); (p as any).__lab = c.lab; return p;
};
const sasFor = (c: StepCtx, p: LinPoint) => c.lab.sas(p, 0.7, 1.0);

export const RUD_DOUBLET: SurfaceCmd = { kind: 'doublet', ampDeg: 1, widthS: 0.5, t0: 0.5 };
export const AIL_STEP: SurfaceCmd = { kind: 'step', ampDeg: 1, widthS: 2, t0: 0.5 };

export const LESSONS: Lesson[] = [
  {
    n: 1, title: 'Trim and state-space', promise: 'Where the aircraft sits before anything moves.', minutes: '≈ 2 min',
    steps: [
      { title: 'The aircraft at trim', text: 'The aircraft is in steady level flight: forces and pitching moment balance. State x = [V, α, q, θ], input u = δe.', compute: (c) => { const p = pt(c); return { point: p, poles: p.modes, playback: staticPlayback(p) }; } },
      { title: 'Predict', text: 'Same aircraft, same CG. Only the airspeed changes.', predict: 'If the airspeed drops 10 %, does the trim angle of attack go up or down?', compute: (c) => { const p = pt(c); return { point: p, poles: p.modes, playback: staticPlayback(p) }; } },
      { title: 'Re-trim at 0.9 V₀', text: 'Less dynamic pressure needs more lift coefficient: α goes up, and the elevator moves trailing-edge-up to hold the new α.', answer: 'α goes up.', compute: (c) => { const p0 = pt(c), p = pt(c, { V0: 0.9 * LESSON_CONDITION.V0 }); return { point: p, poles: p.modes, playback: staticPlayback(p), trimCompare: p0 }; } },
      { title: 'ẋ = A x + B u', text: 'A and B describe small motions around this trim point.', takeaway: 'Trim is the operating point; the linear model only lives around it.', compute: (c) => { const p = pt(c); return { point: p, poles: p.modes, playback: staticPlayback(p), showEquation: true }; } },
    ],
  },
  {
    n: 2, title: 'Eigenvalues and the s-plane', promise: 'Two pole pairs, two modes.', minutes: '≈ 2.5 min',
    steps: [
      { title: 'Elevator pulse', text: `Open loop. Elevator pulse ${PULSE.ampDeg}° for ${PULSE.widthS} s: a fast wiggle, then a slow swell.`, compute: (c) => { const p = pt(c); const pb = fromTrace(c.lab.pulse(p, PULSE, 70), 'nonlinear 6-DOF'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb }; } },
      { title: 'The s-plane', text: 'Two complex pole pairs: the short period (SP) far left and high, the phugoid (PH) close to the origin. Hover a pole for ωn, ζ and period.', compute: (c) => { const p = pt(c); const pb = fromTrace(c.lab.pulse(p, PULSE, 70), 'nonlinear 6-DOF'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb }; } },
      { title: 'Predict', text: 'The CG slider moves the centre of gravity aft (re-trim and re-linearise at every step).', predict: 'Move the CG aft: do the short-period poles move toward or away from the imaginary axis?', compute: (c) => { const p = pt(c); return { point: p, poles: p.modes, playback: staticPlayback(p) }; } },
      { title: 'CG aft', text: 'Each → press steps the CG aft. Watch the SP poles move toward the imaginary axis: less static margin, less stiffness and damping.', answer: 'Toward the imaginary axis.', takeaway: 'Each complex pole pair is one mode: further left = dies faster, higher = oscillates faster.', compute: (c) => {
        const trail = CG_STEPS.map((cg) => ({ cg, modes: pt(c, { cgPctMac: cg }).modes }));
        const cg = CG_STEPS[Math.min(c.cgIndex, CG_STEPS.length - 1)]; const p = pt(c, { cgPctMac: cg });
        const pb = fromTrace(c.lab.pulse(p, PULSE, 15), 'nonlinear 6-DOF');
        return { point: p, poles: p.modes, poleTrail: trail, playback: pb };
      } },
    ],
  },
  {
    n: 3, title: 'Pure mode excitation', promise: 'Start on an eigenvector and only that mode moves.', minutes: '≈ 2.5 min',
    steps: [
      { title: 'Predict', text: 'An eigenvector is a shape of motion: fixed ratios between V, α, q and θ.', predict: 'If we start exactly along the phugoid’s eigenvector, will α oscillate much?', compute: (c) => { const p = pt(c); return { point: p, poles: p.modes, playback: staticPlayback(p) }; } },
      { title: 'Pure short period', text: 'x₀ = Re(ε·v_SP), scaled to Δα₀ = 2°. A fast, well-damped motion; V and θ barely move. (Linear model.)', compute: (c) => { const p = pt(c); return { point: p, poles: p.modes, playback: modalPlayback(p, c.lab.pureIC(p, 'SP'), 10, 'linear model, pure SP') }; } },
      { title: 'Pure phugoid', text: 'x₀ = Re(ε·v_PH), scaled to ΔV₀ = 2 m/s. A slow exchange of speed and height, α almost constant. Watch the altitude change in the free-flight view. (Linear model.)', answer: 'No — α stays almost constant.', compute: (c) => { const p = pt(c); const pb = modalPlayback(p, c.lab.pureIC(p, 'PH'), 100, 'linear model, pure PH'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb, viewHint: 'free' }; } },
      { title: 'Ordinary α step', text: 'An ordinary Δα₀ = 2° start excites both modes. (Nonlinear 6-DOF.)', takeaway: 'Start along an eigenvector and only that mode moves.', compute: (c) => { const p = pt(c); const pb = fromTrace(c.lab.fromIC(p, [0, 2 * D2R, 0, 0], 70), 'nonlinear 6-DOF'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb }; } },
    ],
  },
  {
    n: 4, title: 'Modal decomposition', promise: 'Any motion is a sum of modes.', minutes: '≈ 2.5 min',
    steps: [
      { title: 'Mixed start', text: 'Start with ΔV₀ = 1 m/s and Δα₀ = 2°. The total motion plays. (Linear model.)', compute: (c) => { const p = pt(c); const pb = modalPlayback(p, [1, 2 * D2R, 0, 0], 70, 'linear model'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb }; } },
      { title: 'Predict', text: '', predict: 'Which mode is still moving after 3 seconds?', compute: (c) => { const p = pt(c); const pb = modalPlayback(p, [1, 2 * D2R, 0, 0], 70, 'linear model'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb }; } },
      { title: 'Ghosts', text: 'SP ghost (orange outline) and PH ghost (teal outline) move with their modal contributions. Z / X toggle each ghost. The plots split into SP, PH and total.', answer: 'The phugoid.', compute: (c) => { const p = pt(c); const pb = modalPlayback(p, [1, 2 * D2R, 0, 0], 70, 'linear model'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb, ghostsAvailable: true }; } },
      { title: 'The sum', text: 'Total = SP part + PH part. In the linear model the curves overlay exactly.', takeaway: 'Any motion is a sum of modes, each with its own shape and rhythm.', compute: (c) => { const p = pt(c); const pb = modalPlayback(p, [1, 2 * D2R, 0, 0], 70, 'linear model'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb, ghostsAvailable: true }; } },
    ],
  },
  {
    n: 5, title: 'Stability augmentation: A → A − BK', promise: 'Feedback rewrites the A matrix.', minutes: '≈ 3 min',
    steps: [
      { title: 'Open-loop pulse', text: `The same ${PULSE.ampDeg}° / ${PULSE.widthS} s pulse with the open-loop poles.`, compute: (c) => { const p = pt(c); return { point: p, poles: p.modes, playback: fromTrace(c.lab.pulse(p, PULSE, 12), 'nonlinear 6-DOF, SAS off') }; } },
      { title: 'Predict', text: '', predict: 'With feedback on, will the elevator move more or less after the same pulse?', compute: (c) => { const p = pt(c); return { point: p, poles: p.modes, playback: fromTrace(c.lab.pulse(p, PULSE, 12), 'nonlinear 6-DOF, SAS off') }; } },
      { title: 'SAS on', text: 'C toggles the SAS. K from Ackermann: ζ_SP = 0.7, ωn_SP unchanged, phugoid poles kept. u = K_r r − K x (r = 0).', compute: (c) => { const p = pt(c); const s = sasFor(c, p); return { point: p, poles: p.modes, polesCl: c.sas ? s.modesCl : undefined, sasDesign: s, showController: true, playback: staticPlayback(p) }; } },
      { title: 'Same pulse, SAS on', text: 'The SP is now well damped; the elevator gauge shows the extra feedback activity. Dim trace = SAS off.', answer: 'More: the feedback works the elevator.', takeaway: 'Feedback rewrites the A matrix — the poles go where we place them.', compute: (c) => {
        const p = pt(c); const s = sasFor(c, p);
        const on = fromTrace(c.lab.pulse(p, PULSE, 12, c.sas ? s.K : undefined), c.sas ? 'nonlinear 6-DOF, SAS on' : 'nonlinear 6-DOF, SAS off');
        on.compare = fromTrace(c.lab.pulse(p, PULSE, 12), 'SAS off');
        return { point: p, poles: p.modes, polesCl: c.sas ? s.modesCl : undefined, sasDesign: s, showController: true, playback: on };
      } },
    ],
  },
  {
    n: 6, title: 'Gust (1 − cos)', promise: 'A disturbance wakes up the same modes.', minutes: '≈ 2.5 min',
    steps: [
      { title: 'Predict', text: `A 1−cos vertical gust, W_g = ${GUST.ampMps} m/s up, L_g = ${GUST.lengthM} m. It enters only through the air-relative velocity. Before the gust arrives the aircraft sits in equilibrium (trim), so this step is a prediction, not a motion.`, predict: 'Will a short vertical gust wake up the short period, the phugoid, or both?', compute: (c) => { const p = pt(c); return { point: p, poles: p.modes, playback: staticPlayback(p) }; } },
      { title: 'Gust, SAS off', text: 'As the gust passes, α jumps first, then the aircraft pitches and the flight path moves.', compute: (c) => { const p = pt(c); const pb = fromTrace(c.lab.gust(p, GUST, 70), 'nonlinear 6-DOF, SAS off'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb }; } },
      { title: 'Both modes', text: 'The response shows the fast SP wiggle and then the slow phugoid.', answer: 'Both.', compute: (c) => { const p = pt(c); const pb = fromTrace(c.lab.gust(p, GUST, 70), 'nonlinear 6-DOF, SAS off'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb }; } },
      { title: 'Same gust, SAS on', text: 'C turns the SAS on; the same gust replays. Dim = off, bright = on.', takeaway: 'A disturbance wakes up the same modes; the controller decides how long they last.', compute: (c) => {
        const p = pt(c); const s = sasFor(c, p);
        const on = fromTrace(c.lab.gust(p, GUST, 70, c.sas ? s.K : undefined), c.sas ? 'nonlinear 6-DOF, SAS on' : 'nonlinear 6-DOF, SAS off');
        on.compare = fromTrace(c.lab.gust(p, GUST, 70), 'SAS off'); on.autoRate = true;
        return { point: p, poles: p.modes, polesCl: c.sas ? s.modesCl : undefined, sasDesign: s, showController: true, playback: on };
      } },
    ],
  },
  {
    n: 7, title: 'Lateral trim and the Dutch roll', promise: 'Yaw and roll are coupled: the nose wags and the wings rock.', minutes: '≈ 3 min',
    steps: [
      { title: 'Full trim', text: 'Straight, level flight with β = 0 (NASA trimgtm defaults): the solver now also finds the aileron, rudder and bank angle. The aileron trims out the rolling moment from NASA’s lateral CG offset (0.14 in left) times the lift.', compute: (c) => latStep(c, staticLat, 'trim (static)', 'rear') },
      { title: 'Predict', text: `A ${RUD_DOUBLET.ampDeg}° rudder doublet (${RUD_DOUBLET.widthS} s each way).`, predict: 'After the doublet, does the nose simply swing back, or does it wag?', compute: (c) => latStep(c, staticLat, 'trim (static)', 'top') },
      { title: 'Rudder doublet', text: 'Nonlinear 6-DOF, all states free. Watch β and r oscillate together while the wings rock (p, φ). Top view: the nose wags about the flight path.', answer: 'It wags: that is the Dutch roll.', compute: (c) => latStep(c, (lab, p) => lab.latRun(p, { duration: 12, rudder: RUD_DOUBLET }), 'nonlinear 6-DOF, rudder doublet', 'top') },
      { title: 'Rear view', text: 'Same run from behind: the roll part of the Dutch roll is large on this model (|p| ≈ 2 |r|). The eigenvector bars show it: β, r̂ and p̂ in fixed ratios with fixed phase.', takeaway: 'The Dutch roll is one complex pole pair: yaw and roll oscillate together.', compute: (c) => latStep(c, (lab, p) => lab.latRun(p, { duration: 12, rudder: RUD_DOUBLET }), 'nonlinear 6-DOF, rudder doublet', 'rear') },
      { title: 'NASA Example-1 check', text: 'NASA’s own example: trim at α = 3°, 1° doublets of 0.5 s on elevator (2 s), rudder (7 s) and aileron (12 s). The card compares our peaks with values read by eye from NASA example_plots.pdf p.1. Unvalidated: MATLAB run pending.', compute: (c) => example1Step(c) },
    ],
  },
  {
    n: 8, title: 'Roll subsidence and the spiral', promise: 'Two real poles: one fast, one very slow.', minutes: '≈ 3 min',
    steps: [
      { title: 'Predict', text: `Hold ${AIL_STEP.ampDeg}° of aileron for ${AIL_STEP.widthS} s.`, predict: 'Does the roll rate keep growing while the aileron is held?', compute: (c) => latStep(c, staticLat, 'trim (static)', 'rear') },
      { title: 'Aileron step', text: 'Roll damping balances the aileron moment almost at once: p settles to a steady value within a few tenths of a second. The time constant is the roll-subsidence pole.', answer: 'No: p levels off (roll subsidence).', compute: (c) => latStep(c, (lab, p) => lab.latRun(p, { duration: 6, aileron: AIL_STEP }), 'nonlinear 6-DOF, aileron step', 'rear') },
      { title: 'Hands off at 10° bank', text: 'Start at 10° bank with controls at trim and let go. The slow spiral pole decides whether the bank creeps back (stable) or grows (unstable). Top view shows the turning ground track (schematic scale).', compute: (c) => latStep(c, (lab, p) => lab.latRun(p, { duration: 60, x0Delta: { phiRad: 10 * D2R } }), 'nonlinear 6-DOF, released at φ₀ = 10°', 'top', true) },
      { title: 'Three lateral modes', text: 'Dutch roll (complex pair), roll subsidence (fast real pole) and spiral (slow real pole, close to the origin). At this condition the spiral is weakly stable.', takeaway: 'Lateral motion = Dutch roll + roll subsidence + spiral, read straight off the s-plane.', compute: (c) => latStep(c, (lab, p) => lab.latRun(p, { duration: 60, x0Delta: { phiRad: 10 * D2R } }), 'nonlinear 6-DOF, released at φ₀ = 10°', 'rear', true) },
    ],
  },
  {
    n: 9, title: 'LQR pitch regulator', promise: 'Gains from a cost function instead of hand-picked poles.', minutes: '≈ 4 min',
    steps: [
      { title: 'Weights in, gains out', lqrPreset: [0, 0, 0, 0, 0], text: 'LQR minimises J = ∫(xᵀQx + uᵀRu) dt. Bryson’s rule sets Q_ii = 1/x_max², R = 1/δe_max² with x_max = (1 m/s, 1°, 5°/s, 2°) and δe_max = 2°. The Riccati equation gives K; δe = δe_trim − Kx. Same 1 m/s gust as lesson 6: LQR (bright) vs the lesson-5 SAS (grey). Move the sliders: they scale each weight by 10^s.', compute: (c) => lqrLonStep(c, [0, 0, 0, 0, 0]) },
      { title: 'Predict', lqrPreset: [0, 0, 0, 0, 0], text: 'Elevator effort is priced by R.', predict: 'Make the elevator 100× cheaper (R slider to −2). Do the closed-loop poles move left or right, and what does δe do?', compute: (c) => lqrLonStep(c, [0, 0, 0, 0, 0]) },
      { title: 'Cheap control', lqrPreset: [0, 0, 0, 0, -2], text: 'With R 100× smaller the fastest pole moves far left and the gains grow ~10×. The response is tighter, but the elevator moves much more: in the real aircraft, actuator rate limits and sensor noise set how far you can go.', answer: 'Further left (faster), and δe works much harder.', compute: (c) => lqrLonStep(c, [0, 0, 0, 0, -2]) },
      { title: 'Optimal for its own cost', lqrPreset: [0, 0, 0, 0, 0], text: 'For the same Q and R, the card compares the cost J of a 2° α disturbance: LQR vs the SAS. LQR is never worse — it is optimal for J by construction. The SAS was designed for ζ_SP = 0.7, not for J; neither is “better” without saying which cost you care about.', takeaway: 'LQR turns “how much do I care about each state and the control effort” into gains — and is optimal only for the cost you wrote down.', compute: (c) => lqrLonStep(c, [0, 0, 0, 0, 0]) },
    ],
  },
  {
    n: 10, title: 'Lateral LQR: yaw damper and roll hold', promise: 'One design for both surfaces: Dutch roll damping and wings level.', minutes: '≈ 3 min',
    steps: [
      { title: 'Dutch roll with LQR', lqrPreset: [0, 0, 0, 0, 0], text: 'State [β, p, r, φ], inputs [δa, δr]. Bryson x_max = (1°, 10°/s, 5°/s, 5°), δa,max = δr,max = 5°. Rudder doublet (1°, 0.5 s): open loop (grey) vs LQR (bright). The Dutch roll pair becomes well damped; the controller uses both surfaces.', compute: (c) => lqrLatStep(c, [0, 0, 0, 0, 0], 'doublet') },
      { title: 'Released at 10° bank', lqrPreset: [0, 0, 0, 0, 0], text: 'Open loop the bank creeps back only through the slow spiral pole (lesson 8). With the φ weight the LQR levels the wings in a few seconds — an attitude hold, not just a damper.', compute: (c) => lqrLatStep(c, [0, 0, 0, 0, 0], 'bank') },
      { title: 'Cheap control', lqrPreset: [0, 0, 0, 0, -1.5], text: 'R 30× smaller: faster poles, larger surface deflections. Watch δa and δr in the plot.', takeaway: 'Lateral LQR = yaw damper + roll attitude hold in one gain matrix; the weights decide the trade.', compute: (c) => lqrLatStep(c, [0, 0, 0, 0, -1.5], 'bank') },
    ],
  },
  {
    n: 11, title: 'Kalman filter: noisy sensors to states', promise: 'Estimate α, q, θ, V, the gust and a gyro bias from AirSTAR-like sensors.', minutes: '≈ 5 min',
    steps: [
      { title: 'The sensors', text: 'Noise levels are NASA’s, estimated from AirSTAR T2 flight data (GTM_DesignSim NoiseParams_T2.m): airspeed, α vane, MIDG pitch-rate gyro, pitch attitude and n_z. The aircraft flies through light turbulence (MIL-F-8785C values, first-order approximation) with a 1° elevator doublet every 10 s. Thin grey = raw measurement.', compute: (c) => kfStep(c, 'sensors') },
      { title: 'Filter estimate ±2σ', text: 'Discrete Kalman filter at 50 Hz on the linear longitudinal model, augmented with the gust w_g and a gyro bias b_q. Bright = nonlinear 6-DOF truth, olive = estimate, dashed = ±2σ from the filter covariance. The vane measures air-relative α = α + w_g/V; that sum is estimated tightly, while the split into inertial α and gust stays uncertain without inertial position/velocity sensors.', compute: (c) => kfStep(c, 'filter') },
      { title: 'Gyro bias', predict: 'The truth gyro has a constant 0.155°/s bias (NASA’s MAG3 value). Will the filter find it, and how fast?', text: 'b_q is a state with a slow random walk. It is observable because θ is measured: integrating a biased q would disagree with the attitude.', answer: 'Yes — within a few seconds, and its σ keeps shrinking.', compute: (c) => kfStep(c, 'bias') },
      { title: 'Is the filter honest? (NEES)', text: 'Normalised estimation error squared, NEES = eᵀP⁻¹e, averaged over 20 Monte-Carlo runs on the linear model. A consistent filter averages n = 6; the band is the 95 % χ² interval. The test suite does 50 runs against a Python reference.', compute: (c) => kfStep(c, 'nees') },
      { title: 'Unmodelled biases', text: 'Now the truth sensors also carry NASA’s listed biases (KTAS +0.07 kt, θ −0.09°, n_z +0.00086 g) that the filter does not model. The estimates shift and NEES leaves the band: the filter is over-confident. Fix: add bias states, or inflate R.', takeaway: 'A Kalman filter is only as honest as its noise model; NEES/NIS tests tell you when it is lying.', compute: (c) => kfStep(c, 'unmodelled') },
    ],
  },
];

// ---------------- lateral helpers ----------------
/** NASA example_plots.pdf p.1 (Example-1, nonlinear 'Simulation' curves), read by eye; see validation/COMPARISON_LAT.md. */
export const NASA_EX1 = [
  { label: 'elevator doublet: q max [deg/s]', nasa: 10.0, key: 'qmax' }, { label: 'elevator doublet: q min [deg/s]', nasa: -5.8, key: 'qmin' },
  { label: 'rudder doublet: r max [deg/s]', nasa: 9.8, key: 'rmax' }, { label: 'rudder doublet: r min [deg/s]', nasa: -9.7, key: 'rmin' },
  { label: 'rudder doublet: p max [deg/s]', nasa: 22.0, key: 'pmax' }, { label: 'aileron doublet: p min [deg/s]', nasa: -8.5, key: 'pamin' },
] as const;

type LatRunFn = (lab: Lab, p: LatPoint) => LatTrace;
export function staticLat(_lab: Lab, p: LatPoint): LatTrace {
  const t = Float64Array.from([0, 4]), f = (v: number) => new Float64Array(2).fill(v), tr = p.trim;
  return { t, beta: f(0), p: f(0), r: f(0), phi: f(tr.phiDeg), psi: f(0), V: f(tr.V), alpha: f(tr.alphaDeg), q: f(0), theta: f(tr.thetaDeg), da: f(tr.da), dr: f(tr.dr), de: f(tr.de),
    h: f(tr.x[11]), xN: Float64Array.from([0, tr.V * 4]), yE: f(0), ub: f(tr.x[0]), vb: f(0), wb: f(tr.x[2]), thr: f(tr.thr), wg: f(0), satE: new Uint8Array(2), satA: new Uint8Array(2), satR: new Uint8Array(2) };
}
/** Longitudinal playback view of a lateral trace (drives the shared clock, timecode and longitudinal readouts). */
export function lonFromLat(lp: LinPoint, tr: LatTrace, label: string): Playback {
  const n = tr.t.length;
  return { label, t: tr.t, alpha: tr.alpha, theta: tr.theta, q: tr.q, V: tr.V, de: tr.de, h: tr.h, xN: tr.xN, wg: tr.wg ?? new Float64Array(n), deFb: new Float64Array(n), sat: tr.satE ?? new Uint8Array(n), CL: new Float64Array(n).fill(trimCL(lp)) };
}
function latStep(c: StepCtx, run: LatRunFn, label: string, cam: 'rear' | 'top' | 'side', autoRate = false): StepData {
  const lp = pt(c), p = c.lab.latPoint(LESSON_CONDITION);
  const trace = run(c.lab, p);
  const pb = lonFromLat(lp, trace, label); pb.autoRate = autoRate;
  return { point: lp, poles: lp.modes, playback: pb, lat: { point: p, trace, label, camHint: cam } };
}
let ex1Cache: { p: LatPoint; trace: LatTrace } | null = null;
function example1Step(c: StepCtx): StepData {
  const lp = pt(c);
  if (!ex1Cache) {
    const eom = lp.eom;
    // NASA example1.m: trimgtm(alpha = 3, gamma = 0) → find V by bisection on the full trim
    let lo = 45, hi = 55, t = trimFull(eom, { V: 50 });
    for (let k = 0; k < 50; k++) { const mid = (lo + hi) / 2; t = trimFull(eom, { V: mid }); if (t.alphaDeg > 3) lo = mid; else hi = mid; }
    const L = lateralModel(eom, t.x, { de: t.de, thr: t.thr, da: t.da, dr: t.dr });
    const p: LatPoint = { cond: { V0: t.V, cgPctMac: LESSON_CONDITION.cgPctMac }, trim: t, A: L.A4, B: L.B4, modes: latModes(L.A4), eom };
    const trace = c.lab.latRun(p, { duration: 15, elevator: { kind: 'doublet', ampDeg: 1, widthS: 0.5, t0: 2 }, rudder: { kind: 'doublet', ampDeg: 1, widthS: 0.5, t0: 7 }, aileron: { kind: 'doublet', ampDeg: 1, widthS: 0.5, t0: 12 } });
    ex1Cache = { p, trace };
  }
  const pb = lonFromLat(lp, ex1Cache.trace, 'nonlinear 6-DOF, NASA Example-1 sequence (α = 3°)');
  return { point: lp, poles: lp.modes, playback: pb, lat: { point: ex1Cache.p, trace: ex1Cache.trace, label: pb.label, camHint: 'rear', showExample1: true } };
}

// ---------------- LQR / KF helpers (lessons 9–11) ----------------
const ev = (A: Mat) => eigs(A);
function lqrLonStep(c: StepCtx, preset: number[]): StepData {
  const p = pt(c), s = c.lqrS ?? preset;
  const B = p.B.map((b) => [b]);
  const { Q, R } = brysonWeights(LON_XMAX, LON_UMAX, s);
  const d = lqr(p.A, B, Q, R), sas = sasFor(c, p);
  const S = costMatrix(p.A, B, [sas.K], Q, R), x0 = [0, 2 * D2R, 0, 0];
  const J = (M: Mat) => x0.reduce((a, xi, i) => a + xi * M[i].reduce((b, v, j) => b + v * x0[j], 0), 0);
  const tl = fromTrace(c.lab.gust(p, GUST, 15, d.K[0]), 'nonlinear 6-DOF, gust, LQR');
  const ts = fromTrace(c.lab.gust(p, GUST, 15, sas.K), 'SAS');
  tl.compare = ts; tl.compareLabel = 'SAS';
  const pk = (pb: Playback) => Math.max(...Array.from(pb.de, (v) => Math.abs(v - p.trim.de)));
  return { point: p, poles: p.modes, playback: tl, sasDesign: sas,
    ctl: { kind: 'lon', s, labels: ['Q_V', 'Q_α', 'Q_q', 'Q_θ', 'R'], K: d.K, P: d.P, poles: d.poles, ol: ev(p.A), sas: ev(sas.Acl), J: { lqr: J(d.P), sas: J(S), x0: 'Δα₀ = 2°' }, peak: { label: 'peak |Δδe| [°]', lqr: pk(tl), ref: pk(ts), refLabel: 'SAS' } } };
}
function lqrLatStep(c: StepCtx, preset: number[], kind: 'doublet' | 'bank'): StepData {
  const lp = pt(c), p = c.lab.latPoint(LESSON_CONDITION), s = c.lqrS ?? preset;
  const { Q, R } = brysonWeights(LAT_XMAX, LAT_UMAX, s);
  const d = lqr(p.A, p.B, Q, R);
  const run = kind === 'doublet' ? { duration: 10, rudder: RUD_DOUBLET } : { duration: 20, x0Delta: { phiRad: 10 * D2R } };
  const tl = c.lab.latRun(p, { ...run, feedback: { K: d.K } }), to = c.lab.latRun(p, run);
  const label = `nonlinear 6-DOF, ${kind === 'doublet' ? 'rudder doublet' : 'released at φ₀ = 10°'}, LQR`;
  const pb = lonFromLat(lp, tl, label);
  const pk = (tr: LatTrace, k: 'phi' | 'beta') => Math.max(...Array.from(tr[k], (v) => Math.abs(v - (k === 'phi' ? p.trim.phiDeg : 0))));
  const fin = (tr: LatTrace) => Math.abs(tr.phi[tr.phi.length - 1] - p.trim.phiDeg);
  return { point: lp, poles: lp.modes, playback: pb, lat: { point: p, trace: tl, label, camHint: kind === 'bank' ? 'rear' : 'top', compare: to, compareLabel: 'open loop' },
    ctl: { kind: 'lat', s, labels: ['Q_β', 'Q_p', 'Q_r', 'Q_φ', 'R'], K: d.K, P: d.P, poles: d.poles, ol: ev(p.A),
      peak: kind === 'doublet' ? { label: 'peak |β| [°]', lqr: pk(tl, 'beta'), ref: pk(to, 'beta'), refLabel: 'open loop' } : { label: '|φ| at 20 s [°]', lqr: fin(tl), ref: fin(to), refLabel: 'open loop' } } };
}
const kfCache = new Map<string, any>();
function kfStep(c: StepCtx, view: KfData['view']): StepData {
  const p = pt(c);
  const unm = view === 'unmodelled', key = unm ? 'u' : 'n';
  if (!kfCache.has('model')) kfCache.set('model', buildKf(p));
  const k = kfCache.get('model');
  if (!kfCache.has(key)) kfCache.set(key, kfNonlinear(p, k, { duration: 30, seed: 3, biasQ: NASA_BIAS.qMag3Rad, unmodelled: unm }));
  const r = kfCache.get(key);
  let mc: KfData['mc'];
  if (view === 'nees') {
    if (!kfCache.has('mc')) {
      const runs = 20, m = kfMonteCarlo(k, runs, 1500, 5);
      kfCache.set('mc', { t: Float64Array.from({ length: m.steps }, (_, i) => (i + 1) * 0.02), nees: m.nees, nis: m.nis, band: chi2Band(6, runs), bandNis: chi2Band(5, runs), runs });
    }
    mc = kfCache.get('mc');
  }
  const pb = fromTrace(r.trace, unm ? 'nonlinear 6-DOF in turbulence, sensors with unmodelled NASA biases' : 'nonlinear 6-DOF in light turbulence (truth)');
  return { point: p, poles: p.modes, playback: pb, kf: { view, kf: r.kf, mc } };
}
