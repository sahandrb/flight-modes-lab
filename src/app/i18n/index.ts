// MIT — Minimal i18n: English is the source language (dictionary keys are the English strings), Persian (fa) is a
// translation table. Missing keys fall back to English. Math/symbol runs inside Persian text are wrapped in Unicode
// isolates (U+2066 LRI … U+2069 PDI) so they keep left-to-right order inside right-to-left prose.
import { useUI } from '../store';
import { FA_LESSONS } from './faLessons';
import { FA_UI, FA_MSG } from './faUi';

export type Lang = 'en' | 'fa';
const FA: Record<string, string> = { ...FA_LESSONS, ...FA_UI };

/** translate s into lang (default: the current UI language); {0}, {1}… are replaced by args */
export function tr(s: string, lang: Lang, ...args: (string | number)[]): string {
  let out = lang === 'fa' ? FA[s] ?? s : s;
  if (args.length) out = out.replace(/\{(\d+)\}/g, (_, i) => String(args[+i] ?? ''));
  return out;
}
export function t(s: string, ...args: (string | number)[]): string { return tr(s, useUI.getState().lang, ...args); }
export function hasFa(s: string) { return s in FA; }

/** time-history header label in the UI language; sandbox labels join "nonlinear 6-DOF" and a controller note with " · " */
export function tLabel(s: string): string {
  const lang = useUI.getState().lang;
  if (lang !== 'fa' || s in FA) return tr(s, lang);
  const i = s.indexOf(' · ');
  return i > 0 ? tr(s.slice(0, i), lang) + ' · ' + tr(s.slice(i + 3), lang) : s;
}

/** sandbox guard-rail messages carry numbers; translate by pattern (captures keep their LTR isolation) */
export function trMsg(s: string, lang: Lang = useUI.getState().lang): string {
  if (lang !== 'fa') return s;
  for (const [re, fa] of FA_MSG) { const m = s.match(re); if (m) return fa.replace(/\$(\d)/g, (_, i) => '\u2066' + m[+i] + '\u2069'); }
  return s;
}
export function msgTranslatable(s: string) { return FA_MSG.some(([re]) => re.test(s)); }
