"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { LabMeta, PartMeta, RigMeta } from "@/lib/lab/meta";
import { MAT_LABEL } from "@/lib/lab/meta";
import type { Basis, Flow } from "@/lib/lab/types";
import { cycleDeg, strokeOf, type Stroke } from "@/lib/anatomy/kinematics";
import type { BodyMode, LabSceneState } from "./lab-canvas";

const LabCanvas = dynamic(() => import("./lab-canvas"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-[12px] text-steel">Loading the 3D model…</div>,
});

const BASIS: Record<Basis, { label: string; text: string; cls: string }> = {
  documented: { label: "Documented", text: "This part's presence, type and arrangement are stated by the manufacturer or a reliable source.", cls: "bg-graphite text-white" },
  approximate: { label: "Approximate", text: "The part is documented; its shape, size or exact position is drawn from reference images and published dimensions.", cls: "bg-ice text-signal-deep" },
  conceptual: { label: "Conceptual", text: "Representative: the part must exist, but its design is not publicly documented.", cls: "border border-platinum-2 text-steel" },
};
const STROKE: Record<Stroke, { label: string; cls: string }> = {
  intake: { label: "Intake", cls: "bg-[#d9e0e3] text-graphite" },
  compression: { label: "Compression", cls: "bg-[#c9cacb] text-graphite" },
  power: { label: "Power", cls: "bg-signal text-white" },
  exhaust: { label: "Exhaust", cls: "bg-[#6f5b4b] text-white" },
};
const SPEEDS = [
  { label: "1/100", f: 0.01 },
  { label: "1/25", f: 0.04 },
  { label: "1/5", f: 0.2 },
];

function stageLabels(rig: RigMeta) {
  const by = new Map<number, Map<string, number>>();
  for (const p of rig.parts) {
    if (!p.ex || (p.ex[0] === 0 && p.ex[1] === 0 && p.ex[2] === 0)) continue;
    const st = p.stage ?? 1;
    const asm = rig.assemblies.find((a) => a.id === p.group)?.name ?? p.group;
    if (!by.has(st)) by.set(st, new Map());
    const m = by.get(st)!;
    m.set(asm, (m.get(asm) ?? 0) + 1);
  }
  const out: Record<number, string> = {};
  for (const [st, m] of by) out[st] = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n).join(", ");
  return out;
}

