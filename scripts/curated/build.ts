// Stage 2: turn the cached article data into data/collection.json.
// Every number keeps the sentence or infobox line it came from, its citations and a claim type.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { COLLECTION } from "./list";
import { refIndex, cleanValue, infobox, sentences, specRows, firstPowerKw, firstTorqueNm, firstMassKg, firstDisplacementCc, mm } from "./wikitext";

type Claim = "manufacturer-claimed" | "independently-tested" | "reported";
interface Fig { value: number; unit: string; origin: "infobox" | "article text" | "article table"; quote: string; refs: string[]; claim: Claim; note?: string }

const MAKER_DOMAINS = /(ferrari|lamborghini|bugatti|mclaren|porsche|koenigsegg|pagani|astonmartin|mercedes-benz|mercedes-amg|daimler|bmw|audi|rolls-roycemotorcars|bentley|bentleymedia|maserati|rimac|lotuscars|group-lotus|ford|chevrolet|gm|nissan|toyota|lexus|dodge|stellantis|cadillac|media\.)\./i;

let MARQUE = "";
function claimOf(text: string, refs: string[]): Claim {
  if (MARQUE && new RegExp(`(\\b${MARQUE.split(" ")[0]}\\b|the company|the manufacturer)[^.]{0,40}\\b(states?|stated|says|said|quotes?|announced|claims?|claimed)\\b|according to (${MARQUE.split(" ")[0]}|the company|the manufacturer)`, "i").test(text)) return "manufacturer-claimed";
  if (/\b(tested|testing|measured|recorded|timed|road test|instrumented|achieved .* in testing|Car and Driver|Motor Trend|Road & Track|Autocar|Top Gear|evo)\b/i.test(text) && !/\bclaim/i.test(text)) return "independently-tested";
  if (/\b(claim|claimed|claims|according to (the )?(manufacturer|company)|official|manufacturer|quoted|rated)\b/i.test(text)) return "manufacturer-claimed";
  if (refs.some((u) => MAKER_DOMAINS.test(new URL(u.startsWith("http") ? u : "https:" + u).host))) return "manufacturer-claimed";
  return "reported";
}

function withNote(f: Fig | undefined, note?: string): Fig | undefined {
  if (!f || !note) return f;
  return { ...f, note: [note, f.note].filter(Boolean).join(". ") };
}
const num = (s: string) => Number(s.replace(/,/g, ""));

// Distinctive model words of every curated car, used to drop sentences that are about another car.
const MODEL_WORDS = new Map<string, string[]>();
for (const e of COLLECTION) {
  const w = (e.name ?? e.article).replace(e.marque, "").replace(/[()]/g, " ").split(/\s+/).filter((x) => x.length >= 2 && !/^(the|of|and|generation|first|second|third|fourth|fifth|sixth|seventh|coupé|GT|Spider|S|RS)$/i.test(x));
  MODEL_WORDS.set(e.slug, w);
}
let FOREIGN: RegExp | null = null;
let OWN: RegExp | null = null;
// A prose figure is only used when its sentence names this car or clearly refers back to it.
function aboutThisCar(t: string) { return (OWN ? OWN.test(t) : false) || /^(It|The car|The vehicle|This car|The coupé|Its)\b/.test(t); }
function aboutOtherCar(t: string) { return FOREIGN ? FOREIGN.test(t) : false; }
// Wikipedia articles cover whole model families; figures for a derivative (Super Sport, Black Badge,
// Roadster…) must not be shown as the car's own. VARIANT is rebuilt per car without its own name words.
const VARIANT_TERMS = ["Super Sport", "SE", "Grand Sport", "Vitesse", "Black Badge", "Black Series", "E-Cell", "Performante", "Tecnica", "STO", "EVO", "Evo", "SVJ", "SV", "LP ?\\d{3}(?:-\\d)?", "GT ?63", "S ?63", "S ?680", "Roadster", "Convertible", "Cabriolet", "Cabrio", "Volante", "Spider", "Spyder", "Targa", "LM", "GTR", "GT-R Nismo", "Nismo", "R", "RS", "RS4", "XS", "Competizione", "Pista", "Speciale", "Scuderia", "Zonda F", "Cinque", "Turbo S", "Turbo", "GTS", "GT2", "GT3 RS", "Clubsport", "Sport quattro", "Track Pack", "AMR", "AMR Pro", "Pro", "special edition", "limited edition", "Edition", "Final", "Ultimate", "Speedster", "Shooting Brake", "E Performance"];
let VARIANT: RegExp | null = null;
// Prose figures are only taken from sections about the car as a whole, never from a generation or
// derivative subsection (those headings name the variant, e.g. "997 GT3" or "Aventador S").
const GENERIC_SECTION = /^(Lead|Overview|Specifications?|Specifications? and performance|Performance|Performance and specifications|Engine|Engine and (performance|transmission|drivetrain)|Powertrain|Drivetrain|Transmission|Technical (data|details|specifications)|Mechanical|Mechanicals|Design|Design and development|Development|History|Background|Introduction|Launch|Unveiling|Production|Chassis|Chassis and suspension|Suspension|Brakes|Aerodynamics|Interior|Exterior|Technology|Hybrid system|Powertrain and performance|Battery|Electric motors?|Reception|Reviews|Road tests?)$/i;
function genericSection(sec: string) { return sec.split(" > ").every((h) => GENERIC_SECTION.test(h.trim())); }
function aboutVariant(t: string) { return VARIANT ? VARIANT.test(t) : false; }

