// MIT — Flight Modes Lab application shell.
import { useEffect, useLayoutEffect, useState } from 'react';
import { useUI, clock, RATES } from './store';
import { LESSONS } from './lessons';
import { loadLab, getLab, params } from './engine';
import { SceneCanvas } from '../scene/Scene';
import { SPlane, EigBars, TimePlots, Readouts, EquationCard, ACard, ElevatorInspector, ControllerDiagram, useTick } from './widgets';
import { sampleAt } from './playback';
import { Sources } from './Sources';
import { CG_STEPS } from '../core/lab';
import { NavMenu } from './NavMenu';
import { useStageFolds } from './stageFolds';
import { LatSPlane, LatEigBars, LatPlots, LatReadouts, LatTrimCard, Example1Card, latSample } from './latWidgets';
import { CtlSPlane, LqrCard, KfCard, KfPanel } from './ctlWidgets';
import { SANDBOX_N, encodeSb, decodeSb } from './sandbox';
import { SbForm, SbStatus, SbPanel } from './sbWidgets';
import { t } from './i18n';
import { useMobile } from './useMobile';
import { nextVisGain } from '../scene/visualMotion';
import { ANGLE_CAMS, angleSegment } from './multiAngle';
import { BriefPanel, BriefContent } from './BriefPanel';
import { BoardInspector } from './boardInspector';
import { CompareBar } from './CompareBar';
import { InstructorNotes } from './InstructorNotes';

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
function presentFromUrl() {
  const search = new URLSearchParams(location.search);
  const hashQ = new URLSearchParams((location.hash.split('?')[1] ?? ''));
  return search.get('present') === '1' || hashQ.get('present') === '1';
}
function writePresentSearch(on: boolean) {
  const u = new URL(location.href);
  if (on) u.searchParams.set('present', '1'); else u.searchParams.delete('present');
  const next = u.pathname + u.search + u.hash;
  if (location.pathname + location.search + location.hash !== next) history.replaceState(null, '', next);
}
function writeHash() {
  const s = useUI.getState();
  const lq = s.lang === 'fa' ? '&lang=fa' : '';
  const pq = s.present ? '&present=1' : '';
  writePresentSearch(s.present);
  if (s.sources) return;
  if (s.menu) { const bits = [s.lang === 'fa' ? 'lang=fa' : '', s.present ? 'present=1' : ''].filter(Boolean); const hm = bits.length ? '#/?' + bits.join('&') : ''; if (location.hash !== hm && (location.hash || hm)) history.replaceState(null, '', (hm || location.pathname) + location.search); return; }
  const h = `#/l/${s.lesson + 1}/s/${s.step + 1}?view=${s.view}&scene=${s.scene}&cam=${s.cam}&fs=${+s.fullScale}&ctl=${+s.sas}&cg=${CG_STEPS[s.cgIndex]}${LESSONS[s.lesson].n === SANDBOX_N ? '&' + encodeSb(s.sb).replace(/(^|&)cg=/, '$1sbcg=') : ''}${lq}${pq}`;
  if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
}
function readHash() {
  const lm = location.hash.match(/[?&]lang=(fa|en)/); const present = presentFromUrl(); useUI.getState().set({ lang: lm?.[1] === 'fa' ? 'fa' : 'en', present, ...(present ? { board: true } : {}) });
  const m = location.hash.match(/^#\/l\/(\d+)\/s\/(\d+)(?:\?(.*))?/);
  if (location.hash.startsWith('#/sources')) { useUI.getState().set({ sources: true, menu: false }); return false; }
  if (!m) return false;
  const q = new URLSearchParams(m[3] ?? '');
  const cg = Number(q.get('cg')); const ci = CG_STEPS.findIndex((c) => Math.abs(c - cg) < 1e-6);
  const presentOn = present || q.get('present') === '1';
  useUI.getState().set({ menu: false, lesson: Math.min(LESSONS.length - 1, +m[1] - 1), step: +m[2] - 1, view: (q.get('view') as any) === 'tunnel' ? 'tunnel' : 'room', scene: q.get('scene') === 'free' ? 'free' : 'tunnel', cam: (['chase', 'rear', 'top'].includes(q.get('cam') ?? '') ? q.get('cam') : 'side') as any, fullScale: q.get('fs') === '1', sas: q.get('ctl') === '1', cgIndex: ci >= 0 ? ci : 0, rec: q.get('rec') === '1', lqrS: null, sb: decodeSb(sbParams(q)), present: presentOn, ...(presentOn ? { board: true } : {}) });
  return true;
}

/** sandbox CG is stored as sbcg (the lesson hash already uses cg for the lesson CG steps) */
function sbParams(q: URLSearchParams) { const p = new URLSearchParams(q); p.set('cg', q.get('sbcg') ?? ''); return p; }

function go(lesson: number, step: number) {
  const L = LESSONS[lesson]; const st = Math.max(0, Math.min(L.steps.length - 1, step));
  useUI.getState().set({ lesson, step: st, menu: false, playing: false, lqrS: null, cgIndex: st === useUI.getState().step && lesson === useUI.getState().lesson ? useUI.getState().cgIndex : 0 });
  recompute();
}

function inField(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}
function stepBy(dir: -1 | 1) {
  const s = useUI.getState(); const L = LESSONS[s.lesson];
  if (dir > 0) {
    const st = L.steps[s.step];
    if (st.title === 'CG aft' && s.cgIndex < CG_STEPS.length - 1) { s.set({ cgIndex: s.cgIndex + 1 }); recompute(); }
    else if (s.step < L.steps.length - 1) go(s.lesson, s.step + 1);
    else if (s.lesson < LESSONS.length - 1) go(s.lesson + 1, 0);
  } else if (s.step > 0) go(s.lesson, s.step - 1);
  else if (s.lesson > 0) go(s.lesson - 1, LESSONS[s.lesson - 1].steps.length - 1);
}
function togglePresent() {
  const s = useUI.getState();
  const on = !s.present;
  s.set({ present: on, board: on ? true : s.board, help: false, focusView: on ? s.focusView : 'split' });
}
function onKey(e: KeyboardEvent) {
  const s = useUI.getState(); const set = s.set;
  if (inField(e) && ['ArrowLeft', 'ArrowRight', '[', ']', ' '].includes(e.key)) return;
  const k = e.key;
  if (s.menu) {
    if (k === 'k' || k === 'K') { set({ lang: s.lang === 'fa' ? 'en' : 'fa' }); writeHash(); return; }
    if (k === 'p' || k === 'P') { togglePresent(); writeHash(); return; }
    if (k === '?') { set({ help: !s.help }); return; }
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === ']') set({ lesson: (s.lesson + 1) % LESSONS.length });
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === '[') set({ lesson: (s.lesson + LESSONS.length - 1) % LESSONS.length });
    else if (k === 'Enter') go(s.lesson, 0);
    return;
  }
  if (k === ' ') { e.preventDefault(); const pb = s.data?.playback; if (pb && clock.t >= pb.t[pb.t.length - 1]) clock.t = 0; set({ playing: !s.playing, ...(s.playing ? { multiAngle: false } : {}) }); }
  else if (k === 'ArrowRight' || k === ']' || k === 'PageDown') stepBy(1);
  else if (k === 'ArrowLeft' || k === '[' || k === 'PageUp') stepBy(-1);
  else if (k === 'Home') go(s.lesson, 0);
  else if (k === 'r' || k === 'R') { clock.t = 0; set({ playing: false, multiAngle: false }); }
  else if (k === 'l' || k === 'L') set({ loop: !s.loop });
  else if (k === 'o' || k === 'O') set({ loop: !s.loop });
  else if (k === 'E' && e.shiftKey) set({ showACard: !s.showACard });
  else if (k === 'e') set({ showEq: !s.showEq });
  else if (k === 'v' || k === 'V') set({ vectors: !s.vectors });
  else if (k === 'Escape') set({ view: 'room', inspector: false, showACard: false, help: false, board: s.present ? s.board : false, highlight: null });
  else if (k === 't' || k === 'T') set({ scene: s.scene === 'tunnel' ? 'free' : 'tunnel', multiAngle: false });
  else if (k === '1') set({ cam: 'side', view: 'room', multiAngle: false });
  else if (k === '2') set({ cam: 'chase', view: 'room', multiAngle: false });
  else if (k === '3') set({ cam: 'top', view: 'room', multiAngle: false });
  else if (k === '4') set({ cam: 'rear', view: 'room', multiAngle: false });
  else if (k === 'a' || k === 'A') toggleMultiAngle();
  else if (k === 'c' || k === 'C') { set({ sas: !s.sas }); recompute(); }
  else if (k === 'g' || k === 'G') { if (s.lesson === 5) { clock.t = 0; set({ playing: true }); } }
  else if (k === 'd' || k === 'D') set({ drawer: !s.drawer });
  else if (k === 'i' || k === 'I') set({ inspector: !s.inspector });
  else if (k === ',' || k === '-') set({ rateIdx: Math.max(0, s.rateIdx - 1) });
  else if (k === '.' || k === '=' || k === '+') set({ rateIdx: Math.min(RATES.length - 1, s.rateIdx + 1) });
  else if (k === 'm' || k === 'M') set({ visGain: nextVisGain(s.visGain) });
  else if (k === 's' || k === 'S') set({ fullScale: !s.fullScale });
  else if (k === 'z' || k === 'Z') set({ ghostSP: !s.ghostSP });
  else if (k === 'x' || k === 'X') set({ ghostPH: !s.ghostPH });
  else if (k === 'f' || k === 'F') set({ focus: !s.focus });
  else if (k === 'b' || k === 'B') set({ board: !s.board, focusView: 'split' });
  else if (k === 'p' || k === 'P') togglePresent();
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
        {!s.menu && !s.sources && <button className={'presentbtn' + (s.present ? ' on' : '')} aria-pressed={s.present} title={t('classroom presenter mode (P)')} aria-label={t('classroom presenter mode (P)')} onClick={() => { togglePresent(); writeHash(); }}>{t('present')}</button>}
        {!s.menu && !s.sources && s.present && <>
          <button className={'presentbtn' + (s.focusView === 'tunnel' ? ' on' : '')} aria-pressed={s.focusView === 'tunnel'} title={t('focus the 3-D tunnel')} onClick={() => s.set({ focusView: s.focusView === 'tunnel' ? 'split' : 'tunnel' })}>{t('tunnel')}</button>
          <button className={'presentbtn' + (s.focusView === 'plots' ? ' on' : '')} aria-pressed={s.focusView === 'plots'} title={t('focus the plots and s-plane')} onClick={() => s.set({ focusView: s.focusView === 'plots' ? 'split' : 'plots' })}>{t('plots')}</button>
        </>}
        {!s.menu && !s.sources && <button className={'presentbtn' + (s.board && s.focusView === 'split' ? ' on' : '')} aria-pressed={s.board} title={t('state-space and modal inspector (B)')} aria-label={t('state-space and modal inspector (B)')} onClick={() => s.set({ board: !s.board, focusView: 'split' })}>{t('board')}</button>}
        {!s.menu && !s.sources && <button className={'presentbtn' + (s.vectors ? ' on' : '')} aria-pressed={s.vectors} title={t('body axes and velocity vector (V)')} aria-label={t('body axes and velocity vector (V)')} onClick={() => s.set({ vectors: !s.vectors })}>{t('vectors')}</button>}
        <button className="langbtn" title={t('language: English / فارسی (K)')} aria-label={t('language: English / فارسی (K)')} onClick={() => { s.set({ lang: s.lang === 'fa' ? 'en' : 'fa' }); writeHash(); }}>{s.lang === 'fa' ? 'EN' : 'فا'}</button>
      </div>
    </div>
  );
}

