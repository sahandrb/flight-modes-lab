// MIT — display helpers for the board-style state-space inspector.
// These functions READ the already-computed lesson matrices (A, B, K, modes). They do not
// re-linearise, re-trim, or change the validated 6-DOF engine.
import { closedLoop, modes, latModes, type M4, type Mode, type LatMode } from '../core/linear';
import { eigs, mmul, msub, type Mat } from '../core/ctl';
import { FROUDE_K } from '../core/units';
import type { StepData } from './lessons';

export type Axis = 'lon' | 'lat';
export type LoopKind = 'ol' | 'sas' | 'lqr';

export interface BoardModel {
  axis: Axis;
  loop: LoopKind;
  A: M4;
  B: number[][]; // columns = inputs
  Acl?: M4;
  K?: Mat;
  xLabels: string[];
  xUnits: string[];
  uLabels: string[];
  uUnits: string[];
  V: number;
}

export interface ModalRow {
  id: string;
  name: string;
  loop: LoopKind;
  re: number; im: number;
  wn: number; zeta: number; period: number;
  tHalf: number; tDouble: number;
  wnFs: number; periodFs: number; tHalfFs: number; tDoubleFs: number;
}

const LON_X = ['V', 'α', 'q', 'θ'];
const LON_XU = ['m/s', 'rad', 'rad/s', 'rad'];
const LAT_X = ['β', 'p', 'r', 'φ'];
const LAT_XU = ['rad', 'rad/s', 'rad/s', 'rad'];

/** A − B K for a multi-input plant. B is n×m (columns = inputs), K is m×n. */
export function closedLoopABK(A: M4, B: number[][], K: Mat): M4 {
  const BK = mmul(B, K);
  return msub(A, BK);
}

export function asCols(B: number[] | number[][]): number[][] {
  if (!B.length) return [];
  if (typeof B[0] === 'number') return (B as number[]).map((v) => [v]);
  return B as number[][];
}

function scaleTime(t: number) { return Number.isFinite(t) ? t * FROUDE_K : NaN; }
function scaleFreq(w: number) { return Number.isFinite(w) ? w / FROUDE_K : NaN; }

export function modalRowsFromLon(ms: Mode[], loop: LoopKind, prefix = ''): ModalRow[] {
  return ms.map((m) => ({
    id: prefix + m.name + (loop === 'ol' ? '' : '-CL'),
    name: m.name, loop, re: m.re, im: m.im, wn: m.wn, zeta: m.zeta, period: m.period,
    tHalf: m.tHalf, tDouble: m.re > 0 ? Math.log(2) / m.re : NaN,
    wnFs: scaleFreq(m.wn), periodFs: scaleTime(m.period), tHalfFs: scaleTime(m.tHalf),
    tDoubleFs: m.re > 0 ? scaleTime(Math.log(2) / m.re) : NaN,
  }));
}

export function modalRowsFromLat(ms: LatMode[], loop: LoopKind, prefix = ''): ModalRow[] {
  return ms.map((m) => ({
    id: prefix + m.name + (loop === 'ol' ? '' : '-CL'),
    name: m.name, loop, re: m.re, im: m.im, wn: m.wn, zeta: m.zeta, period: m.period,
    tHalf: m.tHalf, tDouble: m.tDouble,
    wnFs: scaleFreq(m.wn), periodFs: scaleTime(m.period), tHalfFs: scaleTime(m.tHalf), tDoubleFs: scaleTime(m.tDouble),
  }));
}

export function modalRowsFromPoles(poles: { re: number; im: number }[], names: string[], loop: LoopKind): ModalRow[] {
  return poles.filter((p) => p.im >= -1e-12).map((p, i) => {
    const wn = Math.hypot(p.re, p.im);
    const period = Math.abs(p.im) > 1e-9 ? (2 * Math.PI) / Math.abs(p.im) : NaN;
    const tHalf = p.re < 0 ? Math.log(2) / -p.re : NaN;
    const tDouble = p.re > 0 ? Math.log(2) / p.re : NaN;
    const zeta = wn > 1e-12 ? -p.re / wn : NaN;
    return {
      id: (names[i] ?? `λ${i}`) + (loop === 'ol' ? '' : '-CL'),
      name: names[i] ?? `λ${i}`, loop, re: p.re, im: Math.abs(p.im), wn, zeta, period, tHalf, tDouble,
      wnFs: scaleFreq(wn), periodFs: scaleTime(period), tHalfFs: scaleTime(tHalf), tDoubleFs: scaleTime(tDouble),
    };
  });
}

