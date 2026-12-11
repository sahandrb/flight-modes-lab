# Contributing to Flight Modes Lab

Thank you for your interest! The project is in its **design phase**: no simulator code exists yet
(see the [roadmap](README.md#-roadmap)). The most useful contributions right now are:

1. **Physics review** — equations, sign conventions, scaling, lesson claims. Open a
   *Physics discrepancy* issue with a reference (paper, textbook, NASA data file).
2. **Teaching feedback** — is a lesson's *Predict* question clear? Is the takeaway true and memorable?
3. **Documentation fixes** — typos, broken links, unclear wording.

## Ground rules

- **Truth over polish.** Never present a mock-up, render or illustrative number as a result. Unknown values stay
  `TBD` until MATLAB output or a cited source settles them.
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
