"use client";
// Scroll-driven opening: rotate → approach → lights → panels separate → systems annotated →
// reassemble. The car is Anatomotive's original reference maquette, not a real model.
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildAnatomy } from "@/lib/anatomy/build";
import type { SceneState } from "@/components/anatomy/scene";

const Scene = dynamic(() => import("@/components/anatomy/scene"), { ssr: false });

const CHAPTERS = [
  { at: 0.0, title: "Every automobile, from bodywork…", body: "A sourced encyclopedia of the world's cars, built like a museum and run like a laboratory." },
  { at: 0.3, title: "…to bearing.", body: "Panels lift away. Each part is a separate, selectable component that you can inspect, isolate and explain." },
  { at: 0.55, title: "Systems, annotated.", body: "Engine, drivetrain, suspension, brakes, electrical and cooling, each linked to engineering explanations." },
  { at: 0.8, title: "Then back together.", body: "Every indexed vehicle gets its own anatomy laboratory, built from its documented configuration." },
];

const LABELS: { id: string; text: string; at: [number, number, number]; from: number; to: number }[] = [
  { id: "e", text: "Engine · 8 cylinders, 90° V", at: [1.2, 1.9, 0], from: 0.42, to: 0.76 },
  { id: "s", text: "Double-wishbone suspension", at: [1.35, 0.9, 1.4], from: 0.46, to: 0.76 },
  { id: "b", text: "Brake disc & caliper", at: [-1.35, 0.6, 1.4], from: 0.5, to: 0.76 },
  { id: "d", text: "Differential & drive axles", at: [-1.35, 0.1, 0], from: 0.54, to: 0.76 },
  { id: "c", text: "Cooling: radiator & fan", at: [2.2, 0.8, 0], from: 0.58, to: 0.76 },
];

export function Hero({ stats }: { stats: { vehicles: number; manufacturers: number; specs: number } }) {
  const model = useMemo(() => buildAnatomy({ kind: "ice", layout: "v", cylinders: 8, lengthMm: 4600, widthMm: 1950, heightMm: 1250, wheelbaseMm: 2700 }), []);
  const progress = useRef(0);
  const box = useRef<HTMLDivElement>(null!);
  const [p, setP] = useState(0);
  const [reduced, setReduced] = useState(false);
  const thetaRef = useRef(0), wheelRef = useRef(0);
  const labelEls = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser-only state after hydration
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const on = () => {
      const r = box.current.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const v = Math.min(1, Math.max(0, -r.top / total));
      progress.current = v;
      setP(Math.round(v * 100) / 100);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  // Explosion curve: 0 until 0.3, rises to 1 by 0.5, holds, falls to 0 by 0.9.
  const explode = p < 0.3 ? 0 : p < 0.5 ? (p - 0.3) / 0.2 : p < 0.72 ? 1 : p < 0.9 ? 1 - (p - 0.72) / 0.18 : 0;
  const s: SceneState = {
    styleOf: (part) => ({ visible: true, opacity: part.system === "body" && p > 0.45 && p < 0.8 ? 0.35 : 1, highlight: false, xray: false }),
    explode: reduced ? 0 : explode, assemblyExplode: { body: 1.2 }, open: {}, onSelect: () => {}, thetaRef, wheelRef,
    camera: { pos: [6, 2, 4], target: [0, 0.6, 0], key: 0 }, focusKey: 0, airflow: false, floor: true,
    hero: { progress, labelEls, labels: LABELS },
  };
  const chapter = [...CHAPTERS].reverse().find((c) => p >= c.at) ?? CHAPTERS[0];
  return (
    <section ref={box} className="relative h-[420vh] bg-porcelain" aria-label="Explore engineering">
      <div className="sticky top-14 h-[calc(100dvh-56px)] overflow-hidden">
        <div className="absolute inset-0 lg:left-[28%]">
          <Scene model={model} s={s} />
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
            {LABELS.map((l, i) => (
              <div key={l.id} ref={(el) => { labelEls.current[i] = el; }} className="absolute left-0 top-0 whitespace-nowrap rounded-full border border-platinum bg-white/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-graphite opacity-0 shadow-sm transition-opacity duration-300">
                <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-signal align-middle" />{l.text}
              </div>
            ))}
          </div>
        </div>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(248,249,251,0.9))]" />
        <div className="pointer-events-none absolute left-5 top-8 max-w-xl md:left-10 md:top-14">
          <p className="eyebrow">Explore engineering · interactive anatomy</p>
          <h2 key={chapter.title} className="display mt-4 text-[clamp(2.6rem,6.5vw,6.2rem)] transition-opacity duration-500">{chapter.title}</h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-steel">{chapter.body}</p>
        </div>
        <div className="absolute bottom-6 left-5 right-5 flex flex-wrap items-end justify-between gap-4 md:left-10 md:right-10">
          <dl className="flex gap-8">
            {[["Vehicles indexed", stats.vehicles], ["Manufacturers", stats.manufacturers], ["Sourced spec values", stats.specs]].map(([k, v]) => (
              <div key={k as string}><dt className="eyebrow">{k}</dt><dd className="num mt-1 text-2xl">{(v as number).toLocaleString()}</dd></div>
            ))}
          </dl>
          <div className="w-48">
            <div className="h-px w-full bg-platinum"><div className="h-px bg-graphite" style={{ width: `${p * 100}%` }} /></div>
            <p className="mt-2 text-right text-[10px] text-steel">Scroll to disassemble · original reference maquette, not a production model</p>
          </div>
        </div>
      </div>
    </section>
  );
}
