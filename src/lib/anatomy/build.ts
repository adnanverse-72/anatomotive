// Procedural, component-based anatomy generator. Produces a tree of independently identifiable
// parts (never one merged mesh) from a vehicle's documented architecture. Pure & serialisable.
import type { EngineLayout, PowertrainKind } from "../types";
import type { System } from "./ontology";

export type Mat = "paint" | "glass" | "alu" | "steel" | "dark" | "rubber" | "copper" | "signal" | "ghost" | "hot" | "trim" | "light" | "cell";
export type Geom =
  | { kind: "box"; size: [number, number, number] }
  | { kind: "rbox"; size: [number, number, number]; radius: number }
  | { kind: "cyl"; r: number; r2?: number; h: number; seg?: number }
  | { kind: "torus"; r: number; tube: number }
  | { kind: "coil"; r: number; h: number; turns: number; wire: number }
  | { kind: "sphere"; r: number }
  | { kind: "extrude"; pts: [number, number][]; depth: number; bevel?: number }; // side profile (x,y) extruded across z

export interface Hinge { axis: [number, number, number]; pivot: [number, number, number]; angle: number; group: "door-l" | "door-r" | "bonnet" | "boot" }
export type Anim =
  | { type: "piston"; cyl: number }
  | { type: "rod"; cyl: number }
  | { type: "crank" }
  | { type: "cam"; bank: number }
  | { type: "valve"; cyl: number; which: "in" | "ex" }
  | { type: "spark"; cyl: number }
  | { type: "wheel" }
  | { type: "rotor" }
  | { type: "wankel"; index: number }
  | { type: "shaft"; ratio: number };

export interface Part {
  id: string;
  name: string;
  def: string; // ontology key
  system: System;
  parent?: string;
  geom?: Geom;
  pos?: [number, number, number];
  rot?: [number, number, number];
  mat?: Mat;
  explode?: [number, number, number]; // displacement at 100 % explosion, relative to parent
  hinge?: Hinge;
  anim?: Anim;
  removable?: "wheel" | "panel" | "roof";
  note?: string; // per-instance honesty note shown in the panel
}

export interface CylinderGeo {
  index: number; // 1-based
  bank: number;
  axis: [number, number, number]; // unit vector (y,z plane) from crank centre to cylinder
  x: number; // position along crank axis
  pinAngle: number; // crank pin phase ψ (rad)
  fireAt: number; // crank angle (deg) of this cylinder's firing TDC
}

export interface EngineGeo {
  layout: EngineLayout;
  cylinders: number;
  crankCenter: [number, number, number];
  r: number; // crank radius (m, display scale)
  l: number; // rod length
  bore: number;
  cylinders3d: CylinderGeo[];
  firingOrder: number[];
  bankAngleDeg?: number;
  representative: string[]; // list of representative (undocumented) assumptions
}

export interface AnatomyModel {
  parts: Part[];
  engine?: EngineGeo;
  dims: { L: number; W: number; H: number; WB: number; documented: string[] };
  powertrainKind: PowertrainKind;
  assumptions: string[];
}

export interface AnatomyInput {
  lengthMm?: number; widthMm?: number; heightMm?: number; wheelbaseMm?: number;
  kind: PowertrainKind; layout: EngineLayout; cylinders?: number;
  boreMm?: number; strokeMm?: number;
  // Optional documented architecture (curated collection). Each one, when given, replaces a generic
  // assumption; when absent the generic layout is drawn and labelled as such.
  position?: "front" | "mid" | "rear";
  aspiration?: "na" | "turbo" | "twin-turbo" | "quad-turbo" | "supercharged";
  drive?: "AWD" | "RWD" | "FWD";
  gearbox?: "dct" | "manual" | "automatic" | "single-speed";
  gearboxText?: string;
  carbonTub?: boolean;
  frontEAxle?: boolean; // hybrid/EV with documented front-axle motor(s)
}

const FIRING: Record<string, number[]> = {
  "inline-2": [1, 2], "inline-3": [1, 2, 3], "inline-4": [1, 3, 4, 2], "inline-5": [1, 2, 4, 5, 3], "inline-6": [1, 5, 3, 6, 2, 4],
  "inline-8": [1, 6, 2, 5, 8, 3, 7, 4], "v-6": [1, 4, 2, 5, 3, 6], "v-8": [1, 5, 4, 8, 6, 3, 7, 2], "v-10": [1, 6, 5, 10, 2, 7, 3, 8, 4, 9],
  "v-12": [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10], "flat-4": [1, 3, 2, 4], "flat-6": [1, 6, 2, 4, 3, 5], "flat-2": [1, 2],
};
const BANK_ANGLE: Record<string, number> = { "v-2": 90, "v-4": 60, "v-6": 60, "v-8": 90, "v-10": 90, "v-12": 60, "v-16": 45 };

function engineGeometry(layout: EngineLayout, n: number, cx: number, cy: number): EngineGeo {
  const reps: string[] = [];
  let banks: number[] = []; // bank angles from vertical (deg)
  if (layout === "inline" || layout === "single") banks = [0];
  else if (layout === "v") { const a = BANK_ANGLE[`v-${n}`] ?? 90; banks = [-a / 2, a / 2]; reps.push(`${a}° bank angle (typical for a V${n}; this engine's actual angle is not sourced)`); }
  else if (layout === "flat") banks = [-90, 90];
  else if (layout === "w") { banks = n >= 16 ? [-52, -37, 37, 52] : [-45, -30, 30, 45]; reps.push("W bank arrangement drawn as four narrow banks (representative, not sourced)"); }
  const perBank = Math.ceil(n / banks.length);
  const pitch = 0.11;
  const key = `${layout === "single" ? "inline" : layout}-${n}`;
  let order = FIRING[key];
  if (!order) { order = Array.from({ length: n }, (_, i) => i + 1); if (n > 1) reps.push("even-firing sequence (firing order not sourced)"); }
  else reps.push(`firing order ${order.join("-")} (a common order for this configuration, not sourced for this engine)`);
  const cyls: CylinderGeo[] = [];
  for (let i = 0; i < n; i++) {
    const bank = Math.floor(i / perBank);
    const inBank = i % perBank;
    const ang = (banks[bank] ?? 0) * (Math.PI / 180);
    const staggerX = layout === "v" || layout === "flat" || layout === "w" ? bank * 0.025 : 0;
    const x = cx + (inBank - (perBank - 1) / 2) * pitch + staggerX;
    const fireAt = (order.indexOf(i + 1) * 720) / n;
    // Pin phase chosen so the piston reaches TDC exactly at its firing angle: ψ = β − F.
    const pinAngle = ang - (fireAt * Math.PI) / 180;
    cyls.push({ index: i + 1, bank, axis: [0, Math.cos(ang), Math.sin(ang)], x, pinAngle, fireAt });
  }
  return { layout, cylinders: n, crankCenter: [cx, cy, 0], r: 0.038, l: 0.13, bore: 0.085, cylinders3d: cyls, firingOrder: order, bankAngleDeg: banks.length === 2 ? Math.abs(banks[1] - banks[0]) : undefined, representative: reps };
}

