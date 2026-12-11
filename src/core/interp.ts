// MIT — generic gridded multilinear interpolation (row-major tables, last axis = output vector).
export type Extrap = 'linear' | 'clip';

export interface GridTable {
  name: string;
  axes: Float64Array[]; // breakpoints per input dimension (strictly increasing)
  nOut: number;
  data: Float64Array; // row-major, shape [...axes.length, nOut]
}

/** Index + fraction for one axis. 'linear' extrapolates using the end cell; 'clip' clamps. */
function locate(bp: Float64Array, x: number, mode: Extrap): [number, number] {
  const n = bp.length;
  if (mode === 'clip') {
    if (x <= bp[0]) return [0, 0];
    if (x >= bp[n - 1]) return [n - 2, 1];
  }
  let i: number;
  if (x <= bp[0]) i = 0;
  else if (x >= bp[n - 1]) i = n - 2;
  else {
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (bp[mid] <= x) lo = mid; else hi = mid;
    }
    i = lo;
  }
  return [i, (x - bp[i]) / (bp[i + 1] - bp[i])];
}

/** Evaluate table at query q (one value per axis). Writes nOut values into out. */
export function interpN(t: GridTable, q: ArrayLike<number>, mode: Extrap, out: Float64Array = new Float64Array(t.nOut)): Float64Array {
  const d = t.axes.length;
  const idx = new Array<number>(d), fr = new Array<number>(d), stride = new Array<number>(d);
  let s = t.nOut;
  for (let k = d - 1; k >= 0; k--) { stride[k] = s; s *= t.axes[k].length; }
  for (let k = 0; k < d; k++) { const [i, f] = locate(t.axes[k], q[k], mode); idx[k] = i; fr[k] = f; }
  out.fill(0);
  const corners = 1 << d;
  for (let c = 0; c < corners; c++) {
    let w = 1, base = 0;
    for (let k = 0; k < d; k++) {
      const bit = (c >> k) & 1;
      w *= bit ? fr[k] : 1 - fr[k];
      base += (idx[k] + bit) * stride[k];
    }
    if (w === 0) continue;
    for (let o = 0; o < t.nOut; o++) out[o] += w * t.data[base + o];
  }
  return out;
}
