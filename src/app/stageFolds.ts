import { useEffect, useRef } from 'react';
import { isMobileWidth } from './useMobile';

/**
 * Gives every text panel inside the 3-D stage a small minimise/expand toggle.
 * Implemented on the stage container so the panel components stay unchanged. State is kept per panel kind in
 * localStorage ('fml.fold.<kind>'); with no stored choice, narrow screens (< 1000 px) start collapsed.
 */
const KINDS: [string, string][] = [
  ['readouts', 'readouts'], ['kfc', 'sensor'], ['lqr', 'lqr'], ['latTrim', 'latTrim'], ['ex1', 'ex1'],
  ['sbstatus', 'sbstatus'], ['predict', 'predict'], ['answer', 'answer'], ['takeaway', 'takeaway'],
  ['trimcmp', 'trimcmp'], ['eq', 'eq'], ['acard', 'acard'], ['inspector', 'inspector'], ['ctl', 'ctlDiagram'],
];
const KEY = 'fml.fold.';

function stored(kind: string): boolean | null {
  try { const v = localStorage.getItem(KEY + kind); return v === null ? null : v === '1'; } catch { return null; }
}
// phones in the stacked layout (≤ 768 px) show the cards open in their own top section, so only the scaled stage folds them
function narrow() { return window.innerWidth < 1000 && !isMobileWidth(); }

function decorate(root: HTMLElement) {
  for (const [cls, kind] of KINDS) {
    root.querySelectorAll<HTMLElement>(':scope > .' + cls).forEach((el) => {
      let btn = el.querySelector<HTMLButtonElement>(':scope > .foldbtn');
      if (!btn) {
        btn = document.createElement('button');
        btn.className = 'foldbtn';
        btn.type = 'button';
        el.prepend(btn);
        el.classList.add('foldable');
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const now = !el.classList.contains('folded');
          try { localStorage.setItem(KEY + kind, now ? '1' : '0'); } catch { /* storage unavailable */ }
          root.querySelectorAll<HTMLElement>(':scope > .' + cls).forEach((x) => apply(x, kind));
        });
      }
      apply(el, kind);
    });
  }
}
function apply(el: HTMLElement, kind: string) {
  const f = stored(kind) ?? narrow();
  el.classList.toggle('folded', f);
  const btn = el.querySelector<HTMLButtonElement>(':scope > .foldbtn');
  if (!btn) return;
  const fa = document.documentElement.lang === 'fa' || !!el.closest('.lang-fa');
  btn.textContent = f ? '+' : '−';
  const label = f ? (fa ? 'باز کردن پنل' : 'Expand panel') : (fa ? 'کوچک کردن پنل' : 'Minimise panel');
  btn.title = label; btn.setAttribute('aria-label', label); btn.setAttribute('aria-expanded', String(!f));
}

export function useStageFolds() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current; if (!root) return;
    let queued = false;
    const run = () => { queued = false; decorate(root); };
    const obs = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } });
    obs.observe(root, { childList: true, subtree: true });
    const onResize = () => run();
    window.addEventListener('resize', onResize);
    run();
    return () => { obs.disconnect(); window.removeEventListener('resize', onResize); };
  }, []);
  return ref;
}
