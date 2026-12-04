// Porsche 911 GT3 RS (992), 2022–. Rear-mounted 4.0-litre naturally aspirated flat-six, 7-speed PDK,
// rear-wheel drive, central radiator in the nose, swan-neck rear wing with hydraulic upper element.
import { RigBuilder, bodyShell, subframe, engineUnits, gearbox, halfshafts, radiator, exhaustLine, silencer, wing, floorPiece, lamp } from "../kit";
import { engineCore, plumbing } from "../engine-kit";
import { corners, tyreR, ACCESSED } from "./common";
import type { VehicleLab } from "../types";

const S = {
  premiere: { id: "premiere", title: "Porsche presents the new 911 GT3 RS", url: "https://newsroom.porsche.com/en/2022/products/porsche-911-gt3-rs-world-premiere-29177.html", publisher: "Porsche Newsroom", type: "press-release" as const, accessed: ACCESSED },
  model: { id: "model", title: "911 GT3 RS", url: "https://porsche.com/canada/en/models/911/911-gt3-rs", publisher: "Porsche", type: "manufacturer" as const, accessed: ACCESSED },
  gt3kit: { id: "gt3kit", title: "911 GT3: engine and transmission", url: "https://media.porsche.com/mediakit/911-gt3/en/the-new-911-gt3/engine-and-transmission", publisher: "Porsche Media", type: "manufacturer" as const, accessed: ACCESSED },
  ucp: { id: "ucp", title: "Porsche 911 GT3 specifications", url: "https://www.ultimatecarpage.com/spec/8712/Porsche-911-GT3.html", publisher: "Ultimatecarpage.com", type: "database" as const, accessed: ACCESSED },
  paultan: { id: "paultan", title: "992 Porsche 911 GT3 RS revealed: 525 PS and 465 Nm", url: "https://paultan.org/2022/08/18/992-porsche-911-gt3-rs-revealed-first-porsche-with-drs-525-ps-and-465-nm-0-100-km-h-in-3-2-seconds", publisher: "Paul Tan's Automotive News", type: "publication" as const, accessed: ACCESSED },
};

const fx = 1.246, rx = fx - 2.457;

