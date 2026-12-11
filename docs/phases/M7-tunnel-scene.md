# M7 — 3-D wind-tunnel scene

> **Status:** ✅ built (unvalidated against MATLAB/Simulink) — partial visual checks · **Estimate:** ~2.75 weeks part-time · **Runs on:** laptop (Cursor) + Blender model · **Depends on:** M5, Blender model

[← all phases](README.md) · [project README](../../README.md)

## Goal

An engineering-looking wind-tunnel test section with the rebuilt GTM on a pitch gimbal at the CG, the elevator deflecting about its true hinge line, thin white schematic smoke lines that bend with lift and gusts, plus a free-flight view and trajectory inset for the phugoid.

## Why it matters

The visual heart of the project — and the part that must never look like a game.

## Method

- three.js via @react-three/fiber; per-frame updates mutate refs (no React state per frame).
- Model from the parametric Blender build, exported as glTF with hinge empties.
- Smoke: the same potential-flow surrogate used for the concept renders, evaluated per α in the worker, always labelled *schematic flow, not CFD*.
- In the tunnel the model angle is α; in free flight it is θ.

## Key equations

Schematic flow model (not CFD): horseshoe-vortex lifting lines for wing and tail with circulation from the GTM lift curve, plus a source–sink body:

$$
\Gamma_w \approx \frac{\tfrac12 U_\infty S\,C_L(\alpha)}{0.8\,b},\qquad
\mathbf v = \mathbf U_\infty + \sum \mathbf v_\text{Biot–Savart}(\Gamma) + \mathbf v_\text{source/sink}
$$

## Deliverables

- `Tunnel.tsx`, `ModelOnSting.tsx`, `SmokeLines.tsx`, `FreeFlight.tsx`, `TrajectoryInset.tsx`, `Cameras.tsx`, `Ghosts.tsx`
- `public/models/gtm-t2/` (glTF + attribution)

## Definition of done

- [ ] δe > 0 moves the trailing edge down on both sides, no gap at ±30°
- [ ] model angle equals α to 0.1°
- [ ] smoke bends correctly with C_L; gust visibly travels
- [ ] 60 fps with smoke on, integrated GPU

## Risks and how they are handled

- Visual over-design → fixed engineering style guide (greys, two accents, no glow/bloom).


## As built (December 2026)

> The sections above are the original plan; this section is the current status.

- three.js tunnel: GTM T2 glTF on a CG gimbal and ventral sting, **nose to the left**, schematic smoke (labelled), SP / PH ghosts, free-flight view for the phugoid.
- Smoke-line lift deflection is exaggerated ×3 (labelled on screen). Free-flight view: altitude axis auto-scaled, horizontal axis compressed 1:60, aircraft not to scale (labelled).
- **Not verified:** the elevator hinge rotation sign in a large-deflection render (deflections in the screenshots are too small to see).

---
<sub>Source: the Flight Modes Lab build kit (milestone prompt M7). Numbers marked TBD in the kit are settled by MATLAB output or a cited check, never by guessing.</sub>
