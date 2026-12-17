# Risks and checks

## 1. Validation plan (layers and tolerances)

The principle: each layer is checked against something independent. Tolerances are **initial gates**. Tighten them once the first comparison is in. Loosen them only with a written reason in `docs/validation-report.md`.

| Layer | Reference | Check | Tolerance | Milestone |
|---|---|---|---|---|
| L0 Data | NASA `.mat` | Round-trip `.bin` == `.mat` arrays; reproducible sha256 | exact | M2 |
| L1 Interpolation | scipy RegularGridInterpolator fixtures | TS n-D lookup, linear and clip modes | 1e-12 abs | M3 |
| L2 Rigid body | Analytic | Free fall; torque-free energy and \|H\| conservation (with Ixz) | 1e-9 rel | M3 |
| L3 Pointwise f(x,u) | MATLAB derivative probes (tier 2, if available) | ẋ of the 12 EOM states | ≤ 1e-3 rel or ≤ 2e-3 abs (SI) | M3 |
| L4 Trim | NASA `trimgtm` | α, δe, throttle at the golden TAS, γ = 0 | 0.05°, 0.10°, 0.5 %-pt | M4 |
| L5 Linear model | NASA `linmodel` (vabflag = 1, SI-converted) | A₄ entries (significant ones), B_elev | 2 % rel (entries ≥ 1e-2·max), else 1e-3·max abs; B 3 % | M4 |
| L6 Modes | NASA `linmodel` eig | SP λ; PH ωn, ζ | SP 1 % rel; PH ωn 3 %, ζ ±0.01 | M4 |
| L7 Literature | Chakraborty 2011: SP −3.80 ± 6.44i at 45 m/s (2-state polynomial model, m = 22.5 kg, I_yy = 5.768 kg·m², ρ = 1.224) | Same order of magnitude | informational only | M1, M4 |
| L8 Literature | NASA `example_plots.pdf` example 3 | ωn and ζ trends vs α are continuous; PH stable for α ≤ 8° | visual | M1 |
| L9 Linear algebra | Identities | expm·expm(−A) = I; A·v = λv; W·V = I; closed-loop poles = targets | 1e-12 / 1e-10 / 1e-10 / 1e-6 | M5 |
| L10 Linear vs nonlinear | Our own engine | Small pulse (0.5°), open and closed loop | ≤ 3 % of peak | M5 |
| L11 Lessons | Spec claims | Purity, sum of modes, α < 8°, δe within limits | per `01_spec.md` §5 | M9 |
| L12 Visual | Screenshots | Palette, labels, no game look | review | M6–M10 |

Comparison environment: for L3–L6, use "validation mode": the NASA `layer1atm` density at the trim altitude, the g from audit A-07, and the same mass and CG. Known remaining model differences: flat, non-rotating Earth (ours) vs NASA's Earth model (A-07), and no actuator or engine-lag states in the linear model (both truncate them).

## 2. Risk register

| # | Risk | Likelihood / impact | Mitigation | Owner / when |
|---|---|---|---|---|
| R1 | The aero buildup reconstructed from the papers doesn't match Simulink (hidden switches, windows, sign conventions) | Medium / High | M1 audit of every Aero block (A-02 … A-04); derivative probes; golden trim and linmodel tests before any UI work | M1–M4 |
| R2 | linmodel B for the elevator is ~0 because the actuators are truncated | Medium / Medium | Export the full dlinmod A and use the actuator-state columns (A-09) | M1 |
| R3 | Unit mix-ups (deg/rad, ft/m, kt) | High / High | Units only in `units.ts`; suffix naming; golden SI copies; eigenvalue invariance check | all |
| R4 | No clean flight condition at the default CG within α 2°–6° | Low / High | The sweep over TAS and CG reports all options; if needed, relax criteria with your approval, never silently | M1 |
| R5 | The phugoid goes unstable at α ≈ 10°–13° (NASA example 3) | Known / Medium | Lessons stay at α ≲ 8°; preset tests assert it | M5, M9 |
| R6 | The 5.5 % scale makes the modes about 4.3× faster than full scale, which looks "odd" to viewers | Known / Low | Model label + full-scale-time toggle (Froude factor 4.264) | M6 |
| R7 | NOSA compliance mistakes (missing notice, change log, endorsement wording) | Medium / High | Licence zone from M0; `pnpm audit:licences`; wording rule in the project rules | M0, M10 |
| R8 | 3D model licence unclear (3dassets "historical submissions" clause) or residual branding | Medium / Medium | Verify the model's own page; scripted brand-name check; fallback candidate (CC BY 4.0) | Blender step |
| R9 | The elevator hinge is wrong on a swept tail (left/right axes differ) | Medium / Medium | Per-side hinge extras; TE-down tests in Blender and in M7 | Blender, M7 |
| R10 | Smoke lines look like CFD and over-claim | Low / Medium | Simple vortex schematic plus a permanent "schematic flow, not CFD" label | M7 |
| R11 | Performance on the integrated GPU (blur, lines) | Medium / Medium | Budgets; recording-mode fallbacks; preallocated buffers | M7, M8 |
| R12 | Visa and admissions perception (aerospace and Iranian applicant) | Low / Medium | Civil transport model, neutral title, no military imagery, education framing | ongoing |
| R13 | Schedule overrun (equation reconstruction, 3D) | Medium / Medium | The estimate already includes +0–1.5 weeks of risk; advisor checkpoints A and B decide cuts early (e.g. free-flight view → trajectory inset only) | ongoing |
| R14 | Tooling "hallucinates" numbers or loosens tests | Medium / High | Project rules forbid it; DoD lists explicit tolerances; you review the diffs of `tests/golden` | all |
| R15 | MATLAB release differences (dlinmod, jsonencode precision) | Low / Medium | Record the release in the golden file; round-trip precision check | M1 |

