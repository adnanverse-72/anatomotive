// Static, in-Claude preview of the curated site.
// Renders pages from the running dev server with Playwright, strips scripts and controls that need the
// app server, rewrites links to hash routes and images to local files, and writes a multi-file bundle:
//   index.html (hash router) · p/<page>.html · site.css · fonts/* · m/<car>/<n>.webp · a/<car>.json · anatomy.js
// Usage: node scripts/preview/capture.mjs <outDir> [baseUrl]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const OUT = process.argv[2] ?? "/tmp/claude-0/preview-out";
const BASE = process.argv[3] ?? "http://localhost:3000";
for (const d of ["p", "fonts", "m"]) mkdirSync(join(OUT, d), { recursive: true });

// Route → page key. Anything else is not part of the preview and its links are unwrapped to text.
function keyOf(href) {
  let u;
  try { u = new URL(href, BASE); } catch { return null; }
  if (u.origin !== new URL(BASE).origin) return null;
  const p = u.pathname.replace(/\/$/, "") || "/";
  if (p === "/") return "home";
  if (p === "/cars") return "cars";
  if (p === "/stories") return "stories";
  if (p === "/credits") return "credits";
  if (p === "/progress") return "progress";
  if (p === "/compare") { const c = u.searchParams.get("cars"); return c ? "compare-" + c.split(",").join("--") : "compare"; }
  let m;
  if ((m = p.match(/^\/cars\/([a-z0-9-]+)\/anatomy$/))) return "anatomy-" + m[1];
  if ((m = p.match(/^\/cars\/([a-z0-9-]+)$/))) return "car-" + m[1];
  if ((m = p.match(/^\/stories\/([a-z0-9-]+)$/))) return "story-" + m[1];
  return null;
}
const urlOf = (key) => {
  if (key === "home") return "/";
  if (key === "compare") return "/compare?cars=ferrari-sf90-stradale,mclaren-p1,porsche-918-spyder";
  if (key.startsWith("compare-")) return "/compare?cars=" + key.slice(8).split("--").join(",");
  if (key.startsWith("anatomy-")) return `/cars/${key.slice(8)}/anatomy`;
  if (key.startsWith("car-")) return `/cars/${key.slice(4)}`;
  if (key.startsWith("story-")) return `/stories/${key.slice(6)}`;
  return "/" + key;
};

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const photos = new Set();
let css = "";
let shell = null; // header/footer HTML for anatomy pages

// Static picture of the scroll-driven teardown hero (its WebGL canvas cannot be snapshotted as HTML).
async function teardownShot() {
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  const y = await page.evaluate(() => { const s = document.querySelector('section[aria-label="Explore engineering"]'); if (!s) return null; const r = s.getBoundingClientRect(); return scrollY + r.top + (r.height - innerHeight) * 0.6; });
  if (y == null) return;
  await page.evaluate((y) => scrollTo(0, y), y);
  await page.waitForTimeout(3500);
  const buf = await page.screenshot({ type: "jpeg", quality: 78, clip: { x: 0, y: 56, width: 1440, height: 844 } });
  writeFileSync(join(OUT, "teardown.jpg"), buf);
}

