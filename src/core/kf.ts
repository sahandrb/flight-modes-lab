// MIT — Kalman-filter lesson model: GTM longitudinal dynamics + vertical gust state + pitch-gyro bias,
// NASA AirSTAR T2 sensor noise. Mirrors validation/gtm_ctl.py (independent Python/scipy reference).
//
// Sources / assumptions (all numbers UNVALIDATED until checked in MATLAB/Simulink):
//  * sensor σ and biases: NASA GTM_DesignSim gtm_design/config/NoiseParams_T2.m — std "estimated from T2 flight 3,
//    card 3, using smoo.m"; biases "from T2 flight 3, card 3, wavetrain 18 using Data Compatibility Analysis".
//  * turbulence: MIL-F-8785C low-altitude Dryden values (L_w = h, σ_w = 0.1·W20, W20 = 15 kt "light"),
//    approximated by a first-order Gauss–Markov process (ASSUMPTION — Dryden w is second order).
//  * 50 Hz filter rate, gyro-bias random walk, initial covariance, n_z at the CG: ASSUMED.
import { Matrix, EigenvalueDecomposition } from 'ml-matrix';
import { airState, type Eom } from './eom';
import type { LinPoint } from './lab';
import { D2R, FT } from './units';
import { discretise, diag, rng, Kf, type KfModel, type Mat } from './ctl';
import { simulateNonlinear, type Trace } from './sim';

export const KT = 0.514444; // m/s per knot
export const KF_DT = 0.02;
export const L_W = 800 * FT;
export const SIG_W = 0.1 * 15 * KT;
export const Q_BIAS = (0.002 * D2R) ** 2;
/** NoiseParams_T2.m: KTAS 0.06 kt, α vane 0.031°, MIDG q 0.4737°/s, MIDG θ 0.02°, MIDG n_z 0.0068 g. */
export const R_SIG = [0.06 * KT, 0.031 * D2R, 0.4737 * D2R, 0.02 * D2R, 0.0068];
/** Model-uncertainty process noise (continuous intensities on V̇, α̇, q̇, θ̇): ASSUMED tuning that covers
 *  linear-vs-nonlinear mismatch. [m²/s³, rad²/s, rad²/s³, rad²/s] */
export const Q_MODEL = [0.05 ** 2, (0.2 * D2R) ** 2, (1.0 * D2R) ** 2, (0.05 * D2R) ** 2];
export const P0_SIG = [1.0, 1 * D2R, 2 * D2R, 1 * D2R, SIG_W, 0.5 * D2R];
/** NoiseParams_T2.m biases (applied as UNMODELLED truth errors in the last step). n_z sign convention assumed. */
export const NASA_BIAS = { ktasMps: 0.07 * KT, thetaRad: -0.09 * D2R, nz: 0.00086, qMidgRad: -0.0115 * D2R, qMag3Rad: 0.1547 * D2R };
export const STATE_NAMES = ['ΔV', 'Δα', 'q', 'Δθ', 'w_g', 'b_q'];
export const MEAS_NAMES = ['V (pitot)', 'α vane', 'q gyro', 'θ (MIDG)', 'n_z'];

/** Measurement function: y = [V_air m/s, α_air rad, q rad/s, θ rad, n_z g] (n_z = −f_z/g, ≈ +1 in level flight). */
export function measure(eom: Eom, x: ArrayLike<number>, de: number, thr: number, da: number, dr: number, windNED: [number, number, number]) {
  const a = airState(x, windNED);
  const fm = eom.veh.forces({ V: a.V, alphaDeg: a.alphaDeg, betaDeg: a.betaDeg, p: x[3], q: x[4], r: x[5], hM: x[11] }, { de, thr, da, dr }, [x[3], x[4], x[5]]);
  return [a.V, a.alphaDeg * D2R, x[4], x[7], -fm.F[2] / (eom.veh.mass * eom.veh.g)];
}

