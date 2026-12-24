// MIT — 2-D engineering widgets: s-plane, eigenvector bars, time plots, cards, gauges, controller diagram.
import { t, tLabel } from './i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import type { Mode } from '../core/linear';
import type { Playback, StepData } from './lessons';
import { useUI, clock } from './store';
import { sampleAt, timeFromPlotX } from './playback';
import { FROUDE_K, R2D } from '../core/units';
import { FqBadge, GridMarks, SPlaneToggles } from './splaneGrid';
import { snapSeries } from './snapshot';

export const SP = '#E08A3C', PH = '#4ECDC4', CTL = '#E8EDF2';

export function useTick(fps = 15) {
  const [, set] = useState(0);
  useEffect(() => { const id = setInterval(() => set((k) => k + 1), 1000 / fps); return () => clearInterval(id); }, [fps]);
}

export const fmt = (v: number, d: number) => (Number.isFinite(v) ? v.toFixed(d) : '—');

// ---------------- s-plane ----------------
export function SPlane({ d, w = 640, h = 330 }: { d: StepData; w?: number; h?: number }) {
  const fs = useUI((s) => s.fullScale);
  const highlight = useUI((s) => s.highlight);
  const present = useUI((s) => s.present);
  const gridOn = useUI((s) => s.grid || s.fq);
  const snap = useUI((s) => s.snapshot);
  const [hover, setHover] = useState<Mode | null>(null);
  const [zoom, setZoom] = useState<'SP' | 'PH'>('SP');
  const all = [...d.poles, ...(d.polesCl ?? []), ...(d.poleTrail?.flatMap((t) => t.modes) ?? [])];
  const R = zoom === 'SP' ? Math.max(...all.map((m) => Math.max(-m.re, m.im))) * 1.25 : Math.max(...all.filter((m) => m.name === 'PH').map((m) => Math.max(-m.re, m.im))) * 1.6;
  const x0 = w - 60, y0 = h / 2, sx = (x0 - 40) / R, sy = (h / 2 - 22) / R;
  const X = (re: number) => x0 + re * sx, Y = (im: number) => y0 - im * sy;
  const ticks = niceTicks(R);
  const pole = (m: Mode, kind: 'ol' | 'cl', key: string) => {
    const c = kind === 'cl' ? CTL : m.name === 'SP' ? SP : PH;
    const hid = m.name + (kind === 'cl' ? '-CL' : '');
    const on = highlight === hid || highlight === m.name || highlight === m.name + '-CL';
    const r = present ? 11 : 8, sw = on ? 4 : present ? 3.2 : 2.5;
    return [1, -1].map((sg) => (
      <g key={key + sg} onMouseEnter={() => { setHover(m); useUI.getState().set({ highlight: hid }); }} onMouseLeave={() => { setHover(null); useUI.getState().set({ highlight: null }); }}
        onClick={(e) => { e.stopPropagation(); useUI.getState().set({ highlight: hid }); }} style={{ cursor: 'pointer' }}>
        {on && <circle cx={X(m.re)} cy={Y(sg * m.im)} r={r + 6} fill="none" stroke="#E8EDF2" strokeWidth={1.5} opacity={0.9} />}
        {kind === 'ol' ? <circle cx={X(m.re)} cy={Y(sg * m.im)} r={r} fill="none" stroke={c} strokeWidth={sw} /> :
          <g stroke={c} strokeWidth={sw}><line x1={X(m.re) - 7} y1={Y(sg * m.im) - 7} x2={X(m.re) + 7} y2={Y(sg * m.im) + 7} /><line x1={X(m.re) - 7} y1={Y(sg * m.im) + 7} x2={X(m.re) + 7} y2={Y(sg * m.im) - 7} /></g>}
        {sg > 0 && (() => {
          // keep labels inside the plot: flip to the left near the right edge; closed-loop labels go below the marker
          const right = X(m.re) > w - 130, lx = right ? X(m.re) - 12 : X(m.re) + 12, ly = kind === 'cl' ? Y(m.im) + 26 : Y(m.im) - 10;
          return <text x={lx} y={ly} textAnchor={right ? 'end' : 'start'} className="svgtxt" fill={c}>{m.name}{kind === 'cl' ? ' (CL)' : ''}</text>;
        })()}
      </g>
    ));
  };
  return (
    <div className="panel">
      <div className="panel-h">{t('s-plane')} <span className="muted">· {t(zoom + ' zoom')} {t('(click to switch)')}</span> <SPlaneToggles /></div>
      <FqBadge d={d} />
      <svg className="splane" data-export="splane" width={w} height={h} viewBox={`0 0 ${w} ${h}`} onClick={() => setZoom(zoom === 'SP' ? 'PH' : 'SP')}>
        {!gridOn && [0.3, 0.5, 0.7].map((z) => { const th = Math.acos(z), L = R * 1.5; return <g key={z}><line x1={x0} y1={y0} x2={X(-L * z)} y2={Y(L * Math.sin(th))} stroke="#2E353E" /><line x1={x0} y1={y0} x2={X(-L * z)} y2={Y(-L * Math.sin(th))} stroke="#2E353E" /><text x={X(-R * 1.18 * z)} y={Math.max(16, Y(R * 1.18 * Math.sin(th)) + 4)} textAnchor="middle" className="svgsmall" fill="#6E7884">ζ {z}</text></g>; })}
        <GridMarks R={R} X={X} Y={Y} x0={x0} y0={y0} w={w} />
        <line x1={30} y1={y0} x2={w - 10} y2={y0} stroke="#6E7884" /><line x1={x0} y1={10} x2={x0} y2={h - 10} stroke="#6E7884" />
        {ticks.map((t) => <g key={t}><line x1={X(-t)} y1={y0 - 4} x2={X(-t)} y2={y0 + 4} stroke="#6E7884" /><text x={X(-t)} y={y0 + 20} textAnchor="middle" className="svgsmall">{-t}</text>
          {Y(t) > 14 && <><line x1={x0 - 4} y1={Y(t)} x2={x0 + 4} y2={Y(t)} stroke="#6E7884" /><text x={x0 + 8} y={Y(t) + 5} className="svgsmall">{t}</text></>}</g>)}
        <text x={34} y={y0 - 8} className="svgsmall">Re λ [1/s]</text><text x={x0 - 8} y={22} textAnchor="end" className="svgsmall">Im λ [rad/s]</text>
        {d.poleTrail && d.poleTrail.map((t, i) => t.modes.map((m) => <circle key={`tr${i}${m.name}`} cx={X(m.re)} cy={Y(m.im)} r={3} fill={m.name === 'SP' ? SP : PH} opacity={0.5} />))}
        {d.poleTrail && <text x={40} y={h - 12} className="svgsmall">{t('dots: CG {0} % MAC', d.poleTrail.map((t) => t.cg.toFixed(1)).join(' → '))}</text>}
        {snap?.poles.filter((m) => m.name === 'SP' || m.name === 'PH').map((m) => [1, -1].map((sg) => <circle key={'snap' + m.name + sg} cx={X(m.re)} cy={Y(sg * m.im)} r={7} fill="none" stroke="#6E7884" strokeWidth={1.5} opacity={0.55} />))}
        {d.poles.map((m) => pole(m, 'ol', 'o' + m.name))}
        {d.polesCl?.map((m) => pole(m, 'cl', 'c' + m.name))}
      </svg>
      {hover && <div className="tip">{hover.name}: λ = {fmt(hover.re, 3)} ± {fmt(hover.im, 3)}j · ωn = {fmt(fs ? hover.wn / FROUDE_K : hover.wn, 3)} rad/s · ζ = {fmt(hover.zeta, 3)} · T = {fmt(fs ? hover.period * FROUDE_K : hover.period, 2)} s{fs ? ' ' + t('(≈ full-scale)') : ''}</div>}
    </div>
  );
}
function niceTicks(R: number) {
  const step = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => R / s <= 6) ?? 100;
  const t: number[] = []; for (let v = step; v < R; v += step) t.push(+v.toFixed(3)); return t;
}

