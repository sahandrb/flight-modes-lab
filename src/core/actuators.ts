// MIT — surface actuator limits used in every simulation run.
// NASA GTM_DesignSim (GTM_T2.slx, subsystem Actuators/Acutator Dynamics): each servo is a first-order loop
//   ẏ = sat(2π·freq·(u − y), ±RL),  y ∈ [POS_lo, POS_hi]  (Integrator with LimitOutput)
// with mask values freq = 5 Hz and RL = 300 °/s for all surfaces;
//   LeftAileronServo / RightAileronServo: POS = [−20, 20]°   RudderUServo / RudderLServo: POS = [−30, 30]°
//   Elevator*Servo: POS = [−30, 20]°   (trimgtm.m trim bounds: EleLim ±30, AilLim ±20, RudLim ±30, ThrLim 0–100 %)
// Project decision: the elevator is limited symmetrically to ±30° (trimgtm bound); NASA's servo mask allows only
// +20° trailing-edge-down — flagged in README "Known limitations".
// The 5 Hz servo lag is OFF in the lessons (instant position + rate limit only) and selectable in the sandbox.
export const ACT = {
  elevator: { lo: -30, hi: 30, rateDegS: 300 },
  aileron: { lo: -20, hi: 20, rateDegS: 300 },
  rudder: { lo: -30, hi: 30, rateDegS: 300 },
  throttle: { lo: 0, hi: 100 },
  servoHz: 5,
} as const;

/** One step of the NASA-style servo: rate limit, optional first-order lag, position limit. Returns new position and flags. */
export function servoStep(y: number, u: number, lim: { lo: number; hi: number; rateDegS: number }, dt: number, lag: boolean) {
  const want = lag ? 2 * Math.PI * ACT.servoHz * (u - y) : (u - y) / dt;
  const rate = Math.max(-lim.rateDegS, Math.min(lim.rateDegS, want));
  let yn = y + rate * dt;
  const rateSat = Math.abs(want) > lim.rateDegS + 1e-9;
  const posSat = yn > lim.hi || yn < lim.lo || u > lim.hi + 1e-9 || u < lim.lo - 1e-9;
  yn = Math.max(lim.lo, Math.min(lim.hi, yn));
  return { y: yn, posSat, rateSat };
}
