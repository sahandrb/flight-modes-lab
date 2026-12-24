// MIT — collapsible board-style state-space and modal inspector for classroom teaching.
import { useState } from 'react';
import { t } from './i18n';
import { useUI } from './store';
import type { StepData } from './lessons';
import { boardModel, boardModes, entryHint, entrySymbol, fmtEntry, type BoardModel } from './boardMath';
import { fmt } from './widgets';
import { flyingQualities, levelLabel } from './flyingQualities';

function hintOf(model: BoardModel, kind: 'A' | 'B', i: number, j: number) {
  const lang = useUI.getState().lang;
  const h = entryHint(model.axis, kind, i, j);
  return lang === 'fa' ? h.fa : h.en;
}

function MatrixTable({ title, rows, cols, rowUnits, colUnits, values, model, kind }: {
  title: string; rows: string[]; cols: string[]; rowUnits: string[]; colUnits: string[];
  values: number[][]; model: BoardModel; kind: 'A' | 'B';
}) {
  const [tip, setTip] = useState<string | null>(null);
  return (
    <div className="board-mat">
      <div className="panel-h">{title}</div>
      <table>
        <thead>
          <tr><th></th>{cols.map((c, j) => <th key={c} title={colUnits[j]}>{c}<div className="muted small">{colUnits[j]}</div></th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r}>
              <th title={rowUnits[i]}>{r}<div className="muted small">{rowUnits[i]}</div></th>
              {cols.map((_, j) => (
                <td key={j} className="board-cell" tabIndex={0}
                  onMouseEnter={() => setTip(`${entrySymbol(model.axis, kind, i, j)}: ${hintOf(model, kind, i, j)}`)}
                  onMouseLeave={() => setTip(null)}
                  onFocus={() => setTip(`${entrySymbol(model.axis, kind, i, j)}: ${hintOf(model, kind, i, j)}`)}
                  onBlur={() => setTip(null)}>
                  {fmtEntry(values[i][j])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {tip && <div className="board-tip prose">{tip}</div>}
    </div>
  );
}

function modeLabel(name: string) {
  if (name === 'SP') return t('short period');
  if (name === 'PH') return t('phugoid');
  if (name === 'DR') return 'Dutch roll';
  if (name === 'ROLL') return t('roll subsidence');
  if (name === 'SPIRAL') return t('spiral');
  return name;
}

export function BoardInspector({ d }: { d: StepData }) {
  const s = useUI();
  const model = boardModel(d, s.sas);
  if (!s.board || !model) return null;
  const rows = boardModes(d, model, s.sas);
  const Bcols = model.B[0]?.length ?? 1;
  const Bvals = model.xLabels.map((_, i) => Array.from({ length: Bcols }, (_, j) => model.B[i][j]));
  const loopName = model.loop === 'sas' ? t('closed loop A − BK (SAS)') : model.loop === 'lqr' ? t('closed loop A − BK (LQR)') : t('open loop A');
  return (
    <div className={`board ${s.present ? 'present' : ''}`} role="region" aria-label={t('state-space and modal inspector')}>
      <div className="board-h">
        <b>{t('state-space and modal inspector')}</b>
        <span className="muted"> · {model.axis === 'lon' ? t('longitudinal 4×4') : t('lateral-directional 4×4')} · {loopName} · V₀ = {model.V.toFixed(2)} m/s</span>
        {s.fq && flyingQualities(d, s.sas).map((r) => <span key={r.mode} className={'fqbadge lv' + r.level}>{r.mode} {t(levelLabel(r.level))}</span>)}
        <button className="board-x" onClick={() => s.set({ board: false })} aria-label={t('close inspector')}>{t('close')}</button>
      </div>
      <div className="board-body">
        <div className="board-modes">
          <div className="panel-h">{t('eigenvalues and modal properties')} <span className="muted">· {t('5.5 % model and Froude full-scale')}</span></div>
          <table>
            <thead>
              <tr>
                <th>{t('mode')}</th><th>{t('loop type')}</th><th>λ = σ ± jωd</th><th>ωn [rad/s]</th><th>ζ</th><th>T [s]</th><th>t½ / t₂ [s]</th>
                <th>ωn fs</th><th>T fs</th><th>t½ fs</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => {
                const on = s.highlight === m.id || s.highlight === m.name;
                const damp = Number.isFinite(m.tHalf) ? `t½ ${fmt(m.tHalf, 2)}` : Number.isFinite(m.tDouble) ? `t₂ ${fmt(m.tDouble, 2)}` : '—';
                const dampFs = Number.isFinite(m.tHalfFs) ? fmt(m.tHalfFs, 2) : Number.isFinite(m.tDoubleFs) ? `t₂ ${fmt(m.tDoubleFs, 2)}` : '—';
                return (
                  <tr key={m.id} className={on ? 'on' : ''}
                    onMouseEnter={() => s.set({ highlight: m.id })}
                    onMouseLeave={() => s.set({ highlight: null })}
                    onClick={() => s.set({ highlight: s.highlight === m.id ? null : m.id })}>
                    <td>{modeLabel(m.name)}</td>
                    <td>{t(m.loop === 'ol' ? 'open loop' : m.loop === 'sas' ? 'SAS' : 'LQR')}</td>
                    <td dir="ltr">{fmt(m.re, 3)}{m.im > 1e-9 ? ` ± ${fmt(m.im, 3)}j` : ''}</td>
                    <td>{fmt(m.wn, 3)}</td>
                    <td>{fmt(m.zeta, 3)}</td>
                    <td>{Number.isFinite(m.period) ? fmt(m.period, 2) : '—'}</td>
                    <td>{damp}</td>
                    <td>{fmt(m.wnFs, 3)}</td>
                    <td>{Number.isFinite(m.periodFs) ? fmt(m.periodFs, 2) : '—'}</td>
                    <td>{dampFs}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="muted small prose">{t('Hover a matrix entry for the stability or control derivative. Click a modal row or a pole to highlight the matching eigenvector.')}</div>
        </div>
        <MatrixTable title={t('open-loop A')} rows={model.xLabels} cols={model.xLabels} rowUnits={model.xUnits} colUnits={model.xUnits} values={model.A} model={model} kind="A" />
        {model.Acl && <MatrixTable title={loopName} rows={model.xLabels} cols={model.xLabels} rowUnits={model.xUnits} colUnits={model.xUnits} values={model.Acl} model={model} kind="A" />}
        <MatrixTable title={t('input matrix B')} rows={model.xLabels} cols={model.uLabels} rowUnits={model.xUnits} colUnits={model.uUnits} values={Bvals} model={model} kind="B" />
        {model.K && (
          <div className="board-mat">
            <div className="panel-h">K</div>
            <table>
              <thead><tr><th></th>{model.xLabels.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>{model.K.map((r, i) => <tr key={i}><th>{model.uLabels[i]}</th>{r.map((v, j) => <td key={j}>{fmtEntry(v)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
