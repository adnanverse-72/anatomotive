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
import { TabbedGallery, type GalleryItem } from "@/components/cars/tabbed-gallery";
import LabViewer from "@/components/lab/lab-viewer";
import { getLab } from "@/lib/lab";
import { engineeringOf } from "@/lib/engineering";
import { ResearchTable } from "@/components/engineering/research-table";
import { labMeta } from "@/lib/lab/meta";
import { renderManifest, renderPhotos, manifestUrl } from "@/lib/lab/media";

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
  const pw = powerToWeight(c);
  const sameMarque = cars.filter((x) => x.marque === c.marque && x.slug !== c.slug);
  const tested = (Object.entries(c.tested ?? {}) as [FigureKey, NonNullable<Car["figures"][FigureKey]>][]).filter(([, f]) => f);
  const allRefs = [...new Set([...Object.values(c.figures).flatMap((f) => f?.refs ?? []), ...tested.flatMap(([, f]) => f.refs), ...c.engine.refs, ...c.engineering.flatMap((q) => q.refs), ...c.history.flatMap((q) => q.refs)])];
  const interiorPhotos = c.photos.filter((p) => p.view === "Interior");
  const lab = getLab(c.slug);
  const eng = engineeringOf(c.slug);
  const meta = lab ? labMeta(lab) : undefined;
  const manifest = lab ? renderManifest(c.slug) : undefined;
  const photoTab = (v: string) => (v === "Interior" ? "interior" : v === "Engine" ? "engine" : v === "Detail" ? "details" : "exterior");
  const renders = renderPhotos(c.slug, c.name);
  // A car without a freely licensed photograph leads with its studio render, labelled as such.
  const lead = leadPhoto(c) ?? renders.find((r) => r.tab === "cinematic");
  const galleryItems: GalleryItem[] = [...renders, ...c.photos.map((p) => ({ ...p, tab: photoTab(p.view) }))];
  const sections = [["overview", "Overview"], ["specifications", "Specifications"], ["anatomy", "Anatomy"], ["engineering", "Exploded & engine"], ["gallery", "Gallery"], ["history", "History"], ["sources", "Sources"]];

  return (
    <article>
      {/* ── Hero ── */}
      <header className="relative isolate overflow-hidden bg-graphite text-white">
        {lead ? (
          <div className="absolute inset-0 -z-10">
            <Image src={lead.src} alt={`${c.name}: ${lead.caption}`} fill priority sizes="100vw" placeholder="blur" blurDataURL={lead.blur} className="object-cover animate-[hero-zoom_14s_var(--ease-precise)_both] motion-reduce:animate-none" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(29,28,26,0.35)_0%,rgba(29,28,26,0)_30%,rgba(29,28,26,0.12)_55%,rgba(29,28,26,0.9)_100%)]" />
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
            <p className="max-w-xl text-[15px] leading-relaxed text-white/80">{c.production ? <>Production: {c.production}</> : "Production dates not yet confirmed."}</p>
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
            <a href="#anatomy" className="rounded-full bg-graphite px-4 py-1.5 text-[12px] text-white hover:bg-signal">{lab ? "Explore in 3D ↓" : "Anatomy ↓"}</a>
          </span>
        </div>
      </div>

      {/* ── Key figures ── */}
      <section aria-label="Key figures" className="bg-graphite text-white">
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
          <div className="mt-8"><ClaimLegend tone="dark" /></div>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-5 md:px-8">
        {/* ── Overview ── */}
        <Block id="overview" eyebrow="Overview" title="The car">
          <div className="grid gap-12 lg:grid-cols-[1fr_380px]">
            <div>
              {c.research && <p className="mb-5 max-w-3xl border-l-2 border-signal pl-4 text-[13px] leading-relaxed text-steel">The background text on this page describes the wider {c.article.title} family, because no separate encyclopedia article exists for this derivative. All figures and specifications shown for the {c.name} come from the cited manufacturer sources.</p>}
              {c.summary.split("\n\n").map((p, i) => <p key={i} className={`max-w-3xl leading-relaxed ${i === 0 ? "text-[19px] text-graphite" : "mt-4 text-[15px] text-steel"}`}>{p}</p>)}
              <p className="mt-4 text-[11px] text-steel">Excerpt from <a className="underline" href={`${c.article.url}?oldid=${c.article.revid}`} target="_blank" rel="noreferrer">“{c.article.title}”</a> on Wikipedia, CC BY-SA 4.0.</p>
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

        <Block id="specifications" eyebrow="Specifications" title="Technical data">
          {lab && <LabSpecs lab={lab} />}
          <FigTable c={c} keys={["displacementCc", "lengthMm", "widthMm", "heightMm", "wheelbaseMm"]} />
        </Block>

        {/* ── Performance ── */}
        <Block id="performance" eyebrow="Performance" title="What it does">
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

        {/* ── Engineering ── */}
        <Block id="powertrain" eyebrow="Powertrain" title="How it is driven">
          <div className="grid gap-px overflow-hidden border border-platinum bg-platinum md:grid-cols-2 lg:grid-cols-3">
            {[["Engine", c.engine.text], ["Configuration", c.engine.config], ["Induction", c.engine.aspiration ?? (c.engine.electric ? "Not applicable (electric)" : undefined)], ["Fuel / energy", fuelOf(c)], ["Electric drive", c.engine.motorText], ["Battery", c.engine.batteryText], ["Transmission", c.transmission], ["Drivetrain", c.drivetrain], ["Layout", c.layout]].filter(([, v]) => v !== undefined || true).map(([k, v]) => (
              <div key={k} className="bg-white p-5">
                <p className="eyebrow">{k}</p>
                <p className="mt-2 text-[15px] leading-snug">{v || <span className="text-[13px] italic text-titanium">Not yet confirmed</span>}</p>
              </div>
            ))}
          </div>
          {c.engineering.length > 0 && <Quotes title="Engineering notes from the source" quotes={c.engineering} />}
        </Block>
        {/* ── 2. Vehicle anatomy (3D) ── */}
        <Block id="anatomy" eyebrow="Vehicle anatomy" title={lab ? "The car, in three dimensions" : "Anatomy"}>
          {meta ? (
            <>
              <p className="mb-6 max-w-3xl text-[15px] leading-relaxed text-steel">A model built specifically for the {c.name}: {lab!.architecture.charAt(0).toLowerCase() + lab!.architecture.slice(1)}. Every part is labelled <em>documented</em>, <em>approximate</em> or <em>conceptual</em> so you can see how much of it is known.</p>
              <LabViewer lab={meta} />
            </>
          ) : (
            <div className="grid gap-6 border border-platinum bg-white p-6 md:grid-cols-[1fr_auto] md:items-center">
              <div>
                <p className="eyebrow">In development</p>
                <p className="mt-2 max-w-2xl text-[15px] leading-relaxed">A vehicle-specific 3D anatomy for the {c.name} has not been built yet. Six flagship cars have one so far.</p>
                <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-steel">Meanwhile, the generic laboratory draws a representative car from this model&apos;s documented configuration (engine layout, position, driven wheels). It is not this car&apos;s geometry and says so on every part.</p>
              </div>
              <Link href={`/cars/${c.slug}/anatomy`} className="justify-self-start rounded-full border border-graphite px-4 py-2 text-[13px] hover:bg-graphite hover:text-white">Open the generic laboratory →</Link>
            </div>
          )}
        </Block>

        {/* ── 3. Exploded view and interactive engineering ── */}
        {lab && meta && (
          <Block id="engineering" eyebrow="Exploded view and engineering" title={lab.powertrain === "electric" ? "Inside the electric powertrain" : "Inside the engine"}>
            <div className="mb-8 grid gap-8 md:grid-cols-2">
              {lab.engineStory.map((t) => (
                <div key={t.title} className="border-t border-graphite pt-4">
                  <h3 className="text-[17px] font-semibold tracking-tight">{t.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-steel">{t.body}</p>
                </div>
              ))}
            </div>
            <LabViewer lab={meta} initialTab="engine" />
            <ul className="mt-8 grid gap-x-10 gap-y-3 text-[13px] md:grid-cols-2">
              {lab.facts.map((f) => (
                <li key={f.label} className="grid grid-cols-[110px_1fr] gap-3 border-b border-platinum pb-3">
                  <span className="text-steel">{f.label}</span>
                  <span>{f.value} <SourceTags ids={f.source} lab={lab} confidence={f.confidence} /></span>
                </li>
              ))}
            </ul>
            {eng && (
              <details className="mt-10 border-t border-graphite pt-4">
                <summary className="cursor-pointer text-[15px] font-semibold tracking-tight">Engineering record: {Object.keys(eng.fields).length} facts with verbatim manufacturer quotes</summary>
                <div className="mt-5"><ResearchTable eng={eng} /></div>
              </details>
            )}
          </Block>
        )}
        {!lab && (
          <section id="engineering" className="scroll-mt-28 border-t border-platinum py-10">
            <p className="text-[13px] text-steel">Exploded view and engine exploration: available once this car&apos;s 3D anatomy is built (see above).</p>
          </section>
        )}

        {/* ── 4. Gallery ── */}
        <Block id="gallery" eyebrow="Gallery" title="Views">
          <TabbedGallery items={galleryItems} name={c.name} empty={{
            exterior: "No freely licensed exterior photograph or render is filed for this car yet.",
            interior: manifest ? manifest.interior : "No freely licensed interior photograph is filed for this car yet. Nothing is shown rather than an invented image.",
            engine: lab ? "Engine renders are being produced." : "No engine photograph is filed for this car yet.",
            details: "No detail images yet.",
            cinematic: "No cinematic images yet.",
          }} />
          <p className="mt-4 max-w-3xl text-[11px] leading-relaxed text-steel">
            {galleryItems.some((i) => i.kind === "render") && <>Images marked as renders are Anatomotive&apos;s own Blender renders of the conceptual model above, not photographs and not manufacturer images ({manifest?.present ?? 0} of {manifest?.planned ?? 24} planned views made; <a className="underline" href={manifestUrl(c.slug)}>image manifest</a>). </>}
            {c.photos.length > 0 && <>Photographs are freely licensed images from Wikimedia Commons, credited to their authors.</>}
          </p>
        </Block>

        {/* ── 5. History and additional information ── */}
        <Block id="history" eyebrow="History" title="Background">
          {c.history.length > 0 ? <Quotes quotes={c.history} /> : <p className="max-w-2xl text-[14px] text-steel">No sourced historical notes for this car yet.</p>}
        </Block>
        {/* ── Interior ── */}
        <Block id="interior" eyebrow="Interior" title="Inside">
          {c.interior.length > 0 ? <Quotes quotes={c.interior} /> : <p className="max-w-2xl text-[14px] text-steel">Interior, infotainment and driver-assistance details for this car have not been confirmed from our sources yet, so nothing is shown rather than a guess.</p>}
          {interiorPhotos.length > 0 && <div className="mt-6 max-w-3xl"><Gallery photos={interiorPhotos} name={c.name} /></div>}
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
              {lab && (
                <div className="mb-8">
                  <p className="eyebrow">Specification and 3D-model sources</p>
                  <ol className="mt-3 list-decimal space-y-1 pl-5 text-steel">{lab.sources.map((s) => <li key={s.id}><a className="hover:text-signal" href={s.url} target="_blank" rel="noreferrer">{s.publisher}: {s.title}</a> <span className="text-[11px] text-titanium">({s.type}, accessed {s.accessed})</span></li>)}</ol>
                </div>
              )}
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


type Lab = NonNullable<ReturnType<typeof getLab>>;

function SourceTags({ ids, lab, confidence }: { ids: string[]; lab: Lab; confidence: "high" | "medium" | "low" }) {
  return (
    <span className="ml-1 inline-flex flex-wrap items-center gap-1 align-middle">
      {ids.map((id) => {
        const s = lab.sources.find((x) => x.id === id);
        return s ? <a key={id} href={s.url} target="_blank" rel="noreferrer" title={`${s.publisher}: ${s.title}`} className="num rounded-sm border border-platinum px-1 text-[10px] text-steel hover:border-signal hover:text-signal">{s.publisher}</a> : null;
      })}
      <span title="Confidence in this value" className={`num text-[10px] ${confidence === "high" ? "text-steel" : confidence === "medium" ? "text-signal" : "text-amber"}`}>{confidence}</span>
    </span>
  );
}

function LabSpecs({ lab }: { lab: Lab }) {
  return (
    <div className="mb-12">
      <p className="eyebrow mb-3">Researched specification sheet</p>
      <dl className="grid border-t border-platinum md:grid-cols-2 md:gap-x-12">
        {Object.entries(lab.specs).map(([k, sp]) => (
          <div key={k} className="grid grid-cols-[150px_1fr] items-baseline gap-3 border-b border-platinum py-3">
            <dt className="text-[14px] text-steel">{sp.label}</dt>
            <dd className="text-[14px]">
              {sp.source.length ? sp.value : <span className="italic text-titanium">{sp.value}</span>}
              {sp.source.length > 0 && <SourceTags ids={sp.source} lab={lab} confidence={sp.confidence} />}
              {sp.note && <span className="mt-0.5 block text-[11px] text-steel">{sp.note}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 max-w-3xl text-[12px] leading-relaxed text-steel">Each value links to the source it was taken from (accessed {lab.sources[0]?.accessed}). Confidence is <em>high</em> when a manufacturer or two independent sources agree, <em>medium</em> for a single secondary source, <em>low</em> when unpublished. The table below is the collection&apos;s own figure record, quoted from its sources; small differences between the two are shown rather than hidden.</p>
    </div>
  );
}
