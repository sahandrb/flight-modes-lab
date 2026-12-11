# Flight Modes Lab

An educational web simulator of the **longitudinal flight modes** (short period and phugoid) of the
NASA Generic Transport Model (GTM, AirSTAR T2, 5.5 % dynamically scaled), built on the aerodynamic
tables of NASA's open-source GTM_DesignSim.

> **Validation status — read this first.** The engine has been cross-checked against
> (a) an independent Python re-implementation written from NASA's Simulink files,
> (b) values read by eye from NASA's published example plots, and
> (c) Chakraborty, Seiler & Balas (2011). **It has NOT been validated against NASA's MATLAB/Simulink
> model; that validation is pending** (it needs a MATLAB run of NASA `trimgtm`/`linmodel`).
> All numbers shown by the app are therefore **unvalidated**. Known mismatches are listed in
> [`validation/COMPARISON.md`](validation/COMPARISON.md) (longitudinal) and
> [`validation/COMPARISON_LAT.md`](validation/COMPARISON_LAT.md) (lateral-directional, NASA Example-1 replay).

![Lesson 5 — SAS on](docs/screenshots/07-L5-sas-on.png)

![Lesson 7 — Dutch roll, top view](docs/screenshots/10-L7-dutch-roll-top.png)

## What it does

- 6-DOF rigid-body engine in TypeScript (`src/core`): NASA GTM aero tables (C6_bas, elevator, pitch/roll/yaw rate
  tables), engine thrust model, NASA default mass/inertia/CG, 800 ft atmosphere. RK4 at 200 Hz.
- Level-flight Newton trim, numerical linearisation, 4×4 longitudinal model x = [V, α, q, θ], u = δe.
- Modal decomposition, pure-mode initial conditions, Ackermann pitch SAS (A → A − BK), 1 − cos vertical gust.
- Six longitudinal lessons: trim & state-space · eigenvalues & s-plane · pure-mode excitation · modal decomposition · SAS · gust.
- Two lateral-directional lessons: full trim (aileron/rudder/bank, NASA `trimgtm` defaults) and the Dutch roll (incl. a replay of NASA's
  Example-1 doublet sequence) · roll subsidence and spiral. Lateral linear model x = [β, p, r, φ], u = [δa, δr]; rear and top views.
  Lateral colours: Dutch roll muted plum `#7B5E8E`; roll subsidence and spiral steel blue `#4C6A88` (filled / hollow square).
- 3-D wind-tunnel test section (model on a pitch gimbal at the CG, nose left, elevator limited to ±30°,
  smoke lines are a *schematic potential-flow surrogate, not CFD*) and a free-flight view for the phugoid.
- S-plane with ζ rays, eigenvector bars, time plots, presenter dock, drawer, keyboard shortcuts (press `?`).

## Run

```bash
pnpm install
pnpm dev            # http://localhost:5173
pnpm test           # engine + lesson acceptance tests (vitest)
pnpm build          # static site in dist/
python3 validation/gtm_ref.py && python3 validation/compare.py   # regenerate the longitudinal validation tables (numpy, scipy)
(cd validation && python3 gtm_lat.py) && npx vitest run tests/validation-export-lat.test.ts && python3 validation/compare_lat.py   # lateral
node tools/shoot.mjs http://localhost:4173/   # screenshots (after `npx vite preview`), needs Chrome
```

## Layout

| Path | What | Licence |
|---|---|---|
| `src/core/` | engine (EOM, trim, linearisation, simulation, lesson computations) | MIT |
| `src/app/`, `src/scene/` | UI, widgets, 3-D scene | MIT |
| `data/gtm-nasa/` | NASA GTM_DesignSim data, converted tables, adapter, conversion tool, NOTICE | **NOSA 1.3** |
| `validation/` | independent Python reference and comparison tables | MIT |
| `public/models/` | GTM T2 glTF model (see `ATTRIBUTION.md`) | see file |

Based on data from NASA's Generic Transport Model (GTM_DesignSim, LAR-17625-1). This project is independent
and not endorsed by NASA. NASA-derived material lives only under `data/gtm-nasa/` with its NOTICE and the
NOSA 1.3 licence; changes are recorded in `data/gtm-nasa/CHANGELOG-MODIFICATIONS.md`.

## Known limitations (MVP)

- Longitudinal lessons still use the wings-level longitudinal trim with frozen lateral states (phase 1); the lateral lessons use the full trim. The difference at 45 m/s is small (α 3.932° vs 3.925°, δe 1.607° vs 1.556°) but real.
- Rotary-balance table extrapolation is assumed to clip (library PreLookup block not traced).
- Engine spool lag not modelled; throttle is held at trim.
- Linearisation at table breakpoints: central differences; NASA's scheme may be one-sided (see COMPARISON.md §B).
- Compute runs on the main thread (no Web Worker yet).
- See `PROGRESS.md` for the full list of deviations and TODOs.