function perf(sents: { section: string; text: string; refs: string[] }[]) {
  const out: Record<string, Fig> = {};
  // Independently measured figures are kept apart from published claims, so both can be shown.
  const set = (k: string, f: Fig) => { const key = f.claim === "independently-tested" ? k + "@tested" : k; if (!out[key]) out[key] = f; };
  for (const s of sents) {
    const t = s.text;
    if (!aboutThisCar(t) || aboutOtherCar(t) || aboutVariant(t) || !genericSection(s.section) || /\b(base|entry-level) (model|version)\b/i.test(t) || /never (been )?(tested|verified)|unverified|estimated|rumou?red|expected to|would have/i.test(t)) continue;
    const pre = String.raw`(?:\b0\s*(?:–|-|to)\s*|\bto\s+|standstill to\s+|stand still to\s+|reach(?:es)?\s+)`;
    const tail = String.raw`(?:\s*\([^)]*\))?[^.;]{0,45}?\bin\s*(?:a time of\s*)?(under\s*|less than\s*|just\s*)?(\d(?:\.\d{1,2})?)\s*(?:s\b|sec|seconds)`;
    const z = t.match(new RegExp(pre + String.raw`100\s?km\/h` + tail, "i"));
    const z62 = t.match(new RegExp(pre + String.raw`62\s?mph` + tail, "i"));
    const zz = z ?? z62;
    if (zz && num(zz[2]) > 1.5 && num(zz[2]) < 15) set("zeroTo100", { value: num(zz[2]), unit: "s", origin: "article text", quote: t, refs: s.refs, claim: claimOf(t, s.refs), note: [zz[1] ? `Published as “${zz[1].trim()} ${zz[2]} s”` : "", !z ? "Published as 0–62 mph (≈ 0–100 km/h)" : ""].filter(Boolean).join(". ") || undefined });
    const z6 = t.match(new RegExp(pre + String.raw`60\s?mph` + tail, "i"));
    if (z6 && num(z6[2]) > 1.5 && num(z6[2]) < 15) set("zeroTo60mph", { value: num(z6[2]), unit: "s", origin: "article text", quote: t, refs: s.refs, claim: claimOf(t, s.refs) });
    const z2 = t.match(/0[–-]200 km\/h[^.;]*?(\d{1,2}\.\d{1,2})\s*(?:s\b|sec|seconds)/i) ?? t.match(/(\d{1,2}\.\d)\s*(?:s\b|sec|seconds)[^.;]{0,25}0[–-]200 km\/h/i);
    if (z2 && num(z2[1]) > 4 && num(z2[1]) < 30) set("zeroTo200", { value: num(z2[1]), unit: "s", origin: "article text", quote: t, refs: s.refs, claim: claimOf(t, s.refs) });
    if (/\b(power|output|produces|develops|rated at|horsepower)\b/i.test(t) && !/per tonne|per litre|electric-only|electric only/i.test(t)) {
      const pk = firstPowerKw(t);
      if (pk && pk > 40 && pk < 1600) set("power", { value: pk, unit: "kW", origin: "article text", quote: t, refs: s.refs, claim: claimOf(t, s.refs), note: "From the article text; check the quoted sentence for the variant it refers to" });
    }
    if (/torque/i.test(t) && !/lb·ft per|per tonne/i.test(t)) {
      const tq = firstTorqueNm(t);
      if (tq && tq > 150 && tq < 4000) set("torque", { value: tq, unit: "N·m", origin: "article text", quote: t, refs: s.refs, claim: claimOf(t, s.refs) });
    }
    const v = t.match(/(?:top|maximum|max\.?) speed[^.;]{0,80}?(\d{3}(?:\.\d+)?)\s*km\/h/i) ?? t.match(/(\d{3}(?:\.\d+)?)\s*km\/h[^.;]{0,30}(?:top|maximum) speed/i);
    if (v && num(v[1]) > 150 && num(v[1]) < 600) set("topSpeed", { value: Math.round(num(v[1])), unit: "km/h", origin: "article text", quote: t, refs: s.refs, claim: claimOf(t, s.refs) });
    else {
      const vm = t.match(/(?:top|maximum) speed[^.;]{0,80}?(\d{3}(?:\.\d+)?)\s*mph/i);
      if (vm && num(vm[1]) > 95 && num(vm[1]) < 370) set("topSpeed", { value: Math.round(num(vm[1]) * 1.609344), unit: "km/h", origin: "article text", quote: t, refs: s.refs, claim: claimOf(t, s.refs), note: `Converted from ${vm[1]} mph` });
    }
  }
  return out;
}

