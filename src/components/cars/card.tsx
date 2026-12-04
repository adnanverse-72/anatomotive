import Image from "next/image";
import Link from "next/link";
import { CATEGORY_LABEL, type Car } from "@/lib/collection-types";

const lead = (c: Car) => c.photos.find((p) => p.lead) ?? c.photos[0];

export function MiniCard({ c }: { c: Car }) {
  const p = lead(c);
  return (
    <Link href={`/cars/${c.slug}`} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#2b2926]">
        {p ? <Image src={p.src} alt={c.name} fill sizes="(min-width: 768px) 25vw, 50vw" placeholder="blur" blurDataURL={p.blur} className="object-cover transition-transform duration-700 ease-[var(--ease-precise)] group-hover:scale-[1.04]" /> : <span className="absolute inset-0 grid place-items-center text-[12px] text-white/40">No licensed photo yet</span>}
      </div>
      <p className="mt-2 text-[15px] group-hover:text-signal">{c.name}</p>
      <p className="text-[12px] text-steel">{CATEGORY_LABEL[c.category]} · {c.status}</p>
    </Link>
  );
}
