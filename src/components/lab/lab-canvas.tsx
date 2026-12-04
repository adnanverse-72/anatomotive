"use client";
/* eslint-disable react-hooks/immutability -- three.js objects are mutated per frame inside useFrame by design */
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { PartMeta, RigMeta } from "@/lib/lab/meta";
import type { Flow } from "@/lib/lab/types";
import { cycleDeg, valveLift } from "@/lib/anatomy/kinematics";

export type BodyMode = "solid" | "ghost" | "hidden";
export interface LabSceneState {
  rig: RigMeta;
  explodeRef: React.MutableRefObject<number>; // 0 assembled … 1 fully exploded
  thetaRef: React.MutableRefObject<number>; // crank angle, degrees
  wheelRef: React.MutableRefObject<number>; // wheel angle, radians
  runRef: React.MutableRefObject<{ engine: boolean; degPerSec: number; wheels: boolean }>;
  selected?: string;
  onSelect: (id?: string) => void;
  onHover: (id?: string) => void;
  bodyMode: BodyMode;
  hidden: Set<string>; // assembly (group) ids that are switched off
  flows: Flow[];
  resetKey: number;
  focusKey: number;
}

const STAGES = 8;
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export const stageProgress = (explode: number, stage = 1) => ease(explode * STAGES - (stage - 1));

const FLOW_COLOR: Record<Flow["kind"], string> = {
  intake: "#7f97a6", charge: "#5f8fa8", exhaust: "#b4532a", coolant: "#3f8f8a", oil: "#a07a2c", fuel: "#7d8a3a", hv: "#d9822b", torque: "#4b4f56",
};

interface Entry { part: PartMeta; node: THREE.Object3D; base: THREE.Vector3; meshes: THREE.Mesh[] }

function useRigNodes(rig: RigMeta) {
  const gltf = useGLTF(rig.glb);
  return useMemo(() => {
    const root = gltf.scene;
    const entries: Entry[] = [];
    const byMesh = new Map<THREE.Object3D, string>();
    for (const part of rig.parts) {
      const node = root.getObjectByName(part.id);
      if (!node) continue;
      const meshes: THREE.Mesh[] = [];
      node.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        // Every mesh gets its own material so highlight and ghosting never leak to other parts.
        if (!m.userData.own) {
          const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((mt) => {
            const c = (mt as THREE.MeshStandardMaterial).clone();
            c.userData.orig = { opacity: c.opacity, transparent: c.transparent, depthWrite: c.depthWrite, emissive: c.emissive?.clone(), emissiveIntensity: c.emissiveIntensity };
            if (part.system === "body") c.side = THREE.DoubleSide;
            return c;
          });
          m.material = Array.isArray(m.material) ? mats : mats[0];
          m.userData.own = true;
          m.castShadow = true;
          m.receiveShadow = true;
        }
        meshes.push(m);
        byMesh.set(m, part.id);
      });
      entries.push({ part, node, base: node.position.clone(), meshes });
    }
    return { root, entries, byMesh };
  }, [gltf, rig]);
}

function forMats(m: THREE.Mesh, f: (mt: THREE.MeshStandardMaterial) => void) {
  (Array.isArray(m.material) ? m.material : [m.material]).forEach((mt) => f(mt as THREE.MeshStandardMaterial));
}

const ACCENT = new THREE.Color("#c27c2c");
const SPARK = new THREE.Color("#ffb347");

