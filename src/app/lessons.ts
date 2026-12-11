// MIT — the six MVP lessons. Every number shown comes from the engine (Lab); only lesson *settings*
// (pulse size, gust size, CG steps, targets) are defined here.
import type { Lab, LinPoint, SasDesign } from '../core/lab';
import { LESSON_CONDITION, PULSE, GUST, CG_STEPS } from '../core/lab';
import type { Mode } from '../core/linear';
import type { Trace } from '../core/sim';
import { D2R, R2D } from '../core/units';

export interface Playback {
  label: string; // e.g. "nonlinear 6-DOF" or "linear model"
  t: Float64Array; alpha: Float64Array; theta: Float64Array; q: Float64Array; V: Float64Array; de: Float64Array;
  h: Float64Array; xN: Float64Array; wg: Float64Array; deFb: Float64Array; sat: Uint8Array; CL: Float64Array;
  ghosts?: { sp: { alpha: Float64Array; theta: Float64Array; V: Float64Array; q: Float64Array }; ph: { alpha: Float64Array; theta: Float64Array; V: Float64Array; q: Float64Array } };
  compare?: Playback; // light overlay (e.g. SAS off)
  autoRate?: boolean; // ×1 for the SP part, then ease to ×10 for the PH part
}
export interface StepCtx { lab: Lab; sas: boolean; cgIndex: number }
export interface StepData {
  point: LinPoint; poles: Mode[]; polesCl?: Mode[]; poleTrail?: { cg: number; modes: Mode[] }[];
  sasDesign?: SasDesign; playback: Playback; trimCompare?: LinPoint; showEquation?: boolean; showController?: boolean; viewHint?: 'tunnel' | 'free';
  ghostsAvailable?: boolean;
}
export interface Step { title: string; text: string; predict?: string; answer?: string; takeaway?: string; compute: (c: StepCtx) => StepData }
export interface Lesson { n: number; title: string; promise: string; minutes: string; steps: Step[] }

function fromTrace(tr: Trace, label: string): Playback {
  return { label, t: tr.t, alpha: tr.alpha, theta: tr.theta, q: tr.q, V: tr.V, de: tr.de, h: tr.h, xN: tr.xN, wg: tr.wg, deFb: tr.deFb, sat: tr.sat, CL: tr.CL };
}
function trimCL(p: LinPoint): number {
  const ax = p.eom.aux(p.trim.x, { de: p.trim.de, thr: p.trim.thr }) as any, a = ax.alphaDeg * D2R;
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
  // smoke-line lift is held at the trim CL for linear playbacks (the linear model has no CL output)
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

export const LESSONS: Lesson[] = [
  {
    n: 1, title: 'Trim and state-space', promise: 'Where the aircraft sits before anything moves.', minutes: '≈ 2 min',
    steps: [
      { title: 'The tunnel at trim', text: 'The model is trimmed on the pitch gimbal: forces and pitching moment balance. State x = [V, α, q, θ], input u = δe.', compute: (c) => { const p = pt(c); return { point: p, poles: p.modes, playback: staticPlayback(p) }; } },
      { title: 'Predict', text: 'Same model, same CG. Only the tunnel speed changes.', predict: 'If the tunnel speed drops 10 %, does the trim angle of attack go up or down?', compute: (c) => { const p = pt(c); return { point: p, poles: p.modes, playback: staticPlayback(p) }; } },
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
      { title: 'Pure phugoid', text: 'x₀ = Re(ε·v_PH), scaled to ΔV₀ = 2 m/s. A slow exchange of speed and height, α almost constant. Press T for the free-flight view. (Linear model.)', answer: 'No — α stays almost constant.', compute: (c) => { const p = pt(c); const pb = modalPlayback(p, c.lab.pureIC(p, 'PH'), 100, 'linear model, pure PH'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb, viewHint: 'free' }; } },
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
      { title: 'Same pulse, SAS on', text: 'The SP is now well damped; the elevator gauge shows the extra feedback activity. Light trace = SAS off.', answer: 'More: the feedback works the elevator.', takeaway: 'Feedback rewrites the A matrix — the poles go where we place them.', compute: (c) => {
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
      { title: 'Predict', text: `A 1−cos vertical gust, W_g = ${GUST.ampMps} m/s up, L_g = ${GUST.lengthM} m. It enters only through the air-relative velocity.`, predict: 'Will a short vertical gust wake up the short period, the phugoid, or both?', compute: (c) => { const p = pt(c); return { point: p, poles: p.modes, playback: staticPlayback(p) }; } },
      { title: 'Gust, SAS off', text: 'The smoke lines bend as the gust passes; α jumps first.', compute: (c) => { const p = pt(c); const pb = fromTrace(c.lab.gust(p, GUST, 70), 'nonlinear 6-DOF, SAS off'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb }; } },
      { title: 'Both modes', text: 'The response shows the fast SP wiggle and then the slow phugoid.', answer: 'Both.', compute: (c) => { const p = pt(c); const pb = fromTrace(c.lab.gust(p, GUST, 70), 'nonlinear 6-DOF, SAS off'); pb.autoRate = true; return { point: p, poles: p.modes, playback: pb }; } },
      { title: 'Same gust, SAS on', text: 'C turns the SAS on; the same gust replays. Light = off, dark = on.', takeaway: 'A disturbance wakes up the same modes; the controller decides how long they last.', compute: (c) => {
        const p = pt(c); const s = sasFor(c, p);
        const on = fromTrace(c.lab.gust(p, GUST, 70, c.sas ? s.K : undefined), c.sas ? 'nonlinear 6-DOF, SAS on' : 'nonlinear 6-DOF, SAS off');
        on.compare = fromTrace(c.lab.gust(p, GUST, 70), 'SAS off'); on.autoRate = true;
        return { point: p, poles: p.modes, polesCl: c.sas ? s.modesCl : undefined, sasDesign: s, showController: true, playback: on };
      } },
    ],
  },
];
