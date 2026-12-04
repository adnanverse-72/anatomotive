"use client";
/* eslint-disable react-hooks/immutability -- three.js scene objects are mutated per frame inside useFrame by design */
// Interactive exploded view of a vehicle's engineering-visualisation model (GLB built by
// scripts/blender/build_vehicle.py). Every node carries glTF extras: group, label, def, fact, schematic, explode.
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { ONTOLOGY } from "@/lib/anatomy/ontology";
import type { Engineering } from "@/lib/engineering";
import { FIELD_LABEL } from "@/lib/engineering";

const GROUPS: [string, string][] = [
  ["body", "Body panels"], ["aero", "Aerodynamics"], ["interior", "Interior"], ["wheels", "Wheels & tyres"], ["brakes", "Brakes"],
  ["suspension", "Suspension"], ["steering", "Steering"], ["engine", "Engine"], ["exhaust", "Exhaust"], ["transmission", "Transmission"],
  ["drivetrain", "Drivetrain"], ["electric", "Electric drive"], ["cooling", "Cooling"], ["chassis", "Chassis"],
];
// Order in which systems move out, so the teardown reads from the outside in.
const DELAY: Record<string, number> = { body: 0, aero: 0.05, interior: 0.12, wheels: 0.18, brakes: 0.24, suspension: 0.28, steering: 0.28, cooling: 0.32, exhaust: 0.36, engine: 0.4, electric: 0.4, transmission: 0.44, drivetrain: 0.44, chassis: 0 };
const DEF_ALIAS: Record<string, string> = {
  tyre: "wheel", knuckle: "upright", wishbone: "controlarm", pushrod: "controlarm", emotor: "motor", battery: "pack", halfshaft: "driveshaft",
  propshaft: "driveshaft", manifold: "exhaust", throttle: "intake", rack: "steering", seat: "seats", underbody: "aero", diffuser: "aero",
  splitter: "aero", wing: "aero", drs: "aero", gearbox: "transmission", hv: "harness", catalyst: "catalyst",
};
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

interface Part { obj: THREE.Object3D; base: THREE.Vector3; ex: THREE.Vector3; group: string; label: string; meshes: THREE.Mesh[] }
interface Info { label: string; group: string; def?: string; fact?: string; schematic?: boolean; note?: string }

