import Image from "next/image";
import Link from "next/link";
import { db, specCount } from "@/lib/data";
import { collection, leadPhoto, ps } from "@/lib/collection";
import { CATEGORY_LABEL, type Car } from "@/lib/collection-types";
import { STORIES } from "@/lib/stories";
import { Hero as EngineeringTeardown } from "@/components/home/hero";
import { ShowroomHero, type Slide } from "@/components/home/showroom-hero";
import { Reveal } from "@/components/reveal";
import { CompareButton } from "@/components/cars/compare-tray";
import { LABS } from "@/lib/lab";
import { renderManifest } from "@/lib/lab/media";

const MARQUES = ["Ferrari", "Lamborghini", "Bugatti", "McLaren", "Porsche", "Koenigsegg", "Pagani", "Aston Martin", "Mercedes-Benz", "BMW", "Audi", "Rolls-Royce", "Bentley", "Maserati", "Rimac", "Lotus", "Ford", "Chevrolet", "Nissan", "Toyota", "Lexus", "Dodge", "Cadillac"];
// Original typographic wordmarks (not logos): each marque set in a voice of its own.
const WORDMARK: Record<string, string> = {
  Ferrari: "display italic", Lamborghini: "font-black uppercase tracking-[-0.04em] skew-x-[-8deg]", Bugatti: "display tracking-[0.02em]", McLaren: "font-semibold tracking-[-0.04em]",
  Porsche: "font-semibold uppercase tracking-[0.18em] text-[0.8em]", Koenigsegg: "font-mono uppercase tracking-[0.24em] font-light text-[0.72em]", Pagani: "display italic tracking-[0.03em]",
  "Aston Martin": "uppercase tracking-[0.22em] font-light text-[0.72em]", "Mercedes-Benz": "display", BMW: "font-bold tracking-[0.06em]", Audi: "font-medium tracking-[0.12em] uppercase text-[0.8em]",
  "Rolls-Royce": "display uppercase tracking-[0.12em] text-[0.8em]", Bentley: "display uppercase tracking-[0.08em] text-[0.85em]", Maserati: "display tracking-[0.06em] uppercase text-[0.8em]",
  Rimac: "font-light uppercase tracking-[0.3em] text-[0.75em]", Lotus: "font-bold italic tracking-[-0.02em]", Ford: "display italic", Chevrolet: "font-extrabold uppercase tracking-[-0.02em] text-[0.85em]",
  Nissan: "font-medium uppercase tracking-[0.2em] text-[0.75em]", Toyota: "font-medium tracking-[-0.03em]", Lexus: "font-light uppercase tracking-[0.34em] text-[0.72em]", Dodge: "font-black uppercase italic tracking-[-0.02em] text-[0.85em]", Cadillac: "display tracking-[0.04em]",
};

