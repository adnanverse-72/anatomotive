import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/data";
import { identityOf } from "@/lib/identity";
import { Badge, Unknown, years } from "@/components/ui";
import type { Vehicle } from "@/lib/types";

// Data-dependent page (URL params); rendered on request from the in-memory store.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/manufacturers/[slug]">) {
  const m = db().mfrBySlug.get((await params).slug);
  return { title: m ? m.name : "Manufacturer" };
}

export default async function ManufacturerPage({ params, searchParams }: PageProps<"/manufacturers/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const { mfrBySlug, vehiclesByMfr, sources } = db();
  const m = mfrBySlug.get(slug);
  if (!m) notFound();
  const id = identityOf(m);
  const all = vehiclesByMfr.get(slug) ?? [];
  const view = String(sp.view ?? "families");

  // Hierarchy: top-level models (no parent within the database) with their generations nested.
  const inBrand = new Set(all.map((v) => v.qid));
  const roots = all.filter((v) => !v.family || !inBrand.has(v.family.id));
  const byDecade = new Map<number, Vehicle[]>();
  for (const v of all) {
    const d = v.productionStart ? Math.floor(v.productionStart / 10) * 10 : -1;
    if (!byDecade.has(d)) byDecade.set(d, []);
    byDecade.get(d)!.push(v);
  }
  const decades = [...byDecade.keys()].sort((a, b) => (a === -1 ? 1 : b === -1 ? -1 : a - b));
  const childrenOf = (v: Vehicle) => all.filter((c) => c.family?.id === v.qid);

  const facts: [string, React.ReactNode][] = [
    ["Country", m.countries.map((c) => c.name).join(", ") || <Unknown />],
    ["Founded", m.founded ?? <Unknown />],
    ["Dissolved", m.dissolved ?? (m.status === "active" ? "— (no dissolution recorded)" : <Unknown />)],
    ["Founders", m.founders.map((f) => f.name).join(", ") || <Unknown />],
    ["Headquarters", m.headquarters.map((f) => f.name).join(", ") || <Unknown />],
    ["Parent organisation", m.parents.map((f) => f.name).join(", ") || <Unknown />],
    ["Models indexed", <span key="n" className="num">{all.length}</span>],
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-platinum bg-white">
        <div className="mx-auto max-w-[1440px] px-5 pb-12 pt-16 md:px-8 md:pt-24">
          <p className="eyebrow">
            <Link href="/manufacturers" className="link-underline">Manufacturers</Link> / {m.countries[0]?.name ?? "Country unknown"}
          </p>
          <h1 className={`mt-6 leading-[0.9] ${id.headline}`}>{m.name}</h1>
          <div className="mt-6 h-px w-40" style={{ background: id.accent }} />
          {m.description && <p className="mt-6 max-w-xl text-[15px] text-steel first-letter:uppercase">{m.description}.</p>}
        </div>
      </section>

      <section className="mx-auto grid max-w-[1440px] gap-12 px-5 py-12 md:grid-cols-[320px_1fr] md:px-8">
        <aside>
          <dl className="divide-y divide-platinum border-y border-platinum text-[14px]">
            {facts.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                <dt className="eyebrow pt-0.5">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 space-y-1.5 text-[12px] text-steel">
            <p className="eyebrow">Sources</p>
            {m.sourceIds.map((s) => (
              <a key={s} className="block link-underline" href={sources[s]?.url}>{sources[s]?.title} · {sources[s]?.licence}</a>
            ))}
            {m.wikipedia && <a className="block link-underline" href={m.wikipedia}>English Wikipedia article (CC BY-SA)</a>}
            {m.website && <a className="block link-underline" href={m.website}>Official website</a>}
          </div>
          <p className="mt-8 text-[11px] text-titanium">Page style: {id.mood}</p>
        </aside>

        <div>
          <div className="mb-6 flex items-center gap-2 text-[13px]" role="tablist">
            {[["families", "Model families"], ["timeline", "By decade"]].map(([k, l]) => (
              <Link key={k} role="tab" aria-selected={view === k} href={`?view=${k}`} className={`rounded-full px-4 py-1.5 ${view === k ? "bg-graphite text-white" : "border border-platinum bg-white"}`}>{l}</Link>
            ))}
          </div>

          {all.length === 0 && <p className="text-steel">No models indexed for this marque yet.</p>}

          {view === "families" && (
            <ul className="border-t border-platinum">
              {roots.sort((a, b) => (a.productionStart ?? 9999) - (b.productionStart ?? 9999)).map((v) => (
                <li key={v.slug} className="border-b border-platinum py-4">
                  <ModelRow v={v} accent={id.accent} />
                  {childrenOf(v).length > 0 && (
                    <ul className="mt-2 ml-4 border-l border-platinum pl-4">
                      {childrenOf(v).sort((a, b) => (a.productionStart ?? 9999) - (b.productionStart ?? 9999)).map((c) => (
                        <li key={c.slug} className="py-1.5"><ModelRow v={c} accent={id.accent} small /></li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}

          {view === "timeline" && (
            <div className="space-y-10">
              {decades.map((d) => (
                <div key={d} className="grid gap-4 md:grid-cols-[120px_1fr]">
                  <h2 className="display text-5xl" style={{ color: id.accent }}>{d === -1 ? "—" : `${d}s`}</h2>
                  <ul className="border-t border-platinum">
                    {byDecade.get(d)!.sort((a, b) => (a.productionStart ?? 0) - (b.productionStart ?? 0)).map((v) => (
                      <li key={v.slug} className="border-b border-platinum py-2.5"><ModelRow v={v} accent={id.accent} small /></li>
                    ))}
                  </ul>
                </div>
              ))}
              {byDecade.has(-1) && <p className="text-[12px] text-steel">“—” collects models whose production start year is not yet sourced.</p>}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function ModelRow({ v, small, accent }: { v: Vehicle; small?: boolean; accent: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <Link href={`/vehicles/${v.slug}`} className={`${small ? "text-[15px]" : "text-[19px]"} tracking-[-0.01em] hover:text-signal`}>{v.name}</Link>
      <span className="num text-[12px]" style={{ color: accent }}>{years(v.productionStart, v.productionEnd)}</span>
      <span className="flex gap-1.5">{v.categories.filter((c) => c !== "other").map((c) => <Badge key={c}>{c}</Badge>)}</span>
      <span className="ml-auto num text-[11px] text-titanium">{Object.keys(v.specs).length} sourced specs</span>
    </div>
  );
}
