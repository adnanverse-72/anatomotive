import { FIELD_LABEL, type Engineering } from "@/lib/engineering";

const CONF = { verified: "Verified", reported: "Reported", derived: "Derived" } as const;

export function ResearchTable({ eng }: { eng: Engineering }) {
  const rows = Object.entries(eng.fields);
  return (
    <div>
      <dl className="grid border-t border-platinum md:grid-cols-2 md:gap-x-12">
        {rows.map(([k, f]) => {
          const s = eng.sources[f.source];
          return (
            <div key={k} className="grid grid-cols-[170px_1fr] gap-3 border-b border-platinum py-3">
              <dt className="text-[13px] text-steel">{FIELD_LABEL[k] ?? k}</dt>
              <dd className="text-[14px]">
                <details>
                  <summary className="cursor-pointer list-none">{String(f.value)} <span className={`ml-1 rounded-full px-1.5 py-px align-middle text-[10px] ${f.confidence === "verified" ? "bg-ice text-signal-deep" : "bg-porcelain text-steel"}`}>{CONF[f.confidence]}</span></summary>
                  <blockquote className="mt-1.5 border-l-2 border-platinum pl-2 text-[12px] italic text-steel">“{f.quote}”</blockquote>
                  <p className="mt-1 text-[11px] text-steel">{s ? <a className="underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a> : f.source}{f.note ? ` · ${f.note}` : ""}</p>
                </details>
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-3 text-[12px] text-steel">Open a value for its exact quote and source. Verified means stated by the manufacturer (or a verbatim reprint of its release); reported means a reputable secondary source only.</p>
      {eng.notStated.length > 0 && <p className="mt-2 text-[12px] text-steel">Not published in the sources consulted: {eng.notStated.join(", ")}. These are not filled in.</p>}
      {eng.conflicts?.map((c) => <p key={c} className="mt-2 text-[12px] text-[#7a4b00]">Source conflict: {c}</p>)}
    </div>
  );
}
