"use client";
// Virtual Garage: favourites organised into named garages, stored in this browser (no account yet).
import { createContext, useContext, useEffect, useState } from "react";

export interface GarageItem { slug: string; name: string; brand?: string }
export interface Garage { id: string; name: string; items: GarageItem[] }

const KEY = "anatomotive:garages";
const Ctx = createContext<{
  garages: Garage[];
  toggle: (item: GarageItem, garageId?: string) => void;
  has: (slug: string) => boolean;
  create: (name: string) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  move: (slug: string, from: string, to: string) => void;
}>(null!);

export function GarageProvider({ children }: { children: React.ReactNode }) {
  const [garages, setGarages] = useState<Garage[]>([{ id: "favourites", name: "Favourites", items: [] }]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser-only state after hydration
      if (raw) setGarages(JSON.parse(raw));
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(KEY, JSON.stringify(garages));
  }, [garages, loaded]);

  const api = {
    garages,
    has: (slug: string) => garages.some((g) => g.items.some((i) => i.slug === slug)),
    toggle: (item: GarageItem, garageId = "favourites") =>
      setGarages((gs) => {
        const inAny = gs.some((g) => g.items.some((i) => i.slug === item.slug));
        if (inAny) return gs.map((g) => ({ ...g, items: g.items.filter((i) => i.slug !== item.slug) }));
        return gs.map((g) => (g.id === garageId ? { ...g, items: [...g.items, item] } : g));
      }),
    create: (name: string) => setGarages((gs) => [...gs, { id: `g${Date.now()}`, name, items: [] }]),
    rename: (id: string, name: string) => setGarages((gs) => gs.map((g) => (g.id === id ? { ...g, name } : g))),
    remove: (id: string) =>
      setGarages((gs) => {
        if (id === "favourites") return gs;
        const victim = gs.find((g) => g.id === id);
        return gs
          .filter((g) => g.id !== id)
          .map((g) => (g.id === "favourites" ? { ...g, items: [...g.items, ...(victim?.items ?? []).filter((i) => !g.items.some((x) => x.slug === i.slug))] } : g));
      }),
    move: (slug: string, from: string, to: string) =>
      setGarages((gs) => {
        const item = gs.find((g) => g.id === from)?.items.find((i) => i.slug === slug);
        if (!item || from === to) return gs;
        return gs.map((g) =>
          g.id === from ? { ...g, items: g.items.filter((i) => i.slug !== slug) } : g.id === to ? { ...g, items: [...g.items, item] } : g,
        );
      }),
  };
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export const useGarage = () => useContext(Ctx);

export function SaveButton({ item }: { item: GarageItem }) {
  const { has, toggle } = useGarage();
  const saved = has(item.slug);
  return (
    <button
      onClick={() => toggle(item)}
      aria-pressed={saved}
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[13px] transition-colors ${saved ? "border-graphite bg-graphite text-white" : "border-platinum bg-white hover:border-graphite"}`}
    >
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
        <path d="M2 1h8v10L6 8 2 11z" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.2" />
      </svg>
      {saved ? "In your garage" : "Save to garage"}
    </button>
  );
}
