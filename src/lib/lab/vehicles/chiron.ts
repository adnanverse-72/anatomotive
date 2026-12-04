// Bugatti Chiron, 2016–2024. 8.0-litre W16 with four turbochargers in a two-stage sequential system,
// 7-speed dual-clutch gearbox, all-wheel drive, carbon-fibre monocoque, ten radiators, active rear wing.
import { RigBuilder, bodyShell, tub, engineUnits, gearbox, halfshafts, radiator, exhaustLine, silencer, wing, floorPiece, lamp, rodBetween, tubePath } from "../kit";
import { engineCore, plumbing, pipe } from "../engine-kit";
import { corners, tyreR, ACCESSED } from "./common";
import type { VehicleLab } from "../types";

const S = {
  geneva: { id: "geneva", title: "Geneva International Motor Show 2016 (Chiron launch)", url: "https://newsroom.bugatti.com/press-releases/geneva-international-motor-show-2016", publisher: "Bugatti", type: "press-release" as const, accessed: ACCESSED },
  w16: { id: "w16", title: "Bugatti W16 engine: the last of its kind", url: "https://newsroom.bugatti.com/press-releases/bugatti-w16-engine-the-last-of-its-kind", publisher: "Bugatti", type: "press-release" as const, accessed: ACCESSED },
  model: { id: "model", title: "Bugatti Chiron", url: "https://www.bugatti.com/models/chiron", publisher: "Bugatti", type: "manufacturer" as const, accessed: ACCESSED },
  autoblog: { id: "autoblog", title: "11 amazing details behind the Bugatti Chiron", url: "https://www.autoblog.com/photos/amazing-details-bugatti-chiron/", publisher: "Autoblog", type: "publication" as const, accessed: ACCESSED },
  wikiw16: { id: "wikiw16", title: "Bugatti W16 engine", url: "https://en.wikipedia.org/wiki/Bugatti_W16_engine", publisher: "Wikipedia", type: "encyclopedia" as const, accessed: ACCESSED },
  wiki: { id: "wiki", title: "Bugatti Chiron", url: "https://en.wikipedia.org/wiki/Bugatti_Chiron", publisher: "Wikipedia", type: "encyclopedia" as const, accessed: ACCESSED },
};

const fx = 1.32, rx = fx - 2.711;

