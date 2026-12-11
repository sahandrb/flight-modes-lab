# SOURCE — provenance of files in `source/`

| File | Origin path in NASA repo | sha256 (as checked out on Linux from the reference commit) |
|---|---|---|
| `T2_polynomial_aerodatabase.mat` | `gtm_design/config/T2_polynomial_aerodatabase.mat` | `7f34845a54bcecdd788f91226b6be6b386612b3cb691a42538854b4c49466f5c` |
| `AC_baseparams_T2.m` | `gtm_design/config/AC_baseparams_T2.m` | `e7d4c93447085f023e83863aa9b49b3e964fc850ec0d62beafc06bc818541ba0` (LF line endings as in the git repo) |

Repository: https://github.com/nasa/GTM_DesignSim
Commit: 9717143270144aca1f5d38d7c24c0fce678d1589 (2019-08-22)
Retrieved: 2026-12-11 by sahandrb (copied from a clean clone of the reference commit; sha256 verified)
Files are byte-identical to the originals (verify with `certutil -hashfile <file> SHA256` on Windows).

Important: mark `data/gtm-nasa/source/** -text` in `.gitattributes`, so Git on Windows never converts line endings (that would change the `.m` file hash).
