// Engine internals for the engine-exploration rig: crankshaft, rods, pistons, liners, valves,
// camshafts, plugs and injectors, laid out from an engine's documented geometry (bank arrangement,
// cylinder count, bore and stroke) and animated from one crank angle.
import { RigBuilder, deg, r3, v, rodBetween } from "./kit";
import type { Basis, Cylinder, EngineKinematics, Mat, Vec3 } from "./types";

export interface EngineCore {
  n: number;
  /** Bank (row) angles from vertical, degrees. +ve tilts toward +z (car's left). */
  banks: number[];
  /** x offset of each bank's first cylinder (bank stagger / VR row stagger), metres. */
  bankX: number[];
  /** Map cylinder number (1-based) → [bank, slot]. */
  slotOf: (cyl: number) => [number, number];
  boreMm: number; strokeMm: number; rodMm: number; pitch: number;
  firing: number[]; firingBasis: Basis; firingNote: string;
  rodNote: string;
  intakeSide: (bank: number) => 1 | -1; // which side of the bank's head carries the intake valves
  injection: "direct" | "port" | "dual";
  redline: number; idle: number;
  notes: Record<string, string>; // per-kind notes for this engine (piston, rod, crankshaft, valve-in, …)
  bases?: Record<string, Basis>;
  crankName?: string;
}

export interface CorePorts { intake: Vec3[]; exhaust: Vec3[]; deck: number; headTop: (bank: number) => number; axes: Vec3[]; across: Vec3[] }

