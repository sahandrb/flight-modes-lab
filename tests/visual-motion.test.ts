// Teaching-video display helpers: visual magnification scales only the deviation from trim, ×1 is exact,
// and nothing is mutated. Playback loop wraps the clock instead of stopping.
import { describe, it, expect } from 'vitest';
import { visAngle, nextVisGain, elevatorHighlight, advanceClock, VIS_LIMIT } from '../src/scene/visualMotion';

describe('visual motion magnification (display only)', () => {
  it('×1 returns the true angle exactly, even for large deviations', () => {
    for (const [trim, v] of [[3.9, 3.9], [3.9, 6.2], [-1.2, 40], [0, -50]]) expect(visAngle(trim, v, 1, 35)).toBe(v);
  });
  it('scales only the deviation from trim', () => {
    expect(visAngle(4, 6, 3)).toBeCloseTo(10, 12); // 4 + 2·3
    expect(visAngle(4, 4, 5)).toBe(4); // at trim nothing moves
    expect(visAngle(-2, -3, 5)).toBeCloseTo(-7, 12);
  });
  it('limits the magnified deviation and does not mutate its inputs', () => {
    const args = Object.freeze({ trim: 4, v: 20 });
    expect(visAngle(args.trim, args.v, 5, VIS_LIMIT.angle)).toBe(4 + 35);
    expect(visAngle(args.trim, -20, 5, VIS_LIMIT.angle)).toBe(4 - 35);
    expect(args).toEqual({ trim: 4, v: 20 });
  });
  it('cycles ×1 → ×3 → ×5 → ×1', () => {
    expect(nextVisGain(1)).toBe(3); expect(nextVisGain(3)).toBe(5); expect(nextVisGain(5)).toBe(1);
  });
  it('elevator highlight is off within 0.25° of trim and grows with the deflection', () => {
    expect(elevatorHighlight(-3.9, -3.9)).toBe(0);
    expect(elevatorHighlight(-3.7, -3.9)).toBe(0);
    const a = elevatorHighlight(-2.9, -3.9), b = elevatorHighlight(-0.9, -3.9);
    expect(a).toBeGreaterThan(0); expect(b).toBeGreaterThan(a); expect(b).toBe(1);
  });
  it('loop wraps the playback clock to the start; without loop it stops at the end', () => {
    expect(advanceClock(9.9, 0.2, 1, 10, true).t).toBeCloseTo(0.1, 12);
    expect(advanceClock(9.9, 0.2, 1, 10, true).ended).toBe(false);
    expect(advanceClock(9.9, 0.2, 1, 10, false)).toEqual({ t: 10, ended: true });
    expect(advanceClock(2, 0.1, 2, 10, true)).toEqual({ t: 2.2, ended: false });
  });
});
