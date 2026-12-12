// LQR and Kalman filter vs the independent Python/scipy reference (validation/gtm_ctl.py → reference_python_ctl.json).
// NOT a MATLAB/Simulink validation.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gtm } from './load';
import { Lab, LESSON_CONDITION } from '../src/core/lab';
import { care, lqr, brysonWeights, costMatrix, LON_XMAX, LON_UMAX, LAT_XMAX, LAT_UMAX, kfSteadyState, expm, lyap, mmul, tr } from '../src/core/ctl';
import { buildKf, kfMonteCarlo, kfNonlinear, R_SIG, P0_SIG, Q_MODEL, SIG_W, L_W, Q_BIAS, KF_DT } from '../src/core/kf';

const ref = JSON.parse(readFileSync(new URL('../validation/reference_python_ctl.json', import.meta.url), 'utf8'));
const maxRel = (a: number[][], b: number[][], floor = 1e-12) => {
  let m = 0; const s = Math.max(floor, ...b.flat().map(Math.abs));
  a.forEach((r, i) => r.forEach((v, j) => { m = Math.max(m, Math.abs(v - b[i][j]) / s); })); return m;
};
const lab = new Lab((cg) => gtm(cg));
const p = lab.point(LESSON_CONDITION), lp = lab.latPoint(LESSON_CONDITION);
const sortEv = (e: { re: number; im: number }[]) => e.map((l) => [l.re, l.im]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);

describe('CARE / LQR', () => {
  it('lesson constants match the Python reference', () => {
    expect(maxRel([LON_XMAX, LON_UMAX, LAT_XMAX, LAT_UMAX], [ref.lon.xmax, ref.lon.umax, ref.lat.xmax, ref.lat.umax])).toBeLessThan(1e-15);
  });
  it('TS CARE solver on the Python A, B reproduces scipy solve_continuous_are to 1e-9', () => {
    for (const [sys, cases] of [[ref.lon, ref.lon.cases], [ref.lat, ref.lat.cases]] as any) {
      for (const c of Object.values(cases) as any[]) {
        const Q = c.Q.map((v: number, i: number) => c.Q.map((_: number, j: number) => (i === j ? v : 0)));
        const R = c.R.map((v: number, i: number) => c.R.map((_: number, j: number) => (i === j ? v : 0)));
        const { P, K } = care(sys.A, sys.B, Q, R);
        expect(maxRel(P, c.P)).toBeLessThan(1e-9);
        expect(maxRel(K, c.K)).toBeLessThan(1e-9);
        // residual of the Riccati equation itself
        const BRB = mmul(mmul(sys.B, R.map((r: number[], i: number) => r.map((v, j) => (i === j ? 1 / v : 0)))), tr(sys.B));
        const res = mmul(tr(sys.A), P).map((r, i) => r.map((v, j) => v + mmul(P, sys.A)[i][j] - mmul(mmul(P, BRB), P)[i][j] + Q[i][j]));
        expect(Math.max(...res.flat().map(Math.abs)) / Math.max(...Q.flat())).toBeLessThan(1e-9);
      }
    }
  });
  it('app linearisation + LQR gains agree with Python end-to-end (longitudinal and lateral)', () => {
    for (const [k, c] of Object.entries(ref.lon.cases) as any) {
      const { Q, R } = brysonWeights(LON_XMAX, LON_UMAX, c.s);
      const d = lqr(p.A, p.B.map((b) => [b]), Q, R);
      expect(maxRel(d.K, c.K), `lon ${k}`).toBeLessThan(2e-5);
      expect(maxRel(sortEv(d.poles), c.eig_cl), `lon poles ${k}`).toBeLessThan(2e-5);
    }
    for (const [k, c] of Object.entries(ref.lat.cases) as any) {
      const { Q, R } = brysonWeights(LAT_XMAX, LAT_UMAX, c.s);
      const d = lqr(lp.A, lp.B, Q, R);
      expect(maxRel(d.K, c.K), `lat ${k}`).toBeLessThan(2e-5);
      expect(maxRel(sortEv(d.poles), c.eig_cl), `lat poles ${k}`).toBeLessThan(2e-5);
    }
  });
  it('LQR is optimal for its own cost: J_LQR ≤ J_SAS for every initial state; S_LQR = P', () => {
    const { Q, R } = brysonWeights(LON_XMAX, LON_UMAX, [0, 0, 0, 0, 0]);
    const d = lqr(p.A, p.B.map((b) => [b]), Q, R);
    const S = costMatrix(p.A, p.B.map((b) => [b]), d.K, Q, R);
    expect(maxRel(S, d.P)).toBeLessThan(1e-9);
    const sas = lab.sas(p);
    const Ss = costMatrix(p.A, p.B.map((b) => [b]), [sas.K], Q, R);
    const diff = Ss.map((r, i) => r.map((v, j) => v - d.P[i][j]));   // must be positive semidefinite
    for (let t = 0; t < 200; t++) {
      const x = [0, 1, 2, 3].map(() => Math.random() - 0.5);
      expect(x.reduce((s, xi, i) => s + xi * diff[i].reduce((a, v, j) => a + v * x[j], 0), 0)).toBeGreaterThan(-1e-9);
    }
  });
  it('expm and lyap sanity', () => {
    const E = expm([[0, 1], [-1, 0]]);
    expect(Math.abs(E[0][0] - Math.cos(1)) + Math.abs(E[0][1] - Math.sin(1))).toBeLessThan(1e-14);
    const X = lyap([[-1, 2], [0, -3]], [[1, 0], [0, 1]]);
    const r = mmul([[-1, 2], [0, -3]], X).map((row, i) => row.map((v, j) => v + mmul(X, [[-1, 0], [2, -3]])[i][j] + (i === j ? 1 : 0)));
    expect(Math.max(...r.flat().map(Math.abs))).toBeLessThan(1e-13);
  });
});

