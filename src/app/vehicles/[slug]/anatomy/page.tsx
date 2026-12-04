import { notFound } from "next/navigation";
import Link from "next/link";
import { db, primary } from "@/lib/data";
import { buildAnatomy } from "@/lib/anatomy/build";
import { accuracyOf } from "@/lib/anatomy/accuracy";
import Studio from "@/components/anatomy/studio";

// Data-dependent page (URL params); rendered on request from the in-memory store.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/vehicles/[slug]/anatomy">) {
  const v = db().vehicleBySlug.get((await params).slug);
  return { title: v ? `${v.name}: anatomy laboratory` : "Anatomy" };
}

export default async function AnatomyPage({ params }: PageProps<"/vehicles/[slug]/anatomy">) {
  const { slug } = await params;
  const { vehicleBySlug, engines } = db();
  const v = vehicleBySlug.get(slug);
  if (!v) notFound();
  const eng = v.engines.map((e) => engines.find((x) => x.id === e.id)).find((e) => e && !e.isGenericClass);
  const model = buildAnatomy({
    lengthMm: primary(v.specs.lengthMm), widthMm: primary(v.specs.widthMm), heightMm: primary(v.specs.heightMm), wheelbaseMm: primary(v.specs.wheelbaseMm),
    kind: v.powertrain.kind, layout: v.powertrain.layout, cylinders: v.powertrain.cylinders,
    boreMm: primary(eng?.boreMm), strokeMm: primary(eng?.strokeMm),
  });
  const acc = accuracyOf(v);
  return (
    <>
      <div className="flex items-center gap-3 border-b border-platinum bg-white px-4 py-2 text-[12px]">
        <Link href={`/vehicles/${v.slug}`} className="text-steel hover:text-graphite">← {v.name}</Link>
        <span className="text-titanium">/</span>
        <span>Anatomy laboratory</span>
        <span className="ml-auto rounded-full border border-[#cfe0ff] bg-ice px-2 py-0.5 text-[11px] text-signal-deep">{acc.title}</span>
      </div>
      <Studio
        model={model}
        notes={{
          name: v.name, accuracy: acc, engineName: eng?.name, cylinders: v.powertrain.cylinders,
          boreMm: primary(eng?.boreMm), strokeMm: primary(eng?.strokeMm), displacementCc: primary(v.specs.displacementCc) ?? primary(eng?.displacementCc),
          powerKw: primary(v.specs.powerKw) ?? primary(eng?.powerKw), massKg: primary(v.specs.massKg), basisNote: v.powertrain.basisNote,
        }}
      />
    </>
  );
}
