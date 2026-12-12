# validation/matlab — NASA GTM_DesignSim in MATLAB

`run_validation.m` re-computes the app`s key numbers with NASA`s own tools: `trimgtm` (trim) and `linmodel(MWS,1)` (linearisation), followed by MATLAB `eig`, `lqr` and `place`.

GTM_DesignSim is **not** included in this repository (NASA Open Source Agreement 1.3). Get it from NASA (https://github.com/nasa/GTM_DesignSim) and pass the path of its `gtm_design` folder.

Requirements: MATLAB + Simulink + Control System Toolbox (tested with R2025b).

    >> addpath(`<repo>/validation/matlab`)
    >> run_validation(`<path>/GTM_DesignSim/gtm_design`)   % writes ../results/matlab_results.json

Then compare with the app engine on any machine with Python 3:

    python3 validation/compare_matlab.py      # -> validation/results/comparison_matlab.csv, COMPARISON_MATLAB.md

Conditions: NASA `init_design` defaults (800 ft, 57.75 lb, CG 21.99 % MAC), 45 and 33.5 m/s TAS, gamma = 0, beta = 0, elevator trim. States: (V [m/s], alpha, q, theta) and (beta, p, r, phi); surface inputs in rad.

Compatibility note: MATLAB R2025b no longer accepts a Simulink model called with zero arguments, which NASA `linmodel.m` (2013) does on line 56. The script writes a temporary copy of `linmodel.m` with that one call replaced by `gtm_design([],[],[],'sizes')` and puts it first on the path. NASA's files are not changed.
