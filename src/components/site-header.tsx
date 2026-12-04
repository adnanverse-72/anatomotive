"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { UnitToggle } from "./units";

// Only sections that exist and work are listed. Planned sections are tracked in docs/STATUS.md.
const NAV = [
  { href: "/manufacturers", label: "Manufacturers" },
  { href: "/vehicles", label: "Vehicles" },
  { href: "/collections", label: "Collections" },
  { href: "/engines", label: "Engine Library" },
  { href: "/timeline", label: "Timeline" },
  { href: "/compare", label: "Compare" },
  { href: "/garage", label: "Garage" },
  { href: "/coverage", label: "Coverage" },
];

export function SiteHeader() {
  const path = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-platinum/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-6 px-5 md:px-8">
        <Link href="/" className="flex items-baseline gap-2" aria-label="Anatomotive home">
          <Mark />
          <span className="text-[15px] font-semibold tracking-[-0.01em]">Anatomotive</span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-5 lg:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`text-[13px] transition-colors ${path.startsWith(n.href) ? "text-graphite" : "text-steel hover:text-graphite"}`}
              aria-current={path.startsWith(n.href) ? "page" : undefined}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <form
          role="search"
          className="ml-auto hidden md:block"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
          }}
        >
          <label className="sr-only" htmlFor="global-search">Search the encyclopedia</label>
          <input
            id="global-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search: “V12 Ferrari 1990–2010”, “over 1000 hp”…"
            className="w-[300px] rounded-full border border-platinum bg-porcelain px-4 py-1.5 text-[13px] placeholder:text-titanium focus:border-signal focus:bg-white focus:outline-none"
          />
        </form>
        <div className="hidden md:block"><UnitToggle /></div>
        <button className="ml-auto text-[13px] lg:hidden md:ml-0" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(!open)}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="border-t border-platinum bg-white px-5 py-4 lg:hidden">
          <form
            role="search"
            className="mb-3 md:hidden"
            onSubmit={(e) => {
              e.preventDefault();
              setOpen(false);
              if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
            }}
          >
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search" className="w-full rounded-full border border-platinum bg-porcelain px-4 py-2 text-sm" />
          </form>
          <ul className="grid grid-cols-2 gap-2">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link onClick={() => setOpen(false)} href={n.href} className="block py-1.5 text-sm">{n.label}</Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 md:hidden"><UnitToggle /></div>
        </nav>
      )}
    </header>
  );
}

function Mark() {
  // Monogram: a crank throw inside a wheel — the site's original mark.
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden className="translate-y-[3px]">
      <circle cx="12" cy="12" r="10.5" fill="none" stroke="#171717" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="2.2" fill="#2563EB" />
      <path d="M12 12 L17.5 6.5" stroke="#171717" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="17.5" cy="6.5" r="1.6" fill="#171717" />
    </svg>
  );
}
