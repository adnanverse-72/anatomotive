/*
 * Stage 2 — US EPA fueleconomy.gov (US Government work, public domain).
 * Adds the Model year → Variant → Technical configuration levels for US-market cars, and
 * cross-references cylinder count / displacement against Wikidata.
 * Matching: EPA make ↔ indexed marque (normalised name); EPA model ↔ indexed model whose name
 * (minus the marque prefix) is the longest prefix of the EPA model name and whose documented
 * production years (if any) include the model year. Unmatched EPA models are counted, not guessed.
 * Run after run.ts: NODE_USE_ENV_PROXY=1 npx tsx scripts/ingest/epa.ts [years...]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { politeFetch } from "./http";
import { companyKey, slugify } from "./normalize";
import type { DataIssue, Manufacturer, Variant, Vehicle } from "../../src/lib/types";

const BASE = "https://www.fueleconomy.gov/ws/rest";
const OUT = join(process.cwd(), "data");
const YEARS = process.argv.slice(2).map(Number).filter(Boolean).length ? process.argv.slice(2).map(Number) : [1990, 2000, 2010, 2015, 2020, 2025];

type Menu = { menuItem?: { text: string; value: string } | { text: string; value: string }[] } | null;
async function menu(path: string): Promise<{ text: string; value: string }[]> {
  const t = await politeFetch(`${BASE}${path}`, { headers: { Accept: "application/json" }, minIntervalMs: 350 });
  if (!t.trim() || t.trim() === "null") return [];
  const j = JSON.parse(t) as Menu;
  const m = j?.menuItem;
  return !m ? [] : Array.isArray(m) ? m : [m];
}

const norm = (s: string) => slugify(s).replace(/-/g, " ");

async function main() {
  const vehicles: Vehicle[] = JSON.parse(readFileSync(join(OUT, "vehicles.json"), "utf8"));
  const mfrs: Manufacturer[] = JSON.parse(readFileSync(join(OUT, "manufacturers.json"), "utf8"));
  const issues: DataIssue[] = JSON.parse(readFileSync(join(OUT, "issues.json"), "utf8")).filter((i: DataIssue) => !i.detail.startsWith("EPA"));
  const mfrByKey = new Map(mfrs.map((m) => [companyKey(m.name), m]));
  const byBrand = new Map<string, Vehicle[]>();
  for (const v of vehicles) if (v.brand?.slug) { if (!byBrand.has(v.brand.slug)) byBrand.set(v.brand.slug, []); byBrand.get(v.brand.slug)!.push(v); }

  const variants: Variant[] = [];
  const stats = { epaModels: 0, matched: 0, unmatched: 0, variants: 0 };
  for (const year of YEARS) {
    const makes = await menu(`/vehicle/menu/make?year=${year}`);
    for (const mk of makes) {
      const m = mfrByKey.get(companyKey(mk.text));
      if (!m) continue;
      const candidates = byBrand.get(m.slug) ?? [];
      const models = await menu(`/vehicle/menu/model?year=${year}&make=${encodeURIComponent(mk.value)}`);
      for (const md of models) {
        stats.epaModels++;
        const epaName = norm(md.text);
        let best: Vehicle | undefined, bestLen = 0;
        for (const v of candidates) {
          let n = norm(v.name);
          const brandN = norm(m.name);
          if (n.startsWith(brandN + " ")) n = n.slice(brandN.length + 1);
          n = n.replace(/\s*\(.*$/, "");
          if (!n || !(epaName === n || epaName.startsWith(n + " "))) continue;
          if (v.productionStart && (year < v.productionStart || year > (v.productionEnd ?? 9999))) continue;
          // Prefer longer (more specific) names, then generations over families.
          const score = n.length * 10 + (v.family ? 1 : 0);
          if (score > bestLen) { best = v; bestLen = score; }
        }
        if (!best) { stats.unmatched++; continue; }
        stats.matched++;
        process.stdout.write(`\r  ${year} ${mk.text} ${md.text} → ${best.name}`.padEnd(100).slice(0, 100));
        const opts = await menu(`/vehicle/menu/options?year=${year}&make=${encodeURIComponent(mk.value)}&model=${encodeURIComponent(md.value)}`);
        for (const o of opts) {
          const raw = await politeFetch(`${BASE}/vehicle/${o.value}`, { headers: { Accept: "application/json" }, minIntervalMs: 350 });
          const r = JSON.parse(raw);
          const cyl = Number(r.cylinders) || undefined;
          const displ = Number(r.displ) || undefined;
          const atv = String(r.atvType ?? "");
          const isEv = atv === "EV";
          const aspiration: Variant["aspiration"] = isEv ? undefined : r.tCharger === "T" && r.sCharger === "S" ? "turbo+supercharged" : r.tCharger === "T" ? "turbocharged" : r.sCharger === "S" ? "supercharged" : "naturally aspirated";
          variants.push({
            id: `epa-${r.id}`, vehicleSlug: best.slug, year, make: mk.text, model: md.text, trim: o.text,
            cylinders: cyl, displacementL: displ, transmission: r.trany || undefined, drive: r.drive || undefined,
            fuel: r.fuelType1 || undefined, aspiration, powertrain: isEv ? "bev" : atv === "Plug-in Hybrid" ? "plug-in-hybrid" : atv === "Hybrid" ? "hybrid" : "ice",
            evMotor: r.evMotor || undefined, rangeMi: Number(r.range) || undefined, vehicleClass: r.VClass || undefined, engineDescriptor: r.eng_dscr || undefined,
            source: { url: `https://www.fueleconomy.gov/feg/PowerSearch.do?action=noform&path=1&year1=${year}&year2=${year}&make=${encodeURIComponent(mk.text)}&baseModel=${encodeURIComponent(md.text)}`, apiUrl: `${BASE}/vehicle/${r.id}`, publisher: "U.S. EPA / DOE fueleconomy.gov", licence: "US Government work (public domain)", retrievedAt: new Date().toISOString().slice(0, 10) },
          });
          stats.variants++;
          // Cross-reference with Wikidata cylinder count where the vehicle has a documented engine.
          if (cyl && best.powertrain.cylinders && best.powertrain.cylinders !== cyl && !isEv)
            issues.push({ kind: "conflict", entity: best.qid, field: "cylinders", detail: `EPA ${year} ${md.text} (${o.text}) lists ${cyl} cylinders; Wikidata engine has ${best.powertrain.cylinders}. Likely a different engine variant; both kept.` });
        }
      }
    }
  }
  process.stdout.write("\n");
  writeFileSync(join(OUT, "variants.json"), JSON.stringify(variants));
  writeFileSync(join(OUT, "issues.json"), JSON.stringify(issues));
  const run = JSON.parse(readFileSync(join(OUT, "ingest-run.json"), "utf8"));
  run.sources = [...new Set([...run.sources, `US EPA fueleconomy.gov (model years ${YEARS.join(", ")})`])];
  run.counts = { ...run.counts, epaModelsSeen: stats.epaModels, epaModelsMatched: stats.matched, epaModelsUnmatched: stats.unmatched, variants: stats.variants };
  run.epaFinishedAt = new Date().toISOString();
  writeFileSync(join(OUT, "ingest-run.json"), JSON.stringify(run, null, 2));
  console.log(stats);
}
main().catch((e) => { console.error(e); process.exit(1); });
