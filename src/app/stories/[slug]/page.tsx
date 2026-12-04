import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { STORIES } from "@/lib/stories";
import { collection, leadPhoto } from "@/lib/collection";
import { MiniCard } from "@/components/cars/card";
import { Credit } from "@/components/cars/gallery";

export const instant = false;
export function generateStaticParams() { return STORIES.map((s) => ({ slug: s.slug })); }
export async function generateMetadata({ params }: PageProps<"/stories/[slug]">) {
  const { slug } = await params;
  const s = STORIES.find((x) => x.slug === slug);
  return s ? { title: s.title, description: s.dek } : {};
}

export default async function StoryPage({ params }: PageProps<"/stories/[slug]">) {
  const { slug } = await params;
  const s = STORIES.find((x) => x.slug === slug);
  if (!s) notFound();
  const related = collection().cars.filter(s.related);
  const heroCar = related.find((c) => c.photos.length);
  const p = heroCar ? leadPhoto(heroCar) : undefined;
  return (
    <article>
      <header className="relative isolate bg-[#1d1c1a] text-white">
        {p && <div className="absolute inset-0 -z-10"><Image src={p.src} alt={heroCar!.name} fill priority sizes="100vw" className="object-cover opacity-55" placeholder="blur" blurDataURL={p.blur} /><div className="absolute inset-0 bg-[linear-gradient(0deg,#1d1c1a_0%,rgba(29,28,26,0.2)_60%)]" /></div>}
        <div className="mx-auto max-w-[920px] px-5 pb-14 pt-36 md:px-8">
          <p className="eyebrow !text-white/60"><Link href="/stories" className="hover:text-white">Stories</Link> · {s.kicker} · {s.minutes} min read</p>
          <h1 className="display mt-4 text-[clamp(2.6rem,6vw,5rem)] leading-[0.98]">{s.title}</h1>
          <p className="mt-5 text-[18px] leading-relaxed text-white/80">{s.dek}</p>
          {p && <p className="mt-8 text-[11px] text-white/45">Pictured: {heroCar!.name}. <Credit p={p} /></p>}
        </div>
      </header>
      <div className="mx-auto max-w-[720px] px-5 py-14 md:px-8">
        {s.body.map((b, i) => (
          <div key={i} className="mt-8 first:mt-0">
            {b.h && <h2 className="display text-[28px]">{b.h}</h2>}
            <p className={`mt-3 leading-[1.75] ${i === 0 ? "text-[19px]" : "text-[16px] text-[#2a2a2c]"}`}>{b.p}</p>
          </div>
        ))}
        <p className="mt-12 border-t border-platinum pt-4 text-[12px] text-steel">Anatomotive editorial. This explainer describes general engineering principles and makes no claims about specific vehicles.</p>
      </div>
      {related.length > 0 && (
        <section className="border-t border-platinum bg-white">
          <div className="mx-auto max-w-[1440px] px-5 py-14 md:px-8">
            <p className="eyebrow">See it in the collection · look for “{s.anatomyFocus}” in each anatomy laboratory</p>
            <ul className="mt-6 grid grid-cols-2 gap-5 md:grid-cols-4">{related.slice(0, 8).map((c) => <li key={c.slug}><MiniCard c={c} /></li>)}</ul>
          </div>
        </section>
      )}
    </article>
  );
}
