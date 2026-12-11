"""
Independent reference implementation of the NASA GTM_DesignSim (T2) longitudinal-relevant
physics, written directly from NASA's files (NOT from the app's TypeScript engine).

Every modelling choice cites where it comes from in NASA's repo (gtm_design.slx unzipped
blockdiagram.xml / stateflow.xml, config/*.m, mfiles/*.m).  Internal units are NASA's own
English units (ft, slug, lbf, s, deg for table inputs) so that unit conversions in the app
(which works in SI) are independently cross-checked.

Licence: MIT (this script). It reads NASA data (NOSA 1.3) from GTM_DesignSim at run time.
"""
import os, json
import numpy as np
import scipy.io as sio
from scipy.interpolate import RegularGridInterpolator
from scipy.optimize import fsolve

HERE = os.path.dirname(os.path.abspath(__file__))
GTM = os.environ.get('GTM_DESIGNSIM', '/workspace/gtm-eval/GTM_DesignSim/gtm_design')
MAT = os.path.join(GTM, 'config', 'T2_polynomial_aerodatabase.mat')

D2R = np.pi / 180.0
G_FT = 32.17405           # Gravity block constant 'acc due to gravity' (blockdiagram.xml, GTM_T2/Gravity)
FPS2KTS = 0.592487        # AuxiliaryVariables gains 'fpstoknots'
KTS2FT_HYKAL = 1.689      # hykal() constant knots2ft (stateflow.xml, Blending Function)

aero = sio.loadmat(MAT, struct_as_record=False, squeeze_me=True)

def rgi(axes, data, clip):
    axes = [np.asarray(a, float) for a in axes]
    f = RegularGridInterpolator(axes, data, method='linear', bounds_error=False, fill_value=None)
    if not clip:
        return f
    lo = [a[0] for a in axes]; hi = [a[-1] for a in axes]
    return lambda pts: f(np.clip(np.atleast_2d(pts), lo, hi))

B = aero['C6_bas'];  T_bas = rgi((B.alpha, B.beta), B.data, clip=False)          # Basic Airframe: linear extrap
E = aero['dC3_ele']; T_ele = rgi((E.alpha, E.beta, E.stab, E.elev), E.data, clip=False)  # Stab/Elev Table: ExtrapMethod Linear
Q = aero['dC3_q'];   T_q = rgi((Q.alpha, Q.qhat), Q.data, clip=True)              # Forced Oscillation 'pitch': extrapMethod 'None - Clip'
P = aero['dC3_p'];   T_p = rgi((P.alpha, P.phat), P.data, clip=True)
R = aero['dC3_r'];   T_r = rgi((R.alpha, R.rhat), R.data, clip=True)
S_ = aero['dC3_sym']; T_sym = rgi((S_.alpha, S_.beta), S_.data, clip=False)
# Lateral-directional (Control Surfaces > Ailerons / Rudder; Rotary Blended > Rotary Balance)
AI = aero['dC6_ail']; T_ail = rgi((AI.alpha, AI.beta, AI.ail), AI.data, clip=False)   # 'Right Aileron Only'
RU = aero['dC6_rud']; T_rud = rgi((RU.alpha, RU.beta, RU.rud), RU.data, clip=False)   # 'Negative Rudder deflection only'
W_ = aero['dC6_w'];   T_w = rgi((W_.alpha, W_.what, W_.beta), W_.data, clip=True)     # rotary balance, (alpha, omega_hat, beta)
NEG_LAT = np.array([1, -1, 1, -1, 1, -1.0])
RUD_UPPER_GAINS = np.array([0.5, 0.5, 0.5, 0.67, 0.67, 0.5]); RUD_LOWER_GAINS = np.array([0.5, 0.5, 0.5, 0.33, 0.33, 0.5])

def ail_C6(alpha_deg, beta_deg, aill, ailr):
    """Ailerons subsystem (SID 657): Left = NegateLateral * T(alpha, -beta, AILL); Right = T(alpha, beta, AILR)."""
    return NEG_LAT * T_ail([[alpha_deg, -beta_deg, aill]])[0] + T_ail([[alpha_deg, beta_deg, ailr]])[0]

