// Sourced engineering research per vehicle (data/engineering/<slug>.json) and the matching
// engineering-visualisation model (public/models/<slug>.glb, built by scripts/blender/build_vehicle.py).
import sf90 from "../../data/engineering/ferrari-sf90-stradale.json";
import revuelto from "../../data/engineering/lamborghini-revuelto.json";
import chiron from "../../data/engineering/bugatti-chiron.json";
import gt3rs from "../../data/engineering/porsche-911-gt3-rs.json";
import jesko from "../../data/engineering/koenigsegg-jesko.json";
import nevera from "../../data/engineering/rimac-nevera.json";

export type Confidence = "verified" | "reported" | "derived";
export interface EngField { value: string | number; quote: string; source: string; confidence: Confidence; note?: string }
export interface EngSource { url: string; title: string; kind: "manufacturer" | "manufacturer-reprint" | "secondary"; accessed: string }
export interface Engineering {
  slug: string; name: string; year: number; powertrain: "ice" | "phev" | "bev";
  sources: Record<string, EngSource>;
  fields: Record<string, EngField>;
  notStated: string[];
  conflicts?: string[];
}

const ALL = [sf90, revuelto, chiron, gt3rs, jesko, nevera] as unknown as Engineering[];
const BY = new Map(ALL.map((e) => [e.slug, e]));

export function engineeringOf(slug: string): Engineering | undefined {
  return BY.get(slug);
}
export function modelUrl(slug: string): string | undefined {
  return BY.has(slug) ? `/models/${slug}.glb` : undefined;
}
export const ENGINEERED = ALL.map((e) => e.slug);

export const FIELD_LABEL: Record<string, string> = {
  "engine.layout": "Engine layout", "engine.family": "Engine family", "engine.position": "Engine position", "engine.cylinders": "Cylinders",
  "engine.bankAngleDeg": "Bank angle (°)", "engine.displacementCc": "Displacement (cc)", "engine.boreMm": "Bore (mm)", "engine.strokeMm": "Stroke (mm)",
  "engine.compression": "Compression ratio", "engine.crankshaft": "Crankshaft", "engine.lubrication": "Lubrication", "engine.induction": "Induction",
  "engine.turboArrangement": "Turbo arrangement", "engine.turboStagingRpm": "Second turbo stage (rpm)", "engine.chargeCooling": "Charge cooling",
  "engine.injection": "Fuel injection", "engine.firingIntervalDeg": "Firing interval (°)", "engine.boostBar": "Boost (bar)", "engine.massKg": "Engine mass (kg)",
  "engine.powerCv": "Engine power (CV)", "engine.powerPs": "Engine power (PS)", "engine.powerKw": "Engine power (kW)", "engine.powerHp": "Engine power",
  "engine.powerRpm": "Peak power (rpm)", "engine.torqueNm": "Engine torque (N·m)", "engine.torqueRpm": "Peak torque (rpm)", "engine.maxRpm": "Max engine speed (rpm)",
  "engine.redlineRpm": "Redline (rpm)", "system.powerCv": "System power (CV)", "electric.motors": "Electric motors", "electric.motorType": "Motor type",
  "electric.powerCv": "Electric power (CV)", "electric.front": "Front e-axle", "electric.rear": "Rear motor", "electric.frontMotor": "Front motors",
  "electric.rearMotor": "Rear motors", "electric.inverters": "Inverters", "battery.chemistry": "Battery chemistry", "battery.capacityKwh": "Battery (kWh)",
  "battery.cells": "Cells", "battery.maxVoltage": "Max voltage (V)", "battery.location": "Battery location", "battery.cooling": "Battery cooling",
  "battery.evRangeKm": "Electric range (km)", "transmission.type": "Transmission", "transmission.gears": "Gears", "transmission.reverse": "Reverse",
  "transmission.position": "Gearbox position", "transmission.front": "Front gearboxes", "transmission.rear": "Rear gearbox", "drivetrain": "Drivetrain",
  "drivetrain.torqueVectoring": "Torque vectoring", "drivetrain.differentials": "Differentials", "drivetrain.rearDiff": "Rear differential",
  "chassis": "Chassis", "body.cfrp": "Carbon body panels", "suspension": "Suspension", "suspension.front": "Front suspension", "suspension.rear": "Rear suspension",
  "suspension.dampers": "Dampers", "steering.rearAxle": "Rear-axle steering", "steering.rear": "Rear steering", "brakes": "Brakes", "brakes.front": "Front brakes",
  "brakes.rear": "Rear brakes", "brakes.pccb": "Optional ceramic brakes", "brakes.discs": "Brake discs", "brakes.frontPistons": "Front pistons",
  "brakes.rearPistons": "Rear pistons", "brakes.discMm": "Disc diameter", "cooling": "Cooling", "cooling.radiators": "Radiators", "cooling.htLoop": "High-temp loop",
  "cooling.ltLoop": "Low-temp loop", "aero.rearWing": "Rear wing", "aero.drs": "Drag reduction", "aero.downforce": "Downforce", "aero.downforceKg": "Downforce (kg)",
  "aero.airBrake": "Air brake", "aero.spoilerPositions": "Spoiler positions", "aero.active": "Active aero", "aero.cd": "Drag coefficient", "tyres": "Tyres",
  "dimensions.lengthMm": "Length (mm)", "dimensions.widthMm": "Width (mm)", "dimensions.heightMm": "Height (mm)", "dimensions.wheelbaseMm": "Wheelbase (mm)",
  "dimensions.trackMm": "Track (mm)", "dimensions.trackFrontMm": "Front track (mm)", "dimensions.trackRearMm": "Rear track (mm)", "massKg": "Weight (kg)",
  "weightDistribution": "Weight distribution (F/R)", "zeroTo100s": "0–100 km/h (s)", "topSpeedKmh": "Top speed (km/h)", "powerKw": "Power (kW)", "torqueNm": "Torque (N·m)",
  "fuelTankL": "Fuel tank (L)", "brakes.front.": "Front brakes",
};

export interface RenderView { src: string; category: "exterior" | "engineering"; view: string; caption: string }
const VIEW_CAPTION: Record<string, string> = {
  "exterior-front-three-quarter": "Front three-quarter", "exterior-rear-three-quarter": "Rear three-quarter", "exterior-side": "Side elevation",
  "exterior-top": "Plan view", "engineering-exploded": "Exploded view", "engineering-powertrain": "Powertrain, body removed", "engineering-chassis-top": "Chassis and packaging, from above",
};
/** Original Anatomotive Blender renders listed in public/assets/vehicles/<marque>/<model>/manifest.json. */
export async function rendersOf(slug: string): Promise<RenderView[]> {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const [marque, ...rest] = slug.split("-");
  const dir = `/assets/vehicles/${marque}/${rest.join("-")}`;
  try {
    const m = JSON.parse(await readFile(join(process.cwd(), "public", dir, "manifest.json"), "utf8")) as { views: { file: string; category: "exterior" | "engineering"; view: string }[] };
    return m.views.map((v) => ({ src: `${dir}/${v.file}`, category: v.category, view: v.view, caption: VIEW_CAPTION[v.view] ?? v.view }));
  } catch {
    return [];
  }
}
