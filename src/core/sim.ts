// MIT — nonlinear (RK4, dt = 1/200 s like NASA MWS.Timestep) and linear/modal simulation.
import { NX, IX, type Eom, airState } from './eom';
import { D2R, R2D } from './units';
import { eig4, type M4 } from './linear';
import type { TrimResult } from './trim';
import { ACT, servoStep } from './actuators';

export const DT = 1 / 200;

export interface ElevatorCmd { kind: 'none' | 'pulse' | 'doublet'; ampDeg: number; widthS: number; t0: number }
export interface Gust { ampMps: number; lengthM: number; t0: number } // 1-cos vertical gust, positive up
export interface Feedback { K: number[]; } // δe = δe_trim + cmd − K·Δx, x = [V, α, q, θ] (SI, rad) → δe in rad

export function elevatorCmdDeg(c: ElevatorCmd | undefined, t: number): number {
  if (!c || c.kind === 'none') return 0;
  const s = t - c.t0;
  if (s < 0) return 0;
  if (c.kind === 'pulse') return s < c.widthS ? c.ampDeg : 0;
  if (s < c.widthS) return c.ampDeg;
  if (s < 2 * c.widthS) return -c.ampDeg;
  return 0;
}
export function gustUp(g: Gust | undefined, t: number, V0: number): number {
  if (!g) return 0;
  const T = g.lengthM / V0, s = t - g.t0;
  if (s < 0 || s > T) return 0;
  return 0.5 * g.ampMps * (1 - Math.cos((2 * Math.PI * s) / T));
}

export interface Trace {
  t: Float64Array; V: Float64Array; alpha: Float64Array; q: Float64Array; theta: Float64Array; de: Float64Array;
  h: Float64Array; xN: Float64Array; gamma: Float64Array; wg: Float64Array; deCmd: Float64Array; deFb: Float64Array; sat: Uint8Array;
  CL: Float64Array; // aerodynamic lift coefficient (wind axes, from the engine's CX, CZ)
}
const mk = (n: number): Trace => ({ t: new Float64Array(n), V: new Float64Array(n), alpha: new Float64Array(n), q: new Float64Array(n), theta: new Float64Array(n), de: new Float64Array(n), h: new Float64Array(n), xN: new Float64Array(n), gamma: new Float64Array(n), wg: new Float64Array(n), deCmd: new Float64Array(n), deFb: new Float64Array(n), sat: new Uint8Array(n), CL: new Float64Array(n) });

export interface NonlinearRun {
  trim: TrimResult; duration: number; x0Delta?: number[]; // Δ[V, α(rad), q, θ] added to trim
  elevator?: ElevatorCmd; gust?: Gust; feedback?: Feedback;
  longitudinalOnly?: boolean; // freeze v,p,r,φ,ψ,yE (lateral trim with aileron/rudder not modelled)
  sampleEvery?: number;
  deFn?: (t: number) => number; // optional extra elevator schedule [deg] (added to `elevator`)
  servoLag?: boolean; // NASA 5 Hz first-order servo (default off; position ±30° and 300 °/s rate limits always on)
  gustFn?: (t: number) => number; // optional extra vertical gust [m/s, up], e.g. random turbulence (added to `gust`)
  onSample?: (t: number, x: Float64Array, de: number, windNED: [number, number, number]) => void; // called at every sample
}