describe('Kalman filter', () => {
  const k = buildKf(p), kr = ref.kf;
  it('constants and sensor σ match the Python reference (NoiseParams_T2.m)', () => {
    expect(maxRel([R_SIG, P0_SIG, Q_MODEL, [SIG_W, L_W, Q_BIAS, KF_DT]], [kr.R_sigma, kr.P0_sigma, kr.q_model, [kr.sigma_w_mps, kr.L_w_m, kr.q_bias, kr.dt]])).toBeLessThan(1e-14);
  });
  it('measurement Jacobian, discretisation and process noise agree with Python', () => {
    expect(maxRel(k.H.map((r) => r.slice(0, 5)), kr.H)).toBeLessThan(2e-5);
    expect(maxRel(k.D, kr.D.map((v: number) => [v]), 1)).toBeLessThan(2e-5);
    expect(maxRel(k.Aaug, kr.Aaug)).toBeLessThan(2e-5);
    expect(maxRel(k.Phi, kr.Phi)).toBeLessThan(2e-6);
    expect(maxRel(k.Qd, kr.Qd)).toBeLessThan(2e-5);
    expect(maxRel(k.Gam, kr.Gu.map((v: number) => [v]))).toBeLessThan(2e-5);
  });
  it('steady-state covariance and gain agree with scipy solve_discrete_are', () => {
    const ss = kfSteadyState(k);
    // compare σ per state (relative) — scales differ by orders of magnitude across states
    ss.Ppost.forEach((r, i) => expect(Math.abs(Math.sqrt(r[i]) / kr.sigma_post_ss[i] - 1), `σ ${i}`).toBeLessThan(1e-4));
    expect(maxRel(ss.K, kr.K_ss)).toBeLessThan(1e-4);
  });
  it('Monte-Carlo NEES/NIS consistency (linear truth, 50 runs × 30 s): inside the 95 % χ² band', () => {
    const mc = kfMonteCarlo(k, 50, 1500, 11);
    const [lo, hi] = kr.mc.anees_band95, [lo5, hi5] = kr.mc.anis_band95;
    let inN = 0, inS = 0, mN = 0;
    for (let s = 0; s < mc.steps; s++) { if (mc.nees[s] > lo && mc.nees[s] < hi) inN++; if (mc.nis[s] > lo5 && mc.nis[s] < hi5) inS++; mN += mc.nees[s] / mc.steps; }
    expect(inN / mc.steps).toBeGreaterThan(0.9);
    expect(inS / mc.steps).toBeGreaterThan(0.9);
    expect(Math.abs(mN - 6)).toBeLessThan(0.3);
    // Python's own Monte Carlo (numpy RNG) passes the same check
    expect(kr.mc.frac_in_band).toBeGreaterThan(0.9); expect(Math.abs(kr.mc.anees_time_mean - 6)).toBeLessThan(0.3);
    expect(Math.abs(mN - kr.mc.anees_time_mean)).toBeLessThan(0.4);
  });
  it('on the nonlinear 6-DOF truth the filter tracks inside ±3σ most of the time; unmodelled NASA biases break consistency', () => {
    const ok = kfNonlinear(p, k, { duration: 30, seed: 3, biasQ: 0.1547 * Math.PI / 180 });
    const n = ok.kf.t.length; let in3 = 0, tot = 0;
    for (let i = 0; i < 6; i++) for (let j = 50; j < n; j++) { tot++; if (Math.abs(ok.kf.truth[i][j] - ok.kf.est[i][j]) < 3 * ok.kf.sig[i][j]) in3++; }
    expect(in3 / tot).toBeGreaterThan(0.95);
    const meanNees = (a: Float64Array) => a.slice(250).reduce((s, v) => s + v, 0) / (a.length - 250);
    const bad = kfNonlinear(p, k, { duration: 30, seed: 3, biasQ: 0.1547 * Math.PI / 180, unmodelled: true });
    expect(meanNees(bad.kf.nees)).toBeGreaterThan(5 * meanNees(ok.kf.nees));
  });
});

