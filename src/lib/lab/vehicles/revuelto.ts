// Lamborghini Revuelto (LB744), 2023–. HPEV: naturally aspirated 6.5-litre V12 (L545), transverse
// 8-speed DCT behind the engine with a P2/P3 motor on it, two-motor front e-axle, 3.8 kWh battery in the tunnel.
import { RigBuilder, bodyShell, tub, engineUnits, gearbox, halfshafts, motor, battery, radiator, exhaustLine, silencer, floorPiece, lamp, wing } from "../kit";
import { engineCore, plumbing } from "../engine-kit";
import { corners, tyreR, ACCESSED } from "./common";
import type { VehicleLab, Vec3 } from "../types";

const S = {
  press: { id: "press", title: "Lamborghini Revuelto: the first super sports V12 hybrid HPEV", url: "https://media.lamborghini.com/english/latest-news/all/lamborghini-revuelto--the-first-super-sports-v12-hybrid-hpev/s/a6dcb265-98ec-4a32-8969-2c9b761901c1", publisher: "Automobili Lamborghini", type: "press-release" as const, accessed: ACCESSED },
  model: { id: "model", title: "Revuelto technical specifications", url: "https://lamborghini.com/models/revuelto", publisher: "Automobili Lamborghini", type: "manufacturer" as const, accessed: ACCESSED },
  autoexpress: { id: "autoexpress", title: "New 2023 Lamborghini Revuelto: power, specs and technology", url: "https://www.autoexpress.co.uk/lamborghini/355586/new-lamborghini-lb744-latest-1001bhp-flagship", publisher: "Auto Express", type: "publication" as const, accessed: ACCESSED },
  ucp: { id: "ucp", title: "Lamborghini Revuelto", url: "https://www.ultimatecarpage.com/txt/8455/3/Lamborghini-Revuelto.html", publisher: "Ultimatecarpage.com", type: "publication" as const, accessed: ACCESSED },
  wiki: { id: "wiki", title: "Lamborghini Revuelto", url: "https://en.wikipedia.org/wiki/Lamborghini_Revuelto", publisher: "Wikipedia", type: "encyclopedia" as const, accessed: ACCESSED },
};

const fx = 1.34, rx = fx - 2.779;

