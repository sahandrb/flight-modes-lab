// MIT — browser-side engine bootstrap: loads the NASA data (NOSA zone) and builds the Lab.
import manifest from '../../data/gtm-nasa/generated/gtm_t2_aero.manifest.json';
import params from '../../data/gtm-nasa/generated/gtm_t2_params.json';
import binUrl from '../../data/gtm-nasa/generated/gtm_t2_aero.bin?url';
import { makeGtm, type Manifest, type Params } from '../../data/gtm-nasa/adapter/gtm';
import { Lab } from '../core/lab';

let lab: Lab | null = null;
export async function loadLab(): Promise<Lab> {
  if (lab) return lab;
  const buf = await (await fetch(binUrl)).arrayBuffer();
  lab = new Lab((cg) => makeGtm(manifest as unknown as Manifest, buf, params as unknown as Params, { cgPctMac: cg }));
  return lab;
}
export const getLab = () => lab!;
export { manifest, params };