/** Lesson cards, read-outs and step text. Drawn over the 3-D view on desktop; on a phone they move to the top section. */
function Overlays({ part = 'all' }: { part?: 'all' | 'top' | 'controls' | 'brief' }) {
  const s = useUI();
  const d = s.data; if (!d) return null;
  const st = LESSONS[s.lesson].steps[s.step];
  const top = part === 'all' || part === 'top', ctl = part === 'all' || part === 'controls', brief = part === 'all' || part === 'brief';
  return (<>
      {top && (d.sandbox && !d.sandbox.ok ? null : d.lat ? <LatReadouts d={d} /> : <Readouts d={d} />)}
      {(part === 'all' || part === 'controls') && d.lat && !d.sandbox && d.lat.label === 'trim (static)' && <LatTrimCard d={d} />}
      {(part === 'all' || part === 'controls') && d.lat?.showExample1 && <Example1Card d={d} />}
      {ctl && d.ctl && <LqrCard d={d} onChange={(v) => { useUI.getState().set({ lqrS: v }); recompute(); }} />}
      {ctl && d.sandbox && <SbForm sb={s.sb} onChange={(sb) => { useUI.getState().set({ sb }); recompute(); }} />}
      {ctl && d.sandbox && <SbStatus d={d} />}
      {ctl && d.kf && (d.kf.view === 'sensors' || d.kf.view === 'filter') && <KfCard />}
      {brief && (st.predict) && <div className="card predict prose"><b>{t('Predict:')}</b> {t(st.predict)}</div>}
      {brief && st.answer && <div className="card answer prose"><b>{t('Answer:')}</b> {t(st.answer)}</div>}
      {brief && st.takeaway && <div className="card takeaway prose">{t(st.takeaway)}</div>}
      {(part === 'all' || part === 'controls') && d.trimCompare && <div className="card trimcmp">
        <table><thead><tr><th></th><th>V [m/s]</th><th>α [deg]</th><th>δe [deg]</th><th>{t('throttle [%]')}</th></tr></thead><tbody>
          {[d.trimCompare, d.point].map((p, i) => <tr key={i}><th>{i ? '0.9 V₀' : 'V₀'}</th><td>{p.trim.V.toFixed(2)}</td><td>{p.trim.alphaDeg.toFixed(1)}</td><td>{p.trim.de.toFixed(1)}</td><td>{p.trim.thr.toFixed(1)}</td></tr>)}
        </tbody></table></div>}
      {brief && s.showEq && <EquationCard />}
      {brief && s.showACard && <ACard d={d} />}
      {brief && s.inspector && <ElevatorInspector d={d} />}
      {brief && d.showController && <ControllerDiagram d={d} />}
      {brief && <div className="steptext prose"><b>{t(st.title)}.</b> {t(st.text)}</div>}
  </>);
}

