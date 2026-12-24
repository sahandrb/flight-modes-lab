// MIT — homework CSV and slide-ready SVG export of the current lesson run.
import type { StepData } from './lessons';
import { boardModel } from './boardMath';

function matLines(name: string, A: number[][]) {
  return [`# ${name}`].concat(A.map((r) => '# ' + r.map((v) => v.toPrecision(8)).join(' ')));
}

export function runCsv(d: StepData, sas: boolean): string {
  const p = d.point, tr = d.point.trim;
  const model = boardModel(d, sas);
  const lines = [
    '# Flight Modes Lab run export',
    `# label: ${d.lat?.label ?? d.playback.label}`,
    `# V0_mps: ${p.cond.V0}`,
    `# cg_pct_mac: ${p.cond.cgPctMac}`,
    `# trim_V_mps: ${tr.V}`,
    `# trim_alpha_deg: ${tr.alphaDeg}`,
    `# trim_theta_deg: ${tr.thetaDeg}`,
    `# trim_de_deg: ${tr.de}`,
    `# trim_throttle_pct: ${tr.thr}`,
    '# SI units internally; angles in the table are degrees as displayed',
  ];
  if (model) {
    lines.push(...matLines('A', model.A));
    const B = model.xLabels.map((_, i) => model.uLabels.map((__, j) => model.B[i][j]));
    lines.push(...matLines('B', B));
    if (model.Acl) lines.push(...matLines('A_minus_BK', model.Acl));
  }
  if (d.lat) {
    const r = d.lat.trace;
    lines.push('t_s,beta_deg,p_deg_s,r_deg_s,phi_deg,psi_deg,V_mps,alpha_deg,theta_deg,da_deg,dr_deg,de_deg');
    for (let i = 0; i < r.t.length; i++) {
      lines.push([r.t[i], r.beta[i], r.p[i], r.r[i], r.phi[i], r.psi[i], r.V[i], r.alpha[i], r.theta[i], r.da[i], r.dr[i], r.de[i]].map((v) => Number(v).toPrecision(8)).join(','));
    }
  } else {
    const pb = d.playback;
    lines.push('t_s,V_mps,alpha_deg,theta_deg,q_deg_s,de_deg,h_m,xN_m,wg_mps');
    for (let i = 0; i < pb.t.length; i++) {
      lines.push([pb.t[i], pb.V[i], pb.alpha[i], pb.theta[i], pb.q[i], pb.de[i], pb.h[i], pb.xN[i], pb.wg[i]].map((v) => Number(v).toPrecision(8)).join(','));
    }
  }
  return lines.join('\n') + '\n';
}

export function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function exportSvgFrom(selector: string, filename: string) {
  const src = document.querySelector(selector) as SVGSVGElement | null;
  if (!src) return false;
  const clone = src.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = 'text{font-family:Segoe UI,Arial,sans-serif;fill:#e8edf2} .svgtxt{font-size:20px;font-weight:600} .svgsmall{font-size:16px;fill:#c5ced6}';
  clone.insertBefore(style, clone.firstChild);
  clone.setAttribute('style', 'background:#0f1216');
  downloadText(filename, '<?xml version="1.0" encoding="UTF-8"?>\n' + clone.outerHTML, 'image/svg+xml');
  return true;
}

