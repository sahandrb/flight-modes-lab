# NOSA 1.3 — part of data/gtm-nasa (Modification of NASA GTM_DesignSim, LAR-17625-1). See ../NOTICE.md.
"""Convert NASA T2_polynomial_aerodatabase.mat -> little-endian Float64 .bin + JSON manifest,
plus SI vehicle parameters and interpolation fixtures. Output is byte-reproducible (no timestamps)."""
import hashlib, json, os, re, sys
import numpy as np, scipy.io as sio
from scipy.interpolate import RegularGridInterpolator

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'source'); OUT = os.path.join(HERE, '..', 'generated')
SHA = {'T2_polynomial_aerodatabase.mat': '7f34845a54bcecdd788f91226b6be6b386612b3cb691a42538854b4c49466f5c',
       'AC_baseparams_T2.m': 'e7d4c93447085f023e83863aa9b49b3e964fc850ec0d62beafc06bc818541ba0'}
# (table, axis field names in data order, outputs)
TABLES = [('C6_bas', ['alpha', 'beta'], ['CX', 'CY', 'CZ', 'Cl', 'Cm', 'Cn']),
          ('dC3_sym', ['alpha', 'beta'], ['CY', 'Cl', 'Cn']),
          ('dC3_ele', ['alpha', 'beta', 'stab', 'elev'], ['CX', 'CZ', 'Cm']),
          ('dC3_q', ['alpha', 'qhat'], ['CX', 'CZ', 'Cm']),
          ('dC3_p', ['alpha', 'phat'], ['CY', 'Cl', 'Cn']),
          ('dC3_r', ['alpha', 'rhat'], ['CY', 'Cl', 'Cn']),
          ('dC6_ail', ['alpha', 'beta', 'ail'], ['CX', 'CY', 'CZ', 'Cl', 'Cm', 'Cn']),
          ('dC6_rud', ['alpha', 'beta', 'rud'], ['CX', 'CY', 'CZ', 'Cl', 'Cm', 'Cn']),
          ('dC6_w', ['alpha', 'what', 'beta'], ['CX', 'CY', 'CZ', 'Cl', 'Cm', 'Cn'])]
EXCLUDED = {'dC6_damage': 'damage cases out of scope', 
            'dC6_spo': 'spoilers deferred', 'dC3_flp': 'flaps deferred',
            'dC3_lgr': 'gear deferred', 'flaps': 'flaps deferred'}
FT, SLUGFT2, LB, LBF = 0.3048, 1.3558179483314004, 0.45359237, 4.4482216152605

