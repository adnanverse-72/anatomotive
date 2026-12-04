// Slider-crank and four-stroke cycle kinematics. Every moving engine part derives its pose from
// the single crank angle θ, so pistons, rods, valves and ignition stay mechanically consistent.
import type { CylinderGeo, EngineGeo } from "./build";

const DEG = Math.PI / 180;

/** Piston distance from crank centre along the cylinder axis: x = r·cosφ + √(l² − r²·sin²φ). */
export function pistonDistance(r: number, l: number, phi: number) {
  return r * Math.cos(phi) + Math.sqrt(l * l - r * r * Math.sin(phi) ** 2);
}

export function cylinderPhi(c: CylinderGeo, thetaRad: number) {
  const beta = Math.atan2(c.axis[2], c.axis[1]);
  return thetaRad + c.pinAngle - beta;
}

/** Position within the 720° cycle, 0 = firing TDC (start of power stroke). */
export function cycleDeg(c: CylinderGeo, thetaDeg: number) {
  return (((thetaDeg - c.fireAt) % 720) + 720) % 720;
}

export type Stroke = "power" | "exhaust" | "intake" | "compression";
export function strokeOf(cyc: number): Stroke {
  return cyc < 180 ? "power" : cyc < 360 ? "exhaust" : cyc < 540 ? "intake" : "compression";
}

/** Smooth cam-like lift (0..1) over an opening window [open, close] in cycle degrees. */
function lift(cyc: number, open: number, close: number) {
  let a = cyc;
  if (open < 0 && a > 360) a -= 720;
  if (a < open || a > close) return 0;
  return Math.sin(((a - open) / (close - open)) * Math.PI) ** 2;
}
// Representative textbook timing: exhaust opens 40° before BDC and closes 10° after TDC; intake
// opens 10° before TDC and closes 40° after BDC (valve overlap around exhaust TDC at 360°).
export const VALVE_TIMING = { exOpen: 140, exClose: 370, inOpen: 350, inClose: 580 };
export function valveLift(cyc: number, which: "in" | "ex") {
  return which === "ex" ? lift(cyc, VALVE_TIMING.exOpen, VALVE_TIMING.exClose) : lift(cyc, VALVE_TIMING.inOpen, VALVE_TIMING.inClose);
}

export function crankPin(e: EngineGeo, c: CylinderGeo, thetaRad: number): [number, number, number] {
  const a = thetaRad + c.pinAngle;
  return [c.x, e.crankCenter[1] + e.r * Math.cos(a), e.crankCenter[2] + e.r * Math.sin(a)];
}

export function pistonPin(e: EngineGeo, c: CylinderGeo, thetaRad: number): [number, number, number] {
  const s = pistonDistance(e.r, e.l, cylinderPhi(c, thetaRad));
  return [c.x, e.crankCenter[1] + c.axis[1] * s, e.crankCenter[2] + c.axis[2] * s];
}

/** Mean piston speed (m/s) from a sourced stroke (mm) and rpm: 2·s·n/60. */
export const meanPistonSpeed = (strokeMm: number, rpm: number) => (2 * (strokeMm / 1000) * rpm) / 60;
export { DEG };
