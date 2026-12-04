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

## Not done yet (next milestones)
- ⬜ Model year / variant / technical configuration level (next source: EPA fueleconomy.gov, NHTSA vPIC)
- ⬜ Cross-referencing a second source for each spec; manufacturer press-kit ingestion
- ⬜ Torque, 0–100, transmission, drivetrain, aspiration, chassis materials, Cd, prices (no permitted structured source yet)
- ⬜ Image generation (needs an image-model API key; queue to be built on the same resumable cache pattern)
- ⬜ Licensed vehicle-specific 3D/CAD assets (Level 1/2 anatomy) and GLB/Draco/KTX2 asset pipeline
- ⬜ Turbo, gearbox, differential, ABS, cooling, EV and hybrid simulators; Engine Sound Studio; wind tunnel;
  What-If simulator; Automotive DNA graph; quizzes; Engineering Intelligence Q&A
- ⬜ PostgreSQL + Prisma (data currently lives in JSON files behind a typed repository layer, `src/lib/data.ts`)
