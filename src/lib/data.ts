// Server-side data access. Records load lazily once per server process and are never shipped
// wholesale to the browser: pages receive only the slice they render.
import "server-only";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { DataIssue, Engine, Manufacturer, Source, Variant, Vehicle } from "./types";

const DIR = join(process.cwd(), "data");
function load<T>(file: string, fallback: T): T {
  const p = join(DIR, file);
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as T) : fallback;
}

interface Store {
  vehicles: Vehicle[];
  manufacturers: Manufacturer[];
  engines: Engine[];
  sources: Record<string, Source>;
  issues: DataIssue[];
  run: { startedAt: string; finishedAt: string; sources: string[]; counts: Record<string, number> } | null;
  vehicleBySlug: Map<string, Vehicle>;
  vehicleByQid: Map<string, Vehicle>;
  mfrBySlug: Map<string, Manufacturer>;
  engineBySlug: Map<string, Engine>;
  vehiclesByMfr: Map<string, Vehicle[]>;
  variants: Variant[];
  variantsBySlug: Map<string, Variant[]>;
}

let store: Store | null = null;
export function db(): Store {
  if (store) return store;
  const vehicles = load<Vehicle[]>("vehicles.json", []);
  const manufacturers = load<Manufacturer[]>("manufacturers.json", []);
  const engines = load<Engine[]>("engines.json", []);
  const vehiclesByMfr = new Map<string, Vehicle[]>();
  for (const v of vehicles) {
    const s = v.brand?.slug;
    if (!s) continue;
    if (!vehiclesByMfr.has(s)) vehiclesByMfr.set(s, []);
    vehiclesByMfr.get(s)!.push(v);
  }
  const variants = load<Variant[]>("variants.json", []);
  const variantsBySlug = new Map<string, Variant[]>();
  for (const x of variants) { if (!variantsBySlug.has(x.vehicleSlug)) variantsBySlug.set(x.vehicleSlug, []); variantsBySlug.get(x.vehicleSlug)!.push(x); }
  store = {
    variants,
    variantsBySlug,
    vehicles,
    manufacturers,
    engines,
    sources: load("sources.json", {}),
    issues: load("issues.json", []),
    run: load("ingest-run.json", null),
    vehicleBySlug: new Map(vehicles.map((v) => [v.slug, v])),
    vehicleByQid: new Map(vehicles.map((v) => [v.qid, v])),
    mfrBySlug: new Map(manufacturers.map((m) => [m.slug, m])),
    engineBySlug: new Map(engines.map((e) => [e.slug, e])),
    vehiclesByMfr,
  };
  return store;
}

/** Best single display value of a spec field: preferred rank first, else the first value. */
export function primary(field?: { values: { value: number; preferred?: boolean }[] }) {
  if (!field?.values.length) return undefined;
  return (field.values.find((v) => v.preferred) ?? field.values[0]).value;
}

export function specCount(v: Vehicle) {
  return Object.keys(v.specs).length;
}
