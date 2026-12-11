# ADR-0003 — Isolate NASA-derived material in a NOSA 1.3 zone

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** @sahandrb

## Context

`GTM_DesignSim` is released under the **NASA Open Source Agreement 1.3**. NOSA requires, among other things, the full
agreement text with redistributions (§3A), the NASA copyright notice (§3B), a record of modifications (§3C) and no
implied endorsement (§3E). It is not compatible with simply relicensing derived files as MIT. The rest of the project
should be MIT so others can reuse the engine freely.

## Options considered

1. **Everything under NOSA** — simple, but makes the generic engine and docs needlessly restrictive.
2. **Vendor nothing; download NASA data at build time** — clean repo, but reproducibility and CI depend on an
   external repository.
3. **A dedicated zone `data/gtm-nasa/` under NOSA 1.3; everything else MIT.** The zone holds unmodified originals
   (with sha256), converted tables, the GTM-specific adapter code and the golden MATLAB outputs.

## Decision

Use **option 3**, conservatively placing *anything* derived from the NASA files — including the GTM adapter and golden
data — inside the NOSA zone. NASA's MATLAB/Simulink code itself is **not** vendored; our MIT scripts only call a local clone.

## Consequences

- The zone always contains `LICENSE-NOSA-1.3.txt` (byte-identical to NASA's `lic.txt`), `NOTICE.md` (NASA notice
  verbatim), `CHANGELOG-MODIFICATIONS.md`, `README.md`, and `source/SOURCE.md`.
- The deployed site is a “Larger Work” and must serve the NOSA text and notice (planned Model & Sources page).
- Wording rule: “based on data from NASA's Generic Transport Model (GTM_DesignSim, LAR-17625-1)”. Never
  “NASA simulator” or “NASA-approved”; no NASA logo as branding.
- This is an engineering judgement, not legal advice.
