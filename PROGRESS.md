# PROGRESS — Flight Modes Lab (overnight build, 11–12 Dec 2026)

Status legend: DONE · PARTIAL · TODO. Nothing here has been validated against MATLAB/Simulink yet.

| Milestone | Status | Notes |
|---|---|---|
| M0 repo setup, licensing layout | DONE | MIT root, NOSA zone `data/gtm-nasa/`, NASA sources copied unmodified (sha256 verified) |
| M1 MATLAB audit + golden | TODO (needs MATLAB) | Replaced tonight by `validation/gtm_ref.py` (independent Python reference read off the .slx) |
| M2 data conversion | DONE | `data/gtm-nasa/tools/convert_aero.py` → 6 tables (.bin + manifest), SI params, interp fixtures; byte-reproducible |