import { LESSONS } from '../src/app/lessons';
describe('lessons 9–11 acceptance', () => {
  const ctx = { lab, sas: false, cgIndex: 0, lqrS: null };
  it('every step computes; LQR closed loop stable; LQR beats SAS on its own cost; lateral LQR levels the wings', () => {
    for (const n of [9, 10, 11]) {
      const L = LESSONS.find((l) => l.n === n)!;
      L.steps.forEach((st) => {
        const d = st.compute(ctx);
        if (d.ctl) {
          expect(Math.max(...d.ctl.poles.map((p) => p.re))).toBeLessThan(0);
          if (d.ctl.J) expect(d.ctl.J.lqr).toBeLessThan(d.ctl.J.sas);
          if (d.ctl.peak.label.startsWith('|φ|')) expect(d.ctl.peak.lqr).toBeLessThan(0.2 * d.ctl.peak.ref);
          expect(st.lqrPreset).toBeDefined();
        }
        if (n === 11) expect(d.kf).toBeDefined();
      });
    }
  });
  it('sliders change the design (R ↓ → faster fastest pole, larger gains)', () => {
    const st = LESSONS.find((l) => l.n === 9)!.steps[0];
    const a = st.compute(ctx).ctl!, b = st.compute({ ...ctx, lqrS: [0, 0, 0, 0, -2] }).ctl!;
    expect(Math.min(...b.poles.map((p) => p.re))).toBeLessThan(Math.min(...a.poles.map((p) => p.re)));
    expect(Math.abs(b.K[0][3])).toBeGreaterThan(5 * Math.abs(a.K[0][3]));
  });
  it('scalar LQR matches the closed-form Riccati solution', () => {
    // ẋ = a x + u, Q = R = 1: P = a + √(a²+1), K = P, closed-loop pole = −√(a²+1)
    for (const a of [-2, 0, 0.5, 3]) {
      const d = lqr([[a]], [[1]], [[1]], [[1]]);
      const P = a + Math.sqrt(a * a + 1);
      expect(d.P[0][0]).toBeCloseTo(P, 8);
      expect(d.K[0][0]).toBeCloseTo(P, 8);
      expect(d.poles[0].re).toBeCloseTo(-Math.sqrt(a * a + 1), 8);
    }
  });
});
