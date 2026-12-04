// Anatomotive core data model.
// Hierarchy: Manufacturer → Model family → Generation (→ Model year → Variant → Configuration).
// Model years, variants and technical configurations are modelled but only populated when a
// source documents them; nothing is synthesised to make the hierarchy look complete.

export type SourceTier =
  | "manufacturer" // official manufacturer document / press release
  | "independent-test" // independently measured (magazine test, NHTSA, EPA)
  | "government" // regulatory database (EPA fueleconomy.gov, NHTSA vPIC)
  | "reference-database" // curated secondary database (Wikidata)
  | "encyclopedia"; // Wikipedia text

export interface Source {
  id: string;
  title: string;
  url: string;
  publisher: string;
  tier: SourceTier;
  licence: string;
  retrievedAt: string; // ISO date the pipeline fetched it
}

/** One sourced value. Values are stored in SI-ish base units (mm, kg, km/h, kW, cc, km). */
export interface SpecValue {
  value: number;
  sourceId: string;
  /** Citation the source itself gives for this value (e.g. Wikidata statement reference). */
  citedUrl?: string;
  citedWork?: string;
  claim: "manufacturer-claimed" | "independently-tested" | "unspecified";
  preferred?: boolean;
  note?: string;
}

export interface SpecField {
  key: SpecKey;
  values: SpecValue[];
  /** Set when sources disagree beyond tolerance: we show all values instead of picking one. */
  conflict?: boolean;
}

export type SpecKey =
  | "lengthMm"
  | "widthMm"
  | "heightMm"
  | "wheelbaseMm"
  | "massKg"
  | "topSpeedKmh"
  | "powerKw"
  | "rangeKm"
  | "displacementCc"
  | "totalProduced"
  | "cylinders"
  | "boreMm"
  | "strokeMm";

export interface EntityRef {
  id: string; // QID or internal id
  name: string;
  slug?: string; // when it resolves to a page in Anatomotive
}

export interface Manufacturer {
  slug: string;
  qid: string;
  name: string;
  description?: string;
  countries: EntityRef[];
  founded?: number;
  dissolved?: number;
  status: "active" | "defunct" | "unknown";
  founders: EntityRef[];
  headquarters: EntityRef[];
  parents: EntityRef[];
  website?: string;
  kinds: string[]; // e.g. "automobile manufacturer", "car brand"
  wikipedia?: string;
  modelCount: number;
  sourceIds: string[];
}

export type PowertrainKind =
  | "ice"
  | "hybrid"
  | "plug-in-hybrid"
  | "bev"
  | "fuel-cell"
  | "steam"
  | "unknown";

export type EngineLayout =
  | "inline"
  | "v"
  | "w"
  | "flat"
  | "rotary"
  | "single"
  | "electric"
  | "unknown";

export interface Engine {
  id: string; // qid
  slug: string;
  name: string;
  description?: string;
  manufacturer?: EntityRef;
  configuration?: EntityRef; // raw Wikidata configuration item
  layout: EngineLayout;
  cylinders?: number;
  displacementCc?: SpecField;
  boreMm?: SpecField;
  strokeMm?: SpecField;
  powerKw?: SpecField;
  valvetrain?: EntityRef[];
  fuelSystem?: EntityRef[];
  coolant?: EntityRef[];
  kinds: string[];
  isGenericClass: boolean; // e.g. "internal combustion engine" rather than a specific engine
  usedBy: string[]; // vehicle slugs
  wikipedia?: string;
}

/** The documented mechanical architecture used to build anatomy. Every field records its basis. */
export interface Powertrain {
  kind: PowertrainKind;
  layout: EngineLayout;
  cylinders?: number;
  basis: "documented-engine" | "documented-class" | "inferred-from-category" | "undocumented";
  basisNote: string;
}

export interface Vehicle {
  slug: string;
  qid: string;
  name: string;
  description?: string;
  manufacturer?: EntityRef;
  brand?: EntityRef;
  /** Parent model family when this item is a generation / sub-model. */
  family?: EntityRef;
  generations: EntityRef[]; // children (generations / sub-models) present in the database
  classes: EntityRef[]; // instance-of classes, e.g. "sports car", "concept car"
  categories: VehicleCategory[];
  productionStart?: number;
  productionEnd?: number;
  countries: EntityRef[];
  designers: EntityRef[];
  assembly: EntityRef[];
  predecessors: EntityRef[];
  successors: EntityRef[];
  engines: EntityRef[];
  bodyStyles: EntityRef[];
  specs: Partial<Record<SpecKey, SpecField>>;
  powertrain: Powertrain;
  wikipedia?: string;
  sourceIds: string[];
}

export type VehicleCategory =
  | "hypercar"
  | "supercar"
  | "sports"
  | "luxury"
  | "concept"
  | "prototype"
  | "racing"
  | "classic"
  | "electric"
  | "suv"
  | "commercial"
  | "economy"
  | "other";

export interface DataIssue {
  kind: "conflict" | "out-of-range" | "duplicate-merged" | "missing-manufacturer" | "unit-unknown";
  entity: string;
  field?: string;
  detail: string;
}

export interface IngestRun {
  startedAt: string;
  finishedAt: string;
  sources: string[];
  counts: Record<string, number>;
}

/** Model year → Variant → Technical configuration (currently from US EPA records). */
export interface Variant {
  id: string;
  vehicleSlug: string;
  year: number;
  make: string;
  model: string;
  trim: string; // EPA option text, e.g. "Auto (AM-S8), 6 cyl, 3.0 L, Turbo"
  cylinders?: number;
  displacementL?: number;
  transmission?: string;
  drive?: string;
  fuel?: string;
  aspiration?: "naturally aspirated" | "turbocharged" | "supercharged" | "turbo+supercharged";
  powertrain: PowertrainKind;
  evMotor?: string;
  rangeMi?: number;
  vehicleClass?: string;
  engineDescriptor?: string;
  source: { url: string; apiUrl: string; publisher: string; licence: string; retrievedAt: string };
}
