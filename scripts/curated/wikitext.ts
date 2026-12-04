// Minimal wikitext helpers for the curated pipeline: clean infobox values to readable text,
// keep the citation URLs attached to each value, and pull numbers out with their units.

export interface Cleaned { text: string; refs: string[] }

/** Collect named and inline <ref> definitions so `<ref name="x"/>` can resolve to a URL. */
export function refIndex(wt: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const r of wt.matchAll(/<ref\s+name\s*=\s*"?([^">/]+?)"?\s*>([\s\S]*?)<\/ref>/gi)) {
    const url = r[2].match(/url\s*=\s*([^|}\s]+)/i)?.[1] ?? r[2].match(/https?:\/\/[^\s|\]}]+/)?.[0];
    if (url) m.set(r[1].trim(), url);
  }
  return m;
}

function refsOf(s: string, idx: Map<string, string>): string[] {
  const out: string[] = [];
  for (const r of s.matchAll(/<ref(?:\s+name\s*=\s*"?([^">/]+?)"?)?\s*(?:\/>|>([\s\S]*?)<\/ref>)/gi)) {
    const body = r[2];
    const url = body ? (body.match(/url\s*=\s*([^|}\s]+)/i)?.[1] ?? body.match(/https?:\/\/[^\s|\]}]+/)?.[0]) : idx.get((r[1] ?? "").trim());
    if (url && !out.includes(url)) out.push(url);
  }
  return out;
}

const UNIT_WORD: Record<string, string> = { "km/h": "km/h", kph: "km/h", mph: "mph", PS: "PS", hp: "hp", bhp: "bhp", kW: "kW", "N.m": "N·m", Nm: "N·m", "N·m": "N·m", "lb.ft": "lb·ft", "lbft": "lb·ft", "lb-ft": "lb·ft", "lbf.ft": "lb·ft", "lbfft": "lb·ft", kg: "kg", lb: "lb", mm: "mm", in: "in", cc: "cc", L: "L", l: "L", "cuin": "cu in", "cu in": "cu in", kWh: "kWh", km: "km", mi: "mi", m: "m", s: "s" };

function convertTpl(args: string[]): string {
  const a = args.map((x) => x.trim());
  // {{convert|1|-|2|unit}} or {{convert|1|to|2|unit}}
  if (["-", "–", "to", "and", "or"].includes(a[1]) && a[3]) return `${a[0]}–${a[2]} ${UNIT_WORD[a[3]] ?? a[3]}`;
  return `${a[0]} ${UNIT_WORD[a[1]] ?? a[1] ?? ""}`.trim();
}

/** Replace templates innermost-first. */
function stripTemplates(s: string): string {
  for (let guard = 0; guard < 30 && s.includes("{{"); guard++) {
    s = s.replace(/\{\{([^{}]*)\}\}/g, (_, inner: string) => {
      const parts = inner.split("|");
      const name = parts[0].trim().toLowerCase();
      const args = parts.slice(1).filter((p) => !/^\s*[a-z_]+\s*=/.test(p) || /^\s*\d/.test(p));
      if (/^(cvt|convert)$/.test(name)) return convertTpl(args);
      if (/^(nowrap|nobr|small|lang|nowrap begin)$/.test(name)) return args[args.length - 1] ?? "";
      if (/^(ubl|unbulleted list|plainlist|flatlist|hlist|bulleted list|ublist)$/.test(name)) return args.join(" / ");
      if (/^(abbr)$/.test(name)) return args[0] ?? "";
      if (/^(ndash|snd|spaced ndash|en dash)$/.test(name)) return "–";
      if (/^(mdash|spaced mdash)$/.test(name)) return "—";
      if (/^(val)$/.test(name)) return args.join(" ");
      if (/^(circa|c\.)$/.test(name)) return "c. " + (args[0] ?? "");
      if (/^(start date|start date and age|end date)$/.test(name)) return args[0] ?? "";
      return "";
    });
  }
  return s;
}

