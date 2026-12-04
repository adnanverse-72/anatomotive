"use client";
import { useState } from "react";
import type { Photo } from "@/lib/collection-types";
import { Gallery } from "./gallery";

export type GalleryItem = Photo & { tab: string };
const TABS = [
  ["exterior", "Exterior"], ["interior", "Interior"], ["engine", "Engine"], ["details", "Details"], ["cinematic", "Cinematic"],
] as const;

/** Gallery split into Exterior / Interior / Engine / Details / Cinematic. Empty tabs say why. */
export function TabbedGallery({ items, name, empty }: { items: GalleryItem[]; name: string; empty: Record<string, string> }) {
  const first = TABS.find(([k]) => items.some((i) => i.tab === k))?.[0] ?? "exterior";
  const [tab, setTab] = useState<string>(first);
  const shown = items.filter((i) => i.tab === tab);
  return (
    <div>
      <div role="tablist" aria-label="Gallery" className="mb-5 flex flex-wrap gap-1.5">
        {TABS.map(([k, l]) => {
          const n = items.filter((i) => i.tab === k).length;
          return (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full border px-3.5 py-1.5 text-[13px] ${tab === k ? "border-graphite bg-graphite text-white" : "border-platinum text-steel hover:border-graphite hover:text-graphite"}`}>
              {l} <span className="num ml-1 text-[11px] opacity-60">{n}</span>
            </button>
          );
        })}
      </div>
      {shown.length ? <Gallery key={tab} photos={shown} name={name} /> : <p className="max-w-2xl border-l-2 border-platinum pl-4 text-[14px] leading-relaxed text-steel">{empty[tab] ?? "Nothing filed here yet."}</p>}
    </div>
  );
}