// ---------------- eigenvector bars ----------------
export function EigBars({ d, w = 640 }: { d: StepData; w?: number }) {
  const highlight = useUI((s) => s.highlight);
  const V0 = d.point.trim.V, c = d.point.eom.veh.cbar;
  const rows = d.poles.map((m) => {
    // display normalisation (MIT 16.61): x̂ = (ΔV/V0, α, q c/(2V0), θ), divided by the θ component
    const sc = [1 / V0, 1, c / (2 * V0), 1];
    const re = m.vecRe.map((v, i) => v * sc[i]), im = m.vecIm.map((v, i) => v * sc[i]);
    const dr = re[3], di = im[3], dd = dr * dr + di * di;
    const z = re.map((r, i) => [(r * dr + im[i] * di) / dd, (im[i] * dr - r * di) / dd]);
    return { m, mag: z.map(([a, b]) => Math.hypot(a, b)), ph: z.map(([a, b]) => Math.atan2(b, a) * R2D) };
  });
  const labels = ['V̂', 'α', 'q̂', 'θ'];
  return (
    <div className="panel">
      <div className="panel-h">{t('eigenvector shape')} <span className="muted">· |x̂ / θ|, {t('phase dial')} · x̂ = (ΔV/V₀, α, q c̄/2V₀, θ)</span></div>
      <div className="eigrow">
        {rows.map(({ m, mag, ph }) => {
          const mx = Math.max(...mag, 1e-9);
          return (
            <svg key={m.name} className={highlight && highlight !== m.name && highlight !== m.name + '-CL' ? 'dimmed' : highlight ? 'hot' : ''} width={w / 2 - 8} height={150} viewBox={`0 0 ${w / 2 - 8} 150`}
              onMouseEnter={() => useUI.getState().set({ highlight: m.name })} onMouseLeave={() => useUI.getState().set({ highlight: null })}>
              <text x={6} y={18} className="svgtxt" fill={m.name === 'SP' ? SP : PH}>{m.name}</text>
              {mag.map((v, i) => {
                const x = 30 + i * ((w / 2 - 50) / 4), bh = (v / mx) * 90;
                return <g key={i}>
                  <rect x={x} y={120 - bh} width={22} height={bh} fill={m.name === 'SP' ? SP : PH} opacity={0.85} />
                  <text x={x + 11} y={142} textAnchor="middle" className="svgsmall">{labels[i]}</text>
                  <circle cx={x + 48} cy={100} r={11} fill="none" stroke="#6E7884" />
                  <line x1={x + 48} y1={100} x2={x + 48 + 11 * Math.cos(-ph[i] / R2D)} y2={100 + 11 * Math.sin(-ph[i] / R2D)} stroke={CTL} strokeWidth={2} />
                  <text x={x + 11} y={116 - bh} textAnchor="middle" className="svgsmall">{v.toFixed(v < 0.1 ? 3 : 2)}</text>
                </g>;
              })}
            </svg>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- time plots ----------------
export interface Series { y: ArrayLike<number>; t: ArrayLike<number>; color: string; dash?: string; label: string; width?: number; opacity?: number }
/** sat: shaded intervals where a surface is at its position/rate limit (NASA servo limits, src/core/actuators.ts). */
export interface SatBand { t: ArrayLike<number>; m: ArrayLike<number>; label: string }
export function Plot({ series, tMax, w, h, title, unit, sat }: { series: Series[]; tMax: number; w: number; h: number; title: string; unit: string; sat?: SatBand[] }) {
  useTick(20);
  const fs = useUI((s) => s.fullScale);
  const present = useUI((s) => s.present);
  const k = fs ? FROUDE_K : 1;
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef(false);
  const ys: number[] = []; series.forEach((s) => { for (let i = 0; i < s.t.length && s.t[i] <= tMax; i++) ys.push(s.y[i]); });
  let lo = Math.min(...ys, 0), hi = Math.max(...ys, 0); if (hi - lo < 1e-6) { hi += 1; lo -= 1; } const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
  const L = 62, Rr = 10, T = 26, B = 28, X = (t: number) => L + (t / tMax) * (w - L - Rr), Y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (h - T - B);
  const path = (s: Series) => { let d = '', step = Math.max(1, Math.floor(s.t.length / 900)); for (let i = 0; i < s.t.length; i += step) { if (s.t[i] > tMax) break; d += (d ? 'L' : 'M') + X(s.t[i]).toFixed(1) + ',' + Y(s.y[i]).toFixed(1); } return d; };
  const tc = Math.min(clock.t, tMax);
  const tt = niceTicks(tMax * 1.0001); const yt = [lo + pad, 0, hi - pad];
  const scrub = (clientX: number) => {
    const el = svgRef.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const x = ((clientX - r.left) / Math.max(1, r.width)) * w;
    clock.t = timeFromPlotX(x, w, tMax, L, Rr);
    useUI.getState().set({ playing: false, multiAngle: false });
  };
  return (
    <svg ref={svgRef} width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="plot scrub"
      onPointerDown={(e) => { drag.current = true; (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId); scrub(e.clientX); }}
      onPointerMove={(e) => { if (drag.current) scrub(e.clientX); }}
      onPointerUp={() => { drag.current = false; }}
      onPointerCancel={() => { drag.current = false; }}>
      <text x={L} y={17} className="svgsmall">{title}</text>
      <rect x={L} y={T} width={w - L - Rr} height={h - T - B} fill="#12161C" stroke="#3A424C" />
      {yt.map((v, i) => <g key={i}><line x1={L} x2={w - Rr} y1={Y(v)} y2={Y(v)} stroke="#262C34" /><text x={L - 6} y={Y(v) + 5} textAnchor="end" className="svgsmall">{v.toFixed(Math.abs(hi - lo) < 2 ? 2 : 1)}</text></g>)}
      {[0, ...tt].filter((t) => X(t) < w - Rr - 44).map((t) => <text key={t} x={X(t)} y={h - 8} textAnchor="middle" className="svgsmall">{(t * k).toFixed(t * k < 10 ? 1 : 0)}</text>)}
      <text x={w - Rr} y={h - 8} textAnchor="end" className="svgsmall">{fs ? t('s ≈ full-scale') : 's'}</text>
      <text x={8} y={T + 12} className="svgsmall">{unit}</text>
      {sat?.map((b, bi) => satRuns(b, tMax).map(([a, z], i) => <rect key={`${bi}-${i}`} x={X(a)} y={T} width={Math.max(1.5, X(z) - X(a))} height={h - T - B} fill="#E8EDF2" opacity={0.10} />))}
      {sat?.some((b) => satRuns(b, tMax).length) && <text x={w - Rr} y={17} textAnchor="end" className="svgsmall" fill="#E8EDF2">{t('shaded: {0} at limit (pos./rate)', sat.filter((b) => satRuns(b, tMax).length).map((b) => b.label).join(', '))}</text>}
      {series.map((s, i) => <path key={i} d={path(s)} fill="none" stroke={s.color} strokeWidth={s.width ?? 2} strokeDasharray={s.dash} opacity={s.opacity ?? 1} />)}
      <line x1={X(tc)} x2={X(tc)} y1={T} y2={h - B} stroke="#E8EDF2" strokeWidth={present ? 2.4 : 1.6} />
      <polygon points={`${X(tc) - 5},${T} ${X(tc) + 5},${T} ${X(tc)},${T + 8}`} fill="#E8EDF2" />
      <g>{legendX(series.filter((s) => s.label).map((s) => ({ ...s, label: legendLabel(s.label) }))).map(([s, x], i) => <g key={i} transform={`translate(${L + 8 + x},${T + 16})`}><line x1={0} x2={22} y1={-5} y2={-5} stroke={s.color} strokeWidth={2} strokeDasharray={s.dash} /><text x={27} y={0} className="svgsmall">{s.label}</text></g>)}</g>
    </svg>
  );
}

export function TimePlots({ d, w = 640, compact = false }: { d: StepData; w?: number; compact?: boolean }) {
  const pb = d.playback, a0 = d.point.trim.alphaDeg, th0 = d.point.trim.thetaDeg, V0 = d.point.trim.V, de0 = d.point.trim.de;
  const ghosts = useUI((s) => s.ghostSP || s.ghostPH);
  const snap = useUI((s) => s.snapshot);
  const rel = (y: ArrayLike<number>, b: number) => Float64Array.from(y as any, (v: number) => v - b);
  const T = pb.t[pb.t.length - 1];
  const s1: Series[] = [{ t: pb.t, y: rel(pb.alpha, a0), color: CTL, label: 'Δα [deg]' }, { t: pb.t, y: pb.q, color: '#9AA5B1', label: 'q [deg/s]', width: 1.5 }, { t: pb.t, y: rel(pb.de, de0), color: CTL, dash: '6 4', label: 'Δδe [deg]', width: 1.5 }];
  const s2: Series[] = [{ t: pb.t, y: rel(pb.V, V0), color: CTL, label: 'ΔV [m/s]' }, { t: pb.t, y: rel(pb.theta, th0), color: '#9AA5B1', label: 'Δθ [deg]', width: 1.5 }];
  if (pb.compare) { const c = pb.compare, cl = pb.compareLabel ?? 'SAS off'; s1.unshift({ t: c.t, y: rel(c.alpha, a0), color: '#56606B', label: `Δα, ${cl}`, width: 3 }, { t: c.t, y: rel(c.de, de0), color: '#56606B', dash: '6 4', label: `Δδe, ${cl}`, width: 2 }); s2.unshift({ t: c.t, y: rel(c.V, V0), color: '#56606B', label: `ΔV, ${cl}`, width: 3 }); }
  if (pb.ghosts && d.ghostsAvailable && ghosts) {
    s1.push({ t: pb.t, y: rel(pb.ghosts.sp.alpha, a0), color: SP, dash: '2 3', label: 'SP part' }, { t: pb.t, y: rel(pb.ghosts.ph.alpha, a0), color: PH, dash: '8 4', label: 'PH part' });
    s2.push({ t: pb.t, y: rel(pb.ghosts.sp.V, V0), color: SP, dash: '2 3', label: '' }, { t: pb.t, y: rel(pb.ghosts.ph.V, V0), color: PH, dash: '8 4', label: '' });
  }
  const sa = snapSeries(snap, 'alpha'), sv = snapSeries(snap, 'V');
  if (sa) s1.unshift({ t: sa.t, y: sa.y, color: '#6E7884', label: t('snapshot'), width: 3, opacity: 0.55 });
  if (sv) s2.unshift({ t: sv.t, y: sv.y, color: '#6E7884', label: t('snapshot'), width: 3, opacity: 0.55 });
  return (
    <div className="panel">
      <div className="panel-h">{t('time histories')} <span className="muted">· {tLabel(pb.label)} · {t('click or drag to scrub t')}</span></div>
      <Plot series={s1} tMax={Math.min(15, T)} w={w} h={compact ? 132 : 175} title={t('short-period window 0–15 s')} unit="" sat={[{ t: pb.t, m: pb.sat, label: 'δe' }]} />
      <Plot series={s2} tMax={T} w={w} h={compact ? 124 : 160} title={t('long window 0–{0} s', T.toFixed(0))} unit="" />
    </div>
  );
}

/** legend text in the UI language: the whole label, or only the overlay name after ", " (e.g. "Δα, SAS off"); symbols and units stay as they are */
function legendLabel(l: string): string {
  const i = l.lastIndexOf(', ');
  return i > 0 ? `${l.slice(0, i)}, ${t(l.slice(i + 2))}` : t(l);
}
function legendX(ss: Series[]): [Series, number][] { let x = 0; return ss.map((s) => { const r: [Series, number] = [s, x]; x += 36 + 8.2 * s.label.length; return r; }); }
function satRuns(b: SatBand, tMax: number): [number, number][] {
  const r: [number, number][] = []; let st = -1;
  for (let i = 0; i < b.t.length && b.t[i] <= tMax; i++) { if (b.m[i] && st < 0) st = b.t[i]; if (!b.m[i] && st >= 0) { r.push([st, b.t[i]]); st = -1; } }
  if (st >= 0) r.push([st, Math.min(tMax, b.t[b.t.length - 1])]);
  return r;
}

// ---------------- readouts / cards ----------------
export function Readouts({ d }: { d: StepData }) {
  useTick(15);
  const s = sampleAt(d.playback, clock.t);
  return (
    <div className="readouts">
      <div>α <b>{fmt(s.alpha, 1)}°</b></div><div>θ <b>{fmt(s.theta, 1)}°</b></div><div>q <b>{fmt(s.q, 1)}°/s</b></div>
      <div>V <b>{fmt(s.V, 2)} m/s</b></div><div>δe <b>{fmt(s.de, 1)}°</b>{s.sat && <span className="sat">SAT</span>}</div>
      {Math.abs(s.wg) > 1e-6 && <div>w<sub>g</sub> <b>{fmt(s.wg, 2)} m/s</b></div>}
    </div>
  );
}

export function Tex({ src, block }: { src: string; block?: boolean }) {
  const html = useMemo(() => katex.renderToString(src, { displayMode: !!block, throwOnError: false, trust: true }), [src, block]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export function EquationCard() {
  return (
    <div className="card eq">
      <Tex block src={String.raw`\dot{x} = A\,x + B\,u,\qquad x = \begin{bmatrix} V \\ \alpha \\ q \\ \theta \end{bmatrix},\quad u = \delta_e`} />
      <div className="muted small prose">{t('Linearised about the current trim (central differences of the 6-DOF model). Shift+E: numeric A.')}</div>
    </div>
  );
}
export function ACard({ d }: { d: StepData }) {
  const A = d.point.A, B = d.point.B;
  const units = ['V [m/s]', 'α [rad]', 'q [rad/s]', 'θ [rad]'];
  const f3 = (v: number) => (Math.abs(v) < 1e-12 ? '0' : v.toPrecision(3));
  return (
    <div className="card acard">
      <div className="panel-h">{t('A, B at V₀ = {0} m/s (from the engine)', d.point.trim.V.toFixed(2))}</div>
      <table><thead><tr><th></th>{units.map((u) => <th key={u}>{u}</th>)}<th>δe [rad]</th></tr></thead>
        <tbody>{A.map((r, i) => <tr key={i}><th>d/dt {units[i]}</th>{r.map((v, j) => <td key={j}>{f3(v)}</td>)}<td>{f3(B[i])}</td></tr>)}</tbody></table>
    </div>
  );
}

export function ElevatorInspector({ d }: { d: StepData }) {
  useTick(15);
  const s = sampleAt(d.playback, clock.t), lim = d.point.eom.veh.elevatorLimitDeg, trim = d.point.trim.de;
  const ang = (v: number) => (-90 + ((v + lim) / (2 * lim)) * 180) * (Math.PI / 180);
  const cmd = s.de - trim - s.deFb;
  return (
    <div className="card inspector">
      <div className="panel-h">{t('elevator inspector ')}<span className="muted">(I / Esc)</span></div>
      <svg width={300} height={170} viewBox="0 0 300 170">
        <path d={`M ${150 + 120 * Math.cos(Math.PI)} 150 A 120 120 0 0 1 270 150`} fill="none" stroke="#3A424C" strokeWidth={10} />
        {[-30, -20, -10, 0, 10, 20, 30].map((v) => { const a = ang(v) - Math.PI / 2; return <g key={v}><line x1={150 + 108 * Math.cos(a)} y1={150 + 108 * Math.sin(a)} x2={150 + 128 * Math.cos(a)} y2={150 + 128 * Math.sin(a)} stroke="#8A95A1" /><text x={150 + 142 * Math.cos(a)} y={150 + 142 * Math.sin(a) + 5} textAnchor="middle" className="svgsmall">{v}</text></g>; })}
        {(() => { const a = ang(trim) - Math.PI / 2; return <line x1={150 + 100 * Math.cos(a)} y1={150 + 100 * Math.sin(a)} x2={150 + 132 * Math.cos(a)} y2={150 + 132 * Math.sin(a)} stroke={PH} strokeWidth={3} />; })()}
        {(() => { const a = ang(s.de) - Math.PI / 2; return <line x1={150} y1={150} x2={150 + 115 * Math.cos(a)} y2={150 + 115 * Math.sin(a)} stroke={CTL} strokeWidth={3} />; })()}
      </svg>
      <div className="small">{t('δe = trim {0}° + command {1}° + feedback (−KΔx) {2}° =', fmt(trim, 1), fmt(cmd, 1), fmt(s.deFb, 1))} <b>{fmt(s.de, 1)}°</b> {s.sat && <span className="sat">SAT</span>}</div>
      <div className="muted small">{t('±{0}° = NASA trimgtm elevator bound (physical servo limit: TBD). + = trailing edge down. Teal tick = trim.', lim)}</div>
    </div>
  );
}

export function ControllerDiagram({ d }: { d: StepData }) {
  useTick(15);
  const sas = useUI((s) => s.sas);
  if (!d.sasDesign) return null;
  const s = sampleAt(d.playback, clock.t), K = d.sasDesign.K;
  return (
    <div className="card ctl">
      <div className="panel-h">{t('inside the controller')} {t(sas ? '(SAS ON)' : '(SAS OFF — press C)')}</div>
      <svg width={560} height={120} viewBox="0 0 560 120">
        <g className="svgsmall" fill="none" stroke={CTL} strokeWidth={1.5}>
          <text x={8} y={50} stroke="none" fill={CTL}>r = 0</text>
          <line x1={60} y1={45} x2={100} y2={45} /><circle cx={112} cy={45} r={12} style={{ fill: "none" }} /><text x={106} y={50} stroke="none" fill={CTL}>Σ</text>
          <line x1={124} y1={45} x2={200} y2={45} /><text x={60} y={16} stroke="none" fill={CTL}>δe − δe_trim = −K·Δx = {fmt(s.deFb, 2)}°</text>
          <rect x={200} y={25} width={150} height={40} style={{ fill: "none" }} /><text x={215} y={50} stroke="none" fill={CTL}>{t('aircraft (6-DOF)')}</text>
          <line x1={350} y1={45} x2={430} y2={45} /><text x={360} y={36} stroke="none" fill={CTL}>x</text>
          <line x1={430} y1={45} x2={430} y2={95} /><line x1={430} y1={95} x2={330} y2={95} strokeDasharray={sas ? undefined : '5 4'} />
          <rect x={230} y={80} width={100} height={30} style={{ fill: "none" }} strokeDasharray={sas ? undefined : '5 4'} /><text x={273} y={100} stroke="none" fill={CTL}>K</text>
          <line x1={230} y1={95} x2={112} y2={95} strokeDasharray={sas ? undefined : '5 4'} /><line x1={112} y1={95} x2={112} y2={57} strokeDasharray={sas ? undefined : '5 4'} /><text x={118} y={75} stroke="none" fill={CTL}>−</text>
        </g>
      </svg>
      <div className="small">K = [{K.map((k) => k.toPrecision(3)).join(', ')}]  <span className="muted">{t('units: rad per (m/s, rad, rad/s, rad)')}</span></div>
    </div>
  );
}
export type { Playback };