/** Pick the 4×4 model that the current lesson is teaching, plus closed-loop A−BK when SAS/LQR is active. */
export function boardModel(d: StepData, sasOn: boolean): BoardModel | null {
  if (d.sandbox && !d.sandbox.ok) return null;
  if (d.lat && (d.ctl?.kind === 'lat' || !d.ctl)) {
    const p = d.lat.point;
    const B = p.B;
    const model: BoardModel = {
      axis: 'lat', loop: 'ol', A: p.A, B, V: p.trim.V,
      xLabels: LAT_X, xUnits: LAT_XU, uLabels: ['δa', 'δr'], uUnits: ['rad', 'rad'],
    };
    if (d.ctl?.kind === 'lat') {
      model.loop = 'lqr'; model.K = d.ctl.K; model.Acl = closedLoopABK(p.A, B, d.ctl.K);
    }
    return model;
  }
  const p = d.point;
  const B = asCols(p.B);
  const model: BoardModel = {
    axis: 'lon', loop: 'ol', A: p.A, B, V: p.trim.V,
    xLabels: LON_X, xUnits: LON_XU, uLabels: ['δe'], uUnits: ['rad'],
  };
  if (d.ctl?.kind === 'lon') {
    model.loop = 'lqr'; model.K = d.ctl.K; model.Acl = closedLoopABK(p.A, B, d.ctl.K);
  } else if (sasOn && d.sasDesign) {
    model.loop = 'sas'; model.K = [d.sasDesign.K]; model.Acl = d.sasDesign.Acl;
  }
  return model;
}

export function boardModes(d: StepData, model: BoardModel, sasOn: boolean): ModalRow[] {
  if (model.axis === 'lat') {
    const ol = modalRowsFromLat(d.lat!.point.modes, 'ol');
    if (model.Acl) return [...ol, ...modalRowsFromLat(latModes(model.Acl), model.loop)];
    return ol;
  }
  const ol = modalRowsFromLon(d.poles.length ? d.poles : modes(model.A), 'ol');
  if (model.loop === 'sas' && sasOn && d.sasDesign) return [...ol, ...modalRowsFromLon(d.sasDesign.modesCl, 'sas')];
  if (model.Acl) {
    const cl = modes(model.Acl);
    return [...ol, ...modalRowsFromLon(cl, model.loop)];
  }
  return ol;
}

/** Conventional derivative name for A_ij or B_i of the 4×4 teaching models. */
export function entrySymbol(axis: Axis, kind: 'A' | 'B', i: number, j: number): string {
  if (axis === 'lon') {
    const rows = ['V', 'α', 'q', 'θ'], cols = ['V', 'α', 'q', 'θ'];
    if (kind === 'B') return `${rows[i]}_δe`;
    return `${rows[i]}_${cols[j]}`;
  }
  const rows = ['β', 'p', 'r', 'φ'], cols = ['β', 'p', 'r', 'φ'];
  if (kind === 'B') return `${rows[i]}_${j === 0 ? 'δa' : 'δr'}`;
  return `${rows[i]}_${cols[j]}`;
}

