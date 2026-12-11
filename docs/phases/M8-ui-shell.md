# M8 — Views, drawer, presenter dock and shortcuts

> **Status:** ✅ built (unvalidated against MATLAB/Simulink) · **Estimate:** ~1.25 weeks part-time · **Runs on:** laptop (Cursor) · **Depends on:** M6, M7

[← all phases](README.md) · [project README](../../README.md)

## Goal

The full application shell: control-room monitor view (default), "enter the tunnel" (pause + orbit), free-flight toggle, focus mode, a five-tab bottom drawer, the presenter dock, every keyboard shortcut, URL state and an OBS-friendly recording mode.

## Why it matters

Built for teaching on camera: every action is one key, nothing flashes, and a shared link reproduces the exact screen.

## Method

- Zustand slices (playback, view, lesson, controller, display) with transient subscriptions.
- Hash URL state: `#/l/<lesson>/s/<step>?view=…&cam=…&fs=…&ctl=…`.
- Recording mode: hidden cursor, deterministic playback, 48 px safe margins, ≥ 20 px text at 1080p.

## Deliverables

- `app/ui/` Drawer, PresenterDock, Panels, PredictCard, TakeawayCard, Shortcuts, urlState
- e2e tests for every shortcut

## Definition of done

- [ ] entering/leaving the tunnel restores playback time exactly
- [ ] shared URL reproduces the screen (< 0.5 % diff)
- [ ] 60 s OBS test recording at 1080p60 with no dropped frames

## Risks and how they are handled

- Keyboard conflicts with browser shortcuts → no reserved combos, e2e coverage.


## As built (December 2026)

> The sections above are the original plan; this section is the current status.

- 16:9 stage, top bar, monitor, presenter dock, drawer, lesson menu, Model & Sources page, keyboard shortcuts (`?`), side / chase cameras, enter-the-tunnel orbit, URL hash state.

---
<sub>Source: the Flight Modes Lab build kit (milestone prompt M8). Numbers marked TBD in the kit are settled by MATLAB output or a cited check, never by guessing.</sub>