export const chiron: VehicleLab = {
  slug: "bugatti-chiron",
  name: "Bugatti Chiron",
  marque: "Bugatti",
  modelYear: "2016–2024",
  generation: "Chiron (first generation)",
  powertrain: "ice",
  architecture: "8.0-litre W16, four turbochargers in two stages, 7-speed DCT, all-wheel drive",
  intro: "The Chiron's W16 is effectively two narrow-angle VR8 engines on one crankshaft, fed by four turbochargers that work in two stages. It produces 1,500 PS and 1,600 Nm, and its cooling system uses ten radiators.",
  specs: {
    power: { label: "Power", value: "1,500 PS (1,103 kW)", num: 1103, unit: "kW", source: ["geneva", "wiki"], confidence: "high" },
    engine: { label: "Engine", value: "7,993 cc quad-turbocharged W16", source: ["geneva", "wikiw16"], confidence: "high" },
    torque: { label: "Torque", value: "1,600 Nm (2,000–6,000 rpm)", num: 1600, unit: "Nm", source: ["geneva"], confidence: "high" },
    accel: { label: "0–100 km/h", value: "2.4 s", num: 2.4, unit: "s", source: ["model"], confidence: "high", note: "Manufacturer claim." },
    top: { label: "Top speed", value: "420 km/h (limited)", num: 420, unit: "km/h", source: ["wiki"], confidence: "high" },
    transmission: { label: "Transmission", value: "7-speed dual-clutch", source: ["wiki"], confidence: "high" },
    drivetrain: { label: "Drivetrain", value: "All-wheel drive", source: ["model", "wiki"], confidence: "high" },
    weight: { label: "Weight", value: "Not confirmed by our sources", source: [], confidence: "low", note: "Published kerb weights vary by version and standard; none is confirmed here." },
    bore: { label: "Bore × stroke", value: "86 × 86 mm", source: ["wikiw16"], confidence: "high" },
    category: { label: "Category", value: "Hypercar", source: ["wiki"], confidence: "high" },
  },
  facts: [
    { label: "Engine", value: "W16: two VR8 banks on a common crankshaft, 64 valves", source: ["wikiw16"], confidence: "high" },
    { label: "Turbocharging", value: "Four turbochargers in a two-stage (sequential) system developed for the Chiron", source: ["geneva"], confidence: "high" },
    { label: "Cooling", value: "Ten radiators, including two water/air charge-air heat exchangers and oil coolers for engine, gearbox and rear differential", source: ["autoblog"], confidence: "medium" },
    { label: "Structure", value: "Monocoque made entirely of carbon fibre", source: ["geneva"], confidence: "high" },
    { label: "Aero", value: "Hydraulically adjustable rear wing that also acts as an air brake", source: ["autoblog"], confidence: "high" },
    { label: "Chassis", value: "Adaptive chassis varying ride height, damping and steering by mode", source: ["geneva", "autoblog"], confidence: "high" },
  ],
  sources: Object.values(S),
  notes: {
    "body-panel": { application: "Silhouette drawn from published dimensions and reference photographs: horseshoe grille, C-shaped side line and central fin. Not Bugatti surface data.", basis: "approximate" },
    monocoque: { application: "Carbon-fibre monocoque (Bugatti).", source: ["geneva"], basis: "approximate" },
    block: { application: "W16: two VR8 banks set 90° apart; within each bank the two rows of cylinders are offset at a narrow angle so the engine is very short for its capacity. 7,993 cc, 86 mm bore and stroke.", source: ["wikiw16"], basis: "documented" },
    turbocharger: { application: "Four turbos in a two-stage system: at low engine speed only two turbos are fed exhaust gas; the other two join at higher rpm. This keeps response good despite the size of the turbos.", source: ["geneva"], basis: "approximate" },
    intercooler: { application: "Two water/air charge-air heat exchangers cool the compressed air (Bugatti's radiator count).", source: ["autoblog"], basis: "approximate" },
    radiator: { application: "Part of a ten-radiator cooling system; positions drawn approximately.", source: ["autoblog"], basis: "approximate" },
    "rear-wing": { application: "Hydraulically adjusted rear wing: adjusts downforce and folds up as an air brake under hard braking.", source: ["autoblog"], basis: "approximate" },
    "gearbox-dct": { application: "7-speed dual-clutch transmission behind the engine.", source: ["wiki"], basis: "documented" },
    "prop-shaft": { application: "All-wheel drive: torque reaches the front axle by a shaft from the gearbox. Routing drawn conceptually.", basis: "conceptual" },
    crankshaft: { application: "One crankshaft serves all 16 cylinders. Throw arrangement and firing order are representative.", basis: "approximate" },
    piston: { application: "86 mm bore, 86 mm stroke: a 'square' engine.", source: ["wikiw16"], basis: "approximate" },
    "brake-disc": { application: "Carbon-ceramic brakes; disc sizes drawn approximately.", basis: "approximate" },
    damper: { application: "Adaptive dampers and adjustable ride height are part of Bugatti's adaptive chassis.", source: ["geneva", "autoblog"], basis: "approximate" },
  },
  engineStory: [
    { title: "Two VR8s on one crankshaft", body: "Each half of the W16 is a VR8: eight cylinders in two rows set at a narrow angle, so they share one cylinder head. Two such banks, set 90° apart, drive a single crankshaft. Sixteen cylinders fit in an engine only slightly longer than a V8." },
    { title: "Two-stage turbocharging", body: "With four large turbos, lag would be a problem if all ran at once. At low engine speed the exhaust feeds only two of them; above a threshold flaps open and the other two join. Bugatti credits this sequential system for the Chiron's broad torque plateau of 1,600 Nm from 2,000 to 6,000 rpm." },
    { title: "Cooling 1,500 PS", body: "The engine rejects enormous heat. Bugatti counts ten radiators, including two water/air coolers for the charge air and separate coolers for engine oil, gearbox oil and the rear differential." },
  ],
  status: { specs: "partial", imagery: "renders", exterior3d: true, anatomy: true, exploded: true, engine: true, tested: true, interiorImagery: false },
  build() { return { vehicle: vehicleRig(), engine: engineRig() }; },
};