export function buildAnatomy(input: AnatomyInput): AnatomyModel {
  const documented: string[] = [];
  const L = input.lengthMm ? (documented.push("length"), input.lengthMm / 1000) : 4.4;
  const W = input.widthMm ? (documented.push("width"), input.widthMm / 1000) : 1.85;
  const H = input.heightMm ? (documented.push("height"), input.heightMm / 1000) : 1.35;
  const WB = input.wheelbaseMm ? (documented.push("wheelbase"), input.wheelbaseMm / 1000) : Math.min(L * 0.6, 2.7);
  const assumptions: string[] = [];
  if (documented.length < 4) assumptions.push(`Body envelope uses generic proportions for: ${["length", "width", "height", "wheelbase"].filter((d) => !documented.includes(d)).join(", ")}.`);
  assumptions.push("Body shape is a neutral studio maquette, not this vehicle's styling.");

  const P: Part[] = [];
  const add = (p: Part) => { P.push(p); return p.id; };
  const wheelR = Math.max(0.3, Math.min(0.38, H * 0.25));
  const track = W - 0.24;
  const fx = WB / 2, rx = -WB / 2; // front / rear axle x
  const floorY = wheelR * 0.9;
  const beltY = floorY + (H - floorY) * 0.4;

  add({ id: "vehicle", name: "Vehicle", def: "vehicle", system: "chassis" });

  // ── Body ── A neutral studio maquette: side profiles extruded across the width. Proportions follow the
  // documented length / width / height / wheelbase; the styling is generic by design.
  add({ id: "body", name: "Body", def: "body", system: "body", parent: "vehicle", explode: [0, 0.9, 0] });
  const frontX = L / 2, rearX = -L / 2;
  const archR = wheelR + 0.05;
  const sill = floorY + 0.02;
  const noseY = beltY - 0.16;
  const cowlX = fx - WB * 0.12; // base of the windscreen
  const deckX = rearX + L * 0.13; // base of the rear window
  let roofFront = cowlX - (roofY0(H, beltY) - beltY) * 1.35;
  let roofRear = deckX + (roofY0(H, beltY) - beltY) * 1.05;
  if (roofFront - roofRear < 0.5) { const mid = (roofFront + roofRear) / 2; roofFront = mid + 0.25; roofRear = mid - 0.25; }
  const roofY = roofY0(H, beltY);
  const hoodLen = frontX - cowlX, bootLen = deckX - rearX;
  const arch = (cx: number, from: number, to: number): [number, number][] =>
    Array.from({ length: 13 }, (_, i) => { const a = from + ((to - from) * i) / 12; return [cx + archR * Math.cos(a), sill + archR * Math.sin(a) * 0.95] as [number, number]; });
  const lowerProfile: [number, number][] = [
    [rearX + 0.08, sill + 0.06], [rx - archR, sill], ...arch(rx, Math.PI, 0), [fx - archR, sill], ...arch(fx, Math.PI, 0),
    [frontX - 0.06, sill + 0.04], [frontX, noseY - 0.06], [frontX - 0.05, noseY + 0.04], [frontX - 0.35, beltY - 0.03], [cowlX, beltY + 0.02],
    [deckX, beltY + 0.02], [rearX + 0.22, beltY], [rearX, beltY - 0.1], [rearX + 0.01, sill + 0.14],
  ];
  add({ id: "body-lower", name: "Body shell, sills & wings", def: "body", system: "body", parent: "body", geom: { kind: "extrude", pts: lowerProfile, depth: W - 0.12, bevel: 0.06 }, pos: [0, 0, 0], mat: "paint", removable: "panel" });
  add({ id: "greenhouse", name: "Cabin glasshouse & pillars", def: "glass", system: "body", parent: "body", geom: { kind: "extrude", pts: [[cowlX, beltY + 0.01], [roofFront, roofY - 0.02], [roofRear, roofY - 0.02], [deckX, beltY + 0.01]], depth: W * 0.78, bevel: 0.03 }, pos: [0, 0, 0], mat: "glass", explode: [0, 0.4, 0], removable: "panel" });
  add({ id: "roof", name: "Roof panel", def: "roof", system: "body", parent: "body", geom: { kind: "extrude", pts: [[roofFront + 0.04, roofY - 0.025], [roofFront + 0.1, roofY + 0.012], [roofRear - 0.08, roofY + 0.012], [roofRear - 0.03, roofY - 0.025]], depth: W * 0.74, bevel: 0.02 }, pos: [0, 0, 0], mat: "paint", explode: [0, 0.8, 0], removable: "roof" });
  add({ id: "bonnet", name: "Bonnet", def: "bonnet", system: "body", parent: "body", geom: { kind: "extrude", pts: [[cowlX + 0.04, beltY + 0.02], [frontX - 0.36, beltY - 0.025], [frontX - 0.1, noseY + 0.05], [frontX - 0.1, noseY + 0.075], [frontX - 0.36, beltY], [cowlX + 0.04, beltY + 0.045]], depth: W * 0.72, bevel: 0.012 }, pos: [0, 0.006, 0], mat: "paint", explode: [0.3, 0.6, 0], hinge: { axis: [0, 0, 1], pivot: [cowlX + 0.04, beltY + 0.04, 0], angle: 0.95, group: "bonnet" }, removable: "panel" });
  add({ id: "bootlid", name: "Boot lid / rear deck", def: "bootlid", system: "body", parent: "body", geom: { kind: "extrude", pts: [[deckX - 0.03, beltY + 0.02], [rearX + 0.22, beltY], [rearX + 0.22, beltY + 0.025], [deckX - 0.03, beltY + 0.045]], depth: W * 0.72, bevel: 0.012 }, pos: [0, 0.006, 0], mat: "paint", explode: [-0.3, 0.6, 0], hinge: { axis: [0, 0, 1], pivot: [deckX - 0.03, beltY + 0.04, 0], angle: -1.0, group: "boot" }, removable: "panel" });
  const doorFront = cowlX - 0.05, doorRear = Math.max(roofRear - 0.05, rx + archR + 0.15);
  for (const side of [1, -1] as const) {
    const sn = side === 1 ? "l" : "r";
    add({ id: `door-${sn}`, name: `Door (${side === 1 ? "left" : "right"})`, def: "door", system: "body", parent: "body", geom: { kind: "extrude", pts: [[doorFront, sill + 0.06], [doorRear, sill + 0.06], [doorRear, beltY - 0.01], [doorFront, beltY - 0.01]], depth: 0.035, bevel: 0.01 }, pos: [0, 0, side * (W / 2 - 0.03)], mat: "paint", explode: [0, 0.1, side * 0.9], hinge: { axis: [0, 1, 0], pivot: [doorFront, 0, side * (W / 2 - 0.03)], angle: side * 1.05, group: side === 1 ? "door-l" : "door-r" }, removable: "panel" });
    add({ id: `side-glass-${sn}`, name: `Side window (${side === 1 ? "left" : "right"})`, def: "glass", system: "body", parent: `door-${sn}`, geom: { kind: "extrude", pts: [[doorFront + 0.04, beltY], [doorRear - 0.04, beltY], [Math.min(doorRear - 0.1, roofRear - 0.06), roofY - 0.05], [roofFront + 0.05, roofY - 0.05]], depth: 0.01, bevel: 0.004 }, pos: [0, 0, side * (W * 0.39 + 0.01)], mat: "glass" });
  }
  add({ id: "bumper-f", name: "Front bumper & crash structure", def: "bumper", system: "body", parent: "body", geom: { kind: "rbox", size: [0.12, 0.16, W * 0.86], radius: 0.05 }, pos: [frontX - 0.02, sill + 0.13, 0], mat: "trim", explode: [0.7, 0, 0], removable: "panel" });
  add({ id: "bumper-r", name: "Rear bumper & crash structure", def: "bumper", system: "body", parent: "body", geom: { kind: "rbox", size: [0.12, 0.16, W * 0.86], radius: 0.05 }, pos: [rearX + 0.03, sill + 0.15, 0], mat: "trim", explode: [-0.7, 0, 0], removable: "panel" });
  const hoodLenUsed = hoodLen; void bootLen;

  // ── Aero ──
  add({ id: "aero", name: "Aerodynamics", def: "aero", system: "aero", parent: "vehicle", explode: [0, -0.4, 0] });
  add({ id: "splitter", name: "Front splitter / air dam", def: "aero", system: "aero", parent: "aero", geom: { kind: "box", size: [0.22, 0.015, W * 0.82] }, pos: [frontX - 0.14, sill - 0.04, 0], mat: "dark", explode: [0.5, -0.1, 0], note: "Generic device: this vehicle's aerodynamic hardware is not yet sourced." });
  add({ id: "diffuser", name: "Rear diffuser", def: "aero", system: "aero", parent: "aero", geom: { kind: "box", size: [0.5, 0.015, W * 0.8] }, pos: [rearX + 0.32, sill - 0.02, 0], rot: [0, 0, -0.12], mat: "dark", explode: [-0.5, -0.1, 0], note: "Generic device: this vehicle's aerodynamic hardware is not yet sourced." });

  // ── Chassis ──
  add({ id: "chassis", name: "Chassis", def: "chassis", system: "chassis", parent: "vehicle", explode: [0, -0.5, 0] });
  add({ id: "floor", name: "Floor pan", def: "chassis", system: "chassis", parent: "chassis", geom: { kind: "box", size: [L * 0.85, 0.02, W * 0.9] }, pos: [0, floorY - 0.06, 0], mat: "steel" });
  for (const side of [1, -1]) add({ id: `rail-${side}`, name: `Longitudinal rail (${side === 1 ? "left" : "right"})`, def: "chassis", system: "chassis", parent: "chassis", geom: { kind: "box", size: [L * 0.9, 0.08, 0.07] }, pos: [0, floorY - 0.02, side * (W / 2 - 0.25)], mat: "steel" });
  if (input.carbonTub) add({ id: "monocoque", name: "Carbon-fibre monocoque (tub)", def: "monocoque", system: "chassis", parent: "chassis", geom: { kind: "rbox", size: [WB * 0.62, (beltY - floorY) * 0.55, W * 0.84], radius: 0.06 }, pos: [cowlX - WB * 0.3, floorY + (beltY - floorY) * 0.25, 0], mat: "dark", explode: [0, -0.15, 0], note: "The source documents a carbon-fibre monocoque for this car. Its shape here is a simplified tub, not the real moulding." });
  add({ id: "firewall", name: "Bulkhead (firewall)", def: "firewall", system: "chassis", parent: "chassis", geom: { kind: "box", size: [0.02, beltY - floorY, W * 0.86] }, pos: [cowlX - 0.05, (beltY + floorY) / 2, 0], mat: "steel", explode: [0, 0.2, 0] });

  // ── Wheels, suspension, brakes, steering ──
  add({ id: "running", name: "Running gear", def: "suspension", system: "suspension", parent: "vehicle" });
  for (const [ax, axName] of [[fx, "front"], [rx, "rear"]] as const) {
    for (const side of [1, -1] as const) {
      const sname = side === 1 ? "left" : "right";
      const cid = `${axName}-${sname}`;
      const z = side * track / 2;
      add({ id: `corner-${cid}`, name: `Corner assembly (${axName} ${sname})`, def: "suspension", system: "suspension", parent: "running", explode: [ax > 0 ? 0.5 : -0.5, 0, side * 0.9] });
      add({ id: `wheel-${cid}`, name: `Wheel & tyre (${axName} ${sname})`, def: "wheel", system: "wheels", parent: `corner-${cid}`, geom: { kind: "cyl", r: wheelR, h: 0.24, seg: 48 }, pos: [ax, wheelR, z], rot: [Math.PI / 2, 0, 0], mat: "rubber", explode: [0, 0, side * 0.5], anim: { type: "wheel" }, removable: "wheel", note: "Tyre and rim sizes are not yet sourced. Proportions are generic." });
      add({ id: `rim-${cid}`, name: `Rim (${axName} ${sname})`, def: "wheel", system: "wheels", parent: `wheel-${cid}`, geom: { kind: "cyl", r: wheelR * 0.66, h: 0.245, seg: 10 }, pos: [ax, wheelR, z], rot: [Math.PI / 2, 0, 0], mat: "alu", anim: { type: "wheel" }, removable: "wheel" });
      add({ id: `disc-${cid}`, name: `Brake disc (${axName} ${sname})`, def: "disc", system: "brakes", parent: `corner-${cid}`, geom: { kind: "cyl", r: wheelR * 0.56, h: 0.03, seg: 40 }, pos: [ax, wheelR, z - side * 0.07], rot: [Math.PI / 2, 0, 0], mat: "steel", explode: [0, 0, side * 0.3], anim: { type: "wheel" } });
      add({ id: `caliper-${cid}`, name: `Brake caliper (${axName} ${sname})`, def: "caliper", system: "brakes", parent: `corner-${cid}`, geom: { kind: "rbox", size: [0.08, 0.14, 0.07], radius: 0.015 }, pos: [ax - 0.02, wheelR + wheelR * 0.42, z - side * 0.07], mat: "signal", explode: [0, 0.15, side * 0.25] });
      add({ id: `pads-${cid}`, name: `Brake pads (${axName} ${sname})`, def: "pads", system: "brakes", parent: `caliper-${cid}`, geom: { kind: "box", size: [0.06, 0.08, 0.05] }, pos: [ax - 0.02, wheelR + wheelR * 0.42, z - side * 0.07], mat: "dark", explode: [0, 0.12, 0] });
      add({ id: `upright-${cid}`, name: `Steering knuckle / upright (${axName} ${sname})`, def: "upright", system: "suspension", parent: `corner-${cid}`, geom: { kind: "box", size: [0.06, 0.28, 0.05] }, pos: [ax, wheelR, z - side * 0.13], mat: "alu", explode: [0, 0, side * 0.15] });
      add({ id: `hub-${cid}`, name: `Wheel hub & bearing (${axName} ${sname})`, def: "hub", system: "wheels", parent: `upright-${cid}`, geom: { kind: "cyl", r: 0.06, h: 0.07 }, pos: [ax, wheelR, z - side * 0.1], rot: [Math.PI / 2, 0, 0], mat: "steel", anim: { type: "wheel" } });
      add({ id: `arm-lo-${cid}`, name: `Lower control arm (${axName} ${sname})`, def: "controlarm", system: "suspension", parent: `corner-${cid}`, geom: { kind: "box", size: [0.3, 0.03, track / 2 - 0.35] }, pos: [ax, wheelR - 0.12, side * (track / 4 + 0.05)], mat: "alu", explode: [0, -0.15, side * 0.05] });
      add({ id: `arm-up-${cid}`, name: `Upper control arm (${axName} ${sname})`, def: "controlarm", system: "suspension", parent: `corner-${cid}`, geom: { kind: "box", size: [0.22, 0.025, track / 2 - 0.4] }, pos: [ax, wheelR + 0.14, side * (track / 4 + 0.08)], mat: "alu", explode: [0, 0.15, side * 0.05], note: "Suspension type is not yet sourced. A double-wishbone layout is drawn to illustrate the principle." });
      add({ id: `spring-${cid}`, name: `Coil spring (${axName} ${sname})`, def: "spring", system: "suspension", parent: `corner-${cid}`, geom: { kind: "coil", r: 0.055, h: 0.28, turns: 6, wire: 0.009 }, pos: [ax, wheelR - 0.1, side * (track / 2 - 0.3)], mat: "signal", explode: [0, 0.35, 0] });
      add({ id: `damper-${cid}`, name: `Damper (${axName} ${sname})`, def: "damper", system: "suspension", parent: `spring-${cid}`, geom: { kind: "cyl", r: 0.022, h: 0.36 }, pos: [ax, wheelR + 0.05, side * (track / 2 - 0.3)], mat: "dark", explode: [0, 0.15, 0] });
    }
    add({ id: `arb-${axName}`, name: `Anti-roll bar (${axName})`, def: "antiroll", system: "suspension", parent: "running", geom: { kind: "cyl", r: 0.012, h: track - 0.5 }, pos: [ax + (ax > 0 ? -0.18 : 0.18), wheelR - 0.05, 0], rot: [Math.PI / 2, 0, 0], mat: "steel", explode: [0, -0.25, 0] });
  }
  add({ id: "steering", name: "Steering system", def: "steering", system: "steering", parent: "vehicle", explode: [0.2, 0.1, 0] });
  add({ id: "rack", name: "Steering rack", def: "steering", system: "steering", parent: "steering", geom: { kind: "cyl", r: 0.025, h: track - 0.45 }, pos: [fx - 0.15, wheelR + 0.02, 0], rot: [Math.PI / 2, 0, 0], mat: "alu" });
  add({ id: "column", name: "Steering column", def: "steering", system: "steering", parent: "steering", geom: { kind: "cyl", r: 0.018, h: 0.9 }, pos: [fx - 0.55, (wheelR + beltY) / 2 + 0.08, W * 0.22], rot: [0, 0, Math.PI / 2 - 0.55], mat: "steel" });

  // ── Interior ──
  add({ id: "interior", name: "Interior", def: "dashboard", system: "interior", parent: "vehicle", explode: [0, 1.6, 0] });
  const dashX = cowlX - 0.2;
  add({ id: "dashboard", name: "Dashboard & cross-car beam", def: "dashboard", system: "interior", parent: "interior", geom: { kind: "rbox", size: [0.35, 0.22, W * 0.86], radius: 0.05 }, pos: [dashX, beltY - 0.03, 0], mat: "trim" });
  add({ id: "cluster", name: "Instrument cluster", def: "dashboard", system: "interior", parent: "dashboard", geom: { kind: "box", size: [0.02, 0.1, 0.3] }, pos: [dashX - 0.17, beltY + 0.04, W * 0.22], mat: "light" });
  add({ id: "wheel-steer", name: "Steering wheel", def: "steeringwheel", system: "interior", parent: "interior", geom: { kind: "torus", r: 0.17, tube: 0.018 }, pos: [dashX - 0.32, beltY + 0.0, W * 0.22], rot: [0, Math.PI / 2, 0.35], mat: "dark" });
  add({ id: "pedals", name: "Pedal box", def: "pedals", system: "interior", parent: "interior", geom: { kind: "box", size: [0.05, 0.18, 0.25] }, pos: [dashX + 0.05, floorY + 0.12, W * 0.22], mat: "alu" });
  for (const side of [1, -1]) {
    add({ id: `seat-${side}`, name: `Seat (${side === 1 ? "left" : "right"})`, def: "seats", system: "interior", parent: "interior", geom: { kind: "rbox", size: [0.5, 0.12, 0.48], radius: 0.04 }, pos: [dashX - 0.85, floorY + 0.16, side * W * 0.22], mat: "trim", explode: [0, 0.2, side * 0.2] });
    add({ id: `seatback-${side}`, name: `Seat back (${side === 1 ? "left" : "right"})`, def: "seats", system: "interior", parent: `seat-${side}`, geom: { kind: "rbox", size: [0.1, 0.6, 0.48], radius: 0.04 }, pos: [dashX - 1.1, floorY + 0.48, side * W * 0.22], rot: [0, 0, 0.18], mat: "trim" });
  }
  assumptions.push("Seating and interior layout are generic (two front seats shown); the vehicle's interior is not yet sourced.");

  // ── Electrical & cooling (common) ──
  add({ id: "electrical", name: "Electrical system", def: "harness", system: "electrical", parent: "vehicle", explode: [0, 0.6, 0.4] });
  add({ id: "battery12", name: "12 V battery", def: "battery12", system: "electrical", parent: "electrical", geom: { kind: "box", size: [0.26, 0.19, 0.17] }, pos: [cowlX + 0.12, floorY + 0.25, -W * 0.33], mat: "dark" });
  add({ id: "ecu", name: "Control unit (ECU)", def: "ecu", system: "electrical", parent: "electrical", geom: { kind: "box", size: [0.18, 0.04, 0.14] }, pos: [cowlX + 0.12, floorY + 0.32, W * 0.33], mat: "alu" });
  add({ id: "fusebox", name: "Fuse & relay box", def: "fusebox", system: "electrical", parent: "electrical", geom: { kind: "box", size: [0.15, 0.06, 0.12] }, pos: [cowlX + 0.3, floorY + 0.3, W * 0.36], mat: "dark" });
  add({ id: "harness", name: "Main wiring harness", def: "harness", system: "electrical", parent: "electrical", geom: { kind: "cyl", r: 0.012, h: L * 0.75 }, pos: [0, floorY + 0.02, W * 0.38], rot: [0, 0, Math.PI / 2], mat: "copper" });
  for (const [x, nm, id] of [[frontX - 0.08, "Headlamp", "head"], [rearX + 0.06, "Tail lamp", "tail"]] as const)
    for (const side of [1, -1]) add({ id: `lamp-${id}-${side}`, name: `${nm} (${side === 1 ? "left" : "right"})`, def: "lights", system: "electrical", parent: "electrical", geom: { kind: "rbox", size: [0.06, 0.07, 0.32], radius: 0.02 }, pos: [x, beltY - 0.08, side * (W / 2 - 0.22)], mat: id === "head" ? "light" : "hot", explode: [x > 0 ? 0.3 : -0.3, 0, 0] });

  // ── Powertrain ──
  let engine: EngineGeo | undefined;
  const pos = input.position ?? "front";
  const bayX = pos === "mid" ? rx + 0.72 : pos === "rear" ? rx - 0.2 : (cowlX + frontX) / 2 - 0.05;
  const kind = input.kind;
  const hasIce = kind === "ice" || kind === "hybrid" || kind === "plug-in-hybrid";
  const isElectric = kind === "bev" || kind === "hybrid" || kind === "plug-in-hybrid" || kind === "fuel-cell";
  add({ id: "powertrain", name: "Powertrain", def: hasIce ? "engine" : isElectric ? "motor" : "undocumented", system: hasIce ? "engine" : isElectric ? "ev" : "engine", parent: "vehicle", explode: [0, 1.1, 0] });

  if (hasIce && input.layout !== "unknown" && input.layout !== "electric" && (input.cylinders || input.layout === "rotary")) {
    if (input.layout === "rotary") buildRotary(add, bayX, floorY + 0.35);
    else {
      const n = input.cylinders ?? 1;
      engine = engineGeometry(input.layout, n, bayX, floorY + 0.25);
      if (input.boreMm && input.strokeMm) {
        engine.r = (input.strokeMm / 2000) * 1.0; engine.bore = input.boreMm / 1000; engine.l = engine.r * 3.4;
        engine.representative.push("bore and stroke are drawn to the sourced dimensions");
      } else engine.representative.push("bore/stroke proportions generic (not sourced)");
      buildPistonEngine(add, engine);
      buildCommonIce(add, engine, bayX, floorY);
    }
    assumptions.push(input.position ? `Engine position follows the documented layout (${pos}-mounted); the engine is drawn longitudinal.` : "Engine position is not yet sourced: shown front-mounted, longitudinal.");
    if (engine) buildInduction(add, engine, input.aspiration, bayX, floorY, frontX, W, pos);
  } else if (hasIce) {
    // Documented as a combustion engine, but no layout: show one principle cylinder, clearly labelled.
    engine = engineGeometry("single", 1, bayX, floorY + 0.25);
    engine.representative = ["single principle cylinder: this vehicle's cylinder count and layout are not sourced"];
    add({ id: "engine", name: "Piston-engine principle module", def: "ice_principle", system: "engine", parent: "powertrain", explode: [0, 0.4, 0], note: "Illustrates the principle only. The real engine's cylinder count and layout are not sourced." });
    buildPistonEngine(add, engine, "engine", false);
  } else if (!isElectric) {
    add({ id: "engine", name: "Powertrain bay (undocumented)", def: "undocumented", system: "engine", parent: "powertrain", geom: { kind: "box", size: [hoodLenUsed * 0.7, 0.4, W * 0.6] }, pos: [bayX, floorY + 0.35, 0], mat: "ghost" });
  }
  if (isElectric) buildElectric(add, { L, W, fx, rx, floorY, wheelR, hybrid: hasIce, cx: hasIce ? (input.frontEAxle ? fx : pos === "front" ? rx + 0.1 : rx + 0.3) : rx + 0.05, front: !!input.frontEAxle && hasIce, documentedFront: !!input.frontEAxle });

  // Transmission & drivetrain (combustion). Documented layout, gearbox type and driven wheels are
  // used when known; anything else is drawn generically and labelled.
  if (hasIce) {
    const drive = input.drive ?? "RWD";
    const gbName = input.gearbox === "dct" ? "Dual-clutch transmission" : input.gearbox === "manual" ? "Manual gearbox" : input.gearbox === "automatic" ? "Automatic transmission" : "Transmission case";
    add({ id: "drivetrain", name: "Transmission & drivetrain", def: "transmission", system: "transmission", parent: "vehicle", explode: [0, 0.35, 0],
      note: [input.gearboxText ? `Documented transmission: ${input.gearboxText}.` : "Transmission type is not yet sourced.", input.drive ? `Documented driven wheels: ${input.drive}.` : "Driven wheels are not yet sourced; a rear-drive path is drawn.", "Gear and shaft geometry is representative."].join(" ") });
    const transaxle = pos !== "front";
    const gx = transaxle ? rx - 0.05 : bayX - 0.55;
    const gy = transaxle ? wheelR + 0.02 : floorY + 0.2;
    const clutches = input.gearbox === "dct" ? 2 : 1;
    for (let i = 0; i < clutches; i++)
      add({ id: i ? "clutch-2" : "clutch", name: clutches > 1 ? `Clutch ${i + 1} (${i ? "even" : "odd"} gears)` : "Clutch assembly", def: input.gearbox === "dct" ? "dct" : "clutch", system: "transmission", parent: "drivetrain", geom: { kind: "cyl", r: 0.13 - i * 0.025, h: 0.04, seg: 32 }, pos: [gx + 0.22 - i * 0.05, gy + 0.02, 0], rot: [0, 0, Math.PI / 2], mat: i ? "alu" : "steel", anim: { type: "crank" }, explode: [0.15 + i * 0.1, 0, 0] });
    add({ id: "gearbox", name: transaxle ? `${gbName} (transaxle)` : gbName, def: transaxle ? "transaxle" : "transmission", system: "transmission", parent: "drivetrain", geom: { kind: "rbox", size: [0.42, 0.24, 0.26], radius: 0.06 }, pos: [gx, gy, 0], mat: "ghost" });
    add({ id: "gear-in", name: "Input shaft gear", def: "gears", system: "transmission", parent: "gearbox", geom: { kind: "cyl", r: 0.05, h: 0.03, seg: 18 }, pos: [gx, gy + 0.04, 0], rot: [0, 0, Math.PI / 2], mat: "signal", anim: { type: "shaft", ratio: 1 }, explode: [0, 0.15, 0] });
    add({ id: "gear-out", name: "Output shaft gear", def: "gears", system: "transmission", parent: "gearbox", geom: { kind: "cyl", r: 0.075, h: 0.03, seg: 26 }, pos: [gx, gy - 0.085, 0], rot: [0, 0, Math.PI / 2], mat: "steel", anim: { type: "shaft", ratio: -0.66 }, explode: [0, -0.1, 0] });
    if (drive !== "FWD") {
      if (!transaxle) add({ id: "propshaft", name: "Propeller shaft", def: "driveshaft", system: "drivetrain", parent: "drivetrain", geom: { kind: "cyl", r: 0.03, h: Math.abs(gx - 0.2 - (rx + 0.15)) }, pos: [(gx - 0.2 + rx + 0.15) / 2, floorY + 0.12, 0], rot: [0, 0, Math.PI / 2], mat: "steel", anim: { type: "shaft", ratio: 0.66 } });
      add({ id: "diff", name: transaxle ? "Rear differential (in transaxle)" : "Rear differential", def: "differential", system: "drivetrain", parent: "drivetrain", geom: { kind: "sphere", r: 0.12 }, pos: [rx, wheelR, 0], mat: "alu", explode: [0, 0.2, 0] });
      for (const side of [1, -1]) {
        add({ id: `axle-${side}`, name: `Rear drive axle (${side === 1 ? "left" : "right"})`, def: "axle", system: "drivetrain", parent: "drivetrain", geom: { kind: "cyl", r: 0.02, h: track / 2 - 0.25 }, pos: [rx, wheelR, side * (track / 4 + 0.02)], rot: [Math.PI / 2, 0, 0], mat: "steel", anim: { type: "wheel" }, explode: [0, 0, side * 0.25] });
        add({ id: `cv-${side}`, name: `CV joint (rear ${side === 1 ? "left" : "right"}, outer)`, def: "cvjoint", system: "drivetrain", parent: `axle-${side}`, geom: { kind: "sphere", r: 0.045 }, pos: [rx, wheelR, side * (track / 2 - 0.2)], mat: "dark" });
      }
    }
    if ((drive === "AWD" && !input.frontEAxle) || drive === "FWD") {
      if (drive === "AWD") add({ id: "transfer", name: "Front drive shaft (to front axle)", def: "driveshaft", system: "drivetrain", parent: "drivetrain", geom: { kind: "cyl", r: 0.025, h: Math.abs(fx - 0.15 - (gx + 0.25)) }, pos: [(fx - 0.15 + gx + 0.25) / 2, floorY + 0.1, 0.08], rot: [0, 0, Math.PI / 2], mat: "steel", anim: { type: "shaft", ratio: 0.66 }, note: "Documented all-wheel drive. How torque reaches the front axle (centre coupling, separate front gearbox) is not sourced; a shaft is drawn." });
      add({ id: "diff-f", name: "Front differential", def: "differential", system: "drivetrain", parent: "drivetrain", geom: { kind: "sphere", r: 0.1 }, pos: [fx, wheelR, 0], mat: "alu", explode: [0, 0.2, 0] });
      for (const side of [1, -1]) add({ id: `faxle-${side}`, name: `Front drive axle (${side === 1 ? "left" : "right"})`, def: "axle", system: "drivetrain", parent: "drivetrain", geom: { kind: "cyl", r: 0.02, h: track / 2 - 0.25 }, pos: [fx, wheelR, side * (track / 4 + 0.02)], rot: [Math.PI / 2, 0, 0], mat: "steel", anim: { type: "wheel" }, explode: [0, 0, side * 0.25] });
    }
    add({ id: "cooling", name: "Cooling system", def: "radiator", system: "cooling", parent: "vehicle", explode: [0.6, 0.3, 0] });
    if (pos === "front") {
      add({ id: "radiator", name: "Radiator", def: "radiator", system: "cooling", parent: "cooling", geom: { kind: "box", size: [0.05, 0.42, W * 0.6] }, pos: [frontX - 0.22, floorY + 0.25, 0], mat: "alu" });
      add({ id: "fan", name: "Cooling fan", def: "fan", system: "cooling", parent: "radiator", geom: { kind: "cyl", r: 0.17, h: 0.04, seg: 7 }, pos: [frontX - 0.28, floorY + 0.25, 0], rot: [0, 0, Math.PI / 2], mat: "dark", anim: { type: "shaft", ratio: 0.5 } });
    } else {
      for (const side of [1, -1]) {
        add({ id: `radiator-${side}`, name: `Side radiator (${side === 1 ? "left" : "right"})`, def: "radiator", system: "cooling", parent: "cooling", geom: { kind: "box", size: [0.38, 0.34, 0.05] }, pos: [bayX + 0.15, floorY + 0.3, side * (W / 2 - 0.2)], rot: [0, side * 0.35, 0], mat: "alu", explode: [0, 0, side * 0.5], note: "Mid- and rear-engined cars usually place radiators in the flanks or nose. Their real position on this car is not sourced." });
        add({ id: `fan-${side}`, name: `Radiator fan (${side === 1 ? "left" : "right"})`, def: "fan", system: "cooling", parent: `radiator-${side}`, geom: { kind: "cyl", r: 0.13, h: 0.03, seg: 7 }, pos: [bayX + 0.15, floorY + 0.3, side * (W / 2 - 0.26)], rot: [Math.PI / 2, 0, 0], mat: "dark", anim: { type: "shaft", ratio: 0.5 } });
      }
    }
    add({ id: "hoses", name: "Coolant hoses & reservoir", def: "hoses", system: "cooling", parent: "cooling", geom: { kind: "cyl", r: 0.02, h: 0.6 }, pos: [pos === "front" ? frontX - 0.5 : bayX + 0.2, floorY + 0.45, W * 0.15], rot: [0, 0, Math.PI / 2], mat: "dark" });

    // Fuel system: tank, pump and feed line. Positions are representative.
    add({ id: "fuel", name: "Fuel system", def: "fueltank", system: "engine", parent: "vehicle", explode: [0, -0.3, 0] });
    const tankX = pos === "front" ? rx + 0.35 : cowlX - WB * 0.62;
    add({ id: "fueltank", name: "Fuel tank", def: "fueltank", system: "engine", parent: "fuel", geom: { kind: "rbox", size: [0.32, 0.22, W * 0.55], radius: 0.05 }, pos: [tankX, floorY + 0.12, 0], mat: "ghost", explode: [0, -0.25, 0], note: "Tank capacity and position are not sourced; it is drawn in a typical place for this engine layout." });
    add({ id: "fuelpump", name: "In-tank fuel pump", def: "fuelpump", system: "engine", parent: "fueltank", geom: { kind: "cyl", r: 0.035, h: 0.14 }, pos: [tankX, floorY + 0.14, W * 0.12], mat: "alu", explode: [0, 0.25, 0] });
    add({ id: "fuelline", name: "Fuel feed line", def: "fuelline", system: "engine", parent: "fuel", geom: { kind: "cyl", r: 0.008, h: Math.abs(bayX - tankX) }, pos: [(bayX + tankX) / 2, floorY + 0.03, W * 0.3], rot: [0, 0, Math.PI / 2], mat: "copper" });

    // Exhaust after-treatment and silencing (generic, labelled).
    add({ id: "exhaust-sys", name: "Exhaust system", def: "muffler", system: "engine", parent: "vehicle", explode: [0, -0.45, 0] });
    const exStart = pos === "front" ? bayX - 0.4 : bayX - 0.1;
    add({ id: "catalyst", name: "Catalytic converter", def: "catalyst", system: "engine", parent: "exhaust-sys", geom: { kind: "rbox", size: [0.3, 0.12, 0.16], radius: 0.05 }, pos: [pos === "front" ? exStart - 0.2 : rx + 0.2, floorY + 0.02, -0.2], mat: "steel", explode: [0, -0.2, 0], note: "Number and position of catalysts are not sourced." });
    add({ id: "muffler", name: "Silencer (muffler)", def: "muffler", system: "engine", parent: "exhaust-sys", geom: { kind: "rbox", size: [0.3, 0.16, W * 0.5], radius: 0.06 }, pos: [rearX + 0.32, floorY + 0.1, 0], mat: "steel", explode: [-0.3, -0.2, 0] });
    for (const side of [1, -1]) add({ id: `tailpipe-${side}`, name: `Tailpipe (${side === 1 ? "left" : "right"})`, def: "muffler", system: "engine", parent: "muffler", geom: { kind: "cyl", r: 0.04, h: 0.16 }, pos: [rearX + 0.1, floorY + 0.1, side * W * 0.18], rot: [0, 0, Math.PI / 2], mat: "hot" });
  }
  return { parts: P, engine, dims: { L, W, H, WB, documented }, powertrainKind: kind, assumptions: [...assumptions, ...(engine?.representative.map((r) => `Engine: ${r}.`) ?? [])] };
}

