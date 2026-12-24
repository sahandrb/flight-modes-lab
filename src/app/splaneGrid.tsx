// MIT — toggleable s-plane teaching grid (ζ rays, ωn arcs) and flying-qualities bands.
import { t } from './i18n';
import { useUI } from './store';
import { DR_BANDS, GRID_ZETA, SP_BANDS, flyingQualities, levelLabel } from './flyingQualities';
import type { StepData } from './lessons';

export function SPlaneToggles() {
  const s = useUI();
  return (
    <span className="sp-toggles">
      <button type="button" className={s.grid ? 'on' : ''} aria-pressed={s.grid} title={t('teaching grid: ζ rays and ωn arcs')} onClick={() => s.set({ grid: !s.grid })}>{t('grid')}</button>
      <button type="button" className={s.fq ? 'on' : ''} aria-pressed={s.fq} title={t('MIL-F-8785C Class III / Category B flying qualities')} onClick={() => s.set({ fq: !s.fq })}>{t('FQ')}</button>
    </span>
  );
}

export function FqBadge({ d }: { d: StepData }) {
  const s = useUI();
  if (!s.fq) return null;
  const rows = flyingQualities(d, s.sas);
  if (!rows.length) return null;
  return (
    <div className="fqbadge prose" role="status">
      {rows.map((r) => <span key={r.mode} className={'lv' + r.level}>{r.mode} {t(levelLabel(r.level))}</span>)}
      <span className="muted small">{t('textbook Class III / Category B · Froude full-scale ωn')}</span>
    </div>
  );
}

/** Draw ζ rays and ωn arcs in s-plane user coordinates. X/Y map Re/Im to pixels. */
export function GridMarks({ R, X, Y, x0, y0, w, lat }: {
  R: number; X: (re: number) => number; Y: (im: number) => number; x0: number; y0: number; w: number; lat?: boolean;
}) {
  const grid = useUI((s) => s.grid);
  const fq = useUI((s) => s.fq);
  if (!grid && !fq) return null;
  const zetas = grid ? GRID_ZETA : [];
  const bands = fq ? (lat ? DR_BANDS : SP_BANDS) : [];
  const wnStep = [0.2, 0.5, 1, 2, 5, 10].find((s) => R / s <= 5) ?? 10;
  const arcs: number[] = [];
  if (grid) for (let wn = wnStep; wn < R * 0.98; wn += wnStep) arcs.push(+wn.toFixed(3));
  return (
    <g className="spgrid" pointerEvents="none">
      {arcs.map((wn) => {
        const rPix = Math.hypot(X(-wn) - x0, Y(0) - y0);
        return <g key={'wn' + wn}>
          <circle cx={x0} cy={y0} r={rPix} fill="none" stroke="#3A4552" strokeDasharray="3 5" />
          <text x={Math.min(w - 36, X(-wn) + 4)} y={y0 - 6} className="svgsmall" fill="#9aa5b1">ωn {wn}</text>
        </g>;
      })}
      {zetas.map((z) => {
        const th = Math.acos(Math.min(1, z)), L = R * 1.35;
        return <g key={'z' + z}>
          <line x1={x0} y1={y0} x2={X(-L * z)} y2={Y(L * Math.sin(th))} stroke="#4A5562" />
          <line x1={x0} y1={y0} x2={X(-L * z)} y2={Y(-L * Math.sin(th))} stroke="#4A5562" />
          <text x={X(-R * 1.12 * z)} y={Math.max(16, Y(R * 1.12 * Math.sin(th)) + 4)} textAnchor="middle" className="svgsmall" fill="#c5ced6">ζ {z}</text>
        </g>;
      })}
      {bands.map((b) => {
        const th = Math.acos(Math.min(1, b.zeta)), L = R * 1.2;
        return <g key={b.label}>
          <line x1={x0} y1={y0} x2={X(-L * b.zeta)} y2={Y(L * Math.sin(th))} stroke="#C9A13B" strokeDasharray="5 4" />
          <line x1={x0} y1={y0} x2={X(-L * b.zeta)} y2={Y(-L * Math.sin(th))} stroke="#C9A13B" strokeDasharray="5 4" />
          <text x={X(-R * 0.72 * b.zeta)} y={Y(R * 0.72 * Math.sin(th)) - 4} textAnchor="middle" className="svgsmall" fill="#C9A13B">{b.label}</text>
        </g>;
      })}
    </g>
  );
}
