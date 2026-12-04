"""Anatomotive engineering visualisation builder (Blender 5.x, run as `python3` with the bpy module).

Builds one vehicle-specific, named part hierarchy from a spec in scripts/blender/specs/<slug>.json and exports
a GLB for the web exploded view, plus optional Cycles renders for the gallery.

What this is and is not:
  * The architecture (cylinder count and layout, bank angle, turbo count, motor count and axle, gearbox type,
    gear count and position, radiator count/position where published, wing type, brake sizes, dimensions)
    comes from data/engineering/<slug>.json, which cites a source for every fact.
  * Shapes are proportional engineering massing, not factory CAD or a scan. Parts whose placement is not
    published are flagged `schematic` in their glTF extras and in the UI.

Usage: python3 scripts/blender/build_vehicle.py <spec.json> <out.glb> [--render <dir>] [--samples N]
"""
import json
import math
import sys
from pathlib import Path

import bpy  # noqa: F401  (must load before bmesh)
import bmesh
import bpy
from mathutils import Matrix, Vector

ARGS = sys.argv[1:]
SPEC_PATH, OUT = Path(ARGS[0]), Path(ARGS[1])
RENDER_DIR = Path(ARGS[ARGS.index("--render") + 1]) if "--render" in ARGS else None
SAMPLES = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 48
SHOTS = ARGS[ARGS.index("--shots") + 1].split(",") if "--shots" in ARGS else None
SCALE = int(ARGS[ARGS.index("--scale") + 1]) if "--scale" in ARGS else 100
S = json.loads(SPEC_PATH.read_text())

# ───────────────────────── scene & materials ─────────────────────────
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COL = bpy.data.collections.new(S["slug"])
scene.collection.children.link(COL)
MATS = {}


def mat(name, rgb, metal=0.0, rough=0.5, alpha=1.0, coat=0.0, emit=None):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if coat:
        b.inputs["Coat Weight"].default_value = coat
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND" if hasattr(m, "blend_method") else None
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = 2.0
    MATS[name] = m
    return m


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


PAINT = mat("paint", srgb(S.get("paint", "#8a8d93")), metal=0.35, rough=0.32, coat=0.5)
PAINT2 = mat("paint-accent", srgb(S.get("paint2", S.get("paint", "#8a8d93"))), metal=0.6, rough=0.3, coat=1.0)
CARBON = mat("carbon", (0.025, 0.026, 0.03), metal=0.2, rough=0.35, coat=0.6)
GLASS = mat("glass", (0.02, 0.025, 0.03), rough=0.05, alpha=0.45)
ALU = mat("aluminium", (0.62, 0.63, 0.65), metal=1.0, rough=0.35)
STEEL = mat("steel", (0.42, 0.43, 0.45), metal=1.0, rough=0.45)
CAST = mat("cast", (0.30, 0.31, 0.33), metal=0.9, rough=0.6)
DARK = mat("dark", (0.05, 0.05, 0.055), rough=0.7)
RUBBER = mat("rubber", (0.018, 0.018, 0.02), rough=0.85)
COPPER = mat("copper", (0.72, 0.38, 0.22), metal=1.0, rough=0.35)
HOT = mat("exhaust", (0.36, 0.30, 0.26), metal=1.0, rough=0.5)
RAD = mat("radiator", (0.16, 0.17, 0.19), metal=0.8, rough=0.55)
ORANGE_HV = mat("hv-orange", (0.85, 0.32, 0.05), rough=0.5)
BATT = mat("battery", (0.10, 0.12, 0.16), metal=0.4, rough=0.5)
CALIPER = mat("caliper", srgb(S.get("caliper", "#1f2a44")), metal=0.3, rough=0.35, coat=0.5)
CCB = mat("carbon-ceramic", (0.12, 0.12, 0.13), rough=0.55)
LEATHER = mat("interior", (0.06, 0.06, 0.065), rough=0.6)
LAMP = mat("lamp", (0.9, 0.9, 0.95), rough=0.1, emit=(1, 1, 1))
RIM = mat("rim", srgb(S.get("wheels", {}).get("rim", "#9a9ea6")), metal=1.0, rough=0.3)
TAIL = mat("taillamp", (0.6, 0.02, 0.02), rough=0.2, emit=(0.9, 0.02, 0.02))

# ───────────────────────── geometry helpers ─────────────────────────
PARTS = []  # (obj, meta)


def link(obj, *, group, label, defn, fact=None, schematic=False, explode=None, note=None, parent=None):
    COL.objects.link(obj)
    if parent:
        obj.parent = parent
    obj["group"] = group
    obj["label"] = label
    obj["def"] = defn
    if fact:
        obj["fact"] = fact
    if schematic:
        obj["schematic"] = True
    if note:
        obj["note"] = note
    PARTS.append((obj, explode))
    return obj


def mesh_obj(name, bm, material):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    for p in me.polygons:
        p.use_smooth = True
    return bpy.data.objects.new(name, me)


def box(name, size, loc, material, rot=(0, 0, 0), bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect="EDGES", profile=0.5)
    o = mesh_obj(name, bm, material)
    o.location = loc
    o.rotation_euler = rot
    for p in o.data.polygons:
        p.use_smooth = bevel > 0
    return o


