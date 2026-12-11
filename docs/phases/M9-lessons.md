# M9 — The six lessons

> **Status:** ✅ built (unvalidated against MATLAB/Simulink) · **Estimate:** ~1.25 weeks part-time · **Runs on:** laptop (Cursor) · **Depends on:** M8

[← all phases](README.md) · [project README](../../README.md)

## Goal

Six declarative lessons (2–3 min each), each with a Predict card, scripted steps advanced with →, and a one-line takeaway. Every number comes from the engine.

## Why it matters

This is the product: short, honest, visual lessons that a professor can open from a link and a viewer can follow on YouTube.

## Method

- Lessons are data (step lists + scenario presets), not code paths.
- Assertion tests encode the physics claims (purity, sum of modes, α < 8°, δe limits).

## Key equations

Example lesson assertions:

$$
\big\|x - (x_\text{SP} + x_\text{PH})\big\|_\infty < 10^{-9},\qquad
\max|\Delta\alpha|_\text{pure PH} < 0.1\,\max|\Delta\theta|
$$

## Deliverables

- `app/lessons/L1_trim.ts … L6_gust.ts`, `LessonRunner.tsx`

## Definition of done

- [ ] all six lessons run end-to-end keyboard-only in 2–3 min each
- [ ] all lesson assertion tests pass
- [ ] a dry-run recording reviewed

## Risks and how they are handled

- A physics claim in a lesson turns out false for the GTM → the lesson text changes, never the numbers.


## As built (December 2026)

> The sections above are the original plan; this section is the current status.

- All six lessons are computed live from the engine; acceptance tests in `tests/lessons.test.ts`. App screenshots in `docs/screenshots/`.

---
<sub>Source: the Flight Modes Lab build kit (milestone prompt M9). Numbers marked TBD in the kit are settled by MATLAB output or a cited check, never by guessing.</sub>
