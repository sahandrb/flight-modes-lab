"""Lateral-directional extension of the independent Python reference (validation/gtm_ref.py).

NOT a MATLAB/Simulink validation. Implements, from NASA GTM_DesignSim sources:
  * full trim like NASA mfiles/trimgtm.m defaults: beta = 0, gamma = 0, p = q = r = 0, Euler rates 0,
    roll angle phi free; unknowns (alpha|V, elevator, throttle, phi, aileron, rudder)
  * lateral linear model (v, p, r, phi) by truncation of the 12-state Jacobian (NASA linmodel Xlat=[2 4 6 10]),
    v -> beta = v / V
  * cause of the wings-level roll residual (moment decomposition)
  * NASA Example-1 doublet sequence (example1.m: alpha = 3 deg, gamma = 0; 1 deg doublets, 0.5 s each half:
    elevator at 2 s, rudder at 7 s, aileron at 12 s), nonlinear 6-DOF, RK4 dt = 0.005 s
Units: NASA English units internally (ft, lbf, slug); angles deg for controls.
"""
import json, os
import numpy as np
from scipy.optimize import fsolve
import gtm_ref as G

HERE = os.path.dirname(os.path.abspath(__file__))
D2R = G.D2R

def state_full(V, a_deg, phi, h):
    a = a_deg * D2R
    th = np.arctan(np.tan(a) * np.cos(phi))       # gamma = 0 with beta = 0
    return np.array([V * np.cos(a), 0.0, V * np.sin(a), 0, 0, 0, 0, 0, h, phi, th, 0.0])

def trim_full(p, tas_fps=None, alpha_deg=None, z0=None):
    def unpack(z):
        if tas_fps is not None: V, a = tas_fps, z[0]
        else: V, a = z[0], alpha_deg
        return V, a
    def res(z):
        V, a = unpack(z)
        x = state_full(V, a, z[3], p['alt_ft'])
        xd, _ = G.f12(x, (z[1], z[2], z[4], z[5]), p)
        return [xd[0], xd[1], xd[2], xd[3] * 10, xd[4] * 10, xd[5] * 10]
    if z0 is None: z0 = [4.0 if tas_fps is not None else 150.0, 1.0, 35.0, 0.0, 0.0, 0.0]
    z, info, ier, msg = fsolve(res, z0, full_output=True, xtol=1e-13)
    V, a = unpack(z)
    x = state_full(V, a, z[3], p['alt_ft']); u = (z[1], z[2], z[4], z[5])
    xd, aux = G.f12(x, u, p)
    return x, u, xd, aux, ier

def jac(x, u, p):
    n = 12; A = np.zeros((n, n))
    for i in range(n):
        h = 1e-5 * (1 + abs(x[i])); d = np.zeros(n); d[i] = h
        A[:, i] = (G.f12(x + d, u, p)[0] - G.f12(x - d, u, p)[0]) / (2 * h)
    B = np.zeros((n, 3)); hu = 1e-4
    for k, idx in enumerate((0, 2, 3)):       # de, da, dr (deg) -> per rad
        up = list(u); um = list(u); up[idx] += hu; um[idx] -= hu
        B[:, k] = (G.f12(x, tuple(up), p)[0] - G.f12(x, tuple(um), p)[0]) / (2 * hu) / D2R
    return A, B

def lateral(x, u, p):
    A, B = jac(x, u, p)
    keep = [1, 3, 5, 9]                          # v, p, r, phi
    V = np.linalg.norm(x[:3])
    T = np.diag([1 / V, 1, 1, 1])               # beta = v / V at v = 0
    A4 = T @ A[np.ix_(keep, keep)] @ np.linalg.inv(T)
    B4 = T @ B[np.ix_(keep, [1, 2])]            # columns: aileron, rudder (per rad)
    return A4, B4, A

