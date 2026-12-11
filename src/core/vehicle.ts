// MIT — aircraft-agnostic interface between the 6-DOF engine and a vehicle model.
export interface AirData {
  V: number; // air-relative speed, m/s
  alphaDeg: number;
  betaDeg: number;
  p: number; q: number; r: number; // body rates, rad/s
  hM: number; // altitude, m
}
export interface ForceMoment {
  F: number[]; // body-axis force excluding gravity, N
  M: number[]; // body-axis moment about the CG, N·m
  extra: Record<string, number>;
}
/** elevator deg (+TE down), throttle %, aileron deg (NASA bias convention: right aileron +TE down, left = −da), rudder deg (+TE left). */
export interface Controls { de: number; thr: number; da?: number; dr?: number }
export interface VehicleModel {
  name: string;
  mass: number; // kg
  inertia: number[][]; // kg m^2, body axes (NASA sign convention, products negated)
  g: number; // m/s^2
  cgPctMac: number;
  cbar: number;
  S: number;
  defaultAltitudeM: number;
  elevatorLimitDeg: number;
  forces(ad: AirData, u: Controls, omega: number[]): ForceMoment;
}
