// Stage 3: pick freely licensed Wikimedia Commons photographs for each curated car,
// download a web-sized copy, and record full attribution. Only photos whose file name or
// description names the model are used, so a photo is never shown under the wrong car.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import sharp from "sharp";
import { USER_AGENT } from "../ingest/http";
import { COLLECTION } from "./list";

const OK_LICENCE = /^(CC BY(-SA)? [1-4]\.0|CC BY(-SA)? [1-4]\.0 [a-z]{2}|CC0|Public domain|PD|Attribution|CC BY-SA 2\.5|CC BY 2\.5)/i;
const SKIP = /logo|emblem|badge|map|diagram|chart|sketch|drawing|\.svg|graph|blueprint|patent|plan\b/i;
const STOP = new Set(["the", "of", "and", "generation", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "automobile", "car"]);
const strip = (h = "") => h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, " ").trim();
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[\s_\-:.]+/g, "");

function tokens(name: string, marque: string): string[] {
  const words = name.replace(marque, "").replace(/[()]/g, " ").split(/\s+/).filter(Boolean);
  return words.filter((w) => !STOP.has(w.toLowerCase()) && w.length >= 2);
}

function viewOf(s: string): string {
  if (/interior|cockpit|dashboard|cabin|seats?\b|steering|innenraum|inside/i.test(s)) return "Interior";
  if (/engine|motor\b|v12|v8|w16|powertrain|bay/i.test(s)) return "Engine";
  if (/wheel|brake|caliper|rim\b|detail|badge/i.test(s)) return "Detail";
  if (/rear|heck|back|tail/i.test(s)) return "Rear";
  if (/side|profile|seite/i.test(s)) return "Side profile";
  if (/front|vorne/i.test(s)) return "Front";
  return "Exterior";
}

let last = 0;
async function get(url: string): Promise<Buffer> {
  for (let a = 0; a < 10; a++) {
    const wait = last + 2500 - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    const r = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(60_000) }).catch((err) => { console.log("  fetch failed, retrying:", String(err).slice(0, 80)); return null; });
    if (!r) continue;
    if (r.status === 429 || r.status >= 500) { const ra = Math.min(Number(r.headers.get("retry-after")) || 10, 120); console.log(`  ${r.status}: waiting ${ra + 2}s`); await new Promise((res) => setTimeout(res, (ra + 2) * 1000)); continue; }
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return Buffer.from(await r.arrayBuffer());
  }
  throw new Error("gave up " + url);
}

async function main() {
  const media: Record<string, unknown[]> = existsSync("data/media.json") ? JSON.parse(readFileSync("data/media.json", "utf8")) : {};
  for (const e of COLLECTION) {
    const f = `data/raw/curated/${e.research?.parent ?? e.slug}.json`;
    if (!existsSync(f) || ((media[e.slug] as unknown[] | undefined)?.length && process.argv[2] !== "--redo")) continue;
    const d = JSON.parse(readFileSync(f, "utf8"));
    const toks = (e.research ? e.research.token.split(" ") : tokens(e.name ?? d.title, e.marque)).map(fold);
    if (e.research) toks.push(...tokens(e.name ?? "", e.marque).slice(0, 1).map(fold));
    type II = { url: string; thumburl: string; thumbwidth: number; width: number; height: number; mime: string; descriptionurl: string; extmetadata: Record<string, { value: string }> };
    const cands = Object.entries(d.images as Record<string, II | null>).filter(([t, i]) => {
      if (!i || !/jpeg|png|webp/.test(i.mime) || i.width < 1200 || SKIP.test(t)) return false;
      const lic = strip(i.extmetadata?.LicenseShortName?.value);
      if (!OK_LICENCE.test(lic) || /fair use|non-free/i.test(lic)) return false;
      const hay = fold(t + " " + strip(i.extmetadata?.ImageDescription?.value) + " " + strip(i.extmetadata?.ObjectName?.value));
      return toks.length > 0 && toks.every((k) => hay.includes(k));
    });
    cands.sort(([a], [b]) => (a === d.leadImage ? -1 : b === d.leadImage ? 1 : 0));
    const picked: [string, II][] = []; const views = new Map<string, number>();
    for (const c of cands) {
      const v = viewOf(c[0] + " " + strip(c[1]!.extmetadata?.ImageDescription?.value));
      if ((views.get(v) ?? 0) >= (v === "Exterior" ? 3 : 2)) continue;
      views.set(v, (views.get(v) ?? 0) + 1); picked.push(c as [string, II]);
      if (picked.length >= 6) break;
    }
    mkdirSync(`public/media/${e.slug}`, { recursive: true });
    const out = [];
    for (const [i, [title, ii]] of picked.entries()) {
      try {
        const buf = await get(ii.thumburl.replace("//thumb.wikimedia.org/", "//upload.wikimedia.org/").replace(/\?.*$/, ""));
        const img = sharp(buf).rotate().resize({ width: 1600, withoutEnlargement: true });
        const file = `public/media/${e.slug}/${i + 1}.webp`;
        const info = await img.webp({ quality: 72 }).toFile(file);
        const blur = (await sharp(buf).resize(24).webp({ quality: 40 }).toBuffer()).toString("base64");
        const m = ii.extmetadata ?? {};
        out.push({
          src: `/media/${e.slug}/${i + 1}.webp`, width: info.width, height: info.height, blur: `data:image/webp;base64,${blur}`,
          view: viewOf(title + " " + strip(m.ImageDescription?.value)),
          caption: strip(m.ImageDescription?.value).slice(0, 220) || title.replace(/^File:/, "").replace(/\.\w+$/, ""),
          author: strip(m.Artist?.value).slice(0, 120) || "Unknown author", licence: strip(m.LicenseShortName?.value),
          licenceUrl: m.LicenseUrl?.value, filePage: ii.descriptionurl, lead: title === d.leadImage,
          modified: false, note: "Resized and converted to WebP by Anatomotive",
        });
      } catch (err) { console.warn("  skip", title, (err as Error).message); }
    }
    media[e.slug] = out;
    writeFileSync("data/media.json", JSON.stringify(media, null, 1));
    console.log(e.slug, out.length, "photos", `(${cands.length} matching)`);
  }
  console.log("cars with photos:", Object.values(media).filter((x) => x.length).length, "/", COLLECTION.length);
  void readdirSync;
}
main();