def rud_one(alpha_deg, beta_deg, rud):
    """Upper/Lower Rudder subsystem (SID 908): s = -1 if rud >= 0 else 1 (Switch, default u2>=0);
    T(alpha, s*beta, -|rud|) with lateral outputs multiplied by s."""
    s = -1.0 if rud >= 0 else 1.0
    return T_rud([[alpha_deg, s * beta_deg, -abs(rud)]])[0] * np.array([1, s, 1, s, 1, s])

def rud_C6(alpha_deg, beta_deg, rudu, rudl):
    return RUD_UPPER_GAINS * rud_one(alpha_deg, beta_deg, rudu) + RUD_LOWER_GAINS * rud_one(alpha_deg, beta_deg, rudl)

# ---- NASA vehicle parameters: config/AC_baseparams_T2.m, AC_calcparams_T2.m, init_design.m ----
def nasa_params():
    p = {}
    p['w0'] = 57.75                                 # lbs, initial gross weight
    Ixx0, Iyy0, Izz0, Ixz0, Iyz0, Ixy0 = 1.221, 4.655, 5.587, 0.274, 0.0, 0.006
    # FuelBurnEffects: polyval(I*_model, fuel_used); fuel_used = FuelUsed_Init = 0 -> constant term
    Ixx0 += 0.001076938008733; Iyy0 += 0.002102173236731; Izz0 += 0.001301531989172
    p['I'] = np.array([[Ixx0, -Ixy0, -Ixz0], [-Ixy0, Iyy0, -Iyz0], [-Ixz0, -Iyz0, Izz0]])  # 'Inertia' eML block
    p['S'] = 5.9018; p['cbar'] = 0.9153; p['b'] = 6.8488; le_mac = 4.5462
    p['cg'] = np.array([-(le_mac + p['cbar'] * 0.2199), -0.1416 / 12, -0.9761])   # cg_pos0 (21.99% MAC)
    p['cp'] = np.array([-(le_mac + p['cbar'] * 0.25), 0, -0.9401])               # ref_cg (aero moment ref, 25% MAC)
    p['engl_pos'] = np.array([-51.903, -14.20, -7.71]) / 12
    p['engr_pos'] = np.array([-51.903, 14.20, -7.71]) / 12
    p['engl_ang'] = np.array([0, 1.98, 2.22]); p['engr_ang'] = np.array([0, 1.95, -1.18])
    p['ram_drag_coef'] = 0.010
    p['alt_ft'] = 800.0                              # init_design ini.Altitude
    return p

# Jetcat P70 mask initialisation (blockdiagram.xml, 'Left_Engine Jetcat P70' mask)
C_THRUST = [0.000014847593013, 0, 0, 0.412662356277121]
C_THROTTLE = [0.000033035538475, -0.008354385314499, 1.191126728328792, 31.518959847101669]

def atmos(z_ft, dt=0.0):
    """layer1atm (stateflow.xml): returns rho [slug/ft3], pratio"""
    r = 1716.55915670803; g = 32.17405; re = 20855531.5; tsl = 288.15 * 1.8; psl = 2116.22
    rm2ft = 1000.0 / 0.3048; conlapse = 1.8 / rm2ft
    h = re * z_ft / (re + z_ft); h = min(max(h, 0.0), 11 * rm2ft)
    a1 = -6.5 * conlapse; t1 = tsl + a1 * h
    p1 = (t1 / tsl) ** (-g / r / a1) * psl
    t1 = t1 + dt
    return p1 / (r * t1), p1 / 2116.220

def thrust_dir(ang):  # eng_angles eML block
    a2, a3 = ang[1] * D2R, ang[2] * D2R
    return np.array([np.cos(a2) * np.cos(a3), np.sin(a3), -np.sin(a2) * np.cos(a3)])

