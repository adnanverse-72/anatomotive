import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { collection, leadPhoto, powerToWeight } from "@/lib/collection";
import { CATEGORY_LABEL, fuelOf, type Car, type FigureKey, type Quote } from "@/lib/collection-types";
import { FIG_LABEL } from "@/lib/figure-format";
import { Fig, ClaimLegend } from "@/components/cars/fig";
import { Gallery, Credit } from "@/components/cars/gallery";
import { Reveal } from "@/components/reveal";
import { CompareButton } from "@/components/cars/compare-tray";
import { MiniCard } from "@/components/cars/card";
import { engineeringOf, rendersOf } from "@/lib/engineering";
import { GalleryTabs } from "@/components/cars/gallery-tabs";
import { ExplodedViewLazy } from "@/components/exploded/lazy";
import { ResearchTable } from "@/components/exploded/research-table";

// Static per car, but the page awaits params, so it is allowed to block on first render.
export const instant = false;

export function generateStaticParams() {
  return collection().cars.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/cars/[slug]">) {
  const c = collection().bySlug.get((await params).slug);
  return c ? { title: c.name, description: c.summary.split(". ")[0] + "." } : {};
}

export default async function CarPage({ params }: PageProps<"/cars/[slug]">) {
  const { slug } = await params;
  const { cars, bySlug } = collection();
  const c = bySlug.get(slug);
  if (!c) notFound();
  const lead = leadPhoto(c);
  const pw = powerToWeight(c);
  const sameMarque = cars.filter((x) => x.marque === c.marque && x.slug !== c.slug);
  const tested = (Object.entries(c.tested ?? {}) as [FigureKey, NonNullable<Car["figures"][FigureKey]>][]).filter(([, f]) => f);
  const allRefs = [...new Set([...Object.values(c.figures).flatMap((f) => f?.refs ?? []), ...tested.flatMap(([, f]) => f.refs), ...c.engine.refs, ...c.engineering.flatMap((q) => q.refs), ...c.history.flatMap((q) => q.refs)])];
  const interiorPhotos = c.photos.filter((p) => p.view === "Interior");
  const eng = engineeringOf(c.slug);
  const renders = eng ? await rendersOf(c.slug) : [];
  const sections = [["performance", "Specifications"], ["engineering", "Anatomy"], ...(eng ? [["exploded", "Exploded view"]] : []), ...(c.photos.length || renders.length ? [["gallery", "Gallery"]] : []), ["interior", "Interior"], ["history", "History"], ["sources", "Sources"]];

  return (
    <article>
      {/* ── Hero ── */}
      <header className="relative isolate overflow-hidden bg-[#1c1d20] text-white">
        {lead ? (
          <div className="absolute inset-0 -z-10">
            <Image src={lead.src} alt={`${c.name}: ${lead.caption}`} fill priority sizes="100vw" placeholder="blur" blurDataURL={lead.blur} className="object-cover animate-[hero-zoom_14s_var(--ease-precise)_both] motion-reduce:animate-none" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(28,29,32,0.35)_0%,rgba(28,29,32,0)_30%,rgba(28,29,32,0.15)_55%,rgba(28,29,32,0.92)_100%)]" />
          </div>
        ) : <div className="absolute inset-0 -z-10 surface-grid opacity-[0.06]" />}
        <div className="mx-auto flex min-h-[min(88svh,920px)] max-w-[1440px] flex-col justify-end px-5 pb-10 pt-28 md:px-8">
          <nav aria-label="Breadcrumb" className="mb-auto text-[12px] text-white/70">
            <Link href="/cars" className="hover:text-white">Collection</Link> <span className="mx-1.5 text-white/35">/</span>
            <Link href={`/cars?marque=${encodeURIComponent(c.marque)}`} className="hover:text-white">{c.marque}</Link>
          </nav>
          <p className="eyebrow !text-white/70">{c.marque} · {CATEGORY_LABEL[c.category]} · {c.status}</p>
          <h1 className="display mt-3 max-w-5xl text-[clamp(3rem,9vw,8.5rem)] leading-[0.92]">{c.name.replace(c.marque + " ", "")}</h1>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-xl">
              <p className="text-[15px] leading-relaxed text-white/85">{c.summary.split("\n\n")[0].split(/(?<=\.)\s/)[0]}</p>
              <p className="mt-2 text-[13px] text-white/60">{c.production ? <>Production: {c.production}</> : "Production dates not yet confirmed."}</p>
            </div>
            {lead && <p className="max-w-md text-right text-[11px] text-white/55"><Credit p={lead} /></p>}
          </div>
        </div>
      </header>

      {/* ── Section rail ── */}
      <div className="sticky top-14 z-30 border-b border-platinum bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center gap-5 overflow-x-auto px-5 text-[13px] md:px-8">
          {sections.map(([id, l]) => <a key={id} href={`#${id}`} className="shrink-0 py-3 text-steel hover:text-graphite">{l}</a>)}
          <span className="ml-auto flex shrink-0 items-center gap-2 py-2">
            <CompareButton slug={c.slug} name={c.name} />
            <Link href={`/cars/${c.slug}/anatomy`} className="rounded-full bg-graphite px-4 py-1.5 text-[12px] text-white hover:bg-black">Anatomy lab →</Link>
          </span>
        </div>
      </div>

      {/* ── Key figures ── */}
      <section aria-label="Key figures" className="bg-[#1c1d20] text-white">
        <div className="mx-auto max-w-[1440px] px-5 py-12 md:px-8">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3 lg:grid-cols-6">
            {([["powerKw", "Power"], ["torqueNm", "Torque"], [c.figures.zeroTo100s ? "zeroTo100s" : "zeroTo60mphS", c.figures.zeroTo100s || !c.figures.zeroTo60mphS ? "0–100 km/h" : "0–60 mph"], ["topSpeedKmh", "Top speed"], ["massKg", "Weight"]] as [FigureKey, string][]).map(([k, l]) => (
              <div key={k} className="border-t border-white/15 pt-4">
                <dt className="eyebrow !text-white/50">{l}</dt>
                <dd className="mt-3"><Fig k={k} fig={c.figures[k]} size="xl" tone="dark" /></dd>
              </div>
            ))}
            <div className="border-t border-white/15 pt-4">
              <dt className="eyebrow !text-white/50">Power-to-weight</dt>
              <dd className="mt-3">{pw ? <><span className="num text-[clamp(1.8rem,3.2vw,2.6rem)] leading-none">{pw.psPerTonne}</span><span className="ml-1 text-[14px] text-white/60">PS/t</span><p className="mt-1 text-[11px] text-white/45">Computed from the figures shown{pw.massNote ? ` (${pw.massNote.split(".")[0].toLowerCase()})` : ""}</p></> : <span className="text-[13px] italic text-white/45">Needs power and weight</span>}</dd>
            </div>
          </dl>
          <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-white/15 pt-6 text-[14px] md:grid-cols-4">
            {[["Engine", c.engine.text], ["Transmission", c.transmission], ["Drivetrain", c.drivetrain], ["Category", CATEGORY_LABEL[c.category]]].map(([k, v]) => (
              <div key={k}><dt className="eyebrow !text-white/50">{k}</dt><dd className="mt-1.5 leading-snug text-white/90">{v || <span className="italic text-white/45">Not yet confirmed</span>}</dd></div>
            ))}
          </dl>
          <div className="mt-8"><ClaimLegend tone="dark" /></div>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-5 md:px-8">
        {/* ── Performance ── */}
        <Block id="performance" eyebrow="Specifications" title="Performance">
          <p className="eyebrow mb-3">Published figures</p>
          <FigTable c={c} keys={["powerKw", "torqueNm", "zeroTo100s", "zeroTo60mphS", "zeroTo200s", "topSpeedKmh", "massKg"]} />
          {tested.length > 0 && (
            <div className="mt-10">
              <p className="eyebrow mb-3">Independently measured</p>
              <dl className="grid border-t border-platinum md:grid-cols-2 md:gap-x-12">
                {tested.map(([k, f]) => (
                  <div key={k} className="grid grid-cols-[150px_1fr] items-baseline gap-3 border-b border-platinum py-3.5">
                    <dt className="text-[14px] text-steel">{FIG_LABEL[k]}</dt>
                    <dd><Fig k={k} fig={f} />{f.note && <span className="ml-2 text-[11px] text-steel">{f.note}</span>}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 max-w-3xl text-[12px] text-steel">Measured by a third party (magazine road test or timing), kept apart from the manufacturer&apos;s claims. Conditions such as rollout, surface and weather differ between tests; open a figure for its source sentence.</p>
            </div>
          )}
          <p className="mt-4 max-w-3xl text-[12px] leading-relaxed text-steel">
            {tested.length || Object.values(c.figures).some((f) => f?.claim === "independently-tested") ? "Independently tested figures are marked as such; all others are as published." : "No independently measured figure has been sourced for this car yet. The figures above are as published by the manufacturer or reported by the source."}
            {" "}Power is shown in PS (metric horsepower) with kW in the source note; switch to imperial for hp and mph.
          </p>
        </Block>

        <Block id="specifications" eyebrow="Specifications" title="Dimensions">
          <FigTable c={c} keys={["displacementCc", "lengthMm", "widthMm", "heightMm", "wheelbaseMm"]} />
        </Block>

        {/* ── Engineering ── */}
        <Block id="engineering" eyebrow="Anatomy" title="How it is built">
          {eng && (
            <div className="mb-12">
              <p className="eyebrow mb-3">Engineering record · {Object.keys(eng.fields).length} sourced facts</p>
              <ResearchTable eng={eng} />
            </div>
          )}
          <div className="grid gap-px overflow-hidden border border-platinum bg-platinum md:grid-cols-2 lg:grid-cols-3">
            {[["Engine", c.engine.text], ["Configuration", c.engine.config], ["Induction", c.engine.aspiration ?? (c.engine.electric ? "Not applicable (electric)" : undefined)], ["Fuel / energy", fuelOf(c)], ["Electric drive", c.engine.motorText], ["Battery", c.engine.batteryText], ["Transmission", c.transmission], ["Drivetrain", c.drivetrain], ["Layout", c.layout]].filter(([, v]) => v !== undefined || true).map(([k, v]) => (
              <div key={k} className="bg-white p-5">
                <p className="eyebrow">{k}</p>
                <p className="mt-2 text-[15px] leading-snug">{v || <span className="text-[13px] italic text-titanium">Not yet confirmed</span>}</p>
              </div>
            ))}
          </div>
          {c.engineering.length > 0 && <Quotes title="Engineering notes from the source" quotes={c.engineering} />}
          <Reveal className="mt-10">
            <Link href={`/cars/${c.slug}/anatomy`} className="group flex flex-wrap items-center justify-between gap-4 border border-graphite bg-graphite px-6 py-6 text-white">
              <span><span className="eyebrow !text-white/60">Interactive anatomy</span><span className="display mt-1 block text-3xl">Take the {c.name.replace(c.marque + " ", "")} apart</span><span className="mt-1 block text-[13px] text-white/65">Exploded view, x-ray, powertrain simulation and component explanations. Generated from this car&apos;s documented configuration and labelled as a representative illustration.</span></span>
              <span className="rounded-full border border-white/30 px-4 py-2 text-[13px] group-hover:bg-white group-hover:text-graphite">Open the laboratory →</span>
            </Link>
          </Reveal>
        </Block>

        {eng && (
          <Block id="exploded" eyebrow="Exploded view" title="Take it apart">
            <ExplodedViewLazy slug={c.slug} name={c.name} eng={eng} />
            <p className="mt-3 max-w-3xl text-[12px] leading-relaxed text-steel">Built in Blender from this car&apos;s sourced engineering record: the cylinder layout, turbo and motor count, gearbox, radiator positions, brake sizes, wing type and dimensions follow the cited sources below. Body shapes are proportional massing rather than the production surfaces, and any part whose placement is not published is marked as a placeholder.</p>
          </Block>
        )}

        {(c.photos.length > 0 || renders.length > 0) && (
          <Block id="gallery" eyebrow="Gallery" title="Gallery">
            <GalleryTabs photos={c.photos} renders={renders} name={c.name} />
          </Block>
        )}

        {/* ── Interior ── */}
        <Block id="interior" eyebrow="Interior" title="Inside">
          {c.interior.length > 0 ? <Quotes quotes={c.interior} /> : <p className="max-w-2xl text-[14px] text-steel">Interior, infotainment and driver-assistance details for this car have not been confirmed from our sources yet, so nothing is shown rather than a guess.</p>}
          {interiorPhotos.length > 0 && <div className="mt-6 max-w-3xl"><Gallery photos={interiorPhotos} name={c.name} /></div>}
        </Block>

        {/* ── Overview ── */}
        <Block id="history" eyebrow="History" title="Story and context">
          <div className="grid gap-12 lg:grid-cols-[1fr_380px]">
            <div>
              {c.research && <p className="mb-5 max-w-3xl border-l-2 border-signal pl-4 text-[13px] leading-relaxed text-steel">The background text on this page describes the wider {c.article.title} family, because no separate encyclopedia article exists for this derivative. All figures and specifications shown for the {c.name} come from the cited manufacturer sources.</p>}
              {c.summary.split("\n\n").map((p, i) => <p key={i} className={`max-w-3xl leading-relaxed ${i === 0 ? "text-[19px] text-graphite" : "mt-4 text-[15px] text-steel"}`}>{p}</p>)}
              <p className="mt-4 text-[11px] text-steel">Excerpt from <a className="underline" href={`${c.article.url}?oldid=${c.article.revid}`} target="_blank" rel="noreferrer">“{c.article.title}”</a> on Wikipedia, CC BY-SA 4.0.</p>
              {c.history.length > 0 && <Quotes title="Historical background" quotes={c.history} />}
            </div>
            <dl className="self-start border-t border-platinum text-[14px]">
              {[["Manufacturer", c.marque], ["Category", CATEGORY_LABEL[c.category]], ["Status", c.status], ["Production", c.production], ["Body style", c.bodyStyle], ["Layout", c.layout], ["Designer", c.designer], ["Assembly", c.assembly], ["Predecessor", c.predecessor], ["Successor", c.successor]].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[120px_1fr] gap-3 border-b border-platinum py-2.5">
                  <dt className="text-steel">{k}</dt><dd>{v || <span className="text-[12px] italic text-titanium">Not yet confirmed</span>}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Block>

        <Block id="sources" eyebrow="Sources" title="Where this comes from">
          <div className="grid gap-10 text-[13px] md:grid-cols-2">
            <div>
              <p className="text-steel">Research entry point: <a className="underline" href={`${c.article.url}?oldid=${c.article.revid}`} target="_blank" rel="noreferrer">Wikipedia, “{c.article.title}”</a>, revision of {c.article.revTimestamp?.slice(0, 10)}. Figures quote the exact line they came from, and list the citations that line gives.</p>
              {c.encyclopediaSlug && <p className="mt-3 text-steel">Encyclopedia record: <Link className="underline" href={`/vehicles/${c.encyclopediaSlug}`}>Wikidata-sourced entry</Link>.</p>}
              <ol className="mt-4 list-decimal space-y-1 pl-5 text-steel">
                {allRefs.slice(0, 30).map((u) => <li key={u} className="break-all"><a className="hover:text-signal" href={u.startsWith("//") ? "https:" + u : u} target="_blank" rel="noreferrer">{u.replace(/^(https?:)?\/\/(www\.)?/, "")}</a></li>)}
              </ol>
            </div>
            <div>
              <p className="eyebrow">Photo credits</p>
              <ul className="mt-3 space-y-2 text-steel">{c.photos.map((p) => <li key={p.src}>{p.view}: <Credit p={p} /></li>)}{!c.photos.length && <li>No freely licensed photograph matching this exact model was found yet.</li>}</ul>
            </div>
          </div>
        </Block>

        {sameMarque.length > 0 && (
          <section className="border-t border-platinum py-16">
            <p className="eyebrow">More from {c.marque}</p>
            <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
              {sameMarque.slice(0, 4).map((x) => <li key={x.slug}><MiniCard c={x} /></li>)}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}

function Block({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-platinum py-16 first:border-t-0">
      <Reveal>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="display mb-8 mt-2 text-[clamp(2rem,4vw,3.4rem)]">{title}</h2>
      </Reveal>
      {children}
    </section>
  );
}

function Quotes({ title, quotes }: { title?: string; quotes: Quote[] }) {
  return (
    <div className="mt-10 max-w-3xl">
      {title && <p className="eyebrow mb-4">{title}</p>}
      <ul className="space-y-4">
        {quotes.map((q, i) => (
          <li key={i} className="border-l-2 border-platinum pl-4 text-[15px] leading-relaxed">
            {q.text}
            <span className="mt-1 block text-[11px] text-steel">Wikipedia, section “{q.section}”{q.refs[0] ? <> · cites <a className="underline" href={q.refs[0].startsWith("//") ? "https:" + q.refs[0] : q.refs[0]} target="_blank" rel="noreferrer">{q.refs[0].replace(/^(https?:)?\/\/(www\.)?/, "").split("/")[0]}</a></> : null}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FigTable({ c, keys }: { c: Car; keys: FigureKey[] }) {
  const shown = keys.filter((k) => c.figures[k] || ["powerKw", "torqueNm", "zeroTo100s", "topSpeedKmh", "massKg"].includes(k));
  return (
    <dl className="grid border-t border-platinum md:grid-cols-2 md:gap-x-12">
      {shown.map((k) => (
        <div key={k} className="grid grid-cols-[150px_1fr] items-baseline gap-3 border-b border-platinum py-3.5">
          <dt className="text-[14px] text-steel">{FIG_LABEL[k]}</dt>
          <dd><Fig k={k} fig={c.figures[k]} />{c.figures[k]?.note && <span className="ml-2 text-[11px] text-steel">{c.figures[k]!.note}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

