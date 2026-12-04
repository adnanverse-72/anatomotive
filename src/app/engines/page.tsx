import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/data";
import { PageHead } from "@/components/ui";
import type { EngineLayout } from "@/lib/types";

// Data-dependent page (URL params); rendered on request from the in-memory store.
export const instant = false;

export const metadata: Metadata = { title: "Engine library" };
const LAYOUT_NAME: Record<EngineLayout, string> = { inline: "Inline", v: "V", w: "W", flat: "Flat / boxer", rotary: "Rotary", single: "Single-cylinder", electric: "Electric", unknown: "Layout not sourced" };

export default async function Engines({ searchParams }: PageProps<"/engines">) {
  const sp = await searchParams;
  const layout = String(sp.layout ?? "");
  const { engines } = db();
  const specific = engines.filter((e) => !e.isGenericClass);
  const list = specific.filter((e) => !layout || e.layout === layout).sort((a, b) => b.usedBy.length - a.usedBy.length);
  const counts = new Map<string, number>();
  for (const e of specific) counts.set(e.layout, (counts.get(e.layout) ?? 0) + 1);
  return (
    <>
      <PageHead eyebrow={`Engine library · ${specific.length} specific engines and powerplants documented`} title={<>The engine <em>universe.</em></>}
        lede="Engines linked from vehicle records, with their documented configuration. Generic types such as “internal combustion engine” are kept out of this list because they describe a class, not an engine.">
        <div className="mt-6 flex flex-wrap gap-2 text-[12px]">
          <Link href="/engines" className={`rounded-full border px-3 py-1 ${!layout ? "border-graphite bg-graphite text-white" : "border-platinum bg-white"}`}>All</Link>
          {[...counts.entries()].map(([l, n]) => <Link key={l} href={`/engines?layout=${l}`} className={`rounded-full border px-3 py-1 ${layout === l ? "border-graphite bg-graphite text-white" : "border-platinum bg-white"}`}>{LAYOUT_NAME[l as EngineLayout]} · {n}</Link>)}
        </div>
      </PageHead>
      <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-8">
        <ul className="grid border-t border-platinum md:grid-cols-2 md:gap-x-10">
          {list.map((e) => (
            <li key={e.slug} className="border-b border-platinum">
              <Link href={`/engines/${e.slug}`} className="group flex items-baseline gap-3 py-3">
                <span className="text-[16px] group-hover:text-signal">{e.name}</span>
                <span className="text-[12px] text-steel">{[e.cylinders && `${e.cylinders} cyl`, e.configuration?.name, e.manufacturer?.name].filter(Boolean).join(" · ")}</span>
                <span className="num ml-auto text-[11px] text-steel">{e.usedBy.length} vehicles</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
