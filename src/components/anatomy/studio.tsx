"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AnatomyModel, Part } from "@/lib/anatomy/build";
import { labelOf } from "@/lib/anatomy/build";
import { ONTOLOGY, SYSTEM_LABEL, type System } from "@/lib/anatomy/ontology";
import { cycleDeg, meanPistonSpeed, strokeOf, valveLift } from "@/lib/anatomy/kinematics";
import type { PartStyle, SceneState } from "./scene";
import { CrankSlider2D } from "./crank2d";

const Scene = dynamic(() => import("./scene"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-[12px] text-steel">Preparing the 3D scene…</div> });

export interface VehicleNotes {
  name: string;
  accuracy: { title: string; body: string; short: string };
  engineName?: string;
  strokeMm?: number;
  boreMm?: number;
  displacementCc?: number;
  cylinders?: number;
  powerKw?: number;
  massKg?: number;
  basisNote: string;
  facts?: Record<string, string[]>; // documented, sourced statements keyed by ontology def
}

type Mode = "showroom" | "exterior" | "interior" | "underbody" | "engine" | "chassis" | "transparent" | "xray" | "exploded" | "electrical" | "aero" | "cooling" | "isolation" | "simulation";
const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: "showroom", label: "Showroom", hint: "Assembled, studio light" },
  { id: "exterior", label: "Exterior", hint: "Orbit the body" },
  { id: "interior", label: "Interior", hint: "Driver's seat view" },
  { id: "underbody", label: "Underbody", hint: "From below" },
  { id: "engine", label: "Engine", hint: "Powertrain focus" },
  { id: "chassis", label: "Chassis", hint: "Body removed" },
  { id: "transparent", label: "Transparent body", hint: "Glass bodywork" },
  { id: "xray", label: "X-ray", hint: "See-through structure" },
  { id: "exploded", label: "Exploded", hint: "Assemblies separated" },
  { id: "electrical", label: "Electrical", hint: "Power & signals" },
  { id: "aero", label: "Aerodynamic", hint: "Educational airflow" },
  { id: "cooling", label: "Cooling", hint: "Heat & oil" },
  { id: "isolation", label: "Isolation", hint: "Selected part only" },
  { id: "simulation", label: "Working simulation", hint: "Running mechanism" },
];