export interface KfLesson extends KfModel { Aaug: Mat; y0: number[]; P0: Mat; aG: number }
export function buildKf(p: LinPoint): KfLesson {
  const eom = p.eom, tr = p.trim, x0 = tr.x, V0 = Math.hypot(x0[0], x0[2]), a0 = Math.atan2(x0[2], x0[0]);
  const z0 = [V0, a0, 0, x0[7], 0];
  const yz = (z: number[], de: number) => {
    const x = Float64Array.from(x0); x[0] = z[0] * Math.cos(z[1]); x[1] = 0; x[2] = z[0] * Math.sin(z[1]); x[4] = z[2]; x[7] = z[3];
    return measure(eom, x, de, tr.thr, tr.da ?? 0, tr.dr ?? 0, [0, 0, -z[4]]);
  };
  const y0 = yz(z0, tr.de);
  const H5: Mat = Array.from({ length: 5 }, () => new Array(5).fill(0));
  for (let j = 0; j < 5; j++) {
    const h = 1e-5 * (1 + Math.abs(z0[j])), zp = z0.slice(), zm = z0.slice(); zp[j] += h; zm[j] -= h;
    const yp = yz(zp, tr.de), ym = yz(zm, tr.de);
    for (let i = 0; i < 5; i++) H5[i][j] = (yp[i] - ym[i]) / (2 * h);
  }
  const hd = 1e-4, yp = yz(z0, tr.de + hd), ym = yz(z0, tr.de - hd);
  const D = yp.map((v, i) => [(v - ym[i]) / (2 * hd) / D2R]);
  const aG = V0 / L_W;
  const A = p.A, Aaug: Mat = Array.from({ length: 6 }, () => new Array(6).fill(0));
  for (let i = 0; i < 4; i++) { for (let j = 0; j < 4; j++) Aaug[i][j] = A[i][j]; Aaug[i][4] = p.Bg[i]; }
  Aaug[4][4] = -aG;
  const B: Mat = [[p.B[0]], [p.B[1]], [p.B[2]], [p.B[3]], [0], [0]];
  const G: Mat = diag([1, 1, 1, 1, 1, 1]);
  const { Phi, Qd, Gam } = discretise(Aaug, B, G, diag([...Q_MODEL, 2 * aG * SIG_W * SIG_W, Q_BIAS]), KF_DT);
  const H: Mat = H5.map((r, i) => [...r, i === 2 ? 1 : 0]);
  return { Aaug, Phi, Qd, Gam, H, D, R: diag(R_SIG.map((s) => s * s)), y0, P0: diag(P0_SIG.map((s) => s * s)), aG };
}

/** Symmetric square root (for sampling from a possibly near-singular covariance). */
export function sqrtSym(A: Mat): Mat {
  const e = new EigenvalueDecomposition(new Matrix(A), { assumeSymmetric: true });
  const V = e.eigenvectorMatrix, d = e.realEigenvalues.map((l) => Math.sqrt(Math.max(l, 0)));
  return V.mmul(Matrix.diag(d)).mmul(V.transpose()).to2DArray();
}
const mv = (A: Mat, x: number[]) => A.map((r) => r.reduce((s, v, j) => s + v * x[j], 0));
/** Lesson/test elevator excitation: 1° doublet (0.5 s halves) every 10 s starting at t = 1 s (same as gtm_ctl.py). */
export const kfElevatorRad = (t: number) => { const m = t % 10; return m >= 1 && m < 1.5 ? D2R : m >= 1.5 && m < 2 ? -D2R : 0; };

/** Monte-Carlo NEES/NIS on the linear model (truth = the filter's own model → a consistent filter gives E[NEES] = 6). */
export function kfMonteCarlo(k: KfLesson, runs: number, steps: number, seed = 7) {
  const R = rng(seed), Lq = sqrtSym(k.Qd), Lr = k.R.map((r, i) => r.map((v, j) => (i === j ? Math.sqrt(v) : 0)));
  const nees = new Float64Array(steps), nis = new Float64Array(steps);
  for (let r = 0; r < runs; r++) {
    let x = P0_SIG.map((s) => s * R.n());
    const f = new Kf(k, new Array(6).fill(0), k.P0);
    for (let s = 0; s < steps; s++) {
      const u = [kfElevatorRad(s * KF_DT)];
      x = mv(k.Phi, x).map((v, i) => v + k.Gam[i][0] * u[0]);
      const wq = mv(Lq, Array.from({ length: 6 }, () => R.n())); x = x.map((v, i) => v + wq[i]);
      f.predict(u);
      const vr = mv(Lr, Array.from({ length: 5 }, () => R.n()));
      const y = mv(k.H, x).map((v, i) => v + k.D[i][0] * u[0] + vr[i]);
      f.update(y, u);
      nees[s] += f.nees(x) / runs; nis[s] += f.nis() / runs;
    }
  }
  return { nees, nis, runs, steps };
}

