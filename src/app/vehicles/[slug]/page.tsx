import { collection } from "@/lib/collection";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, primary } from "@/lib/data";
import { Badge, Unknown, years } from "@/components/ui";
import { SpecGroup } from "@/components/spec-table";
import { ProportionSchematic } from "@/components/proportion";
import { SaveButton } from "@/components/garage";
import { powertrainLabel } from "@/components/vehicle-list";
import { accuracyOf } from "@/lib/anatomy/accuracy";
import type { EntityRef, SpecKey } from "@/lib/types";

// Data-dependent page (URL params); rendered on request from the in-memory store.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/vehicles/[slug]">) {
  const v = db().vehicleBySlug.get((await params).slug);
  return { title: v ? v.name : "Vehicle" };
}

const GROUPS: [string, SpecKey[]][] = [
  ["Dimensions", ["lengthMm", "widthMm", "heightMm", "wheelbaseMm"]],
  ["Mass & performance", ["massKg", "powerKw", "topSpeedKmh", "rangeKm"]],
  ["Powertrain & production", ["displacementCc", "totalProduced"]],
];

// Fields from the specification brief that no ingested source supplies yet. Listed openly.
const NOT_YET = [
  "Engine code", "Bore × stroke (vehicle-level)", "Compression ratio", "Torque", "Max. rpm", "Aspiration", "Transmission & gear ratios",
  "Drivetrain", "0–100 km/h", "0–200 km/h", "Quarter mile", "Braking distance", "Drag coefficient", "Downforce", "Lap records",
  "Ground clearance", "Dry weight / weight distribution", "Chassis construction", "Suspension", "Brakes", "Tyres", "Launch price", "Interior & safety systems",
];

