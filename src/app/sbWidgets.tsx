// MIT — Sandbox (free mode) UI: set-up card, status/guard-rail card, right panel (poles | mode shapes, plots).
import { t, tLabel, trMsg } from './i18n';
import { useState } from 'react';
import type { StepData } from './lessons';
import { useUI } from './store';
import { SB_BOUNDS, sbUnit, type SbState, type SbInput } from './sandbox';
import { CtlSPlane } from './ctlWidgets';
import { EigBars, Plot, type Series, fmt, CTL, SP, PH } from './widgets';
import { LatEigBars, DR, RL } from './latWidgets';

function Num({ label, v, lo, hi, step, unit, on }: { label: string; v: number; lo: number; hi: number; step: number; unit: string; on: (x: number) => void }) {
  const [txt, setTxt] = useState<string | null>(null);
  const commit = () => { if (txt === null) return; const x = Number(txt); setTxt(null); if (Number.isFinite(x)) on(Math.min(hi, Math.max(lo, x))); };
  return <label><span>{t(label)}</span><input type="number" min={lo} max={hi} step={step} value={txt ?? String(+v.toFixed(3))} onChange={(e) => setTxt(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} /><span className="muted">{unit}</span></label>;
}

export function SbForm({ sb, onChange }: { sb: SbState; onChange: (s: SbState) => void }) {
  const [open, setOpen] = useState(true);
  const set = (p: Partial<SbState>) => onChange({ ...sb, ...p });
  const B = SB_BOUNDS;
  return (
    <div className="card sbform">
      <div className="sbh" role="button" tabIndex={0} aria-expanded={open} onClick={() => setOpen(!open)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); setOpen(!open); } }}><b>{t('Set-up')}</b> <span className="muted">{t(open ? '▾ hide' : '▸ show')}</span></div>
      {open && <div className="sbgrid">
        <Num label="V (TAS)" v={sb.V} lo={B.V[0]} hi={B.V[1]} step={0.5} unit="m/s" on={(V) => set({ V })} />
        <Num label="altitude" v={sb.hFt} lo={B.hFt[0]} hi={B.hFt[1]} step={100} unit="ft" on={(hFt) => set({ hFt })} />
        <Num label="CG" v={sb.cg} lo={B.cg[0]} hi={B.cg[1]} step={0.5} unit="% MAC" on={(cg) => set({ cg })} />
        <label><span>{t('input')}</span><select value={sb.input} onChange={(e) => { const input = e.target.value as SbInput; set({ input, amp: Math.max(-B.amp[input], Math.min(B.amp[input], sb.amp)) }); }}>
          <option value="de">{t('elevator δe')}</option><option value="da">{t('aileron δa')}</option><option value="dr">{t('rudder δr')}</option><option value="thr">{t('throttle')}</option><option value="gust">{t('vertical gust (1−cos)')}</option></select><span /></label>
        {sb.input !== 'gust' && <label><span>{t('shape')}</span><select value={sb.kind} onChange={(e) => set({ kind: e.target.value as SbState['kind'] })}><option value="step">{t('step (held)')}</option><option value="doublet">{t('doublet')}</option><option value="pulse">{t('pulse')}</option></select><span /></label>}
        <Num label="amplitude" v={sb.amp} lo={-B.amp[sb.input]} hi={B.amp[sb.input]} step={0.5} unit={sbUnit(sb.input)} on={(amp) => set({ amp })} />
        <Num label={sb.input === 'gust' ? 'duration' : 'width'} v={sb.width} lo={B.width[0]} hi={B.width[1]} step={0.1} unit="s" on={(width) => set({ width })} />
        <label><span>{t('controller')}</span><select value={sb.ctl} onChange={(e) => set({ ctl: e.target.value as SbState['ctl'] })}><option value="ol">{t('open loop')}</option><option value="sas">{t('pitch SAS (lesson 5)')}</option><option value="lqr">{t('LQR lon + lat (lessons 9–10)')}</option></select><span /></label>
        <Num label="run time" v={sb.T} lo={B.T[0]} hi={B.T[1]} step={5} unit="s" on={(T) => set({ T })} />
        <label><span>{t('servo lag')}</span><input type="checkbox" checked={sb.lag} onChange={(e) => set({ lag: e.target.checked })} /><span className="muted">{t('NASA 5 Hz')}</span></label>
      </div>}
    </div>
  );
}

