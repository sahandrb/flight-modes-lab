// MIT — multi-angle replay (teaching videos): play the first seconds of the trace from camera 1, then restart from
// t = 0 on camera 2, and so on through all four angles, looping back to camera 1. Pure state machine; the playback
// clock and the camera are only switched, never the simulation data.

export const ANGLE_CAMS = ['side', 'chase', 'top', 'rear'] as const;
export type AngleCam = (typeof ANGLE_CAMS)[number];
/** Length of each angle segment in model seconds. */
export const ANGLE_SEG_S = 3;

/** Segment length for a trace: 3 s, or the whole trace when it is shorter. */
export function angleSegment(traceDuration: number): number {
  return Math.min(ANGLE_SEG_S, traceDuration > 0 ? traceDuration : ANGLE_SEG_S);
}

/**
 * Next multi-angle state after the clock reached time t on angle index idx (0…3).
 * Returns the (possibly reset) time, the angle index and whether the angle changed.
 */
export function multiAngleStep(t: number, idx: number, traceDuration: number): { t: number; idx: number; switched: boolean } {
  if (t < angleSegment(traceDuration) - 1e-9) return { t, idx, switched: false };
  return { t: 0, idx: (idx + 1) % ANGLE_CAMS.length, switched: true };
}

/** Index 0…3 of a camera in the multi-angle order. */
export function angleIndex(cam: string): number {
  const i = (ANGLE_CAMS as readonly string[]).indexOf(cam);
  return i < 0 ? 0 : i;
}
