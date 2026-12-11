// MIT — control and estimation tools for lessons 9–11: continuous LQR (CARE), cost via Lyapunov,
// matrix exponential, Van Loan discretisation, discrete Kalman filter, seeded RNG.
// Independent of the Python reference (validation/gtm_ctl.py, scipy) that the tests compare against.
import { Matrix, inverse, solve, EigenvalueDecomposition, CholeskyDecomposition } from 'ml-matrix';
import { D2R } from './units';

export type Mat = number[][];
const M = (a: Mat) => new Matrix(a);
const I = (n: number) => Matrix.eye(n, n);

/** Lyapunov  A X + X Aᵀ + C = 0  by the Kronecker form (n ≤ 6 here, so (n²)² ≤ 1296 entries). */
export function lyap(A: Mat, C: Mat): Mat {
  const n = A.length, N = n * n;
  const K = Matrix.zeros(N, N);
  // vec(A X + X Aᵀ) = (I⊗A + A⊗I) vec(X), column-major vec
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
    K.set(j * n + i, j * n + k, K.get(j * n + i, j * n + k) + A[i][k]); // (I⊗A): X[k][j] → row (i,j)
    K.set(j * n + i, k * n + i, K.get(j * n + i, k * n + i) + A[j][k]); // (A⊗I): X[i][k]
  }
  const c = new Matrix(N, 1);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c.set(j * n + i, 0, -C[i][j]);
  const x = solve(K, c);
  const X: Mat = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => x.get(j * n + i, 0)));
  return X.map((r, i) => r.map((v, j) => 0.5 * (v + X[j][i])));
}

/**
 * Continuous algebraic Riccati equation  AᵀP + PA − PBR⁻¹BᵀP + Q = 0.
 * Matrix-sign-function iteration on the Hamiltonian (determinant scaling) for an initial stabilising P,
 * then Kleinman–Newton refinement (Lyapunov solves) to machine precision.
 */
export function care(A: Mat, B: Mat, Q: Mat, R: Mat): { P: Mat; K: Mat; iterations: number } {
  const n = A.length;
  const Am = M(A), Bm = M(B), Ri = inverse(M(R)), G = Bm.mmul(Ri).mmul(Bm.transpose());
  const H = Matrix.zeros(2 * n, 2 * n);
  H.setSubMatrix(Am, 0, 0); H.setSubMatrix(G.clone().mul(-1), 0, n); H.setSubMatrix(M(Q).mul(-1), n, 0); H.setSubMatrix(Am.transpose().mul(-1), n, n);
  let Z = H.clone(), it = 0;
  for (; it < 100; it++) {
    const Zi = inverse(Z);
    const c = Math.pow(Math.abs(luDet(Z)), -1 / (2 * n));
    const Zn = Z.clone().mul(c).add(Zi.clone().mul(1 / c)).mul(0.5);
    const d = Zn.clone().sub(Z).norm('frobenius') / Zn.norm('frobenius');
    Z = Zn; if (d < 1e-13) break;
  }
  const W11 = Z.subMatrix(0, n - 1, 0, n - 1), W12 = Z.subMatrix(0, n - 1, n, 2 * n - 1), W21 = Z.subMatrix(n, 2 * n - 1, 0, n - 1), W22 = Z.subMatrix(n, 2 * n - 1, n, 2 * n - 1);
  const lhs = Matrix.zeros(2 * n, n), rhs = Matrix.zeros(2 * n, n);
  lhs.setSubMatrix(W12, 0, 0); lhs.setSubMatrix(W22.clone().add(I(n)), n, 0);
  rhs.setSubMatrix(W11.clone().add(I(n)).mul(-1), 0, 0); rhs.setSubMatrix(W21.clone().mul(-1), n, 0);
  let P = solve(lhs, rhs, true).to2DArray();
  P = P.map((r, i) => r.map((v, j) => 0.5 * (v + P[j][i])));
  // Kleinman–Newton: K = R⁻¹BᵀP, (A − BK)ᵀP⁺ + P⁺(A − BK) + Q + KᵀRK = 0
  for (let k = 0; k < 6; k++) {
    const K = Ri.mmul(Bm.transpose()).mmul(M(P));
    const Acl = Am.clone().sub(Bm.mmul(K));
    const C = M(Q).add(K.transpose().mmul(M(R)).mmul(K));
    const Pn = lyap(Acl.transpose().to2DArray(), C.to2DArray());
    const d = M(Pn).sub(M(P)).norm('frobenius') / M(Pn).norm('frobenius');
    P = Pn; it++; if (d < 1e-14) break;
  }
  const K = Ri.mmul(Bm.transpose()).mmul(M(P)).to2DArray();
  return { P, K, iterations: it };
}
function luDet(A: Matrix): number {
  // determinant by Gaussian elimination with partial pivoting
  const a = A.to2DArray(), n = a.length; let det = 1;
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    if (a[p][c] === 0) return 0;
    if (p !== c) { [a[p], a[c]] = [a[c], a[p]]; det = -det; }
    det *= a[c][c];
    for (let r = c + 1; r < n; r++) { const f = a[r][c] / a[c][c]; for (let k = c; k < n; k++) a[r][k] -= f * a[c][k]; }
  }
  return det;
}

