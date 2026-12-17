// MIT — Flight Modes Lab application shell.
import { useEffect, useLayoutEffect, useState } from 'react';
import { useUI, clock, RATES } from './store';
import { LESSONS } from './lessons';
import { loadLab, getLab, params } from './engine';
import { SceneCanvas } from '../scene/Scene';
import { SPlane, EigBars, TimePlots, Readouts, EquationCard, ACard, ElevatorInspector, ControllerDiagram, useTick } from './widgets';
import { Sources } from './Sources';
import { CG_STEPS } from '../core/lab';
import { NavMenu } from './NavMenu';
import { BriefPanel } from './BriefPanel';
import { useStageFolds } from './stageFolds';
import { LatSPlane, LatEigBars, LatPlots, LatReadouts, LatTrimCard, Example1Card } from './latWidgets';
import { CtlSPlane, LqrCard, KfCard, KfPanel } from './ctlWidgets';
import { SANDBOX_N, encodeSb, decodeSb } from './sandbox';
import { SbForm, SbStatus, SbPanel } from './sbWidgets';
import { t } from './i18n';
import { useMobile } from './useMobile';
import { nextVisGain } from '../scene/visualMotion';

function useStageScale() {
  const [s, set] = useState(1);
  useLayoutEffect(() => { const f = () => set(Math.min(window.innerWidth / 1920, window.innerHeight / 1080)); f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return s;
}

function recompute() {
  const s = useUI.getState(); const L = LESSONS[s.lesson]; const st = L.steps[s.step];
  useUI.getState().set({ computing: true });
  setTimeout(() => {
    const data = st.compute({ lab: getLab(), sas: s.sas, cgIndex: s.cgIndex, lqrS: s.lqrS, sb: s.sb });
    clock.t = 0;
    useUI.getState().set({ data, computing: false, scene: data.viewHint === 'free' ? 'free' : 'tunnel', showEq: !!data.showEquation, ...(data.lat?.camHint ? { cam: data.lat.camHint } : !data.lat && ['rear', 'top'].includes(useUI.getState().cam) ? { cam: 'side' as const } : {}) });
    writeHash();
  }, 0);
}
function writeHash() {
  const s = useUI.getState();
  const lq = s.lang === 'fa' ? '&lang=fa' : '';
  if (s.sources) return;
  if (s.menu) { const hm = s.lang === 'fa' ? '#/?lang=fa' : ''; if (location.hash !== hm && (location.hash || hm)) history.replaceState(null, '', hm || location.pathname + location.search); return; }
  const h = `#/l/${s.lesson + 1}/s/${s.step + 1}?view=${s.view}&scene=${s.scene}&cam=${s.cam}&fs=${+s.fullScale}&ctl=${+s.sas}&cg=${CG_STEPS[s.cgIndex]}${LESSONS[s.lesson].n === SANDBOX_N ? '&' + encodeSb(s.sb).replace(/(^|&)cg=/, '$1sbcg=') : ''}${lq}`;
  if (location.hash !== h) history.replaceState(null, '', h);
}
function readHash() {
  const lm = location.hash.match(/[?&]lang=(fa|en)/); useUI.getState().set({ lang: lm?.[1] === 'fa' ? 'fa' : 'en' });
  const m = location.hash.match(/^#\/l\/(\d+)\/s\/(\d+)(?:\?(.*))?/);
  if (location.hash.startsWith('#/sources')) { useUI.getState().set({ sources: true, menu: false }); return false; }
  if (!m) return false;
  const q = new URLSearchParams(m[3] ?? '');
  const cg = Number(q.get('cg')); const ci = CG_STEPS.findIndex((c) => Math.abs(c - cg) < 1e-6);
  useUI.getState().set({ menu: false, lesson: Math.min(LESSONS.length - 1, +m[1] - 1), step: +m[2] - 1, view: (q.get('view') as any) === 'tunnel' ? 'tunnel' : 'room', scene: q.get('scene') === 'free' ? 'free' : 'tunnel', cam: (['chase', 'rear', 'top'].includes(q.get('cam') ?? '') ? q.get('cam') : 'side') as any, fullScale: q.get('fs') === '1', sas: q.get('ctl') === '1', cgIndex: ci >= 0 ? ci : 0, rec: q.get('rec') === '1', lqrS: null, sb: decodeSb(sbParams(q)) });
  return true;
}

/** sandbox CG is stored as sbcg (the lesson hash already uses cg for the lesson CG steps) */
function sbParams(q: URLSearchParams) { const p = new URLSearchParams(q); p.set('cg', q.get('sbcg') ?? ''); return p; }

function go(lesson: number, step: number) {
  const L = LESSONS[lesson]; const st = Math.max(0, Math.min(L.steps.length - 1, step));
  useUI.getState().set({ lesson, step: st, menu: false, playing: false, lqrS: null, cgIndex: st === useUI.getState().step && lesson === useUI.getState().lesson ? useUI.getState().cgIndex : 0 });
  recompute();
}

function onKey(e: KeyboardEvent) {
  const s = useUI.getState(); const set = s.set;
  if ((e.target as HTMLElement)?.tagName === 'INPUT' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const L = LESSONS[s.lesson];
  const k = e.key;
  if (s.menu) {
    if (k === 'k' || k === 'K') { set({ lang: s.lang === 'fa' ? 'en' : 'fa' }); writeHash(); return; }
    if (k === 'ArrowRight' || k === 'ArrowDown') set({ lesson: (s.lesson + 1) % LESSONS.length });
    else if (k === 'ArrowLeft' || k === 'ArrowUp') set({ lesson: (s.lesson + LESSONS.length - 1) % LESSONS.length });
    else if (k === 'Enter') go(s.lesson, 0);
    return;
  }
  if (k === ' ') { e.preventDefault(); const pb = s.data?.playback; if (pb && clock.t >= pb.t[pb.t.length - 1]) clock.t = 0; set({ playing: !s.playing }); }
  else if (k === 'ArrowRight') {
    const st = L.steps[s.step];
    if (st.title === 'CG aft' && s.cgIndex < CG_STEPS.length - 1) { set({ cgIndex: s.cgIndex + 1 }); recompute(); }
    else if (s.step < L.steps.length - 1) go(s.lesson, s.step + 1);
  } else if (k === 'ArrowLeft') { if (s.step > 0) go(s.lesson, s.step - 1); }
  else if (k === 'Home') go(s.lesson, 0);
  else if (k === 'r' || k === 'R') { clock.t = 0; set({ playing: false }); }
  else if (k === 'l' || k === 'L') set({ menu: true, sources: false });
  else if (k === 'E' && e.shiftKey) set({ showACard: !s.showACard });
  else if (k === 'e') set({ showEq: !s.showEq });
  else if (k === 'v' || k === 'V') set({ view: s.view === 'room' ? 'tunnel' : 'room', playing: false });
  else if (k === 'Escape') set({ view: 'room', inspector: false, showACard: false, help: false });
  else if (k === 't' || k === 'T') set({ scene: s.scene === 'tunnel' ? 'free' : 'tunnel' });
  else if (k === '1') set({ cam: 'side', view: 'room' });
  else if (k === '2') set({ cam: 'chase', view: 'room' });
  else if (k === '3' && s.data?.lat) set({ cam: 'top', view: 'room' });
  else if (k === '4' && s.data?.lat) set({ cam: 'rear', view: 'room' });
  else if (k === 'c' || k === 'C') { set({ sas: !s.sas }); recompute(); }
  else if (k === 'g' || k === 'G') { if (s.lesson === 5) { clock.t = 0; set({ playing: true }); } }
  else if (k === 'd' || k === 'D') set({ drawer: !s.drawer });
  else if (k === 'i' || k === 'I') set({ inspector: !s.inspector });
  else if (k === '[') set({ rateIdx: Math.max(0, s.rateIdx - 1) });
  else if (k === ']') set({ rateIdx: Math.min(RATES.length - 1, s.rateIdx + 1) });
  else if (k === 'm' || k === 'M') set({ visGain: nextVisGain(s.visGain) });
  else if (k === 'n' || k === 'N') set({ trimGhost: !s.trimGhost });
  else if (k === 'o' || k === 'O') set({ loop: !s.loop });
  else if (k === 's' || k === 'S') set({ fullScale: !s.fullScale });
  else if (k === 'z' || k === 'Z') set({ ghostSP: !s.ghostSP });
  else if (k === 'x' || k === 'X') set({ ghostPH: !s.ghostPH });
  else if (k === 'f' || k === 'F') set({ focus: !s.focus });
  else if (k === '?') set({ help: !s.help });
  else if (k === 'k' || k === 'K') set({ lang: s.lang === 'fa' ? 'en' : 'fa' });
  writeHash();
}

function TopBar() {
  const s = useUI(); useTick(10);
  const L = LESSONS[s.lesson], pb = s.data?.playback;
  const base = RATES[s.rateIdx];
  const eff = pb?.autoRate ? base * (1 + 9 * Math.min(1, Math.max(0, (clock.t - 6) / 4))) : base;
  return (
    <div className="topbar">
      <div className="tb-l"><b>{t('Flight Modes Lab')}</b><a className="byline tb-byline" href="https://github.com/sahandrb" target="_blank" rel="noreferrer" title="github.com/sahandrb">{t('by')} {s.lang === 'fa' ? 'سهند رنجبری‌پور' : 'Sahand Ranjbaripour'}</a>{!s.menu && !s.sources && <> · {t('Lesson {0}/{1} — {2} · step {3}/{4}', L.n, LESSONS.length, t(L.title), s.step + 1, L.steps.length)}</>}</div>
      <div className="tb-r">
        <NavMenu go={go} />
        {!s.menu && !s.sources && <span className="badge">×{eff.toFixed(eff < 1 ? 2 : 0)} {s.playing ? '▶' : '⏸'}</span>}
        {s.fullScale && <span className="badge">{t('≈ full-scale time (Froude ×{0})', (Math.sqrt(1 / 0.055)).toFixed(3))}</span>}
        <span className="model">{t('GTM 5.5 % dynamically scaled model')}</span>
        <button className="langbtn" title={t('language: English / فارسی (K)')} aria-label={t('language: English / فارسی (K)')} onClick={() => { s.set({ lang: s.lang === 'fa' ? 'en' : 'fa' }); writeHash(); }}>{s.lang === 'fa' ? 'EN' : 'فا'}</button>
      </div>
    </div>
  );
}

/** Lesson cards, read-outs and step text. Drawn over the 3-D view on desktop; on a phone they move to the top section. */
function Overlays() {
  const s = useUI();
  const d = s.data; if (!d) return null;
  const st = LESSONS[s.lesson].steps[s.step];
  return (<>
      {d.sandbox && !d.sandbox.ok ? null : d.lat ? <LatReadouts d={d} /> : <Readouts d={d} />}
      {d.lat && !d.sandbox && d.lat.label === 'trim (static)' && <LatTrimCard d={d} />}
      {d.lat?.showExample1 && <Example1Card d={d} />}
      {d.ctl && <LqrCard d={d} onChange={(v) => { useUI.getState().set({ lqrS: v }); recompute(); }} />}
      {d.sandbox && <SbForm sb={s.sb} onChange={(sb) => { useUI.getState().set({ sb }); recompute(); }} />}
      {d.sandbox && <SbStatus d={d} />}
      {d.kf && (d.kf.view === 'sensors' || d.kf.view === 'filter') && <KfCard />}
      {(st.predict) && <div className="card predict prose"><b>{t('Predict:')}</b> {t(st.predict)}</div>}
      {st.answer && <div className="card answer prose"><b>{t('Answer:')}</b> {t(st.answer)}</div>}
      {st.takeaway && <div className="card takeaway prose">{t(st.takeaway)}</div>}
      {d.trimCompare && <div className="card trimcmp">
        <table><thead><tr><th></th><th>V [m/s]</th><th>α [deg]</th><th>δe [deg]</th><th>{t('throttle [%]')}</th></tr></thead><tbody>
          {[d.trimCompare, d.point].map((p, i) => <tr key={i}><th>{i ? '0.9 V₀' : 'V₀'}</th><td>{p.trim.V.toFixed(2)}</td><td>{p.trim.alphaDeg.toFixed(1)}</td><td>{p.trim.de.toFixed(1)}</td><td>{p.trim.thr.toFixed(1)}</td></tr>)}
        </tbody></table></div>}
      {s.showEq && <EquationCard />}
      {s.showACard && <ACard d={d} />}
      {s.inspector && <ElevatorInspector d={d} />}
      {d.showController && <ControllerDiagram d={d} />}
      <div className="steptext prose"><b>{t(st.title)}.</b> {t(st.text)}</div>
  </>);
}

/** Phone layout, top section: the lesson cards and read-outs, scrollable, never over the aircraft. */
function MobileTop() {
  useTick(15);
  const foldRef = useStageFolds();
  return <div ref={foldRef} className="mtop"><Overlays /></div>;
}

function Monitor() {
  const s = useUI(); useTick(15);
  const mobile = useMobile();
  const foldRef = useStageFolds();
  const d = s.data; if (!d) return null;
  const mm = Math.floor(clock.t / 60), ss = (clock.t % 60).toFixed(2).padStart(5, '0');
  return (
    <div ref={foldRef} className={`monitor ${s.view === 'tunnel' ? 'full' : ''} ${s.focus ? 'dim' : ''}`}>
      <SceneCanvas />
      <div className="tc">T+ {String(mm).padStart(2, '0')}:{ss} · {t(s.view === 'tunnel' ? 'ENTER TUNNEL (paused, orbit)' : d.lat ? ({ rear: 'CAM 4 · REAR VIEW', top: 'CAM 3 · TOP VIEW', side: 'CAM 1 · SIDE', chase: 'CAM 2 · CHASE' } as const)[s.cam] : s.scene === 'free' ? 'FREE-FLIGHT VIEW (Earth frame)' : s.cam === 'side' ? 'TUNNEL CAM 1 · SIDE' : 'TUNNEL CAM 2 · CHASE')}</div>
      {!d.lat && s.scene === 'tunnel' && s.smoke && <div className="smokelbl prose">{t('schematic flow, not CFD')} <span className="muted">{t('(potential-flow surrogate, lift deflection ×3)')}</span></div>}
      {d.lat && <div className="gimbal prose">{t('free-flight attitude about the CG (pitch relative to trim) · schematic, not to scale')}</div>}
      {!d.lat && s.scene === 'tunnel' && <div className="gimbal prose">{t('pitch gimbal at CG ({0} % MAC) · freestream horizontal', d.point.cond.cgPctMac.toFixed(2))}</div>}
      {!mobile && <Overlays />}
      {s.visGain > 1
        ? <div className="visbadge prose" role="note">{t('visual motion ×{0} — numbers are true', s.lang === 'fa' ? '۰۱۲۳۴۵۶۷۸۹'[s.visGain] : s.visGain)}</div>
        : <div className="visbadge one prose" role="note">{t('1:1 true scale')}</div>}
      {!s.rec && !(d.sandbox && !d.sandbox.ok) && <div className="debug">trim ‖ẋ‖∞ {d.point.trim.residual.toExponential(1)} (SI)</div>}
      {s.computing && <div className="computing">{t('computing (engine)…')}</div>}
    </div>
  );
}

function Dock() {
  const s = useUI();
  const b = (label: string, key: string, title: string) => <button title={t(title)} aria-label={/^[0-9\p{S}\p{P}⏮⏭⏸▶⟲−+]+$/u.test(label) ? t(title) : undefined} onClick={() => onKey(new KeyboardEvent('keydown', { key }))}>{t(label)}</button>;
  return (
    <div className="dock">
      {b('⏮', 'ArrowLeft', 'previous step (←)')}{b(s.playing ? '⏸' : '▶', ' ', 'play / pause (Space)')}{b('⏭', 'ArrowRight', 'next step (→)')}{b('⟲', 'r', 'reset step (R)')}
      {b('−', '[', 'slower ([)')}<span className="rate">×{RATES[s.rateIdx]}</span>{b('+', ']', 'faster (])')}
      {b('1', '1', 'side camera')}{b('2', '2', 'chase camera')}{s.data?.lat && <>{b('3', '3', 'top view')}{b('4', '4', 'rear view')}</>}{b(s.view === 'room' ? 'enter tunnel' : 'leave tunnel', 'v', 'V')}
      {b(s.scene === 'tunnel' ? 'free-flight' : 'tunnel', 't', 'T')}{b(s.sas ? 'SAS on' : 'SAS off', 'c', 'C')}{b('drawer', 'd', 'D')}{b('?', '?', 'shortcuts')}
      <span className="docksep" aria-hidden="true" />
      <button className="visgain" title={t('visual motion magnification ×1 / ×3 / ×5 (M) — display only, numbers stay true')} aria-label={t('visual motion magnification ×{0} (M) — display only, numbers stay true', s.visGain)} onClick={() => s.set({ visGain: nextVisGain(s.visGain) })}>{t('motion')} ×{s.lang === 'fa' ? '۱۳۵'[Math.max(0, [1, 3, 5].indexOf(s.visGain))] : s.visGain}</button>
      <button className={s.trimGhost ? 'on' : ''} aria-pressed={s.trimGhost} title={t('trim ghost: fixed aircraft outline at the trim attitude (N)')} aria-label={t('trim ghost: fixed aircraft outline at the trim attitude (N)')} onClick={() => s.set({ trimGhost: !s.trimGhost })}>{t('trim ghost')}</button>
      <button className={s.loop ? 'on' : ''} aria-pressed={s.loop} title={t('loop playback: restart from t = 0 at the end (O)')} aria-label={t('loop playback: restart from t = 0 at the end (O)')} onClick={() => s.set({ loop: !s.loop })}>{t('loop')}</button>
    </div>
  );
}

function Drawer() {
  const s = useUI(); if (!s.drawer) return null;
  const tabs = ['Scenario', 'Controller', 'Disturbance', 'Camera', 'Display'];
  const d = s.data;
  return (
    <div className="drawer">
      <div className="tabs">{tabs.map((tab) => <button key={tab} className={tab === s.drawerTab ? 'on' : ''} aria-pressed={tab === s.drawerTab} onClick={() => s.set({ drawerTab: tab })}>{t(tab)}</button>)}</div>
      <div className="tabbody">
        {s.drawerTab === 'Scenario' && d && <div className="prose">{t('Condition: V₀ = {0} m/s TAS, h = {1} m (800 ft), CG = {2} % MAC (NASA default 21.99 %).', d.point.cond.V0.toFixed(1), (d.point.trim.x[11]).toFixed(0), d.point.cond.cgPctMac.toFixed(2))}
          <label> {t('CG step:')} <input type="range" min={0} max={CG_STEPS.length - 1} value={s.cgIndex} onChange={(e) => { s.set({ cgIndex: +e.target.value }); recompute(); }} /> {CG_STEPS[s.cgIndex]} {t('% MAC (used in lesson 2, step 4)')}</label></div>}
        {s.drawerTab === 'Controller' && d && <div className="prose">{t('SAS {0} (C). Target ζ_SP = 0.7, ωn_SP = open-loop value, phugoid kept.', s.sas ? 'ON' : 'OFF')} {d.sasDesign ? <span dir="ltr">K = [{d.sasDesign.K.map((k) => k.toPrecision(3)).join(', ')}]</span> : t('K shown in lessons 5–6.')} {t('K_r = 0 (r = 0 in the MVP).')}</div>}
        {s.drawerTab === 'Disturbance' && <div className="prose">{t('1 − cos vertical gust, W_g = 1.0 m/s up, L_g = 20 m (lesson 6; G replays it). Enters only through the air-relative velocity.')}</div>}
        {s.drawerTab === 'Camera' && <div><button onClick={() => s.set({ cam: 'side' })}>{t('Side (1)')}</button> <button onClick={() => s.set({ cam: 'chase' })}>{t('Chase (2)')}</button> <button onClick={() => s.set({ view: s.view === 'room' ? 'tunnel' : 'room' })}>{t('enter tunnel (V)')}</button></div>}
        {s.drawerTab === 'Display' && <div>
          {(['smoke', 'axes', 'fullScale', 'ghostSP', 'ghostPH', 'rec'] as const).map((k) => <label key={k} className="chk"><input type="checkbox" checked={s[k]} onChange={() => s.set({ [k]: !s[k] } as any)} /> {t(({ smoke: 'smoke lines', axes: 'body axes + α arc', fullScale: 'full-scale time (S)', ghostSP: 'SP ghost (Z)', ghostPH: 'PH ghost (X)', rec: 'recording mode' } as any)[k])}</label>)}
          <button onClick={() => s.set({ sources: true })}>{t('Model & Sources')}</button></div>}
      </div>
    </div>
  );
}

function Menu() {
  const s = useUI();
  return (
    <div className="menu">
      <h1>{t('Flight Modes Lab')}</h1>
      <div className="sub prose">{t('How flight control actually works — flight modes, control and estimation on the NASA GTM data')}</div>
      <div className="tiles">{LESSONS.map((L, i) => <div key={i} className={`tile ${i === s.lesson ? 'sel' : ''}`} onClick={() => go(i, 0)} onMouseEnter={() => s.set({ lesson: i })}><div className="n">{L.n}</div><div className="prose"><b>{t(L.title)}</b><div className="muted">{t(L.promise)}</div><div className="muted small">{t(L.minutes)}</div></div></div>)}</div>
      <div className="menufoot prose"><a onClick={() => s.set({ sources: true, menu: false })}>{t('Model & Sources')}</a> · {t('Based on data from NASA’s Generic Transport Model (GTM_DesignSim, LAR-17625-1). Not endorsed by NASA. Engine cross-checked against NASA plots;')} <b>{t('Trim, modes and LQR/SAS gains at 45 and 33.5 m/s: validated against NASA GTM_DesignSim in MATLAB R2025b. Kalman filter, Example-1, time histories: unvalidated')}</b>.</div>
    </div>
  );
}

function Help() {
  const rows = [['Space', 'play / pause'], ['→ / ←', 'next / previous step'], ['R', 'reset step'], ['L', 'lesson menu'], ['E / Shift+E', 'equation / A-card'], ['V', 'enter tunnel (orbit, paused)'], ['T', 'tunnel ↔ free-flight'], ['1 / 2', 'side / chase camera'], ['3 / 4', 'top / rear view (lateral lessons)'], ['C', 'SAS on/off'], ['G', 'replay gust (lesson 6)'], ['D', 'drawer'], ['I', 'elevator inspector'], ['[ / ]', 'slower / faster'], ['S', 'full-scale time'], ['Z / X', 'SP / PH ghost'], ['M', 'visual motion ×1 / ×3 / ×5'], ['N', 'trim ghost on/off'], ['O', 'loop playback on/off'], ['K', 'language EN / FA'], ['Esc', 'leave tunnel / close']];
  return <div className="card help prose"><table><tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{t(v)}</td></tr>)}</tbody></table></div>;
}

function RightPanels() {
  const s = useUI(); if (!s.data) return null;
  return <div className={`right ${s.focus ? 'focus' : ''}`}>{s.data!.sandbox ? <SbPanel d={s.data} /> : s.data!.kf ? <KfPanel d={s.data} /> : s.data!.ctl ? <><CtlSPlane d={s.data} />{s.data!.lat ? <LatPlots d={s.data} /> : <TimePlots d={s.data} />}</> : s.data!.lat ? <><LatSPlane d={s.data} /><LatEigBars d={s.data} /><LatPlots d={s.data} /></> : <><SPlane d={s.data} /><EigBars d={s.data} /><TimePlots d={s.data} /></>}</div>;
}

export function App() {
  const scale = useStageScale();
  const s = useUI();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadLab().then(() => { setReady(true); if (readHash() && !useUI.getState().sources) recompute(); });
    window.addEventListener('keydown', onKey);
    const onHash = () => { if (getLab() && readHash() && !useUI.getState().sources) recompute(); };
    window.addEventListener('hashchange', onHash);
    (window as any).__fml = { useUI, clock, go };
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('hashchange', onHash); };
  }, []);
  // keep the document language in sync so screen readers and hyphenation follow the English / Persian switch
  useEffect(() => { document.documentElement.lang = s.lang; }, [s.lang]);
  void params;
  const mobile = useMobile();
  const lessonOn = ready && !s.sources && !s.menu && !!s.data;
  return (
    <div className="viewport">
      <div className={`stage lang-${s.lang}${mobile ? ' mobile' : ''}${mobile && lessonOn ? ' mlesson' : ''}`} style={mobile ? undefined : { transform: `scale(${scale})` }}>
        <TopBar />
        {!ready && <div className="computing">{t('loading NASA tables…')}</div>}
        {ready && s.sources && <Sources onClose={() => s.set({ sources: false, menu: !s.data })} />}
        {ready && !s.sources && s.menu && <Menu />}
        {lessonOn && mobile && <MobileTop />}
        {ready && !s.sources && !s.menu && s.data && <>
          <Monitor />
          {mobile ? <div className="mbottom"><Dock /><Drawer /><RightPanels /></div> : <>{s.view === 'room' && <RightPanels />}<Drawer /><Dock /></>}
          {s.help && <Help />}
        </>}
      </div>
      {ready && !s.sources && !s.menu && s.data && <BriefPanel key={s.lesson} />}
    </div>
  );
}
