# Phases — eleven super-projects

Each milestone of Flight Modes Lab is a self-contained engineering project with a goal, a method, key equations, deliverables and a hard definition of done.

> **Status (12 December 2026):** M0 and M2–M9 are **built** and M10 is partly built, but **nothing is validated against MATLAB/Simulink**: **M1 (the MATLAB golden run) is pending**. Each phase page ends with an *As built* section. Estimates below are the original plan (~15 h/week part-time), not actuals.

| Phase | Title | Est. (weeks) | Runs on | Depends on | Status |
|---|---|---|---|---|---|
| [M0](M0-repo-setup-ci.md) | Repository, licence zones and CI | 0.5 | laptop (Cursor) | — | ✅ built (no CI yet) |
| [M1](M1-matlab-validation.md) | MATLAB audit, sweep and golden data | 1.5 | laptop (MATLAB R2018b+, Simulink, Control System Toolbox) | M0 | ⏳ **pending** (needs MATLAB) |
| [M2](M2-data-conversion.md) | Aerodynamic database conversion | 0.5 | laptop or CI (Python 3.11, numpy, scipy) | M0 | ✅ built |
| [M3](M3-eom-aero.md) | 6-DOF equations of motion and aero build-up | 2.5 | laptop (Cursor) | M1, M2 | ✅ built (unvalidated) |
| [M4](M4-trim-linearize.md) | Trim and numerical linearisation — matching NASA | 1.5 | laptop (Cursor) | M3 | ✅ built (unvalidated) |
| [M5](M5-modal-sas-gust.md) | Modal analysis, SAS and gust scenarios | 1.25 | laptop (Cursor) | M4 | ✅ built (unvalidated) |
| [M6](M6-plots-splane.md) | s-plane, time plots and teaching widgets | 1.0 | laptop (Cursor) | M5 | ✅ built |
| [M7](M7-tunnel-scene.md) | 3-D wind-tunnel scene | 2.75 | laptop (Cursor) + Blender model | M5, Blender model | ✅ built (partial visual checks) |
| [M8](M8-ui-shell.md) | Views, drawer, presenter dock and shortcuts | 1.25 | laptop (Cursor) | M6, M7 | ✅ built |
| [M9](M9-lessons.md) | The six lessons | 1.25 | laptop (Cursor) | M8 | ✅ built (unvalidated) |
| [M10](M10-deploy.md) | Polish, Model & Sources page, release | 0.75 | laptop (Cursor) + GitHub | M9 | 🟡 partly built |

Total MVP: **≈ 14.75 weeks** (range 13–16).

```mermaid
flowchart LR
  M0 --> M1 & M2
  M1 & M2 --> M3 --> M4 --> M5
  M5 --> M6 & M7
  M6 & M7 --> M8 --> M9 --> M10
  BL["Blender model (done as design preview)"] -.-> M7
```

**Advisor checkpoints:** A — after M1 (NASA reference data and the chosen lesson condition); B — after M4 (the TypeScript engine matches NASA).
