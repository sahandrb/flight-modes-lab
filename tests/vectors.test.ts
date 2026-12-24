// The 3-D teaching overlay is a UI flag. It must not change the engine operating point.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { Lab, LESSON_CONDITION } from '../src/core/lab';
import { gtm } from './load';

describe('3-D teaching vectors', () => {
  it('lesson trim and modes stay the validated engine values', () => {
    const p = new Lab((cg) => gtm(cg)).point(LESSON_CONDITION);
    expect(p.trim.V).toBe(45);
    expect(p.trim.alphaDeg).toBeCloseTo(3.9249, 3);
    expect(p.modes[0].zeta).toBeCloseTo(0.4328, 3);
    expect(p.modes[1].period).toBeCloseTo(24.401, 2);
  });
  it('the scene draws the body triad and velocity arrow only from the vectors flag', () => {
    const src = readFileSync('src/scene/Scene.tsx', 'utf8');
    expect(src).toMatch(/vectors && <TeachTriad/);
    expect(src).toMatch(/V \(at γ\)/);
    expect(src).toMatch(/x<sub>b<\/sub>/);
    expect(src).toMatch(/y<sub>b<\/sub>/);
    expect(src).toMatch(/z<sub>b<\/sub>/);
  });
  it('longitudinal lessons render only the free-flight scene', () => {
    const src = readFileSync('src/scene/Scene.tsx', 'utf8');
    expect(src).not.toMatch(/TunnelScene|TunnelRoom|function Smoke|streamlines/);
    expect(src).toMatch(/lat \? <LatScene \/> : <FreeScene \/>/);
    expect(src).toMatch(/ghostSP/);
    expect(src).toMatch(/axes && <BodyAxes/);
  });
});
