// MIT — large per-lesson intro panel ("Lesson brief") that can be minimised to a small button and reopened.
import { useEffect, useState } from 'react';
import { useUI } from './store';
import { LESSONS } from './lessons';
import { t } from './i18n';
import { Tex } from './widgets';
import { BRIEFS, type BriefSection } from './briefs';

const KEY = 'fml.brief.';
const AUTHOR = { en: 'Sahand Ranjbaripour', fa: 'سهند رنجبری‌پور' };
function readOpen(n: number): boolean { try { return localStorage.getItem(KEY + n) !== '0'; } catch { return true; } }

function Rich({ s }: { s: string }) {
  return <>{s.split('$').map((part, i) => i % 2 ? <span key={i} className="ltr" dir="ltr"><Tex src={part} /></span> : <span key={i}>{part}</span>)}</>;
}

/** Brief sections of a lesson, rendered inline (phone "Brief / Info" tab) instead of the modal panel. */
export function BriefContent() {
  const lang = useUI((s) => s.lang);
  const lesson = useUI((s) => s.lesson);
  const L = LESSONS[lesson];
  const custom = BRIEFS[L.n]?.[lang];
  const sections: BriefSection[] = custom?.sections ?? [
    { h: t('What this lesson shows'), p: [t(L.promise)] },
    { h: t('Steps'), ul: L.steps.map((st) => t(st.title) + (st.text ? ' — ' + t(st.text) : '')) },
  ];
  return (
    <div className={'briefinline prose' + (lang === 'fa' ? ' fa' : '')}>
      <h2>{t(L.title)}</h2>
      {sections.map((sec, i) => (
        <section key={i}>
          <h3>{sec.h}</h3>
          {sec.p?.map((p, j) => <p key={j}><Rich s={p} /></p>)}
          {sec.eq?.map((e, j) => <div key={j} className="brief-eq" dir="ltr"><Tex src={e} block /></div>)}
          {sec.ul && <ul>{sec.ul.map((u, j) => <li key={j}><Rich s={u} /></li>)}</ul>}
        </section>
      ))}
    </div>
  );
}

export function BriefPanel() {
  const lang = useUI((s) => s.lang);
  const lesson = useUI((s) => s.lesson);
  const L = LESSONS[lesson];
  const [open, setOpen] = useState(() => readOpen(L.n));
  const save = (v: boolean) => { setOpen(v); try { localStorage.setItem(KEY + L.n, v ? '1' : '0'); } catch { /* storage unavailable */ } };
  useEffect(() => {
    if (!open) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); save(false); } };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, L.n]);
  const custom = BRIEFS[L.n]?.[lang];
  const sections: BriefSection[] = custom?.sections ?? [
    { h: t('What this lesson shows'), p: [t(L.promise)] },
    { h: t('Steps'), ul: L.steps.map((st) => t(st.title) + (st.text ? ' — ' + t(st.text) : '')) },
  ];
  const fa = lang === 'fa';
  const label = t('Lesson brief');
  if (!open) return <button className="briefbtn" aria-label={label} title={label + ' (' + t('reopen') + ')'} onClick={() => save(true)}>{label}</button>;
  return (
    <div className={'brief ' + (fa ? 'fa' : '')} role="dialog" aria-label={label} dir={fa ? 'rtl' : 'ltr'}>
      <div className="brief-head">
        <div><span className="brief-n">{t('Lesson {0}/{1}', L.n, LESSONS.length)}</span><h2>{t(L.title)}</h2></div>
        <button className="brief-min" onClick={() => save(false)} aria-label={t('Minimise')} title={t('Minimise') + ' (Esc)'}>{t('Minimise')} ▾</button>
      </div>
      <div className="brief-body">
        {sections.map((sec, i) => (
          <section key={i}>
            <h3>{sec.h}</h3>
            {sec.p?.map((p, j) => <p key={j}><Rich s={p} /></p>)}
            {sec.eq?.map((e, j) => <div key={j} className="brief-eq" dir="ltr"><Tex src={e} block /></div>)}
            {sec.ul && <ul>{sec.ul.map((u, j) => <li key={j}><Rich s={u} /></li>)}</ul>}
          </section>
        ))}
      </div>
      <div className="brief-foot">
        <span>Flight Modes Lab · {t('by')} <a className="byline" href="https://github.com/sahandrb" target="_blank" rel="noreferrer">{fa ? AUTHOR.fa : AUTHOR.en}</a></span>
        <span className="muted">{t('Esc minimises · reopen with “Lesson brief”')}</span>
      </div>
    </div>
  );
}
