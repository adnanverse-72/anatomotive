// Ferrari SF90 Stradale (F173), 2019–. Plug-in hybrid: 3.9-litre twin-turbo 90° V8 (F154 FA), one
// motor (MGUK) between engine and 8-speed DCT, two front motors (RAC-e axle), 7.9 kWh battery.
import { RigBuilder, bodyShell, tub, engineUnits, gearbox, halfshafts, motor, battery, radiator, exhaustLine, silencer, wing, floorPiece, lamp, v } from "../kit";
import { engineCore, pipe, turbo, core, boxPart, cylPart } from "../engine-kit";
import { corners, tyreR, ACCESSED } from "./common";
import type { VehicleLab, Vec3 } from "../types";

const S = {
  ferrari: { id: "ferrari", title: "SF90 Stradale powertrain", url: "https://ferrari.com/en-EN/auto/sf90-stradale/share/powertrain/slider-engine", publisher: "Ferrari", type: "manufacturer" as const, accessed: ACCESSED },
  aero: { id: "aero", title: "The aerodynamics of the SF90 Stradale", url: "https://www.ferrari.com/en-CA/magazine/articles/the-aerodynamics-of-the-sf90-stradale", publisher: "Ferrari Magazine", type: "manufacturer" as const, accessed: ACCESSED },
  wiki: { id: "wiki", title: "Ferrari SF90 Stradale", url: "https://en.wikipedia.org/wiki/Ferrari_SF90_Stradale", publisher: "Wikipedia", type: "encyclopedia" as const, accessed: ACCESSED },
  motor1: { id: "motor1", title: "Ferrari SF90 Stradale unveiled: a hyper hybrid with 986 horsepower", url: "https://www.motor1.com/news/352073/ferrari-sf90-stradale-details-unveiled/", publisher: "Motor1", type: "publication" as const, accessed: ACCESSED },
  insideevs: { id: "insideevs", title: "Ferrari SF90 Stradale YASA electric motors", url: "https://insideevs.com/news/352364/ferrari-sf90-stradale-yasa-electric-motors/", publisher: "InsideEVs", type: "publication" as const, accessed: ACCESSED },
  vdi: { id: "vdi", title: "Ferrari reveals the dynamics innovations in its new SF90 flagship", url: "https://www.vehicledynamicsinternational.com/news/oem-news/ferrari-reveals-the-dynamics-innovations-in-its-new-sf90-flagship.html", publisher: "Vehicle Dynamics International", type: "publication" as const, accessed: ACCESSED },
  autodata: { id: "autodata", title: "Ferrari SF90 Stradale technical data", url: "https://www.auto-data.net/en/compare&carId1=37432&carId2=&carId3=", publisher: "auto-data.net", type: "database" as const, accessed: ACCESSED },
  autoexpress: { id: "autoexpress", title: "New Ferrari hybrid supercar", url: "https://www.autoexpress.co.uk/ferrari/106214/new-ferrari-hybrid-supercar-to-be-revealed-at-the-end-of-the-month", publisher: "Auto Express", type: "publication" as const, accessed: ACCESSED },
};

const fx = 1.285, rx = fx - 2.65; // overall length 4,710 mm

