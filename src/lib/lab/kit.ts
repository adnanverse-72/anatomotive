// Parametric building blocks for vehicle rigs. These are drawing tools, not shared vehicles: every
// car's file in ./vehicles composes its own rig from them with its own documented architecture
// (engine type and position, motor count, gearbox position, suspension type, cooling layout, aero).
import type { Assembly, Basis, BodySpec, Flow, LabPart, Mat, Prim, Rig, System, Vec3 } from "./types";

export const v = {
  add: (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s],
  len: (a: Vec3) => Math.hypot(a[0], a[1], a[2]),
  norm: (a: Vec3): Vec3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mid: (a: Vec3, b: Vec3): Vec3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
};
export const r3 = (n: number) => Math.round(n * 1000) / 1000;
export const deg = (d: number) => (d * Math.PI) / 180;

export class RigBuilder {
  parts: LabPart[] = [];
  assemblies: Assembly[] = [];
  flows: Flow[] = [];
  body?: BodySpec;
  private ids = new Set<string>();
  asm(id: string, name: string, system: System, parent?: string) {
    if (!this.assemblies.some((a) => a.id === id)) this.assemblies.push({ id, name, system, parent });
    return id;
  }
  add(p: LabPart) {
    if (this.ids.has(p.id)) throw new Error(`duplicate part id ${p.id}`);
    this.ids.add(p.id);
    this.parts.push(p);
    return p;
  }
  flow(f: Flow) { this.flows.push(f); }
  done(id: Rig["id"], camera: Rig["camera"], paint: string, kin?: Rig["kin"]): Rig {
    return { id, parts: this.parts, assemblies: this.assemblies, flows: this.flows, camera, paint, kin, body: this.body };
  }
}

/** A rod between two points (tube primitive in the part's local frame). */
export function rodBetween(a: Vec3, b: Vec3, r: number): { pos: Vec3; prim: Prim } {
  return { pos: a, prim: { t: "tube", path: [[0, 0, 0], v.sub(b, a)], r } };
}
export function tubePath(pts: Vec3[], r: number): { pos: Vec3; prim: Prim } {
  const o = pts[0];
  return { pos: o, prim: { t: "tube", path: pts.map((p) => v.sub(p, o)), r } };
}

// ───────────────────────── Body ─────────────────────────

export interface BodyPanel {
  id: string; name: string; from: number; to: number; ex: Vec3; half?: "l" | "r"; kind?: string; note?: string;
}

/** The body is one continuous surface (rig.body) split into separately selectable panels and the glasshouse. */
export function bodyShell(b: RigBuilder, o: { body: BodySpec; panels: BodyPanel[]; basis?: Basis; note: string; glassEx?: Vec3 }) {
  b.asm("body", "Body", "body");
  b.body = o.body;
  for (const p of o.panels) {
    b.add({ id: p.id, name: p.name, kind: p.kind ?? "body-panel", system: "body", group: "body", prim: { t: "panel", from: p.from, to: p.to, half: p.half }, pos: [0, 0, 0], mat: "paint", ex: p.ex, stage: 1, basis: o.basis ?? "approximate", note: p.note ?? o.note });
  }
  const xs = o.body.st.map((s) => s.x);
  b.add({ id: "glasshouse", name: "Glasshouse (windscreen, side and rear glass)", kind: "glass", system: "body", group: "body", prim: { t: "panel", from: Math.min(...xs) - 1, to: Math.max(...xs) + 1, glass: true }, pos: [0, 0, 0], mat: "glass", ex: o.glassEx ?? [0, 1.1, 0], stage: 1, basis: o.basis ?? "approximate", note: "Glazing follows the body silhouette, drawn from reference proportions." });
}

// ───────────────────────── Chassis ─────────────────────────

export interface Tub { x0: number; x1: number; w: number; floorY: number; sillH: number; mat?: Mat; name: string; note: string; basis: Basis; kind?: string }