function engineOf(text: string, motorText: string) {
  const t = text + " " + motorText;
  const cfg = t.match(/\b(W16|W12|V16|V12|V10|V8|V6|flat-six|flat-four|flat-twelve|boxer|straight-six|inline-six|inline-four|straight-four|I6|I4|I3|inline-three|three-cylinder|Wankel)\b/i)?.[1];
  const norm: Record<string, string> = { "flat-six": "Flat-6", "flat-four": "Flat-4", "flat-twelve": "Flat-12", boxer: "Flat", "straight-six": "Inline-6", "inline-six": "Inline-6", i6: "Inline-6", "inline-four": "Inline-4", "straight-four": "Inline-4", i4: "Inline-4", i3: "Inline-3", "inline-three": "Inline-3", "three-cylinder": "Inline-3", wankel: "Rotary" };
  const config = cfg ? (norm[cfg.toLowerCase()] ?? cfg.toUpperCase()) : undefined;
  const asp = /quad[- ]turbo/i.test(t) ? "Quad-turbocharged" : /twin[- ]turbo|bi-?turbo|biturbo|twin turbocharged|two turbochargers/i.test(t) ? "Twin-turbocharged" : /turbo/i.test(t) ? "Turbocharged" : /supercharg/i.test(t) ? "Supercharged" : /naturally aspirated/i.test(t) ? "Naturally aspirated" : undefined;
  const electricOnly = !text.trim() || (!cfg && /electric motor|kWh/i.test(t) && !/petrol|gasoline|turbo|V\d|cc|L\b/i.test(text));
  const hybrid = !electricOnly && /hybrid|electric motor|e-motor|plug-in|MGU|kWh/i.test(t);
  const cyl = config?.match(/(\d+)/)?.[1];
  return { config, aspiration: asp, hybrid, electric: electricOnly, cylinders: cyl ? Number(cyl) : config === "Rotary" ? undefined : undefined };
}

function statusOf(prod: string, category: string): string {
  if (/concept/i.test(prod)) return "concept";
  const yrs = [...prod.matchAll(/\b(19|20)\d{2}\b/g)].map((m) => Number(m[0]));
  if (/present|ongoing|current/i.test(prod)) return yrs.length && Math.min(...yrs) > 2026 ? "upcoming" : "in production";
  if (yrs.length && Math.min(...yrs) > 2026) return "upcoming";
  if (yrs.length) return Math.max(...yrs) >= 2026 ? "in production" : "discontinued";
  return category === "concept" ? "concept" : "unconfirmed";
}

const SECTION = {
  engineering: /design|engine|powertrain|drivetrain|chassis|aerodynamic|suspension|brak|technical|specification|technolog|hybrid|battery|transmission|performance|mechanical/i,
  interior: /interior|cabin|cockpit/i,
  history: /history|development|background|overview|origin|production|launch|unveil/i,
};

