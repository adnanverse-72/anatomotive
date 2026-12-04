import type { Vehicle } from "../types";

export type AccuracyLevel = "verified" | "reconstruction" | "configuration" | "class" | "architecture";

export const ACCURACY: Record<AccuracyLevel, { title: string; short: string; body: string }> = {
  verified: { title: "Level 1: Verified vehicle-specific anatomy", short: "Verified", body: "Built from licensed engineering geometry for this exact vehicle." },
  reconstruction: { title: "Level 2: Researched reconstruction", short: "Reconstruction", body: "Vehicle-specific geometry reconstructed from cited technical references." },
  configuration: { title: "Level 3: Configuration-specific educational anatomy", short: "Configuration", body: "Generated from this vehicle's documented powertrain configuration (layout and cylinder count). Geometry is educational and not the real component shapes. Body proportions follow documented dimensions where available." },
  class: { title: "Level 3b: Powertrain-class educational anatomy", short: "Class-level", body: "Sources document only the powertrain type (for example 'electric' or 'combustion engine'). The anatomy shows how that type works and does not invent a cylinder count or layout." },
  architecture: { title: "Level 3c: General vehicle architecture", short: "Architecture", body: "No powertrain data is sourced yet. Chassis, suspension, brakes and body systems are shown generically. The powertrain bay is marked as undocumented and left empty." },
};

export function accuracyOf(v: Vehicle) {
  const b = v.powertrain.basis;
  const level: AccuracyLevel =
    b === "documented-engine" && (v.powertrain.cylinders || v.powertrain.layout !== "unknown") ? "configuration" : b === "documented-class" || b === "documented-engine" ? "class" : "architecture";
  return { level, ...ACCURACY[level] };
}