type Add = (p: Part) => string;

function buildPistonEngine(add: Add, e: EngineGeo, parent = "engine", addRoot = true) {
  const [cx, cy] = e.crankCenter;
  if (addRoot) add({ id: "engine", name: `${labelOf(e)} engine`, def: "engine", system: "engine", parent: "powertrain", explode: [0, 0.4, 0] });
  const banks = [...new Set(e.cylinders3d.map((c) => c.bank))];
  add({ id: "bottom-end", name: "Bottom end", def: "crankshaft", system: "engine", parent, explode: [0, -0.25, 0] });
  const xs = e.cylinders3d.map((c) => c.x);
  const len = Math.max(...xs) - Math.min(...xs) + 0.16;
  add({ id: "crankshaft", name: "Crankshaft", def: "crankshaft", system: "engine", parent: "bottom-end", geom: { kind: "cyl", r: 0.022, h: len + 0.1 }, pos: [cx, cy, 0], rot: [0, 0, Math.PI / 2], mat: "steel", anim: { type: "crank" } });
  add({ id: "main-bearings", name: "Main bearings", def: "mainbearings", system: "engine", parent: "bottom-end", geom: { kind: "torus", r: 0.03, tube: 0.008 }, pos: [cx - len / 2, cy, 0], rot: [0, Math.PI / 2, 0], mat: "copper" });
  add({ id: "flywheel", name: "Flywheel", def: "flywheel", system: "engine", parent: "bottom-end", geom: { kind: "cyl", r: 0.14, h: 0.03, seg: 40 }, pos: [cx - len / 2 - 0.08, cy, 0], rot: [0, 0, Math.PI / 2], mat: "steel", anim: { type: "crank" }, explode: [-0.25, 0, 0] });
  add({ id: "sump", name: "Oil sump", def: "sump", system: "cooling", parent: "bottom-end", geom: { kind: "rbox", size: [len + 0.02, 0.09, 0.24], radius: 0.03 }, pos: [cx, cy - 0.1, 0], mat: "ghost", explode: [0, -0.3, 0] });
  add({ id: "oilpump", name: "Oil pump", def: "oilpump", system: "cooling", parent: "bottom-end", geom: { kind: "cyl", r: 0.04, h: 0.04 }, pos: [cx + len / 2 + 0.02, cy - 0.06, 0], rot: [0, 0, Math.PI / 2], mat: "alu", explode: [0.2, -0.1, 0] });
  add({ id: "timing", name: "Timing drive", def: "timing", system: "engine", parent, geom: { kind: "torus", r: 0.12, tube: 0.008 }, pos: [cx + len / 2 + 0.05, cy + 0.15, 0], rot: [0, Math.PI / 2, 0], mat: "dark", explode: [0.3, 0, 0] });

  for (const b of banks) {
    const cs = e.cylinders3d.filter((c) => c.bank === b);
    const ax = cs[0].axis;
    const deckDist = e.r + e.l + 0.05;
    const headDist = deckDist + 0.06;
    const bx = cs.reduce((s, c) => s + c.x, 0) / cs.length;
    const bl = Math.max(...cs.map((c) => c.x)) - Math.min(...cs.map((c) => c.x)) + 0.13;
    const tilt = Math.atan2(ax[2], ax[1]);
    const bankName = banks.length > 1 ? ` (bank ${b + 1})` : "";
    add({ id: `block-${b}`, name: `Cylinder block${bankName}`, def: "block", system: "engine", parent, geom: { kind: "box", size: [bl, deckDist - 0.02, 0.13] }, pos: [bx, cy + ax[1] * (deckDist / 2 + 0.01), ax[2] * (deckDist / 2 + 0.01)], rot: [tilt, 0, 0], mat: "ghost", explode: [0, ax[1] * 0.05, ax[2] * 0.05] });
    add({ id: `head-${b}`, name: `Cylinder head${bankName}`, def: "head", system: "engine", parent, geom: { kind: "rbox", size: [bl, 0.09, 0.15], radius: 0.02 }, pos: [bx, cy + ax[1] * headDist, ax[2] * headDist], rot: [tilt, 0, 0], mat: "alu", explode: [0, ax[1] * 0.45, ax[2] * 0.45] });
    for (const [k, off] of [["intake", -0.04], ["exhaust", 0.04]] as const)
      add({ id: `cam-${k}-${b}`, name: `${k === "intake" ? "Intake" : "Exhaust"} camshaft${bankName}`, def: "camshaft", system: "engine", parent: `head-${b}`, geom: { kind: "cyl", r: 0.012, h: bl }, pos: [bx, cy + ax[1] * (headDist + 0.03) - ax[2] * off, ax[2] * (headDist + 0.03) + ax[1] * off], rot: [0, 0, Math.PI / 2], mat: "steel", anim: { type: "cam", bank: b }, explode: [0, ax[1] * 0.2, ax[2] * 0.2] });
    add({ id: `intake-${b}`, name: `Intake runners${bankName}`, def: "intake", system: "engine", parent, geom: { kind: "box", size: [bl, 0.05, 0.05] }, pos: [bx, cy + ax[1] * headDist - ax[2] * 0.11, ax[2] * headDist + ax[1] * -0.11 * (banks.length > 1 ? (b % 2 ? -1 : 1) : 1)], mat: "trim", explode: [0, 0.3, 0] });
    add({ id: `exhaust-${b}`, name: `Exhaust manifold${bankName}`, def: "exhaust", system: "engine", parent, geom: { kind: "box", size: [bl, 0.045, 0.045] }, pos: [bx, cy + ax[1] * (headDist - 0.05) + ax[2] * 0.11, ax[2] * (headDist - 0.05) + ax[1] * 0.11 * (banks.length > 1 ? (b % 2 ? -1 : 1) : 1)], mat: "hot", explode: [0, -0.1, ax[2] * 0.4 + (banks.length === 1 ? 0.3 : 0)] });
  }
  for (const c of e.cylinders3d) {
    const ax = c.axis;
    const id = `cyl${c.index}`;
    const tilt = Math.atan2(ax[2], ax[1]);
    const mid = e.r + e.l - 0.02;
    add({ id: `${id}`, name: `Cylinder ${c.index}`, def: "cylinder", system: "engine", parent: `block-${c.bank}`, geom: { kind: "cyl", r: e.bore / 2 + 0.004, h: e.r * 2 + 0.06 }, pos: [c.x, e.crankCenter[1] + ax[1] * mid, ax[2] * mid], rot: [tilt, 0, 0], mat: "ghost" });
    add({ id: `${id}-piston-asm`, name: `Piston assembly ${c.index}`, def: "piston", system: "engine", parent: id, explode: [0, ax[1] * 0.35, ax[2] * 0.35] });
    add({ id: `${id}-piston`, name: `Piston ${c.index}`, def: "piston", system: "engine", parent: `${id}-piston-asm`, geom: { kind: "cyl", r: e.bore / 2, h: 0.05 }, rot: [tilt, 0, 0], mat: "alu", anim: { type: "piston", cyl: c.index } });
    add({ id: `${id}-rings`, name: `Piston rings ${c.index}`, def: "rings", system: "engine", parent: `${id}-piston-asm`, explode: [0, ax[1] * 0.12, ax[2] * 0.12] });
    for (const [ri, rn] of [[0, "Top compression ring"], [1, "Second compression ring"], [2, "Oil-control ring"]] as const)
      add({ id: `${id}-ring${ri}`, name: `${rn} (cyl. ${c.index})`, def: "ring", system: "engine", parent: `${id}-rings`, geom: { kind: "torus", r: e.bore / 2, tube: 0.0025 }, rot: [tilt + Math.PI / 2, 0, 0], mat: ri === 2 ? "dark" : "steel", anim: { type: "piston", cyl: c.index }, explode: [0, ax[1] * 0.03 * (ri + 1), ax[2] * 0.03 * (ri + 1)], note: `Ring ${ri + 1} of 3. A three-ring pack is typical, but this engine's ring pack is not sourced.` });
    add({ id: `${id}-rod`, name: `Connecting rod ${c.index}`, def: "conrod", system: "engine", parent: `${id}-piston-asm`, geom: { kind: "box", size: [0.018, 1, 0.012] }, mat: "steel", anim: { type: "rod", cyl: c.index } });
    const hd = e.r + e.l + 0.08;
    add({ id: `${id}-vin`, name: `Intake valve (cyl. ${c.index})`, def: "valve_in", system: "engine", parent: `head-${c.bank}`, geom: { kind: "cyl", r: 0.016, r2: 0.003, h: 0.07 }, pos: [c.x - 0.018, e.crankCenter[1] + ax[1] * hd, ax[2] * hd], rot: [tilt, 0, 0], mat: "signal", anim: { type: "valve", cyl: c.index, which: "in" } });
    add({ id: `${id}-vex`, name: `Exhaust valve (cyl. ${c.index})`, def: "valve_ex", system: "engine", parent: `head-${c.bank}`, geom: { kind: "cyl", r: 0.014, r2: 0.003, h: 0.07 }, pos: [c.x + 0.018, e.crankCenter[1] + ax[1] * hd, ax[2] * hd], rot: [tilt, 0, 0], mat: "hot", anim: { type: "valve", cyl: c.index, which: "ex" } });
    add({ id: `${id}-spring`, name: `Valve springs (cyl. ${c.index})`, def: "valvespring", system: "engine", parent: `head-${c.bank}`, geom: { kind: "coil", r: 0.01, h: 0.035, turns: 5, wire: 0.002 }, pos: [c.x - 0.018, e.crankCenter[1] + ax[1] * (hd + 0.05), ax[2] * (hd + 0.05)], rot: [tilt, 0, 0], mat: "steel" });
    add({ id: `${id}-plug`, name: `Spark plug / injector position (cyl. ${c.index})`, def: "sparkplug", system: "engine", parent: `head-${c.bank}`, geom: { kind: "cyl", r: 0.006, h: 0.06 }, pos: [c.x, e.crankCenter[1] + ax[1] * (hd + 0.01), ax[2] * (hd + 0.01)], rot: [tilt, 0, 0], mat: "light", anim: { type: "spark", cyl: c.index }, note: "Ignition type depends on fuel (spark plug for petrol, compression ignition for diesel). Fuel type is not yet sourced for this engine." });
  }
}