def aero_C6(alpha_deg, beta_deg, pqr, tas_kts, de_deg, p, da_deg=0.0, dr_deg=0.0):
    C = np.array(T_bas([[alpha_deg, beta_deg]])[0], float)
    sym = T_sym([[alpha_deg, beta_deg]])[0]
    C[[1, 3, 5]] += sym                       # symmetric_aero_on=1 branch (Assignment to Lateral [1 3 5]); zero at beta=0
    # 4 elevator panels at the same deflection: Stab(T(stab,0)) + sum 0.25*(T(stab,de)-T(stab,0)) = T(stab,de)
    dele = T_ele([[alpha_deg, beta_deg, 0.0, de_deg]])[0]
    C[[0, 2, 4]] += dele
    # hykal(): case 3 (omega=0) when p=r=0; general cases implemented below for completeness
    pb, qb, rb = pqr; a, bt = alpha_deg * D2R, beta_deg * D2R
    omega = 0.0; which = 0
    if np.cos(a) * np.cos(bt) != 0 and pb != 0:
        om = pb / (np.cos(a) * np.cos(bt)); r_osc = rb - om * np.sin(a) * np.cos(bt)
        if not (abs(r_osc) > abs(rb)) and not (r_osc * rb < 0): which = 1
    if np.sin(a) * np.cos(bt) != 0 and rb != 0:
        om = rb / (np.sin(a) * np.cos(bt)); p_osc = pb - om * np.cos(a) * np.cos(bt)
        if not (abs(p_osc) > abs(pb)) and not (p_osc * pb < 0): which = 2
    if which == 1:
        omega = pb / (np.cos(a) * np.cos(bt)); osc = [0, qb - omega * np.sin(bt), rb - omega * np.sin(a) * np.cos(bt)]
    elif which == 2:
        omega = rb / (np.sin(a) * np.cos(bt)); osc = [pb - omega * np.cos(a) * np.cos(bt), qb - omega * np.sin(bt), 0]
    else:
        osc = [pb, qb, rb]
    tas = max(tas_kts, 1.0)                   # Saturation1 [1, 10000]
    b2vt = p['b'] / (2 * tas * KTS2FT_HYKAL); c2vt = p['cbar'] / (2 * tas * KTS2FT_HYKAL)
    phat, qhat, rhat = osc[0] * b2vt, osc[1] * c2vt, osc[2] * b2vt
    C[[0, 2, 4]] += T_q([[alpha_deg, qhat]])[0]
    C[[1, 3, 5]] += T_p([[alpha_deg, phat]])[0]
    C[[1, 3, 5]] += T_r([[alpha_deg, rhat]])[0]
    if omega != 0.0:   # Rotary Balance: dC6_w(alpha, sat(omega*b2vt, +-0.5), beta)
        what = np.clip(omega * b2vt, -0.5, 0.5)
        C += T_w([[alpha_deg, what, beta_deg]])[0]
    # NASA bias convention (blockdiagram BiasSurfs): AILL = -aileron, AILR = +aileron; RUDU = RUDL = rudder
    if da_deg != 0.0:
        C += ail_C6(alpha_deg, beta_deg, -da_deg, da_deg)
    if dr_deg != 0.0:
        C += rud_C6(alpha_deg, beta_deg, dr_deg, dr_deg)
    return C, qhat

def dcm_nb(phi, th, psi):  # body <- NED
    cph, sph, cth, sth, cps, sps = np.cos(phi), np.sin(phi), np.cos(th), np.sin(th), np.cos(psi), np.sin(psi)
    return np.array([[cth * cps, cth * sps, -sth],
                     [sph * sth * cps - cph * sps, sph * sth * sps + cph * cps, sph * cth],
                     [cph * sth * cps + sph * sps, cph * sth * sps - sph * cps, cph * cth]])

