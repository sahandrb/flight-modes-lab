# data/gtm-nasa — NASA GTM data zone (NOSA 1.3)

**Everything in this folder is under the NASA Open Source Agreement 1.3**, not MIT. See `NOTICE.md`,
`LICENSE-NOSA-1.3.txt` and `CHANGELOG-MODIFICATIONS.md`.

| Folder | Contents |
|---|---|
| `source/` | Unmodified original files + `SOURCE.md` (URL, commit, sha256) |
| `tools/` | `convert_aero.py` (.mat → .bin + manifest), tests, requirements |
| `generated/` | Converted tables and SI parameters used by the app |
| `adapter/` | GTM-specific aero and propulsion buildup (TypeScript) |
| `golden/` | MATLAB reference outputs (trim, linear models, audit) used only for tests and the validation table |

Model notes: GTM = AirSTAR T2, a 5.5 % dynamically scaled twin-jet transport research model.
Aero data cover α −5°…85° and β ±45° (`C6_bas` breakpoints); lessons use α ≲ 8°.
Flight Modes Lab is independent and not endorsed by NASA.

> **Current state (December 2026):** only the legal scaffolding is here. The NASA original files,
> converted tables, adapter and golden outputs are added in milestones M1–M3
> (see `docs/phases/`). Nothing from NASA has been modified yet.
