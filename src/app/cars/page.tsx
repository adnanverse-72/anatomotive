import { Suspense } from "react";
import type { Metadata } from "next";
import { collection, leadPhoto } from "@/lib/collection";
import { CATEGORY_LABEL, fuelOf } from "@/lib/collection-types";
import { CarBrowser, type CarLite } from "@/components/cars/browser";

export const metadata: Metadata = { title: "The Collection", description: "Individually researched supercars, hypercars, grand tourers and performance cars, with cited figures and credited photography." };

export default function CarsPage() {
  const { cars } = collection();
  const lite: CarLite[] = cars.map((c) => {
    const p = leadPhoto(c);
    return {
      slug: c.slug, name: c.name, marque: c.marque, category: c.category, categoryLabel: CATEGORY_LABEL[c.category], status: c.status, startYear: c.startYear,
      config: c.engine.config ?? (c.engine.electric ? "Electric motors" : undefined), fuel: fuelOf(c), drivetrain: c.drivetrain,
      powerKw: c.figures.powerKw?.value, topSpeedKmh: c.figures.topSpeedKmh?.value, zeroTo100s: c.figures.zeroTo100s?.value, massKg: c.figures.massKg?.value,
      photo: p ? { src: p.src, blur: p.blur } : undefined,
    };
  });
  const marques = new Set(cars.map((c) => c.marque)).size;
  return (
    <>
      <section className="border-b border-platinum bg-white">
        <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-14 md:px-8 md:pt-20">
          <p className="eyebrow">The Collection</p>
          <h1 className="display mt-4 max-w-5xl text-[clamp(2.8rem,7vw,6rem)] leading-[0.95]">{cars.length} cars, researched one by one.</h1>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-steel">From {marques} manufacturers. Every figure quotes the line it came from and says whether it is a manufacturer claim or an independent measurement. Photographs are freely licensed and credited.</p>
        </div>
      </section>
      <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-8">
        <Suspense fallback={<p className="text-steel">Loading the collection…</p>}>
          <CarBrowser cars={lite} />
        </Suspense>
      </section>
    </>
  );
}
