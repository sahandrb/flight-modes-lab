# Golden data schema (`data/gtm-nasa/golden/gtm_sweep.json`)

Matrices are row-major arrays of rows. Complex numbers are `{ "re": x, "im": y }`. All raw NASA units are labelled; every `_SI` block is SI + rad.

```jsonc
{
  "schema": "fml-golden/1",
  "generator": {
    "matlab_release": "R20xxx",            // from version('-release')
    "toolboxes": ["Simulink 10.x", "..."],
    "gtm_designsim_commit": "9717143270144aca1f5d38d7c24c0fce678d1589",
    "script": "matlab/fml_sweep.m",
    "run_utc": "2026-12-..T..Z",
    "host_note": "Windows laptop"           // no usernames or paths
  },
  "config": {                               // the clean configuration actually applied (A-11)
    "WindShearOn": 0, "WindSpd": 0, "DamageCase": 0, "symmetric_aero_on": 1,
    "geardown": 0, "flaps_deg": 0, "stab_deg": 0, "fuel_in_use": 0, "altitude_ft": 800
  },
  "constants": {                            // from the audit; null if unknown
    "g_ftps2": null, "rho_slugft3_at_trim_alt": null, "mass_lb": 57.75,
    "S_ft2": 5.9018, "cbar_ft": 0.9153, "b_ft": 6.8488
  },
  "units": {
    "lon_uw": { "states": ["u ft/s", "w ft/s", "q rad/s", "theta rad"], "inputs": ["elevator TBD(deg|rad)", "Lspoiler", "Rspoiler", "Lthrottle %", "Rthrottle %"] },
    "lon_va": { "states": ["V ft/s", "alpha rad", "q rad/s", "theta rad"] },
    "lon_va_SI": { "states": ["V m/s", "alpha rad", "q rad/s", "theta rad"], "inputs": ["elevator rad"] }
  },
  "points": [
    {
      "id": "cg21.99_tas087.47",
      "target": { "tas_kt": 87.473, "gamma_deg": 0, "cg_pct_mac": 21.99 },
      "trim": {
        "ok": true, "err": 1.2e-9,
        "alpha_deg": 0, "pitch_deg": 0, "tas_kt": 0, "eas_kt": 0,
        "elevator_deg": 0, "throttle_pct": 0, "stab_deg": 0,
        "Xo_eom": [/* 12 values, NASA units: ft/s, rad/s, rad, ft */]
      },
      "sys":   { "A": [[/*12x12*/]], "B": [[/*12x9*/]], "states": ["u","v","w","p","q","r","Lat","Lon","Alt","phi","theta","psi"], "inputs": ["Elevator","Aileron","Rudder","L Spoiler","R Spoiler","Flaps","Stabilizer","L Throttle","R Throttle"] },
      "lon_uw":    { "A": [[/*4x4*/]], "B": [[/*4x5*/]] },
      "lon_va":    { "A": [[/*4x4*/]], "B": [[/*4x5*/]] },
      "lon_va_SI": { "A": [[/*4x4*/]], "B_elev": [/*4*/], "B_elev_source": "linmodel|actuator-columns" },
      "eig_lon": [ { "re": 0, "im": 0 } ],
      "modes": {
        "SP": { "wn": 0, "zeta": 0, "period_s": 0, "lambda": { "re": 0, "im": 0 } },
        "PH": { "wn": 0, "zeta": 0, "period_s": 0, "lambda": { "re": 0, "im": 0 } }
      },
      "clean": { "ok": true, "reasons": [] }
    }
  ],
  "chosen_id": "cg21.99_tas087.47",
  "chosen_extra": {                         // only for chosen point (A-09)
    "dlinmod_full": { "A": [[]], "statenames": [], "B_act_elev_eomrows": [/*12*/], "B_act_unit": "deg?" }
  }
}
```

`gtm_probes.json` (tier 2): `{ "schema": "fml-probes/1", "probes": [ { "x_eom_nasa": [12], "elev_deg": 0, "throttle_pct": 0, "xdot_eom_nasa": [12] } ] }`.
