// Unit normalisation and validation rules shared by all adapters.
import type { SpecKey } from "../../src/lib/types";

/** Conversion of a unit (by its English label) into the base unit of a field family. */
const LENGTH: Record<string, number> = {
  millimetre: 1, centimetre: 10, metre: 1000, inch: 25.4, foot: 304.8,
};
const MASS: Record<string, number> = {
  kilogram: 1, tonne: 1000, pound: 0.45359237, "short ton": 907.18474, "long ton": 1016.0469,
};
const SPEED: Record<string, number> = {
  "kilometre per hour": 1, "mile per hour": 1.609344, "metre per second": 3.6, knot: 1.852,
};
const POWER: Record<string, number> = {
  kilowatt: 1, watt: 0.001, megawatt: 1000, horsepower: 0.7456999, "metric horsepower": 0.73549875,
  "mechanical horsepower": 0.7456999, "brake horsepower": 0.7456999, "Pferdestärke": 0.73549875,
};
const VOLUME: Record<string, number> = {
  "cubic centimetre": 1, litre: 1000, "cubic inch": 16.387064, millilitre: 1, "cubic decimetre": 1000,
};
const DISTANCE: Record<string, number> = { kilometre: 1, mile: 1.609344, metre: 0.001 };

const FAMILY: Partial<Record<SpecKey, Record<string, number>>> = {
  lengthMm: LENGTH, widthMm: LENGTH, heightMm: LENGTH, wheelbaseMm: LENGTH, boreMm: LENGTH, strokeMm: LENGTH,
  massKg: MASS, topSpeedKmh: SPEED, powerKw: POWER, displacementCc: VOLUME, rangeKm: DISTANCE,
};

/** Returns the value in base units, or null when the unit is unknown for this field. */
export function toBase(key: SpecKey, amount: number, unitLabel: string | undefined): number | null {
  if (key === "totalProduced" || key === "cylinders") return amount;
  const fam = FAMILY[key];
  if (!fam) return null;
  if (!unitLabel) return null;
  const f = fam[unitLabel] ?? fam[unitLabel.toLowerCase()];
  return f == null ? null : amount * f;
}

/** Plausibility ranges for road and racing automobiles. Values outside are excluded and logged. */
export const RANGES: Record<SpecKey, [number, number]> = {
  lengthMm: [1500, 20000],
  widthMm: [900, 3500],
  heightMm: [700, 4500],
  wheelbaseMm: [1000, 8000],
  massKg: [150, 40000],
  topSpeedKmh: [10, 600],
  powerKw: [0.5, 2500],
  rangeKm: [5, 2000],
  displacementCc: [50, 30000],
  totalProduced: [1, 60_000_000],
  cylinders: [1, 24],
  boreMm: [30, 250],
  strokeMm: [30, 250],
};

/** Relative spread beyond which two sourced values are reported as a conflict, not merged. */
export const CONFLICT_TOLERANCE: Record<SpecKey, number> = {
  lengthMm: 0.015, widthMm: 0.015, heightMm: 0.02, wheelbaseMm: 0.01, massKg: 0.04,
  topSpeedKmh: 0.03, powerKw: 0.03, rangeKm: 0.05, displacementCc: 0.01, totalProduced: 0.02,
  cylinders: 0, boreMm: 0.01, strokeMm: 0.01,
};

export function slugify(s: string) {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Normalised company name used to merge "Ferrari" with "Ferrari S.p.A." etc. */
export function companyKey(name: string) {
  const base = slugify(name);
  const k = base
    .replace(
      /-(s-p-a|spa|s-a|sa|ag|gmbh|ltd|limited|inc|llc|plc|co|company|corporation|corp|n-v|nv|kg|s-r-l|srl|ab|as|a-s|sas|motor-company|motor-corporation|motors?|automobiles?|automobili|automotive|cars?)$/g,
      "",
    )
    .replace(/-(s-p-a|ag|gmbh|ltd|inc|motors?|automobiles?|cars?)$/g, "");
  // Don't collapse to a generic word ("General Motors" must not become "general").
  return k.length < 3 || ["general", "united", "american", "british", "national", "standard", "international"].includes(k) ? base : k;
}

export function yearOf(t: string | undefined): number | undefined {
  if (!t) return undefined;
  const m = /^(-?\d{1,4})-/.exec(t);
  return m ? Number(m[1]) : undefined;
}
