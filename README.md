<div align="center">

# Flight Modes Lab

**An interactive 6-DOF wind-tunnel simulator for seeing — not just solving — the longitudinal flight modes of a transport aircraft.**

*Short period · Phugoid · State space · Pole placement · Gusts — on the NASA Generic Transport Model (AirSTAR T2, 5.5 % dynamically scaled).*

<!-- status -->
![status](https://img.shields.io/badge/status-in%20development-C8742B?style=flat-square)
![phase](https://img.shields.io/badge/current%20phase-design%20%26%20specification-3A3F44?style=flat-square)
![code licence](https://img.shields.io/badge/code-MIT-2F8C8C?style=flat-square)
![data licence](https://img.shields.io/badge/NASA%20GTM%20data-NOSA%201.3-6B7280?style=flat-square)
![validation](https://img.shields.io/badge/MATLAB%2FSimulink%20validation-planned-lightgrey?style=flat-square)
![stack](https://img.shields.io/badge/planned%20stack-TypeScript%20%C2%B7%20three.js%20%C2%B7%20React-lightgrey?style=flat-square)

<br/>

<img src="docs/assets/anim/tunnel-orbit.gif" width="760" alt="Concept render: the rebuilt NASA GTM T2 model on a ventral sting in a virtual wind tunnel, camera orbiting while thin white schematic smoke lines flow around it"/>

<sub><b>Design preview — concept render (Blender), not the running app.</b> The rebuilt GTM T2 geometry on a ventral sting, paused “enter the tunnel” view, α = 6.6°. Smoke lines are a schematic potential-flow surrogate, <b>not CFD</b>. · <a href="docs/assets/anim/tunnel-orbit.mp4">MP4 version</a></sub>

</div>

---

> [!IMPORTANT]
> **Honest status (December 2026):** this repository currently contains the **design, specification and visual development** of Flight Modes Lab.
> **No simulator code has been written yet.** Every image and animation below is a *design preview / concept render*; numbers in mock-ups are illustrative and come from a rough, **unvalidated** linearisation of the public NASA GTM tables.
> Validation against NASA's MATLAB/Simulink GTM model is **planned** (phase M1/M4). See the [roadmap](#-roadmap).

## Why this project

Every aerospace student meets the short-period and phugoid modes as two pairs of complex numbers on a page. Very few ever *see* them: the nose nodding in a fraction of a second, the slow roller-coaster exchange of speed and height, the poles sliding left when a controller is switched on.

**Flight Modes Lab** turns the textbook state-space model into something you can watch, pause and walk around:

- a **nonlinear 6-DOF engine** (13 states) built on NASA's public GTM aerodynamic database,
- **trim and numerical linearisation** to the familiar 4 × 4 longitudinal model $\dot{x} = Ax + Bu$, $x = [V,\ \alpha,\ q,\ \theta]^\mathsf{T}$, $u = \delta_e$,
- a **virtual wind tunnel** where the model pitches on a gimbal at its CG and thin smoke lines respond to α and gusts,
- **six 2–3 minute lessons**, each opening with a *Predict* question and closing with a one-line takeaway,
- everything **checked against NASA's own Simulink trim/linearisation** before it is allowed on screen.

It is designed for two audiences at once: **students and professors** who want rigorous, verifiable numbers, and **YouTube viewers** who need to *see* the physics in a calm, engineering-style picture — never a game.

## Contents

- [The real aircraft](#-the-real-aircraft-nasa-airstar-gtm-t2)
- [Our digital twin](#-our-digital-twin)
- [Virtual wind tunnel](#-virtual-wind-tunnel)
- [5.5 % scale vs full scale](#-55--scale-vs-full-scale)
- [The six lessons](#-the-six-lessons)
- [Phases as super-projects (M0–M10)](#-phases-as-super-projects)
- [Architecture](#-architecture)
- [Roadmap](#-roadmap)
- [References](#-references) · [Licensing](#-licensing) · [Citing](#-citing) · [Author](#-author)
