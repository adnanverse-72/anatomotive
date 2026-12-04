"use client";
/* eslint-disable react-hooks/immutability -- three.js buffers and objects are mutated per frame inside useFrame by design */
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Html, Lightformer, OrbitControls, RoundedBox } from "@react-three/drei";
import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import type { AnatomyModel, Part, Mat } from "@/lib/anatomy/build";
import { crankPin, cycleDeg, pistonPin, valveLift } from "@/lib/anatomy/kinematics";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

export interface PartStyle { visible: boolean; opacity: number; highlight: boolean; xray: boolean }
export interface SceneState {
  styleOf: (p: Part) => PartStyle;
  explode: number;
  assemblyExplode: Record<string, number>;
  open: Record<string, boolean>;
  selected?: string;
  onSelect: (id?: string) => void;
  thetaRef: React.MutableRefObject<number>; // crank angle (deg), advanced by the studio clock
  wheelRef: React.MutableRefObject<number>;
  camera: { pos: [number, number, number]; target: [number, number, number]; key: number };
  focusKey: number; // bump to refocus on the selected part
  airflow: boolean;
  floor: boolean;
  hero?: { progress: React.MutableRefObject<number>; labels: { id: string; text: string; at: [number, number, number]; from: number; to: number }[] };
}

const MAT: Record<Mat, { color: string; metalness: number; roughness: number; opacity?: number; emissive?: string }> = {
  paint: { color: "#eef0f3", metalness: 0.35, roughness: 0.32 },
  glass: { color: "#9fb0c4", metalness: 0.2, roughness: 0.05, opacity: 0.45 },
  alu: { color: "#c9ccd2", metalness: 0.85, roughness: 0.32 },
  steel: { color: "#8d9199", metalness: 0.9, roughness: 0.38 },
  dark: { color: "#2a2b2e", metalness: 0.3, roughness: 0.6 },
  rubber: { color: "#1c1c1e", metalness: 0, roughness: 0.9 },
  copper: { color: "#b87333", metalness: 0.9, roughness: 0.35 },
  signal: { color: "#2563eb", metalness: 0.4, roughness: 0.35 },
  ghost: { color: "#dfe3ea", metalness: 0.2, roughness: 0.4, opacity: 0.28 },
  hot: { color: "#7c3a2d", metalness: 0.6, roughness: 0.5 },
  trim: { color: "#3a3b3f", metalness: 0.1, roughness: 0.7 },
  light: { color: "#ffffff", metalness: 0, roughness: 0.1, emissive: "#eaf2ff" },
  cell: { color: "#4b5563", metalness: 0.5, roughness: 0.4 },
};

function useGeometry(p: Part) {
  return useMemo(() => {
    const g = p.geom!;
    switch (g.kind) {
      case "box": return new THREE.BoxGeometry(...g.size);
      case "cyl": return new THREE.CylinderGeometry(g.r2 ?? g.r, g.r, g.h, g.seg ?? 24);
      case "torus": return new THREE.TorusGeometry(g.r, g.tube, 12, 48);
      case "sphere": return new THREE.SphereGeometry(g.r, 24, 16);
      case "extrude": {
        const shape = new THREE.Shape(g.pts.map(([x, y]) => new THREE.Vector2(x, y)));
        const b = g.bevel ?? 0;
        const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, g.depth - 2 * b), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 12 });
        geo.translate(0, 0, -(g.depth - 2 * b) / 2);
        geo.computeVertexNormals();
        return geo;
      }
      case "coil": {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= g.turns * 24; i++) { const t = i / 24; pts.push(new THREE.Vector3(g.r * Math.cos(t * Math.PI * 2), (t / g.turns) * g.h - g.h / 2, g.r * Math.sin(t * Math.PI * 2))); }
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), g.turns * 24, g.wire, 6, false);
      }
      default: return null;
    }
  }, [p]);
}

