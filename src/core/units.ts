// MIT — exact unit factors used to convert NASA's English-unit model data to SI.
export const FT = 0.3048;
export const LBF = 4.4482216152605;
export const SLUG = 14.593902937206364; // kg
export const SLUGFT3_TO_KGM3 = SLUG / (FT * FT * FT);
export const SLUGFT2_TO_KGM2 = SLUG * FT * FT;
export const D2R = Math.PI / 180;
export const R2D = 180 / Math.PI;
/** Froude scale factor for the 5.5 % model: t_fs = K*t, w_fs = w/K, V_fs = K*V */
export const FROUDE_K = Math.sqrt(1 / 0.055);
