# Instructor kit

Classroom guide for Flight Modes Lab. Every number below is from the engine at the lesson condition **V₀ = 45 m/s TAS, CG = 21.99 % MAC, 800 ft**, computed for this kit. They are not hand-typed textbook values. MATLAB validation covers the 45 and 33.5 m/s trim, modes, and the default SAS/LQR gains; time histories, the Kalman filter, and NASA Example-1 remain unvalidated.

Live demo: <https://sahandrb.github.io/flight-modes-lab/>

## Lecture-hall setup

1. Open the lesson deep link, for example `#/l/2/s/2`, or start in presenter mode with `?present=1`.
2. Press `P` for projector type, then **tunnel** or **plots** to spotlight one view. Keep the dock visible for play and reset.
3. Use a clicker that sends `←` / `→`, or the lecture keys `[` / `]`. `Space` plays and pauses, `R` resets, `V` toggles the body-axis and velocity overlay.
4. Press `B` for the live `A`, `B` and modal table. Turn on **grid** and **FQ** on the s-plane when you teach damping and flying qualities.
5. For homework, use **export CSV**. For slides or an exam figure, use **export s-plane SVG** or **export plot SVG**.

## Engine numbers at the lesson condition

| Quantity | Value |
|---|---|
| Trim | V = 45 m/s, α = θ = 3.925°, δe = 1.556°, throttle = 34.71 % |
| Re-trim at 0.9 V₀ = 40.5 m/s | α = 5.092°, δe = 0.504° |
| Short period | λ = −3.336 ± 6.950 j 1/s, ωn = 7.710 rad/s, ζ = 0.433, T = 0.904 s |
| Phugoid | λ = −0.0266 ± 0.258 j 1/s, ωn = 0.259 rad/s, ζ = 0.103, T = 24.40 s |
| SAS closed loop | ζ_SP = 0.700, ωn_SP = 7.710 rad/s; phugoid unchanged |
| Lateral trim | δa = −0.499°, δr = −0.003°, φ = −0.019° |
| Dutch roll | λ = −0.911 ± 6.665 j 1/s, ζ = 0.136, T = 0.943 s |
| Roll subsidence | λ = −7.413 1/s, τ = 0.135 s |
| Spiral | λ = −0.0480 1/s, τ = 20.83 s |

## Lessons: exercise and solution outline

### 1. Trim and state-space
- **Ask:** If speed drops 10 %, does trim α rise or fall?
- **Do:** Show the trim step, then the 0.9 V₀ re-trim. Open the board and point at `A` and `B`.
- **Solution:** α rises from 3.925° to 5.092°. Trim is the operating point; the linear model lives only near it.

### 2. Eigenvalues and the s-plane
- **Ask:** Does an aft CG move the short-period poles toward or away from the imaginary axis?
- **Do:** Hover the SP and PH poles. Turn on the teaching grid and read ζ and ωn.
- **Solution:** Toward the imaginary axis. SP is −3.336 ± 6.950 j; PH is −0.0266 ± 0.258 j.

### 3. Pure mode excitation
- **Ask:** On the phugoid eigenvector, does α oscillate much?
- **Do:** Play pure SP, then pure PH in the free-flight view. Press `V` and watch α between x_b and V.
- **Solution:** No. Pure PH keeps α nearly constant; speed and height trade.

### 4. Modal decomposition
- **Ask:** Which mode is still moving after 3 seconds?
- **Do:** Turn on the SP and PH ghosts (`Z` / `X`) and the split traces.
- **Solution:** The phugoid. The short period has T = 0.904 s and is largely gone; the phugoid period is 24.40 s.

### 5. Stability augmentation
- **Ask:** With feedback on, does the elevator move more or less after the same pulse?
- **Do:** Press `C`. Compare open-loop A with A − BK on the board. Watch ζ_SP on the modal table.
- **Solution:** More. SAS sets ζ_SP = 0.700 and leaves the phugoid at ζ = 0.103.

### 6. Gust
- **Ask:** Does a short vertical gust wake the short period, the phugoid, or both?
- **Do:** Play the 1−cos gust, then snapshot and compare SAS off versus on.
- **Solution:** Both. The fast α motion is the short period; the later speed and height motion is the phugoid.

### 7. Dutch roll
- **Ask:** After the rudder doublet, does the nose swing back or wag?
- **Do:** Use the top and rear cameras. Press `V` and watch β between the nose and the relative wind.
- **Solution:** It wags. Dutch roll is −0.911 ± 6.665 j, ζ = 0.136, T = 0.943 s.

### 8. Roll and spiral
- **Ask:** While the aileron is held, does roll rate keep growing?
- **Do:** Play the aileron step, then the 10° bank release.
- **Solution:** No. Roll subsidence is λ = −7.413 1/s (τ = 0.135 s). The spiral is λ = −0.0480 1/s (τ = 20.83 s), weakly stable.

### 9. Longitudinal LQR
- **Ask:** If the elevator is made 100× cheaper, do the closed-loop poles move left or right?
- **Do:** Move the R slider and watch the poles and δe.
- **Solution:** Further left, and δe works harder. LQR is optimal only for the cost that was written down.

### 10. Lateral LQR
- **Ask:** Is a smaller β peak enough if the wings stay banked?
- **Do:** Compare the open-loop Dutch roll with LQR on the rear view.
- **Solution:** No. This LQR is a yaw damper and a roll-attitude hold, using both δa and δr.

### 11. Kalman filter
- **Ask:** Will the filter find the 0.155°/s gyro bias?
- **Do:** Show truth, measurement, estimate, and the ±2σ band. Then show the unmodelled-bias step.
- **Solution:** Yes, within a few seconds, while the noise model is honest. Unmodelled bias pushes NEES outside the band. These filter numbers are unvalidated against MATLAB.

## Homework prompt

Export the CSV for lesson 3 pure short period and lesson 3 pure phugoid. From the time histories, estimate the period and the time to half amplitude, and compare them with T = 0.904 s and T = 24.40 s from the engine. State which mode each run isolates.