def f12(x, u, p):
    """x=[u v w p q r xN yE h phi th psi] (ft, ft/s, rad), u=[de_deg, thr_pct]. Returns xdot and aux."""
    ub, vb, wb, pb, qb, rb, xn, ye, h, phi, th, psi = x
    de, thr = u[0], u[1]
    da, dr = (u[2], u[3]) if len(u) > 2 else (0.0, 0.0)
    rho, pratio = atmos(h)
    V = np.sqrt(ub * ub + vb * vb + wb * wb)
    alpha = np.arctan2(wb, ub) / D2R
    beta = np.arcsin(vb / V) / D2R  # AuxVariables Trigonometric Function1 atan2(v, |[u w]|) equivalent for |beta|<90
    beta = np.arctan2(vb, np.hypot(ub, wb)) / D2R
    qbar = 0.5 * rho * V * V
    C, qhat = aero_C6(alpha, beta, (pb, qb, rb), V * FPS2KTS, de, p, da, dr)
    F_a = qbar * p['S'] * C[:3]
    M_a = np.cross(p['cp'] - p['cg'], F_a) + qbar * p['S'] * np.array([p['b'], p['cbar'], p['b']]) * C[3:]
    # Engines (bypass dynamics in trim/linearise mode): Throttle_2_RPMref -> RPMref_2_Thrust * pratio - ram drag, sat >=0
    rpm = np.polyval(C_THROTTLE, thr)
    Tmag = max(0.0, np.polyval(C_THRUST, rpm) * pratio - p['ram_drag_coef'] * qbar * p['S'])
    TL = Tmag * thrust_dir(p['engl_ang']); TR = Tmag * thrust_dir(p['engr_ang'])
    M_e = np.cross(p['engl_pos'] - p['cg'], TL) + np.cross(p['engr_pos'] - p['cg'], TR)
    shaft = (np.pi * (0.75 / 12) ** 4 / 32) * (6.25 / 12) * 15.2 * (2 * np.pi / 60)
    hmag = shaft * rpm * 123000 / 100
    H = hmag * thrust_dir(p['engl_ang']) + hmag * thrust_dir(p['engr_ang'])
    omega = np.array([pb, qb, rb])
    M_e = M_e + np.cross(omega, H)            # NASA Engines: Sum(CG torque, pqr x H)
    m = p['w0'] / G_FT
    Cnb = dcm_nb(phi, th, psi)
    F_g = m * G_FT * Cnb @ np.array([0, 0, 1.0])
    F = F_a + TL + TR + F_g
    M = M_a + M_e
    Vb = np.array([ub, vb, wb])
    vdot = F / m - np.cross(omega, Vb)
    I = p['I']
    wdot = np.linalg.solve(I, M - np.cross(omega, I @ omega))
    eul = np.array([pb + np.tan(th) * (qb * np.sin(phi) + rb * np.cos(phi)),
                    qb * np.cos(phi) - rb * np.sin(phi),
                    (qb * np.sin(phi) + rb * np.cos(phi)) / np.cos(th)])
    ned = Cnb.T @ Vb
    xd = np.r_[vdot, wdot, ned[0], ned[1], -ned[2], eul]
    aux = dict(alpha=alpha, beta=beta, V=V, qbar=qbar, rho=rho, thrust_each_lbf=Tmag, C=C.tolist(), qhat=qhat)
    return xd, aux

def trim_level(p, tas_fps=None, alpha_deg=None, guess=(4.0, 0.0, 40.0)):
    """Wings-level, gamma=0, q=0 trim. Unknowns: (alpha or V), de, thr."""
    def state(z):
        if tas_fps is not None:
            a = z[0] * D2R; V = tas_fps
        else:
            a = alpha_deg * D2R; V = z[0]
        return np.array([V * np.cos(a), 0, V * np.sin(a), 0, 0, 0, 0, 0, p['alt_ft'], 0, a, 0.0])
    def res(z):
        xd, _ = f12(state(z), (z[1], z[2]), p)
        return [xd[0], xd[2], xd[4] * 10]
    z0 = [guess[0] if tas_fps is not None else 100.0, guess[1], guess[2]]
    z, info, ier, msg = fsolve(res, z0, full_output=True, xtol=1e-13)
    x = state(z); u = (z[1], z[2])
    xd, aux = f12(x, u, p)
    return x, u, xd, aux, ier

