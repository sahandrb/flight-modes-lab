# ADR-0004 — Aircraft-agnostic 6-DOF engine core with a GTM-only adapter

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** @sahandrb

## Context

The lessons only show the 4 × 4 longitudinal model, but that model must come from a **nonlinear 6-DOF** simulation to
be credible (trim, nonlinear vs linear comparison, gusts through the air-relative velocity). The reference aircraft is
the NASA GTM ([ADR-0001](0001-gtm-as-reference-aircraft.md)), whose data sit in a separate licence zone
([ADR-0003](0003-nosa-licence-zone.md)). The project is **GTM-only**: no second aircraft is planned. The question here is
purely how to structure the code.

## Options considered

1. **GTM-specific simulator** — fastest to write; locks the engine to one aircraft and mixes MIT and NOSA code.
2. **Generic engine + aircraft adapter interface** — the engine knows only rigid-body dynamics, atmosphere, frames,
   integration, trim, linearisation and modal analysis; each aircraft supplies forces, moments, mass properties and
   limits through an adapter.

## Decision

Use **option 2**, for structure and licensing rather than for a future fleet. `src/core` defines a `VehicleModel`
interface (`src/core/vehicle.ts`); the GTM adapter that implements it lives in `data/gtm-nasa/adapter/`.

## Consequences

- The MIT engine stays free of NASA-derived code; the NOSA boundary is a folder boundary.
- The engine can be tested in isolation (synthetic vehicle models) and the GTM data can be audited as one unit. This is
  not a promise to add other aircraft.
- The state vector (12 rigid-body states as built; an engine state was considered but not modelled) and sign
  conventions are fixed globally and documented.
- Slight overhead of an interface call per derivative evaluation (budget: `derivatives()` < 5 µs).