function RigModel({ s }: { s: LabSceneState }) {
  const { root, entries, byMesh } = useRigNodes(s.rig);
  const kin = s.rig.kin;
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), q: new THREE.Quaternion(), X: new THREE.Vector3(1, 0, 0), Z: new THREE.Vector3(0, 0, 1) }), []);
  const cyl = useMemo(() => new Map(kin?.cylinders.map((c) => [c.index, c]) ?? []), [kin]);

  // Visibility, ghosting and highlight change only with UI state.
  useEffect(() => {
    for (const e of entries) {
      const isBody = e.part.system === "body";
      e.node.visible = !s.hidden.has(e.part.group) && !(isBody && s.bodyMode === "hidden");
      const sel = s.selected === e.part.id;
      for (const m of e.meshes) forMats(m, (mt) => {
        const o = mt.userData.orig;
        const ghost = isBody && s.bodyMode === "ghost";
        mt.transparent = ghost ? true : o.transparent;
        mt.opacity = ghost ? Math.min(o.opacity, 0.14) : o.opacity;
        mt.depthWrite = ghost ? false : o.depthWrite;
        if (mt.emissive) { mt.emissive.copy(sel ? ACCENT : o.emissive); mt.emissiveIntensity = sel ? 0.55 : o.emissiveIntensity; }
        mt.needsUpdate = true;
      });
    }
  }, [entries, s.hidden, s.bodyMode, s.selected]);

  useFrame((_, dt) => {
    const run = s.runRef.current;
    if (run.engine) s.thetaRef.current = (s.thetaRef.current + run.degPerSec * Math.min(dt, 0.05)) % 1440;
    if (run.wheels) s.wheelRef.current += Math.min(dt, 0.05) * 2.2;
    const th = (s.thetaRef.current * Math.PI) / 180;
    const ex = s.explodeRef.current;
    for (const e of entries) {
      const p = e.part, n = e.node;
      n.position.copy(e.base);
      n.quaternion.identity();
      const an = p.anim;
      if (an && kin) {
        if (an.k === "crank") n.quaternion.setFromAxisAngle(tmp.X, th);
        else if (an.k === "cam") n.quaternion.setFromAxisAngle(tmp.X, th * an.ratio);
        else if (an.k === "piston" || an.k === "rod") {
          const c = cyl.get(an.cyl);
          if (c) {
            const beta = Math.atan2(c.axis[2], c.axis[1]);
            const phi = th + c.pinAngle - beta;
            const sDist = kin.r * Math.cos(phi) + Math.sqrt(kin.l * kin.l - (kin.r * Math.sin(phi)) ** 2);
            tmp.a.set(c.x, c.axis[1] * sDist, c.axis[2] * sDist); // piston pin
            if (an.k === "piston") n.position.copy(tmp.a);
            else {
              tmp.b.set(c.x, kin.r * Math.cos(th + c.pinAngle), kin.r * Math.sin(th + c.pinAngle)); // crank pin
              n.position.copy(tmp.b);
              tmp.v.set(0, c.axis[1], c.axis[2]);
              n.quaternion.setFromUnitVectors(tmp.v, tmp.a.sub(tmp.b).normalize());
            }
          }
        } else if (an.k === "valve") {
          const c = cyl.get(an.cyl);
          if (c && p.dir) {
            const lift = valveLift(cycleDeg({ fireAt: c.fireAt } as never, s.thetaRef.current), an.which) * 0.011;
            n.position.x -= p.dir[0] * lift; n.position.y -= p.dir[1] * lift; n.position.z -= p.dir[2] * lift;
          }
        } else if (an.k === "spark") {
          const c = cyl.get(an.cyl);
          const on = c ? cycleDeg({ fireAt: c.fireAt } as never, s.thetaRef.current) < 30 && s.runRef.current.engine : false;
          if (s.selected !== p.id) for (const m of e.meshes) forMats(m, (mt) => { if (mt.emissive) { mt.emissive.copy(on ? SPARK : mt.userData.orig.emissive); mt.emissiveIntensity = on ? 2 : mt.userData.orig.emissiveIntensity; } });
        }
      }
      if (an?.k === "spin") {
        tmp.v.set(...(p.dir ?? [0, 1, 0])).normalize();
        n.quaternion.setFromAxisAngle(tmp.v, kin ? th * an.rate : s.wheelRef.current * an.rate * 3);
      } else if (an?.k === "wheel") n.quaternion.setFromAxisAngle(tmp.Z, -s.wheelRef.current);
      if (p.ex && ex > 0) {
        const k = stageProgress(ex, p.stage ?? 1);
        n.position.x += p.ex[0] * k; n.position.y += p.ex[1] * k; n.position.z += p.ex[2] * k;
      }
    }
  });

  const pick = (ev: ThreeEvent<MouseEvent>, f: (id?: string) => void) => {
    let o: THREE.Object3D | null = ev.object;
    while (o && !byMesh.has(o)) o = o.parent;
    if (o) { ev.stopPropagation(); f(byMesh.get(o)); }
  };
  return (
    <primitive
      object={root}
      onClick={(ev: ThreeEvent<MouseEvent>) => pick(ev, s.onSelect)}
      onPointerMove={(ev: ThreeEvent<PointerEvent>) => pick(ev as unknown as ThreeEvent<MouseEvent>, s.onHover)}
      onPointerOut={() => s.onHover(undefined)}
    />
  );
}