export default function Studio({ model, notes }: { model: AnatomyModel; notes: VehicleNotes }) {
  const byId = useMemo(() => new Map(model.parts.map((p) => [p.id, p])), [model]);
  const kids = useMemo(() => {
    const m = new Map<string, Part[]>();
    for (const p of model.parts) if (p.parent) { if (!m.has(p.parent)) m.set(p.parent, []); m.get(p.parent)!.push(p); }
    return m;
  }, [model]);
  const subtree = (id: string) => {
    const out = new Set<string>([id]);
    const walk = (x: string) => kids.get(x)?.forEach((c) => { out.add(c.id); walk(c.id); });
    walk(id);
    return out;
  };
  const ancestors = (id: string) => { const a: string[] = []; let c = byId.get(id); while (c?.parent) { a.push(c.parent); c = byId.get(c.parent); } return a; };

  const [mode, setMode] = useState<Mode>("showroom");
  const [selected, setSelected] = useState<string>();
  const [isolated, setIsolated] = useState<string>();
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [explode, setExplode] = useState(0);
  const [asmExplode, setAsmExplode] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [removed, setRemoved] = useState<{ wheel: boolean; panel: boolean; roof: boolean }>({ wheel: false, panel: false, roof: false });
  const [expanded, setExpanded] = useState<Set<string>>(new Set(["vehicle", "powertrain"]));
  const [query, setQuery] = useState("");
  const [depth, setDepth] = useState<"beginner" | "engineering">("beginner");
  const [playing, setPlaying] = useState(false);
  const [rpm, setRpm] = useState(1200);
  const [speed, setSpeed] = useState(0.1);
  const [cam, setCam] = useState({ pos: [model.dims.L * 1.35, model.dims.H * 1.7, model.dims.L * 1.45] as [number, number, number], target: [0, model.dims.H * 0.4, 0] as [number, number, number], key: 0 });
  const [focusKey, setFocusKey] = useState(0);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [readout, setReadout] = useState(0);
  const thetaRef = useRef(0);
  const wheelRef = useRef(0);
  const reduced = useRef(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser-only state after hydration
    try { const c = document.createElement("canvas"); setWebgl(!!(c.getContext("webgl2") || c.getContext("webgl"))); } catch { setWebgl(false); }
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  // Studio clock: θ advances at rpm × playback speed (negative = rewind). Driven by rAF.
  useEffect(() => {
    let raf = 0, last = performance.now(), acc = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (playing) {
        const dθ = (rpm / 60) * 360 * dt * speed;
        thetaRef.current = (thetaRef.current + dθ + 7200) % 720;
        wheelRef.current += (dθ * Math.PI) / 180 / 4;
        acc += dt; if (acc > 0.1) { acc = 0; setReadout(thetaRef.current); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, rpm, speed]);

  const { L, H } = model.dims;
  const applyMode = (m: Mode) => {
    setMode(m);
    if (m === "exploded") setExplode(1); else if (mode === "exploded") setExplode(0);
    if (m === "simulation") { setPlaying(!reduced.current); }
    const k = cam.key + 1;
    const views: Partial<Record<Mode, [[number, number, number], [number, number, number]]>> = {
      showroom: [[L * 1.35, H * 1.7, L * 1.45], [0, H * 0.4, 0]],
      exterior: [[-L * 1.1, H * 1.1, -L * 1.1], [0, H * 0.45, 0]],
      interior: [[-0.35, H * 0.82, model.dims.W * 0.22], [L * 0.45, H * 0.7, model.dims.W * 0.22]],
      underbody: [[0.6, -1.8, 1.4], [0, 0.2, 0]],
      engine: [[L * 0.55, H * 1.6, L * 0.45], [L * 0.22, H * 0.4, 0]],
      chassis: [[L * 1.1, H * 2.2, L * 1.1], [0, 0.3, 0]],
      exploded: [[L * 1.9, H * 3.4, L * 2.0], [0, H * 0.8, 0]],
      simulation: [[L * 0.42, H * 1.1, L * 0.3], [L * 0.22, H * 0.4, 0]],
      aero: [[0, H * 1.2, L * 1.6], [0, H * 0.5, 0]],
    };
    const v = views[m];
    if (v) setCam({ pos: v[0], target: v[1], key: k });
    if (m === "interior") setRemoved((r) => ({ ...r, roof: false }));
  };

  const iso = isolated ? subtree(isolated) : null;
  const sel = selected ? subtree(selected) : null;
  const styleOf = (p: Part): PartStyle => {
    let visible = !hidden.has(p.id) && !ancestors(p.id).some((a) => hidden.has(a));
    if (p.removable && removed[p.removable]) visible = false;
    if (iso && !iso.has(p.id)) visible = false;
    if (mode === "isolation" && sel && !sel.has(p.id)) visible = false;
    let opacity = 1;
    const sys = p.system as System;
    const bodyish = sys === "body" || sys === "aero";
    const focus: Partial<Record<Mode, System[]>> = { engine: ["engine", "ev", "transmission"], electrical: ["electrical", "ev"], cooling: ["cooling"], simulation: ["engine", "ev", "transmission", "drivetrain", "wheels"] };
    if (mode === "chassis" && (bodyish || sys === "interior")) visible = false;
    if (mode === "underbody" && bodyish && p.id !== "splitter" && p.id !== "diffuser") opacity = 0.25;
    if (mode === "transparent" && bodyish) opacity = 0.12;
    if (mode === "interior" && (p.id === "roof" || p.id.startsWith("door-") || p.id === "windscreen")) opacity = 0.08;
    if (focus[mode]) { if (!focus[mode]!.includes(sys)) opacity = bodyish ? 0.06 : 0.18; }
    if (sel && !sel.has(p.id) && mode !== "isolation") opacity = Math.min(opacity, 0.16);
    return { visible, opacity, highlight: !!sel?.has(p.id), xray: mode === "xray" };
  };

  const sceneState: SceneState = {
    styleOf, explode, assemblyExplode: asmExplode, open, selected,
    onSelect: (id) => { setSelected(id); if (id) setExpanded((e) => new Set([...e, ...ancestors(id)])); },
    thetaRef, wheelRef, camera: cam, focusKey, airflow: mode === "aero", floor: mode !== "underbody",
  };

  const reset = () => {
    setMode("showroom"); setSelected(undefined); setIsolated(undefined); setHidden(new Set()); setExplode(0); setAsmExplode({});
    setOpen({}); setRemoved({ wheel: false, panel: false, roof: false }); setPlaying(false); thetaRef.current = 0; setReadout(0);
    setCam((c) => ({ pos: [L * 1.35, H * 1.7, L * 1.45], target: [0, H * 0.4, 0], key: c.key + 1 }));
  };

  const ql = query.trim().toLowerCase();
  const results = ql.length > 1
    ? [...model.parts.filter((p) => p.name.toLowerCase().includes(ql)), ...model.parts.filter((p) => !p.name.toLowerCase().includes(ql) && (ONTOLOGY[p.def]?.name ?? "").toLowerCase().includes(ql))].slice(0, 12)
    : [];
  const locate = (id: string) => { sceneState.onSelect(id); setFocusKey((k) => k + 1); setQuery(""); };

  const topAssemblies = kids.get("vehicle") ?? [];
  const selPart = selected ? byId.get(selected) : undefined;
  const engine = model.engine;

  return (
    <div className="grid h-[calc(100dvh-56px)] grid-rows-[auto_1fr] bg-porcelain lg:grid-cols-[300px_1fr_380px] lg:grid-rows-1">
      {/* Left: modes, assembly controls, hierarchy */}
      <aside className="order-2 overflow-y-auto border-r border-platinum bg-white p-4 text-[13px] lg:order-1" aria-label="Inspection controls">
        <p className="eyebrow mb-2">Inspection mode</p>
        <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="Inspection mode">
          {MODES.map((m) => (
            <button key={m.id} role="radio" aria-checked={mode === m.id} onClick={() => applyMode(m.id)} title={m.hint}
              className={`rounded-md px-2 py-1.5 text-left text-[12px] transition-colors ${mode === m.id ? "bg-graphite text-white" : "bg-porcelain hover:bg-ice"}`}>
              {m.label}
            </button>
          ))}
        </div>
        {mode === "isolation" && !selected && <p className="mt-2 text-[11px] text-amber">Select a component to isolate it.</p>}

        <div className="mt-5">
          <label className="eyebrow flex justify-between" htmlFor="explode">Explosion <span className="num">{Math.round(explode * 100)}%</span></label>
          <input id="explode" type="range" min={0} max={1} step={0.01} value={explode} onChange={(e) => setExplode(Number(e.target.value))} className="mt-2 w-full accent-[#8c5f35]" />
          <details className="mt-2">
            <summary className="cursor-pointer text-[12px] text-steel">Per-assembly explosion</summary>
            <div className="mt-2 space-y-2">
              {topAssemblies.map((a) => (
                <label key={a.id} className="block text-[11px]">
                  <span className="flex justify-between"><span>{a.name}</span><span className="num text-steel">{Math.round((asmExplode[a.id] ?? 1) * 100)}%</span></span>
                  <input type="range" min={0} max={2} step={0.05} value={asmExplode[a.id] ?? 1} onChange={(e) => setAsmExplode((s) => ({ ...s, [a.id]: Number(e.target.value) }))} className="w-full accent-[#8c5f35]" aria-label={`${a.name} explosion`} />
                </label>
              ))}
            </div>
          </details>
        </div>

        <div className="mt-5">
          <p className="eyebrow mb-2">Open & remove</p>
          <div className="flex flex-wrap gap-1">
            {([["door-l", "Left door"], ["door-r", "Right door"], ["bonnet", "Bonnet"], ["boot", "Boot"]] as const).map(([k, l]) => (
              <Toggle key={k} on={!!open[k]} onClick={() => setOpen((o) => ({ ...o, [k]: !o[k] }))}>{open[k] ? `Close ${l.toLowerCase()}` : `Open ${l.toLowerCase()}`}</Toggle>
            ))}
            <Toggle on={removed.wheel} onClick={() => setRemoved((r) => ({ ...r, wheel: !r.wheel }))}>{removed.wheel ? "Refit wheels" : "Remove wheels"}</Toggle>
            <Toggle on={removed.panel} onClick={() => setRemoved((r) => ({ ...r, panel: !r.panel }))}>{removed.panel ? "Refit panels" : "Remove body panels"}</Toggle>
            <Toggle on={removed.roof} onClick={() => setRemoved((r) => ({ ...r, roof: !r.roof }))}>{removed.roof ? "Refit roof" : "Remove roof"}</Toggle>
          </div>
          <button onClick={reset} className="mt-3 w-full rounded-md border border-platinum py-1.5 hover:border-graphite">Reset to assembled state</button>
        </div>

        <div className="mt-5">
          <label className="eyebrow" htmlFor="comp-search">Find a component</label>
          <input id="comp-search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && results[0]) locate(results[0].id); }}
            placeholder="e.g. crankshaft, caliper" className="mt-2 w-full rounded-md border border-platinum bg-porcelain px-3 py-1.5" />
          {query.trim().length > 1 && (
            <ul className="mt-1 max-h-48 overflow-y-auto rounded-md border border-platinum">
              {results.length === 0 && <li className="px-3 py-2 text-steel">No component by that name in this vehicle&apos;s anatomy.</li>}
              {results.map((r) => <li key={r.id}><button onClick={() => locate(r.id)} className="w-full px-3 py-1.5 text-left hover:bg-ice">{r.name}</button></li>)}
            </ul>
          )}
        </div>

        <div className="mt-5">
          <p className="eyebrow mb-2">Mechanical hierarchy · {model.parts.length} components</p>
          <Tree id="vehicle" byId={byId} kids={kids} expanded={expanded} setExpanded={setExpanded} selected={selected} onSelect={locate} hidden={hidden}
            toggleHidden={(id) => setHidden((h) => { const n = new Set(h); if (n.has(id)) n.delete(id); else n.add(id); return n; })} level={0} />
        </div>
      </aside>

      {/* Centre: viewport */}
      <section className="relative order-1 min-h-[52vh] lg:order-2" aria-label="3D viewport">
        {webgl === false ? (
          <div className="h-full overflow-y-auto p-6">
            <p className="eyebrow">2D inspection (WebGL unavailable on this device)</p>
            <p className="mt-2 max-w-lg text-[13px] text-steel">The hierarchy, component explanations and the crank–piston animation below still work without 3D.</p>
            {engine && <div className="mt-6 max-w-md"><CrankSlider2D r={engine.r} l={engine.l} theta={readout} /></div>}
          </div>
        ) : webgl ? (
          <Scene model={model} s={sceneState} />
        ) : null}
        <div className="pointer-events-none absolute left-4 top-4 max-w-sm rounded-md border border-platinum bg-white/90 p-3 text-[11px] backdrop-blur">
          <p className="font-medium text-graphite">{notes.accuracy.title}</p>
          <p className="mt-1 text-steel">{notes.accuracy.body}</p>
        </div>
        {(mode === "simulation" || playing) && (
          <div className="absolute inset-x-4 bottom-4 rounded-md border border-platinum bg-white/95 p-3 text-[12px] shadow-[var(--shadow-soft)] backdrop-blur">
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={() => setPlaying(!playing)} className="rounded-full bg-graphite px-4 py-1.5 text-white">{playing ? "Pause" : "Play"}</button>
              <button onClick={() => { thetaRef.current = (thetaRef.current - 10 + 720) % 720; setReadout(thetaRef.current); }} className="rounded-full border border-platinum px-3 py-1.5" aria-label="Step back 10 degrees">−10°</button>
              <button onClick={() => { thetaRef.current = (thetaRef.current + 10) % 720; setReadout(thetaRef.current); }} className="rounded-full border border-platinum px-3 py-1.5" aria-label="Step forward 10 degrees">+10°</button>
              <label className="flex items-center gap-2">RPM <input type="range" min={600} max={9000} step={100} value={rpm} onChange={(e) => setRpm(Number(e.target.value))} className="w-32 accent-[#8c5f35]" /><span className="num w-12">{rpm}</span></label>
              <label className="flex items-center gap-2">Playback <input type="range" min={-0.5} max={1} step={0.01} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-28 accent-[#8c5f35]" /><span className="num w-14">{speed < 0 ? "rewind " : ""}{Math.abs(speed).toFixed(2)}×</span></label>
              <span className="num text-steel">θ = {readout.toFixed(0)}°</span>
            </div>
            {engine && (
              <div className="mt-2 flex flex-wrap gap-1">
                {engine.cylinders3d.map((c) => {
                  const cy = cycleDeg(c, readout); const st = strokeOf(cy);
                  return <span key={c.index} className={`num rounded px-1.5 py-0.5 text-[10px] ${st === "power" ? "bg-signal text-white" : "bg-porcelain text-steel"}`} title={`in ${valveLift(cy, "in").toFixed(2)} · ex ${valveLift(cy, "ex").toFixed(2)}`}>{c.index}:{st}</span>;
                })}
              </div>
            )}
            <p className="mt-2 text-[10px] text-steel">
              Educational kinematic simulation: piston position follows x = r·cosφ + √(l² − r²sin²φ) from one crank angle, valves follow representative cam timing, and the combustion pulse is shown at firing TDC. It is not a validated engineering simulation.
              {notes.strokeMm ? ` Mean piston speed at ${rpm} rpm from the sourced ${notes.strokeMm} mm stroke: ${meanPistonSpeed(notes.strokeMm, rpm).toFixed(1)} m/s.` : ""}
            </p>
          </div>
        )}
      </section>

      {/* Right: component panel */}
      <aside className="order-3 overflow-y-auto border-l border-platinum bg-white p-5 text-[13px]" aria-label="Component information" aria-live="polite">
        {!selPart ? (
          <div>
            <p className="eyebrow">Anatomy of</p>
            <h2 className="display mt-2 text-4xl">{notes.name}</h2>
            <p className="mt-3 text-steel">{notes.basisNote}</p>
            {engine && <p className="mt-3">Generated architecture: <strong>{labelOf(engine)}</strong>{engine.firingOrder.length > 1 && <> · firing order {engine.firingOrder.join("-")}</>}</p>}
            <div className="mt-5">
              <p className="eyebrow mb-2">Assumptions in this model</p>
              <ul className="list-disc space-y-1 pl-4 text-[12px] text-steel">{model.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
            </div>
            <p className="mt-5 text-[12px] text-steel">Click any part in the viewport or the hierarchy to inspect it. Press Escape to clear the selection.</p>
          </div>
        ) : (
          <ComponentPanel part={selPart} notes={notes} engineLabel={engine ? labelOf(engine) : undefined} depth={depth} setDepth={setDepth}
            onIsolate={() => setIsolated(isolated === selPart.id ? undefined : selPart.id)} isolated={isolated === selPart.id}
            onHide={() => setHidden((h) => new Set([...h, selPart.id]))} onFocus={() => setFocusKey((k) => k + 1)} onClose={() => setSelected(undefined)}
            onExplodeAsm={() => { const top = [selPart.id, ...ancestors(selPart.id)].reverse()[1] ?? selPart.id; setAsmExplode((s) => ({ ...s, [top]: 1.6 })); setExplode((x) => Math.max(x, 0.6)); }}
            childrenParts={kids.get(selPart.id) ?? []} onSelect={locate} parent={selPart.parent ? byId.get(selPart.parent) : undefined} />
        )}
      </aside>
      <KeyHandler onEscape={() => { setSelected(undefined); setIsolated(undefined); }} />
    </div>
  );
}

function KeyHandler({ onEscape }: { onEscape: () => void }) {
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === "Escape") onEscape(); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); });
  return null;
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button aria-pressed={on} onClick={onClick} className={`rounded-full border px-2.5 py-1 text-[11px] ${on ? "border-graphite bg-graphite text-white" : "border-platinum hover:border-graphite"}`}>{children}</button>;
}

function Tree(props: { id: string; byId: Map<string, Part>; kids: Map<string, Part[]>; expanded: Set<string>; setExpanded: (f: (s: Set<string>) => Set<string>) => void; selected?: string; onSelect: (id: string) => void; hidden: Set<string>; toggleHidden: (id: string) => void; level: number }) {
  const { id, byId, kids, expanded, setExpanded, selected, onSelect, hidden, toggleHidden, level } = props;
  const p = byId.get(id)!;
  const ch = kids.get(id) ?? [];
  const isOpen = expanded.has(id);
  return (
    <div>
      <div className={`group flex items-center gap-1 rounded px-1 ${selected === id ? "bg-ice text-signal-deep" : "hover:bg-porcelain"}`} style={{ paddingLeft: level * 10 }}>
        {ch.length ? (
          <button aria-label={isOpen ? `Collapse ${p.name}` : `Expand ${p.name}`} aria-expanded={isOpen} onClick={() => setExpanded((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; })} className="w-4 text-titanium">{isOpen ? "▾" : "▸"}</button>
        ) : <span className="w-4" />}
        <button onClick={() => onSelect(id)} className={`flex-1 truncate py-0.5 text-left text-[12px] ${hidden.has(id) ? "text-titanium line-through" : ""}`}>{p.name}</button>
        {id !== "vehicle" && <button onClick={() => toggleHidden(id)} className="text-[10px] text-titanium opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label={`${hidden.has(id) ? "Show" : "Hide"} ${p.name}`}>{hidden.has(id) ? "show" : "hide"}</button>}
      </div>
      {isOpen && ch.map((c) => <Tree key={c.id} {...props} id={c.id} level={level + 1} />)}
    </div>
  );
}

function ComponentPanel({ part, notes, engineLabel, depth, setDepth, onIsolate, isolated, onHide, onFocus, onClose, onExplodeAsm, childrenParts, onSelect, parent }: {
  part: Part; notes: VehicleNotes; engineLabel?: string; depth: "beginner" | "engineering"; setDepth: (d: "beginner" | "engineering") => void;
  onIsolate: () => void; isolated: boolean; onHide: () => void; onFocus: () => void; onClose: () => void; onExplodeAsm: () => void; childrenParts: Part[]; onSelect: (id: string) => void; parent?: Part;
}) {
  const d = ONTOLOGY[part.def] ?? ONTOLOGY.vehicle;
  const specific = vehicleSpecific(part, notes, engineLabel);
  const rows: [string, string][] = [
    ["Function", d.function], ["Working principle", d.principle], ["Materials (typical)", d.materials], ["Position", d.position],
    ["Connected to", d.connects.join(", ") || "—"], ["Movement", d.motion], ["Forces acting", d.forces], ["If it fails", d.failure], ["Maintenance", d.maintenance], ["How designs differ", d.varies],
    ...(d.science ? ([["Science", d.science]] as [string, string][]) : []),
  ];
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{SYSTEM_LABEL[part.system]}{parent && <> · in <button className="underline" onClick={() => onSelect(parent.id)}>{parent.name}</button></>}</p>
          <h2 className="mt-1 text-[22px] leading-tight tracking-[-0.01em]">{part.name}</h2>
        </div>
        <button onClick={onClose} aria-label="Close component panel" className="text-titanium hover:text-graphite">✕</button>
      </div>
      <div className="mt-3 flex flex-wrap gap-1">
        <button onClick={onFocus} className="rounded-full border border-platinum px-2.5 py-1 text-[11px] hover:border-graphite">Focus camera</button>
        <button onClick={onIsolate} aria-pressed={isolated} className={`rounded-full border px-2.5 py-1 text-[11px] ${isolated ? "border-graphite bg-graphite text-white" : "border-platinum hover:border-graphite"}`}>{isolated ? "Show all" : "Isolate"}</button>
        <button onClick={onHide} className="rounded-full border border-platinum px-2.5 py-1 text-[11px] hover:border-graphite">Hide</button>
        {childrenParts.length > 0 && <button onClick={onExplodeAsm} className="rounded-full border border-platinum px-2.5 py-1 text-[11px] hover:border-graphite">Separate assembly</button>}
      </div>
      <div className="mt-4 inline-flex rounded-full border border-platinum p-0.5 text-[11px]" role="radiogroup" aria-label="Explanation depth">
        {(["beginner", "engineering"] as const).map((k) => <button key={k} role="radio" aria-checked={depth === k} onClick={() => setDepth(k)} className={`rounded-full px-3 py-1 capitalize ${depth === k ? "bg-graphite text-white" : "text-steel"}`}>{k}</button>)}
      </div>
      <p className="mt-3 text-[14px] leading-relaxed">{depth === "beginner" ? d.beginner : d.engineering}</p>
      {part.note && <p className="mt-3 rounded-md border border-[#f3d9b5] bg-[#fff7ed] p-2 text-[12px] text-amber">{part.note}</p>}
      {specific.length > 0 && (
        <div className="mt-4 rounded-md border border-[#e3d3bf] bg-ice p-3">
          <p className="eyebrow mb-1 text-signal-deep">This vehicle (from sourced data)</p>
          <ul className="space-y-1 text-[12px]">{specific.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      )}
      {childrenParts.length > 0 && (
        <div className="mt-4">
          <p className="eyebrow mb-1">Sub-components · click to go deeper</p>
          <ul className="flex flex-wrap gap-1">{childrenParts.map((c) => <li key={c.id}><button onClick={() => onSelect(c.id)} className="rounded border border-platinum px-2 py-0.5 text-[11px] hover:border-signal hover:text-signal">{c.name}</button></li>)}</ul>
        </div>
      )}
      {depth === "engineering" && (part.def === "piston" || part.def === "conrod" || part.def === "crankshaft") && notes.strokeMm == null && null}
      {(part.def === "piston" || part.def === "conrod" || part.def === "crankshaft" || part.def === "cylinder") && (
        <div className="mt-4"><p className="eyebrow mb-1">Slider-crank diagram</p><CrankSlider2D r={0.038} l={0.13} theta={-1} /></div>
      )}
      <dl className="mt-5 divide-y divide-platinum border-y border-platinum">
        {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[110px_1fr] gap-2 py-2"><dt className="text-[11px] text-steel">{k}</dt><dd className="text-[12px]">{v}</dd></div>)}
      </dl>
      <p className="mt-4 text-[11px] text-steel">
        Source of the general explanation: Anatomotive editorial (general automotive engineering knowledge). It is not vehicle-specific and has not yet been peer-reviewed. Vehicle-specific figures above come from the sourced records on the vehicle page.
      </p>
    </div>
  );
}

function vehicleSpecific(part: Part, n: VehicleNotes, engineLabel?: string): string[] {
  const out: string[] = [];
  const engineDefs = ["engine", "block", "head", "cylinder", "piston", "rings", "ring", "conrod", "crankshaft", "camshaft", "valve_in", "valve_ex", "mainbearings", "ice_principle"];
  if (engineDefs.includes(part.def) && n.engineName) out.push(`Documented engine: ${n.engineName}${n.cylinders ? ` (${n.cylinders} cylinders)` : ""}.`);
  if (part.def === "engine" && engineLabel) out.push(`Anatomy generated as: ${engineLabel}.`);
  if (["cylinder", "piston", "rings", "ring"].includes(part.def) && n.boreMm) out.push(`Sourced bore: ${n.boreMm} mm.`);
  if (["crankshaft", "conrod", "piston"].includes(part.def) && n.strokeMm) out.push(`Sourced stroke: ${n.strokeMm} mm → crank radius ${(n.strokeMm / 2).toFixed(1)} mm (computed).`);
  if (part.def === "cylinder" && n.boreMm && n.strokeMm) out.push(`Swept volume per cylinder: ${((Math.PI / 4) * (n.boreMm / 10) ** 2 * (n.strokeMm / 10)).toFixed(0)} cc (computed from π/4·b²·s).`);
  if (part.def === "engine" && n.displacementCc) out.push(`Sourced displacement: ${n.displacementCc.toLocaleString()} cc.`);
  if ((part.def === "engine" || part.def === "motor") && n.powerKw) out.push(`Sourced power: ${Math.round(n.powerKw)} kW (${Math.round(n.powerKw / 0.7457)} hp).`);
  if (part.def === "vehicle" && n.massKg) out.push(`Sourced mass: ${Math.round(n.massKg)} kg (basis not stated by source).`);
  for (const f of n.facts?.[part.def] ?? []) out.push(f);
  if (part.def === "disc" && n.massKg) out.push(`Kinetic energy to dissipate from 100 km/h at the sourced mass: ${Math.round((0.5 * n.massKg * (100 / 3.6) ** 2) / 1000)} kJ (computed).`);
  return out;
}
