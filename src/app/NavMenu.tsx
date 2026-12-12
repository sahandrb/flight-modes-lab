import { useEffect, useRef, useState } from 'react';
import { useUI } from './store';
import { LESSONS } from './lessons';
import { t } from './i18n';

/** Compact always-visible navigation: all lessons, the sandbox and Model & Sources, one click each (hash routing). */
export function NavMenu({ go }: { go: (lesson: number, step: number) => void }) {
  const s = useUI();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); (ref.current?.querySelector('button') as HTMLElement | null)?.focus(); } };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  const lang = s.lang === 'fa' ? '?lang=fa' : '';
  const pick = (f: () => void) => { f(); setOpen(false); };
  return (
    <div className="navmenu" ref={ref}>
      <button className="navbtn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{t('Lessons')} ▾</button>
      {open && (
        <div className="navlist" role="menu">
          {LESSONS.map((L, i) => (
            <button key={i} role="menuitem" className={!s.menu && !s.sources && i === s.lesson ? 'cur' : ''} onClick={() => pick(() => go(i, 0))}>
              <span className="nn">{L.n}</span><span className="prose">{t(L.title)}</span>
            </button>
          ))}
          <div className="navsep" />
          <button role="menuitem" className={s.menu ? 'cur' : ''} onClick={() => pick(() => { s.set({ menu: true, sources: false }); location.hash = s.lang === 'fa' ? '#/?lang=fa' : ''; })}>
            <span className="nn">≡</span><span className="prose">{t('Lesson overview')}</span>
          </button>
          <button role="menuitem" className={s.sources ? 'cur' : ''} onClick={() => pick(() => { location.hash = '#/sources' + lang; s.set({ sources: true, menu: false }); })}>
            <span className="nn">§</span><span className="prose">{t('Model & Sources')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
