## Summary

<!-- What does this PR change, and why? Link the issue (Closes #…) and the milestone (M0–M10). -->

## Type of change

- [ ] `feat` — new capability
- [ ] `fix` — bug fix
- [ ] `docs` — documentation only
- [ ] `test` / `ci` / `chore`
- [ ] physics or numerics change (fill in the section below)

## Physics and validation

<!-- Required for any change that can alter a displayed number. -->
- How was it validated? (golden test vs NASA trimgtm/linmodel · analytic check · reference)
- Tolerances used, and whether any golden tolerance changed (with reason in `docs/validation-report.md`):

## Checklist

- [ ] `pnpm check` passes locally (lint, typecheck, tests)
- [ ] No hard-coded physics numbers in `src/app` — values come from the engine or golden data
- [ ] NASA-derived files stay in `data/gtm-nasa/` and `CHANGELOG-MODIFICATIONS.md` is updated
- [ ] No wording that implies NASA endorsement
- [ ] Visual changes follow the engineering style (greys/whites, SP orange, PH teal, no glow) — screenshot attached
- [ ] Mock-ups / renders are labelled as design previews; illustrative numbers are marked as such
- [ ] `CHANGELOG.md` updated under **Unreleased**
