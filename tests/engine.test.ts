import { describe, it, expect } from 'vitest';
import { interpN } from '../src/core/interp';
import { loadTables } from '../data/gtm-nasa/adapter/gtm';
import { trimLevel } from '../src/core/trim';
import { longitudinal, modes } from '../src/core/linear';
import { manifest, bin, fixtures, ref, eom } from './load';

describe('interpolation reproduces scipy fixtures', () => {
  const T = loadTables(manifest, bin);
  it('all fixtures, linear and clip modes, to 1e-12', () => {
    let worst = 0;
    for (const f of fixtures) {
      for (const mode of ['linear', 'clip'] as const) {
        const got = interpN(T[f.table], f.query, mode);
        f[mode].forEach((v: number, i: number) => { worst = Math.max(worst, Math.abs(got[i] - v) / Math.max(1, Math.abs(v))); });
      }
    }
    expect(worst).toBeLessThan(1e-12);
  });
});

describe('engine vs independent Python reference (NASA default config)', () => {
  const E = eom();
  for (const key of ['tas_33.5', 'tas_45.0']) {
    it(`trim + linear model at ${key}`, () => {
      const r = ref.nasa_config[key];
      const t = trimLevel(E, { V: r.tas_mps });
      expect(t.converged).toBe(true);
      expect(t.residual).toBeLessThan(1e-8);
      expect(Math.abs(t.alphaDeg - r.alpha_deg)).toBeLessThan(1e-6);
      expect(Math.abs(t.de - r.elevator_deg)).toBeLessThan(1e-6);
      expect(Math.abs(t.thr - r.throttle_pct)).toBeLessThan(1e-5);
      const L = longitudinal(E, t.x, { de: t.de, thr: t.thr });
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const a = L.A4[i][j], b = r.A4_SI[i][j];
        expect(Math.abs(a - b)).toBeLessThan(1e-5 * Math.max(1, Math.abs(b)));
      }
      const m = modes(L.A4);
      expect(Math.abs(m[0].re - r.modes.SP.re) / Math.abs(r.modes.SP.re)).toBeLessThan(1e-5);
      expect(Math.abs(m[0].im - r.modes.SP.im) / r.modes.SP.im).toBeLessThan(1e-5);
      expect(Math.abs(m[1].period - r.modes.PH.period_s) / r.modes.PH.period_s).toBeLessThan(1e-4);
      for (let i = 0; i < 4; i++) expect(Math.abs(L.B4[i] - r.B4_SI[i])).toBeLessThan(1e-4 * Math.max(1, Math.abs(r.B4_SI[i])));
    });
  }
});