function vehicleRig() {
  const b = new RigBuilder();
  const rF = tyreR(285, 30, 20), rR = tyreR(355, 25, 21);
  bodyShell(b, {
    body: {
      st: [
        { x: 2.272, y0: 0.18, yb: 0.5, y1: 0.52, w: 0.55, wt: 0.35 }, { x: 2.15, y0: 0.13, yb: 0.62, y1: 0.6, w: 0.86, wt: 0.58 },
        { x: 1.85, y0: 0.11, yb: 0.72, y1: 0.66, w: 0.98, wt: 0.62 }, { x: 1.4, y0: 0.11, yb: 0.78, y1: 0.72, w: 1.015, wt: 0.66 },
        { x: 1.05, y0: 0.11, yb: 0.8, y1: 0.78, w: 1.0, wt: 0.7 }, { x: 0.95, y0: 0.11, yb: 0.8, y1: 0.84, w: 0.99, wt: 0.7, cab: true },
        { x: 0.55, y0: 0.11, yb: 0.81, y1: 1.08, w: 0.96, wt: 0.6, cab: true }, { x: 0.2, y0: 0.11, yb: 0.82, y1: 1.19, w: 0.95, wt: 0.55, cab: true, roof: true },
        { x: -0.2, y0: 0.11, yb: 0.84, y1: 1.212, w: 0.97, wt: 0.54, cab: true, roof: true }, { x: -0.55, y0: 0.12, yb: 0.88, y1: 1.12, w: 1.0, wt: 0.5, cab: true },
        { x: -0.9, y0: 0.12, yb: 0.92, y1: 1.0, w: 1.015, wt: 0.55 }, { x: -1.4, y0: 0.13, yb: 0.93, y1: 0.95, w: 1.019, wt: 0.7 },
        { x: -1.9, y0: 0.17, yb: 0.9, y1: 0.91, w: 1.0, wt: 0.75 }, { x: -2.15, y0: 0.24, yb: 0.86, y1: 0.87, w: 0.96, wt: 0.75 },
        { x: -2.272, y0: 0.3, yb: 0.8, y1: 0.8, w: 0.9, wt: 0.7 },
      ],
      arches: [{ x: fx, r: rF + 0.05, y: rF }, { x: rx, r: rR + 0.05, y: rR }],
    },
    panels: [
      { id: "panel-front", name: "Front bonnet and wings", from: 1.05, to: 2.4, ex: [0.6, 0.6, 0] },
      { id: "panel-door-l", name: "Left door and sill", from: -0.55, to: 1.05, half: "l", ex: [0, 0.05, 0.95] },
      { id: "panel-door-r", name: "Right door and sill", from: -0.55, to: 1.05, half: "r", ex: [0, 0.05, -0.95] },
      { id: "panel-rear", name: "Engine cover and rear wings", from: -1.9, to: -0.55, ex: [-0.3, 0.9, 0] },
      { id: "panel-tail", name: "Tail and diffuser surround", from: -2.4, to: -1.9, ex: [-0.85, 0.2, 0] },
    ],
    note: "Silhouette drawn from published dimensions and reference photographs; not Bugatti surface data.",
  });
  b.add({ id: "grille", name: "Horseshoe grille surround", kind: "body-panel", system: "body", group: "body", ...tubePath([[2.24, 0.24, 0.17], [2.26, 0.44, 0.19], [2.27, 0.53, 0.11], [2.27, 0.55, 0], [2.27, 0.53, -0.11], [2.26, 0.44, -0.19], [2.24, 0.24, -0.17]], 0.018), mat: "alu", ex: [0.7, 0.55, 0], stage: 1, basis: "approximate", note: "Bugatti's horseshoe grille; approximated." });
  for (const s of [1, -1]) {
    b.add({ id: `cline-${s > 0 ? "l" : "r"}`, name: `C-line side curve, ${s > 0 ? "left" : "right"}`, kind: "body-panel", system: "body", group: "body", ...tubePath([[0.62, 0.22, s * 0.99], [0.2, 0.26, s * 1.0], [-0.22, 0.42, s * 1.01], [-0.38, 0.66, s * 1.02], [-0.32, 0.9, s * 0.97], [-0.02, 1.1, s * 0.72], [0.32, 1.17, s * 0.58]], 0.016), mat: "alu", ex: [0, 0.05, s * 0.95], stage: 1, basis: "approximate", note: "The C-shaped side line; approximated." });
    lamp(b, `headlamp-${s > 0 ? "l" : "r"}`, `Quad-element headlamp, ${s > 0 ? "left" : "right"}`, [2.05, 0.6, s * 0.62], [0.08, 0.02, 0.24], [0.6, 0.65, s * 0.1], "Four-element LED headlamps; approximated.");
  }
  lamp(b, "taillamp", "Full-width rear light bar", [-2.26, 0.78, 0], [0.03, 0.025, 1.6], [-0.85, 0.25, 0], "Single LED light bar; approximated.");
  b.add({ id: "fin", name: "Central fin", kind: "body-panel", system: "body", group: "body", prim: { t: "box", s: [0.95, 0.06, 0.02], bevel: 0.008 }, pos: [-0.95, 1.02, 0], mat: "paint", ex: [-0.2, 1.2, 0], stage: 1, basis: "approximate", note: "Central fin along the rear deck; approximated." });
  tub(b, { x0: -0.55, x1: 1.05, w: 1.6, floorY: 0.14, sillH: 0.28, name: "Carbon-fibre monocoque", note: chiron.notes.monocoque.application, basis: "approximate" });
  corners(b, {
    fx, rx, trackF: 1.75, trackR: 1.72, rF, rR, wF: 0.285, wR: 0.355, rimF: 0.254, rimR: 0.267, spokes: 7, discF: 0.21, discR: 0.2, discMat: "ceramic", caliper: "Monobloc brake caliper",
    suspF: "double-wishbone", suspR: "double-wishbone", suspNoteF: "Adaptive chassis with variable ride height and damping (Bugatti). Link geometry drawn conceptually.", suspNoteR: "Adaptive chassis; link geometry drawn conceptually.", suspBasisF: "conceptual", suspBasisR: "conceptual",
    brakeNote: chiron.notes["brake-disc"].application, brakeBasis: "approximate", tyreNoteF: "285/30 R20 front tyre size used for proportions (approximate).", tyreNoteR: "355/25 R21 rear tyre size used for proportions (approximate).",
  });
  engineUnits(b, { cx: -0.9, crankY: 0.36, len: 0.66, banks: [-45, 45], deck: 0.23, headH: 0.15, headW: 0.34, blockW: 0.5, name: "8.0-litre W16", note: chiron.notes.block.application, basis: "documented", plenum: { name: "Intake plenums", s: [0.6, 0.08, 0.36], y: 0.7, note: "Approximated." } });
  b.asm("induction", "Induction", "intake", "powertrain");
  for (const s of [1, -1]) for (const k of [0, 1]) {
    b.add({ id: `turbo-${s > 0 ? "l" : "r"}${k}`, name: `Turbocharger ${k ? "(second stage)" : "(first stage)"}, ${s > 0 ? "left" : "right"}`, kind: "turbocharger", system: "intake", group: "induction", prim: { t: "group", items: [{ p: { t: "torus", R: 0.055, r: 0.038 }, o: [0, -0.045, 0], m: "inconel" }, { p: { t: "torus", R: 0.06, r: 0.034 }, o: [0, 0.05, 0], m: "alu" }] }, pos: [-0.72 - k * 0.32, 0.4, s * 0.5], dir: [0, 0, s], mat: "inconel", ex: [-0.1 * k, 0.4, s * 0.6], stage: 5, anim: { k: "spin", rate: 6 }, basis: "approximate", note: chiron.notes.turbocharger.application });
  }
  for (const s of [1, -1]) radiator(b, { id: `charge-hx-${s > 0 ? "l" : "r"}`, name: `Water/air charge-air cooler, ${s > 0 ? "left" : "right"}`, kind: "intercooler", pos: [-0.9, 0.78, s * 0.34], s: [0.5, 0.05, 0.22], dir: [0, 1, 0], note: chiron.notes.intercooler.application, basis: "approximate", ex: [0, 0.9, s * 0.4] });
  gearbox(b, { name: "7-speed dual-clutch transmission", kind: "gearbox-dct", pos: [-1.55, 0.38, 0], s: [0.55, 0.42, 0.5], note: chiron.notes["gearbox-dct"].application, basis: "documented", ex: [-0.8, 0.4, 0] });
  b.add({ id: "prop-shaft", name: "Propeller shaft to the front axle", kind: "prop-shaft", system: "transmission", group: "transmission", ...rodBetween([-1.3, 0.24, 0.3], [fx - 0.15, 0.3, 0.05], 0.03), mat: "steel", ex: [0, -0.4, 0.4], stage: 5, basis: "conceptual", note: chiron.notes["prop-shaft"].application });
  b.add({ id: "front-diff", name: "Front differential", kind: "differential", system: "transmission", group: "transmission", prim: { t: "box", s: [0.26, 0.24, 0.3], bevel: 0.04 }, pos: [fx, rF, 0], mat: "magnesium", ex: [0.3, 0.5, 0], stage: 5, basis: "conceptual", note: "Front axle drive; unit drawn conceptually." });
  halfshafts(b, "r", rx, rR, 0.26, 0.76, "Rear drive shafts.", "documented");
  halfshafts(b, "f", fx, rF, 0.16, 0.78, "Front drive shafts.", "documented");
  radiator(b, { id: "radiator-c", name: "Front radiator, centre", pos: [1.95, 0.4, 0], s: [0.38, 0.05, 0.6], dir: [1, 0.4, 0], note: chiron.notes.radiator.application, basis: "approximate", ex: [0.8, 0.3, 0] });
  for (const s of [1, -1]) radiator(b, { id: `radiator-${s > 0 ? "l" : "r"}`, name: `Front radiator, ${s > 0 ? "left" : "right"}`, pos: [1.82, 0.36, s * 0.66], s: [0.3, 0.05, 0.34], dir: [1, 0.3, 0], note: chiron.notes.radiator.application, basis: "approximate", ex: [0.75, 0.2, s * 0.3] });
  for (const s of [1, -1]) radiator(b, { id: `oil-cooler-${s > 0 ? "l" : "r"}`, name: `${s > 0 ? "Gearbox" : "Engine"} oil cooler`, kind: "oil-cooler", pos: [-1.6, 0.6, s * 0.86], s: [0.3, 0.05, 0.22], dir: [0, 0, s], note: "Oil cooler; one of the ten radiators. Position approximate.", basis: "approximate", ex: [-0.2, 0.2, s * 0.6] });
  for (const s of [1, -1]) exhaustLine(b, { id: `exhaust-${s > 0 ? "l" : "r"}`, name: `Exhaust, ${s > 0 ? "left" : "right"}`, pts: [[-0.9, 0.36, s * 0.5], [-1.5, 0.3, s * 0.42], [-2.0, 0.36, s * 0.22], [-2.25, 0.42, s * 0.12]], r: 0.05, note: "Central rear outlets; routing approximated.", basis: "approximate" });
  silencer(b, { id: "silencer", name: "Rear silencer and catalysts", pos: [-2.0, 0.42, 0], s: [0.3, 0.22, 0.8], note: "Shape approximated.", basis: "approximate" });
  wing(b, { id: "rear-wing", name: "Active rear wing / air brake", x: -1.95, y: 0.97, chord: 0.36, span: 1.5, note: chiron.notes["rear-wing"].application, basis: "approximate", mat: "carbon" });
  floorPiece(b, { id: "diffuser", name: "Rear diffuser", kind: "diffuser", pts: [[-1.6, -0.8], [-1.6, 0.8], [-2.25, 0.85], [-2.25, -0.85]], y: 0.17, note: "Approximated.", basis: "approximate", ex: [-0.6, -0.45, 0] });
  b.flow({ id: "tq", kind: "torque", label: "Engine → gearbox → all four wheels", pts: [[-0.6, 0.36, 0], [-1.3, 0.38, 0], [-1.55, 0.38, 0], [rx, rR, 0.76]] });
  b.flow({ id: "tq-front", kind: "torque", label: "Torque to the front axle", pts: [[-1.3, 0.24, 0.3], [fx - 0.15, 0.3, 0.05], [fx, rF, 0.78]] });
  b.flow({ id: "air", kind: "coolant", label: "Cooling air", pts: [[2.4, 0.4, 0], [1.95, 0.4, 0], [1.6, 0.7, 0]] });
  return b.done("vehicle", { pos: [4.6, 2.2, 5.2], target: [0, 0.45, 0] }, "#1f3a63");
}

