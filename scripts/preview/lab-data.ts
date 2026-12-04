// Writes l/<slug>.json for the preview: the lab metadata plus both GLBs as base64.
// Usage: npx tsx scripts/preview/lab-data.ts <outDir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LABS } from "../../src/lib/lab";
import { labMeta } from "../../src/lib/lab/meta";

const OUT = process.argv[2] ?? "/tmp/claude-0/preview-out";
mkdirSync(join(OUT, "l"), { recursive: true });
// The lab's reflection environment (a CC0 studio HDRI) as base64, so the preview needs no extra file type.
writeFileSync(join(OUT, "l", "env.json"), JSON.stringify({ hdr: readFileSync("public/lab/env/studio.hdr").toString("base64") }));
for (const lab of LABS) {
  const meta = labMeta(lab);
  const glb = (u: string) => readFileSync(join("public", u)).toString("base64");
  writeFileSync(join(OUT, "l", lab.slug + ".json"), JSON.stringify({ meta, vehicle: glb(meta.vehicle.glb), engine: glb(meta.engine.glb) }));
  console.log(lab.slug);
}
