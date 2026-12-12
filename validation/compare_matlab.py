"""Compare Flight Modes Lab engine numbers with NASA GTM_DesignSim run in MATLAB.

Inputs : validation/engine_output*.json (app engine, exported by tests/validation-export.test.ts)
         validation/results/matlab_results.json (validation/matlab/run_validation.m, NASA trimgtm + linmodel)
Outputs: validation/results/comparison_matlab.csv and COMPARISON_MATLAB.md
Licence: MIT.
"""
import csv, json, math, os

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, 'results')
L = lambda f: json.load(open(os.path.join(HERE, f)))
app, lat, ctl = L('engine_output.json'), L('engine_output_lat.json'), L('engine_output_ctl.json')
M = json.load(open(os.path.join(RES, 'matlab_results.json')))
m45, m33 = M['cases']['tas_45'], M['cases']['tas_33_5']

TOL = {'angle': ('abs', 0.02, 'deg'), 'throttle': ('abs', 0.2, '% pts'), 'eig': ('rel', 0.01, '|dλ|/|λ|'),
       'zeta': ('abs', 0.005, ''), 'rel1': ('rel', 0.01, ''), 'gain': ('rel', 0.02, 'per element')}
rows = []

def add(group, name, a, m, kind, note=''):
    mode, tol, unit = TOL[kind]
    if isinstance(a, complex) or isinstance(m, complex):
        err = abs(a - m); rel = err / abs(m)
        fmt = lambda z: f'{z.real:.4f}{z.imag:+.4f}j'
    elif isinstance(a, list):
        err = max(abs(x - y) for x, y in zip(a, m))
        rel = max(abs(x - y) / abs(y) for x, y in zip(a, m))
        fmt = lambda v: '[' + ', '.join(f'{x:.4g}' for x in v) + ']'
    else:
        err = abs(a - m); rel = err / abs(m) if m else float('inf'); fmt = lambda x: f'{x:.4f}'
    ok = (err if mode == 'abs' else rel) <= tol
    verdict = 'PASS' if ok else 'FAIL'
    if note.startswith('INFO'): verdict = 'INFO'
    rows.append(dict(group=group, quantity=name, app=fmt(a), matlab=fmt(m), abs_err=f'{err:.3g}', rel_err=f'{rel:.2%}',
                     tolerance=f'{mode} {tol} {unit}'.strip(), result=verdict, note=note))

def cpx(d): return complex(d['re'], abs(d['im']))

