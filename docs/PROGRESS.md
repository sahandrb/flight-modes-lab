# PROGRESS — Flight Modes Lab (overnight build, 11–12 Dec 2026)

Status legend: DONE · PARTIAL · TODO. Nothing here has been validated against MATLAB/Simulink yet.
This file is the original overnight build log (moved from the repository root); the README and `docs/phases/` hold the current summary.

| Milestone | Status | Notes |
|---|---|---|
| M0 repo setup, licensing layout | DONE | MIT root, NOSA zone `data/gtm-nasa/`, NASA sources copied unmodified (sha256 verified) |
| M1 MATLAB audit + golden | TODO (needs MATLAB) | Replaced tonight by `validation/gtm_ref.py` (independent Python reference read off the .slx) |
| M2 data conversion | DONE | `data/gtm-nasa/tools/convert_aero.py` → 6 tables (.bin + manifest), SI params, interp fixtures; byte-reproducible |
| M3 6-DOF EOM + GTM adapter | DONE | `src/core/eom.ts`, `data/gtm-nasa/adapter/gtm.ts`; matches the independent Python reference (A₄ to 1e-5 rel) |
| M4 trim + linearise | DONE | Newton trim (residual < 1e-11), 12-state central differences, (u,w)→(V,α) |
| M5 modal, SAS, sims, scenarios | DONE | RK4 dt=1/200, modal split, Ackermann, 1−cos gust via air-relative velocity; lesson acceptance tests pass |
| M6 analysis widgets | DONE | s-plane (ζ rays, hover, zoom, closed-loop ×), eigenvector bars, SVG time plots, readouts, equation/A-card, elevator inspector, controller diagram |
| M7 3-D scene | DONE (partial checks) | tunnel with sting/gimbal at CG, nose left, schematic smoke (labelled), ghosts, free-flight view; elevator hinge sign **not visually verified** (deflections too small to see in the screenshots) |
| M8 views, drawer, dock | DONE | side/chase cameras, enter-tunnel orbit, drawer tabs, presenter dock, keyboard shortcuts, URL hash state |
| M9 six lessons | DONE | all 6 lessons computed live from the engine; acceptance tests in `tests/lessons.test.ts` |
| M10 docs, sources page, screenshots | DONE | README, Model & Sources page (renders `validation/COMPARISON.md` + NOSA notice), 8 headless screenshots in `docs/screenshots/` |
| Publish to GitHub | NOT DONE | nothing has been pushed from the build box; publishing needs the owner's approval |

## Deviations from the spec
- No Web Worker (engine runs on the main thread; each step computes in well under a second).
- Custom SVG plots instead of uPlot.
- Smoke-line lift deflection exaggerated ×3 (labelled on screen).
- Free-flight view: vertical axis auto-scaled to the run (labelled), horizontal compressed 1:60, aircraft not to scale.
- Lateral trim and engine lag not modelled (see README).

## TODO
- MATLAB golden run (NASA trimgtm/linmodel at 45 m/s and 33.5 m/s) and comparison — **validation pending**.
- Verify elevator hinge rotation sign in a large-deflection render.
- Lateral trim; Web Worker; Playwright end-to-end tests; deployment.
- Decide licence/attribution for `public/models/gtm_t2.glb` (own build, flagged for review).