// Figures from two-column specification tables in whole-car sections ("Specifications", …).
function tableFigs(rows: ReturnType<typeof specRows>) {
  const out: Record<string, Fig> = {};
  for (const r of rows) {
    if (!genericSection(r.section) || aboutVariant(r.group) || aboutVariant(r.label) || /battery|motor|electric/i.test(r.group)) continue;
    const L = r.label, v = r.value.text;
    const q = `${L}: ${v}`;
    const f = (value: number, unit: string, note?: string): Fig => ({ value, unit, origin: "article table", quote: q, refs: r.value.refs, claim: claimOf(q, r.value.refs), note: [note, / \/ /.test(v) ? "Table lists several values; first applicable one used" : undefined].filter(Boolean).join(". ") || undefined });
    const secs = v.match(/^(?:under\s*|<\s*)?(\d{1,2}(?:\.\d{1,2})?)\s*(?:s|sec|seconds)?\b/);
    const put = (k: string, fig: Fig | undefined) => { if (fig && !out[k]) out[k] = fig; };
    if (/^0\s*[–-]\s*100\s*km\/h/i.test(L) && secs) put("zeroTo100", f(Number(secs[1]), "s"));
    else if (/^0\s*[–-]\s*62\s*mph/i.test(L) && secs) put("zeroTo100", f(Number(secs[1]), "s", "Published as 0–62 mph"));
    else if (/^0\s*[–-]\s*200\s*km\/h/i.test(L) && secs) put("zeroTo200", f(Number(secs[1]), "s"));
    else if (/^0\s*[–-]\s*60\s*mph/i.test(L) && secs) put("zeroTo60mph", f(Number(secs[1]), "s"));
    else if (/^(top|maximum|max\.?) speed/i.test(L)) {
      const k = v.replace(/,(?=\d{3})/g, "").match(/(\d{3}(?:\.\d+)?)\s*km\/h/), m = v.match(/(\d{3}(?:\.\d+)?)\s*mph/);
      if (k) put("topSpeed", f(Math.round(Number(k[1])), "km/h")); else if (m) put("topSpeed", f(Math.round(Number(m[1]) * 1.609344), "km/h", `Converted from ${m[1]} mph`));
    } else if (/^(max(imum)? |peak |combined |system |total )?torque$/i.test(L)) {
      const c = v.match(/(combined|total|system)[^/]*/i); const n = firstTorqueNm(c ? c[0] : v); if (n) put("torque", f(n, "N·m", c ? "Combined system torque" : undefined));
    } else if (/^(max(imum)? |peak |combined |system |total )?(power|output|power output)$/i.test(L)) {
      const c = v.match(/(combined|total|system)[^/]*/i); const n = firstPowerKw(c ? c[0] : v); if (n) put("power", f(n, "kW", c ? "Combined system output" : undefined));
    } else if (/^(dry weight|kerb weight|curb weight|weight|mass)$/i.test(L)) {
      const n = firstMassKg(v); if (n) put("mass", f(n, "kg", /dry/i.test(L) ? "Dry weight (no fluids)" : /kerb|curb/i.test(L) ? "Kerb weight" : "Weight type not stated"));
    }
  }
  return out;
}

// Architecture evidence for the anatomy lab: each item keeps the sentence that documents it.
function architecture(sents: { section: string; text: string; refs: string[] }[], chassis: string | undefined, motor: string | undefined, engine: string | undefined) {
  const ok = (s: { section: string; text: string }) => genericSection(s.section) && !aboutOtherCar(s.text) && !aboutVariant(s.text);
  const find = (re: RegExp) => { const s = sents.find((x) => ok(x) && re.test(x.text)); return s ? { quote: s.text, refs: s.refs } : undefined; };
  const TUB = /carbon[- ]fib(?:re|er)(?:[- ]reinforced(?: plastic| polymer)?)? (?:monocoque|tub|chassis|MonoCell|MonoCage|monocell|passenger cell|survival cell)|carbon (?:monocoque|tub)|MonoCell|MonoCage|carbon-fibre-reinforced[^.]{0,40}monocoque|monocoque[^.]{0,40}carbon[- ]fib(?:re|er)/i;
  const tub = chassis && TUB.test(chassis) ? { quote: `Chassis: ${chassis}`, refs: [] as string[] } : find(TUB);
  const fm = /front[^.]{0,60}(electric )?motors?|motors?[^.]{0,60}front (axle|wheels)|three electric motors|e-axle/i;
  const frontMotor = motor && /front/i.test(motor) ? { quote: `Electric motor: ${motor}`, refs: [] as string[] } : find(fm);
  const mid = /\bmid[- ]engine|\bmid-mounted|mounted (?:in the middle|behind the (?:driver|cockpit|cabin|passenger))/i;
  const midQ = find(mid);
  void engine;
  return { carbonTub: tub, frontMotor, midEngine: midQ };
}

