// Converts Blender renders of the conceptual lab models into web images and writes a manifest per
// vehicle recording provenance, automated QC and which of the 24 planned views are still missing.
// Usage: node scripts/lab/publish-renders.mjs <render_root> [slug...]
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const VEHICLES = {
  "ferrari-sf90-stradale": ["ferrari", "sf90-stradale", "Ferrari SF90 Stradale"],
  "lamborghini-revuelto": ["lamborghini", "revuelto", "Lamborghini Revuelto"],
  "bugatti-chiron": ["bugatti", "chiron", "Bugatti Chiron"],
  "porsche-911-gt3-rs": ["porsche", "911-gt3-rs", "Porsche 911 GT3 RS (992)"],
  "koenigsegg-jesko": ["koenigsegg", "jesko", "Koenigsegg Jesko"],
  "rimac-nevera": ["rimac", "nevera", "Rimac Nevera"],
};
// The 24 views the image plan calls for, by folder.
const PLAN = {
  hero: ["hero"],
  exterior: ["front34", "rear34", "side", "front", "rear", "top", "front34-low", "side-right", "detail-wheel", "detail-lamps", "detail-aero"],
  interior: ["dashboard", "steering-wheel", "seats", "centre-console", "door", "pedals"],
  engineering: ["exploded", "engine", "engine-exploded", "chassis", "powertrain-bay", "cutaway"],
};
const CAPTION = {
  hero: "Studio three-quarter view", front34: "Front three-quarter", rear34: "Rear three-quarter", side: "Profile", front: "Front", rear: "Rear", top: "Plan view",
  "front34-low": "Low front three-quarter", "side-right": "Profile, right side", "detail-wheel": "Wheel, tyre and brake caliper",
  "detail-lamps": "Headlamp, bonnet vents and front intake", "detail-aero": "Tail, exhaust and rear diffuser",
  exploded: "Exploded vehicle: body, chassis, powertrain and running gear separated", engine: "Engine / powertrain", "engine-exploded": "Engine / powertrain, exploded",
};

const root = process.argv[2];
const only = process.argv.slice(3);
if (!root) { console.error("usage: publish-renders.mjs <render_root> [slug...]"); process.exit(1); }

for (const [slug, [marque, model, name]] of Object.entries(VEHICLES)) {
  if (only.length && !only.includes(slug)) continue;
  const src = path.join(root, slug);
  if (!fs.existsSync(src)) { console.log("skip (no renders)", slug); continue; }
  const out = path.join("public/assets/vehicles", marque, model);
  const views = [];
  for (const [folder, ids] of Object.entries(PLAN)) {
    for (const id of ids) {
      const png = path.join(src, `${id}.png`);
      if (!fs.existsSync(png)) continue;
      fs.mkdirSync(path.join(out, folder), { recursive: true });
      const file = path.join(out, folder, `${id}.webp`);
      const img = sharp(png);
      const meta = await img.metadata();
      const width = Math.min(meta.width, 2000);
      await img.resize({ width }).webp({ quality: 82 }).toFile(file);
      const stats = await sharp(png).stats();
      const spread = stats.channels.slice(0, 3).reduce((a, c) => a + c.stdev, 0) / 3;
      const mean = stats.channels.slice(0, 3).reduce((a, c) => a + c.mean, 0) / 3;
      const blur = (await sharp(png).resize(16).webp({ quality: 40 }).toBuffer()).toString("base64");
      const qcIssues = [];
      if (spread < 10) qcIssues.push("very low contrast: subject may be missing or out of frame");
      if (mean < 40 || mean > 245) qcIssues.push("exposure out of range");
      views.push({
        id, folder, src: "/" + file.replace(/^public\//, ""), width, height: Math.round((meta.height * width) / meta.width), blur: `data:image/webp;base64,${blur}`,
        caption: CAPTION[id] ?? id, kind: "render",
        qc: { automated: qcIssues.length ? "review" : "pass", issues: qcIssues, contrast: Math.round(spread), meanLuma: Math.round(mean) },
      });
    }
  }
  const have = new Set(views.map((v) => v.id));
  const missing = Object.entries(PLAN).flatMap(([folder, ids]) => ids.filter((id) => !have.has(id)).map((id) => `${folder}/${id}`));
  const manifest = {
    vehicle: name, slug,
    provenance: {
      type: "render",
      statement: "Rendered by Anatomotive in Blender (Cycles) from its own conceptual 3D model of this car. The model is built from published dimensions, specifications and reference photographs. It is not a photograph, not manufacturer imagery and not manufacturer CAD data.",
      model: `/lab/${slug}/vehicle.glb`, engineModel: `/lab/${slug}/engine.glb`, renderer: "Blender Cycles, AgX view transform, studio area lights and a CC0 studio HDRI (Poly Haven) for reflections",
      generated: new Date().toISOString().slice(0, 10),
    },
    planned: Object.values(PLAN).flat().length, present: views.length, views, missing,
    interior: "No interior imagery: the conceptual model has no modelled cabin, and no freely licensed interior photograph is filed for this exact car. Interior views are listed as missing rather than invented.",
  };
  fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2));
  console.log(slug, `${views.length}/${manifest.planned} views`, views.filter((v) => v.qc.automated !== "pass").map((v) => v.id).join(",") || "qc ok");
}