/** Nonlinear 6-DOF simulation. Elevator clamps at the vehicle limit; δe is held per RK4 step (zero-order hold). */
export function simulateNonlinear(eom: Eom, run: NonlinearRun): Trace {
  const gu = (g: Gust | undefined, t: number, V: number) => gustUp(g, t, V) + (run.gustFn ? run.gustFn(t) : 0);
  const tr = run.trim, V0 = tr.V, lim = eom.veh.elevatorLimitDeg;
  const x = Float64Array.from(tr.x);
  const a0 = tr.alphaDeg * D2R;
  if (run.x0Delta) {
    const [dV, da, dq, dth] = run.x0Delta;
    const V = V0 + dV, a = a0 + da;
    x[0] = V * Math.cos(a); x[2] = V * Math.sin(a); x[4] += dq; x[7] += dth;
  }
  const steps = Math.round(run.duration / DT), every = run.sampleEvery ?? 1;
  const out = mk(Math.floor(steps / every) + 1);
  const k1 = new Float64Array(NX), k2 = new Float64Array(NX), k3 = new Float64Array(NX), k4 = new Float64Array(NX), xs = new Float64Array(NX);
  const lonOnly = run.longitudinalOnly ?? true;
  const fz = (xx: Float64Array, u: any, d: Float64Array) => {
    eom.f(xx, u, d);
    if (lonOnly) { d[IX.v] = 0; d[IX.p] = 0; d[IX.r] = 0; d[IX.phi] = 0; d[IX.psi] = 0; d[IX.yE] = 0; }
    return d;
  };
  let dePos = tr.de;
  const control = (t: number, xx: Float64Array) => {
    const air = airState(xx, [0, 0, -gu(run.gust, t, V0)]);
    const cmd = elevatorCmdDeg(run.elevator, t) + (run.deFn ? run.deFn(t) : 0);
    let fb = 0;
    if (run.feedback) {
      // feedback uses inertial-frame states (sensor-free idealisation): V, α from body velocity (no gust), q, θ
      const V = Math.hypot(xx[0], xx[2]), a = Math.atan2(xx[2], xx[0]);
      const dx = [V - V0, a - a0, xx[4], xx[7] - tr.x[7]];
      fb = -run.feedback.K.reduce((s, k, i) => s + k * dx[i], 0) * R2D;
    }
    const raw = tr.de + cmd + fb;
    const sv = servoStep(dePos, raw, { lo: -lim, hi: lim, rateDegS: ACT.elevator.rateDegS }, DT, !!run.servoLag);
    dePos = sv.y;
    return { de: sv.y, cmd, fb, sat: sv.posSat || sv.rateSat, air };
  };
  let j = 0;
  for (let n = 0; n <= steps; n++) {
    const t = n * DT;
    const c = control(t, x);
    if (n % every === 0) {
      out.t[j] = t; out.V[j] = c.air.V; out.alpha[j] = c.air.alphaDeg; out.q[j] = x[4] * R2D; out.theta[j] = x[7] * R2D;
      out.de[j] = c.de; out.deCmd[j] = c.cmd; out.deFb[j] = c.fb; out.sat[j] = c.sat ? 1 : 0;
      out.h[j] = x[11]; out.xN[j] = x[9]; out.wg[j] = gu(run.gust, t, V0);
      const ax = eom.aux(x, { de: c.de, thr: tr.thr, da: tr.da ?? 0, dr: tr.dr ?? 0, windNED: [0, 0, -out.wg[j]] }) as any, ar = ax.alphaDeg * D2R;
      run.onSample?.(t, x, c.de, [0, 0, -out.wg[j]]);
      out.CL[j] = -ax.CZ * Math.cos(ar) + ax.CX * Math.sin(ar);
      const vd = Math.hypot(x[0], x[2]); // γ ≈ θ − α_inertial (wings level)
      out.gamma[j] = (x[7] - Math.atan2(x[2], x[0])) * R2D; void vd;
      j++;
    }
    if (n === steps) break;
    const u = (tt: number) => ({ de: c.de, thr: tr.thr, da: tr.da ?? 0, dr: tr.dr ?? 0, windNED: [0, 0, -gu(run.gust, tt, V0)] as [number, number, number] });
    fz(x, u(t), k1);
    for (let i = 0; i < NX; i++) xs[i] = x[i] + 0.5 * DT * k1[i];
    fz(xs, u(t + DT / 2), k2);
    for (let i = 0; i < NX; i++) xs[i] = x[i] + 0.5 * DT * k2[i];
    fz(xs, u(t + DT / 2), k3);
    for (let i = 0; i < NX; i++) xs[i] = x[i] + DT * k3[i];
    fz(xs, u(t + DT), k4);
    for (let i = 0; i < NX; i++) x[i] += (DT / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }
  return out;
}

// ---------- complex helpers for modal solutions ----------
type C = [number, number];
const cmul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const cexp = (a: C): C => { const e = Math.exp(a[0]); return [e * Math.cos(a[1]), e * Math.sin(a[1])]; };

/** Complex eigen-decomposition (eigenvalues + right eigenvectors) of a real 4x4. */
export function complexEig(A: M4) {
  const { re, im, V } = eig4(A);
  const lam: C[] = [], vec: C[][] = [];
  for (let i = 0; i < 4; i++) {
    lam.push([re[i], im[i]]);
    if (Math.abs(im[i]) < 1e-12) vec.push(V.map((r) => [r[i], 0] as C));
    else if (im[i] > 0) vec.push(V.map((r) => [r[i], r[i + 1]] as C));
    else vec.push(V.map((r) => [r[i - 1], -r[i]] as C));
  }
  return { lam, vec };
}

function solveComplex(M: C[][], b: C[]): C[] {
  const n = b.length, A = M.map((r, i) => [...r.map((v) => [...v] as C), [...b[i]] as C]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.hypot(...A[r][c]) > Math.hypot(...A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    const d = A[c][c], dd = d[0] * d[0] + d[1] * d[1], inv: C = [d[0] / dd, -d[1] / dd];
    for (let j = c; j <= n; j++) A[c][j] = cmul(A[c][j], inv);
    for (let r = 0; r < n; r++) if (r !== c) { const k = A[r][c]; for (let j = c; j <= n; j++) { const t = cmul(k, A[c][j]); A[r][j] = [A[r][j][0] - t[0], A[r][j][1] - t[1]]; } }
  }
  return A.map((r) => r[n]);
}

/** Free response x(t) = Σ_i c_i v_i e^{λ_i t}, split into SP and PH parts (exact, linear). */
export function modalFreeResponse(A: M4, x0: number[], times: Float64Array) {
  const { lam, vec } = complexEig(A);
  const Vm: C[][] = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((k) => vec[k][r]));
  const cc = solveComplex(Vm, x0.map((v) => [v, 0] as C));
  const mag = lam.map((l) => Math.hypot(l[0], l[1]));
  const order = [0, 1, 2, 3].sort((a, b) => mag[b] - mag[a]);
  const spIdx = order.slice(0, 2), phIdx = order.slice(2);
  const n = times.length;
  const part = (idx: number[]) => {
    const o = [0, 1, 2, 3].map(() => new Float64Array(n));
    for (let k = 0; k < n; k++) for (const i of idx) {
      const e = cmul(cc[i], cexp([lam[i][0] * times[k], lam[i][1] * times[k]]));
      for (let r = 0; r < 4; r++) o[r][k] += cmul(e, vec[i][r])[0];
    }
    return o;
  };
  const sp = part(spIdx), ph = part(phIdx);
  const total = [0, 1, 2, 3].map((r) => Float64Array.from(sp[r], (v, k) => v + ph[r][k]));
  return { sp, ph, total, coeff: cc, lam, spIdx, phIdx };
}

/** Linear forced response by RK4 on ẋ = A x + B δe + Bg w_g (perturbations, SI rad). */
export function simulateLinear(A: M4, B: number[], Bg: number[], x0: number[], duration: number, deRad: (t: number) => number, wg: (t: number) => number, K?: number[]) {
  const steps = Math.round(duration / DT), out = { t: new Float64Array(steps + 1), x: [0, 1, 2, 3].map(() => new Float64Array(steps + 1)), de: new Float64Array(steps + 1) };
  let x = [...x0];
  const u = (t: number, xx: number[]) => deRad(t) - (K ? K.reduce((s, k, i) => s + k * xx[i], 0) : 0);
  const f = (t: number, xx: number[]) => { const d = u(t, xx), g = wg(t); return A.map((row, i) => row.reduce((s, a, j) => s + a * xx[j], 0) + B[i] * d + Bg[i] * g); };
  for (let n = 0; n <= steps; n++) {
    const t = n * DT; out.t[n] = t; for (let i = 0; i < 4; i++) out.x[i][n] = x[i]; out.de[n] = u(t, x);
    const k1 = f(t, x), k2 = f(t + DT / 2, x.map((v, i) => v + DT / 2 * k1[i])), k3 = f(t + DT / 2, x.map((v, i) => v + DT / 2 * k2[i])), k4 = f(t + DT, x.map((v, i) => v + DT * k3[i]));
    x = x.map((v, i) => v + DT / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  }
  return out;
}

/** Pure-mode initial condition: Re(ε v) scaled so that component `comp` equals `amount`. */
export function pureModeIC(A: M4, mode: 'SP' | 'PH', comp: number, amount: number): number[] {
  const { lam, vec } = complexEig(A);
  const mag = lam.map((l) => Math.hypot(l[0], l[1]));
  const order = [0, 1, 2, 3].sort((a, b) => mag[b] - mag[a]);
  const i = (mode === 'SP' ? order.slice(0, 2) : order.slice(2)).find((k) => lam[k][1] > 0)!;
  const v = vec[i];
  // rotate phase so that component `comp` is real: ε = conj(v_comp)/|v_comp|
  const vc = v[comp], m = Math.hypot(vc[0], vc[1]);
  const eps: C = [vc[0] / m, -vc[1] / m];
  const x = v.map((z) => cmul(eps, z)[0]);
  const s = amount / x[comp];
  return x.map((z) => z * s);
}
