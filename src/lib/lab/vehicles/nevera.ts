// Rimac Nevera, 2021–. Four permanent-magnet motors (one per wheel), 120 kWh H-shaped battery integrated into
// a carbon monocoque, all-wheel torque vectoring. There is no combustion engine: the "engine" rig is the
// electric powertrain on its own.
import { RigBuilder, bodyShell, tub, motor, battery, radiator, wing, floorPiece, lamp, rodBetween, tubePath } from "../kit";
import { boxPart } from "../engine-kit";
import { corners, tyreR, ACCESSED } from "./common";
import type { VehicleLab, Vec3 } from "../types";

const S = {
  rimac: { id: "rimac", title: "Nevera", url: "https://www.rimac-automobili.com/nevera/", publisher: "Rimac Automobili", type: "manufacturer" as const, accessed: ACCESSED },
  wiki: { id: "wiki", title: "Rimac Nevera", url: "https://en.wikipedia.org/wiki/Rimac_Nevera", publisher: "Wikipedia", type: "encyclopedia" as const, accessed: ACCESSED },
  cd: { id: "cd", title: "Rimac Nevera: specs, price, performance", url: "https://www.caranddriver.com/rimac/nevera", publisher: "Car and Driver", type: "publication" as const, accessed: ACCESSED },
};

const fx = 1.325, rx = fx - 2.745;

