import Link from "next/link";

const COLS: [string, [string, string][]][] = [
  ["Explore", [["/cars", "The Collection"], ["/compare", "Compare cars"], ["/stories", "Stories"], ["/garage", "Your garage"]]],
  ["Encyclopedia", [["/vehicles", "All vehicles"], ["/manufacturers", "Manufacturers"], ["/engines", "Engine library"], ["/timeline", "Timeline"], ["/collections", "Collections"]]],
  ["About", [["/methodology", "Methodology"], ["/progress", "Build progress"], ["/coverage", "Coverage & data quality"], ["/credits", "Photo credits & licences"], ["/compare/records", "Compare encyclopedia records"]]],
];

export function SiteFooter() {
  return (
    <footer className="bg-[#1d1c1a] text-white">
      <div className="mx-auto grid max-w-[1440px] gap-12 px-5 py-16 md:px-8 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <p className="display text-[34px] leading-none">Anatomotive</p>
          <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-white/60">An independent automobile encyclopedia and engineering laboratory. Figures are shown with their sources and marked as manufacturer claims or independent measurements. Unknown values stay marked as unknown.</p>
        </div>
        {COLS.map(([h, links]) => (
          <nav key={h} aria-label={h}>
            <p className="eyebrow !text-white/45">{h}</p>
            <ul className="mt-4 space-y-2 text-[14px]">{links.map(([href, l]) => <li key={href}><Link href={href} className="text-white/80 hover:text-white">{l}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-[1440px] px-5 py-5 text-[11px] leading-relaxed text-white/45 md:px-8">
          Sources: Wikidata (CC0), Wikipedia (CC BY-SA 4.0; excerpts are attributed on each page), US EPA fueleconomy.gov (public domain). Photographs: Wikimedia Commons, each under the licence credited beside it. Marque names are trademarks of their owners and are used here only to identify the vehicles; the wordmarks are Anatomotive typography, not logos. Anatomy models and renders are Anatomotive&apos;s own conceptual reconstructions, built from published data; they are not manufacturer CAD or photographs, and every part is labelled with how much of it is documented.
        </p>
      </div>
    </footer>
  );
}