function PartMesh({ p, model, s }: { p: Part; model: AnatomyModel; s: SceneState }) {
  const ref = useRef<THREE.Mesh>(null!);
  const matRef = useRef<THREE.MeshPhysicalMaterial>(null!);
  const geometry = useGeometry(p);
  const st = s.styleOf(p);
  const base = MAT[p.mat ?? "alu"];
  const e = model.engine;
  const cyl = e && p.anim && "cyl" in p.anim ? e.cylinders3d.find((c) => c.index === (p.anim as { cyl: number }).cyl) : undefined;

  useFrame(() => {
    const m = ref.current;
    if (s.hero && p.mat === "light" && matRef.current) {
      // Headlamps light up as the opening sequence begins.
      const k = Math.min(1, Math.max(0, (s.hero.progress.current - 0.08) / 0.1));
      matRef.current.emissive.set("#cfe0ff");
      matRef.current.emissiveIntensity = 0.3 + k * 4;
    }
    if (!m || !p.anim) return;
    const th = s.thetaRef.current;
    const thr = (th * Math.PI) / 180;
    const rot = p.rot ?? [0, 0, 0];
    switch (p.anim.type) {
      case "crank": case "cam": {
        const a = p.anim.type === "cam" ? -thr / 2 : -thr;
        if (rot[2]) { m.rotation.order = "ZYX"; m.rotation.set(rot[0], a, rot[2]); } else m.rotation.set(rot[0], a, 0);
        break;
      }
      case "shaft": { const a = -thr * p.anim.ratio; m.rotation.order = rot[2] ? "ZYX" : "XYZ"; m.rotation.set(rot[0], a, rot[2]); break; }
      case "wheel": { m.rotation.order = "XYZ"; m.rotation.set(rot[0], s.wheelRef.current, rot[2]); break; }
      case "rotor": { m.rotation.order = "XYZ"; m.rotation.set(rot[0], thr * 1.5, 0); break; }
      case "wankel": {
        const ph = thr + p.anim.index * Math.PI; // two rotors phased 180°
        m.rotation.order = "ZYX"; m.rotation.set(0, ph / 3, rot[2]);
        m.position.set(p.pos![0], p.pos![1] + 0.015 * Math.cos(ph), p.pos![2] + 0.015 * Math.sin(ph));
        break;
      }
      case "piston": {
        if (!e || !cyl) break;
        const [x, y, z] = pistonPin(e, cyl, thr);
        const ringIdx = p.id.match(/ring(\d)$/)?.[1];
        const off = ringIdx != null ? 0.02 - Number(ringIdx) * 0.009 : 0.005;
        m.position.set(x, y + cyl.axis[1] * off, z + cyl.axis[2] * off);
        break;
      }
      case "rod": {
        if (!e || !cyl) break;
        const a = crankPin(e, cyl, thr), b = pistonPin(e, cyl, thr);
        const dy = b[1] - a[1], dz = b[2] - a[2];
        const len = Math.hypot(dy, dz);
        m.position.set(a[0], (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        m.rotation.set(Math.atan2(dz, dy), 0, 0);
        m.scale.set(1, len, 1);
        break;
      }
      case "valve": {
        if (!cyl) break;
        const l = valveLift(cycleDeg(cyl, th), p.anim.which) * 0.012;
        m.position.set(p.pos![0], p.pos![1] - cyl.axis[1] * l, p.pos![2] - cyl.axis[2] * l);
        break;
      }
      case "spark": {
        if (!cyl || !matRef.current) break;
        const c = cycleDeg(cyl, th);
        const on = c < 25 || c > 712;
        matRef.current.emissive.set(on ? "#2563eb" : st.highlight ? "#2563eb" : "#000000");
        matRef.current.emissiveIntensity = on ? 3 : st.highlight ? 0.6 : 0;
        break;
      }
    }
  });

  if (!geometry && p.geom?.kind !== "rbox") return null;
  const opacity = st.xray ? Math.min(st.opacity, 0.22) : Math.min(st.opacity, base.opacity ?? 1);
  const transparent = opacity < 0.999;
  const color = st.highlight ? "#2563eb" : st.xray ? "#93b4f5" : base.color;
  const material = (
    <meshPhysicalMaterial
      ref={matRef}
      clearcoat={p.mat === "paint" && !st.xray ? 1 : 0}
      clearcoatRoughness={0.08}
      color={color}
      metalness={st.xray ? 0 : base.metalness}
      roughness={base.roughness}
      transparent={transparent}
      opacity={opacity}
      depthWrite={!transparent}
      emissive={st.highlight ? "#1d4ed8" : base.emissive ?? "#000000"}
      emissiveIntensity={st.highlight ? 0.35 : base.emissive ? 0.6 : 0}
      wireframe={st.xray && (p.system === "body" || p.system === "interior")}
      side={transparent ? THREE.DoubleSide : THREE.FrontSide}
    />
  );
  const common = {
    position: p.anim && ["piston", "rod"].includes(p.anim.type) ? undefined : p.pos,
    rotation: p.rot ? new THREE.Euler(...p.rot) : undefined,
    castShadow: !transparent,
    onClick: (ev: ThreeEvent<MouseEvent>) => { ev.stopPropagation(); s.onSelect(p.id); },
    onPointerOver: (ev: ThreeEvent<PointerEvent>) => { ev.stopPropagation(); document.body.style.cursor = "pointer"; },
    onPointerOut: () => { document.body.style.cursor = ""; },
    userData: { partId: p.id },
  };
  if (p.geom?.kind === "rbox")
    return <RoundedBox ref={ref} args={p.geom.size} radius={Math.min(p.geom.radius, Math.min(...p.geom.size) / 2 - 0.0001)} smoothness={3} {...common}>{material}</RoundedBox>;
  return <mesh ref={ref} geometry={geometry!} {...common}>{material}</mesh>;
}

function Node({ p, model, s, tree }: { p: Part; model: AnatomyModel; s: SceneState; tree: Map<string, Part[]> }) {
  const st = s.styleOf(p);
  const g = useRef<THREE.Group>(null!);
  const hingeRef = useRef<THREE.Group>(null!);
  const top = topAssembly(p, model);
  const k = s.explode * (s.assemblyExplode[top] ?? 1);
  const target = new THREE.Vector3(...(p.explode ?? [0, 0, 0])).multiplyScalar(k);
  const openTarget = p.hinge && s.open[p.hinge.group] ? p.hinge.angle : 0;
  useFrame((_, dt) => {
    const t = 1 - Math.exp(-dt * 8);
    g.current.position.lerp(target, t);
    if (p.hinge && hingeRef.current) {
      const ax = p.hinge.axis;
      const cur = ax[1] ? hingeRef.current.rotation.y : hingeRef.current.rotation.z;
      const nxt = cur + (openTarget - cur) * t;
      if (ax[1]) hingeRef.current.rotation.y = nxt; else hingeRef.current.rotation.z = nxt;
    }
  });
  const kids = tree.get(p.id) ?? [];
  const inner = (
    <>
      {p.geom && st.visible && <PartMesh p={p} model={model} s={s} />}
      {kids.map((c) => <Node key={c.id} p={c} model={model} s={s} tree={tree} />)}
    </>
  );
  return (
    <group ref={g}>
      {p.hinge ? (
        <group position={p.hinge.pivot}>
          <group ref={hingeRef}>
            <group position={p.hinge.pivot.map((v) => -v) as [number, number, number]}>{inner}</group>
          </group>
        </group>
      ) : inner}
    </group>
  );
}

const topCache = new WeakMap<AnatomyModel, Map<string, string>>();
function topAssembly(p: Part, model: AnatomyModel) {
  let m = topCache.get(model);
  if (!m) {
    m = new Map();
    const byId = new Map(model.parts.map((x) => [x.id, x]));
    for (const x of model.parts) {
      let cur = x;
      while (cur.parent && cur.parent !== "vehicle") cur = byId.get(cur.parent)!;
      m.set(x.id, cur.id);
    }
    topCache.set(model, m);
  }
  return m.get(p.id) ?? p.id;
}

function CameraRig({ s, model }: { s: SceneState; model: AnatomyModel }) {
  const { camera, scene } = useThree();
  const controls = useThree((st) => st.controls) as unknown as OrbitControlsImpl | null;
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  useEffect(() => {
    goal.current = { pos: new THREE.Vector3(...s.camera.pos), target: new THREE.Vector3(...s.camera.target) };
  }, [s.camera.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!s.selected) return;
    // Frame the selected sub-tree: union of the world bounding boxes of its meshes.
    const ids = new Set<string>([s.selected]);
    let grew = true;
    while (grew) { grew = false; for (const p of model.parts) if (p.parent && ids.has(p.parent) && !ids.has(p.id)) { ids.add(p.id); grew = true; } }
    const box = new THREE.Box3();
    scene.traverse((o) => { if (o.userData.partId && ids.has(o.userData.partId)) box.expandByObject(o); });
    if (box.isEmpty()) return;
    const c = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const dir = camera.position.clone().sub(controls?.target ?? new THREE.Vector3()).normalize();
    goal.current = { target: c, pos: c.clone().add(dir.multiplyScalar(Math.max(size * 1.8, 0.6))) };
  }, [s.selected, s.focusKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dt) => {
    if (!goal.current || !controls) return;
    const t = 1 - Math.exp(-dt * 4);
    camera.position.lerp(goal.current.pos, t);
    controls.target.lerp(goal.current.target, t);
    controls.update();
    if (camera.position.distanceTo(goal.current.pos) < 0.005) goal.current = null;
  });
  return null;
}

function Airflow({ model }: { model: AnatomyModel }) {
  // Educational streamlines: particles advect from front to rear and rise over a smooth envelope
  // that follows the body height. Not a CFD result.
  const { L, H, W } = model.dims;
  const N = 420;
  const ref = useRef<THREE.Points>(null!);
  const { geom, seeds } = useMemo(() => {
    let x = 12345; const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648); // deterministic LCG
    const sd = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { sd[i * 3] = rnd() * 2 * L - L; sd[i * 3 + 1] = rnd() * H * 1.4; sd[i * 3 + 2] = (rnd() - 0.5) * W * 1.6; }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    return { geom: g, seeds: sd };
  }, [L, H, W]);
  useFrame((_, dt) => {
    const sd = seeds;
    const attr = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      sd[i * 3] -= dt * 2.2;
      if (sd[i * 3] < -L) sd[i * 3] = L;
      const x = sd[i * 3], y0 = sd[i * 3 + 1], z = sd[i * 3 + 2];
      const inside = Math.abs(z) < W / 2 + 0.1 && Math.abs(x) < L / 2 + 0.3;
      const bump = inside ? Math.max(0, H + 0.05 - y0) * Math.exp(-((x / (L * 0.55)) ** 4)) : 0;
      attr.setXYZ(i, x, y0 + bump, z);
    }
    attr.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geom}>
      <pointsMaterial color="#2563eb" size={0.025} transparent opacity={0.6} />
    </points>
  );
}

