# Paste-ready prompt — MATLAB audit + sweep + golden export

Attach in Cursor: `@matlab/matlab_spec.md` (from the kit, copied to `docs/buildkit/matlab/`), `@golden_schema.md`, `@00_architecture.md`, `@.cursor/rules/flight-modes-lab.mdc`. If you have the NASA repo cloned locally, also attach `trimgtm.m`, `linmodel.m`, `init_design.m` and `AC_baseparams_T2.m` from it (read-only reference).

```text
You are writing MATLAB scripts (R2018b-compatible: no string arrays in jsonencode edge cases, no
arguments blocks, no newer-than-R2018b functions) for the Flight Modes Lab repo. These scripts CALL
NASA's GTM_DesignSim (trimgtm, linmodel, init_design, loadmws, seteomic, dlinmod) which lives OUTSIDE
the repo at GTM_ROOT. Do NOT copy any NASA code into the repo. Never call save_system on gtm_design;
always bdclose('gtm_design') without saving at the end (use onCleanup).

Create these files under matlab/ exactly as specified in docs/buildkit/matlab/matlab_spec.md:
fml_paths_template.m, fml_setup.m, fml_audit.m, fml_sweep.m, fml_probes.m, fml_export_json.m,
fml_plots.m, fml_cleanup.m, run_all_fml.m, README.md. Add matlab/fml_paths.m and matlab/out/ to .gitignore.

Hard requirements:
1. fml_setup.m (function [MWS, oldDir] = fml_setup()): run fml_paths.m (GTM_ROOT, REPO_ROOT);
   oldDir=pwd; cd(fullfile(GTM_ROOT,'gtm_design')) and STAY there (NASA functions assume this working
   folder); run setup (NASA script; it opens the model and trims a nominal point). Then build the
   "clean" MWS (spec section 3) and loadmws(MWS,'gtm_design'). Return MWS and oldDir. Print MATLAB
   release and toolbox versions. run_all_fml.m restores the folder and closes the model at the very
   end via onCleanup(@() fml_cleanup(oldDir)), where fml_cleanup does bdclose('gtm_design') (no save)
   and cd(oldDir).
2. fml_audit.m: implement audit items A-01..A-12 from the spec. Use find_system with
   'LookUnderMasks','all','FollowLinks','on'. For every block under GTM_T2/Aero, the engine
   subsystems, GTM_T2/Actuators and GTM_T2/EOM write a CSV row: path, BlockType, and every
   DialogParameters name=value (stringify safely; truncate values >200 chars). Find all blocks or
   masks whose parameters reference 'LinearizeModeOn', 'symmetric_aero_on', 'AlphaWindow',
   'Kc', 'thrust_model', 'ram_drag_coef', 'freq', 'RL'. Evaluate in the model workspace the values
   of Kc, freq, RL, thrust_model, engl_ang, engr_ang, engl_pos, engr_pos, cg_pos0, ref_cg, Inertia0.
   Also write data/gtm-nasa/golden/audit_engine.json with the numeric engine parameters (A-05):
   polynomial coefficients with input/output units, lag type and time constant, engine angles,
   positions, ram drag coefficient and how it is applied, angular momentum value; null if OPEN.
   Write data/gtm-nasa/golden/audit_report.md with one section per audit ID: question, evidence
   (block paths / values), conclusion, and "OPEN" if not resolved. Never guess: write OPEN.
3. fml_sweep.m: grid TAS_KT = [60:5:110, 87.4730], CG_PCT = [18 20 21.99 24 26]. For each CG:
   MWS=clean MWS; MWS.cg_pos0(1) = -(MWS.le_mac + MWS.Cbar*cg/100); loadmws(MWS,'gtm_design');
   for each TAS: [MWSt,Xt,Tc,Err]=trimgtm(struct('tas',tas,'gamma',0),'elev',0); wrap in
   try/catch; record Err; if Err>1e-6 mark trim_failed and continue. loadmws(MWSt,'gtm_design');
   [sys,lon,~]=linmodel(MWSt); [~,lonV,~]=linmodel(MWSt,1);
   Store everything listed in spec section 4. Mode labelling: SP = complex pair with larger |lambda|.
   Compute wn, zeta, period = 2*pi/|imag|. Apply clean criteria (spec section 5) and record reasons.
   Select chosen_id per spec section 5; if none clean, error('No clean point') AFTER saving the
   partial results.
   For the chosen point only: [A,B,C,D]=dlinmod('gtm_design',0,Xo_full) after a 0.1 s settling sim
   exactly like linmodel does (copy the LOGIC, not the file: set LinearizeModeOn=1, InlineParams off,
   restore afterwards); get state names with [~,~,Statename]=gtm_design; export A and statenames;
   find the 4 elevator servo integrator states by name (contain 'Elevator' and 'Servo'); compute
   B_act_elev_eomrows = sum of those columns over the 12 EOM rows. Determine the unit of the servo state
   (deg vs rad) from block parameters and write it to the audit (A-09).
   Also check whether lonV.b(:,1) (elevator) is numerically zero (norm < 1e-12); record which source
   is used for lon_va_SI.B_elev ('linmodel' if nonzero else 'actuator-columns').
   SI conversion: S=diag([0.3048 1 1 1]); A_SI=S*A/S; B_SI=S*B*D with D=180/pi when the elevator
   unit is deg; verify eig(A_SI) equals eig(lonV.a) to 1e-10 relative.
4. fml_probes.m (best effort): spec section 6. Wrap fully in try/catch; on failure write the error to
   the audit (section A-09/probes) and produce an empty probes file.
5. fml_export_json.m: write data/gtm-nasa/golden/gtm_sweep.json and gtm_probes.json following
   docs/buildkit/matlab/golden_schema.md exactly (field names!). Complex numbers as {re,im}.
   Use jsonencode then pretty-print with a small helper (R2018b has no PrettyPrint option).
   Doubles must round-trip: use sprintf('%.17g') via a custom encoder for numeric arrays OR verify
   that jsonencode keeps 15+ significant digits on this release; document which in README.
   Do not write usernames or absolute paths into the JSON.
6. fml_plots.m: figures (PNG, 1600x900) into matlab/out/: (a) SP and PH wn & zeta vs TAS per CG,
   (b) alpha_trim, elevator_trim, throttle vs TAS, (c) s-plane of all clean points with the chosen
   point highlighted. Neutral colours; SP orange [0.78 0.45 0.17], PH teal [0.18 0.55 0.55].
7. A single entry point run_all_fml.m that runs setup, audit, sweep, probes, export, plots, prints a
   final summary table (chosen point: TAS kt and m/s, alpha, elevator, throttle, SP lambda/wn/zeta,
   PH lambda/wn/zeta/period, separation ratio) and the total runtime. It must be safe to re-run.

Do not invent any numeric value. Anything unknown is written as OPEN in audit_report.md and as null
in JSON. Keep each script < 300 lines, commented, with a header stating: "Calls NASA GTM_DesignSim
(NOSA 1.3) located outside this repo; this script is MIT."
After writing, show me the exact commands to run in MATLAB and the expected outputs list.
```

**After Cursor writes the scripts:** check `approval_checklist.md`, then you run `run_all_fml` in MATLAB yourself (or approve an assistant to run it).
