import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/data";
import { PageHead, Pager } from "@/components/ui";

// Data-dependent page (URL params); rendered on request from the in-memory store.
export const instant = false;

export const metadata: Metadata = { title: "All manufacturers" };
const PER = 120;

export default async function Manufacturers({ searchParams }: PageProps<"/manufacturers">) {
  const sp = await searchParams;
  const q = String(sp.q ?? "").toLowerCase();
  const country = String(sp.country ?? "");
  const status = String(sp.status ?? "");
  const sort = String(sp.sort ?? "name");
  const page = Math.max(1, Number(sp.page ?? 1));
  const { manufacturers } = db();

  const countries = new Map<string, number>();
  for (const m of manufacturers) for (const c of m.countries.slice(0, 1)) countries.set(c.name, (countries.get(c.name) ?? 0) + 1);

  let list = manufacturers.filter(
    (m) =>
      (!q || m.name.toLowerCase().includes(q)) &&
      (!country || m.countries.some((c) => c.name === country)) &&
      (!status || m.status === status),
  );
  if (sort === "models") list = [...list].sort((a, b) => b.modelCount - a.modelCount);
  if (sort === "founded") list = [...list].sort((a, b) => (a.founded ?? 9999) - (b.founded ?? 9999));
  const pages = Math.ceil(list.length / PER);
  const slice = list.slice((page - 1) * PER, page * PER);
  const qs = (o: Record<string, string | number>) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(country && { country }), ...(status && { status }), ...(sort !== "name" && { sort }), ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])) });
    return `/manufacturers?${p}`;
  };

  return (
    <>
      <PageHead
        eyebrow={`Directory · ${manufacturers.length.toLocaleString()} marques with at least one indexed model`}
        title={<>Every maker, <em>indexed.</em></>}
        lede="Manufacturers and brands discovered from Wikidata, merged where the same company appears under several names. Active, defunct and historical marques are listed together; status reflects documented founding and dissolution dates."
      >
        <form className="mt-8 flex flex-wrap items-end gap-3 text-[13px]" action="/manufacturers">
          <label className="flex flex-col gap-1">
            <span className="eyebrow">Name</span>
            <input name="q" defaultValue={q} placeholder="e.g. Koenigsegg" className="w-56 rounded-md border border-platinum bg-porcelain px-3 py-2" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="eyebrow">Country</span>
            <select name="country" defaultValue={country} className="w-56 rounded-md border border-platinum bg-porcelain px-3 py-2">
              <option value="">All countries</option>
              {[...countries.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([c, n]) => (
                <option key={c} value={c}>{c} ({n})</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="eyebrow">Status</span>
            <select name="status" defaultValue={status} className="rounded-md border border-platinum bg-porcelain px-3 py-2">
              <option value="">Any</option>
              <option value="active">Active (no dissolution date)</option>
              <option value="defunct">Defunct</option>
              <option value="unknown">Undocumented</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="eyebrow">Sort</span>
            <select name="sort" defaultValue={sort} className="rounded-md border border-platinum bg-porcelain px-3 py-2">
              <option value="name">A–Z</option>
              <option value="models">Most models indexed</option>
              <option value="founded">Oldest first</option>
            </select>
          </label>
          <button className="rounded-full bg-graphite px-5 py-2 text-white">Apply</button>
          {(q || country || status) && <Link href="/manufacturers" className="py-2 text-steel underline">Clear</Link>}
        </form>
      </PageHead>
      <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-8">
        <p className="eyebrow mb-4">{list.length.toLocaleString()} results</p>
        <ol className="grid border-t border-platinum md:grid-cols-2 xl:grid-cols-3 md:gap-x-10">
          {slice.map((m) => (
            <li key={m.slug} className="border-b border-platinum">
              <Link href={`/manufacturers/${m.slug}`} className="group flex items-baseline gap-4 py-3.5">
                <span className="text-[17px] tracking-[-0.01em] group-hover:text-signal">{m.name}</span>
                <span className="truncate text-[12px] text-steel">{m.countries[0]?.name}</span>
                <span className="ml-auto shrink-0 num text-[12px] text-steel">
                  {m.founded ?? "—"}{m.dissolved ? `–${m.dissolved}` : ""}
                  <span className="ml-3 text-graphite">{m.modelCount}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
        <Pager page={page} pages={pages} href={(p) => qs({ page: p })} />
      </section>
    </>
  );
}
