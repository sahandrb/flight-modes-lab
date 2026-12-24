// Board-inspector display helpers: they must reuse the engine matrices, not invent new physics.
import { describe, it, expect } from 'vitest';
import { Lab, LESSON_CONDITION } from '../src/core/lab';
import { closedLoop, modes, latModes } from '../src/core/linear';
import { lqr, brysonWeights, LON_XMAX, LON_UMAX, LAT_XMAX, LAT_UMAX } from '../src/core/ctl';
import { FROUDE_K } from '../src/core/units';
import { gtm } from './load';
import { asCols, boardModel, boardModes, closedLoopABK, entryHint, entrySymbol, modalRowsFromLon } from '../src/app/boardMath';
import { timeFromPlotX } from '../src/app/playback';
import type { StepData } from '../src/app/lessons';

const lab = new Lab((cg) => gtm(cg));
const p = lab.point(LESSON_CONDITION);
const lat = lab.latPoint(LESSON_CONDITION);

function lonStep(extra: Partial<StepData> = {}): StepData {
  return { point: p, poles: p.modes, playback: { label: 'trim (static)', t: Float64Array.from([0, 1]), alpha: Float64Array.from([0, 0]), theta: Float64Array.from([0, 0]), q: Float64Array.from([0, 0]), V: Float64Array.from([p.trim.V, p.trim.V]), de: Float64Array.from([p.trim.de, p.trim.de]), h: Float64Array.from([0, 0]), xN: Float64Array.from([0, 0]), wg: Float64Array.from([0, 0]), deFb: Float64Array.from([0, 0]), sat: new Uint8Array(2), CL: Float64Array.from([0, 0]) }, ...extra };
}

describe('board inspector (display only)', () => {
  it('SAS closed-loop A − BK matches the engine Ackermann design', () => {
    const sas = lab.sas(p, 0.7, 1.0);
    const Acl = closedLoop(p.A, p.B, sas.K);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) expect(Acl[i][j]).toBeCloseTo(sas.Acl[i][j], 12);
    const d = lonStep({ sasDesign: sas, polesCl: sas.modesCl });
    const m = boardModel(d, true)!;
    expect(m.loop).toBe('sas');
    expect(m.Acl).toBe(sas.Acl);
    const rows = boardModes(d, m, true);
    expect(rows.some((r) => r.name === 'SP' && r.loop === 'ol')).toBe(true);
    expect(rows.some((r) => r.name === 'SP' && r.loop === 'sas')).toBe(true);
  });

  it('LQR A − BK rebuilt from the stored K matches lqr().Acl', () => {
    const B = p.B.map((b) => [b]);
    const { Q, R } = brysonWeights(LON_XMAX, LON_UMAX, [0, 0, 0, 0, 0]);
    const dsg = lqr(p.A, B, Q, R);
    const Acl = closedLoopABK(p.A, asCols(p.B), dsg.K);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) expect(Acl[i][j]).toBeCloseTo(dsg.Acl[i][j], 10);
    const latB = lat.B;
    const w = brysonWeights(LAT_XMAX, LAT_UMAX, [0, 0, 0, 0, 0]);
    const dl = lqr(lat.A, latB, w.Q, w.R);
    const Alat = closedLoopABK(lat.A, latB, dl.K);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) expect(Alat[i][j]).toBeCloseTo(dl.Acl[i][j], 10);
  });

  it('modal rows keep the engine eigenvalues and apply Froude scaling only for display', () => {
    const rows = modalRowsFromLon(p.modes, 'ol');
    const sp = rows.find((r) => r.name === 'SP')!;
    expect(sp.re).toBe(p.modes[0].re);
    expect(sp.wn).toBe(p.modes[0].wn);
    expect(sp.wnFs).toBeCloseTo(p.modes[0].wn / FROUDE_K, 12);
    expect(sp.periodFs).toBeCloseTo(p.modes[0].period * FROUDE_K, 12);
    expect(sp.zeta).toBe(p.modes[0].zeta);
    const latRows = latModes(lat.A);
    expect(latRows.map((m) => m.name).sort().join()).toBe(['DR', 'ROLL', 'SPIRAL'].sort().join());
  });

  it('derivative labels name M_α, M_q, L_p, L_β and N_β', () => {
    expect(entrySymbol('lon', 'A', 2, 1)).toBe('q_α');
    expect(entryHint('lon', 'A', 2, 1).en).toMatch(/M_α/);
    expect(entryHint('lon', 'A', 2, 2).en).toMatch(/M_q/);
    expect(entryHint('lat', 'A', 1, 0).en).toMatch(/L_β/);
    expect(entryHint('lat', 'A', 1, 1).en).toMatch(/L_p/);
    expect(entryHint('lat', 'A', 2, 0).en).toMatch(/N_β/);
    expect(entryHint('lon', 'A', 2, 1).fa).toMatch(/M_α/);
    expect(entryHint('lon', 'A', 2, 1).fa).not.toMatch(/گیاه/);
  });

  it('plot scrub maps the left and right margins to t = 0 and t = tMax', () => {
    expect(timeFromPlotX(62, 640, 15)).toBeCloseTo(0, 9);
    expect(timeFromPlotX(630, 640, 15)).toBeCloseTo(15, 9);
    expect(timeFromPlotX(0, 640, 15)).toBe(0);
    expect(timeFromPlotX(999, 640, 15)).toBe(15);
    const mid = timeFromPlotX(62 + (640 - 62 - 10) / 2, 640, 20);
    expect(mid).toBeCloseTo(10, 9);
  });

  it('open-loop board model uses the lesson A and B, not a recomputed plant', () => {
    const m = boardModel(lonStep(), false)!;
    expect(m.A).toBe(p.A);
    expect(m.B[0][0]).toBe(p.B[0]);
    expect(modes(m.A)[0].re).toBeCloseTo(p.modes[0].re, 12);
  });
});