def linearize_lon(x, u, p):
    """Central differences on the full 12-state model, then keep (u,w,q,theta) by truncation
    (NASA linmodel: modred(...,'del')), then transform (u,w)->(V,alpha). Returns A4,B4 in SI-free
    units: V in ft/s, angles rad, q rad/s, de in rad."""
    n = 12; A = np.zeros((n, n))
    for i in range(n):
        h = 1e-5 * (1 + abs(x[i])); d = np.zeros(n); d[i] = h
        A[:, i] = (f12(x + d, u, p)[0] - f12(x - d, u, p)[0]) / (2 * h)
    hde = 1e-4  # deg
    Bde = (f12(x, (u[0] + hde, u[1]), p)[0] - f12(x, (u[0] - hde, u[1]), p)[0]) / (2 * hde) / D2R  # per rad
    keep = [0, 2, 4, 10]
    Auw = A[np.ix_(keep, keep)]; Buw = Bde[keep]
    ub, wb = x[0], x[2]; V = np.hypot(ub, wb)
    T = np.eye(4)
    T[0, 0] = ub / V; T[0, 1] = wb / V
    T[1, 0] = -wb / V ** 2; T[1, 1] = ub / V ** 2
    A4 = T @ Auw @ np.linalg.inv(T); B4 = T @ Buw
    return A4, B4, A

def modes(A):
    ev = np.linalg.eigvals(A)
    pairs = sorted([l for l in ev if l.imag > 1e-9], key=lambda l: -abs(l))
    out = {}
    for name, l in zip(['SP', 'PH'], pairs):
        wn = abs(l); out[name] = dict(re=l.real, im=l.imag, wn=wn, zeta=-l.real / wn, f_hz=wn / 2 / np.pi, period_s=2 * np.pi / l.imag)
    return out

FT = 0.3048
def A_to_SI(A4, B4):
    S = np.diag([FT, 1, 1, 1])
    return S @ A4 @ np.linalg.inv(S), S @ B4

# ----------------------------------------------------------------------------------------------
# Chakraborty, Seiler & Balas (2011) configuration (paper: gtm-eval/papers/chakraborty.pdf)
# Table 1 (p.5), Eqs (1)-(14) (pp.5-8), trim Eq (16) (p.13), A,B Eqs (31)-(32) and eig (p.21-22).
# ----------------------------------------------------------------------------------------------
CH = dict(S=0.5483, cbar=0.2790, m=22.50, Iyy=5.768, rho=1.224, g=9.810, eps2=0.0375, eps3=-0.0294, rx=0.1371, rz=0.0907)
def ch_thrust(dth):  # Eq (11), per engine, N
    return -8.751e-6 * dth ** 3 + 5.115e-3 * dth ** 2 + 3.673e-1 * dth + 4.825

def ch_f(xs, us):
    V, a, q, th = xs; de, dth = us   # de rad, dth percent
    ad = a / D2R
    qhat = CH['cbar'] / (2 * V) * q
    C = np.array(T_bas([[ad, 0.0]])[0])[[0, 2, 4]] + T_ele([[ad, 0.0, 0.0, de / D2R]])[0] + T_q([[ad, qhat]])[0]
    CX, CZ, Cm = C
    CD = -(np.cos(a) * CX + np.sin(a) * CZ); CL = -(-np.sin(a) * CX + np.cos(a) * CZ)  # Eq (14)
    qb = 0.5 * CH['rho'] * V * V
    D, L, M = qb * CH['S'] * CD, qb * CH['S'] * CL, qb * CH['S'] * CH['cbar'] * Cm
    T = ch_thrust(dth)
    Tx = 2 * T * np.cos(CH['eps2']) * np.cos(CH['eps3']); Tz = 2 * T * np.sin(CH['eps2']) * np.cos(CH['eps3'])
    Tm = CH['rz'] * Tx - CH['rx'] * Tz
    m, g = CH['m'], CH['g']
    Vd = (-D - m * g * np.sin(th - a) + Tx * np.cos(a) + Tz * np.sin(a)) / m
    adot = (-L + m * g * np.cos(th - a) - Tx * np.sin(a) + Tz * np.cos(a)) / (m * V) + q
    qd = (M + Tm) / CH['Iyy']
    return np.array([Vd, adot, qd, q])