export const gt3rs: VehicleLab = {
  slug: "porsche-911-gt3-rs",
  name: "Porsche 911 GT3 RS (992)",
  marque: "Porsche",
  modelYear: "2022–present",
  generation: "992",
  powertrain: "ice",
  architecture: "4.0-litre naturally aspirated flat-six behind the rear axle, 7-speed PDK, rear-wheel drive",
  intro: "A road car built around motorsport ideas: a high-revving naturally aspirated flat-six mounted behind the rear axle, a single central radiator borrowed from the 911 RSR race car, and a swan-neck rear wing whose upper element moves hydraulically.",
  specs: {
    power: { label: "Power", value: "525 PS (386 kW)", num: 386, unit: "kW", source: ["premiere"], confidence: "high" },
    engine: { label: "Engine", value: "3,996 cc naturally aspirated flat-six, 9,000 rpm", source: ["premiere", "ucp"], confidence: "high" },
    torque: { label: "Torque", value: "465 Nm", num: 465, unit: "Nm", source: ["paultan"], confidence: "high" },
    accel: { label: "0–100 km/h", value: "3.2 s", num: 3.2, unit: "s", source: ["premiere", "paultan"], confidence: "high" },
    top: { label: "Top speed", value: "296 km/h", num: 296, unit: "km/h", source: ["premiere"], confidence: "high" },
    transmission: { label: "Transmission", value: "7-speed PDK dual-clutch", source: ["premiere"], confidence: "high" },
    drivetrain: { label: "Drivetrain", value: "Rear-wheel drive", source: ["premiere"], confidence: "high" },
    weight: { label: "Weight", value: "1,450 kg (DIN)", num: 1450, unit: "kg", source: ["premiere"], confidence: "high" },
    bore: { label: "Bore × stroke", value: "102 × 81.5 mm", source: ["ucp"], confidence: "high" },
    category: { label: "Category", value: "Track-focused sports car", source: ["premiere"], confidence: "high" },
  },
  facts: [
    { label: "Engine", value: "4.0-litre naturally aspirated flat-six; power raised mainly by new camshafts", source: ["premiere"], confidence: "high" },
    { label: "Induction", value: "Individual throttle valve per cylinder (GT3 engine)", source: ["gt3kit"], confidence: "high" },
    { label: "Lubrication", value: "Dry sump with fully variable oil pump and separate tank (GT3 engine)", source: ["gt3kit"], confidence: "high" },
    { label: "Cooling", value: "Single large, angled central radiator in the nose, where other 911s carry luggage", source: ["premiere"], confidence: "high" },
    { label: "Front axle", value: "Double-wishbone front suspension", source: ["premiere"], confidence: "high" },
    { label: "Aero", value: "Swan-neck rear wing: fixed main plane plus hydraulically adjustable upper element", source: ["premiere"], confidence: "high" },
  ],
  sources: Object.values(S),
  notes: {
    "body-panel": { application: "911 silhouette drawn from published length, width and wheelbase (height approximate) and reference photographs: raised front wings, lower bonnet, fastback roof. Not Porsche surface data.", basis: "approximate" },
    block: { application: "4.0-litre flat-six (boxer) with horizontally opposed cylinders, mounted behind the rear axle. 102 mm bore, 81.5 mm stroke.", source: ["ucp", "premiere"], basis: "documented" },
    itb: { application: "Each of the six cylinders has its own throttle valve at the end of the intake system, giving very direct response.", source: ["gt3kit"], basis: "approximate" },
    "dry-sump-tank": { application: "Dry-sump lubrication with a separate oil tank and fully variable oil pump (Porsche, for the GT3 engine).", source: ["gt3kit"], basis: "approximate" },
    radiator: { application: "One large, angled central radiator in the nose replaces the three-radiator layout of earlier cars. The idea came from the 911 RSR; hot air leaves through openings in the front lid. Freed space at the sides holds active aero elements.", source: ["premiere"], basis: "approximate" },
    "rear-wing": { application: "Swan-neck rear wing with a fixed main plane and a hydraulically adjustable upper element (Porsche Active Aerodynamics). The wing's top is higher than the roof.", source: ["premiere"], basis: "approximate" },
    wishbone: { application: "Double-wishbone front suspension; the RS's wider track uses longer links.", source: ["premiere"], basis: "approximate" },
    "multi-link": { application: "Rear multi-link suspension, as on other 911s. Link geometry drawn conceptually.", basis: "conceptual" },
    "gearbox-dct": { application: "7-speed PDK dual-clutch gearbox ahead of the rear-mounted engine, with shorter ratios than the 911 GT3.", source: ["premiere"], basis: "documented" },
    camshaft: { application: "New camshafts are Porsche's main change for the RS's power increase to 525 PS.", source: ["premiere"], basis: "approximate" },
    crankshaft: { application: "Flat-six crank with six throws; the firing order 1-6-2-4-3-5 is the one usually given for Porsche flat-sixes, not confirmed in our sources.", basis: "approximate" },
    piston: { application: "102 mm bore, 81.5 mm stroke: a large bore with a short stroke, suited to 9,000 rpm.", source: ["ucp"], basis: "approximate" },
    "brake-disc": { application: "Disc material and size depend on specification; drawn approximately.", basis: "approximate" },
  },
  engineStory: [
    { title: "Why a flat-six behind the axle", body: "In a flat-six the cylinders lie horizontally in two opposed banks, so the engine is low and compact. Mounting it behind the rear axle puts weight over the driven wheels for traction; Porsche has refined the handling consequences of that layout for decades." },
    { title: "Breathing at 9,000 rpm", body: "Each cylinder has its own throttle valve at the end of its intake runner, so there is almost no volume between throttle and valve: the engine responds instantly. A large bore with a short stroke keeps piston speeds manageable at 9,000 rpm." },
    { title: "Dry sump for the track", body: "Oil is pumped out of the crankcase to a separate tank, so lateral g-forces on a circuit cannot starve the bearings, and the engine can sit lower without a deep oil pan." },
  ],
  status: { specs: "verified", imagery: "renders", exterior3d: true, anatomy: true, exploded: true, engine: true, tested: true, interiorImagery: false },
  build() { return { vehicle: vehicleRig(), engine: engineRig() }; },
};

