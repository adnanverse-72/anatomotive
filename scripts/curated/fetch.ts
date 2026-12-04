// Stage 1 of the curated pipeline: fetch each article's wikitext, lead extract and image list
// from the English Wikipedia API (cached under data/raw), then image licences from Commons.
import { writeFileSync, mkdirSync } from "node:fs";
import { politeFetch } from "../ingest/http";
import { COLLECTION } from "./list";

const API = "https://en.wikipedia.org/w/api.php";
const CAPI = "https://commons.wikimedia.org/w/api.php";

async function wp(params: Record<string, string>, host = API) {
  const qs = new URLSearchParams({ format: "json", formatversion: "2", ...params });
  return JSON.parse(await politeFetch(`${host}?${qs}`, { minIntervalMs: 1200 }));
}

async function main() {
  mkdirSync("data/raw/curated", { recursive: true });
  const only = process.argv[2];
  for (const e of COLLECTION) {
    if (only && e.slug !== only) continue;
    const page = (await wp({
      action: "query", redirects: "1", titles: e.article,
      prop: "revisions|pageimages|extracts|images|info|pageprops",
      rvprop: "content|ids|timestamp", rvslots: "main", piprop: "original|name",
      exintro: "1", explaintext: "1", imlimit: "60", inprop: "url",
    })).query.pages[0];
    if (page.missing) { console.log("MISSING", e.slug, e.article); continue; }
    const files: string[] = (page.images ?? []).map((i: { title: string }) => i.title)
      .filter((t: string) => /\.(jpe?g|png|webp)$/i.test(t));
    const info: Record<string, unknown> = {};
    for (let i = 0; i < files.length; i += 40) {
      const r = await wp({
        action: "query", titles: files.slice(i, i + 40).join("|"), prop: "imageinfo",
        iiprop: "url|size|extmetadata|mime", iiurlwidth: "1800",
        iiextmetadatafilter: "LicenseShortName|License|Artist|Credit|ImageDescription|UsageTerms|AttributionRequired|Restrictions|DateTimeOriginal|ObjectName",
      }, CAPI);
      for (const p of r.query.pages) info[p.title] = p.imageinfo?.[0] ?? null;
    }
    writeFileSync(`data/raw/curated/${e.slug}.json`, JSON.stringify({
      entry: e, title: page.title, pageid: page.pageid, url: page.fullurl,
      revid: page.revisions?.[0]?.revid, revTimestamp: page.revisions?.[0]?.timestamp,
      wikidata: page.pageprops?.wikibase_item, extract: page.extract,
      leadImage: page.pageimage ? "File:" + page.pageimage : undefined,
      wikitext: page.revisions?.[0]?.slots?.main?.content, images: info,
    }, null, 1));
    console.log("ok", e.slug, page.title, files.length, "images");
  }
}
main();