export default function Home() {
  const { vehicles, manufacturers } = db();
  const { cars } = collection();
  const withPhoto = cars.filter((c) => c.photos.length);
  const featured = withPhoto.filter((c) => c.featured);
  const slides: Slide[] = featured.slice(0, 6).map((c) => {
    const p = leadPhoto(c)!;
    return { slug: c.slug, name: c.name, marque: c.marque, src: p.src, blur: p.blur, credit: p.author, creditUrl: p.filePage, licence: p.licence };
  }).filter((s) => s.src);
  const newest = [...cars].filter((c) => c.startYear).sort((a, b) => (b.startYear ?? 0) - (a.startYear ?? 0)).slice(0, 6);
  const by = (s: string) => cars.find((c) => c.slug === s);
  const matchups = [["bugatti-chiron", "koenigsegg-jesko", "rimac-nevera"], ["ferrari-sf90-stradale", "mclaren-p1", "porsche-918-spyder"], ["lamborghini-revuelto", "ferrari-12cilindri", "aston-martin-valkyrie"]]
    .map((m) => m.map(by).filter(Boolean) as Car[]).filter((m) => m.length >= 2);

  return (
    <>
      {slides.length > 0 && <ShowroomHero slides={slides} stats={{ cars: cars.length, marques: new Set(cars.map((c) => c.marque)).size, records: vehicles.length }} />}

      {/* ── Featured ── */}
      <section className="bg-[#1d1c1a] pb-20 pt-16 text-white">
        <div className="mx-auto max-w-[1440px] px-5 md:px-8">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="eyebrow !text-white/50">Featured</p><h2 className="display mt-2 text-[clamp(2.2rem,5vw,4.2rem)]">The headline acts.</h2></div>
            <Link href="/cars?category=hypercar" className="text-[13px] text-white/70 hover:text-white">All hypercars →</Link>
          </Reveal>
        </div>
        <ul className="mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 md:px-8 [scrollbar-width:thin]">
          {featured.map((c) => {
            const p = leadPhoto(c)!;
            return (
              <li key={c.slug} className="w-[min(82vw,520px)] shrink-0 snap-start">
                <Link href={`/cars/${c.slug}`} className="group block">
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#161618]">
                    <Image src={p.src} alt={c.name} fill sizes="520px" placeholder="blur" blurDataURL={p.blur} className="object-cover transition-transform duration-700 ease-[var(--ease-precise)] group-hover:scale-[1.04] motion-reduce:transition-none" />
                  </div>
                  <p className="mt-4 text-[11px] uppercase tracking-[0.16em] text-white/50">{c.marque} · {CATEGORY_LABEL[c.category]}</p>
                  <h3 className="display mt-1 text-[30px] leading-tight group-hover:underline">{c.name.replace(c.marque + " ", "")}</h3>
                </Link>
                <p className="num mt-2 text-[13px] text-white/60">
                  {c.figures.powerKw ? `${ps(c.figures.powerKw.value).toLocaleString()} PS` : "Power unconfirmed"}
                  {c.figures.topSpeedKmh ? ` · ${c.figures.topSpeedKmh.value} km/h` : ""}
                  {c.engine.config ? ` · ${c.engine.config}` : c.engine.electric ? " · Electric" : ""}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ── Anatomy laboratory: vehicle-specific 3D models ── */}
      <section className="border-b border-platinum bg-porcelain">
        <div className="mx-auto max-w-[1440px] px-5 py-20 md:px-8">
          <Reveal className="grid gap-6 lg:grid-cols-[1fr_1fr]">
            <div><p className="eyebrow">Engineering laboratory</p><h2 className="display mt-2 text-[clamp(2.2rem,5vw,4.2rem)]">Six cars, taken apart.</h2></div>
            <p className="self-end text-[15px] leading-relaxed text-steel">Each of these has its own 3D model, built from published specifications: a twin-turbo V8 hybrid, a V12 hybrid, a quad-turbo W16, a naturally aspirated flat-six, a flex-fuel V8 and a four-motor electric car. Explode them, run the engine, follow the energy. Every part says whether it is documented, approximate or conceptual.</p>
          </Reveal>
          <ul className="mt-12 grid gap-px overflow-hidden border border-platinum bg-platinum sm:grid-cols-2 lg:grid-cols-3">
            {LABS.map((l) => {
              const hero = renderManifest(l.slug)?.views.find((v) => v.id === "hero" || v.id === "front34");
              return (
                <li key={l.slug} className="bg-white">
                  <Link href={`/cars/${l.slug}#anatomy`} className="group block">
                    <div className="relative aspect-[16/9] overflow-hidden bg-[#e9e6e0]">
                      {hero ? <Image src={hero.src} alt={`${l.name}: render of Anatomotive's conceptual 3D model`} fill sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" placeholder="blur" blurDataURL={hero.blur} className="object-cover transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none" /> : <span className="absolute inset-0 grid place-items-center text-[12px] text-steel">Render pending</span>}
                      <span className="absolute bottom-2 left-2 rounded-sm bg-graphite/70 px-1.5 py-0.5 text-[10px] text-white">Render · conceptual model</span>
                    </div>
                    <div className="p-5">
                      <p className="eyebrow">{l.marque}</p>
                      <p className="mt-1 text-[19px] font-semibold tracking-tight group-hover:text-signal">{l.name.replace(l.marque + " ", "")}</p>
                      <p className="mt-1 text-[13px] leading-snug text-steel">{l.architecture}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ── Manufacturers ── */}
      <section className="border-b border-platinum bg-white">
        <div className="mx-auto max-w-[1440px] px-5 py-20 md:px-8">
          <Reveal className="grid gap-6 lg:grid-cols-[1fr_1fr]">
            <div><p className="eyebrow">Manufacturers</p><h2 className="display mt-2 text-[clamp(2.2rem,5vw,4.2rem)]">Twenty-three houses.</h2></div>
            <p className="self-end text-[15px] leading-relaxed text-steel">Each marque is set in a typographic voice of its own. These are Anatomotive&apos;s wordmarks, not the manufacturers&apos; logos. The encyclopedia indexes {manufacturers.length.toLocaleString()} more.</p>
          </Reveal>
          <ul className="mt-12 grid grid-cols-2 border-l border-t border-platinum sm:grid-cols-3 lg:grid-cols-4">
            {MARQUES.map((m) => {
              const n = cars.filter((c) => c.marque === m).length;
              return (
                <li key={m} className="min-w-0 border-b border-r border-platinum">
                  <Link href={`/cars?marque=${encodeURIComponent(m)}`} className="group flex h-32 flex-col justify-between p-4 transition-colors sm:p-5 hover:bg-porcelain">
                    <span className={`break-words text-[clamp(1.15rem,2.4vw,2.1rem)] leading-none text-graphite ${WORDMARK[m] ?? "display"}`}>{m}</span>
                    <span className="num text-[11px] text-steel group-hover:text-graphite">{n} {n === 1 ? "car" : "cars"} in the collection →</span>
                  </Link>
                </li>
              );
            })}
            <li className="min-w-0 border-b border-r border-platinum">
              <Link href="/manufacturers" className="flex h-32 flex-col justify-between bg-graphite p-5 text-white hover:bg-signal">
                <span className="display text-[clamp(1.5rem,2.4vw,2.1rem)] leading-none">All marques</span>
                <span className="num text-[11px] text-white/60">{manufacturers.length.toLocaleString()} in the encyclopedia →</span>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      {/* ── Explore engineering (scroll-driven teardown) ── */}
      <EngineeringTeardown stats={{ vehicles: vehicles.length, manufacturers: manufacturers.length, specs: vehicles.reduce((n, v) => n + specCount(v), 0) + cars.reduce((n, c) => n + Object.keys(c.figures).length, 0) }} />

      {/* ── Performance comparison ── */}
      <section className="border-t border-platinum bg-porcelain">
        <div className="mx-auto max-w-[1440px] px-5 py-20 md:px-8">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="eyebrow">Performance comparison</p><h2 className="display mt-2 text-[clamp(2.2rem,5vw,4.2rem)]">Line them up.</h2></div>
            <Link href="/compare" className="rounded-full bg-graphite px-5 py-2.5 text-[13px] text-white hover:bg-signal">Build your own comparison →</Link>
          </Reveal>
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {matchups.map((m, i) => {
              const max = Math.max(...m.map((c) => c.figures.powerKw?.value ?? 0));
              return (
                <Reveal key={i} delay={i * 120}>
                  <Link href={`/compare?cars=${m.map((c) => c.slug).join(",")}`} className="group block h-full border border-platinum bg-white p-6 hover:border-graphite">
                    <p className="eyebrow">Maximum power, as published</p>
                    <ul className="mt-5 space-y-4">
                      {m.map((c) => (
                        <li key={c.slug}>
                          <div className="flex items-baseline justify-between text-[14px]"><span>{c.name}</span><span className="num text-steel">{c.figures.powerKw ? `${ps(c.figures.powerKw.value).toLocaleString()} PS` : "—"}</span></div>
                          <div className="mt-1.5 h-1.5 bg-platinum"><div className="h-full bg-graphite" style={{ width: `${((c.figures.powerKw?.value ?? 0) / (max || 1)) * 100}%` }} /></div>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-6 text-[13px] text-steel group-hover:text-graphite">Compare torque, acceleration, top speed and weight →</p>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Stories ── */}
      <section className="border-t border-platinum bg-white">
        <div className="mx-auto max-w-[1440px] px-5 py-20 md:px-8">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="eyebrow">Stories</p><h2 className="display mt-2 text-[clamp(2.2rem,5vw,4.2rem)]">How the machines work.</h2></div>
            <Link href="/stories" className="text-[13px] link-underline">All stories →</Link>
          </Reveal>
          <ol className="mt-10 grid border-t border-platinum md:grid-cols-2">
            {STORIES.map((s, i) => (
              <li key={s.slug} className={`border-b border-platinum ${i % 2 === 0 ? "md:border-r md:pr-8" : "md:pl-8"}`}>
                <Link href={`/stories/${s.slug}`} className="group grid grid-cols-[48px_1fr] gap-4 py-8">
                  <span className="num pt-2 text-[12px] text-steel">{String(i + 1).padStart(2, "0")}</span>
                  <span>
                    <span className="eyebrow">{s.kicker}</span>
                    <span className="display mt-1 block text-[clamp(1.6rem,2.6vw,2.2rem)] leading-tight group-hover:text-signal">{s.title}</span>
                    <span className="mt-2 block text-[14px] text-steel">{s.dek}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Newest models ── */}
      <section className="border-t border-platinum bg-porcelain">
        <div className="mx-auto max-w-[1440px] px-5 py-20 md:px-8">
          <Reveal><p className="eyebrow">Latest additions</p><h2 className="display mt-2 text-[clamp(2.2rem,5vw,4.2rem)]">The newest machines.</h2>
            <p className="mt-3 max-w-xl text-[14px] text-steel">The most recent models in the collection, by documented start of production.</p></Reveal>
          <ul className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {newest.map((c, i) => {
              const p = leadPhoto(c);
              return (
                <Reveal as="li" key={c.slug} delay={(i % 3) * 100}>
                  <Link href={`/cars/${c.slug}`} className="group block">
                    <div className="relative aspect-[16/10] overflow-hidden bg-[#2b2926]">
                      {p ? <Image src={p.src} alt={c.name} fill sizes="(min-width:1024px) 33vw, 50vw" placeholder="blur" blurDataURL={p.blur} className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" /> : <span className="absolute inset-0 grid place-items-center text-[12px] text-white/40">No licensed photo yet</span>}
                    </div>
                    <p className="mt-3 text-[11px] uppercase tracking-[0.14em] text-steel">{c.startYear} · {c.marque}</p>
                    <h3 className="mt-1 text-[19px] group-hover:text-signal">{c.name}</h3>
                  </Link>
                  <div className="mt-2"><CompareButton slug={c.slug} name={c.name} /></div>
                </Reveal>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ── Encyclopedia ── */}
      <section className="border-t border-platinum bg-white">
        <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-20 md:px-8 lg:grid-cols-[1fr_1.2fr]">
          <Reveal><p className="eyebrow">Beyond the collection</p><h2 className="display mt-2 text-[clamp(2.2rem,5vw,4.2rem)]">The encyclopedia.</h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-steel">Behind the curated collection sits a database built from Wikidata and US EPA records, with every value linked to its source and every gap admitted. Every record has its own anatomy laboratory.</p>
            <div className="mt-6 flex flex-wrap gap-4 text-[13px]"><Link href="/vehicles" className="link-underline">Browse all vehicles →</Link><Link href="/engines" className="link-underline">Engine library →</Link><Link href="/timeline" className="link-underline">Timeline →</Link><Link href="/coverage" className="link-underline">Coverage →</Link></div>
          </Reveal>
          <dl className="grid grid-cols-2 gap-px self-center border border-platinum bg-platinum">
            {[["Vehicle records", vehicles.length], ["Manufacturers", manufacturers.length], ["Curated cars", cars.length], ["Credited photographs", cars.reduce((n, c) => n + c.photos.length, 0)]].map(([k, v]) => (
              <div key={k as string} className="bg-white p-6"><dt className="eyebrow">{k}</dt><dd className="num mt-3 text-[clamp(1.8rem,3vw,2.6rem)]">{(v as number).toLocaleString()}</dd></div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
