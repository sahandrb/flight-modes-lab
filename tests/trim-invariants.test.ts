// Physical consistency of the level-flight trim (not a MATLAB comparison): flight-path angle and angle-of-attack trends.
import { describe, it, expect } from 'vitest';
import { trimLevel } from '../src/core/trim';
import { eom } from './load';

describe('trimLevel invariants', () => {
  const E = eom();
  it('level trim has theta = alpha (gamma = 0) and converges', () => {
    const t = trimLevel(E, { V: 40 });
    expect(t.converged).toBe(true);
    expect(t.thetaDeg).toBeCloseTo(t.alphaDeg, 8);
  });
  it('a 3 deg climb raises the pitch attitude by 3 deg over alpha', () => {
    const t = trimLevel(E, { V: 40, gammaDeg: 3 });
    expect(t.converged).toBe(true);
    expect(t.thetaDeg - t.alphaDeg).toBeCloseTo(3, 8);
  });
  it('trim angle of attack falls as airspeed rises', () => {
    const a = [30, 40, 50].map((V) => trimLevel(E, { V }).alphaDeg);
    expect(a[0]).toBeGreaterThan(a[1]);
    expect(a[1]).toBeGreaterThan(a[2]);
  });
});