export default function AnatomyScene({ model, s }: { model: AnatomyModel; s: SceneState }) {
  const children = useMemo(() => {
    const m = new Map<string, Part[]>();
    for (const p of model.parts) if (p.parent) { if (!m.has(p.parent)) m.set(p.parent, []); m.get(p.parent)!.push(p); }
    return m;
  }, [model]);
  const root = model.parts.find((p) => p.id === "vehicle")!;
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: s.camera.pos, fov: 35, near: 0.02, far: 100 }} onPointerMissed={() => s.onSelect(undefined)} gl={{ antialias: true, preserveDrawingBuffer: true, alpha: true }}>
      {!s.hero && <color attach="background" args={["#f8f9fb"]} />}
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 6, 3]} intensity={1.3} castShadow shadow-mapSize={[1024, 1024]} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[6, 2, 0]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
        <Lightformer form="ring" color="#eaf2ff" intensity={2} position={[0, 2, 6]} scale={3} />
      </Environment>
      <HeroRig s={s}>
        <Node p={root} model={model} s={s} tree={children} />
      </HeroRig>
      {s.airflow && <Airflow model={model} />}
      {s.floor && s.hero && <ContactShadows position={[0, 0.001, 0]} opacity={0.4} scale={12} blur={2.4} far={3} />}
      {s.floor && !s.hero && (
        <>
          <ContactShadows position={[0, 0.001, 0]} opacity={0.35} scale={12} blur={2.4} far={3} />
          <mesh rotation-x={-Math.PI / 2} position={[0, -0.002, 0]} receiveShadow>
            <circleGeometry args={[9, 64]} />
            <meshStandardMaterial color="#ffffff" roughness={0.35} metalness={0.05} />
          </mesh>
        </>
      )}
      {!s.hero && <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={0.15} maxDistance={16} target={s.camera.target} />}
      {!s.hero && <CameraRig s={s} model={model} />}
    </Canvas>
  );
}