export function SbStatus({ d }: { d: StepData }) {
  const r = d.sandbox!, tt = r.trim;
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard?.writeText(location.href).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); };
  return (
    <div className={`card sbstatus ${r.ok ? '' : 'refused'}`}>
      {!r.ok && <div className="prose"><b>{t('REFUSED')}</b> {t('— no run at this condition')} <span className="muted">{t('(the 3-D view shows the default lesson trim as a placeholder)')}</span>:</div>}
      {r.errors.map((e) => <div key={e} className="sberr prose">✕ {trMsg(e)}</div>)}
      {tt && r.ok && <div>{t('trim:')} α <b>{fmt(tt.alphaDeg, 2)}°</b> · θ {fmt(tt.thetaDeg, 2)}° · φ {fmt(tt.phiDeg, 2)}° · δe {fmt(tt.de, 2)}° · thr {fmt(tt.thr, 1)} % · δa {fmt(tt.da, 2)}° · δr {fmt(tt.dr, 2)}° <span className="muted">(‖ẋ‖ {tt.residual.toExponential(0)})</span></div>}
      {r.ok && <div className="muted prose">{t(r.ctlNote)}{r.limitPct && (r.limitPct.de + r.limitPct.da + r.limitPct.dr > 0) ? t(' · surfaces at position/rate limit: δe {0} %, δa {1} %, δr {2} % of the run', r.limitPct.de.toFixed(1), r.limitPct.da.toFixed(1), r.limitPct.dr.toFixed(1)) : ''}</div>}
      {r.warnings.map((w) => <div key={w} className="sbwarn prose">⚠ {trMsg(w)}</div>)}
      <div className="small muted prose">{t('Unvalidated vs MATLAB · limits: elevator ±30°, NASA servos aileron ±20°, rudder ±30°, 300 °/s ·')} <a onClick={copy}>{t(copied ? 'link copied' : 'copy link')}</a></div>
    </div>
  );
}

