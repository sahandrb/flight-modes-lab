// MIT — panels for the LQR (9–10) and Kalman filter (11) lessons.
// Colours (documented in docs/buildkit/00_architecture.md): LQR closed loop = control ink #E8EDF2 (light on the dark theme) (filled square),
// SAS = mid grey #9AA5B1 (×), open loop = hollow circle in the mode colour; KF estimate = muted olive #A3B865,
// truth = control ink, raw measurements = dim grey #56606B. Nothing else is new.
import { t as tl } from './i18n';
import { useState } from 'react';
import type { StepData, Pole } from './lessons';
import { useUI } from './store';
import { Plot, type Series, fmt, CTL, SP, PH } from './widgets';
import { DR, RL } from './latWidgets';
import { R2D } from '../core/units';
import { R_SIG, KT, SIG_W, L_W, KF_DT } from '../core/kf';
import { FqBadge, GridMarks, SPlaneToggles } from './splaneGrid';

export const EST = '#A3B865', SASC = '#9AA5B1', MEAS = '#56606B';
const olColor = (kind: 'lon' | 'lat', p: Pole) => kind === 'lon' ? (Math.abs(p.im) > 2 ? SP : PH) : Math.abs(p.im) > 1e-6 ? DR : RL;
function poleId(kind: 'lon' | 'lat', p: Pole, loop: 'ol' | 'sas' | 'lqr') {
  const name = kind === 'lon' ? (Math.abs(p.im) > 2 ? 'SP' : 'PH') : Math.abs(p.im) > 1e-6 ? 'DR' : (p.re < -0.4 ? 'ROLL' : 'SPIRAL');
  return loop === 'ol' ? name : name + '-CL';
}