function FlowLine({ f, r }: { f: Flow; r: number }) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(f.pts.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.2), [f]);
  const geo = useMemo(() => new THREE.TubeGeometry(curve, Math.max(24, f.pts.length * 16), r, 8, false), [curve, f, r]);
  const dots = useRef<THREE.InstancedMesh>(null!);
  const N = 7;
  const m = useMemo(() => new THREE.Matrix4(), []);
  const len = useMemo(() => curve.getLength(), [curve]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (let i = 0; i < N; i++) {
      const u = (((t * 0.35) / Math.max(len, 0.2)) * 1.2 + i / N) % 1;
      const p = curve.getPointAt(u);
      m.makeTranslation(p.x, p.y, p.z);
      dots.current.setMatrixAt(i, m);
    }
    dots.current.instanceMatrix.needsUpdate = true;
  });
  const col = FLOW_COLOR[f.kind];
  return (
    <group>
      <mesh geometry={geo} renderOrder={5}>
        <meshBasicMaterial color={col} transparent opacity={0.35} depthTest={false} />
      </mesh>
      <instancedMesh ref={dots} args={[undefined, undefined, N]} renderOrder={6}>
        <sphereGeometry args={[r * 2.2, 12, 8]} />
        <meshBasicMaterial color={col} depthTest={false} />
      </instancedMesh>
    </group>
  );
}

function CameraRig({ s }: { s: LabSceneState }) {
  const { camera, scene, size } = useThree();
  const controls = useThree((st) => st.controls) as unknown as OrbitControlsImpl | null;
  const goal = useRef<{ pos: THREE.Vector3; tgt: THREE.Vector3 } | null>(null);
  // Framing is authored for a wide canvas; narrower canvases pull the camera back to keep it all in view.
  const home = () => {
    const tgt = new THREE.Vector3(...s.rig.camera.target);
    const k = Math.max(1, 1.7 / Math.max(0.5, size.width / Math.max(1, size.height)));
    return { pos: new THREE.Vector3(...s.rig.camera.pos).sub(tgt).multiplyScalar(k).add(tgt), tgt };
  };
  useEffect(() => {
    const h = home();
    if (s.resetKey === 0) camera.position.copy(h.pos);
    goal.current = h;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.resetKey, s.rig]);
  useEffect(() => {
    if (!s.selected || !s.focusKey) return;
    const node = scene.getObjectByName(s.selected);
    if (!node) return;
    const box = new THREE.Box3().setFromObject(node);
    const c = box.getCenter(new THREE.Vector3());
    const size = Math.max(0.25, box.getSize(new THREE.Vector3()).length());
    const dir = camera.position.clone().sub(controls?.target ?? new THREE.Vector3()).normalize();
    goal.current = { pos: c.clone().add(dir.multiplyScalar(size * 2.2)), tgt: c };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.focusKey]);
  useFrame((_, dt) => {
    const g = goal.current;
    if (!g || !controls) return;
    const k = 1 - Math.exp(-dt * 5);
    camera.position.lerp(g.pos, k);
    controls.target.lerp(g.tgt, k);
    controls.update();
    if (camera.position.distanceTo(g.pos) < 0.01 && controls.target.distanceTo(g.tgt) < 0.01) goal.current = null;
  });
  return null;
}

// Reflection environment: a CC0 studio HDRI (public/lab/env). The in-Claude preview swaps in a data URL.
function envFiles(): string {
  const w = typeof window !== "undefined" ? (window as unknown as { __LAB_ENV__?: string }).__LAB_ENV__ : undefined;
  return w ?? "/lab/env/studio.hdr";
}

export default function LabCanvas({ s }: { s: LabSceneState }) {
  const isEngine = !!s.rig.kin;
  const floorY = isEngine ? -0.3 : 0;
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: s.rig.camera.pos, fov: 32, near: 0.02, far: 120 }}
      onPointerMissed={() => s.onSelect(undefined)}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.AgXToneMapping; }}
    >
      <color attach="background" args={["#e9e6e0"]} />
      <ambientLight intensity={0.12} />
      <directionalLight position={[4, 7, 3]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      <Environment files={envFiles()} resolution={512} environmentIntensity={0.55}>
        <Lightformer form="rect" intensity={1.6} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 4, 1]} />
        <Lightformer form="rect" intensity={0.9} position={[-7, 2, 0]} rotation-y={Math.PI / 2} scale={[10, 1.5, 1]} color="#f3ece2" />
        <Lightformer form="rect" intensity={0.9} position={[7, 2, 0]} rotation-y={-Math.PI / 2} scale={[10, 1.5, 1]} />
      </Environment>
      <RigModel s={s} />
      {s.flows.map((f) => <FlowLine key={f.id} f={f} r={isEngine ? 0.005 : 0.012} />)}
      <ContactShadows position={[0, floorY + 0.001, 0]} opacity={0.42} scale={14} blur={2.2} far={3} />
      <mesh rotation-x={-Math.PI / 2} position={[0, floorY - 0.002, 0]} receiveShadow>
        <circleGeometry args={[14, 64]} />
        <meshStandardMaterial color="#dedad2" roughness={0.6} metalness={0} envMapIntensity={0.25} />
      </mesh>
      <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={0.2} maxDistance={18} target={s.rig.camera.target} maxPolarAngle={Math.PI * 0.495} />
      <CameraRig s={s} />
    </Canvas>
  );
}
