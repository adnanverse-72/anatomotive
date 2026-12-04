// Metric ⇄ imperial formatting. Stored values are metric base units (mm, kg, km/h, kW, cc, km).
import type { SpecKey } from "./types";

export type UnitSystem = "metric" | "imperial";

export const SPEC_LABEL: Record<SpecKey, string> = {
  lengthMm: "Length",
  widthMm: "Width",
  heightMm: "Height",
  wheelbaseMm: "Wheelbase",
  massKg: "Mass",
  topSpeedKmh: "Top speed",
  powerKw: "Power",
  rangeKm: "Range",
  displacementCc: "Displacement",
  totalProduced: "Units produced",
  cylinders: "Cylinders",
  boreMm: "Bore",
  strokeMm: "Stroke",
};

const fmt = (n: number, d = 0) => n.toLocaleString("en-GB", { maximumFractionDigits: d, minimumFractionDigits: 0 });

export function formatSpec(key: SpecKey, v: number, sys: UnitSystem): { value: string; unit: string } {
  switch (key) {
    case "lengthMm":
    case "widthMm":
    case "heightMm":
    case "wheelbaseMm":
      return sys === "metric" ? { value: fmt(v), unit: "mm" } : { value: fmt(v / 25.4, 1), unit: "in" };
    case "boreMm":
    case "strokeMm":
      return sys === "metric" ? { value: fmt(v, 1), unit: "mm" } : { value: fmt(v / 25.4, 2), unit: "in" };
    case "massKg":
      return sys === "metric" ? { value: fmt(v), unit: "kg" } : { value: fmt(v / 0.45359237), unit: "lb" };
    case "topSpeedKmh":
      return sys === "metric" ? { value: fmt(v), unit: "km/h" } : { value: fmt(v / 1.609344), unit: "mph" };
    case "powerKw":
      // Power is shown in kW plus PS (metric) or hp (imperial); both are conversions of the same sourced value.
      return sys === "metric"
        ? { value: `${fmt(v)} kW · ${fmt(v / 0.73549875)}`, unit: "PS" }
        : { value: fmt(v / 0.7456999), unit: "hp" };
    case "rangeKm":
      return sys === "metric" ? { value: fmt(v), unit: "km" } : { value: fmt(v / 1.609344), unit: "mi" };
    case "displacementCc":
      return sys === "metric" ? { value: fmt(v), unit: "cc" } : { value: fmt(v / 16.387064), unit: "cu in" };
    case "totalProduced":
      return { value: fmt(v), unit: "units" };
    case "cylinders":
      return { value: fmt(v), unit: "" };
  }
}
