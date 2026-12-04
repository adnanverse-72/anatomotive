"use client";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { Photo } from "@/lib/collection-types";

export function Credit({ p, className = "" }: { p: Photo; className?: string }) {
  if (p.kind === "render") return <span className={className}>Anatomotive render of a conceptual 3D model · not a photograph · <a href={p.filePage} className="underline decoration-current/30 hover:decoration-current">provenance</a></span>;
  return (
    <span className={className}>
      Photo: <a href={p.filePage} target="_blank" rel="noreferrer" className="underline decoration-current/30 hover:decoration-current">{p.author}</a>
      {" · "}{p.licenceUrl ? <a href={p.licenceUrl} target="_blank" rel="noreferrer" className="underline decoration-current/30 hover:decoration-current">{p.licence}</a> : p.licence}
      {" · Wikimedia Commons"}
    </span>
  );
}

/** Interactive gallery: editorial grid, full-screen viewer with keyboard navigation and credits. */
export function Gallery({ photos, name }: { photos: Photo[]; name: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => setOpen(null), []);
  useEffect(() => {
    if (open == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") setOpen((i) => (i! + 1) % photos.length);
      if (e.key === "ArrowLeft") setOpen((i) => (i! - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, photos.length, close]);
  if (!photos.length) return null;
  const p = open != null ? photos[open] : null;
  return (
    <>
      <ul className="grid auto-rows-[200px] grid-cols-2 gap-2 md:auto-rows-[260px] md:grid-cols-4">
        {photos.map((ph, i) => (
          <li key={ph.src} className={i === 0 ? "col-span-2 row-span-2" : i === 3 && photos.length > 4 ? "md:col-span-2" : ""}>
            <button onClick={() => setOpen(i)} className="group relative block h-full w-full overflow-hidden bg-[#2b2926]" aria-label={`Open photo ${i + 1} of ${photos.length}: ${ph.view}`}>
              <Image src={ph.src} alt={`${name}: ${ph.caption}`} fill sizes={i === 0 ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"} placeholder="blur" blurDataURL={ph.blur}
                className="object-cover transition-transform duration-700 ease-[var(--ease-precise)] group-hover:scale-[1.03] motion-reduce:transition-none" />
              <span className="absolute bottom-2 left-2 rounded-sm bg-black/55 px-2 py-0.5 text-[11px] text-white backdrop-blur-sm">{ph.view}</span>
            </button>
          </li>
        ))}
      </ul>
      {p && (
        <div role="dialog" aria-modal="true" aria-label={`${name} photo viewer`} className="fixed inset-0 z-50 flex flex-col bg-[#1d1c1a]/97 text-white" onClick={close}>
          <div className="flex items-center justify-between px-5 py-3 text-[12px] text-white/70">
            <span className="num">{open! + 1} / {photos.length} · {p.view}</span>
            <button onClick={close} className="rounded-full border border-white/20 px-3 py-1 hover:bg-white/10">Close</button>
          </div>
          <div className="relative flex-1" onClick={(e) => e.stopPropagation()}>
            <Image src={p.src} alt={`${name}: ${p.caption}`} fill sizes="100vw" className="object-contain" placeholder="blur" blurDataURL={p.blur} />
            {photos.length > 1 && <>
              <button aria-label="Previous photo" onClick={() => setOpen((open! - 1 + photos.length) % photos.length)} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-black/40 px-3 py-2 hover:bg-white/10">←</button>
              <button aria-label="Next photo" onClick={() => setOpen((open! + 1) % photos.length)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-black/40 px-3 py-2 hover:bg-white/10">→</button>
            </>}
          </div>
          <div className="px-5 py-4 text-[12px] text-white/70" onClick={(e) => e.stopPropagation()}>
            <p className="text-white/90">{p.caption}</p>
            <p className="mt-1"><Credit p={p} /> · {p.note}</p>
          </div>
        </div>
      )}
    </>
  );
}