export function tub(b: RigBuilder, t: Tub) {
  b.asm("structure", "Structure", "structure");
  const L = t.x1 - t.x0, cx = (t.x0 + t.x1) / 2, m = t.mat ?? "carbon";
  const common = { system: "structure" as const, group: "structure", mat: m, basis: t.basis, note: t.note, stage: 8 };
  b.add({ id: "tub-floor", name: `${t.name}: floor`, kind: t.kind ?? "monocoque", prim: { t: "box", s: [L, 0.03, t.w], bevel: 0.01 }, pos: [cx, t.floorY, 0], ex: [0, -0.55, 0], ...common });
  for (const s of [1, -1]) {
    b.add({ id: `tub-sill-${s > 0 ? "l" : "r"}`, name: `${t.name}: ${s > 0 ? "left" : "right"} sill`, kind: t.kind ?? "monocoque", prim: { t: "box", s: [L, t.sillH, 0.16], bevel: 0.03 }, pos: [cx, t.floorY + t.sillH / 2, s * (t.w / 2 - 0.08)], ex: [0, -0.55, s * 0.35], ...common });
  }
  b.add({ id: "tub-bulkhead-f", name: `${t.name}: front bulkhead`, kind: t.kind ?? "monocoque", prim: { t: "box", s: [0.05, t.sillH * 1.6, t.w - 0.1], bevel: 0.01 }, pos: [t.x1, t.floorY + t.sillH * 0.8, 0], ex: [0.25, -0.55, 0], ...common });
  b.add({ id: "tub-bulkhead-r", name: `${t.name}: rear bulkhead (firewall)`, kind: "firewall", prim: { t: "box", s: [0.05, t.sillH * 2.2, t.w - 0.1], bevel: 0.01 }, pos: [t.x0, t.floorY + t.sillH * 1.1, 0], ex: [-0.25, -0.55, 0], ...common });
  b.add({ id: "tub-tunnel", name: `${t.name}: central tunnel`, kind: t.kind ?? "monocoque", prim: { t: "box", s: [L * 0.8, 0.2, 0.22], bevel: 0.02 }, pos: [cx, t.floorY + 0.1, 0], ex: [0, -0.55, 0], ...common });
}

export function subframe(b: RigBuilder, id: string, name: string, x0: number, x1: number, y: number, w: number, mat: Mat, basis: Basis, note: string, kind = "subframe") {
  const pts: [number, number][] = [[x0, -w / 2], [x1, -w / 2], [x1, w / 2], [x0, w / 2]];
  const items: { p: Prim; o: Vec3; d?: Vec3 }[] = [];
  for (let i = 0; i < 4; i++) {
    const a = pts[i], c = pts[(i + 1) % 4];
    items.push({ p: { t: "tube", path: [[a[0], 0, a[1]], [c[0], 0, c[1]]], r: 0.022 }, o: [0, 0, 0] });
  }
  items.push({ p: { t: "tube", path: [[x0, 0, -w / 2], [x1, 0, w / 2]], r: 0.016 }, o: [0, 0, 0] });
  items.push({ p: { t: "tube", path: [[x0, 0, w / 2], [x1, 0, -w / 2]], r: 0.016 }, o: [0, 0, 0] });
  b.add({ id, name, kind, system: "structure", group: "structure", prim: { t: "group", items }, pos: [0, y, 0], mat, ex: [x0 > 0 ? 0.45 : -0.45, -0.4, 0], stage: 8, basis, note });
}

// ───────────────────────── Corners ─────────────────────────

export interface CornerSpec {
  axle: "f" | "r"; x: number; track: number; r: number; w: number; rim: number; spokes: number;
  disc: number; discMat: Mat; caliperName: string;
  susp: "double-wishbone" | "multi-link"; suspNote: string; suspBasis: Basis;
  brakeNote: string; brakeBasis: Basis; tyreNote: string; steer?: boolean;
}

