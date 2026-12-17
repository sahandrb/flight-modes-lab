# 00 — Architecture

Status: build-kit v1, 11 Dec 2026. Anything marked **TBD** is settled by M1 (MATLAB audit and sweep) or by the cited check, never by guessing.

## 1. Stack decision (with short justification)

| Layer | Choice | Why |
|---|---|---|
| Language/build | **TypeScript (strict) + Vite**, single package, **pnpm** via `corepack` | Type safety for units and matrices; Vite gives fast HMR and a static build for GitHub Pages. A single package (no monorepo) keeps it simple on Windows. The framework-free `src/core` is the boundary that matters. |
| UI | **React 18 + Zustand** | Drawer, dock, panels and lesson cards are declarative UI. Zustand allows transient subscriptions, so the 60 fps playback never re-renders React. |
| 3D | **three.js via @react-three/fiber + @react-three/drei** | Justified because the scene shares state with the React UI (lesson step, camera preset, freeze). r3f's `useFrame` lets per-frame updates mutate refs directly. drei provides `OrbitControls`, `useGLTF` and `Line`. Rule: no per-frame `setState`. |
| Plots | **uPlot** for time histories; **custom SVG** for the s-plane, eigenvector bars and controller block diagram | uPlot is tiny and fast for long traces. The s-plane needs custom interaction (pole hover, target drag) that chart libraries make awkward. |
| Math text | **KaTeX** | Equation toggle and A-card; `\htmlClass` to highlight entries. |
| Linear algebra | **ml-matrix** (nonsymmetric `EigenvalueDecomposition`, `solve`, `inverse`) behind our own `LinAlg` interface; **own** `expm` (Padé-13 with scaling and squaring, Higham 2005); **own** 4×4 complex helpers | ml-matrix is small and pure JS. We only need eig on 4×4 matrices. `expm` is short and testable, and putting both behind an interface lets us swap in WASM later. |
| Integration | **Fixed-step RK4**, dt = 1/200 s (same as NASA `MWS.Timestep`) | Deterministic and reproducible, and accurate enough: ω_sp·dt ≈ 0.04 ≪ 1. |
| Trim | Damped Newton (Levenberg–Marquardt) with finite-difference Jacobian | Robust; 3 unknowns for wings-level trim. |
| Linearization | Central finite differences, h_i = 1e-5·(1+\|x_i\|) (the same rule as MATLAB `linmod`'s default perturbation) | Matches how NASA's reference linmodel perturbs, and works with piecewise-linear tables. |
| Off-main-thread | **Web Worker + Comlink** | Trim, linearization and trajectory precompute never block rendering. |
| Data format | NASA `.mat` → **little-endian Float64 `.bin` + JSON manifest** (Python, in the NOSA folder) | Exact doubles, so table lookups can match MATLAB to 1e-12; about 1 MB, gzip-friendly; JSON would be ~3× larger and slower to parse. |
| Tests | **Vitest** (unit, numeric, golden), **Playwright** (e2e and screenshot checks) | Golden tests are the scientific backbone. |
| Deploy | **GitHub Actions → GitHub Pages** (static, no install) | Shareable link for YouTube descriptions and professors. |

## 2. Repo tree (target)

```
flight-modes-lab/
├─ .cursor/rules/flight-modes-lab.mdc        # from build kit
├─ .github/workflows/ci.yml                  # lint, typecheck, test, build, data-hash check
├─ .github/workflows/deploy.yml              # Pages deploy on tag/main (M10)
├─ .gitattributes  .editorconfig  .gitignore
├─ LICENSE                                   # MIT (everything EXCEPT data/gtm-nasa/** and public/models/**)
├─ NOTICE.md                                 # explains the licence split, no-endorsement statement
├─ README.md  CITATION.cff
├─ data/gtm-nasa/                            # ── NOSA 1.3 ZONE ──
│  ├─ LICENSE-NOSA-1.3.txt                   # full NOSA text (copied verbatim from GTM_DesignSim)
│  ├─ NOTICE.md                              # NASA copyright notice, verbatim (NOSA §3B)
│  ├─ CHANGELOG-MODIFICATIONS.md             # NOSA §3C change log: what/when/who + consent statement
│  ├─ README.md                              # what is here, origin, no-endorsement statement
│  ├─ source/                                # UNMODIFIED originals + SOURCE.md (repo URL, commit, sha256)
│  │  ├─ T2_polynomial_aerodatabase.mat
│  │  └─ AC_baseparams_T2.m
│  ├─ tools/convert_aero.py  tools/test_convert.py  tools/requirements.txt
│  ├─ generated/gtm_t2_aero.bin  gtm_t2_aero.manifest.json  gtm_t2_params.json  interp_fixtures.json
│  ├─ adapter/                               # GTM-specific aero/propulsion buildup in TS (derived from NASA model structure)
│  │  ├─ gtmAero.ts  gtmPropulsion.ts  gtmAircraft.ts  index.ts
│  └─ golden/                                # MATLAB outputs of NASA trimgtm/linmodel (M1)
│     ├─ gtm_sweep.json  gtm_probes.json  audit_report.md  audit_blocks.csv  audit_engine.json
├─ matlab/                                   # MIT: OUR scripts that CALL NASA functions (NASA code is NOT vendored)
│  ├─ fml_paths_template.m  fml_audit.m  fml_sweep.m  fml_probes.m  fml_export_json.m  README.md
├─ tools/blender/ prep_model.py  check_model.py  README.md   # MIT scripts (see kit blender/)
├─ assets-src/airliner/ original.glb  prep_report.json  checks/   # not deployed; original keeps its own licence
├─ public/
│  ├─ models/airliner/model.glb  ATTRIBUTION.md  LICENSE.txt     # 3D asset licence zone
│  └─ licenses/  NOSA-1.3.txt  MIT.txt  (copies served with the site)
├─ src/
│  ├─ core/                                  # framework-free, no DOM, no React, no three (lint-enforced)
│  │  ├─ units.ts  constants.ts  frames.ts  atmosphere.ts
│  │  ├─ linalg/  LinAlg.ts  mlMatrixImpl.ts  complex.ts  expm.ts
│  │  ├─ interp/  gridInterp.ts              # n-D linear interpolation with prelookup, clip/linear extrap flags
│  │  ├─ aircraft/ types.ts  registry.ts
│  │  ├─ eom.ts  integrate.ts  trim.ts  linearize.ts  longitudinal.ts
│  │  ├─ modal.ts  control.ts  linsim.ts  gust.ts  scaling.ts
│  │  └─ scenarios/ types.ts  runner.ts  presets.ts
│  ├─ worker/ sim.worker.ts  api.ts          # Comlink-exposed API
│  ├─ app/
│  │  ├─ store/ (Zustand slices: playback, view, lesson, controller, display)
│  │  ├─ ui/   Drawer/  PresenterDock/  Panels/  PredictCard/  TakeawayCard/  Shortcuts.ts  urlState.ts
│  │  ├─ plots/ TimePlot.tsx (uPlot)  SPlane.tsx  EigenBars.tsx  EquationToggle.tsx  ControllerDiagram.tsx  ElevatorGauge.tsx
│  │  ├─ scene/ Tunnel.tsx  ModelOnSting.tsx  SmokeLines.tsx  FreeFlight.tsx  TrajectoryInset.tsx  Cameras.tsx  Ghosts.tsx
│  │  ├─ lessons/ L1_trim.ts … L6_gust.ts  LessonRunner.tsx
│  │  └─ sources/ ModelAndSources.tsx
│  └─ main.tsx
├─ tests/ unit/  golden/  e2e/
└─ docs/ model-derivation.md  validation-report.md  adr/0001-stack.md …  buildkit/ (copies of kit docs)
```

TS imports from `data/gtm-nasa/adapter` go through the alias `@gtm` (Vite + tsconfig paths). `src/core` must never import `@gtm`. Only `src/core/aircraft/registry.ts` wires the aircraft in (the project is GTM-only; no second aircraft is planned).

## 3. Module responsibilities and interfaces

All core functions are pure (no globals), take SI plus radians, and use `Float64Array` for vectors.

```ts
// src/core/aircraft/types.ts
export interface MassProps { mass_kg: number; I_kgm2: { xx: number; yy: number; zz: number; xz: number; xy: number; yz: number };
  cg_m: Vec3 /* body-axis position of CG relative to the aero reference point */ }
export interface Geometry { S_m2: number; cbar_m: number; b_m: number }
export interface Controls { de: number; da: number; dr: number; stab: number; flap: number; spoL: number; spoR: number;
  throttle_pct: number; gear: 0 | 1 }               // angles in rad (internal), throttle 0..100
export interface AeroInput { V: number; alpha: number; beta: number; p: number; q: number; r: number; rho: number; ctl: Controls }
export interface ForcesMoments { F: Vec3; M: Vec3 }  // body axes, N and N·m, moments ABOUT THE CG
export interface AircraftModel {
  id: string; displayName: string; scaleNote?: string;       // e.g. "5.5% dynamically scaled"
  mass: MassProps; geom: Geometry;
  limits: { de: [number, number]; throttle_pct: [number, number] };   // rad, %
  validity: { alpha: [number, number]; beta: [number, number]; V: [number, number] };
  aero(inp: AeroInput): ForcesMoments;
  propulsion(engState: number, ctl: Controls, V: number, rho: number):
      { F: Vec3; M: Vec3; h_eng: Vec3; engStateDot: number };    // h_eng = engine angular momentum (gyro), body axes
  engineSteadyState(throttle_pct: number): number;               // engState at equilibrium
}

// src/core/eom.ts
export const NX = 13; // see §6
export function derivatives(x: Float64Array, ctl: Controls, wind_ned: Vec3, ac: AircraftModel, env: Env): Float64Array;
// src/core/integrate.ts
export function rk4Step(f: Deriv, x: Float64Array, dt: number): Float64Array;
// src/core/trim.ts
export interface TrimTarget { V_mps: number; gamma_rad: number; h_m: number }   // wings-level, beta = 0 in MVP
export interface TrimResult { x: Float64Array; ctl: Controls; residualNorm: number; iterations: number; converged: boolean }
export function trimLevel(ac: AircraftModel, tgt: TrimTarget, env: Env, opts?: TrimOptions): TrimResult;
// src/core/linearize.ts
export function linearize(ac, env, x0, ctl0): { A: Matrix /*13x13*/; B: Matrix /*13xNu*/; Bw: Matrix /*13x3 wind*/; inputs: string[] };
// src/core/longitudinal.ts
export function longitudinal4(lin, x0): { A: Matrix4; B: Matrix4x1; Bg: Matrix4x1; states: ['V','alpha','q','theta']; T: Matrix4 };
// src/core/modal.ts
export interface Mode { name: 'SP' | 'PH' | 'real'; lambda: Complex; wn: number; zeta: number; period_s: number | null; v: ComplexVec; w: ComplexVec }
export function modal4(A: Matrix4): { lambdas: Complex[]; modes: Mode[]; V: ComplexMat; W: ComplexMat };
export function modalResponse(m, x0, t): { total: Float64Array; byMode: Record<'SP'|'PH', Float64Array> };
// src/core/control.ts
export function ackermann(A: Matrix4, b: Matrix4x1, poles: Complex[]): Float64Array /*K 1x4*/;
export function controllability(A, b): { rank: number; cond: number };
export function trackingGain(A, b, K, c: Float64Array): number;   // K_r for unit DC gain on c·x
// src/core/linsim.ts
export function zoh(A, B, dt): { Phi: Matrix; Gamma: Matrix };   // via expm of augmented [[A,B],[0,0]]
// src/core/gust.ts
export function oneMinusCosine(t: number, t0: number, Wg_mps: number, Lg_m: number, V_mps: number): number;
// src/core/scaling.ts
export const FROUDE_TIME_FACTOR = Math.sqrt(1 / 0.055); // ≈ 4.264, model → full-scale time and speed factor
```

Worker API (Comlink):

```ts
interface SimAPI {
  init(aircraftId: 'gtm-t2'): Promise<AircraftInfo>;
  trim(t: TrimTarget, cgPctMac?: number): Promise<TrimResult>;
  linearize(): Promise<LinearResult>;        // A13, B, Bw, A4/B4/Bg4, modal4
  runScenario(spec: ScenarioSpec): Promise<Trajectory>;   // precomputed; transferable Float64Array buffers
}
interface Trajectory { dt: number; t0: number; n: number; channels: Record<string, Float64Array>; meta: {...} }
```

Playback model: the worker precomputes whole trajectories (nonlinear RK4 at 200 Hz, stored at 100 Hz, plus linear ZOH and per-mode parts). The UI plays them back with its own clock, so scrubbing, pause, "enter tunnel" freezes and replays are instant and deterministic. Changing a parameter (controller on/off, gain, gust) re-runs from the current playback time, branching from the current state.

## 4. Data flow

```
NASA GTM_DesignSim (.mat, AC_baseparams_T2.m)          MATLAB (laptop)
        │  convert_aero.py (M2)                             │ fml_sweep.m: trimgtm + linmodel (M1)
        ▼                                                    ▼
data/gtm-nasa/generated/*.bin + manifest + params     data/gtm-nasa/golden/*.json
        │ fetch at startup (worker)                          │ Vitest only (never shipped as "truth" to the UI
        ▼                                                    │  except as the cross-check table on Model & Sources)
@gtm adapter (aero + propulsion) ──► core/eom ──► rk4 / trim / linearize ──► longitudinal4 ──► modal4, control
                                                    │                                         │
                                                    ▼                                         ▼
                                     Trajectory buffers (worker → UI)         poles, eigvecs, K, A4 (UI)
                                                    ▼
                         Zustand store (lesson, playback clock, view) ──► r3f scene · uPlot · SVG s-plane · KaTeX
```

## 5. Frames, units, sign conventions

**Internal units:** SI and radians everywhere in `src/core` and `@gtm`. NASA data is imperial (ft, slug, lbf, knots), and tables use degrees for α, β and surface deflections. Conversions happen **only** in `units.ts` and in the adapter's table-lookup wrapper. Constants: 1 ft = 0.3048 m; 1 slug·ft² = 1.355817948 kg·m²; 1 lbm = 0.45359237 kg; 1 lbf = 4.448221615 N; 1 kt = 0.514444 m/s. Names at I/O boundaries carry unit suffixes (`_deg`, `_kt`, `_ft`, `_pct`).

**Earth frame:** flat, non-rotating NED. Navigation states are x_N, y_E (m) and h (m, up). g is a constant from `env` (default 9.80665 m/s²). For validation runs it is set to the value NASA's sim uses (**TBD from M1 audit**; the NASA atmosphere block uses g = 32.17405 ft/s²).

**Body frame:** x forward, y right (starboard), z down, origin at CG. The NASA Aircraft Reference System (ARS) has the same axis directions, with its datum 8.745 in ahead of the nose. Moment transfer from the aero reference point (25 % MAC, `ref_cg`) to the CG is M_cg = M_ref + (r_ref − r_cg) × F, all in body axes.

**Wind/stability:** V = |v_rel|, α = atan2(w_r, u_r), β = asin(v_r / V), where v_rel = v_body − C_bn·W_ned. NASA convention: vertical wind is positive for rising air, so W_ned,z = −w_gust,up.

**Euler angles:** 3-2-1 (ψ, θ, φ). C_bn = R_x(φ) R_y(θ) R_z(ψ).

**Rates nondimensionalization (from the NASA Simulink "hykal" block):** p̂ = p·b/(2V), q̂ = q·c̄/(2V), r̂ = r·b/(2V), with a Kalviste blending of p, r into ω for the rotary tables. For β = 0 and p = r = 0, this reduces to q̂ = q·c̄/(2V) and ω = 0. Note that NASA's block converts kt→ft/s with 1.689, while linmodel uses 1.6878; this is a 0.07 % inconsistency to note in tests.

**Control surface signs (NASA AeroTable doc):**
- Elevator δe and stabilizer: positive = trailing edge **down**, which gives a nose-down moment (C_mδe < 0, to be confirmed in the M2 table test).
- Aileron: positive = right TE down, left TE up.
- Rudder: positive = TE left.
- Spoilers and flaps: positive = TE up (per the doc; verify).

**Inertia tensor (NASA "Inertia" block):** I = [[Ixx, −Ixy, −Ixz], [−Ixy, Iyy, −Iyz], [−Ixz, −Iyz, Izz]], with Ixz0 = +0.274 slug·ft² as given in `AC_baseparams_T2.m`.

**Engine thrust direction (NASA "eng_angles" block):** per engine, t̂ = [cos a₂ cos a₃, sin a₃, −sin a₂ cos a₃], where a = `eng*_ang` in degrees (index 2 and 3). Engine angular momentum h_eng is along the same direction (gyroscopic term). Ram drag = `ram_drag_coef`·q̄·S per engine block. Its direction, and whether it is applied once or per engine, is **TBD (M1 audit)**.

**three.js scene frame (render only):** X = body forward, Y = up, Z = starboard. Mapping: three = (x_b, −z_b, y_b), which is a proper rotation (det = +1), so right-hand rotations carry over. The side camera sits on +Z (starboard) looking toward −Z, so the **nose points to the right of the screen** and positive pitch is counter-clockwise. The freestream in the tunnel therefore moves right → left on screen.

**Tunnel view = wind frame:** the freestream is horizontal, and the model rotates about the CG gimbal by the **air-relative α** (during a gust this jumps with α_g, which is exactly what the smoke lines show). Pitch attitude θ, γ, V and h are shown as readouts. The phugoid is shown in the trajectory inset or in the free-flight view.
**Free-flight view = Earth frame:** model attitude θ, velocity vector at γ, path trace in (x_N, h).

## 6. State vector (NX = 13)

| i | Symbol | Unit | Meaning |
|---|---|---|---|
| 0 | u | m/s | body x velocity |
| 1 | v | m/s | body y velocity |
| 2 | w | m/s | body z velocity |
| 3 | p | rad/s | roll rate |
| 4 | q | rad/s | pitch rate |
| 5 | r | rad/s | yaw rate |
| 6 | φ | rad | roll |
| 7 | θ | rad | pitch |
| 8 | ψ | rad | heading |
| 9 | x_N | m | north position |
| 10 | y_E | m | east position |
| 11 | h | m | altitude (up) |
| 12 | n_eng | % | engine state: normalized spool speed (%RPM_ref), first-order lag; **TBD (M1)**: confirm where NASA's "Throttle Lag" sits in the throttle → %RPM → thrust chain, and its time constant |

The equations (flat-Earth rigid body, see `docs/model-derivation.md`):
- u̇ = X/m − g sinθ + r v − q w
- v̇ = Y/m + g sinφ cosθ + p w − r u
- ẇ = Z/m + g cosφ cosθ + q u − p v
- I ω̇ = M − ω × (I ω + h_eng)
- φ̇ = p + tanθ (q sinφ + r cosφ); θ̇ = q cosφ − r sinφ; ψ̇ = (q sinφ + r cosφ)/cosθ (this matches NASA's e2de block)
- [ẋ_N, ẏ_E, ż_D] = C_bnᵀ [u, v, w]; ḣ = −ż_D
- ṅ_eng = (n_cmd(throttle) − n_eng)/τ_eng (**τ_eng TBD**)

**Longitudinal 4×4 (lessons):** x_lon = [V (m/s), α (rad), q (rad/s), θ (rad)], u = δe (rad), plus gust input w_g (m/s, positive up). It is built from the 13×13 Jacobian by selecting {u, w, q, θ} (truncation, the same as NASA linmodel's `modred(...,'del')`, with h and n_eng held) and transforming (u, w) → (V, α) with T = ∂(V, α)/∂(u, w) at trim: A₄ = T A_uwqθ T⁻¹, B₄ = T B. Inputs and display use degrees; internals use radians.

**Controller (lesson 5):** δe = δe_trim + K_r r − K (x_lon − x_lon,trim). The closed loop is A₄ − B₄K. Ackermann is used for placement (single input; check controllability conditioning).

## 7. Licensing layout

| Zone | Licence | Contains |
|---|---|---|
| `data/gtm-nasa/**` | **NOSA 1.3** | Original NASA files (unmodified), converted tables, params JSON, the GTM aero/propulsion adapter, and golden outputs. It must contain: the full NOSA text, the NASA copyright notice verbatim, a change log (what, when, who, consent statement), and a README stating there is no NASA endorsement. |
| `public/models/**` | Licence of the chosen 3D model (CC BY 4.0 or CC0, **TBD**) | GLB, attribution, licence text |
| Everything else | **MIT** | Engine, UI, MATLAB scripts that call NASA functions, docs |

The deployed site is a "Larger Work" (NOSA §3I). It serves `licenses/NOSA-1.3.txt` and shows the NASA notice and source link on the Model & Sources page (this covers NOSA §3A.2 for non-source distribution). Wording everywhere: "based on data from NASA's Generic Transport Model (GTM_DesignSim, LAR-17625-1)". Never write "NASA-approved", "NASA simulator", or anything similar. No NASA logo.

Placing the GTM adapter code and the golden outputs under NOSA is a **conservative choice I made**; see `risks_and_checks.md` §4. This is not legal advice.

## 8. Performance budgets

- Worker init (fetch about 1 MB and parse): < 300 ms on a mid-range laptop.
- Trim: < 20 ms. Linearize 13×13: < 10 ms. 120 s nonlinear trajectory at 200 Hz: < 250 ms.
- Render: 60 fps at 1920×1080 with the smoke lines on (integrated GPU).
- Main bundle (excluding the GLB and the .bin) < 900 kB gzip. GLB ≤ 5 MB.

## 9. Control and estimation modules (chunk 2)

- `src/core/ctl.ts` — CARE (matrix sign function on the Hamiltonian + Kleinman–Newton), Lyapunov (Kronecker),
  `expm` (scaling and squaring, Taylor), Van Loan discretisation, Joseph-form discrete KF, filter DARE by doubling, seeded RNG.
- `src/core/kf.ts` — lesson-11 model: x = [ΔV, Δα, q, Δθ, w_g, b_q]; y = [V_air, α_air, q + b_q, θ, n_z];
  NASA `NoiseParams_T2.m` σ; nonlinear-truth run and linear Monte-Carlo NEES/NIS.
- `validation/gtm_ctl.py` — independent scipy reference; `tests/ctl.test.ts` compares.
- Accent colours added (restrained): KF estimate muted olive `#6B7F3A`; SAS poles grey `#8a8f94` (×);
  LQR poles control dark `#3A3F44` (filled square); raw measurements `#b9bcbf`.
  Dark theme (Dec 2026): KF estimate `#A3B865`, SAS poles `#9AA5B1`, LQR poles control ink `#E8EDF2`,
  raw measurements `#56606B`.
