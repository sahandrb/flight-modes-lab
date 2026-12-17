// MIT — teaching-video display helpers. They change only what the 3-D view draws: every displayed angle is the trim
// value plus the true deviation from trim times a visual gain (×1 = true angles). Simulation state, read-outs and plots
// never use these values.

export const VIS_GAINS = [1, 3, 5] as const;
export type VisGain = (typeof VIS_GAINS)[number];

const clamp = (v: number, lim: number) => (v > lim ? lim : v < -lim ? -lim : v);

/**
 * Visual angle = trim + (value − trim) · gain, with the magnified deviation limited to ±limitDeg so the model
 * never folds over. At gain 1 the result is exactly value (no clamp). Pure: arguments are not modified.
 */
export function visAngle(trim: number, value: number, gain: number, limitDeg = Infinity): number {
  if (gain === 1) return value;
  return trim + clamp((value - trim) * gain, limitDeg);
}

/** Next visual gain in the ×1 → ×3 → ×5 → ×1 cycle. */
export function nextVisGain(g: number): VisGain {
  const i = VIS_GAINS.indexOf(g as VisGain);
  return VIS_GAINS[(i + 1) % VIS_GAINS.length];
}

/** Visual limits (degrees of magnified deviation). */
export const VIS_LIMIT = { angle: 35, elevator: 40 } as const;

/** Elevator highlight strength 0…1: 0 while |δe − δe_trim| ≤ 0.25°, then rises linearly to 1 at a 3° deviation. */
export function elevatorHighlight(de: number, trimDe: number): number {
  const d = Math.abs(de - trimDe);
  if (!(d > 0.25)) return 0;
  return Math.min(1, (d - 0.25) / 2.75);
}

/** Playback clock after advancing by dt·rate seconds: wraps to the start when looping, otherwise stops at the end. */
export function advanceClock(t: number, dt: number, rate: number, T: number, loop: boolean): { t: number; ended: boolean } {
  const next = t + dt * rate;
  if (next < T) return { t: next, ended: false };
  if (loop && T > 0) return { t: next % T, ended: false };
  return { t: T, ended: true };
}