export function SbPanel({ d, w = 640, polesOnly = false, plotsOnly = false }: { d: StepData; w?: number; polesOnly?: boolean; plotsOnly?: boolean }) {
  const r = d.sandbox!;
  const [tab, setTab] = useState<'poles' | 'shapes'>('poles');
  const fs = useUI((s) => s.fullScale); void fs;
  if (!r.ok) return <div className="panel"><div className="panel-h">{t('sandbox')}</div><p className="small prose">{t('No trim, no linear model, no run. Change the condition (see the red items on the left).')}</p></div>;
  const tr = d.lat!.trace, t0 = d.lat!.point.trim, T = tr.t[tr.t.length - 1];
  const lonC = (i: number) => { const p = r.ol[i]; return Math.abs(p.im) > 1.5 ? SP : PH; };
  const latC = (i: number) => (Math.abs(r.ol[i].im) > 1e-6 ? DR : RL);
  const colors = r.ol.map((_, i) => (i < 4 ? lonC(i) : latC(i)));
  const ctlData: StepData = { ...d, ctl: { kind: 'lon', s: [], labels: [], K: [], P: [], poles: r.cl ?? [], ol: r.ol, peak: { label: '', lqr: 0, ref: 0, refLabel: '' } } };
  const rel = (y: ArrayLike<number>, b: number) => Float64Array.from(y as any, (v: number) => v - b);
  const s1: Series[] = [{ t: tr.t, y: rel(tr.alpha, t0.alphaDeg), color: CTL, label: 'Δα [°]' }, { t: tr.t, y: tr.q, color: '#9AA5B1', label: 'q [°/s]', width: 1.5 }, { t: tr.t, y: rel(tr.de, t0.de), color: CTL, dash: '6 4', label: 'Δδe [°]', width: 1.2 }];
  const s2: Series[] = [{ t: tr.t, y: tr.beta, color: CTL, label: 'β [°]' }, { t: tr.t, y: tr.p, color: '#9AA5B1', label: 'p [°/s]', width: 1.5 }, { t: tr.t, y: tr.r, color: DR, label: 'r [°/s]', width: 1.5 },
    { t: tr.t, y: rel(tr.da, t0.da), color: RL, dash: '6 4', label: 'Δδa', width: 1.2 }, { t: tr.t, y: rel(tr.dr, t0.dr), color: CTL, dash: '2 3', label: 'Δδr', width: 1.2 }];
  const s3: Series[] = [{ t: tr.t, y: rel(tr.V, t0.V), color: CTL, label: 'ΔV [m/s]' }, { t: tr.t, y: rel(tr.theta, t0.thetaDeg), color: '#9AA5B1', label: 'Δθ [°]', width: 1.5 }, { t: tr.t, y: rel(tr.phi, t0.phiDeg), color: RL, label: 'Δφ [°]', width: 1.5 },
    ...(r.state.input === 'thr' ? [{ t: tr.t, y: rel(tr.thr, t0.thr), color: CTL, dash: '6 4', label: 'Δthr [%]', width: 1.2 }] : []), ...(r.state.input === 'gust' ? [{ t: tr.t, y: tr.wg, color: CTL, dash: '6 4', label: 'w_g [m/s]', width: 1.2 }] : [])];
  const modes = [...r.lonModes.map((m) => ({ n: m.name, re: m.re, im: m.im, z: m.zeta, T: m.period })), ...r.latModes.map((m) => ({ n: m.name, re: m.re, im: m.im, z: m.im ? m.zeta : NaN, T: m.im ? m.period : NaN }))];
  return (
    <>
      {!plotsOnly && <><div className="sbtabs"><button className={tab === 'poles' ? 'on' : ''} aria-pressed={tab === 'poles'} onClick={() => setTab('poles')}>{t('poles')}</button><button className={tab === 'shapes' ? 'on' : ''} aria-pressed={tab === 'shapes'} onClick={() => setTab('shapes')}>{t('mode shapes')}</button>
        <span className="muted small">{t('○ open loop')}{r.cl ? t(' · ■ closed loop') : ''}</span></div>
      {tab === 'poles' ? <CtlSPlane d={ctlData} h={250} olColors={colors} title={r.state.ctl === 'sas' ? 'SAS (lon) + open-loop lat' : 'LQR'} /> : <div className="sbshapes"><EigBars d={d} w={w} /><LatEigBars d={d} w={w} /></div>}
      <div className="panel sbmodes"><table><tbody><tr><th>{t('mode')}</th>{modes.map((m) => <th key={m.n}>{m.n}</th>)}</tr>
        <tr><th>λ [1/s]</th>{modes.map((m) => <td key={m.n}>{fmt(m.re, 3)}{m.im ? ` ± ${fmt(m.im, 2)}j` : ''}</td>)}</tr>
        <tr><th>ζ · T</th>{modes.map((m) => <td key={m.n}>{Number.isFinite(m.z) ? `${fmt(m.z, 3)} · ${fmt(m.T, 2)} s` : m.re > 0 ? `T₂ ${fmt(Math.log(2) / m.re, 1)} s` : `τ ${fmt(-1 / m.re, 2)} s`}</td>)}</tr></tbody></table></div>
      </>}
      {!polesOnly && <div className="panel">
        <div className="panel-h">{t('time histories')} <span className="muted">· {tLabel(d.lat!.label)}</span></div>
        <Plot series={s1} tMax={T} w={w} h={150} title={t('longitudinal')} unit="" sat={[{ t: tr.t, m: tr.satE, label: 'δe' }]} />
        <Plot series={s2} tMax={T} w={w} h={150} title={t('lateral-directional')} unit="" sat={[{ t: tr.t, m: tr.satA, label: 'δa' }, { t: tr.t, m: tr.satR, label: 'δr' }]} />
        <Plot series={s3} tMax={T} w={w} h={150} title={t('slow states')} unit="" />
      </div>}
    </>
  );
}
