// NOSA 1.3 — part of data/gtm-nasa. A Modification of NASA GTM_DesignSim (LAR-17625-1): TypeScript
// re-implementation of the GTM T2 aero / propulsion / mass buildup, reconstructed by inspection of
// gtm_design.slx (blockdiagram.xml + stateflow.xml) and config/*.m. See ../CHANGELOG-MODIFICATIONS.md.
// Not endorsed by NASA.
import { interpN, type GridTable, type Extrap } from '../../../src/core/interp';
import { FT, LBF, SLUGFT3_TO_KGM3, SLUGFT2_TO_KGM2, D2R } from '../../../src/core/units';
import type { VehicleModel, ForceMoment, AirData } from '../../../src/core/vehicle';

export interface Manifest {
  tables: { name: string; dims: { name: string; breakpoints: number[] }[]; outputs: string[]; shape: number[]; offset: number; length: number }[];
  bin_sha256: string;
  ver: string;
}
export interface Params {
  si: Record<string, any>;
  engine: Record<string, any>;
  environment: Record<string, any>;
  cg_default_pct_mac: number;
}

const polyval = (c: number[], x: number) => c.reduce((a, ci) => a * x + ci, 0);

/** NASA layer1atm (stateflow.xml) in English units; returns rho [kg/m^3] and pressure ratio p/p_sl. */
export function atmosphere(hFt: number): { rho: number; pratio: number } {
  const r = 1716.55915670803, g = 32.17405, re = 20855531.5, tsl = 288.15 * 1.8, psl = 2116.22;
  const rm2ft = 1000.0 / 0.3048, conlapse = 1.8 / rm2ft;
  let h = (re * hFt) / (re + hFt);
  h = Math.min(Math.max(h, 0), 11 * rm2ft);
  const a1 = -6.5 * conlapse, t1 = tsl + a1 * h;
  const p1 = Math.pow(t1 / tsl, -g / r / a1) * psl;
  return { rho: (p1 / (r * t1)) * SLUGFT3_TO_KGM3, pratio: p1 / 2116.22 };
}

function thrustDir(angDeg: number[]): [number, number, number] {
  const a2 = angDeg[1] * D2R, a3 = angDeg[2] * D2R;
  return [Math.cos(a2) * Math.cos(a3), Math.sin(a3), -Math.sin(a2) * Math.cos(a3)];
}
const cross = (a: number[], b: number[]): [number, number, number] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function loadTables(man: Manifest, bin: ArrayBuffer): Record<string, GridTable> {
  const all = new Float64Array(bin);
  const out: Record<string, GridTable> = {};
  for (const t of man.tables) {
    out[t.name] = {
      name: t.name,
      axes: t.dims.map((d) => Float64Array.from(d.breakpoints)),
      nOut: t.outputs.length,
      data: all.subarray(t.offset, t.offset + t.length),
    };
  }
  return out;
}

export interface GtmOptions { cgPctMac?: number }

