# Anatomotive — development checklist (honest status)

Legend: ✅ working and tested · 🟡 partial · ⬜ not started

## Milestone 1 (this build)
- ✅ White / platinum design system (no green), editorial typography, reduced-motion support
- ✅ Wikidata ingestion pipeline: discovery, statements + per-statement references, unit normalisation,
  plausibility validation, conflict detection, duplicate-company merge, resumable cache, polite rate limiting
- ✅ Manufacturer directory (filters, sort, pagination) and per-marque pages with typographic personalities
- ✅ Vehicle catalogue (filters, sort, pagination) and vehicle pages with per-value sources, conflicts, unknowns
- ✅ Hierarchy: Manufacturer → Model family → Generation (from Wikidata "part of series" / "subclass of")
- ✅ Anatomy route for every vehicle, generated from its documented powertrain; three disclosed accuracy levels
- ✅ 3D studio: orbit/zoom/pan, 14 modes, global + per-assembly explosion, doors/bonnet/boot, remove wheels /
  panels / roof, hide, isolate, x-ray, transparent body, component search with camera focus, recursive hierarchy
  (vehicle → powertrain → engine → block → cylinder → piston assembly → rings → individual ring)
- ✅ Working simulation: slider-crank pistons, rods, cams, valves and ignition driven by one crank angle; RPM,
  playback speed, rewind, stepping (kinematics unit-tested: `npx tsx scripts/test-kinematics.ts`)
- ✅ Beginner / engineering explanations for 60+ component types; vehicle-specific computed notes
- ✅ 2D fallback when WebGL is unavailable
- ✅ Natural-language search (power, years, layout, cylinders, marque, category, generations) that reports
  which parts of a query cannot be answered yet; JSON API at /api/search
- ✅ Engine library, collections, timeline, comparison, virtual garage (browser storage)
- ✅ Coverage dashboard computed from live records

## Milestone 2: curated collection (premium publication layer)
- ✅ Curated collection of 104 models from 24 marques (`scripts/curated/list.ts`), each from one pinned
  Wikipedia revision (CC BY-SA 4.0), with its Wikidata QID linking it to the wider encyclopedia
- ✅ Figures extracted with their exact source line and citations (`scripts/curated/build.ts`):
  infobox, two-column spec tables and prose, each marked manufacturer-claimed / independently tested / reported
- ✅ Accuracy guards: prose figures only from whole-car sections; sentences naming another curated car or a
  derivative (Super Sport, Roadster, Black Badge, …) are rejected; tested figures kept apart from claims
- ✅ Manual research overrides with their own source URL (`data/collection-overrides.json`): five derivatives
  (750S, 812 Competizione, Aventador SVJ, 911 GT3 RS, Taycan Turbo GT) and headline figures for W1, AMG One,
  Tourbillon, Jesko, Senna, 296 GTB, Nevera; plus removals of figures found to be wrong on review
- ✅ Photographs: Wikimedia Commons only, CC BY / BY-SA / CC0 / public domain, filename or description must name
  the model; credited on every image and on /credits (`scripts/curated/images.ts`)
- ✅ Car profiles (overview, performance, independently measured, engineering, interior, gallery, specs, sources),
  collection browser with URL filters, compare 2–4 cars with charts and measurement-standard notes, stories
- ✅ Per-car anatomy lab (/cars/[slug]/anatomy) driven by documented engine position, induction, gearbox type,
  driven wheels, carbon monocoque and front e-axle; undocumented parts drawn generically and labelled
- 🟡 Coverage gaps are shown as "Not yet confirmed" rather than filled: many cars still lack a sourced 0–100 or top
  speed because family-level articles mix variants
- ⬜ No price filter: no reliable, licensable price source
- ⬜ Original imagery: no image-generation tool is available in this environment

## Not done yet (next milestones)
- ⬜ Model year / variant / technical configuration level (next source: EPA fueleconomy.gov, NHTSA vPIC)
- ⬜ Cross-referencing a second source for each spec; manufacturer press-kit ingestion
- ⬜ Torque, 0–100, transmission, drivetrain, aspiration, chassis materials, Cd, prices (no permitted structured source yet)
- ⬜ Image generation (needs an image-model API key; queue to be built on the same resumable cache pattern)
- ⬜ Licensed vehicle-specific 3D/CAD assets (Level 1/2 anatomy) and GLB/Draco/KTX2 asset pipeline
- ⬜ Turbo, gearbox, differential, ABS, cooling, EV and hybrid simulators; Engine Sound Studio; wind tunnel;
  What-If simulator; Automotive DNA graph; quizzes; Engineering Intelligence Q&A
- ⬜ PostgreSQL + Prisma (data currently lives in JSON files behind a typed repository layer, `src/lib/data.ts`)

## Milestone 3: vehicle-specific engineering laboratories and redesign (December 2026)
- ✅ Redesign: bone / paper grounds, warm greys, graphite type, one oxidised-brass accent (`src/app/globals.css`);
  Archivo (sans, variable width), Newsreader (serif), IBM Plex Mono. Pure blacks replaced by warm graphite.
- ✅ Six vehicle-specific labs (`src/lib/lab/vehicles/*.ts`), each with researched specs (value, source ids,
  confidence), cited engineering facts and per-component notes:
  SF90 Stradale (twin-turbo V8 + 3 motors), Revuelto (V12 + 3 motors), Chiron (quad-turbo W16),
  911 GT3 RS 992 (NA flat-six), Jesko (twin-turbo flat-plane V8, LST), Nevera (4 motors, 120 kWh).
- ✅ Pipeline: TS rig → `scripts/lab/export.ts` → `public/lab/<slug>/*.rig.json` → Blender
  (`scripts/lab/blender_build.py`) → `vehicle.glb` + `engine.glb` (one node per part id) and studio renders.
- ✅ Web viewer (`src/components/lab/*`): lazy-loaded GLB, orbit/zoom/pan/reset/focus, 8-stage exploded view with
  play/pause, progress slider and assembled/exploded toggle, part selection with an information panel (in this car,
  function, working principle, significance, performance, material, sources, related parts), assembly tree with
  show/hide, bodywork solid / x-ray / hidden, running engine (pistons, rods, crank, cams, valves, spark) with rpm and
  slow-motion control and a per-cylinder four-stroke strip, hybrid/EV energy modes and animated flow paths.
- ✅ Car profile order: overview → specifications → 3D anatomy → exploded view and engine → gallery
  (exterior / interior / engine / details / cinematic) → history → interior notes → sources.
- ✅ Renders as imagery, honestly labelled ("Anatomotive render of a conceptual 3D model · not a photograph"),
  with manifests at `public/assets/vehicles/<marque>/<model>/manifest.json` (provenance, automated QC, missing views).
- ✅ Progress tracker at `/progress`.
- 🟡 Geometry is conceptual: silhouettes from published dimensions and reference photos, not manufacturer CAD.
- 🟡 Imagery: 10 of 24 planned views per car; interiors missing for all six (no cabin modelled; nothing invented).
  No image-generation tool was available, so no photographic-style imagery was produced.
- ⬜ Vehicle-specific anatomy for the other 98 cars (they keep the generic laboratory, labelled as such).
