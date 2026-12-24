// Wave 2 teaching helpers: flying qualities, snapshot deltas, CSV export. No physics recompute.
import { describe, it, expect } from 'vitest';
import { Lab, LESSON_CONDITION, PULSE } from '../src/core/lab';
import { FROUDE_K } from '../src/core/units';
import { gtm } from './load';
import { drLevel, flyingQualities, spLevel } from '../src/app/flyingQualities';
import { captureSnapshot, snapshotDelta } from '../src/app/snapshot';
import { runCsv } from '../src/app/exportRun';
import { INSTRUCTOR_NOTES } from '../src/app/instructorNotes';
import type { StepData } from '../src/app/lessons';

const lab = new Lab((cg) => gtm(cg));
const p = lab.point(LESSON_CONDITION);

function lonStep(sas = false): StepData {
  const sasDesign = sas ? lab.sas(p, 0.7, 1) : undefined;
  const pb = { label: 'nonlinear 6-DOF', t: Float64Array.from([0, 1, 2]), alpha: Float64Array.from([p.trim.alphaDeg, p.trim.alphaDeg + 1, p.trim.alphaDeg]), theta: Float64Array.from([p.trim.thetaDeg, p.trim.thetaDeg, p.trim.thetaDeg]), q: Float64Array.from([0, 1, 0]), V: Float64Array.from([p.trim.V, p.trim.V, p.trim.V]), de: Float64Array.from([p.trim.de, p.trim.de, p.trim.de]), h: Float64Array.from([0, 0, 0]), xN: Float64Array.from([0, 1, 2]), wg: Float64Array.from([0, 0, 0]), deFb: Float64Array.from([0, 0, 0]), sat: new Uint8Array(3), CL: Float64Array.from([0, 0, 0]) };
  return { point: p, poles: p.modes, polesCl: sasDesign?.modesCl, sasDesign, playback: pb };
}

describe('Wave 2 teaching helpers', () => {
  it('Class III Category B short-period levels follow the textbook ζ bands', () => {
    expect(spLevel(0.45)).toBe(1);
    expect(spLevel(0.30)).toBe(1);
    expect(spLevel(0.25)).toBe(2);
    expect(spLevel(0.16)).toBe(3);
    expect(spLevel(0.10)).toBe(0);
  });

  it('Dutch roll Level 1 needs ζ, ωn and ζ·ωn at Froude full scale', () => {
    const wnModel = 0.5 * FROUDE_K; // 0.5 rad/s full-scale
    expect(drLevel(0.35, wnModel)).toBe(1); // ζ·ωn,fs = 0.175 ≥ 0.15
    expect(drLevel(0.12, wnModel)).toBe(2); // ζ ≥ 0.02 and ζ·ωn,fs = 0.06 ≥ 0.05, but not Level 1
    expect(drLevel(0.01, wnModel)).toBe(3);
    expect(drLevel(0.12, 0.2 * FROUDE_K)).toBe(0); // ωn,fs < 0.4
  });

  it('flying-qualities badge reads the lesson SP pole and can rise when SAS is on', () => {
    const ol = flyingQualities(lonStep(false), false)[0];
    const cl = flyingQualities(lonStep(true), true)[0];
    expect(ol.mode).toBe('SP');
    expect(ol.zeta).toBeCloseTo(p.modes[0].zeta, 10);
    expect(cl.zeta).toBeGreaterThan(ol.zeta - 1e-9);
    expect(cl.level).toBeGreaterThanOrEqual(ol.level === 0 ? 0 : 1);
  });

  it('snapshot delta reports Δζ, Δωn and Δpeak against the frozen run', () => {
    const a = captureSnapshot(lonStep(false), 'ol');
    const b = captureSnapshot(lonStep(true), 'sas');
    const d = snapshotDelta(b, a);
    expect(d.rows.some((r) => r.name === 'SP')).toBe(true);
    expect(a.peaks.alpha).toBeGreaterThan(0.9);
    expect(d.peaks.find((x) => x.name === 'alpha')?.dPeak).toBeCloseTo(0, 9);
  });

  it('CSV export carries trim, A, B and the time history', () => {
    const csv = runCsv(lonStep(false), false);
    expect(csv).toMatch(/^# Flight Modes Lab run export/m);
    expect(csv).toMatch(/# A/);
    expect(csv).toMatch(/# B/);
    expect(csv).toMatch(/t_s,V_mps,alpha_deg/);
    expect(csv.trim().split('\n').length).toBeGreaterThan(8);
    void PULSE;
  });

  it('every lesson and the sandbox has EN and FA instructor notes with a prediction question', () => {
    for (let n = 1; n <= 12; n++) {
      expect(INSTRUCTOR_NOTES[n].en.ask.length).toBeGreaterThan(0);
      expect(INSTRUCTOR_NOTES[n].fa.ask.length).toBeGreaterThan(0);
      expect(INSTRUCTOR_NOTES[n].fa.talk[0]).toMatch(/[\u0600-\u06FF]/);
      expect(INSTRUCTOR_NOTES[n].fa.talk.join(' ')).not.toMatch(/گیاه/);
    }
  });
});
