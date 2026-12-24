// MIT — sampling helpers for playback traces.
import type { Playback } from './lessons';
export interface Sample { i: number; f: number; t: number; alpha: number; theta: number; q: number; V: number; de: number; h: number; xN: number; wg: number; deFb: number; sat: boolean; CL: number }
export function idxAt(t: Float64Array, tt: number): [number, number] {
  const n = t.length; if (tt <= t[0]) return [0, 0]; if (tt >= t[n - 1]) return [n - 1, 0];
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= tt) lo = m; else hi = m; }
  return [lo, (tt - t[lo]) / (t[lo + 1] - t[lo])];
}
/** Map a pointer x in SVG user units to a model time on a Plot (same L/R margins as widgets.Plot). */
export function timeFromPlotX(x: number, w: number, tMax: number, L = 62, Rr = 10): number {
  const span = Math.max(1e-9, w - L - Rr);
  const u = (x - L) / span;
  return Math.max(0, Math.min(tMax, u * tMax));
}

export function sampleAt(pb: Playback, tt: number): Sample {
  const [i, f] = idxAt(pb.t, tt), j = Math.min(i + 1, pb.t.length - 1);
  const L = (a: ArrayLike<number>) => a[i] + (a[j] - a[i]) * f;
  return { i, f, t: tt, alpha: L(pb.alpha), theta: L(pb.theta), q: L(pb.q), V: L(pb.V), de: L(pb.de), h: L(pb.h), xN: L(pb.xN), wg: L(pb.wg), deFb: L(pb.deFb), sat: pb.sat[i] === 1, CL: pb.CL ? L(pb.CL) : 0 };
}