export const revuelto: VehicleLab = {
  slug: "lamborghini-revuelto",
  name: "Lamborghini Revuelto",
  marque: "Lamborghini",
  modelYear: "2023–present",
  generation: "LB744 (first generation)",
  powertrain: "hybrid",
  architecture: "6.5-litre naturally aspirated V12 + three electric motors, transverse 8-speed DCT",
  intro: "The successor to the Aventador keeps a naturally aspirated V12 and adds three electric motors. The engine has been turned around so a new transverse dual-clutch gearbox sits behind it, freeing the central tunnel for the battery.",
  specs: {
    power: { label: "System power", value: "1,015 CV (746 kW)", num: 746, unit: "kW", source: ["press"], confidence: "high", note: "Combined engine and electric output." },
    engine: { label: "Engine", value: "6,498.5 cc naturally aspirated V12 (L545), 825 CV at 9,250 rpm", source: ["press", "model"], confidence: "high" },
    torque: { label: "Engine torque", value: "725 Nm", num: 725, unit: "Nm", source: ["autoexpress"], confidence: "medium", note: "Engine only." },
    accel: { label: "0–100 km/h", value: "2.5 s", num: 2.5, unit: "s", source: ["wiki"], confidence: "high", note: "Manufacturer claim." },
    top: { label: "Top speed", value: "Over 350 km/h", num: 350, unit: "km/h", source: ["wiki"], confidence: "high" },
    transmission: { label: "Transmission", value: "8-speed dual-clutch, transverse", source: ["press", "autoexpress"], confidence: "high" },
    drivetrain: { label: "Drivetrain", value: "All-wheel drive (electric front axle)", source: ["model"], confidence: "high" },
    weight: { label: "Weight", value: "1,772 kg (dry)", num: 1772, unit: "kg", source: ["wiki"], confidence: "medium" },
    battery: { label: "Battery", value: "3.8 kWh lithium-ion, in the central tunnel", source: ["wiki", "ucp"], confidence: "high" },
    bore: { label: "Bore × stroke", value: "95 × 76.4 mm", source: ["model"], confidence: "high" },
    compression: { label: "Compression ratio", value: "12.6:1", source: ["model"], confidence: "high" },
    category: { label: "Category", value: "Hybrid hypercar (HPEV)", source: ["press"], confidence: "high" },
  },
  facts: [
    { label: "Engine", value: "Naturally aspirated V12, 825 CV at 9,250 rpm", source: ["press"], confidence: "high" },
    { label: "Gearbox", value: "New 8-speed dual-clutch, transverse, behind the engine (engine rotated 180° versus Aventador)", source: ["press", "autoexpress"], confidence: "high" },
    { label: "Rear motor", value: "P2-P3 motor (110 kW) on the gearbox; also starts the engine and charges the battery", source: ["model", "ucp"], confidence: "high" },
    { label: "Front e-axle", value: "Two motors, 220 kW combined", source: ["model"], confidence: "high" },
    { label: "Battery", value: "3.8 kWh, in the former transmission tunnel", source: ["wiki", "ucp"], confidence: "high" },
    { label: "Structure", value: "Carbon 'monofuselage' extending into the front structure", source: ["wiki"], confidence: "high" },
  ],
  sources: Object.values(S),
  notes: {
    "body-panel": { application: "Wedge silhouette drawn from published length, height and wheelbase and reference photographs. Not Lamborghini's surface data.", basis: "approximate" },
    monocoque: { application: "Carbon-fibre 'monofuselage': the carbon monocoque extends forward into the front structure. Shape here is conceptual.", source: ["wiki"], basis: "approximate" },
    block: { application: "L545: 6,498.5 cc naturally aspirated V12, 95 mm bore, 76.4 mm stroke, 12.6:1 compression. Turned 180° compared with the Aventador's V12 so the gearbox can sit behind it.", source: ["model", "autoexpress"], basis: "documented" },
    "gearbox-dct": { application: "8-speed dual-clutch gearbox mounted transversely behind the engine. Its position frees the central tunnel (which held the Aventador's gearbox) for the battery.", source: ["press", "autoexpress"], basis: "documented" },
    mgu: { application: "Rear P2-P3 motor (110 kW) mounted on the gearbox. Reported to also start the V12 and charge the battery.", source: ["model", "ucp"], basis: "approximate" },
    "e-motor": { application: "Front e-axle: two motors (220 kW combined) drive the front wheels and recover energy under braking.", source: ["model"], basis: "documented" },
    "hv-battery": { application: "3.8 kWh lithium-ion battery in the central tunnel, keeping its mass low and central.", source: ["wiki", "ucp"], basis: "approximate" },
    crankshaft: { application: "V12 crankshaft with six throws, two rods per throw. The 60° bank angle used here is typical of Lamborghini's V12s but is not stated in our sources; the firing order is representative.", basis: "approximate" },
    piston: { application: "95 mm bore, 76.4 mm stroke: a short-stroke design suited to 9,250 rpm peak power.", source: ["model"], basis: "approximate" },
    plenum: { application: "Intake on top of the V; shape approximated.", basis: "approximate" },
    radiator: { application: "Radiator positions are not documented in our sources; drawn conceptually.", basis: "conceptual" },
    "brake-disc": { application: "Carbon-ceramic brakes; disc sizes drawn approximately.", basis: "approximate" },
  },
  modes: [
    { id: "citta", label: "Città (electric)", text: "Electric-only driving using the front e-axle.", flows: ["hv-front", "tq-front"] },
    { id: "strada", label: "Strada", text: "Road mode: the V12 and motors share the work, with the system managing the battery.", flows: ["tq-rear", "hv-front", "tq-front"] },
    { id: "corsa", label: "Corsa", text: "Maximum performance: V12 plus all three motors.", flows: ["tq-rear", "hv-rear", "hv-front", "tq-front"] },
    { id: "recharge", label: "Recharge", text: "The rear motor, driven by the V12, charges the battery.", flows: ["tq-rear", "hv-charge"] },
    { id: "regen", label: "Regeneration", text: "Front motors recover energy under braking.", flows: ["regen-front"] },
  ],
  engineStory: [
    { title: "Keeping the V12 naturally aspirated", body: "Lamborghini kept a naturally aspirated V12 for its response and sound. Peak power arrives at 9,250 rpm; the electric motors supply the low-speed torque that a high-revving engine lacks." },
    { title: "Why the engine was turned around", body: "In the Aventador the gearbox sat ahead of the engine, in the tunnel between the seats. In the Revuelto the engine is turned around and a new transverse dual-clutch gearbox sits behind it. The empty tunnel now holds the battery, low and at the car's centre." },
    { title: "Three motors, two jobs", body: "Two front motors give the car electric all-wheel drive, torque vectoring and regeneration. The rear motor on the gearbox can add torque, start the engine or act as a generator." },
  ],
  status: { specs: "verified", imagery: "renders", exterior3d: true, anatomy: true, exploded: true, engine: true, tested: true, interiorImagery: false },
  build() { return { vehicle: vehicleRig(), engine: engineRig() }; },
};

