# M0 — Repository, licence zones and CI

> **Status:** ✅ built — no CI workflow yet · **Estimate:** ~0.5 weeks part-time · **Runs on:** laptop (Cursor) · **Depends on:** —

[← all phases](README.md) · [project README](../../README.md)

## Goal

An empty but correctly structured repository that builds, lints, type-checks and tests on Windows and in GitHub Actions — with the MIT / NOSA / 3D-asset licence zones in place from day one.

## Why it matters

Scientific software lives or dies on reproducibility. Locking the structure, the licence boundaries and the CI gates *before* the first line of physics means every later milestone is checked automatically.

## Method

- TypeScript (strict) + Vite single package, pnpm via corepack.
- `src/core/` is framework-free (no DOM, React or three.js) — enforced by a lint rule and a purity test that must fail when React is imported there.
- `data/gtm-nasa/` created from the NOSA templates; originals stored byte-identical with `.gitattributes` `-text`.
- CI on Ubuntu + Windows: lint, typecheck, unit tests, build, and a data-integrity (sha256) job.

## Deliverables

- `.github/workflows/ci.yml`, `.editorconfig`, `.gitattributes`, `.gitignore`
- `LICENSE` (MIT), `NOTICE.md`, `data/gtm-nasa/` (NOSA 1.3 text, NASA notice, change log, README, `source/SOURCE.md`)
- Project rules for the coding agent (`.cursor/rules/`)

## Definition of done

- [ ] `pnpm check` and `pnpm build` pass on Windows
- [ ] the core-purity test fails on a deliberate React import
- [ ] `git check-attr` shows the NASA originals as binary-safe
- [ ] CI green on both OSes

## Risks and how they are handled

- Windows path / line-ending issues → `.gitattributes` and `.editorconfig` from the start.


## As built (December 2026)

> The sections above are the original plan; this section is the current status.

- Repository scaffold, MIT root licence and the NOSA 1.3 zone `data/gtm-nasa/` with NASA sources copied unmodified (sha256 verified, see `data/gtm-nasa/source/SOURCE.md`).
- Issue forms, PR template, CHANGELOG, ADRs, CITATION.cff and contributing guide are in place.
- **Not done:** the CI workflow (lint, typecheck, tests, build, data-integrity job) has not been written; tests and build run locally with `pnpm test` / `pnpm build`.

---
<sub>Source: the Flight Modes Lab build kit (milestone prompt M0). Numbers marked TBD in the kit are settled by MATLAB output or a cited check, never by guessing.</sub>
