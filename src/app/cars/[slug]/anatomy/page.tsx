import { notFound } from "next/navigation";
import Link from "next/link";
import { collection } from "@/lib/collection";
import { curatedAnatomy } from "@/lib/anatomy/curated";
import Studio from "@/components/anatomy/studio";

// Anatomy laboratory for a curated car. Every architectural choice is taken from the car's cited data
// when it exists; otherwise the generic layout is used and the part says so (see lib/anatomy/curated.ts).
export const instant = false;
export function generateStaticParams() { return collection().cars.map((c) => ({ slug: c.slug })); }

export async function generateMetadata({ params }: PageProps<"/cars/[slug]/anatomy">) {
  const { slug } = await params;
  const c = collection().bySlug.get(slug);
  return { title: c ? `${c.name}: anatomy laboratory` : "Anatomy" };
}

export default async function CarAnatomyPage({ params }: PageProps<"/cars/[slug]/anatomy">) {
  const { slug } = await params;
  const c = collection().bySlug.get(slug);
  if (!c) notFound();
  const { model, notes, accuracy } = curatedAnatomy(c);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b border-platinum bg-white px-4 py-2 text-[12px]">
        <Link href={`/cars/${c.slug}`} className="text-steel hover:text-graphite">← {c.name}</Link>
        <span className="text-titanium">/</span>
        <span>Anatomy laboratory</span>
        <span className="ml-auto rounded-full border border-[#cfe0ff] bg-ice px-2 py-0.5 text-[11px] text-signal-deep">Representative illustration · {accuracy.short}</span>
      </div>
      <Studio model={model} notes={notes} />
    </>
  );
}
