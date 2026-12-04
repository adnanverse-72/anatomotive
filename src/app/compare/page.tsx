import type { Metadata } from "next";
import Link from "next/link";
import { collection, leadPhoto } from "@/lib/collection";
import { fuelOf } from "@/lib/collection-types";
import { CompareView, type CompareCar } from "@/components/cars/compare-view";

export const instant = false;
export const metadata: Metadata = { title: "Compare cars", description: "Compare up to four cars from the collection, figure by figure, with sources." };

export default async function ComparePage({ searchParams }: PageProps<"/compare">) {
  const sp = await searchParams;
  const { cars, bySlug } = collection();
  const slugs = String(sp.cars ?? "").split(",").filter(Boolean).slice(0, 4);
  const picked: CompareCar[] = slugs.map((s) => bySlug.get(s)).filter((c) => !!c).map((c) => {
    const p = leadPhoto(c);
    return {
      slug: c.slug, name: c.name, marque: c.marque, photo: p ? { src: p.src, blur: p.blur } : undefined, figures: c.figures,
      engine: c.engine.text ?? (c.engine.electric ? "Electric motors" : ""), config: c.engine.config, aspiration: c.engine.aspiration, fuel: fuelOf(c),
      hybrid: [c.engine.motorText, c.engine.batteryText].filter(Boolean).join(" · "), transmission: c.transmission, drivetrain: c.drivetrain,
      status: c.status, production: c.production,
    };
  });
  return (
    <>
      <section className="border-b border-platinum bg-white">
        <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-14 md:px-8 md:pt-20">
          <p className="eyebrow">Compare</p>
          <h1 className="display mt-4 text-[clamp(2.8rem,7vw,6rem)] leading-[0.95]">Up to four, side by side.</h1>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-steel">Figures are compared only where a source confirms them. Units stay consistent; switch between metric and imperial in the header. Looking for an encyclopedia record instead? <Link href="/compare/records" className="underline">Compare any of the encyclopedia&apos;s records</Link>.</p>
        </div>
      </section>
      <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-8">
        <CompareView cars={picked} all={cars.map((c) => ({ slug: c.slug, name: c.name, marque: c.marque }))} />
      </section>
    </>
  );
}