export const mmul = (A: Mat, B: Mat) => M(A).mmul(M(B)).to2DArray();
export const msub = (A: Mat, B: Mat) => A.map((r, i) => r.map((v, j) => v - B[i][j]));
export const tr = (A: Mat) => A[0].map((_, j) => A.map((r) => r[j]));
export const diag = (d: number[]) => d.map((v, i) => d.map((_, j) => (i === j ? v : 0)));
export function eigs(A: Mat): { re: number; im: number }[] {
  const e = new EigenvalueDecomposition(M(A));
  return e.realEigenvalues.map((re, i) => ({ re, im: e.imaginaryEigenvalues[i] })).sort((a, b) => a.re - b.re || a.im - b.im);
}

// ---------- LQR lesson set-up (mirrors validation/gtm_ctl.py) ----------
export const LON_XMAX = [1.0, 1 * D2R, 5 * D2R, 2 * D2R]; // V [m/s], α, q, θ [rad] — Bryson's rule: Q_ii = 1/x_max²
export const LON_UMAX = [2 * D2R];
export const LAT_XMAX = [1 * D2R, 10 * D2R, 5 * D2R, 5 * D2R]; // β, p, r, φ
export const LAT_UMAX = [5 * D2R, 5 * D2R]; // δa, δr
/** s = log10 multipliers, one per state and the last one for R (all inputs). */
export function brysonWeights(xmax: number[], umax: number[], s: number[]) {
  return { Q: diag(xmax.map((x, i) => 10 ** s[i] / (x * x))), R: diag(umax.map((u) => 10 ** s[s.length - 1] / (u * u))) };
}
export interface LqrDesign { K: Mat; P: Mat; Acl: Mat; poles: { re: number; im: number }[]; Q: Mat; R: Mat }
export function lqr(A: Mat, B: Mat, Q: Mat, R: Mat): LqrDesign {
  const { P, K } = care(A, B, Q, R);
  const Acl = msub(A, mmul(B, K));
  return { K, P, Acl, poles: eigs(Acl), Q, R };
}
/** Quadratic cost matrix S of any stabilising u = −Kx:  J = x₀ᵀ S x₀. */
export function costMatrix(A: Mat, B: Mat, K: Mat, Q: Mat, R: Mat): Mat {
  const Acl = msub(A, mmul(B, K));
  const C = M(Q).add(M(tr(K)).mmul(M(R)).mmul(M(K))).to2DArray();
  return lyap(tr(Acl), C);
}

// ---------- matrix exponential and discretisation ----------
export function expm(A: Mat): Mat {
  const n = A.length; const nm = M(A).norm('frobenius');
  const s = Math.max(0, Math.ceil(Math.log2(nm / 0.25)));
  const As = M(A).mul(1 / 2 ** s);
  let E = I(n), T = I(n);
  for (let k = 1; k <= 18; k++) { T = T.mmul(As).mul(1 / k); E = E.add(T); }
  for (let k = 0; k < s; k++) E = E.mmul(E);
  return E.to2DArray();
}
/** Van Loan: Φ = e^{AΔt}, Qd = ∫₀^Δt e^{Aτ} G Qc Gᵀ e^{Aᵀτ} dτ, Γ = ∫₀^Δt e^{Aτ} dτ B (zero-order hold). */
export function discretise(A: Mat, B: Mat, G: Mat, Qc: Mat, dt: number) {
  const n = A.length, GQG = mmul(mmul(G, Qc), tr(G));
  const Mv = Array.from({ length: 2 * n }, (_, i) => Array.from({ length: 2 * n }, (_, j) =>
    (i < n && j < n ? -A[i][j] : i < n && j >= n ? GQG[i][j - n] : i >= n && j >= n ? A[j - n][i - n] : 0) * dt));
  const E = expm(Mv);
  const Phi = tr(E.slice(n).map((r) => r.slice(n)));
  const E12 = E.slice(0, n).map((r) => r.slice(n));
  let Qd = mmul(Phi, E12); Qd = Qd.map((r, i) => r.map((v, j) => 0.5 * (v + Qd[j][i])));
  const m = B[0].length;
  const Mb = Array.from({ length: n + m }, (_, i) => Array.from({ length: n + m }, (_, j) => (i < n ? (j < n ? A[i][j] : B[i][j - n]) * dt : 0)));
  const Eb = expm(Mb);
  const Gam = Eb.slice(0, n).map((r) => r.slice(n));
  return { Phi, Qd, Gam };
}