export default async function VehiclePage({ params }: PageProps<"/vehicles/[slug]">) {
  const { slug } = await params;
  const { vehicleBySlug, vehicleByQid, sources, engines, variantsBySlug } = db();
  const v = vehicleBySlug.get(slug);
  if (!v) notFound();
  const curated = collection().cars.find((c) => c.article.wikidata === v.qid);
  const family = v.family ? vehicleByQid.get(v.family.id) : undefined;
  const siblings = family ? family.generations.filter((g) => g.id !== v.qid) : [];
  const engineObjs = v.engines.map((e) => engines.find((x) => x.id === e.id)).filter(Boolean);
  const acc = accuracyOf(v);
  const variants = (variantsBySlug.get(v.slug) ?? []).sort((a, b) => a.year - b.year || a.trim.localeCompare(b.trim));
  const notYet = NOT_YET.filter((f) => !(variants.length && ["Aspiration", "Transmission & gear ratios", "Drivetrain"].includes(f)));
  const mass = primary(v.specs.massKg), power = primary(v.specs.powerKw);

  const ref = (r: EntityRef) => (r.slug ? <Link key={r.id} href={`/vehicles/${r.slug}`} className="link-underline">{r.name}</Link> : <span key={r.id}>{r.name}</span>);
  const list = (rs: EntityRef[]) => (rs.length ? rs.map((r, i) => <span key={r.id}>{i > 0 && ", "}{ref(r)}</span>) : <Unknown />);

  return (
    <>
      <section className="border-b border-platinum bg-white">
        <div className="mx-auto max-w-[1440px] px-5 pb-12 pt-14 md:px-8 md:pt-20">
          <p className="eyebrow">
            {v.brand ? <Link className="link-underline" href={`/manufacturers/${v.brand.slug}`}>{v.brand.name}</Link> : "Unknown marque"}
            {family && <> / <Link className="link-underline" href={`/vehicles/${family.slug}`}>{family.name}</Link></>}
          </p>
          <h1 className="display mt-5 text-[clamp(3rem,8vw,7.5rem)]">{v.name}</h1>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-[13px]">
            <span className="num text-steel">{years(v.productionStart, v.productionEnd) ?? "Production years not sourced"}</span>
            {v.classes.map((c) => <Badge key={c.id}>{c.name}</Badge>)}
          </div>
          {v.description && <p className="mt-5 max-w-2xl text-[15px] text-steel first-letter:uppercase">{v.description}.</p>}
          {curated && (
            <Link href={`/cars/${curated.slug}`} className="mt-6 flex max-w-2xl items-center justify-between gap-4 border border-graphite bg-graphite px-5 py-3 text-[13px] text-white hover:bg-signal">
              <span>This car has a researched profile in the Collection, with photographs and cited figures.</span><span className="shrink-0">Open profile →</span>
            </Link>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={`/vehicles/${v.slug}/anatomy`} className="inline-flex items-center gap-2 rounded-full bg-graphite px-5 py-2.5 text-[13px] text-white transition-colors hover:bg-signal">
              Enter the anatomy laboratory →
            </Link>
            <Link href={`/compare/records?a=${v.slug}`} className="rounded-full border border-platinum bg-white px-4 py-2 text-[13px] hover:border-graphite">Compare</Link>
            <SaveButton item={{ slug: v.slug, name: v.name, brand: v.brand?.name }} />
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1440px] gap-12 px-5 py-12 md:px-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-12">
          <div className="grid gap-px overflow-hidden rounded-sm border border-platinum bg-platinum sm:grid-cols-4">
            {[
              ["Powertrain", powertrainLabel(v)],
              ["Power", power ? `${Math.round(power / 0.7457)} hp` : "—"],
              ["Power-to-weight", power && mass ? `${Math.round((power / 0.7457) / (mass / 1000))} hp/t` : "—"],
              ["Anatomy level", acc.short],
            ].map(([k, val]) => (
              <div key={k} className="bg-white p-4">
                <p className="eyebrow">{k}</p>
                <p className="mt-2 text-[18px] tracking-[-0.01em]">{val}</p>
              </div>
            ))}
          </div>
          {power && mass && <p className="-mt-9 text-[11px] text-steel">Power-to-weight is computed from the sourced power and mass shown below. The mass basis (kerb, dry or gross) is not stated by the source.</p>}

          <ProportionSchematic length={primary(v.specs.lengthMm)} width={primary(v.specs.widthMm)} height={primary(v.specs.heightMm)} wheelbase={primary(v.specs.wheelbaseMm)} />

          <div className="grid gap-10 md:grid-cols-2">
            {GROUPS.map(([t, keys]) => <SpecGroup key={t} title={t} keys={keys} specs={v.specs} sources={sources} />)}
            <div>
              <h3 className="eyebrow mb-3">Engine(s)</h3>
              <ul className="border-t border-platinum text-[14px]">
                {engineObjs.length === 0 && <li className="border-b border-platinum py-3"><Unknown /></li>}
                {engineObjs.map((e) => (
                  <li key={e!.id} className="border-b border-platinum py-3">
                    {e!.isGenericClass ? (
                      <span>{e!.name} <span className="text-[11px] text-steel">(generic type, not a specific engine)</span></span>
                    ) : (
                      <Link href={`/engines/${e!.slug}`} className="link-underline">{e!.name}</Link>
                    )}
                    <span className="ml-2 text-[12px] text-steel">
                      {[e!.cylinders && `${e!.cylinders} cyl`, e!.configuration?.name].filter(Boolean).join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {variants.length > 0 && (
            <div>
              <h3 className="eyebrow mb-1">Model years &amp; variants · US market</h3>
              <p className="mb-3 text-[12px] text-steel">From U.S. EPA / DOE fueleconomy.gov records (public domain). Matched to this model by name and documented production years. Aspiration “naturally aspirated” is inferred when EPA lists no turbo- or supercharger.</p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-t border-platinum text-[13px]">
                  <thead><tr className="text-left">{["Year", "EPA model", "Engine", "Aspiration", "Transmission", "Drive", "Fuel", ""].map((h) => <th key={h} className="eyebrow border-b border-platinum py-2 pr-3 font-normal">{h}</th>)}</tr></thead>
                  <tbody>
                    {variants.map((x) => (
                      <tr key={x.id} className="border-b border-platinum">
                        <td className="num py-2 pr-3">{x.year}</td>
                        <td className="py-2 pr-3">{x.model}</td>
                        <td className="py-2 pr-3">{x.powertrain === "bev" ? x.evMotor || "Electric" : `${x.cylinders ?? "?"} cyl · ${x.displacementL ?? "?"} L`}{x.powertrain === "hybrid" || x.powertrain === "plug-in-hybrid" ? " · hybrid" : ""}</td>
                        <td className="py-2 pr-3">{x.aspiration ?? "—"}</td>
                        <td className="py-2 pr-3">{x.transmission ?? "—"}</td>
                        <td className="py-2 pr-3">{x.drive ?? "—"}</td>
                        <td className="py-2 pr-3 text-steel">{x.fuel ?? "—"}</td>
                        <td className="py-2"><a href={x.source.apiUrl} className="text-[11px] text-steel underline">EPA record</a></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div>
            <h3 className="eyebrow mb-3">Not yet sourced for this vehicle</h3>
            <p className="max-w-2xl text-[13px] leading-relaxed text-steel">
              {notYet.join(" · ")}. These fields are part of the schema. They stay empty until a permitted source supplies them, and the ingestion pipeline reports them as gaps.
            </p>
          </div>
        </div>

        <aside className="space-y-8">
          <dl className="divide-y divide-platinum border-y border-platinum text-[14px]">
            {([
              ["Manufacturer", v.manufacturer ? v.manufacturer.name : <Unknown />],
              ["Country", v.countries.map((c) => c.name).join(", ") || <Unknown />],
              ["Designer", list(v.designers)],
              ["Assembly", list(v.assembly)],
              ["Predecessor", list(v.predecessors)],
              ["Successor", list(v.successors)],
            ] as [string, React.ReactNode][]).map(([k, val]) => (
              <div key={k} className="grid grid-cols-[110px_1fr] gap-3 py-2.5">
                <dt className="eyebrow pt-0.5">{k}</dt>
                <dd>{val}</dd>
              </div>
            ))}
          </dl>
          {(v.generations.length > 0 || siblings.length > 0) && (
            <div>
              <h3 className="eyebrow mb-3">{v.generations.length ? "Generations & derivatives" : `Other ${family?.name} generations`}</h3>
              <ol className="border-l border-platinum pl-4 text-[14px]">
                {(v.generations.length ? v.generations : siblings).map((g) => (
                  <li key={g.id} className="py-1">{g.slug ? <Link className="link-underline" href={`/vehicles/${g.slug}`}>{g.name}</Link> : g.name}</li>
                ))}
              </ol>
            </div>
          )}
          <div>
            <h3 className="eyebrow mb-3">Sources</h3>
            <ul className="space-y-1.5 text-[12px] text-steel">
              {v.sourceIds.map((s) => <li key={s}><a className="underline" href={sources[s]?.url}>{sources[s]?.title}</a>, {sources[s]?.publisher}, {sources[s]?.licence}, retrieved {sources[s]?.retrievedAt}</li>)}
              {v.wikipedia && <li><a className="underline" href={v.wikipedia}>English Wikipedia article</a> (CC BY-SA, for further reading)</li>}
            </ul>
          </div>
          <div className="rounded-sm border border-platinum bg-white p-4 text-[12px] text-steel">
            <p className="eyebrow mb-2">Imagery</p>
            No photographs or AI images are shown. We have no licensed photography and no image-generation tool is connected yet, and we will not show a generic car labelled as this model.
          </div>
        </aside>
      </section>
    </>
  );
}
