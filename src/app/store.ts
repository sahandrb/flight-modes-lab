// MIT — UI state (zustand) + a mutable playback clock (read per frame, never triggers React renders).
import { create } from 'zustand';
import type { StepData } from './lessons';
import type { Snapshot } from './snapshot';
import { SB_DEFAULT, type SbState } from './sandbox';
import type { VisGain } from '../scene/visualMotion';

export const RATES = [0.25, 0.5, 1, 2, 5, 10, 20];
export type View = 'room' | 'tunnel';
export type Scene = 'tunnel' | 'free';

export interface UIState {
  lesson: number; step: number; // 0-based
  menu: boolean; sources: boolean;
  view: View; scene: Scene; cam: 'side' | 'chase' | 'rear' | 'top';
  sas: boolean; cgIndex: number; fullScale: boolean; lqrS: number[] | null; sb: SbState;
  showEq: boolean; showACard: boolean; drawer: boolean; drawerTab: string; inspector: boolean; help: boolean; focus: boolean;
  ghostSP: boolean; ghostPH: boolean; smoke: boolean; axes: boolean; rec: boolean;
  playing: boolean; rateIdx: number;
  visGain: VisGain; loop: boolean; // teaching-video display options (visual only)
  multiAngle: boolean; // multi-angle replay: 0–3 s from camera 1, then 2, 3, 4, … (teaching videos)
  mTab: 'splane' | 'plots' | 'controls' | 'brief'; mMore: boolean; // phone layout: active bottom tab, expanded secondary controls
  data: StepData | null; computing: boolean;
  lang: 'en' | 'fa';
  present: boolean; // classroom / projector presenter mode
  focusView: 'split' | 'tunnel' | 'plots'; // presenter spotlight
  board: boolean; // board-style state-space & modal inspector
  highlight: string | null; // cross-highlight: SP, PH, DR, ROLL, SPIRAL, or CL variants
  grid: boolean; fq: boolean; notes: boolean; snapshot: Snapshot | null;
  vectors: boolean; // 3-D body-axis triad and velocity vector (display only)
  set: (p: Partial<UIState>) => void;
}
export const useUI = create<UIState>((set) => ({
  lesson: 0, step: 0, menu: true, sources: false, view: 'room', scene: 'tunnel', cam: 'side', sas: false, cgIndex: 0, fullScale: false, lqrS: null, sb: SB_DEFAULT,
  showEq: false, showACard: false, drawer: false, drawerTab: 'Scenario', inspector: false, help: false, focus: false,
  ghostSP: true, ghostPH: true, smoke: true, axes: true, rec: false, playing: false, rateIdx: 2, visGain: 3, loop: false, multiAngle: false, mTab: 'splane', mMore: false, data: null, computing: false, lang: 'en',
  present: false, focusView: 'split', board: false, highlight: null,
  grid: false, fq: false, notes: false, snapshot: null, vectors: false,
  set: (p) => set(p),
}));

/** Playback clock. Advanced in the render loop; t is in model seconds. */
export const clock = { t: 0, last: 0 };
export function effectiveRate(base: number, t: number, auto?: boolean) {
  if (!auto) return base;
  // ×1 for the short-period part, then ease to ×10 for the phugoid part (badge shows the effective rate)
  const s = Math.min(1, Math.max(0, (t - 6) / 4));
  return base * (1 + s * 9);
}
