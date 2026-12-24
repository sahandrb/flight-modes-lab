// MIT — lateral-directional panels (lessons 7–8). Colours: Dutch roll = muted plum DR, roll subsidence and
// spiral = steel blue RL (filled square = roll, hollow square = spiral). Same neutral greys as the rest.
import { t as tl, tLabel } from './i18n';
import { useState } from 'react';
import type { LatMode } from '../core/linear';
import type { LatTrace } from '../core/lat';
import type { StepData } from './lessons';
import { NASA_EX1 } from './lessons';
import { useUI, clock } from './store';
import { idxAt } from './playback';
import { Plot, type Series, fmt, CTL, useTick } from './widgets';
import { FROUDE_K, R2D } from '../core/units';
import { FqBadge, GridMarks, SPlaneToggles } from './splaneGrid';
import { snapSeries } from './snapshot';

export const DR = '#A98BC4', RL = '#7FA3C8';
const colorOf = (m: LatMode) => (m.name === 'DR' ? DR : RL);

export function latSample(tr: LatTrace, t: number) {
  const [i, f] = idxAt(tr.t, t), j = Math.min(i + 1, tr.t.length - 1);
  const L = (a: ArrayLike<number>) => a[i] + (a[j] - a[i]) * f;
  return { i, beta: L(tr.beta), p: L(tr.p), r: L(tr.r), phi: L(tr.phi), psi: L(tr.psi), theta: L(tr.theta), alpha: L(tr.alpha), V: L(tr.V), da: L(tr.da), dr: L(tr.dr), de: L(tr.de), xN: L(tr.xN), yE: L(tr.yE), h: L(tr.h) };
}

