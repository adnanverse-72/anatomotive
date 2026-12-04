// Natural-language query parser → structured vehicle filters. Pure functions (no I/O) so they can
// be tested and reused by the catalogue, the search page and an API route.
import type { EngineLayout, Manufacturer, Variant, Vehicle, VehicleCategory, PowertrainKind } from "./types";

export interface VehicleFilter {
  text?: string;
  brands?: string[]; // manufacturer slugs
  yearFrom?: number;
  yearTo?: number;
  minPowerKw?: number;
  maxPowerKw?: number;
  minTopSpeed?: number;
  cylinders?: number;
  layout?: EngineLayout;
  powertrain?: PowertrainKind;
  categories?: VehicleCategory[];
  familyOf?: string; // qid: show this model and its generations
  hasSpecs?: boolean;
  aspiration?: Variant["aspiration"]; // matched through US EPA variants
  transmission?: "manual" | "automatic";
}

export interface ParsedQuery {
  filter: VehicleFilter;
  understood: string[]; // human-readable chips of what was applied
  unsupported: string[]; // parts of the query we cannot answer honestly yet, and why
}

const HP = 0.7456999, PS = 0.73549875;
const WORD_NUM: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10, twelve: 12, sixteen: 16 };

const CATEGORY_WORDS: [RegExp, VehicleCategory, string][] = [
  [/\bhypercars?\b/, "hypercar", "hypercar"],
  [/\bsupercars?\b/, "supercar", "supercar"],
  [/\bconcepts?( cars?)?\b/, "concept", "concept car"],
  [/\bprototypes?\b/, "prototype", "prototype"],
  [/\b(race|racing|motorsport|rally|formula)\b/, "racing", "motorsport"],
  [/\bclassics?\b/, "classic", "classic (production began before 1975)"],
  [/\b(suvs?|sport utility|off-?road(ers?)?)\b/, "suv", "SUV / off-road"],
  [/\bluxury\b/, "luxury", "luxury"],
  [/\bsports? cars?\b/, "sports", "sports car"],
  [/\b(trucks?|vans?|commercial)\b/, "commercial", "commercial"],
];