function HeroRig({ s, children }: { s: SceneState; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null!);
  const { camera } = useThree();
  const [, force] = useStateTick();
  useFrame(() => {
    if (!s.hero) return;
    const p = s.hero.progress.current;
    g.current.rotation.y = 0.35 + p * Math.PI * 1.2;
    const dist = 9.2 - Math.sin(Math.min(p, 0.9) * Math.PI) * 1.2;
    camera.position.set(dist * 0.8, 2.2 + Math.sin(p * Math.PI) * 2.2, dist * 0.6);
    camera.lookAt(0, 0.55 + Math.sin(p * Math.PI) * 0.5, 0);
    force();
  });
  return (
    <group ref={g}>
      {children}
      {s.hero?.labels.map((l) => {
        const p = s.hero!.progress.current;
        const vis = p >= l.from && p <= l.to;
        return (
          <Html key={l.id} position={l.at} center zIndexRange={[10, 0]} style={{ pointerEvents: "none", opacity: vis ? 1 : 0, transition: "opacity 300ms" }}>
            <div className="whitespace-nowrap rounded-full border border-platinum bg-white/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-graphite shadow-sm">
              <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-signal align-middle" />{l.text}
            </div>
          </Html>
        );
      })}
    </group>
  );
}

function useStateTick(): [number, () => void] {
  // Re-render at most ~10×/s so Html labels can fade with scroll without per-frame React work.
  const last = useRef(0);
  const [n, setN] = useStateSafe(0);
  return [n, () => { const now = performance.now(); if (now - last.current > 100) { last.current = now; setN((x) => x + 1); } }];
}
import { useState as useStateSafe } from "react";
