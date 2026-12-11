# MATLAB spec — audit, sweep and golden data (milestone M1)

**Purpose:** use NASA's own `trimgtm` and `linmodel` (GTM_DesignSim, Simulink) as the reference. They produce golden data that the TypeScript engine must match, and they pick the lesson flight condition. We also audit the Simulink model, because the equations of motion and the exact aero buildup are only in `gtm_design.slx`.

**Runs on:** your Windows laptop, MATLAB **R2018b or newer** (the `.slx` is saved in R2018b), with **Simulink** and the **Control System Toolbox** (`ss`, `damp`, `modred`, `dlinmod`). Whether the Aerospace Blockset is needed is **TBD** (A-01 checks it). Only run it with your approval; see `approval_checklist.md`.

**NASA code is not copied into our repo.** You clone or download `https://github.com/nasa/GTM_DesignSim` (reference commit `9717143270144aca1f5d38d7c24c0fce678d1589`, 22 Aug 2019) to a folder outside the repo, for example `C:\work\GTM_DesignSim`. Our scripts (MIT, in `matlab/`) only *call* it. **Never save the NASA model.** Our scripts must close it with `bdclose('gtm_design')` and never call `save_system`.

## 1. Files to create (in the repo)

| File | Role |
|---|---|
| `matlab/fml_paths_template.m` | Copy to `fml_paths.m` (gitignored) and set `GTM_ROOT` and `REPO_ROOT` |
| `matlab/fml_setup.m` | `cd` into `gtm_design` (and stay there; NASA functions need it), run NASA `setup`, set the "clean" configuration (§3); returns the previous folder |
| `matlab/fml_cleanup.m`, `matlab/run_all_fml.m` | Entry point; at the end `bdclose('gtm_design')` without saving and `cd` back (via `onCleanup`) |
| `matlab/fml_audit.m` | Dumps model facts to `data/gtm-nasa/golden/audit_report.md` and `audit_blocks.csv` (§2) |
| `matlab/fml_sweep.m` | Trim + linearize grid (§4), selects the lesson condition (§5) |
| `matlab/fml_probes.m` | *Best effort:* state-derivative probes at non-trim states (§6) |
| `matlab/fml_export_json.m` | Writes `gtm_sweep.json` and `gtm_probes.json` using `jsonencode` (schema: `golden_schema.md`) |
| `matlab/fml_plots.m` | Figures for advisor checkpoint A: ωn/ζ vs V for SP and PH, α_trim/δe_trim/throttle vs V, poles on the s-plane |
| `matlab/README.md` | How to run, expected runtime, outputs |

## 2. Audit items (write each finding to `audit_report.md` with evidence)

| ID | Question | How |
|---|---|---|
| A-01 | MATLAB version and toolboxes | `ver`, `license('test',...)` |
| A-02 | Exact aero buildup in `GTM_T2/Aero` | `find_system('gtm_design','LookUnderMasks','all','FollowLinks','on')` under `.../Aero`. For each block: path, type, and all `DialogParameters` values → `audit_blocks.csv`. Known from the slx XML: `C6_bas(α,β)` plus `dC3_sym` behind a `symmetry_on` switch; elevator = 4 panels × **0.25** × `dC3_ele(α,β,stab,δ_panel)`, with `Add (-+)` blocks and "RollYaw Coupling" gains `Kc` (confirm what is subtracted); `AlphaWindow` table [12.5 13.5 14.5] → [0 1 0] (find what it gates). |
| A-03 | Rate terms | Confirm q̂ = q·c̄/(2V), with V from tas·1.689 (NASA `hykal` block). Find where `dC3_q`, `dC3_p`, `dC3_r` and `dC6_w` enter, and their extrapolation (both "Clip" and "Linear" variants exist; find which one is active). Note: `dC3_q(α, q̂=0)` is 0 for α in [0°, 18°] but nonzero outside. |
| A-04 | Moment reference point | In `Coefficent Evaluation`, which vectors feed `Cg` and `Cp`, and the cross-product sign. Expected: aero moments about `ref_cg` (25 % MAC), transferred to the CG. |
| A-05 | Engine chain | Contents and parameters of `Throttle Lag`, `Engine ECU 8 Hz`, `RPMref_2_Thrust`, the polynomial blocks, the use of `MWS.thrust_model`, ram drag (direction; once or per engine), `eng_angles`, engine positions, and the engine angular momentum `h`. Output: an explicit formula for thrust per engine as a function of throttle %, plus the lag time constant. Note: `MWS.thrust_model` is set in `AC_calcparams_T2.m`, which `init_design` does **not** call, so the active thrust model is probably the polynomial blocks (Chakraborty 2011 mentions a ninth-order polynomial). Confirm this. Also write the numeric engine parameters to `golden/audit_engine.json` (coefficients, input/output units, lag, angles, positions, ram drag) for M3. |
| A-06 | Actuators | Elevator servo blocks (`2*pi*freq`, rate limit `RL`, `Bias`): the values of `freq`, `RL` and the position limits. Does `LinearizeModeOn` bypass the actuators? (Find all 3 references to `LinearizeModeOn`.) |
| A-07 | Gravity, Earth, atmosphere | The g used in the EOM (constant or a model), Earth model (WGS-84? rotation?), ρ at the trim altitude (default 800 ft) from `layer1atm`. |
| A-08 | Mass and CG | Confirm mass = `w0` (57.75 lb) with fuel burn off; confirm that editing `MWS.cg_pos0(1)` moves the CG (trim δe must change). |
| A-09 | linmodel units and B | Units of `sys`, `londyn` (vabflag 0 and 1) states and inputs. **Check whether the elevator columns of `londyn.b` are non-zero.** `linmodel` keeps only the 12 EOM states with `modred(...,'del')`; if the actuators are states, B can be ~0. In every case, also export the full `dlinmod` A with state names, and compute `B_act` = (sum of the columns of the 4 elevator-servo states) restricted to the EOM rows, per unit of actuator state (expected deg; **TBD**). |
| A-10 | Trimcond quirks | `Trimcond.pitchrate` holds `dx(EOM(10))` (φ̇) and `rollrate` holds θ̇: the labels are swapped in NASA's code. Document this and don't rely on those two fields. |
| A-11 | Clean configuration applied | Record the values of every switch from §3. |
| A-12 | Determinism | Re-trim one point twice and confirm identical results (to 1e-12). |

