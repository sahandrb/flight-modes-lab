"""Independent Python reference for the control/estimation lessons (LQR + Kalman filter).

NOT a MATLAB/Simulink validation. Uses the reconstructed NASA GTM_DesignSim model of gtm_ref.py /
gtm_lat.py (full trim, NASA trimgtm defaults) at the lesson point V = 45 m/s TAS, 800 ft, CG 21.99 % MAC.

LQR: scipy.linalg.solve_continuous_are on the truncated longitudinal (V, alpha, q, theta | de) and
lateral (beta, p, r, phi | da, dr) models; u = -K x; Bryson-style weights Q = diag(1/x_max^2) scaled by 10^s.

Kalman filter: discrete KF on the linear longitudinal model augmented with a first-order Gauss-Markov
vertical gust w_g and a pitch-gyro bias b_q (random walk):
  x = [dV, dalpha, q, dtheta, w_g, b_q]
Measurements (deviations from trim): airspeed, alpha vane, pitch-rate gyro (+ b_q), pitch attitude, n_z at CG.
Sensor noise sigmas: NASA GTM_DesignSim gtm_design/config/NoiseParams_T2.m (estimated from T2 flight 3, card 3,
using smoo.m). Turbulence: MIL-F-8785C low-altitude Dryden values (L_w = h, sigma_w = 0.1 W20, W20 = 15 kt light),
approximated by a FIRST-ORDER Gauss-Markov process (assumption). Sample rate 50 Hz, bias random walk and
initial covariance: assumed (labelled in the app).
"""
import json, os
import numpy as np
from scipy.linalg import solve_continuous_are, solve_discrete_are, expm, solve_continuous_lyapunov
import gtm_ref as G
import gtm_lat as GL

HERE = os.path.dirname(os.path.abspath(__file__))
D2R, FT = G.D2R, G.FT
KT = 0.514444  # m/s per knot

# ---------- shared lesson constants (mirrored in src/core/ctl.ts; the TS tests check equality) ----------
LON_XMAX = [1.0, 1 * D2R, 5 * D2R, 2 * D2R]       # V [m/s], alpha, q, theta [rad]
LON_UMAX = [2 * D2R]                              # elevator [rad]
LAT_XMAX = [1 * D2R, 10 * D2R, 5 * D2R, 5 * D2R]  # beta, p, r, phi
LAT_UMAX = [5 * D2R, 5 * D2R]                     # aileron, rudder
LON_CASES = {'default': [0, 0, 0, 0, 0], 'cheap': [0, 0, 0, 0, -2], 'expensive': [0, 0, 0, 0, 2], 'alpha_heavy': [-1, 2, 0, 0, 0]}
LAT_CASES = {'default': [0, 0, 0, 0, 0], 'cheap': [0, 0, 0, 0, -1.5]}

def weights(xmax, umax, s):
    """s = log10 multipliers: one per state, last one for R (applied to all inputs)."""
    Q = np.diag([10 ** s[i] / xmax[i] ** 2 for i in range(len(xmax))])
    R = np.diag([10 ** s[-1] / u ** 2 for u in umax])
    return Q, R

def lqr(A, B, Q, R):
    P = solve_continuous_are(A, B, Q, R)
    K = np.linalg.solve(R, B.T @ P)
    return K, P, np.linalg.eigvals(A - B @ K)

def cost_matrix(Acl, Q, R, K):
    """J = x0' S x0 for u = -K x:  Acl' S + S Acl + Q + K' R K = 0."""
    return solve_continuous_lyapunov(Acl.T, -(Q + K.T @ R @ K))

def ev_list(ev):
    return [[float(l.real), float(l.imag)] for l in sorted(ev, key=lambda l: (round(l.real, 9), l.imag))]

# ---------- lesson point ----------
p = G.nasa_params()
x0, u0, xd0, aux0, ier = GL.trim_full(p, tas_fps=45.0 / FT)
A12, B12 = GL.jac(x0, u0, p)
ub, wb = x0[0], x0[2]; Vf = np.hypot(ub, wb)
Tvw = np.eye(4); Tvw[0, 0] = ub / Vf; Tvw[0, 1] = wb / Vf; Tvw[1, 0] = -wb / Vf ** 2; Tvw[1, 1] = ub / Vf ** 2
keep = [0, 2, 4, 10]
S4 = np.diag([FT, 1, 1, 1])
A_lon = S4 @ (Tvw @ A12[np.ix_(keep, keep)] @ np.linalg.inv(Tvw)) @ np.linalg.inv(S4)
B_lon = S4 @ (Tvw @ B12[keep, 0:1])
A_lat, B_lat, _ = GL.lateral(x0, u0, p)

# vertical-gust column (positive up): air-relative body velocity = Vb + w_g * Cnb[:, 2]
Cnb = G.dcm_nb(x0[9], x0[10], x0[11])
def f_air(wg):
    xx = x0.copy(); xx[0:3] = x0[0:3] + wg * Cnb[:, 2]
    return G.f12(xx, u0, p)[0]
