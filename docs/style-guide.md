# Visual style guide — “engineering, never game-like”

Flight Modes Lab should look like **lab software or a NASA test report**, not a video game and not a cinematic
CGI trailer. These rules apply to the app, the renders, the animations and the YouTube material.

## Palette

| Role | Colour | Notes |
|---|---|---|
| Background, panels | charcoal `#0F1216` (tunnel, stage), panels `rgba(16,19,24,.86–.95)` / `#14181F`, borders `rgba(255,255,255,.12)` | dark wind tunnel with a subtle wall and floor grid, dark translucent panels |
| Text | `#E8EDF2` (primary), `#9AA5B1` (muted) | IBM Plex Sans / Plex Mono |
| **Short period (SP)** | warm orange `#E08A3C` (UI) / `#EB9234` (renders) | always with the label “SP”, a ○ marker or solid line |
| **Phugoid (PH)** | teal `#4ECDC4` (UI) / `#3CB8AC` (renders) | always with the label “PH” or a distinct marker |
| Control / closed loop | light ink `#E8EDF2`, × marker, dashed | never a third accent colour |
| Lateral modes | Dutch roll plum `#A98BC4`, roll / spiral steel blue `#7FA3C8` | lightened for contrast on the dark theme |
| Aircraft | matte light grey `#CFD3D7` | no gloss, no reflections |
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
- The built app uses the dark wind-tunnel theme (charcoal tunnel, white smoke lines, light-grey aircraft, dark
  translucent panels) with the same accents (SP orange, PH teal). Comparison and reference traces are dim grey; the
  live trace is bright.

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
