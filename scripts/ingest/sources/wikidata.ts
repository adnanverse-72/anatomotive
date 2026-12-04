// Wikidata adapter (CC0 structured data). Every statement keeps its Wikidata item URL and,
// where Wikidata records one, its own reference URL / "stated in" source.
import { politeFetch } from "../http";

const ENDPOINT = "https://query.wikidata.org/sparql";

export type Binding = Record<string, { type: string; value: string; datatype?: string }>;

export async function sparql(query: string): Promise<Binding[]> {
  const text = await politeFetch(ENDPOINT, {
    method: "POST",
    headers: {
      Accept: "application/sparql-results+json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ query }).toString(),
    minIntervalMs: 2500,
  });
  return JSON.parse(text).results.bindings as Binding[];
}

export const qid = (uri: string) => uri.replace("http://www.wikidata.org/entity/", "");

/** Root classes discovered: automobile model, car model series, concept car, racing automobile. */
export const ROOT_CLASSES = ["Q3231690", "Q59773381", "Q850270", "Q673687"];

/** All items that are (subclasses of) a root vehicle class with a manufacturer or brand.
 *  One query per root class keeps each under the endpoint's time limit. */
export async function listModelItems() {
  const out: { model: string; manufacturer?: string; brand?: string }[] = [];
  for (const root of ROOT_CLASSES) {
    const rows = await sparql(`
      SELECT DISTINCT ?m ?mf ?br WHERE {
        ?m wdt:P31/wdt:P279* wd:${root} .
        { ?m wdt:P176 ?mf } UNION { ?m wdt:P1716 ?br }
      }`);
    for (const r of rows)
      out.push({ model: qid(r.m.value), manufacturer: r.mf ? qid(r.mf.value) : undefined, brand: r.br ? qid(r.br.value) : undefined });
  }
  // The same item can be reached from several roots; keep one row per (model, mfr, brand).
  return out.filter((r, i, a) => a.findIndex((x) => x.model === r.model && x.manufacturer === r.manufacturer && x.brand === r.brand) === i);
}

export interface Statement {
  item: string;
  prop: string;
  value: string; // QID, literal, or time string
  amount?: number;
  unit?: string; // unit QID
  rank: "preferred" | "normal";
  refUrl?: string;
  statedIn?: string;
  qualStart?: string;
  qualEnd?: string;
}

/** Fetch the statements for a batch of items and a set of properties, including references. */
export async function fetchStatements(itemsIn: string[], props: string[]): Promise<Statement[]> {
  const items = itemsIn.filter((i) => /^Q\d+$/.test(i));
  if (!items.length) return [];
  const rows = await sparql(`
    SELECT ?m ?prop ?val ?amount ?unit ?rank ?ref ?stated ?qs ?qe WHERE {
      VALUES ?m { ${items.map((i) => "wd:" + i).join(" ")} }
      VALUES ?prop { ${props.map((p) => "wd:" + p).join(" ")} }
      ?prop wikibase:claim ?claim ; wikibase:statementProperty ?sp ; wikibase:statementValue ?spv .
      ?m ?claim ?st . ?st ?sp ?val ; wikibase:rank ?rank .
      FILTER(?rank != wikibase:DeprecatedRank)
      OPTIONAL { ?st ?spv ?vn . ?vn wikibase:quantityAmount ?amount ; wikibase:quantityUnit ?unit . }
      OPTIONAL { ?st prov:wasDerivedFrom/pr:P854 ?ref . }
      OPTIONAL { ?st prov:wasDerivedFrom/pr:P248 ?stated . }
      OPTIONAL { ?st pq:P580 ?qs . }
      OPTIONAL { ?st pq:P582 ?qe . }
    }`);
  const seen = new Set<string>();
  const out: Statement[] = [];
  for (const r of rows) {
    const s: Statement = {
      item: qid(r.m.value),
      prop: qid(r.prop.value),
      value: r.val.value.startsWith("http://www.wikidata.org/entity/") ? qid(r.val.value) : r.val.value,
      amount: r.amount ? Number(r.amount.value) : undefined,
      unit: r.unit ? qid(r.unit.value) : undefined,
      rank: r.rank.value.endsWith("PreferredRank") ? "preferred" : "normal",
      refUrl: r.ref?.value,
      statedIn: r.stated ? qid(r.stated.value) : undefined,
      qualStart: r.qs?.value,
      qualEnd: r.qe?.value,
    };
    const key = [s.item, s.prop, s.value, s.amount, s.refUrl, s.statedIn].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

/** English labels (and descriptions) for a batch of entities. */
export async function fetchLabels(idsIn: string[]) {
  const ids = idsIn.filter((i) => /^[QP]\d+$/.test(i));
  const rows = await sparql(`
    SELECT ?e ?l ?d WHERE {
      VALUES ?e { ${ids.map((i) => "wd:" + i).join(" ")} }
      # Wikidata now stores many shared labels under the "mul" (default for all languages) code.
      OPTIONAL { ?e rdfs:label ?en . FILTER(LANG(?en) = "en") }
      OPTIONAL { ?e rdfs:label ?mul . FILTER(LANG(?mul) = "mul") }
      BIND(COALESCE(?en, ?mul) AS ?l)
      OPTIONAL { ?e schema:description ?d . FILTER(LANG(?d) = "en") }
    }`);
  const out: Record<string, { label?: string; description?: string }> = {};
  for (const r of rows) {
    const id = qid(r.e.value);
    out[id] = { label: r.l?.value ?? out[id]?.label, description: r.d?.value ?? out[id]?.description };
  }
  return out;
}

/** English Wikipedia article titles (for attribution links and lead summaries). */
export async function fetchEnwiki(idsIn: string[]) {
  const ids = idsIn.filter((i) => /^Q\d+$/.test(i));
  const rows = await sparql(`
    SELECT ?e ?article WHERE {
      VALUES ?e { ${ids.map((i) => "wd:" + i).join(" ")} }
      ?article schema:about ?e ; schema:isPartOf <https://en.wikipedia.org/> .
    }`);
  const out: Record<string, string> = {};
  for (const r of rows) out[qid(r.e.value)] = r.article.value;
  return out;
}

export function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}
