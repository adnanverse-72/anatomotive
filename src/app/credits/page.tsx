import type { Metadata } from "next";
import Link from "next/link";
import { collection } from "@/lib/collection";
import { Credit } from "@/components/cars/gallery";

export const metadata: Metadata = { title: "Photo credits & licences" };

export default function Credits() {
  const { cars } = collection();
  const n = cars.reduce((a, c) => a + c.photos.length, 0);
  return (
    <>
      <section className="border-b border-platinum bg-white">
        <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-14 md:px-8 md:pt-20">
          <p className="eyebrow">Credits</p>
          <h1 className="display mt-4 text-[clamp(2.8rem,7vw,6rem)] leading-[0.95]">Photo credits &amp; licences.</h1>
          <div className="mt-5 max-w-3xl space-y-3 text-[15px] leading-relaxed text-steel">
            <p>All {n} photographs on Anatomotive come from Wikimedia Commons, under Creative Commons or public-domain terms that allow reuse with attribution. They were taken by the photographers credited below, not by Anatomotive, and they are not manufacturer press images. We resized them and converted them to WebP; nothing else was changed.</p>
            <p>A photo is only used when its own title or description names the model, so a car is never illustrated by a different car. Cars without a matching, freely licensed photo show no photo. The anatomy illustrations are Anatomotive&apos;s own generated models.</p>
            <p>No image-generation tool was available to this project, so no original photographic renders exist yet.</p>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-8">
        <ul className="divide-y divide-platinum border-y border-platinum">
          {cars.filter((c) => c.photos.length).map((c) => (
            <li key={c.slug} className="grid gap-2 py-4 md:grid-cols-[260px_1fr]">
              <Link href={`/cars/${c.slug}`} className="text-[15px] hover:text-signal">{c.name}</Link>
              <ul className="space-y-1 text-[12px] text-steel">{c.photos.map((p) => <li key={p.src}><span className="text-graphite">{p.view}.</span> <Credit p={p} /></li>)}</ul>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
