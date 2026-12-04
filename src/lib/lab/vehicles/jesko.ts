// Koenigsegg Jesko (Attack), 2021–. 5.0-litre twin-turbo flat-plane V8 (1,280 hp petrol / 1,600 hp E85),
// 9-speed Light Speed Transmission with multiple wet clutches, rear-wheel drive, top-mounted active rear wing.
import { RigBuilder, bodyShell, tub, engineUnits, gearbox, halfshafts, radiator, exhaustLine, silencer, wing, floorPiece, lamp, rodBetween } from "../kit";
import { engineCore, plumbing } from "../engine-kit";
import { corners, tyreR, ACCESSED } from "./common";
import type { VehicleLab } from "../types";

const S = {
  attack: { id: "attack", title: "Technical specifications: Jesko Attack", url: "https://www.koenigsegg.com/technical-specifications-jesko-attack", publisher: "Koenigsegg", type: "manufacturer" as const, accessed: ACCESSED },
  absolut: { id: "absolut", title: "Technical specifications: Jesko Absolut", url: "https://www.koenigsegg.com/technical-specifications-jesko-absolut", publisher: "Koenigsegg", type: "manufacturer" as const, accessed: ACCESSED },
  model: { id: "model", title: "Koenigsegg Jesko", url: "https://www.koenigsegg.com/model/jesko-attack", publisher: "Koenigsegg", type: "manufacturer" as const, accessed: ACCESSED },
  drive: { id: "drive", title: "Koenigsegg Jesko: a Swedish 'megacar' with 1,600 hp, 7 clutches", url: "https://www.thedrive.com/news/26777/koenigsegg-jesko-a-swedish-megacar-with-1600-hp-seven-clutches-and-300-mph-top-speed", publisher: "The Drive", type: "publication" as const, accessed: ACCESSED },
  wiki: { id: "wiki", title: "Koenigsegg Jesko", url: "https://en.wikipedia.org/wiki/Koenigsegg_Jesko", publisher: "Wikipedia", type: "encyclopedia" as const, accessed: ACCESSED },
  topgear: { id: "topgear", title: "Koenigsegg Jesko review", url: "https://www.topgear.com/car-reviews/koenigsegg/jesko", publisher: "Top Gear", type: "publication" as const, accessed: ACCESSED },
};

const fx = 1.283, rx = fx - 2.7;