// ---------- discrete Kalman filter ----------
export interface KfModel { Phi: Mat; Gam: Mat; Qd: Mat; H: Mat; D: Mat; R: Mat }
export class Kf {
  x: number[]; P: Matrix; private m: { Phi: Matrix; Gam: Matrix; Qd: Matrix; H: Matrix; D: Matrix; R: Matrix };
  nu: number[] = []; S: Matrix | null = null;
  constructor(model: KfModel, x0: number[], P0: Mat) {
    this.m = { Phi: M(model.Phi), Gam: M(model.Gam), Qd: M(model.Qd), H: M(model.H), D: M(model.D), R: M(model.R) };
    this.x = x0.slice(); this.P = M(P0);
  }
  predict(u: number[]) {
    const { Phi, Gam, Qd } = this.m;
    this.x = Phi.mmul(Matrix.columnVector(this.x)).add(Gam.mmul(Matrix.columnVector(u))).to1DArray();
    this.P = Phi.mmul(this.P).mmul(Phi.transpose()).add(Qd);
  }
  update(y: number[], u: number[]) {
    const { H, D, R } = this.m; const n = this.x.length;
    const yhat = H.mmul(Matrix.columnVector(this.x)).add(D.mmul(Matrix.columnVector(u))).to1DArray();
    this.nu = y.map((v, i) => v - yhat[i]);
    this.S = H.mmul(this.P).mmul(H.transpose()).add(R);
    const K = this.P.mmul(H.transpose()).mmul(inverse(this.S));
    this.x = Matrix.columnVector(this.x).add(K.mmul(Matrix.columnVector(this.nu))).to1DArray();
    const IKH = I(n).sub(K.mmul(H));
    this.P = IKH.mmul(this.P).mmul(IKH.transpose()).add(K.mmul(R).mmul(K.transpose())); // Joseph form
  }
  nees(xTrue: number[]) { const e = xTrue.map((v, i) => v - this.x[i]); return quad(this.P, e); }
  nis() { return this.S ? quad(this.S, this.nu) : NaN; }
}
function quad(P: Matrix, e: number[]) { const s = solve(P, Matrix.columnVector(e)).to1DArray(); return e.reduce((a, v, i) => a + v * s[i], 0); }

/** Steady-state predicted covariance of the filter DARE by the structure-preserving doubling algorithm
 *  (dual control form A = Φᵀ, G = HᵀR⁻¹H, H = Qd); quadratic convergence even for weakly observable states. */
export function kfSteadyState(m: KfModel) {
  const n = m.Phi.length;
  let A = M(m.Phi).transpose(), G = M(m.H).transpose().mmul(inverse(M(m.R))).mmul(M(m.H)), Hh = M(m.Qd);
  for (let k = 0; k < 80; k++) {
    const W = inverse(I(n).add(G.mmul(Hh)));
    const An = A.mmul(W).mmul(A);
    const Gn = G.clone().add(A.mmul(W).mmul(G).mmul(A.transpose()));
    const Hn = Hh.clone().add(A.transpose().mmul(Hh).mmul(W).mmul(A));
    const d = Hn.clone().sub(Hh).norm('frobenius') / Hn.norm('frobenius');
    A = An; G = Gn; Hh = Hn.add(Hn.transpose()).mul(0.5);
    if (d < 1e-16 || A.norm('frobenius') < 1e-300) break;
  }
  const P = Hh, H = M(m.H), R = M(m.R);
  const S = H.mmul(P).mmul(H.transpose()).add(R), K = P.mmul(H.transpose()).mmul(inverse(S));
  return { Ppred: P.to2DArray(), K: K.to2DArray(), Ppost: I(n).sub(K.mmul(H)).mmul(P).to2DArray() };
}

/** Seeded RNG (mulberry32 + Box–Muller) so lesson runs and tests are reproducible. */
export function rng(seed: number) {
  let a = seed >>> 0, spare: number | null = null;
  const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const n = () => { if (spare !== null) { const s = spare; spare = null; return s; } let x = 0; while (x === 0) x = u(); const y = u(); const r = Math.sqrt(-2 * Math.log(x)); spare = r * Math.sin(2 * Math.PI * y); return r * Math.cos(2 * Math.PI * y); };
  return { u, n };
}
export function chol(A: Mat): Mat { return new CholeskyDecomposition(M(A)).lowerTriangularMatrix.to2DArray(); }
