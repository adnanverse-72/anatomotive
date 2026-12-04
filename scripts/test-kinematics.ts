// Sanity tests: each piston must be at TDC (max distance) exactly when its cylinder fires.
import { buildAnatomy } from "../src/lib/anatomy/build";
import { pistonDistance, cylinderPhi, cycleDeg, strokeOf, valveLift } from "../src/lib/anatomy/kinematics";
let fail = 0;
for (const [layout, n] of [["inline", 4], ["inline", 6], ["v", 8], ["v", 12], ["flat", 6], ["w", 16], ["v", 10], ["inline", 3]] as const) {
  const m = buildAnatomy({ kind: "ice", layout, cylinders: n });
  const e = m.engine!;
  for (const c of e.cylinders3d) {
    const th = (c.fireAt * Math.PI) / 180;
    const s = pistonDistance(e.r, e.l, cylinderPhi(c, th));
    if (Math.abs(s - (e.r + e.l)) > 1e-9) { fail++; console.log("NOT TDC", layout, n, c.index); }
    const sb = pistonDistance(e.r, e.l, cylinderPhi(c, th + Math.PI));
    if (Math.abs(sb - (e.l - e.r)) > 1e-9) { fail++; console.log("NOT BDC", layout, n, c.index); }
    if (strokeOf(cycleDeg(c, c.fireAt + 90)) !== "power") { fail++; }
    if (valveLift(cycleDeg(c, c.fireAt + 90), "in") !== 0 || valveLift(cycleDeg(c, c.fireAt + 90), "ex") !== 0) { fail++; console.log("valve open on power", layout, n); }
  }
  const fires = e.cylinders3d.map((c) => c.fireAt).sort((a, b) => a - b);
  const gaps = fires.slice(1).map((f, i) => f - fires[i]);
  if (gaps.some((g) => Math.abs(g - 720 / n) > 1e-9)) { fail++; console.log("uneven firing", layout, n, gaps); }
  console.log(`${layout}-${n}: ${m.parts.length} parts, firing ${e.firingOrder.join("-")}`);
}
for (const k of ["bev", "hybrid", "unknown"] as const) console.log(k, buildAnatomy({ kind: k, layout: k === "bev" ? "electric" : "unknown" }).parts.length, "parts");
console.log(fail ? `FAILED ${fail}` : "all kinematics checks passed");
process.exit(fail ? 1 : 0);