export const jesko: VehicleLab = {
  slug: "koenigsegg-jesko",
  name: "Koenigsegg Jesko",
  marque: "Koenigsegg",
  modelYear: "2021–present",
  generation: "Jesko Attack (first generation)",
  powertrain: "ice",
  architecture: "5.0-litre twin-turbo flat-plane V8 (flex-fuel), 9-speed multi-clutch LST, rear-wheel drive",
  intro: "Koenigsegg's track-oriented hypercar uses a twin-turbo flat-plane V8 that makes 1,280 hp on petrol and 1,600 hp on E85, and an in-house nine-speed gearbox that uses multiple wet clutches to jump directly to any gear.",
  specs: {
    power: { label: "Power", value: "1,280 hp (petrol) / 1,600 hp (E85)", num: 1193, unit: "kW", source: ["attack"], confidence: "high", note: "E85 output; E85 availability depends on the market." },
    engine: { label: "Engine", value: "5.0-litre twin-turbo V8, flat-plane crankshaft, 8,500 rpm redline", source: ["attack", "absolut"], confidence: "high" },
    torque: { label: "Torque", value: "1,500 Nm at 5,100 rpm", num: 1500, unit: "Nm", source: ["attack", "topgear"], confidence: "high" },
    accel: { label: "0–100 km/h", value: "Not published", source: [], confidence: "low" },
    top: { label: "Top speed", value: "Not published for the Attack", source: [], confidence: "low", note: "The low-drag Jesko Absolut is the top-speed variant." },
    transmission: { label: "Transmission", value: "9-speed Light Speed Transmission (LST), multi-clutch", source: ["attack", "drive"], confidence: "high" },
    drivetrain: { label: "Drivetrain", value: "Rear-wheel drive", source: ["wiki"], confidence: "high" },
    weight: { label: "Weight", value: "1,420 kg (kerb)", num: 1420, unit: "kg", source: ["attack"], confidence: "medium" },
    bore: { label: "Bore × stroke", value: "92 × 95.25 mm", source: ["attack", "absolut"], confidence: "high" },
    downforce: { label: "Downforce", value: "1,400 kg (maximum)", source: ["attack"], confidence: "high" },
    category: { label: "Category", value: "Track-focused hypercar", source: ["model"], confidence: "high" },
  },
  facts: [
    { label: "Engine", value: "Twin-turbo V8, flat-plane crankshaft weighing 12.5 kg, dry-sump lubrication, double overhead camshafts", source: ["absolut", "attack"], confidence: "high" },
    { label: "Fuel", value: "Flex-fuel: 1,280 hp on petrol, 1,600 hp on E85", source: ["attack"], confidence: "high" },
    { label: "Gearbox", value: "LST: nine forward gears, several wet multi-disc clutches (seven reported), three shafts, no synchromesh", source: ["attack", "drive"], confidence: "high" },
    { label: "Aero", value: "Active top-mounted twin-profile rear wing; enlarged front splitter with active underbody flaps", source: ["attack"], confidence: "high" },
    { label: "Suspension", value: "Koenigsegg 'Triplex' dampers front and rear with Öhlins dampers", source: ["wiki", "topgear"], confidence: "medium" },
  ],
  sources: Object.values(S),
  notes: {
    "body-panel": { application: "Silhouette drawn from published dimensions and reference photographs. Not Koenigsegg surface data.", basis: "approximate" },
    monocoque: { application: "Carbon-fibre structure; the construction details are not described in our sources, so the tub is drawn conceptually.", basis: "conceptual" },
    block: { application: "5.0-litre V8 with a flat-plane crankshaft, dry-sump lubrication and double overhead camshafts; 92 mm bore, 95.25 mm stroke. Runs on petrol or E85.", source: ["absolut", "attack"], basis: "documented" },
    crankshaft: { application: "Flat-plane crankshaft weighing 12.5 kg, described by Koenigsegg as the lightest V8 crankshaft. A light, flat-plane crank lets the engine change speed quickly and rev to 8,500 rpm. Firing order shown is representative.", source: ["attack"], basis: "approximate" },
    "gearbox-lst": { application: "Light Speed Transmission: nine gears, three shafts and several wet multi-disc clutches (seven reported), with no synchro rings. Any gear can be selected directly, so a jump from 7th to 4th is a single event.", source: ["attack", "drive"], basis: "documented" },
    turbocharger: { application: "Two turbochargers; their exact location in the car is drawn approximately.", basis: "approximate" },
    "rear-wing": { application: "Active, top-mounted twin-profile rear wing, part of up to 1,400 kg of downforce.", source: ["attack"], basis: "approximate" },
    "front-splitter": { application: "Enlarged front splitter with active underbody flaps.", source: ["attack"], basis: "approximate" },
    damper: { application: "Triplex suspension: a third, horizontally mounted damper links left and right sides to resist squat and support the car under aerodynamic load, combined with Öhlins dampers.", source: ["wiki", "topgear"], basis: "approximate" },
    piston: { application: "92 mm bore, 95.25 mm stroke: a slightly long-stroke V8, unusual for an 8,500 rpm engine.", source: ["absolut"], basis: "approximate" },
    "dry-sump-tank": { application: "Dry-sump lubrication (Koenigsegg). Tank position drawn conceptually.", source: ["absolut"], basis: "conceptual" },
    radiator: { application: "Radiator positions not documented in our sources; drawn conceptually.", basis: "conceptual" },
    "brake-disc": { application: "Carbon-ceramic brakes; disc sizes drawn approximately.", basis: "approximate" },
  },
  engineStory: [
    { title: "Flat-plane, twin-turbo, flex-fuel", body: "The V8's crank pins are 180° apart, so each bank fires evenly on its own; this helps the exhaust pulses that drive the turbos and allows a very light crank. On E85, whose cooling effect and knock resistance allow more boost, output rises from 1,280 to 1,600 hp." },
    { title: "A gearbox without sequence", body: "A conventional dual-clutch gearbox pre-selects the next gear. Koenigsegg's LST instead has several clutches so that any of nine gears can be engaged directly. The driver can jump straight to the ideal gear rather than stepping through the ones in between." },
  ],
  status: { specs: "partial", imagery: "renders", exterior3d: true, anatomy: true, exploded: true, engine: true, tested: true, interiorImagery: false },
  build() { return { vehicle: vehicleRig(), engine: engineRig() }; },
};

