// Persian (fa) translation completeness: every lesson string and every UI string passed to the translator has an
// fa entry; sandbox guard-rail messages are matched by a translation pattern.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { gtm } from './load';
import { Lab } from '../src/core/lab';
import { LESSONS } from '../src/app/lessons';
import { sandboxCompute, SB_DEFAULT } from '../src/app/sandbox';
import { tr, hasFa, trMsg, msgTranslatable } from '../src/app/i18n';

function lessonStrings() {
  const out: string[] = [];
  for (const L of LESSONS) {
    out.push(L.title, L.promise, L.minutes);
    for (const s of L.steps) for (const f of ['title', 'text', 'predict', 'answer', 'takeaway'] as const) if (s[f]) out.push(s[f] as string);
  }
  return [...new Set(out)];
}

describe('i18n (fa)', () => {
  it('every lesson string has a Persian translation, and the generator source is in sync', () => {
    const ls = lessonStrings();
    const missing = ls.filter((s) => !hasFa(s));
    expect(missing).toEqual([]);
    const dumped: string[] = JSON.parse(readFileSync('tools/i18n/lesson_strings.json', 'utf8'));
    expect(new Set(dumped)).toEqual(new Set(ls));
    expect(tr('Trim and state-space', 'fa')).not.toBe('Trim and state-space');
    expect(tr('Trim and state-space', 'en')).toBe('Trim and state-space');
    expect(tr('no such key', 'fa')).toBe('no such key'); // English fallback
  });
  it('every UI string literal given to the translator has a Persian entry', () => {
    const keys = new Set<string>();
    for (const f of readdirSync('src/app').filter((f) => f.endsWith('.tsx'))) {
      const src = readFileSync(`src/app/${f}`, 'utf8');
      for (const m of src.matchAll(/\b(?:t|tl)\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1]);
      for (const m of src.matchAll(/\b(?:t|tl)\([\w.!]+(?: === '[^']*')? \? '([^']*)' : '([^']*)'\)/g)) { keys.add(m[1]); keys.add(m[2]); }
      if (f === 'App.tsx') {
        for (const m of src.matchAll(/\bb\('[^']*', '[^']*', '([^']*)'\)/g)) keys.add(m[1]); // dock titles
        for (const m of src.matchAll(/\bb\('([a-zA-Z][^']*)', /g)) keys.add(m[1]); // dock word labels
        for (const m of src.matchAll(/\['[^']+', '([^']+)'\][,\]]/g)) keys.add(m[1]); // help rows
        for (const m of src.matchAll(/(?:smoke|axes|fullScale|ghostSP|ghostPH|rec|rear|top|side|chase): '([^']+)'/g)) keys.add(m[1]);
        for (const m of src.matchAll(/'((?:ENTER TUNNEL|FREE-FLIGHT VIEW|TUNNEL CAM)[^']*)'/g)) keys.add(m[1]);
        for (const k of ['Scenario', 'Controller', 'Disturbance', 'Camera', 'Display', 'enter tunnel', 'leave tunnel', 'free-flight', 'tunnel', 'SAS on', 'SAS off']) keys.add(k);
      }
    }
    for (const k of ['V (TAS)', 'altitude', 'CG', 'amplitude', 'duration', 'width', 'run time', 'open loop', 'open loop (SAS not designable)', 'pitch SAS (Ackermann, ζ_SP 0.7, lesson 5); lateral open loop', 'LQR, Bryson weights of lessons 9–10 (lon + lat)']) keys.add(k);
    const missing = [...keys].filter((k) => k.length > 1 && !hasFa(k)); // single letters are key names (V, T, C, D)
    expect(missing).toEqual([]);
    expect(keys.size).toBeGreaterThan(100);
  });
  it('sandbox guard-rail messages are all translated', () => {
    const lab = new Lab((cg) => gtm(cg));
    const msgs = new Set<string>();
    for (const p of [{ V: 20 }, { V: 24 }, { V: 28 }, { V: 80 }, { hFt: 5000, cg: 33 }, { input: 'de' as const, kind: 'step' as const, amp: 40 }]) {
      const r = sandboxCompute(lab, { ...SB_DEFAULT, ...p, T: 10 }).sandbox!;
      [...r.errors, ...r.warnings].forEach((m) => msgs.add(m));
    }
    expect(msgs.size).toBeGreaterThan(3);
    for (const m of msgs) { expect(msgTranslatable(m), m).toBe(true); expect(trMsg(m, 'fa')).not.toBe(m); }
  });
});
