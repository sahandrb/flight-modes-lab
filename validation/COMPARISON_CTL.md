# LQR and Kalman filter — app vs independent Python/scipy reference

Status: **unvalidated** against MATLAB/Simulink (pending). Python: `validation/gtm_ctl.py` (scipy `solve_continuous_are`, `solve_discrete_are`, `expm`), app: `src/core/ctl.ts`, `src/core/kf.ts` (own CARE / doubling / Van Loan code). Each side linearises its own model at the full trim, 45 m/s TAS, 800 ft, CG 21.99 % MAC. Tests: `tests/ctl.test.ts`.

## A. LQR gains (u = −Kx, SI/rad) and closed-loop poles

| design | K (app) | K (Python) | max rel. diff | closed-loop poles (app) |
|---|---|---|---|---|
| lon default (s = [0, 0, 0, 0, 0]) | [0.02503, 0.06539, -0.3794, -1.183] | [0.02503, 0.06539, -0.3794, -1.183] | 1.0e-08 | -17.401, -8.001, -0.779, -0.443 |
| lon cheap (s = [0, 0, 0, 0, -2]) | [0.2519, -6.351, -3.978, -11.64] | [0.2519, -6.351, -3.978, -11.64] | 1.2e-08 | -209.993, -5.971, -0.919, -0.415 |
| lon expensive (s = [0, 0, 0, 0, 2]) | [0.001129, 0.109, -0.01601, -0.1327] | [0.001129, 0.109, -0.01601, -0.1327] | 2.4e-09 | -3.593-6.921j, -3.593+6.921j, -0.175-0.268j, -0.175+0.268j |
| lon alpha_heavy (s = [-1, 2, 0, 0, 0]) | [0.006286, -16.36, -0.7344, -0.7239] | [0.006286, -16.36, -0.7344, -0.7239] | 4.9e-09 | -24.786-20.397j, -24.786+20.397j, -0.078-0.299j, -0.078+0.299j |
| lat default (s = [0, 0, 0, 0, 0]) | [0.9553, -0.4242, -0.1757, -0.9942]; [3.691, 0.07668, -1.027, 0.1625] | [0.9553, -0.4242, -0.1757, -0.9942]; [3.691, 0.07668, -1.027, 0.1625] | 4.9e-09 | -34.337, -29.084, -5.636, -2.007 |
| lat cheap (s = [0, 0, 0, 0, -1.5]) | [1.404, -2.69, -1.008, -5.581]; [25.22, 0.4923, -5.471, 1.205] | [1.404, -2.69, -1.008, -5.581]; [25.22, 0.4923, -5.471, 1.205] | 5.6e-09 | -195.998, -166.452, -5.038, -2.043 |

Weights: Bryson’s rule Q_ii = 10^s_i / x_max,i², R = 10^s_R / u_max²; lon x_max = (1 m/s, 1°, 5°/s, 2°), δe_max = 2°; lat x_max = (1°, 10°/s, 5°/s, 5°), δa,max = δr,max = 5°. Lesson choices, not NASA values.

## B. Kalman filter (50 Hz, x = [ΔV, Δα, q, Δθ, w_g, b_q])

| state | steady-state σ (app, doubling) | σ (scipy DARE) | rel. diff |
|---|---|---|---|
| ΔV [m/s] | 0.013843 | 0.013843 | 1.4e-10 |
| Δα [°] | 0.68824 | 0.68824 | 2.5e-09 |
| q [°/s] | 0.2031 | 0.2031 | 4.9e-10 |
| Δθ [°] | 0.012261 | 0.012261 | 8.2e-11 |
| w_g [m/s] | 0.54065 | 0.54065 | 2.6e-09 |
| b_q [°/s] | 0.012858 | 0.012858 | 4.5e-11 |

Monte-Carlo consistency (linear truth, 50 runs × 1500 steps): time-mean ANEES app 5.896, Python 6.029 (expected 6; 95 % band per step 5.08–7.00, Python fraction inside 0.956); ANIS app 5.009, Python 4.986 (expected 5).

Sensor σ: NASA GTM_DesignSim `gtm_design/config/NoiseParams_T2.m` (KTAS 0.06 kt, α vane 0.031°, MIDG q 0.4737°/s, MIDG θ 0.02°, MIDG n_z 0.0068 g; estimated from AirSTAR T2 flight 3, card 3). Assumed (lesson choices): 50 Hz, first-order Gauss–Markov gust with MIL-F-8785C low-altitude values (L_w = h = 800 ft, σ_w = 0.1·W20, W20 = 15 kt), model-noise intensities on V̇, α̇, q̇, θ̇, gyro-bias random walk (0.002°/s/√s), initial covariance, n_z at the CG with n_z = −f_z/g.

Observation: the α vane measures α + w_g/V, so the air-relative angle is estimated tightly while the split into inertial α and gust stays close to its prior (weakly observable without inertial velocity/position sensors). Shown honestly in lesson 11.

