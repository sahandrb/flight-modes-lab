# NOTICE

**Flight Modes Lab** — an independent educational project by Sahand ([@sahandrb](https://github.com/sahandrb)).

## Licence zones

| Path | Licence | Notes |
|---|---|---|
| everything not listed below | MIT (`LICENSE`) | code, documentation, our own renders, the rebuilt 3-D model geometry |
| `data/gtm-nasa/**` | NASA Open Source Agreement 1.3 | NASA GTM_DesignSim material and anything derived from it; contains the full NOSA text, the NASA copyright notice, a change log of modifications and provenance |
| `docs/assets/nasa/**` | NASA media usage guidelines | NASA photographs (US Government works); individual credits in `docs/assets/nasa/CREDITS.md` |
| `src/assets/fonts/vazirmatn/**` | SIL Open Font License 1.1 | Vazirmatn font (Regular and Bold, woff2, unmodified) by Saber Rastikerdar and contributors, <https://github.com/rastikerdar/vazirmatn>; licence text in `src/assets/fonts/vazirmatn/OFL.txt` |

## NASA data

Flight Modes Lab is **based on data from NASA's Generic Transport Model (GTM_DesignSim, LAR-17625-1)**,
<https://github.com/nasa/GTM_DesignSim>, distributed under the NASA Open Source Agreement 1.3.

## No endorsement

Flight Modes Lab is not affiliated with, sponsored by or endorsed by NASA. Nothing in this repository,
the planned website, videos or related material implies NASA endorsement of any product or service
(NOSA 1.3 §3E; NASA media usage guidelines). The NASA name is used only to identify the source of data
and photographs; no NASA logo is used as project branding.

## 3-D model

The GTM T2 visual model (`public/models/gtm_t2.glb`, see `public/models/ATTRIBUTION.md`) was built from scratch for
this project with parametric Blender scripts (no third-party mesh). Dimensions come from NASA's public
`AC_baseparams_T2.m` and the cited papers. It is placed under MIT with the rest of the repository; this is an owner
decision that is flagged for review because the geometry uses NASA parameter values.
A three-view figure from Foster et al. (2005, AIAA 2005-5933; NASA and Boeing authors) was used privately
as a tracing reference only and is **not** redistributed here.

*This notice describes a conservative engineering choice; it is not legal advice.*