function vehicleRig() {
  const b = new RigBuilder();
  const rF = tyreR(275, 35, 20), rR = tyreR(335, 30, 21);
  bodyShell(b, {
    body: {
      st: [
        { x: 2.286, y0: 0.2, yb: 0.42, y1: 0.4, w: 0.7, wt: 0.4 }, { x: 2.15, y0: 0.15, yb: 0.56, y1: 0.52, w: 0.88, wt: 0.5 },
        { x: 1.8, y0: 0.13, yb: 0.67, y1: 0.6, w: 0.93, wt: 0.52 }, { x: 1.25, y0: 0.13, yb: 0.73, y1: 0.66, w: 0.95, wt: 0.55 },
        { x: 0.95, y0: 0.13, yb: 0.75, y1: 0.72, w: 0.94, wt: 0.6 }, { x: 0.85, y0: 0.13, yb: 0.76, y1: 0.8, w: 0.93, wt: 0.6, cab: true },
        { x: 0.45, y0: 0.13, yb: 0.79, y1: 1.1, w: 0.92, wt: 0.55, cab: true }, { x: 0.05, y0: 0.13, yb: 0.81, y1: 1.29, w: 0.92, wt: 0.52, cab: true, roof: true },
        { x: -0.35, y0: 0.13, yb: 0.83, y1: 1.32, w: 0.93, wt: 0.5, cab: true, roof: true }, { x: -0.75, y0: 0.13, yb: 0.86, y1: 1.2, w: 0.95, wt: 0.5, cab: true },
        { x: -1.15, y0: 0.14, yb: 0.87, y1: 1.02, w: 0.95, wt: 0.52 }, { x: -1.6, y0: 0.16, yb: 0.87, y1: 0.94, w: 0.95, wt: 0.55 },
        { x: -2.0, y0: 0.2, yb: 0.85, y1: 0.88, w: 0.93, wt: 0.6 }, { x: -2.286, y0: 0.3, yb: 0.78, y1: 0.8, w: 0.86, wt: 0.6 },
      ],
      arches: [{ x: fx, r: rF + 0.04, y: rF }, { x: rx, r: rR + 0.04, y: rR }],
    },
    panels: [
      { id: "panel-front", name: "Front lid and wings", from: 0.95, to: 2.4, ex: [0.6, 0.6, 0] },
      { id: "panel-door-l", name: "Left door and sill", from: -0.75, to: 0.95, half: "l", ex: [0, 0.05, 0.95] },
      { id: "panel-door-r", name: "Right door and sill", from: -0.75, to: 0.95, half: "r", ex: [0, 0.05, -0.95] },
      { id: "panel-rear", name: "Rear wings and engine lid", from: -2.0, to: -0.75, ex: [-0.3, 0.9, 0] },
      { id: "panel-tail", name: "Rear bumper and light bar", from: -2.4, to: -2.0, ex: [-0.85, 0.2, 0] },
    ],
    note: "911 silhouette drawn from published dimensions and reference photographs; not Porsche surface data.",
  });
  for (const s of [1, -1]) lamp(b, `headlamp-${s > 0 ? "l" : "r"}`, `Headlamp, ${s > 0 ? "left" : "right"}`, [1.98, 0.64, s * 0.66], [0.16, 0.03, 0.2], [0.6, 0.65, s * 0.1], "Oval headlamps on the front wings; approximated.");
  lamp(b, "taillamp", "Full-width rear light bar", [-2.27, 0.76, 0], [0.025, 0.025, 1.55], [-0.85, 0.25, 0], "Light bar across the tail; approximated.");
  b.asm("structure", "Structure", "structure");
  b.add({ id: "body-structure", name: "Body structure (aluminium-steel composite)", kind: "monocoque", system: "structure", group: "structure", prim: { t: "box", s: [1.75, 0.03, 1.5], bevel: 0.01 }, pos: [0.05, 0.15, 0], mat: "alu", ex: [0, -0.55, 0], stage: 8, basis: "conceptual", note: "The 911's body-in-white is not described in our sources; floor drawn conceptually." });
  subframe(b, "subframe-r", "Rear axle carrier", -1.0, -1.45, 0.3, 0.9, "alu", "conceptual", "Rear subframe carrying suspension and powertrain; conceptual.");
  corners(b, {
    fx, rx, trackF: 1.62, trackR: 1.58, rF, rR, wF: 0.275, wR: 0.335, rimF: 0.254, rimR: 0.267, spokes: 10, discF: 0.204, discR: 0.19, discMat: "steel", caliper: "Monobloc brake caliper",
    suspF: "double-wishbone", suspR: "multi-link", suspNoteF: gt3rs.notes.wishbone.application, suspNoteR: gt3rs.notes["multi-link"].application, suspBasisF: "approximate", suspBasisR: "conceptual",
    brakeNote: gt3rs.notes["brake-disc"].application, brakeBasis: "approximate", tyreNoteF: "275/35 R20 front tyre size used for proportions (approximate).", tyreNoteR: "335/30 R21 rear tyre size used for proportions (approximate).",
  });
  engineUnits(b, { cx: -1.62, crankY: 0.38, len: 0.46, banks: [-90, 90], deck: 0.25, headH: 0.12, headW: 0.26, blockW: 0.36, name: "4.0-litre flat-six", note: gt3rs.notes.block.application, basis: "documented", plenum: { name: "Intake with individual throttles", s: [0.4, 0.07, 0.5], y: 0.62, note: "Air box and runners above the engine; approximated." } });
  gearbox(b, { name: "7-speed PDK", kind: "gearbox-dct", pos: [-1.05, 0.36, 0], s: [0.55, 0.36, 0.4], note: gt3rs.notes["gearbox-dct"].application, basis: "documented", ex: [0.6, 0.5, 0] });
  halfshafts(b, "r", rx, rR, 0.24, 0.72, "Rear drive shafts from the PDK's differential.", "documented");
  radiator(b, { id: "radiator-c", name: "Central radiator", pos: [1.85, 0.42, 0], s: [0.36, 0.05, 0.75], dir: [1, 0.75, 0], note: gt3rs.notes.radiator.application, basis: "approximate", ex: [0.6, 0.6, 0] });
  b.add({ id: "fuel-tank", name: "Fuel tank", kind: "fuel-tank", system: "body", group: "structure", prim: { t: "box", s: [0.4, 0.22, 0.9], bevel: 0.05 }, pos: [1.12, 0.3, 0], mat: "plastic", ex: [0.3, -0.4, 0], stage: 8, basis: "conceptual", note: "Fuel tank ahead of the cabin, as on other 911s; drawn conceptually." });
  for (const s of [1, -1]) exhaustLine(b, { id: `exhaust-${s > 0 ? "l" : "r"}`, name: `Exhaust, ${s > 0 ? "left" : "right"} bank`, pts: [[-1.6, 0.2, s * 0.3], [-1.95, 0.22, s * 0.3], [-2.2, 0.34, s * 0.12], [-2.28, 0.36, s * 0.08]], r: 0.045, note: "Exhaust beneath the engine to central outlets; routing approximated.", basis: "approximate" });
  silencer(b, { id: "silencer", name: "Rear silencer", pos: [-2.05, 0.3, 0], s: [0.25, 0.2, 0.7], note: "Shape approximated.", basis: "approximate" });
  wing(b, { id: "rear-wing", name: "Swan-neck rear wing (fixed main plane)", x: -1.95, y: 1.24, chord: 0.36, span: 1.76, note: gt3rs.notes["rear-wing"].application, basis: "approximate", endplates: 0.2, struts: [{ z: 0.3, y0: 0.92 }, { z: -0.3, y0: 0.92 }] });
  wing(b, { id: "rear-wing-flap", name: "Hydraulic upper wing element", kind: "active-aero", x: -2.07, y: 1.34, chord: 0.18, span: 1.72, tilt: 14, note: gt3rs.notes["rear-wing"].application, basis: "approximate", ex: [-0.4, 1.25, 0] });
  floorPiece(b, { id: "front-splitter", name: "Front underbody and air outlets", kind: "front-splitter", pts: [[2.25, -0.75], [2.25, 0.75], [1.6, 0.75], [1.6, -0.75]], y: 0.14, note: "The RS has no separate front spoiler lip; underbody approximated.", basis: "approximate", ex: [0.45, -0.4, 0] });
  floorPiece(b, { id: "diffuser", name: "Rear diffuser", kind: "diffuser", pts: [[-1.75, -0.7], [-1.75, 0.7], [-2.25, 0.75], [-2.25, -0.75]], y: 0.18, note: "Approximated.", basis: "approximate", ex: [-0.6, -0.45, 0] });
  b.flow({ id: "tq", kind: "torque", label: "Engine → PDK → rear wheels", pts: [[-1.85, 0.38, 0], [-1.35, 0.38, 0], [-1.05, 0.36, 0], [rx, rR, 0], [rx, rR, 0.72]] });
  b.flow({ id: "air", kind: "coolant", label: "Air through the central radiator and out of the lid", pts: [[2.35, 0.3, 0], [1.85, 0.42, 0], [1.6, 0.72, 0], [1.3, 0.95, 0]] });
  return b.done("vehicle", { pos: [4.6, 2.2, 5.2], target: [0, 0.5, 0] }, "#5d6b4c");
}

