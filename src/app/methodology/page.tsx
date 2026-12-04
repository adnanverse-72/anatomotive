import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { ACCURACY } from "@/lib/anatomy/accuracy";

export const metadata: Metadata = { title: "Methodology" };
export default function Methodology() {
  return (
    <>
      <PageHead eyebrow="Methodology" title={<>How a fact gets <em>in.</em></>} />
      <article className="mx-auto max-w-3xl space-y-8 px-5 py-12 text-[15px] leading-relaxed md:px-8">
        <section><h2 className="display text-3xl">Ingestion pipeline</h2><p className="mt-3 text-steel">The pipeline (<code>scripts/ingest</code>) discovers every Wikidata item classed as an automobile model that has a manufacturer or brand. It then fetches the relevant statements together with each statement&apos;s own reference (reference URL and “stated in”). Values are normalised to metric base units and checked against plausibility ranges. When sources disagree beyond a tolerance, the field is marked as a conflict and every value is shown. Company records that differ only by legal suffix (“Ferrari” and “Ferrari S.p.A.”) are merged and the merge is logged. Raw responses are cached, so an interrupted run resumes where it stopped. Requests identify the bot, are throttled and back off on rate limits.</p></section>
        <section><h2 className="display text-3xl">What “sourced” means here</h2><p className="mt-3 text-steel">Every value links to the record it came from. Wikidata is a secondary reference database. It does not say whether a figure was claimed by the manufacturer or independently tested, so we label such values “claim type not stated”. Mass values don&apos;t state their basis (kerb, dry or gross), and we say so wherever we use them. We do not fill gaps with estimates. Computed values (power-to-weight, swept volume, kinetic energy) are always labelled as computed and show their inputs.</p></section>
        <section><h2 className="display text-3xl">Anatomy accuracy levels</h2><ul className="mt-3 space-y-3 text-steel">{Object.values(ACCURACY).map((a) => <li key={a.title}><strong className="text-graphite">{a.title}.</strong> {a.body}</li>)}</ul></section>
        <section><h2 className="display text-3xl">Simulations</h2><p className="mt-3 text-steel">Engine motion uses exact slider-crank kinematics from a single crank angle. Each cylinder reaches top dead centre exactly at its firing point, and automated tests check this for eight engine layouts. Valve timing, firing orders, bank angles and the airflow visualisation are representative, and each is labelled as such. None of them is a validated engineering model.</p></section>
        <section><h2 className="display text-3xl">Imagery</h2><p className="mt-3 text-steel">This build shows no photographs and no AI-generated car images. We hold no licensed photography, no image-generation model is connected, and we won&apos;t display a generic car labelled as a specific model. Dimensional schematics are drawn to sourced dimensions only.</p></section>
      </article>
    </>
  );
}
