# Anatomotive lab: builds a rig (public/lab/<slug>/<rig>.rig.json) into Blender meshes, exports a GLB with
# one node per part (node name = part id), and optionally renders studio views.
#
#   Blender -b -P scripts/lab/blender_build.py -- <rig.json> <out.glb> [render_dir] [views]
#
# Frames: rig coordinates are x forward, y up, z left. Blender is Z-up: (x, y, z) -> (x, -z, y).
# The glTF exporter's +Y-up conversion maps that back to the rig frame exactly.
import bpy, bmesh, json, math, sys, os, importlib.util
from mathutils import Vector, Matrix, Quaternion

argv = sys.argv[sys.argv.index("--") + 1:]
RIG, OUT = argv[0], argv[1]
RENDER_DIR = argv[2] if len(argv) > 2 and argv[2] != "-" else None
VIEWS = argv[3].split(",") if len(argv) > 3 else []

rig = json.load(open(RIG))
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))).to_4x4()  # rig -> Blender

# ───────────────────────── materials ─────────────────────────
MATS = {
    "paint": (rig.get("paint", "#c0c0c0"), 0.55, 0.22, 1.0, 0.9),
    "paint2": ("#1d1f24", 0.5, 0.25, 1.0, 0.9),
    "carbon": ("#18191b", 0.35, 0.3, 1.0, 0.6),
    "glass": ("#0c1014", 0.0, 0.03, 0.72, 0.0),
    "alu": ("#b9bcc1", 0.92, 0.32, 1.0, 0.0),
    "steel": ("#8a8e95", 0.95, 0.36, 1.0, 0.0),
    "titanium": ("#8d877c", 0.9, 0.34, 1.0, 0.0),
    "inconel": ("#6e5a4b", 0.85, 0.42, 1.0, 0.0),
    "rubber": ("#151516", 0.0, 0.82, 1.0, 0.0),
    "copper": ("#b06c3c", 0.95, 0.3, 1.0, 0.0),
    "ceramic": ("#55565a", 0.2, 0.55, 1.0, 0.0),
    "caliper": ("#c9a13c", 0.3, 0.35, 1.0, 0.4),
    "hv": ("#e0702a", 0.0, 0.5, 1.0, 0.0),
    "cell": ("#2b2e33", 0.3, 0.45, 1.0, 0.0),
    "black": ("#1c1d20", 0.2, 0.5, 1.0, 0.0),
    "magnesium": ("#9fa29c", 0.75, 0.48, 1.0, 0.0),
    "light": ("#f4f1ea", 0.0, 0.1, 1.0, 0.0),
    "core": ("#3c4046", 0.7, 0.5, 1.0, 0.0),
    "plastic": ("#2a2b2e", 0.0, 0.55, 1.0, 0.0),
}

def hex_rgb(h):
    h = h.lstrip("#")
    return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1.0,)

_mat_cache = {}
def material(key):
    if key in _mat_cache:
        return _mat_cache[key]
    col, metal, rough, alpha, coat = MATS.get(key, MATS["alu"])
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgb(col)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if coat:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.05
    if key == "light":
        bsdf.inputs["Emission Color"].default_value = hex_rgb("#fff6e8")
        bsdf.inputs["Emission Strength"].default_value = 1.5
    if alpha < 1:
        bsdf.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            pass
    _mat_cache[key] = m
    return m

def new_mat(name, col, metal=0.0, rough=0.5, coat=0.0, emit=None, strength=0.0, alpha=1.0):
    """A named material for detailed bodies (scripts/lab/bodies/<slug>.py)."""
    if name in _mat_cache:
        return _mat_cache[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgb(col)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if coat:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.03
    if emit:
        bsdf.inputs["Emission Color"].default_value = hex_rgb(emit)
        bsdf.inputs["Emission Strength"].default_value = strength
    _mat_cache[name] = m
    return m

# ───────────────────────── mesh builders (rig frame) ─────────────────────────
def rot_to(d, roll=0.0):
    q = Vector((0, 1, 0)).rotation_difference(Vector(d).normalized()) if d else Quaternion()
    if roll:
        q = Quaternion(Vector(d).normalized(), math.radians(roll)) @ q
    return q.to_matrix().to_4x4()

class Mesh:
    def __init__(self):
        self.bm = bmesh.new()
    def merge(self, src, M, mi, smooth=False):
        mp = {}
        for vt in src.verts:
            mp[vt] = self.bm.verts.new(M @ vt.co)
        for f in src.faces:
            try:
                nf = self.bm.faces.new([mp[x] for x in f.verts])
                nf.material_index = mi
                nf.smooth = smooth and f.smooth
            except ValueError:
                pass
        src.free()

def bm_box(s, bevel=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for vt in bm.verts:
        vt.co = Vector((vt.co.x * s[0], vt.co.y * s[1], vt.co.z * s[2]))
    if bevel and bevel > 0.002:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(s) * 0.45), segments=2, affect="EDGES", profile=0.5)
    for f in bm.faces: f.smooth = bevel > 0.002
    return bm

