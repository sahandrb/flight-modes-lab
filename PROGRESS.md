# PROGRESS — Flight Modes Lab (overnight build, 11–12 Dec 2026)

Status legend: DONE · PARTIAL · TODO. Nothing here has been validated against MATLAB/Simulink yet.

| Milestone | Status | Notes |
|---|---|---|
| M0 repo setup, licensing layout | DONE | MIT root, NOSA zone `data/gtm-nasa/`, NASA sources copied unmodified (sha256 verified) |
| M1 MATLAB audit + golden | TODO (needs MATLAB) | Replaced tonight by `validation/gtm_ref.py` (independent Python reference read off the .slx) |
| M2 data conversion | DONE | `data/gtm-nasa/tools/convert_aero.py` → 6 tables (.bin + manifest), SI params, interp fixtures; byte-reproducible |
| M3 6-DOF EOM + GTM adapter | DONE | `src/core/eom.ts`, `data/gtm-nasa/adapter/gtm.ts`; matches the independent Python reference (A₄ to 1e-5 rel) |
| M4 trim + linearise | DONE | Newton trim (residual < 1e-11), 12-state central differences, (u,w)→(V,α) |
| M5 modal, SAS, sims, scenarios | DONE | RK4 dt=1/200, modal split, Ackermann, 1−cos gust via air-relative velocity; lesson acceptance tests pass |
