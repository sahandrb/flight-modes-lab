// Sanity checks for the state-feedback closed-loop matrix A - B K (hand-computed cases, no aircraft data).
import { describe, it, expect } from 'vitest';
import { closedLoop } from '../src/core/linear';

const A = [[0, 1, 0, 0], [-2, -3, 4, 5], [6, 0, -1, 2], [0, 0, 1, 0]];
const B = [0, 1, 0, 0];

describe('closedLoop', () => {
  it('zero feedback gain leaves A unchanged', () => {
    expect(closedLoop(A, B, [0, 0, 0, 0])).toEqual(A);
  });
  it('subtracts B K element by element', () => {
    // B K has rows [0,0,0,0] except row 1 = B[1] * K = [0.5, -1, 2, 0.25]
    const K = [0.5, -1, 2, 0.25];
    expect(closedLoop(A, B, K)).toEqual([[0, 1, 0, 0], [-2.5, -2, 2, 4.75], [6, 0, -1, 2], [0, 0, 1, 0]]);
  });
  it('does not modify the open-loop matrix A', () => {
    const copy = A.map((r) => [...r]);
    closedLoop(A, [1, 2, 3, 4], [1, 1, 1, 1]);
    expect(A).toEqual(copy);
  });
});