def ch_trim(V=45.0):
    def r(z):
        a, de, dth = z
        return ch_f([V, a, 0, a], [de, dth])[:3]
    a, de, dth = fsolve(r, [0.05, 0.05, 15.0], xtol=1e-13)
    return a, de, dth

def ch_lin(V, a, de, dth):
    x0 = np.array([V, a, 0.0, a]); A = np.zeros((4, 4))
    for i in range(4):
        h = 1e-6 * (1 + abs(x0[i])); d = np.zeros(4); d[i] = h
        A[:, i] = (ch_f(x0 + d, [de, dth]) - ch_f(x0 - d, [de, dth])) / (2 * h)
    h = 1e-6
    Bv = (ch_f(x0, [de + h, dth]) - ch_f(x0, [de - h, dth])) / (2 * h)
    return A, Bv

def run():
    out = {'source': 'validation/gtm_ref.py (independent Python reference)', 'nasa_config': {}, 'chakraborty_config': {}}
    p = nasa_params()
    def pack(x, u, xd, aux, A4, B4):
        A_si, B_si = A_to_SI(A4, B4)
        return dict(tas_mps=aux['V'] * FT, alpha_deg=aux['alpha'], theta_deg=x[10] / D2R, elevator_deg=u[0], throttle_pct=u[1],
                    thrust_each_N=aux['thrust_each_lbf'] * 4.4482216152605, rho_kgm3=aux['rho'] * 515.378818,
                    residual_max=float(np.max(np.abs(xd[:6]))), A4_SI=A_si.tolist(), B4_SI=B_si.tolist(), modes=modes(A4))
    cases = {}
    for V in (33.5, 45.0):
        x, u, xd, aux, ier = trim_level(p, tas_fps=V / FT)
        A4, B4, _ = linearize_lon(x, u, p)
        cases[f'tas_{V}'] = pack(x, u, xd, aux, A4, B4)
    for a in (2, 4, 6, 8, 10):
        x, u, xd, aux, ier = trim_level(p, alpha_deg=a)
        A4, B4, _ = linearize_lon(x, u, p)
        d = pack(x, u, xd, aux, A4, B4); d['eas_kts'] = aux['V'] * FPS2KTS * np.sqrt(aux['rho'] / 0.0023769)
        cases[f'alpha_{a}'] = d
    out['nasa_config'] = cases
    # Chakraborty
    a, de, dth = ch_trim(45.0)
    A, Bv = ch_lin(45.0, a, de, dth)
    As = A[1:3, 1:3]; Bs = Bv[1:3]
    ev = np.linalg.eigvals(As)
    out['chakraborty_config'] = dict(alpha_rad=a, elevator_rad=de, throttle_pct=dth, A_sp=As.tolist(), B_sp=Bs.tolist(),
                                     eig_sp=[[e.real, e.imag] for e in ev], A4=A.tolist(), modes4=modes(A))
    with open(os.path.join(HERE, 'reference_python.json'), 'w') as fh:
        json.dump(out, fh, indent=1, default=float)
    return out