function Model({ url, prog, hidden, selected, onSelect, run, ev }: {
  url: string; prog: React.MutableRefObject<number>; hidden: Set<string>; selected: string | null; onSelect: (i: Info | null) => void; run: boolean; ev: boolean;
}) {
  const { scene } = useGLTF(url);
  const { parts, pistons, spinners, cables } = useMemo(() => {
    const parts: Part[] = [];
    const pistons: { o: THREE.Object3D; axis: THREE.Vector3; phase: number }[] = [];
    const spinners: THREE.Object3D[] = [];
    const cables: THREE.MeshStandardMaterial[] = [];
    scene.traverse((o) => {
      const u = o.userData as Record<string, unknown>;
      if (o instanceof THREE.Mesh) {
        o.material = (o.material as THREE.Material).clone();
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.name.startsWith("hv-cable")) cables.push(o.material as THREE.MeshStandardMaterial);
      }
      if (!u.group) return;
      const ex = Array.isArray(u.explode) ? new THREE.Vector3(...(u.explode as number[])) : new THREE.Vector3();
      const meshes: THREE.Mesh[] = [];
      o.traverse((m) => { if (m instanceof THREE.Mesh) meshes.push(m); });
      parts.push({ obj: o, base: o.position.clone(), ex, group: String(u.group), label: String(u.label), meshes });
      if (u.def === "piston") pistons.push({ o, axis: new THREE.Vector3(0, 1, 0).applyQuaternion(o.quaternion), phase: 0 });
      if (o.name.startsWith("turbine-wheel") || o.name.startsWith("turbo-compressor") || o.name === "crankshaft") spinners.push(o);
    });
    pistons.forEach((p, i) => { p.phase = (i * Math.PI * 4) / Math.max(pistons.length, 1); });
    return { parts, pistons, spinners, cables };
  }, [scene]);
  const pistonBase = useMemo(() => new Map(pistons.map((p) => [p.o, p.o.position.clone()])), [pistons]);

  useEffect(() => {
    for (const p of parts) {
      const hide = hidden.has(p.group);
      p.obj.visible = !hide;
      const on = selected !== null && p.label === selected;
      for (const m of p.meshes) {
        const mat = m.material as THREE.MeshStandardMaterial;
        if (!mat.emissive) continue;
        mat.emissive.set(on ? "#8c5f35" : "#000000");
        mat.emissiveIntensity = on ? 0.55 : 0;
        const ghost = run && p.group === "body";
        mat.transparent = ghost || mat.userData.wasTransparent || m.name.startsWith("body-glass");
        mat.userData.wasTransparent ??= mat.transparent;
        mat.opacity = ghost ? 0.12 : m.name.startsWith("body-glass") ? 0.45 : 1;
        mat.depthWrite = !ghost;
      }
    }
  }, [parts, hidden, selected, run]);

  useFrame((st, dt) => {
    const p = prog.current;
    for (const part of parts) {
      const d = DELAY[part.group] ?? 0.3;
      const local = ease(Math.min(Math.max((p - d) / (1 - 0.45), 0), 1));
      part.obj.position.copy(part.base).addScaledVector(part.ex, local);
    }
    if (run) {
      const t = st.clock.elapsedTime;
      for (const pi of pistons) {
        const b = pistonBase.get(pi.o)!;
        pi.o.position.copy(b).addScaledVector(pi.axis, Math.sin(t * 7 + pi.phase) * 0.03);
      }
      for (const s of spinners) s.rotateY(dt * (s.name === "crankshaft" ? 7 : 40));
      for (const c of cables) { c.emissive?.set("#f97316"); c.emissiveIntensity = 0.6 + 0.6 * Math.sin(t * 6); }
    } else {
      for (const pi of pistons) {
        const b = pistonBase.get(pi.o)!;
        if (!pi.o.position.equals(b) && prog.current < 1e-6) pi.o.position.copy(b);
      }
      for (const c of cables) c.emissiveIntensity = 0;
    }
    void ev;
  });

  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    let o: THREE.Object3D | null = e.object;
    while (o && !o.userData.label) o = o.parent;
    if (!o) return;
    const u = o.userData as Record<string, unknown>;
    onSelect({ label: String(u.label), group: String(u.group), def: u.def as string, fact: u.fact as string, schematic: !!u.schematic, note: u.note as string });
  };
  return <primitive object={scene} onClick={click} onPointerMissed={() => onSelect(null)} />;
}

function Driver({ prog, target, playing, setPlaying, setShown }: { prog: React.MutableRefObject<number>; target: number; playing: boolean; setPlaying: (b: boolean) => void; setShown: (n: number) => void }) {
  const last = useRef(-1);
  useFrame((_, dt) => {
    if (!playing) return;
    const dir = Math.sign(target - prog.current);
    prog.current = Math.min(1, Math.max(0, prog.current + dir * dt * 0.28));
    if ((dir > 0 && prog.current >= target) || (dir < 0 && prog.current <= target) || dir === 0) { prog.current = target; setPlaying(false); }
    const r = Math.round(prog.current * 100);
    if (r !== last.current) { last.current = r; setShown(prog.current); }
  });
  return null;
}

function Rig({ resetKey }: { resetKey: number }) {
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null;
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    camera.position.set(5.4, 2.6, 5.6);
    controls?.target.set(0, 0.5, 0);
    controls?.update();
  }, [resetKey, camera, controls]);
  return null;
}

