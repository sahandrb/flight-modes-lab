# M4 — Trim and numerical linearisation — matching NASA

> **Status:** ✅ built (unvalidated against MATLAB/Simulink) · **Estimate:** ~1.5 weeks part-time · **Runs on:** laptop (Cursor) · **Depends on:** M3

[← all phases](README.md) · [project README](../../README.md)

## Goal

Trim wings-level flight in the browser engine, linearise numerically, extract the 4 × 4 longitudinal model $[V, \alpha, q, \theta]$ and **match NASA `trimgtm` / `linmodel`** at the chosen condition and across the sweep.

## Why it matters

After this milestone the engine is scientifically trustworthy; this is advisor checkpoint B.

## Method

- Trim: damped Newton (Levenberg–Marquardt) with finite-difference Jacobian; 3 unknowns for wings-level flight.
- Linearisation: central differences with the `linmod` perturbation rule.
- Longitudinal reduction by truncation (same as NASA `modred(…,'del')`), then $(u, w) \to (V, \alpha)$.

## Key equations

$$
h_i = 10^{-5}\,(1 + |x_i|),\qquad
A_{:,i} \approx \frac{f(x_0 + h_i e_i) - f(x_0 - h_i e_i)}{2h_i}
$$

$$
A_4 = T\,A_{uwq\theta}\,T^{-1},\qquad B_4 = T\,B,\qquad T = \frac{\partial (V, \alpha)}{\partial (u, w)}\Big|_\text{trim}
$$

Golden tolerances: trim α 0.05°, δe 0.10°, throttle 0.5 %-pt; A₄ entries 2 %; SP eigenvalue 1 %; PH ωn 3 %, ζ ± 0.01.

## Deliverables

- `trim.ts`, `linearize.ts`, `longitudinal.ts`
- `docs/validation-report.md` with the generated comparison table
- Checkpoint-B figure: comparison table + s-plane

## Definition of done

- [ ] all golden tolerances pass at the chosen point and every clean default-CG point
- [ ] trim < 20 ms, linearise < 10 ms

## Risks and how they are handled

- Model differences (flat vs NASA Earth model; truncated actuator/engine states) documented rather than tuned away.


## As built (December 2026)

> The sections above are the original plan; this section is the current status.

- Newton trim (residual < 1e-11), 12-state central-difference linearisation (h = 1e-5(1+|x|)) and the 4 × 4 longitudinal model with (u, w) → (V, α).
- Lesson point 45 m/s: α 3.932°, δe 1.607°, SP −3.335 ± 6.948 j, phugoid 24.41 s, ζ 0.103 — **unvalidated**.
- Open: central differences average the two sides at table breakpoints; NASA's scheme may be one-sided (six flagged mismatches, see README).

---
<sub>Source: the Flight Modes Lab build kit (milestone prompt M4). Numbers marked TBD in the kit are settled by MATLAB output or a cited check, never by guessing.</sub>
