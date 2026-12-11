# PROGRESS — Flight Modes Lab (build of 11–12 Dec 2026)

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

| Phase 2 / chunk 1: elevator sign | DONE | `tools/check_elevator_sign.mjs`: +δe moves the trailing edge down on both hinges; also checked in an exaggerated (+25°) chase render (reverted) |
| Phase 2 / chunk 1: s-plane labels | DONE | labels flip inside near the right edge; closed-loop labels below markers |
| Phase 2 / chunk 1: lateral engine | DONE | aileron/rudder/rotary-balance aero as wired in the .slx; full trim (β=0, φ free); lateral model (β,p,r,φ); DR/roll/spiral; full 6-DOF lateral sim; tests vs Python |
| Phase 2 / chunk 1: lateral validation | DONE (unvalidated vs MATLAB) | `validation/COMPARISON_LAT.md`: NASA Example-1 (example_plots.pdf p.1, read by eye) — all 16 compared quantities within reading tolerance |
| Phase 2 / chunk 1: lateral lessons | DONE | lessons 7–8, rear/top views, screenshots 09–14 |
| Phase 2 / chunk 2: full trim for longitudinal lessons | DONE | `Lab.point` uses `trimFull`; lateral residual −0.574 rad/s² → 1e-14; COMPARISON.md §D |
| Phase 2 / chunk 2: LQR | DONE (unvalidated vs MATLAB) | `src/core/ctl.ts` CARE; lessons 9 (longitudinal, sliders, SAS comparison, cost J) and 10 (lateral); gains match scipy to ~1e-8 (COMPARISON_CTL.md §A) |
| Phase 2 / chunk 2: Kalman filter | DONE (unvalidated vs MATLAB) | `src/core/kf.ts`; NASA NoiseParams_T2.m sensor σ; lesson 11 (5 steps); steady-state σ vs scipy DARE ~1e-9; MC NEES 5.90 (TS) / 6.03 (Python) vs 6 |
| Phase 2 / chunk 3: actuator limits | DONE | NASA servo masks (5 Hz, 300 °/s, aileron ±20°, rudder ±30°), elevator ±30° (decision; NASA servo +20/−30 flagged); saturation shading on plots |
| Phase 2 / chunk 3: layout fixes | DONE | L10 weights card top-left (rear view clear), L11 unmodelled-bias step plots estimate−truth ±2σ, sensor card only on steps 1–2, legend spacing |
| Phase 2 / chunk 3: sandbox | DONE (unvalidated vs MATLAB) | `src/app/sandbox.ts`, `sbWidgets.tsx`; URL state; guard rails; `tests/sandbox.test.ts` (round-trip, refusal); screenshots 20–22 |
| Phase 2 / chunk 4: bilingual UI | DONE | English default + Persian (`lang=fa`, `K` / top-bar button); RTL prose, LTR math/plots; Vazirmatn (OFL) bundled; `tests/i18n.test.ts` completeness; screenshot 23 |
| Phase 2 / chunk 4: e2e smoke tests | DONE | `tests-e2e/smoke.mjs` (`pnpm test:e2e`): 12 lessons step through, sandbox refusal, language toggle, no console errors — passes locally |
| Phase 2 / chunk 4: CI + Pages deploy | DONE (not run) | `.github/workflows/ci.yml`, `deploy.yml` (base `/flight-modes-lab/`); never executed because nothing has been pushed |
| Push to `develop` | NOT DONE | no git credentials on the build box; the GitHub connector has no file-push tool |

## Deviations from the spec
- No Web Worker (engine runs on the main thread; each step computes in well under a second).
- Custom SVG plots instead of uPlot.
- Smoke-line lift deflection exaggerated ×3 (labelled on screen).
- Free-flight view: vertical axis auto-scaled to the run (labelled), horizontal compressed 1:60, aircraft not to scale.
- Engine lag not modelled (see README).

## TODO
- MATLAB golden run (NASA trimgtm/linmodel at 45 m/s and 33.5 m/s) and comparison — **validation pending**.
- Web Worker. Run the e2e smoke test in CI (needs a Playwright browser install step). First real Pages deploy after a push to `main` (Pages source = GitHub Actions). (Second aircraft removed from the roadmap — GTM only.)
- Persian: independent review of the technical translations; translate plot titles/legends if wanted.
- Lateral: washout yaw damper (classic r-feedback) lesson; lateral modal decomposition/ghosts; trace the linmodel aileron sign; MATLAB `example1.m` run to replace by-eye readings.
- Decide licence/attribution for `public/models/gtm_t2.glb` (own build, flagged for review).
- KF: EKF on the nonlinear model; baro-altitude / inertial velocity aiding to separate α and gust; accelerometer placement (NASA sensor position) instead of CG.
- Sandbox: sweep/trim-map view; climb/turn trims (γ, turn rate); sensor noise and KF in the loop.