/** Phone layout, top section: the lesson cards and read-outs, scrollable, never over the aircraft. */
function MobileTop() {
  useTick(15);
  const foldRef = useStageFolds();
  return <div ref={foldRef} className="mtop"><Overlays part="top" /></div>;
}

function VectorLegend({ d }: { d: NonNullable<ReturnType<typeof useUI.getState>['data']> }) {
  useTick(15);
  if (d.lat) {
    const s = latSample(d.lat.trace, clock.t);
    return <div className="vecpill" role="status" dir="ltr">α {s.alpha.toFixed(1)}° · β {s.beta.toFixed(1)}°</div>;
  }
  const s = sampleAt(d.playback, clock.t);
  return <div className="vecpill" role="status" dir="ltr">α {s.alpha.toFixed(1)}° · β 0.0°</div>;
}

function Monitor() {
  const s = useUI(); useTick(15);
  const mobile = useMobile();
  const foldRef = useStageFolds();
  const d = s.data; if (!d) return null;
  const mm = Math.floor(clock.t / 60), ss = (clock.t % 60).toFixed(2).padStart(5, '0');
  return (
    <div ref={foldRef} className={`monitor ${s.view === 'tunnel' || s.focusView === 'tunnel' ? 'full' : ''} ${s.focus ? 'dim' : ''} ${s.focusView === 'plots' ? 'plots-focus' : ''}`}>
      <SceneCanvas />
      <div className="tc">T+ {String(mm).padStart(2, '0')}:{ss} · {t(s.view === 'tunnel' ? 'ENTER TUNNEL (paused, orbit)' : (s.scene === 'free' && !d.lat && s.cam === 'side' && !s.multiAngle) ? 'FREE-FLIGHT VIEW (Earth frame)' : ({ side: 'CAM 1 · SIDE', chase: 'CAM 2 · FRONT 3/4', top: 'CAM 3 · TOP', rear: d.lat ? 'CAM 4 · REAR VIEW' : 'CAM 4 · REAR 3/4' } as const)[s.cam])}</div>
      {!d.lat && s.scene === 'tunnel' && s.smoke && <div className="smokelbl prose">{t('schematic flow, not CFD')} <span className="muted">{t('(potential-flow surrogate, lift deflection ×3)')}</span></div>}
      {d.lat && <div className="gimbal prose">{t('free-flight attitude about the CG (pitch relative to trim) · schematic, not to scale')}</div>}
      {!d.lat && s.scene === 'tunnel' && <div className="gimbal prose">{t('pitch gimbal at CG ({0} % MAC) · freestream horizontal', d.point.cond.cgPctMac.toFixed(2))}</div>}
      {!mobile && <Overlays />}
      {s.visGain > 1
        ? <div className="visbadge prose" role="note">{t('visual motion ×{0} — numbers are true', s.lang === 'fa' ? '۰۱۲۳۴۵۶۷۸۹'[s.visGain] : s.visGain)}</div>
        : <div className="visbadge one prose" role="note">{t('1:1 true scale')}</div>}
      {s.multiAngle && (() => { const i = ANGLE_CAMS.indexOf(s.cam); const seg = angleSegment(d.playback.t[d.playback.t.length - 1]); const fa = s.lang === 'fa'; const n = (v: number) => fa ? String(v).replace(/\d/g, (c) => ANGLE_FA[+c]) : String(v); return <div className="anglebadge prose" role="status">{t('ANGLE {0}/4 · {1} (0–{2} s)', n(i + 1), t(ANGLE_NAMES[Math.max(0, i)]), n(seg))}</div>; })()}
      {s.vectors && <VectorLegend d={d} />}
      {!s.rec && !(d.sandbox && !d.sandbox.ok) && <div className="debug">trim ‖ẋ‖∞ {d.point.trim.residual.toExponential(1)} (SI)</div>}
      {s.computing && <div className="computing">{t('computing (engine)…')}</div>}
    </div>
  );
}