function buildCommonIce(add: Add, e: EngineGeo, bayX: number, floorY: number) {
  add({ id: "starter", name: "Starter motor", def: "starter", system: "electrical", parent: "electrical", geom: { kind: "cyl", r: 0.04, h: 0.16 }, pos: [bayX - 0.35, floorY + 0.16, 0.16], rot: [0, 0, Math.PI / 2], mat: "dark" });
  add({ id: "alternator", name: "Alternator", def: "alternator", system: "electrical", parent: "electrical", geom: { kind: "cyl", r: 0.06, h: 0.1 }, pos: [bayX + 0.3, floorY + 0.45, -0.2], rot: [0, 0, Math.PI / 2], mat: "alu", anim: { type: "shaft", ratio: 2.5 } });
  add({ id: "waterpump", name: "Water pump & thermostat", def: "waterpump", system: "cooling", parent: "engine", geom: { kind: "cyl", r: 0.045, h: 0.05 }, pos: [bayX + 0.33, floorY + 0.3, 0.08], rot: [0, 0, Math.PI / 2], mat: "alu", anim: { type: "shaft", ratio: 1.2 }, explode: [0.2, 0, 0] });
  add({ id: "injectors", name: "Fuel injectors (rail)", def: "injector", system: "engine", parent: "engine", geom: { kind: "cyl", r: 0.01, h: 0.3 }, pos: [bayX, floorY + 0.58, 0], rot: [0, 0, Math.PI / 2], mat: "steel", explode: [0, 0.35, 0], note: "Injection type (port or direct) is not yet sourced." });
  void e;
}