## 3. What needs your approval (your standing rule: every action on your computer)

Nothing in this list happens without your explicit "yes", given each time.

| Action | Where | When |
|---|---|---|
| Install Node.js / Git / pnpm (corepack) / Python / Blender / Playwright browsers | Laptop | M0, M2, Blender, M6 |
| Run any command, script or MATLAB on the laptop (including by an assistant with desktop access) | Laptop | every milestone |
| Run `run_all_fml` in MATLAB (see `matlab/approval_checklist.md`) | Laptop | M1 |
| Download the NASA GTM_DesignSim repo and the chosen 3D model | Laptop | M1, Blender |
| Create the GitHub repo, set it public, push, enable Pages, push tags | GitHub (externally visible) | M0 (optional) / M10 |
| Publish videos, post links, email professors | External | after M10 |
| Accept a 3D model licence and put its credit in the repo | Repo | Blender step |
| Change any golden tolerance or lesson claim after a failing test | Repo | M4, M9 |

## 4. Decisions I made in this kit (please review)

1. **React 18 + @react-three/fiber v8**, not plain three.js. The proposal already chose r3f, and the scene shares state with the UI. The constraint is no per-frame React state.
2. **Single pnpm package** instead of pnpm workspaces (the proposal said workspaces). It is simpler on Windows; `src/core` purity is enforced by lint instead.
3. **Data format: Float64 `.bin` + JSON manifest**, not JSON tables. This gives exact doubles for 1e-12 interpolation tests.
4. **Conservative licensing:** the GTM aero/propulsion **adapter code** and the **golden MATLAB outputs** also live in `data/gtm-nasa/` (NOSA). Only the generic engine is MIT. This is not legal advice.
5. **Tunnel view = wind frame.** In the tunnel the model rotates by **α** (the angle to the horizontal flow). θ, γ, V and h are readouts, and the phugoid is shown via the trajectory inset or the free-flight view (θ). This is physically what a gimbal tunnel test shows.
6. **Side camera on the starboard side, nose pointing right**, so positive pitch is counter-clockwise. The flow then moves right → left on screen.
7. **Elevator limit ±30°** comes from NASA `trimgtm`'s bound and is labelled as such; the physical servo limit is TBD (audit A-06). The nonlinear sim clamps, and the linear sim warns. The proposal said "MVP actuator without limits"; the gauge request made a limit necessary.
8. **Lesson condition picked by the sweep** with explicit criteria (two complex pairs, separation ≥ 10, ζ ranges, α_trim 2°–6°), preferring 45 m/s at the default CG.
9. **Golden tolerances** as in §1 (initial values I chose; MATLAB will tell whether they are realistic).
10. **SAS targets:** ζ_SP = 0.7, ωn_SP unchanged, phugoid poles kept open-loop (Ackermann, all 4 poles).
11. **Gust defaults:** 1−cos, W_g ≈ 1.0 m/s up, L_g ≈ 25 m, uniform over the airframe (no penetration effect). To be tuned so the gust lasts about half the SP period.
12. **Advisor checkpoints** at about week 2.5 (MATLAB results) and about week 6.5 (TS engine matches NASA). The proposal said a rough version at week 4–5.
13. **3D model:** recommend 3DAssets.dev "narrowbody-twinjet-in-flight" if its page confirms CC0 (it already has separate control surfaces); fallback vinish.dev "Airliner" (CC BY 4.0).
14. **Keyboard additions** beyond the proposal: `I` inspector, `G` gust, `S` full-scale time, `Z`/`X` ghosts, `[`/`]` speed, `L` menu, `?` help, `Home`, `Esc`.
15. **Feedback uses the inertial α** (the state), not air-data α, so the linear and nonlinear runs match during gusts. This is noted on Model & Sources.

## 5. Open items (TBD) and where they get resolved

| TBD | Resolved by |
|---|---|
| Exact aero buildup details (symmetry switch, α-window, subtraction blocks, clip vs linear) | M1 audit A-02/A-03 |
| Moment reference transfer sign/points | A-04 |
| Engine model: thrust polynomial, lag τ, ram drag application, h_eng | A-05 → `audit_engine.json` |
| Actuator bandwidth, rate limit, physical elevator limit | A-06 (not needed for the MVP physics) |
| g and Earth model used by NASA; ρ at the trim altitude | A-07 |
| linmodel input units (deg vs rad) and B source | A-09 |
| Lesson flight condition, V₀, CG range, actual SP/PH numbers | M1 sweep (`chosen_id`) |
| MATLAB runtime | M1 run |
| Pulse, gust and amplitude tuning | M5/M9 tests |
| 3D model licence confirmation and final pick | Blender step 1 |