export default function ExplodedView({ slug, name, eng, url: urlProp }: { slug: string; name: string; eng: Engineering; url?: string }) {
  const prog = useRef(0);
  const [shown, setShown] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [target, setTarget] = useState(1);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [info, setInfo] = useState<Info | null>(null);
  const [run, setRun] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [present, setPresent] = useState<Set<string> | null>(null);
  const ev = eng.powertrain === "bev";
  const url = urlProp ?? `/models/${slug}.glb`;

  useEffect(() => {
    // Which systems this model actually contains (for the toggles).
    let alive = true;
    useGLTF.preload(url);
    fetch(url).then((r) => r.arrayBuffer()).then((buf) => {
      const dv = new DataView(buf);
      const len = dv.getUint32(12, true);
      const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, len)));
      const gs = new Set<string>((json.nodes ?? []).map((n: { extras?: { group?: string } }) => n.extras?.group).filter(Boolean));
      if (alive) setPresent(gs);
    }).catch(() => {});
    return () => { alive = false; };
  }, [url]);

  const go = (t: number) => { setTarget(t); setPlaying(true); };
  const scrub = (v: number) => { setPlaying(false); prog.current = v; setShown(v); };
  const toggle = (g: string) => setHidden((h) => { const n = new Set(h); if (n.has(g)) n.delete(g); else n.add(g); return n; });

  const def = info?.def ? ONTOLOGY[DEF_ALIAS[info.def] ?? info.def] : undefined;
  const fact = info?.fact ? eng.fields[info.fact] : undefined;
  const src = fact ? eng.sources[fact.source] : undefined;

  return (
    <div className="grid overflow-hidden border border-platinum bg-[#f4f2ee] lg:grid-cols-[1fr_360px]">
      <div className="relative">
        <div className="h-[52svh] min-h-[340px] lg:h-[680px]">
        <Canvas shadows dpr={[1, 1.75]} camera={{ position: [5.4, 2.6, 5.6], fov: 32, near: 0.05, far: 80 }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <color attach="background" args={["#f4f2ee"]} />
          <ambientLight intensity={0.35} />
          <directionalLight position={[5, 8, 4]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} />
          <Environment resolution={256}>
            <Lightformer intensity={2} position={[0, 5, -6]} scale={[12, 3, 1]} />
            <Lightformer intensity={1.2} position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
            <Lightformer intensity={1.2} position={[6, 2, 2]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
          </Environment>
          <Suspense fallback={null}>
            <Model url={url} prog={prog} hidden={hidden} selected={info?.label ?? null} onSelect={setInfo} run={run} ev={ev} />
          </Suspense>
          <ContactShadows position={[0, -0.001, 0]} opacity={0.35} scale={14} blur={2.4} far={4} />
          <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={1.2} maxDistance={16} target={[0, 0.5, 0]} />
          <Driver prog={prog} target={target} playing={playing} setPlaying={setPlaying} setShown={setShown} />
          <Rig resetKey={resetKey} />
        </Canvas>
        </div>
        <div className="pointer-events-none absolute left-3 top-3 max-w-[85%] lg:max-w-[70%] rounded-sm bg-white/85 px-2.5 py-1.5 text-[11px] leading-snug text-steel">
          Engineering visualisation of the {name}, built from cited specifications. Proportions follow published dimensions; shapes are not factory CAD.
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-platinum bg-white p-2 text-[12px] lg:absolute lg:inset-x-3 lg:bottom-3 lg:rounded-sm lg:border-0 lg:bg-white/92 lg:shadow-sm">
          <button type="button" onClick={() => (playing ? setPlaying(false) : go(shown >= 0.999 ? 0 : 1))} className="rounded-full bg-graphite px-3 py-1.5 text-white hover:bg-black" aria-label={playing ? "Pause" : "Play"}>
            {playing ? "Pause" : shown >= 0.999 ? "Play: reassemble" : "Play: explode"}
          </button>
          <button type="button" onClick={() => go(0)} className={`rounded-full border px-3 py-1.5 ${shown < 0.01 ? "border-graphite" : "border-platinum"}`}>Assembled</button>
          <button type="button" onClick={() => go(1)} className={`rounded-full border px-3 py-1.5 ${shown > 0.99 ? "border-graphite" : "border-platinum"}`}>Exploded</button>
          <label className="flex min-w-[160px] flex-1 items-center gap-2">
            <span className="sr-only">Explosion progress</span>
            <input type="range" min={0} max={1} step={0.005} value={shown} onChange={(e) => scrub(Number(e.target.value))} className="w-full accent-[#8c5f35]" />
            <span className="num w-9 text-right text-steel">{Math.round(shown * 100)}%</span>
          </label>
          <button type="button" onClick={() => setRun((r) => !r)} className={`rounded-full border px-3 py-1.5 ${run ? "border-signal bg-ice text-signal-deep" : "border-platinum"}`}>
            {ev ? (run ? "Stop e-drive" : "Run e-drive") : run ? "Stop engine" : "Run engine"}
          </button>
          <button type="button" onClick={() => setResetKey((k) => k + 1)} className="rounded-full border border-platinum px-3 py-1.5">Reset view</button>
        </div>
      </div>

      <aside className="flex max-h-[680px] flex-col gap-5 overflow-y-auto border-t border-platinum bg-white p-5 lg:border-l lg:border-t-0">
        <div>
          <p className="eyebrow">Systems</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {GROUPS.filter(([g]) => !present || present.has(g)).map(([g, l]) => (
              <button key={g} type="button" aria-pressed={!hidden.has(g)} onClick={() => toggle(g)}
                className={`rounded-full border px-2.5 py-1 text-[12px] ${hidden.has(g) ? "border-platinum text-titanium line-through" : "border-graphite/30 text-graphite"}`}>{l}</button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-steel">Tap a system to hide it. Click any part in the model to inspect it.</p>
        </div>
        {run && (
          <p className="border-l-2 border-signal pl-3 text-[12px] leading-relaxed text-steel">
            {ev ? "E-drive mode: the high-voltage cabling pulses to show power flowing from the battery through the inverters to the motors. The motion is illustrative; there is no combustion engine in this car."
                : "Engine mode: the body turns translucent, pistons move with evenly spaced phases and the turbo wheels spin. The timing is illustrative, not this engine's firing order."}
          </p>
        )}
        {info ? (
          <div>
            <p className="eyebrow">{GROUPS.find(([g]) => g === info.group)?.[1] ?? info.group}</p>
            <h3 className="display mt-1 text-2xl leading-tight">{info.label}</h3>
            {info.schematic && <p className="mt-2 rounded-sm bg-[#fff6e6] px-2.5 py-1.5 text-[12px] text-[#7a4b00]">Placement or shape not published. Drawn as a placeholder, not as {name} engineering.</p>}
            {info.note && <p className="mt-2 text-[12px] text-steel">{info.note}</p>}
            {fact && (
              <div className="mt-4 border border-platinum p-3">
                <p className="eyebrow">{name}: {FIELD_LABEL[info.fact!] ?? info.fact}</p>
                <p className="mt-1 text-[15px]">{String(fact.value)}</p>
                <blockquote className="mt-2 border-l-2 border-platinum pl-2 text-[12px] italic text-steel">“{fact.quote}”</blockquote>
                <p className="mt-1.5 text-[11px] text-steel">
                  {fact.confidence === "verified" ? "Verified" : fact.confidence === "reported" ? "Reported (secondary source)" : "Derived"} ·{" "}
                  {src && <a className="underline" href={src.url} target="_blank" rel="noreferrer">{src.title}</a>}
                </p>
                {fact.note && <p className="mt-1 text-[11px] text-steel">{fact.note}</p>}
              </div>
            )}
            {def && (
              <div className="mt-4 space-y-2 text-[13px] leading-relaxed">
                <p><span className="eyebrow mr-1">What it does</span>{def.function}</p>
                <p><span className="eyebrow mr-1">How</span>{def.principle}</p>
                <p className="text-steel">{def.engineering}</p>
                <p><span className="eyebrow mr-1">Materials</span>{def.materials}</p>
                {def.connects.length > 0 && <p><span className="eyebrow mr-1">Connects to</span>{def.connects.join(", ")}</p>}
                <p className="text-[11px] text-titanium">General engineering explanation (Anatomotive editorial), not specific to this car.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="text-[13px] leading-relaxed text-steel">
            <p className="eyebrow">What you are looking at</p>
            <p className="mt-2">Every part is named and grouped by system. Parts tied to a published fact show the quote and its source. Parts whose position is not published are marked as placeholders when you select them.</p>
            {eng.notStated.length > 0 && <p className="mt-3">Not published in the sources consulted: {eng.notStated.join(", ")}.</p>}
          </div>
        )}
      </aside>
    </div>
  );
}