// Forced induction: turbochargers, wastegates, intercoolers and charge piping, or a supercharger.
function buildInduction(add: Add, e: EngineGeo, asp: AnatomyInput["aspiration"], bayX: number, floorY: number, frontX: number, W: number, pos: string) {
  if (!asp || asp === "na") return;
  const banks = [...new Set(e.cylinders3d.map((c) => c.bank))];
  const [, cy] = e.crankCenter;
  const xs = e.cylinders3d.map((c) => c.x);
  const len = Math.max(...xs) - Math.min(...xs) + 0.16;
  add({ id: "induction", name: asp === "supercharged" ? "Supercharging system" : "Turbocharging system", def: asp === "supercharged" ? "supercharger" : "turbo", system: "engine", parent: "engine", explode: [0, 0.2, 0], note: `Documented induction: ${asp.replace("-", " ")}. Unit sizes and routing are representative.` });
  if (asp === "supercharged") {
    add({ id: "supercharger", name: "Supercharger", def: "supercharger", system: "engine", parent: "induction", geom: { kind: "rbox", size: [len * 0.7, 0.1, 0.16], radius: 0.04 }, pos: [bayX, cy + e.r + e.l + 0.3, 0], mat: "alu", explode: [0, 0.4, 0] });
  } else {
    const n = asp === "quad-turbo" ? 4 : asp === "twin-turbo" ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const side = banks.length > 1 ? (i % 2 ? -1 : 1) : (i % 2 ? -1 : 1) * 0.6;
      const tx = bayX + (n > 2 ? (i < 2 ? 0.12 : -0.12) : 0) - (pos === "front" ? 0 : 0.05);
      const tz = n === 1 ? 0.28 : side * 0.3;
      add({ id: `turbo-${i}`, name: `Turbocharger ${n > 1 ? i + 1 : ""}`.trim(), def: "turbo", system: "engine", parent: "induction", geom: { kind: "torus", r: 0.055, tube: 0.03 }, pos: [tx - len / 2 - 0.05, cy + 0.05, tz], rot: [0, Math.PI / 2, 0], mat: "hot", explode: [-0.15, 0.1, Math.sign(tz) * 0.35] });
      add({ id: `turbo-${i}-wheel`, name: `Turbine & compressor wheels ${n > 1 ? i + 1 : ""}`.trim(), def: "turbo", system: "engine", parent: `turbo-${i}`, geom: { kind: "cyl", r: 0.04, h: 0.05, seg: 9 }, pos: [tx - len / 2 - 0.05, cy + 0.05, tz], rot: [Math.PI / 2, 0, 0], mat: "alu", anim: { type: "shaft", ratio: 6 }, explode: [0, 0.12, 0] });
      add({ id: `wastegate-${i}`, name: `Wastegate ${n > 1 ? i + 1 : ""}`.trim(), def: "wastegate", system: "engine", parent: `turbo-${i}`, geom: { kind: "cyl", r: 0.02, h: 0.05 }, pos: [tx - len / 2 - 0.05, cy - 0.04, tz], mat: "steel", explode: [0, -0.12, 0] });
    }
    const icX = pos === "front" ? frontX - 0.12 : bayX;
    const icY = pos === "front" ? floorY + 0.12 : cy + e.r + e.l + 0.3;
    for (let i = 0; i < (banks.length > 1 || n > 1 ? 2 : 1); i++) {
      const side = i ? -1 : 1;
      add({ id: `intercooler-${i}`, name: `Intercooler${banks.length > 1 || n > 1 ? ` (${side === 1 ? "left" : "right"})` : ""}`, def: "intercooler", system: "cooling", parent: "induction", geom: { kind: "box", size: pos === "front" ? [0.05, 0.18, W * 0.3] : [0.3, 0.05, 0.22] }, pos: [icX, icY, pos === "front" ? side * W * 0.17 : side * 0.17], mat: "alu", explode: [pos === "front" ? 0.4 : 0, 0.35, side * 0.2], note: "Air-to-air or air-to-water, and its position, are not sourced for this car." });
    }
    add({ id: "chargepipe", name: "Charge-air piping", def: "intercooler", system: "engine", parent: "induction", geom: { kind: "cyl", r: 0.025, h: Math.max(0.3, Math.abs(icX - bayX) + 0.2) }, pos: [(icX + bayX) / 2, cy + e.r + e.l + 0.18, 0.12], rot: [0, 0, Math.PI / 2], mat: "trim", explode: [0, 0.3, 0] });
  }
}