export function entryHint(axis: Axis, kind: 'A' | 'B', i: number, j: number): { en: string; fa: string } {
  const lonA: string[][] = [
    ['Speed damping: ∂V̇/∂V (X_V / m plus thrust).', 'میرایی سرعت: ∂V̇/∂V (X_V/m به‌اضافهٔ تراست).'],
    ['∂V̇/∂α — speed change from angle of attack (X_α).', '∂V̇/∂α — تغییر سرعت با زاویهٔ حمله (X_α).'],
    ['∂V̇/∂q — usually small for a rigid aircraft.', '∂V̇/∂q — معمولاً برای هواپیمای صلب کوچک است.'],
    ['Gravity projection ∂V̇/∂θ ≈ −g cos θ₀.', 'تصویر گرانش ∂V̇/∂θ ≈ −g cos θ₀.'],
    ['∂α̇/∂V — incidence change with speed (Z_V).', '∂α̇/∂V — تغییر زاویهٔ حمله با سرعت (Z_V).'],
    ['Lift-curve slope term ∂α̇/∂α (Z_α). Sets the short-period stiffness with M_α.', 'شیب منحنی برآ ∂α̇/∂α (Z_α). همراه M_α سختی short-period را می‌سازد.'],
    ['∂α̇/∂q ≈ 1 + Z_q: pitch rate feeds angle of attack.', '∂α̇/∂q ≈ 1 + Z_q: نرخ پیچ به زاویهٔ حمله می‌رسد.'],
    ['∂α̇/∂θ — gravity / flight-path coupling.', '∂α̇/∂θ — جفت‌شدگی گرانش و مسیر پرواز.'],
    ['Speed stability ∂q̇/∂V (M_V).', 'پایداری سرعت ∂q̇/∂V (M_V).'],
    ['Pitch stiffness M_α = ∂q̇/∂α. Negative M_α is statically stable.', 'سختی پیچ M_α = ∂q̇/∂α. M_α منفی یعنی پایداری ایستایی.'],
    ['Pitch damping M_q = ∂q̇/∂q. More negative M_q damps the short period.', 'میرایی پیچ M_q = ∂q̇/∂q. M_q منفی‌تر short-period را بیشتر میرا می‌کند.'],
    ['∂q̇/∂θ — usually near zero in a level trim.', '∂q̇/∂θ — در تریم افقی معمولاً نزدیک صفر است.'],
    ['∂θ̇/∂V = 0 in this 4-state model.', '∂θ̇/∂V = 0 در این مدل ۴حالته.'],
    ['∂θ̇/∂α = 0 in this 4-state model.', '∂θ̇/∂α = 0 در این مدل ۴حالته.'],
    ['Kinematic identity ∂θ̇/∂q = 1.', 'اتحاد سینماتیکی ∂θ̇/∂q = 1.'],
    ['∂θ̇/∂θ = 0.', '∂θ̇/∂θ = 0.'],
  ];
  const lonB = [
    ['Elevator force on speed, X_δe.', 'نیروی الویتور روی سرعت، X_δe.'],
    ['Elevator lift, Z_δe.', 'برآی الویتور، Z_δe.'],
    ['Elevator pitch control derivative M_δe.', 'مشتق کنترل پیچ الویتور M_δe.'],
    ['∂θ̇/∂δe = 0.', '∂θ̇/∂δe = 0.'],
  ];
  const latA: string[][] = [
    ['Side-force damping ∂β̇/∂β (Y_β).', 'میرایی نیروی جانبی ∂β̇/∂β (Y_β).'],
    ['∂β̇/∂p — sideslip from roll rate.', '∂β̇/∂p — سرش جانبی از نرخ غلت.'],
    ['∂β̇/∂r ≈ −1: yaw rate feeds sideslip.', '∂β̇/∂r ≈ −1: نرخ یاو به سرش جانبی می‌رسد.'],
    ['Gravity ∂β̇/∂φ ≈ g/V.', 'گرانش ∂β̇/∂φ ≈ g/V.'],
    ['Dihedral effect L_β = ∂ṗ/∂β. Negative L_β rolls away from sideslip.', 'اثر دوسطحی L_β = ∂ṗ/∂β. L_β منفی هواپیما را از سرش جانبی دور می‌غلتاند.'],
    ['Roll damping L_p = ∂ṗ/∂p. Sets the roll-subsidence pole.', 'میرایی غلت L_p = ∂ṗ/∂p. قطب roll subsidence را تعیین می‌کند.'],
    ['∂ṗ/∂r (L_r).', '∂ṗ/∂r (L_r).'],
    ['∂ṗ/∂φ ≈ 0.', '∂ṗ/∂φ ≈ 0.'],
    ['Weathercock stability N_β = ∂ṙ/∂β. Positive N_β yaws the nose into the wind.', 'پایداری بادنمایی N_β = ∂ṙ/∂β. N_β مثبت دماغه را به سمت باد می‌چرخاند.'],
    ['∂ṙ/∂p (N_p).', '∂ṙ/∂p (N_p).'],
    ['Yaw damping N_r = ∂ṙ/∂r.', 'میرایی یاو N_r = ∂ṙ/∂r.'],
    ['∂ṙ/∂φ ≈ 0.', '∂ṙ/∂φ ≈ 0.'],
    ['∂φ̇/∂β = 0.', '∂φ̇/∂β = 0.'],
    ['Kinematic identity ∂φ̇/∂p ≈ 1 at small bank.', 'اتحاد سینماتیکی ∂φ̇/∂p ≈ 1 در رول کوچک.'],
    ['∂φ̇/∂r ≈ tan θ₀.', '∂φ̇/∂r ≈ tan θ₀.'],
    ['∂φ̇/∂φ = 0.', '∂φ̇/∂φ = 0.'],
  ];
  const latB = [
    ['Aileron side-force Y_δa (usually small).', 'نیروی جانبی شهپر Y_δa (معمولاً کوچک).'],
    ['Aileron roll control L_δa.', 'کنترل غلت شهپر L_δa.'],
    ['Aileron yaw N_δa (adverse yaw).', 'یاو شهپر N_δa (یاو نامطلوب).'],
    ['∂φ̇/∂δa = 0.', '∂φ̇/∂δa = 0.'],
    ['Rudder side-force Y_δr.', 'نیروی جانبی سکان عمودی Y_δr.'],
    ['Rudder roll L_δr.', 'غلت سکان عمودی L_δr.'],
    ['Rudder yaw control N_δr.', 'کنترل یاو سکان عمودی N_δr.'],
    ['∂φ̇/∂δr = 0.', '∂φ̇/∂δr = 0.'],
  ];
  if (axis === 'lon' && kind === 'A') { const h = lonA[i * 4 + j]; return { en: h[0], fa: h[1] }; }
  if (axis === 'lon' && kind === 'B') { const h = lonB[i]; return { en: h[0], fa: h[1] }; }
  if (axis === 'lat' && kind === 'A') { const h = latA[i * 4 + j]; return { en: h[0], fa: h[1] }; }
  const h = latB[j * 4 + i]; return { en: h[0], fa: h[1] };
}

export function fmtEntry(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) < 1e-12) return '0';
  const a = Math.abs(v);
  if (a >= 100 || a < 0.001) return v.toExponential(2);
  return v.toPrecision(4);
}

export { closedLoop, eigs, FROUDE_K };