export function corner(b: RigBuilder, c: CornerSpec, side: "l" | "r") {
  const s = side === "l" ? 1 : -1;
  const tag = `${c.axle}${side}`;
  const label = `${c.axle === "f" ? "front" : "rear"} ${side === "l" ? "left" : "right"}`;
  const zw = s * (c.track / 2);
  const y = c.r;
  b.asm("wheels", "Wheels and tyres", "wheels");
  b.asm("brakes", "Brakes", "brakes");
  b.asm("suspension", "Suspension", "suspension");
  b.add({ id: `wheel-${tag}`, name: `Wheel and tyre, ${label}`, kind: "wheel", system: "wheels", group: "wheels", prim: { t: "wheel", r: c.r, w: c.w, rim: c.rim, spokes: c.spokes }, pos: [c.x, y, zw], dir: [0, 0, s], mat: "rubber", ex: [0, 0, s * 0.95], stage: 2, anim: { k: "wheel" }, basis: "approximate", note: c.tyreNote });
  const zd = zw - s * (c.w * 0.22);
  b.add({ id: `disc-${tag}`, name: `Brake disc, ${label}`, kind: "brake-disc", system: "brakes", group: "brakes", prim: { t: "disc", r: c.disc, h: 0.036, inner: c.disc * 0.5, vents: 1 }, pos: [c.x, y, zd], dir: [0, 0, s], mat: c.discMat, ex: [0, 0, s * 0.62], stage: 4, anim: { k: "wheel" }, basis: c.brakeBasis, note: c.brakeNote });
  const ca = deg(c.axle === "f" ? 150 : 30);
  b.add({ id: `caliper-${tag}`, name: `${c.caliperName}, ${label}`, kind: "caliper", system: "brakes", group: "brakes", prim: { t: "box", s: [0.075, 0.2, 0.095], bevel: 0.02 }, pos: [c.x + Math.cos(ca) * c.disc * 0.82, y + Math.sin(ca) * c.disc * 0.82, zd], dir: [-Math.sin(ca), Math.cos(ca), 0], mat: "caliper", ex: [0, 0.12, s * 0.72], stage: 4, basis: c.brakeBasis, note: c.brakeNote });
  const zu = zw - s * (c.w * 0.5 + 0.04);
  b.add({ id: `upright-${tag}`, name: `Upright (hub carrier), ${label}`, kind: "upright", system: "suspension", group: "suspension", prim: { t: "group", items: [{ p: { t: "box", s: [0.07, 0.34, 0.06], bevel: 0.015 }, o: [0, 0, 0] }, { p: { t: "cyl", r: 0.065, h: 0.07 }, o: [0, 0, s * 0.03], d: [0, 0, 1] }] }, pos: [c.x, y, zu], mat: "alu", ex: [0, 0.05, s * 0.42], stage: 3, basis: c.suspBasis, note: c.suspNote });
  const zi = s * (c.track / 2 - 0.62);
  const arm = (id: string, name: string, yy: number, width: number) => {
    const outer: Vec3 = [c.x, yy, zu];
    const fa: Vec3 = [c.x + width, yy + 0.01, zi], ra: Vec3 = [c.x - width, yy + 0.01, zi];
    b.add({ id, name, kind: "wishbone", system: "suspension", group: "suspension", prim: { t: "group", items: [{ p: { t: "tube", path: [[0, 0, 0], v.sub(fa, outer)], r: 0.016 }, o: [0, 0, 0] }, { p: { t: "tube", path: [[0, 0, 0], v.sub(ra, outer)], r: 0.016 }, o: [0, 0, 0] }, { p: { t: "sphere", r: 0.026 }, o: [0, 0, 0] }] }, pos: outer, mat: "alu", ex: [0, 0.05, s * 0.36], stage: 3, basis: c.suspBasis, note: c.suspNote });
  };
  if (c.susp === "double-wishbone") {
    arm(`wishbone-lower-${tag}`, `Lower wishbone, ${label}`, y - 0.14, 0.2);
    arm(`wishbone-upper-${tag}`, `Upper wishbone, ${label}`, y + 0.15, 0.14);
  } else {
    arm(`link-lower-${tag}`, `Lower control arm (multi-link), ${label}`, y - 0.14, 0.22);
    const links: [string, number, number][] = [["upper-a", y + 0.15, 0.1], ["upper-b", y + 0.12, -0.12], ["toe", y - 0.02, -0.2]];
    for (const [nm, yy, dx] of links) {
      const outer: Vec3 = [c.x + dx * 0.3, yy, zu];
      const inner: Vec3 = [c.x + dx, yy, zi];
      b.add({ id: `link-${nm}-${tag}`, name: `${nm === "toe" ? "Toe link" : "Upper link"} (multi-link), ${label}`, kind: "multi-link", system: "suspension", group: "suspension", ...rodBetween(outer, inner, 0.013), mat: "steel", ex: [0, 0.05, s * 0.36], stage: 3, basis: c.suspBasis, note: c.suspNote });
    }
  }
  const dl: Vec3 = [c.x - 0.03, y - 0.1, zu - s * 0.12];
  const du: Vec3 = [c.x - 0.07, y + 0.36, s * (c.track / 2 - 0.5)];
  const dd = v.norm(v.sub(du, dl)), dlen = v.len(v.sub(du, dl));
  b.add({ id: `damper-${tag}`, name: `Spring and damper unit, ${label}`, kind: "damper", system: "suspension", group: "suspension", prim: { t: "group", items: [{ p: { t: "cyl", r: 0.024, h: dlen * 0.85 }, o: [0, dlen * 0.45, 0] }, { p: { t: "coil", r: 0.045, h: dlen * 0.55, turns: 6, wire: 0.008 }, o: [0, dlen * 0.5, 0], m: "steel" }] }, pos: dl, dir: dd, mat: "black", ex: [0, 0.3, s * 0.3], stage: 3, basis: c.suspBasis, note: c.suspNote });
}