function engineRig() {
  const b = new RigBuilder();
  const pitch = 0.13, st = pitch / 2;
  const { kin, ports } = engineCore(b, {
    n: 16, banks: [-52.5, -37.5, 37.5, 52.5], bankX: [0.2, 0.2 - st, 0.19, 0.19 - st], slotOf: (c) => [Math.floor((c - 1) / 4), (c - 1) % 4], boreMm: 86, strokeMm: 86, rodMm: 140, pitch,
    firing: [1, 9, 5, 13, 2, 10, 6, 14, 3, 11, 7, 15, 4, 12, 8, 16], firingBasis: "approximate", firingNote: "Representative even-firing order alternating the two VR8 banks; Bugatti's order is not given in our sources.",
    rodNote: "Rod length is representative (not published).", intakeSide: (bk) => (bk < 2 ? 1 : -1), injection: "port", redline: 6700, idle: 900,
    notes: { crankshaft: chiron.notes.crankshaft.application, piston: chiron.notes.piston.application, block: chiron.notes.block.application, head: "Each VR8 bank has one cylinder head covering both offset rows; 64 valves in total.", cylinder: "86 mm bore (Bugatti / Wikipedia)." },
  });
  const xs = kin.cylinders.map((c) => c.x), xmin = Math.min(...xs), xmax = Math.max(...xs);
  const tz = 0.5, ty = 0.05;
  plumbing(b, kin, ports, {
    plenum: { name: "Intake plenum", y: ports.deck + 0.34, w: 0.24, perBank: true, z: 0.16, note: "Approximated.", basis: "approximate" },
    collector: (bk) => [bk < 2 ? xmax - 0.05 : xmin + 0.05, ty, (bk < 2 ? -1 : 1) * tz],
    exhaustOut: (bk) => [xmin - 0.55, ty - 0.05, (bk < 2 ? -1 : 1) * 0.25],
    turbos: [
      { bank: 0, pos: [xmax - 0.05, ty, -tz], axis: [0, 1, 0], name: "Turbocharger 1 (first stage), right", ex: [0.1, 0, -0.45] },
      { bank: 0, pos: [xmin + 0.02, ty, -tz], axis: [0, 1, 0], name: "Turbocharger 2 (second stage), right", ex: [-0.1, 0, -0.45] },
      { bank: 2, pos: [xmax - 0.05, ty, tz], axis: [0, 1, 0], name: "Turbocharger 3 (first stage), left", ex: [0.1, 0, 0.45] },
      { bank: 2, pos: [xmin + 0.02, ty, tz], axis: [0, 1, 0], name: "Turbocharger 4 (second stage), left", ex: [-0.1, 0, 0.45] },
    ],
    turboNote: chiron.notes.turbocharger.application, turboBasis: "approximate",
    intercoolers: [
      { id: "ic-r", name: "Water/air charge-air cooler, right", pos: [(xmin + xmax) / 2, ports.deck + 0.22, -0.42], s: [0.5, 0.05, 0.18], dir: [0, 0, -1], note: chiron.notes.intercooler.application, basis: "approximate", ex: [0, 0.3, -0.5], feeds: [0, 1] },
      { id: "ic-l", name: "Water/air charge-air cooler, left", pos: [(xmin + xmax) / 2, ports.deck + 0.22, 0.42], s: [0.5, 0.05, 0.18], dir: [0, 0, 1], note: chiron.notes.intercooler.application, basis: "approximate", ex: [0, 0.3, 0.5], feeds: [2, 3] },
    ],
    fuelNote: "Fuel injection details are not given in our sources; rail drawn conceptually.",
    drySump: { note: "Dry-sump lubrication is widely reported for the W16; tank position conceptual.", basis: "conceptual", pos: [xmax + 0.14, 0.05, -0.32] },
    waterPump: [xmax + 0.1, 0.14, 0.15], output: { x: xmin - 0.14, note: "Engine output to the 7-speed dual-clutch gearbox." },
    gearbox: { name: "7-speed dual-clutch transmission", kind: "gearbox-dct", pos: [xmin - 0.55, 0.02, 0], s: [0.55, 0.4, 0.46], note: chiron.notes["gearbox-dct"].application, basis: "documented" },
    extra: (bb) => pipe(bb, { id: "prop-out", name: "Front-axle output", kind: "prop-shaft", system: "transmission", group: "transmission", pts: [[xmin - 0.4, -0.12, 0.26], [xmax + 0.4, -0.1, 0.32]], r: 0.025, mat: "steel", ex: [0, -0.4, 0.3], stage: 4, basis: "conceptual", note: chiron.notes["prop-shaft"].application }),
  });
  return b.done("engine", { pos: [1.7, 1.1, 1.8], target: [-0.1, 0.2, 0] }, "#1f3a63", kin);
}
