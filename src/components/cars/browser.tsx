"use client";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useUnits } from "@/components/units";
import { formatFig } from "@/lib/figure-format";
import { CompareButton } from "./compare-tray";

export interface CarLite {
  slug: string; name: string; marque: string; category: string; categoryLabel: string; status: string; startYear?: number;
  config?: string; fuel: string; drivetrain?: string; powerKw?: number; topSpeedKmh?: number; zeroTo100s?: number; massKg?: number;
  photo?: { src: string; blur: string };
}

const SORTS = { name: "Name", power: "Power", speed: "Top speed", year: "Newest first", accel: "Quickest 0–100" } as const;

export function CarBrowser({ cars }: { cars: CarLite[] }) {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const { sys } = useUnits();
  const get = (k: string) => sp.get(k) ?? "";
  const [q, setQ] = useState(get("q"));
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v); else n.delete(k);
    router.replace(`${path}?${n}`, { scroll: false });
  };
  const opts = (k: keyof CarLite) => [...new Set(cars.map((c) => c[k]).filter(Boolean) as string[])].sort();
  const f = {
    marque: get("marque"), category: get("category"), status: get("status"), config: get("config"), fuel: get("fuel"), drive: get("drive"),
    minPs: Number(get("minPs")) || 0, minSpeed: Number(get("minSpeed")) || 0, from: Number(get("from")) || 0, to: Number(get("to")) || 0, sort: (get("sort") || "power") as keyof typeof SORTS,
  };
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const r = cars.filter((c) =>
      (!needle || `${c.name} ${c.marque} ${c.config ?? ""} ${c.categoryLabel}`.toLowerCase().includes(needle)) &&
      (!f.marque || c.marque === f.marque) && (!f.category || c.category === f.category) && (!f.status || c.status === f.status) &&
      (!f.config || c.config === f.config) && (!f.fuel || c.fuel === f.fuel) && (!f.drive || c.drivetrain === f.drive) &&
      (!f.minPs || (c.powerKw ?? 0) / 0.7355 >= f.minPs) && (!f.minSpeed || (c.topSpeedKmh ?? 0) >= f.minSpeed) &&
      (!f.from || (c.startYear ?? 0) >= f.from) && (!f.to || (c.startYear ?? 9999) <= f.to));
    const by: Record<string, (a: CarLite, b: CarLite) => number> = {
      name: (a, b) => a.name.localeCompare(b.name), power: (a, b) => (b.powerKw ?? -1) - (a.powerKw ?? -1),
      speed: (a, b) => (b.topSpeedKmh ?? -1) - (a.topSpeedKmh ?? -1), year: (a, b) => (b.startYear ?? 0) - (a.startYear ?? 0),
      accel: (a, b) => (a.zeroTo100s ?? 99) - (b.zeroTo100s ?? 99),
    };
    return r.sort(by[f.sort] ?? by.power);
  }, [cars, q, f.marque, f.category, f.status, f.config, f.fuel, f.drive, f.minPs, f.minSpeed, f.from, f.to, f.sort]);
  const active = ["marque", "category", "status", "config", "fuel", "drive", "minPs", "minSpeed", "from", "to"].filter((k) => get(k));
  const catLabels = Object.fromEntries(cars.map((c) => [c.category, c.categoryLabel]));
  return (
    <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
      <aside aria-label="Filters" className="self-start lg:sticky lg:top-20">
        <form role="search" onSubmit={(e) => { e.preventDefault(); set("q", q); }}>
          <label className="text-[11px] text-steel" htmlFor="car-q">Search names and marques</label>
          <input id="car-q" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => set("q", q)} placeholder="e.g. Chiron, V12, Porsche" className="mt-1 w-full rounded-md border border-platinum bg-white px-3 py-2 text-[14px]" />
        </form>
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-1">
          <Sel get={get} set={set} k="marque" label="Manufacturer" values={opts("marque")} />
          <Sel get={get} set={set} k="category" label="Vehicle type" values={opts("category")} labels={catLabels} />
          <Sel get={get} set={set} k="status" label="Status" values={opts("status")} />
          <Sel get={get} set={set} k="config" label="Engine configuration" values={opts("config")} />
          <Sel get={get} set={set} k="fuel" label="Fuel / energy" values={opts("fuel")} />
          <Sel get={get} set={set} k="drive" label="Drivetrain" values={opts("drivetrain")} />
          <Sel get={get} set={set} k="minPs" label="Power at least" values={["300", "500", "700", "1000", "1500"]} labels={Object.fromEntries(["300", "500", "700", "1000", "1500"].map((v) => [v, sys === "metric" ? `${v} PS` : `${Math.round(Number(v) * 0.986)} hp`]))} />
          <Sel get={get} set={set} k="minSpeed" label="Top speed at least" values={["250", "300", "350", "400"]} labels={Object.fromEntries(["250", "300", "350", "400"].map((v) => [v, sys === "metric" ? `${v} km/h` : `${Math.round(Number(v) / 1.609)} mph`]))} />
          <Sel get={get} set={set} k="from" label="Production from" values={["1960", "1980", "1990", "2000", "2010", "2015", "2020", "2025"]} />
          <Sel get={get} set={set} k="to" label="Production until" values={["1970", "1990", "2000", "2010", "2015", "2020", "2025"]} />
        </div>
        {active.length > 0 && <button onClick={() => router.replace(path, { scroll: false })} className="mt-4 text-[12px] underline">Clear {active.length} filter{active.length > 1 ? "s" : ""}</button>}
        <p className="mt-6 text-[11px] leading-relaxed text-steel">Price filtering is not offered: we have no reliable, sourced price data yet, and list prices vary by market and year.</p>
      </aside>
      <div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-platinum pb-3">
          <p className="num text-[13px] text-steel" aria-live="polite">{list.length} of {cars.length} cars</p>
          <label className="flex items-center gap-2 text-[12px] text-steel">Sort
            <select value={f.sort} onChange={(e) => set("sort", e.target.value)} className="rounded-md border border-platinum bg-white px-2 py-1 text-[13px] text-graphite">
              {Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        </div>
        {list.length === 0 && <p className="py-16 text-center text-steel">No car matches these filters. Cars with unconfirmed figures are excluded by numeric filters.</p>}
        <ul className="grid gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const pw = c.powerKw ? formatFig("powerKw", c.powerKw, sys) : undefined;
            const ts = c.topSpeedKmh ? formatFig("topSpeedKmh", c.topSpeedKmh, sys) : undefined;
            return (
              <li key={c.slug} className="group">
                <Link href={`/cars/${c.slug}`} className="block">
                  <div className="relative aspect-[16/10] overflow-hidden bg-[#2b2926]">
                    {c.photo ? <Image src={c.photo.src} alt={c.name} fill sizes="(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 100vw" placeholder="blur" blurDataURL={c.photo.blur} className="object-cover transition-transform duration-700 ease-[var(--ease-precise)] group-hover:scale-[1.04] motion-reduce:transition-none" />
                      : <span className="absolute inset-0 grid place-items-center px-6 text-center text-[12px] text-white/45">No freely licensed photo of this exact model yet</span>}
                    <span className="absolute left-3 top-3 rounded-sm bg-black/55 px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-white backdrop-blur-sm">{c.categoryLabel}</span>
                  </div>
                  <p className="mt-3 text-[11px] uppercase tracking-[0.14em] text-steel">{c.marque} · {c.status}</p>
                  <h3 className="mt-1 text-[19px] leading-tight group-hover:text-signal">{c.name.replace(c.marque + " ", "")}</h3>
                </Link>
                <div className="mt-2 flex items-center justify-between gap-3 text-[13px] text-steel">
                  <span className="num">{pw ? `${pw.value} ${pw.unit}` : "Power unconfirmed"}{ts ? ` · ${ts.value} ${ts.unit}` : ""}{c.config ? ` · ${c.config}` : ""}</span>
                  <CompareButton slug={c.slug} name={c.name} />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Sel({ k, label, values, labels, get, set }: { k: string; label: string; values: string[]; labels?: Record<string, string>; get: (k: string) => string; set: (k: string, v: string) => void }) {
  return (
    <label className="flex flex-col gap-1 text-[11px] text-steel">
      {label}
      <select value={get(k)} onChange={(e) => set(k, e.target.value)} className="rounded-md border border-platinum bg-white px-2 py-2 text-[13px] text-graphite">
        <option value="">All</option>
        {values.map((v) => <option key={v} value={v}>{labels?.[v] ?? v}</option>)}
      </select>
    </label>
  );
}
