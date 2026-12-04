import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/data";
import { PageHead } from "@/components/ui";
import type { VehicleCategory } from "@/lib/types";

export const metadata: Metadata = { title: "Collections" };
const C: [VehicleCategory, string, string][] = [
  ["hypercar", "Hypercar Collection", "Vehicles a source classifies as hypercars."],
  ["supercar", "Supercars", "Classified as supercars."],
  ["classic", "Classic Automobiles", "Derived: documented production start before 1975."],
  ["concept", "Concept Cars", "Concept vehicles and design studies."],
  ["prototype", "Prototypes", "Pre-production and experimental vehicles."],
  ["racing", "Motorsport", "Race cars, rally cars, sports prototypes."],
  ["electric", "Electric", "Classified as electric vehicles."],
  ["luxury", "Luxury", "Luxury and executive classes."],
  ["sports", "Sports cars", "Sports cars, roadsters, GTs."],
  ["suv", "SUVs & off-roaders", "Sport utility and off-road vehicles."],
  ["economy", "City & economy", "City cars, superminis, kei cars."],
  ["commercial", "Commercial", "Vans, trucks and pickups."],
];
export default function Collections() {
  const { vehicles } = db();
  return (
    <>
      <PageHead eyebrow="Virtual museum · collections" title={<>Galleries of the <em>extraordinary.</em></>} lede="Collections are built from each record's documented classification. A vehicle appears in a gallery only when a source classifies it that way, so the counts reflect our coverage rather than history." />
      <section className="mx-auto max-w-[1440px] px-5 py-12 md:px-8">
        <ol className="border-t border-platinum">
          {C.map(([k, t, d], i) => {
            const vs = vehicles.filter((v) => v.categories.includes(k));
            const sample = [...vs].sort((a, b) => Object.keys(b.specs).length - Object.keys(a.specs).length).slice(0, 5);
            return (
              <li key={k} className="grid gap-4 border-b border-platinum py-8 md:grid-cols-[60px_1fr_1fr_120px]">
                <span className="num text-steel">{String(i + 1).padStart(2, "0")}</span>
                <div><Link href={`/vehicles?cat=${k}`} className="display text-4xl hover:text-signal">{t}</Link><p className="mt-2 text-[13px] text-steel">{d}</p></div>
                <ul className="text-[13px]">{sample.map((v) => <li key={v.slug}><Link className="hover:text-signal" href={`/vehicles/${v.slug}`}>{v.name}</Link></li>)}</ul>
                <Link href={`/vehicles?cat=${k}`} className="num self-start text-right text-3xl hover:text-signal">{vs.length.toLocaleString()}</Link>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