/** Multi-angle replay: ON starts from t = 0 on camera 1 and cycles 1 → 2 → 3 → 4 → 1 every 3 s; OFF stops it. */
function toggleMultiAngle() {
  const s = useUI.getState();
  if (s.multiAngle) { s.set({ multiAngle: false, playing: false }); return; }
  clock.t = 0;
  s.set({ multiAngle: true, playing: true, cam: 'side', scene: 'tunnel', view: 'room' });
}

const ANGLE_NAMES = ['SIDE', 'FRONT 3/4', 'TOP', 'REAR 3/4'] as const;
const ANGLE_FA = ['۰', '۱', '۲', '۳', '۴'];

function Dock() {
  const s = useUI();
  const b = (label: string, key: string, title: string) => <button title={t(title)} aria-label={/^[0-9\p{S}\p{P}⏮⏭⏸▶⟲−+]+$/u.test(label) ? t(title) : undefined} onClick={() => onKey(new KeyboardEvent('keydown', { key }))}>{t(label)}</button>;
  return (
    <div className="dock">
      {b('⏮', 'ArrowLeft', 'previous step (←)')}{b(s.playing ? '⏸' : '▶', ' ', 'play / pause (Space)')}<button className={"ma" + (s.multiAngle ? " on" : "")} aria-pressed={s.multiAngle} title={t('multi-angle replay: 3 s from each camera 1 → 2 → 3 → 4, repeating (A)')} aria-label={t('multi-angle replay: 3 s from each camera 1 → 2 → 3 → 4, repeating (A)')} onClick={toggleMultiAngle}>{t('360° 3s')}</button>{b('⏭', 'ArrowRight', 'next step (→)')}{b('⟲', 'r', 'reset step (R)')}
      {b('−', ',', 'slower (,)')}<span className="rate">×{RATES[s.rateIdx]}</span>{b('+', '.', 'faster (.)')}
      {b('1', '1', 'side camera')}{b('2', '2', 'front 3/4 camera')}{b('3', '3', 'top camera')}{b('4', '4', s.data?.lat ? 'rear view' : 'rear 3/4 camera')}<button title={t('enter or leave the tunnel')} aria-label={t('enter or leave the tunnel')} onClick={() => s.set({ view: s.view === 'room' ? 'tunnel' : 'room', playing: false })}>{t(s.view === 'room' ? 'enter tunnel' : 'leave tunnel')}</button><button className={s.vectors ? 'on' : ''} aria-pressed={s.vectors} title={t('body axes and velocity vector (V)')} aria-label={t('body axes and velocity vector (V)')} onClick={() => s.set({ vectors: !s.vectors })}>{t('vectors')}</button>
      {b(s.scene === 'tunnel' ? 'free-flight' : 'tunnel', 't', 'T')}{b(s.sas ? 'SAS on' : 'SAS off', 'c', 'C')}{b('drawer', 'd', 'D')}{b(s.board ? 'board ▾' : 'board', 'b', 'state-space and modal inspector (B)')}{b('?', '?', 'shortcuts')}
      <span className="docksep" aria-hidden="true" />
      <button className="visgain" title={t('visual motion magnification ×1 / ×3 / ×5 (M) — display only, numbers stay true')} aria-label={t('visual motion magnification ×{0} (M) — display only, numbers stay true', s.visGain)} onClick={() => s.set({ visGain: nextVisGain(s.visGain) })}>{t('motion')} ×{s.lang === 'fa' ? '۱۳۵'[Math.max(0, [1, 3, 5].indexOf(s.visGain))] : s.visGain}</button>
      <button className={s.loop ? 'on' : ''} aria-pressed={s.loop} title={t('loop playback: restart from t = 0 at the end (L)')} aria-label={t('loop playback: restart from t = 0 at the end (L)')} onClick={() => s.set({ loop: !s.loop })}>{t('loop')}</button>
    </div>
  );
}