// ───────────────────────── Engine (vehicle view) ─────────────────────────

export interface EngineBlockSpec {
  cx: number; crankY: number; len: number; banks: number[]; // bank angles from vertical, degrees
  deck: number; headH: number; headW: number; blockW: number; name: string; note: string; basis: Basis;
  plenum?: { name: string; s: Vec3; y: number; note: string };
}

/** Engine as an assembly of major units for the whole-vehicle view (internals live in the engine rig). */
export function engineUnits(b: RigBuilder, e: EngineBlockSpec) {
  b.asm("powertrain", "Powertrain", "engine");
  b.asm("engine", e.name, "engine", "powertrain");
  const common = { system: "engine" as const, group: "engine", stage: 5, basis: e.basis, note: e.note };
  b.add({ id: "eng-block", name: "Cylinder block and crankcase", kind: "block", prim: { t: "box", s: [e.len, e.deck * 1.1, e.blockW], bevel: 0.03 }, pos: [e.cx, e.crankY, 0], mat: "alu", ex: [0, 0.75, 0], ...common });
  e.banks.forEach((a, i) => {
    const ax: Vec3 = [0, Math.cos(deg(a)), Math.sin(deg(a))];
    const p = v.add([e.cx, e.crankY, 0], v.mul(ax, e.deck));
    b.add({ id: `eng-head-${i}`, name: `Cylinder head, bank ${i + 1}`, kind: "head", prim: { t: "box", s: [e.len * 0.98, e.headH, e.headW], bevel: 0.025 }, pos: p, dir: ax, mat: "alu", ex: v.add([0, 0.75, 0], v.mul(ax, 0.22)), ...common });
    b.add({ id: `eng-camcover-${i}`, name: `Cam cover, bank ${i + 1}`, kind: "cam-cover", prim: { t: "box", s: [e.len * 0.94, 0.05, e.headW * 0.86], bevel: 0.02 }, pos: v.add(p, v.mul(ax, e.headH / 2 + 0.03)), dir: ax, mat: "black", ex: v.add([0, 0.75, 0], v.mul(ax, 0.38)), ...common });
  });
  if (e.plenum) {
    b.add({ id: "eng-plenum", name: e.plenum.name, kind: "plenum", system: "intake", group: "engine", prim: { t: "box", s: e.plenum.s, bevel: 0.04 }, pos: [e.cx, e.plenum.y, 0], mat: "carbon", ex: [0, 1.25, 0], stage: 5, basis: "approximate", note: e.plenum.note });
  }
}

