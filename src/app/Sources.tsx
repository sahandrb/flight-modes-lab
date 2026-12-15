// MIT — Model & Sources page. The validation tables are generated from JSON files, not typed.
import notice from '../../data/gtm-nasa/NOTICE.md?raw';
import attribution from '../../public/models/ATTRIBUTION.md?raw';
import comparison from '../../validation/COMPARISON.md?raw';
import comparisonLat from '../../validation/COMPARISON_LAT.md?raw';
import comparisonMatlab from '../../validation/results/COMPARISON_MATLAB.md?raw';
import comparisonCtl from '../../validation/COMPARISON_CTL.md?raw';
import manifest from '../../data/gtm-nasa/generated/gtm_t2_aero.manifest.json';
import { Tex } from './widgets';
import { useUI } from './store';
import { t } from './i18n';
import { getLab } from './engine';
import { LESSON_CONDITION } from '../core/lab';

function MdTable({ md }: { md: string }) {
  // tiny renderer for the generated markdown tables/paragraphs in validation/COMPARISON.md
  const blocks = md.split(/\n\n+/);
  return <div className="md">{blocks.map((b, i) => {
    if (b.startsWith('#')) return <h3 key={i}>{b.replace(/^#+\s*/, '')}</h3>;
    if (b.trim().startsWith('|')) {
      const rows = b.trim().split('\n').filter((r) => !/^\|[-| ]+\|$/.test(r)).map((r) => r.split('|').slice(1, -1).map((c) => c.trim()));
      return <table key={i}><thead><tr>{rows[0].map((c, j) => <th key={j}>{c}</th>)}</tr></thead><tbody>{rows.slice(1).map((r, k) => <tr key={k} className={r.some((c) => c.startsWith('MISMATCH')) ? 'mis' : ''}>{r.map((c, j) => <td key={j}>{c.replace(/\*\*/g, '')}</td>)}</tr>)}</tbody></table>;
    }
    return <p key={i}>{b.replace(/\*\*/g, '').replace(/`/g, '')}</p>;
  })}</div>;
}

export function Sources({ onClose }: { onClose: () => void }) {
  const p = getLab().point(LESSON_CONDITION);
  return (
    <div className="sources">
      <button className="close" onClick={onClose}>{t('back (Esc / L)')}</button>
      <h2>Model & Sources</h2>
      {useUI.getState().lang === 'fa' && <p className="prose fa-note" dir="rtl">{t('This page is in English (citations and licences are quoted verbatim).')}</p>}
      <p><b>Status:</b> the engine is cross-checked against NASA-published plots and a NASA-data paper, and against an independent Python re-implementation. <b>Validated against NASA GTM_DesignSim in MATLAB R2025b (NASA trimgtm + linmodel, 12 Dec 2026):</b> full trim, longitudinal and lateral modes at 45 and 33.5 m/s, default LQR gains and the SAS gain at 45 m/s (see the MATLAB table below). <b>Still unvalidated:</b> the Kalman filter, the NASA Example-1 replay, the Chakraborty et al. comparison, non-default LQR weights, the sandbox and all time histories.</p>
      <h3>Equations (flat-Earth rigid body, NASA GTM structure)</h3>
      <Tex block src={String.raw`\dot{\mathbf v}_b=\frac{\mathbf F_{aero}+\mathbf F_{thrust}}{m}+C_{bn}\begin{bmatrix}0\\0\\g\end{bmatrix}-\boldsymbol\omega\times\mathbf v_b,\qquad I\dot{\boldsymbol\omega}=\mathbf M-\boldsymbol\omega\times I\boldsymbol\omega`} />
      <Tex block src={String.raw`C_{X,Z,m}=C_{bas}(\alpha,\beta)+C_{\delta_e}(\alpha,\beta,0,\delta_e)+C_{\hat q}(\alpha,\hat q),\quad \hat q=\frac{q\,\bar c}{2V}\ (\text{with NASA's kt}\to\text{ft/s factor }1.689)`} />
      <p>State x = [u v w p q r φ θ ψ x<sub>N</sub> y<sub>E</sub> h], body axes x forward, y right, z down; δe positive = trailing edge down; gust w<sub>g</sub> positive up, entering only through the air-relative velocity. Lessons use the 4×4 longitudinal model x = [V, α, q, θ], u = δe, obtained by truncation (like NASA linmodel) and (u,w)→(V,α).</p>
      <p>Lesson condition: V₀ = {p.trim.V.toFixed(2)} m/s TAS at 800 ft, CG {p.cond.cgPctMac} % MAC → α = {p.trim.alphaDeg.toFixed(3)}°, δe = {p.trim.de.toFixed(3)}°, throttle {p.trim.thr.toFixed(2)} % (live engine values). Trim: full 6-DOF trim with NASA trimgtm defaults (β = 0, γ = 0, roll free; aileron {(p.trim.da ?? 0).toFixed(3)}°, rudder {(p.trim.dr ?? 0).toFixed(3)}°). Validity: lessons stay below α = 8°; the longitudinal lessons (1–6) hold the lateral states at their trimmed values; lessons 7–8 run all six degrees of freedom.</p>
      <h3>Data provenance</h3>
      <p>NASA GTM_DesignSim (LAR-17625-1), github.com/nasa/GTM_DesignSim, commit 9717143 (2019-08-22). Aero database “{(manifest as any).ver}”, bin sha256 {(manifest as any).bin_sha256.slice(0, 16)}…. 5.5 % dynamically scaled: Froude scaling k = √(1/0.055) ≈ 4.264 (t<sub>fs</sub> = k t, V<sub>fs</sub> = k V).</p>
      <h3>MATLAB validation (generated from validation/results/COMPARISON_MATLAB.md)</h3>
      <MdTable md={comparisonMatlab} />
      <h3>Python cross-check (generated from validation/COMPARISON.md)</h3>
      <MdTable md={comparison} />
      <h3>Lateral-directional validation (generated from validation/COMPARISON_LAT.md)</h3>
      <MdTable md={comparisonLat} />
      <h3>LQR and Kalman filter cross-check (generated from validation/COMPARISON_CTL.md)</h3>
      <MdTable md={comparisonCtl} />
      <h3>NASA notice (NOSA 1.3)</h3>
      <pre className="notice">{notice}</pre>
      <p>Based on data from NASA’s Generic Transport Model (GTM_DesignSim, LAR-17625-1). Flight Modes Lab is independent and not endorsed by NASA. Full licence: licenses/NOSA-1.3.txt.</p>
      <h3>3D model</h3>
      <pre className="notice">{attribution}</pre>
    </div>
  );
}
