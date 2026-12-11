// MIT — flat-Earth rigid-body 6-DOF equations of motion (same structure as NASA GTM 'Aircraft 6DOF').
// State x (NX = 12): [u v w | p q r | phi theta psi | xN yE h]  (m/s, rad/s, rad, m; h positive up)
import type { VehicleModel, Controls } from './vehicle';
import { R2D } from './units';

export const NX = 12;
export const IX = { u: 0, v: 1, w: 2, p: 3, q: 4, r: 5, phi: 6, theta: 7, psi: 8, xN: 9, yE: 10, h: 11 } as const;

export interface Inputs extends Controls {
  windNED?: [number, number, number]; // m/s, air-mass velocity in NED (gust "up" W_g → [0,0,-W_g])
}

export function dcmBodyFromNED(phi: number, th: number, psi: number): number[][] {
  const cph = Math.cos(phi), sph = Math.sin(phi), cth = Math.cos(th), sth = Math.sin(th), cps = Math.cos(psi), sps = Math.sin(psi);
  return [
    [cth * cps, cth * sps, -sth],
    [sph * sth * cps - cph * sps, sph * sth * sps + cph * cps, sph * cth],
    [cph * sth * cps + sph * sps, cph * sth * sps - sph * cps, cph * cth],
  ];
}

function inv3(I: number[][]): number[][] {
  const [a, b, c] = I[0], [d, e, f] = I[1], [g, h, i] = I[2];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [
    [A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
    [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
    [C / det, -(a * h - b * g) / det, (a * e - b * d) / det],
  ];
}

export interface AirState { V: number; alphaDeg: number; betaDeg: number; ub: number; vb: number; wb: number }

export function airState(x: ArrayLike<number>, wind?: [number, number, number]): AirState {
  let ub = x[0], vb = x[1], wb = x[2];
  if (wind) {
    const C = dcmBodyFromNED(x[6], x[7], x[8]);
    ub -= C[0][0] * wind[0] + C[0][1] * wind[1] + C[0][2] * wind[2];
    vb -= C[1][0] * wind[0] + C[1][1] * wind[1] + C[1][2] * wind[2];
    wb -= C[2][0] * wind[0] + C[2][1] * wind[1] + C[2][2] * wind[2];
  }
  const V = Math.sqrt(ub * ub + vb * vb + wb * wb);
  return { V, alphaDeg: Math.atan2(wb, ub) * R2D, betaDeg: Math.atan2(vb, Math.hypot(ub, wb)) * R2D, ub, vb, wb };
}

export function makeEom(veh: VehicleModel) {
  const Iinv = inv3(veh.inertia), I = veh.inertia, m = veh.mass, g = veh.g;
  /** xdot = f(x, u). Optionally returns aux data. */
  function f(x: ArrayLike<number>, u: Inputs, xd: Float64Array = new Float64Array(NX)): Float64Array {
    const [ub, vb, wb, p, q, r, phi, th, psi] = [x[0], x[1], x[2], x[3], x[4], x[5], x[6], x[7], x[8]];
    const air = airState(x, u.windNED);
    const fm = veh.forces({ V: air.V, alphaDeg: air.alphaDeg, betaDeg: air.betaDeg, p, q, r, hM: x[11] }, u, [p, q, r]);
    const C = dcmBodyFromNED(phi, th, psi);
    const Fx = fm.F[0] + m * g * C[0][2], Fy = fm.F[1] + m * g * C[1][2], Fz = fm.F[2] + m * g * C[2][2];
    xd[0] = Fx / m - (q * wb - r * vb);
    xd[1] = Fy / m - (r * ub - p * wb);
    xd[2] = Fz / m - (p * vb - q * ub);
    const Iw = [I[0][0] * p + I[0][1] * q + I[0][2] * r, I[1][0] * p + I[1][1] * q + I[1][2] * r, I[2][0] * p + I[2][1] * q + I[2][2] * r];
    const t0 = fm.M[0] - (q * Iw[2] - r * Iw[1]), t1 = fm.M[1] - (r * Iw[0] - p * Iw[2]), t2 = fm.M[2] - (p * Iw[1] - q * Iw[0]);
    xd[3] = Iinv[0][0] * t0 + Iinv[0][1] * t1 + Iinv[0][2] * t2;
    xd[4] = Iinv[1][0] * t0 + Iinv[1][1] * t1 + Iinv[1][2] * t2;
    xd[5] = Iinv[2][0] * t0 + Iinv[2][1] * t1 + Iinv[2][2] * t2;
    const sph = Math.sin(phi), cph = Math.cos(phi), tth = Math.tan(th), cth = Math.cos(th);
    xd[6] = p + tth * (q * sph + r * cph);
    xd[7] = q * cph - r * sph;
    xd[8] = (q * sph + r * cph) / cth;
    // NED velocity = C^T * Vb (inertial velocity)
    xd[9] = C[0][0] * ub + C[1][0] * vb + C[2][0] * wb;
    xd[10] = C[0][1] * ub + C[1][1] * vb + C[2][1] * wb;
    xd[11] = -(C[0][2] * ub + C[1][2] * vb + C[2][2] * wb);
    return xd;
  }
  function aux(x: ArrayLike<number>, u: Inputs) {
    const air = airState(x, u.windNED);
    const fm = veh.forces({ V: air.V, alphaDeg: air.alphaDeg, betaDeg: air.betaDeg, p: x[3], q: x[4], r: x[5], hM: x[11] }, u, [x[3], x[4], x[5]]);
    return { ...air, ...fm.extra };
  }
  return { f, aux, veh };
}
export type Eom = ReturnType<typeof makeEom>;
