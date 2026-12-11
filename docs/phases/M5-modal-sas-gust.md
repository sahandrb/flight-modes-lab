# M5 — Modal analysis, SAS and gust scenarios

> **Status:** ✅ built (unvalidated against MATLAB/Simulink) · **Estimate:** ~1.25 weeks part-time · **Runs on:** laptop (Cursor) · **Depends on:** M4

[← all phases](README.md) · [project README](../../README.md)

## Goal

Everything the lessons compute: eigen-decomposition with SP/PH labelling, modal responses, pure-mode initial conditions, Ackermann SAS ($A \to A - BK$), exact ZOH linear simulation via the matrix exponential, the 1−cos gust, and a declarative scenario runner in a Web Worker.

## Why it matters

This is where control theory becomes visible: the same matrices drive the s-plane, the ghosts and the tunnel.

## Method

- Own `expm` (Padé-13 with scaling and squaring, Higham 2005).
- Mode labelling: SP = complex pair with the larger |λ|.
- Ackermann pole placement for the single elevator input; controllability conditioning checked.
- Nonlinear vs linear runs compared for small inputs.

## Key equations

$$
x_{k+1} = e^{A\Delta t}x_k + \left(\int_0^{\Delta t} e^{A\tau}d\tau\right)B\,u_k,
\qquad
K = \begin{bmatrix}0&0&0&1\end{bmatrix}\mathcal C^{-1}\phi_d(A),
\qquad
w_g(t) = \tfrac{W_g}{2}\left(1-\cos\tfrac{2\pi V t}{L_g}\right)
$$

## Deliverables

- `modal.ts`, `control.ts`, `linsim.ts`, `gust.ts`, `scenarios/`
- `worker/sim.worker.ts` (Comlink API)

## Definition of done

- [ ] closed-loop poles match targets to 1e-6
- [ ] nonlinear vs linear ≤ 3 % for small inputs
- [ ] every preset keeps α < 8° and δe within limits
- [ ] 120 s scenario < 250 ms

## Risks and how they are handled

- The phugoid becomes unstable at higher α in NASA's own example plots → lessons stay at α ≲ 8°.


## As built (December 2026)

> The sections above are the original plan; this section is the current status.

- Nonlinear, linear and modal simulation (RK4, Δt = 1/200 s), pure-mode initial conditions, Ackermann SAS (ζ_SP = 0.7, ω_n unchanged, phugoid kept), 1−cos gust through the air-relative velocity.
- Lesson acceptance tests pass (`tests/lessons.test.ts`).
- **Deviation:** no Web Worker; the engine runs on the main thread.

---
<sub>Source: the Flight Modes Lab build kit (milestone prompt M5). Numbers marked TBD in the kit are settled by MATLAB output or a cited check, never by guessing.</sub>
