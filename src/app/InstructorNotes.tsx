// MIT — toggleable instructor speaking-notes drawer for live lectures.
import { useState } from 'react';
import { t } from './i18n';
import { useUI } from './store';
import { LESSONS } from './lessons';
import { INSTRUCTOR_NOTES } from './instructorNotes';

export function InstructorNotes() {
  const s = useUI();
  const [openA, setOpenA] = useState<Record<number, boolean>>({});
  if (!s.notes) return null;
  const L = LESSONS[s.lesson];
  const pack = INSTRUCTOR_NOTES[L.n]?.[s.lang] ?? INSTRUCTOR_NOTES[L.n]?.en;
  if (!pack) return null;
  return (
    <aside className={`notes prose ${s.lang === 'fa' ? 'fa' : ''}`} role="complementary" aria-label={t('Instructor notes')}>
      <div className="notes-h">
        <b>{t('Instructor notes')}</b>
        <span className="muted"> · {t(L.title)}</span>
        <button type="button" onClick={() => s.set({ notes: false })} aria-label={t('close')}>{t('close')}</button>
      </div>
      <h3>{t('Talking points')}</h3>
      <ul>{pack.talk.map((x) => <li key={x}>{x}</li>)}</ul>
      <h3>{t('Ask the class before Play')}</h3>
      {pack.ask.map((item, i) => (
        <div key={i} className="notes-q">
          <div>{item.q}</div>
          {openA[i] ? <div className="notes-a"><b>{t('Answer:')}</b> {item.a}</div>
            : <button type="button" onClick={() => setOpenA({ ...openA, [i]: true })}>{t('reveal answer')}</button>}
        </div>
      ))}
      <h3>{t('Takeaways')}</h3>
      <ul>{pack.takeaway.map((x) => <li key={x}>{x}</li>)}</ul>
      <h3>{t('Common misconceptions')}</h3>
      <ul>{pack.miss.map((x) => <li key={x}>{x}</li>)}</ul>
    </aside>
  );
}
