// Serialisable view of a vehicle lab for the browser: rig metadata without geometry (the geometry
// lives in the GLB, one node per part id) plus the notes, knowledge and sources the info panel needs.
import type { Anim, Assembly, Basis, EngineKinematics, Flow, LabPart, Mat, PowerMode, Rig, Source, VehicleLab, Vec3 } from "./types";
import { knowledge, type Knowledge } from "./knowledge";

export interface PartMeta { id: string; name: string; kind: string; system: string; group: string; pos: Vec3; dir?: Vec3; mat: Mat; ex?: Vec3; stage?: number; anim?: Anim; basis: Basis; note?: string }
export interface RigMeta { id: Rig["id"]; glb: string; parts: PartMeta[]; assemblies: Assembly[]; flows: Flow[]; kin?: EngineKinematics; camera: Rig["camera"]; paint: string }
export interface LabMeta {
  slug: string; name: string; powertrain: VehicleLab["powertrain"]; architecture: string;
  vehicle: RigMeta; engine: RigMeta;
  notes: VehicleLab["notes"]; modes: PowerMode[]; sources: Source[];
  knowledge: Record<string, Knowledge>;
}

const strip = (slug: string, r: Rig): RigMeta => ({
  id: r.id,
  glb: `/lab/${slug}/${r.id}.glb`,
  parts: r.parts.filter((p) => !p.hidden).map((p: LabPart) => ({ id: p.id, name: p.name, kind: p.kind, system: p.system, group: p.group, pos: p.pos, dir: p.dir, mat: p.mat, ex: p.ex, stage: p.stage, anim: p.anim, basis: p.basis, note: p.note })),
  assemblies: r.assemblies, flows: r.flows, kin: r.kin, camera: r.camera, paint: r.paint,
});

export function labMeta(lab: VehicleLab): LabMeta {
  const { vehicle, engine } = lab.build();
  const kinds = new Set([...vehicle.parts, ...engine.parts].map((p) => p.kind));
  const kn: Record<string, Knowledge> = {};
  for (const k of kinds) kn[k] = knowledge(k);
  return {
    slug: lab.slug, name: lab.name, powertrain: lab.powertrain, architecture: lab.architecture,
    vehicle: strip(lab.slug, vehicle), engine: strip(lab.slug, engine),
    notes: lab.notes, modes: lab.modes ?? [], sources: lab.sources, knowledge: kn,
  };
}

export const MAT_LABEL: Record<Mat, string> = {
  paint: "Painted body panel", paint2: "Painted panel", carbon: "Carbon-fibre composite", glass: "Glass", alu: "Aluminium alloy", steel: "Steel",
  titanium: "Titanium", inconel: "Nickel superalloy (Inconel-type)", rubber: "Rubber", copper: "Copper windings", ceramic: "Ceramic",
  caliper: "Aluminium caliper body", hv: "Insulated high-voltage conductor", cell: "Battery cells in modules", black: "Black finish / polymer",
  magnesium: "Magnesium or aluminium casing", light: "Lamp lens", core: "Heat-exchanger core", plastic: "Polymer",
};