def lat_modes(A4):
    ev = np.linalg.eigvals(A4)
    cplx = [l for l in ev if l.imag > 1e-9]; real = sorted([l.real for l in ev if abs(l.imag) <= 1e-9])
    out = {}
    if cplx:
        l = cplx[0]; wn = abs(l)
        out['DR'] = dict(re=l.real, im=l.imag, wn=wn, zeta=-l.real / wn, period_s=2 * np.pi / l.imag)
    if len(real) == 2:
        out['ROLL'] = dict(re=real[0], tau_s=-1 / real[0])
        out['SPIRAL'] = dict(re=real[1], tau_s=(-1 / real[1]) if real[1] != 0 else None,
                             t_double_s=(np.log(2) / real[1]) if real[1] > 0 else None, t_half_s=(np.log(2) / -real[1]) if real[1] < 0 else None)
    return out

def roll_decomposition(p, x, u):
    """Rolling-moment contributions [lbf ft] at a wings-level, beta=0 trim (longitudinal-only trim)."""
    ub, vb, wb = x[:3]; V = np.linalg.norm(x[:3]); a = np.arctan2(wb, ub) / D2R
    rho, pratio = G.atmos(x[8]); qbar = 0.5 * rho * V * V
    C, _ = G.aero_C6(a, 0.0, (0, 0, 0), V * G.FPS2KTS, u[0], p)
    Fa = qbar * p['S'] * C[:3]
    L_coef = qbar * p['S'] * p['b'] * C[3]
    L_arm = np.cross(p['cp'] - p['cg'], Fa)[0]
    rpm = np.polyval(G.C_THROTTLE, u[1])
    Tmag = max(0.0, np.polyval(G.C_THRUST, rpm) * pratio - p['ram_drag_coef'] * qbar * p['S'])
    TL = Tmag * G.thrust_dir(p['engl_ang']); TR = Tmag * G.thrust_dir(p['engr_ang'])
    L_eng = (np.cross(p['engl_pos'] - p['cg'], TL) + np.cross(p['engr_pos'] - p['cg'], TR))[0]
    N_eng = (np.cross(p['engl_pos'] - p['cg'], TL) + np.cross(p['engr_pos'] - p['cg'], TR))[2]
    N_coef = qbar * p['S'] * p['b'] * C[5]; N_arm = np.cross(p['cp'] - p['cg'], Fa)[2]
    I = p['I']; M = np.array([L_coef + L_arm + L_eng, 0, N_coef + N_arm + N_eng])
    return dict(L_aero_Cl_table=L_coef, Cl_at_beta0=C[3], L_aero_force_x_cg_offset=L_arm, L_engines=L_eng,
                N_aero_Cn_table=N_coef, Cn_at_beta0=C[5], N_aero_force_x_cg_offset=N_arm, N_engines=N_eng,
                cg_y_ft=p['cg'][1], Fz_aero_lbf=Fa[2], Fy_aero_lbf=Fa[1],
                pdot_from_sum=float(np.linalg.solve(I, M)[0]))

def doublet(t, t0, a=1.0, w=0.5):
    return a if t0 <= t < t0 + w else (-a if t0 + w <= t < t0 + 2 * w else 0.0)

def example1(p, dt=0.005, tend=15.0):
    x0, u0, xd, aux, ier = trim_full(p, alpha_deg=3.0)
    n = int(round(tend / dt)) + 1
    X = np.zeros((n, 12)); X[0] = x0; t = np.arange(n) * dt
    def uf(tt):
        return (u0[0] + doublet(tt, 2.0), u0[1], u0[2] + doublet(tt, 12.0), u0[3] + doublet(tt, 7.0))
    f = lambda tt, xx: G.f12(xx, uf(tt), p)[0]
    for k in range(n - 1):
        tk, xk = t[k], X[k]
        k1 = f(tk, xk); k2 = f(tk + dt / 2, xk + dt / 2 * k1); k3 = f(tk + dt / 2, xk + dt / 2 * k2); k4 = f(tk + dt, xk + dt * k3)
        X[k + 1] = xk + dt / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
    return t, X, x0, u0

def peaks(t, y, t0, t1):
    m = (t >= t0) & (t <= t1); tt, yy = t[m], y[m]
    i_max, i_min = np.argmax(yy), np.argmin(yy)
    return dict(max=float(yy[i_max]), t_max=float(tt[i_max]), min=float(yy[i_min]), t_min=float(tt[i_min]))

