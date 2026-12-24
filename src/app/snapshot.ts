// MIT — freeze the current run as a dim reference overlay for classroom compare.
import type { StepData } from './lessons';

export interface SnapPole { name: string; re: number; im: number; wn: number; zeta: number }
export interface SnapTrace { key: string; t: number[]; y: number[] }
export interface Snapshot {
  label: string;
  poles: SnapPole[];
  traces: SnapTrace[];
  peaks: Record<string, number>;
  modes: { name: string; zeta: number; wn: number }[];
}

function peakAbs(y: ArrayLike<number>) {
  let m = 0; for (let i = 0; i < y.length; i++) m = Math.max(m, Math.abs(y[i])); return m;
}
function copy(t: ArrayLike<number>, y: ArrayLike<number>, key: string): SnapTrace {
  return { key, t: Array.from(t as ArrayLike<number>), y: Array.from(y as ArrayLike<number>) };
}

export function captureSnapshot(d: StepData, label: string): Snapshot {
  const poles: SnapPole[] = [];
  const modes: Snapshot['modes'] = [];
  const src = d.polesCl?.length ? d.polesCl : d.poles;
  for (const m of src) {
    poles.push({ name: m.name, re: m.re, im: m.im, wn: m.wn, zeta: m.zeta });
    modes.push({ name: m.name, zeta: m.zeta, wn: m.wn });
  }
  if (d.lat) for (const m of d.lat.point.modes) {
    poles.push({ name: m.name, re: m.re, im: m.im, wn: m.wn, zeta: m.zeta });
    modes.push({ name: m.name, zeta: m.zeta, wn: m.wn });
  }
  const traces: SnapTrace[] = [];
  const peaks: Record<string, number> = {};
  if (d.lat) {
    const tr = d.lat.trace;
    traces.push(copy(tr.t, tr.beta, 'beta'), copy(tr.t, tr.phi, 'phi'), copy(tr.t, tr.r, 'r'));
    peaks.beta = peakAbs(tr.beta); peaks.phi = peakAbs(tr.phi);
  } else {
    const pb = d.playback, a0 = d.point.trim.alphaDeg, V0 = d.point.trim.V;
    const da = Array.from(pb.alpha, (v) => v - a0), dv = Array.from(pb.V, (v) => v - V0);
    traces.push(copy(pb.t, da, 'alpha'), copy(pb.t, pb.q, 'q'), copy(pb.t, dv, 'V'));
    peaks.alpha = peakAbs(da); peaks.V = peakAbs(dv);
  }
  return { label, poles, traces, peaks, modes };
}

export function snapshotDelta(now: Snapshot, snap: Snapshot) {
  const rows: { name: string; dZeta: number; dWn: number }[] = [];
  for (const m of now.modes) {
    const s = snap.modes.find((q) => q.name === m.name);
    if (s) rows.push({ name: m.name, dZeta: m.zeta - s.zeta, dWn: m.wn - s.wn });
  }
  const peaks: { name: string; dPeak: number }[] = [];
  for (const k of Object.keys(now.peaks)) if (k in snap.peaks) peaks.push({ name: k, dPeak: now.peaks[k] - snap.peaks[k] });
  return { rows, peaks };
}

export function snapSeries(snap: Snapshot | null, key: string) {
  return snap?.traces.find((tr) => tr.key === key) ?? null;
}