export default function LabViewer({ lab, initialTab = "vehicle" }: { lab: LabMeta; initialTab?: "vehicle" | "engine" }) {
  const ev = lab.powertrain === "electric";
  const [tab, setTab] = useState<"vehicle" | "engine">(initialTab);
  const rig = tab === "vehicle" ? lab.vehicle : lab.engine;
  const [selected, setSelected] = useState<string>();
  const [hover, setHover] = useState<string>();
  const [bodyMode, setBodyMode] = useState<BodyMode>("solid");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [explode, setExplode] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [engineOn, setEngineOn] = useState(true);
  const [rpm, setRpm] = useState(lab.engine.kin?.idle ?? 1000);
  const [speed, setSpeed] = useState(SPEEDS[0].f);
  const [showFlows, setShowFlows] = useState(false);
  const [mode, setMode] = useState<string>();
  const [resetKey, setResetKey] = useState(0);
  const [focusKey, setFocusKey] = useState(0);
  const [near, setNear] = useState(false);
  const [theta, setTheta] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  const explodeRef = useRef(0);
  const thetaRef = useRef(0);
  const wheelRef = useRef(0);
  const runRef = useRef({ engine: true, degPerSec: 0, wheels: false });
  useLayoutEffect(() => { explodeRef.current = explode; }, [explode]);
  useLayoutEffect(() => {
    runRef.current = { engine: tab === "engine" && engineOn && !!rig.kin, degPerSec: (rpm / 60) * 360 * speed, wheels: (tab === "vehicle" && !!mode) || (tab === "engine" && !rig.kin && engineOn) };
  }, [tab, engineOn, rig.kin, rpm, speed, mode]);

  // Lazy: the WebGL scene and its GLB load only when the viewer approaches the viewport.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Explode playback: ease towards the far end over about six seconds.
  useEffect(() => {
    if (!playing) return;
    let raf = 0, last = performance.now();
    const dir = explodeRef.current >= 0.999 ? -1 : 1;
    const step = (t: number) => {
      const dt = (t - last) / 1000; last = t;
      const next = Math.min(1, Math.max(0, explodeRef.current + (dir * dt) / 6));
      setExplode(next);
      if ((dir > 0 && next >= 1) || (dir < 0 && next <= 0)) { setPlaying(false); return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // Four-stroke strip refresh (cheap DOM update, independent of the WebGL frame rate).
  useEffect(() => {
    if (tab !== "engine" || !rig.kin) return;
    const id = setInterval(() => setTheta(thetaRef.current), 120);
    return () => clearInterval(id);
  }, [tab, rig.kin]);

  const switchTab = (t: "vehicle" | "engine") => { setTab(t); setSelected(undefined); setHidden(new Set()); setExplode(0); setPlaying(false); setMode(undefined); setShowFlows(false); };
  const partById = useMemo(() => new Map(rig.parts.map((p) => [p.id, p])), [rig]);
  const sel = selected ? partById.get(selected) : undefined;
  const stages = useMemo(() => stageLabels(rig), [rig]);
  const curStage = Math.min(8, Math.max(1, Math.ceil(explode * 8)));

  const modeFlows = useMemo(() => {
    const m = lab.modes.find((x) => x.id === mode);
    return m ? new Set(m.flows) : undefined;
  }, [lab.modes, mode]);
  const flows: Flow[] = useMemo(() => {
    if (modeFlows) return rig.flows.filter((f) => modeFlows.has(f.id));
    return showFlows ? rig.flows : [];
  }, [rig.flows, modeFlows, showFlows]);

  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of rig.parts) counts.set(p.group, (counts.get(p.group) ?? 0) + 1);
    return rig.assemblies.filter((a) => counts.has(a.id)).map((a) => ({ ...a, n: counts.get(a.id)! }));
  }, [rig]);
  const [openGroup, setOpenGroup] = useState<string>();

  const onSelect = useCallback((id?: string) => setSelected(id), []);
  const onHover = useCallback((id?: string) => setHover(id), []);
  const s: LabSceneState = { rig, explodeRef, thetaRef, wheelRef, runRef, selected, onSelect, onHover, bodyMode, hidden, flows, resetKey, focusKey };

  const toggleGroup = (g: string) => setHidden((h) => { const n = new Set(h); if (n.has(g)) n.delete(g); else n.add(g); return n; });
  const kin = rig.kin;
  const firing = kin ? kin.firingOrder.map((i) => kin.cylinders.find((c) => c.index === i)!).filter(Boolean) : [];

  return (
    <div ref={box} data-lab-viewer={initialTab} className="overflow-hidden rounded-[6px] border border-platinum bg-white">
      {/* Mode tabs */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-platinum px-4 py-3 sm:px-5">
        <div role="tablist" aria-label="3D model" className="flex gap-1 rounded-full bg-porcelain p-1">
          {([["vehicle", "Vehicle anatomy"], ["engine", ev ? "Electric powertrain" : "Engine"]] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => switchTab(k)} className={`rounded-full px-4 py-1.5 text-[13px] transition-colors ${tab === k ? "bg-graphite text-white" : "text-steel hover:text-graphite"}`}>{l}</button>
          ))}
        </div>
        <p className="text-[12px] text-steel">Drag to rotate · scroll to zoom · right-drag to pan · click a part to inspect · double-click to focus</p>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Canvas */}
        <div className="relative h-[62vh] min-h-[420px] bg-[#e9e6e0]" onDoubleClick={() => selected && setFocusKey((k) => k + 1)}>
          {near ? <LabCanvas key={rig.glb} s={s} /> : <div className="grid h-full place-items-center text-[12px] text-steel">The 3D model loads as you scroll here.</div>}
          {hover && partById.get(hover) && (
            <div className="pointer-events-none absolute left-3 top-3 rounded bg-graphite/85 px-2.5 py-1 text-[12px] text-white">{partById.get(hover)!.name}</div>
          )}
          <div className="absolute right-3 top-3 flex gap-1.5">
            <button onClick={() => { setResetKey((k) => k + 1); setSelected(undefined); }} className="rounded-full border border-platinum-2 bg-white/90 px-3 py-1 text-[12px] hover:border-graphite">Reset view</button>
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 max-w-[70%] text-[11px] leading-snug text-steel">
            Conceptual 3D model built by Anatomotive from published specifications, dimensions and reference photographs. Not manufacturer CAD.
          </div>
        </div>

        {/* Side panel */}
        <aside className="max-h-[62vh] min-h-[420px] overflow-y-auto border-t border-platinum lg:border-l lg:border-t-0">
          {sel ? <PartPanel part={sel} rig={rig} lab={lab} onSelect={setSelected} onFocus={() => setFocusKey((k) => k + 1)} theta={theta} /> : (
            <div className="p-5">
              <p className="eyebrow">Assemblies</p>
              <p className="mt-2 text-[13px] leading-relaxed text-steel">Select a part in the model, or open an assembly below. Switch assemblies off to see inside.</p>
              <ul className="mt-4 divide-y divide-platinum border-y border-platinum">
                {groups.map((g) => (
                  <li key={g.id}>
                    <div className="flex items-center gap-2 py-2">
                      <button aria-label={`${hidden.has(g.id) ? "Show" : "Hide"} ${g.name}`} aria-pressed={!hidden.has(g.id)} onClick={() => toggleGroup(g.id)} className={`size-4 shrink-0 rounded-sm border ${hidden.has(g.id) ? "border-platinum-2 bg-white" : "border-graphite bg-graphite"}`} />
                      <button onClick={() => setOpenGroup(openGroup === g.id ? undefined : g.id)} className="flex flex-1 items-center justify-between text-left text-[13px]">
                        <span>{g.name}</span><span className="num text-[11px] text-titanium">{g.n}</span>
                      </button>
                    </div>
                    {openGroup === g.id && (
                      <ul className="pb-2 pl-6">
                        {rig.parts.filter((p) => p.group === g.id).map((p) => (
                          <li key={p.id}><button onClick={() => setSelected(p.id)} className="w-full py-0.5 text-left text-[12px] text-steel hover:text-signal">{p.name}</button></li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {/* Controls */}
      <div className="grid gap-4 border-t border-platinum px-4 py-4 sm:px-5 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between">
            <p className="eyebrow">Exploded view</p>
            <p className="num text-[11px] text-steel">{explode === 0 ? "Assembled" : `Stage ${curStage} of 8 · ${stages[curStage] ?? "—"}`}</p>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <button onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause explode animation" : "Play explode animation"} className="grid size-9 shrink-0 place-items-center rounded-full bg-graphite text-white hover:bg-signal">
              {playing ? <svg width="12" height="12" viewBox="0 0 12 12"><rect x="2" y="1" width="3" height="10" fill="currentColor" /><rect x="7" y="1" width="3" height="10" fill="currentColor" /></svg> : <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z" fill="currentColor" /></svg>}
            </button>
            <input type="range" min={0} max={1} step={0.001} value={explode} onChange={(e) => { setPlaying(false); setExplode(+e.target.value); }} aria-label="Explode progress" className="w-full accent-[#9a5b24]" />
            <div className="flex shrink-0 rounded-full border border-platinum p-0.5 text-[12px]">
              <button onClick={() => { setPlaying(false); setExplode(0); }} className={`rounded-full px-2.5 py-1 ${explode === 0 ? "bg-graphite text-white" : "text-steel"}`}>Assembled</button>
              <button onClick={() => { setPlaying(false); setExplode(1); }} className={`rounded-full px-2.5 py-1 ${explode === 1 ? "bg-graphite text-white" : "text-steel"}`}>Exploded</button>
            </div>
          </div>
          {tab === "vehicle" && (
            <div className="mt-3 flex items-center gap-3 text-[12px]">
              <span className="text-steel">Bodywork</span>
              <div className="flex rounded-full border border-platinum p-0.5">
                {(["solid", "ghost", "hidden"] as const).map((m) => (
                  <button key={m} onClick={() => setBodyMode(m)} className={`rounded-full px-2.5 py-1 capitalize ${bodyMode === m ? "bg-graphite text-white" : "text-steel"}`}>{m === "ghost" ? "X-ray" : m}</button>
                ))}
              </div>
              <label className="ml-auto flex items-center gap-1.5 text-steel"><input type="checkbox" checked={showFlows} onChange={(e) => { setShowFlows(e.target.checked); setMode(undefined); if (e.target.checked) { setPlaying(false); setExplode(0); } }} className="accent-[#9a5b24]" /> Show flows</label>
            </div>
          )}
        </div>

        <div>
          {tab === "engine" && kin && (
            <>
              <div className="flex items-center justify-between">
                <p className="eyebrow">Engine running</p>
                <p className="num text-[11px] text-steel">{Math.round(rpm).toLocaleString()} rpm, shown at {SPEEDS.find((x) => x.f === speed)?.label} speed</p>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <button onClick={() => setEngineOn((o) => !o)} aria-label={engineOn ? "Stop engine animation" : "Run engine animation"} className="grid size-9 shrink-0 place-items-center rounded-full bg-graphite text-white hover:bg-signal">
                  {engineOn ? <svg width="12" height="12" viewBox="0 0 12 12"><rect x="2" y="1" width="3" height="10" fill="currentColor" /><rect x="7" y="1" width="3" height="10" fill="currentColor" /></svg> : <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z" fill="currentColor" /></svg>}
                </button>
                <input type="range" min={kin.idle} max={kin.redline} step={50} value={rpm} onChange={(e) => setRpm(+e.target.value)} aria-label="Engine speed" className="w-full accent-[#9a5b24]" />
                <div className="flex shrink-0 rounded-full border border-platinum p-0.5 text-[12px]">
                  {SPEEDS.map((x) => <button key={x.label} onClick={() => setSpeed(x.f)} className={`num rounded-full px-2 py-1 ${speed === x.f ? "bg-graphite text-white" : "text-steel"}`}>{x.label}</button>)}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1" aria-label="Four-stroke cycle by cylinder, in firing order">
                {firing.map((c) => {
                  const st = strokeOf(cycleDeg({ fireAt: c.fireAt } as never, theta));
                  return <span key={c.index} title={`Cylinder ${c.index}: ${STROKE[st].label}`} className={`num rounded px-1.5 py-0.5 text-[10px] ${STROKE[st].cls}`}>{c.index}</span>;
                })}
                <span className="ml-2 flex flex-wrap gap-2 text-[10px] text-steel">
                  {(Object.keys(STROKE) as Stroke[]).map((k) => <span key={k} className="flex items-center gap-1"><span className={`inline-block size-2 rounded-sm ${STROKE[k].cls}`} />{STROKE[k].label}</span>)}
                </span>
              </div>
              <label className="mt-2 flex items-center gap-1.5 text-[12px] text-steel"><input type="checkbox" checked={showFlows} onChange={(e) => setShowFlows(e.target.checked)} className="accent-[#9a5b24]" /> Show air, exhaust, oil and torque paths</label>
            </>
          )}
          {tab === "engine" && !kin && (
            <>
              <p className="eyebrow">Powertrain</p>
              <div className="mt-2 flex items-center gap-3 text-[12px]">
                <button onClick={() => setEngineOn((o) => !o)} className="rounded-full bg-graphite px-3 py-1.5 text-white hover:bg-signal">{engineOn ? "Pause motors" : "Run motors"}</button>
                <label className="flex items-center gap-1.5 text-steel"><input type="checkbox" checked={showFlows} onChange={(e) => { setShowFlows(e.target.checked); setMode(undefined); }} className="accent-[#9a5b24]" /> Show energy and coolant paths</label>
              </div>
            </>
          )}
          {lab.modes.length > 0 && (tab === "vehicle" || !kin) && (
            <div className={tab === "engine" ? "mt-3" : ""}>
              <p className="eyebrow">{ev ? "Energy and torque" : "Hybrid modes"}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {lab.modes.map((m) => (
                  <button key={m.id} onClick={() => { setMode(mode === m.id ? undefined : m.id); setPlaying(false); setExplode(0); }} aria-pressed={mode === m.id} className={`rounded-full border px-3 py-1 text-[12px] ${mode === m.id ? "border-graphite bg-graphite text-white" : "border-platinum text-steel hover:border-graphite hover:text-graphite"}`}>{m.label}</button>
                ))}
              </div>
              <p className="mt-2 min-h-[2.5em] text-[12px] leading-relaxed text-steel">{lab.modes.find((m) => m.id === mode)?.text ?? "Choose a mode to see where energy and torque go."}</p>
            </div>
          )}
          {tab === "vehicle" && lab.modes.length === 0 && (
            <p className="text-[12px] leading-relaxed text-steel">Open the <button className="text-signal underline-offset-2 hover:underline" onClick={() => switchTab("engine")}>engine</button> to see it run, with each cylinder&apos;s four-stroke cycle.</p>
          )}
        </div>
      </div>
      {kin && tab === "engine" && (
        <p className="border-t border-platinum px-5 py-3 text-[11px] leading-relaxed text-titanium">Bore, stroke, cylinder layout and redline are this engine&apos;s published values. {kin.notes.filter(Boolean).join(" ")} Animation slowed so motion is visible.</p>
      )}
    </div>
  );
}

function Row({ h, t }: { h: string; t?: string }) {
  return t ? <div><dt className="eyebrow">{h}</dt><dd className="mt-1 text-[13px] leading-relaxed">{t}</dd></div> : null;
}

function PartPanel({ part, rig, lab, onSelect, onFocus, theta }: { part: PartMeta; rig: RigMeta; lab: LabMeta; onSelect: (id?: string) => void; onFocus: () => void; theta: number }) {
  const k = lab.knowledge[part.kind];
  const n = lab.notes[part.id] ?? lab.notes[part.kind];
  const b = BASIS[n?.basis ?? part.basis];
  const asm = rig.assemblies.find((a) => a.id === part.group);
  const application = n?.application ?? part.note;
  const srcs = (n?.source ?? []).map((id) => lab.sources.find((s) => s.id === id)).filter(Boolean);
  const related = (k?.related ?? []).flatMap((kind) => rig.parts.filter((p) => p.kind === kind).slice(0, 2)).filter((p) => p.id !== part.id).slice(0, 6);
  const cylIdx = part.anim && "cyl" in part.anim ? part.anim.cyl : undefined;
  const cyl = cylIdx && rig.kin ? rig.kin.cylinders.find((c) => c.index === cylIdx) : undefined;
  return (
    <div className="p-5">
      <button onClick={() => onSelect(undefined)} className="text-[12px] text-steel hover:text-graphite">← All assemblies</button>
      <h3 className="mt-3 text-[20px] font-semibold leading-tight tracking-tight">{part.name}</h3>
      <p className="mt-1 text-[12px] text-steel">{asm?.name ?? part.group}{k?.title && k.title.toLowerCase() !== part.name.toLowerCase() ? ` · ${k.title}` : ""}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span title={b.text} className={`rounded-full px-2.5 py-0.5 text-[11px] ${b.cls}`}>{b.label}</span>
        <button onClick={onFocus} className="text-[12px] text-signal hover:underline">Focus camera</button>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-titanium">{b.text}</p>
      {cyl && <p className="mt-3 rounded bg-porcelain px-2.5 py-1.5 text-[12px]">Cylinder {cyl.index}: <strong>{STROKE[strokeOf(cycleDeg({ fireAt: cyl.fireAt } as never, theta))].label}</strong> stroke</p>}
      <dl className="mt-4 space-y-4">
        <Row h="In this car" t={application} />
        <Row h="Function" t={k?.function} />
        <Row h="Working principle" t={k?.principle} />
        <Row h="Why it matters" t={k?.significance} />
        <Row h="Effect on performance" t={k?.performance} />
        <div>
          <dt className="eyebrow">Material</dt>
          <dd className="mt-1 text-[13px] leading-relaxed">{n?.materials ?? <>{MAT_LABEL[part.mat]} <span className="text-titanium">(as rendered; not confirmed for this car)</span></>}</dd>
        </div>
      </dl>
      {srcs.length > 0 && (
        <div className="mt-4">
          <p className="eyebrow">Sources</p>
          <ul className="mt-1 space-y-1">{srcs.map((s) => <li key={s!.id}><a href={s!.url} target="_blank" rel="noreferrer" className="text-[12px] text-signal hover:underline">{s!.publisher}: {s!.title}</a></li>)}</ul>
        </div>
      )}
      {related.length > 0 && (
        <div className="mt-4">
          <p className="eyebrow">Related parts</p>
          <div className="mt-2 flex flex-wrap gap-1.5">{related.map((p) => <button key={p.id} onClick={() => onSelect(p.id)} className="rounded-full border border-platinum px-2.5 py-1 text-[12px] hover:border-graphite">{p.name}</button>)}</div>
        </div>
      )}
    </div>
  );
}
