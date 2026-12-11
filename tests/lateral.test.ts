import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gtm } from './load';
import { Lab } from '../src/core/lab';
import { makeEom } from '../src/core/eom';
import { trimFull } from '../src/core/trim';
import { lateralModel, latModes } from '../src/core/linear';
import { simulateLateral } from '../src/core/lat';
import { FT } from '../src/core/units';

const refLat = JSON.parse(readFileSync(new URL('../validation/reference_python_lat.json', import.meta.url), 'utf8'));
const rel = (a: number, b: number, s = 1) => Math.abs(a - b) / Math.max(s, Math.abs(b));

describe('lateral-directional engine vs independent Python reference', () => {
  for (const V of [33.5, 45]) {
    it(`full trim + lateral model at ${V} m/s`, () => {
      const r = refLat.cases[`tas_${V.toFixed(1)}`];
      const eom = makeEom(gtm());
      const t = trimFull(eom, { V });
      expect(t.converged).toBe(true);
      expect(Math.abs(t.alphaDeg - r.alpha_deg)).toBeLessThan(1e-6);
      expect(Math.abs(t.de - r.elevator_deg)).toBeLessThan(1e-5);
      expect(Math.abs(t.da - r.aileron_deg)).toBeLessThan(1e-5);
      expect(Math.abs(t.dr - r.rudder_deg)).toBeLessThan(1e-5);
      expect(Math.abs(t.phiDeg - r.phi_deg)).toBeLessThan(1e-5);
      const L = lateralModel(eom, t.x, { de: t.de, thr: t.thr, da: t.da, dr: t.dr });
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) expect(rel(L.A4[i][j], r.A_lat[i][j], 1e-2)).toBeLessThan(1e-5);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) expect(rel(L.B4[i][j], r.B_lat[i][j], 1e-2)).toBeLessThan(1e-5);
      const m = latModes(L.A4);
      const dr = m.find((x) => x.name === 'DR')!, ro = m.find((x) => x.name === 'ROLL')!, sp = m.find((x) => x.name === 'SPIRAL')!;
      expect(rel(dr.re, r.modes.DR.re)).toBeLessThan(1e-5); expect(rel(dr.im, r.modes.DR.im)).toBeLessThan(1e-5);
      expect(rel(ro.re, r.modes.ROLL.re)).toBeLessThan(1e-5); expect(rel(sp.re, r.modes.SPIRAL.re, 1e-3)).toBeLessThan(1e-4);
    });
  }
  it('NASA Example-1 doublet replay matches the Python replay', () => {
    const e = refLat.example1;
    const eom = makeEom(gtm());
    const V = Math.hypot(e.trim_u_fps, e.trim_w_fps) * FT;
    // trim at alpha = 3 deg: solve for V by bisection on trimFull alpha
    let lo = V * 0.98, hi = V * 1.02, t = trimFull(eom, { V });
    for (let k = 0; k < 50; k++) { const mid = (lo + hi) / 2; t = trimFull(eom, { V: mid }); if (t.alphaDeg > 3) lo = mid; else hi = mid; }
    expect(Math.abs(t.alphaDeg - 3)).toBeLessThan(1e-6);
    const tr = simulateLateral(eom, { trim: t, duration: 15, sampleEvery: 1,
      elevator: { kind: 'doublet', ampDeg: 1, widthS: 0.5, t0: 2 }, rudder: { kind: 'doublet', ampDeg: 1, widthS: 0.5, t0: 7 }, aileron: { kind: 'doublet', ampDeg: 1, widthS: 0.5, t0: 12 } });
    const pk = (y: Float64Array, a: number, b: number) => { let mx = -1e9, mn = 1e9; tr.t.forEach((tt, i) => { if (tt >= a && tt <= b) { mx = Math.max(mx, y[i]); mn = Math.min(mn, y[i]); } }); return { mx, mn }; };
    const q = pk(tr.q, 2, 4), r = pk(tr.r, 7, 10), p = pk(tr.p, 12, 14);
    expect(Math.abs(q.mx - e.q_2_4.max)).toBeLessThan(0.05); expect(Math.abs(q.mn - e.q_2_4.min)).toBeLessThan(0.05);
    expect(Math.abs(r.mx - e.r_7_10.max)).toBeLessThan(0.05); expect(Math.abs(r.mn - e.r_7_10.min)).toBeLessThan(0.05);
    expect(Math.abs(p.mx - e.p_12_14.max)).toBeLessThan(0.05); expect(Math.abs(p.mn - e.p_12_14.min)).toBeLessThan(0.05);
  });
  it('Lab.latPoint gives a stable lateral set at the lesson condition', () => {
    const lab = new Lab((cg) => gtm(cg));
    const p = lab.latPoint({ V0: 45, cgPctMac: 21.99 });
    expect(p.modes.map((m) => m.name).sort()).toEqual(['DR', 'ROLL', 'SPIRAL']);
    for (const m of p.modes) expect(m.re).toBeLessThan(0);
  });
});

describe('lateral lessons (acceptance)', () => {
  const lab = new Lab((cg) => gtm(cg));
  const p = lab.latPoint({ V0: 45, cgPctMac: 21.99 });
  it('L8 aileron step: p levels off within ~3 roll time constants (roll subsidence)', () => {
    const tau = p.modes.find((m) => m.name === 'ROLL')!.tau;
    const tr = lab.latRun(p, { duration: 3, aileron: { kind: 'step', ampDeg: 1, widthS: 2, t0: 0.5 } });
    const at = (t: number) => tr.p[tr.t.findIndex((x) => x >= t)];
    expect(Math.abs(at(0.5 + 3 * tau) - at(1.5)) / Math.abs(at(1.5))).toBeLessThan(0.15);
    expect(at(1.5)).toBeLessThan(0); // +da (right aileron TE down) rolls left, as in NASA Example-1
  });
  it('L8 hands-off bank: stable spiral → |phi| decays', () => {
    const tr = lab.latRun(p, { duration: 40, x0Delta: { phiRad: 10 * Math.PI / 180 } });
    expect(Math.abs(tr.phi[tr.phi.length - 1])).toBeLessThan(5);
    expect(p.modes.find((m) => m.name === 'SPIRAL')!.re).toBeLessThan(0);
  });
  it('L7 rudder doublet: r oscillates at the Dutch-roll period', () => {
    const tr = lab.latRun(p, { duration: 8, rudder: { kind: 'doublet', ampDeg: 1, widthS: 0.5, t0: 0.5 } });
    const peaks: number[] = [];
    for (let i = 1; i < tr.t.length - 1; i++) if (tr.t[i] > 1.5 && tr.r[i] > tr.r[i - 1] && tr.r[i] >= tr.r[i + 1] && tr.r[i] > 0.2) peaks.push(tr.t[i]);
    const T = p.modes.find((m) => m.name === 'DR')!.period;
    expect(Math.abs((peaks[2] - peaks[0]) / 2 - T) / T).toBeLessThan(0.08);
  });
});