ft = app['lesson']['fullTrim']; T = m45['trim']
G = '45 m/s full trim'
add(G, 'alpha [deg]', ft['alpha_deg'], T['alpha'], 'angle')
add(G, 'elevator [deg]', ft['elevator_deg'], T['elevator'], 'angle')
add(G, 'throttle [%]', ft['throttle_pct'], T['throttle'], 'throttle')
add(G, 'rudder [deg]', ft['rudder_deg'], T['rudder'], 'angle')
add(G, 'roll angle [deg]', ft['phi_deg'], T['roll'], 'angle')
c = app['cases']['tas_45.0']; G = '45 m/s level trim (longitudinal only)'
info = 'INFO: app longitudinal-only trim (lateral residual ignored) vs NASA full trim; not the same condition'
add(G, 'alpha [deg]', c['alpha_deg'], T['alpha'], 'angle', info)
add(G, 'elevator [deg]', c['elevator_deg'], T['elevator'], 'angle', info)
add(G, 'throttle [%]', c['throttle_pct'], T['throttle'], 'throttle', info)
G = '45 m/s longitudinal modes'
add(G, 'short period λ (lesson numbers)', cpx(c['SP']), cpx(m45['sp']), 'eig')
add(G, 'short period ζ', c['SP']['zeta'], m45['sp']['zeta'], 'zeta')
add(G, 'short period f_n [Hz]', math.hypot(c['SP']['re'], c['SP']['im']) / 2 / math.pi, m45['sp']['fn_hz'], 'rel1')
add(G, 'phugoid λ', cpx(c['PH']), cpx(m45['ph']), 'eig')
add(G, 'phugoid period [s]', c['PH']['period_s'], m45['ph']['period_s'], 'rel1')
add(G, 'phugoid ζ', c['PH']['zeta'], m45['ph']['zeta'], 'zeta')
sp_ft = [d for d in app['lesson']['openLoop'] if d['name'] == 'SP'][0]
add(G, 'short period λ (full-trim lesson model)', cpx(sp_ft), cpx(m45['sp']), 'eig')
f45 = app['full']['tas_45.0']
add(G, 'phugoid λ (full-trim lesson model)', cpx(f45['PH']), cpx(m45['ph']), 'eig')
add(G, 'phugoid period [s] (full-trim lesson model)', f45['PH']['period_s'], m45['ph']['period_s'], 'rel1')
G = '45 m/s lateral modes'; md = lat['cases']['tas_45.0']['modes']
add(G, 'Dutch roll λ', cpx(md['DR']), cpx(m45['dutch']), 'eig')
add(G, 'Dutch roll ζ', md['DR']['zeta'], m45['dutch']['zeta'], 'zeta')
add(G, 'roll subsidence λ', md['ROLL']['re'], m45['roll'], 'eig')
add(G, 'spiral λ', md['SPIRAL']['re'], m45['spiral'], 'eig')
G = '45 m/s control design'
add(G, 'LQR K lon default (V,α,q,θ)', ctl['lon']['default']['K'][0], m45['lqr_lon_K'], 'gain')
kl = ctl['lat']['default']['K']
add(G, 'LQR K lat default, aileron row', kl[0], m45['lqr_lat_K'][0], 'gain')
add(G, 'LQR K lat default, rudder row', kl[1], m45['lqr_lat_K'][1], 'gain')
add(G, 'SAS K (SP to ζ 0.7; Ackermann vs MATLAB place)', app['lesson']['K'], m45['sas_K'], 'gain')
T = m33['trim']; f = app['full']['tas_33.5']; G = '33.5 m/s full trim + longitudinal modes (lesson model)'
add(G, 'alpha [deg]', f['alpha_deg'], T['alpha'], 'angle')
add(G, 'elevator [deg]', f['elevator_deg'], T['elevator'], 'angle')
add(G, 'throttle [%]', f['throttle_pct'], T['throttle'], 'throttle')
add(G, 'short period λ', cpx(f['SP']), cpx(m33['sp']), 'eig')
add(G, 'short period ζ', f['SP']['zeta'], m33['sp']['zeta'], 'zeta')
add(G, 'phugoid λ', cpx(f['PH']), cpx(m33['ph']), 'eig')
add(G, 'phugoid ζ', f['PH']['zeta'], m33['ph']['zeta'], 'zeta')
c = app['cases']['tas_33.5']; G = '33.5 m/s longitudinal-only trim (superseded)'
why = 'INFO: superseded 12 Dec 2026 by the full-trim rows above. The longitudinal-only trim lands at alpha 8.007 deg, past the 8 deg aero-table breakpoint, NASA full trim at 7.985 deg; M_alpha differs (-13.1 vs -21.1 1/s^2). Kept to document the mismatch that was found'
add(G, 'alpha [deg]', c['alpha_deg'], T['alpha'], 'angle', why)
add(G, 'elevator [deg]', c['elevator_deg'], T['elevator'], 'angle', why)
add(G, 'short period λ', cpx(c['SP']), cpx(m33['sp']), 'eig', why)
add(G, 'phugoid λ', cpx(c['PH']), cpx(m33['ph']), 'eig', why)
c = lat['cases']['tas_33.5']; G = '33.5 m/s full trim + lateral modes'
add(G, 'alpha [deg]', c['alpha_deg'], T['alpha'], 'angle')
add(G, 'elevator [deg]', c['elevator_deg'], T['elevator'], 'angle')
add(G, 'throttle [%]', c['throttle_pct'], T['throttle'], 'throttle')
add(G, 'Dutch roll λ', cpx(c['modes']['DR']), cpx(m33['dutch']), 'eig')
add(G, 'roll subsidence λ', c['modes']['ROLL']['re'], m33['roll'], 'eig')
add(G, 'spiral λ', c['modes']['SPIRAL']['re'], m33['spiral'], 'eig')

os.makedirs(RES, exist_ok=True)
with open(os.path.join(RES, 'comparison_matlab.csv'), 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
n = {k: sum(r['result'] == k for r in rows) for k in ('PASS', 'FAIL', 'INFO')}
out = ["# App engine vs NASA GTM_DesignSim in MATLAB\n",
       f"MATLAB {M['matlab_version']}, run {M['date_utc']} UTC, tools: {M['gtm_tools']} (plus MATLAB eig / lqr / place).",
       "Conditions: NASA §init_design§ defaults (800 ft, 57.75 lb, CG 21.99 % MAC), γ = 0, β = 0, elevator trim. "
       "Linear models: §linmodel(MWS,1)§ 4th-order (V, α, q, θ) and (β, p, r, φ), V converted to m/s, surface inputs to rad. "
       f"Generated by §validation/compare_matlab.py§. **{n['PASS']} pass, {n['FAIL']} fail, {n['INFO']} info.**\n",
       "| group | quantity | app | MATLAB | abs err | rel err | tolerance | result |", "|---|---|---|---|---|---|---|---|"]
for r in rows:
    out.append(f"| {r['group']} | {r['quantity']} | {r['app']} | {r['matlab']} | {r['abs_err']} | {r['rel_err']} | {r['tolerance']} | **{r['result']}** |")
notes = sorted({r['note'] for r in rows if r['note']})
out += ['', '## Notes', ''] + [f'- {x}' for x in notes] + [
    '- Not covered by this MATLAB run (still cross-checked in Python only): Chakraborty et al. 2011 reference poles (their own simplified model, not a GTM_DesignSim configuration), NASA Example-1 doublet peaks, Kalman-filter NEES (Monte Carlo).',
    "- MATLAB R2025b cannot call a Simulink model with zero arguments; §run_validation.m§ therefore runs a runtime copy of NASA §linmodel.m§ with line 56 changed to §gtm_design([],[],[],'sizes')§. NASA files are not modified."]
open(os.path.join(RES, 'COMPARISON_MATLAB.md'), 'w').write(('\n'.join(out) + '\n').replace('§', chr(96)))
print(n)
for r in rows: print(r['result'], '|', r['group'], '|', r['quantity'], '|', r['app'], '|', r['matlab'], '|', r['rel_err'])
