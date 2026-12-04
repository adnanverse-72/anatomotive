import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/data";
import { accuracyOf, ACCURACY, type AccuracyLevel } from "@/lib/anatomy/accuracy";
import { ONTOLOGY } from "@/lib/anatomy/ontology";
import { SPEC_LABEL } from "@/lib/units";
import { PageHead } from "@/components/ui";
import type { SpecKey } from "@/lib/types";

export const metadata: Metadata = { title: "Coverage & data quality" };

// Every figure on this page is computed from the records on disk at request time.
export default function Coverage() {
  const { vehicles, manufacturers, engines, issues, run, sources, variants, variantsBySlug } = db();
  const keys = Object.keys(SPEC_LABEL).filter((k) => !["cylinders", "boreMm", "strokeMm"].includes(k)) as SpecKey[];
  const values = vehicles.flatMap((v) => Object.values(v.specs).flatMap((f) => f?.values ?? []));
  const withRef = values.filter((v) => v.citedUrl || v.citedWork).length;
  const levels = new Map<AccuracyLevel, number>();
  for (const v of vehicles) { const l = accuracyOf(v).level; levels.set(l, (levels.get(l) ?? 0) + 1); }
  const issueCount = (k: string) => issues.filter((i) => i.kind === k).length;
  const generations = vehicles.filter((v) => v.family).length;
  const families = vehicles.filter((v) => v.generations.length).length;
  const noSpecs = vehicles.filter((v) => Object.keys(v.specs).length === 0).length;
  const noYears = vehicles.filter((v) => !v.productionStart).length;
  const noEngine = vehicles.filter((v) => v.powertrain.basis === "undocumented").length;
  const specificEngines = engines.filter((e) => !e.isGenericClass).length;

  return (
    <>
      <PageHead eyebrow="Internal research & coverage dashboard" title={<>What we know, <em>and what we don&apos;t.</em></>}
        lede={<>All numbers are counted live from the database files. Last ingestion run: {run ? <span className="num">{run.finishedAt.slice(0, 16).replace("T", " ")} UTC</span> : "never"}. Sources: {run?.sources.join(", ")}.</>} />
      <section className="mx-auto max-w-[1440px] space-y-14 px-5 py-12 md:px-8">
        <div>
          <h2 className="eyebrow mb-3">Database</h2>
          <div className="grid gap-px border border-platinum bg-platinum sm:grid-cols-2 lg:grid-cols-4">
            <Stat k="Manufacturers indexed" v={manufacturers.length} note={`${issueCount("duplicate-merged")} duplicate company records merged`} />
            <Stat k="Vehicle records" v={vehicles.length} note="Models, generations, concepts and race cars" />
            <Stat k="Generations / sub-models" v={generations} note={`linked under ${families} model families`} />
            <Stat k="Engines documented" v={specificEngines} note={`plus ${engines.length - specificEngines} generic powerplant types`} />
            <Stat k="Sourced spec values" v={values.length} note="Each linked to its source record" />
            <Stat k="Values with upstream citation" v={withRef} note={`${values.length ? Math.round((withRef / values.length) * 100) : 0}% cite a reference URL or work on the statement`} />
            <Stat k="Conflicts flagged" v={issueCount("conflict")} note="Shown side by side, never auto-resolved" />
            <Stat k="Values rejected" v={issueCount("out-of-range") + issueCount("unit-unknown")} note={`${issueCount("out-of-range")} implausible, ${issueCount("unit-unknown")} unconvertible units`} />
            <Stat k="Variants (model year × configuration)" v={variants.length} note={`US EPA records for ${new Set(variants.map((x) => x.year)).size} model years, linked to ${variantsBySlug.size.toLocaleString()} models. ${run?.counts.epaModelsUnmatched ?? 0} EPA models were left unmatched rather than guessed.`} />
            <Stat k="Powertrain: specific engine" v={vehicles.filter((x) => x.powertrain.basis === "documented-engine").length} note="A named engine is linked; anatomy uses its layout and cylinder count" />
            <Stat k="Powertrain: type only" v={vehicles.filter((x) => x.powertrain.basis === "documented-class").length} note="Only the powerplant type is documented (e.g. petrol, electric)" />
            <Stat k="Powertrain: undocumented" v={vehicles.filter((x) => x.powertrain.basis === "undocumented").length} note="No engine source yet; anatomy shows an empty, labelled engine bay" />
          </div>
        </div>

        <div>
          <h2 className="eyebrow mb-3">Missing information</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-t border-platinum text-[13px]">
              <thead><tr className="text-left"><th className="eyebrow py-2 font-normal">Field</th><th className="eyebrow py-2 font-normal">Vehicles with value</th><th className="eyebrow py-2 font-normal">Coverage</th><th className="eyebrow py-2 font-normal">Conflicts</th></tr></thead>
              <tbody>
                {keys.map((k) => {
                  const n = vehicles.filter((v) => v.specs[k]).length;
                  const c = vehicles.filter((v) => v.specs[k]?.conflict).length;
                  return (
                    <tr key={k} className="border-t border-platinum">
                      <td className="py-2">{SPEC_LABEL[k]}</td><td className="num py-2">{n.toLocaleString()}</td>
                      <td className="py-2"><div className="flex items-center gap-2"><div className="h-1.5 w-40 bg-platinum"><div className="h-1.5 bg-graphite" style={{ width: `${(n / vehicles.length) * 100}%` }} /></div><span className="num text-steel">{((n / vehicles.length) * 100).toFixed(1)}%</span></div></td>
                      <td className="num py-2 text-amber">{c || ""}</td>
                    </tr>
                  );
                })}
                <tr className="border-t border-platinum"><td className="py-2">Production years</td><td className="num py-2">{(vehicles.length - noYears).toLocaleString()}</td><td className="py-2 text-steel">{noYears.toLocaleString()} missing</td><td /></tr>
                <tr className="border-t border-platinum"><td className="py-2">Any powertrain information</td><td className="num py-2">{(vehicles.length - noEngine).toLocaleString()}</td><td className="py-2 text-steel">{noEngine.toLocaleString()} undocumented</td><td /></tr>
                <tr className="border-t border-platinum"><td className="py-2">Any technical spec at all</td><td className="num py-2">{(vehicles.length - noSpecs).toLocaleString()}</td><td className="py-2 text-steel">{noSpecs.toLocaleString()} with none</td><td /></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h2 className="eyebrow mb-3">Anatomy & 3D assets</h2>
          <div className="grid gap-px border border-platinum bg-platinum sm:grid-cols-2 lg:grid-cols-5">
            {(["verified", "reconstruction", "configuration", "class", "architecture"] as AccuracyLevel[]).map((l) => <Stat key={l} k={ACCURACY[l].title.replace(/^Level \w+: /, "")} v={levels.get(l) ?? 0} />)}
          </div>
          <div className="mt-px grid gap-px border border-t-0 border-platinum bg-platinum sm:grid-cols-2 lg:grid-cols-4">
            <Stat k="Vehicles with an anatomy route" v={vehicles.length} note="Every record; content adapts to documented powertrain" />
            <Stat k="Verified vehicle-specific 3D models" v={0} note="No licensed CAD/3D assets acquired" />
            <Stat k="Documented component types (ontology)" v={Object.keys(ONTOLOGY).length} note="Editorial, general engineering; not peer-reviewed" />
            <Stat k="Imported 3D asset files" v={0} note="All geometry is procedural and original" />
          </div>
        </div>

        <div>
          <h2 className="eyebrow mb-3">Imagery</h2>
          <div className="grid gap-px border border-platinum bg-platinum sm:grid-cols-3">
            <Stat k="Generated vehicle images" v={0} note="No image-generation tool is connected to this build. Nothing is shown in place of real renders." />
            <Stat k="Vehicles with complete image sets" v={0} />
            <Stat k="Image generation queue" v="Not started" note="Queue design documented in docs/STATUS.md; needs an image model API key" />
          </div>
        </div>

        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="eyebrow mb-3">Asset licensing</h2>
            <table className="w-full border-t border-platinum text-[13px]">
              <tbody>
                {[["Structured vehicle data", "Wikidata", "CC0 1.0"], ["Article links", "English Wikipedia", "CC BY-SA 4.0 (linked, not copied)"], ["3D geometry", "Procedurally generated by Anatomotive", "Original"], ["Component explanations", "Anatomotive editorial", "Original"], ["Typefaces", "Inter Tight, Instrument Serif, JetBrains Mono", "SIL Open Font License"], ["Photographs", "None used", "—"]].map((r) => <tr key={r[0]} className="border-b border-platinum">{r.map((c, i) => <td key={i} className="py-2 pr-4">{c}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
          <div>
            <h2 className="eyebrow mb-3">Recent validation issues ({issues.length.toLocaleString()})</h2>
            <ul className="max-h-80 overflow-y-auto border-t border-platinum text-[12px]">
              {issues.filter((i) => i.kind !== "duplicate-merged").slice(0, 150).map((i, n) => (
                <li key={n} className="flex gap-3 border-b border-platinum py-1.5">
                  <span className={`w-24 shrink-0 ${i.kind === "conflict" ? "text-amber" : "text-steel"}`}>{i.kind}</span>
                  <a href={sources[`wd:${i.entity}`]?.url ?? `https://www.wikidata.org/wiki/${i.entity}`} className="num w-20 shrink-0 underline">{i.entity}</a>
                  <span className="text-steel">{i.field && `${i.field}: `}{i.detail}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="text-[12px] text-steel">See the <Link href="/methodology" className="underline">methodology</Link> for how records are ingested, validated and deduplicated.</p>
      </section>
    </>
  );
}

function Stat({ k, v, note }: { k: string; v: number | string; note?: string }) {
  return <div className="bg-white p-5"><p className="eyebrow">{k}</p><p className="num mt-3 text-3xl">{typeof v === "number" ? v.toLocaleString() : v}</p>{note && <p className="mt-2 text-[11px] text-steel">{note}</p>}</div>;
}
