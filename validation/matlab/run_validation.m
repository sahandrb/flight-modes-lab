function R = run_validation(gtmDir, outDir)
%RUN_VALIDATION  Reproduce Flight Modes Lab key numbers with NASA's own GTM_DesignSim tools.
%   R = run_validation(gtmDir, outDir)
%   gtmDir : path to NASA GTM_DesignSim 'gtm_design' folder (contains setup.m, trimgtm.m, linmodel.m).
%            Defaults to the GTM_DESIGNSIM environment variable. GTM_DesignSim is NOT included in this
%            repository (NASA Open Source Agreement 1.3); obtain it from NASA (github.com/nasa/GTM_DesignSim).
%   outDir : where matlab_results.json is written (default ../results).
%   Uses only NASA's trimgtm (trim) and linmodel (linearisation, vabflag=1) plus MATLAB eig/lqr/place.
%   Conditions = NASA defaults from init_design: 800 ft, 57.75 lb, CG 21.99 % MAC, gamma = 0, beta = 0.
%   Licence: MIT (this script).
if nargin < 1 || isempty(gtmDir), gtmDir = getenv('GTM_DESIGNSIM'); end
if nargin < 2 || isempty(outDir), outDir = fullfile(fileparts(mfilename('fullpath')), '..', 'results'); end
here = pwd; cleanup = onCleanup(@() cd(here));
cd(gtmDir); setup;
% MATLAB R2025b no longer supports calling a Simulink model with zero arguments (linmodel.m line 56,
% written for 2013-era MATLAB). We generate a runtime copy of NASA's linmodel.m with that single call
% replaced by the documented equivalent gtm_design([],[],[],'sizes'). NASA's files are not modified.
patchDir = fullfile(tempdir, 'fml_linmodel_patch'); if ~exist(patchDir, 'dir'), mkdir(patchDir); end
src = fileread(fullfile(gtmDir, 'mfiles', 'linmodel.m'));
old = '[tmp1,tmp2,Statename]=gtm_design;'; assert(contains(src, old), 'unexpected linmodel.m version');
src = strrep(src, old, '[tmp1,tmp2,Statename]=gtm_design([],[],[],''sizes'');');
fid = fopen(fullfile(patchDir, 'linmodel.m'), 'w'); fwrite(fid, src); fclose(fid);
addpath(patchDir, '-begin'); rehash path;
d2r = pi/180; ft = 0.3048;
R = struct();
R.matlab_version = version;
v = ver; R.toolboxes = strjoin(cellfun(@(n,vv) [n ' ' vv], {v.Name}, {v.Version}, 'UniformOutput', false), '; ');
R.date_utc = char(datetime('now', 'TimeZone', 'UTC', 'Format', 'yyyy-MM-dd HH:mm:ss'));
R.gtm_tools = 'NASA GTM_DesignSim trimgtm + linmodel(MWS,1)';
speeds = [45 33.5];
for k = 1:numel(speeds)
  V = speeds(k);
  loadmws(init_design(), 'gtm_design');
  [MWS, ~, Tc, Err] = trimgtm(struct('tas', V/ft*0.592487, 'gamma', 0), 'elev', 0);
  [~, lon, lat] = linmodel(MWS, 1);
  S = diag([ft 1 1 1]);                       % V: ft/s -> m/s; alpha, q, theta already rad, rad/s
  Alon = S*lon.a/S; Blon = S*lon.b(:,1)/d2r;  % elevator input: deg -> rad (sum of 4 panels, as linmodel groups it)
  Alat = lat.a;     Blat = lat.b(:,1:2)/d2r;  % beta,p,r,phi | aileron, rudder (deg -> rad)
  c = struct();
  c.tas_mps = V; c.trim_err = Err; c.trim = Tc;
  c.lon_states = strjoin(lon.StateName', ','); c.lat_states = strjoin(lat.StateName', ',');
  c.lon_inputs = strjoin(lon.InputName', ','); c.lat_inputs = strjoin(lat.InputName', ',');
  c.Alon = Alon; c.Blon = Blon; c.Alat = Alat; c.Blat = Blat;
  e = eig(Alon); [~, i] = sort(abs(e), 'descend'); e = e(i);
  c.lon_eig_re = real(e)'; c.lon_eig_im = imag(e)';
  sp = e(1); ph = e(3);
  c.sp = struct('re', real(sp), 'im', abs(imag(sp)), 'zeta', -real(sp)/abs(sp), 'fn_hz', abs(sp)/2/pi);
  c.ph = struct('re', real(ph), 'im', abs(imag(ph)), 'zeta', -real(ph)/abs(ph), 'period_s', 2*pi/abs(imag(ph)));
  el = eig(Alat); c.lat_eig_re = real(el)'; c.lat_eig_im = imag(el)';
  dr = el(imag(el) ~= 0); dr = dr(1); rr = sort(real(el(imag(el) == 0)));
  c.dutch = struct('re', real(dr), 'im', abs(imag(dr)), 'zeta', -real(dr)/abs(dr));
  if numel(rr) == 2, c.roll = rr(1); c.spiral = rr(2); end
  if k == 1
    % LQR, Bryson weights exactly as the lesson defaults (src/core/ctl.ts, validation/python/gtm_ctl.py)
    Q = diag(1 ./ [1, 1*d2r, 5*d2r, 2*d2r].^2); Rr = 1/(2*d2r)^2;
    [K, ~, ecl] = lqr(Alon, Blon, Q, Rr); c.lqr_lon_K = K; c.lqr_lon_cl_re = real(ecl)'; c.lqr_lon_cl_im = imag(ecl)';
    Ql = diag(1 ./ [1*d2r, 10*d2r, 5*d2r, 5*d2r].^2); Rl = diag(1 ./ [5*d2r, 5*d2r].^2);
    c.lqr_lat_K = lqr(Alat, Blat, Ql, Rl);
    % SAS (lesson default): short period moved to zeta 0.7 at its open-loop wn, phugoid kept
    wn = abs(sp); tgt = [-0.7*wn + 1i*wn*sqrt(1-0.49); -0.7*wn - 1i*wn*sqrt(1-0.49); ph; conj(ph)];
    c.sas_K = place(Alon, Blon, tgt);
  end
  R.cases.(sprintf('tas_%s', strrep(num2str(V), '.', '_'))) = c;
end
if ~exist(outDir, 'dir'), mkdir(outDir); end
fid = fopen(fullfile(outDir, 'matlab_results.json'), 'w'); fwrite(fid, jsonencode(R, 'PrettyPrint', true)); fclose(fid);
fprintf('wrote %s\n', fullfile(outDir, 'matlab_results.json'));
end