export const sf90: VehicleLab = {
  slug: "ferrari-sf90-stradale",
  name: "Ferrari SF90 Stradale",
  marque: "Ferrari",
  modelYear: "2019–present",
  generation: "F173 (first generation)",
  powertrain: "hybrid",
  architecture: "3.9-litre twin-turbo 90° V8 + three electric motors, plug-in hybrid, electric front axle",
  intro: "Ferrari's first series-production plug-in hybrid. A mid-mounted twin-turbo V8 drives the rear wheels through an 8-speed dual-clutch gearbox, with an electric motor between engine and gearbox; two more motors drive the front wheels, making it Ferrari's first all-wheel-drive mid-engined car.",
  specs: {
    power: { label: "System power", value: "1,000 CV (735 kW)", num: 735, unit: "kW", source: ["wiki", "motor1"], confidence: "high", note: "Combined engine and electric output." },
    engine: { label: "Engine", value: "3,990 cc twin-turbo 90° V8 (F154 FA), 780 CV", source: ["ferrari", "vdi", "wiki"], confidence: "high" },
    torque: { label: "Engine torque", value: "800 Nm", num: 800, unit: "Nm", source: ["wiki"], confidence: "medium", note: "Engine figure as cited by Wikipedia." },
    accel: { label: "0–100 km/h", value: "2.5 s", num: 2.5, unit: "s", source: ["wiki"], confidence: "high", note: "Manufacturer claim." },
    accel200: { label: "0–200 km/h", value: "6.7 s", num: 6.7, unit: "s", source: ["wiki"], confidence: "high" },
    top: { label: "Top speed", value: "340 km/h", num: 340, unit: "km/h", source: ["wiki"], confidence: "high" },
    transmission: { label: "Transmission", value: "8-speed dual-clutch", source: ["wiki", "motor1"], confidence: "high" },
    drivetrain: { label: "Drivetrain", value: "All-wheel drive (electric front axle)", source: ["motor1", "insideevs"], confidence: "high" },
    weight: { label: "Weight", value: "1,600 kg", num: 1600, unit: "kg", source: ["wiki"], confidence: "medium", note: "As cited; Ferrari quotes a lower dry weight, and spec databases list higher kerb weights." },
    battery: { label: "Battery", value: "7.9 kWh lithium-ion", source: ["wiki", "autoexpress"], confidence: "high" },
    bore: { label: "Bore × stroke", value: "88 × 82 mm", source: ["autodata"], confidence: "medium", note: "One database lists an 83 mm stroke." },
    category: { label: "Category", value: "Plug-in hybrid hypercar", source: ["wiki"], confidence: "high" },
  },
  facts: [
    { label: "Engine", value: "90° twin-turbo V8 with dry-sump lubrication", source: ["vdi"], confidence: "high" },
    { label: "Rear motor (MGUK)", value: "Between the engine and the 8-speed dual-clutch gearbox", source: ["motor1"], confidence: "high" },
    { label: "Front axle (RAC-e)", value: "Two motors, each driving one front wheel independently", source: ["motor1", "insideevs"], confidence: "high" },
    { label: "Electric motors", value: "Axial-flux motors supplied by YASA", source: ["insideevs"], confidence: "medium" },
    { label: "Battery position", value: "Behind the rear bulkhead (cabin)", source: ["autoexpress"], confidence: "medium" },
    { label: "Aero", value: "Patented active rear 'shut-off Gurney'; vortex generators under the front of the car", source: ["aero"], confidence: "high" },
  ],
  sources: Object.values(S),
  notes: {
    "body-panel": { application: "Silhouette drawn from published length, width, height and wheelbase and reference photographs: cab-forward cockpit, low nose and short rear deck. Not Ferrari's surface data.", basis: "approximate" },
    monocoque: { application: "The SF90's structure is not described in the sources used here, so it is drawn as a conceptual tub to show where the cabin structure sits.", basis: "conceptual" },
    block: { application: "F154 FA: 3,990 cc 90° V8 mounted longitudinally behind the cabin, twin-turbocharged, dry-sump lubricated.", source: ["vdi", "wiki"], basis: "documented" },
    head: { application: "Four valves per cylinder are standard practice for this engine family; port and chamber geometry are not public.", basis: "approximate" },
    plenum: { application: "Intake plenum sits on top of the V between the banks. Shape approximated.", basis: "approximate" },
    "gearbox-dct": { application: "8-speed dual-clutch transmission behind the engine, with the MGUK motor fitted between the engine and gearbox. Because the front motors provide reverse, the gearbox needs no reverse gear (as reported at launch).", source: ["motor1", "wiki"], basis: "documented" },
    mgu: { application: "MGUK: an axial-flux motor between engine and gearbox that adds torque at the rear, starts the engine and charges the battery.", source: ["motor1", "insideevs"], basis: "documented" },
    "e-motor": { application: "Front axle (RAC-e): two motors, one per front wheel, allowing independent torque to each wheel for torque vectoring and electric-only driving.", source: ["motor1", "insideevs"], basis: "documented" },
    "hv-battery": { application: "7.9 kWh lithium-ion battery; reported as positioned behind the cabin's rear bulkhead. Shape and exact position approximated.", source: ["autoexpress", "wiki"], basis: "approximate" },
    turbocharger: { application: "Two turbochargers, one per bank. Their exact location in the car is drawn approximately.", source: ["wiki"], basis: "approximate" },
    intercooler: { application: "Charge-air cooling is required on this engine; the cooler type and location are not documented in our sources.", basis: "conceptual" },
    radiator: { application: "Front-mounted radiators ahead of the front wheels (Ferrari describes this layout for the SF90 XX; drawn approximately for the SF90 Stradale).", basis: "approximate" },
    "rear-wing": { application: "Shut-off Gurney: Ferrari's patented active rear system. In low-drag mode its two sections align and sit suspended above the engine cover; at high load the moving section drops to open a path for air and increase downforce.", source: ["aero"], basis: "approximate" },
    "front-splitter": { application: "Ferrari raised the front section of the underbody 15 mm relative to the central section where vortex generators sit, feeding them more air.", source: ["aero"], basis: "approximate" },
    "dry-sump-tank": { application: "Dry-sump lubrication documented for this engine; tank position drawn conceptually.", source: ["vdi"], basis: "conceptual" },
    crankshaft: { application: "Ferrari's F154 family is widely reported to use a flat-plane crankshaft (crank pins 180° apart), not confirmed in the sources listed here. The model uses a flat-plane layout and a representative firing order.", basis: "approximate" },
    piston: { application: "Bore 88 mm (database figure). Piston design is not public.", source: ["autodata"], basis: "approximate" },
    "brake-disc": { application: "Carbon-ceramic brakes are fitted; disc sizes drawn approximately.", basis: "approximate" },
  },
  modes: [
    { id: "edrive", label: "eDrive", text: "Engine off. The front motors alone drive the car from the battery (about 25 km of electric range reported).", flows: ["hv-front", "tq-front"] },
    { id: "hybrid", label: "Hybrid", text: "The default mode: the control system decides when the engine runs and how much electric assistance is used.", flows: ["hv-front", "hv-mguk", "tq-rear", "tq-front"] },
    { id: "performance", label: "Performance", text: "The engine always runs; the system prioritises keeping the battery charged for maximum power on demand.", flows: ["tq-rear", "hv-charge", "tq-front"] },
    { id: "qualify", label: "Qualify", text: "Maximum power: all three motors and the engine deliver together.", flows: ["hv-front", "hv-mguk", "tq-rear", "tq-front"] },
    { id: "regen", label: "Regeneration", text: "Under braking the motors act as generators and return energy to the battery.", flows: ["regen-front", "regen-rear"] },
  ],
  engineStory: [
    { title: "A V8 with three electric helpers", body: "The F154 FA V8 sits behind the cabin and drives the rear wheels. Between its crankshaft and the dual-clutch gearbox sits the MGUK motor, so engine and electric torque reach the rear wheels through the same gears. The front wheels are driven only electrically." },
    { title: "Why turbocharge a 3.9-litre V8", body: "Two turbochargers, one per bank, compress the intake air so a relatively compact V8 can produce 780 CV. The electric motors cover the moments a turbo engine is weakest: pulling away and the instant before boost builds." },
    { title: "Torque vectoring without a mechanical front axle", body: "With one motor per front wheel, the car can send different torque to the left and right front wheels, helping it turn into corners and putting power down on exit. There is no propeller shaft to the front." },
  ],
  status: { specs: "verified", imagery: "renders", exterior3d: true, anatomy: true, exploded: true, engine: true, tested: true, interiorImagery: false },
  build() {
    return { vehicle: vehicleRig(), engine: engineRig() };
  },
};

