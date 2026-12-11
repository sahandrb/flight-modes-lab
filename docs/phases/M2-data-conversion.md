# M2 — Aerodynamic database conversion

> **Status:** ✅ built (unvalidated against MATLAB/Simulink) · **Estimate:** ~0.5 weeks part-time · **Runs on:** laptop or CI (Python 3.11, numpy, scipy) · **Depends on:** M0

[← all phases](README.md) · [project README](../../README.md)

## Goal

A reproducible converter that turns `T2_polynomial_aerodatabase.mat` into a compact little-endian Float64 `.bin` + JSON manifest, SI mass/geometry parameters, and interpolation fixtures the TypeScript interpolator must reproduce exactly.

## Why it matters

Exact doubles mean table lookups can be compared with MATLAB/scipy at 1e-12, so any later disagreement is physics, not data handling.

## Method

- Python converter lives **inside** the NOSA zone (`data/gtm-nasa/tools/`).
- Deterministic output: same input → same sha256, checked by CI.
- 11 aerodynamic tables (+ flaps); damage tables excluded.
- Fixtures generated with scipy `RegularGridInterpolator` (linear and clip modes).

## Key equations

Reference quantities converted to SI (from NASA `AC_baseparams_T2.m`):

$$
S = 5.9018\ \text{ft}^2 \to 0.548295\ \text{m}^2,\quad \bar c = 0.9153\ \text{ft} \to 0.278983\ \text{m},\quad b = 6.8488\ \text{ft} \to 2.087514\ \text{m}
$$

## Deliverables

- `generated/gtm_t2_aero.bin` (~1 MB) + `gtm_t2_aero.manifest.json`
- `gtm_t2_params.json`, `interp_fixtures.json`
- `pytest` suite

## Definition of done

- [ ] converter is bit-reproducible
- [ ] manifest lists the expected tables
- [ ] unit conversions correct to 1e-6
- [ ] change log updated (NOSA §3C)

## Risks and how they are handled

- MATLAB struct quirks when reading `.mat` from Python → explicit `squeeze_me`/`struct_as_record` handling and round-trip tests.


## As built (December 2026)

> The sections above are the original plan; this section is the current status.

- `data/gtm-nasa/tools/convert_aero.py` converts the NASA tables to six Float64 `.bin` tables plus a JSON manifest, SI parameters and interpolation fixtures; output is byte-reproducible.
- Interpolation is tested against SciPy fixtures to 1e-12 (`tests/engine.test.ts`).

---
<sub>Source: the Flight Modes Lab build kit (milestone prompt M2). Numbers marked TBD in the kit are settled by MATLAB output or a cited check, never by guessing.</sub>
