import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { db } from "./data";
import type { Car, FigureKey, Photo } from "./collection-types";

// Manual research corrections live in data/collection-overrides.json, keyed by slug. Each override
// figure carries its own source URL, so a corrected value is never anonymous.
type Override = Partial<Omit<Car, "figures" | "engine">> & { figures?: Car["figures"]; engine?: Partial<Car["engine"]>; exclude?: boolean; removeFigures?: FigureKey[]; removeTested?: FigureKey[]; reviewNote?: string };

let cache: { cars: Car[]; bySlug: Map<string, Car> } | null = null;
const read = <T,>(f: string, fallback: T): T => {
  const p = join(process.cwd(), "data", f);
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as T) : fallback;
};

export function collection() {
  if (cache) return cache;
  const raw = read<Car[]>("collection.json", []);
  const media = read<Record<string, Photo[]>>("media.json", {});
  const overrides = read<Record<string, Override>>("collection-overrides.json", {});
  const { vehicleByQid } = db();
  const cars: Car[] = [];
  for (const c of raw) {
    const o = overrides[c.slug] ?? {};
    if (o.exclude) continue;
    const figures = { ...c.figures, ...(o.figures ?? {}) };
    for (const k of o.removeFigures ?? []) delete figures[k];
    const tested = { ...(c.tested ?? {}) };
    for (const k of o.removeTested ?? []) delete tested[k];
    const car: Car = { ...c, ...o, engine: { ...c.engine, ...(o.engine ?? {}) }, figures, tested, photos: media[c.slug] ?? [] } as Car;
    car.startYear = Number(car.production?.match(/\b(19|20)\d{2}\b/)?.[0]) || undefined;
    const enc = car.article.wikidata ? vehicleByQid.get(car.article.wikidata) : undefined;
    if (enc) car.encyclopediaSlug = enc.slug;
    cars.push(car);
  }
  cache = { cars, bySlug: new Map(cars.map((c) => [c.slug, c])) };
  return cache;
}

export const leadPhoto = (c: Car) => c.photos.find((p) => p.lead) ?? c.photos[0];
export const ps = (kw: number) => Math.round(kw / 0.7355);
export const hp = (kw: number) => Math.round(kw / 0.7457);
export function powerToWeight(c: Car) {
  const p = c.figures.powerKw?.value, m = c.figures.massKg?.value;
  return p && m ? { psPerTonne: Math.round(ps(p) / (m / 1000)), kgPerPs: m / ps(p), massNote: c.figures.massKg?.note } : undefined;
}
