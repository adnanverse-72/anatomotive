/*
 * Anatomotive ingestion pipeline — Wikidata stage.
 *   discover → fetch statements (with references) → normalise units → validate ranges →
 *   detect conflicts → merge duplicates → derive hierarchy & powertrain basis → write JSON.
 * Raw responses are cached under data/raw, so a rerun resumes without refetching.
 * Run: NODE_USE_ENV_PROXY=1 npx tsx scripts/ingest/run.ts   (add --refresh to bypass the cache)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type {
  DataIssue, Engine, EngineLayout, EntityRef, Manufacturer, Powertrain, Source, SpecField, SpecKey,
  SpecValue, Vehicle, VehicleCategory,
} from "../../src/lib/types";
import { CONFLICT_TOLERANCE, RANGES, companyKey, slugify, toBase, yearOf } from "./normalize";
import { chunk, fetchEnwiki, fetchLabels, fetchStatements, listModelItems, type Statement } from "./sources/wikidata";

const OUT = join(process.cwd(), "data");
const today = new Date().toISOString().slice(0, 10);
const issues: DataIssue[] = [];

const MODEL_PROPS = [
  "P31", "P176", "P1716", "P279", "P179", "P155", "P156", "P516", "P287", "P1071", "P495",
  "P571", "P5204", "P2669", "P580", "P582", "P729",
  "P2043", "P2049", "P2048", "P3039", "P2067", "P2052", "P2109", "P2073", "P1092", "P8628", "P1002",
];
const ENGINE_PROPS = ["P31", "P176", "P1100", "P1002", "P1211", "P2556", "P2557", "P8628", "P2109", "P1078", "P588"];
const MFR_PROPS = ["P31", "P17", "P571", "P576", "P112", "P159", "P749", "P856"];

const SPEC_PROP: Record<string, SpecKey> = {
  P2043: "lengthMm", P2049: "widthMm", P2048: "heightMm", P3039: "wheelbaseMm", P2067: "massKg",
  P2052: "topSpeedKmh", P2109: "powerKw", P2073: "rangeKm", P1092: "totalProduced", P8628: "displacementCc",
  P1100: "cylinders", P2556: "boreMm", P2557: "strokeMm",
};

const WIKIDATA_SOURCE = (qid: string): Source => ({
  id: `wd:${qid}`,
  title: `Wikidata item ${qid}`,
  url: `https://www.wikidata.org/wiki/${qid}`,
  publisher: "Wikidata (Wikimedia Foundation)",
  tier: "reference-database",
  licence: "CC0 1.0",
  retrievedAt: today,
});

async function batched<T>(ids: string[], size: number, label: string, fn: (b: string[]) => Promise<T[]>) {
  const out: T[] = [];
  const batches = chunk(ids, size);
  for (let i = 0; i < batches.length; i++) {
    process.stdout.write(`\r  ${label}: batch ${i + 1}/${batches.length}   `);
    out.push(...(await fn(batches[i])));
  }
  process.stdout.write("\n");
  return out;
}

function group(statements: Statement[]) {
  const by = new Map<string, Map<string, Statement[]>>();
  for (const s of statements) {
    if (!by.has(s.item)) by.set(s.item, new Map());
    const m = by.get(s.item)!;
    if (!m.has(s.prop)) m.set(s.prop, []);
    m.get(s.prop)!.push(s);
  }
  return by;
}

async function main() {
  const started = new Date().toISOString();
  console.log("1. Discovering automobile models on Wikidata…");
  const discovered = await listModelItems();
  const modelIds = [...new Set(discovered.map((d) => d.model))];
  console.log(`   ${modelIds.length} model items`);

  console.log("2. Fetching model statements with references…");
  const modelSt = group(await batched(modelIds, 200, "models", (b) => fetchStatements(b, MODEL_PROPS)));

  const engineIds = new Set<string>();
  const mfrIds = new Set<string>();
  for (const [, props] of modelSt) {
    const isQ = (v: string) => /^Q\d+$/.test(v);
    props.get("P516")?.forEach((s) => isQ(s.value) && engineIds.add(s.value));
    props.get("P176")?.forEach((s) => isQ(s.value) && mfrIds.add(s.value));
    props.get("P1716")?.forEach((s) => isQ(s.value) && mfrIds.add(s.value));
  }
  console.log(`3. Fetching ${engineIds.size} engines/powerplants and ${mfrIds.size} manufacturers/brands…`);
  const engineSt = group(await batched([...engineIds], 200, "engines", (b) => fetchStatements(b, ENGINE_PROPS)));
  const mfrSt = group(await batched([...mfrIds], 200, "manufacturers", (b) => fetchStatements(b, MFR_PROPS)));

  // Every QID we need a human label for (values, units, cited works).
  const labelIds = new Set<string>([...modelIds, ...engineIds, ...mfrIds]);
  for (const g of [modelSt, engineSt, mfrSt])
    for (const [, props] of g)
      for (const [, list] of props)
        for (const s of list) {
          if (/^Q\d+$/.test(s.value)) labelIds.add(s.value);
          if (s.unit && /^Q\d+$/.test(s.unit)) labelIds.add(s.unit);
          if (s.statedIn) labelIds.add(s.statedIn);
        }
  console.log(`4. Fetching labels for ${labelIds.size} entities…`);
  const labels: Record<string, { label?: string; description?: string }> = {};
  for (const part of await batched([...labelIds], 400, "labels", async (b) => [await fetchLabels(b)])) Object.assign(labels, part);
  console.log("5. Resolving English Wikipedia articles…");
  const wiki: Record<string, string> = {};
  for (const part of await batched([...modelIds, ...engineIds, ...mfrIds], 400, "enwiki", async (b) => [await fetchEnwiki(b)]))
    Object.assign(wiki, part);

  const L = (id: string) => labels[id]?.label ?? id;
  const ref = (id: string): EntityRef => ({ id, name: L(id) });
  const refs = (list?: Statement[]) => {
    const seen = new Set<string>();
    return (list ?? []).filter((s) => /^Q\d+$/.test(s.value) && !seen.has(s.value) && seen.add(s.value)).map((s) => ref(s.value));
  };
  const sources = new Map<string, Source>();

  function specField(entity: string, key: SpecKey, list?: Statement[]): SpecField | undefined {
    if (!list?.length) return undefined;
    const values: SpecValue[] = [];
    for (const s of list) {
      const raw = s.amount ?? Number(s.value);
      if (!Number.isFinite(raw)) continue;
      const unitLabel = s.unit && s.unit !== "Q199" ? labels[s.unit]?.label : undefined; // Q199 = "1" (unitless)
      const v = toBase(key, raw, unitLabel);
      if (v == null) {
        issues.push({ kind: "unit-unknown", entity, field: key, detail: `${raw} ${unitLabel ?? "(no unit)"} not convertible` });
        continue;
      }
      const [lo, hi] = RANGES[key];
      if (v < lo || v > hi) {
        issues.push({ kind: "out-of-range", entity, field: key, detail: `${raw} ${unitLabel ?? ""} → ${v} outside ${lo}–${hi}; excluded` });
        continue;
      }
      values.push({
        value: Math.round(v * 100) / 100,
        sourceId: `wd:${entity}`,
        citedUrl: s.refUrl,
        citedWork: s.statedIn ? L(s.statedIn) : undefined,
        claim: "unspecified",
        preferred: s.rank === "preferred" || undefined,
        note: s.qualStart || s.qualEnd ? `applies ${yearOf(s.qualStart) ?? "?"}–${yearOf(s.qualEnd) ?? ""}` : undefined,
      });
    }
    // Collapse identical values from the same statement cited twice.
    const uniq = values.filter((v, i) => values.findIndex((w) => w.value === v.value && w.citedUrl === v.citedUrl) === i);
    if (!uniq.length) return undefined;
    const nums = uniq.map((v) => v.value);
    const spread = (Math.max(...nums) - Math.min(...nums)) / Math.max(...nums);
    const conflict = spread > CONFLICT_TOLERANCE[key] && !uniq.some((v) => v.note);
    if (conflict) issues.push({ kind: "conflict", entity, field: key, detail: `values disagree: ${nums.join(", ")}` });
    return { key, values: uniq, conflict: conflict || undefined };
  }

  // ---------- Manufacturers (merge duplicates by normalised company name) ----------
  const modelCountByMfr = new Map<string, number>();
  for (const d of discovered) {
    const m = d.brand ?? d.manufacturer;
    if (m) modelCountByMfr.set(m, (modelCountByMfr.get(m) ?? 0) + 1);
  }
  const mfrByKey = new Map<string, Manufacturer>();
  const mfrAlias = new Map<string, string>(); // qid -> canonical slug
  const sortedMfrIds = [...mfrIds].sort((a, b) => (modelCountByMfr.get(b) ?? 0) - (modelCountByMfr.get(a) ?? 0));
  for (const id of sortedMfrIds) {
    const p = mfrSt.get(id) ?? new Map<string, Statement[]>();
    const name = L(id);
    if (name === id) continue; // no English label; skip rather than show a bare id
    const key = companyKey(name);
    const founded = yearOf(p.get("P571")?.[0]?.value);
    const dissolved = yearOf(p.get("P576")?.[0]?.value);
    sources.set(`wd:${id}`, WIKIDATA_SOURCE(id));
    const existing = mfrByKey.get(key);
    if (existing) {
      issues.push({ kind: "duplicate-merged", entity: id, detail: `"${name}" merged into "${existing.name}" (${existing.qid})` });
      existing.sourceIds.push(`wd:${id}`);
      existing.countries.push(...refs(p.get("P17")).filter((c) => !existing.countries.some((e) => e.id === c.id)));
      existing.founded ??= founded;
      existing.wikipedia ??= wiki[id];
      existing.website ??= p.get("P856")?.[0]?.value;
      mfrAlias.set(id, existing.slug);
      continue;
    }
    let slug = slugify(name);
    if ([...mfrByKey.values()].some((m) => m.slug === slug)) slug = `${slug}-${id.toLowerCase()}`;
    const m: Manufacturer = {
      slug, qid: id, name, description: labels[id]?.description,
      countries: refs(p.get("P17")), founded, dissolved,
      status: dissolved ? "defunct" : founded ? "active" : "unknown",
      founders: refs(p.get("P112")), headquarters: refs(p.get("P159")), parents: refs(p.get("P749")),
      website: p.get("P856")?.[0]?.value, kinds: refs(p.get("P31")).map((r) => r.name),
      wikipedia: wiki[id], modelCount: 0, sourceIds: [`wd:${id}`],
    };
    mfrByKey.set(key, m);
    mfrAlias.set(id, slug);
  }
  const mfrBySlug = new Map([...mfrByKey.values()].map((m) => [m.slug, m]));
  const mfrRef = (id?: string): EntityRef | undefined => {
    if (!id) return undefined;
    const slug = mfrAlias.get(id);
    const m = slug ? mfrBySlug.get(slug) : undefined;
    return m ? { id: m.qid, name: m.name, slug: m.slug } : undefined;
  };

  // ---------- Engines ----------
  const engines = new Map<string, Engine>();
  const usage = new Map<string, number>();
  for (const [, p] of modelSt) p.get("P516")?.forEach((s) => usage.set(s.value, (usage.get(s.value) ?? 0) + 1));
  const usedSlugs = new Set<string>();
  for (const id of engineIds) {
    const p = engineSt.get(id) ?? new Map<string, Statement[]>();
    const name = L(id);
    const cylF = specField(id, "cylinders", p.get("P1100"));
    // Configuration classes such as "V12 engine" or "straight-six engine" state the cylinder count in
    // their name; that is documented configuration, not a guess.
    const cylinders = cylF && !cylF.conflict ? cylF.values[0].value : cylindersFromName(name);
    const configuration = refs(p.get("P1002"))[0];
    const kinds = refs(p.get("P31")).map((r) => r.name);
    const manufacturer = mfrRef(p.get("P176")?.[0]?.value) ?? (p.get("P176")?.[0] ? ref(p.get("P176")![0].value) : undefined);
    const displacementCc = specField(id, "displacementCc", p.get("P8628"));
    const isGenericClass = !manufacturer && !cylinders && !displacementCc && ((usage.get(id) ?? 0) > 15 || /^(internal combustion|electric|petrol|gasoline|diesel|hybrid|steam|wankel|rotary|four-stroke|two-stroke)\b/i.test(name));
    let slug = slugify(name);
    if (usedSlugs.has(slug)) slug = `${slug}-${id.toLowerCase()}`;
    usedSlugs.add(slug);
    sources.set(`wd:${id}`, WIKIDATA_SOURCE(id));
    engines.set(id, {
      id, slug, name, description: labels[id]?.description, manufacturer, configuration,
      layout: layoutFrom([configuration?.name, name, ...kinds].join(" "), cylinders),
      cylinders, displacementCc,
      boreMm: specField(id, "boreMm", p.get("P2556")), strokeMm: specField(id, "strokeMm", p.get("P2557")),
      powerKw: specField(id, "powerKw", p.get("P2109")),
      valvetrain: refs(p.get("P1078")), fuelSystem: refs(p.get("P1211")), coolant: refs(p.get("P588")),
      kinds, isGenericClass, usedBy: [], wikipedia: wiki[id],
    });
  }

  // ---------- Vehicles ----------
  const vehicles = new Map<string, Vehicle>();
  const slugTaken = new Set<string>();
  const modelIdSet = new Set(modelIds);
  for (const id of modelIds) {
    const p = modelSt.get(id) ?? new Map<string, Statement[]>();
    const name = L(id);
    if (name === id) continue;
    const brandId = p.get("P1716")?.[0]?.value;
    const mfrId = p.get("P176")?.[0]?.value;
    const marque = mfrRef(brandId) ?? mfrRef(mfrId);
    if (!marque) issues.push({ kind: "missing-manufacturer", entity: id, detail: `${name}: manufacturer has no English label` });
    let slug = slugify(name);
    if (!slug || slugTaken.has(slug)) slug = `${slug}-${id.toLowerCase()}`;
    slugTaken.add(slug);
    // Classes: instance-of plus subclass-of targets that are vehicle types (not other models).
    const classes = [...refs(p.get("P31")), ...refs((p.get("P279") ?? []).filter((x) => !modelIdSet.has(x.value)))].filter(
      (c, i, a) => a.findIndex((d) => d.id === c.id) === i,
    );
    const parentModel = [...(p.get("P179") ?? []), ...(p.get("P279") ?? [])].find((s) => modelIdSet.has(s.value) && s.value !== id);
    const specs: Partial<Record<SpecKey, SpecField>> = {};
    for (const [prop, key] of Object.entries(SPEC_PROP)) {
      if (key === "cylinders" || key === "boreMm" || key === "strokeMm") continue;
      const f = specField(id, key, p.get(prop));
      if (f) specs[key] = f;
    }
    const start = Math.min(...["P5204", "P571", "P580", "P729"].map((k) => yearOf(p.get(k)?.[0]?.value) ?? Infinity));
    const end = yearOf(p.get("P2669")?.[0]?.value) ?? yearOf(p.get("P582")?.[0]?.value);
    const engineRefs = refs(p.get("P516"));
    sources.set(`wd:${id}`, WIKIDATA_SOURCE(id));
    vehicles.set(id, {
      slug, qid: id, name, description: labels[id]?.description,
      manufacturer: mfrRef(mfrId), brand: marque,
      family: parentModel ? ref(parentModel.value) : undefined, generations: [],
      classes, categories: [],
      productionStart: Number.isFinite(start) ? start : undefined, productionEnd: end,
      countries: refs(p.get("P495")), designers: refs(p.get("P287")), assembly: refs(p.get("P1071")),
      predecessors: refs(p.get("P155")), successors: refs(p.get("P156")),
      engines: engineRefs, bodyStyles: classes.filter((c) => /sedan|saloon|coup|hatchback|convertible|roadster|station wagon|estate|liftback|minivan|pickup|targa|shooting brake|cabriolet|spider|spyder|fastback/i.test(c.name)), specs,
      powertrain: { kind: "unknown", layout: "unknown", basis: "undocumented", basisNote: "" },
      wikipedia: wiki[id], sourceIds: [`wd:${id}`],
    });
  }

  // Resolve cross-references to slugs, hierarchy, engines, categories, powertrain basis.
  const slugOf = (qid: string) => vehicles.get(qid)?.slug;
  for (const v of vehicles.values()) {
    for (const list of [v.predecessors, v.successors]) for (const r of list) r.slug = slugOf(r.id);
    if (v.family) {
      v.family.slug = slugOf(v.family.id);
      const parent = vehicles.get(v.family.id);
      parent?.generations.push({ id: v.qid, name: v.name, slug: v.slug });
    }
    for (const e of v.engines) {
      const eng = engines.get(e.id);
      if (eng) { e.slug = eng.isGenericClass ? undefined : eng.slug; eng.usedBy.push(v.slug); }
    }
    v.categories = categorise(v);
    v.powertrain = powertrainOf(v, engines);
    if (v.brand) { const m = mfrBySlug.get(v.brand.slug!); if (m) m.modelCount++; }
  }
  for (const v of vehicles.values()) v.generations.sort((a, b) => (vehicles.get(a.id)?.productionStart ?? 9999) - (vehicles.get(b.id)?.productionStart ?? 9999));

  // ---------- Write ----------
  mkdirSync(OUT, { recursive: true });
  const manufacturers = [...mfrBySlug.values()].filter((m) => m.modelCount > 0).sort((a, b) => a.name.localeCompare(b.name));
  const vehicleList = [...vehicles.values()].sort((a, b) => a.name.localeCompare(b.name));
  const engineList = [...engines.values()].filter((e) => e.usedBy.length).sort((a, b) => a.name.localeCompare(b.name));
  writeFileSync(join(OUT, "manufacturers.json"), JSON.stringify(manufacturers));
  writeFileSync(join(OUT, "vehicles.json"), JSON.stringify(vehicleList));
  writeFileSync(join(OUT, "engines.json"), JSON.stringify(engineList));
  writeFileSync(join(OUT, "sources.json"), JSON.stringify(Object.fromEntries(sources)));
  writeFileSync(join(OUT, "issues.json"), JSON.stringify(issues));
  const run = {
    startedAt: started, finishedAt: new Date().toISOString(), sources: ["Wikidata SPARQL (CC0)", "English Wikipedia sitelinks"],
    counts: { modelItemsDiscovered: modelIds.length, vehicles: vehicleList.length, manufacturers: manufacturers.length, engines: engineList.length, issues: issues.length },
  };
  writeFileSync(join(OUT, "ingest-run.json"), JSON.stringify(run, null, 2));
  console.log(run.counts);
}

const WORDS: Record<string, number> = { two: 2, twin: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10, twelve: 12, sixteen: 16 };
function cylindersFromName(name: string): number | undefined {
  const t = name.toLowerCase();
  let m = /\b(?:v|w|vr)(\d{1,2})\b/.exec(t);
  if (m) return Number(m[1]);
  m = /\b(straight|inline|in-line|flat|boxer|opposed)[- ](two|twin|three|four|five|six|eight|ten|twelve|sixteen)\b/.exec(t);
  if (m) return WORDS[m[2]];
  m = /\b(\d{1,2})-cylinder\b/.exec(t) ?? /\b(two|three|four|five|six|eight|ten|twelve|sixteen)-cylinder\b/.exec(t);
  if (m) return Number(m[1]) || WORDS[m[1]];
  return undefined;
}

function layoutFrom(text: string, cylinders?: number): EngineLayout {
  const t = text.toLowerCase();
  if (/electric motor|traction motor|electric engine/.test(t)) return "electric";
  if (/wankel|rotary/.test(t)) return "rotary";
  if (/\bw\d|\bw engine|w-engine|w16|w12|w8/.test(t)) return "w";
  if (/flat|boxer|horizontally opposed/.test(t)) return "flat";
  if (/\bv\d|v engine|v-engine|v-twin|v-type/.test(t)) return "v";
  if (/inline|straight|in-line|\bi\d\b/.test(t)) return "inline";
  if (/single-cylinder/.test(t) || cylinders === 1) return "single";
  return "unknown";
}

function categorise(v: Vehicle): VehicleCategory[] {
  const t = v.classes.map((c) => c.name.toLowerCase()).join(" | ");
  const out = new Set<VehicleCategory>();
  if (/hypercar/.test(t)) out.add("hypercar");
  if (/supercar/.test(t)) out.add("supercar");
  if (/sports car|grand tourer|roadster|coupé|muscle car|hot hatch|sports prototype/.test(t)) out.add("sports");
  if (/luxury|limousine|full-size luxury|executive car/.test(t)) out.add("luxury");
  if (/concept/.test(t)) out.add("concept");
  if (/prototype/.test(t) && !/sports prototype/.test(t)) out.add("prototype");
  if (/rac(e|ing)|formula|rally|group [abc]|le mans|touring car|sports prototype|stock car|dragster/.test(t)) out.add("racing");
  if (/electric|battery electric/.test(t)) out.add("electric");
  if (/sport utility|suv|crossover|off-road/.test(t)) out.add("suv");
  if (/truck|lorry|van\b|bus\b|commercial|pickup|tractor unit/.test(t)) out.add("commercial");
  if (/city car|microcar|subcompact|kei car|supermini|economy/.test(t)) out.add("economy");
  // Era-based category: derived from documented production years, labelled as such in the UI.
  if (v.productionStart && v.productionStart < 1975) out.add("classic");
  if (!out.size) out.add("other");
  return [...out];
}

function powertrainOf(v: Vehicle, engines: Map<string, Engine>): Powertrain {
  const engs = v.engines.map((e) => engines.get(e.id)).filter(Boolean) as Engine[];
  const text = [...engs.map((e) => `${e.name} ${e.kinds.join(" ")}`), ...v.classes.map((c) => c.name)].join(" ").toLowerCase();
  const kind: Powertrain["kind"] =
    /fuel cell|hydrogen fuel/.test(text) ? "fuel-cell"
    : /plug-in hybrid/.test(text) ? "plug-in-hybrid"
    : /hybrid/.test(text) ? "hybrid"
    : /battery electric|electric car|electric vehicle|electric motor|traction motor/.test(text) ? "bev"
    : /steam/.test(text) ? "steam"
    : engs.length ? "ice" : "unknown";
  const specific =
    engs.find((e) => !e.isGenericClass && (e.cylinders || e.layout !== "unknown")) ??
    engs.find((e) => (e.cylinders && e.layout !== "unknown") || e.layout === "rotary");
  if (specific) {
    return {
      kind: specific.layout === "electric" ? "bev" : kind === "bev" ? "hybrid" : kind,
      layout: specific.layout,
      cylinders: specific.cylinders,
      basis: "documented-engine",
      basisNote: `${specific.isGenericClass ? "Engine configuration documented on Wikidata" : "Engine documented on Wikidata"}: ${specific.name}${specific.cylinders ? `, ${specific.cylinders} cylinders` : ""}${specific.configuration ? `, ${specific.configuration.name}` : ""}.`,
    };
  }
  if (kind === "bev") return { kind, layout: "electric", basis: "documented-class", basisNote: "Documented as an electric vehicle; motor count and layout not yet sourced." };
  if (engs.length || kind !== "unknown")
    return { kind, layout: "unknown", basis: "documented-class", basisNote: `Powerplant documented only as a type (${engs.map((e) => e.name).join(", ") || kind}); cylinder count and layout not yet sourced.` };
  return { kind: "unknown", layout: "unknown", basis: "undocumented", basisNote: "No powertrain data sourced yet." };
}

main().catch((e) => { console.error(e); process.exit(1); });
