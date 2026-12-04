"use client";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useUnits } from "@/components/units";
import { formatFig, FIG_LABEL, CLAIM_LABEL } from "@/lib/figure-format";
import type { Figure, FigureKey } from "@/lib/collection-types";
import { useCompare } from "./compare-tray";

// Categorical slots, fixed order, validated for colour-vision deficiency (no green, per the site palette).
const SERIES = ["#257de0", "#f47230", "#6a4ce2", "#d28e05"];

export interface CompareCar {
  slug: string; name: string; marque: string; photo?: { src: string; blur: string };
  figures: Partial<Record<FigureKey, Figure>>; engine: string; config?: string; aspiration?: string; fuel: string;
  hybrid: string; transmission?: string; drivetrain?: string; status: string; production?: string; massNote?: string;
}
export interface PickerCar { slug: string; name: string; marque: string }

const METRICS: { k: FigureKey; better: "higher" | "lower" }[] = [
  { k: "powerKw", better: "higher" }, { k: "torqueNm", better: "higher" }, { k: "zeroTo100s", better: "lower" },
  { k: "topSpeedKmh", better: "higher" }, { k: "massKg", better: "lower" },
];

export function CompareView({ cars, all }: { cars: CompareCar[]; all: PickerCar[] }) {
  const { sys } = useUnits();
  const router = useRouter();
  const { toggle, items } = useCompare();
  const [q, setQ] = useState("");
  const go = (slugs: string[]) => router.push(`/compare?cars=${slugs.join(",")}`, { scroll: false });
  const hits = useMemo(() => q.length < 2 ? [] : all.filter((c) => !cars.some((x) => x.slug === c.slug) && `${c.name} ${c.marque}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8), [q, all, cars]);
  const pw = (c: CompareCar) => c.figures.powerKw && c.figures.massKg ? Math.round((c.figures.powerKw.value / 0.7355) / (c.figures.massKg.value / 1000)) : undefined;
  return (
    <div>
      {/* Selection */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cars.map((c, i) => (
          <div key={c.slug} className="border border-platinum bg-white">
            <div className="relative aspect-[16/10] bg-[#2b2926]">{c.photo && <Image src={c.photo.src} alt={c.name} fill sizes="25vw" placeholder="blur" blurDataURL={c.photo.blur} className="object-cover" />}</div>
            <div className="flex items-start justify-between gap-2 p-4">
              <div><span aria-hidden className="mr-2 inline-block size-2.5 rounded-full" style={{ background: SERIES[i] }} /><Link href={`/cars/${c.slug}`} className="text-[15px] hover:text-signal">{c.name}</Link><p className="mt-0.5 text-[12px] text-steel">{c.status}</p></div>
              <button onClick={() => { go(cars.filter((x) => x.slug !== c.slug).map((x) => x.slug)); if (items.some((x) => x.slug === c.slug)) toggle({ slug: c.slug, name: c.name }); }} className="text-[12px] text-steel hover:text-graphite" aria-label={`Remove ${c.name}`}>Remove</button>
            </div>
          </div>
        ))}
        {cars.length < 4 && (
          <div className="relative border border-dashed border-platinum-2 bg-white p-4">
            <label htmlFor="cmp-add" className="text-[13px]">Add a car ({cars.length}/4)</label>
            <input id="cmp-add" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name or marque" className="mt-2 w-full rounded-md border border-platinum bg-porcelain px-3 py-2 text-[14px]" autoComplete="off" />
            {hits.length > 0 && (
              <ul className="absolute inset-x-4 top-[92px] z-20 border border-platinum bg-white shadow-[var(--shadow-lift)]">
                {hits.map((h) => <li key={h.slug}><button onClick={() => { setQ(""); go([...cars.map((x) => x.slug), h.slug]); }} className="block w-full px-3 py-2 text-left text-[13px] hover:bg-porcelain">{h.name}</button></li>)}
              </ul>
            )}
            {cars.length < 2 && <p className="mt-3 text-[12px] text-steel">Pick at least two cars. You can also add cars with “+ Compare” anywhere in the collection.</p>}
          </div>
        )}
      </div>

      {cars.length >= 2 && (
        <>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[12px]" aria-label="Legend">
            {cars.map((c, i) => <li key={c.slug} className="flex items-center gap-2"><span aria-hidden className="inline-block h-2 w-4 rounded-[2px]" style={{ background: SERIES[i] }} />{c.name}</li>)}
          </ul>
          {/* Charts: one per measure, so every chart has a single scale. */}
          <div className="mt-6 grid gap-px border border-platinum bg-platinum md:grid-cols-2 xl:grid-cols-3">
            {[...METRICS, { k: "pw" as const, better: "higher" as const }].map(({ k, better }) => {
              const vals = cars.map((c) => k === "pw" ? pw(c) : c.figures[k as FigureKey]?.value);
              const max = Math.max(...vals.map((v) => v ?? 0)) || 1;
              const known = vals.filter((v): v is number => v != null);
              const best = known.length >= 2 ? (better === "higher" ? Math.max(...known) : Math.min(...known)) : undefined;
              return (
                <figure key={k} className="bg-white p-5">
                  <figcaption className="flex items-baseline justify-between">
                    <span className="text-[14px]">{k === "pw" ? "Power-to-weight" : FIG_LABEL[k as FigureKey]}</span>
                    <span className="text-[11px] text-steel">{better === "higher" ? "longer bar = more" : "shorter time / lighter = better"}</span>
                  </figcaption>
                  <ul className="mt-4 space-y-3">
                    {cars.map((c, i) => {
                      const v = vals[i];
                      const fig = k === "pw" ? undefined : c.figures[k as FigureKey];
                      const label = v == null ? "Not confirmed" : k === "pw" ? `${v} PS/t` : (() => { const f = formatFig(k as FigureKey, v, sys); return `${f.value} ${f.unit}`; })();
                      return (
                        <li key={c.slug} className="group relative">
                          <div className="flex items-baseline justify-between text-[12px]">
                            <span className="truncate text-steel">{c.name.replace(c.marque + " ", "")}</span>
                            <span className={`num ${v == null ? "italic text-titanium" : "text-graphite"}`}>{label}{v != null && v === best ? " ●" : ""}</span>
                          </div>
                          <div className="mt-1 h-2 rounded-r-[4px] bg-porcelain">
                            {v != null && <div className="h-full origin-left animate-[grow_900ms_var(--ease-precise)_both] rounded-r-[4px] motion-reduce:animate-none" style={{ width: `${(v / max) * 100}%`, background: SERIES[i], animationDelay: `${i * 90}ms` }} />}
                          </div>
                          {fig && <span role="tooltip" className="pointer-events-none absolute left-0 top-full z-10 mt-1 hidden w-64 rounded-md border border-platinum bg-white p-2 text-[11px] text-steel shadow-[var(--shadow-soft)] group-hover:block">{CLAIM_LABEL[fig.claim]}{fig.note ? `. ${fig.note}` : ""}</span>}
                        </li>
                      );
                    })}
                  </ul>
                  {k === "zeroTo100s" && cars.some((c) => !c.figures.zeroTo100s && c.figures.zeroTo60mphS) && <p className="mt-3 text-[11px] text-steel">Some cars only publish 0–60 mph (97 km/h), which is not comparable with 0–100 km/h; see the table.</p>}
                  {k === "pw" && <p className="mt-3 text-[11px] text-steel">Computed from the listed power and weight. Weights may be dry or kerb; see the table.</p>}
                </figure>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-steel">● marks the best value among cars with a confirmed figure. Hover a bar for whether it is a manufacturer claim.</p>

          {/* Table */}
          <div className="mt-10 overflow-x-auto">
            <table className="w-full min-w-[720px] border-t border-platinum text-[14px]">
              <thead><tr className="border-b border-platinum text-left"><th className="w-48 py-3 font-normal text-steel">Specification</th>{cars.map((c, i) => <th key={c.slug} className="py-3 pr-4 font-normal"><span aria-hidden className="mr-2 inline-block size-2 rounded-full" style={{ background: SERIES[i] }} />{c.name}</th>)}</tr></thead>
              <tbody>
                {(["powerKw", "torqueNm", "zeroTo100s", "zeroTo60mphS", "zeroTo200s", "topSpeedKmh", "massKg", "displacementCc"] as FigureKey[]).map((k) => (
                  <tr key={k} className="border-b border-platinum align-top">
                    <th scope="row" className="py-3 text-left font-normal text-steel">{FIG_LABEL[k]}</th>
                    {cars.map((c) => { const f = c.figures[k]; const v = f ? formatFig(k, f.value, sys) : undefined; return <td key={c.slug} className="py-3 pr-4">{v ? <><span className="num">{v.value}</span> <span className="text-[12px] text-steel">{v.unit}</span><span className="block text-[11px] text-steel">{CLAIM_LABEL[f!.claim]}{f!.note ? ` · ${f!.note.split(".")[0]}` : ""}</span></> : <span className="text-[12px] italic text-titanium">Not confirmed</span>}</td>; })}
                  </tr>
                ))}
                {([["Power-to-weight", (c: CompareCar) => pw(c) ? `${pw(c)} PS/t` : undefined], ["Engine", (c: CompareCar) => c.engine], ["Configuration", (c: CompareCar) => c.config], ["Induction", (c: CompareCar) => c.aspiration], ["Fuel / energy", (c: CompareCar) => c.fuel], ["Hybrid / electric system", (c: CompareCar) => c.hybrid], ["Transmission", (c: CompareCar) => c.transmission], ["Drivetrain", (c: CompareCar) => c.drivetrain], ["Production", (c: CompareCar) => c.production]] as [string, (c: CompareCar) => string | undefined][]).map(([k, fn]) => (
                  <tr key={k} className="border-b border-platinum align-top"><th scope="row" className="py-3 text-left font-normal text-steel">{k}</th>{cars.map((c) => <td key={c.slug} className="py-3 pr-4 text-[13px]">{fn(c) || <span className="text-[12px] italic text-titanium">Not confirmed</span>}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-8 grid gap-6 text-[12px] leading-relaxed text-steel md:grid-cols-3">
            <p><span className="text-graphite">Power units.</span> Figures are stored in kW and shown as PS (metric horsepower, 735.5 W) or, in imperial mode, hp (745.7 W). Manufacturers quote under different standards (DIN, SAE, ECE), so small differences may not be meaningful.</p>
            <p><span className="text-graphite">Weight.</span> Manufacturers publish dry weight (no fluids), kerb weight (with fluids) or DIN/EU weights (sometimes with a driver). The table says which, when the source does. Compare like with like.</p>
            <p><span className="text-graphite">Acceleration.</span> 0–100 km/h and 0–60 mph are different tests; 0–60 mph is about 3% shorter. Claimed times often use rollout or launch control, and independent tests can differ.</p>
          </div>
        </>
      )}
    </div>
  );
}