function vehicleRig() {
  const b = new RigBuilder();
  const rF = tyreR(265, 35, 20), rR = tyreR(345, 30, 21);
  bodyShell(b, {
    body: {
      st: [
        { x: 2.47, y0: 0.15, yb: 0.3, y1: 0.31, w: 0.62, wt: 0.42 }, { x: 2.3, y0: 0.11, yb: 0.44, y1: 0.45, w: 0.9, wt: 0.62 },
        { x: 1.95, y0: 0.1, yb: 0.6, y1: 0.58, w: 0.99, wt: 0.66 }, { x: 1.45, y0: 0.1, yb: 0.72, y1: 0.68, w: 1.01, wt: 0.68 },
        { x: 1.1, y0: 0.1, yb: 0.76, y1: 0.75, w: 1.0, wt: 0.7 }, { x: 0.95, y0: 0.1, yb: 0.77, y1: 0.8, w: 0.99, wt: 0.72, cab: true },
        { x: 0.55, y0: 0.1, yb: 0.78, y1: 1.04, w: 0.97, wt: 0.62, cab: true }, { x: 0.2, y0: 0.1, yb: 0.8, y1: 1.14, w: 0.96, wt: 0.58, cab: true, roof: true },
        { x: -0.25, y0: 0.1, yb: 0.83, y1: 1.16, w: 0.98, wt: 0.56, cab: true, roof: true }, { x: -0.6, y0: 0.11, yb: 0.86, y1: 1.08, w: 1.0, wt: 0.52, cab: true },
        { x: -0.95, y0: 0.11, yb: 0.9, y1: 1.0, w: 1.01, wt: 0.55 }, { x: -1.45, y0: 0.12, yb: 0.92, y1: 0.95, w: 1.015, wt: 0.68 },
        { x: -1.95, y0: 0.15, yb: 0.92, y1: 0.93, w: 1.0, wt: 0.74 }, { x: -2.3, y0: 0.22, yb: 0.9, y1: 0.9, w: 0.97, wt: 0.74 },
        { x: -2.47, y0: 0.3, yb: 0.86, y1: 0.86, w: 0.92, wt: 0.7 },
      ],
      arches: [{ x: fx, r: rF + 0.05, y: rF }, { x: rx, r: rR + 0.05, y: rR }],
    },
    panels: [
      { id: "panel-front", name: "Front bonnet and wings", from: 1.1, to: 2.6, ex: [0.6, 0.6, 0] },
      { id: "panel-door-l", name: "Left scissor door and sill", from: -0.6, to: 1.1, half: "l", ex: [0.2, 0.8, 0.6] },
      { id: "panel-door-r", name: "Right scissor door and sill", from: -0.6, to: 1.1, half: "r", ex: [0.2, 0.8, -0.6] },
      { id: "panel-rear", name: "Engine cover and rear wings", from: -2.0, to: -0.6, ex: [-0.3, 0.9, 0] },
      { id: "panel-tail", name: "Tail with Y-shaped lamps", from: -2.6, to: -2.0, ex: [-0.85, 0.2, 0] },
    ],
    note: "Wedge silhouette drawn from published dimensions and reference photographs; not Lamborghini surface data.",
  });
  for (const s of [1, -1]) {
    lamp(b, `headlamp-${s > 0 ? "l" : "r"}`, `Y-signature headlamp, ${s > 0 ? "left" : "right"}`, [2.2, 0.46, s * 0.72], [0.1, 0.02, 0.32], [0.6, 0.65, s * 0.1], "Y-shaped daytime lamp graphic; approximated.");
    lamp(b, `taillamp-${s > 0 ? "l" : "r"}`, `Y-shaped rear lamp, ${s > 0 ? "left" : "right"}`, [-2.45, 0.7, s * 0.62], [0.03, 0.18, 0.05], [-0.85, 0.25, s * 0.05], "Y-shaped rear lamp; approximated.");
  }
  tub(b, { x0: -0.6, x1: 1.1, w: 1.6, floorY: 0.13, sillH: 0.28, name: "Carbon monofuselage", note: revuelto.notes.monocoque.application, basis: "approximate" });
  corners(b, {
    fx, rx, trackF: 1.72, trackR: 1.7, rF, rR, wF: 0.265, wR: 0.345, rimF: 0.254, rimR: 0.267, spokes: 6, discF: 0.205, discR: 0.19, discMat: "ceramic", caliper: "Carbon-ceramic brake caliper",
    suspF: "double-wishbone", suspR: "double-wishbone", suspNoteF: "Suspension geometry not documented in our sources; drawn conceptually.", suspNoteR: "Suspension geometry not documented in our sources; drawn conceptually.", suspBasisF: "conceptual", suspBasisR: "conceptual",
    brakeNote: revuelto.notes["brake-disc"].application, brakeBasis: "approximate", tyreNoteF: "265/35 R20 front tyre size used for proportions (approximate).", tyreNoteR: "345/30 R21 rear tyre size used for proportions (approximate).",
  });
  engineUnits(b, { cx: -0.98, crankY: 0.3, len: 0.74, banks: [-30, 30], deck: 0.24, headH: 0.15, headW: 0.24, blockW: 0.36, name: "L545 naturally aspirated V12", note: revuelto.notes.block.application, basis: "documented", plenum: { name: "Intake plenum", s: [0.68, 0.08, 0.3], y: 0.68, note: "Intake in the V; approximated." } });
  gearbox(b, { name: "8-speed transverse dual-clutch transmission", kind: "gearbox-dct", pos: [-1.6, 0.36, 0], s: [0.34, 0.4, 0.82], note: revuelto.notes["gearbox-dct"].application, basis: "documented", ex: [-0.8, 0.4, 0] });
  motor(b, { id: "rear-motor", name: "Rear P2-P3 motor (on the gearbox)", kind: "mgu", pos: [-1.6, 0.66, 0.15], r: 0.11, h: 0.2, dir: [0, 0, 1], note: revuelto.notes.mgu.application, basis: "approximate", ex: [-0.6, 1.1, 0] });
  for (const s of [1, -1]) motor(b, { id: `front-motor-${s > 0 ? "l" : "r"}`, name: `Front e-axle motor, ${s > 0 ? "left" : "right"}`, pos: [fx, 0.33, s * 0.2], r: 0.12, h: 0.14, dir: [0, 0, s], note: revuelto.notes["e-motor"].application, basis: "documented", ex: [0.35, 0.55, s * 0.35] });
  battery(b, { name: "3.8 kWh battery (central tunnel)", pos: [0.25, 0.24, 0], s: [1.2, 0.2, 0.24], note: revuelto.notes["hv-battery"].application, basis: "approximate", ex: [0, 1.2, 0] });
  b.add({ id: "front-inverter", name: "Front e-axle power electronics", kind: "inverter", system: "hybrid", group: "hybrid", prim: { t: "box", s: [0.22, 0.12, 0.4], bevel: 0.02 }, pos: [fx - 0.32, 0.36, 0], mat: "alu", ex: [0.3, 0.75, 0], stage: 5, basis: "conceptual", note: "Location not documented; conceptual." });
  halfshafts(b, "r", rx, rR, 0.36, 0.74, "Rear drive shafts from the transverse gearbox.", "documented");
  halfshafts(b, "f", fx, rF, 0.28, 0.76, "Front drive shafts from the e-axle motors.", "documented");
  for (const s of [1, -1]) radiator(b, { id: `radiator-${s > 0 ? "l" : "r"}`, name: `Radiator, ${s > 0 ? "left" : "right"} flank`, pos: [-0.85, 0.5, s * 0.86], s: [0.45, 0.05, 0.34], dir: [0, 0, s], note: revuelto.notes.radiator.application, basis: "conceptual", ex: [0, 0.2, s * 0.6] });
  for (const s of [1, -1]) radiator(b, { id: `front-radiator-${s > 0 ? "l" : "r"}`, name: `Front cooler, ${s > 0 ? "left" : "right"}`, pos: [1.95, 0.36, s * 0.62], s: [0.3, 0.05, 0.38], dir: [1, 0.3, 0], note: revuelto.notes.radiator.application, basis: "conceptual", ex: [0.75, 0.2, s * 0.25] });
  exhaustLine(b, { id: "exhaust", name: "Exhaust system", pts: [[-1.3, 0.3, 0.35], [-1.85, 0.5, 0.25], [-2.3, 0.78, 0.0], [-2.46, 0.8, 0.0]], r: 0.05, note: "High central hexagonal outlet; routing approximated.", basis: "approximate" });
  exhaustLine(b, { id: "exhaust-r", name: "Exhaust system, right bank", pts: [[-1.3, 0.3, -0.35], [-1.85, 0.5, -0.25], [-2.3, 0.78, -0.02]], r: 0.05, note: "Routing approximated.", basis: "approximate" });
  silencer(b, { id: "silencer", name: "Rear silencer", pos: [-2.15, 0.62, 0], s: [0.3, 0.22, 0.6], note: "Shape approximated.", basis: "approximate" });
  wing(b, { id: "rear-spoiler", name: "Rear spoiler", kind: "active-aero", x: -2.3, y: 0.94, chord: 0.22, span: 1.4, note: "Rear spoiler on the tail; drawn approximately.", basis: "approximate", mat: "carbon" });
  floorPiece(b, { id: "diffuser", name: "Rear diffuser", kind: "diffuser", pts: [[-1.7, -0.8], [-1.7, 0.8], [-2.45, 0.85], [-2.45, -0.85]], y: 0.16, note: "Large rear diffuser; profile approximated.", basis: "approximate", ex: [-0.6, -0.45, 0] });
  floorPiece(b, { id: "front-splitter", name: "Front splitter", kind: "front-splitter", pts: [[2.45, -0.8], [2.45, 0.8], [2.0, 0.8], [2.0, -0.8]], y: 0.11, note: "Approximated.", basis: "approximate", ex: [0.45, -0.4, 0] });
  const batt: Vec3 = [0.25, 0.26, 0];
  b.flow({ id: "hv-front", kind: "hv", label: "Battery → front e-axle", pts: [batt, [0.9, 0.26, 0], [fx - 0.32, 0.36, 0], [fx, 0.33, 0.2]] });
  b.flow({ id: "hv-rear", kind: "hv", label: "Battery → rear motor", pts: [batt, [-0.5, 0.26, 0], [-1.6, 0.66, 0.15]] });
  b.flow({ id: "hv-charge", kind: "hv", label: "Rear motor charging the battery", pts: [[-1.6, 0.66, 0.15], [-0.5, 0.26, 0], batt] });
  b.flow({ id: "tq-rear", kind: "torque", label: "V12 → gearbox → rear wheels", pts: [[-0.6, 0.3, 0], [-1.35, 0.3, 0], [-1.6, 0.36, 0], [rx, rR, 0.74]] });
  b.flow({ id: "tq-front", kind: "torque", label: "Front motors → front wheels", pts: [[fx, 0.33, 0.2], [fx, rF, 0.76]] });
  b.flow({ id: "regen-front", kind: "hv", label: "Front motors recovering energy", pts: [[fx, 0.33, 0.2], [fx - 0.32, 0.36, 0], [0.9, 0.26, 0], batt] });
  return b.done("vehicle", { pos: [4.8, 2.2, 5.3], target: [0, 0.45, 0] }, "#c8641e");
}

