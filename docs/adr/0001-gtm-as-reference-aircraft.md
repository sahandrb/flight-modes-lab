# ADR-0001 — NASA GTM (AirSTAR T2) as the reference aircraft

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** @sahandrb

## Context

The simulator needs one aircraft with a **complete, public, research-grade** nonlinear model: aerodynamic tables,
mass properties, and an independent reference implementation to validate against. The project is also a portfolio
piece for graduate applications abroad, so the subject should read as clearly **civil** aerospace research.

## Options considered

1. **F-16 (Stevens & Lewis / NASA TP-1538 data)** — the classic textbook nonlinear model, widely re-implemented.
   Pros: famous, well documented. Cons: a military fighter as the face of the project; its modes do not represent
   the transport-aircraft dynamics most flight-dynamics courses teach first.
2. **Boeing 747 (Heffley & Jewell / NASA CR-2144 stability derivatives)** — linear derivatives only; no
   nonlinear tables or reference simulation.
3. **NASA Generic Transport Model (GTM, AirSTAR T2)** — NASA's public `GTM_DesignSim` (NOSA 1.3) ships the
   aerodynamic database (α −5…85°, β ±45°), mass/geometry parameters, and Simulink `trimgtm`/`linmodel` scripts;
   the configuration is a generic twin-jet transport, documented in several NASA papers.

## Decision

Use the **NASA GTM T2** as the default and reference aircraft. The project name stays neutral (“Flight Modes Lab”).

## Consequences

- Validation has a first-class reference: NASA's own trim and linearisation (milestones M1 and M4).
- The model is a **5.5 % dynamically scaled** aircraft, so modes run ≈ 4.3 × faster than full scale; the app needs a
  visible scale label and a full-scale-time toggle (see README, “5.5 % scale vs full scale”).
- The Simulink EOM is not documented line-by-line; it must be reconstructed from the papers and a MATLAB audit (M1, M3).
- NASA material must stay in a NOSA zone ([ADR-0003](0003-nosa-licence-zone.md)).
- **GTM only.** No second aircraft is planned; the F-16 and 747 appear above only as the alternatives that were considered and rejected.

## References

- NASA GTM_DesignSim, <https://github.com/nasa/GTM_DesignSim>
- Jordan et al. 2004, 2005; Foster et al. 2005; Murch & Foster 2007; Cunningham et al. 2011 (see `docs/references.md`).