function Drawer({ force = false }: { force?: boolean }) {
  const s = useUI(); if (!s.drawer && !force) return null;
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
        {s.drawerTab === 'Camera' && <div><button onClick={() => s.set({ cam: 'side', multiAngle: false })}>{t('Side (1)')}</button> <button onClick={() => s.set({ cam: 'chase', multiAngle: false })}>{t('Front 3/4 (2)')}</button> <button onClick={() => s.set({ cam: 'top', multiAngle: false })}>{t('Top (3)')}</button> <button onClick={() => s.set({ cam: 'rear', multiAngle: false })}>{t(s.data?.lat ? 'Rear (4)' : 'Rear 3/4 (4)')}</button> <button onClick={() => s.set({ view: s.view === 'room' ? 'tunnel' : 'room' })}>{t('enter tunnel')}</button></div>}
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
  const rows = [['Space', 'play / pause'], ['→ / ←  or  [ / ]', 'next / previous step'], ['R', 'reset step'], ['P', 'classroom presenter mode'], ['B', 'state-space and modal inspector'], ['E / Shift+E', 'equation / A-card'], ['V', 'body axes and velocity vector'], ['T', 'tunnel ↔ free-flight'], ['1 / 2', 'side / chase camera'], ['3 / 4', 'top / rear view (lateral lessons)'], ['C', 'SAS on/off'], ['G', 'replay gust (lesson 6)'], ['D', 'drawer'], ['I', 'elevator inspector'], [', / .', 'slower / faster'], ['S', 'full-scale time'], ['Z / X', 'SP / PH ghost'], ['M', 'visual motion ×1 / ×3 / ×5'], ['A', 'multi-angle 3 s replay'], ['L', 'loop playback on/off'], ['K', 'language EN / FA'], ['?', 'keyboard shortcuts'], ['Esc', 'leave tunnel / close']];
  return <div className="card help prose" role="dialog" aria-label={t('keyboard shortcuts')}><div className="panel-h">{t('keyboard shortcuts')}</div><table><tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{t(v)}</td></tr>)}</tbody></table></div>;
}