## 3. "Clean" configuration (applied before every trim)

`MWS = init_design();` then set: `WindShearOn = 0`, `WindSpd = 0`, turbulence gains `ugain = vgain = wgain = 0`, `DrydenModelSwitch = 0`, `DamageCase = 0`, `bias.geardown = 0`, `bias.flaps = 0`, `bias.speedbrake = 0`, `bias.stabilizer = 0`, `LengON = RengON = 1`, `fuel_in_use = 0`, sensors/noise off (the `init_design` defaults). Keep `symmetric_aero_on = 1` (default) and record it. Altitude stays at the default (800 ft) and is recorded.

## 4. Sweep grid

- TAS (knots): `60:5:110` plus **87.4730** (= 45.000 m/s, the Chakraborty 2011 condition). Level flight: `struct('tas',TAS,'gamma',0)`, `PitchSurf='elev'`, `verbose=0`.
- CG (% MAC): `[18 20 21.99 24 26]` (21.99 is NASA's default). Set with `MWS.cg_pos0(1) = -(MWS.le_mac + MWS.Cbar*cg/100)`. If a CG gives no clean trims, record that; don't silently drop it.
- For each point: `[MWS_t, Xt, Tc, Err] = trimgtm(target,'elev',0)`. If `Err > 1e-6`, mark it `trim_failed`. Then `loadmws(MWS_t,'gtm_design')`, `[sys,lon,lat] = linmodel(MWS_t)` and `[sysV,lonV,latV] = linmodel(MWS_t,1)`.
- Store: the trim (`Tc` fields, `Xt(EOM)`), `sys.a/b` (12×9), `lon.a/b` (u,w,q,θ), `lonV.a/b` (V,α,q,θ), the SI-converted `lonV` (§7), `eig(lonV.a)`, and `damp` results, plus the full `dlinmod` A and state names from A-09 (for the chosen point only, to keep the file small).

## 5. Selecting the lesson condition ("clean modes")

A point is **clean** if all of these hold:
1. The longitudinal eigenvalues are two complex pairs (no real roots).
2. Both pairs are stable (Re λ < 0).
3. Frequency separation ωn,SP / ωn,PH ≥ 10.
4. 0.3 ≤ ζ_SP ≤ 0.9 and 0.02 ≤ ζ_PH ≤ 0.25.
5. 2° ≤ α_trim ≤ 6° (margin below the 8° lesson ceiling), with |δe_trim| ≤ 10° and 10 % ≤ throttle ≤ 90 %.

The SP pair is the complex pair with the larger |λ|. Among the clean points, choose the default-CG (21.99 %) point closest to 45 m/s. Record the runner-up points and the full clean/not-clean table with reasons. **Output `chosen_id`.** If no point is clean, stop and report; don't relax the criteria silently.

## 6. Derivative probes (best effort, tier 2)

The goal is to check our TypeScript `f(x,u)` pointwise, away from trim. Method: `feval('gtm_design',[],[],[],'compile')`; for each probe, build the full state vector from `Xt`, perturb the EOM states (Δα = ±2° via w, Δq = ±5 °/s, ΔV = ±2 m/s) and the elevator actuator state (±2°), then call `'outputs'` followed by `'derivs'` and store ẋ for the EOM states. Finish with `'term'`. Use 8–12 probes around the chosen point. If this fails (discrete states, algebraic loops), record the error in `audit_report.md` and skip it. The trim and linmodel comparisons stay the primary gate.

## 7. Unit conversion for SI golden copies

`lonV` states are [tas (ft/s), α (rad), q (rad/s), θ (rad)]. With S = diag(0.3048, 1, 1, 1): A_SI = S·A·S⁻¹ and B_SI = S·B·D, where D converts the input unit to rad (D = 180/π if the input is in deg, per A-09). Eigenvalues are invariant under this, so compare them as a check. Store both the raw and the SI versions, with an explicit `units` object.

## 8. Expected cross-checks (informational, not pass/fail)

- Chakraborty 2011 short-period linearization at V = 45 m/s, level flight: **−3.80 ± 6.44i**. That is a **2-state polynomial-fit** model with m = 22.50 kg, I_yy = 5.768 kg·m² and ρ = 1.224 kg/m³, which differ from the GTM_DesignSim defaults (w0 = 57.75 lb ≈ 26.2 kg; Iyy0 = 4.655 slug·ft² ≈ 6.31 kg·m²). So expect the same order of magnitude, not a match.
- NASA `docs/example_plots.pdf` (example 3): SP and PH frequency and damping vs α, with the phugoid going unstable at around α 10°–13°. Our sweep at α ≤ 8° should show a stable phugoid and continuous trends.
