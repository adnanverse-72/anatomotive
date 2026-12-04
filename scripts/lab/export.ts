// Writes each vehicle lab's rigs to public/lab/<slug>/{vehicle,engine}.rig.json for the Blender build.
import { mkdirSync, writeFileSync } from "node:fs";
import { LABS } from "../../src/lib/lab/index";

const only = process.argv[2];
for (const lab of LABS) {
  if (only && lab.slug !== only) continue;
  const { vehicle, engine } = lab.build();
  const dir = `public/lab/${lab.slug}`;
  mkdirSync(dir, { recursive: true });
  for (const rig of [vehicle, engine]) {
    writeFileSync(`${dir}/${rig.id}.rig.json`, JSON.stringify({ slug: lab.slug, name: lab.name, ...rig }));
    console.log(lab.slug, rig.id, rig.parts.length, "parts");
  }
}