function buildRotary(add: Add, x: number, y: number) {
  add({ id: "engine", name: "Rotary (Wankel) engine", def: "engine", system: "engine", parent: "powertrain", explode: [0, 0.4, 0], note: "Two rotors drawn (most common arrangement). This engine's rotor count is not sourced." });
  add({ id: "eshaft", name: "Eccentric shaft", def: "crankshaft", system: "engine", parent: "engine", geom: { kind: "cyl", r: 0.02, h: 0.45 }, pos: [x, y, 0], rot: [0, 0, Math.PI / 2], mat: "steel", anim: { type: "crank" } });
  for (const i of [0, 1]) {
    const rx = x + (i - 0.5) * 0.16;
    add({ id: `rhousing-${i}`, name: `Rotor housing ${i + 1}`, def: "block", system: "engine", parent: "engine", geom: { kind: "cyl", r: 0.17, h: 0.09, seg: 48 }, pos: [rx, y, 0], rot: [0, 0, Math.PI / 2], mat: "ghost", explode: [(i - 0.5) * 0.6, 0, 0] });
    add({ id: `rotor-${i}`, name: `Rotor ${i + 1}`, def: "rotary_rotor", system: "engine", parent: `rhousing-${i}`, geom: { kind: "cyl", r: 0.13, h: 0.07, seg: 3 }, pos: [rx, y, 0], rot: [0, 0, Math.PI / 2], mat: "alu", anim: { type: "wankel", index: i }, explode: [0, 0.35, 0] });
  }
}

