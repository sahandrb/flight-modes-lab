<div align="center">

# Flight Modes Lab

**An interactive 6-DOF wind-tunnel simulator for seeing — not just solving — the longitudinal flight modes of a transport aircraft.**

*Short period · Phugoid · State space · Pole placement · Gusts — on the NASA Generic Transport Model (AirSTAR T2, 5.5 % dynamically scaled).*

<!-- status -->
![status](https://img.shields.io/badge/status-in%20development-C8742B?style=flat-square)
![phase](https://img.shields.io/badge/built-M0%2C%20M2%E2%80%93M10%20(unvalidated)-3A3F44?style=flat-square)
![validation](https://img.shields.io/badge/MATLAB%2FSimulink%20validation-pending-C8742B?style=flat-square)
![code licence](https://img.shields.io/badge/code-MIT-2F8C8C?style=flat-square)
![data licence](https://img.shields.io/badge/NASA%20GTM%20data-NOSA%201.3-6B7280?style=flat-square)
![stack](https://img.shields.io/badge/stack-TypeScript%20%C2%B7%20React%20%C2%B7%20three.js-3A3F44?style=flat-square)

<br/>

<img src="docs/screenshots/07-L5-sas-on.png" width="880" alt="App screenshot: Lesson 5, stability augmentation with the SAS on. The GTM model sits on its pitch gimbal in the tunnel with schematic smoke lines; the right-hand panels show the s-plane with open- and closed-loop poles, eigenvector bars and time histories."/>

<sub><b>App screenshot</b> (headless capture of the running app, Lesson 5, SAS on). Numbers are computed by the engine and are <b>unvalidated</b> — NASA MATLAB/Simulink validation is pending. Smoke lines are a schematic potential-flow surrogate, <b>not CFD</b>.</sub>

</div>

---

> [!IMPORTANT]
> **Honest status (12 December 2026):** the simulator now **exists and runs** — a TypeScript 6-DOF engine, trim and linearisation, six lessons and a 3-D tunnel scene (phases M0 and M2–M10, see the [roadmap](#-roadmap)).
> **It has _not_ been validated against NASA's MATLAB/Simulink model.** That run (phase M1: NASA `trimgtm` / `linmodel`) is **pending**, so every number the app shows is **unvalidated**. What *has* been checked is summarised in [Validation status](#-validation-status).
> Images are labelled: **app screenshot** = captured from the running app; **design preview** = concept render or mock-up made *before* the app existed (its numbers are not the app's).

## Why this project

Every aerospace student meets the short-period and phugoid modes as two pairs of complex numbers on a page. Very few ever *see* them: the nose nodding in a fraction of a second, the slow roller-coaster exchange of speed and height, the poles sliding left when a controller is switched on.

**Flight Modes Lab** turns the textbook state-space model into something you can watch, pause and walk around:

- a **nonlinear 6-DOF engine** (12 states, RK4 at 200 Hz) built on NASA's public GTM aerodynamic database,
- **trim and numerical linearisation** to the familiar 4 × 4 longitudinal model $\dot{x} = Ax + Bu$, $x = [V,\ \alpha,\ q,\ \theta]^\mathsf{T}$, $u = \delta_e$,
- a **virtual wind tunnel** where the model pitches on a gimbal at its CG and thin smoke lines respond to α and gusts,
- **six 2–3 minute lessons**, each opening with a *Predict* question and closing with a one-line takeaway,
- numbers that come **from the engine, never typed in** — and that are meant to be checked against NASA's own Simulink trim/linearisation (that check is still **pending**).

It is designed for two audiences at once: **students and professors** who want rigorous, verifiable numbers, and **YouTube viewers** who need to *see* the physics in a calm, engineering-style picture — never a game.

## Contents

- [The app](#-the-app)
- [Run it](#-run-it)
- [Validation status](#-validation-status)
- [The real aircraft](#-the-real-aircraft-nasa-airstar-gtm-t2)
- [Our digital twin](#-our-digital-twin)
- [Virtual wind tunnel](#-virtual-wind-tunnel)
- [5.5 % scale vs full scale](#-55--scale-vs-full-scale)
- [The six lessons](#-the-six-lessons)
- [Phases as super-projects (M0–M10)](#-phases-as-super-projects)
- [Architecture](#-architecture)
- [Roadmap](#-roadmap)
- [References](#-references) · [Licensing](#-licensing) · [Citing](#-citing) · [Author](#-author)

---

## 🖥 The app

What exists today (all of it runs in the browser, no server):

- **Engine** (`src/core`, MIT): flat-Earth 6-DOF rigid-body equations of motion, 12 states, RK4 at 200 Hz; GTM T2 aero tables, engine thrust model, NASA default mass / inertia / CG and an 800 ft atmosphere (adapter in the NASA zone `data/gtm-nasa/`).
- **Analysis**: level-flight Newton trim, numerical linearisation (12 × 12 central differences, then the 4 × 4 longitudinal model $x=[V,\alpha,q,\theta]$, $u=\delta_e$), modal decomposition, pure-mode initial conditions, Ackermann pitch SAS ($A\to A-BK$) and a 1−cos vertical gust.
- **Six lessons** computed live from the engine, a **3-D wind-tunnel scene** (model on a pitch gimbal at the CG, nose to the left, schematic smoke) and a **free-flight view** for the phugoid.
- **Widgets**: s-plane with ζ rays, eigenvector bars, time plots, equation card, elevator inspector, controller diagram, presenter dock, drawer, keyboard shortcuts (`?`), URL state.

> [!IMPORTANT]
> **Known limitations of this first version:** lateral-directional trim is not modelled (the nonlinear runs freeze the lateral states); engine spool lag is not modelled (throttle is held at trim); the engine runs on the main thread (no Web Worker yet); the elevator hinge sign has **not** been verified in a large-deflection render; and the smoke is a schematic surrogate, not CFD. Full list: [`docs/PROGRESS.md`](docs/PROGRESS.md).

### App screenshots

Captured headlessly from the built app at 1920 × 1080 by [`tools/shoot.mjs`](tools/shoot.mjs). **These are the real UI** (light theme); the dark mock-ups further down are earlier design previews.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/01-menu.png" alt="App screenshot: lesson menu"/></td>
<td width="50%"><img src="docs/screenshots/02-L1-trim.png" alt="App screenshot: Lesson 1, trim and state space"/></td>
</tr>
<tr>
<td><sub><b>App screenshot</b> — lesson menu.</sub></td>
<td><sub><b>App screenshot</b> — Lesson 1, the trimmed model in the tunnel.</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/03-L2-splane.png" alt="App screenshot: Lesson 2, the s-plane with short-period and phugoid poles"/></td>
<td><img src="docs/screenshots/04-L3-pure-sp.png" alt="App screenshot: Lesson 3, pure short-period excitation"/></td>
</tr>
<tr>
<td><sub><b>App screenshot</b> — Lesson 2, eigenvalues on the s-plane.</sub></td>
<td><sub><b>App screenshot</b> — Lesson 3, pure short-period start (linear model).</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/05-L3-phugoid-free.png" alt="App screenshot: Lesson 3, pure phugoid in the free-flight view"/></td>
<td><img src="docs/screenshots/06-L4-modal.png" alt="App screenshot: Lesson 4, modal decomposition with short-period and phugoid ghosts"/></td>
</tr>
<tr>
<td><sub><b>App screenshot</b> — Lesson 3, pure phugoid in the free-flight view (altitude axis stretched, aircraft not to scale).</sub></td>
<td><sub><b>App screenshot</b> — Lesson 4, modal decomposition with SP / PH ghosts.</sub></td>
</tr>
<tr>
<td colspan="2"><img src="docs/screenshots/08-L6-gust-chase.png" alt="App screenshot: Lesson 6, vertical gust response in the chase camera"/></td>
</tr>
<tr>
<td colspan="2"><sub><b>App screenshot</b> — Lesson 6, 1−cos gust, chase camera.</sub></td>
</tr>
</table>

### App screenshot vs design preview

| Label used in this README | What it is | Numbers shown |
|---|---|---|
| **App screenshot** | captured from the running app (`docs/screenshots/`) | computed by the engine; **unvalidated** |
| **Design preview** | Blender concept render, animation or UI mock-up (`docs/assets/`) made before the app existed | illustrative only (from an early rough script); **superseded** by the app's numbers |

The design previews use a dark control-room theme and a slightly different layout; the built app is lighter and simpler. Both are kept on purpose: the previews document the original design intent.

---

## 🚀 Run it

Requirements: **Node.js** (tested with v24) and **pnpm** (tested with 10.x). No GPU is required; the 3-D scene runs on WebGL in any current browser.

```bash
git clone https://github.com/sahandrb/flight-modes-lab.git
cd flight-modes-lab
pnpm install
pnpm dev            # http://localhost:5173 — pick a lesson from the menu
```

| Command | What it does |
|---|---|
| `pnpm test` | engine and lesson acceptance tests (Vitest): table interpolation against SciPy fixtures, trim + linear model against the independent Python reference, then per-lesson checks (trim residual, eigenvectors, pure modes, modal sum, SAS pole placement, gust) |
| `pnpm build` | type-check and build the static site into `dist/` (`pnpm preview` serves it) |
| `python3 validation/gtm_ref.py` | independent Python re-implementation of the NASA model → `validation/reference_python.json` (needs `numpy`, `scipy`) |
| `pnpm vitest run tests/validation-export.test.ts` | export the app engine's numbers → `validation/engine_output.json` |
| `python3 validation/compare.py` | regenerate [`validation/COMPARISON.md`](validation/COMPARISON.md) |
| `node tools/shoot.mjs http://localhost:4173/` | regenerate `docs/screenshots/` (needs Chrome; run `pnpm preview` first) |

Useful keys in the app: `→` / `←` next / previous step, `Space` play / pause, `V` enter the tunnel, `T` tunnel ↔ free flight, `C` SAS on/off, `G` gust (Lesson 6), `S` full-scale time, `Z` / `X` modal ghosts, `D` drawer, `?` all shortcuts. Every view has a shareable URL hash (`#/l/5/s/4?ctl=1`).

> There is **no hosted demo yet** (GitHub Pages is [planned](#planned-extras)); today you run it locally.

---

## 🔬 Validation status

> [!WARNING]
> **Not validated against NASA's MATLAB/Simulink model.** That comparison needs a MATLAB run of NASA's own `trimgtm` / `linmodel` (phase **M1**) and has **not** been done. Everything below is a *cross-check*, not a validation. All numbers the app shows are **unvalidated**.

**What the engine computes today** (NASA default configuration: 57.75 lb ≈ 26.2 kg, CG 21.99 % MAC, 800 ft, level flight, TAS = true airspeed):

| Condition | trim α | trim δe | throttle | short-period λ | SP ζ | phugoid period | phugoid ζ |
|---|---|---|---|---|---|---|---|
| **45 m/s** (the lessons' operating point) | 3.932° | 1.607° | 34.8 % | −3.335 ± 6.948 j | 0.433 | 24.41 s | 0.103 |
| 33.5 m/s | 8.007° | −1.417° | 30.6 % | −2.341 ± 3.470 j | 0.559 | 21.07 s | 0.049 |

*Unvalidated.* The 33.5 m/s row replaces the earlier rough numbers (α 6.57°, δe −0.71°, SP −2.64 ± 4.45 j) that appear inside some design previews: those came from a simplified early script (22.5 kg, no thrust or CG offsets) and are **superseded**.

**What has been checked — and how far to trust it**

1. **App engine vs an independent Python re-implementation** (`validation/gtm_ref.py`, written from NASA's Simulink files in NASA's own English units). Across 7 trim conditions × 7 quantities the TypeScript engine and the Python reference agree to about **10⁻⁷ relative** (largest 5 × 10⁻⁷). *This checks the implementation, not my reading of NASA's model: both were written from the same source files.*
2. **Chakraborty, Seiler & Balas (2011)** [[C11](#ref-c11)]: with the paper's own polynomial coefficients our equations reproduce its short-period eigenvalue, **−3.804 ± 6.443 i vs the paper's −3.80 ± 6.44 i (p. 22)**, and the $A_\text{sp}$, $B_\text{sp}$ entries to 3–4 digits. With NASA's raw tables in the paper's configuration the short-period frequency comes out ≈ 9 % higher (7.01 vs 6.44 rad/s); the paper itself quotes polynomial-fit errors of up to ≈ 9 %, which is the *suspected* cause (not verified further). Their configuration (22.5 kg) differs from NASA's default, so their numbers are not the lesson numbers.
3. **NASA's published example plots** (`example_plots.pdf`, generated by NASA's `trimgtm`/`linmodel`; values **read by eye** from the plots, uncertainty ≈ ±0.02 Hz SP, ±0.3° elevator): **agreement at α = 2° and 4°** (all 12 compared quantities within tolerance). **Six items are flagged as mismatches at α = 6°, 8° and 10°:**

   | α | quantity | NASA plot | this work |
   |---|---|---|---|
   | 6° | SP frequency | 1.02 Hz | 0.965 Hz |
   | 8° | SP frequency | 0.79 Hz | 0.731 Hz |
   | 8° | SP ζ | 0.46 | 0.505 |
   | 8° | phugoid frequency | 0.055 Hz | 0.0519 Hz |
   | 10° | SP frequency | 0.56 Hz | 0.608 Hz |
   | 10° | phugoid ζ | −0.035 | +0.030 |

   *Working explanation, **not proven**:* NASA's example trims sit exactly on breakpoints of the piecewise-linear aero tables, where the slope differs on each side. The app uses central differences (which average the two sides); NASA's `dlinmod` perturbation scheme is not documented in the repository. One-sided differences from the Python reference move the numbers toward NASA's — e.g. SP 1.029 Hz (backward) vs NASA 1.02 Hz at 6°, 0.787 vs 0.79 at 8° — but the picture is mixed at 8° (phugoid frequency) and 10° (the SP frequency is closer to the forward difference, the phugoid ζ to the backward one). Only the MATLAB run can settle it.

Everything is generated by `validation/compare.py` and listed in full in [`validation/COMPARISON.md`](validation/COMPARISON.md) (including the one-sided table). **Next step:** run NASA's `trimgtm` / `linmodel` at 45 m/s and 33.5 m/s in MATLAB and compare (phase M1, [plan](docs/phases/M1-matlab-validation.md); the prompt and golden-file schema are in [`docs/buildkit/matlab/`](docs/buildkit/matlab/)).

---

## ✈ The real aircraft: NASA AirSTAR GTM T2

<p align="center">
  <img src="docs/assets/nasa/airstar-t2-mobile-ops-station.jpg" width="880" alt="NASA's AirSTAR GTM T2 subscale jet transport model on the tarmac in front of the AirSTAR Mobile Operations Station truck"/>
  <br/><sub>The AirSTAR GTM T2, a 5.5 % dynamically scaled, remotely piloted twin-jet transport model, with the AirSTAR Mobile Operations Station. <b>Credit: NASA/Sean Smith</b> (NASA, <a href="https://www.nasa.gov/aeronautics/airstar-for-the-sake-of-pilots-and-passengers/">“AirSTAR: For the Sake of Pilots and Passengers”</a>, 2013).</sub>
</p>

The **Generic Transport Model (GTM)** is a NASA Langley Research Center research configuration representative of a twin-engine, swept-wing commercial transport. It was flown as part of **AirSTAR** (*Airborne Subscale Transport Aircraft Research*), a testbed built to study flight **beyond the normal envelope** — stall, upset and loss of control — conditions that are too dangerous to explore with full-scale manned aircraft [[J04](#ref-j04), [J05](#ref-j05)].

| | GTM T2 (AirSTAR) |
|---|---|
| Scale | 5.5 % **dynamically scaled** twin-jet transport [[J04](#ref-j04)] |
| Wingspan | 82 in (≈ 2.08 m) [[NASA GTM_DesignSim](https://github.com/nasa/GTM_DesignSim)] |
| Propulsion | two small turbojets |
| Piloting | remotely piloted from a mobile ground station with synthetic vision [[C11](#ref-c11)] |
| Research use | upset modelling, damage-tolerant and adaptive control laws; 58 research flights in 2010–2011 evaluating 10 control laws ([NASA, 2013](https://www.nasa.gov/aeronautics/airstar-for-the-sake-of-pilots-and-passengers/)) |
| Public model | **GTM_DesignSim** (LAR-17625-1), a MATLAB/Simulink simulation with the aerodynamic database, released by NASA under NOSA 1.3 |

<table>
<tr>
<td width="50%"><img src="docs/assets/nasa/LRC-2013-00796.jpg" alt="GTM wind-tunnel model on a ventral sting in the NASA Langley 12-Foot Low-Speed Tunnel, a technician adjusting the roll mechanism"/></td>
<td width="50%"><img src="docs/assets/nasa/LRC-2013-00797.jpg" alt="Close-up of the dark GTM wind-tunnel model tail and its bent ventral sting in the tunnel"/></td>
</tr>
<tr>
<td><sub>GTM wind-tunnel model on a ventral sting in the Langley 12-Foot Low-Speed Tunnel, roll-angle positioning. <b>NASA photo LRC-2013-00796</b>, Lee Pollard (NASA Image and Video Library).</sub></td>
<td><sub>Aft fuselage, tail and the ventral sting. <b>NASA photo LRC-2013-00797</b>, Lee Pollard (NASA Image and Video Library).</sub></td>
</tr>
<tr>
<td><img src="docs/assets/nasa/LRC-2013-00799.jpg" alt="Fluorescent tufts on the upper surface of the GTM wind-tunnel model wing"/></td>
<td><img src="docs/assets/nasa/airstar-pilot-station.jpg" alt="NASA research pilot flying the AirSTAR model from the mobile control station with synthetic-vision displays"/></td>
</tr>
<tr>
<td><sub>Fluorescent tufts on the wing — real flow visualisation, the idea our schematic smoke lines echo. <b>NASA photo LRC-2013-00799</b>, Lee Pollard.</sub></td>
<td><sub>Research pilot Dan Murri flies AirSTAR from the mobile station; flight test director Kevin Cunningham looks on. <b>Credit: NASA/Sean Smith</b> (<a href="https://archive.org/details/466197main_IOTW-airstar">NASA image, 2010</a>).</sub></td>
</tr>
</table>

**Why the GTM for this project?** It is one of very few aircraft with a *complete, public, research-grade* dynamic model — aerodynamic tables over α −5…85° and β ±45°, mass properties, and NASA's own trim and linearisation scripts to check against — and it is unambiguously **civil**. See [ADR-0001](docs/adr/0001-gtm-as-reference-aircraft.md).

> NASA photographs are used under NASA's media usage guidelines (generally not subject to copyright in the United States). Their use here does **not** imply endorsement by NASA. Full credits: [`docs/assets/nasa/CREDITS.md`](docs/assets/nasa/CREDITS.md).

---

## 🧩 Our digital twin

No accurate, freely licensed 3D model of the GTM existed, so the aircraft was **rebuilt from scratch in Blender** as a parametric, script-generated model (no third-party mesh). Dimensions come from NASA's public `GTM_DesignSim` configuration (`AC_baseparams_T2.m`) and published papers; the outline was traced from a published three-view and then **checked against NASA photographs**.

<p align="center">
  <img src="docs/assets/model/photo-comparison.jpg" width="880" alt="Side-by-side: NASA photos of the GTM model (left) and the rebuilt Blender model from a similar viewpoint (right)"/>
  <br/><sub><b>Left:</b> NASA photos — the 5.5 % GTM model (Murch &amp; Foster 2007, NASA LaRC) and LRC-2013-00796 (Lee Pollard). <b>Right:</b> our rebuilt model, similar viewpoints. <i>Design preview — concept render (Blender).</i></sub>
</p>

| Reference quantity | Value used | Source |
|---|---|---|
| Wing span $b$ | 82.19 in (6.8488 ft, 2.0875 m) | NASA `AC_baseparams_T2.m` |
| Wing area $S$ | 5.9018 ft² (0.5483 m²) | NASA `AC_baseparams_T2.m` |
| Mean aerodynamic chord $\bar c$ | 0.9153 ft (0.2790 m) | NASA `AC_baseparams_T2.m` |
| Engine position | $x=-51.9,\ y=\pm14.2,\ z=-7.71$ in | NASA `AC_baseparams_T2.m` |
| Fuselage length | ≈ 102 in | 0.055 × full-scale class length; Cunningham et al. 2011 give 8.5 ft |
| Origin / pivot | the CG (21.99 % MAC) — the tunnel pitch-gimbal axis | NASA `AC_baseparams_T2.m` |

<table>
<tr>
<td width="33%"><img src="docs/assets/model/ortho-side.jpg" alt="Orthographic side view of the rebuilt GTM model"/></td>
<td width="33%"><img src="docs/assets/model/ortho-top.jpg" alt="Orthographic top view of the rebuilt GTM model"/></td>
<td width="33%"><img src="docs/assets/model/ortho-front.jpg" alt="Orthographic front view of the rebuilt GTM model"/></td>
</tr>
<tr>
<td><sub>Side</sub></td><td><sub>Top</sub></td><td><sub>Front</sub></td>
</tr>
<tr>
<td><img src="docs/assets/model/engine-inlet-forward.jpg" alt="Engine nacelle check: inlet faces forward"/></td>
<td colspan="2"><img src="docs/assets/anim/elevator.gif" alt="Animated: the elevator deflecting between minus and plus 20 degrees about its hinge line"/></td>
</tr>
<tr>
<td><sub>Engine check: inlet forward, nozzle aft.</sub></td>
<td colspan="2"><sub>Elevator rotating about its true hinge line, δe = −20° … +20° (positive = trailing edge down); elevators shaded darker for visibility. <i>Design preview — concept render (Blender).</i></sub></td>
</tr>
</table>

**In the app:** the model ships as [`public/models/gtm_t2.glb`](public/models/ATTRIBUTION.md) (849 KB, MIT, see the attribution note), loaded by the three.js scene. **Convention (decided): the nose points to the left** in every side view, in the app and in the design previews alike; glTF axes are +X aft, +Y up, +Z left wing, origin at the CG.

**Model contract for the app** — the exported glTF has named nodes (`fuselage`, `wing_L/R`, `nacelle_L/R`, `stabilizer_L/R`, `elevator_hinge_L/R → elevator_L/R`, `fin`, `rudder_hinge → rudder`), metres, origin at the CG, and hinge empties so the app can rotate each surface about its real hinge axis.

<details>
<summary><b>Known simplifications (honest list)</b></summary>

- Nose, cockpit and tail cone are super-ellipse lofts traced from a small three-view, not production lines.
- Wing–body fairing, flap-track fairings and engine fan/spinner detail are simplified.
- The airfoil is a NACA-like section (t/c 15 / 12 / 10 % at root / kink / tip), not the real section.
- No windows, doors, logos or markings — it is a tunnel model, not a livery.
- The three-view used for tracing (Foster et al. 2005) has non-NASA co-authors, so it is used **only as a private tracing reference** and is not redistributed here.

</details>

---

## 🌬 Virtual wind tunnel

The scene is a calm, lab-like **low-speed test section** (4.42 × 6.63 m, i.e. 14.5 × 21.75 ft) with the model on a **ventral sting and pitch gimbal at the CG**, just like the NASA photos above. A smoke rake upstream releases thin white filaments that bend around the model.

<p align="center">
  <img src="docs/assets/anim/tunnel-orbit.gif" width="760" alt="Concept render: the rebuilt NASA GTM T2 model on a ventral sting in a virtual wind tunnel, camera orbiting while thin white schematic smoke lines flow around it"/>
  <br/><sub><b>Design preview — concept render (Blender), not an app capture.</b> Slow camera arc around the model on its sting, α = 6.6°. Smoke lines are a schematic potential-flow surrogate, <b>not CFD</b>. · <a href="docs/assets/anim/tunnel-orbit.mp4">MP4 version</a></sub>
</p>

<p align="center">
  <img src="docs/assets/anim/alpha-sweep.gif" width="880" alt="Animated: angle of attack sweeping from 0 to 12 degrees while the smoke lines rise ahead of the wing and fall behind it"/>
  <br/><sub>α sweep 0 → 12° at U∞ = 33.5 m/s: upwash ahead of the wing and downwash behind it grow with lift. Every frame re-traces the smoke. <i>Design preview — concept render (Blender).</i></sub>
</p>

<table>
<tr>
<td width="50%"><img src="docs/assets/tunnel/01-tunnel-side-default.jpg" alt="Control-room tunnel camera: side view of the model with annotations"/></td>
<td width="50%"><img src="docs/assets/tunnel/02-tunnel-3q-view.jpg" alt="Three-quarter tunnel camera view of the model and smoke lines"/></td>
</tr>
<tr>
<td><sub><b>Tunnel camera 1 (side)</b> — default view: α arc, CG / gimbal axis, elevator hinge, body axes.</sub></td>
<td><sub><b>Tunnel camera 2 (3/4)</b> — several smoke planes, spanwise.</sub></td>
</tr>
<tr>
<td><img src="docs/assets/tunnel/03-inside-tunnel-paused.jpg" alt="Enter-the-tunnel mode: paused, the camera is inside the test section"/></td>
<td><img src="docs/assets/tunnel/05-control-room-monitor.jpg" alt="Control-room monitor view with the tunnel feed and plots"/></td>
</tr>
<tr>
<td><sub><b>“Enter the tunnel”</b> — time pauses; orbit and zoom around the frozen model and frozen smoke.</sub></td>
<td><sub><b>Control-room monitor</b> — the default way the app is presented.</sub></td>
</tr>
</table>

<details>
<summary><b>α sweep and wing-tip vortex — static contact sheet</b></summary>
<p align="center"><img src="docs/assets/tunnel/alpha-sweep.jpg" width="880" alt="Contact sheet: side views at alpha 0, 4, 8 and 12 degrees plus downstream views of the tip vortex roll-up"/></p>
</details>

> [!NOTE]
> **The smoke is schematic, not CFD.** It is a *potential-flow surrogate* — a Rankine-type body for the fuselage plus horseshoe vortices for the wing and tail, with circulation set from the GTM $C_L(\alpha)$ table. It gets the qualitative picture right (stagnation and divergence at the nose, upwash/downwash growing with $C_L$, tip-vortex roll-up) but has **no separation, no viscous wake and no tunnel-wall effects**. Every streamline is automatically checked so that none passes through the aircraft surface. The app will always label it *“schematic flow, not CFD”*. A CFD-backed variant (pre-computed RANS fields interpolated in α) is a possible phase-2 extension — see [ADR-0002](docs/adr/0002-schematic-flow-not-cfd.md).

**Why a tunnel at all?** In a tunnel the model is held on a gimbal, so it can only rotate in pitch: the picture shows **α** directly, which is exactly what the short period is about. The **phugoid** needs the aircraft to *move* (speed and height), so it is shown in a free-flight view or a trajectory inset instead (see [Lesson 3](#lesson-3--pure-mode-excitation)).

---

## 📏 5.5 % scale vs full scale

The GTM T2 is **dynamically scaled**: geometry, mass and inertia were chosen so that, flown at the right speed, it reproduces the *motion* of a full-size transport — just faster [[J04](#ref-j04)]. For a model at geometric scale $n = 0.055$, Froude scaling gives

$$
k \;=\; \sqrt{\frac{1}{n}} \;=\; \sqrt{\frac{1}{0.055}} \;\approx\; 4.264,
\qquad
t_\text{full} = k\, t_\text{model},
\qquad
\omega_\text{full} = \frac{\omega_\text{model}}{k},
\qquad
V_\text{full} = k\, V_\text{model}.
$$

So **every mode of the model runs about 4.3 × faster** than on the aircraft it represents. Damping ratios $\zeta$ are dimensionless and do not change.

| What the engine computes for the model (**unvalidated**) | Full-scale equivalent ($\times k$ in time) |
|---|---|
| Tunnel speed 45 m/s (lesson operating point) | ≈ 192 m/s (≈ 373 kt) |
| Short-period damped period 0.90 s (λ = −3.335 ± 6.948 j) | ≈ 3.9 s |
| Phugoid period 24.4 s | ≈ 104 s |
| *Also at 33.5 m/s:* short period 1.81 s, phugoid 21.1 s | ≈ 7.7 s, ≈ 90 s |

<sub>Model-scale values are the engine's numbers from [Validation status](#-validation-status) and are **not yet validated against MATLAB/Simulink**; full-scale equivalents are those numbers multiplied by $k = 4.264$ (ζ unchanged). They replace the rough early figures (≈ 1.4 s and ≈ 17 s) used in the design previews.</sub>

**Full-scale-time toggle (`S` key, implemented):** the time axes of the plots (labelled *“s ≈ full-scale”*), the pole tooltips and a top-bar badge *“≈ full-scale time (Froude ×4.264)”* switch to full-scale equivalents. The physics is not recomputed — only the clock and the labels change. Not every readout follows the toggle yet (check the label next to each axis). The model label **“GTM 5.5 % dynamically scaled model”** is always visible, so nobody mistakes model-scale seconds for airliner seconds.

<sub>Caveats: Froude scaling matches gravity-to-inertia ratios, not Reynolds number, so the model's aerodynamics are valid for low Mach numbers only, and the published data, not the scaling law, decide the actual numbers.</sub>

---

## 🎓 The six lessons

Each lesson is **2–3 minutes**, advanced step by step with the → key, and follows the same rhythm:
**Predict** (a question asked out loud, no typing) → **watch** (tunnel + s-plane + time plots) → **one-line takeaway**.
Colours are fixed across the whole app: <img src="https://img.shields.io/badge/-short%20period-EB9234?style=flat-square" alt="short period orange" height="16"/> **short period (SP)** and <img src="https://img.shields.io/badge/-phugoid-3CB8AC?style=flat-square" alt="phugoid teal" height="16"/> **phugoid (PH)**, always paired with a label or marker so the screen still reads in greyscale.

Throughout, the longitudinal model is

$$
\dot{x} = A\,x + B\,\delta_e + B_g\, w_g,
\qquad
x = \begin{bmatrix} V & \alpha & q & \theta \end{bmatrix}^\mathsf{T},
$$

obtained by linearising the full nonlinear 6-DOF model about a trimmed flight condition.

> [!NOTE]
> Each lesson below shows an **app screenshot** (the real, built UI; numbers computed by the engine at 45 m/s, **unvalidated**) followed by its original **design preview** (a dark mock-up composed on Blender renders *before* the app existed; its numbers came from an early rough script at 33.5 m/s and are **illustrative only**, not the app's). Where they differ, the app screenshot is right and the design preview is not.

### Lesson 1 — Trim and state space

<p align="center">
  <img src="docs/screenshots/02-L1-trim.png" width="880" alt="App screenshot: Lesson 1, trim state in the tunnel"/>
  <br/><sub><b>App screenshot</b> — Lesson 1, trim state in the tunnel. Engine numbers, unvalidated.</sub>
</p>

<p align="center">
  <img src="docs/assets/lessons/01-trim-state-space.jpg" width="620" alt="Lesson 1 design preview: trimmed GTM in the tunnel with the state vector and readouts"/>
  <br/><sub><b>Design preview</b> (dark mock-up, early illustrative numbers — not the app).</sub>
</p>

**Idea.** Before anything can oscillate, the aircraft must be in equilibrium. *Trim* finds the angle of attack, elevator and thrust for which all forces and moments balance; the linear model only lives around that point.

$$
f(x_0, u_0) = 0,
\qquad
A = \left.\frac{\partial f}{\partial x}\right|_{x_0,u_0},
\qquad
B = \left.\frac{\partial f}{\partial u}\right|_{x_0,u_0}
$$

The engine computes $A$ and $B$ numerically with central differences, $h_i = 10^{-5}(1+|x_i|)$ — the same rule MATLAB's `linmod` uses — so the result can be compared one-to-one with NASA's `linmodel`.

- **Predict.** *If the tunnel speed drops 10 %, does the trim angle of attack go up or down?*
- **Watch.** Re-trim at $0.9\,V_0$: the model rotates to a higher α, the elevator moves further trailing-edge-up, the smoke tilts with it ($L = \tfrac12\rho V^2 S C_L$ must stay equal to the weight).
- **Takeaway.** *Trim is the operating point; the linear model only lives around it.*

### Lesson 2 — Eigenvalues and the s-plane

<p align="center">
  <img src="docs/screenshots/03-L2-splane.png" width="880" alt="App screenshot: Lesson 2, open-loop poles on the s-plane"/>
  <br/><sub><b>App screenshot</b> — Lesson 2, open-loop poles on the s-plane. Engine numbers, unvalidated.</sub>
</p>

<p align="center">
  <img src="docs/assets/lessons/02-eigenvalues.jpg" width="620" alt="Lesson 2 design preview: s-plane with short-period and phugoid pole pairs"/>
  <br/><sub><b>Design preview</b> (dark mock-up, early illustrative numbers — not the app).</sub>
</p>

**Idea.** The eigenvalues of $A$ are the aircraft's natural rhythms. A transport aircraft has two complex pairs in pitch: a fast, well-damped **short period** and a slow, lightly damped **phugoid**.

$$
\det(sI - A) = 0
\quad\Longrightarrow\quad
\lambda_{1,2} = -\zeta\,\omega_n \pm j\,\omega_n\sqrt{1-\zeta^2},
\qquad
T = \frac{2\pi}{\omega_n\sqrt{1-\zeta^2}},
\qquad
t_{1/2} = \frac{\ln 2}{\zeta\,\omega_n}
$$

- **Predict.** *Move the CG aft: do the short-period poles move toward or away from the imaginary axis?*
- **Watch.** An elevator pulse produces a fast wiggle plus a slow swell. Stepping the CG slider re-trims and re-linearises live; the poles animate on the s-plane. Hover any pole for $\lambda$, $\omega_n$, $\zeta$ and period.
- **Takeaway.** *Each complex pole pair is one mode: further left = dies faster, higher = oscillates faster.*

### Lesson 3 — Pure mode excitation

<p align="center">
  <img src="docs/screenshots/04-L3-pure-sp.png" width="880" alt="App screenshot: Lesson 3, pure short-period start (linear model)"/>
  <br/><sub><b>App screenshot</b> — Lesson 3, pure short-period start (linear model). Engine numbers, unvalidated.</sub>
</p>

<p align="center">
  <img src="docs/assets/lessons/03-pure-mode.jpg" width="620" alt="Lesson 3 design preview: exciting a single mode by starting along its eigenvector"/>
  <br/><sub><b>Design preview</b> (dark mock-up, early illustrative numbers — not the app).</sub>
</p>

**Idea.** The free response is a sum of modes, $x(t) = \sum_i c_i\, v_i\, e^{\lambda_i t}$. Start *exactly along one eigenvector* and only that mode moves:

$$
x_0 = \operatorname{Re}\!\left(\varepsilon\, v_\text{SP}\right)
\;\Rightarrow\;
x(t) = \operatorname{Re}\!\left(\varepsilon\, v_\text{SP}\, e^{\lambda_\text{SP} t}\right)
$$

<table>
<tr>
<td width="50%"><img src="docs/assets/anim/short-period.gif" alt="Animated: the model on its gimbal performs a decaying pitch oscillation while an orange alpha trace is drawn"/></td>
<td width="50%"><img src="docs/assets/anim/phugoid.gif" alt="Animated: a teal flight path slowly oscillating in height with the aircraft glyph following it"/></td>
</tr>
<tr>
<td><sub><b>Short period</b> — fast, well-damped pitch oscillation about the CG; V and θ barely move. Shown ×0.5 slow motion; the thin envelope is ±Δα₀·e<sup>σt</sup>. <i>Design preview; early illustrative numbers, not the app's.</i></sub></td>
<td><sub><b>Phugoid</b> — a slow exchange of speed and height at almost constant α. Shown ×10; altitude axis stretched. <i>Design preview; early illustrative numbers, not the app's.</i></sub></td>
</tr>
</table>

- **Predict.** *If we start exactly along the phugoid's eigenvector, will α oscillate much?*
- **Watch.** Pure SP (scaled to Δα₀ = 2°), then pure PH (scaled to ΔV₀ = 2 m/s), then an ordinary α-step that excites both. The phugoid is shown in the free-flight view (`T`; see the [app screenshot](docs/screenshots/05-L3-phugoid-free.png)), because a gimbal-mounted tunnel model cannot climb.
- **Takeaway.** *Start along an eigenvector and only that mode moves.*

### Lesson 4 — Modal decomposition

<p align="center">
  <img src="docs/screenshots/06-L4-modal.png" width="880" alt="App screenshot: Lesson 4, modal decomposition with SP and PH ghosts"/>
  <br/><sub><b>App screenshot</b> — Lesson 4, modal decomposition with SP and PH ghosts. Engine numbers, unvalidated.</sub>
</p>

<p align="center">
  <img src="docs/assets/lessons/04-modal-decomposition.jpg" width="620" alt="Lesson 4 design preview: total response split into short-period and phugoid ghosts"/>
  <br/><sub><b>Design preview</b> (dark mock-up, early illustrative numbers — not the app).</sub>
</p>

**Idea.** Any motion is the sum of modal contributions. With $V = [v_1 \cdots v_4]$ and modal coordinates $\eta = V^{-1}x$,

$$
x(t) = \underbrace{x_\text{SP}(t)}_{\text{fast}} + \underbrace{x_\text{PH}(t)}_{\text{slow}},
\qquad
\dot\eta = \Lambda\,\eta,\quad \Lambda = \operatorname{diag}(\lambda_i)
$$

Eigenvector *shapes* are shown as bars over $(\Delta V/V_0,\ \alpha,\ q\bar c/2V_0,\ \theta)$, normalised by the θ component, so you can read *which states each mode moves*.

- **Predict.** *Which mode is still moving after 3 seconds?*
- **Watch.** Two ghost aircraft — an orange SP ghost and a teal PH ghost — each move with their own modal part; the time plots split into SP + PH and the sum overlays the total exactly (linear model).
- **Takeaway.** *Any motion is a sum of modes, each with its own shape and rhythm.*

### Lesson 5 — Stability augmentation: A → A − BK

<p align="center">
  <img src="docs/screenshots/07-L5-sas-on.png" width="880" alt="App screenshot: Lesson 5, SAS on: closed-loop poles ×, open-loop ○"/>
  <br/><sub><b>App screenshot</b> — Lesson 5, SAS on: closed-loop poles ×, open-loop ○. Engine numbers, unvalidated.</sub>
</p>

<p align="center">
  <img src="docs/assets/lessons/05-sas.jpg" width="620" alt="Lesson 5 design preview: switching on feedback moves the short-period poles"/>
  <br/><sub><b>Design preview</b> (dark mock-up, early illustrative numbers — not the app).</sub>
</p>

**Idea.** Feedback rewrites the dynamics matrix. With state feedback $\delta_e = \delta_{e,\text{trim}} - K\,\Delta x$,

$$
\dot{x} = (A - BK)\,x,
\qquad
K = \begin{bmatrix}0 & 0 & 0 & 1\end{bmatrix}\mathcal{C}^{-1}\,\phi_d(A)
\quad\text{(Ackermann)},
\qquad
\mathcal{C} = \begin{bmatrix}B & AB & A^2B & A^3B\end{bmatrix}
$$

The app places the short-period pair at $\zeta_\text{SP} = 0.7$ with unchanged $\omega_{n,\text{SP}}$ and keeps the phugoid poles where they were. At the 45 m/s lesson point the Ackermann gain is $K = [0.000771,\ 0.207,\ -0.0795,\ 0.000883]$ in rad per (m/s, rad, rad/s, rad) — *engine output, unvalidated*. The older design preview shows only the simplest special case, a **pitch damper** $\delta_e = -K_q\,q$, to build intuition.

- **Predict.** *With feedback on, will the elevator move more or less after the same pulse?*
- **Watch.** Press `C`: poles animate from ○ (open loop) to × (closed loop); the controller block diagram shows live signals; the elevator gauge shows the extra feedback activity.
- **Takeaway.** *Feedback rewrites the A matrix — the poles go where we place them.*

<sub>Known artefact in the *design preview* above (not in the app): a stray horizontal orange line in its s-plane panel. It is an image-composition error, not a property of the design; the app screenshot has no such line.</sub>

### Lesson 6 — Gust response

<p align="center">
  <img src="docs/screenshots/08-L6-gust-chase.png" width="880" alt="App screenshot: Lesson 6, 1−cos gust, chase camera"/>
  <br/><sub><b>App screenshot</b> — Lesson 6, 1−cos gust, chase camera. Engine numbers, unvalidated.</sub>
</p>

<p align="center">
  <img src="docs/assets/lessons/06-gust.jpg" width="620" alt="Lesson 6 design preview: a vertical 1-cos gust passes and the smoke lines kink"/>
  <br/><sub><b>Design preview</b> (dark mock-up, early illustrative numbers — not the app).</sub>
</p>

**Idea.** A vertical gust changes the *air-relative* velocity, so it enters exactly like a sudden change in angle of attack. The classic discrete gust is the 1−cos shape:

$$
w_g(t) = \frac{W_g}{2}\left(1 - \cos\frac{2\pi V t}{L_g}\right),\quad 0 \le t \le \frac{L_g}{V},
\qquad
\Delta\alpha_g \approx \frac{w_g}{V},
\qquad
\dot{x} = A x + B\,\delta_e + B_g\, w_g
$$

In the engine the gust enters **only through the air-relative velocity** (no injected force), and the linear $B_g$ column is checked against finite differences of the nonlinear model.

- **Predict.** *Will a short vertical gust wake up the short period, the phugoid, or both?*
- **Watch.** Press `G`: the gust visibly travels along the smoke lines and kicks them; both modes respond. Then switch the SAS on and replay the same gust — off (light) vs on (dark).
- **Takeaway.** *A disturbance wakes up the same modes; the controller decides how long they last.*

---

## 🧱 Phases as super-projects

The build is split into eleven milestones. Each one is a self-contained engineering project with its own goal, method, equations, deliverables and a hard **definition of done** — and each has its own page in [`docs/phases/`](docs/phases/README.md).

| | Phase | What it delivers | Key idea | Status |
|---|---|---|---|---|
| **M0** | [Repository, licence zones, CI](docs/phases/M0-repo-setup-ci.md) | buildable, tested skeleton | reproducibility before physics | ✅ built (no CI yet) |
| **M1** | [MATLAB audit, sweep & golden data](docs/phases/M1-matlab-validation.md) | NASA reference trims, A/B matrices, lesson condition | NASA's own `trimgtm`/`linmodel` as ground truth | ⏳ **pending** — needs MATLAB |
| **M2** | [Aero database conversion](docs/phases/M2-data-conversion.md) | bit-reproducible `.bin` + manifest | exact doubles → 1e-12 lookups | ✅ built |
| **M3** | [6-DOF EOM + aero build-up](docs/phases/M3-eom-aero.md) | 12-state nonlinear model in TypeScript | rebuilt from papers, not copied | ✅ built (unvalidated) |
| **M4** | [Trim + linearisation](docs/phases/M4-trim-linearize.md) | $A_4, B_4$ — matches the Python reference; NASA match **pending** | golden tolerances (SP λ within 1 %) once M1 exists | ✅ built (unvalidated) |
| **M5** | [Modal analysis, SAS, gust](docs/phases/M5-modal-sas-gust.md) | eigen-structure, $A-BK$, 1−cos gust (no worker yet) | fixed-step RK4 at 200 Hz; modal sums from eigenvectors | ✅ built (unvalidated) |
| **M6** | [s-plane & plots](docs/phases/M6-plots-splane.md) | lab-report-grade 2-D widgets | two accents, units everywhere | ✅ built |
| **M7** | [3-D tunnel scene](docs/phases/M7-tunnel-scene.md) | gimbal-mounted GTM, elevator driven about its hinge (sign **not yet verified**), smoke | calm engineering look | ✅ built (partial visual checks) |
| **M8** | [Views, drawer, dock](docs/phases/M8-ui-shell.md) | control room / enter tunnel / free flight | one key per action, URL state | ✅ built |
| **M9** | [Six lessons](docs/phases/M9-lessons.md) | Predict → watch → takeaway | physics claims as tests | ✅ built (unvalidated) |
| **M10** | [Polish & deploy](docs/phases/M10-deploy.md) | public link, validation report | generated, not typed, results | 🟡 partly built — no public release |

Original estimate: **≈ 14.75 weeks part-time** (range 13–16) at ~15 h/week, with two advisor checkpoints — after M1 (NASA reference data) and after M4 (engine matches NASA). The first build of M0 and M2–M10 was done in one overnight session; the M1 checkpoint is still open.

---

## 🏗 Architecture

```mermaid
flowchart TB
  subgraph NASA["NASA GTM_DesignSim · NOSA 1.3 (external)"]
    MAT["T2_polynomial_aerodatabase.mat<br/>AC_baseparams_T2.m"]
    SIM["gtm_design.slx<br/>trimgtm · linmodel"]
  end

  subgraph ZONE["data/gtm-nasa/ · NOSA 1.3 zone"]
    CONV["tools/convert_aero.py"]
    BIN[("generated/<br/>aero .bin + manifest<br/>params.json")]
    ADP["adapter/gtm.ts<br/>GTM aero + propulsion + mass"]
    GOLD[("golden/<br/>NOT YET (M1 pending)")]
  end

  subgraph CORE["src/core · MIT · no DOM or React"]
    EOM["6-DOF EOM<br/>12 states · RK4 200 Hz"]
    TRIM["Newton trim"]
    LIN["linearise → A₄, B₄"]
    LAB["modal · Ackermann K<br/>1−cos gust · lesson runs"]
  end

  subgraph VAL["validation/ · cross-check only"]
    REF["gtm_ref.py<br/>independent Python reference"]
    CMP["compare.py → COMPARISON.md"]
  end

  subgraph APP["src/app + src/scene · React, Zustand, three.js · main thread"]
    SCENE["3-D tunnel + free flight"]
    WIDGETS["s-plane · bars · SVG plots"]
    UI["drawer · dock · lessons"]
  end

  MAT --> CONV --> BIN --> ADP --> EOM
  EOM --> TRIM --> LIN --> LAB
  LAB --> SCENE & WIDGETS & UI
  MAT -. "read off the .slx" .-> REF
  REF --> CMP
  LAB -. "engine output" .-> CMP
  SIM -. "MATLAB run: pending (M1)" .-> GOLD
  GOLD -. "future golden tests" .-> LIN
```

**Design rules**

- `src/core` has no DOM, React or three.js imports (a convention; no lint rule enforces it yet) → the physics is testable in Node and reusable outside the browser.
- The engine core is **separate from the aircraft data**: the GTM enters only through an adapter in the NOSA zone ([ADR-0004](docs/adr/0004-aircraft-agnostic-engine.md)), which keeps the MIT code free of NASA-derived files. The project is **GTM-only**; no second aircraft is planned.
- Heavy work (trim, linearisation, trajectories) is computed up front per lesson step and played back by the UI clock. It currently runs on the **main thread**; moving it into a Web Worker is planned.
- Design rule: every number on screen comes from the engine or from validation data — never hard-coded.

| Layer | As built |
|---|---|
| Language / build | TypeScript (strict) + Vite, pnpm |
| UI / state | React 18 + Zustand |
| 3-D | three.js via @react-three/fiber + drei |
| Plots / maths | custom SVG plots, KaTeX, ml-matrix (no uPlot, no own `expm` — not needed so far) |
| Integration | fixed-step RK4, Δt = 1/200 s (as NASA's sim) |
| Tests | Vitest (interpolation, engine vs Python reference, lesson acceptance). **Planned:** golden tests vs NASA, Playwright e2e |
| Deploy | **Planned:** GitHub Actions → GitHub Pages (none yet; run locally) |

More detail: [`docs/architecture.md`](docs/architecture.md).

---

## 🗺 Roadmap

| Milestone | Scope | Status |
|---|---|---|
| Design & specification | proposal, functional spec, architecture, validation plan, lesson scripts | ✅ done |
| Visual development | GTM T2 rebuilt in Blender, tunnel concept renders, lesson mock-ups, animations | ✅ done (design previews) |
| M0, M2 | repository and licence zones, aero-data conversion | ✅ built (no CI workflow yet) |
| M3–M5 | nonlinear engine, trim / linearisation, modes / SAS / gust | ✅ built — **unvalidated** against MATLAB/Simulink |
| M6–M9 | plots, 3-D tunnel, UI shell, six lessons | ✅ built — app screenshots above |
| **M1** | **NASA MATLAB golden run (`trimgtm` / `linmodel`) and comparison** | ⏳ **pending** — needs MATLAB; decides the six flagged mismatches |
| M10 | docs, Model & Sources page, screenshots | ✅ done |
| M10 | public release `v0.1.0` (hosted demo, tag) | ⏳ planned |
| Next engineering items | verify the elevator hinge sign visually; lateral trim; Web Worker; CI workflow; Playwright e2e; licence decision for the 3-D model | ⏳ planned |

### Planned extras

> These are **planned** and do not exist yet. Badges below are placeholders and will be replaced by live ones when each item ships. (`validation/COMPARISON.md` is a cross-check against an independent Python reference and NASA's published plots; it is *not* the planned NASA-Simulink validation dashboard.)

| | Item | What it will be |
|---|---|---|
| ![planned](https://img.shields.io/badge/live%20demo-planned-lightgrey?style=flat-square) | **Live demo (GitHub Pages)** | a no-install link with deep links to every lesson step |
| ![planned](https://img.shields.io/badge/validation%20CI-planned-lightgrey?style=flat-square) | **Validation dashboard vs NASA Simulink** | a generated page comparing trim, A₄ entries and eigenvalues with NASA `trimgtm`/`linmodel`, re-checked in CI with a status badge |
| ![planned](https://img.shields.io/badge/technical%20report-planned-lightgrey?style=flat-square) | **Technical report (PDF, LaTeX)** | model derivation, validation results and teaching design |
| ![planned](https://img.shields.io/badge/Colab-planned-lightgrey?style=flat-square) | **Colab notebook** | reproduces the linear model and eigenvalues from the public NASA tables in Python |
| ![planned](https://img.shields.io/badge/instructor%20kit-planned-lightgrey?style=flat-square) | **Instructor kit** | one exercise sheet + solutions per lesson |
| ![planned](https://img.shields.io/badge/DOI-planned-lightgrey?style=flat-square) | **Zenodo DOI** | an archived, citable release |

**Later phases (deliberately out of the MVP):** lateral-directional modes (Dutch roll, roll, spiral), LQR, a Kalman-filter lesson, a sandbox mode, more camera presets, and a bilingual UI. The project stays **GTM-only**.

---

## 📚 References

**Aircraft, testbed and data**

- <a id="ref-j04"></a>**[J04]** T. Jordan, W. Langford, C. Belcastro, J. Foster, G. Shah, G. Howland, R. Kidd, “Development of a Dynamically Scaled Generic Transport Model Testbed for Flight Research Experiments,” AUVSI Unmanned Unlimited, Arlington, VA, 2004. [NTRS 20040085988](https://ntrs.nasa.gov/citations/20040085988)
- <a id="ref-j05"></a>**[J05]** T. L. Jordan, W. M. Langford, J. S. Hill, “Airborne Subscale Transport Aircraft Research Testbed: Aircraft Model Development,” AIAA Guidance, Navigation, and Control Conference, AIAA 2005-6432, San Francisco, CA, 2005.
- <a id="ref-j06"></a>**[J06]** T. L. Jordan, J. V. Foster, R. M. Bailey, C. M. Belcastro, “AirSTAR: A UAV Platform for Flight Dynamics and Control System Testing,” 25th AIAA Aerodynamic Measurement Technology and Ground Testing Conference, 2006.
- <a id="ref-f05"></a>**[F05]** J. V. Foster, K. Cunningham, C. M. Fremaux, G. H. Shah, E. C. Stewart, R. A. Rivers, J. E. Wilborn, W. Gato, “Dynamics Modeling and Simulation of Large Transport Airplanes in Upset Conditions,” AIAA Atmospheric Flight Mechanics Conference, AIAA 2005-5933, San Francisco, CA, 2005.
- <a id="ref-m07"></a>**[M07]** A. M. Murch, J. V. Foster, “Recent NASA Research on Aerodynamic Modeling of Post-Stall and Spin Dynamics of Large Transport Airplanes,” 45th AIAA Aerospace Sciences Meeting and Exhibit, AIAA 2007-463, Reno, NV, 2007.
- <a id="ref-c11"></a>**[C11]** K. Cunningham, D. E. Cox, D. G. Murri, S. E. Riddick, “A Piloted Evaluation of Damage Accommodating Flight Control Using a Remotely Piloted Vehicle,” AIAA Guidance, Navigation, and Control Conference, Portland, OR, 2011.
- <a id="ref-ch11"></a>**[Ch11]** A. Chakraborty, P. Seiler, G. J. Balas, “Nonlinear Region of Attraction Analysis for Flight Control Verification and Validation,” *Control Engineering Practice*, 19(4):335–345, 2011. — source of the literature cross-check (short period ≈ −3.80 ± 6.44i at 45 m/s, with a different model configuration).
- <a id="ref-gtm"></a>**[GTM]** NASA, *GTM_DesignSim — Flight Dynamics Simulation of a Generic Transport Model* (LAR-17625-1), NOSA 1.3. <https://github.com/nasa/GTM_DesignSim>
- NASA, “AirSTAR: For the Sake of Pilots and Passengers,” 2013. <https://www.nasa.gov/aeronautics/airstar-for-the-sake-of-pilots-and-passengers/>

**Flight dynamics and numerics (background)**

- B. L. Stevens, F. L. Lewis, E. N. Johnson, *Aircraft Control and Simulation*, 3rd ed., Wiley, 2016.
- R. C. Nelson, *Flight Stability and Automatic Control*, 2nd ed., McGraw-Hill, 1998.
- N. J. Higham, “The Scaling and Squaring Method for the Matrix Exponential Revisited,” *SIAM J. Matrix Anal. Appl.*, 26(4):1179–1193, 2005.

Full annotated list: [`docs/references.md`](docs/references.md).

---

## ⚖ Licensing

This repository has **clearly separated licence zones**:

| Zone | Licence | Contents |
|---|---|---|
| everything by default | **MIT** — [`LICENSE`](LICENSE) | engine, app, scripts, documentation, our own renders and the rebuilt 3-D model |
| [`data/gtm-nasa/`](data/gtm-nasa/README.md) | **NASA Open Source Agreement 1.3** — full text, NASA notice and change log in that folder | NASA GTM data and anything derived from it (converted tables, GTM adapter, golden MATLAB outputs) |
| [`docs/assets/nasa/`](docs/assets/nasa/CREDITS.md) | NASA media guidelines (US Government works) | NASA photographs, credited individually |

Wording used everywhere: *“based on data from NASA's Generic Transport Model (GTM_DesignSim, LAR-17625-1)”*.
**Flight Modes Lab is an independent educational project. It is not affiliated with or endorsed by NASA**, and no NASA logo is used as project branding. See [`NOTICE.md`](NOTICE.md) and [ADR-0003](docs/adr/0003-nosa-licence-zone.md). *(This is a conservative engineering choice, not legal advice.)*

---

## 📝 Citing

If this project helps your teaching or research, please cite it via [`CITATION.cff`](CITATION.cff) (GitHub shows a “Cite this repository” button). A Zenodo DOI is **planned** for the first release.

## 🤝 Contributing

Physics discrepancies are the most valuable contribution: if a number disagrees with NASA's model or a textbook, please open a [physics-discrepancy issue](../../issues/new?template=physics_discrepancy.yml). See [`CONTRIBUTING.md`](CONTRIBUTING.md) and the [architecture decision records](docs/adr/README.md).

---

## 👤 Author

**Sahand** — MSc student in Aerospace Engineering (Flight Dynamics and Control), University of Tehran.
Interests: flight dynamics, flight control, state estimation, simulation and AI for aerospace.

GitHub: [@sahandrb](https://github.com/sahandrb)

<sub>Flight Modes Lab is a personal educational project. It is not affiliated with or endorsed by NASA or the University of Tehran.</sub>
