// MIT — numerical linearisation, longitudinal 4x4 extraction, modal analysis, pole placement.
import { EigenvalueDecomposition, Matrix, inverse } from 'ml-matrix';
import { NX, type Eom, type Inputs } from './eom';
import { D2R } from './units';

export type M4 = number[][];

/** Full 12x12 Jacobians by central differences, h_i = 1e-5 (1 + |x_i|) (MATLAB linmod rule). */
export function jacobians(eom: Eom, x0: Float64Array, u0: Inputs) {
  const A: number[][] = Array.from({ length: NX }, () => new Array(NX).fill(0));
  const fp = new Float64Array(NX), fm = new Float64Array(NX);
  for (let j = 0; j < NX; j++) {
    const h = 1e-5 * (1 + Math.abs(x0[j]));
    const xp = Float64Array.from(x0), xm = Float64Array.from(x0); xp[j] += h; xm[j] -= h;
    eom.f(xp, u0, fp); eom.f(xm, u0, fm);
    for (let i = 0; i < NX; i++) A[i][j] = (fp[i] - fm[i]) / (2 * h);
  }
  const col = (pert: (s: number) => Inputs, h: number) => {
    eom.f(x0, pert(h), fp); eom.f(x0, pert(-h), fm);
    return Array.from(fp, (v, i) => (v - fm[i]) / (2 * h));
  };
  const hde = 1e-4; // deg
  const Bde = col((s) => ({ ...u0, de: u0.de + s }), hde).map((v) => v / D2R); // per rad
  const hg = 1e-4; // m/s, vertical gust positive up = NED z negative
  const w0 = u0.windNED ?? [0, 0, 0];
  const Bg = col((s) => ({ ...u0, windNED: [w0[0], w0[1], w0[2] - s] }), hg);
  return { A, Bde, Bg };
}

/** Longitudinal 4x4 with x = [V, alpha, q, theta], by truncation of {u, w, q, theta} then (u,w)->(V,alpha). */
export function longitudinal(eom: Eom, x0: Float64Array, u0: Inputs) {
  const { A, Bde, Bg } = jacobians(eom, x0, u0);
  const k = [0, 2, 4, 7];
  const Auw = k.map((i) => k.map((j) => A[i][j]));
  const Buw = k.map((i) => Bde[i]);
  const Bguw = k.map((i) => Bg[i]);
  const ub = x0[0], wb = x0[2], V = Math.hypot(ub, wb);
  const T = new Matrix([[ub / V, wb / V, 0, 0], [-wb / (V * V), ub / (V * V), 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]);
  const Tinv = inverse(T);
  const A4 = T.mmul(new Matrix(Auw)).mmul(Tinv).to2DArray();
  const B4 = T.mmul(Matrix.columnVector(Buw)).to1DArray();
  const Bg4 = T.mmul(Matrix.columnVector(Bguw)).to1DArray();
  return { A4, B4, Bg4, A12: A };
}

export interface Mode {
  name: 'SP' | 'PH';
  re: number; im: number; wn: number; zeta: number; period: number; fHz: number; tHalf: number;
  vecRe: number[]; vecIm: number[]; // right eigenvector (x = [V, alpha, q, theta]) for +im eigenvalue
}

export function eig4(A: M4) {
  const e = new EigenvalueDecomposition(new Matrix(A), { assumeSymmetric: false });
  return { re: e.realEigenvalues, im: e.imaginaryEigenvalues, V: e.eigenvectorMatrix.to2DArray() };
}

/** Identify SP (largest |lambda| complex pair) and PH (the other pair). */
export function modes(A: M4): Mode[] {
  const { re, im, V } = eig4(A);
  const idx: number[] = [];
  for (let i = 0; i < 4; i++) if (im[i] > 1e-9) idx.push(i);
  // ml-matrix stores a complex pair as columns i (real part) and i+1 (imag part) for the eigenvalue with +im at i
  const out = idx.map((i) => {
    const wn = Math.hypot(re[i], im[i]);
    const vr = V.map((row) => row[i]), vi = V.map((row) => row[i + 1]);
    return { name: 'SP' as const, re: re[i], im: im[i], wn, zeta: -re[i] / wn, period: (2 * Math.PI) / im[i], fHz: wn / (2 * Math.PI), tHalf: Math.log(2) / Math.max(1e-12, -re[i]), vecRe: vr, vecIm: vi };
  });
  out.sort((a, b) => b.wn - a.wn);
  if (out[1]) out[1].name = 'PH' as any;
  return out as Mode[];
}

/** Ackermann single-input pole placement for 4x4: returns K so that eig(A - B K) = desired. */
export function ackermann(A: M4, B: number[], poles: { re: number; im: number }[]): number[] {
  // desired characteristic polynomial from 2 complex-conjugate pairs
  const poly = (pairs: { re: number; im: number }[]) => {
    let c = [1];
    for (const p of pairs) {
      const q = [1, -2 * p.re, p.re * p.re + p.im * p.im];
      const r = new Array(c.length + 2).fill(0);
      c.forEach((ci, i) => q.forEach((qj, j) => (r[i + j] += ci * qj)));
      c = r;
    }
    return c; // [1, a3, a2, a1, a0]
  };
  const c = poly(poles);
  const Am = new Matrix(A), Bm = Matrix.columnVector(B);
  const Ctrl = new Matrix(4, 4);
  let v = Bm.clone();
  for (let i = 0; i < 4; i++) { Ctrl.setColumn(i, v.to1DArray()); v = Am.mmul(v); }
  // phi(A) = A^4 + a3 A^3 + a2 A^2 + a1 A + a0 I
  const A2 = Am.mmul(Am), A3 = A2.mmul(Am), A4 = A3.mmul(Am);
  const phi = A4.clone().add(A3.clone().mul(c[1])).add(A2.clone().mul(c[2])).add(Am.clone().mul(c[3])).add(Matrix.eye(4).mul(c[4]));
  const e4 = new Matrix([[0, 0, 0, 1]]);
  const CtrlInv = inverse(Ctrl);
  return e4.mmul(CtrlInv).mmul(phi).to1DArray();
}


export function closedLoop(A: M4, B: number[], K: number[]): M4 {
  return A.map((row, i) => row.map((a, j) => a - B[i] * K[j]));
}