hg = 1e-4
Bg12 = (f_air(hg) - f_air(-hg)) / (2 * hg)            # per ft/s; valid for rows u, w, q, theta (p = q = r = 0)
Bg_lon = S4 @ (Tvw @ Bg12[keep]) / FT                  # per m/s, rows in SI

# ---------- measurement model ----------
m_slug = p['w0'] / G.G_FT
def meas(z, de_deg):
    """z = [V ft/s, alpha rad, q rad/s, theta rad, w_g ft/s] -> y = [V_air ft/s, alpha_air rad, q, theta, n_z g]."""
    V, a, q, th, wg = z
    xx = x0.copy(); xx[0] = V * np.cos(a); xx[1] = 0.0; xx[2] = V * np.sin(a); xx[4] = q; xx[10] = th
    C = G.dcm_nb(xx[9], xx[10], xx[11])
    vair = xx[0:3] + wg * C[:, 2]
    xa = xx.copy(); xa[0:3] = vair
    u = (de_deg, u0[1], u0[2], u0[3])
    vdot = G.f12(xa, u, p)[0][0:3]
    omega = xa[3:6]
    fspec = vdot + np.cross(omega, vair) - G.G_FT * (C @ np.array([0, 0, 1.0]))   # (F_aero + thrust) / m
    return np.array([np.linalg.norm(vair), np.arctan2(vair[2], vair[0]), q, th, -fspec[2] / G.G_FT])
z0 = np.array([Vf, np.arctan2(wb, ub), 0.0, x0[10], 0.0])
y0 = meas(z0, u0[0])
Hz = np.zeros((5, 5))
for i in range(5):
    h = 1e-5 * (1 + abs(z0[i])); d = np.zeros(5); d[i] = h
    Hz[:, i] = (meas(z0 + d, u0[0]) - meas(z0 - d, u0[0])) / (2 * h)
hd = 1e-4
Dde = (meas(z0, u0[0] + hd) - meas(z0, u0[0] - hd)) / (2 * hd) / D2R
Sy = np.diag([FT, 1, 1, 1, 1]); Sz = np.diag([FT, 1, 1, 1, FT])
H5 = Sy @ Hz @ np.linalg.inv(Sz)
D5 = Sy @ Dde

# ---------- KF model ----------
DT_KF = 0.02
L_W = 800 * FT                     # MIL-F-8785C low altitude: L_w = h
SIG_W = 0.1 * 15 * KT              # sigma_w = 0.1 W20, W20 = 15 kt (light)
a_g = 45.0 / L_W
Q_BIAS = (0.002 * D2R) ** 2        # rad^2/s^3, gyro-bias random walk intensity (assumed)
R_SIG = [0.06 * KT, 0.031 * D2R, 0.4737 * D2R, 0.02 * D2R, 0.0068]   # NoiseParams_T2.m (MIDG q, theta, nz; alpha vane; KTAS)
Q_MODEL = [0.05 ** 2, (0.2 * D2R) ** 2, (1.0 * D2R) ** 2, (0.05 * D2R) ** 2]   # model-uncertainty intensities (assumed tuning)
P0_SIG = [1.0, 1 * D2R, 2 * D2R, 1 * D2R, SIG_W, 0.5 * D2R]         # assumed
Aa = np.zeros((6, 6)); Aa[:4, :4] = A_lon; Aa[:4, 4] = Bg_lon; Aa[4, 4] = -a_g
Ba = np.zeros((6, 1)); Ba[:4, 0] = B_lon[:, 0]
Ga = np.eye(6)
Qc = np.diag([*Q_MODEL, 2 * a_g * SIG_W ** 2, Q_BIAS])
Ha = np.zeros((5, 6)); Ha[:, :5] = H5; Ha[2, 5] = 1.0
Rd = np.diag(np.square(R_SIG))
# Van Loan discretisation
n = 6
M = np.zeros((2 * n, 2 * n)); M[:n, :n] = -Aa; M[:n, n:] = Ga @ Qc @ Ga.T; M[n:, n:] = Aa.T
EM = expm(M * DT_KF)
Phi = EM[n:, n:].T
Qd = Phi @ EM[:n, n:]
Qd = 0.5 * (Qd + Qd.T)
Mb = np.zeros((n + 1, n + 1)); Mb[:n, :n] = Aa; Mb[:n, n:] = Ba
Gu = expm(Mb * DT_KF)[:n, n:]
Ppred = solve_discrete_are(Phi.T, Ha.T, Qd, Rd)
S = Ha @ Ppred @ Ha.T + Rd
Kss = Ppred @ Ha.T @ np.linalg.inv(S)
Ppost = (np.eye(n) - Kss @ Ha) @ Ppred

