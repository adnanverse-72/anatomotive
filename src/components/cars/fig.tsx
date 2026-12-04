"use client";
import { useUnits } from "@/components/units";
import { formatFig, CLAIM_LABEL } from "@/lib/figure-format";
import type { Figure, FigureKey } from "@/lib/collection-types";

/** A sourced figure. The provenance (exact source line, citations, claim type) opens in place. */
export function Fig({ k, fig, size = "md", tone = "light" }: { k: FigureKey; fig?: Figure; size?: "md" | "xl"; tone?: "light" | "dark" }) {
  const { sys } = useUnits();
  if (!fig) return <span className={`text-[13px] italic ${tone === "dark" ? "text-white/45" : "text-titanium"}`}>Not yet confirmed</span>;
  const v = formatFig(k, fig.value, sys);
  return (
    <details className="group relative inline-block align-baseline">
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden" title="Show source">
        <span className={`num ${size === "xl" ? "text-[clamp(1.8rem,3.2vw,2.6rem)] leading-none" : "text-[17px]"}`}>{v.value}</span>
        <span className={`ml-1 ${size === "xl" ? "text-[14px]" : "text-[12px]"} ${tone === "dark" ? "text-white/60" : "text-steel"}`}>{v.unit}</span>
        <span aria-hidden className={`ml-1.5 inline-block size-1.5 -translate-y-1 rounded-full ${fig.claim === "independently-tested" ? "bg-graphite ring-1 ring-white" : fig.claim === "manufacturer-claimed" ? "bg-signal" : "bg-titanium"}`} />
        <span className="sr-only"> ({CLAIM_LABEL[fig.claim]}; activate for source)</span>
      </summary>
      <div className="absolute left-0 top-full z-30 mt-2 w-[min(88vw,380px)] rounded-md border border-platinum bg-white p-4 text-left text-[12px] leading-relaxed text-graphite shadow-[var(--shadow-lift)]">
        <p className="font-medium">{CLAIM_LABEL[fig.claim]}{v.alt ? <span className="text-steel"> · {v.alt}</span> : null}</p>
        {fig.note && <p className="mt-1 text-steel">{fig.note}</p>}
        <blockquote className="mt-2 border-l-2 border-platinum pl-2 text-steel">“{fig.quote.length > 320 ? fig.quote.slice(0, 320) + "…" : fig.quote}”</blockquote>
        <p className="mt-2 text-steel">{fig.origin === "research" ? "Researched source" : `From the Wikipedia article (${fig.origin})`}{fig.sourceUrl ? <> · <a className="underline" href={fig.sourceUrl} target="_blank" rel="noreferrer">{fig.sourceTitle ?? "source"}</a></> : null}</p>
        {fig.refs.length > 0 && (
          <ul className="mt-1 space-y-0.5">
            {fig.refs.slice(0, 3).map((u) => <li key={u} className="truncate"><a className="underline decoration-platinum hover:text-signal" href={u.startsWith("//") ? "https:" + u : u} target="_blank" rel="noreferrer">{u.replace(/^(https?:)?\/\/(www\.)?/, "")}</a></li>)}
          </ul>
        )}
      </div>
    </details>
  );
}

export function ClaimLegend({ tone = "light" }: { tone?: "light" | "dark" }) {
  const c = tone === "dark" ? "text-white/60" : "text-steel";
  return (
    <p className={`flex flex-wrap gap-x-5 gap-y-1 text-[11px] ${c}`}>
      <span><span className="mr-1.5 inline-block size-1.5 rounded-full bg-signal" />Manufacturer claim</span>
      <span><span className="mr-1.5 inline-block size-1.5 rounded-full bg-graphite ring-1 ring-white" />Independently tested</span>
      <span><span className="mr-1.5 inline-block size-1.5 rounded-full bg-titanium" />Reported (source does not say which)</span>
      <span>Select any figure to see its exact source.</span>
    </p>
  );
}