/** Phone layout: one transport row directly under the 3-D view. Primary controls stay visible; "⋯" reveals the rest. */
function MobileTransport() {
  const s = useUI();
  const key = (k: string) => onKey(new KeyboardEvent('keydown', { key: k }));
  const lat = !!s.data?.lat;
  return (
    <div className="mtransport">
      <div className="mrow" role="toolbar" aria-label={t('playback')}>
        <button className="step" title={t('previous step (←)')} aria-label={t('previous step (←)')} onClick={() => key('ArrowLeft')}>⏮</button>
        <button className="play" title={t('play / pause (Space)')} aria-label={t('play / pause (Space)')} onClick={() => key(' ')}>{s.playing && !s.multiAngle ? '⏸' : '▶'}</button>
        <button className={'ma' + (s.multiAngle ? ' on' : '')} aria-pressed={s.multiAngle} title={t('multi-angle replay: 3 s from each camera 1 → 2 → 3 → 4, repeating (A)')} aria-label={t('multi-angle replay: 3 s from each camera 1 → 2 → 3 → 4, repeating (A)')} onClick={toggleMultiAngle}>{t('360° 3s')}</button>
        <button title={t('reset step (R)')} aria-label={t('reset step (R)')} onClick={() => key('r')}>⟲</button>
        <span className="spd"><button title={t('slower (,)')} aria-label={t('slower (,)')} onClick={() => key(',')}>−</button><span className="rate">×{RATES[s.rateIdx]}</span><button title={t('faster (.)')} aria-label={t('faster (.)')} onClick={() => key('.')}>+</button></span>
        <button className="visgain" title={t('visual motion magnification ×1 / ×3 / ×5 (M) — display only, numbers stay true')} aria-label={t('visual motion magnification ×{0} (M) — display only, numbers stay true', s.visGain)} onClick={() => s.set({ visGain: nextVisGain(s.visGain) })}>×{s.lang === 'fa' ? '۱۳۵'[Math.max(0, [1, 3, 5].indexOf(s.visGain))] : s.visGain}</button>
        <button className={'more' + (s.mMore ? ' on' : '')} aria-expanded={s.mMore} title={t('more controls')} aria-label={t('more controls')} onClick={() => s.set({ mMore: !s.mMore })}>⋯</button>
      </div>
      {s.mMore && <div className="mrow msecondary" role="toolbar" aria-label={t('more controls')}>
        <button className="step" title={t('next step (→)')} aria-label={t('next step (→)')} onClick={() => key('ArrowRight')}>⏭</button>
        {(['1', '2', '3', '4'] as const).map((k) => <button key={k} className={ANGLE_CAMS[+k - 1] === s.cam && !s.multiAngle ? 'on' : ''} aria-pressed={ANGLE_CAMS[+k - 1] === s.cam} title={t(({ '1': 'side camera', '2': 'front 3/4 camera', '3': 'top camera', '4': lat ? 'rear view' : 'rear 3/4 camera' } as const)[k])} aria-label={t(({ '1': 'side camera', '2': 'front 3/4 camera', '3': 'top camera', '4': lat ? 'rear view' : 'rear 3/4 camera' } as const)[k])} onClick={() => key(k)}>{k}</button>)}
        <button onClick={() => s.set({ view: s.view === 'room' ? 'tunnel' : 'room', playing: false })}>{t(s.view === 'room' ? 'enter tunnel' : 'leave tunnel')}</button>
        <button className={s.vectors ? 'on' : ''} aria-pressed={s.vectors} onClick={() => s.set({ vectors: !s.vectors })}>{t('vectors')}</button>
        {!lat && <button onClick={() => key('t')}>{t(s.scene === 'tunnel' ? 'free-flight' : 'tunnel')}</button>}
        <button className={s.sas ? 'on' : ''} aria-pressed={s.sas} onClick={() => key('c')}>{t(s.sas ? 'SAS on' : 'SAS off')}</button>
        <button className={s.loop ? 'on' : ''} aria-pressed={s.loop} onClick={() => s.set({ loop: !s.loop })}>{t('loop')}</button>
        <button title={t('shortcuts')} aria-label={t('shortcuts')} onClick={() => key('?')}>?</button>
      </div>}
    </div>
  );
}

