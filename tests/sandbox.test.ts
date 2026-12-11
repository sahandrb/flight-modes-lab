import { describe, it, expect } from 'vitest';
import { gtm } from './load';
import { Lab } from '../src/core/lab';
import { decodeSb, encodeSb, sandboxCompute, checkTrim, SB_DEFAULT, type SbState } from '../src/app/sandbox';

const lab = new Lab((cg) => gtm(cg));
describe('sandbox', () => {
  it('URL state round-trips and garbage is clamped to safe values', () => {
    const r = (a: number, b: number) => a + Math.random() * (b - a);
    for (let k = 0; k < 50; k++) {
      const s: SbState = { V: +r(20, 80).toFixed(2), hFt: Math.round(r(0, 10000)), cg: +r(15, 35).toFixed(2), input: (['de', 'da', 'dr', 'thr', 'gust'] as const)[k % 5], kind: (['step', 'doublet', 'pulse'] as const)[k % 3],
        amp: +r(-5, 5).toFixed(3), width: +r(0.1, 10).toFixed(2), ctl: (['ol', 'sas', 'lqr'] as const)[k % 3], T: Math.round(r(5, 120)), lag: k % 2 === 0 };
      const e = encodeSb(s);
      expect(decodeSb(new URLSearchParams(e))).toEqual(s);
      expect(encodeSb(decodeSb(new URLSearchParams(e)))).toBe(e);
    }
    const g = decodeSb(new URLSearchParams('V=9999&h=-5&cg=abc&in=xx&k=&a=1e9&w=0&c=evil&T=1'));
    expect(g).toEqual({ ...SB_DEFAULT, V: 80, hFt: 0, amp: 40, width: 0.1, T: 5 });
  });
  it('default condition trims cleanly and runs for every controller', () => {
    for (const ctl of ['ol', 'sas', 'lqr'] as const) {
      const d = sandboxCompute(lab, { ...SB_DEFAULT, ctl });
      expect(d.sandbox!.ok).toBe(true); expect(d.sandbox!.errors).toEqual([]);
      expect(d.lat!.trace.t.length).toBeGreaterThan(100);
      if (ctl !== 'ol') expect(Math.max(...d.sandbox!.cl!.map((p) => p.re))).toBeLessThan(0);
    }
  });
  it('refuses conditions where the trim fails or needs impossible controls (no run)', () => {
    const slow = sandboxCompute(lab, { ...SB_DEFAULT, V: 20 }); // below the trimmable speed
    expect(slow.sandbox!.ok).toBe(false); expect(slow.sandbox!.errors.length).toBeGreaterThan(0);
    expect(slow.lat!.label).toBe('trim (static)');
    const fast = sandboxCompute(lab, { ...SB_DEFAULT, V: 80 }); // trim diverges (throttle saturates at 100 %)
    expect(fast.sandbox!.ok).toBe(false); expect(fast.sandbox!.errors.join()).toMatch(/trim failed/);
    // synthetic failure: non-converged and non-finite trims are refused
    const p = lab.point({ V0: 45, cgPctMac: 21.99 });
    expect(checkTrim({ ...p, trim: { ...p.trim, converged: false, residual: 1e-2 } }, SB_DEFAULT).errors[0]).toMatch(/did not converge/);
    expect(checkTrim({ ...p, trim: { ...p.trim, alphaDeg: NaN } }, SB_DEFAULT).errors[0]).toMatch(/non-finite/);
    expect(checkTrim({ ...p, trim: { ...p.trim, thr: 130 } }, SB_DEFAULT).errors.join()).toMatch(/throttle/);
  });
  it('flags high-α conditions and big inputs hitting the NASA servo limits', () => {
    const lowV = sandboxCompute(lab, { ...SB_DEFAULT, V: 28 });
    if (lowV.sandbox!.ok) expect(lowV.sandbox!.warnings.join(' ')).toMatch(/α/);
    const big = sandboxCompute(lab, { ...SB_DEFAULT, input: 'da', kind: 'step', amp: 25, T: 6 });
    expect(big.sandbox!.limitPct!.da).toBeGreaterThan(50);
    expect(Math.max(...Array.from(big.lat!.trace.da))).toBeLessThanOrEqual(20 + 1e-9);
  });
});
