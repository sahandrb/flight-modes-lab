// MIT — snapshot / compare strip and homework export buttons.
import { t } from './i18n';
import { useUI } from './store';
import { LESSONS } from './lessons';
import { captureSnapshot, snapshotDelta } from './snapshot';
import { downloadText, exportSvgFrom, runCsv } from './exportRun';
import { fmt } from './widgets';

export function CompareBar() {
  const s = useUI();
  const d = s.data; if (!d) return null;
  const take = () => {
    const L = LESSONS[s.lesson];
    s.set({ snapshot: captureSnapshot(d, `${L.n}.${s.step + 1} ${d.playback.label}`) });
  };
  const delta = s.snapshot ? snapshotDelta(captureSnapshot(d, 'now'), s.snapshot) : null;
  return (
    <div className="comparebar">
      <button type="button" className={s.snapshot ? 'on' : ''} onClick={take}>{t('snapshot')}</button>
      <button type="button" onClick={() => s.set({ snapshot: null })} disabled={!s.snapshot}>{t('clear snapshot')}</button>
      <button type="button" onClick={() => downloadText(`fml-lesson-${LESSONS[s.lesson].n}.csv`, runCsv(d, s.sas), 'text/csv')}>{t('export CSV')}</button>
      <button type="button" onClick={() => exportSvgFrom('svg.splane', 'fml-splane.svg')}>{t('export s-plane SVG')}</button>
      <button type="button" onClick={() => exportSvgFrom('.right svg.plot', 'fml-time-history.svg')}>{t('export plot SVG')}</button>
      <button type="button" className={s.notes ? 'on' : ''} aria-pressed={s.notes} onClick={() => s.set({ notes: !s.notes })}>{t('Instructor notes')}</button>
      {delta && <span className="delta prose" dir="ltr">
        {delta.rows.map((r) => <span key={r.name}>{r.name} Δζ {fmt(r.dZeta, 3)} · Δωn {fmt(r.dWn, 3)} </span>)}
        {delta.peaks.map((p) => <span key={p.name}>Δpeak {p.name} {fmt(p.dPeak, 3)} </span>)}
      </span>}
    </div>
  );
}