export function CtlSPlane({ d, w = 640, h = 360, olColors, title }: { d: StepData; w?: number; h?: number; olColors?: string[]; title?: string }) {
  const c = d.ctl!;
  const gridOn = useUI((s) => s.grid || s.fq);
  const [zoom, setZoom] = useState(false);
  const all = [...c.ol, ...c.poles, ...(c.sas ?? [])];
  const Rfull = Math.max(...all.map((p) => Math.max(-p.re, Math.abs(p.im)))) * 1.15;
  const R = zoom ? Math.max(...all.filter((p) => Math.hypot(p.re, p.im) < 1.5).map((p) => Math.max(-p.re, Math.abs(p.im))), 0.2) * 1.6 : Rfull;
  const x0 = w - 50, y0 = h / 2, sx = (x0 - 30) / R, sy = (h / 2 - 24) / R;
  const X = (re: number) => x0 + re * sx, Y = (im: number) => y0 - im * sy;
  const inR = (p: Pole) => -p.re <= R * 1.02 && Math.abs(p.im) <= R * 1.02;
  const step = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200].find((s) => R / s <= 6) ?? 500;
  const ticks: number[] = []; for (let v = step; v < R; v += step) ticks.push(+v.toFixed(3));
  const off = c.poles.filter((p) => !inR(p));
  return (
    <div className="panel">
      <div className="panel-h">{tl('s-plane')} <span className="muted">· {tl(zoom ? 'zoom near origin' : 'all poles')} {tl('(click to switch)')}</span> <SPlaneToggles /></div>
      <FqBadge d={d} />
      <svg className="splane" data-export="splane" width={w} height={h} viewBox={`0 0 ${w} ${h}`} onClick={() => setZoom(!zoom)}>
        {!gridOn && [0.3, 0.5, 0.7].map((z) => { const L = R * 1.5, s = Math.sqrt(1 - z * z); return <g key={z}><line x1={x0} y1={y0} x2={X(-L * z)} y2={Y(L * s)} stroke="#2E353E" /><line x1={x0} y1={y0} x2={X(-L * z)} y2={Y(-L * s)} stroke="#2E353E" /><text x={X(-R * 1.05 * z)} y={Math.max(16, Y(R * 1.05 * s) + 4)} textAnchor="middle" className="svgsmall" fill="#6E7884">ζ {z}</text></g>; })}
        <GridMarks R={R} X={X} Y={Y} x0={x0} y0={y0} w={w} lat={c.kind === 'lat'} />
        <line x1={20} y1={y0} x2={w - 10} y2={y0} stroke="#6E7884" /><line x1={x0} y1={10} x2={x0} y2={h - 10} stroke="#6E7884" />
        {ticks.map((t) => <g key={t}><line x1={X(-t)} y1={y0 - 4} x2={X(-t)} y2={y0 + 4} stroke="#6E7884" /><text x={X(-t)} y={y0 + 20} textAnchor="middle" className="svgsmall">{-t}</text></g>)}
        <text x={24} y={y0 - 8} className="svgsmall">Re λ [1/s]</text>
        {c.ol.map((p, i) => inR(p) && <circle key={'o' + i} cx={X(p.re)} cy={Y(p.im)} r={8} fill="none" stroke={olColors?.[i] ?? olColor(c.kind, p)} strokeWidth={2.5}
          style={{ cursor: 'pointer' }} onMouseEnter={() => useUI.getState().set({ highlight: poleId(c.kind, p, 'ol') })} onMouseLeave={() => useUI.getState().set({ highlight: null })}
          onClick={(e) => { e.stopPropagation(); useUI.getState().set({ highlight: poleId(c.kind, p, 'ol') }); }} />)}
        {c.sas?.filter(inR).map((p, i) => <g key={'s' + i} stroke={SASC} strokeWidth={2.5} style={{ cursor: 'pointer' }}
          onMouseEnter={() => useUI.getState().set({ highlight: poleId(c.kind, p, 'sas') })} onMouseLeave={() => useUI.getState().set({ highlight: null })}
          onClick={(e) => { e.stopPropagation(); useUI.getState().set({ highlight: poleId(c.kind, p, 'sas') }); }}>
          <line x1={X(p.re) - 7} y1={Y(p.im) - 7} x2={X(p.re) + 7} y2={Y(p.im) + 7} /><line x1={X(p.re) - 7} y1={Y(p.im) + 7} x2={X(p.re) + 7} y2={Y(p.im) - 7} /></g>)}
        {c.poles.filter(inR).map((p, i) => <rect key={'l' + i} x={X(p.re) - 6} y={Y(p.im) - 6} width={12} height={12} fill={CTL} style={{ cursor: 'pointer' }}
          onMouseEnter={() => useUI.getState().set({ highlight: poleId(c.kind, p, 'lqr') })} onMouseLeave={() => useUI.getState().set({ highlight: null })}
          onClick={(e) => { e.stopPropagation(); useUI.getState().set({ highlight: poleId(c.kind, p, 'lqr') }); }} />)}
        {off.length > 0 && <text x={30} y={22} className="svgsmall" fill={CTL}>{tl(off.length > 1 ? '◀ {0} closed-loop poles off-scale at {1}' : '◀ {0} closed-loop pole off-scale at {1}', off.length, off.map((p) => fmt(p.re, 0)).join(', '))}</text>}
        <g transform={`translate(30, ${h - 14})`} className="svgsmall">
          <circle cx={6} cy={-5} r={6} fill="none" stroke="#6E7884" strokeWidth={2} /><text x={18} y={0}>{tl('open loop')}</text>
          {c.sas && <><g stroke={SASC} strokeWidth={2}><line x1={120} y1={-11} x2={132} y2={1} /><line x1={120} y1={1} x2={132} y2={-11} /></g><text x={140} y={0}>{tl('SAS (lesson 5)')}</text></>}
          {c.poles.length > 0 && <><rect x={c.sas ? 280 : 120} y={-11} width={11} height={11} fill={CTL} /><text x={c.sas ? 298 : 138} y={0}>{tl(title ?? 'LQR')}</text></>}
        </g>
      </svg>
    </div>
  );
}