function vehicleRig() {
  const b = new RigBuilder();
  const rF = tyreR(255, 35, 20), rR = tyreR(315, 30, 20);
  bodyShell(b, {
    body: {
      st: [
        { x: 2.355, y0: 0.16, yb: 0.33, y1: 0.37, w: 0.6, wt: 0.42 }, { x: 2.25, y0: 0.12, yb: 0.47, y1: 0.51, w: 0.84, wt: 0.6 },
        { x: 2.0, y0: 0.11, yb: 0.6, y1: 0.63, w: 0.94, wt: 0.68 }, { x: 1.6, y0: 0.1, yb: 0.7, y1: 0.71, w: 0.975, wt: 0.68 },
        { x: 1.3, y0: 0.1, yb: 0.74, y1: 0.75, w: 0.986, wt: 0.7 }, { x: 1.05, y0: 0.1, yb: 0.76, y1: 0.78, w: 0.975, wt: 0.72 },
        { x: 0.95, y0: 0.1, yb: 0.77, y1: 0.82, w: 0.97, wt: 0.72, cab: true }, { x: 0.6, y0: 0.1, yb: 0.78, y1: 1.06, w: 0.95, wt: 0.62, cab: true },
        { x: 0.25, y0: 0.1, yb: 0.8, y1: 1.17, w: 0.94, wt: 0.58, cab: true, roof: true }, { x: -0.15, y0: 0.1, yb: 0.82, y1: 1.186, w: 0.95, wt: 0.57, cab: true, roof: true },
        { x: -0.5, y0: 0.11, yb: 0.85, y1: 1.14, w: 0.97, wt: 0.55, cab: true, roof: true }, { x: -0.85, y0: 0.11, yb: 0.88, y1: 1.02, w: 0.98, wt: 0.5, cab: true },
        { x: -1.15, y0: 0.12, yb: 0.9, y1: 0.95, w: 0.985, wt: 0.6 }, { x: -1.6, y0: 0.13, yb: 0.9, y1: 0.93, w: 0.986, wt: 0.7 },
        { x: -2.0, y0: 0.16, yb: 0.88, y1: 0.9, w: 0.96, wt: 0.72 }, { x: -2.25, y0: 0.22, yb: 0.84, y1: 0.86, w: 0.92, wt: 0.7 },
        { x: -2.355, y0: 0.3, yb: 0.78, y1: 0.8, w: 0.86, wt: 0.65 },
      ],
      arches: [{ x: fx, r: rF + 0.045, y: rF }, { x: rx, r: rR + 0.045, y: rR }],
    },
    panels: [
      { id: "panel-front", name: "Front clamshell", from: 1.05, to: 2.5, ex: [0.6, 0.6, 0] },
      { id: "panel-door-l", name: "Left door and sill cover", from: -0.5, to: 1.05, half: "l", ex: [0, 0.05, 0.95] },
      { id: "panel-door-r", name: "Right door and sill cover", from: -0.5, to: 1.05, half: "r", ex: [0, 0.05, -0.95] },
      { id: "panel-rear", name: "Rear clamshell and engine cover", from: -2.0, to: -0.5, ex: [-0.3, 0.85, 0] },
      { id: "panel-tail", name: "Tail and rear bumper", from: -2.5, to: -2.0, ex: [-0.85, 0.2, 0] },
    ],
    note: "Silhouette drawn from published dimensions and reference photographs; not Ferrari surface data.",
  });
  for (const s of [1, -1]) {
    lamp(b, `headlamp-${s > 0 ? "l" : "r"}`, `Headlamp, ${s > 0 ? "left" : "right"}`, [2.12, 0.5, s * 0.66], [0.1, 0.022, 0.26], [0.6, 0.65, s * 0.1], "Slim LED headlamps; outline approximated.");
    lamp(b, `taillamp-${s > 0 ? "l" : "r"}`, `Rear lamp, ${s > 0 ? "left" : "right"}`, [-2.33, 0.74, s * 0.6], [0.03, 0.04, 0.28], [-0.85, 0.25, s * 0.05], "Rear lamps; graphic approximated.");
  }
  tub(b, { x0: -0.45, x1: 0.95, w: 1.5, floorY: 0.13, sillH: 0.26, mat: "alu", name: "Cabin structure", note: "Not described in our sources; drawn conceptually.", basis: "conceptual" });
  corners(b, {
    fx, rx, trackF: 1.68, trackR: 1.65, rF, rR, wF: 0.255, wR: 0.315, rimF: 0.254, rimR: 0.254, spokes: 5, discF: 0.198, discR: 0.18, discMat: "ceramic", caliper: "Monobloc brake caliper",
    suspF: "double-wishbone", suspR: "multi-link", suspNoteF: "Suspension type not documented in our sources; double wishbones drawn as the common layout for this class of car.", suspNoteR: "Rear suspension type not documented in our sources; drawn conceptually.", suspBasisF: "conceptual", suspBasisR: "conceptual",
    brakeNote: "Carbon-ceramic brakes. Disc diameters drawn approximately.", brakeBasis: "approximate", tyreNoteF: "255/35 ZR20 front tyre size used for proportions (approximate).", tyreNoteR: "315/30 ZR20 rear tyre size used for proportions (approximate).",
  });
  engineUnits(b, { cx: -0.84, crankY: 0.33, len: 0.52, banks: [-45, 45], deck: 0.25, headH: 0.15, headW: 0.24, blockW: 0.42, name: "F154 FA twin-turbo V8", note: "3,990 cc 90° V8, longitudinal, behind the cabin. Major units shown; open the engine exploration for internals.", basis: "documented", plenum: { name: "Intake plenum", s: [0.42, 0.08, 0.26], y: 0.66, note: "Plenum in the V; shape approximated." } });
  b.asm("induction", "Induction", "intake", "powertrain");
  for (const s of [1, -1]) {
    b.add({ id: `turbo-${s > 0 ? "l" : "r"}`, name: `Turbocharger, ${s > 0 ? "left" : "right"} bank`, kind: "turbocharger", system: "intake", group: "induction", prim: { t: "group", items: [{ p: { t: "torus", R: 0.05, r: 0.035 }, o: [0, -0.045, 0], m: "inconel" }, { p: { t: "torus", R: 0.055, r: 0.032 }, o: [0, 0.05, 0], m: "alu" }] }, pos: [-1.08, 0.36, s * 0.38], dir: [1, 0, 0], mat: "inconel", ex: [-0.2, 0.55, s * 0.55], stage: 5, anim: { k: "spin", rate: 6 }, basis: "approximate", note: "One turbo per bank; position approximated." });
  }
  gearbox(b, { name: "8-speed dual-clutch transmission", kind: "gearbox-dct", pos: [-1.52, 0.36, 0], s: [0.6, 0.4, 0.46], note: "Behind the engine, over the rear axle.", basis: "documented", ex: [-0.75, 0.4, 0] });
  motor(b, { id: "mguk", name: "MGUK motor (between engine and gearbox)", kind: "mgu", pos: [-1.16, 0.33, 0], r: 0.16, h: 0.08, dir: [1, 0, 0], note: "Axial-flux motor between engine and gearbox.", basis: "documented", ex: [-0.4, 0.95, 0] });
  for (const s of [1, -1]) motor(b, { id: `front-motor-${s > 0 ? "l" : "r"}`, name: `Front motor, ${s > 0 ? "left" : "right"} wheel`, pos: [fx, 0.33, s * 0.2], r: 0.12, h: 0.13, dir: [0, 0, s], note: "RAC-e front axle: one motor per front wheel.", basis: "documented", ex: [0.35, 0.55, s * 0.35] });
  b.add({ id: "front-inverter", name: "Front axle inverter", kind: "inverter", system: "hybrid", group: "hybrid", prim: { t: "box", s: [0.22, 0.12, 0.4], bevel: 0.02 }, pos: [fx - 0.32, 0.36, 0], mat: "alu", ex: [0.3, 0.75, 0], stage: 5, basis: "conceptual", note: "Power electronics location not documented; drawn conceptually." });
  battery(b, { name: "7.9 kWh high-voltage battery", pos: [-0.3, 0.27, 0], s: [0.22, 0.3, 1.0], note: "Behind the cabin's rear bulkhead (reported).", basis: "approximate", ex: [0.1, 0.9, 0] });
  halfshafts(b, "r", rx, rR, 0.24, 0.72, "Rear drive shafts from the gearbox's differential.", "documented");
  halfshafts(b, "f", fx, rF, 0.27, 0.74, "Front drive shafts from the two front motors.", "documented");
  for (const s of [1, -1]) radiator(b, { id: `radiator-${s > 0 ? "l" : "r"}`, name: `Front radiator, ${s > 0 ? "left" : "right"}`, pos: [1.78, 0.36, s * 0.6], s: [0.32, 0.05, 0.42], dir: v.norm([1, 0.35, 0]), note: "Radiator ahead of the front wheel; approximate.", basis: "approximate", ex: [0.75, 0.2, s * 0.25] });
  for (const s of [1, -1]) radiator(b, { id: `intercooler-${s > 0 ? "l" : "r"}`, name: `Charge-air cooler, ${s > 0 ? "left" : "right"}`, kind: "intercooler", pos: [-0.95, 0.62, s * 0.78], s: [0.4, 0.05, 0.26], dir: [0, 0, s], note: "Type and location not documented; conceptual.", basis: "conceptual", ex: [0, 0.35, s * 0.6] });
  for (const s of [1, -1]) {
    exhaustLine(b, { id: `exhaust-${s > 0 ? "l" : "r"}`, name: `Exhaust, ${s > 0 ? "left" : "right"} bank`, pts: [[-1.1, 0.33, s * 0.42], [-1.6, 0.42, s * 0.42], [-2.0, 0.55, s * 0.2], [-2.33, 0.63, s * 0.12]], r: 0.04, note: "Two high central outlets; routing approximated.", basis: "approximate" });
  }
  silencer(b, { id: "silencer", name: "Rear silencer and catalysts", pos: [-1.95, 0.5, 0], s: [0.3, 0.2, 0.7], note: "Rear silencer; shape approximated.", basis: "approximate" });
  wing(b, { id: "shutoff-gurney", name: "Shut-off Gurney (active rear element)", kind: "rear-wing", x: -2.05, y: 0.96, chord: 0.24, span: 1.26, note: "Patented active rear system above the engine cover.", basis: "approximate", mat: "paint" });
  floorPiece(b, { id: "front-floor", name: "Front underbody with vortex generators", kind: "front-splitter", pts: [[2.25, -0.7], [2.25, 0.7], [0.9, 0.7], [0.9, -0.7]], y: 0.11, note: "Front floor section raised 15 mm to feed the vortex generators.", basis: "approximate", ex: [0.4, -0.45, 0] });
  floorPiece(b, { id: "diffuser", name: "Rear diffuser", kind: "diffuser", pts: [[-1.6, -0.75], [-1.6, 0.75], [-2.33, 0.8], [-2.33, -0.8]], y: 0.16, note: "Rear diffuser; profile approximated.", basis: "approximate", ex: [-0.6, -0.45, 0] });

  const batt: Vec3 = [-0.3, 0.3, 0];
  b.flow({ id: "hv-front", kind: "hv", label: "Battery → front motors", pts: [batt, [0.3, 0.2, 0], [fx - 0.32, 0.36, 0], [fx, 0.33, 0.2]] });
  b.flow({ id: "hv-mguk", kind: "hv", label: "Battery → MGUK", pts: [batt, [-0.8, 0.2, 0], [-1.16, 0.33, 0]] });
  b.flow({ id: "hv-charge", kind: "hv", label: "MGUK charging the battery", pts: [[-1.16, 0.33, 0], [-0.8, 0.2, 0], batt] });
  b.flow({ id: "tq-rear", kind: "torque", label: "Engine + MGUK torque → gearbox → rear wheels", pts: [[-0.6, 0.33, 0], [-1.16, 0.33, 0], [-1.45, 0.36, 0], [rx, rR, 0], [rx, rR, 0.72]] });
  b.flow({ id: "tq-front", kind: "torque", label: "Front motors → front wheels", pts: [[fx, 0.33, 0.2], [fx, rF, 0.74]] });
  b.flow({ id: "regen-front", kind: "hv", label: "Front motors recovering energy", pts: [[fx, 0.33, 0.2], [fx - 0.32, 0.36, 0], [0.3, 0.2, 0], batt] });
  b.flow({ id: "regen-rear", kind: "hv", label: "MGUK recovering energy", pts: [[-1.16, 0.33, 0], [-0.8, 0.2, 0], batt] });
  b.flow({ id: "air-front", kind: "coolant", label: "Cooling air through front radiators", pts: [[2.4, 0.36, 0.6], [1.78, 0.36, 0.6], [1.5, 0.2, 0.75]] });
  return b.done("vehicle", { pos: [4.6, 2.2, 5.2], target: [0, 0.45, 0] }, "#b3121a");
}

