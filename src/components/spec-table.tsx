import type { SpecField, SpecKey, Source } from "@/lib/types";
import { SPEC_LABEL } from "@/lib/units";
import { Spec } from "./units";
import { Unknown } from "./ui";

export function SpecGroup({ title, keys, specs, sources }: { title: string; keys: SpecKey[]; specs: Partial<Record<SpecKey, SpecField>>; sources: Record<string, Source> }) {
  return (
    <div>
      <h3 className="eyebrow mb-3">{title}</h3>
      <dl className="border-t border-platinum">
        {keys.map((k) => {
          const f = specs[k];
          return (
            <div key={k} className="grid grid-cols-[130px_1fr] gap-3 border-b border-platinum py-3 text-[14px]">
              <dt className="text-steel">{SPEC_LABEL[k]}</dt>
              <dd>
                {!f ? (
                  <Unknown />
                ) : (
                  <div className="space-y-1.5">
                    {f.conflict && (
                      <p className="text-[11px] text-amber">Sources disagree. All values are shown, none is chosen.</p>
                    )}
                    {f.values.map((v, i) => (
                      <div key={i} className="flex flex-wrap items-baseline gap-x-3">
                        <Spec k={k} v={v.value} className="text-[15px]" />
                        {v.note && <span className="text-[11px] text-steel">{v.note}</span>}
                        <details className="text-[11px] text-steel">
                          <summary className="cursor-pointer select-none text-titanium hover:text-signal">source</summary>
                          <div className="mt-1 space-y-0.5">
                            <a className="block underline" href={sources[v.sourceId]?.url}>{sources[v.sourceId]?.title} ({sources[v.sourceId]?.licence}), retrieved {sources[v.sourceId]?.retrievedAt}</a>
                            {v.citedWork && <span className="block">Wikidata cites: {v.citedWork}</span>}
                            {v.citedUrl && <a className="block break-all underline" href={v.citedUrl}>{v.citedUrl}</a>}
                            {!v.citedWork && !v.citedUrl && <span className="block">No upstream reference recorded on the statement.</span>}
                            <span className="block">Claim type: not stated by source (manufacturer-claimed vs. tested unknown)</span>
                          </div>
                        </details>
                      </div>
                    ))}
                  </div>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