def cyl(name, r, depth, loc, material, axis="Z", seg=32, r2=None, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    o = mesh_obj(name, bm, material)
    o.location = loc
    o.rotation_euler = rot or {"Z": (0, 0, 0), "X": (0, math.pi / 2, 0), "Y": (math.pi / 2, 0, 0)}[axis]
    return o


def torus(name, R, r, loc, material, axis="Y", seg=(48, 16)):
    bm = bmesh.new()
    verts = []
    for i in range(seg[0]):
        a = 2 * math.pi * i / seg[0]
        ring = []
        for j in range(seg[1]):
            b = 2 * math.pi * j / seg[1]
            ring.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
        verts.append(ring)
    for i in range(seg[0]):
        for j in range(seg[1]):
            bm.faces.new((verts[i][j], verts[(i + 1) % seg[0]][j], verts[(i + 1) % seg[0]][(j + 1) % seg[1]], verts[i][(j + 1) % seg[1]]))
    o = mesh_obj(name, bm, material)
    o.location = loc
    o.rotation_euler = (math.pi / 2, 0, 0) if axis == "Y" else (0, 0, 0)
    return o


def tube(name, pts, r, material, seg=12):
    """Swept circular tube through a polyline (pipes, links, exhaust)."""
    pts = [Vector(p) for p in pts]
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        u = t.cross(up).normalized()
        v = t.cross(u).normalized()
        rings.append([bm.verts.new(p + r * (math.cos(2 * math.pi * k / seg) * u + math.sin(2 * math.pi * k / seg) * v)) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    return mesh_obj(name, bm, material)


def empty(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    return e


# ───────────────────────── dimensions ─────────────────────────
D = S["dims"]
L, W, H, WB = D["length"], D["width"], D["height"], D["wheelbase"]
TF, TR = D.get("trackFront", W * 0.86), D.get("trackRear", W * 0.84)
FOH = D.get("frontOverhang", (L - WB) * 0.47)
XF, XR = WB / 2, -WB / 2  # axle x
X_NOSE, X_TAIL = XF + FOH, XF + FOH - L
RW = S["wheels"]
RF, RRr = RW["front"]["d"] / 2, RW["rear"]["d"] / 2
WF, WR = RW["front"]["w"], RW["rear"]["w"]
CLEAR = D.get("ride", 0.11)
STYLE = S.get("style", "mid")

root = empty(S["slug"])
COL.objects.link(root)
root["name"] = S["name"]
root["disclaimer"] = "Engineering visualisation built from cited specifications. Proportional massing, not factory CAD."

# ───────────────────────── body shell ─────────────────────────


def smooth(keys, t):
    """Piecewise cosine interpolation through (t, v) keys."""
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            u = (t - t0) / (t1 - t0) if t1 > t0 else 0
            u = (1 - math.cos(math.pi * u)) / 2
            return v0 + (v1 - v0) * u
    return keys[-1][1]


PROFILES = {
    # t: 0 = nose, 1 = tail. Values are fractions of overall height / width.
    "mid": dict(top=[(0, .30), (.06, .40), (.24, .52), (.40, .97), (.47, 1.0), (.56, .95), (.80, .72), (.95, .66), (1, .52)],
                width=[(0, .80), (.10, .97), (.22, 1.0), (.34, .95), (.52, .93), (.70, 1.0), (.90, .99), (1, .90)],
                ws=(.24, .40), rw=(.56, .66)),
    "rear": dict(top=[(0, .38), (.05, .47), (.30, .62), (.44, .98), (.52, 1.0), (.62, .93), (.88, .70), (.97, .66), (1, .55)],
                 width=[(0, .82), (.10, .96), (.22, .985), (.40, .95), (.62, .97), (.80, 1.0), (.93, .98), (1, .90)],
                 ws=(.30, .44), rw=(.58, .84)),
    "gt": dict(top=[(0, .34), (.06, .44), (.26, .56), (.42, .97), (.50, 1.0), (.60, .95), (.82, .78), (.95, .74), (1, .62)],
               width=[(0, .82), (.10, .97), (.22, 1.0), (.36, .96), (.54, .95), (.72, 1.0), (.90, .99), (1, .92)],
               ws=(.26, .42), rw=(.60, .74)),
}
PR = PROFILES[STYLE]
BELT = H * S.get("beltline", 0.66)
NST, NRING = 96, 44


def arch_z(x):
    """Height of the wing shoulder: rises over each wheel so the arches clear the tyres."""
    z = 0.0
    for ax, R in ((XF, RF), (XR, RRr)):
        d = abs(x - ax)
        if d < 1.9 * R:
            z = max(z, 2 * R + 0.075 - 0.11 * (d / R) ** 2)
    return z


def greenhouse(t):
    return PR["ws"][0] - 0.01 <= t <= PR["rw"][1] + 0.01 and H * smooth(PR["top"], t) > BELT + 0.04


def section(t):
    """Half cross-section points (y >= 0) from bottom centre to top centre at station t."""
    top = H * smooth(PR["top"], t)
    hw = W / 2 * smooth(PR["width"], t)
    end = min(1.0, min(t, 1 - t) / 0.06)
    zb = CLEAR + (1 - end) * 0.14
    x = x_of(t)
    gh = greenhouse(t)
    if gh:
        zs = max(BELT, arch_z(x))
        gw = hw * 0.58
        pts = [(0, zb), (hw * 0.80, zb), (hw * 0.97, zb + 0.05), (hw, zb + 0.16), (hw, zs - 0.09), (hw * 0.95, zs - 0.01),
               (hw * 0.80, zs + 0.012), (gw, top - 0.06), (gw * 0.72, top - 0.012), (hw * 0.3, top), (0, top)]
    else:
        tc = top
        zs = max(tc, arch_z(x))
        zs = min(zs, tc + 0.16) if arch_z(x) < tc + 0.02 else zs
        pts = [(0, zb), (hw * 0.80, zb), (hw * 0.97, zb + 0.05), (hw, zb + 0.15), (hw, zs - 0.08), (hw * 0.94, zs - 0.005),
               (hw * 0.78, zs - 0.01), (hw * 0.55, (zs + tc) / 2), (hw * 0.32, tc + 0.004), (0, tc)]
    pts = [(y, max(z, zb + 0.02) if i else z) for i, (y, z) in enumerate(pts)]
    out = []
    n = NRING // 2
    seglen = [max(math.dist(a, b), 1e-6) for a, b in zip(pts, pts[1:])]
    total = sum(seglen)
    for k in range(n + 1):
        d = total * k / n
        i = 0
        while i < len(seglen) - 1 and d > seglen[i]:
            d -= seglen[i]
            i += 1
        u = min(d / seglen[i], 1)
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        cr = [0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u * u + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * u ** 3) for j in (0, 1)]
        out.append((max(0.0, cr[0]), cr[1]))
    out[0] = (0, out[0][1])
    out[-1] = (0, out[-1][1])
    return out


def x_of(t):
    return X_NOSE - t * L


def t_of(x):
    return (X_NOSE - x) / L


PANEL_NAMES = ["nose", "bonnet", "front-wing", "roof", "glass", "door-left", "door-right", "sill", "rear-deck", "rear-wing-panel", "tail"]
PANEL_EXPLODE = {  # blender axes: x forward, y left, z up
    "nose": (0.75, 0, 0.1), "bonnet": (0.35, 0, 0.75), "front-wing": (0.2, 0.75, 0.35), "roof": (0, 0, 1.05), "glass": (0, 0, 0.8),
    "door-left": (0, 1.0, 0.15), "door-right": (0, -1.0, 0.15), "sill": (0, 0.6, -0.05), "rear-deck": (-0.25, 0, 0.95),
    "rear-wing-panel": (-0.2, 0.75, 0.3), "tail": (-0.8, 0, 0.1),
}


def build_body():
    bm = bmesh.new()
    grid = []
    for i in range(NST + 1):
        t = i / NST
        t = 0.5 - 0.5 * math.cos(math.pi * t)  # denser at the ends
        half = section(t)
        ring = [(y, z) for y, z in half] + [(-y, z) for y, z in half[::-1][1:-1]]
        grid.append([bm.verts.new((x_of(t), y, z)) for y, z in ring])
    for i in range(NST):
        a, b = grid[i], grid[i + 1]
        m = len(a)
        for k in range(m):
            bm.faces.new((a[k], a[(k + 1) % m], b[(k + 1) % m], b[k]))
    bm.faces.new(grid[0][::-1])
    bm.faces.new(grid[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    ws0, ws1 = x_of(PR["ws"][0]), x_of(PR["ws"][1])
    rw0, rw1 = x_of(PR["rw"][0]), x_of(PR["rw"][1])
    door_f, door_r = ws0 - 0.08, x_of(PR["rw"][0]) + 0.02
    nose_x, tail_x = XF + RF + 0.14, XR - RRr - 0.16
    # clean panel shut lines: cut the shell along the planes that separate panels
    def cut(co, no):
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no)
    for x in (nose_x, tail_x, door_f, door_r):
        cut((x, 0, 0), (1, 0, 0))
    cut((0, 0, BELT + 0.012), (0, 0, 1))
    cut((0, 0, CLEAR + 0.2), (0, 0, 1))
    for sgn in (1, -1):
        cut((0, sgn * W / 2 * 0.5, 0), (0, 1, 0))
        cut((0, sgn * W / 2 * 0.7, 0), (0, 1, 0))
        cut((0, sgn * W / 2 * 0.36, 0), (0, 1, 0))

    # wheel arches: pull outer-skin vertices inside each arch circle onto the circle, then drop collapsed faces
    moved = set()
    for v in bm.verts:
        if abs(v.co.y) < W / 2 * 0.5:
            continue
        for ax, R in ((XF, RF), (XR, RRr)):
            Ra = R + 0.045
            dx, dz = v.co.x - ax, v.co.z - R
            if math.hypot(dx, dz) < Ra:
                if dz >= 0:
                    k = Ra / max(math.hypot(dx, dz), 1e-6)
                    v.co.x, v.co.z = ax + dx * k, R + dz * k
                else:
                    v.co.x = ax + math.copysign(math.sqrt(max(Ra * Ra - dz * dz, 0)), dx if abs(dx) > 1e-6 else 1)
                moved.add(v)
                break
    kill = [f for f in bm.faces if all(v in moved for v in f.verts)]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0005)
    idx = {n: i for i, n in enumerate(PANEL_NAMES)}
    for f in bm.faces:
        c = f.calc_center_median()
        t = min(max(t_of(c.x), 0), 1)
        side = abs(c.y)
        hw = W / 2 * smooth(PR["width"], t)
        if c.z > BELT + 0.012 and greenhouse(t) and ws0 + 0.02 >= c.x >= rw1 - 0.02:
            f.material_index = idx["roof"] if (side < W / 2 * 0.36 and ws1 >= c.x >= rw0) else idx["glass"]
        elif c.x > nose_x:
            f.material_index = idx["nose"]
        elif c.x < tail_x:
            f.material_index = idx["tail"]
        elif c.z < CLEAR + 0.2 and door_f > c.x > door_r:
            f.material_index = idx["sill"]
        elif door_f > c.x > door_r and side > W / 2 * 0.7:
            f.material_index = idx["door-left" if c.y > 0 else "door-right"]
        elif c.x >= door_f:
            f.material_index = idx["bonnet"] if side < W / 2 * 0.5 else idx["front-wing"]
        elif c.x <= door_r:
            f.material_index = idx["rear-deck"] if side < W / 2 * 0.5 else idx["rear-wing-panel"]
        else:  # between doors above the sill, inboard: cabin top structure behind glass
            f.material_index = idx["roof"]
    me = bpy.data.meshes.new("body")
    bm.to_mesh(me)
    bm.free()
    for n in PANEL_NAMES:
        me.materials.append(bpy.data.materials.new("tmp-" + n))
    for p in me.polygons:
        p.use_smooth = True
    body = bpy.data.objects.new("body", me)
    scene.collection.objects.link(body)
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.separate(type="MATERIAL")
    bpy.ops.object.mode_set(mode="OBJECT")
    pieces = [o for o in scene.collection.objects if o.name.startswith("body")]
    labels = {
        "nose": ("Front bumper and nose", "bumper"), "bonnet": ("Front lid", "bonnet"), "front-wing": ("Front wings", "body"),
        "roof": ("Roof", "roof"), "glass": ("Glazing", "glass"), "door-left": ("Door (left)", "door"),
        "door-right": ("Door (right)", "door"), "sill": ("Side sills", "body"), "rear-deck": (S.get("rearDeckLabel", "Engine cover"), "bootlid"),
        "rear-wing-panel": ("Rear wings and side intakes", "body"), "tail": ("Rear bumper and tail", "bumper"),
    }
    for o in pieces:
        scene.collection.objects.unlink(o)
        if not o.data.polygons:
            continue
        key = o.data.materials[o.data.polygons[0].material_index].name[4:]
        o.name = "body-" + key
        o.data.materials.clear()
        o.data.materials.append(GLASS if key == "glass" else CARBON if key == "sill" else PAINT)
        for p in o.data.polygons:
            p.material_index = 0
        mod = o.modifiers.new("panel", "SOLIDIFY")
        mod.thickness = 0.006 if key == "glass" else 0.012
        mod.offset = -1
        lab, dfn = labels[key]
        link(o, group="body", label=lab, defn=dfn, fact=S.get("bodyFacts", {}).get(key), parent=root, explode=PANEL_EXPLODE[key])
    for sgn in (1, -1):
        link(box(f"headlamp-{'l' if sgn > 0 else 'r'}", (0.18, 0.2, 0.03), (XF + RF * 0.95, sgn * W * 0.37, arch_z(XF + RF) - 0.04), LAMP, rot=(0, -0.3, 0), bevel=0.01),
             group="body", label="Headlamp", defn="body", parent=root, explode=(0.75, sgn * 0.3, 0.3))
    link(box("tail-lamp", (0.03, W * 0.8, 0.035), (X_TAIL + 0.09, 0, H * smooth(PR["top"], 0.97) - 0.07), TAIL, bevel=0.01),
         group="body", label="Tail lamps", defn="body", parent=root, explode=(-0.85, 0, 0.15))


build_body()

# ───────────────────────── chassis ─────────────────────────
CH = S["chassis"]
cab_f, cab_r = x_of(PR["ws"][0]) + 0.05, S["packaging"]["bulkheadX"]
if CH["type"] == "carbon-tub":
    tub = box("monocoque", (cab_f - cab_r, W * 0.82, 0.42), ((cab_f + cab_r) / 2, 0, CLEAR + 0.2), CARBON, bevel=0.05)
    link(tub, group="chassis", label=CH.get("label", "Carbon-fibre monocoque"), defn="monocoque", fact=CH.get("fact"), parent=root)
    link(box("bulkhead", (0.05, W * 0.8, 0.75), (cab_r - 0.02, 0, CLEAR + 0.38), CARBON, bevel=0.01),
         group="chassis", label="Rear bulkhead", defn="firewall", fact=CH.get("fact"), parent=root)
elif CH["type"] == "spaceframe":
    rails = []
    for sgn in (1, -1):
        y = sgn * W * 0.36
        rails.append(tube(f"sill-rail-{sgn}", [(XF + 0.5, y * 0.8, CLEAR + 0.12), (cab_f, y, CLEAR + 0.12), (cab_r, y, CLEAR + 0.12), (XR - 0.6, y * 0.8, CLEAR + 0.2)], 0.045, ALU))
        rails.append(tube(f"upper-rail-{sgn}", [(XF + 0.3, y * 0.85, CLEAR + 0.42), (cab_f, y, CLEAR + 0.45), (cab_r, y, CLEAR + 0.45), (XR - 0.5, y * 0.85, CLEAR + 0.45)], 0.035, ALU))
    for i, r in enumerate(rails):
        link(r, group="chassis", label=CH.get("label", "Aluminium chassis rails"), defn="chassis", fact=CH.get("fact"), parent=root)
    link(box("floor", (cab_f - cab_r, W * 0.72, 0.02), ((cab_f + cab_r) / 2, 0, CLEAR + 0.05), ALU),
         group="chassis", label="Floor", defn="chassis", parent=root)
    link(box("bulkhead", (0.04, W * 0.78, 0.55), (cab_r - 0.02, 0, CLEAR + 0.3), CARBON if CH.get("carbonBulkhead") else ALU, bevel=0.01),
         group="chassis", label="Carbon-fibre bulkhead" if CH.get("carbonBulkhead") else "Bulkhead", defn="firewall", fact=CH.get("bulkheadFact"), parent=root)
else:  # unibody
    link(box("floorpan", (L * 0.78, W * 0.78, 0.03), (0.1, 0, CLEAR + 0.06), STEEL),
         group="chassis", label=CH.get("label", "Body-in-white floor"), defn="chassis", fact=CH.get("fact"), parent=root)
    for sgn in (1, -1):
        link(box(f"sill-{sgn}", (WB * 0.9, 0.12, 0.16), (0, sgn * W * 0.42, CLEAR + 0.12), STEEL, bevel=0.01),
             group="chassis", label="Sill member", defn="chassis", parent=root)
    link(box("bulkhead", (0.03, W * 0.8, 0.6), (cab_r, 0, CLEAR + 0.36), STEEL), group="chassis", label="Rear bulkhead", defn="firewall", parent=root)
# underbody & diffuser
link(box("underbody", (L * 0.7, W * 0.8, 0.012), (0.05, 0, CLEAR + 0.01), CARBON), group="aero", label="Flat underbody", defn="underbody", schematic=True, parent=root)
dif = box("diffuser", (0.55, W * 0.75, 0.012), (X_TAIL + 0.42, 0, CLEAR + 0.08), CARBON, rot=(0, -0.22, 0))
link(dif, group="aero", label=S["aero"].get("diffuserLabel", "Rear diffuser"), defn="diffuser", fact=S["aero"].get("diffuserFact"), schematic=not S["aero"].get("diffuserFact"), parent=root)
for k in range(5):
    y = (k - 2) * W * 0.15
    link(box(f"diffuser-strake-{k}", (0.5, 0.01, 0.12), (X_TAIL + 0.45, y, CLEAR + 0.12), CARBON, rot=(0, -0.22, 0)),
         group="aero", label="Diffuser strakes", defn="diffuser", schematic=True, parent=root)

# ───────────────────────── wheels, brakes, suspension ─────────────────────────


def wheel_corner(tag, x, y, R, w, brake, susp):
    sgn = 1 if y > 0 else -1
    hub = Vector((x, y, R))
    tyre = cyl(f"tyre-{tag}", R, w, hub, RUBBER, axis="Y", seg=48)
    # hollow look: inner rim visible from outside
    link(tyre, group="wheels", label="Tyre", defn="tyre", fact=S["wheels"].get("tyreFact"), parent=root)
    rim = cyl(f"rim-{tag}", R * 0.72, w * 0.9, hub + Vector((0, sgn * 0.004, 0)), DARK, axis="Y", seg=40)
    link(rim, group="wheels", label="Wheel rim", defn="wheel", parent=root)
    for k in range(S["wheels"].get("spokes", 10)):
        a = 2 * math.pi * k / S["wheels"].get("spokes", 10)
        sp = box(f"spoke-{tag}-{k}", (0.045, 0.03, R * 0.68), hub + Vector((math.sin(a) * R * 0.36, sgn * (w * 0.47), math.cos(a) * R * 0.36)), RIM, rot=(0, a, 0))
        link(sp, group="wheels", label="Wheel rim", defn="wheel", parent=root)
    dr = brake["d"] / 2
    disc = cyl(f"brake-disc-{tag}", dr, brake.get("t", 0.034), hub - Vector((0, sgn * w * 0.18, 0)), CCB if brake.get("ccb") else STEEL, axis="Y", seg=48)
    link(disc, group="brakes", label=f"Brake disc ⌀{round(brake['d'] * 1000)} mm" + (" (carbon-ceramic)" if brake.get("ccb") else ""), defn="disc", fact=brake.get("fact"), parent=root)
    pist = brake.get("pistons")
    cal = box(f"caliper-{tag}", (0.06 + 0.011 * (pist or 4), 0.09, 0.08), hub + Vector((-0.02 * (1 if x > 0 else -1), -sgn * w * 0.18, dr * 0.78)), CALIPER, rot=(0, (0.5 if x > 0 else -0.5), 0), bevel=0.012)
    link(cal, group="brakes", label=f"{pist}-piston calliper" if pist else "Brake calliper", defn="caliper", fact=brake.get("fact"), schematic=not pist, parent=root)
    upright = box(f"upright-{tag}", (0.08, 0.06, R * 1.1), hub - Vector((0, sgn * w * 0.42, 0)), CAST, bevel=0.01)
    link(upright, group="suspension", label="Upright (hub carrier)", defn="knuckle", parent=root)
    inner_y = y - sgn * (w / 2 + 0.33)
    kind = susp["type"]
    fact = susp.get("fact")
    sch = susp.get("schematic", False)
    if kind in ("double-wishbone", "pushrod"):
        for lvl, z in (("upper", R * 1.45), ("lower", R * 0.55)):
            for dx in (0.16, -0.16):
                link(tube(f"wishbone-{lvl}-{tag}-{dx}", [(x, y - sgn * w * 0.42, z), (x + dx, inner_y, z + (0.02 if lvl == "upper" else 0))], 0.014, STEEL),
                     group="suspension", label=f"{lvl.title()} wishbone", defn="wishbone", fact=fact, schematic=sch, parent=root)
        if kind == "pushrod":
            link(tube(f"pushrod-{tag}", [(x, y - sgn * w * 0.42, R * 0.6), (x, inner_y + sgn * 0.05, R * 1.9)], 0.012, STEEL),
                 group="suspension", label="Pushrod", defn="pushrod", fact=fact, schematic=sch, parent=root)
            d0, d1 = (x, inner_y + sgn * 0.02, R * 1.95), (x - 0.38 * (1 if x > 0 else -1), sgn * 0.12, R * 2.0)
        else:
            d0, d1 = (x + 0.02, y - sgn * w * 0.42, R * 0.7), (x + 0.02, inner_y + sgn * 0.08, R * 2.05)
    else:  # multi-link
        for k, (dx, z) in enumerate(((0.18, R * 1.4), (-0.12, R * 1.45), (0.2, R * 0.6), (-0.2, R * 0.55), (-0.32, R * 0.9))):
            link(tube(f"link-{k}-{tag}", [(x + dx * 0.25, y - sgn * w * 0.42, z), (x + dx, inner_y, z)], 0.012, STEEL),
                 group="suspension", label="Multi-link arm", defn="wishbone", fact=fact, schematic=sch, parent=root)
        d0, d1 = (x + 0.04, y - sgn * w * 0.42, R * 0.7), (x + 0.04, inner_y + sgn * 0.1, R * 2.05)
    top_here = H * smooth(PR["top"], min(max(t_of(x), 0), 1)) - 0.07
    if d1[2] > top_here:
        d1 = (d1[0] - (0.3 if x > 0 else -0.3), d1[1], top_here)
    dv = Vector(d1) - Vector(d0)
    damper = cyl(f"damper-{tag}", 0.024, dv.length, (Vector(d0) + Vector(d1)) / 2, mat("damper", (0.75, 0.55, 0.12), metal=0.6, rough=0.4))
    damper.rotation_euler = dv.to_track_quat("Z", "Y").to_euler()
    link(damper, group="suspension", label=susp.get("damperLabel", "Damper"), defn="damper", fact=susp.get("damperFact", fact), schematic=sch and not susp.get("damperFact"), parent=root)
    spring = torus(f"spring-{tag}", 0.045, 0.008, (Vector(d0) + Vector(d1)) / 2, mat("spring", (0.65, 0.12, 0.1), metal=0.5, rough=0.4), axis="Z", seg=(24, 8))
    spring.scale = (1, 1, 1)
    spring.rotation_euler = damper.rotation_euler
    link(spring, group="suspension", label="Coil spring", defn="spring", parent=root)
    return hub


for tag, x, y, R, w, br, su in (
    ("fl", XF, TF / 2, RF, WF, S["brakes"]["front"], S["suspension"]["front"]),
    ("fr", XF, -TF / 2, RF, WF, S["brakes"]["front"], S["suspension"]["front"]),
    ("rl", XR, TR / 2, RRr, WR, S["brakes"]["rear"], S["suspension"]["rear"]),
    ("rr", XR, -TR / 2, RRr, WR, S["brakes"]["rear"], S["suspension"]["rear"]),
):
    wheel_corner(tag, x, y, R, w, br, su)

# steering rack
link(cyl("steering-rack", 0.025, TF * 0.6, (XF - 0.12, 0, RF * 1.0), STEEL, axis="Y"), group="steering", label="Steering rack", defn="rack", parent=root)

# ───────────────────────── powertrain ─────────────────────────
PK = S["packaging"]
E = S.get("engine")
CRANK_Z = PK.get("crankZ", 0.34)


def engine():
    if not E:
        return
    ex0 = PK["engineFrontX"]  # x of the engine's front face (crank axis is longitudinal)
    dirx = -1 if PK.get("engineFacing", "rear") == "rear" else 1  # engine body extends rearward from ex0
    bore = E.get("bore", 0.09)
    pitch = E.get("pitch", bore * 1.18)
    stroke = E.get("stroke", bore * 0.9)
    if E["layout"] == "V":
        banks = [(+E["bankAngle"] / 2, E["cylinders"] // 2), (-E["bankAngle"] / 2, E["cylinders"] // 2)]
        rows = 1
    elif E["layout"] == "flat":
        banks = [(90, E["cylinders"] // 2), (-90, E["cylinders"] // 2)]
        rows = 1
    elif E["layout"] == "W":
        banks = [(+E["bankAngle"] / 2, E["cylinders"] // 2), (-E["bankAngle"] / 2, E["cylinders"] // 2)]
        rows = 2  # each 'bank' is a narrow-angle VR8 with two staggered rows
    per_row = max(b[1] for b in banks) // rows
    blen = per_row * pitch + (pitch / 2 if rows == 2 else 0) + 0.1
    cx = ex0 + dirx * blen / 2
    eng = empty("engine", (0, 0, 0))
    link(eng, group="engine", label=E["label"], defn="engine", fact=E.get("fact"), note=E.get("note"), parent=root)
    link(box("crankcase", (blen, 0.30 if E["layout"] != "flat" else 0.22, 0.22), (cx, 0, CRANK_Z - 0.04), CAST, bevel=0.02),
         group="engine", label="Crankcase", defn="block", fact=E.get("fact"), parent=eng)
    link(box("sump", (blen * 0.9, 0.26, 0.08 if E.get("drySump") else 0.14), (cx, 0, CRANK_Z - 0.2), CAST, bevel=0.015),
         group="engine", label="Dry-sump pan" if E.get("drySump") else "Oil sump", defn="sump", fact=E.get("sumpFact"), parent=eng)
    # crankshaft with throws
    crank = cyl("crankshaft", 0.03, blen + 0.06, (cx, 0, CRANK_Z), STEEL, axis="X")
    link(crank, group="engine", label=f"Crankshaft ({E['crank']})" if E.get("crank") else "Crankshaft", defn="crankshaft", fact=E.get("crankFact"), parent=eng)
    deck = stroke * 1.9 + 0.1
    heads = []
    n_cyl = 0
    for bi, (ang, ncyl) in enumerate(banks):
        a = math.radians(ang)
        axis = Vector((0, math.sin(a), math.cos(a)))
        bank_center = Vector((cx, 0, CRANK_Z)) + axis * (0.12 + deck / 2)
        bw = bore * (2.2 if rows == 2 else 1.45)
        bankblk = box(f"cylinder-bank-{bi}", (blen, bw, deck), bank_center, CAST, rot=(-a, 0, 0), bevel=0.015)
        side = "left" if math.sin(a) > 0 else "right" if math.sin(a) < 0 else ""
        link(bankblk, group="engine", label=f"Cylinder bank ({side})" if rows == 1 else f"Cylinder block ({side}, staggered VR8)", defn="block", fact=E.get("fact"),
             note=E.get("bankNote"), schematic=E.get("bankSchematic", False), parent=eng)
        head_c = Vector((cx, 0, CRANK_Z)) + axis * (0.12 + deck + 0.07)
        hd = box(f"head-{bi}", (blen, bw * 1.1, 0.12), head_c, ALU, rot=(-a, 0, 0), bevel=0.02)
        link(hd, group="engine", label=f"Cylinder head ({side})", defn="head", parent=eng)
        cam = box(f"cam-cover-{bi}", (blen * 0.95, bw * 0.95, 0.05), head_c + axis * 0.08, srgb(E.get("camCover", "#2a2c30")) and mat("cam-cover", srgb(E.get("camCover", "#2a2c30")), metal=0.3, rough=0.35, coat=0.4), rot=(-a, 0, 0), bevel=0.015)
        link(cam, group="engine", label="Cam cover", defn="camshaft", parent=eng)
        heads.append((head_c, axis, a, side))
        # pistons (for exploration): one per cylinder, inside the bank
        perp = Vector((0, math.cos(a), -math.sin(a)))
        for r in range(rows):
            for k in range(ncyl // rows):
                px = ex0 + dirx * (0.05 + pitch / 2 + k * pitch + (pitch / 2 if r == 1 else 0))
                off = perp * ((r - 0.5) * bore * 1.05 if rows == 2 else 0)
                pc = Vector((px, 0, CRANK_Z)) + axis * (0.12 + deck * 0.55) + off
                pis = cyl(f"piston-{bi}-{r}-{k}", bore / 2 * 0.96, bore * 0.6, pc, ALU, rot=(-a, 0, 0), seg=24)
                n_cyl += 1
                link(pis, group="engine", label="Piston", defn="piston", fact=E.get("boreFact"), parent=eng,
                     note=f"Bore {round(bore * 1000, 1)} mm" + (f", stroke {round(stroke * 1000, 2)} mm" if E.get("stroke") else ""))
                rod = tube(f"conrod-{bi}-{r}-{k}", [Vector((px, 0, CRANK_Z)) + off * 0.3, pc - axis * bore * 0.3], 0.01, STEEL, seg=8)
                link(rod, group="engine", label="Connecting rod", defn="conrod", parent=eng)
    # intake
    if E.get("induction") == "na":
        plen = box("intake-plenum", (blen * 0.9, 0.24, 0.12), (cx, 0, CRANK_Z + deck + 0.38 if E["layout"] != "flat" else CRANK_Z + 0.3), mat("intake", (0.08, 0.08, 0.09), rough=0.4, coat=0.5), bevel=0.03)
        link(plen, group="engine", label=E.get("intakeLabel", "Intake plenum"), defn="intake", fact=E.get("intakeFact"), parent=eng)
        for hc, axis, a, side in heads:
            for k in range(E["cylinders"] // len(heads)):
                px = ex0 + dirx * (0.05 + pitch / 2 + k * pitch)
                tb = cyl(f"throttle-{side}-{k}", 0.026, 0.07, (px, hc.y * 0.5, plen.location.z - 0.05), ALU, seg=16)
                link(tb, group="engine", label="Individual throttle body" if E.get("itb") else "Intake runner", defn="throttle", fact=E.get("intakeFact"), parent=eng)
    # exhaust manifolds & turbos
    T = E.get("turbos", 0)
    ex_out = []
    for hi, (hc, axis, a, side) in enumerate(heads):
        perp = Vector((0, math.cos(a), -math.sin(a))) * (1 if math.sin(a) >= 0 else -1)
        outside = hc + perp * 0.12 * (1 if math.sin(a) >= 0 else -1) * (-1 if E.get("hotVee") else 1)
        mani = tube(f"exhaust-manifold-{side}", [outside + Vector((ex0 + dirx * 0.08 - cx, 0, 0)), outside, outside + Vector((dirx * blen * 0.5, 0, -0.1))], 0.03, HOT)
        link(mani, group="exhaust", label=f"Exhaust manifold ({side})", defn="manifold", parent=root)
        ex_out.append(outside + Vector((dirx * blen * 0.5, 0, -0.1)))
    turbo_parts = []
    if T:
        per_side = T // 2 if T >= 2 else 1
        for i, (hc, axis, a, side) in enumerate(heads):
            for j in range(per_side if T >= 2 else (1 if i == 0 else 0)):
                base = ex_out[i] + Vector((dirx * (0.12 + 0.2 * j), 0, 0.02 + 0.1 * j))
                th = torus(f"turbo-housing-{side}-{j}", 0.06, 0.035, base, HOT, axis="Y", seg=(28, 10))
                cw = cyl(f"turbo-compressor-{side}-{j}", 0.075, 0.06, base + Vector((0, 0.08 * (1 if base.y > 0 else -1), 0)), ALU, axis="Y", seg=28)
                wheel = cyl(f"turbine-wheel-{side}-{j}", 0.04, 0.03, base, STEEL, axis="Y", seg=12)
                wheel["spin"] = "turbo"
                lab = E.get("turboLabel", "Turbocharger")
                if T == 4:
                    lab = f"Turbocharger {'primary' if j == 0 else 'secondary'} ({side})"
                for o in (th, cw, wheel):
                    link(o, group="engine", label=lab, defn="turbo", fact=E.get("turboFact"), schematic=E.get("turboPlacementSchematic", True), parent=root)
                turbo_parts.append(base)
                if E.get("wastegates"):
                    link(cyl(f"wastegate-{side}-{j}", 0.025, 0.06, base + Vector((dirx * 0.08, 0, 0.07)), mat("actuator", (0.12, 0.13, 0.15), metal=0.5, rough=0.4), seg=16),
                         group="engine", label="Electronic wastegate actuator", defn="wastegate", fact=E.get("wastegateFact"), schematic=True, parent=root)
        for i in range(E.get("intercoolers", 0)):
            sgn = 1 if i % 2 == 0 else -1
            ic = box(f"intercooler-{i}", (0.32, 0.06, 0.22), (cx + dirx * 0.1, sgn * W * 0.34, CRANK_Z + 0.3), RAD, rot=(0, 0, 0.12 * sgn), bevel=0.01)
            link(ic, group="cooling", label=E.get("intercoolerLabel", "Charge-air cooler"), defn="intercooler", fact=E.get("intercoolerFact"), schematic=E.get("intercoolerSchematic", True), parent=root)
    # exhaust: cats, silencer, tailpipes
    tz = PK.get("tailpipeZ", CLEAR + 0.2)
    tips = PK.get("tailpipes", [(0.1,), (-0.1,)])
    sil_x = X_TAIL + 0.32
    sil = box("silencer", (0.28, W * 0.55, 0.2), (sil_x, 0, tz + 0.02), HOT, bevel=0.04)
    link(sil, group="exhaust", label="Silencer", defn="muffler", schematic=True, parent=root)
    for i, p in enumerate(ex_out):
        c = p + Vector((dirx * 0.25, 0, -0.06))
        link(cyl(f"catalyst-{i}", 0.06, 0.24, c, HOT, axis="X", seg=20), group="exhaust", label="Catalytic converter", defn="catalyst", schematic=True, parent=root)
        link(tube(f"exhaust-pipe-{i}", [c + Vector((dirx * 0.12, 0, 0)), Vector((sil_x + 0.1, p.y * 0.6, tz + 0.02))], 0.03, HOT), group="exhaust", label="Exhaust pipe", defn="exhaust", schematic=True, parent=root)
    for i, (y, *rest) in enumerate(tips):
        z = rest[0] if rest else tz
        link(cyl(f"tailpipe-{i}", PK.get("tailpipeR", 0.045), 0.16, (X_TAIL + 0.08, y, z), STEEL, axis="X", seg=24), group="exhaust", label="Tailpipe", defn="exhaust", fact=PK.get("tailpipeFact"), schematic=not PK.get("tailpipeFact"), parent=root)
    return cx, blen


eng_geom = engine()

# gearbox
G = S.get("gearbox")
gx = PK.get("gearboxX", 0)
if not G:
    pass
elif G.get("orientation") == "transverse":
    gb = box("gearbox", (0.36, 0.72, 0.36), (gx, 0, CRANK_Z + 0.02), CAST, bevel=0.03)
else:
    gb = box("gearbox", (G.get("length", 0.62), 0.32, 0.34), (gx, 0, CRANK_Z - 0.02), CAST, bevel=0.03)
if G:
    link(gb, group="transmission", label=G["label"], defn="dct" if G["type"] in ("dct", "lst") else "gearbox", fact=G.get("fact"),
         schematic=G.get("schematic", False), note=G.get("note"), parent=root)
if G and G["type"] in ("dct", "lst"):
    cl = cyl("dual-clutch", 0.13, 0.12, (gx + G.get("clutchSide", 1) * (G.get("length", 0.62) / 2 + 0.06 if G.get("orientation") != "transverse" else 0.22), 0, CRANK_Z), STEEL, axis="X", seg=36)
    link(cl, group="transmission", label=G.get("clutchLabel", "Twin wet clutches"), defn="clutch", fact=G.get("clutchFact", G.get("fact")), parent=root)
# rear driveshafts
for sgn in (1, -1):
    link(tube(f"driveshaft-rear-{sgn}", [(XR, sgn * 0.15, RRr), (XR, sgn * (TR / 2 - WR * 0.45), RRr)], 0.022, STEEL), group="drivetrain", label="Rear driveshaft", defn="halfshaft", parent=root)
if S.get("drive", "").startswith("awd") and not S.get("noFrontShafts"):
    for sgn in (1, -1):
        link(tube(f"driveshaft-front-{sgn}", [(XF, sgn * S.get("frontShaftInner", 0.15), RF), (XF, sgn * (TF / 2 - WF * 0.45), RF)], 0.022, STEEL), group="drivetrain", label="Front driveshaft", defn="halfshaft", parent=root)
if S.get("drive") == "awd-mech":
    link(box("front-diff", (0.24, 0.3, 0.22), (XF, 0, RF), CAST, bevel=0.02), group="drivetrain", label=S.get("frontDiffLabel", "Front differential"), defn="differential", fact=S.get("frontDiffFact"), parent=root)
    link(tube("propshaft", [(gx + 0.35, 0, CRANK_Z - 0.1), (XF - 0.15, 0, RF)], 0.03, STEEL), group="drivetrain", label="Propeller shaft to front axle", defn="propshaft", schematic=True, parent=root)

# ───────────────────────── electric drive ─────────────────────────
EL = S.get("electric") or {}
for m in EL.get("motors", []):
    x, y, z = m["pos"]
    if m.get("axial"):
        mo = cyl(m["id"], m.get("r", 0.13), m.get("len", 0.08), (x, y, z), ALU, axis="Y", seg=40)
    else:
        mo = cyl(m["id"], m.get("r", 0.11), m.get("len", 0.28), (x, y, z), ALU, axis=m.get("axis", "Y"), seg=40)
    link(mo, group="electric", label=m["label"], defn="emotor", fact=m.get("fact"), schematic=m.get("schematic", False), note=m.get("note"), parent=root)
    if m.get("ring", True):
        link(torus(m["id"] + "-hv", m.get("r", 0.11) * 0.9, 0.012, (x, y, z), ORANGE_HV, axis=m.get("axis", "Y"), seg=(32, 8)), group="electric", label=m["label"], defn="emotor", fact=m.get("fact"), schematic=m.get("schematic", False), parent=root)
for gbx in EL.get("gearboxes", []):
    link(box(gbx["id"], gbx["size"], gbx["pos"], CAST, bevel=0.02), group="transmission", label=gbx["label"], defn="reduction", fact=gbx.get("fact"), parent=root)
for inv in EL.get("inverters", []):
    link(box(inv["id"], inv.get("size", (0.26, 0.2, 0.08)), inv["pos"], mat("inverter", (0.2, 0.21, 0.24), metal=0.7, rough=0.35), bevel=0.01), group="electric", label=inv["label"], defn="inverter", fact=inv.get("fact"), schematic=inv.get("schematic", True), parent=root)
if EL.get("battery"):
    B = EL["battery"]
    for i, part in enumerate(B["boxes"]):
        link(box(f"battery-{i}", part["size"], part["pos"], BATT, bevel=0.015), group="electric", label=B["label"], defn="battery", fact=B.get("fact"), schematic=B.get("schematic", False), note=B.get("note"), parent=root)
    for i, (p0, p1) in enumerate(EL.get("hvCables", [])):
        link(tube(f"hv-cable-{i}", [p0, p1], 0.012, ORANGE_HV, seg=8), group="electric", label="High-voltage cabling", defn="hv", schematic=True, parent=root)

# ───────────────────────── cooling ─────────────────────────
for r in S.get("cooling", []):
    o = box(r["id"], r.get("size", (0.05, 0.5, 0.36)), r["pos"], RAD, rot=tuple(r.get("rot", (0, 0, 0))), bevel=0.008)
    link(o, group="cooling", label=r["label"], defn="radiator", fact=r.get("fact"), schematic=r.get("schematic", False), note=r.get("note"), parent=root)
    if r.get("fan", True):
        fan = cyl(r["id"] + "-fan", min(r.get("size", (0.05, 0.5, 0.36))[1:]) * 0.4, 0.04, Vector(r["pos"]) - Vector((0.05 if r["pos"][0] > 0 else -0.05, 0, 0)), DARK, axis="X", seg=24)
        fan.rotation_euler = (0, math.pi / 2, 0)
        link(fan, group="cooling", label="Cooling fan", defn="fan", schematic=True, parent=root)

# fuel tank
if S.get("fuelTank"):
    ft = S["fuelTank"]
    link(box("fuel-tank", ft["size"], ft["pos"], mat("tank", (0.25, 0.26, 0.28), rough=0.6), bevel=0.03), group="chassis", label=ft["label"], defn="fueltank", fact=ft.get("fact"), schematic=ft.get("schematic", True), parent=root)

# ───────────────────────── aero ─────────────────────────
A = S["aero"]
wz = H * smooth(PR["top"], 0.93)
wing = A.get("wing")
if wing == "swan-neck":
    wy = W * 0.86
    wx = X_TAIL + 0.32
    main = box("wing-main", (0.3, wy, 0.025), (wx, 0, H + 0.08), CARBON, rot=(0, 0.12, 0), bevel=0.008)
    link(main, group="aero", label="Rear wing main plane (fixed)", defn="wing", fact=A.get("wingFact"), parent=root)
    flap = box("wing-flap-drs", (0.2, wy, 0.02), (wx + 0.08, 0, H + 0.2), CARBON, rot=(0, 0.3, 0), bevel=0.006)
    flap["anim"] = "drs"
    link(flap, group="aero", label="Upper wing element (hydraulic DRS)", defn="drs", fact=A.get("drsFact"), parent=root)
    for sgn in (1, -1):
        link(tube(f"swan-neck-{sgn}", [(wx - 0.25, sgn * W * 0.22, wz - 0.05), (wx - 0.2, sgn * W * 0.22, H + 0.12), (wx + 0.02, sgn * W * 0.22, H + 0.12)], 0.015, ALU), group="aero", label="Swan-neck wing mount", defn="wing", fact=A.get("wingFact"), parent=root)
        link(box(f"endplate-{sgn}", (0.36, 0.01, 0.22), (wx + 0.04, sgn * wy / 2, H + 0.12), CARBON), group="aero", label="Wing end plate", defn="wing", parent=root)
elif wing == "top-twin":
    wx = X_TAIL + 0.3
    for k, dz in enumerate((0.0, 0.1)):
        link(box(f"wing-element-{k}", (0.26, W * 0.95, 0.022), (wx + 0.06 * k, 0, H + 0.12 + dz), CARBON, rot=(0, 0.12 + 0.18 * k, 0), bevel=0.006), group="aero", label="Top-mounted twin-profile active wing", defn="wing", fact=A.get("wingFact"), parent=root)
    for sgn in (1, -1):
        link(tube(f"wing-pylon-{sgn}", [(wx - 0.3, sgn * W * 0.28, wz), (wx - 0.12, sgn * W * 0.3, H + 0.3), (wx + 0.05, sgn * W * 0.3, H + 0.26)], 0.018, CARBON), group="aero", label="Wing pylon", defn="wing", parent=root)
elif wing in ("deck-active", "gurney"):
    wx = X_TAIL + 0.28
    span = W * (0.86 if wing == "deck-active" else 0.8)
    el = box("wing-active", (0.32, span, 0.025), (wx, 0, wz + 0.04), CARBON if wing == "deck-active" else PAINT2, rot=(0, 0.05, 0), bevel=0.008)
    el["anim"] = "active-wing"
    link(el, group="aero", label=A.get("wingLabel", "Active rear wing"), defn="wing", fact=A.get("wingFact"), parent=root)
if A.get("splitter"):
    link(box("front-splitter", (0.25, W * 0.86, 0.015), (X_NOSE - 0.15, 0, CLEAR + 0.02), CARBON), group="aero", label="Front splitter", defn="splitter", fact=A.get("splitterFact"), parent=root)

# ───────────────────────── interior (simplified) ─────────────────────────
seat_x = (cab_f + cab_r) / 2 - 0.12
for sgn in (1, -1):
    link(box(f"seat-{sgn}", (0.5, 0.48, 0.12), (seat_x, sgn * W * 0.2, CLEAR + 0.18), LEATHER, bevel=0.04), group="interior", label="Seat", defn="seat", schematic=True, parent=root)
    link(box(f"seat-back-{sgn}", (0.1, 0.46, 0.62), (seat_x - 0.27, sgn * W * 0.2, CLEAR + 0.5), LEATHER, rot=(0, -0.35, 0), bevel=0.04), group="interior", label="Seat", defn="seat", schematic=True, parent=root)
link(box("dashboard", (0.28, W * 0.8, 0.14), (cab_f - 0.42, 0, BELT - 0.14), LEATHER, bevel=0.03), group="interior", label="Dashboard", defn="dashboard", schematic=True, parent=root)
link(torus("steering-wheel", 0.17, 0.018, (cab_f - 0.42, W * 0.2 * S.get("lhd", 1), BELT - 0.1), DARK, axis="Y", seg=(32, 10)), group="interior", label="Steering wheel", defn="steeringwheel", schematic=True, parent=root)
bpy.data.objects["steering-wheel"].rotation_euler = (0, math.radians(70), 0)

# ───────────────────────── explode vectors ─────────────────────────
G_DIR = {
    "body": 1.0, "glass": 1.0, "aero": 0.9, "engine": 0.8, "exhaust": 0.7, "transmission": 0.7, "electric": 0.7,
    "cooling": 0.8, "wheels": 1.0, "brakes": 0.75, "suspension": 0.55, "drivetrain": 0.5, "chassis": 0.0, "interior": 0.45, "steering": 0.3,
}
bpy.context.view_layer.update()
for o, override in PARTS:
    if o.type != "MESH":
        o["explode"] = [0.0, 0.0, 0.0]
        continue
    c = o.matrix_world @ (sum((Vector(b) for b in o.bound_box), Vector()) / 8)
    g = o["group"]
    k = G_DIR.get(g, 0.5)
    if override:
        v = Vector(override)
    elif g == "body":
        v = Vector((c.x * 0.25, c.y * 1.6, max(c.z - H * 0.4, 0) * 2.5 + 0.5))
        if "door" in o.name:
            v = Vector((0, 0.9 * (1 if c.y > 0 else -1), 0.25))
    elif g in ("wheels", "brakes", "suspension"):
        v = Vector((0, (0.75 if g == "wheels" else 0.45 if g == "brakes" else 0.25) * (1 if c.y > 0 else -1), 0))
    elif g == "engine":
        v = Vector((0, c.y * 0.6, 0.85))
    elif g in ("transmission", "drivetrain"):
        v = Vector((-0.45 if c.x < 0 else 0.3, c.y * 0.4, 0.45))
    elif g == "exhaust":
        v = Vector((-0.45, c.y * 0.5, -0.1))
    elif g == "cooling":
        v = Vector((0.35 if c.x > 0 else -0.2, c.y * 1.4, 0.35))
    elif g == "electric":
        v = Vector((0.1 * (1 if c.x > 0 else -1), c.y * 0.6, -0.35 if c.z < CLEAR + 0.3 else 0.5))
    elif g == "aero":
        v = Vector((-0.3 if c.x < 0 else 0.3, 0, 0.9 if c.z > H * 0.6 else -0.25))
    elif g == "interior":
        v = Vector((0, 0, 0.8))
    else:
        v = Vector((0, 0, 0))
    v *= 1.0 if override else max(k, 0.0001) if g not in ("wheels", "brakes", "suspension", "body") else 1.0
    # glTF is Y-up: (x, y, z)_blender -> (x, z, -y)_gltf
    o["explode"] = [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]

# ───────────────────────── export ─────────────────────────
OUT.parent.mkdir(parents=True, exist_ok=True)
for o in COL.objects:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", use_selection=False, export_extras=True, export_apply=True,
                          export_yup=True, export_materials="EXPORT", export_cameras=False, export_lights=False)
summary = {}
for o, _ in PARTS:
    summary.setdefault(o["group"], 0)
    summary[o["group"]] += 1
print(json.dumps({"glb": str(OUT), "parts": len(PARTS), "groups": summary, "bytes": OUT.stat().st_size}))

# ───────────────────────── renders ─────────────────────────
if RENDER_DIR:
    RENDER_DIR.mkdir(parents=True, exist_ok=True)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 88
    scene.render.film_transparent = False
    world = bpy.data.worlds.new("studio")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*srgb("#e9e7e3"), 1)
    bg.inputs["Strength"].default_value = 0.9
    scene.world = world
    # floor
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    fl = bpy.context.active_object
    fl.data.materials.append(mat("floor", srgb("#dcd9d4"), rough=0.55))
    for name, loc, energy, size in (("key", (4, -5, 6), 1600, 6), ("fill", (-5, 4, 4), 700, 8), ("rim", (-6, -3, 3), 900, 4)):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy, ld.size = energy, size
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 0.6)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)
    cam_d = bpy.data.cameras.new("cam")
    cam = bpy.data.objects.new("cam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam

    def shot(name, loc, target=(0, 0, 0.55), lens=50):
        cam.location = loc
        cam_d.lens = lens
        cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(RENDER_DIR / f"{name}.jpg")
        bpy.ops.render.render(write_still=True)
        print("rendered", name)

    def set_explode(f):
        for o, _ in PARTS:
            if "explode" in o.keys() and o.type == "MESH":
                e = o["explode"]
                base = o.get("_base")
                if base is None:
                    o["_base"] = list(o.location)
                    base = o["_base"]
                o.location = Vector(base) + f * Vector((e[0], -e[2], e[1]))

    def body_visible(v):
        for o, _ in PARTS:
            if o["group"] in ("body",):
                o.hide_render = not v

    shots = SHOTS or S.get("shots", ["front34", "rear34", "side", "top", "exploded", "engine"])
    scene.render.resolution_percentage = SCALE
    if "front34" in shots: shot("exterior-front-three-quarter", (L * 0.95, -L * 0.95, 1.25))
    if "rear34" in shots: shot("exterior-rear-three-quarter", (-L * 0.95, -L * 0.9, 1.35))
    if "side" in shots: shot("exterior-side", (0, -L * 1.55, 0.7), lens=55)
    if "top" in shots: shot("exterior-top", (0.01, 0, L * 2.0), target=(0, 0, 0), lens=50)
    if "exploded" in shots:
        set_explode(1.0)
        shot("engineering-exploded", (L * 1.1, -L * 1.2, 2.6), target=(0, 0, 0.7))
        set_explode(0.0)
    if "engine" in shots:
        body_visible(False)
        ex = eng_geom[0] if eng_geom else PK.get("gearboxX", 0)
        shot("engineering-powertrain", (ex - 2.0 if ex < 0 else ex + 2.0, -2.1, 1.7), target=(ex, 0, 0.42), lens=40)
        shot("engineering-chassis-top", (0.01, 0, L * 1.9), target=(0, 0, 0), lens=50)
        body_visible(True)