async function capture(key) {
  await page.goto(BASE + urlOf(key), { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(600);
  if (!css) {
    const hrefs = await page.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.href));
    for (const h of hrefs) {
      let t = await (await fetch(h)).text();
      for (const m of [...t.matchAll(/url\("?(\.\.\/media\/[^")]+)"?\)/g)]) {
        const name = m[1].split("/").pop();
        if (!existsSync(join(OUT, "fonts", name))) writeFileSync(join(OUT, "fonts", name), Buffer.from(await (await fetch(new URL(m[1], h))).arrayBuffer()));
        t = t.split(m[1]).join("fonts/" + name);
      }
      css += t + "\n";
    }
  }
  const result = await page.evaluate(({ isAnatomy }) => {
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    // Exploded view: replaced by a placeholder that the preview's index.html mounts the real viewer into.
    for (const sec of $$("#exploded")) {
      const viewer = sec.querySelector("canvas")?.closest("div.grid") ?? [...sec.querySelectorAll("div")].find((d) => /Loading the 3D model/.test(d.textContent) && !d.children.length);
      if (viewer) { const ph = document.createElement("div"); ph.className = "grid h-[62svh] min-h-[420px] place-items-center border border-platinum bg-[#f4f2ee] text-[12px] text-steel lg:h-[680px]"; ph.textContent = "Loading the 3D model…"; viewer.replaceWith(ph); }
    }
    $$("script, nextjs-portal, next-route-announcer, [data-nextjs-toast], template, link, style, noscript").forEach((e) => e.remove());
    // Content that only works with the app server: search, unit toggle, compare tray and filters.
    $$("header form, form[role=search], aside[aria-label=Filters], [aria-label='Unit system'], [aria-label='Compare tray']").forEach((e) => e.remove());
    for (const b of $$("button")) {
      if (b.querySelector("img")) { const d = document.createElement("div"); d.className = b.className; d.append(...b.childNodes); b.replaceWith(d); }
      else b.remove();
    }
    $$("input, select, textarea").forEach((e) => e.closest("label")?.remove() ?? e.remove());
    // Desktop nav also serves small screens in the preview (the menu button needs the app).
    $$("nav[aria-label=Primary]").forEach((n) => { n.classList.remove("hidden"); n.classList.add("flex", "overflow-x-auto"); });
    // Reveal-on-scroll elements: show them.
    for (const e of $$(".opacity-0.translate-y-6")) { e.classList.remove("opacity-0", "translate-y-6"); e.classList.add("opacity-100", "translate-y-0"); }
    // Teardown hero → static picture.
    const td = document.querySelector('section[aria-label="Explore engineering"]');
    if (td) td.outerHTML = `<section aria-label="Explore engineering" class="relative bg-porcelain"><img src="teardown.jpg" alt="Exploded view of Anatomotive's reference maquette with labelled systems" class="block w-full"/><p class="px-5 py-4 text-[12px] text-steel md:px-10">In the full site this teardown is scroll-driven and interactive. Here it is a still frame. Open any car's anatomy lab for the interactive 3D version.</p></section>`;
    if (isAnatomy) {
      const main = document.querySelector("main");
      const crumb = main.firstElementChild?.outerHTML ?? "";
      main.innerHTML = crumb + '<div id="studio-root" class="min-h-[calc(100dvh-100px)]"><p class="p-6 text-[13px] text-steel">Loading the 3D anatomy lab…</p></div>';
    }
    return { body: document.body.innerHTML, links: $$("a[href]").map((a) => a.getAttribute("href")) };
  }, { isAnatomy: key.startsWith("anatomy-") });

  let html = result.body;
  // Images: next/image URLs → local resized photo files.
  html = html.replace(/\s(?:srcset|srcSet|sizes)="[^"]*"/g, "");
  html = html.replace(/src="\/_next\/image\?url=([^&"]+)[^"]*"/g, (_, u) => {
    const p = decodeURIComponent(u);
    const m = p.match(/^\/media\/([a-z0-9-]+)\/(\d+)\.webp$/);
    if (!m) return `src="${p.replace(/^\//, "")}"`;
    photos.add(`${m[1]}/${m[2]}`);
    return `src="m/${m[1]}/${m[2]}.webp"`;
  });
  html = html.replace(/src="\/media\/([a-z0-9-]+)\/(\d+)\.webp"/g, (_, s, n) => { photos.add(`${s}/${n}`); return `src="m/${s}/${n}.webp"`; });
  // Links: preview pages → #hash routes; other internal links → plain text; external links open outside.
  const found = new Set();
  html = html.replace(/<a\b([^>]*?)href="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g, (all, pre, href, post, inner) => {
    if (/^https?:\/\//.test(href) && !href.startsWith(BASE)) return `<a${pre}href="${href}"${post} target="_blank" rel="noreferrer">${inner}</a>`;
    if (href.startsWith("#")) return href === "#main" ? "" : all;
    const k = keyOf(href);
    if (!k) return `<span data-unlinked${(pre + post).replace(/\s+$/, "").replace(/class="([^"]*)"/, (_, c) => `class="${c.split(/\s+/).filter((t) => !/^(hover:|group-hover:|underline|cursor-pointer)/.test(t)).join(" ")}"`)}>${inner}</span>`;
    found.add(k);
    return `<a${pre}href="#${k}"${post}>${inner}</a>`;
  });
  // Navigation entries for sections that are not in the preview are dropped rather than shown inert.
  html = html.replace(/(<nav aria-label="Primary"[\s\S]*?<\/nav>)/, (nav) => nav.replace(/<span data-unlinked[^>]*>[^<]*<\/span>/g, ""));
  writeFileSync(join(OUT, "p", key + ".html"), html);
  return [...found];
}

// ONLY=car-a,car-b recaptures just those pages into an existing capture directory.
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
if (!ONLY) await teardownShot();
const queue = ONLY ? [...ONLY] : ["home"], seen = new Set(queue);
while (queue.length) {
  const k = queue.shift();
  const next = await capture(k);
  process.stdout.write(`${k} `);
  if (!ONLY) for (const n of next) if (!seen.has(n)) { seen.add(n); queue.push(n); }
}
writeFileSync(join(OUT, "site.css"), css);

// Photos: 1200 px WebP copies (smaller than the site's 1600 px originals).
let n = 0;
for (const p of photos) {
  const [slug, i] = p.split("/");
  const src = join("public/media", slug, i + ".webp"), dst = join(OUT, "m", slug, i + ".webp");
  if (!existsSync(src) || existsSync(dst)) continue;
  mkdirSync(join(OUT, "m", slug), { recursive: true });
  await sharp(src).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 68 }).toFile(dst);
  n++;
}
await browser.close();
console.log(`\n${seen.size} pages, ${photos.size} photos referenced (${n} new)`);
if (!ONLY) writeFileSync(join(OUT, "pages.json"), JSON.stringify([...seen]));