function buildElectric(add: Add, o: { L: number; W: number; fx: number; rx: number; floorY: number; wheelR: number; hybrid: boolean; cx: number; front: boolean; documentedFront: boolean }) {
  const { W, fx, rx, floorY, wheelR } = o;
  const axX = o.front ? fx : rx;
  add({ id: "edrive", name: o.front ? "Front electric axle (hybrid)" : o.hybrid ? "Hybrid electric drive" : "Electric drive unit", def: "motor", system: "ev", parent: "powertrain", explode: [0, 0.3, 0], note: o.documentedFront ? "The source documents electric drive at the front axle. One motor unit is drawn; the real motor count and packaging are simplified." : "Motor count and position are not yet sourced. One drive unit is shown." });
  add({ id: "motor", name: "Traction motor", def: "motor", system: "ev", parent: "edrive", explode: [0, 0.25, 0] });
  add({ id: "stator", name: "Stator & windings", def: "stator", system: "ev", parent: "motor", geom: { kind: "cyl", r: 0.13, h: 0.2, seg: 36 }, pos: [o.cx, wheelR, 0.22], rot: [Math.PI / 2, 0, 0], mat: "ghost" });
  add({ id: "windings", name: "Copper windings", def: "stator", system: "ev", parent: "stator", geom: { kind: "torus", r: 0.11, tube: 0.02 }, pos: [o.cx, wheelR, 0.13], mat: "copper", explode: [0, 0, 0.12] });
  add({ id: "rotor", name: "Rotor", def: "rotor", system: "ev", parent: "motor", geom: { kind: "cyl", r: 0.08, h: 0.19, seg: 8 }, pos: [o.cx, wheelR, 0.22], rot: [Math.PI / 2, 0, 0], mat: "steel", anim: { type: "rotor" }, explode: [0, 0, 0.35] });
  add({ id: "inverter", name: "Inverter", def: "inverter", system: "ev", parent: "edrive", geom: { kind: "box", size: [0.25, 0.08, 0.3] }, pos: [o.cx, wheelR + 0.2, 0.15], mat: "alu", explode: [0, 0.3, 0] });
  add({ id: "reduction", name: "Reduction gear & differential", def: "reduction", system: "ev", parent: "edrive", geom: { kind: "cyl", r: 0.1, h: 0.12, seg: 24 }, pos: [o.cx, wheelR, -0.08], rot: [Math.PI / 2, 0, 0], mat: "alu", anim: { type: "shaft", ratio: 0.11 }, explode: [0, 0, -0.25] });
  for (const side of [1, -1]) add({ id: `eaxle-${side}`, name: `${o.front ? "Front e-axle" : "Drive axle"} (${side === 1 ? "left" : "right"})`, def: "axle", system: "drivetrain", parent: "edrive", geom: { kind: "cyl", r: 0.02, h: W / 2 - 0.4 }, pos: [axX, wheelR, side * (W / 4 + 0.02)], rot: [Math.PI / 2, 0, 0], mat: "steel", anim: { type: "wheel" } });
  const packL = (fx - rx) * (o.hybrid ? 0.3 : 0.85), packW = W * 0.78;
  const packX = o.hybrid ? (o.front ? (fx + rx) / 2 - 0.1 : rx + 0.5) : (fx + rx) / 2;
  add({ id: "pack", name: o.hybrid ? "Hybrid battery" : "Traction battery pack", def: "pack", system: "ev", parent: "powertrain", geom: { kind: "box", size: [packL, 0.12, packW] }, pos: [packX, floorY - 0.0, 0], mat: "ghost", explode: [0, -0.6, 0], note: "Battery chemistry, capacity and module count are not yet sourced. The modules shown are representative." });
  const nx = o.hybrid ? 2 : 6, nz = 2;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const mx = packX - packL / 2 + (i + 0.5) * (packL / nx), mz = -packW / 2 + (j + 0.5) * (packW / nz);
      const mid = `module-${i}-${j}`;
      add({ id: mid, name: `Battery module ${i * nz + j + 1}`, def: "module", system: "ev", parent: "pack", geom: { kind: "box", size: [packL / nx - 0.03, 0.09, packW / nz - 0.04] }, pos: [mx, floorY, mz], mat: "cell", explode: [(i - (nx - 1) / 2) * 0.15, -0.1, (j - 0.5) * 0.3] });
      if (i === 0 && j === 0)
        for (let c = 0; c < 4; c++) add({ id: `cell-${c}`, name: `Cell ${c + 1} (module 1)`, def: "cell", system: "ev", parent: mid, geom: { kind: "cyl", r: 0.022, h: 0.08 }, pos: [mx - 0.06 + c * 0.04, floorY, mz], mat: "signal", explode: [0, -0.25 - c * 0.05, 0] });
    }
  add({ id: "charger", name: "On-board charger & DC-DC", def: "charger", system: "ev", parent: "powertrain", geom: { kind: "box", size: [0.25, 0.08, 0.2] }, pos: [rx + 0.55, wheelR + 0.25, -0.2], mat: "alu", explode: [0, 0.3, -0.2] });
}

export function labelOf(e: EngineGeo) {
  const n = e.cylinders;
  return e.layout === "inline" ? `Inline-${n}` : e.layout === "flat" ? `Flat-${n}` : e.layout === "v" ? `V${n}` : e.layout === "w" ? `W${n}` : e.layout === "single" ? "Single-cylinder" : "Piston";
}

function roofY0(H: number, beltY: number) { return Math.max(H - 0.03, beltY + 0.3); }