export function engineCore(b: RigBuilder, e: EngineCore): { kin: EngineKinematics; ports: CorePorts } {
  const r = e.strokeMm / 2000, l = e.rodMm / 1000, bore = e.boreMm / 1000;
  const comp = 0.032; // piston compression height (representative)
  const deck = l + r + comp + 0.002;
  const axes = e.banks.map((a) => [0, Math.cos(deg(a)), Math.sin(deg(a))] as Vec3);
  const across = axes.map((ax) => [0, -ax[2], ax[1]] as Vec3);
  const cyls: Cylinder[] = [];
  for (let i = 1; i <= e.n; i++) {
    const [bank, slot] = e.slotOf(i);
    const ax = axes[bank];
    const fireAt = (e.firing.indexOf(i) * 720) / e.n;
    const beta = Math.atan2(ax[2], ax[1]);
    cyls.push({ index: i, bank, axis: ax, x: r3(e.bankX[bank] - slot * e.pitch), pinAngle: beta - deg(fireAt), fireAt });
  }
  const note = (k: string, fb: string) => e.notes[k] ?? fb;
  const basis = (k: string, fb: Basis): Basis => e.bases?.[k] ?? fb;
  b.asm("rotating", "Rotating assembly", "rotating");
  b.asm("block", "Block and heads", "engine");
  b.asm("valvetrain", "Valvetrain", "valvetrain");
  b.asm("ignition", "Fuel and ignition", "fuel");

  // Crankshaft: main journals along x, a crank pin per cylinder at its phase, webs between them.
  const xs = cyls.map((c) => c.x);
  const x0 = Math.min(...xs) - e.pitch * 0.6, x1 = Math.max(...xs) + e.pitch * 0.6;
  const items: { p: import("./types").Prim; o: Vec3; d?: Vec3 }[] = [{ p: { t: "cyl", r: 0.026, h: x1 - x0 }, o: [(x0 + x1) / 2, 0, 0], d: [1, 0, 0] }];
  for (const c of cyls) {
    const pin: Vec3 = [c.x, r * Math.cos(c.pinAngle), r * Math.sin(c.pinAngle)];
    items.push({ p: { t: "cyl", r: 0.022, h: 0.024 }, o: pin, d: [1, 0, 0] });
    items.push({ p: { t: "tube", path: [[0, 0, 0], [0, pin[1] * 1.25, pin[2] * 1.25]], r: 0.03 }, o: [c.x + 0.016, 0, 0] });
    items.push({ p: { t: "tube", path: [[0, 0, 0], [0, -pin[1] * 0.9, -pin[2] * 0.9]], r: 0.038 }, o: [c.x + 0.016, 0, 0] });
  }
  b.add({ id: "crankshaft", name: e.crankName ?? "Crankshaft", kind: "crankshaft", system: "rotating", group: "rotating", prim: { t: "group", items }, pos: [0, 0, 0], mat: "steel", ex: [0, -0.55, 0], stage: 6, anim: { k: "crank" }, basis: basis("crankshaft", "approximate"), note: note("crankshaft", "") });

  const intake: Vec3[] = [], exhaust: Vec3[] = [];
  for (const c of cyls) {
    const ax = c.axis, ac = across[c.bank], is = e.intakeSide(c.bank);
    const base: Vec3 = [c.x, 0, 0];
    const at = (d: number, side = 0, dx = 0): Vec3 => v.add(v.add(v.add(base, v.mul(ax, d)), v.mul(ac, side)), [dx, 0, 0]);
    // Piston and rod: posed each frame from the crank angle; the stored pose is TDC.
    b.add({ id: `piston-${c.index}`, name: `Piston, cylinder ${c.index}`, kind: "piston", system: "rotating", group: "rotating", prim: { t: "group", items: [{ p: { t: "cyl", r: bore / 2 - 0.0015, h: 0.05 }, o: [0, 0.012, 0] }, { p: { t: "cyl", r: 0.011, h: bore * 0.7 }, o: [0, 0, 0], d: [1, 0, 0] }] }, pos: at(l + r), dir: ax, mat: "alu", ex: v.mul(ax, 0.42), stage: 5, anim: { k: "piston", cyl: c.index }, basis: basis("piston", "approximate"), note: note("piston", "") });
    b.add({ id: `rod-${c.index}`, name: `Connecting rod, cylinder ${c.index}`, kind: "conrod", system: "rotating", group: "rotating", prim: { t: "group", items: [{ p: { t: "tube", path: [[0, 0, 0], [0, l, 0]], r: 0.009 }, o: [0, 0, 0] }, { p: { t: "cyl", r: 0.03, h: 0.022 }, o: [0, 0, 0], d: [1, 0, 0] }, { p: { t: "cyl", r: 0.016, h: 0.022 }, o: [0, l, 0], d: [1, 0, 0] }] }, pos: at(r), dir: ax, mat: "titanium", ex: v.mul(ax, 0.3), stage: 5, anim: { k: "rod", cyl: c.index }, basis: basis("conrod", "approximate"), note: note("conrod", e.rodNote) });
    b.add({ id: `liner-${c.index}`, name: `Cylinder bore, cylinder ${c.index}`, kind: "cylinder", system: "engine", group: "block", prim: { t: "cyl", r: bore / 2 + 0.004, h: 0.12, hollow: bore / 2 }, pos: at(deck - 0.06), dir: ax, mat: "steel", ex: [0, 0, 0], stage: 8, basis: "documented", note: note("cylinder", "") });
    // Valves: two intake and two exhaust per cylinder.
    for (const which of ["in", "ex"] as const) {
      const side = (which === "in" ? is : -is) * bore * 0.24;
      for (const k of [0, 1]) {
        const dx = (k ? 1 : -1) * bore * 0.21;
        const head = at(deck + 0.006, side, dx);
        b.add({ id: `valve-${which}-${c.index}-${k}`, name: `${which === "in" ? "Intake" : "Exhaust"} valve ${k + 1}, cylinder ${c.index}`, kind: which === "in" ? "valve-in" : "valve-ex", system: "valvetrain", group: "valvetrain", prim: { t: "group", items: [{ p: { t: "cyl", r: which === "in" ? bore * 0.17 : bore * 0.145, r2: 0.004, h: 0.012 }, o: [0, 0.006, 0] }, { p: { t: "cyl", r: 0.0035, h: 0.1 }, o: [0, 0.06, 0] }] }, pos: head, dir: ax, mat: which === "in" ? "steel" : "inconel", ex: v.mul(ax, 0.62), stage: 3, anim: { k: "valve", cyl: c.index, which }, basis: basis(which === "in" ? "valve-in" : "valve-ex", "approximate"), note: note(which === "in" ? "valve-in" : "valve-ex", "") });
      }
    }
    b.add({ id: `plug-${c.index}`, name: `Spark plug, cylinder ${c.index}`, kind: "spark-plug", system: "fuel", group: "ignition", prim: { t: "group", items: [{ p: { t: "cyl", r: 0.006, h: 0.09 }, o: [0, 0.045, 0] }, { p: { t: "cyl", r: 0.011, h: 0.03 }, o: [0, 0.08, 0], m: "ceramic" }] }, pos: at(deck + 0.004), dir: ax, mat: "steel", ex: v.mul(ax, 0.85), stage: 2, anim: { k: "spark", cyl: c.index }, basis: "documented", note: note("spark-plug", "") });
    if (e.injection !== "port") {
      const ij = at(deck + 0.012, is * bore * 0.46);
      b.add({ id: `injector-${c.index}`, name: `Direct injector, cylinder ${c.index}`, kind: "injector-di", system: "fuel", group: "ignition", prim: { t: "cyl", r: 0.006, h: 0.08 }, pos: ij, dir: v.norm(v.add(ax, v.mul(ac, is * 0.5))), mat: "steel", ex: v.add(v.mul(ax, 0.6), v.mul(ac, is * 0.2)), stage: 2, basis: basis("injector-di", "approximate"), note: note("injector-di", "") });
    }
    intake.push(at(deck + 0.06, is * (bore * 0.62 + 0.03)));
    exhaust.push(at(deck + 0.035, -is * (bore * 0.62 + 0.03)));
  }

  // Block, heads and camshafts per bank.
  e.banks.forEach((_, bk) => {
    const bc = cyls.filter((c) => c.bank === bk);
    const bx = bc.map((c) => c.x);
    const cx = (Math.min(...bx) + Math.max(...bx)) / 2, len = Math.max(...bx) - Math.min(...bx) + bore + 0.04;
    const ax = axes[bk], ac = across[bk], is = e.intakeSide(bk);
    const base: Vec3 = [cx, 0, 0];
    b.add({ id: `bank-${bk}`, name: `Cylinder bank ${bk + 1} (block casting)`, kind: "block", system: "engine", group: "block", prim: { t: "box", s: [len, deck - 0.05, bore + 0.035], bevel: 0.01 }, pos: v.add(base, v.mul(ax, (deck + 0.05) / 2)), dir: ax, mat: "alu", stage: 8, basis: basis("block", "approximate"), note: note("block", "") });
    const hp = v.add(base, v.mul(ax, deck + 0.055));
    b.add({ id: `head-${bk}`, name: `Cylinder head, bank ${bk + 1}`, kind: "head", system: "engine", group: "block", prim: { t: "box", s: [len, 0.1, bore * 1.55], bevel: 0.01 }, pos: hp, dir: ax, mat: "alu", ex: v.mul(ax, 0.5), stage: 2, basis: basis("head", "approximate"), note: note("head", "") });
    for (const which of ["in", "ex"] as const) {
      const side = (which === "in" ? is : -is) * bore * 0.24;
      const cp = v.add(v.add(base, v.mul(ax, deck + 0.13)), v.mul(ac, side));
      const lobes = bc.flatMap((c) => [-1, 1].map((k) => ({ p: { t: "box" as const, s: [0.014, 0.03, 0.042] as Vec3, bevel: 0.006 }, o: [c.x - cx + k * bore * 0.21, 0.008, 0] as Vec3 })));
      b.add({ id: `cam-${which}-${bk}`, name: `${which === "in" ? "Intake" : "Exhaust"} camshaft, bank ${bk + 1}`, kind: which === "in" ? "camshaft-in" : "camshaft-ex", system: "valvetrain", group: "valvetrain", prim: { t: "group", items: [{ p: { t: "cyl", r: 0.012, h: len }, o: [0, 0, 0], d: [1, 0, 0] }, ...lobes] }, pos: cp, mat: "steel", ex: v.mul(ax, 0.75), stage: 1, anim: { k: "cam", ratio: 0.5 }, basis: basis("camshaft", "approximate"), note: note(which === "in" ? "camshaft-in" : "camshaft-ex", note("camshaft", "")) });
    }
    b.add({ id: `camcover-${bk}`, name: `Cam cover, bank ${bk + 1}`, kind: "cam-cover", system: "engine", group: "block", prim: { t: "box", s: [len, 0.045, bore * 1.45], bevel: 0.015 }, pos: v.add(base, v.mul(ax, deck + 0.175)), dir: ax, mat: "black", ex: v.mul(ax, 1.0), stage: 1, basis: "approximate", note: note("cam-cover", "") });
  });
  // Crankcase below the banks.
  b.add({ id: "crankcase", name: "Crankcase", kind: "crankcase", system: "engine", group: "block", prim: { t: "box", s: [x1 - x0 + 0.04, 0.16, 0.3], bevel: 0.02 }, pos: [(x0 + x1) / 2, -0.02, 0], mat: "alu", stage: 8, basis: "conceptual", note: note("crankcase", "") });
  // Timing drive at the front of the engine.
  b.add({ id: "timing-drive", name: "Camshaft drive", kind: "timing-drive", system: "valvetrain", group: "valvetrain", prim: { t: "box", s: [0.03, deck * 0.9, 0.3], bevel: 0.012 }, pos: [x1 + 0.03, deck * 0.5, 0], mat: "black", ex: [0.45, 0, 0], stage: 1, basis: "conceptual", note: note("timing-drive", "") });

  const kin: EngineKinematics = { r, l, bore, cylinders: cyls, firingOrder: e.firing, crankY: 0, redline: e.redline, idle: e.idle, notes: [e.firingNote, e.rodNote, "Valve timing is a representative textbook profile, not this engine's cam timing."] };
  return { kin, ports: { intake, exhaust, deck, headTop: (bk) => deck + 0.2 + bk * 0, axes, across } };
}