function engineRig() {
  const b = new RigBuilder();
  const { kin, ports } = engineCore(b, {
    n: 12, banks: [-30, 30], bankX: [0.32, 0.3], slotOf: (c) => [c <= 6 ? 0 : 1, (c - 1) % 6], boreMm: 95, strokeMm: 76.4, rodMm: 140, pitch: 0.113,
    firing: [1, 7, 4, 10, 2, 8, 6, 12, 3, 9, 5, 11], firingBasis: "approximate", firingNote: "Representative V12 firing order alternating banks; Lamborghini's order is not given in our sources.",
    rodNote: "Rod length is representative (not published).", intakeSide: (bk) => (bk === 0 ? 1 : -1), injection: "port", redline: 9500, idle: 1000,
    notes: { crankshaft: revuelto.notes.crankshaft.application, piston: revuelto.notes.piston.application, block: revuelto.notes.block.application, head: "Four valves per cylinder, two overhead camshafts per bank.", cylinder: "95 mm bore (Lamborghini)." },
  });
  const xs = kin.cylinders.map((c) => c.x), xmin = Math.min(...xs), xmax = Math.max(...xs);
  plumbing(b, kin, ports, {
    plenum: { name: "Intake plenum", y: ports.deck + 0.3, w: 0.2, note: revuelto.notes.plenum.application, basis: "approximate" },
    collector: (bk) => [xmin - 0.05, -0.02, (bk ? 1 : -1) * 0.34], exhaustOut: (bk) => [xmin - 0.6, 0.06, (bk ? 1 : -1) * 0.2],
    fuelNote: "Fuel delivery: injection type is not documented in our sources, so no injector type is asserted; rail drawn conceptually.",
    drySump: { note: "Lubrication layout not documented in our sources; dry sump drawn conceptually, as on earlier Lamborghini V12s.", basis: "conceptual", pos: [xmax + 0.12, 0.05, -0.3] },
    waterPump: [xmax + 0.1, 0.14, 0.15], output: { x: xmin - 0.12, note: "Engine output at the rear, toward the transverse gearbox." },
    gearbox: { name: "8-speed transverse dual-clutch transmission", kind: "gearbox-dct", pos: [xmin - 0.42, 0.02, 0], s: [0.3, 0.38, 0.8], note: revuelto.notes["gearbox-dct"].application, basis: "documented" },
    extra: (bb) => {
      bb.asm("hybrid", "Hybrid module", "hybrid");
      bb.add({ id: "rear-motor", name: "Rear P2-P3 motor", kind: "mgu", system: "hybrid", group: "hybrid", prim: { t: "group", items: [{ p: { t: "cyl", r: 0.11, h: 0.2, seg: 40 }, o: [0, 0, 0] }, { p: { t: "torus", R: 0.1, r: 0.015 }, o: [0, 0.09, 0], m: "copper" }] }, pos: [xmin - 0.42, 0.3, 0.18], dir: [0, 0, 1], mat: "alu", ex: [-0.3, 0.6, 0.2], stage: 4, anim: { k: "spin", rate: 2 }, basis: "approximate", note: revuelto.notes.mgu.application });
    },
  });
  return b.done("engine", { pos: [1.6, 1.05, 1.7], target: [-0.1, 0.2, 0] }, "#c8641e", kin);
}
