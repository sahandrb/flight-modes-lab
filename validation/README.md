# validation/ — independent NASA cross-check (Python)

**Status:** MATLAB run done — see [results/COMPARISON_MATLAB.md](results/COMPARISON_MATLAB.md): the 45 and 33.5 m/s lesson numbers (full trim) are validated against NASA GTM_DesignSim in MATLAB R2025b (35 pass, 0 fail); an earlier 33.5 m/s mismatch came from the old longitudinal-only trim. The Python files below remain an independent cross-check.

`gtm_ref.py` re-implements the GTM_DesignSim T2 physics **independently of the app's TypeScript engine**, directly from NASA's files, in NASA's own English units:

| Model piece | Where it was read from |
|---|---|
| Aero buildup C6 = C6_bas + dC3_sym + elevator + rate tables | `gtm_design.slx` → `GTM_T2/Aero` (Basic Airframe, Control Surfaces/Elevator-Stab1, Dynamic Derivatives) |
| Elevator: Stab table at δe=0 plus 4 panels × 0.25 × (T(δ_i) − T(0)) | `Elevator/Stab1` subsystem wiring (Gain 0.25 ×4, Sum −+) |
| q̂ = q·c̄ / (2·V_kts·1.689) (NOT q·c/V² as the .mat doc says) | `hykal()` in `stateflow.xml` (Blending Function) |
| Rate tables clip at edges; main tables extrapolate linearly | `extrapMethod` of the Interpolation blocks |
| Aero moment reference = `ref_cg` (25 % MAC), CG = `cg_pos0` (21.99 % MAC) | `Coefficent Evaluation` block, `AC_baseparams_T2.m` |
| Thrust: polyval(Coeff_throttle) → polyval(Coeff_thrust)·pratio − 0.010·q̄·S, ≥ 0, two engines with alignment angles; lag bypassed in trim/linearise mode | `Left_Engine Jetcat P70` mask, `eng_angles`, `ram_drag` blocks |
| Mass = w0/32.17405; inertia = Inertia0 + polyval(I*_model, fuel_used = 0) | `Inertia/Mass/CG Shift` subsystem |
| Gravity 32.17405 ft/s²; atmosphere `layer1atm`; altitude 800 ft | `GTM_T2/Gravity`, `stateflow.xml`, `init_design.m` |
| Linear model: 12-state Jacobian, truncation to (u,w,q,θ) like `linmodel`'s `modred(...,'del')`, then (u,w)→(V,α) | `mfiles/linmodel.m` |

Run:
```
python3 validation/gtm_ref.py            # -> reference_python.json
pnpm vitest run tests/validation-export.test.ts   # -> engine_output.json (app engine)
python3 validation/compare.py            # -> COMPARISON.md
```
Results: see [`COMPARISON.md`](COMPARISON.md).
