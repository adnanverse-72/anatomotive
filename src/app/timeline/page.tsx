import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/data";
import { PageHead } from "@/components/ui";
import { VehicleTable } from "@/components/vehicle-list";

// Data-dependent page (URL params); rendered on request from the in-memory store.
export const instant = false;

export const metadata: Metadata = { title: "Automotive timeline" };

export default async function Timeline({ searchParams }: PageProps<"/timeline">) {
  const sp = await searchParams;
  const { vehicles, manufacturers } = db();
  const dated = vehicles.filter((v) => v.productionStart && v.productionStart >= 1860 && v.productionStart <= 2030);
  const decades = [...new Set(dated.map((v) => Math.floor(v.productionStart! / 10) * 10))].sort((a, b) => a - b);
  const decade = Number(sp.decade) || decades.find((d) => d === 1960) || decades[0];
  const year = Number(sp.year) || undefined;
  const inDecade = dated.filter((v) => Math.floor(v.productionStart! / 10) * 10 === decade);
  const shown = year ? inDecade.filter((v) => v.productionStart === year) : inDecade;
  const years = Array.from({ length: 10 }, (_, i) => decade + i);
  const founded = manufacturers.filter((m) => m.founded && Math.floor(m.founded / 10) * 10 === decade);
  const perYear = (y: number) => inDecade.filter((v) => v.productionStart === y).length;
  const maxY = Math.max(1, ...years.map(perYear));
  const era = decade < 1910 ? "Pioneer era" : decade < 1930 ? "Vintage era" : decade < 1950 ? "Pre-war & wartime" : decade < 1970 ? "Post-war boom" : decade < 1990 ? "Emissions & electronics" : decade < 2010 ? "Digital & safety era" : "Electrification era";
  return (
    <>
      <PageHead eyebrow="Automotive time machine" title={<>{decade}s · <em>{era}</em></>} lede="Choose a decade, then a year. Everything shown comes from indexed records with documented dates. The era names are this site's own editorial labels.">
        <nav aria-label="Decades" className="mt-8 flex flex-wrap gap-1">
          {decades.map((d) => <Link key={d} href={`/timeline?decade=${d}`} aria-current={d === decade ? "page" : undefined} className={`num rounded-full px-3 py-1 text-[12px] ${d === decade ? "bg-graphite text-white" : "border border-platinum bg-white hover:border-graphite"}`}>{d}s</Link>)}
        </nav>
      </PageHead>
      <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-8">
        <div className="flex h-36 items-end gap-2" aria-label="Models introduced per year">
          {years.map((y) => (
            <Link key={y} href={`/timeline?decade=${decade}&year=${y}`} aria-current={y === year ? "true" : undefined} className="group flex flex-1 flex-col items-center justify-end">
              <span className="num mb-1 text-[10px] text-steel">{perYear(y) || ""}</span>
              <div className={`w-full transition-colors ${y === year ? "bg-signal" : "bg-platinum group-hover:bg-titanium"}`} style={{ height: `${Math.max(2, (perYear(y) / maxY) * 100)}%` }} />
              <span className={`num mt-2 text-[11px] ${y === year ? "text-signal" : "text-steel"}`}>{y}</span>
            </Link>
          ))}
        </div>
        {year && <p className="mt-4 text-[13px]"><Link href={`/timeline?decade=${decade}`} className="underline">Show the whole decade</Link></p>}
        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_300px]">
          <div><p className="eyebrow mb-3">{shown.length} models introduced {year ?? `in the ${decade}s`}</p><VehicleTable vehicles={shown.sort((a, b) => a.productionStart! - b.productionStart!)} /></div>
          <aside><p className="eyebrow mb-3">Manufacturers founded in the {decade}s ({founded.length})</p><ul className="border-t border-platinum text-[14px]">{founded.map((m) => <li key={m.slug} className="flex justify-between border-b border-platinum py-2"><Link className="hover:text-signal" href={`/manufacturers/${m.slug}`}>{m.name}</Link><span className="num text-[12px] text-steel">{m.founded}</span></li>)}</ul></aside>
        </div>
      </section>
    </>
  );
}
