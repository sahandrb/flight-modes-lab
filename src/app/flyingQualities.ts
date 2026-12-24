// MIT — textbook MIL-F-8785C Class III / Category B flying-qualities checks.
// Display only: reads modal ζ and ωn already computed by the engine. Frequencies are
// converted to the Froude full-scale equivalent because the GTM is a 5.5 % model;
// damping ratio is unchanged by that scaling.
import { FROUDE_K } from '../core/units';
import type { StepData } from './lessons';

export type FqLevel = 1 | 2 | 3 | 0; // 0 = below Level 3

export interface FqResult {
  mode: 'SP' | 'DR';
  level: FqLevel;
  zeta: number;
  wn: number;
  wnFs: number;
  reason: string;
}

/** Category B short-period damping (MIL-F-8785C §3.2.2.1.2). ζ is scale-invariant. */
export function spLevel(zeta: number): FqLevel {
  if (!Number.isFinite(zeta) || zeta < 0.15) return 0;
  if (zeta >= 0.30 && zeta <= 2.0) return 1;
  if (zeta >= 0.20) return 2;
  return 3;
}

/** Class II/III Category B Dutch roll (MIL-F-8785C Table IV), evaluated at full-scale ωn. */
export function drLevel(zeta: number, wnModel: number): FqLevel {
  const wn = wnModel / FROUDE_K;
  if (!Number.isFinite(zeta) || !Number.isFinite(wn) || wn < 0.4 || zeta < 0) return 0;
  if (zeta >= 0.08 && zeta * wn >= 0.15) return 1;
  if (zeta >= 0.02 && zeta * wn >= 0.05) return 2;
  return 3;
}

export function levelLabel(level: FqLevel): string {
  return level === 0 ? 'below Level 3' : `Level ${level}`;
}

function pickSp(d: StepData, sas: boolean) {
  if (sas && d.polesCl?.length) return d.polesCl.find((m) => m.name === 'SP') ?? d.polesCl[0];
  if (d.ctl?.kind === 'lon' && d.ctl.poles.length) {
    const p = d.ctl.poles.filter((q) => q.im > 1e-6).sort((a, b) => Math.hypot(b.re, b.im) - Math.hypot(a.re, a.im))[0];
    if (p) return { name: 'SP' as const, re: p.re, im: p.im, wn: Math.hypot(p.re, p.im), zeta: -p.re / Math.hypot(p.re, p.im) };
  }
  return d.poles.find((m) => m.name === 'SP') ?? d.poles[0];
}

function pickDr(d: StepData) {
  if (d.ctl?.kind === 'lat' && d.ctl.poles.length) {
    const p = d.ctl.poles.find((q) => q.im > 1e-6);
    if (p) return { zeta: -p.re / Math.hypot(p.re, p.im), wn: Math.hypot(p.re, p.im) };
  }
  const m = d.lat?.point.modes.find((q) => q.name === 'DR');
  return m ? { zeta: m.zeta, wn: m.wn } : null;
}

export function flyingQualities(d: StepData, sas: boolean): FqResult[] {
  const out: FqResult[] = [];
  if (!d.lat || d.ctl?.kind === 'lon' || (!d.lat && !d.ctl)) {
    const sp = pickSp(d, sas);
    if (sp) {
      const level = spLevel(sp.zeta);
      out.push({ mode: 'SP', level, zeta: sp.zeta, wn: sp.wn, wnFs: sp.wn / FROUDE_K, reason: `ζ_SP = ${sp.zeta.toFixed(3)}` });
    }
  }
  if (d.lat) {
    const dr = pickDr(d);
    if (dr) {
      const level = drLevel(dr.zeta, dr.wn);
      const wnFs = dr.wn / FROUDE_K;
      out.push({ mode: 'DR', level, zeta: dr.zeta, wn: dr.wn, wnFs, reason: `ζ_DR = ${dr.zeta.toFixed(3)}, ωn,fs = ${wnFs.toFixed(3)} rad/s` });
    }
  }
  return out;
}

export const SP_BANDS = [
  { zeta: 0.30, level: 1, label: 'L1 ζ≥0.30' },
  { zeta: 0.20, level: 2, label: 'L2 ζ≥0.20' },
  { zeta: 0.15, level: 3, label: 'L3 ζ≥0.15' },
] as const;

export const DR_BANDS = [
  { zeta: 0.08, level: 1, label: 'L1 ζ≥0.08' },
  { zeta: 0.02, level: 2, label: 'L2 ζ≥0.02' },
] as const;

export const GRID_ZETA = [0.2, 0.4, 0.707, 0.9] as const;
