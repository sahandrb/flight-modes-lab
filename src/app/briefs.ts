// MIT — per-lesson "Lesson brief" content (English + Persian). Filled in lesson by lesson; a lesson without an entry
// falls back to an automatic summary built from its promise and steps (see BriefPanel.tsx).
// Inline math: wrap KaTeX in single dollar signs ($...$); each entry of eq is a display equation.
export interface BriefSection { h: string; p?: string[]; ul?: string[]; eq?: string[] }
export interface BriefText { sections: BriefSection[] }
export const BRIEFS: Record<number, { en: BriefText; fa: BriefText }> = {};