export const nevera: VehicleLab = {
  slug: "rimac-nevera",
  name: "Rimac Nevera",
  marque: "Rimac",
  modelYear: "2021–present",
  generation: "Nevera (first generation)",
  powertrain: "electric",
  architecture: "Four permanent-magnet motors, one per wheel; 120 kWh H-shaped battery in a carbon monocoque; all-wheel torque vectoring",
  intro: "An all-electric hypercar with a motor at every wheel. Software decides, many times a second, how much torque each wheel gets, so the car steers and stabilises itself with power as well as with its tyres.",
  specs: {
    power: { label: "Power", value: "1,914 hp (1,408 kW)", num: 1408, unit: "kW", source: ["rimac", "wiki"], confidence: "high" },
    engine: { label: "Motors", value: "Four permanent-magnet synchronous motors, one per wheel", source: ["rimac"], confidence: "high" },
    torque: { label: "Torque", value: "2,360 Nm (combined)", num: 2360, unit: "Nm", source: ["rimac", "wiki"], confidence: "high" },
    accel: { label: "0–60 mph", value: "1.85 s", num: 1.85, unit: "s", source: ["rimac"], confidence: "high" },
    top: { label: "Top speed", value: "412 km/h", num: 412, unit: "km/h", source: ["rimac", "wiki"], confidence: "high" },
    battery: { label: "Battery", value: "120 kWh, 6,960 cells, H-shaped, liquid-cooled", num: 120, unit: "kWh", source: ["rimac", "wiki"], confidence: "high" },
    transmission: { label: "Transmission", value: "Single-speed reduction gearbox per axle side", source: ["wiki"], confidence: "medium" },
    drivetrain: { label: "Drivetrain", value: "All-wheel drive with torque vectoring (R-AWTV)", source: ["rimac"], confidence: "high" },
    weight: { label: "Weight", value: "2,300 kg", num: 2300, unit: "kg", source: ["wiki", "cd"], confidence: "medium" },
    category: { label: "Category", value: "Electric hypercar", source: ["rimac"], confidence: "high" },
  },
  facts: [
    { label: "Structure", value: "Carbon-fibre monocoque with the battery bonded in as a structural element", source: ["rimac", "wiki"], confidence: "high" },
    { label: "Battery", value: "H-shaped pack running down the tunnel and behind the seats; 6,960 cells; liquid-cooled", source: ["rimac", "wiki"], confidence: "high" },
    { label: "Motors", value: "Four oil-cooled permanent-magnet motors, each driving one wheel through its own gearbox", source: ["rimac", "wiki"], confidence: "medium" },
    { label: "Brakes", value: "Brembo carbon-ceramic discs (390 mm) with six-piston calipers, blended with regenerative braking", source: ["rimac"], confidence: "medium" },
    { label: "Aero", value: "Active bonnet flap, underbody flap, diffuser and rear wing", source: ["rimac"], confidence: "high" },
  ],
  sources: Object.values(S),
  notes: {
    "body-panel": { application: "Silhouette drawn from published dimensions and reference photographs. Not Rimac surface data.", basis: "approximate" },
    monocoque: { application: "Carbon-fibre monocoque into which the battery is bonded, adding stiffness. Drawn conceptually.", source: ["rimac"], basis: "approximate" },
    "hv-battery": { application: "120 kWh battery of 6,960 cells in an H shape: a spine along the centre tunnel and a cross-member behind the seats, keeping mass low and central. Module division drawn conceptually.", source: ["rimac", "wiki"], basis: "approximate" },
    "e-motor": { application: "Permanent-magnet synchronous motor, oil-cooled, one per wheel. Each has its own gearbox, so torque at each wheel can differ.", source: ["rimac", "wiki"], basis: "approximate" },
    inverter: { application: "Each motor needs an inverter to turn the battery's direct current into the alternating current that drives it, and back again when braking. Positions drawn conceptually.", basis: "conceptual" },
    "reduction-gear": { application: "Single fixed reduction between motor and wheel; there is no multi-speed gearbox.", source: ["wiki"], basis: "approximate" },
    "brake-disc": { application: "390 mm carbon-ceramic discs with six-piston calipers; most everyday braking is done by the motors.", source: ["rimac"], basis: "approximate" },
    "rear-wing": { application: "Active rear wing; works with the bonnet flap, underbody flap and diffuser to balance drag and downforce.", source: ["rimac"], basis: "approximate" },
    radiator: { application: "Battery and motor cooling circuits; radiator layout drawn conceptually.", basis: "conceptual" },
  },
  modes: [
    { id: "drive", label: "Drive", text: "The battery feeds all four motors through their inverters; torque reaches each wheel through its own gearbox.", flows: ["hv-fl", "hv-fr", "hv-rl", "hv-rr", "tq-fl", "tq-fr", "tq-rl", "tq-rr"] },
    { id: "vector", label: "Torque vectoring", text: "In a corner, the control software sends more torque to the outside wheels, helping the car turn. Shown for a left-hand bend.", flows: ["hv-fr", "hv-rr", "tq-fr", "tq-rr"] },
    { id: "regen", label: "Regeneration", text: "Under braking the motors act as generators and send energy back to the battery.", flows: ["regen-f", "regen-r"] },
    { id: "cooling", label: "Cooling", text: "Coolant carries heat from the battery and drive units to the radiators.", flows: ["cool-batt", "cool-front"] },
  ],
  engineStory: [
    { title: "Four motors, four decisions", body: "With a motor at each wheel, there is no mechanical differential. Rimac's torque-vectoring system (R-AWTV) decides how much drive or braking each wheel gets, which lets the car rotate into a corner and stay stable at the limit." },
    { title: "The battery as structure", body: "The 120 kWh pack is shaped like an H and bonded into the carbon tub. It is the heaviest part of the car, so placing it low and in the middle helps handling, and using it as structure saves weight elsewhere." },
  ],
  status: { specs: "verified", imagery: "renders", exterior3d: true, anatomy: true, exploded: true, engine: true, tested: true, interiorImagery: false },
  build() { return { vehicle: vehicleRig(), engine: powertrainRig() }; },
};

const rF = tyreR(275, 35, 20), rR = tyreR(315, 35, 21);