export function LatSPlane({ d, w = 640, h = 330 }: { d: StepData; w?: number; h?: number }) {
  const fs = useUI((s) => s.fullScale);
  const highlight = useUI((s) => s.highlight);
  const present = useUI((s) => s.present);
  const snap = useUI((s) => s.snapshot);
  const [hover, setHover] = useState<LatMode | null>(null);
  const [zoom, setZoom] = useState<'all' | 'slow'>('all');
  const ms = d.lat!.point.modes;
  const R = zoom === 'all' ? Math.max(...ms.map((m) => Math.max(-m.re, Math.abs(m.im)))) * 1.2 : 1.2;
  const x0 = w - 60, y0 = h / 2, sx = (x0 - 40) / R, sy = (h / 2 - 22) / R;
  const X = (re: number) => x0 + Math.max(-R * 1.05, re) * sx, Y = (im: number) => y0 - im * sy;
  const step = [0.2, 0.5, 1, 2, 5].find((s) => R / s <= 5) ?? 5;
  const ticks: number[] = []; for (let v = step; v < R; v += step) ticks.push(+v.toFixed(2));
  return (
    <div className="panel">
      <div className="panel-h">{tl('s-plane, lateral')} <span className="muted">· {tl(zoom === 'all' ? 'all poles' : 'zoom near origin')} {tl('(click to switch)')}</span> <SPlaneToggles /></div>
      <FqBadge d={d} />
      <svg className="splane" data-export="splane" width={w} height={h} viewBox={`0 0 ${w} ${h}`} onClick={() => setZoom(zoom === 'all' ? 'slow' : 'all')}>
        <GridMarks R={R} X={X} Y={Y} x0={x0} y0={y0} w={w} lat />
        <line x1={30} y1={y0} x2={w - 10} y2={y0} stroke="#6E7884" /><line x1={x0} y1={10} x2={x0} y2={h - 10} stroke="#6E7884" />
        {ticks.map((t) => <g key={t}><line x1={X(-t)} y1={y0 - 4} x2={X(-t)} y2={y0 + 4} stroke="#6E7884" /><text x={X(-t)} y={y0 + 20} textAnchor="middle" className="svgsmall">{-t}</text>
          {Y(t) > 14 && <><line x1={x0 - 4} y1={Y(t)} x2={x0 + 4} y2={Y(t)} stroke="#6E7884" /><text x={x0 + 8} y={Y(t) + 5} className="svgsmall">{t}</text></>}</g>)}
        <text x={34} y={y0 - 8} className="svgsmall">Re λ [1/s]</text><text x={x0 - 8} y={22} textAnchor="end" className="svgsmall">Im λ [rad/s]</text>
        {snap?.poles.filter((m) => m.name === 'DR' || m.name === 'ROLL' || m.name === 'SPIRAL').map((m) => m.name === 'DR' ? [1, -1].map((sg) => <circle key={'snap' + sg} cx={X(m.re)} cy={Y(sg * m.im)} r={7} fill="none" stroke="#6E7884" opacity={0.55} />) : <rect key={'snap' + m.name} x={X(m.re) - 6} y={y0 - 6} width={12} height={12} fill="none" stroke="#6E7884" opacity={0.55} />)}
        {ms.map((m) => {
          const c = colorOf(m), off = m.re < -R * 1.05;
          const on = highlight === m.name || highlight === m.name + '-CL';
          const sw = on ? 4 : present ? 3.2 : 2.5, rr = present ? 11 : 8;
          const marks = m.name === 'DR' ? [1, -1].map((sg) => <g key={sg}>{on && <circle cx={X(m.re)} cy={Y(sg * m.im)} r={rr + 6} fill="none" stroke="#E8EDF2" strokeWidth={1.5} />}<circle cx={X(m.re)} cy={Y(sg * m.im)} r={rr} fill="none" stroke={c} strokeWidth={sw} /></g>)
            : [<g key="r">{on && <rect x={X(m.re) - 12} y={y0 - 12} width={24} height={24} fill="none" stroke="#E8EDF2" strokeWidth={1.5} />}<rect x={X(m.re) - 7} y={y0 - 7} width={14} height={14} fill={m.name === 'ROLL' ? c : '#14181F'} stroke={c} strokeWidth={sw} /></g>];
          const lx = X(m.re), right = lx > w - 150, ly = m.name === 'DR' ? Y(m.im) - 12 : m.name === 'ROLL' ? y0 - 16 : y0 + 34;
          const name = m.name === 'DR' ? 'Dutch roll' : m.name === 'ROLL' ? 'roll subsidence' : 'spiral';
          return <g key={m.name} style={{ cursor: 'pointer' }} onMouseEnter={() => { setHover(m); useUI.getState().set({ highlight: m.name }); }} onMouseLeave={() => { setHover(null); useUI.getState().set({ highlight: null }); }}
            onClick={(e) => { e.stopPropagation(); useUI.getState().set({ highlight: m.name }); }}>{marks}
            <text x={right ? lx - 12 : lx + 12} y={ly} textAnchor={right ? 'end' : 'start'} className="svgtxt" fill={c}>{name}{off ? ' ←' : ''}</text></g>;
        })}
      </svg>
      {hover && <div className="tip">{hover.name === 'DR'
        ? <>Dutch roll: λ = {fmt(hover.re, 3)} ± {fmt(hover.im, 3)}j · ζ = {fmt(hover.zeta, 3)} · T = {fmt(fs ? hover.period * FROUDE_K : hover.period, 3)} s</>
        : <>{hover.name === 'ROLL' ? 'roll subsidence' : 'spiral'}: λ = {fmt(hover.re, 4)} 1/s · τ = {fmt(fs ? hover.tau * FROUDE_K : hover.tau, 3)} s{Number.isFinite(hover.tHalf) ? ` · t½ = ${fmt(fs ? hover.tHalf * FROUDE_K : hover.tHalf, 1)} s` : ''}{Number.isFinite(hover.tDouble) ? ` · t×2 = ${fmt(hover.tDouble, 1)} s ${tl('(unstable)')}` : ''}</>}{fs ? ' ' + tl('(≈ full-scale)') : ''}</div>}
    </div>
  );
}

