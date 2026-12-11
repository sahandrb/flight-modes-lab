# Architecture

> **Status:** planned design (no code yet). This page summarises the target architecture from the project's build kit.
> Decisions are recorded as ADRs in [`adr/`](adr/README.md).

## 1. Overview

```mermaid
flowchart TB
  subgraph NASA["NASA GTM_DesignSim · NOSA 1.3 (external)"]
    MAT["T2_polynomial_aerodatabase.mat<br/>AC_baseparams_T2.m"]
    SIM["gtm_design.slx<br/>trimgtm · linmodel"]
  end

  subgraph ZONE["data/gtm-nasa/ · NOSA 1.3 zone"]
    CONV["tools/convert_aero.py"]
    BIN[("generated/<br/>aero .bin + manifest<br/>params.json")]
    ADP["adapter/<br/>GTM aero + propulsion"]
    GOLD[("golden/<br/>sweep · probes · audit")]
  end

  subgraph CORE["src/core · MIT · framework-free"]
    EOM["6-DOF EOM<br/>13 states · RK4 200 Hz"]
    TRIM["trim (LM)"]
    LIN["linearise → A₄, B₄"]
    MODAL["modal · Ackermann K<br/>expm ZOH · 1−cos gust"]
    SCN["scenario runner"]
  end

  subgraph WORKER["Web Worker (Comlink)"]
    API["sim API"]
  end

  subgraph APP["src/app · React + Zustand"]
    SCENE["3-D tunnel<br/>three.js / r3f"]
    PLOTS["s-plane · bars · uPlot"]
    UI["drawer · dock · lessons"]
  end

  MAT --> CONV --> BIN --> ADP --> EOM
  SIM -. "MATLAB on author's laptop (M1)" .-> GOLD
  EOM --> TRIM --> LIN --> MODAL --> SCN --> API
  API --> SCENE & PLOTS & UI
  GOLD -. "golden tests (Vitest)" .-> LIN
  GOLD -. "validation table" .-> UI
```

## 2. Planned repository layout

```
flight-modes-lab/
├─ .github/workflows/        ci.yml (lint, typecheck, test, build, data-hash) · deploy.yml (Pages, M10)
├─ LICENSE  NOTICE.md  README.md  CITATION.cff  CHANGELOG.md
├─ data/gtm-nasa/            ── NOSA 1.3 ZONE ──
│  ├─ LICENSE-NOSA-1.3.txt  NOTICE.md  CHANGELOG-MODIFICATIONS.md  README.md
│  ├─ source/                unmodified NASA originals + SOURCE.md (URL, commit, sha256)
│  ├─ tools/                 convert_aero.py + tests
│  ├─ generated/             gtm_t2_aero.bin · manifest · params · interpolation fixtures
│  ├─ adapter/               GTM aero + propulsion build-up (TypeScript)
│  └─ golden/                NASA trimgtm/linmodel outputs + audit (M1)
├─ matlab/                   MIT scripts that CALL NASA functions (NASA code not vendored)
├─ tools/blender/            parametric GTM T2 build + checks (MIT)
├─ public/models/gtm-t2/     glTF model with hinge empties
├─ src/
│  ├─ core/                  framework-free: units, frames, atmosphere, linalg, interp,
│  │                         eom, integrate, trim, linearize, longitudinal, modal,
│  │                         control, linsim, gust, scaling, scenarios
│  ├─ worker/                Comlink API
│  └─ app/                   store · ui · plots · scene · lessons · sources
├─ tests/                    unit · golden · e2e
└─ docs/                     phases · adr · architecture · references · assets
```

`src/core` must never import the GTM adapter directly; the adapter is wired in at the application level, so the MIT
engine stays free of NASA-derived code ([ADR-0004](adr/0004-aircraft-agnostic-engine.md)). The project is GTM-only.

## 3. Core interfaces (sketch)

```ts
export interface AircraftModel {
  id: string; displayName: string; scaleNote?: string;            // "5.5 % dynamically scaled"
  mass: MassProps; geom: { S_m2: number; cbar_m: number; b_m: number };
  limits: { de: [number, number]; throttle_pct: [number, number] };
  validity: { alpha: [number, number]; beta: [number, number]; V: [number, number] };
  aero(inp: AeroInput): ForcesMoments;                              // body axes, about the CG
  propulsion(engState: number, ctl: Controls, V: number, rho: number):
    { F: Vec3; M: Vec3; h_eng: Vec3; engStateDot: number };
}

derivatives(x, ctl, wind_ned, ac, env): Float64Array                // NX = 13
trimLevel(ac, target, env): TrimResult                              // Levenberg–Marquardt
linearize(ac, env, x0, ctl0): { A, B, Bw }                          // central differences
longitudinal4(lin, x0): { A, B, Bg, T }                             // [V, α, q, θ]
modal4(A): { lambdas, modes, V, W }                                 // SP / PH labelled
ackermann(A, b, poles): K                                           // 1 × 4
zoh(A, B, dt): { Phi, Gamma }                                       // expm of [[A, B], [0, 0]]
```

The worker precomputes whole trajectories (nonlinear RK4 at 200 Hz, stored at 100 Hz, plus linear ZOH and per-mode
parts). The UI plays them back with its own clock, so pause, scrubbing, "enter the tunnel" and replays are instant and
deterministic.

## 4. Frames, units and sign conventions

- **Units:** SI and radians inside `src/core` and the adapter; NASA data are imperial and in degrees — conversions only
  in `units.ts` and the adapter's lookup wrapper.
- **Earth frame:** flat, non-rotating NED; altitude h positive up.
- **Body frame:** x forward, y starboard, z down, origin at the CG. Aero moments are transferred from the aero
  reference point (25 % MAC) to the CG: $M_\text{cg} = M_\text{ref} + (r_\text{ref} - r_\text{cg}) \times F$.
- **Air data:** $V = |v_\text{rel}|$, $\alpha = \operatorname{atan2}(w_r, u_r)$, $\beta = \arcsin(v_r/V)$, with
  $v_\text{rel} = v_\text{body} - C_{bn} W_\text{ned}$.
- **Euler angles:** 3-2-1 ($\psi, \theta, \phi$).
- **Elevator:** positive = trailing edge down (nose-down moment).
- **Tunnel view = wind frame:** the model rotates about the CG gimbal by the air-relative α; θ, γ, V, h are readouts.
  **Free-flight view = Earth frame:** attitude θ, path in $(x_N, h)$.

## 5. State vector

| i | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| state | u | v | w | p | q | r | φ | θ | ψ | x_N | y_E | h | n_eng |
| unit | m/s | m/s | m/s | rad/s | rad/s | rad/s | rad | rad | rad | m | m | m | % |

The **longitudinal 4 × 4** model used in the lessons is obtained by truncation to $\{u, w, q, \theta\}$ (as NASA's
`linmodel`) and the transformation $(u, w) \to (V, \alpha)$ at trim.

## 6. Performance budgets

| Item | Budget |
|---|---|
| Worker init (fetch ≈ 1 MB + parse) | < 300 ms |
| Trim | < 20 ms |
| Linearise (13 × 13) | < 10 ms |
| 120 s nonlinear trajectory at 200 Hz | < 250 ms |
| Render with smoke on, 1920 × 1080, integrated GPU | 60 fps |
| Main bundle (excluding model and data) | < 900 kB gzip |