/** Electric drivetrain shared by the vehicle and the stand-alone powertrain rig. */
function drivetrain(b: RigBuilder, detail: boolean) {
  const g = "electric";
  b.asm("powertrain", "Electric powertrain", "electric");
  b.asm("electric", "Electric drive", "electric", "powertrain");
  b.asm("transmission", "Transmission and driveline", "transmission", "powertrain");
  battery(b, { name: "120 kWh H-shaped battery", pos: [0.1, 0.2, 0], s: [1.6, 0.2, 0.4], group: g, system: "electric", note: nevera.notes["hv-battery"].application, basis: "approximate", ex: [0, -0.55, 0],
    plates: [{ o: [0.15, 0, 0], s: [1.5, 0.2, 0.34] }, { o: [-0.72, 0.06, 0], s: [0.3, 0.32, 1.3] }, { o: [0.9, -0.03, 0], s: [0.22, 0.14, 1.0] }] });
  for (const [ax, x, y] of [["f", fx, rF], ["r", rx, rR]] as const) for (const s of [1, -1]) {
    const side = s > 0 ? "l" : "r", nm = `${ax === "f" ? "front" : "rear"} ${s > 0 ? "left" : "right"}`;
    motor(b, { id: `motor-${ax}${side}`, name: `Motor, ${nm}`, pos: [x + (ax === "f" ? -0.2 : 0.2), y, s * 0.3], r: 0.13, h: 0.26, dir: [0, 0, s], group: g, system: "electric", note: nevera.notes["e-motor"].application, basis: "approximate", ex: [ax === "f" ? -0.3 : 0.3, 0.25, s * 0.35] });
    b.add({ id: `rotor-${ax}${side}`, name: `Rotor, ${nm}`, kind: "rotor", system: "electric", group: g, prim: { t: "cyl", r: 0.085, h: 0.3, seg: 32 }, pos: [x + (ax === "f" ? -0.2 : 0.2), y, s * 0.3], dir: [0, 0, s], mat: "steel", ex: [ax === "f" ? -0.3 : 0.3, 0.25, s * 0.7], stage: 6, anim: { k: "spin", rate: 1 }, basis: "conceptual", note: "The rotor carries permanent magnets and turns inside the stator's rotating magnetic field. Drawn conceptually." });
    boxPart(b, { id: `gear-${ax}${side}`, name: `Reduction gearbox, ${nm}`, kind: "reduction-gear", group: g, system: "transmission", pos: [x, y, s * 0.5], s: [0.3, 0.3, 0.12], mat: "magnesium", ex: [0, 0.2, s * 0.45], stage: 5, basis: "approximate", note: nevera.notes["reduction-gear"].application });
    b.add({ id: `halfshaft-${ax}${side}`, name: `Drive shaft, ${nm}`, kind: "halfshaft", system: "transmission", group: "transmission", ...rodBetween([x, y, s * 0.56], [x, y, s * 0.74], 0.022), mat: "steel", ex: [0, -0.15, s * 0.5], stage: 5, anim: { k: "wheel" }, basis: "approximate", note: "Each wheel has its own short drive shaft." });
    boxPart(b, { id: `inverter-${ax}${side}`, name: `Inverter, ${nm}`, kind: "inverter", group: g, system: "electric", pos: [x + (ax === "f" ? -0.45 : 0.45), y + 0.12, s * 0.28], s: [0.22, 0.09, 0.2], mat: "alu", ex: [ax === "f" ? -0.4 : 0.4, 0.5, s * 0.2], stage: 5, basis: "conceptual", note: nevera.notes.inverter.application });
    if (detail) {
      const inv: Vec3 = [x + (ax === "f" ? -0.45 : 0.45), y + 0.12, s * 0.28];
      const bt: Vec3 = ax === "f" ? [0.88, 0.22, s * 0.2] : [-0.72, 0.36, s * 0.3];
      b.add({ id: `hv-cable-${ax}${side}`, name: `High-voltage cable, ${nm}`, kind: "hv-cable", system: "electric", group: g, ...tubePath([bt, [(bt[0] + inv[0]) / 2, 0.32, s * 0.25], inv], 0.014), mat: "hv", ex: [0, 0.4, s * 0.2], stage: 5, basis: "conceptual", note: "Orange high-voltage cabling between battery and inverter. Routing drawn conceptually." });
    }
  }
  const batt: Vec3 = [0.1, 0.2, 0];
  for (const [ax, x, y] of [["f", fx, rF], ["r", rx, rR]] as const) for (const s of [1, -1]) {
    const k = `${ax}${s > 0 ? "l" : "r"}`, mp: Vec3 = [x + (ax === "f" ? -0.2 : 0.2), y, s * 0.3];
    b.flow({ id: `hv-${k}`, kind: "hv", label: `Battery → ${ax === "f" ? "front" : "rear"} ${s > 0 ? "left" : "right"} motor`, pts: [batt, [ax === "f" ? 0.9 : -0.72, 0.3, s * 0.2], mp] });
    b.flow({ id: `tq-${k}`, kind: "torque", label: "Motor → gearbox → wheel", pts: [mp, [x, y, s * 0.5], [x, y, s * 0.78]] });
  }
  b.flow({ id: "regen-f", kind: "hv", label: "Front motors recovering energy", pts: [[fx - 0.2, rF, 0.3], [0.9, 0.3, 0], batt] });
  b.flow({ id: "regen-r", kind: "hv", label: "Rear motors recovering energy", pts: [[rx + 0.2, rR, 0.3], [-0.72, 0.3, 0], batt] });
}

