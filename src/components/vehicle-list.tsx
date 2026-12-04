import Link from "next/link";
import type { Vehicle } from "@/lib/types";
import { Badge, years } from "./ui";
import { Spec } from "./units";
import { powerOf } from "@/lib/query";

const PT: Record<string, string> = { ice: "Combustion", hybrid: "Hybrid", "plug-in-hybrid": "Plug-in hybrid", bev: "Electric", "fuel-cell": "Fuel cell", steam: "Steam", unknown: "—" };

export function powertrainLabel(v: Vehicle) {
  const p = v.powertrain;
  if (p.cylinders && p.layout !== "unknown" && p.layout !== "electric")
    return `${p.layout === "inline" ? "Inline" : p.layout === "flat" ? "Flat" : p.layout === "rotary" ? "Rotary" : p.layout.toUpperCase()}-${p.cylinders}`;
  if (p.layout === "rotary") return "Rotary";
  return PT[p.kind];
}

export function VehicleTable({ vehicles }: { vehicles: Vehicle[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-t border-platinum text-[14px]">
        <thead>
          <tr className="text-left">
            {["Model", "Marque", "Production", "Powertrain", "Power", "Sourced specs"].map((h, i) => (
              <th key={h} scope="col" className={`eyebrow border-b border-platinum py-3 font-normal ${i > 3 ? "text-right" : ""}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {vehicles.map((v) => {
            const p = powerOf(v);
            return (
              <tr key={v.slug} className="group border-b border-platinum transition-colors hover:bg-white">
                <td className="py-3 pr-4">
                  <Link href={`/vehicles/${v.slug}`} className="tracking-[-0.01em] group-hover:text-signal">{v.name}</Link>
                  <span className="ml-2 inline-flex gap-1 align-middle">
                    {v.categories.filter((c) => c !== "other").slice(0, 3).map((c) => <Badge key={c}>{c}</Badge>)}
                  </span>
                </td>
                <td className="py-3 pr-4 text-steel">{v.brand ? <Link className="hover:text-graphite" href={`/manufacturers/${v.brand.slug}`}>{v.brand.name}</Link> : "—"}</td>
                <td className="py-3 pr-4 num text-[13px] text-steel">{years(v.productionStart, v.productionEnd) ?? "—"}</td>
                <td className="py-3 pr-4 text-[13px]">{powertrainLabel(v)}</td>
                <td className="py-3 pr-4 text-right text-[13px]">{p ? <Spec k="powerKw" v={p} /> : <span className="text-titanium">—</span>}</td>
                <td className="py-3 text-right num text-[13px] text-steel">{Object.keys(v.specs).length}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
