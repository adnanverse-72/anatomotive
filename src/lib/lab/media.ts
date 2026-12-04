import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Photo } from "../collection-types";

export interface RenderView { id: string; folder: string; src: string; width: number; height: number; blur: string; caption: string; qc: { automated: string; issues: string[] } }
export interface RenderManifest { vehicle: string; slug: string; provenance: { statement: string; generated: string; renderer: string }; planned: number; present: number; views: RenderView[]; missing: string[]; interior: string }

const DIR: Record<string, string> = {
  "ferrari-sf90-stradale": "ferrari/sf90-stradale", "lamborghini-revuelto": "lamborghini/revuelto", "bugatti-chiron": "bugatti/chiron",
  "porsche-911-gt3-rs": "porsche/911-gt3-rs", "koenigsegg-jesko": "koenigsegg/jesko", "rimac-nevera": "rimac/nevera",
};

export function renderManifest(slug: string): RenderManifest | undefined {
  const d = DIR[slug];
  if (!d) return undefined;
  const p = join(process.cwd(), "public/assets/vehicles", d, "manifest.json");
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as RenderManifest) : undefined;
}
export const manifestUrl = (slug: string) => (DIR[slug] ? `/assets/vehicles/${DIR[slug]}/manifest.json` : undefined);

/** Render views as gallery items, honestly labelled. */
export function renderPhotos(slug: string, name: string): (Photo & { tab: string })[] {
  const m = renderManifest(slug);
  if (!m) return [];
  const tab = (v: RenderView) => (v.folder === "engineering" ? (v.id === "exploded" ? "details" : "engine") : v.id === "hero" ? "cinematic" : v.id.startsWith("detail-") ? "details" : v.folder);
  return m.views.filter((v) => v.qc.automated === "pass").map((v) => ({
    src: v.src, width: v.width, height: v.height, blur: v.blur, view: v.caption, caption: `${name}, conceptual model: ${v.caption.toLowerCase()}`,
    author: "Anatomotive", licence: "render", filePage: manifestUrl(slug)!, lead: false, note: "Rendered in Blender from Anatomotive's conceptual 3D model. Not a photograph.",
    kind: "render" as const, tab: tab(v),
  }));
}
