import Link from "next/link";
import { db } from "@/lib/data";
import { Hero } from "@/components/home/hero";
import { CrankSlider2D } from "@/components/anatomy/crank2d";
import { accuracyOf } from "@/lib/anatomy/accuracy";

export default function Home() {
  const { vehicles, manufacturers, issues } = db();
  const specs = vehicles.reduce((n, v) => n + Object.values(v.specs).reduce((m, f) => m + (f?.values.length ?? 0), 0), 0);
  const topMakers = [...manufacturers].sort((a, b) => b.modelCount - a.modelCount).slice(0, 24);
  const decades = new Map<number, number>();
  for (const v of vehicles) if (v.productionStart && v.productionStart >= 1880) { const d = Math.floor(v.productionStart / 10) * 10; decades.set(d, (decades.get(d) ?? 0) + 1); }
  const decadeList = [...decades.entries()].sort((a, b) => a[0] - b[0]);
  const maxDec = Math.max(1, ...decadeList.map(([, n]) => n));
  const cat = (c: string) => vehicles.filter((v) => v.categories.includes(c as never)).length;
  const configLevel = vehicles.filter((v) => accuracyOf(v).level === "configuration");
  const showcase = [...configLevel].sort((a, b) => Object.keys(b.specs).length - Object.keys(a.specs).length).slice(0, 6);

  return (
    <>
      <Hero stats={{ vehicles: vehicles.length, manufacturers: manufacturers.length, specs }} />

      <Chapter n="01" eyebrow="Manufacturer discovery" title={<>From the garage workshop<br /> to the global group.</>}
        body={`${manufacturers.length.toLocaleString()} marques are indexed, active and defunct. Each page has its own typographic personality.`} href="/manufacturers" cta="Browse all manufacturers">
        <ol className="grid grid-cols-2 border-t border-platinum sm:grid-cols-3 lg:grid-cols-4">
          {topMakers.map((m) => (
            <li key={m.slug} className="border-b border-platinum">
              <Link href={`/manufacturers/${m.slug}`} className="group flex items-baseline justify-between gap-2 py-3 pr-4">
                <span className="truncate text-[16px] group-hover:text-signal">{m.name}</span>
                <span className="num text-[11px] text-steel">{m.modelCount}</span>
              </Link>
            </li>
          ))}
        </ol>
      </Chapter>

      <Chapter n="02" eyebrow="Collections" title={<>Curated by what<br /> the data says.</>}
        body="Collections are assembled from each record's documented classification. A car only appears under “concept” or “racing” when a source classifies it that way." href="/collections" cta="Open the collections">
        <div className="grid gap-px overflow-hidden border border-platinum bg-platinum sm:grid-cols-3 lg:grid-cols-6">
          {[["hypercar", "Hypercars"], ["supercar", "Supercars"], ["classic", "Classics (pre-1975)"], ["concept", "Concept cars"], ["racing", "Motorsport"], ["electric", "Electric"]].map(([k, l]) => (
            <Link key={k} href={`/vehicles?cat=${k}`} className="group bg-white p-5 transition-colors hover:bg-ice">
              <p className="eyebrow">{l}</p>
              <p className="num mt-6 text-3xl group-hover:text-signal">{cat(k).toLocaleString()}</p>
            </Link>
          ))}
        </div>
      </Chapter>

      <Chapter n="03" eyebrow="Automotive history" title={<>A century and a half,<br /> decade by decade.</>}
        body="The bars count indexed models by documented production start. Gaps reflect what our sources cover so far. They are not a claim about history." href="/timeline" cta="Enter the timeline">
        <div className="flex h-48 items-end gap-[3px]" role="img" aria-label="Indexed models by decade of production start">
          {decadeList.map(([d, n]) => (
            <Link key={d} href={`/timeline?decade=${d}`} className="group flex flex-1 flex-col items-center justify-end" title={`${d}s: ${n} models`}>
              <div className="w-full bg-platinum transition-colors group-hover:bg-signal" style={{ height: `${(n / maxDec) * 100}%` }} />
              <span className="num mt-2 hidden text-[9px] text-steel md:block">{String(d).slice(2)}</span>
            </Link>
          ))}
        </div>
      </Chapter>

      <Chapter n="04" eyebrow="Mechanical anatomy" title={<>Every car opens<br /> its own laboratory.</>}
        body={`All ${vehicles.length.toLocaleString()} records have an anatomy route. ${configLevel.length.toLocaleString()} have a documented engine configuration, so their anatomy is generated cylinder by cylinder. The rest show their powertrain class, or an honestly empty bay.`} href={showcase[0] ? `/vehicles/${showcase[0].slug}/anatomy` : "/vehicles"} cta="Open an anatomy laboratory">
        <ul className="border-t border-platinum">
          {showcase.map((v) => (
            <li key={v.slug} className="border-b border-platinum">
              <Link href={`/vehicles/${v.slug}/anatomy`} className="group flex items-baseline gap-4 py-3">
                <span className="text-[17px] group-hover:text-signal">{v.name}</span>
                <span className="text-[12px] text-steel">{v.powertrain.basisNote.replace("Engine documented on Wikidata: ", "")}</span>
                <span className="ml-auto text-[12px] text-signal">Anatomy →</span>
              </Link>
            </li>
          ))}
        </ul>
      </Chapter>

      <Chapter n="05" eyebrow="Engineering laboratory" title={<>Motion explains<br /> what text cannot.</>}
        body="Piston position comes from crank angle through the slider-crank equation x = r·cos θ + √(l² − r²·sin² θ). The same mathematics drives every engine in the anatomy laboratory." href="/engines" cta="Explore the engine library">
        <div className="grid items-center gap-8 md:grid-cols-[240px_1fr]">
          <CrankSlider2D r={0.038} l={0.13} theta={-1} />
          <p className="max-w-md text-[14px] leading-relaxed text-steel">Simulations are labelled as educational approximations. Turbocharger, gearbox, differential and electric-motor simulators are planned in the next milestone (see methodology).</p>
        </div>
      </Chapter>

      <Chapter n="06" eyebrow="Comparison & garage" title={<>Set two machines<br /> side by side.</>}
        body="Compare sourced figures, powertrain architecture and documentation depth. Save favourites into your own garages, which are stored in this browser." href="/compare" cta="Start a comparison">
        <p className="text-[13px] text-steel">{issues.filter((i) => i.kind === "conflict").length.toLocaleString()} conflicting values are currently flagged across the database. Comparisons show every value and never pick one silently.</p>
      </Chapter>
    </>
  );
}

function Chapter({ n, eyebrow, title, body, href, cta, children }: { n: string; eyebrow: string; title: React.ReactNode; body: string; href: string; cta: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-platinum bg-white">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-20 md:px-8 lg:grid-cols-[380px_1fr]">
        <div>
          <p className="eyebrow"><span className="text-signal">{n}</span> · {eyebrow}</p>
          <h2 className="display mt-4 text-[clamp(2.2rem,4vw,3.6rem)]">{title}</h2>
          <p className="mt-4 text-[14px] leading-relaxed text-steel">{body}</p>
          <Link href={href} className="mt-6 inline-block text-[13px] text-graphite link-underline">{cta} →</Link>
        </div>
        <div className="self-center">{children}</div>
      </div>
    </section>
  );
}
