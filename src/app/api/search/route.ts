import { db } from "@/lib/data";
import { applyFilter, parseQuery } from "@/lib/query";

// JSON search API: /api/search?q=... returns the parsed interpretation and the first 50 matches.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const { vehicles, manufacturers, variantsBySlug } = db();
  const parsed = parseQuery(q, manufacturers, vehicles);
  const results = applyFilter(vehicles, parsed.filter, variantsBySlug);
  return Response.json({
    query: q, understood: parsed.understood, unsupported: parsed.unsupported, total: results.length,
    results: results.slice(0, 50).map((v) => ({ slug: v.slug, name: v.name, brand: v.brand?.name, start: v.productionStart, end: v.productionEnd })),
  });
}
