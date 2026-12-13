// Sanity checks for the eigenvalue helper used by the lesson modal analysis (known closed-form cases).
import { describe, it, expect } from 'vitest';
import { eigs } from '../src/core/ctl';

describe('eigs', () => {
  it('returns the diagonal of a triangular matrix, sorted by real part', () => {
    const e = eigs([[-3, 1, 0], [0, -1, 2], [0, 0, -2]]);
    expect(e.map((l) => l.re)).toEqual([-3, -2, -1].map((v) => expect.closeTo(v, 10)));
    e.forEach((l) => expect(l.im).toBeCloseTo(0, 10));
  });
  it('gives a conjugate pair -zeta*wn ± j*wn*sqrt(1-zeta^2) for a damped oscillator', () => {
    const wn = 4, z = 0.25;
    const e = eigs([[0, 1], [-wn * wn, -2 * z * wn]]);
    expect(e[0].re).toBeCloseTo(-z * wn, 10);
    expect(e[1].re).toBeCloseTo(-z * wn, 10);
    expect(Math.abs(e[0].im)).toBeCloseTo(wn * Math.sqrt(1 - z * z), 10);
    expect(e[0].im + e[1].im).toBeCloseTo(0, 10);
  });
});