const out: Record<string, unknown>[] = [];
for (const e of COLLECTION) {
  const f = `data/raw/curated/${e.research?.parent ?? e.slug}.json`;
  if (!existsSync(f)) { console.log("no raw", e.slug); continue; }
  const d = JSON.parse(readFileSync(f, "utf8"));
  const wt: string = d.wikitext ?? "";
  MARQUE = e.marque;
  const own = new Set((MODEL_WORDS.get(e.slug) ?? []).map((w) => w.toLowerCase()));
  const foreign = [...MODEL_WORDS.entries()].filter(([k]) => k !== e.slug).flatMap(([, w]) => w).filter((w) => !own.has(w.toLowerCase()) && /\d|^[A-Z][a-z]{3,}$/.test(w) && w.length >= 3);
  const ownWords = [...own].filter((w) => w.length >= 2);
  OWN = ownWords.length ? new RegExp(`\\b(${ownWords.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "i") : null;
  FOREIGN = foreign.length ? new RegExp(`\\b(${[...new Set(foreign)].map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`) : null;
  const nameText = (e.name ?? e.article) + " " + (e.research?.token ?? "");
  const vt = VARIANT_TERMS.filter((v) => !new RegExp(`\\b${v}\\b`, "i").test(nameText));
  VARIANT = new RegExp(`\\b(${vt.join("|")})\\b`);
  const idx = refIndex(wt);
  const ib = infobox(wt);
  const c = (k: string) => (ib[k] ? cleanValue(ib[k], idx) : undefined);
  const field = (...ks: string[]) => ks.map(c).find((x) => x && x.text);
  const engine = field("engine"), power = field("power", "powerout", "power output"), torque = field("torque");
  const motor = field("electric motor", "motor"), battery = field("battery"), trans = field("transmission");
  const weight = field("weight", "curb_weight", "curb weight", "kerb_weight"), prod = field("production", "model_years", "model years");
  const sents = sentences(wt, idx);
  const tokenRe = e.research ? new RegExp(e.research.token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") : null;
  const p = e.research ? {} as ReturnType<typeof perf> : perf(sents);
  const tb = e.research ? {} as ReturnType<typeof tableFigs> : tableFigs(specRows(wt, idx));
  const fig = (v: number | undefined, unit: string, src: { text: string; refs: string[] } | undefined): Fig | undefined =>
    v && src ? { value: v, unit, origin: "infobox", quote: src.text, refs: src.refs, claim: claimOf(src.text, src.refs), note: / \/ /.test(src.text) ? "First figure listed; the source lists several variants" : undefined } : undefined;
  // Power/torque sometimes live only in the engine line.
  const powerSrc = power ?? (engine && firstPowerKw(engine.text) ? engine : undefined) ?? (motor && firstPowerKw(motor.text) ? motor : undefined);
  const torqueSrc = (torque && firstTorqueNm(torque.text) ? torque : undefined) ?? (power && firstTorqueNm(power.text) ? power : undefined) ?? (engine && firstTorqueNm(engine.text) ? engine : undefined) ?? (motor && firstTorqueNm(motor.text) ? motor : undefined);
  // For hybrids the infobox lists engine, motor and combined outputs: publish the combined figure.
  const combinedPart = (t: string | undefined) => { if (!t) return undefined; for (const re of [/total|system output|system power|overall/i, /combined(?!\s*\))/i]) { const i = t.search(re); if (i >= 0) return t.slice(i); } return undefined; };
  const eng = engineOf(engine?.text ?? "", motor?.text ?? "");
  if (engine?.text && (motor?.text || battery?.text || /hybrid|PHEV|HEV/i.test(c("drivetrain")?.text ?? ""))) { eng.hybrid = true; eng.electric = false; }
  const layout = c("layout")?.text ?? "";
  const drive = /all-wheel|four-wheel|AWD|4WD|4×4|quattro|xDrive|4MATIC/i.test(layout + " " + (trans?.text ?? "")) ? "AWD" : /rear-wheel|RWD|rear mid-engine|front mid-engine|front-engine, rear/i.test(layout) ? "RWD" : /front-wheel|FWD/i.test(layout) ? "FWD" : undefined;
  const pick = (re: RegExp, n: number) => sents.filter((s) => (!tokenRe || tokenRe.test(s.text)) && re.test(s.section) && s.text.length > 60 && s.text.length < 420 && !/\b(sold|auction|crash|lawsuit|recall)\b/i.test(s.text)).slice(0, n);
  const summary = (d.extract ?? "").split(/\n+/).filter((x: string) => x.length > 40).slice(0, 2).join("\n\n");
  const R = !!e.research; // researched variant: model-family infobox values do not apply
  out.push({
    slug: e.slug, name: e.name ?? d.title, marque: e.marque, category: e.category, featured: !!e.featured,
    article: { title: d.title, url: d.url, revid: d.revid, revTimestamp: d.revTimestamp, wikidata: d.wikidata },
    summary,
    production: R ? undefined : prod?.text, status: R ? "unconfirmed" : statusOf(prod?.text ?? "", e.category),
    ...(R ? {} : { bodyStyle: c("body_style")?.text, layout: layout || undefined, class: c("class")?.text, designer: c("designer")?.text, assembly: c("assembly")?.text }),
    ...(R ? {} : { predecessor: c("predecessor")?.text, successor: c("successor")?.text }),
    engine: R ? { hybrid: false, electric: false, refs: [] } : { ...eng, text: engine?.text, refs: engine?.refs ?? [], motorText: motor?.text, batteryText: battery?.text },
    transmission: R ? undefined : trans?.text, drivetrain: R ? undefined : drive,
    research: e.research,
    figures: e.research ? {} : Object.fromEntries(Object.entries({
      powerKw: !powerSrc ? (p.power ?? tb.power) : withNote(fig(powerSrc ? (firstPowerKw(combinedPart(powerSrc.text) ?? "") ?? firstPowerKw(powerSrc.text)) : undefined, "kW", powerSrc), powerSrc && firstPowerKw(combinedPart(powerSrc.text) ?? "") ? "Combined system output" : undefined),
      torqueNm: torqueSrc ? withNote(fig(torqueSrc ? (firstTorqueNm(combinedPart(torqueSrc.text) ?? "") ?? firstTorqueNm(torqueSrc.text)) : undefined, "N·m", torqueSrc), torqueSrc && firstTorqueNm(combinedPart(torqueSrc.text) ?? "") ? "Combined system torque" : undefined) : (p.torque ?? tb.torque),
      massKg: !weight ? tb.mass : withNote(fig(weight ? firstMassKg(weight.text) : undefined, "kg", weight), weight ? (/^[^/]*\b(dry|without fluids)\b/i.test(weight.text) ? "Dry weight (no fluids)" : /^[^/]*\b(kerb|curb|with fluids)\b/i.test(weight.text) ? "Kerb weight" : "Weight type not stated") : undefined),
      displacementCc: fig(engine && !eng.electric ? firstDisplacementCc(engine.text) : undefined, "cc", engine),
      lengthMm: fig(c("length") && mm(c("length")!.text), "mm", c("length")),
      widthMm: fig(c("width") && mm(c("width")!.text), "mm", c("width")),
      heightMm: fig(c("height") && mm(c("height")!.text), "mm", c("height")),
      wheelbaseMm: fig(c("wheelbase") && mm(c("wheelbase")!.text), "mm", c("wheelbase")),
      topSpeedKmh: p.topSpeed ?? tb.topSpeed, zeroTo100s: p.zeroTo100 ?? tb.zeroTo100, zeroTo60mphS: p.zeroTo60mph ?? tb.zeroTo60mph, zeroTo200s: p.zeroTo200 ?? tb.zeroTo200,
    }).filter(([, v]) => v)),
    tested: R ? {} : Object.fromEntries(Object.entries({ topSpeedKmh: p["topSpeed@tested"], zeroTo100s: p["zeroTo100@tested"], zeroTo60mphS: p["zeroTo60mph@tested"], zeroTo200s: p["zeroTo200@tested"], torqueNm: p["torque@tested"] }).filter(([, v]) => v)),
    texts: { power: power?.text, torque: torque?.text, weight: weight?.text },
    architecture: R ? {} : architecture(sents, c("chassis")?.text, motor?.text, engine?.text),
    engineering: pick(SECTION.engineering, 5), interior: pick(SECTION.interior, 3), history: pick(SECTION.history, 3),
  });
}
writeFileSync("data/collection.json", JSON.stringify(out, null, 1));
console.log(out.length, "cars");
const miss = (k: string) => out.filter((x) => !(x.figures as Record<string, unknown>)[k]).map((x) => x.slug as string);
for (const k of ["powerKw", "torqueNm", "topSpeedKmh", "zeroTo100s", "massKg"]) console.log(k, "missing", miss(k).length);
