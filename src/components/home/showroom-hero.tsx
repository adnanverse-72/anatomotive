"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

export interface Slide { slug: string; name: string; marque: string; src: string; blur: string; credit: string; creditUrl: string; licence: string }

/** Full-screen photographic hero: slow crossfade between featured cars. One still frame under reduced motion. */
export function ShowroomHero({ slides, stats }: { slides: Slide[]; stats: { cars: number; marques: number; records: number } }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), 7000);
    return () => clearInterval(t);
  }, [paused, slides.length]);
  const s = slides[i];
  return (
    <section aria-label="Featured cars" className="relative isolate h-[100svh] min-h-[620px] overflow-hidden bg-[#0b0b0c] text-white">
      {slides.map((x, n) => (
        <div key={x.slug} aria-hidden={n !== i} className={`absolute inset-0 -z-10 transition-opacity duration-[1600ms] ease-[var(--ease-precise)] ${n === i ? "opacity-100" : "opacity-0"}`}>
          <Image src={x.src} alt={n === i ? x.name : ""} fill priority={n === 0} sizes="100vw" placeholder="blur" blurDataURL={x.blur}
            className={`object-cover ${n === i ? "animate-[hero-zoom_9s_linear_both] motion-reduce:animate-none" : ""}`} />
        </div>
      ))}
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(11,11,12,0.78)_0%,rgba(11,11,12,0.35)_45%,rgba(11,11,12,0)_70%),linear-gradient(0deg,rgba(11,11,12,0.85)_0%,rgba(11,11,12,0)_40%)]" />
      <div className="mx-auto flex h-full max-w-[1440px] flex-col justify-end px-5 pb-12 md:px-8 md:pb-16">
        <p className="eyebrow !text-white/60 animate-[rise_1s_var(--ease-precise)_both] motion-reduce:animate-none">Anatomotive · automobile encyclopedia &amp; engineering laboratory</p>
        <h1 className="display mt-5 max-w-4xl text-[clamp(3.2rem,8.5vw,8rem)] leading-[0.9] animate-[rise_1.2s_var(--ease-precise)_0.1s_both] motion-reduce:animate-none">The automobile,<br /><em>from bodywork to bearing.</em></h1>
        <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-white/75 animate-[rise_1.2s_var(--ease-precise)_0.25s_both] motion-reduce:animate-none">
          {stats.cars} hand-researched cars from {stats.marques} marques, inside an encyclopedia of {stats.records.toLocaleString()} models. Every figure is cited. Every car can be taken apart.
        </p>
        <div className="mt-8 flex flex-wrap gap-3 animate-[rise_1.2s_var(--ease-precise)_0.4s_both] motion-reduce:animate-none">
          <Link href="/cars" className="rounded-full bg-white px-6 py-3 text-[14px] text-graphite hover:bg-white/90">Explore the collection</Link>
          <Link href={`/cars/${s.slug}/anatomy`} className="rounded-full border border-white/35 px-6 py-3 text-[14px] hover:bg-white/10">Open the anatomy lab</Link>
        </div>
        <div className="mt-12 flex flex-wrap items-end justify-between gap-4 border-t border-white/15 pt-4 text-[12px]">
          <Link href={`/cars/${s.slug}`} className="group">
            <span className="eyebrow !text-white/50">Now showing</span>
            <span className="mt-1 block text-[15px] group-hover:underline">{s.name} →</span>
          </Link>
          <div className="flex items-center gap-2" role="group" aria-label="Choose featured car">
            {slides.map((x, n) => (
              <button key={x.slug} onClick={() => setI(n)} aria-label={`Show ${x.name}`} aria-current={n === i}
                className={`h-[3px] w-8 transition-colors ${n === i ? "bg-white" : "bg-white/25 hover:bg-white/50"}`} />
            ))}
            <button onClick={() => setPaused(!paused)} className="ml-2 rounded-full border border-white/25 px-2.5 py-0.5 text-[11px] text-white/80 hover:bg-white/10" aria-pressed={paused}>{paused ? "Play" : "Pause"}</button>
          </div>
          <p className="w-full text-right text-[10px] text-white/45 md:w-auto">Photo: <a href={s.creditUrl} className="underline decoration-white/20" target="_blank" rel="noreferrer">{s.credit}</a> · {s.licence} · Wikimedia Commons</p>
        </div>
      </div>
    </section>
  );
}