function vehicleRig() {
  const b = new RigBuilder();
  const rF = tyreR(265, 35, 20), rR = tyreR(325, 30, 21);
  bodyShell(b, {
    body: {
      st: [
        { x: 2.313, y0: 0.12, yb: 0.3, y1: 0.3, w: 0.7, wt: 0.45 }, { x: 2.15, y0: 0.1, yb: 0.47, y1: 0.44, w: 0.92, wt: 0.6 },
        { x: 1.8, y0: 0.1, yb: 0.63, y1: 0.56, w: 1.0, wt: 0.62 }, { x: 1.3, y0: 0.1, yb: 0.73, y1: 0.66, w: 1.015, wt: 0.62 },
        { x: 1.0, y0: 0.1, yb: 0.76, y1: 0.74, w: 1.0, wt: 0.66 }, { x: 0.9, y0: 0.1, yb: 0.77, y1: 0.8, w: 0.99, wt: 0.66, cab: true },
        { x: 0.5, y0: 0.1, yb: 0.78, y1: 1.05, w: 0.96, wt: 0.58, cab: true }, { x: 0.1, y0: 0.1, yb: 0.8, y1: 1.19, w: 0.95, wt: 0.54, cab: true, roof: true },
        { x: -0.3, y0: 0.1, yb: 0.83, y1: 1.21, w: 0.97, wt: 0.52, cab: true, roof: true }, { x: -0.65, y0: 0.11, yb: 0.86, y1: 1.12, w: 0.99, wt: 0.48, cab: true },
        { x: -1.0, y0: 0.11, yb: 0.9, y1: 1.0, w: 1.01, wt: 0.5 }, { x: -1.5, y0: 0.12, yb: 0.9, y1: 0.94, w: 1.015, wt: 0.62 },
        { x: -1.95, y0: 0.15, yb: 0.88, y1: 0.9, w: 0.99, wt: 0.7 }, { x: -2.313, y0: 0.24, yb: 0.8, y1: 0.82, w: 0.92, wt: 0.68 },
      ],
      arches: [{ x: fx, r: rF + 0.05, y: rF }, { x: rx, r: rR + 0.05, y: rR }],
    },
    panels: [
      { id: "panel-front", name: "Front bonnet and wings", from: 1.0, to: 2.4, ex: [0.6, 0.6, 0] },
      { id: "panel-door-l", name: "Left dihedral door and sill", from: -0.65, to: 1.0, half: "l", ex: [0.2, 0.75, 0.75] },
      { id: "panel-door-r", name: "Right dihedral door and sill", from: -0.65, to: 1.0, half: "r", ex: [0.2, 0.75, -0.75] },
      { id: "panel-rear", name: "Rear clamshell", from: -1.95, to: -0.65, ex: [-0.3, 0.9, 0] },
      { id: "panel-tail", name: "Tail", from: -2.4, to: -1.95, ex: [-0.85, 0.2, 0] },
    ],
    note: "Silhouette drawn from published dimensions and reference photographs; not Koenigsegg surface data.",
  });
  for (const s of [1, -1]) {
    lamp(b, `headlamp-${s > 0 ? "l" : "r"}`, `Headlamp, ${s > 0 ? "left" : "right"}`, [2.1, 0.46, s * 0.7], [0.1, 0.02, 0.28], [0.6, 0.65, s * 0.1], "Approximated.");
    lamp(b, `taillamp-${s > 0 ? "l" : "r"}`, `Rear lamp, ${s > 0 ? "left" : "right"}`, [-2.3, 0.72, s * 0.62], [0.03, 0.05, 0.22], [-0.85, 0.25, s * 0.05], "Approximated.");
  }
  tub(b, { x0: -0.65, x1: 1.0, w: 1.6, floorY: 0.13, sillH: 0.28, name: "Carbon-fibre tub", note: jesko.notes.monocoque.application, basis: "conceptual" });
  corners(b, {
    fx, rx, trackF: 1.72, trackR: 1.68, rF, rR, wF: 0.265, wR: 0.325, rimF: 0.254, rimR: 0.267, spokes: 10, discF: 0.205, discR: 0.19, discMat: "ceramic", caliper: "Brake caliper",
    suspF: "double-wishbone", suspR: "double-wishbone", suspNoteF: "Link geometry drawn conceptually; dampers are Öhlins with a Triplex third damper.", suspNoteR: "Link geometry drawn conceptually; dampers are Öhlins with a Triplex third damper.", suspBasisF: "conceptual", suspBasisR: "conceptual",
    brakeNote: jesko.notes["brake-disc"].application, brakeBasis: "approximate", tyreNoteF: "265/35 R20 front tyre size used for proportions (approximate).", tyreNoteR: "325/30 R21 rear tyre size used for proportions (approximate).",
  });
  for (const [x, nm] of [[fx + 0.12, "front"], [rx + 0.14, "rear"]] as const) b.add({ id: `triplex-${nm}`, name: `Triplex third damper, ${nm}`, kind: "damper", system: "suspension", group: "suspension", ...rodBetween([x, 0.6, -0.38], [x, 0.6, 0.38], 0.03), mat: "black", ex: [0, 0.55, 0], stage: 3, basis: "approximate", note: jesko.notes.damper.application });
  engineUnits(b, { cx: -1.0, crankY: 0.32, len: 0.5, banks: [-45, 45], deck: 0.26, headH: 0.15, headW: 0.24, blockW: 0.42, name: "5.0-litre twin-turbo V8", note: jesko.notes.block.application, basis: "documented", plenum: { name: "Carbon intake plenum", s: [0.42, 0.09, 0.3], y: 0.7, note: "Approximated." } });
  b.asm("induction", "Induction", "intake", "powertrain");
  for (const s of [1, -1]) b.add({ id: `turbo-${s > 0 ? "l" : "r"}`, name: `Turbocharger, ${s > 0 ? "left" : "right"}`, kind: "turbocharger", system: "intake", group: "induction", prim: { t: "group", items: [{ p: { t: "torus", R: 0.055, r: 0.038 }, o: [0, -0.045, 0], m: "inconel" }, { p: { t: "torus", R: 0.06, r: 0.034 }, o: [0, 0.05, 0], m: "alu" }] }, pos: [-1.3, 0.5, s * 0.42], dir: [0, 0, s], mat: "inconel", ex: [-0.2, 0.5, s * 0.6], stage: 5, anim: { k: "spin", rate: 6 }, basis: "approximate", note: jesko.notes.turbocharger.application });
  gearbox(b, { name: "9-speed Light Speed Transmission (LST)", kind: "gearbox-lst", pos: [-1.65, 0.36, 0], s: [0.55, 0.38, 0.44], note: jesko.notes["gearbox-lst"].application, basis: "documented", ex: [-0.8, 0.4, 0] });
  halfshafts(b, "r", rx, rR, 0.24, 0.72, "Rear drive shafts.", "documented");
  for (const s of [1, -1]) radiator(b, { id: `radiator-${s > 0 ? "l" : "r"}`, name: `Front radiator, ${s > 0 ? "left" : "right"}`, pos: [1.8, 0.36, s * 0.6], s: [0.3, 0.05, 0.4], dir: [1, 0.35, 0], note: jesko.notes.radiator.application, basis: "conceptual", ex: [0.75, 0.2, s * 0.25] });
  for (const s of [1, -1]) radiator(b, { id: `side-cooler-${s > 0 ? "l" : "r"}`, name: `Side cooler, ${s > 0 ? "left" : "right"}`, kind: "intercooler", pos: [-0.85, 0.55, s * 0.86], s: [0.42, 0.05, 0.3], dir: [0, 0, s], note: "Charge-air / auxiliary cooling; positions not documented, drawn conceptually.", basis: "conceptual", ex: [0, 0.2, s * 0.6] });
  exhaustLine(b, { id: "exhaust", name: "Exhaust", pts: [[-1.3, 0.45, 0.35], [-1.95, 0.6, 0.2], [-2.3, 0.74, 0.0]], r: 0.05, note: "Central upper outlet; routing approximated.", basis: "approximate" });
  exhaustLine(b, { id: "exhaust-r", name: "Exhaust, right", pts: [[-1.3, 0.45, -0.35], [-1.95, 0.6, -0.2], [-2.3, 0.74, -0.02]], r: 0.05, note: "Routing approximated.", basis: "approximate" });
  silencer(b, { id: "silencer", name: "Rear silencer", pos: [-2.05, 0.6, 0], s: [0.28, 0.2, 0.55], note: "Approximated.", basis: "approximate" });
  wing(b, { id: "rear-wing", name: "Active twin-profile rear wing", x: -2.02, y: 1.28, chord: 0.38, span: 1.7, note: jesko.notes["rear-wing"].application, basis: "approximate", endplates: 0.24, struts: [{ z: 0.36, y0: 0.9 }, { z: -0.36, y0: 0.9 }] });
  wing(b, { id: "rear-wing-upper", name: "Upper wing element", kind: "active-aero", x: -2.14, y: 1.38, chord: 0.18, span: 1.66, tilt: 12, note: jesko.notes["rear-wing"].application, basis: "approximate", ex: [-0.4, 1.2, 0] });
  floorPiece(b, { id: "front-splitter", name: "Enlarged front splitter with active flaps", kind: "front-splitter", pts: [[2.4, -0.85], [2.4, 0.85], [1.85, 0.85], [1.85, -0.85]], y: 0.1, note: jesko.notes["front-splitter"].application, basis: "approximate", ex: [0.45, -0.4, 0] });
  floorPiece(b, { id: "diffuser", name: "Rear diffuser", kind: "diffuser", pts: [[-1.7, -0.8], [-1.7, 0.8], [-2.3, 0.85], [-2.3, -0.85]], y: 0.16, note: "Approximated.", basis: "approximate", ex: [-0.6, -0.45, 0] });
  b.flow({ id: "tq", kind: "torque", label: "Engine → LST → rear wheels", pts: [[-0.75, 0.32, 0], [-1.35, 0.34, 0], [-1.65, 0.36, 0], [rx, rR, 0.72]] });
  return b.done("vehicle", { pos: [4.6, 2.2, 5.2], target: [0, 0.5, 0] }, "#dcdad4");
}