export function pipe(b: RigBuilder, o: { id: string; name: string; kind: string; system: import("./types").System; group: string; pts: Vec3[]; r: number; mat: Mat; ex: Vec3; stage: number; basis: Basis; note: string }) {
  const p0 = o.pts[0];
  b.add({ id: o.id, name: o.name, kind: o.kind, system: o.system, group: o.group, prim: { t: "tube", path: o.pts.map((p) => v.sub(p, p0)), r: o.r }, pos: p0, mat: o.mat, ex: o.ex, stage: o.stage, basis: o.basis, note: o.note });
}

/** A turbocharger: turbine housing, centre section and compressor housing on one shaft. */
export function turbo(b: RigBuilder, o: { id: string; name: string; pos: Vec3; axis: Vec3; size?: number; ex: Vec3; note: string; basis: Basis }) {
  b.asm("induction", "Induction", "intake");
  const s = o.size ?? 1;
  b.add({ id: o.id, name: o.name, kind: "turbocharger", system: "intake", group: "induction", prim: { t: "group", items: [
    { p: { t: "torus", R: 0.05 * s, r: 0.035 * s }, o: [0, -0.045 * s, 0], m: "inconel" },
    { p: { t: "cyl", r: 0.03 * s, h: 0.06 * s }, o: [0, 0, 0], m: "steel" },
    { p: { t: "torus", R: 0.055 * s, r: 0.032 * s }, o: [0, 0.05 * s, 0], m: "alu" },
    { p: { t: "cyl", r: 0.035 * s, h: 0.05 * s }, o: [0, 0.1 * s, 0], m: "alu" },
  ] }, pos: o.pos, dir: o.axis, mat: "inconel", ex: o.ex, stage: 4, anim: { k: "spin", rate: 6 }, basis: o.basis, note: o.note });
}

