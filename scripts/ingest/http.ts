// Polite HTTP client for research sources: identifies itself, throttles, retries with backoff,
// and caches every raw response on disk so interrupted runs resume without re-fetching.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const USER_AGENT =
  "AnatomotiveResearchBot/0.1 (non-commercial educational automobile encyclopedia; respects robots and rate limits)";
const CACHE_DIR = join(process.cwd(), "data", "raw");
const lastHit = new Map<string, number>();

export async function politeFetch(
  url: string,
  init: RequestInit & { minIntervalMs?: number; cacheKey?: string; noCache?: boolean } = {},
): Promise<string> {
  const host = new URL(url).host;
  const key = createHash("sha1").update(init.cacheKey ?? url + String(init.body ?? "")).digest("hex");
  const cacheFile = join(CACHE_DIR, host, key + ".txt");
  if (!init.noCache && existsSync(cacheFile)) return readFileSync(cacheFile, "utf8");

  const minInterval = init.minIntervalMs ?? 1500;
  for (let attempt = 0; attempt < 6; attempt++) {
    const wait = (lastHit.get(host) ?? 0) + minInterval - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastHit.set(host, Date.now());
    try {
      const res = await fetch(url, {
        ...init,
        headers: { "User-Agent": USER_AGENT, ...(init.headers ?? {}) },
        signal: AbortSignal.timeout(90_000),
      });
      if (res.status === 429 || res.status >= 500) {
        const retryAfter = Number(res.headers.get("retry-after")) || 2 ** attempt * 5;
        console.warn(`  ${host} ${res.status}; retrying in ${retryAfter}s`);
        await new Promise((r) => setTimeout(r, retryAfter * 1000));
        continue;
      }
      if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
      const text = await res.text();
      mkdirSync(join(CACHE_DIR, host), { recursive: true });
      writeFileSync(cacheFile, text);
      return text;
    } catch (err) {
      if (attempt === 5) throw err;
      console.warn(`  ${host} error (${(err as Error).message}); retrying`);
      await new Promise((r) => setTimeout(r, 2 ** attempt * 3000));
    }
  }
  throw new Error("unreachable");
}