export function gearbox(b: RigBuilder, o: { id?: string; name: string; kind: string; pos: Vec3; s: Vec3; transverse?: boolean; note: string; basis: Basis; ex: Vec3 }) {
  b.asm("transmission", "Transmission and driveline", "transmission", "powertrain");
  b.add({ id: o.id ?? "gearbox", name: o.name, kind: o.kind, system: "transmission", group: "transmission", prim: { t: "box", s: o.s, bevel: 0.04 }, pos: o.pos, mat: "magnesium", ex: o.ex, stage: 5, basis: o.basis, note: o.note });
}

export function halfshafts(b: RigBuilder, axle: "f" | "r", x: number, y: number, inner: number, outer: number, note: string, basis: Basis) {
  b.asm("transmission", "Transmission and driveline", "transmission", "powertrain");
  for (const s of [1, -1]) {
    b.add({ id: `halfshaft-${axle}${s > 0 ? "l" : "r"}`, name: `Drive shaft, ${axle === "f" ? "front" : "rear"} ${s > 0 ? "left" : "right"}`, kind: "halfshaft", system: "transmission", group: "transmission", ...rodBetween([x, y, s * inner], [x, y, s * outer], 0.022), mat: "steel", ex: [0, -0.15, s * 0.5], stage: 5, anim: { k: "wheel" }, basis, note });
  }
}

export function motor(b: RigBuilder, o: { id: string; name: string; pos: Vec3; r: number; h: number; dir: Vec3; note: string; basis: Basis; ex: Vec3; group?: string; system?: System; kind?: string }) {
  b.asm(o.group ?? "hybrid", o.group === "electric" ? "Electric drive" : "Hybrid system", o.system ?? "hybrid", "powertrain");
  b.add({ id: o.id, name: o.name, kind: o.kind ?? "e-motor", system: o.system ?? "hybrid", group: o.group ?? "hybrid", prim: { t: "group", items: [{ p: { t: "cyl", r: o.r, h: o.h, seg: 40 }, o: [0, 0, 0] }, { p: { t: "cyl", r: o.r * 1.04, h: o.h * 0.12 }, o: [0, o.h * 0.44, 0], m: "copper" }, { p: { t: "cyl", r: o.r * 1.04, h: o.h * 0.12 }, o: [0, -o.h * 0.44, 0], m: "copper" }] }, pos: o.pos, dir: o.dir, mat: "alu", ex: o.ex, stage: 5, basis: o.basis, note: o.note });
}

export function battery(b: RigBuilder, o: { id?: string; name: string; pos: Vec3; s: Vec3; note: string; basis: Basis; ex: Vec3; group?: string; system?: System; plates?: { o: Vec3; s: Vec3 }[] }) {
  b.asm(o.group ?? "hybrid", o.group === "electric" ? "Electric drive" : "Hybrid system", o.system ?? "hybrid", "powertrain");
  const prim: Prim = o.plates ? { t: "group", items: o.plates.map((p) => ({ p: { t: "box", s: p.s, bevel: 0.015 } as Prim, o: p.o })) } : { t: "box", s: o.s, bevel: 0.02 };
  b.add({ id: o.id ?? "hv-battery", name: o.name, kind: "hv-battery", system: o.system ?? "hybrid", group: o.group ?? "hybrid", prim, pos: o.pos, mat: "cell", ex: o.ex, stage: 5, basis: o.basis, note: o.note });
}

export function radiator(b: RigBuilder, o: { id: string; name: string; kind?: string; pos: Vec3; s: Vec3; dir: Vec3; note: string; basis: Basis; ex: Vec3 }) {
  b.asm("cooling", "Cooling", "cooling");
  b.add({ id: o.id, name: o.name, kind: o.kind ?? "radiator", system: "cooling", group: "cooling", prim: { t: "fins", s: o.s, n: 18 }, pos: o.pos, dir: o.dir, mat: "core", ex: o.ex, stage: 6, basis: o.basis, note: o.note });
}