/** Eigenvector magnitudes with p̂ = p b/2V, r̂ = r b/2V (non-dimensional), each mode normalised to its largest entry. */
export function LatEigBars({ d, w = 640 }: { d: StepData; w?: number }) {
  const highlight = useUI((s) => s.highlight);
  const L = d.lat!.point, V = L.trim.V, b = 2.0875; // b = 6.8488 ft (NASA AC_baseparams_T2.m)
  const k = [1, b / (2 * V), b / (2 * V), 1];
  const labels = ['β', 'p̂', 'r̂', 'φ'];
  const rows = L.modes.map((m) => {
    const mag = m.vecRe.map((re, i) => Math.hypot(re, m.vecIm[i]) * k[i]);
    const mx = Math.max(...mag);
    const ph = m.vecRe.map((re, i) => Math.atan2(m.vecIm[i], re));
    return { m, mag: mag.map((v) => v / mx), ph: ph.map((v) => v - ph[3]) };
  });
  const cw = w / 3;
  return (
    <div className="panel">
      <div className="panel-h">{tl('eigenvector shape')} <span className="muted">· |x̂|, x̂ = (β, p̂, r̂, φ), p̂ = pb/2V</span></div>
      <svg width={w} height={150} viewBox={`0 0 ${w} 150`}>
        {rows.map((r, n) => (
          <g key={r.m.name} transform={`translate(${n * cw},0)`} opacity={highlight && highlight !== r.m.name && highlight !== r.m.name + '-CL' ? 0.28 : 1}
            onMouseEnter={() => useUI.getState().set({ highlight: r.m.name })} onMouseLeave={() => useUI.getState().set({ highlight: null })}>
            <text x={6} y={16} className="svgtxt" fill={colorOf(r.m)}>{r.m.name === 'DR' ? 'Dutch roll' : r.m.name === 'ROLL' ? 'roll' : 'spiral'}</text>
            {r.mag.map((v, i) => {
              const x = 14 + i * (cw - 24) / 4, bh = v * 84;
              return <g key={i}>
                <rect x={x} y={116 - bh} width={20} height={bh} fill={colorOf(r.m)} opacity={r.m.name === 'SPIRAL' ? 0.45 : 0.9} />
                <text x={x + 10} y={112 - bh} textAnchor="middle" className="svgsmall">{v.toFixed(v < 0.1 ? 3 : 2)}</text>
                <text x={x + 10} y={136} textAnchor="middle" className="svgsmall">{labels[i]}</text>
              </g>;
            })}
          </g>
        ))}
      </svg>
      <div className="small muted" style={{ paddingLeft: 6 }}>{tl('Dutch roll phase (vs φ):')} {rows.find((r) => r.m.name === 'DR')?.ph.slice(0, 3).map((v, i) => `${labels[i]} ${fmt(((v * R2D + 540) % 360) - 180, 0)}°`).join(' · ')}</div>
    </div>
  );
}

export function LatPlots({ d, w = 640, compact = false }: { d: StepData; w?: number; compact?: boolean }) {
  const snap = useUI((s) => s.snapshot);
  const tr = d.lat!.trace, T = tr.t[tr.t.length - 1], t0 = d.lat!.point.trim;
  const rel = (y: ArrayLike<number>, b: number) => Float64Array.from(y as any, (v: number) => v - b);
  const s1: Series[] = [{ t: tr.t, y: tr.beta, color: CTL, label: 'β [°]' }, { t: tr.t, y: tr.r, color: DR, label: 'r [°/s]', width: 1.5 }, { t: tr.t, y: tr.p, color: '#9AA5B1', label: 'p [°/s]', width: 1.5 },
    { t: tr.t, y: rel(tr.dr, t0.dr), color: CTL, dash: '6 4', label: 'Δδr [°]', width: 1.2 }, { t: tr.t, y: rel(tr.da, t0.da), color: RL, dash: '6 4', label: 'Δδa [°]', width: 1.2 }];
  const s2: Series[] = [{ t: tr.t, y: tr.phi, color: CTL, label: 'φ [°]' }, { t: tr.t, y: tr.psi, color: '#9AA5B1', label: 'ψ [°]', width: 1.5 }];
  const c = d.lat!.compare, cl = d.lat!.compareLabel ?? 'compare';
  if (c) { s1.unshift({ t: c.t, y: c.beta, color: '#56606B', label: `β, ${cl}`, width: 3 }, { t: c.t, y: c.r, color: '#3E4650', label: `r, ${cl}`, width: 3 }); s2.unshift({ t: c.t, y: c.phi, color: '#56606B', label: `φ, ${cl}`, width: 3 }); }
  const sb = snapSeries(snap, 'beta'), sp = snapSeries(snap, 'phi');
  if (sb) s1.unshift({ t: sb.t, y: sb.y, color: '#6E7884', label: tl('snapshot'), width: 3, opacity: 0.55 });
  if (sp) s2.unshift({ t: sp.t, y: sp.y, color: '#6E7884', label: tl('snapshot'), width: 3, opacity: 0.55 });
  return (
    <div className="panel">
      <div className="panel-h">{tl('time histories')} <span className="muted">· {tLabel(d.lat!.label)} · {tl('click or drag to scrub t')}</span></div>
      <Plot series={s1} tMax={Math.min(15, T)} w={w} h={compact ? 132 : 175} title={tl('fast window 0–15 s')} unit="" sat={[{ t: tr.t, m: tr.satA, label: 'δa' }, { t: tr.t, m: tr.satR, label: 'δr' }]} />
      <Plot series={s2} tMax={T} w={w} h={compact ? 124 : 160} title={tl('long window 0–{0} s', T.toFixed(0))} unit="" />
    </div>
  );
}

