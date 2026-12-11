// MIT — the "lab": computes everything a lesson step needs from the engine (no hard-coded physics).
import type { VehicleModel } from './vehicle';
import { makeEom, type Eom } from './eom';
import { trimFull, type TrimResult, type FullTrimResult } from './trim';
import { lateralModel, latModes, type LatMode } from './linear';
import { simulateLateral, type LatRun, type LatTrace } from './lat';
import { longitudinal, modes, ackermann, closedLoop, type Mode, type M4 } from './linear';
import { simulateNonlinear, modalFreeResponse, pureModeIC, simulateLinear, type Trace, type ElevatorCmd, type Gust } from './sim';
import { D2R } from './units';

export interface Condition { V0: number; cgPctMac: number; hM?: number } // hM: altitude [m] (default: NASA 800 ft)
export interface LinPoint {
  cond: Condition; trim: TrimResult; A: M4; B: number[]; Bg: number[]; modes: Mode[]; eom: Eom;
}
export interface LatPoint {
  cond: Condition; trim: FullTrimResult; A: M4; B: number[][]; modes: LatMode[]; eom: Eom;
}
export interface SasDesign { K: number[]; targets: { re: number; im: number }[]; Acl: M4; modesCl: Mode[]; zetaTarget: number; wnTarget: number }

export class Lab {
  private cache = new Map<string, LinPoint>();
  private latCache = new Map<string, LatPoint>();
  constructor(private vehicleFactory: (cgPctMac: number) => VehicleModel) {}

  point(c: Condition): LinPoint {
    const key = `${c.V0.toFixed(6)}|${c.cgPctMac.toFixed(4)}|${(c.hM ?? -1).toFixed(3)}`;
    const hit = this.cache.get(key); if (hit) return hit;
    const eom = makeEom(this.vehicleFactory(c.cgPctMac));
    // Full trim (NASA trimgtm defaults: β = 0, γ = 0, φ free, aileron/rudder trimmed) since chunk 2;
    // the longitudinal model is then linearised about that point with the lateral controls held at trim.
    const ft = trimFull(eom, { V: c.V0, hM: c.hM });
    // guard: a non-finite trim would make the eigen-solver loop forever — refuse it here
    if (![...ft.x, ft.de, ft.thr, ft.da, ft.dr].every(Number.isFinite)) throw new Error(`trim failed at V = ${c.V0} m/s (non-finite result)`);
    const xd = new Float64Array(12); eom.f(ft.x, { de: ft.de, thr: ft.thr, da: ft.da, dr: ft.dr }, xd);
    const trim: TrimResult = { x: ft.x, de: ft.de, thr: ft.thr, da: ft.da, dr: ft.dr, phiDeg: ft.phiDeg, alphaDeg: ft.alphaDeg, thetaDeg: ft.thetaDeg, V: ft.V,
      residual: Math.max(Math.abs(xd[0]), Math.abs(xd[2]), Math.abs(xd[4])), lateralResidual: [xd[1], xd[3], xd[5]], iterations: ft.iterations, converged: ft.converged };
    const L = longitudinal(eom, trim.x, { de: trim.de, thr: trim.thr, da: trim.da, dr: trim.dr });
    const p: LinPoint = { cond: c, trim, A: L.A4, B: L.B4, Bg: L.Bg4, modes: modes(L.A4), eom };
    this.cache.set(key, p); return p;
  }

  /** Full trim (NASA trimgtm defaults: β = 0, γ = 0, φ free; aileron & rudder trimmed) and lateral model. */
  latPoint(c: Condition): LatPoint {
    const key = `${c.V0.toFixed(6)}|${c.cgPctMac.toFixed(4)}|${(c.hM ?? -1).toFixed(3)}`;
    const hit = this.latCache.get(key); if (hit) return hit;
    const eom = this.point(c).eom;
    const trim = trimFull(eom, { V: c.V0, hM: c.hM }); // same solver as point(); kept separate for the FullTrimResult type
    const L = lateralModel(eom, trim.x, { de: trim.de, thr: trim.thr, da: trim.da, dr: trim.dr });
    const p: LatPoint = { cond: c, trim, A: L.A4, B: L.B4, modes: latModes(L.A4), eom };
    this.latCache.set(key, p); return p;
  }
  latRun(p: LatPoint, run: Omit<LatRun, 'trim'>): LatTrace { return simulateLateral(p.eom, { ...run, trim: p.trim }); }

  /** SAS by Ackermann: SP to (ζ, ωn) target, PH kept at open-loop position. */
  sas(p: LinPoint, zeta = 0.7, wnScale = 1.0): SasDesign {
    const sp = p.modes[0], ph = p.modes[1];
    const wn = sp.wn * wnScale;
    const t = { re: -zeta * wn, im: wn * Math.sqrt(1 - zeta * zeta) };
    const targets = [t, { re: ph.re, im: ph.im }];
    const K = ackermann(p.A, p.B, targets);
    const Acl = closedLoop(p.A, p.B, K);
    return { K, targets, Acl, modesCl: modes(Acl), zetaTarget: zeta, wnTarget: wn };
  }

  pulse(p: LinPoint, cmd: ElevatorCmd, duration: number, K?: number[]): Trace {
    return simulateNonlinear(p.eom, { trim: p.trim, duration, elevator: cmd, feedback: K ? { K } : undefined, sampleEvery: 2 });
  }
  gust(p: LinPoint, g: Gust, duration: number, K?: number[]): Trace {
    return simulateNonlinear(p.eom, { trim: p.trim, duration, gust: g, feedback: K ? { K } : undefined, sampleEvery: 2 });
  }
  fromIC(p: LinPoint, dx: number[], duration: number): Trace {
    return simulateNonlinear(p.eom, { trim: p.trim, duration, x0Delta: dx, sampleEvery: 2 });
  }
  pureIC(p: LinPoint, mode: 'SP' | 'PH') {
    return mode === 'SP' ? pureModeIC(p.A, 'SP', 1, 2 * D2R) : pureModeIC(p.A, 'PH', 0, 2);
  }
  modal(p: LinPoint, x0: number[], duration: number, dt = 0.01) {
    const n = Math.round(duration / dt) + 1, t = Float64Array.from({ length: n }, (_, k) => k * dt);
    return { t, ...modalFreeResponse(p.A, x0, t) };
  }
  linear(p: LinPoint, x0: number[], duration: number, de: (t: number) => number, wg: (t: number) => number, K?: number[]) {
    return simulateLinear(p.A, p.B, p.Bg, x0, duration, de, wg, K);
  }
}

/** Default lesson condition: 45 m/s TAS, NASA default CG (21.99 % MAC), 800 ft. α_trim ≈ 3.9° lies inside the
 *  2°–4° table cell, so the finite-difference linear model does not straddle a breakpoint of the piecewise-linear tables. */
export const LESSON_CONDITION: Condition = { V0: 45, cgPctMac: 21.99 };
export const PULSE: ElevatorCmd = { kind: 'pulse', ampDeg: -2, widthS: 0.3, t0: 0.5 };
export const GUST: Gust = { ampMps: 1.0, lengthM: 20, t0: 0.5 };
export const CG_STEPS = [21.99, 25, 28, 31];
