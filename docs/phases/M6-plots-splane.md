# M6 — s-plane, time plots and teaching widgets

> **Status:** ✅ built (unvalidated against MATLAB/Simulink) · **Estimate:** ~1.0 weeks part-time · **Runs on:** laptop (Cursor) · **Depends on:** M5

[← all phases](README.md) · [project README](../../README.md)

## Goal

All 2-D teaching widgets — s-plane, eigenvector bars, time histories, equation toggle, A-card, controller block diagram, elevator gauge — driven only by worker results and the playback clock.

## Why it matters

They should read like a lab report: neutral, precise, every number with a unit.

## Method

- uPlot for long time histories; custom SVG for the interactive s-plane and bars; KaTeX for equations.
- Two accents only (SP orange, PH teal) always paired with a label or marker.
- Constant-ζ guide rays at 0.3, 0.5, 0.7.

## Key equations

Eigenvector display normalisation:

$$
\hat x = \left(\frac{\Delta V}{V_0},\ \alpha,\ \frac{q\,\bar c}{2V_0},\ \theta\right) \Big/ \theta
$$

## Deliverables

- `SPlane.tsx`, `EigenBars.tsx`, `TimePlot.tsx`, `EquationToggle.tsx`, `ControllerDiagram.tsx`, `ElevatorGauge.tsx`
- Playwright baseline screenshots

## Definition of done

- [ ] 60 fps playback, no long tasks > 50 ms
- [ ] tooltips equal the engine to 4 significant figures
- [ ] full-scale toggle multiplies periods by exactly 4.264

## Risks and how they are handled

- Colour-only encoding → every accent has a non-colour cue (greyscale screenshot test).


## As built (December 2026)

> The sections above are the original plan; this section is the current status.

- s-plane with ζ rays, hover and zoom, closed-loop ×; eigenvector bars with phase dials; time plots; readouts; equation / A-card; elevator inspector; controller diagram.
- **Deviation:** custom SVG plots instead of uPlot.

---
<sub>Source: the Flight Modes Lab build kit (milestone prompt M6). Numbers marked TBD in the kit are settled by MATLAB output or a cited check, never by guessing.</sub>
