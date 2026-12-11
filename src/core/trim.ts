// MIT — wings-level, constant-altitude trim (gamma = 0, q = 0) by damped Newton with finite-difference Jacobian.
import { NX, type Eom } from './eom';
import { D2R } from './units';

export interface TrimSpec { V: number; hM?: number; gammaDeg?: number }
export interface TrimResult {
  x: Float64Array; de: number; thr: number; alphaDeg: number; thetaDeg: number; V: number;
  residual: number; // max |udot, wdot, qdot| (SI)
  lateralResidual: number[]; // vdot, pdot, rdot (not trimmed: lateral controls not modelled)
  iterations: number; converged: boolean;
}

function solve3(A: number[][], b: number[]): number[] {
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < 3; c++) {
    let piv = c;
    for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < 3; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let j = c; j < 4; j++) M[r][j] -= k * M[c][j]; }
  }
  return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]];
}

export function trimLevel(eom: Eom, spec: TrimSpec, guess = { alphaDeg: 4, de: 0, thr: 35 }): TrimResult {
  const h = spec.hM ?? eom.veh.defaultAltitudeM, gam = (spec.gammaDeg ?? 0) * D2R, V = spec.V;
  const build = (z: number[]) => {
    const a = z[0] * D2R, x = new Float64Array(NX);
    x[0] = V * Math.cos(a); x[2] = V * Math.sin(a); x[7] = a + gam; x[11] = h; return x;
  };
  const xd = new Float64Array(NX);
  const res = (z: number[]) => { eom.f(build(z), { de: z[1], thr: z[2] }, xd); return [xd[0], xd[2], xd[4]]; };
  let z = [guess.alphaDeg, guess.de, guess.thr], r = res(z), it = 0;
  const norm = (v: number[]) => Math.max(...v.map(Math.abs));
  for (; it < 60 && norm(r) > 1e-11; it++) {
    const J = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const hs = [1e-6, 1e-6, 1e-5];
    for (let j = 0; j < 3; j++) {
      const zp = [...z], zm = [...z]; zp[j] += hs[j]; zm[j] -= hs[j];
      const rp = res(zp), rm = res(zm);
      for (let i = 0; i < 3; i++) J[i][j] = (rp[i] - rm[i]) / (2 * hs[j]);
    }
    const dz = solve3(J, r.map((v) => -v));
    let lam = 1;
    for (let k = 0; k < 20; k++) {
      const zn = z.map((v, i) => v + lam * dz[i]);
      zn[2] = Math.min(100, Math.max(0, zn[2]));
      const rn = res(zn);
      if (norm(rn) < norm(r) || k === 19) { z = zn; r = rn; break; }
      lam *= 0.5;
    }
  }
  const x = build(z);
  eom.f(x, { de: z[1], thr: z[2] }, xd);
  return {
    x, de: z[1], thr: z[2], alphaDeg: z[0], thetaDeg: (z[0] * D2R + gam) / D2R, V,
    residual: norm([xd[0], xd[2], xd[4]]), lateralResidual: [xd[1], xd[3], xd[5]],
    iterations: it, converged: norm(r) <= 1e-9,
  };
}