export interface KfTrace {
  t: Float64Array; truth: Float64Array[]; est: Float64Array[]; sig: Float64Array[]; meas: Float64Array[]; nees: Float64Array; nis: Float64Array;
  biasTruthQ: number; unmodelled: boolean;
}
/**
 * Filter running on the NONLINEAR 6-DOF truth flying through random turbulence (same Gauss–Markov gust law).
 * Truth deviations use inertial V, α (as the linear model's states); sensors see air-relative values.
 */
export function kfNonlinear(p: LinPoint, k: KfLesson, opts: { duration: number; seed: number; biasQ: number; unmodelled?: boolean }): { kf: KfTrace; trace: Trace } {
  const R = rng(opts.seed), n = Math.round(opts.duration / KF_DT) + 1;
  const ph = Math.exp(-k.aG * KF_DT), sw = SIG_W * Math.sqrt(1 - ph * ph);
  const wg = new Float64Array(n + 2); wg[0] = SIG_W * R.n();
  for (let i = 1; i < wg.length; i++) wg[i] = ph * wg[i - 1] + sw * R.n();
  const sb = Math.sqrt(Q_BIAS * KF_DT); const bq = new Float64Array(n + 2); bq[0] = opts.biasQ;
  for (let i = 1; i < bq.length; i++) bq[i] = bq[i - 1] + sb * R.n();
  const F = () => new Float64Array(n), out: KfTrace = { t: F(), truth: STATE_NAMES.map(F), est: STATE_NAMES.map(F), sig: STATE_NAMES.map(F), meas: MEAS_NAMES.map(F), nees: F(), nis: F(), biasTruthQ: opts.biasQ, unmodelled: !!opts.unmodelled };
  const f = new Kf(k, new Array(6).fill(0), k.P0);
  const tr = p.trim, V0 = Math.hypot(tr.x[0], tr.x[2]), a0 = Math.atan2(tr.x[2], tr.x[0]);
  const ub = opts.unmodelled ? [NASA_BIAS.ktasMps, 0, 0, NASA_BIAS.thetaRad, NASA_BIAS.nz] : [0, 0, 0, 0, 0];
  let j = 0, uPrev = [0];
  const trace = simulateNonlinear(p.eom, {
    trim: tr, duration: opts.duration, sampleEvery: Math.round(KF_DT * 200),
    elevator: undefined, gustFn: (t) => wg[Math.min(wg.length - 1, Math.floor(t / KF_DT + 1e-9))],
    deFn: (t: number) => kfElevatorRad(t) / D2R,
    onSample: (t, x, de, wind) => {
      if (j >= n) return;
      const u = [(de - tr.de) * D2R];
      const truth = [Math.hypot(x[0], x[2]) - V0, Math.atan2(x[2], x[0]) - a0, x[4], x[7] - tr.x[7], -wind[2], bq[j]];
      const y = measure(p.eom, x, de, tr.thr, tr.da ?? 0, tr.dr ?? 0, wind).map((v, i) => v - k.y0[i] + ub[i] + R_SIG[i] * R.n());
      y[2] += bq[j];
      if (j > 0) f.predict(uPrev);
      uPrev = u;
      f.update(y, u);
      out.t[j] = t;
      for (let i = 0; i < 6; i++) { out.truth[i][j] = truth[i]; out.est[i][j] = f.x[i]; out.sig[i][j] = Math.sqrt(f.P.get(i, i)); }
      for (let i = 0; i < 5; i++) out.meas[i][j] = y[i];
      out.nees[j] = f.nees(truth); out.nis[j] = f.nis();
      j++;
    },
  });
  return { kf: out, trace };
}

/** 95 % band of the mean of `runs` χ²_n variables (Wilson–Hilferty approximation of the χ² quantiles). */
export function chi2Band(n: number, runs: number): [number, number] {
  const k = n * runs, q = (z: number) => k * (1 - 2 / (9 * k) + z * Math.sqrt(2 / (9 * k))) ** 3 / runs;
  return [q(-1.959964), q(1.959964)];
}
