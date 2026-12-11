# Assets

| Folder | Contents | Licence |
|---|---|---|
| `nasa/` | NASA photographs of the real GTM / AirSTAR | NASA media guidelines — see [`nasa/CREDITS.md`](nasa/CREDITS.md) |
| `model/` | renders of the rebuilt GTM T2 model and the photo comparison | MIT (our renders); the comparison figure contains NASA photos credited in `nasa/CREDITS.md` |
| `tunnel/` | wind-tunnel concept renders and the α-sweep contact sheet | MIT |
| `lessons/` | lesson screen mock-ups (numbers illustrative) | MIT |
| `anim/` | animated GIFs (+ MP4 masters) rendered with Blender 4.5 (Cycles) and composed with Python/PIL + ffmpeg | MIT |
| `social-preview.png` | 1280 × 640 GitHub social preview | MIT |

**Status of every image here: design preview / concept render.** None of them is a screenshot of running software,
because the software does not exist yet. Numbers shown in mock-ups and animations come from a rough, unvalidated
linearisation of the NASA tables and are illustrative only.

Render pipeline: a parametric Blender build of the GTM T2 (dimensions from NASA `AC_baseparams_T2.m`), a tunnel
scene, and a potential-flow surrogate (Rankine-type body + horseshoe vortices, circulation from the GTM C_L(α) table)
for the schematic smoke. Each streamline is checked automatically so that none passes through the aircraft surface.
