// Writes validation/engine_output.json: the app engine's numbers for the comparison table.
import { it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { eom as mkEom } from './load';
import { trimLevel } from '../src/core/trim';
import { longitudinal, modes } from '../src/core/linear';
import { Lab, LESSON_CONDITION } from '../src/core/lab';
import { gtm } from './load';

it('export engine outputs for validation/COMPARISON.md', () => {
  const E = mkEom();
  const pack = (t: ReturnType<typeof trimLevel>) => {
    const L = longitudinal(E, t.x, { de: t.de, thr: t.thr });
    const m = modes(L.A4);
    return { tas_mps: t.V, alpha_deg: t.alphaDeg, elevator_deg: t.de, throttle_pct: t.thr, residual: t.residual, A4_SI: L.A4, B4_SI: L.B4,
      SP: { re: m[0].re, im: m[0].im, f_hz: m[0].fHz, zeta: m[0].zeta, period_s: m[0].period }, PH: { re: m[1].re, im: m[1].im, f_hz: m[1].fHz, zeta: m[1].zeta, period_s: m[1].period } };
  };
  const out: any = { cases: {} };
  for (const V of [33.5, 45]) out.cases[`tas_${V.toFixed(1)}`] = pack(trimLevel(E, { V }));
  for (const a of [2, 4, 6, 8, 10]) {
    // trim for a target alpha: secant on V
    let V1 = 40, V2 = 50, f1 = trimLevel(E, { V: V1 }).alphaDeg - a, f2 = trimLevel(E, { V: V2 }).alphaDeg - a;
    for (let k = 0; k < 40 && Math.abs(f2) > 1e-10; k++) { const V3 = V2 - f2 * (V2 - V1) / (f2 - f1); V1 = V2; f1 = f2; V2 = V3; f2 = trimLevel(E, { V: V2 }).alphaDeg - a; }
    out.cases[`alpha_${a}`] = pack(trimLevel(E, { V: V2 }));
  }
  const lab = new Lab((cg) => gtm(cg)); const p = lab.point(LESSON_CONDITION); const s = lab.sas(p);
  out.lesson = { condition: LESSON_CONDITION, K: s.K, closedLoop: s.modesCl.map((m) => ({ name: m.name, re: m.re, im: m.im, zeta: m.zeta, wn: m.wn })), lateralResidual: p.trim.lateralResidual,
    fullTrim: { alpha_deg: p.trim.alphaDeg, elevator_deg: p.trim.de, throttle_pct: p.trim.thr, aileron_deg: p.trim.da, rudder_deg: p.trim.dr, phi_deg: p.trim.phiDeg, residual: p.trim.residual },
    openLoop: p.modes.map((m) => ({ name: m.name, re: m.re, im: m.im, zeta: m.zeta, period: m.period })) };
  // Full-trim longitudinal lesson models (what the lessons use since chunk 2): compared with NASA trimgtm/linmodel in MATLAB (validation/compare_matlab.py)
  out.full = {};
  for (const V0 of [33.5, 45]) {
    const q = lab.point({ V0, cgPctMac: LESSON_CONDITION.cgPctMac });
    const sp = q.modes.find((m) => m.name === 'SP')!, ph = q.modes.find((m) => m.name === 'PH')!;
    out.full['tas_' + V0.toFixed(1)] = { tas_mps: V0, alpha_deg: q.trim.alphaDeg, elevator_deg: q.trim.de, throttle_pct: q.trim.thr, residual: q.trim.residual,
      SP: { re: sp.re, im: sp.im, zeta: sp.zeta, period_s: sp.period }, PH: { re: ph.re, im: ph.im, zeta: ph.zeta, period_s: ph.period } };
  }
  writeFileSync(new URL('../validation/engine_output.json', import.meta.url), JSON.stringify(out, null, 1));
  expect(Object.keys(out.cases).length).toBe(7);
});