/** Build the GTM T2 vehicle model. Controls: de (deg, all four elevator panels), thr (% throttle, both engines). */
export function makeGtm(man: Manifest, bin: ArrayBuffer, P: Params, opt: GtmOptions = {}): VehicleModel {
  const T = loadTables(man, bin);
  const si = P.si, eng = P.engine;
  const S = si.S_m2, c = si.cbar_m, b = si.b_m;
  const cgPct = opt.cgPctMac ?? P.cg_default_pct_mac;
  // cg_pos0 = [-(le_mac + Cbar*pct), y, z]; slider moves x only (as NASA's formula)
  const cg = [-(si.le_mac_m + c * cgPct / 100), si.cg_m[1], si.cg_m[2]];
  const ref = si.ref_m as number[];
  const rCp = [ref[0] - cg[0], ref[1] - cg[1], ref[2] - cg[2]];
  const dL = thrustDir(si.engl_ang_deg), dR = thrustDir(si.engr_ang_deg);
  const rL = (si.engl_pos_m as number[]).map((v, i) => v - cg[i]);
  const rR = (si.engr_pos_m as number[]).map((v, i) => v - cg[i]);
  const shaft = (Math.PI * Math.pow(eng.shaft_dia_ft, 4) / 32) * eng.shaft_len_ft * eng.shaft_density_slugft3 * (2 * Math.PI / 60) * SLUGFT2_TO_KGM2;
  const kQhat = 1 / (2 * P.environment.fps_to_kts * P.environment.hykal_knots2ft); // q̂ = q*c*kQhat/V (NASA hykal quirk)
  const bufs = { a: new Float64Array(6), b: new Float64Array(3), c: new Float64Array(3) };
  const tab = (n: string, q: number[], m: Extrap, o: Float64Array) => interpN(T[n], q, m, o);

  function aero(ad: AirData, de: number) {
    const C = [0, 0, 0, 0, 0, 0];
    const al = ad.alphaDeg, be = ad.betaDeg;
    tab('C6_bas', [al, be], 'linear', bufs.a); for (let i = 0; i < 6; i++) C[i] += bufs.a[i];
    tab('dC3_sym', [al, be], 'linear', bufs.b); C[1] += bufs.b[0]; C[3] += bufs.b[1]; C[5] += bufs.b[2];
    // Elevator/Stab1: Stab table at elev=0 plus 4 x 0.25 x (T(stab,de_i) - T(stab,0)), all panels = de
    tab('dC3_ele', [al, be, 0, de], 'linear', bufs.b); C[0] += bufs.b[0]; C[2] += bufs.b[1]; C[4] += bufs.b[2];
    // Dynamic derivatives (hykal case 3: omega = 0 when p = r = 0; general rotary-balance path not ported)
    const tas = Math.max(ad.V / FT * P.environment.fps_to_kts, 1) * (FT / P.environment.fps_to_kts); // Saturation1 >= 1 kt
    const ph = ad.p * b * kQhat / tas, qh = ad.q * c * kQhat / tas, rh = ad.r * b * kQhat / tas;
    tab('dC3_q', [al, qh], 'clip', bufs.b); C[0] += bufs.b[0]; C[2] += bufs.b[1]; C[4] += bufs.b[2];
    tab('dC3_p', [al, ph], 'clip', bufs.b); C[1] += bufs.b[0]; C[3] += bufs.b[1]; C[5] += bufs.b[2];
    tab('dC3_r', [al, rh], 'clip', bufs.b); C[1] += bufs.b[0]; C[3] += bufs.b[1]; C[5] += bufs.b[2];
    return { C, qhat: qh };
  }

  function forces(ad: AirData, u: { de: number; thr: number }, omega: number[]): ForceMoment {
    const { rho, pratio } = atmosphere(ad.hM / FT);
    const qbar = 0.5 * rho * ad.V * ad.V;
    const { C, qhat } = aero(ad, u.de);
    const Fa = [qbar * S * C[0], qbar * S * C[1], qbar * S * C[2]];
    const ma = cross(rCp, Fa);
    const Ma = [ma[0] + qbar * S * b * C[3], ma[1] + qbar * S * c * C[4], ma[2] + qbar * S * b * C[5]];
    const rpm = polyval(eng.Coeff_throttle, u.thr);
    const qbarPsf = qbar / (LBF / (FT * FT));
    const Sft2 = S / (FT * FT);
    const TlbF = Math.max(0, polyval(eng.Coeff_thrust_lbf, rpm) * pratio - eng.ram_drag_coef * qbarPsf * Sft2);
    const Tn = TlbF * LBF;
    const TL = dL.map((v) => v * Tn), TR = dR.map((v) => v * Tn);
    const mL = cross(rL, TL), mR = cross(rR, TR);
    const h = shaft * rpm * eng.rpm_reference / 100;
    const H = [h * (dL[0] + dR[0]), h * (dL[1] + dR[1]), h * (dL[2] + dR[2])];
    const gy = cross(omega, H); // NASA Engines: Sum(CG torque, pqr x H)
    return {
      F: [Fa[0] + TL[0] + TR[0], Fa[1] + TL[1] + TR[1], Fa[2] + TL[2] + TR[2]],
      M: [Ma[0] + mL[0] + mR[0] + gy[0], Ma[1] + mL[1] + mR[1] + gy[1], Ma[2] + mL[2] + mR[2] + gy[2]],
      extra: { qbar, rho, thrustEachN: Tn, CX: C[0], CZ: C[2], Cm: C[4], qhat },
    };
  }

  const I = [
    [si.Ixx, -si.Ixy, -si.Ixz],
    [-si.Ixy, si.Iyy, -si.Iyz],
    [-si.Ixz, -si.Iyz, si.Izz],
  ];
  return {
    name: 'NASA GTM T2 (5.5 % dynamically scaled)',
    mass: si.mass_kg,
    inertia: I,
    g: P.environment.g_ftps2 * FT,
    cgPctMac: cgPct,
    cbar: c,
    S,
    defaultAltitudeM: P.environment.alt_ft_default * FT,
    elevatorLimitDeg: 30,
    forces,
  };
}