export function LqrCard({ d, onChange }: { d: StepData; onChange: (s: number[]) => void }) {
  const c = d.ctl!, fs = useUI((s) => s.fullScale); void fs;
  const units = c.kind === 'lon' ? ['°/(m/s)', '°/°', '°/(°/s)', '°/°'] : ['°/°', '°/(°/s)', '°/(°/s)', '°/°'];
  const conv = c.kind === 'lon' ? [R2D, 1, 1, 1] : [1, 1, 1, 1]; // K in rad/(SI) → deg per deg (or deg per m/s)
  const rows = c.kind === 'lon' ? ['δe'] : ['δa', 'δr'];
  return (
    <div className={`card lqr ${c.kind === 'lat' ? 'top' : ''}`}>
      <b>{tl('LQR weights')}</b> <span className="muted">{tl('(log₁₀ multipliers on Bryson’s rule)')}</span>
      <div className="sliders">{c.labels.map((l, i) => <label key={l}><span>{l}</span><input type="range" min={-2} max={2} step={0.25} value={c.s[i]} onChange={(e) => { const s = c.s.slice(); s[i] = +e.target.value; onChange(s); }} /><span className="v">{c.s[i] >= 0 ? '+' : ''}{c.s[i].toFixed(2)}</span></label>)}</div>
      <table><tbody>
        <tr><th></th>{(c.kind === 'lon' ? ['ΔV', 'Δα', 'q', 'Δθ'] : ['β', 'p', 'r', 'Δφ']).map((h) => <th key={h}>{h}</th>)}</tr>
        {c.K.map((r, i) => <tr key={i}><th>K {rows[i]}</th>{r.map((v, j) => <td key={j}>{fmt(v * conv[j], 3)}</td>)}</tr>)}
        <tr><th></th>{units.map((u, j) => <td key={j} className="muted">{u}</td>)}</tr>
      </tbody></table>
      <div>{tl(c.peak.label)}: LQR <b>{fmt(c.peak.lqr, 2)}</b> · {tl(c.peak.refLabel)} {fmt(c.peak.ref, 2)}</div>
      {c.J && <div>{tl('cost J for')} {c.J.x0}: LQR <b>{fmt(c.J.lqr, 3)}</b> · SAS {fmt(c.J.sas, 3)} <span className="muted">{tl('(same Q, R)')}</span></div>}
      <div className="muted small">{tl('Default weights at 45 m/s: validated against NASA GTM_DesignSim in MATLAB R2025b · other weights: Python/scipy cross-check only')}</div>
    </div>
  );
}

export function KfCard() {
  const rows: [string, string, string][] = [
    ['KTAS', `${(R_SIG[0] / KT).toFixed(2)} kt`, 'bias 0.07 kt'],
    ['α vane', `${(R_SIG[1] * R2D).toFixed(3)}°`, '—'],
    ['q gyro (MIDG)', `${(R_SIG[2] * R2D).toFixed(4)}°/s`, 'bias −0.0115°/s'],
    ['θ (MIDG)', `${(R_SIG[3] * R2D).toFixed(2)}°`, 'bias −0.09°'],
    ['n_z (MIDG)', `${R_SIG[4].toFixed(4)} g`, 'bias 0.00086 g'],
  ];
  return (
    <div className="card kfc">
      <b>{tl('Sensor model')}</b> <span className="muted">{tl('σ per sample, 50 Hz')}</span>
      <table><tbody>{rows.map((r) => <tr key={r[0]}><th>{r[0]}</th><td>{r[1]}</td><td className="muted">{r[2]}</td></tr>)}</tbody></table>
      <div className="small">{tl('Source: NASA GTM_DesignSim')} <code>NoiseParams_T2.m</code> {tl('(σ from AirSTAR T2 flight 3, card 3; biases from data-compatibility analysis). Lesson truth gyro bias: MAG3 value 0.1547°/s from the same file.')}
        {' '}{tl('Assumed: 50 Hz rate, light turbulence σ_w = {0} m/s, L_w = {1} m (MIL-F-8785C, 1st-order), model noise on V̇, α̇, q̇, θ̇, gyro-bias random walk, n_z at the CG, Δt = {2} s.', SIG_W.toFixed(2), L_W.toFixed(0), KF_DT)}</div>
    </div>
  );
}

