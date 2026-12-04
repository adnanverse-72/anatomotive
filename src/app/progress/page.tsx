import Link from "next/link";
import { collection } from "@/lib/collection";
import { LABS } from "@/lib/lab";
import { renderManifest } from "@/lib/lab/media";

export const metadata = { title: "Build progress" };

type Cell = { ok: boolean | "partial"; text: string };
const Mark = ({ c }: { c: Cell }) => (
  <span className={`inline-flex items-center gap-1.5 text-[12px] ${c.ok === true ? "text-graphite" : c.ok === "partial" ? "text-signal" : "text-titanium"}`}>
    <span aria-hidden className={`inline-block size-2 rounded-full ${c.ok === true ? "bg-graphite" : c.ok === "partial" ? "bg-signal" : "border border-platinum-2"}`} />
    {c.text}
  </span>
);

export default function ProgressPage() {
  const { cars } = collection();
  const labSlugs = new Set(LABS.map((l) => l.slug));
  const rows = LABS.map((l) => {
    const m = renderManifest(l.slug);
    const s = l.status;
    return {
      slug: l.slug, name: l.name,
      cells: [
        { ok: s.specs === "verified" ? true : s.specs === "partial" ? "partial" : false, text: s.specs === "verified" ? "Sourced" : s.specs === "partial" ? "Sourced, gaps listed" : "Missing" },
        { ok: m ? (m.present >= m.planned ? true : "partial") : false, text: m ? `${m.present} of ${m.planned} views (renders)` : "None" },
        { ok: s.exterior3d, text: s.exterior3d ? "Conceptual model" : "Not built" },
        { ok: s.anatomy, text: s.anatomy ? "Vehicle-specific" : "Not built" },
        { ok: s.exploded, text: s.exploded ? "8 stages" : "Not built" },
        { ok: s.engine, text: s.engine ? (l.powertrain === "electric" ? "Motors, battery, flows" : "Running engine") : "Not built" },
        { ok: s.interiorImagery, text: s.interiorImagery ? "Yes" : "Missing" },
        { ok: s.tested, text: s.tested ? "Browser-tested" : "Not tested" },
      ] as Cell[],
    };
  });
  const others = cars.filter((c) => !labSlugs.has(c.slug));
  const HEAD = ["Specifications", "Imagery", "3D exterior", "Anatomy", "Exploded view", "Engine / powertrain", "Interior images", "Profile tested"];
  return (
    <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-8">
      <p className="eyebrow">Build progress</p>
      <h1 className="display mt-2 text-[clamp(2.4rem,5vw,4.4rem)]">What is finished, and what is not</h1>
      <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-steel">
        A live record of each vehicle&apos;s state. Six flagship cars have their own 3D anatomy; the rest of the collection uses the generic laboratory until theirs is built. Imagery for the six is rendered from Anatomotive&apos;s conceptual models; no image on this site is presented as a factory photograph.
      </p>

      <h2 className="mt-12 text-[13px] font-semibold uppercase tracking-[0.12em]">Vehicle-specific laboratories</h2>
      <div className="mt-4 overflow-x-auto border border-platinum bg-white">
        <table className="w-full min-w-[1100px] text-left">
          <thead className="border-b border-platinum bg-porcelain">
            <tr>
              <th className="px-4 py-3 text-[12px] font-medium text-steel">Vehicle</th>
              {HEAD.map((h) => <th key={h} className="px-3 py-3 text-[12px] font-medium text-steel">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.slug} className="border-b border-platinum last:border-0">
                <td className="px-4 py-3"><Link href={`/cars/${r.slug}`} className="text-[14px] hover:text-signal">{r.name}</Link></td>
                {r.cells.map((c, i) => <td key={i} className="px-3 py-3"><Mark c={c} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-4 max-w-3xl list-disc space-y-1 pl-5 text-[13px] text-steel">
        <li>3D geometry is conceptual: drawn from published dimensions, specifications and reference photographs, not manufacturer CAD. Each part is labelled documented, approximate or conceptual.</li>
        <li>Interior imagery is missing for all six: the models have no cabin, and inventing interior images is not acceptable.</li>
        <li>Image manifests list every missing view: <code className="num text-[12px]">public/assets/vehicles/&lt;marque&gt;/&lt;model&gt;/manifest.json</code>.</li>
      </ul>

      <h2 className="mt-14 text-[13px] font-semibold uppercase tracking-[0.12em]">Rest of the collection ({others.length} cars)</h2>
      <p className="mt-2 max-w-3xl text-[13px] text-steel">Sourced figures and freely licensed photographs where available; vehicle-specific anatomy in development. The generic laboratory is available for each.</p>
      <ul className="mt-4 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {others.map((c) => {
          const nFig = Object.keys(c.figures).length;
          return (
            <li key={c.slug} className="flex items-baseline justify-between gap-3 border-b border-platinum py-2 text-[13px]">
              <Link href={`/cars/${c.slug}`} className="truncate hover:text-signal">{c.name}</Link>
              <span className="num shrink-0 text-[11px] text-steel">{nFig} figures · {c.photos.length} photos · 3D in development</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
