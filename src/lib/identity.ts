// Manufacturer page personality. These are original design treatments of this site (type, rhythm,
// tone), not reproductions of any brand's trademarks, logos or official colours.
import type { Manufacturer } from "./types";

export interface Identity {
  headline: string; // classes for the marque name
  tone: string; // background treatment
  accent: string; // hex of a restrained ink used for rules/numbers on this page
  mood: string; // one-line design intent shown in the page's colophon
}

const BY_SLUG: Record<string, Partial<Identity>> = {
  ferrari: { headline: "display italic text-[clamp(4rem,12vw,11rem)]", accent: "#9f1d20", mood: "Theatrical serif, warm porcelain, a single deep-red rule." },
  "rolls-royce": { headline: "display text-[clamp(3.5rem,10vw,9rem)] tracking-[0.04em] uppercase", accent: "#3b3a52", mood: "Hushed capitals, generous whitespace, aubergine ink." },
  koenigsegg: { headline: "font-mono uppercase tracking-[0.3em] text-[clamp(2.2rem,6vw,5rem)] font-light", accent: "#0f172a", mood: "Engineering-drawing restraint: monospaced, gridded, exact." },
  toyota: { headline: "font-sans font-medium tracking-[-0.03em] text-[clamp(3.5rem,10vw,9rem)]", accent: "#52525b", mood: "Calm, rational sans-serif; production-engineering clarity." },
  porsche: { headline: "font-sans font-semibold tracking-[0.12em] uppercase text-[clamp(3rem,9vw,8rem)]", accent: "#27272a", mood: "Wide-tracked capitals, strict horizontal rhythm." },
  lamborghini: { headline: "font-sans font-black uppercase tracking-[-0.04em] text-[clamp(3.5rem,11vw,10rem)] skew-x-[-8deg]", accent: "#8a6d1c", mood: "Angular, compressed, faceted — a heavier, sharper voice." },
  bugatti: { headline: "display text-[clamp(4rem,12vw,11rem)]", accent: "#1e3a8a", mood: "Classical serif proportions with deep blue ink." },
  pagani: { headline: "display italic text-[clamp(4rem,12vw,11rem)] tracking-[0.02em]", accent: "#6b5b4b", mood: "Artisan serif italics; crafted, sculptural." },
  mclaren: { headline: "font-sans font-semibold tracking-[-0.04em] text-[clamp(3.5rem,11vw,10rem)]", accent: "#9a4a12", mood: "Aerodynamic, tight, technical sans." },
  bentley: { headline: "display uppercase tracking-[0.08em] text-[clamp(3rem,9vw,8rem)]", accent: "#3f4a3a", mood: "Engraved capitals, club-room calm." },
};

const BY_COUNTRY: Record<string, Partial<Identity>> = {
  Italy: { headline: "display italic text-[clamp(3.5rem,10vw,9rem)]", accent: "#7f1d1d", mood: "Italian marques: expressive serif italics." },
  Germany: { headline: "font-sans font-semibold uppercase tracking-[0.06em] text-[clamp(3rem,9vw,8rem)]", accent: "#27272a", mood: "German marques: disciplined grotesk capitals." },
  "United Kingdom": { headline: "display text-[clamp(3.5rem,10vw,9rem)]", accent: "#1e3a5f", mood: "British marques: classic serif." },
  Japan: { headline: "font-sans font-light tracking-[-0.02em] text-[clamp(3.5rem,10vw,9rem)]", accent: "#3f3f46", mood: "Japanese marques: light, precise, quiet." },
  "United States of America": { headline: "font-sans font-extrabold tracking-[-0.03em] text-[clamp(3.5rem,10vw,9rem)]", accent: "#1e3a8a", mood: "American marques: bold, broad sans." },
  France: { headline: "display text-[clamp(3.5rem,10vw,9rem)] tracking-[0.01em]", accent: "#1e40af", mood: "French marques: elegant serif." },
  Sweden: { headline: "font-sans font-normal tracking-[0.02em] text-[clamp(3.5rem,10vw,9rem)]", accent: "#334155", mood: "Swedish marques: Nordic, airy sans." },
  "People's Republic of China": { headline: "font-sans font-medium tracking-[-0.02em] text-[clamp(3.5rem,10vw,9rem)]", accent: "#7f1d1d", mood: "Chinese marques: contemporary, technological sans." },
  India: { headline: "font-sans font-semibold tracking-[-0.02em] text-[clamp(3.5rem,10vw,9rem)]", accent: "#9a3412", mood: "Indian marques: confident sans." },
};

const DEFAULT: Identity = {
  headline: "font-sans font-medium tracking-[-0.03em] text-[clamp(3.2rem,9vw,8rem)]",
  tone: "bg-white",
  accent: "#2563EB",
  mood: "House style.",
};

export function identityOf(m: Manufacturer): Identity {
  const country = m.countries[0]?.name ?? "";
  return { ...DEFAULT, ...(BY_COUNTRY[country] ?? {}), ...(BY_SLUG[m.slug] ?? {}) };
}
