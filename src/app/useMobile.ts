// MIT — phone layout switch: portrait phones and narrow windows (≤ 768 px wide) get the stacked layout
// (lesson cards on top, the 3-D free-flight view in the middle, plots and controls below) instead of the scaled 1920 × 1080 stage.
import { useLayoutEffect, useState } from 'react';

export const MOBILE_MAX_W = 768;
export const isMobileWidth = () => typeof window !== 'undefined' && window.innerWidth <= MOBILE_MAX_W;

export function useMobile() {
  const [m, set] = useState(isMobileWidth);
  useLayoutEffect(() => { const f = () => set(isMobileWidth()); f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return m;
}
