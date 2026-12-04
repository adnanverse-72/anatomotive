"use client";
import Link from "next/link";
import { useState } from "react";
import { useGarage } from "@/components/garage";

export default function GaragePage() {
  const { garages, create, rename, remove, move, toggle } = useGarage();
  const [name, setName] = useState("");
  const total = garages.reduce((n, g) => n + g.items.length, 0);
  return (
    <>
      <section className="border-b border-platinum bg-white">
        <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-14 md:px-8 md:pt-20">
          <p className="eyebrow">Virtual garage · {total} saved</p>
          <h1 className="display mt-4 text-[clamp(2.8rem,7vw,6rem)]">Your <em>collection.</em></h1>
          <p className="mt-4 max-w-xl text-[15px] text-steel">Save vehicles from any vehicle page, then organise them into garages. Everything is stored in this browser only. Accounts and syncing come later.</p>
          <form className="mt-6 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { create(name.trim()); setName(""); } }}>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New garage name, e.g. Le Mans winners" aria-label="New garage name" className="w-80 rounded-md border border-platinum bg-porcelain px-3 py-2 text-[13px]" />
            <button className="rounded-full bg-graphite px-5 text-[13px] text-white">Create garage</button>
          </form>
        </div>
      </section>
      <section className="mx-auto grid max-w-[1440px] gap-8 px-5 py-10 md:grid-cols-2 md:px-8 xl:grid-cols-3">
        {garages.map((g) => (
          <div key={g.id} className="rounded-sm border border-platinum bg-white p-5">
            <div className="flex items-center gap-2">
              <input value={g.name} onChange={(e) => rename(g.id, e.target.value)} aria-label="Garage name" className="flex-1 bg-transparent text-[18px] tracking-[-0.01em] focus:outline-none" />
              {g.id !== "favourites" && <button onClick={() => remove(g.id)} className="text-[11px] text-steel underline">Delete (moves cars to Favourites)</button>}
            </div>
            <ul className="mt-3 border-t border-platinum">
              {g.items.length === 0 && <li className="py-3 text-[13px] text-steel">Empty. Use “Save to garage” on any vehicle page.</li>}
              {g.items.map((i) => (
                <li key={i.slug} className="flex items-center gap-2 border-b border-platinum py-2 text-[14px]">
                  <Link href={`/vehicles/${i.slug}`} className="hover:text-signal">{i.name}</Link>
                  <span className="text-[11px] text-steel">{i.brand}</span>
                  <select aria-label={`Move ${i.name}`} value={g.id} onChange={(e) => move(i.slug, g.id, e.target.value)} className="ml-auto rounded border border-platinum bg-porcelain px-1 text-[11px]">
                    {garages.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                  <button onClick={() => toggle(i)} className="text-[11px] text-steel underline">Remove</button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </>
  );
}
