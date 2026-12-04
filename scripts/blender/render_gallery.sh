#!/usr/bin/env bash
# Renders the original Anatomotive engineering-visualisation imagery for each spec into
# public/assets/vehicles/<marque>/<model>/{exterior,engineering}/ and writes a manifest.
set -euo pipefail
cd "$(dirname "$0")/../.."
SAMPLES=${SAMPLES:-40}
for spec in scripts/blender/specs/*.json; do
  slug=$(basename "$spec" .json)
  [ -n "${ONLY:-}" ] && [[ "$slug" != $ONLY ]] && continue
  marque=${slug%%-*}; model=${slug#*-}
  out=public/assets/vehicles/$marque/$model
  tmp=$(mktemp -d)
  python3 scripts/blender/build_vehicle.py "$spec" "$tmp/m.glb" --render "$tmp/r" --samples "$SAMPLES" --scale 90 >/dev/null 2>&1
  mkdir -p "$out/exterior" "$out/engineering"
  for f in "$tmp"/r/*.jpg; do
    n=$(basename "$f"); case "$n" in exterior-*) d=exterior;; *) d=engineering;; esac
    cp "$f" "$out/$d/$n"
  done
  node -e '
    const fs=require("fs"),[out,slug]=process.argv.slice(1);
    const views=[];for(const d of ["exterior","engineering"])for(const f of fs.readdirSync(out+"/"+d).sort())views.push({file:d+"/"+f,category:d,view:f.replace(/\.jpg$/,"")});
    fs.writeFileSync(out+"/manifest.json",JSON.stringify({slug,kind:"engineering-visualisation",generator:"Blender (Cycles) via scripts/blender/build_vehicle.py",
      provenance:"Original Anatomotive render of a procedural model built from data/engineering/"+slug+".json. Not a photograph and not a manufacturer image.",
      qc:"Architecture (layout, counts, positions where published) checked against the engineering record; body surfaces are proportional massing, not the production design.",
      views,missing:["interior views","detail close-ups","photographic exterior views (licensed Commons photos are shown separately)"],rendered:new Date().toISOString().slice(0,10)},null,2)+"\n")' "$out" "$slug"
  rm -rf "$tmp"
  echo "$slug done"
done
