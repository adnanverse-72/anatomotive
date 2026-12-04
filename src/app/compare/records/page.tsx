import Link from "next/link";
import type { Metadata } from "next";
import { db, primary } from "@/lib/data";
import { PageHead, Unknown, years } from "@/components/ui";
import { Spec } from "@/components/units";
import { powertrainLabel } from "@/components/vehicle-list";
import { accuracyOf } from "@/lib/anatomy/accuracy";
import { SPEC_LABEL } from "@/lib/units";
import type { SpecKey, Vehicle } from "@/lib/types";

// Data-dependent page (URL params); rendered on request from the in-memory store.
export const instant = false;

export const metadata: Metadata = { title: "Engineering battle" };
const KEYS: SpecKey[] = ["powerKw", "massKg", "topSpeedKmh", "displacementCc", "lengthMm", "widthMm", "heightMm", "wheelbaseMm", "rangeKm", "totalProduced"];

export default async function Compare({ searchParams }: PageProps<"/compare">) {
  const sp = await searchParams;
  const { vehicleBySlug, vehicles } = db();
  const a = vehicleBySlug.get(String(sp.a ?? "")), b = vehicleBySlug.get(String(sp.b ?? ""));
  const qa = String(sp.qa ?? ""), qb = String(sp.qb ?? "");
  const find = (q: string) => (q.length > 1 ? vehicles.filter((v) => v.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8) : []);
  const pw = (v?: Vehicle) => { const p = primary(v?.specs.powerKw), m = primary(v?.specs.massKg); return p && m ? (p / 0.7457) / (m / 1000) : undefined; };
  const pick = (side: "a" | "b", v: Vehicle) => `/compare/records?${new URLSearchParams({ ...(a && side !== "a" ? { a: a.slug } : {}), ...(b && side !== "b" ? { b: b.slug } : {}), [side]: v.slug })}`;
  return (
    <>
      <PageHead eyebrow="Engineering battle" title={<>Two machines, <em>one table.</em></>} lede="Only sourced figures are compared. Where one side has no value, the comparison says so instead of inventing an advantage." />
      <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          {(["a", "b"] as const).map((side) => {
            const v = side === "a" ? a : b, q = side === "a" ? qa : qb;
            return (
              <div key={side} className="rounded-sm border border-platinum bg-white p-5">
                <p className="eyebrow">Vehicle {side.toUpperCase()}</p>
                {v ? <h2 className="display mt-2 text-4xl"><Link href={`/vehicles/${v.slug}`} className="hover:text-signal">{v.name}</Link></h2> : <p className="mt-2 text-steel">Choose a vehicle</p>}
                <form action="/compare/records" className="mt-4 flex gap-2">
                  {a && side !== "a" && <input type="hidden" name="a" value={a.slug} />}{b && side !== "b" && <input type="hidden" name="b" value={b.slug} />}
                  {v && <input type="hidden" name={side} value={v.slug} />}
                  <input name={`q${side}`} defaultValue={q} placeholder="Search by name" aria-label={`Search vehicle ${side.toUpperCase()}`} className="flex-1 rounded-md border border-platinum bg-porcelain px-3 py-1.5 text-[13px]" />
                  <button className="rounded-full border border-platinum px-4 text-[13px]">Find</button>
                </form>
                <ul className="mt-2 text-[13px]">{find(q).map((x) => <li key={x.slug}><Link href={pick(side, x)} className="block py-1 hover:text-signal">{x.name} <span className="text-steel">{years(x.productionStart, x.productionEnd)}</span></Link></li>)}</ul>
              </div>
            );
          })}
        </div>
        {a && b && (
          <table className="mt-10 w-full border-t border-platinum text-[14px]">
            <tbody>
              <Row k="Marque" a={a.brand?.name} b={b.brand?.name} />
              <Row k="Production" a={years(a.productionStart, a.productionEnd)} b={years(b.productionStart, b.productionEnd)} />
              <Row k="Powertrain architecture" a={powertrainLabel(a)} b={powertrainLabel(b)} />
              <Row k="Engine(s)" a={a.engines.map((e) => e.name).join(", ")} b={b.engines.map((e) => e.name).join(", ")} />
              <Row k="Anatomy level" a={accuracyOf(a).short} b={accuracyOf(b).short} />
              {KEYS.map((k) => {
                const va = primary(a.specs[k]), vb = primary(b.specs[k]);
                const max = Math.max(va ?? 0, vb ?? 0);
                return (
                  <tr key={k} className="border-b border-platinum">
                    <th scope="row" className="w-48 py-3 text-left font-normal text-steel">{SPEC_LABEL[k]}</th>
                    {[va, vb].map((v, i) => (
                      <td key={i} className="py-3 pr-6">
                        {v == null ? <Unknown /> : <div><Spec k={k} v={v} /><div className="mt-1 h-1 bg-platinum"><div className="h-1 bg-graphite" style={{ width: `${(v / max) * 100}%` }} /></div></div>}
                      </td>
                    ))}
                  </tr>
                );
              })}
              <Row k="Power-to-weight (computed)" a={pw(a) ? `${pw(a)!.toFixed(0)} hp/t` : undefined} b={pw(b) ? `${pw(b)!.toFixed(0)} hp/t` : undefined} />
              <Row k="Sourced spec fields" a={String(Object.keys(a.specs).length)} b={String(Object.keys(b.specs).length)} />
            </tbody>
          </table>
        )}
        {a && b && <p className="mt-4 text-[12px] text-steel">Bars are scaled to the larger of the two values. A longer bar is not necessarily better. Engineering philosophy, construction materials and transmission technology are not yet sourced, so they are not compared.</p>}
      </section>
    </>
  );
}
function Row({ k, a, b }: { k: string; a?: string; b?: string }) {
  return <tr className="border-b border-platinum"><th scope="row" className="w-48 py-3 text-left font-normal text-steel">{k}</th><td className="py-3 pr-6">{a || <Unknown />}</td><td className="py-3">{b || <Unknown />}</td></tr>;
}
