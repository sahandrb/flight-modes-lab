# Change log of Modifications (NOSA 1.3 §3C)

The Contributor named below is the originator of the alterations listed here, characterises them
as a **Modification** of the Subject Software, and consents to that characterisation. These
Modifications are derived, directly or indirectly, from Original Software provided by NASA
(GTM_DesignSim, LAR-17625-1).

Contributor: Sahand (GitHub @sahandrb)

| Date (YYYY-MM-DD) | Files | Description of the alteration |
|---|---|---|
| _pending_ | `source/*` | Added unmodified copies of `T2_polynomial_aerodatabase.mat` and `AC_baseparams_T2.m` (no alteration). |
| _pending_ | `tools/convert_aero.py`, `generated/*` | Converted the aero tables from MATLAB .mat to little-endian Float64 binary plus a JSON manifest; parameters converted to SI in `gtm_t2_params.json`. Numeric values are unchanged except for the documented unit conversion. |
| _pending_ | `adapter/*` | TypeScript re-implementation of the GTM aero/propulsion buildup, reconstructed from the NASA papers and from inspection of `gtm_design.slx`. |
| _pending_ | `golden/*` | Outputs of NASA `trimgtm`/`linmodel` runs (MATLAB Rxxxx) used as test references. |

_No modification has been made yet. Rows marked “pending” describe the planned alterations and receive a date when the corresponding files are committed (M1–M3)._