function engineRig() {
  const b = new RigBuilder();
  const { kin, ports } = engineCore(b, {
    n: 6, banks: [-90, 90], bankX: [0.13, 0.08], slotOf: (c) => [c <= 3 ? 0 : 1, (c - 1) % 3], boreMm: 102, strokeMm: 81.5, rodMm: 140, pitch: 0.118,
    firing: [1, 6, 2, 4, 3, 5], firingBasis: "approximate", firingNote: gt3rs.notes.crankshaft.application,
    rodNote: "Rod length is representative (not published).", intakeSide: (bk) => (bk === 0 ? 1 : -1), injection: "direct", redline: 9000, idle: 950,
    notes: { crankshaft: gt3rs.notes.crankshaft.application, piston: gt3rs.notes.piston.application, block: gt3rs.notes.block.application, "camshaft-in": gt3rs.notes.camshaft.application, "camshaft-ex": gt3rs.notes.camshaft.application, head: "Four valves per cylinder, two overhead camshafts per bank.", cylinder: "102 mm bore.", "injector-di": "Direct fuel injection (GT3 engine family)." },
  });
  const xs = kin.cylinders.map((c) => c.x), xmin = Math.min(...xs), xmax = Math.max(...xs);
  plumbing(b, kin, ports, {
    plenum: { name: "Intake plenum with resonance flaps", y: 0.3, w: 0.36, note: "Variable-resonance intake above the engine (GT3 engine). Shape approximated.", basis: "approximate" },
    itb: { note: gt3rs.notes.itb.application, basis: "approximate" },
    collector: (bk) => [xmin - 0.02, -0.16, (bk ? 1 : -1) * 0.26], exhaustOut: (bk) => [xmin - 0.5, -0.18, (bk ? 1 : -1) * 0.12],
    fuelNote: "High-pressure rail feeding the direct injectors.",
    drySump: { note: gt3rs.notes["dry-sump-tank"].application, basis: "approximate", pos: [xmax + 0.14, 0.02, 0.3] },
    waterPump: [xmax + 0.1, 0.12, -0.12], output: { x: xmax + 0.14, note: "In the 911 the gearbox sits ahead of the engine, so drive leaves from the engine's front face." },
    gearbox: { name: "7-speed PDK", kind: "gearbox-dct", pos: [xmax + 0.5, 0.02, 0], s: [0.5, 0.34, 0.38], note: gt3rs.notes["gearbox-dct"].application, basis: "documented" },
  });
  return b.done("engine", { pos: [1.35, 1.0, 1.45], target: [0, 0.05, 0] }, "#5d6b4c", kin);
}
