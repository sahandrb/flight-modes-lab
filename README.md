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
> [`validation/COMPARISON_LAT.md`](validation/COMPARISON_LAT.md) (lateral-directional, NASA Example-1 replay) and
> [`validation/COMPARISON_CTL.md`](validation/COMPARISON_CTL.md) (LQR and Kalman filter vs Python/scipy).

![Lesson 5 — SAS on](docs/screenshots/07-L5-sas-on.png)

![Lesson 7 — Dutch roll, top view](docs/screenshots/10-L7-dutch-roll-top.png)

![Lesson 9 — LQR vs SAS](docs/screenshots/15-L9-lqr-gust.png)

![Lesson 11 — Kalman filter, estimate ±2σ](docs/screenshots/17-L11-kf-filter.png)

## What it does

- 6-DOF rigid-body engine in TypeScript (`src/core`): NASA GTM aero tables (C6_bas, elevator, pitch/roll/yaw rate
  tables), engine thrust model, NASA default mass/inertia/CG, 800 ft atmosphere. RK4 at 200 Hz.
- Level-flight Newton trim, numerical linearisation, 4×4 longitudinal model x = [V, α, q, θ], u = δe.
- Modal decomposition, pure-mode initial conditions, Ackermann pitch SAS (A → A − BK), 1 − cos vertical gust.
- Six longitudinal lessons: trim & state-space · eigenvalues & s-plane · pure-mode excitation · modal decomposition · SAS · gust.
- Two lateral-directional lessons: full trim (aileron/rudder/bank, NASA `trimgtm` defaults) and the Dutch roll (incl. a replay of NASA's
  Example-1 doublet sequence) · roll subsidence and spiral. Lateral linear model x = [β, p, r, φ], u = [δa, δr]; rear and top views.
  Lateral colours: Dutch roll muted plum `#7B5E8E`; roll subsidence and spiral steel blue `#4C6A88` (filled / hollow square).
- Control and estimation lessons (9–11):
  - **LQR pitch regulator** — Bryson-weighted Q/R with live sliders, CARE solved in the browser (Hamiltonian sign function +
    Kleinman–Newton), closed-loop poles vs open loop and the lesson-5 SAS, gust response overlay, cost J comparison.
  - **Lateral LQR** (aileron + rudder): Dutch-roll damping and roll-attitude hold on the full 6-DOF.
  - **Kalman filter** at 50 Hz on the linear longitudinal model augmented with a vertical-gust state and a pitch-gyro bias;
    truth = nonlinear 6-DOF in light turbulence; sensor noise from NASA `NoiseParams_T2.m` (AirSTAR T2 flight-estimated);
    estimate ±2σ, bias estimation, Monte-Carlo NEES/NIS χ² band, and what unmodelled NASA-listed biases do to consistency.
    Assumed (labelled in the app): 50 Hz, first-order Gauss–Markov turbulence with MIL-F-8785C light low-altitude values,
    model-noise intensities, gyro-bias random walk, initial covariance, n_z at the CG.
  - Gains, poles, covariances and NEES are checked in `tests/ctl.test.ts` against `validation/gtm_ctl.py` (scipy).
  - Colours: LQR = control dark filled square, SAS = grey ×, KF estimate muted olive `#6B7F3A`, raw measurements light grey.
- **Sandbox (free mode, menu tile 12)**: airspeed 20–80 m/s, altitude 0–10 000 ft, CG 15–35 % MAC (sandbox bounds, project
  choices); step/doublet/pulse on elevator, aileron, rudder or throttle, or a 1−cos vertical gust; open loop / pitch SAS /
  LQR (lon + lat); optional NASA 5 Hz servo lag. Shows trim, all open/closed-loop poles, mode table, mode shapes, time
  histories and the 3-D view. The whole set-up lives in the URL (shareable). Guard rails: refuses non-converged or
  non-finite trims and trims needing throttle outside 0–100 % or surfaces beyond their limits; warns above α 8° / 10°,
  when the elevator table (−30…+20°) or the α/β tables are extrapolated, aft CG, altitude > 3000 ft, open-loop instability.
- **Actuator limits in every run** (`src/core/actuators.ts`), from NASA GTM_DesignSim `GTM_T2.slx` → Actuators → servo
  masks: first-order servo, freq = 5 Hz, rate limit RL = 300 °/s, aileron ±20°, rudder ±30° (also `trimgtm.m` bounds
  AilLim ±20, RudLim ±30, ThrLim 0–100 %). Position and rate limits are always on; the 5 Hz lag is off in the lessons and
  selectable in the sandbox. Plots shade intervals where a surface sits at a position or rate limit.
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

- All lessons now use the full trim (aileron/rudder trimmed, roll free). The longitudinal lessons still hold the lateral states at trim in their nonlinear runs. Difference to the old wings-level trim at 45 m/s: Δα = −0.007°, Δδe = −0.052° (COMPARISON.md §D).
- KF: inertial α and the vertical gust are only weakly separable from these sensors (no inertial velocity/position input); the filter shows this honestly rather than hiding it.
- Elevator limit is ±30° by project decision (`trimgtm.m` EleLim). NASA's elevator servo mask allows only −30…+20°, and the elevator aero table also ends at +20°: deflections above +20° trailing-edge-down are extrapolated (the sandbox warns).
- Servo lag is off in lessons 1–11 (Example-1 replay and lesson numbers unchanged); sensor noise is not fed to SAS/LQR (lesson 11 is open-loop estimation only).
- Rotary-balance table extrapolation is assumed to clip (library PreLookup block not traced).
- Engine spool lag not modelled; throttle is held at trim.
- Linearisation at table breakpoints: central differences; NASA's scheme may be one-sided (see COMPARISON.md §B).
- Compute runs on the main thread (no Web Worker yet).
- See `PROGRESS.md` for the full list of deviations and TODOs.
