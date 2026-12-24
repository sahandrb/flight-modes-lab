# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project will adhere to [Semantic Versioning](https://semver.org/spec/v2.0.0.html) from `v0.1.0`.

## [Unreleased]

### Changed
- The app runs in free flight only. Longitudinal lessons use the Earth-frame view (pitch θ, altitude Δh, trim-altitude line, flight-path trail, velocity vector at γ). Lateral lessons stay in their free-flight view. The wind-tunnel room, sting, gimbal, smoke streamlines, and the tunnel / free-flight toggle are gone. Orbit (`view=orbit`) pauses playback so the camera can move around the aircraft.

### Added
- Toggleable 3-D body-axis triad and velocity vector (`V`) with a live α / β legend. Display only; visual-motion magnification does not change the engine.
- Classroom instructor kit in `docs/instructor-kit/README.md`.
- S-plane teaching grid (ζ = 0.2, 0.4, 0.707, 0.9 and ωn arcs) and MIL-F-8785C Class III / Category B flying-qualities Level badges.
- Snapshot & compare overlay with Δζ, Δωn and Δpeak, plus instructor notes for all 12 lessons (EN + FA).
- One-click CSV run export (trim, A, B, time histories) and slide-ready SVG export of the s-plane or a time-history plot.
- Classroom / projector presenter mode (`?present=1`, header toggle, `P`) with larger high-contrast type, flight/plots focus views, lecture shortcuts (`[ ]`, `L` loop, `?` cheat-sheet) and English / Persian labels.
- Board-style state-space and modal inspector (`B`): live 4×4 `A`, `B` and closed-loop `A − BK`, derivative tooltips, eigenvalue table at 5.5 % and Froude full scale, and pole ↔ eigenvector highlighting.
- Time-history scrubber: click or drag a plot to set `t`, pause playback and update the 3-D attitude, surfaces and read-outs.
- Project README with honest status, the real NASA AirSTAR GTM T2 (credited NASA photos), the rebuilt Blender
  digital twin, wind-tunnel concept renders and animations, the six lesson designs, and the 5.5 %-scale explanation.
- Phase documents M0–M10 in `docs/phases/`, each with goal, method, key equations, deliverables and definition of done.
- Architecture overview with a Mermaid diagram (`docs/architecture.md`).
- Architecture Decision Records 0001–0004 and an ADR template (`docs/adr/`).
- Licence zones: MIT (`LICENSE`), NOSA 1.3 scaffolding for NASA GTM data (`data/gtm-nasa/`), `NOTICE.md`.
- `CITATION.cff`, `CONTRIBUTING.md`, issue and pull-request templates, GitHub social-preview image.
- **Simulator (phase 1, M0 and M2–M10, unvalidated):** TypeScript 6-DOF engine (12 states, RK4 at 200 Hz) on NASA GTM T2
  aero tables, Newton trim, 12-state numerical linearisation and the 4 × 4 longitudinal model, modal decomposition,
  pure-mode excitation, Ackermann SAS (A → A − BK) and 1−cos gust; React + three.js app with a wind-tunnel scene,
  free-flight view, s-plane, eigenvector bars, time plots and six lessons; GTM T2 glTF model with the nose pointing left.
- NASA data zone `data/gtm-nasa/` populated: unmodified NASA sources (sha256-verified), converted tables, adapter, conversion tool.
- Independent Python reference and comparison tables in `validation/` (app vs reference ≈ 1e-7; Chakraborty et al. 2011
  short-period eigenvalue reproduced; agreement with NASA example plots at α = 2° and 4°).
- Eight headless app screenshots in `docs/screenshots/`; README now separates *app screenshots* from *design previews*.
- How-to-run section, validation status section, as-built architecture and phase notes.
- **Chunks 1–4 (12 December 2026, unvalidated):**
  - Lateral-directional engine (aileron/rudder/rotary-balance aero, full trim with aileron/rudder/bank, lateral model
    β, p, r, φ) and lessons 7–8 (Dutch roll with a NASA Example-1 replay, roll subsidence and spiral); rear and top views.
  - Full 6-DOF trim used by all lessons.
  - LQR (longitudinal and lateral, Bryson weights) and a 50 Hz Kalman filter with NASA AirSTAR sensor noise; lessons 9–11;
    independent SciPy references and `validation/COMPARISON_LAT.md`, `validation/COMPARISON_CTL.md`.
  - NASA servo limits in every run (rate limit 300 °/s, aileron ±20°, rudder ±30°; elevator **±30°** by project decision,
    while NASA's elevator servo mask allows only −30…+20°, flagged) with saturation shading on the plots.
  - Sandbox (free mode, menu tile 12) with guard rails and shareable URL state.
  - Bilingual English / Persian UI (RTL prose, LTR math and plots), Vazirmatn font (SIL OFL 1.1).
  - Playwright end-to-end smoke test (`tests-e2e/smoke.mjs`); GitHub Actions CI (type-check, unit tests, build, smoke test)
    and GitHub Pages deploy workflows. Committed but **not run yet** (nothing pushed).
  - App screenshots 09–23.
  - Per-lesson brief panel for all 12 lessons (English and Persian) that minimises to a 'Lesson brief' button, and a
    minimise/expand toggle on the in-stage text panels.

### Changed
- README, roadmap, phase pages and architecture updated to the as-built state; rough illustrative numbers from the early
  concept script (e.g. SP −2.64 ± 4.45 j at 33.5 m/s) are superseded by the engine's numbers (SP −2.341 ± 3.470 j).
- The project is explicitly **GTM-only**; no second aircraft is planned (ADR-0001, ADR-0004).
- `PROGRESS.md` moved to `docs/PROGRESS.md`.
- Persian mode: plot window titles are translated, the lesson 6 step 1 brief says it is an equilibrium prediction before the
  gust, and the language button and drawer tabs have accessible labels (`aria-label`, `aria-pressed`).

### Known issues
- Six mismatches against NASA's example plots at α = 6°, 8°, 10° (SP frequency at 6°, 8°, 10°; SP ζ and phugoid
  frequency at 8°; phugoid ζ at 10°). A breakpoint / one-sided-difference explanation is plausible but **not proven**.
- Engine lag is not modelled; the engine runs on the main thread. (Lateral trim: added in chunks 1–2 — all lessons now use
  the full trim. Elevator hinge sign: checked in chunk 1, +δe moves the trailing edge down.)
- Elevator limit ±30° differs from NASA's elevator servo limit −30…+20° (project decision; flagged in the README).
- Persian translations have not had an independent technical review; some labels stay in English in the Persian UI.

### Planned
- **Phase M1 (done for the full-trim lesson models):** MATLAB R2025b run of NASA `trimgtm` / `linmodel` compared with the
  33.5 and 45 m/s lesson models, see `validation/`. Kalman filter, NASA Example-1 and time histories remain unvalidated.
- Web Worker, first run of the CI and Pages workflows (after a push), public release `v0.1.0`.
- Live demo (GitHub Pages; workflow committed, not run yet), validation dashboard with CI badge, LaTeX technical report, Colab notebook, instructor kit, Zenodo DOI.

[Unreleased]: https://github.com/sahandrb/flight-modes-lab/commits/main
