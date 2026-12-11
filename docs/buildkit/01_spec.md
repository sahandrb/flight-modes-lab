# 01 — Functional spec (MVP)

Audience: a presenter (the author) recording YouTube lessons, plus professors and students opening a link. The app is English-only in the MVP.
Look: fully engineering. It should feel like lab software or a NASA test report, never like a game.

## 0. Global rules

| ID | Rule | Acceptance check |
|---|---|---|
| G1 | Palette: neutral greys/whites. **Two accents only**: short period (SP) = muted orange `#C8742B`, phugoid (PH) = muted teal `#2F8C8C`. Control/closed-loop = dark grey `#3A3F44`, with an × marker and dashed lines. | No other saturated colour appears anywhere (screenshot review). No glow, bloom, lens flare, neon or gradient sky. |
| G2 | Every accent is paired with a non-colour cue (label "SP"/"PH", line dash, marker shape). | The screen stays readable in a greyscale screenshot. |
| G3 | Every number shows its unit, with fixed decimals: α, θ, δe in deg (1 decimal); q in deg/s (1 decimal); V in m/s (2 decimals); time in s (2 decimals). | Spot-check 10 readouts. |
| G4 | The model label "**GTM 5.5 % dynamically scaled model**" is always visible in the top bar. | Visible on every screen except "enter tunnel", where it is in the corner. |
| G5 | **Full-scale-time toggle** (`S`): shows equivalent full-scale time and frequency using the Froude factor k = √(1/0.055) ≈ 4.264 (t_fs = k·t, ω_fs = ω/k, V_fs = k·V). It is labelled "≈ full-scale equivalent (Froude scaling)". | Toggling changes the time axes and the period readouts by exactly ×4.264; physics is unchanged. |
| G6 | The smoke lines are always labelled "**schematic flow, not CFD**". | The label is visible whenever smoke is visible. |
| G7 | No typing is required during a lesson. Every action is a key or a single click. | Complete all 6 lessons with keyboard only. |
| G8 | OBS-friendly (see §6). | Checklist §6 passes. |
| G9 | Every displayed physics number comes from the engine (worker) or the golden data. | Code review: no hard-coded physics values in `src/app`. |
| G10 | Lessons stay within α ≲ 8° (phugoid goes unstable at α ≈ 10–13° in NASA's example-3 plot). | Scenario runner asserts max α < 8° for every lesson preset, else fails its test. |

## 1. Screens and view modes

### S0 — Lesson menu (`L`)
- Title "Flight Modes Lab", the subtitle "How flight control actually works — longitudinal modes on the NASA GTM data", 6 lesson tiles (number, title, 1-line promise, duration), and a link to Model & Sources.
- Acceptance: it opens in < 1.5 s on first load (cold cache, local build). Arrow keys plus Enter select a lesson.

### S1 — Control-room monitor view (default, `V` toggles with S2)
Layout at 1920×1080 (scales proportionally):
- **Top bar (64 px):** lesson n/6 + title · step k/N · playback-rate badge (e.g. "×12 ⏩") · model label (G4) · "full-scale time" indicator.
- **Left, about 62 % width: "Tunnel camera" monitor.** It shows the 3D tunnel in a thin monitor bezel with a timecode `T+ 00:03.40` and camera name. Default camera: **Side**.
- **Right column:** s-plane (top), eigenvector bars (middle), time plot (bottom; two stacked timelines: an SP window of 0–15 s and a long window for PH with a shared cursor).
- **Overlays:** Predict card (top-left of the monitor), takeaway card (bottom of the monitor), elevator inspector popover.
- **Bottom:** collapsed drawer handle plus the presenter dock.
- Acceptance: nothing overlaps at 1280×720, 1920×1080 or 2560×1440, and all text is at least 20 px at 1080p.

### S2 — "Enter the tunnel" (`V`, `Esc` to leave)
- Time **pauses** at the current playback time. The model, the elevator deflection and the smoke lines freeze in that state.
- The camera becomes an orbit camera around the CG (mouse drag = orbit, wheel = zoom, right-drag = pan; `1`/`2` go back to presets). Zoom limits keep the model between 15 % and 90 % of the screen height.
- Annotations: body-axis triad (x, z), α arc between the freestream and the body x-axis, scale ticks on the tunnel walls (0.5 m), sting, the gimbal axis label "pitch gimbal at CG", and the G6 label.
- Acceptance: entering and leaving keeps the exact playback time (to 1e-9 s) and the camera returns to its previous preset.

### S3 — Free-flight view (`T` toggles tunnel ↔ free-flight)
- Earth frame: a neutral background with a thin horizon line, the model at attitude θ, a velocity vector at γ, a path trace (x_N, h) with altitude ticks, and a ground-speed readout.
- Used for the phugoid. The **trajectory inset** (a small h-vs-x plot in the tunnel view) is the default alternative.
- Acceptance: the phugoid altitude oscillation is visible and its period matches the PH period on the s-plane hover (±2 %).

### S4 — Focus mode (`F`)
- The 3D view dims to 35 % with a light blur, and one panel (the s-plane by default; `Tab` cycles) is enlarged to 70 % of the screen.

### S5 — Model & Sources (`#/sources`, link in the menu and the drawer)
- Includes: the 6-DOF equations (KaTeX), state/input definitions, frames and sign conventions, data provenance (NASA GTM_DesignSim, LAR-17625-1, commit hash), validity ranges, the **validation table** (MATLAB vs TS: trim and eigenvalues at the chosen condition, from `golden/`), the "5.5 % dynamically scaled" explanation, the NOSA notice verbatim, the no-endorsement statement, and the 3D model attribution.
- Acceptance: every claim on the page links to a file or paper; the validation table is generated, not typed.

### Shared widgets
- **s-plane (SVG):** axes in 1/s and rad/s with auto-zoom that has two presets ("SP zoom", "PH zoom", toggled with `Tab` in Focus). Poles: SP = orange ○ with label "SP", PH = teal ○ with label "PH", closed-loop = dark grey ×. Hovering a pole shows the name, λ, ωn, ζ, period (with a full-scale equivalent if G5 is on). Constant-ζ guide rays at 0.3, 0.5 and 0.7 are faint.
- **Eigenvector bars:** for each mode, 4 bars (V, α, q, θ) showing magnitude and phase. Normalisation for display: x̂ = (ΔV/V₀, α, q·c̄/(2V₀), θ), divided by the θ component (MIT 16.61 convention). Phase is shown as a small dial.
- **Time plot (uPlot):** channels α, θ, q, V, δe (δe as dark grey dashed). The SP window is 0–15 s; the long window covers the full scenario. There is a shared cursor.
- **Equation toggle (`E`):** a small card showing ẋ = Ax + Bu with x = [V, α, q, θ]ᵀ and u = δe. `Shift+E` opens the numeric **A card** (4×4, 3 significant figures, units in row/col headers). There is **no matrix walkthrough screen**.
- **Elevator inspector (click the elevator in 3D or press `I`):** a gauge from −30° to +30°. ±30° is NASA's `trimgtm` elevator bound; the physical servo limit is **TBD**. A needle shows the current δe, a tick shows δe_trim, and a breakdown reads δe = trim + command + feedback (−KΔx). A "SAT" badge appears if the command exceeds the limit (the nonlinear sim clamps at the limit; the linear sim warns only). Click-to-inspect works on the elevator only.
- **Controller block diagram ("inside the controller"):** r → K_r → Σ → δe_cmd → aircraft → x → K → back to Σ. Live values appear on each wire, and K is shown as a 1×4 row with units.

## 2. Bottom drawer (`D`) — tabs

| Tab | Controls (all keyboard-reachable; sliders step with ←/→ when focused) |
|---|---|
| Scenario | Trim speed V₀ (presets from the sweep; **TBD** values), CG %MAC (sweep range **TBD**), initial condition (trim / α-step / pure SP / pure PH), elevator input (none / pulse / doublet, amplitude in deg, width in s), run length |
| Controller | SAS on/off (`C`), target ζ_sp and ωn_sp sliders (or drag the target pole on the s-plane), PH target ("keep open-loop" by default), K readout, K_r readout (r = 0 in MVP) |
| Disturbance | 1−cos vertical gust: amplitude W_g (m/s, positive up), length L_g (m), "arm/trigger" (`G`) |
| Camera | Side (`1`), Chase (`2`), reset, zoom-factor readout, "enter tunnel" (`V`) |
| Display | Smoke lines, body axes, ghosts, trajectory inset, grid, full-scale time (`S`), equation (`E`), recording mode |

When the drawer is closed, only the presenter dock is visible.

## 3. Presenter dock (bottom-centre, 44 px high, semi-opaque light grey)
Buttons: ⏮ step back · ▶/⏸ (Space) · ⏭ next step (→) · ⟲ reset step (R) · time scale −/+ (`[` `]`, steps ×0.25 ×0.5 ×1 ×2 ×5 ×10 ×20) · camera 1/2 · tunnel ↔ room (V) · drawer (D).
Adaptive playback: in lesson presets, the first SP seconds play at ×1, then ease to ×10–×20 for the PH part, and the rate badge stays visible.

## 4. Keyboard shortcuts

| Key | Action | Key | Action |
|---|---|---|---|
| Space | play / pause | `L` | lesson menu |
| → / ← | next / previous lesson step | `Home` | step 1 of lesson |
| `R` | reset current step | `F` | Focus mode |
| `E` | equation toggle | `Shift+E` | A-card |
| `V` | control room ↔ enter tunnel | `Esc` | leave tunnel / close card |
| `T` | tunnel ↔ free-flight view | `1` / `2` | Side / Chase camera (3/4 reserved for Phase 2) |
| `C` | controller (SAS) on/off | `G` | trigger gust |
| `D` | drawer open/close | `I` | elevator inspector |
| `[` / `]` | slower / faster playback | `S` | full-scale-time toggle |
| `Z` / `X` | show/hide SP / PH ghost (lesson 4) | `?` | shortcut overlay |

Rules: shortcuts are disabled while a slider has focus only for the arrow keys. There are no browser-reserved combos. Every action is idempotent and visible within 100 ms.

## 5. The six lessons

Common structure: about 2–3 minutes, 4–7 steps, each step advanced with →. Every lesson opens with a **"Predict:"** card. The answer is revealed on the next step, with no typing; the presenter asks the question out loud. Every lesson ends with a **one-line takeaway** card. Each lesson has a URL (`#/l/<n>/s/<k>`).

Flight condition: the **lesson condition is chosen by the M1 sweep** (clean, well-separated SP and PH, α_trim between 2° and 6°). Nominally it is near 45 m/s at the default CG, but this is **TBD** until the sweep confirms it. Numbers below marked "≈" are targets for scenario design, not physics claims.

### L1 — Trim and state-space (≈ 2 min)
1. The tunnel at trim V₀: smoke lines, α arc, readouts. The text names x = [V, α, q, θ] and u = δe.
2. **Predict:** "If the tunnel speed drops 10 %, does the trim angle of attack go up or down?"
3. Re-trim at 0.9·V₀ (worker trim). The model rotates to the new α, δe moves more trailing-edge-up, and the smoke tilt follows.
4. `E` shows ẋ = Ax + Bu: "A and B describe small motions around this trim point."
- **Takeaway:** "Trim is the operating point; the linear model only lives around it."
- Acceptance: the trim residual ‖ẋ‖ < 1e-8 (SI) is shown in the debug overlay; α(0.9 V₀) > α(V₀).

### L2 — Eigenvalues and the s-plane (≈ 2.5 min)
1. An open-loop elevator pulse (amplitude ≈ −2°, width ≈ 0.3 s, **TBD tune**). The response shows a fast wiggle plus a slow swell.
2. The s-plane appears with 2 pole pairs. Hover shows ωn, ζ and period.
3. **Predict:** "Move the CG aft: do the short-period poles move toward or away from the imaginary axis?"
4. Step the CG slider (re-trim and re-linearize live). The poles animate.
- **Takeaway:** "Each complex pole pair is one mode: further left = dies faster, higher = oscillates faster."
- Acceptance: the hover values equal `modal4` output to 4 significant figures; pole animation < 300 ms per CG step.

### L3 — Pure mode excitation (≈ 2.5 min)
1. **Predict:** "If we start exactly along the phugoid's eigenvector, will α oscillate much?"
2. Pure SP: x₀ = Re(ε·v_SP) scaled to Δα₀ = 2°. Only a fast, well-damped motion appears; V and θ barely move.
3. Pure PH: x₀ = Re(ε·v_PH) scaled to ΔV₀ = 2 m/s. A slow exchange of speed and height appears, with α almost constant (shown in the tunnel; the phugoid is visible in the trajectory inset or free-flight `T`).
4. Contrast: an ordinary α-step IC excites both.
- **Takeaway:** "Start along an eigenvector and only that mode moves."
- Acceptance: in the pure-SP run, the PH modal coordinate stays < 1 % of the SP coordinate (linear); in the pure-PH run, max |Δα| < 0.1·max |Δθ| (**check** with the golden A).

### L4 — Modal decomposition (≈ 2.5 min)
1. A mixed IC (or pulse). The total motion plays.
2. **Predict:** "Which mode is still moving after 3 seconds?"
3. Ghost aircraft: the SP ghost (orange outline) and the PH ghost (teal outline) move with their modal contributions. `Z`/`X` toggle each ghost. Time plots split into SP and PH components plus the total.
4. Show the sum: total = SP part + PH part (the curves overlay exactly in the linear model).
- **Takeaway:** "Any motion is a sum of modes, each with its own shape and rhythm."
- Acceptance: ‖total − (SP + PH)‖∞ < 1e-9 (linear); the ghosts use the same scale as the main model.

### L5 — Stability augmentation: A → A − BK (≈ 3 min)
1. An open-loop pulse response (repeated from L2) with the open-loop poles.
2. **Predict:** "With feedback on, will the elevator move more or less after the same pulse?"
3. `C` turns the SAS on. K comes from Ackermann with targets ζ_sp = 0.7 and ωn_sp = open-loop ωn_sp × 1.0 (the PH poles keep their open-loop position). The poles animate from ○ to ×. The controller diagram shows live signals: u = K_r r − K x (r = 0).
4. Rerun the same pulse: the SP is now well damped, and the elevator gauge shows the extra feedback activity.
5. Optional: drag the target SP pole; K updates live.
- **Takeaway:** "Feedback rewrites the A matrix — the poles go where we place them."
- Acceptance: the closed-loop eig(A₄ − B₄K) match the targets to 1e-6 (relative); the nonlinear closed-loop run stays within α < 8° and |δe| < 30°.

### L6 — Gust (1−cos) (≈ 2.5 min)
1. **Predict:** "Will a short vertical gust wake up the short period, the phugoid, or both?"
2. `G` triggers a 1−cos gust: W_g ≈ 1.0 m/s up, L_g ≈ 25 m (**TBD tune** so that the gust duration is about half the SP period). The smoke lines visibly bend as the gust passes. SAS is off.
3. The response shows both modes.
4. `C` turns the SAS on, and the same gust replays. Overlay or split: off (light) vs on (dark).
- **Takeaway:** "A disturbance wakes up the same modes; the controller decides how long they last."
- Acceptance: the gust enters only through the air-relative velocity (no direct force injection); the linear Bg column matches ∂f/∂w_g by finite differences to 1e-6 relative.

## 6. OBS and recording checklist
- A fixed 16:9 stage, letterboxed if the window aspect differs. Recommended capture: browser window at 1920×1080, 100 % zoom.
- **Recording mode** (`?rec=1` or Display tab): hides the cursor after 1.5 s idle, disables the debug overlay, uses deterministic playback (the same step gives the same frames), shows tooltips only after 400 ms of deliberate hover, and avoids anything that flashes faster than 150 ms.
- Safe margins of 48 px (YouTube controls); the minimum text size is 20 px at 1080p; high contrast (WCAG AA for text).
- No sound. No modal dialogs. No browser permission prompts.
- Frame pacing: no dropped frames for 60 s with smoke on, on the laptop's integrated GPU (check in Chrome DevTools performance).

## 7. URL state and sharing
Hash format: `#/l/<lesson>/s/<step>?view=room|tunnel|free&cam=side|chase&ts=<rate>&fs=0|1&ctl=0|1&cg=<pct>&v0=<mps>`. Opening a URL reproduces the screen. The links go in the YouTube description.

## 8. Global acceptance (MVP done)
- All 6 lessons run end-to-end with keyboard only, each in 2–3 minutes at default rates.
- All golden tests pass (see `risks_and_checks.md` §1 for the tolerances).
- The public static link works in fresh Chrome and Edge on Windows with no install.
- The Model & Sources page shows the validation table and all licence notices.
