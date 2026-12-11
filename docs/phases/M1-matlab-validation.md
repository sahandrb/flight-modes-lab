# M1 — MATLAB audit, sweep and golden data

> **Status:** ⏳ pending — needs a MATLAB run (not started) · **Estimate:** ~1.5 weeks part-time · **Runs on:** laptop (MATLAB R2018b+, Simulink, Control System Toolbox) · **Depends on:** M0

[← all phases](README.md) · [project README](../../README.md)

## Goal

Use NASA's own `trimgtm` / `linmodel` to (1) audit how the Simulink model builds aerodynamics, engine and equations of motion, (2) trim and linearise the GTM over speed and CG, (3) export **golden JSON** for the TypeScript tests and (4) pick the lesson flight condition.

## Why it matters

This is the scientific backbone: the browser engine is never trusted on its own; it has to reproduce NASA's reference to stated tolerances.

## Method

- NASA code is **not** vendored: our MIT scripts in `matlab/` only *call* a local clone of `nasa/GTM_DesignSim` (reference commit `9717143`).
- Audit items A-01…A-12 (aero buildup, rate terms, moment reference, engine chain, actuators, gravity/atmosphere, mass/CG, linmodel units and B, Trimcond label quirks, determinism).
- "Clean" configuration before every trim: wind shear, turbulence, damage, flaps, gear, speed-brake all off.
- Sweep: TAS 60…110 kt (+ 45.000 m/s, the Chakraborty 2011 condition) × CG {18, 20, 21.99, 24, 26} % MAC.
- Lesson condition = the default-CG point closest to 45 m/s that satisfies all "clean modes" criteria.

## Key equations

Unit conversion of NASA's `lonV` (TAS in ft/s) to SI:

$$
S = \operatorname{diag}(0.3048,\,1,\,1,\,1),\qquad A_\text{SI} = S\,A\,S^{-1},\qquad B_\text{SI} = S\,B\,D
$$

"Clean modes" criteria for the lesson point:

$$
\omega_{n,\text{SP}}/\omega_{n,\text{PH}} \ge 10,\quad 0.3 \le \zeta_\text{SP} \le 0.9,\quad 0.02 \le \zeta_\text{PH} \le 0.25,\quad 2^\circ \le \alpha_\text{trim} \le 6^\circ
$$

## Deliverables

- `data/gtm-nasa/golden/gtm_sweep.json` (+ probes), `audit_report.md`, `audit_blocks.csv`
- Advisor checkpoint A plots: ωn/ζ vs V for SP and PH, trim α/δe/throttle vs V, s-plane
- `chosen_id` — the lesson flight condition

## Definition of done

- [ ] trim error ≤ 1e-6 at the chosen point
- [ ] both longitudinal pairs complex and stable, ωn ratio ≥ 10
- [ ] `eig` consistent after SI conversion to 1e-10
- [ ] literature cross-check line printed (Chakraborty et al. 2011: SP ≈ −3.80 ± 6.44i at 45 m/s, informational only)

## Risks and how they are handled

- `linmodel` may drop actuator states → elevator B column ≈ 0 (A-09).
- Pitch/roll-rate fields in `Trimcond` are swapped in the NASA code (A-10).
- Wind shear is ON by default in NASA's init → must be disabled.
- Every MATLAB run on the author's laptop is done only with his explicit approval.


## As built (December 2026)

> The sections above are the original plan; this section is the current status.

- **Not done.** No NASA `trimgtm` / `linmodel` run exists yet, so there is no golden data and **no MATLAB/Simulink validation**.
- Stand-in, *not* a substitute: `validation/gtm_ref.py` is an independent Python re-implementation read off `gtm_design.slx`; `validation/COMPARISON.md` compares it with the app, with values read by eye from NASA's example plots, and with Chakraborty et al. 2011.
- Open question for this phase: NASA's perturbation scheme at table breakpoints (see the six flagged mismatches at α = 6/8/10° in the README).
- Prompt, approval checklist and golden-file schema are in `docs/buildkit/matlab/`.

---
<sub>Source: the Flight Modes Lab build kit (milestone prompt M1). Numbers marked TBD in the kit are settled by MATLAB output or a cited check, never by guessing.</sub>
