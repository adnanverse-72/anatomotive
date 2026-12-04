# Anatomotive

An interactive automobile encyclopedia and anatomy laboratory. Next.js 16, TypeScript, Tailwind 4, React Three Fiber.

```bash
npm install
npm run ingest   # fetch/refresh the database from Wikidata (resumable; ~15 min first run)
npm run dev      # http://localhost:3000
```

* `scripts/ingest/` – research & ingestion pipeline (sources, normalisation, validation, dedupe)
* `data/*.json` – the generated database (manufacturers, vehicles, engines, sources, issues)
* `src/lib/anatomy/` – component ontology, procedural anatomy builder, kinematics
* `docs/STATUS.md` – honest feature checklist
