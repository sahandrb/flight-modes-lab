import { describe, it, expect } from 'vitest';
import { multiAngleStep, angleSegment, angleIndex, ANGLE_CAMS } from '../src/app/multiAngle';

describe('multi-angle 3 s replay state machine', () => {
  it('keeps the angle while t < 3 s', () => {
    expect(multiAngleStep(0, 0, 70)).toEqual({ t: 0, idx: 0, switched: false });
    expect(multiAngleStep(2.99, 1, 70)).toEqual({ t: 2.99, idx: 1, switched: false });
  });
  it('advances camera 1 → 2 → 3 → 4 → 1 at t = 3 s and resets t to 0', () => {
    let idx = 0; const seen = [ANGLE_CAMS[idx]];
    for (let hop = 0; hop < 4; hop++) {
      const r = multiAngleStep(3.0, idx, 70);
      expect(r.switched).toBe(true); expect(r.t).toBe(0);
      idx = r.idx; seen.push(ANGLE_CAMS[idx]);
    }
    expect(seen).toEqual(['side', 'chase', 'top', 'rear', 'side']);
  });
  it('uses the whole trace when it is shorter than 3 s', () => {
    expect(angleSegment(2)).toBe(2);
    expect(multiAngleStep(1.5, 0, 2).switched).toBe(false);
    expect(multiAngleStep(2, 0, 2)).toEqual({ t: 0, idx: 1, switched: true });
    expect(angleSegment(70)).toBe(3);
  });
  it('maps cameras to angle indices', () => {
    expect(angleIndex('side')).toBe(0); expect(angleIndex('rear')).toBe(3); expect(angleIndex('?')).toBe(0);
  });
});