const M_TABS = [['splane', 's-plane'], ['plots', 'plots'], ['controls', 'controls'], ['brief', 'brief']] as const;

/** Phone layout, bottom section: tab bar + one scrollable tab body that uses the whole width and height. */
function MobileBottom() {
  const s = useUI();
  const d = s.data; if (!d) return null;
  const tab = s.mTab;
  const hasS = !d.kf;
  const tabs = M_TABS.filter(([id]) => hasS || id !== 'splane');
  const active = !hasS && tab === 'splane' ? 'plots' : tab;
  return (
    <div className="mbottom">
      <div className="mtabs" role="tablist" aria-label={t('panels')}>
        {tabs.map(([id, label]) => <button key={id} role="tab" id={'mtab-' + id} aria-selected={active === id} aria-controls="mtabpanel" className={active === id ? 'on' : ''} onClick={() => s.set({ mTab: id })}>{t(label)}</button>)}
      </div>
      <div className="mtabbody" role="tabpanel" id="mtabpanel" aria-labelledby={'mtab-' + active}>
        {active === 'splane' && <RightPanels part="splane" />}
        {active === 'plots' && <RightPanels part="plots" />}
        {s.board && s.data && <BoardInspector d={s.data} />}
        {active === 'controls' && <div className="mcontrols"><Overlays part="controls" /><Drawer force /></div>}
        {active === 'brief' && <div className="mbrief"><Overlays part="brief" /><BriefContent /></div>}
      </div>
    </div>
  );
}

