// Curated-car anatomy: maps a car's cited architecture onto the procedural anatomy generator.
// Shared by the /cars/[slug]/anatomy route and the static preview export.
import { buildAnatomy, type AnatomyInput } from "./build";
import { ACCURACY } from "./accuracy";
import type { Car } from "../collection-types";
import type { EngineLayout, PowertrainKind } from "../types";

export function inputOf(c: Car): { input: AnatomyInput; documented: string[] } {
  const documented: string[] = [];
  const cfg = c.engine.config ?? "";
  const kind: PowertrainKind = c.engine.electric ? "bev" : c.engine.hybrid ? (/plug-in|PHEV/i.test(`${c.engine.text} ${c.engine.batteryText} ${c.summary}`) ? "plug-in-hybrid" : "hybrid") : c.engine.text ? "ice" : "unknown";
  const layout: EngineLayout = c.engine.electric ? "electric" : /^V/.test(cfg) ? "v" : /^W/.test(cfg) ? "w" : /^Flat/.test(cfg) ? "flat" : /^Inline/.test(cfg) ? "inline" : cfg === "Rotary" ? "rotary" : "unknown";
  if (cfg) documented.push(`engine configuration (${cfg})`);
  const lay = c.layout ?? "";
  const position = /mid[- ]?engine|mid-mounted|\bMR\b/i.test(lay) || c.architecture?.midEngine ? "mid" : /rear[- ]engine|\bRR\b/i.test(lay) ? "rear" : /front[- ]?engine|front-mid|\bFR\b|\bFF\b/i.test(lay) ? "front" : undefined;
  if (position) documented.push(`engine position (${position})`);
  const a = c.engine.aspiration ?? "";
  const aspiration = /quad/i.test(a) ? "quad-turbo" : /twin/i.test(a) ? "twin-turbo" : /turbo/i.test(a) ? "turbo" : /super/i.test(a) ? "supercharged" : /natural/i.test(a) ? "na" : undefined;
  if (aspiration) documented.push(`induction (${a.toLowerCase()})`);
  const t = c.transmission ?? "";
  const gearbox = /dual[- ]clutch|DCT|PDK|DSG|SSG|seamless|S tronic/i.test(t) ? "dct" : /manual/i.test(t) ? "manual" : /automatic|\bauto\b|torque converter/i.test(t) ? "automatic" : /single[- ]speed/i.test(t) ? "single-speed" : undefined;
  if (gearbox) documented.push("transmission type");
  if (c.drivetrain) documented.push(`driven wheels (${c.drivetrain})`);
  const carbonTub = !!c.architecture?.carbonTub;
  if (carbonTub) documented.push("carbon-fibre monocoque");
  const frontEAxle = c.engine.hybrid && !!c.architecture?.frontMotor;
  if (frontEAxle) documented.push("front-axle electric motors");
  const f = c.figures;
  return {
    documented,
    input: {
      lengthMm: f.lengthMm?.value, widthMm: f.widthMm?.value, heightMm: f.heightMm?.value, wheelbaseMm: f.wheelbaseMm?.value,
      kind, layout, cylinders: c.engine.cylinders, position, aspiration, drive: c.drivetrain, gearbox, gearboxText: t || undefined, carbonTub, frontEAxle,
    },
  };
}


export function curatedAnatomy(c: Car) {
  const { input, documented } = inputOf(c);
  const model = buildAnatomy(input);
  const level: keyof typeof ACCURACY = input.layout !== "unknown" && input.layout !== "electric" && input.cylinders ? "configuration" : input.kind !== "unknown" ? "class" : "architecture";
  const accuracy = {
    ...ACCURACY[level], level,
    body: `Representative illustration generated from this car's cited configuration${documented.length ? `: ${documented.join(", ")}` : ""}. Component shapes, sizes and exact positions are not the real parts of the ${c.name}; anything not documented is drawn generically and says so when selected.`,
  };
  const q = (e?: { quote: string }) => (e ? `Source: “${e.quote.length > 220 ? e.quote.slice(0, 217) + "…" : e.quote}”` : undefined);
  const facts: Record<string, string[]> = {};
  const put = (k: string, v?: string) => { if (v) (facts[k] ??= []).push(v); };
  put("monocoque", q(c.architecture?.carbonTub));
  put("turbo", c.engine.aspiration && `Documented induction: ${c.engine.aspiration}.`);
  put("intercooler", c.engine.aspiration && /turbo|super/i.test(c.engine.aspiration) ? `Documented induction: ${c.engine.aspiration}. Intercooler type is not sourced.` : undefined);
  for (const k of ["transmission", "transaxle", "dct", "clutch", "gears"]) put(k, c.transmission && `Documented transmission: ${c.transmission}.`);
  put("differential", c.drivetrain && `Documented driven wheels: ${c.drivetrain}.`);
  put("motor", c.engine.motorText && `Documented electric drive: ${c.engine.motorText}.`);
  put("motor", q(c.architecture?.frontMotor));
  put("pack", c.engine.batteryText && `Documented battery: ${c.engine.batteryText}.`);
  put("vehicle", c.layout && `Documented layout: ${c.layout}.`);
  const notes = {
    name: c.name, accuracy, engineName: c.engine.text, cylinders: c.engine.cylinders,
    displacementCc: c.figures.displacementCc?.value, powerKw: c.figures.powerKw?.value, massKg: c.figures.massKg?.value,
    basisNote: `Built from the cited specifications on the ${c.name} profile. ${documented.length ? `Documented and used: ${documented.join(", ")}.` : "No architecture details are documented yet, so a generic layout is shown."} Not documented, and therefore generic: exact component geometry, bore and stroke, suspension type, brake sizes and cooling layout.`,
    facts,
  };
  return { model, notes, accuracy };
}