function vehicleRig() {
  const b = new RigBuilder();
  bodyShell(b, {
    body: {
      st: [
        { x: 2.35, y0: 0.14, yb: 0.36, y1: 0.36, w: 0.72, wt: 0.5 }, { x: 2.18, y0: 0.11, yb: 0.52, y1: 0.5, w: 0.92, wt: 0.62 },
        { x: 1.8, y0: 0.11, yb: 0.66, y1: 0.62, w: 0.99, wt: 0.64 }, { x: 1.3, y0: 0.11, yb: 0.74, y1: 0.7, w: 0.993, wt: 0.64 },
        { x: 0.95, y0: 0.11, yb: 0.76, y1: 0.8, w: 0.98, wt: 0.66, cab: true }, { x: 0.5, y0: 0.11, yb: 0.77, y1: 1.06, w: 0.96, wt: 0.6, cab: true },
        { x: 0.1, y0: 0.11, yb: 0.79, y1: 1.2, w: 0.96, wt: 0.56, cab: true, roof: true }, { x: -0.35, y0: 0.11, yb: 0.82, y1: 1.2, w: 0.97, wt: 0.54, cab: true, roof: true },
        { x: -0.75, y0: 0.12, yb: 0.85, y1: 1.08, w: 0.98, wt: 0.5, cab: true }, { x: -1.1, y0: 0.12, yb: 0.86, y1: 0.96, w: 0.99, wt: 0.56 },
        { x: -1.6, y0: 0.13, yb: 0.86, y1: 0.9, w: 0.993, wt: 0.66 }, { x: -2.05, y0: 0.16, yb: 0.84, y1: 0.86, w: 0.97, wt: 0.7 },
        { x: -2.4, y0: 0.26, yb: 0.78, y1: 0.8, w: 0.9, wt: 0.68 },
      ],
      arches: [{ x: fx, r: rF + 0.05, y: rF }, { x: rx, r: rR + 0.05, y: rR }],
    },
    panels: [
      { id: "panel-front", name: "Front bonnet and wings", from: 0.95, to: 2.45, ex: [0.6, 0.6, 0] },
      { id: "panel-door-l", name: "Left door and sill", from: -0.75, to: 0.95, half: "l", ex: [0.2, 0.75, 0.75] },
      { id: "panel-door-r", name: "Right door and sill", from: -0.75, to: 0.95, half: "r", ex: [0.2, 0.75, -0.75] },
      { id: "panel-rear", name: "Rear deck", from: -2.05, to: -0.75, ex: [-0.3, 0.9, 0] },
      { id: "panel-tail", name: "Tail", from: -2.45, to: -2.05, ex: [-0.85, 0.2, 0] },
    ],
    note: nevera.notes["body-panel"].application,
  });
  for (const s of [1, -1]) {
    lamp(b, `headlamp-${s > 0 ? "l" : "r"}`, `Headlamp, ${s > 0 ? "left" : "right"}`, [2.16, 0.55, s * 0.68], [0.1, 0.022, 0.26], [0.6, 0.65, s * 0.1], "Approximated.");
    lamp(b, `taillamp-${s > 0 ? "l" : "r"}`, `Rear lamp, ${s > 0 ? "left" : "right"}`, [-2.38, 0.74, s * 0.55], [0.03, 0.03, 0.34], [-0.85, 0.25, s * 0.05], "Approximated.");
  }
  tub(b, { x0: -0.9, x1: 0.95, w: 1.6, floorY: 0.13, sillH: 0.3, name: "Carbon monocoque with integrated battery", note: nevera.notes.monocoque.application, basis: "approximate" });
  corners(b, {
    fx, rx, trackF: 1.71, trackR: 1.68, rF, rR, wF: 0.275, wR: 0.315, rimF: 0.254, rimR: 0.267, spokes: 10, discF: 0.195, discR: 0.195, discMat: "ceramic", caliper: "Six-piston brake caliper",
    suspF: "double-wishbone", suspR: "double-wishbone", suspNoteF: "Double-wishbone suspension; link geometry drawn conceptually.", suspNoteR: "Double-wishbone suspension; link geometry drawn conceptually.", suspBasisF: "conceptual", suspBasisR: "conceptual",
    brakeNote: nevera.notes["brake-disc"].application, brakeBasis: "approximate", tyreNoteF: "275/35 R20 front tyre size used for proportions (approximate).", tyreNoteR: "315/35 R21 rear tyre size used for proportions (approximate).",
  });
  drivetrain(b, false);
  for (const s of [1, -1]) radiator(b, { id: `radiator-${s > 0 ? "l" : "r"}`, name: `Front radiator, ${s > 0 ? "left" : "right"}`, pos: [1.85, 0.38, s * 0.55], s: [0.3, 0.05, 0.42], dir: [1, 0.3, 0], note: nevera.notes.radiator.application, basis: "conceptual", ex: [0.75, 0.2, s * 0.25] });
  b.flow({ id: "cool-batt", kind: "coolant", label: "Battery coolant to the radiators", pts: [[0.1, 0.24, 0], [1.2, 0.3, 0.3], [1.85, 0.38, 0.55]] });
  b.flow({ id: "cool-front", kind: "coolant", label: "Cooling air through the front radiators", pts: [[2.45, 0.38, 0.55], [1.85, 0.38, 0.55], [1.6, 0.66, 0.4]] });
  wing(b, { id: "rear-wing", name: "Active rear wing", x: -2.15, y: 0.9, chord: 0.3, span: 1.5, h: 0.02, note: nevera.notes["rear-wing"].application, basis: "approximate" });
  b.add({ id: "bonnet-flap", name: "Active bonnet flap", kind: "active-aero", system: "aero", group: "aero", prim: { t: "box", s: [0.22, 0.012, 0.7], bevel: 0.004 }, pos: [1.62, 0.665, 0], mat: "carbon", ex: [0.3, 0.8, 0], stage: 1, basis: "approximate", note: "Active front bonnet flap (Rimac). Size and exact position approximated." });
  floorPiece(b, { id: "underbody-flap", name: "Active underbody flap", kind: "active-aero", pts: [[1.95, -0.6], [1.95, 0.6], [1.6, 0.6], [1.6, -0.6]], y: 0.1, note: "Active underbody flap ahead of the front axle (Rimac). Approximated.", basis: "approximate", ex: [0.4, -0.45, 0] });
  floorPiece(b, { id: "diffuser", name: "Active rear diffuser", kind: "diffuser", pts: [[-1.75, -0.8], [-1.75, 0.8], [-2.38, 0.85], [-2.38, -0.85]], y: 0.17, note: "Active diffuser (Rimac). Approximated.", basis: "approximate", ex: [-0.6, -0.45, 0] });
  return b.done("vehicle", { pos: [4.6, 2.2, 5.2], target: [0, 0.5, 0] }, "#3e4a52");
}