export function core(b: RigBuilder, o: { id: string; name: string; kind: string; group: string; system: import("./types").System; pos: Vec3; s: Vec3; dir?: Vec3; ex: Vec3; stage: number; basis: Basis; note: string }) {
  b.add({ id: o.id, name: o.name, kind: o.kind, system: o.system, group: o.group, prim: { t: "fins", s: o.s, n: 14 }, pos: o.pos, dir: o.dir, mat: "core", ex: o.ex, stage: o.stage, basis: o.basis, note: o.note });
}

export function boxPart(b: RigBuilder, o: { id: string; name: string; kind: string; group: string; system: import("./types").System; pos: Vec3; s: Vec3; dir?: Vec3; mat: Mat; ex: Vec3; stage: number; basis: Basis; note: string; anim?: import("./types").Anim }) {
  b.add({ id: o.id, name: o.name, kind: o.kind, system: o.system, group: o.group, prim: { t: "box", s: o.s, bevel: Math.min(...o.s) * 0.2 }, pos: o.pos, dir: o.dir, mat: o.mat, ex: o.ex, stage: o.stage, basis: o.basis, note: o.note, anim: o.anim });
}

export function cylPart(b: RigBuilder, o: { id: string; name: string; kind: string; group: string; system: import("./types").System; pos: Vec3; r: number; h: number; dir?: Vec3; mat: Mat; ex: Vec3; stage: number; basis: Basis; note: string; anim?: import("./types").Anim }) {
  b.add({ id: o.id, name: o.name, kind: o.kind, system: o.system, group: o.group, prim: { t: "cyl", r: o.r, h: o.h, seg: 36 }, pos: o.pos, dir: o.dir, mat: o.mat, ex: o.ex, stage: o.stage, basis: o.basis, note: o.note, anim: o.anim });
}

