// Writes validation/engine_output_lat.json (app engine lateral numbers) for validation/compare_lat.py.
import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { gtm } from './load';
import { makeEom } from '../src/core/eom';
import { trimFull } from '../src/core/trim';
import { lateralModel, latModes } from '../src/core/linear';
import { simulateLateral } from '../src/core/lat';

it('export lateral engine output', () => {
  const eom = makeEom(gtm()); const out: any = { cases: {} };
  const one = (V: number) => {
    const t = trimFull(eom, { V });
    const L = lateralModel(eom, t.x, { de: t.de, thr: t.thr, da: t.da, dr: t.dr });
    const m = Object.fromEntries(latModes(L.A4).map((x) => [x.name, { re: x.re, im: x.im, zeta: x.zeta, period_s: x.period, tau_s: x.tau }]));
    return { t, A: L.A4, B: L.B4, m };
  };
  for (const V of [33.5, 45]) {
    const { t, A, B, m } = one(V);
    out.cases[`tas_${V.toFixed(1)}`] = { alpha_deg: t.alphaDeg, phi_deg: t.phiDeg, elevator_deg: t.de, throttle_pct: t.thr, aileron_deg: t.da, rudder_deg: t.dr, A_lat: A, B_lat: B, modes: m };
  }
  // alpha = 3 deg (NASA Example-1 trim): bisection on V
  let lo = 45, hi = 55, t = trimFull(eom, { V: 50 });
  for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; t = trimFull(eom, { V: mid }); if (t.alphaDeg > 3) lo = mid; else hi = mid; }
  const L = lateralModel(eom, t.x, { de: t.de, thr: t.thr, da: t.da, dr: t.dr });
  out.cases.alpha_3 = { tas_mps: t.V, aileron_deg: t.da, rudder_deg: t.dr, phi_deg: t.phiDeg, modes: Object.fromEntries(latModes(L.A4).map((x) => [x.name, { re: x.re, im: x.im, zeta: x.zeta, period_s: x.period, tau_s: x.tau }])) };
  const tr = simulateLateral(eom, { trim: t, duration: 15, sampleEvery: 1,
    elevator: { kind: 'doublet', ampDeg: 1, widthS: 0.5, t0: 2 }, rudder: { kind: 'doublet', ampDeg: 1, widthS: 0.5, t0: 7 }, aileron: { kind: 'doublet', ampDeg: 1, widthS: 0.5, t0: 12 } });
  const pk = (y: Float64Array, a: number, b: number) => { let mx = -1e9, mn = 1e9, tx = 0, tn = 0; tr.t.forEach((tt, i) => { if (tt >= a && tt <= b) { if (y[i] > mx) { mx = y[i]; tx = tt; } if (y[i] < mn) { mn = y[i]; tn = tt; } } }); return { max: mx, t_max: tx, min: mn, t_min: tn }; };
  const fps = (a: Float64Array) => a.map((v) => v / 0.3048);
  out.example1 = { trim_u_fps: t.x[0] / 0.3048, trim_w_fps: t.x[2] / 0.3048, q_2_4: pk(tr.q, 2, 4), w_2_4: pk(fps(tr.wb), 2, 4), r_7_10: pk(tr.r, 7, 10), p_7_10: pk(tr.p, 7, 10), v_7_10: pk(fps(tr.vb), 7, 10), p_12_14: pk(tr.p, 12, 14) };
  writeFileSync(new URL('../validation/engine_output_lat.json', import.meta.url), JSON.stringify(out, null, 1));
});
