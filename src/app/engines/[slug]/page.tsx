import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/data";
import { SpecGroup } from "@/components/spec-table";
import { Unknown } from "@/components/ui";

// Data-dependent page (URL params); rendered on request from the in-memory store.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/engines/[slug]">) {
  const e = db().engineBySlug.get((await params).slug);
  return { title: e?.name ?? "Engine" };
}

export default async function EnginePage({ params }: PageProps<"/engines/[slug]">) {
  const { slug } = await params;
  const { engineBySlug, vehicleBySlug, sources } = db();
  const e = engineBySlug.get(slug);
  if (!e) notFound();
  const specs = { displacementCc: e.displacementCc, boreMm: e.boreMm, strokeMm: e.strokeMm, powerKw: e.powerKw };
  const users = e.usedBy.map((s) => vehicleBySlug.get(s)).filter(Boolean);
  return (
    <section className="mx-auto max-w-[1440px] px-5 py-14 md:px-8">
      <p className="eyebrow"><Link href="/engines" className="link-underline">Engine library</Link>{e.manufacturer && <> / {e.manufacturer.name}</>}</p>
      <h1 className="display mt-4 text-[clamp(2.8rem,7vw,6rem)]">{e.name}</h1>
      {e.description && <p className="mt-3 max-w-xl text-steel first-letter:uppercase">{e.description}.</p>}
      <div className="mt-10 grid gap-12 lg:grid-cols-2">
        <div className="space-y-8">
          <dl className="divide-y divide-platinum border-y border-platinum text-[14px]">
            {([["Configuration", e.configuration?.name ?? <Unknown />], ["Cylinders", e.cylinders ?? <Unknown />], ["Valvetrain", e.valvetrain?.map((x) => x.name).join(", ") || <Unknown />], ["Fuel system", e.fuelSystem?.map((x) => x.name).join(", ") || <Unknown />], ["Coolant", e.coolant?.map((x) => x.name).join(", ") || <Unknown />], ["Type", e.kinds.join(", ") || <Unknown />]] as [string, React.ReactNode][]).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[130px_1fr] gap-3 py-2.5"><dt className="eyebrow pt-0.5">{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <SpecGroup title="Sourced figures" keys={["displacementCc", "boreMm", "strokeMm", "powerKw"]} specs={specs} sources={sources} />
          {e.boreMm && e.strokeMm && e.cylinders && (
            <p className="text-[12px] text-steel">Computed from sourced bore and stroke: swept volume ≈ {Math.round((Math.PI / 4) * (e.boreMm.values[0].value / 10) ** 2 * (e.strokeMm.values[0].value / 10) * e.cylinders).toLocaleString()} cc, bore/stroke ratio {(e.boreMm.values[0].value / e.strokeMm.values[0].value).toFixed(2)} ({e.boreMm.values[0].value > e.strokeMm.values[0].value ? "oversquare" : "undersquare"}).</p>
          )}
          <p className="text-[12px] text-steel"><a className="underline" href={`https://www.wikidata.org/wiki/${e.id}`}>Wikidata {e.id}</a> (CC0){e.wikipedia && <> · <a className="underline" href={e.wikipedia}>Wikipedia</a></>}</p>
        </div>
        <div>
          <p className="eyebrow mb-3">Fitted to ({users.length})</p>
          <ul className="border-t border-platinum">
            {users.map((v) => <li key={v!.slug} className="flex items-baseline gap-3 border-b border-platinum py-2.5 text-[14px]"><Link href={`/vehicles/${v!.slug}`} className="hover:text-signal">{v!.name}</Link><Link href={`/vehicles/${v!.slug}/anatomy`} className="ml-auto text-[12px] text-signal">Anatomy →</Link></li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}
