# M3 — 6-DOF equations of motion and aero build-up

> **Status:** ✅ built (unvalidated against MATLAB/Simulink) · **Estimate:** ~2.5 weeks part-time · **Runs on:** laptop (Cursor) · **Depends on:** M1, M2

[← all phases](README.md) · [project README](../../README.md)

## Goal

Pure TypeScript functions computing $\dot x = f(x, u, \text{wind})$ for a 13-state nonlinear model, with the GTM-specific aerodynamic/propulsion adapter in the NOSA zone. **Reconstructed from the papers and the M1 audit — not copied from Simulink.**

## Why it matters

This is the scientific core of the project: an aircraft-agnostic rigid-body engine plus a data-driven aircraft adapter.

## Method

- Flat-Earth rigid body, body axes, 12 states + 1 engine state.
- Aero coefficients from n-D linear interpolation with pre-lookup (clip/linear extrapolation flags as audited).
- Moments transferred from the aero reference (25 % MAC) to the CG.
- Gusts enter only through the air-relative velocity.
- No allocations in the RK4 loop; `derivatives()` < 5 µs.

## Key equations

$$
\begin{aligned}
\dot u &= X/m - g\sin\theta + r v - q w \\
\dot v &= Y/m + g\sin\phi\cos\theta + p w - r u \\
\dot w &= Z/m + g\cos\phi\cos\theta + q u - p v \\
I\,\dot{\boldsymbol\omega} &= \mathbf M - \boldsymbol\omega \times \left(I\boldsymbol\omega + \mathbf h_\text{eng}\right) \\
\dot\phi &= p + \tan\theta\,(q\sin\phi + r\cos\phi),\qquad \dot\theta = q\cos\phi - r\sin\phi
\end{aligned}
$$

with $\hat q = q\bar c/(2V)$ for the rate derivatives and $x = [u, v, w, p, q, r, \phi, \theta, \psi, x_N, y_E, h, n_\text{eng}]$.

## Deliverables

- `src/core/eom.ts`, `integrate.ts`, `interp/`, `frames.ts`, `atmosphere.ts`, `units.ts`
- `data/gtm-nasa/adapter/` (GTM aero + propulsion)
- `docs/model-derivation.md`

## Definition of done

- [ ] interpolation fixtures match to 1e-12
- [ ] torque-free energy and |H| conserved to 1e-9
- [ ] derivative probes vs MATLAB ≤ 1e-3 rel (if available)
- [ ] no stray unit factors outside `units.ts`

## Risks and how they are handled

- Hidden Simulink details (extrapolation mode, sign of moment transfer) → resolved by the M1 audit before coding.


## As built (December 2026)

> The sections above are the original plan; this section is the current status.

- `src/core/eom.ts` (flat-Earth 6-DOF, **12 states**: u v w p q r φ θ ψ xN yE h) and the GTM adapter `data/gtm-nasa/adapter/gtm.ts` (aero, propulsion, mass).
- The plan said 13 states; no separate engine state was built (engine lag is not modelled, throttle is held at trim).
- Matches the independent Python reference (A₄ to 1e-5 relative in `tests/engine.test.ts`); **not** compared with NASA's MATLAB model.

---
<sub>Source: the Flight Modes Lab build kit (milestone prompt M3). Numbers marked TBD in the kit are settled by MATLAB output or a cited check, never by guessing.</sub>
