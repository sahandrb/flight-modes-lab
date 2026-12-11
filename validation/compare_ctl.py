"""Builds COMPARISON_CTL.md: app (TypeScript) LQR/KF numbers vs the independent Python/scipy reference.
NOT a MATLAB/Simulink validation."""
import json, os
import numpy as np
H = os.path.dirname(os.path.abspath(__file__))
ref = json.load(open(os.path.join(H, 'reference_python_ctl.json'))); app = json.load(open(os.path.join(H, 'engine_output_ctl.json')))
D = 180 / np.pi
L = []; w = L.append
w('# LQR and Kalman filter — app vs independent Python/scipy reference\n')
w('Status: **unvalidated** against MATLAB/Simulink (pending). Python: `validation/gtm_ctl.py` (scipy `solve_continuous_are`, `solve_discrete_are`, `expm`), app: `src/core/ctl.ts`, `src/core/kf.ts` (own CARE / doubling / Van Loan code). Each side linearises its own model at the full trim, 45 m/s TAS, 800 ft, CG 21.99 % MAC. Tests: `tests/ctl.test.ts`.\n')
w('## A. LQR gains (u = −Kx, SI/rad) and closed-loop poles\n')
w('| design | K (app) | K (Python) | max rel. diff | closed-loop poles (app) |'); w('|---|---|---|---|---|')
for ax in ('lon', 'lat'):
    for k, c in ref[ax]['cases'].items():
        Ka, Kr = np.array(app[ax][k]['K']), np.array(c['K'])
        d = np.max(np.abs(Ka - Kr)) / np.max(np.abs(Kr))
        poles = ', '.join(f"{p['re']:.3f}{'' if abs(p['im']) < 1e-9 else f'{p['im']:+.3f}j'}" for p in app[ax][k]['poles'])
        f = lambda K: '; '.join('[' + ', '.join(f'{v:.4g}' for v in r) + ']' for r in K)
        w(f"| {ax} {k} (s = {c['s']}) | {f(Ka)} | {f(Kr)} | {d:.1e} | {poles} |")
w('\nWeights: Bryson’s rule Q_ii = 10^s_i / x_max,i², R = 10^s_R / u_max²; lon x_max = (1 m/s, 1°, 5°/s, 2°), δe_max = 2°; lat x_max = (1°, 10°/s, 5°/s, 5°), δa,max = δr,max = 5°. Lesson choices, not NASA values.\n')
w('## B. Kalman filter (50 Hz, x = [ΔV, Δα, q, Δθ, w_g, b_q])\n')
names = ['ΔV [m/s]', 'Δα [°]', 'q [°/s]', 'Δθ [°]', 'w_g [m/s]', 'b_q [°/s]']; sc = [1, D, D, D, 1, D]
w('| state | steady-state σ (app, doubling) | σ (scipy DARE) | rel. diff |'); w('|---|---|---|---|')
for i, n in enumerate(names):
    a, r = app['kf']['sigma_post_ss'][i] * sc[i], ref['kf']['sigma_post_ss'][i] * sc[i]
    w(f'| {n} | {a:.5g} | {r:.5g} | {abs(a / r - 1):.1e} |')
mc = ref['kf']['mc']
w(f"\nMonte-Carlo consistency (linear truth, {mc['runs']} runs × {mc['steps']} steps): time-mean ANEES app {app['kf']['anees_time_mean']:.3f}, Python {mc['anees_time_mean']:.3f} (expected 6; 95 % band per step {mc['anees_band95'][0]:.2f}–{mc['anees_band95'][1]:.2f}, Python fraction inside {mc['frac_in_band']:.3f}); "
  f"ANIS app {app['kf']['anis_time_mean']:.3f}, Python {mc['anis_time_mean']:.3f} (expected 5).\n")
w('Sensor σ: NASA GTM_DesignSim `gtm_design/config/NoiseParams_T2.m` (KTAS 0.06 kt, α vane 0.031°, MIDG q 0.4737°/s, MIDG θ 0.02°, MIDG n_z 0.0068 g; estimated from AirSTAR T2 flight 3, card 3). '
  'Assumed (lesson choices): 50 Hz, first-order Gauss–Markov gust with MIL-F-8785C low-altitude values (L_w = h = 800 ft, σ_w = 0.1·W20, W20 = 15 kt), model-noise intensities on V̇, α̇, q̇, θ̇, gyro-bias random walk (0.002°/s/√s), initial covariance, n_z at the CG with n_z = −f_z/g.\n')
w('Observation: the α vane measures α + w_g/V, so the air-relative angle is estimated tightly while the split into inertial α and gust stays close to its prior (weakly observable without inertial velocity/position sensors). Shown honestly in lesson 11.\n')
open(os.path.join(H, 'COMPARISON_CTL.md'), 'w').write('\n'.join(L) + '\n')
print('\n'.join(L))