export { rodBetween };

export interface Plumbing {
  plenum: { name: string; y: number; z?: number; w?: number; note: string; basis: Basis; mat?: Mat; perBank?: boolean };
  runnerR?: number;
  itb?: { note: string; basis: Basis };
  collector: (bank: number) => Vec3;
  turbos?: { bank: number; pos: Vec3; axis: Vec3; name: string; size?: number; ex: Vec3 }[];
  turboNote?: string; turboBasis?: Basis;
  intercoolers?: { id: string; name: string; pos: Vec3; s: Vec3; dir: Vec3; note: string; basis: Basis; ex: Vec3; feeds: number[] }[];
  exhaustOut: (bank: number) => Vec3;
  fuelNote: string;
  drySump?: { note: string; basis: Basis; pos: Vec3 };
  waterPump: Vec3;
  output: { x: number; note: string };
  gearbox: { name: string; kind: string; pos: Vec3; s: Vec3; note: string; basis: Basis };
  mgu?: { name: string; pos: Vec3; r: number; note: string; basis: Basis };
  extra?: (b: RigBuilder) => void;
}

/** Intake, exhaust, induction, fuel, lubrication and driveline plumbing around an engine core. */
export function plumbing(b: RigBuilder, kin: EngineKinematics, ports: CorePorts, o: Plumbing) {
  b.asm("induction", "Induction", "intake");
  b.asm("exhaust", "Exhaust", "exhaust");
  b.asm("lubrication", "Lubrication and cooling", "lubrication");
  b.asm("transmission", "Transmission", "transmission");
  const xs = kin.cylinders.map((c) => c.x), xmin = Math.min(...xs), xmax = Math.max(...xs), xm = (xmin + xmax) / 2;
  const banks = [...new Set(kin.cylinders.map((c) => c.bank))];
  const plenumAt = (bank: number): Vec3 => (o.plenum.perBank ? [xm, o.plenum.y, (o.plenum.z ?? 0.2) * (bank % 2 ? -1 : 1) * (banks.length > 2 ? 1 : 1)] : [xm, o.plenum.y, 0]);
  const plenums = o.plenum.perBank ? banks : [0];
  for (const pb of plenums) boxPart(b, { id: `plenum-${pb}`, name: o.plenum.perBank ? `${o.plenum.name}, bank ${pb + 1}` : o.plenum.name, kind: "plenum", group: "induction", system: "intake", pos: plenumAt(pb), s: [xmax - xmin + 0.14, 0.08, o.plenum.w ?? 0.17], mat: o.plenum.mat ?? "carbon", ex: [0, 0.65, o.plenum.perBank ? (pb % 2 ? -0.2 : 0.2) : 0], stage: 1, basis: o.plenum.basis, note: o.plenum.note });
  kin.cylinders.forEach((c, i) => {
    const pp = plenumAt(o.plenum.perBank ? c.bank : 0);
    const start: Vec3 = [c.x, pp[1] - 0.03, pp[2] + (o.plenum.perBank ? 0 : (c.axis[2] > 0 ? 0.04 : -0.04))];
    pipe(b, { id: `runner-${c.index}`, name: `Intake runner, cylinder ${c.index}`, kind: "intake-runner", system: "intake", group: "induction", pts: [start, v.mid(start, ports.intake[i]), ports.intake[i]], r: o.runnerR ?? 0.019, mat: "carbon", ex: [0, 0.48, 0], stage: 1, basis: o.plenum.basis, note: "Runner from the plenum to the intake port." });
    if (o.itb) cylPart(b, { id: `itb-${c.index}`, name: `Individual throttle body, cylinder ${c.index}`, kind: "itb", group: "induction", system: "intake", pos: v.mid(v.mid(start, ports.intake[i]), ports.intake[i]), r: 0.026, h: 0.04, dir: v.norm(v.sub(ports.intake[i], start)), mat: "alu", ex: [0, 0.48, 0], stage: 1, basis: o.itb.basis, note: o.itb.note });
  });
  kin.cylinders.forEach((c, i) => {
    const col = o.collector(c.bank);
    pipe(b, { id: `header-${c.index}`, name: `Exhaust header, cylinder ${c.index}`, kind: "exhaust-manifold", system: "exhaust", group: "exhaust", pts: [ports.exhaust[i], v.add(ports.exhaust[i], v.mul(ports.across[c.bank], (c.axis[2] >= 0 ? 1 : -1) * 0.0)), v.add(v.mid(ports.exhaust[i], col), [0, -0.03, 0]), col], r: 0.016, mat: "inconel", ex: [0, -0.1, (col[2] >= 0 ? 1 : -1) * 0.35], stage: 4, basis: "approximate", note: "Header pipe from the exhaust port to the collector." });
  });
  for (const t of o.turbos ?? []) turbo(b, { id: `turbo-${t.bank}-${t.name.replace(/\W+/g, "").toLowerCase()}`, name: t.name, pos: t.pos, axis: t.axis, size: t.size, ex: t.ex, note: o.turboNote ?? "", basis: o.turboBasis ?? "approximate" });
  for (const bk of banks) {
    const col = o.collector(bk), out = o.exhaustOut(bk);
    pipe(b, { id: `downpipe-${bk}`, name: `Exhaust outlet, bank ${bk + 1}`, kind: "exhaust-pipe", system: "exhaust", group: "exhaust", pts: [col, v.mid(col, out), out], r: 0.035, mat: "inconel", ex: [-0.4, -0.15, (col[2] >= 0 ? 1 : -1) * 0.3], stage: 4, basis: "approximate", note: "Pipe toward the catalysts and silencer." });
  }
  for (const ic of o.intercoolers ?? []) {
    core(b, { id: ic.id, name: ic.name, kind: "intercooler", group: "induction", system: "intake", pos: ic.pos, s: ic.s, dir: ic.dir, ex: ic.ex, stage: 4, basis: ic.basis, note: ic.note });
    for (const tb of ic.feeds) {
      const t = (o.turbos ?? [])[tb];
      if (!t) continue;
      pipe(b, { id: `charge-${ic.id}-${tb}`, name: `Charge-air pipe to ${ic.name.toLowerCase()}`, kind: "charge-pipe", system: "intake", group: "induction", pts: [v.add(t.pos, v.mul(t.axis, 0.12)), v.mid(v.add(t.pos, v.mul(t.axis, 0.12)), ic.pos), ic.pos], r: 0.026, mat: "alu", ex: ic.ex, stage: 4, basis: "conceptual", note: "Compressor outlet to charge-air cooler." });
    }
    pipe(b, { id: `charge-${ic.id}-out`, name: `Charge-air pipe from ${ic.name.toLowerCase()} to plenum`, kind: "charge-pipe", system: "intake", group: "induction", pts: [ic.pos, [xmax + 0.12, o.plenum.y, ic.pos[2] * 0.4], [xmax + 0.06, o.plenum.y, 0]], r: 0.026, mat: "alu", ex: [0.2, 0.5, 0], stage: 4, basis: "conceptual", note: "Cooled charge air to the throttle and plenum." });
  }
  for (const bk of banks) pipe(b, { id: `fuel-rail-${bk}`, name: `Fuel rail, bank ${bk + 1}`, kind: "fuel-rail", system: "fuel", group: "ignition", pts: kin.cylinders.filter((c) => c.bank === bk).sort((a, c) => a.x - c.x).map((c) => v.add(v.add([c.x, 0, 0], v.mul(c.axis, ports.deck + 0.09)), v.mul(ports.across[c.bank], (c.axis[2] >= 0 ? -1 : 1) * 0.06))), r: 0.008, mat: "steel", ex: v.mul(ports.axes[bk], 0.7), stage: 2, basis: "conceptual", note: o.fuelNote });
  if (o.drySump) {
    cylPart(b, { id: "oil-tank", name: "Dry-sump oil tank", kind: "dry-sump-tank", group: "lubrication", system: "lubrication", pos: o.drySump.pos, r: 0.07, h: 0.3, mat: "alu", ex: [0.3, -0.2, (o.drySump.pos[2] >= 0 ? 1 : -1) * 0.4], stage: 7, basis: o.drySump.basis, note: o.drySump.note });
    boxPart(b, { id: "oil-pump", name: "Scavenge and pressure oil pump", kind: "oil-pump", group: "lubrication", system: "lubrication", pos: [xmax + 0.05, -0.12, 0], s: [0.08, 0.08, 0.22], mat: "alu", ex: [0.2, -0.5, 0], stage: 7, basis: "conceptual", note: "Pump stages draw oil from the crankcase to the tank and feed it back under pressure. Layout conceptual." });
    b.flow({ id: "oil", kind: "oil", label: "Oil scavenged to the tank and pumped back", pts: [[xm, -0.1, 0], [xmax + 0.05, -0.12, 0], o.drySump.pos, [xmax, 0.1, 0], [xm, 0, 0]] });
  }
  cylPart(b, { id: "water-pump", name: "Coolant pump", kind: "water-pump", group: "lubrication", system: "cooling", pos: o.waterPump, r: 0.05, h: 0.05, dir: [1, 0, 0], mat: "alu", ex: [0.4, 0, 0.2], stage: 7, anim: { k: "spin", rate: 1.2 }, basis: "conceptual", note: "Coolant pump; position conceptual." });
  cylPart(b, { id: "flywheel", name: "Crank output", kind: "flywheel", group: "transmission", system: "transmission", pos: [o.output.x, 0, 0], r: 0.13, h: 0.035, dir: [1, 0, 0], mat: "steel", ex: [-0.25, 0, 0], stage: 6, anim: { k: "crank" }, basis: "conceptual", note: o.output.note });
  if (o.mgu) b.add({ id: "mgu", name: o.mgu.name, kind: "mgu", system: "hybrid", group: "hybrid", prim: { t: "group", items: [{ p: { t: "cyl", r: o.mgu.r, h: 0.1, seg: 48 }, o: [0, 0, 0] }, { p: { t: "torus", R: o.mgu.r * 0.82, r: 0.02 }, o: [0, 0.05, 0], m: "copper" }, { p: { t: "torus", R: o.mgu.r * 0.82, r: 0.02 }, o: [0, -0.05, 0], m: "copper" }] }, pos: o.mgu.pos, dir: [1, 0, 0], mat: "alu", ex: [-0.2, 0.55, 0], stage: 4, anim: { k: "spin", rate: 1 }, basis: o.mgu.basis, note: o.mgu.note });
  if (o.mgu) b.asm("hybrid", "Hybrid module", "hybrid");
  boxPart(b, { id: "gearbox", name: o.gearbox.name, kind: o.gearbox.kind, group: "transmission", system: "transmission", pos: o.gearbox.pos, s: o.gearbox.s, mat: "magnesium", ex: [-0.8, 0, 0], stage: 4, basis: o.gearbox.basis, note: o.gearbox.note });
  o.extra?.(b);
  // Animated flows.
  kin.cylinders.forEach((c, i) => {
    const pp = plenumAt(o.plenum.perBank ? c.bank : 0);
    b.flow({ id: `in-${c.index}`, kind: o.turbos?.length ? "charge" : "intake", label: o.turbos?.length ? "Charge air" : "Intake air", pts: [pp, ports.intake[i], v.add([c.x, 0, 0], v.mul(c.axis, ports.deck - 0.02))] });
    b.flow({ id: `ex-${c.index}`, kind: "exhaust", label: "Exhaust gas", pts: [v.add([c.x, 0, 0], v.mul(c.axis, ports.deck - 0.02)), ports.exhaust[i], o.collector(c.bank)] });
  });
  for (const bk of banks) b.flow({ id: `exout-${bk}`, kind: "exhaust", label: "Exhaust leaving", pts: [o.collector(bk), o.exhaustOut(bk)] });
  for (const ic of o.intercoolers ?? []) for (const tb of ic.feeds) { const t = (o.turbos ?? [])[tb]; if (t) b.flow({ id: `boost-${ic.id}-${tb}`, kind: "charge", label: "Compressed air through the charge-air cooler", pts: [v.add(t.pos, v.mul(t.axis, 0.12)), ic.pos, [xmax + 0.12, o.plenum.y, ic.pos[2] * 0.4], [xmax + 0.06, o.plenum.y, 0]] }); }
  b.flow({ id: "drive", kind: "torque", label: "Torque to the gearbox", pts: [[xmin, 0, 0], [o.output.x, 0, 0], o.gearbox.pos] });
}
