import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/data";
import { applyFilter, powerOf, type VehicleFilter } from "@/lib/query";
import { PageHead, Pager } from "@/components/ui";
import { VehicleTable } from "@/components/vehicle-list";
import type { EngineLayout, PowertrainKind, VehicleCategory } from "@/lib/types";

// Data-dependent page (URL params); rendered on request from the in-memory store.
export const instant = false;

export const metadata: Metadata = { title: "All vehicles" };
const PER = 60;
const CATS: VehicleCategory[] = ["hypercar", "supercar", "sports", "luxury", "concept", "prototype", "racing", "classic", "electric", "suv", "commercial", "economy"];

export default async function Vehicles({ searchParams }: PageProps<"/vehicles">) {
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const { vehicles, manufacturers, variantsBySlug } = db();
  const filter: VehicleFilter = {
    text: s("q").toLowerCase() || undefined,
    brands: s("brand") ? [s("brand")] : undefined,
    categories: s("cat") ? [s("cat") as VehicleCategory] : undefined,
    yearFrom: Number(s("from")) || undefined,
    yearTo: Number(s("to")) || undefined,
    powertrain: (s("pt") as PowertrainKind) || undefined,
    layout: (s("layout") as EngineLayout) || undefined,
    cylinders: Number(s("cyl")) || undefined,
    minPowerKw: Number(s("minhp")) ? Number(s("minhp")) * 0.7456999 : undefined,
    hasSpecs: s("specs") === "1" || undefined,
    aspiration: (s("asp") as VehicleFilter["aspiration"]) || undefined,
    transmission: (s("trans") as VehicleFilter["transmission"]) || undefined,
  };
  const sort = s("sort") || "name";
  let list = applyFilter(vehicles, filter, variantsBySlug);
  if (sort === "year") list = [...list].sort((a, b) => (a.productionStart ?? 9999) - (b.productionStart ?? 9999));
  if (sort === "year-desc") list = [...list].sort((a, b) => (b.productionStart ?? -1) - (a.productionStart ?? -1));
  if (sort === "power") list = [...list].sort((a, b) => (powerOf(b) ?? -1) - (powerOf(a) ?? -1));
  if (sort === "specs") list = [...list].sort((a, b) => Object.keys(b.specs).length - Object.keys(a.specs).length);
  const page = Math.max(1, Number(s("page")) || 1);
  const pages = Math.ceil(list.length / PER);
  const params = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "page" && typeof v === "string" && v) as [string, string][]);
  const brandsWithModels = manufacturers.filter((m) => m.modelCount > 0);
  const field = "rounded-md border border-platinum bg-porcelain px-3 py-2";

  return (
    <>
      <PageHead
        eyebrow={`Catalogue · ${vehicles.length.toLocaleString()} models, generations and concepts`}
        title={<>The <em>collection.</em></>}
        lede="Every record carries its sources. Filters only use data we actually hold: a model without a documented engine will not appear under “V12” even if it has one, until that engine is sourced."
      >
        <form action="/vehicles" className="mt-8 grid grid-cols-2 gap-3 text-[13px] md:grid-cols-4 xl:grid-cols-8">
          <label className="col-span-2 flex flex-col gap-1"><span className="eyebrow">Name</span><input name="q" defaultValue={s("q")} className={field} placeholder="e.g. Countach" /></label>
          <label className="col-span-2 flex flex-col gap-1"><span className="eyebrow">Marque</span>
            <select name="brand" defaultValue={s("brand")} className={field}><option value="">All marques</option>{brandsWithModels.map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}</select></label>
          <label className="flex flex-col gap-1"><span className="eyebrow">Collection</span>
            <select name="cat" defaultValue={s("cat")} className={field}><option value="">Any</option>{CATS.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          <label className="flex flex-col gap-1"><span className="eyebrow">Powertrain</span>
            <select name="pt" defaultValue={s("pt")} className={field}><option value="">Any</option><option value="ice">Combustion</option><option value="hybrid">Hybrid</option><option value="bev">Electric</option><option value="unknown">Undocumented</option></select></label>
          <label className="flex flex-col gap-1"><span className="eyebrow">Layout</span>
            <select name="layout" defaultValue={s("layout")} className={field}><option value="">Any</option>{["inline", "v", "w", "flat", "rotary", "electric"].map((l) => <option key={l} value={l}>{l}</option>)}</select></label>
          <label className="flex flex-col gap-1"><span className="eyebrow">Cylinders</span>
            <select name="cyl" defaultValue={s("cyl")} className={field}><option value="">Any</option>{[2, 3, 4, 5, 6, 8, 10, 12, 16].map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          <label className="flex flex-col gap-1"><span className="eyebrow">Aspiration (US)</span>
            <select name="asp" defaultValue={s("asp")} className={field}><option value="">Any</option><option value="naturally aspirated">Naturally aspirated</option><option value="turbocharged">Turbocharged</option><option value="supercharged">Supercharged</option></select></label>
          <label className="flex flex-col gap-1"><span className="eyebrow">Transmission (US)</span>
            <select name="trans" defaultValue={s("trans")} className={field}><option value="">Any</option><option value="manual">Manual</option><option value="automatic">Automatic</option></select></label>
          <label className="flex flex-col gap-1"><span className="eyebrow">From year</span><input name="from" inputMode="numeric" defaultValue={s("from")} className={field} placeholder="1960" /></label>
          <label className="flex flex-col gap-1"><span className="eyebrow">To year</span><input name="to" inputMode="numeric" defaultValue={s("to")} className={field} placeholder="2025" /></label>
          <label className="flex flex-col gap-1"><span className="eyebrow">Min. power (hp)</span><input name="minhp" inputMode="numeric" defaultValue={s("minhp")} className={field} placeholder="500" /></label>
          <label className="flex flex-col gap-1"><span className="eyebrow">Sort</span>
            <select name="sort" defaultValue={sort} className={field}><option value="name">A–Z</option><option value="year">Oldest</option><option value="year-desc">Newest</option><option value="power">Most powerful</option><option value="specs">Best documented</option></select></label>
          <label className="col-span-2 flex items-center gap-2 self-end pb-2"><input type="checkbox" name="specs" value="1" defaultChecked={s("specs") === "1"} /> Only models with sourced specs</label>
          <div className="col-span-2 flex items-end gap-3"><button className="rounded-full bg-graphite px-5 py-2 text-white">Apply filters</button><Link href="/vehicles" className="pb-2 text-steel underline">Reset</Link></div>
        </form>
      </PageHead>
      <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-8">
        <p className="eyebrow mb-4">{list.length.toLocaleString()} results · page {page} of {Math.max(1, pages)}</p>
        <VehicleTable vehicles={list.slice((page - 1) * PER, page * PER)} />
        <Pager page={page} pages={pages} href={(p) => `/vehicles?${new URLSearchParams([...params, ["page", String(p)]])}`} />
      </section>
    </>
  );
}
