// Packs the captured preview (capture.mjs output) into few files for publishing as a Claude artifact:
//   index.html · site.css · anatomy.js · teardown.jpg · fonts/<latin woff2> · pages.json
//   a/<marque>.json (anatomy models)   · m/<marque>.json (photos as base64, turned into blob URLs)
// Usage: node scripts/preview/pack.mjs <captureDir> <publishDir>
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, copyFileSync, rmSync, cpSync } from "node:fs";
import { join } from "node:path";

const IN = process.argv[2] ?? "/tmp/claude-0/preview-out", OUT = process.argv[3] ?? "/tmp/claude-0/preview-pub";
rmSync(OUT, { recursive: true, force: true });
for (const d of ["fonts", "a", "m", "g"]) mkdirSync(join(OUT, d), { recursive: true });
const collection = JSON.parse(readFileSync("/home/user/anatomotive/data/collection.json", "utf8"));
const marqueOf = Object.fromEntries(collection.map((c) => [c.slug, c.marque.toLowerCase().replace(/[^a-z0-9]+/g, "-")]));

for (const f of ["index.html", "site.css", "anatomy.js", "exploded.js", "teardown.jpg"]) copyFileSync(join(IN, f), join(OUT, f));
for (const f of readdirSync(join(IN, "fonts"))) if (/-(latin|latin-ext)-.*\.woff2$/.test(f)) copyFileSync(join(IN, "fonts", f), join(OUT, "fonts", f));

const pages = {};
for (const f of readdirSync(join(IN, "p"))) if (!f.startsWith("anatomy-")) pages[f.replace(/\.html$/, "")] = readFileSync(join(IN, "p", f), "utf8").replace(/src="m\//g, 'data-pv="m/');
writeFileSync(join(OUT, "pages.json"), JSON.stringify(pages));

const group = (dir, read) => {
  const by = {};
  for (const [slug, mq] of Object.entries(marqueOf)) { const v = read(slug); if (v) (by[mq] ??= {})[slug] = v; }
  for (const [mq, v] of Object.entries(by)) writeFileSync(join(OUT, dir, mq + ".json"), JSON.stringify(v));
  return Object.keys(by).length;
};
const na = group("a", (s) => existsSync(join(IN, "a", s + ".json")) ? JSON.parse(readFileSync(join(IN, "a", s + ".json"), "utf8")) : null);
const nm = group("m", (s) => {
  const d = join(IN, "m", s);
  if (!existsSync(d)) return null;
  return Object.fromEntries(readdirSync(d).map((f) => [f.replace(/\.webp$/, ""), readFileSync(join(d, f)).toString("base64")]));
});
for (const f of readdirSync("/home/user/anatomotive/public/models")) writeFileSync(join(OUT, "g", f.replace(/\.glb$/, ".json")), JSON.stringify({ glb: readFileSync(join("/home/user/anatomotive/public/models", f)).toString("base64") }));
// Original Blender renders (Anatomotive assets) are served as plain image files.
const sharp = (await import("sharp")).default;
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
if (existsSync("/home/user/anatomotive/public/assets")) for (const f of walk("/home/user/anatomotive/public/assets")) {
  const dst = join(OUT, f.slice("/home/user/anatomotive/public/".length));
  mkdirSync(join(dst, ".."), { recursive: true });
  if (f.endsWith(".jpg")) await sharp(f).resize({ width: 1100 }).jpeg({ quality: 74 }).toFile(dst); else cpSync(f, dst);
}
writeFileSync(join(OUT, "marques.json"), JSON.stringify(marqueOf));
console.log(`${Object.keys(pages).length} pages, ${na} anatomy bundles, ${nm} photo bundles`);