export function parseQuery(raw: string, manufacturers: Manufacturer[], vehicles?: Vehicle[]): ParsedQuery {
  let q = " " + raw.toLowerCase().replace(/[–—]/g, "-").replace(/,(?=\d{3})/g, "") + " ";
  const f: VehicleFilter = {};
  const understood: string[] = [];
  const unsupported: string[] = [];
  const eat = (re: RegExp) => { q = q.replace(re, " "); };

  // Attributes not yet in the database: say so instead of returning misleading results.
  const ASP = "aspiration comes from US EPA variant records only, so non-US and pre-1984 cars cannot match yet";
  const TRN = "transmission type comes from US EPA variant records only, so non-US and pre-1984 cars cannot match yet";
  if (/naturally[- ]aspirated/.test(q)) { f.aspiration = "naturally aspirated"; understood.push("naturally aspirated (EPA variants)"); unsupported.push(ASP); eat(/naturally[- ]aspirated/); }
  else if (/supercharged/.test(q)) { f.aspiration = "supercharged"; understood.push("supercharged (EPA variants)"); unsupported.push(ASP); eat(/supercharged/); }
  else if (/turbo(charged)?/.test(q)) { f.aspiration = "turbocharged"; understood.push("turbocharged (EPA variants)"); unsupported.push(ASP); eat(/(twin-|quad-)?turbo(charged)?/); }
  if (/\bmanual\b/.test(q)) { f.transmission = "manual"; understood.push("manual transmission (EPA variants)"); unsupported.push(TRN); eat(/manual( transmissions?| gearbox(es)?)?/); }
  else if (/\bautomatic\b/.test(q)) { f.transmission = "automatic"; understood.push("automatic transmission (EPA variants)"); unsupported.push(TRN); eat(/automatic( transmissions?| gearbox(es)?)?/); }
  const gaps: [RegExp, string][] = [
    [/dual[- ]clutch|\bdct\b|gearbox|transmission/, "detailed transmission technology is not yet sourced, so results are not filtered by it"],
    [/carbon[- ]fib(re|er)|monocoque|chassis|aluminium|aluminum/, "chassis construction and materials are not yet sourced, so results are not filtered by them"],
    [/active suspension|adaptive suspension|air suspension/, "suspension technology is not yet sourced, so results are not filtered by it"],
    [/\bdesigned by\b|\bdesigner\b/, "designer search is matched by name only where a designer is recorded"],
  ];
  for (const [re, why] of gaps) if (re.test(q)) { unsupported.push(why); eat(re); }

  // Power
  const pw = /(more than|over|above|at least|>=?|greater than|under|below|less than|<=?|up to)\s*([\d.]+)\s*(hp|bhp|horsepower|ps|cv|kw|kilowatts?)/.exec(q)
    ?? /([\d.]+)\s*(\+)?\s*(hp|bhp|horsepower|ps|kw)/.exec(q);
  if (pw) {
    const op = pw[1] && /\d/.test(pw[1]) ? (pw[2] === "+" ? "more than" : "more than") : pw[1];
    const n = Number(/\d/.test(pw[1]) ? pw[1] : pw[2]);
    const unit = pw[3];
    const kw = unit.startsWith("kw") || unit.startsWith("kilo") ? n : unit === "ps" || unit === "cv" ? n * PS : n * HP;
    if (/under|below|less|<|up to/.test(op)) { f.maxPowerKw = kw; understood.push(`power ≤ ${n} ${unit}`); }
    else { f.minPowerKw = kw; understood.push(`power ≥ ${n} ${unit}`); }
    eat(new RegExp(pw[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  const sp = /(more than|over|above|faster than)\s*(\d+)\s*(km\/h|kph|mph)/.exec(q);
  if (sp) {
    const n = Number(sp[2]);
    f.minTopSpeed = sp[3] === "mph" ? n * 1.609344 : n;
    understood.push(`top speed ≥ ${n} ${sp[3]}`);
    eat(/(more than|over|above|faster than)\s*\d+\s*(km\/h|kph|mph)/);
  }

  // Years
  let m = /(between|from)\s*(\d{4})\s*(and|to|-)\s*(\d{4})/.exec(q) ?? /\b(\d{4})\s*-\s*(\d{4})\b/.exec(q);
  if (m) {
    const [a, b] = m.length === 5 ? [Number(m[2]), Number(m[4])] : [Number(m[1]), Number(m[2])];
    f.yearFrom = Math.min(a, b); f.yearTo = Math.max(a, b);
    understood.push(`in production between ${f.yearFrom} and ${f.yearTo}`);
    eat(/(produced|built|made|manufactured)?\s*(between|from)?\s*\d{4}\s*(and|to|-)\s*\d{4}/);
  } else if ((m = /\b(\d{4})s\b/.exec(q))) {
    f.yearFrom = Number(m[1]); f.yearTo = f.yearFrom + 9;
    understood.push(`in production during the ${m[1]}s`); eat(/\b\d{4}s\b/);
  } else if ((m = /(before|after|since|in)\s*(\d{4})/.exec(q))) {
    const y = Number(m[2]);
    if (m[1] === "before") f.yearTo = y - 1; else if (m[1] === "in") { f.yearFrom = y; f.yearTo = y; } else f.yearFrom = y;
    understood.push(`${m[1]} ${y}`); eat(/(before|after|since|in)\s*\d{4}/);
  }

  // Engine layout / cylinders
  const lay = /\b([vwi])-?(\d{1,2})\b/.exec(q) ?? /\b(inline|straight|flat|boxer|v|w)[- ](\w+)\b/.exec(q);
  if (lay) {
    const kind = lay[1];
    const n = Number(lay[2]) || WORD_NUM[lay[2]];
    if (n) {
      f.cylinders = n;
      f.layout = kind === "v" ? "v" : kind === "w" ? "w" : kind === "flat" || kind === "boxer" ? "flat" : "inline";
      understood.push(`${f.layout === "inline" ? "inline" : f.layout === "flat" ? "flat" : f.layout.toUpperCase()}-${n} engine (documented engine only)`);
      eat(new RegExp(lay[0]));
    }
  }
  if (!f.layout && /\b(rotary|wankel)\b/.test(q)) { f.layout = "rotary"; understood.push("rotary (Wankel) engine"); eat(/\b(rotary|wankel)( engines?)?\b/); }
  if (!f.layout && /\b(boxer|flat)\b/.test(q)) { f.layout = "flat"; understood.push("flat / boxer engine"); eat(/\b(boxer|flat)( engines?)?\b/); }
  if (/\b(electric|ev|bev|battery)\b/.test(q)) { f.powertrain = "bev"; understood.push("battery-electric"); eat(/\b(electric|ev|bev|battery)\b( vehicles?| cars?)?/); }
  if (/\bplug-in hybrid|phev\b/.test(q)) { f.powertrain = "plug-in-hybrid"; understood.push("plug-in hybrid"); eat(/plug-in hybrid|phev/); }
  else if (/\bhybrid\b/.test(q)) { f.powertrain = "hybrid"; understood.push("hybrid"); eat(/\bhybrids?\b/); }
  if (/\b(\d{1,2}|two|three|four|five|six|eight|ten|twelve|sixteen)[- ]cylinders?\b/.test(q)) {
    const c = /\b(\d{1,2}|two|three|four|five|six|eight|ten|twelve|sixteen)[- ]cylinders?\b/.exec(q)!;
    f.cylinders = Number(c[1]) || WORD_NUM[c[1]]; understood.push(`${f.cylinders} cylinders`); eat(/\b\w+[- ]cylinders?\b/);
  }

  // Categories
  for (const [re, cat, label] of CATEGORY_WORDS) if (re.test(q)) { (f.categories ??= []).push(cat); understood.push(label); eat(re); }

  // Manufacturers (longest name first)
  const names = [...manufacturers].sort((a, b) => b.name.length - a.name.length);
  for (const mf of names) {
    const n = mf.name.toLowerCase();
    if (n.length < 2) continue;
    const re = new RegExp(`(^|[^a-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}('s)?(?=[^a-z0-9]|$)`);
    if (re.test(q)) {
      (f.brands ??= []).push(mf.slug);
      understood.push(`by ${mf.name}`);
      q = q.replace(re, " ");
    }
  }

  // "every generation of X" → family
  const gen = /(generations?|every|all) (of )?(the )?(.+)/.exec(q.trim());
  const stop = /\b(show|find|list|me|all|every|ever|cars?|vehicles?|models?|with|and|the|of|engines?|produced|manufactured|made|built|using|that|which|have|has|a|an|in|by|generations?|compare|vs|versus)\b/g;
  let rest = q.replace(stop, " ").replace(/[^a-z0-9 .'-]/g, " ").replace(/\s+/g, " ").trim();
  if (gen && vehicles && rest) {
    const fam = vehicles.find((v) => v.name.toLowerCase().endsWith(rest) && v.generations.length > 0 && (!f.brands || f.brands.includes(v.brand?.slug ?? "")));
    if (fam) { f.familyOf = fam.qid; understood.push(`generations of ${fam.name}`); rest = ""; }
  }
  if (rest) { f.text = rest; understood.push(`name contains “${rest}”`); }
  return { filter: f, understood, unsupported: [...new Set(unsupported)] };
}

export function powerOf(v: Vehicle): number | undefined {
  const field = v.specs.powerKw;
  if (!field?.values.length) return undefined;
  return Math.max(...field.values.map((x) => x.value));
}

export function applyFilter(vs: Vehicle[], f: VehicleFilter, variants?: Map<string, Variant[]>): Vehicle[] {
  return vs.filter((v) => {
    if (f.aspiration || f.transmission) {
      const vv = variants?.get(v.slug) ?? [];
      if (!vv.some((x) => (!f.aspiration || x.aspiration === f.aspiration) && (!f.transmission || (x.transmission ?? "").toLowerCase().startsWith(f.transmission === "manual" ? "manual" : "auto")))) return false;
    }
    if (f.brands?.length && !f.brands.includes(v.brand?.slug ?? "") && !f.brands.includes(manufacturerSlug(v))) return false;
    if (f.text && !`${v.name} ${v.brand?.name ?? ""} ${v.engines.map((e) => e.name).join(" ")} ${v.designers.map((d) => d.name).join(" ")}`.toLowerCase().includes(f.text)) return false;
    if (f.yearFrom != null || f.yearTo != null) {
      if (!v.productionStart) return false;
      const end = v.productionEnd ?? v.productionStart;
      if (f.yearTo != null && v.productionStart > f.yearTo) return false;
      if (f.yearFrom != null && end < f.yearFrom) return false;
    }
    if (f.minPowerKw != null && !((powerOf(v) ?? -1) >= f.minPowerKw)) return false;
    if (f.maxPowerKw != null && !((powerOf(v) ?? Infinity) <= f.maxPowerKw)) return false;
    if (f.minTopSpeed != null) { const t = v.specs.topSpeedKmh?.values.map((x) => x.value); if (!t || Math.max(...t) < f.minTopSpeed) return false; }
    if (f.cylinders != null && v.powertrain.cylinders !== f.cylinders) return false;
    if (f.layout && v.powertrain.layout !== f.layout) return false;
    if (f.powertrain && !(v.powertrain.kind === f.powertrain || (f.powertrain === "hybrid" && v.powertrain.kind === "plug-in-hybrid"))) return false;
    if (f.categories?.length && !f.categories.every((c) => v.categories.includes(c))) return false;
    if (f.familyOf && v.qid !== f.familyOf && v.family?.id !== f.familyOf) return false;
    if (f.hasSpecs && Object.keys(v.specs).length === 0) return false;
    return true;
  });
}

function manufacturerSlug(v: Vehicle) { return v.manufacturer?.slug ?? ""; }
