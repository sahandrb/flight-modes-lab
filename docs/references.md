# References (annotated)

Local copies of the papers were read for this project; links point to public sources where available.

## The GTM and AirSTAR

| Key | Reference | Used for |
|---|---|---|
| J04 | T. Jordan, W. Langford, C. Belcastro, J. Foster, G. Shah, G. Howland, R. Kidd, “Development of a Dynamically Scaled Generic Transport Model Testbed for Flight Research Experiments,” AUVSI Unmanned Unlimited, Arlington, VA, 2004. [NTRS 20040085988](https://ntrs.nasa.gov/citations/20040085988) | AirSTAR purpose; 5.5 % dynamic-scaling requirements |
| J05 | T. L. Jordan, W. M. Langford, J. S. Hill, “Airborne Subscale Transport Aircraft Research Testbed: Aircraft Model Development,” AIAA GNC Conference, AIAA 2005-6432, San Francisco, 2005. | T2 airframe design, mass/inertia |
| J06 | T. L. Jordan, J. V. Foster, R. M. Bailey, C. M. Belcastro, “AirSTAR: A UAV Platform for Flight Dynamics and Control System Testing,” 25th AIAA Aerodynamic Measurement Technology and Ground Testing Conference, 2006. | Testbed overview |
| F05 | J. V. Foster et al., “Dynamics Modeling and Simulation of Large Transport Airplanes in Upset Conditions,” AIAA 2005-5933, San Francisco, 2005. | Aero modelling approach; three-view used privately for tracing only (Boeing co-authors → not redistributed) |
| M07 | A. M. Murch, J. V. Foster, “Recent NASA Research on Aerodynamic Modeling of Post-Stall and Spin Dynamics of Large Transport Airplanes,” AIAA 2007-463, Reno, 2007. | Wind-tunnel model photo (photo comparison), aero database structure |
| C11 | K. Cunningham, D. E. Cox, D. G. Murri, S. E. Riddick, “A Piloted Evaluation of Damage Accommodating Flight Control Using a Remotely Piloted Vehicle,” AIAA GNC Conference, Portland, 2011. | AirSTAR flight operations, T2 dimensions |
| Ch11 | A. Chakraborty, P. Seiler, G. J. Balas, “Nonlinear Region of Attraction Analysis for Flight Control Verification and Validation,” *Control Engineering Practice* 19(4):335–345, 2011. | Literature cross-check: short period ≈ −3.80 ± 6.44i at 45 m/s (polynomial 2-state model; different mass/inertia/density) |
| GTM | NASA, *GTM_DesignSim* (LAR-17625-1), NOSA 1.3, commit `9717143` (2019-08-22). <https://github.com/nasa/GTM_DesignSim> | Aerodynamic database, parameters, `trimgtm`/`linmodel` reference |
| — | NASA, “AirSTAR: For the Sake of Pilots and Passengers,” 2013. <https://www.nasa.gov/aeronautics/airstar-for-the-sake-of-pilots-and-passengers/> | 58 research flights in 2010–2011, 10 control laws; T2 photo |

## Flight dynamics, control and numerics

| Reference | Used for |
|---|---|
| B. L. Stevens, F. L. Lewis, E. N. Johnson, *Aircraft Control and Simulation*, 3rd ed., Wiley, 2016. | 6-DOF EOM, trim, linearisation |
| R. C. Nelson, *Flight Stability and Automatic Control*, 2nd ed., McGraw-Hill, 1998. | Longitudinal modes, approximations |
| M. V. Cook, *Flight Dynamics Principles*, 3rd ed., Butterworth-Heinemann, 2013. | Modal decomposition, eigenvector interpretation |
| N. J. Higham, “The Scaling and Squaring Method for the Matrix Exponential Revisited,” *SIAM J. Matrix Anal. Appl.* 26(4):1179–1193, 2005. | `expm` (Padé-13) |
| J. Ackermann, “Der Entwurf linearer Regelungssysteme im Zustandsraum,” *Regelungstechnik* 20(7):297–300, 1972. | Pole-placement formula |
