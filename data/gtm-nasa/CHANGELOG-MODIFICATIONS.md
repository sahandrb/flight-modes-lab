# Change log of Modifications (NOSA 1.3 §3C)

The Contributor named below is the originator of the alterations listed here, characterises them
as a **Modification** of the Subject Software, and consents to that characterisation. These
Modifications are derived, directly or indirectly, from Original Software provided by NASA
(GTM_DesignSim, LAR-17625-1).

Contributor: Sahand (GitHub: sahandrb)

| Date (YYYY-MM-DD) | Files | Description of the alteration |
|---|---|---|
| 2026-12-11 | `source/*` | Added unmodified copies of `T2_polynomial_aerodatabase.mat` and `AC_baseparams_T2.m` (no alteration). |
| 2026-12-11 | `tools/convert_aero.py`, `generated/*` | Converted the aero tables from MATLAB .mat to little-endian Float64 binary plus a JSON manifest; parameters converted to SI in `gtm_t2_params.json`. Numeric values are unchanged except for the documented unit conversion. |
| 2026-12-11 | `adapter/*` | TypeScript re-implementation of the GTM aero/propulsion buildup, reconstructed from the NASA papers and from inspection of `gtm_design.slx`. |
| 2026-12-12 | `tools/convert_aero.py`, `generated/*` | Converter 1.1: also exports `dC6_ail`, `dC6_rud`, `dC6_w` (values unchanged). |
| 2026-12-12 | `adapter/gtm.ts` | Added ailerons (left/right mirroring), upper/lower rudder (sign mirroring, NASA gain masks), the hykal blending cases 1/2 and the rotary-balance table, as wired in `gtm_design.slx`. |
| (planned) | `golden/*` | Outputs of NASA `trimgtm`/`linmodel` runs (MATLAB) used as test references. **Not yet produced: needs MATLAB/Simulink.** |