function RightPanels({ part = 'all' }: { part?: 'all' | 'splane' | 'plots' }) {
  const s = useUI(); if (!s.data) return null;
  const d = s.data!;
  const w = s.present && s.focusView === 'plots' ? 1760 : s.present ? 700 : 640;
  const compact = s.present;
  const spH = compact && s.focusView === 'plots' ? 250 : compact ? 300 : 330;
  const sp = d.sandbox ? null : d.kf ? null : d.ctl ? <CtlSPlane d={d} w={w} h={spH} /> : d.lat ? <><LatSPlane d={d} w={w} h={spH} /><LatEigBars d={d} w={w} /></> : <><SPlane d={d} w={w} h={spH} /><EigBars d={d} w={w} /></>;
  const pl = d.sandbox ? <SbPanel d={d} w={w} /> : d.kf ? <KfPanel d={d} w={w} /> : d.lat ? <LatPlots d={d} w={w} compact={compact} /> : <TimePlots d={d} w={w} compact={compact} />;
  return <div className={`right ${s.focus ? 'focus' : ''} ${s.focusView === 'plots' ? 'spot' : ''}`}>{part === 'all' ? <>{sp}{pl}</> : part === 'splane' ? (d.sandbox ? <SbPanel d={d} polesOnly /> : sp) : (d.sandbox ? <SbPanel d={d} plotsOnly /> : pl)}</div>;
}

export function App() {
  const scale = useStageScale();
  const s = useUI();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadLab().then(() => { setReady(true); useUI.getState().set({ present: presentFromUrl() }); if (readHash() && !useUI.getState().sources) recompute(); else if (presentFromUrl()) useUI.getState().set({ present: true, board: true }); });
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
      <div className={`stage lang-${s.lang}${mobile ? ' mobile' : ''}${mobile && lessonOn ? ' mlesson' : ''}${s.present ? ' present' : ''}${s.present ? ' focus-' + s.focusView : ''}`} style={mobile ? undefined : { transform: `scale(${scale})` }}>
        <TopBar />
        {!ready && <div className="computing">{t('loading NASA tables…')}</div>}
        {ready && s.sources && <Sources onClose={() => s.set({ sources: false, menu: !s.data })} />}
        {ready && !s.sources && s.menu && <Menu />}
        {lessonOn && mobile && <MobileTop />}
        {ready && !s.sources && !s.menu && s.data && <>
          <Monitor />
          {mobile ? <><MobileTransport /><MobileBottom /></> : <>{s.view === 'room' && s.focusView !== 'tunnel' && <RightPanels />}<Drawer /><CompareBar /><Dock /></>}
          {s.board && s.data && s.focusView === 'split' && <BoardInspector d={s.data} />}
          <InstructorNotes />
          {s.help && <Help />}
        </>}
      </div>
      {ready && !s.sources && !s.menu && s.data && !mobile && !s.present && <BriefPanel key={s.lesson} />}
    </div>
  );
}
