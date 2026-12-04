import Link from "next/link";
import { collection } from "@/lib/collection";
import { engineeringOf, rendersOf } from "@/lib/engineering";
import tracker from "../../../data/tracker.json";

export const metadata = { title: "Build progress per vehicle · Anatomotive" };

type Cell = { ok: "done" | "partial" | "no"; text: string };
const Dot = ({ c }: { c: Cell }) => (
  <span className="flex items-start gap-2">
    <span aria-hidden className={`mt-[5px] h-2 w-2 shrink-0 rounded-full ${c.ok === "done" ? "bg-graphite" : c.ok === "partial" ? "border border-graphite" : "bg-platinum-2"}`} />
    <span className={c.ok === "no" ? "text-titanium" : ""}>{c.text}</span>
  </span>
);

export default async function Progress() {
  const { cars } = collection();
  const rows = await Promise.all(cars.map(async (c) => {
    const eng = engineeringOf(c.slug);
    const renders = eng ? await rendersOf(c.slug) : [];
    const tested = (tracker.tested as Record<string, string>)[c.slug];
    const cells: Cell[] = [
      eng ? { ok: "done", text: `${Object.keys(eng.fields).length} sourced facts` } : { ok: "partial", text: `${Object.keys(c.figures).length} cited figures` },
      { ok: renders.length && c.photos.length ? "done" : renders.length || c.photos.length ? "partial" : "no", text: `${renders.length} renders · ${c.photos.length} photos` },
      eng ? { ok: "partial", text: "Proportional massing" } : { ok: "no", text: "Not started" },
      eng ? { ok: "done", text: "Vehicle-specific" } : { ok: "partial", text: "Parametric from layout" },
      eng ? { ok: "done", text: "Vehicle-specific" } : { ok: "partial", text: "Parametric (lab)" },
      eng ? { ok: "partial", text: eng.powertrain === "bev" ? "E-drive mode" : "Engine mode" } : { ok: "partial", text: "Generic simulator" },
      tested ? { ok: "done", text: tested } : { ok: "no", text: "Not yet" },
    ];
    return { c, eng, cells };
  }));
  rows.sort((a, b) => Number(!!b.eng) - Number(!!a.eng) || a.c.name.localeCompare(b.c.name));
  const heads = ["Verified specs", "Imagery", "3D exterior", "Anatomy", "Exploded view", "Engine exploration", "Profile tested"];
  const done = rows.filter((r) => r.eng).length;
  return (
    <main id="main" className="mx-auto max-w-[1440px] px-5 py-16 md:px-8">
      <p className="eyebrow">Build progress</p>
      <h1 className="display mt-2 text-[clamp(2.4rem,5vw,4.2rem)]">Where each car stands</h1>
      <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-steel">
        {done} of {cars.length} cars have a vehicle-specific engineering record, 3D model and exploded view so far. The others use the parametric anatomy lab built from their documented layout. Nothing is marked done until it exists and has been checked.
      </p>
      <ul className="mt-6 flex flex-wrap gap-5 text-[12px] text-steel">
        <li><Dot c={{ ok: "done", text: "Done" }} /></li>
        <li><Dot c={{ ok: "partial", text: "Partial or generic" }} /></li>
        <li><Dot c={{ ok: "no", text: "Not started" }} /></li>
      </ul>
      <p className="mt-3 max-w-3xl text-[12px] text-steel">“Proportional massing” means the 3D body follows published dimensions but is not the production surface. Engine and e-drive modes animate illustratively; they do not reproduce each engine&apos;s firing order. {tracker.note}</p>
      <div className="mt-8 overflow-x-auto border-t border-platinum">
        <table className="w-full min-w-[1000px] text-left text-[13px]">
          <thead><tr className="border-b border-platinum text-[11px] uppercase tracking-[0.12em] text-steel"><th className="py-3 pr-4 font-normal">Vehicle</th>{heads.map((h) => <th key={h} className="py-3 pr-4 font-normal">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ c, cells }) => (
              <tr key={c.slug} className="border-b border-platinum align-top">
                <td className="py-3 pr-4"><Link href={`/cars/${c.slug}`} className="hover:text-signal">{c.name}</Link></td>
                {cells.map((x, i) => <td key={i} className="py-3 pr-4"><Dot c={x} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