export function LatReadouts({ d }: { d: StepData }) {
  useTick(15);
  const s = latSample(d.lat!.trace, clock.t);
  return (
    <div className="readouts">
      <div>β <b>{fmt(s.beta, 2)}°</b></div><div>p <b>{fmt(s.p, 1)}°/s</b></div><div>r <b>{fmt(s.r, 1)}°/s</b></div>
      <div>φ <b>{fmt(s.phi, 1)}°</b></div><div>ψ <b>{fmt(s.psi, 1)}°</b></div>
      <div>δa <b>{fmt(s.da, 2)}°</b> δr <b>{fmt(s.dr, 2)}°</b></div><div>V <b>{fmt(s.V, 2)} m/s</b></div>
    </div>
  );
}

export function LatTrimCard({ d }: { d: StepData }) {
  const t = d.lat!.point.trim;
  return <div className="card latTrim"><b>{tl('Full trim')}</b> (β = 0, γ = 0) {tl('at')} {fmt(t.V, 1)} m/s: α {fmt(t.alphaDeg, 3)}° · δe {fmt(t.de, 3)}° · {tl('throttle')} {fmt(t.thr, 2)} % · <b>{tl('aileron')} {fmt(t.da, 3)}°</b> · {tl('rudder')} {fmt(t.dr, 3)}° · φ {fmt(t.phiDeg, 3)}° <span className="muted">{tl('(unvalidated)')}</span></div>;
}

export function Example1Card({ d }: { d: StepData }) {
  const tr = d.lat!.trace;
  const pk = (y: ArrayLike<number>, a: number, b: number, mx: boolean) => { let v = mx ? -1e9 : 1e9; for (let i = 0; i < tr.t.length; i++) if (tr.t[i] >= a && tr.t[i] <= b) v = mx ? Math.max(v, y[i]) : Math.min(v, y[i]); return v; };
  const ours: Record<string, number> = { qmax: pk(tr.q, 2, 4, true), qmin: pk(tr.q, 2, 4, false), rmax: pk(tr.r, 7, 10, true), rmin: pk(tr.r, 7, 10, false), pmax: pk(tr.p, 7, 10, true), pamin: pk(tr.p, 12, 14, false) };
  return (
    <div className="card ex1">
      <b>{tl('NASA Example-1 vs this engine')}</b> <span className="muted">{tl('(NASA values read by eye from example_plots.pdf p.1; NASA sim includes servo dynamics)')}</span>
      <table><thead><tr><th></th><th>NASA</th><th>{tl('engine')}</th></tr></thead><tbody>
        {NASA_EX1.map((r) => <tr key={r.key}><th>{tl(r.label)}</th><td>{r.nasa.toFixed(1)}</td><td>{ours[r.key].toFixed(2)}</td></tr>)}
      </tbody></table>
      <div className="small muted prose">{tl('Unvalidated — not part of the MATLAB run (NASA values read by eye). Full table: validation/COMPARISON_LAT.md')}</div>
    </div>
  );
}