def ring_mesh(rings, closed_ring=True, cap=True):
    """rings: list of lists of Vector (same length). Quads between consecutive rings, optional end caps."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    for i in range(len(vs) - 1):
        a, b = vs[i], vs[i + 1]
        for j in range(n if closed_ring else n - 1):
            k = (j + 1) % n
            f = bm.faces.new((a[j], a[k], b[k], b[j]))
            f.smooth = True
    if cap:
        for r, rev in ((vs[0], True), (vs[-1], False)):
            try:
                f = bm.faces.new(list(reversed(r)) if rev else r)
                f.smooth = False
            except ValueError:
                pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def bm_cyl(r, h, r2=None, seg=32, hollow=None):
    r2 = r if r2 is None else r2
    if hollow:
        bm = bmesh.new()
        def circ(rad, y): return [bm.verts.new((rad * math.cos(2 * math.pi * i / seg), y, rad * math.sin(2 * math.pi * i / seg))) for i in range(seg)]
        o0, o1, i0, i1 = circ(r, -h / 2), circ(r2, h / 2), circ(hollow, -h / 2), circ(hollow, h / 2)
        for j in range(seg):
            k = (j + 1) % seg
            for q, sm in (((o0[j], o0[k], o1[k], o1[j]), True), ((i0[k], i0[j], i1[j], i1[k]), True), ((o1[j], o1[k], i1[k], i1[j]), False), ((i0[j], i0[k], o0[k], o0[j]), False)):
                f = bm.faces.new(q); f.smooth = sm
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm
    rings = []
    for y, rad in ((-h / 2, r), (h / 2, r2)):
        rings.append([Vector((rad * math.cos(2 * math.pi * i / seg), y, rad * math.sin(2 * math.pi * i / seg))) for i in range(seg)])
    return ring_mesh(rings)

def bm_torus(R, r, seg=40, sseg=14):
    rings = []
    for i in range(seg + 1):
        a = 2 * math.pi * i / seg
        c = Vector((math.cos(a), 0, math.sin(a)))
        rings.append([c * (R + r * math.cos(2 * math.pi * j / sseg)) + Vector((0, r * math.sin(2 * math.pi * j / sseg), 0)) for j in range(sseg)])
    return ring_mesh(rings, cap=False)

def frames(path):
    pts = [Vector(p) for p in path]
    tans = []
    for i in range(len(pts)):
        a = pts[max(i - 1, 0)]; b = pts[min(i + 1, len(pts) - 1)]
        t = (b - a)
        tans.append(t.normalized() if t.length > 1e-9 else Vector((1, 0, 0)))
    up = Vector((0, 1, 0)) if abs(tans[0].y) < 0.9 else Vector((1, 0, 0))
    n = tans[0].cross(up).normalized()
    out = []
    for i, t in enumerate(tans):
        if i > 0:
            n = (n - t * n.dot(t))
            if n.length < 1e-6: n = t.cross(up)
            n.normalize()
        out.append((pts[i], t, n, t.cross(n).normalized()))
    return out

def bm_sweep(path, r, seg=12):
    if len(path) < 2 or (Vector(path[-1]) - Vector(path[0])).length < 1e-6:
        return bmesh.new()
    rings = []
    for p, t, n, bn in frames(path):
        rings.append([p + (n * math.cos(2 * math.pi * j / seg) + bn * math.sin(2 * math.pi * j / seg)) * r for j in range(seg)])
    return ring_mesh(rings)

def bm_coil(r, h, turns, wire):
    steps = int(turns * 24)
    path = [(r * math.cos(2 * math.pi * turns * i / steps), -h / 2 + h * i / steps, r * math.sin(2 * math.pi * turns * i / steps)) for i in range(steps + 1)]
    return bm_sweep(path, wire, 8)

def bm_sphere(r):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=r)
    for f in bm.faces: f.smooth = True
    return bm

def bm_revolve(profile, seg=64):
    """profile: list of (radius, y) points; revolved about Y."""
    rings = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        rings.append([Vector((rho * math.cos(a), y, rho * math.sin(a))) for rho, y in profile])
    # transpose: rings along profile, around the axis
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(profile)
    for i in range(seg):
        a, b = vs[i], vs[(i + 1) % seg]
        for j in range(n - 1):
            f = bm.faces.new((a[j], a[j + 1], b[j + 1], b[j])); f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def bm_plate(pts, h):
    rings = [[Vector((x, y, z)) for x, z in pts] for y in (-h / 2, h / 2)]
    bm = ring_mesh(rings)
    for f in bm.faces: f.smooth = False
    return bm

def superellipse(n, N):
    out = []
    for i in range(N):
        a = 2 * math.pi * i / N - math.pi / 2
        c, s = math.cos(a), math.sin(a)
        u = math.copysign(abs(c) ** (2 / n), c)
        w = math.copysign(abs(s) ** (2 / n), s)
        out.append((u, w))
    return out

def bm_loft(st, half=None, N=44):
    st = sorted(st, key=lambda s: s["x"])
    rings = []
    for s in st:
        n = 2.2 + s.get("sq", 0.5) * 4.0
        w, wt = s["w"], s.get("wt", s["w"])
        se = superellipse(n, N) + [superellipse(n, N)[0]]
        idx = range(0, N // 2 + 1) if half == "l" else range(N // 2, N + 1) if half == "r" else range(0, N)
        pts = []
        for i in idx:
            u, vv = se[i]
            if half: u = abs(u) if half == "l" else -abs(u)
            if half and i in (0, N // 2, N): u = 0.0
            y = s["y0"] + (vv + 1) / 2 * (s["y1"] - s["y0"])
            wa = (wt + (w - wt) * (1 - vv) ** 1.3 if vv > 0 else w * (0.9 + 0.1 * (1 + vv)))
            pts.append(Vector((s["x"], y, u * wa)))
        rings.append(pts)
    # Closed rings: for half panels the closing edge lies on z = 0 and forms the cut face.
    return ring_mesh(rings, closed_ring=True)

def build_prim(mesh, p, M, mi, mats, matkey):
    t = p["t"]
    if t == "box": mesh.merge(bm_box(p["s"], p.get("bevel", 0)), M, mi, True)
    elif t == "cyl": mesh.merge(bm_cyl(p["r"], p["h"], p.get("r2"), p.get("seg", 32), p.get("hollow")), M, mi, True)
    elif t == "torus": mesh.merge(bm_torus(p["R"], p["r"]), M, mi, True)
    elif t == "coil": mesh.merge(bm_coil(p["r"], p["h"], p["turns"], p["wire"]), M, mi, True)
    elif t == "tube": mesh.merge(bm_sweep(p["path"], p["r"]), M, mi, True)
    elif t == "sphere": mesh.merge(bm_sphere(p["r"]), M, mi, True)
    elif t == "disc":
        mesh.merge(bm_cyl(p["r"], p["h"], seg=56, hollow=p["inner"]), M, mi, True)
        hub = slot(mats, "alu")
        mesh.merge(bm_cyl(p["inner"] * 1.02, p["h"] * 0.6, seg=40, hollow=p["inner"] * 0.55), M @ Matrix.Translation((0, p["h"] * 0.35, 0)), hub, True)
    elif t == "wheel":
        r, w, rim = p["r"], p["w"], p["rim"]
        prof = [(rim, -w / 2), (rim + 0.01, -w / 2 - 0.005), (r - 0.03, -w / 2 - 0.004), (r - 0.004, -w / 2 + 0.03), (r, -w / 4), (r, w / 4), (r - 0.004, w / 2 - 0.03), (r - 0.03, w / 2 + 0.004), (rim + 0.01, w / 2 + 0.005), (rim, w / 2)]
        mesh.merge(bm_revolve(prof), M, mi, True)
        rm = slot(mats, "alu" if matkey != "rim-dark" else "black")
        mesh.merge(bm_cyl(rim, w * 0.92, seg=64, hollow=rim - 0.018), M, rm, True)
        mesh.merge(bm_cyl(0.075, 0.06, seg=24), M @ Matrix.Translation((0, w * 0.32, 0)), rm, True)
        ns = p["spokes"]
        for k in range(ns * 2):
            a = math.pi * 2 * (k // 2) / ns + (0.12 if k % 2 else -0.12)
            d = Vector((math.cos(a), 0, math.sin(a)))
            path = [tuple(d * 0.07 + Vector((0, w * 0.34, 0))), tuple(d * (rim - 0.012) + Vector((0, w * 0.4, 0)))]
            mesh.merge(bm_sweep(path, 0.013, 8), M, rm, True)
    elif t == "fins":
        s, n = p["s"], p["n"]
        fr = slot(mats, "alu")
        for dz in (-1, 1):
            mesh.merge(bm_box((s[0], s[1], 0.02)), M @ Matrix.Translation((0, 0, dz * s[2] / 2)), fr)
            mesh.merge(bm_box((0.02, s[1], s[2])), M @ Matrix.Translation((dz * s[0] / 2, 0, 0)), fr)
        mesh.merge(bm_box((s[0], s[1] * 0.6, s[2])), M, mi)
        for k in range(n):
            x = -s[0] / 2 + s[0] * (k + 0.5) / n
            mesh.merge(bm_box((0.004, s[1] * 1.05, s[2])), M @ Matrix.Translation((x, 0, 0)), fr)
    elif t == "loft": mesh.merge(bm_loft(p["st"], p.get("half")), M, mi, True)
    elif t == "plate": mesh.merge(bm_plate(p["pts"], p["h"]), M, mi, False)
    elif t == "group":
        for it in p["items"]:
            sub_mi = slot(mats, it["m"]) if it.get("m") else mi
            Mi = M @ Matrix.Translation(Vector(it["o"])) @ rot_to(it.get("d"))
            build_prim(mesh, it["p"], Mi, sub_mi, mats, it.get("m") or matkey)

def slot(mats, key):
    if key not in mats: mats.append(key)
    return mats.index(key)


# ───────────────────────── continuous body ─────────────────────────
SIDE_GLASS, TOP_GLASS, DARK = {7, 8, 13, 14}, {9, 10, 11, 12}, {0, 1, 2, 19, 20, 21}

def body_full(spec):
    key = sorted(spec["st"], key=lambda s: s["x"])
    x0, x1 = key[0]["x"], key[-1]["x"]
    n = max(2, int((x1 - x0) / 0.04) + 1)
    num = ("y0", "yb", "y1", "w", "wt", "zi")
    def at(x):
        for i in range(len(key) - 1):
            a, b = key[i], key[i + 1]
            if a["x"] <= x <= b["x"]:
                t = (x - a["x"]) / max(b["x"] - a["x"], 1e-9)
                o = {}
                for k in num:
                    va = a.get(k, a["w"] * 0.72 if k == "wt" else a["w"] - 0.42 if k == "zi" else None)
                    vb = b.get(k, b["w"] * 0.72 if k == "wt" else b["w"] - 0.42 if k == "zi" else None)
                    o[k] = va + (vb - va) * t
                o["cab"] = bool(a.get("cab")) and bool(b.get("cab")) or (bool(a.get("cab")) and t < 0.5) or (bool(b.get("cab")) and t >= 0.5)
                o["roof"] = bool(a.get("roof")) and bool(b.get("roof"))
                return o
        return at(min(max(x, x0), x1))
    def arch(x, y0, yb):
        ya = y0 + 0.02
        for a in spec["arches"]:
            d = x - a["x"]
            if abs(d) < a["r"]:
                ya = max(ya, a["y"] + math.sqrt(a["r"] ** 2 - d * d))
        return min(ya, yb - 0.08)
    rings, flags = [], []
    for i in range(n):
        x = x0 + (x1 - x0) * i / (n - 1)
        s = at(x)
        y0, yb, y1, w, wt, zi = s["y0"], s["yb"], s["y1"], s["w"], s["wt"], min(s["zi"], s["w"] - 0.12)
        ya = arch(x, y0, yb)
        half = [(0, y0), (zi, y0), (zi, max(ya, y0 + 0.012)), (w * 0.985, max(ya, y0 + 0.02)), (w, max(ya, y0 + 0.02) + 0.04),
                (w, yb - 0.07), (w * 0.975, yb - 0.015), (w * 0.93, yb),
                (wt + (w * 0.93 - wt) * 0.18, yb + (y1 - yb) * 0.6), (wt, y1 - min(0.03, (y1 - yb) * 0.2)), (wt * 0.55, y1), (0, y1)]
        full = half + [(-z, y) for z, y in reversed(half[1:11])]
        rings.append([C @ Vector((x, y, z)) for z, y in full])
        flags.append(s)
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    m = len(rings[0])
    for i in range(n - 1):
        f = flags[i] if flags[i]["cab"] == flags[i + 1]["cab"] else flags[i + 1] if flags[i + 1]["cab"] else flags[i]
        for j in range(m):
            k = (j + 1) % m
            face = bm.faces.new((vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j]))
            face.smooth = True
            glass = f["cab"] and (j in SIDE_GLASS or (j in TOP_GLASS and not f["roof"]))
            face.material_index = 1 if glass else 2 if j in DARK else 0
    # End caps: an inset ring bulged slightly outwards, then a poked fan to the centre. Subdivided,
    # this gives a rounded nose and tail instead of the creased, jagged look of a single n-gon.
    for ring, sgn, mi in ((vs[0], -1, 0), (vs[-1], 1, 0)):
        cen = sum((v.co for v in ring), Vector()) / len(ring)
        inner = [bm.verts.new(v.co.lerp(cen, 0.45) + Vector((0.025 * sgn, 0, 0))) for v in ring]
        for j in range(m):
            k = (j + 1) % m
            q = (ring[j], ring[k], inner[k], inner[j]) if sgn > 0 else (ring[k], ring[j], inner[j], inner[k])
            f = bm.faces.new(q); f.smooth = True; f.material_index = mi
        cap = bm.faces.new(inner if sgn > 0 else list(reversed(inner)))
        cap.material_index = mi; cap.smooth = True
        bmesh.ops.poke(bm, faces=[cap])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("body_full")
    bm.to_mesh(me); bm.free()
    for k in ("paint", "glass", "black"): me.materials.append(material(k))
    ob = bpy.data.objects.new("body_full", me)
    bpy.context.scene.collection.objects.link(ob)
    sub = ob.modifiers.new("sub", "SUBSURF"); sub.levels = 1; sub.render_levels = 1
    deps = bpy.context.evaluated_depsgraph_get()
    full_me = bpy.data.meshes.new_from_object(ob.evaluated_get(deps))
    bpy.data.objects.remove(ob)
    return full_me

def body_panel(full_me, prim, name):
    bm = bmesh.new(); bm.from_mesh(full_me)
    kill = []
    for f in bm.faces:
        c = f.calc_center_median()
        x, zr = c.x, -c.y
        glass = f.material_index == 1
        ok = (glass if prim.get("glass") else not glass) and prim["from"] <= x < prim["to"]
        if prim.get("half") == "l" and zr < 0: ok = False
        if prim.get("half") == "r" and zr >= 0: ok = False
        if not ok: kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for mt in full_me.materials: me.materials.append(mt)
    for poly in me.polygons: poly.use_smooth = True
    return me

# ───────────────────────── scene ─────────────────────────
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
root = bpy.data.objects.new(rig["id"], None)
scene.collection.objects.link(root)
objs = {}
# A car may ship a detailed body: scripts/lab/bodies/<slug>.py with body() and overrides().
DETAIL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "bodies", rig.get("slug", "") + ".py")
OVR = {}
if rig["id"] == "vehicle" and os.path.exists(DETAIL):
    spec = importlib.util.spec_from_file_location("detail_body", DETAIL)
    detail = importlib.util.module_from_spec(spec); spec.loader.exec_module(detail)
    FULL, surf = detail.body(C, material, new_mat)
    OVR = detail.overrides(rig, surf, new_mat)
    print("DETAILED BODY", DETAIL, len(OVR), "overrides")
else:
    FULL = body_full(rig["body"]) if rig.get("body") else None
for part in rig["parts"]:
    if part["id"] in OVR:
        bm, mats_o, axis = (OVR[part["id"]] + (False,))[:3]
        if axis:
            bm.transform(rot_to(part.get("dir"), part.get("roll", 0)))
        bm.transform(C)
        me = bpy.data.meshes.new(part["id"])
        bm.to_mesh(me); bm.free()
        for m_ in mats_o: me.materials.append(m_)
        ob = bpy.data.objects.new(part["id"], me)
        ob.location = C @ Vector(part["pos"])
        ob.parent = root
        scene.collection.objects.link(ob)
        objs[part["id"]] = ob
        continue
    if part["prim"]["t"] == "panel":
        me = body_panel(FULL, part["prim"], part["id"])
        ob = bpy.data.objects.new(part["id"], me)
        ob.parent = root
        scene.collection.objects.link(ob)
        objs[part["id"]] = ob
        continue
    mats = [part["mat"]]
    mesh = Mesh()
    M = rot_to(part.get("dir"), part.get("roll", 0))
    build_prim(mesh, part["prim"], M, 0, mats, part["mat"])
    bm = mesh.bm
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.transform(C)
    me = bpy.data.meshes.new(part["id"])
    bm.to_mesh(me); bm.free()
    for k in mats: me.materials.append(material(k))
    ob = bpy.data.objects.new(part["id"], me)
    ob.location = C @ Vector(part["pos"])
    ob.parent = root
    scene.collection.objects.link(ob)
    objs[part["id"]] = ob
    prim = part["prim"]
    if prim["t"] == "loft":
        bpy.context.view_layer.objects.active = ob
        sub = ob.modifiers.new("sub", "SUBSURF"); sub.levels = 2; sub.render_levels = 2
        for a in prim.get("arches", []):
            for side in (1, -1):
                if prim.get("half") == "l" and side < 0: continue
                if prim.get("half") == "r" and side > 0: continue
                cutter = bpy.data.objects.new("cut", bpy.data.meshes.new("cut"))
                cb = bm_cyl(a["r"], 0.7, seg=48)
                cb.transform(Matrix.Rotation(math.pi / 2, 4, "X"))
                cb.transform(Matrix.Translation(Vector((a["x"], a["y"], side * 1.2))))
                cb.transform(C)
                cb.to_mesh(cutter.data); cb.free()
                scene.collection.objects.link(cutter)
                mod = ob.modifiers.new("arch", "BOOLEAN"); mod.object = cutter; mod.operation = "DIFFERENCE"; mod.solver = "EXACT"
                cutter.hide_render = True; cutter.hide_viewport = True
                cutter["cutter"] = True

# apply modifiers, remove cutters
deps = bpy.context.evaluated_depsgraph_get()
for ob in list(objs.values()):
    if ob.modifiers:
        ev = ob.evaluated_get(deps)
        me = bpy.data.meshes.new_from_object(ev)
        old = ob.data
        ob.modifiers.clear()
        ob.data = me
        bpy.data.meshes.remove(old)
        for f in me.polygons: f.use_smooth = True
for ob in list(bpy.data.objects):
    if ob.get("cutter"): bpy.data.objects.remove(ob)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True, use_selection=False, export_extras=False)
print("EXPORTED", OUT, len(objs), "parts")

# ───────────────────────── renders ─────────────────────────
if RENDER_DIR and VIEWS:
    os.makedirs(RENDER_DIR, exist_ok=True)
    scene.render.engine = "CYCLES"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices: d.use = True
        scene.cycles.device = "GPU"
    except Exception as e:
        print("GPU unavailable", e)
    scene.cycles.samples = int(os.environ.get("SAMPLES", 96))
    scene.cycles.use_denoising = True
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    world = bpy.data.worlds.new("w"); scene.world = world; world.use_nodes = True
    bg = world.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.82, 0.8, 0.77, 1); bg.inputs[1].default_value = 0.55
    hdr = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "lab", "env", "studio.hdr")
    if os.path.exists(hdr):
        # Reflections from a CC0 studio HDRI; the camera still sees the plain warm-grey backdrop.
        nt = world.node_tree
        env = nt.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(hdr)
        bg2 = nt.nodes.new("ShaderNodeBackground"); bg2.inputs[1].default_value = 0.7
        nt.links.new(env.outputs[0], bg2.inputs[0])
        lp = nt.nodes.new("ShaderNodeLightPath"); mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs[0])
        nt.links.new(bg2.outputs[0], mix.inputs[1]); nt.links.new(bg.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], nt.nodes["World Output"].inputs[0])
    # floor: warm grey studio cyclorama
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    floor = bpy.context.active_object
    fm = bpy.data.materials.new("floor"); fm.use_nodes = True
    fb = fm.node_tree.nodes["Principled BSDF"]; fb.inputs["Base Color"].default_value = (0.62, 0.6, 0.57, 1); fb.inputs["Roughness"].default_value = 0.42
    floor.data.materials.append(fm)
    def area(name, loc, rot, size, energy, col=(1, 0.97, 0.93)):
        ld = bpy.data.lights.new(name, "AREA"); ld.size = size; ld.energy = energy; ld.color = col
        lo = bpy.data.objects.new(name, ld); lo.location = loc; lo.rotation_euler = rot
        scene.collection.objects.link(lo)
    area("key", (0, 0, 7.5), (0, 0, 0), 14, 1500)
    area("rim", (-7, 5, 3.5), (math.radians(70), 0, math.radians(-125)), 6, 1400, (0.9, 0.95, 1))
    area("fill", (6, -6, 2.5), (math.radians(70), 0, math.radians(45)), 6, 700)
    cam_d = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_d); scene.collection.objects.link(cam); scene.camera = cam
    tgt = bpy.data.objects.new("tgt", None); scene.collection.objects.link(tgt)
    tc = cam.constraints.new("TRACK_TO"); tc.target = tgt; tc.track_axis = "TRACK_NEGATIVE_Z"; tc.up_axis = "UP_Y"
    base = {k: ob.location.copy() for k, ob in objs.items()}
    pmap = {p["id"]: p for p in rig["parts"]}
    is_engine = rig["id"] == "engine"
    # Views: name -> (camera position in rig frame, target, lens, explode fraction, resolution)
    R = {
        "hero": ((5.6, 1.15, 4.9), (0, 0.45, 0), 55, 0, (2400, 1350)),
        "front34": ((5.2, 1.35, 4.2), (0, 0.5, 0), 50, 0, (2000, 1250)),
        "front34-low": ((4.3, 0.62, 3.3), (0.35, 0.52, 0), 36, 0, (2000, 1125)),
        "side-right": ((0, 0.75, -8.6), (0, 0.55, 0), 60, 0, (2000, 1000)),
        "detail-wheel": ((2.45, 0.5, 2.35), (1.285, 0.36, 0.84), 50, 0, (1600, 1000)),
        "detail-lamps": ((3.7, 0.95, 1.7), (2.1, 0.48, 0.55), 55, 0, (1600, 1000)),
        "detail-aero": ((-4.3, 0.55, -2.7), (-1.9, 0.45, 0), 42, 0, (1600, 1000)),
        "rear34": ((-5.0, 1.5, 4.4), (0, 0.5, 0), 50, 0, (2000, 1250)),
        "side": ((0, 0.75, 8.6), (0, 0.55, 0), 60, 0, (2000, 1000)),
        "front": ((8.5, 0.8, 0), (0, 0.55, 0), 85, 0, (1600, 1000)),
        "rear": ((-8.5, 0.9, 0), (0, 0.55, 0), 85, 0, (1600, 1000)),
        "top": ((0.01, 9.5, 0), (0, 0, 0), 50, 0, (1600, 1600)),
        "exploded": ((6.6, 4.2, 6.6), (0, 0.6, 0), 42, 1, (2400, 1350)),
        "engine": ((1.25, 0.95, 1.35), (-0.1, 0.15, 0), 45, 0, (2000, 1250)),
        "engine-exploded": ((1.8, 1.4, 1.9), (-0.1, 0.25, 0), 40, 1, (2000, 1250)),
    }
    for view in VIEWS:
        cp, tg, lens, exf, res = R[view]
        if is_engine:
            # each engine rig carries its own framing (an EV powertrain is car-sized, a V8 is not)
            rc = rig["camera"]; k = 1.0 if exf == 0 else 1.3
            cp = tuple(c * k for c in rc["pos"]); tg = tuple(rc["target"])
        for k, ob in objs.items():
            ex = pmap[k].get("ex") or [0, 0, 0]
            ob.location = base[k] + C @ Vector(ex) * exf
        if is_engine:
            floor.location.z = -0.32 if rig.get("kin") else 0
        cam.location = C @ Vector(cp); tgt.location = C @ Vector(tg); cam_d.lens = lens
        scene.render.resolution_x, scene.render.resolution_y = res
        scene.render.resolution_percentage = int(os.environ.get("RES_PCT", 100))
        scene.render.filepath = os.path.join(RENDER_DIR, view + ".png")
        bpy.ops.render.render(write_still=True)
        print("RENDERED", view)
