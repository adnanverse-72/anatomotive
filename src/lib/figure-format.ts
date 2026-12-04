import type { FigureKey } from "./collection-types";
import type { UnitSystem } from "./units";

export const FIG_LABEL: Record<FigureKey, string> = {
  powerKw: "Maximum power", torqueNm: "Maximum torque", massKg: "Weight", displacementCc: "Displacement",
  lengthMm: "Length", widthMm: "Width", heightMm: "Height", wheelbaseMm: "Wheelbase", topSpeedKmh: "Top speed",
  zeroTo100s: "0–100 km/h", zeroTo60mphS: "0–60 mph", zeroTo200s: "0–200 km/h",
};

const f = (n: number, d = 0) => n.toLocaleString("en-GB", { maximumFractionDigits: d, minimumFractionDigits: d });

export function formatFig(k: FigureKey, v: number, sys: UnitSystem): { value: string; unit: string; alt?: string } {
  switch (k) {
    case "powerKw": return sys === "metric" ? { value: f(v / 0.7355), unit: "PS", alt: `${f(v)} kW` } : { value: f(v / 0.7457), unit: "hp", alt: `${f(v)} kW` };
    case "torqueNm": return sys === "metric" ? { value: f(v), unit: "N·m" } : { value: f(v / 1.35582), unit: "lb·ft" };
    case "massKg": return sys === "metric" ? { value: f(v), unit: "kg" } : { value: f(v / 0.45359237), unit: "lb" };
    case "displacementCc": return sys === "metric" ? { value: f(v / 1000, 1), unit: "L", alt: `${f(v)} cc` } : { value: f(v / 16.387), unit: "cu in", alt: `${f(v / 1000, 1)} L` };
    case "topSpeedKmh": return sys === "metric" ? { value: f(v), unit: "km/h" } : { value: f(v / 1.609344), unit: "mph" };
    case "zeroTo100s": case "zeroTo60mphS": case "zeroTo200s": return { value: f(v, v < 10 ? 1 : 1), unit: "s" };
    default: return sys === "metric" ? { value: f(v), unit: "mm" } : { value: f(v / 25.4, 1), unit: "in" };
  }
}

export const CLAIM_LABEL = {
  "manufacturer-claimed": "Manufacturer claim",
  "independently-tested": "Independently tested",
  reported: "Reported figure",
} as const;
