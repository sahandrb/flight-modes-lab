# ADR-0004 — Aircraft-agnostic 6-DOF engine with per-aircraft adapters

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** @sahandrb

## Context

The lessons only show the 4 × 4 longitudinal model, but that model must come from a **nonlinear 6-DOF** simulation to
be credible (trim, nonlinear vs linear comparison, gusts through the air-relative velocity). The reference aircraft is
the NASA GTM ([ADR-0001](0001-gtm-as-reference-aircraft.md)), whose data sit in a separate licence zone
([ADR-0003](0003-nosa-licence-zone.md)). Other aircraft may follow.

## Options considered

1. **GTM-specific simulator** — fastest to write; locks the engine to one aircraft and mixes MIT and NOSA code.
2. **Generic engine + aircraft adapter interface** — the engine knows only rigid-body dynamics, atmosphere, frames,
   integration, trim, linearisation and modal analysis; each aircraft supplies forces, moments, mass properties and
   limits through an adapter.

## Decision

Use **option 2**. `src/core` defines an `Aircraft` interface and a registry; the GTM adapter lives in
`data/gtm-nasa/adapter/`.

## Consequences

- The MIT engine stays free of NASA-derived code; the NOSA boundary is a folder boundary.
- A later aircraft (e.g. the F-16 model) is a new adapter plus golden data, not a new simulator.
- The 13-state vector (12 rigid-body + 1 engine state) and sign conventions are fixed globally and documented.
- Slight overhead of an interface call per derivative evaluation (budget: `derivatives()` < 5 µs).