export function cleanValue(raw: string, idx: Map<string, string>): Cleaned {
  const refs = refsOf(raw, idx);
  let s = raw.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>/gi, "").replace(/<ref[\s\S]*?<\/ref>/gi, "");
  s = s.replace(/\[\[(?:File|Image):(?:[^[\]]|\[\[[^\]]*\]\])*\]\]/gi, "");
  s = stripTemplates(s);
  s = s.replace(/<br\s*\/?>/gi, " / ").replace(/<[^>]+>/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[https?:\/\/\S+\s([^\]]*)\]/g, "$1")
    .replace(/'''?/g, "").replace(/&nbsp;/g, " ").replace(/&ndash;|&#8211;/g, "–").replace(/&mdash;/g, "—").replace(/&minus;/g, "-").replace(/\*\s*/g, " / ").replace(/\s+/g, " ")
    .replace(/(\s\/\s)+/g, " / ").replace(/^\s*\/\s*|\s*\/\s*$/g, "").trim();
  return { text: s, refs };
}

/** Parse `| key = value` pairs from the first automobile infobox. */
export function infobox(wt: string): Record<string, string> {
  const start = wt.search(/\{\{\s*Infobox[ _]/i);
  if (start < 0) return {};
  let depth = 0, i = start;
  for (; i < wt.length; i++) {
    if (wt.startsWith("{{", i)) { depth++; i++; } else if (wt.startsWith("}}", i)) { depth--; i++; if (depth === 0) break; }
  }
  const body = wt.slice(start + 2, i - 1);
  const out: Record<string, string> = {};
  let d = 0, cur = "", key: string | null = null;
  const flush = () => { if (key) out[key] = (out[key] ?? "") + cur; };
  for (let j = 0; j < body.length; j++) {
    const c2 = body.slice(j, j + 2);
    if (c2 === "{{" || c2 === "[[") { d++; cur += c2; j++; continue; }
    if (c2 === "}}" || c2 === "]]") { d--; cur += c2; j++; continue; }
    if (body[j] === "<" && /^<ref/i.test(body.slice(j, j + 4))) {
      const selfClose = body.slice(j).match(/^<ref[^>]*\/>/i);
      const full = selfClose ?? body.slice(j).match(/^<ref[\s\S]*?<\/ref>/i);
      if (full) { cur += full[0]; j += full[0].length - 1; continue; }
    }
    if (body[j] === "|" && d === 0) {
      flush();
      const rest = body.slice(j + 1);
      const m = rest.match(/^\s*([a-zA-Z_ 0-9]+?)\s*=/);
      if (m) { key = m[1].trim().toLowerCase(); cur = ""; j += m[0].length; } else { key = null; cur = ""; }
      continue;
    }
    cur += body[j];
  }
  flush();
  return out;
}

/** Sentences of the article body (templates cleaned) with the refs that follow them. */
export function sentences(wt: string, idx: Map<string, string>): { section: string; text: string; refs: string[] }[] {
  const out: { section: string; text: string; refs: string[] }[] = [];
  let section = "Lead";
  const stack: string[] = [];
  const body = wt.replace(/\{\{\s*Infobox[\s\S]*?\n\}\}/i, "");
  for (const para of body.split(/\n+/)) {
    const h = para.match(/^(==+)\s*(.+?)\s*\1\s*$/);
    if (h) { stack.length = Math.max(0, h[1].length - 2); stack.push(h[2]); section = stack.join(" > "); continue; }
    if (/^[{|!*#:;]/.test(para.trim()) || para.trim().length < 40) continue;
    // split on sentence ends that are followed by a capital, keeping trailing refs with the sentence
    const parts = para.split(/(?<=\.(?:\s*<ref[^>]*\/>|\s*<ref[\s\S]*?<\/ref>)*)\s+(?=[A-Z])/);
    for (const p of parts) {
      const c = cleanValue(p, idx);
      if (c.text.length > 30) out.push({ section, text: c.text, refs: c.refs });
    }
  }
  return out;
}

const ENG = { hp: 0.7457, bhp: 0.7457, PS: 0.7355, kW: 1, cv: 0.7355, CV: 0.7355 } as Record<string, number>;

export function firstPowerKw(s: string): number | undefined {
  const m = s.replace(/,(?=\d{3})/g, "").match(/(\d{2,4}(?:\.\d)?)\s*(kW|PS|hp|bhp|cv|CV)\b/);
  return m ? Math.round(Number(m[1]) * ENG[m[2]]) : undefined;
}
export function firstTorqueNm(s: string): number | undefined {
  const t = s.replace(/,(?=\d{3})/g, "");
  const m = t.match(/(\d{2,4}(?:\.\d)?)\s*(N·m|Nm|N⋅m)/) ;
  if (m) return Math.round(Number(m[1]));
  const f = t.match(/(\d{2,4}(?:\.\d)?)\s*lb·ft/);
  return f ? Math.round(Number(f[1]) * 1.35582) : undefined;
}
export function firstMassKg(s: string): number | undefined {
  const t = s.replace(/,(?=\d{3})/g, "");
  const r = t.match(/(\d{3,4})\s*[-–]\s*\d{3,4}\s*kg\b/);
  if (r) return Number(r[1]);
  const m = t.match(/(\d{3,4}(?:\.\d)?)\s*kg\b/);
  if (m) return Math.round(Number(m[1]));
  const l = t.match(/(\d{3,4})\s*lb\b/);
  return l ? Math.round(Number(l[1]) * 0.4536) : undefined;
}
export function firstDisplacementCc(s: string): number | undefined {
  const t = s.replace(/,(?=\d{3})/g, "");
  const c = t.match(/(\d{3,4})\s*cc\b/);
  if (c) return Number(c[1]);
  const l = t.match(/(\d{1,2}\.\d{1,2})\s*L\b/);
  return l ? Math.round(Number(l[1]) * 1000) : undefined;
}
export function mm(s: string): number | undefined {
  const t = s.replace(/,(?=\d{3})/g, "");
  const m = t.match(/(\d{3,4}(?:\.\d)?)\s*mm\b/);
  if (m) return Math.round(Number(m[1]));
  const i = t.match(/(\d{2,3}(?:\.\d)?)\s*in\b/);
  return i ? Math.round(Number(i[1]) * 25.4) : undefined;
}

/** Rows of two-column specification tables (`! label` / `| value`), with the section they sit in.
 *  Tables with more than one value column compare variants and are skipped entirely. */
export function specRows(wt: string, idx: Map<string, string>): { section: string; group: string; label: string; value: Cleaned }[] {
  const out: { section: string; group: string; label: string; value: Cleaned }[] = [];
  const stack: string[] = [];
  const lines = wt.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const h = lines[i].match(/^(==+)\s*(.+?)\s*\1\s*$/);
    if (h) { stack.length = Math.max(0, h[1].length - 2); stack.push(h[2]); continue; }
    if (!/^\s*\{\|/.test(lines[i])) continue;
    const tbl: string[] = [];
    let depth = 0;
    for (; i < lines.length; i++) {
      if (/^\s*\{\|/.test(lines[i])) depth++;
      if (/^\s*\|\}/.test(lines[i])) { depth--; if (depth === 0) break; }
      tbl.push(lines[i]);
    }
    if (tbl.slice(1).some((l) => /^\s*\{\|/.test(l))) continue; // nested tables: skip
    const rows = tbl.join("\n").split(/\n\s*\|-[^\n]*/).slice(1);
    const parsed: { head: string[]; data: string[] }[] = [];
    let multi = false;
    for (const r of rows) {
      const head: string[] = [], data: string[] = [];
      for (const l of r.split("\n").map((x) => x.trim()).filter(Boolean)) {
        if (l.startsWith("!")) head.push(...l.slice(1).split("!!"));
        else if (l.startsWith("|") && !l.startsWith("|+")) data.push(...l.slice(1).split("||"));
      }
      if (data.length > 1) multi = true;
      parsed.push({ head, data });
    }
    if (multi) continue;
    const strip = (c: string) => c.replace(/^[^|[\]{}]*?(?:style|colspan|rowspan|scope|align)\s*=[^|]*\|/i, "");
    let group = "";
    for (const r of parsed) {
      if (r.head.length === 1 && r.data.length === 0) { group = cleanValue(strip(r.head[0]), idx).text; continue; }
      if (r.head.length !== 1 || r.data.length !== 1) continue;
      out.push({ section: stack.join(" > ") || "Lead", group, label: cleanValue(strip(r.head[0]), idx).text, value: cleanValue(strip(r.data[0]), idx) });
    }
  }
  return out;
}
