// Writes one anatomy JSON (model + notes) per curated car for the static in-Claude preview.
// Run: npx tsx --conditions react-server scripts/preview/anatomy-data.ts <outDir>
import { mkdirSync, writeFileSync } from "node:fs";
import { collection } from "../../src/lib/collection";
import { curatedAnatomy } from "../../src/lib/anatomy/curated";

const out = process.argv[2] ?? "preview-out";
mkdirSync(`${out}/a`, { recursive: true });
for (const c of collection().cars) {
  const { model, notes } = curatedAnatomy(c);
  writeFileSync(`${out}/a/${c.slug}.json`, JSON.stringify({ model, notes }));
}
console.log(collection().cars.length, "anatomy files");