if __name__ == '__main__':
    o = run()
    np.set_printoptions(precision=4, suppress=True)
    for k, c in o['nasa_config'].items():
        m = c['modes']
        print(f"{k:10s} V={c['tas_mps']:.3f} a={c['alpha_deg']:.3f} de={c['elevator_deg']:.3f} thr={c['throttle_pct']:.2f} res={c['residual_max']:.1e} "
              f"SP {m['SP']['re']:.3f}±{m['SP']['im']:.3f}j f={m['SP']['f_hz']:.3f}Hz z={m['SP']['zeta']:.3f} | PH f={m['PH']['f_hz']:.4f}Hz T={m['PH']['period_s']:.2f}s z={m['PH']['zeta']:.3f}"
              + (f" eas={c['eas_kts']:.1f}kt" if 'eas_kts' in c else ''))
    c = o['chakraborty_config']
    print('Chakraborty cfg trim: a', c['alpha_rad'], 'de', c['elevator_rad'], 'thr', c['throttle_pct'])
    print('A_sp', np.array(c['A_sp']), 'B_sp', c['B_sp'], 'eig', c['eig_sp'])

# --- Structural cross-check: Chakraborty Appendix A.1 polynomial coefficients (pp.36-37) + Eq (12) 1/V fit.
def ch_poly_f(xs, us, use_invV_fit=True):
    V, a, q, th = xs; de, dth = us
    invV = (-5.304e-4 * V + 4.699e-2) if use_invV_fit else 1.0 / V
    qh = CH['cbar'] / 2 * invV * q
    CD = (-1.477*a**3 + 3.110*a**2 - 1.303e-1*a + 3.060e-2
          + (-5.943e-2*a**2 + 1.435e-1*a*de + 5.967e-2*de**2 + 2.661e-2*a + 2.733e-2*de - 1.903e-3)
          + (-2.197e-2*a**2 + 33.58*a*qh - 151.0*qh**2 - 3.022e-3*a - 9.691e-1*qh + 2.221e-4))
    CL = (2.141*a**3 - 6.575*a**2 + 5.298*a + 5.337e-2
          + (4.188e-3*a**2 - 3.438e-1*a*de + 9.293e-2*de**2 - 3.497e-2*a + 4.610e-1*de + 2.543e-3)
          + (2.297e-2*a**2 - 1.359*a*qh - 856.7*qh**2 - 1.673e-2*a + 34.38*qh + 3.703e-3))
    Cm = (-2.199e-1*a**3 + 5.912e-1*a**2 - 1.498*a + 1.516e-1 + (1.263*a*de - 1.887*de) + (-41.24*qh))
    qb = 0.5 * CH['rho'] * V * V
    D, L, M = qb*CH['S']*CD, qb*CH['S']*CL, qb*CH['S']*CH['cbar']*Cm
    T = ch_thrust(dth)
    Tx = 2*T*np.cos(CH['eps2'])*np.cos(CH['eps3']); Tz = 2*T*np.sin(CH['eps2'])*np.cos(CH['eps3'])
    Tm = CH['rz']*Tx - CH['rx']*Tz
    m, g = CH['m'], CH['g']
    Vd = (-D - m*g*np.sin(th - a) + Tx*np.cos(a) + Tz*np.sin(a)) / m
    adot = (-L + m*g*np.cos(th - a) - Tx*np.sin(a) + Tz*np.cos(a)) * invV / m + q
    qd = (M + Tm) / CH['Iyy']
    return np.array([Vd, adot, qd, q])

def ch_poly_check():
    # evaluate at the paper's printed trim point (Eq 16; note the paper's labels for de/dth are swapped:
    # 0.04892 rad is the elevator, 14.33 % the throttle)
    V, a, de, dth = 45.0, 0.04924, 0.04892, 14.33
    x0 = np.array([V, a, 0, a])
    res = ch_poly_f(x0, [de, dth])
    A = np.zeros((4, 4))
    for i in range(4):
        h = 1e-6; d = np.zeros(4); d[i] = h
        A[:, i] = (ch_poly_f(x0 + d, [de, dth]) - ch_poly_f(x0 - d, [de, dth])) / (2 * h)
    Bv = (ch_poly_f(x0, [de + 1e-6, dth]) - ch_poly_f(x0, [de - 1e-6, dth])) / 2e-6
    return res, A[1:3, 1:3], Bv[1:3], np.linalg.eigvals(A[1:3, 1:3])
