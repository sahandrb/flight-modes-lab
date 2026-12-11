// MIT — schematic 2-D potential-flow surrogate for the smoke lines (NOT CFD).
// Uniform stream U (+x, left→right on screen) + source/sink pair along the body axis (Rankine-oval
// fuselage) + a bound vortex at the wing whose circulation follows the engine's lift coefficient.
export interface FlowParams { alphaDeg: number; CL: number; cbar: number; gain: number }

export function velocity(x: number, y: number, fp: FlowParams): [number, number] {
  const a = (fp.alphaDeg * Math.PI) / 180;
  // nose is upstream (−x); nose-up pitch rotates the nose toward +y
  const nx = -Math.cos(a), ny = Math.sin(a);
  const L = 1.25, Q = 2 * 0.13; // half-length (m) and source strength (U=1 → thickness ≈ 0.26 m)
  let u = 1, v = 0;
  const add = (px: number, py: number, q: number) => {
    const dx = x - px, dy = y - py, r2 = dx * dx + dy * dy + 1e-4;
    u += (q / (2 * Math.PI)) * (dx / r2); v += (q / (2 * Math.PI)) * (dy / r2);
  };
  add(nx * L, ny * L, Q); add(-nx * L, -ny * L, -Q);
  // bound vortex near the wing quarter chord (≈ 0.1 m ahead of the CG); clockwise for positive lift
  const G = -0.5 * fp.cbar * fp.CL * fp.gain; // Γ/U, counter-clockwise positive
  const vx = nx * 0.1, vy = ny * 0.1, dx = x - vx, dy = y - vy, r2 = dx * dx + dy * dy + 0.01;
  u += (-G * dy) / (2 * Math.PI * r2); v += (G * dx) / (2 * Math.PI * r2);
  return [u, v];
}

/** Streamlines from upstream seeds; returns polylines in the x-y plane (metres). */
export function streamlines(fp: FlowParams, seeds: number[], x0 = -4.2, x1 = 4.2, ds = 0.04): number[][] {
  const out: number[][] = [];
  for (const y0 of seeds) {
    const pts: number[] = []; let x = x0, y = y0;
    for (let k = 0; k < 400 && x < x1; k++) {
      pts.push(x, y);
      let [u, v] = velocity(x, y, fp); let s = Math.hypot(u, v) || 1;
      const xm = x + 0.5 * ds * u / s, ym = y + 0.5 * ds * v / s;
      [u, v] = velocity(xm, ym, fp); s = Math.hypot(u, v) || 1;
      x += ds * u / s; y += ds * v / s;
    }
    out.push(pts);
  }
  return out;
}