function powertrainRig() {
  const b = new RigBuilder();
  drivetrain(b, true);
  for (const s of [1, -1]) b.add({ id: `coolant-${s > 0 ? "l" : "r"}`, name: `Coolant line, ${s > 0 ? "left" : "right"}`, kind: "coolant-pipe", system: "cooling", group: "cooling", ...tubePath([[-0.72, 0.1, s * 0.5], [0.2, 0.08, s * 0.24], [fx - 0.4, 0.2, s * 0.24]], 0.016), mat: "black", ex: [0, -0.3, s * 0.4], stage: 6, basis: "conceptual", note: "Battery and drive-unit coolant circuit. Routing drawn conceptually." });
  b.asm("cooling", "Cooling", "cooling");
  b.flow({ id: "cool-batt", kind: "coolant", label: "Coolant through the battery", pts: [[-0.72, 0.1, 0.5], [0.2, 0.08, 0.24], [fx - 0.4, 0.2, 0.24]] });
  b.flow({ id: "cool-front", kind: "coolant", label: "Coolant returning", pts: [[fx - 0.4, 0.2, -0.24], [0.2, 0.08, -0.24], [-0.72, 0.1, -0.5]] });
  return b.done("engine", { pos: [2.6, 1.7, 2.7], target: [0, 0.2, 0] }, "#3e4a52");
}
