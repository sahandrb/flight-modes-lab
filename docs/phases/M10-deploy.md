# M10 — Polish, Model & Sources page, release

> **Status:** 🟡 partly built — docs and Sources page done, public release not done · **Estimate:** ~0.75 weeks part-time · **Runs on:** laptop (Cursor) + GitHub · **Depends on:** M9

[← all phases](README.md) · [project README](../../README.md)

## Goal

A public, no-install link on GitHub Pages with a Model & Sources page, a complete validation report, correct licence notices, and release `v0.1.0`.

## Why it matters

The deliverable a professor actually opens.

## Method

- GitHub Actions → GitHub Pages static deploy.
- Model & Sources page generated from `golden/` (validation table is generated, not typed).
- Licence audit script, Lighthouse scores recorded.

## Deliverables

- Live site, `v0.1.0` tag, validation report, Model & Sources page with NOSA notice and no-endorsement statement

## Definition of done

- [ ] `pnpm check`, `audit:licences`, `validate:report` pass
- [ ] site loads in fresh Chrome/Edge on Windows
- [ ] three lesson deep links verified from another device

## Risks and how they are handled

- Publishing is externally visible → done only with the author's explicit approval.


## As built (December 2026)

> The sections above are the original plan; this section is the current status.

- Done: README, Model & Sources page (renders `validation/COMPARISON.md` and the NASA notice), eight headless screenshots, `pnpm build`.
- **Not done:** hosted demo (GitHub Pages), release tag, validation CI badge, end-to-end (Playwright) tests, LaTeX report.

---
<sub>Source: the Flight Modes Lab build kit (milestone prompt M10). Numbers marked TBD in the kit are settled by MATLAB output or a cited check, never by guessing.</sub>
