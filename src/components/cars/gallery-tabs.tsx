"use client";
import Image from "next/image";
import { useState } from "react";
import type { Photo } from "@/lib/collection-types";
import type { RenderView } from "@/lib/engineering";
import { Gallery } from "./gallery";

type Tab = "exterior" | "interior" | "engine" | "details" | "renders";
const TABS: [Tab, string][] = [["exterior", "Exterior"], ["interior", "Interior"], ["engine", "Engine"], ["details", "Details"], ["renders", "Engineering renders"]];
const tabOf = (p: Photo): Tab => (p.view === "Interior" ? "interior" : p.view === "Engine" ? "engine" : p.view === "Detail" ? "details" : "exterior");

export function GalleryTabs({ photos, renders, name }: { photos: Photo[]; renders: RenderView[]; name: string }) {
  const count = (t: Tab) => (t === "renders" ? renders.length : photos.filter((p) => tabOf(p) === t).length);
  const first = TABS.find(([t]) => count(t) > 0)?.[0] ?? "exterior";
  const [tab, setTab] = useState<Tab>(first);
  const [big, setBig] = useState<number | null>(null);
  const shown = photos.filter((p) => tabOf(p) === tab);
  return (
    <div>
      <div role="tablist" aria-label="Gallery" className="mb-6 flex flex-wrap gap-1.5">
        {TABS.map(([t, l]) => (
          <button key={t} role="tab" type="button" aria-selected={tab === t} disabled={!count(t)} onClick={() => { setTab(t); setBig(null); }}
            className={`rounded-full border px-3.5 py-1.5 text-[13px] ${tab === t ? "border-graphite bg-graphite text-white" : "border-platinum-2 text-graphite hover:border-graphite"} disabled:cursor-not-allowed disabled:border-platinum disabled:text-titanium`}>
            {l} <span className="num ml-1 text-[11px] opacity-60">{count(t)}</span>
          </button>
        ))}
      </div>
      {tab === "renders" ? (
        <div>
          {big !== null && (
            <figure className="mb-4">
              <Image src={renders[big].src} alt={`${name}: ${renders[big].caption} (Anatomotive engineering visualisation)`} width={1440} height={900} className="w-full bg-porcelain" />
              <figcaption className="mt-2 text-[12px] text-steel">{renders[big].caption}. Original Anatomotive Blender render of an engineering visualisation, not a photograph of the car.</figcaption>
            </figure>
          )}
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {renders.map((r, i) => (
              <li key={r.src}>
                <button type="button" onClick={() => setBig(i)} className={`block w-full text-left ${big === i ? "ring-2 ring-signal" : ""}`}>
                  <Image src={r.src} alt={`${name}: ${r.caption} (engineering visualisation)`} width={480} height={300} className="aspect-[16/10] w-full bg-porcelain object-cover" />
                  <span className="mt-1.5 block text-[12px] text-steel">{r.caption}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-4 max-w-3xl text-[12px] text-steel">These renders are Anatomotive originals made in Blender from the same sourced model as the exploded view. The proportions follow published dimensions, but the body is simplified massing, not the production design. They are not photographs.</p>
        </div>
      ) : shown.length ? (
        <>
          <Gallery photos={shown} name={name} />
          <p className="mt-3 text-[11px] text-steel">Freely licensed photographs from Wikimedia Commons, credited to their authors. They are not Anatomotive originals and not manufacturer press images.</p>
        </>
      ) : (
        <p className="text-[14px] text-steel">No freely licensed {tab} photograph of this exact model has been found yet.</p>
      )}
    </div>
  );
}
