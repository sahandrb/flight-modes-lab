# Visual style guide — “engineering, never game-like”

Flight Modes Lab should look like **lab software or a NASA test report**, not a video game and not a cinematic
CGI trailer. These rules apply to the app, the renders, the animations and the YouTube material.

## Palette

| Role | Colour | Notes |
|---|---|---|
| Background, panels | neutral greys `#0D0F12` … `#3A3F44` | dark control-room panels, mid-grey tunnel |
| Text | `#E4E7EB` (primary), `#939BA5` (muted) | IBM Plex Sans / Plex Mono |
| **Short period (SP)** | muted orange `#C8742B` (UI) / `#EB9234` (renders) | always with the label “SP”, a ○ marker or solid line |
| **Phugoid (PH)** | muted teal `#2F8C8C` (UI) / `#3CB8AC` (renders) | always with the label “PH” or a distinct marker |
| Control / closed loop | dark grey `#3A3F44`, × marker, dashed | never a third accent colour |
| Smoke lines | thin white, slightly translucent | always labelled “schematic flow, not CFD” |

Two accents only. **No** glow, bloom, lens flare, neon, gradient skies, HUD styling or motion blur.
Every accent is paired with a non-colour cue so screenshots read in greyscale.

## Typography and numbers

- Every number carries a unit, with fixed decimals: α, θ, δe in deg (1 decimal); q in deg/s (1 decimal);
  V in m/s (2 decimals); time in s (2 decimals).
- Minimum 20 px text at 1080p in the app; 48 px safe margins for YouTube controls.
- The model label **“GTM 5.5 % dynamically scaled model”** is always visible.

## Orientation and theme

- **The aircraft's nose points to the left** in every side view (decided; applies to the app, renders and animations).
- The design previews use a dark control-room theme; the built app currently uses a light theme with the same two
  accents (SP orange, PH teal). Screenshots and previews are always labelled as such in the README.

## Camera and motion

- Calm, slow cameras: fixed side and chase presets; orbit only in the paused “enter the tunnel” mode.
- Nothing flashes faster than 150 ms. Slow motion or fast-forward is always labelled (e.g. “×0.5”, “×10”).

## Honesty labels

| Situation | Required label |
|---|---|
| Any render or mock-up made before the software exists | “Design preview — concept render (Blender)” |
| Numbers not yet validated against NASA's model | “illustrative” / “rough linearisation, not validated” |
| Smoke / streamlines | “schematic flow, not CFD” |
| Model-scale time | “model scale”; full-scale values marked “≈ full-scale equivalent (Froude scaling)” |
