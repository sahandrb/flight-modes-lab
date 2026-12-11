# ADR-0002 — Schematic potential-flow smoke instead of CFD (MVP)

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** @sahandrb

## Context

Smoke lines in the tunnel are central to the look: they must tilt with α, show upwash/downwash and visibly kick when a
gust passes, at 60 fps in a browser on an integrated GPU. The lessons are about **flight modes**, not aerodynamics, so
the flow picture supports intuition but is not itself a teaching claim.

## Options considered

1. **Real-time CFD in the browser** — not feasible at the required frame rate and fidelity.
2. **Pre-computed CFD (e.g. OpenFOAM RANS) at α = −2…12° in 2° steps, interpolated in α** — physically richer
   (real wake, viscous effects); costs roughly 1.5–2 extra weeks (meshing, convergence, export), adds large assets.
3. **Potential-flow surrogate** — a Rankine-type body (source–sink) for the fuselage plus horseshoe vortices for wing
   and tail, circulation from the GTM $C_L(\alpha)$ table; streamlines traced and checked against the surface.

## Decision

Use **option 3** in the MVP and always label it **“schematic flow, not CFD”**. Keep option 2 as a possible phase-2
extension, limited to the “enter the tunnel” view.

## Consequences

- Qualitatively correct cues: stagnation/divergence at the nose, upwash ahead of and downwash behind the wing growing
  with lift, tip-vortex roll-up, gust kinks.
- No separation, viscous wake, or tunnel-wall effects — documented on screen and in the README.
- Cheap enough to recompute per α and per gust frame; no large binary assets.
- An automated check rejects any streamline that touches or passes through the aircraft surface.
