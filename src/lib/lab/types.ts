// Vehicle laboratory data model. One rig description feeds three consumers:
//   1. scripts/lab/blender_build.py builds the meshes in Blender and exports GLB files with one node per part,
//   2. the web viewer (src/components/lab) loads those GLBs and drives explosion, selection and animation,
//   3. the info panels and the progress tracker.
// Frame: x forward (front of car +), y up, z to the car's left. Metres.

export type Vec3 = [number, number, number];

/** Geometric primitives. Every primitive is built along its local +Y axis; the part's `dir` orients it. */
export type Prim =
  | { t: "box"; s: Vec3; bevel?: number }
  | { t: "cyl"; r: number; r2?: number; h: number; seg?: number; hollow?: number } // centred on origin, along Y
  | { t: "torus"; R: number; r: number } // ring in the XZ plane (axis Y)
  | { t: "coil"; r: number; h: number; turns: number; wire: number }
  | { t: "tube"; path: Vec3[]; r: number } // swept circle along a polyline (local coordinates)
  | { t: "sphere"; r: number }
  | { t: "disc"; r: number; h: number; inner: number; vents?: number } // brake disc / rotor
  | { t: "wheel"; r: number; w: number; rim: number; spokes: number } // tyre + rim, axis Y
  | { t: "fins"; s: Vec3; n: number } // radiator / intercooler core: frame with n fins (normal along Y)
  | { t: "loft"; st: Station[]; seg?: number; arches?: { x: number; r: number; y: number }[]; half?: "l" | "r"; shell?: boolean } // body shell along X
  | { t: "plate"; pts: [number, number][]; h: number } // 2D outline in local XZ, extruded along Y (wings, floors)
  | { t: "group"; items: { p: Prim; o: Vec3; d?: Vec3; m?: Mat }[] } // several primitives joined into one node
  | { t: "panel"; from: number; to: number; half?: "l" | "r"; glass?: boolean }; // a region of the rig's body surface

/** Body surface: a continuous section loft. Sections are sampled densely between these key stations. */
export interface BodyStation {
  x: number; y0: number; // underside height
  yb: number; // beltline / shoulder height
  y1: number; // top: roof over the cabin, deck or bonnet elsewhere
  w: number; // half width at the shoulder
  wt?: number; // half width of the top (roof or deck)
  zi?: number; // inner wheel-well wall (half width of the floor between the wheels)
  cab?: boolean; // greenhouse is glass at this station
  roof?: boolean; // painted roof band over the glass
}
export interface BodySpec { st: BodyStation[]; arches: { x: number; y: number; r: number }[] }

/** Body cross-section at one x station: bottom and top heights and half-widths at the waist and top. */
export interface Station { x: number; y0: number; y1: number; w: number; wt?: number; sq?: number }

export type Mat =
  | "paint" | "paint2" | "carbon" | "glass" | "alu" | "steel" | "titanium" | "inconel" | "rubber" | "copper"
  | "ceramic" | "caliper" | "hv" | "cell" | "black" | "magnesium" | "light" | "core" | "plastic";

export type System =
  | "body" | "structure" | "engine" | "transmission" | "hybrid" | "electric" | "suspension" | "brakes"
  | "wheels" | "cooling" | "exhaust" | "intake" | "fuel" | "lubrication" | "aero" | "steering" | "valvetrain" | "rotating";

/** How much of a part is documented. Shown on every selected part. */
export type Basis =
  | "documented" // presence, type and arrangement are stated by the manufacturer or a reliable source
  | "approximate" // the part is documented, its shape, size or exact position is drawn from reference images
  | "conceptual"; // representative: the part must exist, but its design is not publicly documented

export type Anim =
  | { k: "piston"; cyl: number }
  | { k: "rod"; cyl: number }
  | { k: "crank" }
  | { k: "cam"; ratio: number } // rotates about its own axis at crank/2
  | { k: "valve"; cyl: number; which: "in" | "ex" }
  | { k: "spark"; cyl: number }
  | { k: "spin"; rate: number } // multiple of crank speed (turbo shafts, motor rotors, pumps)
  | { k: "wheel" };

export interface LabPart {
  id: string; // unique within the rig, used as the GLB node name
  name: string;
  kind: string; // knowledge-base key (src/lib/lab/knowledge.ts)
  system: System;
  group: string; // assembly id
  prim: Prim;
  pos: Vec3;
  dir?: Vec3; // local +Y is rotated onto this direction
  roll?: number; // degrees about dir
  mat: Mat;
  ex?: Vec3; // displacement at full explosion
  stage?: number; // 1..8 explosion order
  anim?: Anim;
  basis: Basis;
  note?: string; // vehicle-specific application (shown in the panel)
  hidden?: boolean; // not drawn in assembled view (e.g. inner parts)
}

export interface Assembly { id: string; name: string; system: System; parent?: string }

export interface Cylinder { index: number; bank: number; axis: Vec3; x: number; pinAngle: number; fireAt: number }

export interface EngineKinematics {
  r: number; // crank throw radius (stroke / 2), m
  l: number; // connecting-rod length, m
  bore: number; // m
  cylinders: Cylinder[];
  firingOrder: number[];
  crankY: number;
  redline: number;
  idle: number;
  notes: string[]; // representative assumptions in the kinematics
}

export type FlowKind = "intake" | "charge" | "exhaust" | "coolant" | "oil" | "fuel" | "hv" | "torque";
export interface Flow { id: string; kind: FlowKind; label: string; pts: Vec3[]; modes?: string[] }

export interface Rig {
  id: "vehicle" | "engine";
  parts: LabPart[];
  assemblies: Assembly[];
  kin?: EngineKinematics;
  flows: Flow[];
  camera: { pos: Vec3; target: Vec3 };
  paint: string;
  body?: BodySpec;
}

export type Confidence = "high" | "medium" | "low";
export interface Source { id: string; title: string; url: string; publisher: string; type: "manufacturer" | "press-release" | "publication" | "database" | "encyclopedia"; accessed: string }
export interface Spec { label: string; value: string; num?: number; unit?: string; source: string[]; confidence: Confidence; note?: string }

export interface PowerMode { id: string; label: string; text: string; flows: string[] }

export interface ComponentNote { application: string; materials?: string; source?: string[]; basis?: Basis }

export interface VehicleLab {
  slug: string; // matches the curated collection slug
  name: string;
  marque: string;
  modelYear: string;
  generation: string;
  powertrain: "ice" | "hybrid" | "electric";
  architecture: string; // one line, e.g. "3.9-litre twin-turbo 90° V8 + three electric motors"
  intro: string;
  /** Headline specifications in display order; each one cites a source id. */
  specs: Record<string, Spec>;
  /** Engineering facts that shape the 3D model, each cited. */
  facts: { label: string; value: string; source: string[]; confidence: Confidence }[];
  sources: Source[];
  notes: Record<string, ComponentNote>; // keyed by part kind or part id
  modes?: PowerMode[]; // hybrid / EV energy-flow modes
  engineStory: { title: string; body: string }[];
  status: LabStatus;
  build: () => { vehicle: Rig; engine: Rig };
}

export interface LabStatus {
  specs: "verified" | "partial" | "missing";
  imagery: "renders" | "reference-only" | "missing";
  exterior3d: boolean;
  anatomy: boolean;
  exploded: boolean;
  engine: boolean;
  tested: boolean;
  interiorImagery: boolean;
}
