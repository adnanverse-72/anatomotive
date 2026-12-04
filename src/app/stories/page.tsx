import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { STORIES } from "@/lib/stories";
import { collection, leadPhoto } from "@/lib/collection";

export const metadata: Metadata = { title: "Stories", description: "Engineering explainers from Anatomotive." };

export default function Stories() {
  const { cars } = collection();
  return (
    <>
      <section className="border-b border-platinum bg-white">
        <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-14 md:px-8 md:pt-20">
          <p className="eyebrow">Stories</p>
          <h1 className="display mt-4 text-[clamp(2.8rem,7vw,6rem)] leading-[0.95]">How the machines work.</h1>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-steel">Engineering explainers written for Anatomotive. They describe principles, not specific cars; each links to cars in the collection where you can see the idea in their anatomy.</p>
        </div>
      </section>
      <section className="mx-auto grid max-w-[1440px] gap-10 px-5 py-14 md:grid-cols-2 md:px-8">
        {STORIES.map((s) => {
          const car = cars.find((c) => s.related(c) && c.photos.length);
          const p = car ? leadPhoto(car) : undefined;
          return (
            <Link key={s.slug} href={`/stories/${s.slug}`} className="group block">
              <div className="relative aspect-[16/9] overflow-hidden bg-[#2b2926]">
                {p && <Image src={p.src} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" placeholder="blur" blurDataURL={p.blur} className="object-cover opacity-90 transition-transform duration-700 group-hover:scale-[1.03]" />}
              </div>
              <p className="eyebrow mt-4">{s.kicker} · {s.minutes} min read</p>
              <h2 className="display mt-2 text-[clamp(1.8rem,3vw,2.6rem)] leading-tight group-hover:text-signal">{s.title}</h2>
              <p className="mt-2 max-w-xl text-[15px] text-steel">{s.dek}</p>
            </Link>
          );
        })}
      </section>
    </>
  );
}