function engineRig() {
  const b = new RigBuilder();
  const bore = 88, stroke = 82;
  const { kin, ports } = engineCore(b, {
    n: 8, banks: [-45, 45], bankX: [0.17, 0.15], slotOf: (c) => [c <= 4 ? 0 : 1, (c - 1) % 4], boreMm: bore, strokeMm: stroke, rodMm: 143, pitch: 0.106,
    firing: [1, 5, 3, 7, 4, 8, 2, 6], firingBasis: "approximate", firingNote: "Firing order 1-5-3-7-4-8-2-6 alternates banks as a flat-plane V8 must; Ferrari's own cylinder numbering and order are not given in our sources.",
    rodNote: "Rod length is representative (not published).", intakeSide: (bk) => (bk === 0 ? 1 : -1), injection: "direct", redline: 8000, idle: 1000,
    notes: { crankshaft: sf90.notes.crankshaft.application, piston: sf90.notes.piston.application, block: "F154 FA: aluminium 90° V8 block, 3,990 cc.", head: "Four valves per cylinder, twin overhead camshafts per bank.", "injector-di": "Direct injection; Ferrari's F154 family uses high-pressure direct injection (pressure not given in our sources).", cylinder: "88 mm bore (database figure)." },
  });
  b.asm("induction", "Induction", "intake");
  b.asm("exhaust", "Exhaust", "exhaust");
  b.asm("lubrication", "Lubrication and cooling", "lubrication");
  b.asm("hybrid", "Hybrid module", "hybrid");
  b.asm("transmission", "Transmission", "transmission");
  const xs = kin.cylinders.map((c) => c.x), xmin = Math.min(...xs), xmax = Math.max(...xs);
  // Plenum in the V, runners to each intake port.
  const plenumY = ports.deck + 0.27;
  boxPart(b, { id: "plenum", name: "Intake plenum", kind: "plenum", group: "induction", system: "intake", pos: [(xmin + xmax) / 2, plenumY, 0], s: [xmax - xmin + 0.12, 0.08, 0.16], mat: "carbon", ex: [0, 0.6, 0], stage: 1, basis: "approximate", note: "Plenum in the V of the engine." });
  kin.cylinders.forEach((c, i) => pipe(b, { id: `runner-${c.index}`, name: `Intake runner, cylinder ${c.index}`, kind: "intake-runner", system: "intake", group: "induction", pts: [[c.x, plenumY - 0.03, (c.bank ? -1 : 1) * 0.04], ports.intake[i]], r: 0.019, mat: "carbon", ex: [0, 0.45, 0], stage: 1, basis: "approximate", note: "Runner from plenum to port." }));
  // Turbos low and outboard of each bank, headers from the exhaust ports.
  const turboPos = (bk: number): Vec3 => [xmin - 0.06, 0.02, (bk ? 1 : -1) * 0.36];
  for (const bk of [0, 1]) {
    const tp = turboPos(bk);
    turbo(b, { id: `turbo-${bk}`, name: `Turbocharger, bank ${bk + 1}`, pos: tp, axis: [1, 0, 0], ex: [0, -0.1, (bk ? 1 : -1) * 0.45], note: sf90.notes.turbocharger.application, basis: "approximate" });
    kin.cylinders.filter((c) => c.bank === bk).forEach((c) => {
      const i = c.index - 1;
      pipe(b, { id: `header-${c.index}`, name: `Exhaust header, cylinder ${c.index}`, kind: "exhaust-manifold", system: "exhaust", group: "exhaust", pts: [ports.exhaust[i], v.add(ports.exhaust[i], [0, -0.06, (bk ? 1 : -1) * 0.07]), [tp[0] + 0.02, tp[1] - 0.04, tp[2]]], r: 0.016, mat: "inconel", ex: [0, -0.05, (bk ? 1 : -1) * 0.35], stage: 4, basis: "approximate", note: "Header feeding the bank's turbine." });
    });
    pipe(b, { id: `downpipe-${bk}`, name: `Downpipe and catalyst, bank ${bk + 1}`, kind: "catalyst", system: "exhaust", group: "exhaust", pts: [[tp[0], tp[1] - 0.05, tp[2]], [tp[0] - 0.25, tp[1] - 0.04, tp[2] * 0.9], [tp[0] - 0.55, tp[1] + 0.02, tp[2] * 0.5]], r: 0.04, mat: "inconel", ex: [-0.4, -0.15, (bk ? 1 : -1) * 0.3], stage: 4, basis: "approximate", note: "Outlet toward the catalysts and silencer." });
    const ic: Vec3 = [xmax - 0.05, 0.2, (bk ? 1 : -1) * 0.48];
    core(b, { id: `intercooler-${bk}`, name: `Charge-air cooler, bank ${bk + 1}`, kind: "intercooler", group: "induction", system: "intake", pos: ic, s: [0.3, 0.05, 0.22], dir: [0, 0, bk ? 1 : -1], ex: [0, 0.1, (bk ? 1 : -1) * 0.55], stage: 4, basis: "conceptual", note: sf90.notes.intercooler.application });
    pipe(b, { id: `charge-${bk}`, name: `Charge-air pipe, bank ${bk + 1}`, kind: "charge-pipe", system: "intake", group: "induction", pts: [[tp[0], tp[1] + 0.1, tp[2]], [tp[0] + 0.05, 0.25, tp[2] * 1.2], ic, [ic[0] + 0.05, plenumY, ic[2] * 0.3], [(xmin + xmax) / 2 + 0.25, plenumY, 0]], r: 0.03, mat: "alu", ex: [0, 0.3, (bk ? 1 : -1) * 0.4], stage: 4, basis: "conceptual", note: "Compressor → charge-air cooler → throttle → plenum." });
  }
  cylPart(b, { id: "throttle", name: "Throttle body", kind: "throttle", group: "induction", system: "intake", pos: [(xmin + xmax) / 2 + 0.27, plenumY, 0], r: 0.04, h: 0.06, dir: [1, 0, 0], mat: "alu", ex: [0.3, 0.6, 0], stage: 1, basis: "conceptual", note: "Electronic throttle at the plenum inlet." });
  for (const bk of [0, 1]) pipe(b, { id: `fuel-rail-${bk}`, name: `Fuel rail, bank ${bk + 1}`, kind: "fuel-rail", system: "fuel", group: "ignition", pts: kin.cylinders.filter((c) => c.bank === bk).map((c) => v.add(v.add([c.x, 0, 0], v.mul(ports.axes[bk], ports.deck + 0.09)), v.mul(ports.across[bk], (bk ? -1 : 1) * 0.06))), r: 0.008, mat: "steel", ex: v.mul(ports.axes[bk], 0.7), stage: 2, basis: "conceptual", note: "High-pressure rail feeding the direct injectors." });
  boxPart(b, { id: "hp-pump", name: "High-pressure fuel pump", kind: "hp-fuel-pump", group: "ignition", system: "fuel", pos: [xmax + 0.02, ports.deck + 0.2, 0.1], s: [0.06, 0.08, 0.06], mat: "alu", ex: [0.3, 0.5, 0], stage: 2, basis: "conceptual", note: "Cam-driven high-pressure pump; position conceptual." });
  // Dry sump.
  cylPart(b, { id: "oil-tank", name: "Dry-sump oil tank", kind: "dry-sump-tank", group: "lubrication", system: "lubrication", pos: [xmax + 0.12, 0.05, -0.3], r: 0.07, h: 0.3, mat: "alu", ex: [0.3, -0.2, -0.4], stage: 7, basis: "conceptual", note: sf90.notes["dry-sump-tank"].application });
  boxPart(b, { id: "oil-pump", name: "Scavenge and pressure oil pump", kind: "oil-pump", group: "lubrication", system: "lubrication", pos: [xmax + 0.05, -0.12, 0], s: [0.08, 0.08, 0.22], mat: "alu", ex: [0.2, -0.5, 0], stage: 7, basis: "conceptual", note: "Multi-stage pump; layout conceptual." });
  cylPart(b, { id: "water-pump", name: "Coolant pump", kind: "water-pump", group: "lubrication", system: "cooling", pos: [xmax + 0.09, 0.14, 0.15], r: 0.05, h: 0.05, dir: [1, 0, 0], mat: "alu", ex: [0.4, 0, 0.2], stage: 7, anim: { k: "spin", rate: 1.2 }, basis: "conceptual", note: "Coolant pump position conceptual." });
  // Hybrid module and gearbox.
  cylPart(b, { id: "flywheel", name: "Crank output / damper", kind: "flywheel", group: "transmission", system: "transmission", pos: [xmin - 0.12, 0, 0], r: 0.12, h: 0.03, dir: [1, 0, 0], mat: "steel", ex: [-0.25, 0, 0], stage: 6, anim: { k: "crank" }, basis: "conceptual", note: "Connects the crankshaft to the MGUK and gearbox." });
  b.add({ id: "mguk", name: "MGUK axial-flux motor", kind: "mgu", system: "hybrid", group: "hybrid", prim: { t: "group", items: [{ p: { t: "cyl", r: 0.17, h: 0.07, seg: 48 }, o: [0, 0, 0] }, { p: { t: "torus", R: 0.14, r: 0.02 }, o: [0, 0.04, 0], m: "copper" }, { p: { t: "torus", R: 0.14, r: 0.02 }, o: [0, -0.04, 0], m: "copper" }] }, pos: [xmin - 0.2, 0, 0], dir: [1, 0, 0], mat: "alu", ex: [-0.45, 0.2, 0], stage: 4, anim: { k: "spin", rate: 1 }, basis: "documented", note: sf90.notes.mgu.application });
  boxPart(b, { id: "dct", name: "8-speed dual-clutch transmission", kind: "gearbox-dct", group: "transmission", system: "transmission", pos: [xmin - 0.55, 0.02, 0], s: [0.55, 0.36, 0.42], mat: "magnesium", ex: [-0.8, 0, 0], stage: 4, basis: "documented", note: sf90.notes["gearbox-dct"].application });
  for (const s of [1, -1]) cylPart(b, { id: `out-${s > 0 ? "l" : "r"}`, name: `Rear drive shaft output, ${s > 0 ? "left" : "right"}`, kind: "halfshaft", group: "transmission", system: "transmission", pos: [xmin - 0.62, -0.02, s * 0.34], r: 0.022, h: 0.25, dir: [0, 0, 1], mat: "steel", ex: [-0.8, 0, s * 0.3], stage: 4, anim: { k: "spin", rate: 0.3 }, basis: "documented", note: "Differential outputs to the rear wheels." });

  // Flows for the operating animation.
  kin.cylinders.forEach((c, i) => b.flow({ id: `in-${c.index}`, kind: "charge", label: "Charge air", pts: [[c.x, plenumY, 0], ports.intake[i], v.add([c.x, 0, 0], v.mul(c.axis, ports.deck - 0.02))] }));
  kin.cylinders.forEach((c, i) => b.flow({ id: `ex-${c.index}`, kind: "exhaust", label: "Exhaust gas", pts: [v.add([c.x, 0, 0], v.mul(c.axis, ports.deck - 0.02)), ports.exhaust[i], turboPos(c.bank)] }));
  for (const bk of [0, 1]) {
    const tp = turboPos(bk);
    b.flow({ id: `turbo-out-${bk}`, kind: "exhaust", label: "Exhaust leaving the turbine", pts: [tp, [tp[0] - 0.55, tp[1] + 0.02, tp[2] * 0.5]] });
    b.flow({ id: `boost-${bk}`, kind: "charge", label: "Compressed air to the charge-air cooler and plenum", pts: [[tp[0], tp[1] + 0.1, tp[2]], [xmax - 0.05, 0.2, (bk ? 1 : -1) * 0.48], [(xmin + xmax) / 2 + 0.25, plenumY, 0]] });
  }
  b.flow({ id: "oil", kind: "oil", label: "Oil scavenged to the tank and pumped back", pts: [[0, -0.1, 0], [xmax + 0.05, -0.12, 0], [xmax + 0.12, 0.05, -0.3], [xmax, 0.1, -0.1], [0, 0, 0]] });
  b.flow({ id: "mguk-torque", kind: "torque", label: "Engine and MGUK torque into the gearbox", pts: [[xmin - 0.05, 0, 0], [xmin - 0.2, 0, 0], [xmin - 0.55, 0.02, 0], [xmin - 0.62, -0.02, 0.4]] });
  return b.done("engine", { pos: [1.4, 1.0, 1.5], target: [-0.1, 0.2, 0] }, "#b3121a", kin);
}