const sub = (a: Float64Array, b: Float64Array, k = 1) => Float64Array.from(a, (v, i) => (v + b[i] * k));
export function KfPanel({ d, w = 640 }: { d: StepData; w?: number }) {
  const { kf, view, mc } = d.kf!;
  const t = kf.t, T = t[t.length - 1], V0 = d.point.trim.V;
  const scale = (a: Float64Array, k: number) => Float64Array.from(a, (v) => v * k);
  const band = (i: number, k: number): Series[] => [
    { t, y: scale(sub(kf.est[i], kf.sig[i], 2), k), color: EST, dash: '4 4', label: '±2σ', width: 1 },
    { t, y: scale(sub(kf.est[i], kf.sig[i], -2), k), color: EST, dash: '4 4', label: '', width: 1 }];
  const showMeas = view === 'sensors';
  const est = (i: number, k: number): Series[] => view === 'sensors' ? [] : [...band(i, k), { t, y: scale(kf.est[i], k), color: EST, label: 'estimate', width: 2 }];
  const truth = (i: number, k: number): Series => ({ t, y: scale(kf.truth[i], k), color: CTL, label: 'truth', width: 2 });
  const plots: { title: string; s: Series[]; tMax?: number }[] = [
    { title: tl('α_air = α + w_g/V  [°]  (vane)'), s: [...(showMeas ? [{ t, y: scale(kf.meas[1], R2D), color: MEAS, label: 'vane', width: 1 }] : []), { t, y: Float64Array.from(t, (_, j) => (kf.truth[1][j] + kf.truth[4][j] / V0) * R2D), color: CTL, label: 'truth', width: 2 }, ...(view === 'sensors' ? [] : [{ t, y: Float64Array.from(t, (_, j) => (kf.est[1][j] + kf.est[4][j] / V0) * R2D), color: EST, label: 'estimate', width: 2 }])] },
    { title: 'q [°/s]', s: [...(showMeas ? [{ t, y: scale(kf.meas[2], R2D), color: MEAS, label: 'gyro (biased)', width: 1 }] : []), truth(2, R2D), ...est(2, R2D)], tMax: view === 'sensors' ? 6 : undefined },
    { title: tl('Δα (inertial) [°]'), s: [truth(1, R2D), ...est(1, R2D)] },
    { title: tl('gust w_g [m/s]'), s: [truth(4, 1), ...est(4, 1)] },
    { title: tl('gyro bias b_q [°/s]'), s: [truth(5, R2D), ...est(5, R2D)] },
  ];
  if (view === 'bias') plots.splice(2, 2);
  if (view === 'nees' || view === 'unmodelled') {
    plots.splice(2, 3);
    if (view === 'unmodelled') {
      // estimation error with the filter's own ±2σ: the unmodelled biases push the error outside the band
      const err = (i: number, k: number): Series[] => {
        const e = Float64Array.from(t, (_, j) => (kf.est[i][j] - kf.truth[i][j]) * k), s2 = Float64Array.from(t, (_, j) => 2 * kf.sig[i][j] * k);
        return [{ t, y: e, color: CTL, label: 'estimate − truth', width: 1.5 }, { t, y: s2, color: EST, dash: '4 4', label: '±2σ', width: 1 }, { t, y: Float64Array.from(s2, (v) => -v), color: EST, dash: '4 4', label: '', width: 1 }];
      };
      plots.splice(0, 2);
      plots.push({ title: tl('Δθ error [°] (truth sensor θ bias −0.09°, not modelled)'), s: err(3, R2D) }, { title: tl('ΔV error [m/s] (truth KTAS bias +0.07 kt, not modelled)'), s: err(0, 1) });
    }
    const nees = mc ? mc.nees : kf.nees, nt = mc ? mc.t : t;
    const [lo, hi] = mc ? mc.band : [0, 12.59];
    plots.push({ title: mc ? tl('NEES, mean of {0} runs (linear truth) · 95 % band {1}–{2}', mc.runs, lo.toFixed(2), hi.toFixed(2)) : tl('NEES, single nonlinear run · line = χ²₆ 95 % (12.6)'), s: [
      { t: nt, y: nees, color: CTL, label: 'NEES', width: 1.5 }, { t: nt, y: new Float64Array(nt.length).fill(hi), color: EST, dash: '6 4', label: '', width: 1 },
      ...(mc ? [{ t: nt, y: new Float64Array(nt.length).fill(lo), color: EST, dash: '6 4', label: '', width: 1 }] : [])] });
  }
  const h = Math.floor(820 / plots.length);
  return (
    <div className="panel">
      <div className="panel-h">{tl('estimate vs truth')} <span className="muted">{tl('· KF on the linear model, truth = nonlinear 6-DOF')}</span></div>
      {plots.map((p) => <Plot key={p.title} series={p.s} tMax={p.tMax ?? T} w={w} h={h} title={p.title} unit="" />)}
    </div>
  );
}