def sha(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()

def main(out=OUT):
    for f, h in SHA.items():
        got = sha(os.path.join(SRC, f))
        if got != h: sys.exit(f'sha256 mismatch for {f}: {got}')
    os.makedirs(out, exist_ok=True)
    m = sio.loadmat(os.path.join(SRC, 'T2_polynomial_aerodatabase.mat'), struct_as_record=False, squeeze_me=True)
    blobs, off = [], 0
    man = {'source_mat_sha256': SHA['T2_polynomial_aerodatabase.mat'], 'ver': m['ver'], 'converter': '1.1',
                          'order': 'C (row-major, last index fastest)', 'dtype': 'float64-le', 'tables': [], 'excluded': EXCLUDED,
                          'notes': ['dC3_q doc says qhat = q_osc*c/v^2, but the Simulink hykal block uses c/(2*V_kts*1.689 ft/s/kt).',
                                    'NASA AeroTable spreadsheet lists dC3_q outputs as [Cy,Cl,Cn]; the .mat doc and the Simulink wiring use dCX,dCZ,dCm.',
                                    'Main tables use linear extrapolation; rate tables (dC3_p/q/r) clip at the grid edge (Simulink extrapMethod).',
                                    'dC6_ail is the RIGHT aileron only (left = NegateLateral * T(alpha,-beta,AILL)); dC6_rud covers negative rudder only (mirrored for positive); dC6_w is the rotary-balance table, omega_hat saturated to +-0.5 (assumed clip, PreLookup library block).']}
    for name, axes, outs in TABLES:
        t = m[name]; data = np.ascontiguousarray(t.data, dtype='<f8')
        dims = [{'name': a, 'unit': ('deg' if a in ('alpha', 'beta', 'stab', 'elev', 'ail', 'rud') else 'nondim'),
                 'breakpoints': [float(v) for v in np.asarray(getattr(t, a), float)]} for a in axes]
        assert list(data.shape) == [len(d['breakpoints']) for d in dims] + [len(outs)], name
        man['tables'].append({'name': name, 'dims': dims, 'outputs': outs, 'shape': list(data.shape), 'offset': off, 'length': int(data.size),
                              'doc': str(getattr(t, 'dim', getattr(t, 'doc', '')))})
        blobs.append(data.tobytes()); off += data.size
    binb = b''.join(blobs)
    open(os.path.join(out, 'gtm_t2_aero.bin'), 'wb').write(binb)
    man['bin_sha256'] = hashlib.sha256(binb).hexdigest()
    json.dump(man, open(os.path.join(out, 'gtm_t2_aero.manifest.json'), 'w'), indent=1)

    src = open(os.path.join(SRC, 'AC_baseparams_T2.m')).read()
    def num(name):
        mm = re.search(r'^\s*(?:MWS\.)?' + re.escape(name) + r'\s*=\s*([-0-9.eE+]+)\s*;', src, re.M)
        if not mm: sys.exit('missing ' + name)
        return float(mm.group(1))
    def vec(name):
        mm = re.search(r'^\s*MWS\.' + re.escape(name) + r'\s*=\s*\[([^\]]*)\]\s*(/12)?', src, re.M)
        if not mm: sys.exit('missing ' + name)
        v = np.array([float(x) for x in mm.group(1).split()]); return (v / 12 if mm.group(2) else v)
    w0 = num('w0'); I = {k: num(k) for k in ('Ixx0', 'Iyy0', 'Izz0', 'Ixz0', 'Iyz0', 'Ixy0')}
    S, c, b, le = num('S'), num('Cbar'), num('b'), num('le_mac')
    assert re.search(r'cg_pos0\s*=\s*\[-\(MWS\.le_mac \+ MWS\.Cbar\*0\.2199\) -0\.1416/12 -0\.9761\]', src)
    assert re.search(r'ref_cg\s*=\s*\[-\(MWS\.le_mac \+ MWS\.Cbar\*0\.25\) 0 -0\.9401\]', src)
    cg = np.array([-(le + c * 0.2199), -0.1416 / 12, -0.9761]); ref = np.array([-(le + c * 0.25), 0, -0.9401])
    fuelpoly = {'Ixx': 0.001076938008733, 'Iyy': 0.002102173236731, 'Izz': 0.001301531989172}  # constant terms of I*_model (fuel_used = 0)
    assert all(str(v) in src for v in ('0.001076938008733', '0.002102173236731', '0.001301531989172'))
    params = {
      'imperial': {'w0_lb': w0, **{k + '_slugft2': v for k, v in I.items()}, 'S_ft2': S, 'Cbar_ft': c, 'b_ft': b, 'le_mac_ft': le,
                   'cg_pos0_ft': cg.tolist(), 'ref_cg_ft': ref.tolist(), 'engl_pos_ft': vec('engl_pos').tolist(), 'engr_pos_ft': vec('engr_pos').tolist()},
      'si': {'mass_kg': w0 * LB, 'S_m2': S * FT ** 2, 'cbar_m': c * FT, 'b_m': b * FT,
             'Ixx': (I['Ixx0'] + fuelpoly['Ixx']) * SLUGFT2, 'Iyy': (I['Iyy0'] + fuelpoly['Iyy']) * SLUGFT2, 'Izz': (I['Izz0'] + fuelpoly['Izz']) * SLUGFT2,
             'Ixz': I['Ixz0'] * SLUGFT2, 'Iyz': I['Iyz0'] * SLUGFT2, 'Ixy': I['Ixy0'] * SLUGFT2,
             'cg_m': (cg * FT).tolist(), 'ref_m': (ref * FT).tolist(), 'le_mac_m': le * FT,
             'engl_pos_m': (vec('engl_pos') * FT).tolist(), 'engr_pos_m': (vec('engr_pos') * FT).tolist(),
             'engl_ang_deg': vec('engl_ang').tolist(), 'engr_ang_deg': vec('engr_ang').tolist()},
      'cg_default_pct_mac': 21.99, 'ref_point_pct_mac': 25.0,
      'frame': 'positions are body-axis (x fwd, y right, z down) vectors relative to the NASA ARS datum',
      'notes': ['Inertia includes polyval(I*_model, fuel_used=0) constant terms (Inertia/Mass/CG Shift > FuelBurnEffects).',
                'Mass is w0/32.17405 slug (lbm->kg 0.45359237 is exact equivalent).'],
      'engine': {'source': 'gtm_design.slx mask of Left/Right_Engine Jetcat P70 + AC_calcparams_T2.m',
                 'Coeff_throttle': [0.000033035538475, -0.008354385314499, 1.191126728328792, 31.518959847101669],
                 'Coeff_thrust_lbf': [0.000014847593013, 0, 0, 0.412662356277121], 'lbf_to_N': LBF, 'ram_drag_coef': 0.010,
                 'rpm_reference': 123000, 'shaft_dia_ft': 0.75 / 12, 'shaft_len_ft': 6.25 / 12, 'shaft_density_slugft3': 15.2,
                 'lag_A': [[-1.336, -0.7314], [1, 0]], 'lag_B': [1, 0], 'lag_C': [-0.1474, 0.7314],
                 'note': 'thrust_each = max(0, polyval(Coeff_thrust, polyval(Coeff_throttle, thr%)) * pratio - ram_drag_coef*qbar*S)'},
      'environment': {'g_ftps2': 32.17405, 'alt_ft_default': 800.0, 'atmosphere': 'layer1atm (1976 std, layer 1)', 'hykal_knots2ft': 1.689, 'fps_to_kts': 0.592487}}
    json.dump(params, open(os.path.join(out, 'gtm_t2_params.json'), 'w'), indent=1)

    rng = np.random.default_rng(20261211); fx = []
    for name, axes, outs in TABLES[:4]:
        t = next(x for x in man['tables'] if x['name'] == name)
        ax = [np.array(d['breakpoints']) for d in t['dims']]
        data = np.frombuffer(binb, '<f8', count=t['length'], offset=8 * t['offset']).reshape(t['shape'])
        f = RegularGridInterpolator(ax, data, bounds_error=False, fill_value=None)
        for k in range(60):
            kind = 'in' if k < 48 else ('bp' if k < 54 else 'out')
            if kind == 'in': q = [rng.uniform(a[0], a[-1]) for a in ax]
            elif kind == 'bp': q = [float(rng.choice(a)) for a in ax]
            else: q = [rng.uniform(a[0] - (a[1] - a[0]), a[-1] + (a[-1] - a[-2])) for a in ax]
            qc = [min(max(v, a[0]), a[-1]) for v, a in zip(q, ax)]
            fx.append({'table': name, 'query': q, 'linear': f([q])[0].tolist(), 'clip': f([qc])[0].tolist()})
    json.dump(fx, open(os.path.join(out, 'interp_fixtures.json'), 'w'))
    print('tables', len(TABLES), 'floats', off, 'bin sha256', man['bin_sha256'])

if __name__ == '__main__':
    main(sys.argv[2] if len(sys.argv) > 2 and sys.argv[1] == '--out' else OUT)
