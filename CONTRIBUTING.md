# Contributing to Flight Modes Lab

Thank you for your interest! The simulator exists (11 lessons: longitudinal, lateral-directional, LQR and Kalman
filter, plus a sandbox; English / Persian UI) but is **not validated against NASA's MATLAB/Simulink model** (see the [validation status](README.md#-validation-status) and the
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
pnpm test       # Vitest (39 tests): interpolation, engine vs Python reference, lesson acceptance, lateral,
                # LQR/KF vs SciPy, sandbox, Persian translation completeness
pnpm build      # type-check + static build
pnpm preview --port 4173 &   # then: pnpm test:e2e — Playwright smoke test (needs Chrome; CHROME=/path overrides)
```

The Python cross-check needs `numpy` and `scipy` (`python3 validation/gtm_ref.py && python3 validation/compare.py`).
`validation/COMPARISON.md` is generated — do not edit it by hand.

## Ground rules

- **Truth over polish.** Never present a mock-up, render or illustrative number as a result. Unknown values stay
  `TBD` until MATLAB output or a cited source settles them. Label every image as an *app screenshot* or a *design preview*.
- **Licence zones.** Anything derived from NASA GTM files goes in `data/gtm-nasa/` (NOSA 1.3) and gets a line in
  `CHANGELOG-MODIFICATIONS.md`. Everything else is MIT. Do not imply NASA endorsement.
- **Engineering look.** Neutral greys/whites and the fixed mode colours (short period orange, phugoid teal; lateral:
  Dutch roll plum, roll/spiral steel blue; Kalman-filter estimate olive), no glow or game styling.
- **Lesson text.** New or changed lesson and UI strings need a Persian translation (`tools/i18n/`); `tests/i18n.test.ts`
  fails on missing ones.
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
