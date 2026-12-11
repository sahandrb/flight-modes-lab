import { describe, it, expect } from 'vitest';
import { Lab, LESSON_CONDITION, PULSE, GUST, CG_STEPS } from '../src/core/lab';
import { gtm } from './load';
import { eig4, jacobians } from '../src/core/linear';
import { D2R } from '../src/core/units';

const lab = new Lab((cg) => gtm(cg));
const p = lab.point(LESSON_CONDITION);
const maxAbs = (a: ArrayLike<number>) => Array.from(a).reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe('lesson acceptance (spec §5)', () => {
  it('L1: trim residual < 1e-8 and alpha(0.9 V0) > alpha(V0)', () => {
    expect(p.trim.residual).toBeLessThan(1e-8);
    const p9 = lab.point({ ...LESSON_CONDITION, V0: 0.9 * LESSON_CONDITION.V0 });
    expect(p9.trim.alphaDeg).toBeGreaterThan(p.trim.alphaDeg);
    expect(p9.trim.alphaDeg).toBeLessThan(8);
  });
  it('L2: CG aft moves SP poles toward the imaginary axis; all trims stay < 8 deg', () => {
    const re = CG_STEPS.map((cg) => lab.point({ ...LESSON_CONDITION, cgPctMac: cg }));
    for (const q of re) expect(q.trim.alphaDeg).toBeLessThan(8);
    for (let i = 1; i < re.length; i++) expect(Math.abs(re[i].modes[0].re)).toBeLessThan(Math.abs(re[i - 1].modes[0].re) + 1e-9);
    const tr = lab.pulse(p, PULSE, 20);
    expect(maxAbs(tr.alpha)).toBeLessThan(8);
  });
  it('eigenvectors satisfy A v = lambda v', () => {
    for (const m of p.modes) {
      for (let r = 0; r < 4; r++) {
        const Av_re = p.A[r].reduce((s, a, j) => s + a * m.vecRe[j], 0), Av_im = p.A[r].reduce((s, a, j) => s + a * m.vecIm[j], 0);
        const lv_re = m.re * m.vecRe[r] - m.im * m.vecIm[r], lv_im = m.re * m.vecIm[r] + m.im * m.vecRe[r];
        expect(Math.abs(Av_re - lv_re) + Math.abs(Av_im - lv_im)).toBeLessThan(1e-9 * (1 + Math.abs(m.re) + Math.abs(m.im)));
      }
    }
  });
  it('L3: pure SP keeps PH coordinate < 1 %; pure PH keeps |dalpha| < 0.1 |dtheta|', () => {
    const xs = lab.pureIC(p, 'SP');
    const r = lab.modal(p, xs, 15);
    const cSP = Math.hypot(...r.coeff[r.spIdx[0]]), cPH = Math.hypot(...r.coeff[r.phIdx[0]]);
    expect(cPH / cSP).toBeLessThan(0.01);
    const xp = lab.pureIC(p, 'PH');
    const rp = lab.modal(p, xp, 120);
    expect(maxAbs(rp.total[1])).toBeLessThan(0.1 * maxAbs(rp.total[3]));
  });
  it('L4: total = SP + PH to 1e-9', () => {
    const r = lab.modal(p, [1, 2 * D2R, 0, 0], 60);
    // independent total: linear RK4 of the same IC
    const lin = lab.linear(p, [1, 2 * D2R, 0, 0], 60, () => 0, () => 0);
    let err = 0;
    for (let k = 0; k < r.t.length; k += 50) {
      const n = Math.round(r.t[k] / (1 / 200));
      for (let i = 0; i < 4; i++) err = Math.max(err, Math.abs(r.total[i][k] - lin.x[i][n]) / (1 + Math.abs(lin.x[i][n])));
    }
    expect(err).toBeLessThan(1e-7); // RK4 vs exact modal solution
    for (let k = 0; k < r.t.length; k++) for (let i = 0; i < 4; i++) expect(Math.abs(r.total[i][k] - (r.sp[i][k] + r.ph[i][k]))).toBeLessThan(1e-12);
  });
  it('L5: closed-loop eig match targets to 1e-6 and nonlinear closed loop stays in limits', () => {
    const s = lab.sas(p);
    const e = eig4(s.Acl);
    for (const tg of s.targets) {
      const best = Math.min(...e.re.map((re, i) => Math.hypot(re - tg.re, e.im[i] - tg.im) / Math.hypot(tg.re, tg.im)));
      expect(best).toBeLessThan(1e-6);
    }
    const tr = lab.pulse(p, PULSE, 20, s.K);
    expect(maxAbs(tr.alpha)).toBeLessThan(8);
    expect(maxAbs(tr.de)).toBeLessThan(30);
  });
  it('L6: gust column Bg equals finite-difference df/dwg (already FD) and gust run stays < 8 deg', () => {
    const tr = lab.gust(p, GUST, 30);
    expect(maxAbs(tr.alpha)).toBeLessThan(8);
    // gust enters only through air-relative velocity: at trim (q=r=0) an up-gust w_g is equivalent to
    // Δu_air = -sinθ·w_g, Δw_air = +cosθ·w_g, so Bg = -sinθ·A[:,u] + cosθ·A[:,w] on the u, w, q rows
    const J = jacobians(p.eom, p.trim.x, { de: p.trim.de, thr: p.trim.thr });
    const th = p.trim.x[7];
    for (const r of [0, 2, 4]) {
      const pred = -Math.sin(th) * J.A[r][0] + Math.cos(th) * J.A[r][2];
      expect(Math.abs(J.Bg[r] - pred)).toBeLessThan(1e-6 * Math.max(1, Math.abs(pred)));
    }
  });
});
