# Approval checklist — running the MATLAB sweep on the laptop

Your rule: **every action on your computer needs your approval first.** Go through this list before running anything, whether you run it yourself or approve an assistant to.

## A. Before running (read and tick)
- [ ] **What runs:** `matlab/run_all_fml.m` (our MIT scripts). It calls NASA GTM_DesignSim functions (`setup`, `trimgtm`, `linmodel`, `dlinmod`, `sim`) from `GTM_ROOT`.
- [ ] **What it reads:** the NASA folder (read-only) and `matlab/fml_paths.m`.
- [ ] **What it writes (only these):** `data/gtm-nasa/golden/gtm_sweep.json`, `gtm_probes.json`, `audit_report.md`, `audit_blocks.csv`, `matlab/out/*.png`. Nothing else, and **it never saves `gtm_design.slx`**.
- [ ] **No network, no installs, no admin rights, no registry changes.** NASA's `setup.m` only adds MATLAB paths for this session.
- [ ] **NASA's `setup.m` may ask** "save changes (y/N)?" if the model is dirty. Always answer **N** (or press Enter).
- [ ] **Runtime:** **TBD.** It should be minutes, not hours: 60 trims + 120 linearizations, plus probes. If it runs longer than 45 min, stop it with `Ctrl+C`.
- [ ] **Licence use:** it uses your MATLAB/Simulink/Control System Toolbox licences locally. That is normal academic use.
- [ ] **NASA repo version:** the commit is `9717143270144aca1f5d38d7c24c0fce678d1589` (or a ZIP of the same). Note it in `matlab/README.md`.
- [ ] **Git is clean** before the run (`git status` shows nothing), so the diff afterwards shows only the outputs.

## B. If an assistant runs it for you (later, with desktop access)
The assistant must ask before **each** of these, one at a time:
1. Opening MATLAB.
2. Running `fml_setup` (opens the NASA model).
3. Running `run_all_fml`.
4. Opening or copying any output file.
5. Any `git add` / `git commit`.
No pushes, no uploads, no emails, no installs are allowed without a separate explicit approval.

## C. After running (verify)
- [ ] The MATLAB console shows the summary table, a `chosen_id`, and no red errors (warnings about linmodel's stationary point are OK if deltaV < 1e-3).
- [ ] `git status` lists only the expected files.
- [ ] Open `audit_report.md`: count the items marked OPEN. Every OPEN item blocks the milestone that needs it (see the prompts' "Definition of done").
- [ ] Look at `matlab/out/` plots: the trends are smooth, the chosen point is marked, and α_trim ≤ 6°.
- [ ] Commit: `M1: golden data from NASA trimgtm/linmodel (MATLAB Rxxxx)`.
