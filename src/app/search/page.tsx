import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/data";
import { applyFilter, parseQuery, powerOf } from "@/lib/query";
import { ONTOLOGY } from "@/lib/anatomy/ontology";
import { PageHead, Pager } from "@/components/ui";
import { VehicleTable } from "@/components/vehicle-list";

// Data-dependent page (URL params); rendered on request from the in-memory store.
export const instant = false;

export const metadata: Metadata = { title: "Search" };
const EXAMPLES = ["All naturally aspirated V12 cars", "Ferrari vehicles produced between 1990 and 2010", "Cars with more than 1,000 horsepower", "Vehicles using rotary engines", "Show every generation of the Porsche 911", "electric concept cars", "W16", "crankshaft"];

export default async function Search({ searchParams }: PageProps<"/search">) {
  const sp = await searchParams;
  const q = String(sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page ?? 1));
  const { vehicles, manufacturers, engines, variantsBySlug } = db();
  const parsed = q ? parseQuery(q, manufacturers, vehicles) : null;
  let results = parsed ? applyFilter(vehicles, parsed.filter, variantsBySlug) : [];
  if (parsed?.filter.minPowerKw) results = [...results].sort((a, b) => (powerOf(b) ?? 0) - (powerOf(a) ?? 0));
  else if (parsed?.filter.familyOf || parsed?.filter.yearFrom) results = [...results].sort((a, b) => (a.productionStart ?? 9999) - (b.productionStart ?? 9999));
  const ql = q.toLowerCase();
  const mfrHits = q ? manufacturers.filter((m) => m.name.toLowerCase().includes(ql)).slice(0, 8) : [];
  const engineHits = q ? engines.filter((e) => !e.isGenericClass && e.name.toLowerCase().includes(ql)).slice(0, 8) : [];
  const compHits = q ? Object.entries(ONTOLOGY).filter(([, d]) => d.name.toLowerCase().includes(ql)).slice(0, 8) : [];
  const PER = 50, pages = Math.ceil(results.length / PER);

  return (
    <>
      <PageHead eyebrow="Intelligent search" title={q ? <>“{q}”</> : <>Ask the <em>archive.</em></>}>
        <form action="/search" className="mt-6 flex max-w-2xl gap-2">
          <input name="q" defaultValue={q} aria-label="Search query" placeholder="Try: Ferrari V12 between 1990 and 2010" className="flex-1 rounded-full border border-platinum bg-porcelain px-5 py-3 text-[15px] focus:border-signal focus:bg-white focus:outline-none" />
          <button className="rounded-full bg-graphite px-6 text-white">Search</button>
        </form>
        {!q && <div className="mt-5 flex flex-wrap gap-2">{EXAMPLES.map((e) => <Link key={e} href={`/search?q=${encodeURIComponent(e)}`} className="rounded-full border border-platinum bg-white px-3 py-1 text-[12px] hover:border-graphite">{e}</Link>)}</div>}
        {parsed && (
          <div className="mt-6 space-y-2 text-[13px]">
            <div className="flex flex-wrap items-center gap-2"><span className="eyebrow">Understood as</span>{parsed.understood.length ? parsed.understood.map((u) => <span key={u} className="rounded-full border border-[#e3d3bf] bg-ice px-2.5 py-0.5 text-signal-deep">{u}</span>) : <span className="text-steel">nothing structured; matching names</span>}</div>
            {parsed.unsupported.map((u) => <p key={u} className="text-amber">Note: {u}.</p>)}
          </div>
        )}
      </PageHead>
      {q && (
        <section className="mx-auto max-w-[1440px] space-y-12 px-5 py-10 md:px-8">
          {(mfrHits.length > 0 || engineHits.length > 0 || compHits.length > 0) && (
            <div className="grid gap-8 md:grid-cols-3">
              {mfrHits.length > 0 && <Group title="Manufacturers">{mfrHits.map((m) => <Link key={m.slug} href={`/manufacturers/${m.slug}`} className="block py-1 hover:text-signal">{m.name}</Link>)}</Group>}
              {engineHits.length > 0 && <Group title="Engines">{engineHits.map((e) => <Link key={e.slug} href={`/engines/${e.slug}`} className="block py-1 hover:text-signal">{e.name}</Link>)}</Group>}
              {compHits.length > 0 && <Group title="Components (anatomy ontology)">{compHits.map(([k, d]) => <span key={k} className="block py-1">{d.name} <span className="text-[11px] text-steel">· {d.beginner.slice(0, 70)}…</span></span>)}<p className="mt-2 text-[11px] text-steel">Open any vehicle&apos;s anatomy laboratory and use “Find a component” to locate it in 3D.</p></Group>}
            </div>
          )}
          <div>
            <p className="eyebrow mb-4">{results.length.toLocaleString()} vehicles match</p>
            {results.length > 0 ? <VehicleTable vehicles={results.slice((page - 1) * PER, page * PER)} /> : <p className="text-steel">No vehicles match with the data currently sourced. Many vehicles do not yet have a documented engine, power or production years, so filters on those fields only find records that do.</p>}
            <Pager page={page} pages={pages} href={(p) => `/search?q=${encodeURIComponent(q)}&page=${p}`} />
          </div>
        </section>
      )}
    </>
  );
}
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <div><p className="eyebrow mb-2">{title}</p><div className="border-t border-platinum pt-2 text-[14px]">{children}</div></div>;
}