export function exhaustLine(b: RigBuilder, o: { id: string; name: string; kind?: string; pts: Vec3[]; r: number; note: string; basis: Basis; mat?: Mat; ex?: Vec3 }) {
  b.asm("exhaust", "Exhaust", "exhaust");
  b.add({ id: o.id, name: o.name, kind: o.kind ?? "exhaust-pipe", system: "exhaust", group: "exhaust", ...tubePath(o.pts, o.r), mat: o.mat ?? "titanium", ex: o.ex ?? [-0.6, -0.35, 0], stage: 7, basis: o.basis, note: o.note });
}

export function silencer(b: RigBuilder, o: { id: string; name: string; pos: Vec3; s: Vec3; note: string; basis: Basis; kind?: string }) {
  b.asm("exhaust", "Exhaust", "exhaust");
  b.add({ id: o.id, name: o.name, kind: o.kind ?? "silencer", system: "exhaust", group: "exhaust", prim: { t: "box", s: o.s, bevel: 0.05 }, pos: o.pos, mat: "inconel", ex: [-0.75, -0.3, 0], stage: 7, basis: o.basis, note: o.note });
}

export function wing(b: RigBuilder, o: { id: string; name: string; kind?: string; x: number; y: number; chord: number; span: number; h?: number; tilt?: number; note: string; basis: Basis; mat?: Mat; ex?: Vec3; struts?: { z: number; y0: number }[]; endplates?: number }) {
  b.asm("aero", "Aerodynamics", "aero");
  const c = o.chord, sp = o.span;
  const items: { p: Prim; o: Vec3; d?: Vec3 }[] = [{ p: { t: "plate", pts: [[c / 2, -sp / 2], [c / 2, sp / 2], [-c / 2, sp / 2], [-c / 2, -sp / 2]], h: o.h ?? 0.03 }, o: [0, 0, 0] }];
  if (o.endplates) for (const e of [1, -1]) items.push({ p: { t: "box", s: [c * 1.1, o.endplates, 0.012] }, o: [0, -o.endplates * 0.3, e * sp / 2] });
  for (const st of o.struts ?? []) items.push({ p: { t: "tube", path: [[0, 0, 0], [-0.05, st.y0 - o.y, 0]], r: 0.014 }, o: [0, 0, st.z] });
  b.add({ id: o.id, name: o.name, kind: o.kind ?? "rear-wing", system: "aero", group: "aero", prim: { t: "group", items }, pos: [o.x, o.y, 0], dir: o.tilt ? [Math.sin(deg(o.tilt)), Math.cos(deg(o.tilt)), 0] : undefined, mat: o.mat ?? "carbon", ex: o.ex ?? [-0.3, 0.9, 0], stage: 1, basis: o.basis, note: o.note });
}

export function floorPiece(b: RigBuilder, o: { id: string; name: string; kind: string; pts: [number, number][]; y: number; note: string; basis: Basis; ex: Vec3; h?: number }) {
  b.asm("aero", "Aerodynamics", "aero");
  b.add({ id: o.id, name: o.name, kind: o.kind, system: "aero", group: "aero", prim: { t: "plate", pts: o.pts, h: o.h ?? 0.02 }, pos: [0, o.y, 0], mat: "carbon", ex: o.ex, stage: 1, basis: o.basis, note: o.note });
}

export function lamp(b: RigBuilder, id: string, name: string, pos: Vec3, s: Vec3, ex: Vec3, note: string, mat: Mat = "light") {
  b.add({ id, name, kind: id.startsWith("tail") ? "tail-lamp" : "headlamp", system: "body", group: "body", prim: { t: "box", s, bevel: Math.min(...s) * 0.35 }, pos, mat, ex, stage: 1, basis: "approximate", note });
}
