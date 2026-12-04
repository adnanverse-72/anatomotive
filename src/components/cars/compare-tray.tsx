"use client";
import Link from "next/link";
import { createContext, useContext, useEffect, useState } from "react";

const KEY = "anatomotive:compare";
const MAX = 4;
type Item = { slug: string; name: string };
const Ctx = createContext<{ items: Item[]; toggle: (i: Item) => void; clear: () => void }>({ items: [], toggle: () => {}, clear: () => {} });

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); if (Array.isArray(v)) queueMicrotask(() => setItems(v.slice(0, MAX))); } catch { /* ignore corrupt storage */ }
  }, []);
  const save = (v: Item[]) => { setItems(v); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage unavailable */ } };
  const toggle = (i: Item) => save(items.some((x) => x.slug === i.slug) ? items.filter((x) => x.slug !== i.slug) : [...items, i].slice(-MAX));
  return <Ctx.Provider value={{ items, toggle, clear: () => save([]) }}>{children}<Tray /></Ctx.Provider>;
}

export const useCompare = () => useContext(Ctx);

export function CompareButton({ slug, name, tone = "light" }: { slug: string; name: string; tone?: "light" | "dark" }) {
  const { items, toggle } = useCompare();
  const on = items.some((x) => x.slug === slug);
  return (
    <button onClick={() => toggle({ slug, name })} aria-pressed={on}
      className={`rounded-full border px-3 py-1.5 text-[12px] transition-colors ${on ? "border-graphite bg-graphite text-white" : tone === "dark" ? "border-white/30 text-white hover:bg-white/10" : "border-platinum hover:border-graphite"}`}>
      {on ? "✓ In comparison" : "+ Compare"}
    </button>
  );
}

function Tray() {
  const { items, toggle, clear } = useCompare();
  if (!items.length) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-platinum bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-5 py-3 md:px-8">
        <span className="eyebrow">Compare ({items.length}/{MAX})</span>
        {items.map((i) => (
          <span key={i.slug} className="flex items-center gap-1 rounded-full border border-platinum bg-porcelain py-1 pl-3 pr-1 text-[12px]">
            {i.name}
            <button onClick={() => toggle(i)} aria-label={`Remove ${i.name}`} className="rounded-full px-1.5 text-steel hover:bg-platinum hover:text-graphite">×</button>
          </span>
        ))}
        <button onClick={clear} className="text-[12px] text-steel hover:text-graphite">Clear</button>
        <Link href={`/compare?cars=${items.map((i) => i.slug).join(",")}`} aria-disabled={items.length < 2}
          className={`ml-auto rounded-full px-4 py-1.5 text-[12px] ${items.length < 2 ? "pointer-events-none bg-platinum text-steel" : "bg-graphite text-white hover:bg-signal"}`}>
          {items.length < 2 ? "Add one more to compare" : "Compare now →"}
        </Link>
      </div>
    </div>
  );
}