def mc_nees(runs=50, steps=1500, seed=1):
    rng = np.random.default_rng(seed)
    Lq = np.linalg.cholesky(Qd + 1e-30 * np.eye(n)); Lr = np.linalg.cholesky(Rd); L0 = np.diag(P0_SIG)
    nees = np.zeros((runs, steps)); nis = np.zeros((runs, steps))
    for r in range(runs):
        x = L0 @ rng.standard_normal(n); xh = np.zeros(n); P = np.diag(np.square(P0_SIG))
        for k in range(steps):
            t = k * DT_KF
            de = (1 * D2R if 1.0 <= t % 10 < 1.5 else (-1 * D2R if 1.5 <= t % 10 < 2.0 else 0.0))
            x = Phi @ x + Gu[:, 0] * de + Lq @ rng.standard_normal(n)
            xh = Phi @ xh + Gu[:, 0] * de; P = Phi @ P @ Phi.T + Qd
            y = Ha @ x + D5 * de + Lr @ rng.standard_normal(5)
            nu = y - Ha @ xh - D5 * de; Sk = Ha @ P @ Ha.T + Rd
            Kk = P @ Ha.T @ np.linalg.inv(Sk)
            xh = xh + Kk @ nu; IKH = np.eye(n) - Kk @ Ha; P = IKH @ P @ IKH.T + Kk @ Rd @ Kk.T
            e = x - xh
            nees[r, k] = e @ np.linalg.solve(P, e); nis[r, k] = nu @ np.linalg.solve(Sk, nu)
    from scipy.stats import chi2
    lo, hi = chi2.ppf(0.025, n * runs) / runs, chi2.ppf(0.975, n * runs) / runs
    an = nees.mean(axis=0)
    lo5, hi5 = chi2.ppf(0.025, 5 * runs) / runs, chi2.ppf(0.975, 5 * runs) / runs
    ai = nis.mean(axis=0)
    return dict(runs=runs, steps=steps, anees_time_mean=float(an.mean()), anees_band95=[float(lo), float(hi)],
                frac_in_band=float(np.mean((an > lo) & (an < hi))), anis_time_mean=float(ai.mean()),
                anis_band95=[float(lo5), float(hi5)], frac_nis_in_band=float(np.mean((ai > lo5) & (ai < hi5))))

def run():
    out = {'source': 'validation/gtm_ctl.py (scipy %s)' % __import__('scipy').__version__, 'trim': dict(ier=int(ier), alpha_deg=aux0['alpha'], elevator_deg=u0[0], throttle_pct=u0[1], aileron_deg=u0[2], rudder_deg=u0[3])}
    out['lon'] = dict(A=A_lon.tolist(), B=B_lon.tolist(), Bg=Bg_lon.tolist(), xmax=LON_XMAX, umax=LON_UMAX, eig_ol=ev_list(np.linalg.eigvals(A_lon)), cases={})
    for k, s in LON_CASES.items():
        Q, R = weights(LON_XMAX, LON_UMAX, s); K, P, ev = lqr(A_lon, B_lon, Q, R)
        out['lon']['cases'][k] = dict(s=s, Q=np.diag(Q).tolist(), R=np.diag(R).tolist(), K=K.tolist(), P=P.tolist(), eig_cl=ev_list(ev))
    out['lat'] = dict(A=A_lat.tolist(), B=B_lat.tolist(), xmax=LAT_XMAX, umax=LAT_UMAX, eig_ol=ev_list(np.linalg.eigvals(A_lat)), cases={})
    for k, s in LAT_CASES.items():
        Q, R = weights(LAT_XMAX, LAT_UMAX, s); K, P, ev = lqr(A_lat, B_lat, Q, R)
        out['lat']['cases'][k] = dict(s=s, Q=np.diag(Q).tolist(), R=np.diag(R).tolist(), K=K.tolist(), P=P.tolist(), eig_cl=ev_list(ev))
    out['kf'] = dict(dt=DT_KF, L_w_m=L_W, sigma_w_mps=SIG_W, q_bias=Q_BIAS, q_model=Q_MODEL, R_sigma=R_SIG, P0_sigma=P0_SIG, y0=[y0[0] * FT, *y0[1:]],
                     H=H5.tolist(), D=D5.tolist(), Aaug=Aa.tolist(), Phi=Phi.tolist(), Qd=Qd.tolist(), Gu=Gu[:, 0].tolist(),
                     Ppred_ss=Ppred.tolist(), Ppost_ss=Ppost.tolist(), K_ss=Kss.tolist(),
                     sigma_post_ss=np.sqrt(np.diag(Ppost)).tolist(), mc=mc_nees())
    with open(os.path.join(HERE, 'reference_python_ctl.json'), 'w') as fh:
        json.dump(out, fh, indent=1, default=float)
    return out

if __name__ == '__main__':
    o = run()
    np.set_printoptions(precision=5, suppress=False)
    print('trim', o['trim'])
    for k, c in o['lon']['cases'].items(): print('lon', k, 'K', np.round(c['K'], 5), 'eig', np.round(c['eig_cl'], 4).tolist())
    for k, c in o['lat']['cases'].items(): print('lat', k, 'K', np.round(c['K'], 4).tolist(), 'eig', np.round(c['eig_cl'], 4).tolist())
    print('H', np.round(o['kf']['H'], 5).tolist()); print('D', o['kf']['D'])
    print('sigma_post_ss', o['kf']['sigma_post_ss']); print('mc', o['kf']['mc'])