function engineRig() {
  const b = new RigBuilder();
  const { kin, ports } = engineCore(b, {
    n: 8, banks: [-45, 45], bankX: [0.17, 0.15], slotOf: (c) => [c <= 4 ? 0 : 1, (c - 1) % 4], boreMm: 92, strokeMm: 95.25, rodMm: 150, pitch: 0.11,
    firing: [1, 5, 3, 7, 4, 8, 2, 6], firingBasis: "approximate", firingNote: "Firing order alternates banks as a flat-plane V8 requires; Koenigsegg's numbering and order are not in our sources.",
    rodNote: "Rod length is representative (not published).", intakeSide: (bk) => (bk === 0 ? 1 : -1), injection: "port", redline: 8500, idle: 1000,
    notes: { crankshaft: jesko.notes.crankshaft.application, piston: jesko.notes.piston.application, block: jesko.notes.block.application, head: "Double overhead camshafts, four valves per cylinder.", cylinder: "92 mm bore (Koenigsegg)." },
  });
  const xs = kin.cylinders.map((c) => c.x), xmin = Math.min(...xs), xmax = Math.max(...xs);
  const tz = 0.4, ty = 0.18;
  plumbing(b, kin, ports, {
    plenum: { name: "Carbon intake plenum", y: ports.deck + 0.3, w: 0.2, note: "Approximated.", basis: "approximate" },
    collector: (bk) => [xmin - 0.05, ty, (bk ? 1 : -1) * tz], exhaustOut: (bk) => [xmin - 0.55, ty + 0.1, (bk ? 1 : -1) * 0.2],
    turbos: [
      { bank: 0, pos: [xmin - 0.05, ty, -tz], axis: [0, 1, 0], name: "Turbocharger, right", ex: [-0.1, 0.1, -0.4] },
      { bank: 1, pos: [xmin - 0.05, ty, tz], axis: [0, 1, 0], name: "Turbocharger, left", ex: [-0.1, 0.1, 0.4] },
    ],
    turboNote: jesko.notes.turbocharger.application, turboBasis: "approximate",
    intercoolers: [
      { id: "ic-r", name: "Charge-air cooler, right", pos: [xmax, 0.25, -0.46], s: [0.32, 0.05, 0.22], dir: [0, 0, -1], note: "Intercooler type and location not documented; conceptual.", basis: "conceptual", ex: [0, 0.2, -0.5], feeds: [0] },
      { id: "ic-l", name: "Charge-air cooler, left", pos: [xmax, 0.25, 0.46], s: [0.32, 0.05, 0.22], dir: [0, 0, 1], note: "Intercooler type and location not documented; conceptual.", basis: "conceptual", ex: [0, 0.2, 0.5], feeds: [1] },
    ],
    fuelNote: "Flex-fuel system (petrol or E85). Injection hardware is not detailed in our sources; rail drawn conceptually.",
    drySump: { note: jesko.notes["dry-sump-tank"].application, basis: "conceptual", pos: [xmax + 0.12, 0.05, -0.3] },
    waterPump: [xmax + 0.1, 0.14, 0.15], output: { x: xmin - 0.12, note: "Engine output to the LST." },
    gearbox: { name: "9-speed Light Speed Transmission", kind: "gearbox-lst", pos: [xmin - 0.5, 0.02, 0], s: [0.5, 0.38, 0.42], note: jesko.notes["gearbox-lst"].application, basis: "documented" },
  });
  return b.done("engine", { pos: [1.4, 1.0, 1.5], target: [-0.1, 0.2, 0] }, "#dcdad4", kin);
}
