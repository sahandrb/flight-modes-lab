// Writes validation/engine_output_ctl.json (app numbers for validation/compare_ctl.py → COMPARISON_CTL.md).
import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { gtm } from './load';
import { Lab, LESSON_CONDITION } from '../src/core/lab';
import { lqr, brysonWeights, LON_XMAX, LON_UMAX, LAT_XMAX, LAT_UMAX, kfSteadyState } from '../src/core/ctl';
import { buildKf, kfMonteCarlo } from '../src/core/kf';

it('export control/estimation numbers', () => {
  const lab = new Lab((cg) => gtm(cg)); const p = lab.point(LESSON_CONDITION), lp = lab.latPoint(LESSON_CONDITION);
  const out: any = { lon: {}, lat: {} };
  const cases = { default: [0, 0, 0, 0, 0], cheap: [0, 0, 0, 0, -2], expensive: [0, 0, 0, 0, 2], alpha_heavy: [-1, 2, 0, 0, 0] } as Record<string, number[]>;
  for (const [k, s] of Object.entries(cases)) { const { Q, R } = brysonWeights(LON_XMAX, LON_UMAX, s); const d = lqr(p.A, p.B.map((b) => [b]), Q, R); out.lon[k] = { K: d.K, poles: d.poles }; }
  for (const [k, s] of Object.entries({ default: [0, 0, 0, 0, 0], cheap: [0, 0, 0, 0, -1.5] })) { const { Q, R } = brysonWeights(LAT_XMAX, LAT_UMAX, s); const d = lqr(lp.A, lp.B, Q, R); out.lat[k] = { K: d.K, poles: d.poles }; }
  const kf = buildKf(p), ss = kfSteadyState(kf), mc = kfMonteCarlo(kf, 50, 1500, 11);
  out.kf = { sigma_post_ss: ss.Ppost.map((r, i) => Math.sqrt(r[i])), anees_time_mean: Array.from(mc.nees).reduce((a, b) => a + b, 0) / mc.steps, anis_time_mean: Array.from(mc.nis).reduce((a, b) => a + b, 0) / mc.steps };
  writeFileSync(new URL('../validation/engine_output_ctl.json', import.meta.url), JSON.stringify(out, null, 1));
});
