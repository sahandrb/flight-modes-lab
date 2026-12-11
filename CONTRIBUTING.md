# Contributing to Flight Modes Lab

Thank you for your interest! A first version of the simulator exists but is **not validated against NASA's
MATLAB/Simulink model** (see the [validation status](README.md#-validation-status) and the
[roadmap](README.md#-roadmap)). The most useful contributions right now are:

1. **Physics review** — equations, sign conventions, scaling, lesson claims, and especially the six flagged
   mismatches against NASA's example plots at α = 6°, 8°, 10°. Open a *Physics discrepancy* issue with a reference
   (paper, textbook, NASA data file).
2. **MATLAB golden run (phase M1)** — if you have MATLAB and Simulink, running NASA's `trimgtm` / `linmodel` at
   45 m/s and 33.5 m/s would settle the open question; see `docs/buildkit/matlab/`.
3. **Teaching feedback** — is a lesson's *Predict* question clear? Is the takeaway true and memorable?
4. **Documentation fixes** — typos, broken links, unclear wording.

## Development setup

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm test       # Vitest: interpolation, engine vs Python reference, lesson acceptance
pnpm build      # type-check + static build
```

The Python cross-check needs `numpy` and `scipy` (`python3 validation/gtm_ref.py && python3 validation/compare.py`).
`validation/COMPARISON.md` is generated — do not edit it by hand.

## Ground rules

- **Truth over polish.** Never present a mock-up, render or illustrative number as a result. Unknown values stay
  `TBD` until MATLAB output or a cited source settles them. Label every image as an *app screenshot* or a *design preview*.
- **Licence zones.** Anything derived from NASA GTM files goes in `data/gtm-nasa/` (NOSA 1.3) and gets a line in
  `CHANGELOG-MODIFICATIONS.md`. Everything else is MIT. Do not imply NASA endorsement.
- **Engineering look.** Neutral greys/whites, two accents only (short period orange, phugoid teal), no glow or game styling.
- **Units.** SI internally; degrees only for display. Every displayed number carries its unit.

## Commits and pull requests

- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `test:`, `chore:`, `ci:`,
  with a scope where helpful (`feat(core): …`, `docs(adr): …`).
- One logical change per commit. Reference the milestone (M0–M10) in the body when relevant.
- PRs follow the [pull-request template](.github/PULL_REQUEST_TEMPLATE.md); physics changes must state how they were
  validated (golden test, analytic check, or reference).

## Architecture decisions

Significant choices are recorded as ADRs in [`docs/adr/`](docs/adr/README.md). Propose a new one by copying
`docs/adr/0000-template.md` in your PR.