def local_maxima(t, y, t0, t1, thr=0.3):
    m = np.where((t >= t0) & (t <= t1))[0]
    return [(float(t[i]), float(y[i])) for i in m[1:-1] if y[i] > y[i - 1] and y[i] >= y[i + 1] and y[i] > thr]

def run():
    p = G.nasa_params(); out = {'source': 'validation/gtm_lat.py', 'cases': {}}
    # cause of the wings-level residual (old longitudinal-only trim at 45 m/s)
    x, u, xd, aux, ier = G.trim_level(p, tas_fps=45.0 / G.FT)
    out['roll_residual_45'] = dict(pdot_wings_level=float(xd[4 - 1]), vdot=float(xd[1]), rdot=float(xd[5]), **roll_decomposition(p, x, u))
    for V in (33.5, 45.0):
        x, u, xd, aux, ier = trim_full(p, tas_fps=V / G.FT)
        A4, B4, _ = lateral(x, u, p)
        out['cases'][f'tas_{V}'] = dict(ier=int(ier), alpha_deg=aux['alpha'], beta_deg=aux['beta'], phi_deg=x[9] / D2R, theta_deg=x[10] / D2R,
            elevator_deg=u[0], throttle_pct=u[1], aileron_deg=u[2], rudder_deg=u[3], residual_max=float(np.max(np.abs(xd[:6]))),
            A_lat=A4.tolist(), B_lat=B4.tolist(), modes=lat_modes(A4))
    x, u, xd, aux, ier = trim_full(p, alpha_deg=3.0)
    A4, B4, _ = lateral(x, u, p)
    out['cases']['alpha_3'] = dict(ier=int(ier), tas_fps=float(np.linalg.norm(x[:3])), u_fps=x[0], w_fps=x[2], phi_deg=x[9] / D2R,
        elevator_deg=u[0], throttle_pct=u[1], aileron_deg=u[2], rudder_deg=u[3], residual_max=float(np.max(np.abs(xd[:6]))),
        A_lat=A4.tolist(), B_lat=B4.tolist(), modes=lat_modes(A4))
    t, X, x0, u0 = example1(p)
    R2D = 1 / D2R
    q, pp, r, v, w, uu = X[:, 4] * R2D, X[:, 3] * R2D, X[:, 5] * R2D, X[:, 1], X[:, 2], X[:, 0]
    rmax = local_maxima(t, r, 7.0, 15.0)
    ex = dict(trim_u_fps=x0[0], trim_w_fps=x0[2], q_2_4=peaks(t, q, 2, 4), w_2_4=peaks(t, w, 2, 4), r_7_10=peaks(t, r, 7, 10),
              p_7_10=peaks(t, pp, 7, 10), v_7_10=peaks(t, v, 7, 10), p_12_14=peaks(t, pp, 12, 14), r_maxima_after_7=rmax[:6])
    if len(rmax) >= 3:
        ex['DR_period_from_r_peaks_s'] = (rmax[2][0] - rmax[0][0]) / 2
        ex['DR_log_decrement_zeta'] = float(np.log(rmax[1][1] / rmax[2][1]) / np.sqrt(4 * np.pi ** 2 + np.log(rmax[1][1] / rmax[2][1]) ** 2))
    out['example1'] = ex
    with open(os.path.join(HERE, 'reference_python_lat.json'), 'w') as fh:
        json.dump(out, fh, indent=1, default=float)
    return out

if __name__ == '__main__':
    o = run()
    print(json.dumps({k: v for k, v in o.items() if k != 'cases'}, indent=1, default=lambda z: round(float(z), 5)))
    for k, c in o['cases'].items():
        print(k, {kk: (round(vv, 4) if isinstance(vv, float) else vv) for kk, vv in c.items() if kk not in ('A_lat', 'B_lat', 'modes')})
        print('   modes', json.dumps(c['modes'], default=lambda z: round(float(z), 4)))
