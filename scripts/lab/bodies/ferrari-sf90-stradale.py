# Ferrari SF90 Stradale: detailed body for the Anatomotive lab (loaded by scripts/lab/blender_build.py).
#
# An Anatomotive reconstruction from published dimensions (length 4,710 mm, width 1,972 mm, height 1,186 mm,
# wheelbase 2,650 mm, tracks 1,679/1,652 mm) and reference photographs. It is not Ferrari surface data and
# carries no Ferrari marks. Feature lines (fender crowns, hood valley, cab-forward glasshouse, flying
# buttresses, flank intake) are keyframed along the car and lofted into one closed shell; the lab then cuts
# that shell into the rig's body panels.
#
# Frame: rig coordinates, x forward, y up, z left. Units: metres.
import bpy  # noqa: F401  (must load before bmesh)
import bmesh, math
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

# ───────────────────────── keyframes ─────────────────────────
# Each row: x, then values at that station. Interpolated with PCHIP (no overshoot) along x.
KEYS = {
    #            nose ...................................................................................................... tail
    "x":      [2.355, 2.33, 2.28, 2.18, 2.0, 1.7, 1.285, 1.08, 1.02, 0.88, 0.66, 0.4, 0.12, -0.2, -0.5, -0.7, -0.85, -1.0, -1.365, -1.7, -2.0, -2.2, -2.3, -2.355],
    "ybot":   [0.20, 0.135, 0.115, 0.11, 0.105, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.105, 0.11, 0.12, 0.14, 0.17, 0.23, 0.29, 0.34],
    "wmax":   [0.74, 0.82, 0.875, 0.92, 0.952, 0.975, 0.986, 0.976, 0.97, 0.96, 0.948, 0.938, 0.935, 0.937, 0.945, 0.957, 0.968, 0.977, 0.986, 0.981, 0.966, 0.94, 0.915, 0.885],
    "ywaist": [0.25, 0.26, 0.29, 0.33, 0.40, 0.47, 0.53, 0.53, 0.53, 0.53, 0.52, 0.51, 0.51, 0.52, 0.54, 0.56, 0.58, 0.60, 0.62, 0.62, 0.62, 0.62, 0.61, 0.60],
    "zc":     [0.60, 0.66, 0.71, 0.76, 0.795, 0.815, 0.825, 0.82, 0.818, 0.815, 0.805, 0.79, 0.78, 0.782, 0.79, 0.80, 0.81, 0.82, 0.832, 0.83, 0.82, 0.80, 0.78, 0.75],
    "yc":     [0.40, 0.44, 0.49, 0.56, 0.65, 0.75, 0.81, 0.80, 0.80, 0.81, 0.82, 0.83, 0.845, 0.86, 0.88, 0.90, 0.92, 0.94, 0.955, 0.945, 0.93, 0.91, 0.89, 0.83],
    "zv":     [0.30, 0.32, 0.34, 0.36, 0.38, 0.40, 0.42, 0.43, 0.45, 0.66, 0.625, 0.59, 0.57, 0.57, 0.58, 0.60, 0.55, 0.48, 0.45, 0.45, 0.45, 0.45, 0.45, 0.45],
    "yv":     [0.415, 0.48, 0.53, 0.58, 0.63, 0.69, 0.725, 0.75, 0.765, 0.89, 1.00, 1.10, 1.15, 1.16, 1.12, 1.045, 0.975, 0.945, 0.93, 0.92, 0.905, 0.885, 0.865, 0.805],
    "ytop":   [0.41, 0.46, 0.51, 0.55, 0.60, 0.65, 0.70, 0.73, 0.745, 0.85, 0.975, 1.10, 1.17, 1.186, 1.15, 1.07, 0.98, 0.925, 0.90, 0.89, 0.88, 0.87, 0.85, 0.79],
}
# Columns per cross-section segment, bottom centre to top centre: P0 underbody centre, P1 underbody edge,
# P2 lower tuck, P3 widest point, P4 shoulder, P5 crown / beltline, P6 hood valley / roof edge, P7 top centre.
SEG = [5, 3, 6, 5, 4, 8, 9]
P5_COL = sum(SEG[:5]); P6_COL = sum(SEG[:6]); NCOL = sum(SEG) + 1
DX = 0.012

FX, RX = 1.285, -1.365
ARCH = [(FX, 0.343, 0.343 + 0.04), (RX, 0.3485, 0.3485 + 0.042)]  # wheel x, centre height, arch radius


def pchip(xs, ys):
    """Monotone cubic interpolation (Fritsch-Carlson). xs ascending."""
    n = len(xs)
    h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    d = [(ys[i + 1] - ys[i]) / h[i] for i in range(n - 1)]
    m = [0.0] * n
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, n - 1):
        if d[i - 1] * d[i] <= 0:
            m[i] = 0.0
        else:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    def f(x):
        x = min(max(x, xs[0]), xs[-1])
        i = max(0, min(n - 2, next((k for k in range(n - 1) if x <= xs[k + 1]), n - 2)))
        t = (x - xs[i]) / h[i]
        h00, h10, h01, h11 = 2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2
        return h00 * ys[i] + h10 * h[i] * m[i] + h01 * ys[i + 1] + h11 * h[i] * m[i + 1]
    return f


_xs = list(reversed(KEYS["x"]))
F = {k: pchip(_xs, list(reversed(v))) for k, v in KEYS.items() if k != "x"}


def smooth(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def window(x, a, b, ramp):
    return smooth(a - ramp, a + ramp, x) * (1 - smooth(b - ramp, b + ramp, x))


def catmull(pts, seg):
    out = []
    n = len(pts)
    for i in range(n - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, n - 1)]
        for k in range(seg[i]):
            t = k / seg[i]
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in range(2)))
    out.append(pts[-1])
    return out


def section(x):
    v = {k: f(x) for k, f in F.items()}
    w = v["wmax"]
    # Flank intake: the SF90's scoop between door and rear wheel, pushed into the side.
    scoop = window(x, -0.98, -0.62, 0.08)
    w3 = w - 0.055 * scoop
    # Door crease: a slight undercut below the beltline along the door.
    door = window(x, -0.55, 0.85, 0.12)
    pts = [
        (0.0, v["ybot"]),
        (w - 0.13, v["ybot"]),
        (w - 0.03, v["ybot"] + 0.05),
        (w3 - 0.03 * door, v["ywaist"]),
        (w - 0.018 - 0.035 * scoop - 0.02 * door, v["yc"] - 0.05),
        (v["zc"], v["yc"]),
        (v["zv"], v["yv"]),
        (0.0, v["ytop"]),
    ]
    return catmull(pts, SEG)


# ───────────────────────── regions → material slots ─────────────────────────
PAINT, GLASS, ROOF, GRILLE, CARBON, LOUVRE = range(6)


def face_material(x, y, col, z):
    top = col >= P6_COL            # between roof edge / hood valley and the centre line
    side_glass = P5_COL <= col < P6_COL
    if top and 0.22 < x < 1.015: return GLASS                       # windscreen
    if top and -0.80 < x <= 0.22: return ROOF if x > -0.55 else GLASS  # black roof, then small rear glass
    if col in (P6_COL - 1, P6_COL) and -0.62 < x < 0.95: return ROOF   # A-pillar and roof rail
    if side_glass and -0.62 - (1.1 - y) * 0.45 < x < 0.93 and y > 0.83: return GLASS
    if top and -1.95 < x < -0.92 and z < 0.36: return LOUVRE       # engine cover louvres between the buttresses
    if col < sum(SEG[:2]): return CARBON                            # underbody
    if x > 2.3 and y <= 0.15: return CARBON                         # splitter lip
    if -1.0 < x < 0.95 and y < 0.2: return CARBON                   # side skirt
    return PAINT


def build_shell():
    xs = []
    x = KEYS["x"][-1]
    while x < KEYS["x"][0] - 1e-9:
        xs.append(x); x += DX
    xs.append(KEYS["x"][0])
    bm = bmesh.new()
    rings = []
    for x in xs:
        half = section(x)
        full = half + [(-z, y) for z, y in reversed(half[1:-1])]
        rings.append([bm.verts.new((x, y, z)) for z, y in full])
    m = len(rings[0])
    for i in range(len(rings) - 1):
        for j in range(m):
            k = (j + 1) % m
            f = bm.faces.new((rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]))
            f.smooth = True
            c = f.calc_center_median()
            col = j if j < NCOL - 1 else 2 * NCOL - 3 - j
            f.material_index = face_material(c.x, c.y, col, abs(c.z))
    # end caps: inset ring, then a poked centre, so the nose and tail close cleanly
    for ring, sgn in ((rings[0], -1), (rings[-1], 1)):
        cen = sum((v.co for v in ring), Vector()) / len(ring)
        inner = [bm.verts.new(v.co.lerp(cen, 0.55) + Vector((0.012 * sgn, 0, 0))) for v in ring]
        for j in range(m):
            k = (j + 1) % m
            q = (ring[j], ring[k], inner[k], inner[j]) if sgn > 0 else (ring[k], ring[j], inner[j], inner[k])
            f = bm.faces.new(q); f.smooth = True
            f.material_index = CARBON if f.calc_center_median().y < 0.3 else PAINT
        cap = bm.faces.new(inner if sgn > 0 else list(reversed(inner)))
        cap.material_index = PAINT; cap.smooth = True
        bmesh.ops.poke(bm, faces=[cap])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


# ───────────────────────── helpers ─────────────────────────
class Surf:
    def __init__(self, bm):
        self.t = BVHTree.FromBMesh(bm)
    def hit(self, p, d):
        d = Vector(d).normalized()
        loc, nrm, _, _ = self.t.ray_cast(Vector(p) + d * 1.5, -d, 3.0)
        return (loc, nrm) if loc else (None, None)


def strip(bm, surf, path, d, width, mi, lift=0.004, depth=0.012, taper=None):
    """A thin lamp-like strip laid on the surface: path points (rig frame) projected along d."""
    hits = []
    for i, p in enumerate(path):
        loc, n = surf.hit(p, d)
        if loc is None: continue
        hits.append((loc, n.normalized(), i / max(len(path) - 1, 1)))
    if len(hits) < 2: return
    top, bot = [], []
    for i, (p, n, t) in enumerate(hits):
        a = hits[max(i - 1, 0)][0]; b = hits[min(i + 1, len(hits) - 1)][0]
        tan = (b - a).normalized()
        side = tan.cross(n).normalized()
        w = width * (taper(t) if taper else 1.0)
        top.append((bm.verts.new(p + n * lift + side * w / 2), bm.verts.new(p + n * lift - side * w / 2)))
        bot.append((bm.verts.new(p - n * depth + side * w / 2), bm.verts.new(p - n * depth - side * w / 2)))
    for i in range(len(top) - 1):
        for q in ((top[i][0], top[i][1], top[i + 1][1], top[i + 1][0]), (top[i][0], top[i + 1][0], bot[i + 1][0], bot[i][0]), (top[i][1], bot[i][1], bot[i + 1][1], top[i + 1][1])):
            f = bm.faces.new(q); f.material_index = mi; f.smooth = True
    for r in (0, -1):
        f = bm.faces.new((top[r][0], top[r][1], bot[r][1], bot[r][0])); f.material_index = mi


def decal(bm, surf, origin, d, nu, nv, mi, lift=0.003):
    """A patch laid on the surface: origin(u, v) gives a point outside the body, projected along -d."""
    grid = []
    for i in range(nu + 1):
        row = []
        for k in range(nv + 1):
            o = origin(i / nu, k / nv)
            loc, n = surf.hit(o, d(i / nu, k / nv) if callable(d) else d)
            row.append(bm.verts.new(loc + n.normalized() * lift) if loc is not None else None)
        grid.append(row)
    for i in range(nu):
        for k in range(nv):
            q = (grid[i][k], grid[i + 1][k], grid[i + 1][k + 1], grid[i][k + 1])
            if None in q: continue
            f = bm.faces.new(q); f.material_index = mi; f.smooth = True


def add_bm(dst, src, mi_map=None, M=None):
    mp = {}
    for v in src.verts:
        mp[v] = dst.verts.new(M @ v.co if M else v.co)
    for f in src.faces:
        try:
            nf = dst.faces.new([mp[v] for v in f.verts])
            nf.material_index = mi_map.get(f.material_index, f.material_index) if mi_map else f.material_index
            nf.smooth = f.smooth
        except ValueError:
            pass
    src.free()


def ellipsoid(c, r, mi, seg=24, ring=14, flat=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]))
        if flat: flat(v)
        v.co += Vector(c)
    for f in bm.faces: f.material_index = mi; f.smooth = True
    return bm


def sweep(path, r, mi, seg=10):
    """One continuous round section along a polyline (no caps between points)."""
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        n1 = t.cross(up).normalized(); n2 = t.cross(n1).normalized()
        rings.append([bm.verts.new(p + (n1 * math.cos(2 * math.pi * k / seg) + n2 * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)])
    for i in range(len(rings) - 1):
        for k in range(seg):
            j = (k + 1) % seg
            f = bm.faces.new((rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k])); f.smooth = True; f.material_index = mi
    return bm


def tube(a, b, r0, r1, mi, seg=12):
    bm = bmesh.new()
    a, b = Vector(a), Vector(b)
    ax = (b - a).normalized()
    up = Vector((0, 1, 0)) if abs(ax.y) < 0.9 else Vector((1, 0, 0))
    n1 = ax.cross(up).normalized(); n2 = ax.cross(n1).normalized()
    rings = []
    for p, r in ((a, r0), (b, r1)):
        rings.append([bm.verts.new(p + (n1 * math.cos(2 * math.pi * k / seg) + n2 * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)])
    for k in range(seg):
        j = (k + 1) % seg
        f = bm.faces.new((rings[0][k], rings[0][j], rings[1][j], rings[1][k])); f.smooth = True; f.material_index = mi
    for rr, rev in ((rings[0], True), (rings[1], False)):
        f = bm.faces.new(list(reversed(rr)) if rev else rr); f.material_index = mi
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


# ───────────────────────── public API ─────────────────────────
def materials(material_fn, new_mat):
    """Material slot list for the body mesh. Slot 1 must be glass (the glasshouse panel takes slot 1)."""
    return [
        new_mat("sf90-paint", "#8c0b0b", metal=0.2, rough=0.3, coat=1.0),
        material_fn("glass"),
        new_mat("sf90-roof", "#0d0e10", metal=0.2, rough=0.22, coat=1.0),
        new_mat("sf90-grille", "#0b0b0c", metal=0.0, rough=0.7),
        new_mat("sf90-carbon", "#151617", metal=0.3, rough=0.38, coat=0.6),
        new_mat("sf90-louvre", "#1a1b1d", metal=0.4, rough=0.45),
        new_mat("sf90-mirror-glass", "#c8ccd0", metal=1.0, rough=0.05),
    ]


def body(C, material_fn, new_mat):
    """Returns the full body mesh (Blender frame), its arch cut applied, with detail merged in."""
    bm = build_shell()
    surf = Surf(bm)
    s = 1
    mats = materials(material_fn, new_mat)
    # mirrors: body-colour heads on black stalks, mounted on the door just behind the A-pillar
    for s in (1, -1):
        head = ellipsoid((0.70, 0.925, s * 0.995), (0.125, 0.06, 0.09), PAINT, flat=lambda v: setattr(v.co, "x", v.co.x * (1.0 if v.co.x > 0 else 0.5)))
        add_bm(bm, head)
        add_bm(bm, ellipsoid((0.637, 0.925, s * 1.0), (0.006, 0.048, 0.076), 6))
        add_bm(bm, tube((0.80, 0.835, s * 0.84), (0.72, 0.905, s * 0.95), 0.013, 0.01, ROOF))
        # exhaust tips: two high, close-set outlets in the tail
        add_bm(bm, tube((-2.2, 0.52, s * 0.1), (-2.365, 0.52, s * 0.1), 0.042, 0.042, CARBON, seg=20))
        add_bm(bm, tube((-2.2, 0.52, s * 0.1), (-2.37, 0.52, s * 0.1), 0.034, 0.034, GRILLE, seg=20))
        # door handle recess line and fuel/charge flap are omitted: too small to read at lab scale
    # diffuser fins
    for z in (-0.45, -0.25, 0.25, 0.45):
        fin = bmesh.new()
        bmesh.ops.create_cube(fin, size=1.0)
        for v in fin.verts: v.co = Vector((v.co.x * 0.38 + -2.12, v.co.y * 0.14 + 0.2, v.co.z * 0.012 + z))
        for f in fin.faces: f.material_index = CARBON
        add_bm(bm, fin)
    # front intake: full-width black mesh band, rising at the outer corners under the headlamps
    def front_o(u, v):
        z = -0.76 + 1.52 * u
        a = abs(z)
        lo = 0.15 + 0.04 * smooth(0.5, 0.76, a)
        hi = 0.31 + 0.04 * smooth(0.4, 0.76, a)
        return (2.8, lo + (hi - lo) * v, z)
    decal(bm, surf, front_o, lambda u, v: (1.0, 0.0, 0.5 * (-0.76 + 1.52 * u)), 64, 10, GRILLE)
    # hood vents: a slim slanted slot either side of the centre line
    for s_ in (1, -1):
        def vent_o(u, v, s_=s_):
            x = 2.08 - 0.26 * u
            z = s_ * (0.30 + 0.16 * u + 0.05 * v - 0.025)
            return (x, 2.0, z)
        decal(bm, surf, vent_o, (0, 1, 0), 16, 4, GRILLE)
    # flank intakes behind the doors; leading edge leans forward at the top
    for s_ in (1, -1):
        def side_o(u, v, s_=s_):
            y = 0.56 + 0.34 * u
            xf, xr = -0.62 + (y - 0.56) * 0.1, -0.86 - (y - 0.56) * 0.35
            return (xr + (xf - xr) * v, y, s_ * 2.0)
        decal(bm, surf, side_o, (0, 0, s_), 12, 12, GRILLE)
    # rear: diffuser surround and lower valance
    def rear_o(u, v):
        z = -0.82 + 1.64 * u
        return (-2.8, 0.16 + (0.42 - 0.06 * smooth(0.5, 0.82, abs(z)) - 0.16) * v, z)
    decal(bm, surf, rear_o, lambda u, v: (-1.0, 0.0, 0.45 * (-0.82 + 1.64 * u)), 48, 8, CARBON)
    # front splitter blade
    blade = bmesh.new()
    bmesh.ops.create_cube(blade, size=1.0)
    for v in blade.verts: v.co = Vector((v.co.x * 0.35 + 2.2, v.co.y * 0.018 + 0.112, v.co.z * 1.5))
    for f in blade.faces: f.material_index = CARBON
    add_bm(bm, blade)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    me = bpy.data.meshes.new("body_full_sf90")
    bm.transform(C)
    bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    ob = bpy.data.objects.new("body_full_sf90", me)
    bpy.context.scene.collection.objects.link(ob)
    # wheel arches: cut both sides, then line them in black
    cutters = []
    for wx, wy, r in ARCH:
        for s in (1, -1):
            cb = bmesh.new()
            bmesh.ops.create_cone(cb, cap_ends=True, segments=96, radius1=r, radius2=r, depth=0.5)
            cb.transform(Matrix.Translation(Vector((wx, wy, s * 0.92))))  # rig frame, axis along z
            cb.transform(C)
            cm = bpy.data.meshes.new("cut"); cb.to_mesh(cm); cb.free()
            co = bpy.data.objects.new("cut", cm); bpy.context.scene.collection.objects.link(co)
            co.hide_render = True
            mod = ob.modifiers.new("arch", "BOOLEAN"); mod.object = co; mod.operation = "DIFFERENCE"; mod.solver = "EXACT"
            cutters.append(co)
    deps = bpy.context.evaluated_depsgraph_get()
    full_me = bpy.data.meshes.new_from_object(ob.evaluated_get(deps))
    bpy.data.objects.remove(ob)
    for co in cutters: bpy.data.objects.remove(co)
    # arch liners
    bm = bmesh.new(); bm.from_mesh(full_me)
    for wx, wy, r in ARCH:
        for s in (1, -1):
            seg, a0, a1 = 40, math.radians(-12), math.radians(192)
            z0, z1 = s * 0.6, s * (0.99)
            rings = []
            for zz in (z0, z1):
                rings.append([bm.verts.new(C @ Vector((wx + (r - 0.004) * math.cos(a0 + (a1 - a0) * k / seg), wy + (r - 0.004) * math.sin(a0 + (a1 - a0) * k / seg), zz))) for k in range(seg + 1)])
            for k in range(seg):
                f = bm.faces.new((rings[0][k], rings[0][k + 1], rings[1][k + 1], rings[1][k])); f.material_index = GRILLE; f.smooth = True
    # wheel-arch lips: a rolled edge that follows the body surface round each arch
    for wx, wy, r in ARCH:
        for s_ in (1, -1):
            path = []
            for k in range(49):
                a = math.radians(-8 + 196 * k / 48)
                x, y = wx + (r + 0.004) * math.cos(a), wy + (r + 0.004) * math.sin(a)
                loc, n = surf.hit((x, y, s_ * 0.5), (0, 0, s_))
                if loc is not None and abs(loc.z) > 0.6:
                    path.append(C @ (loc - n.normalized() * 0.004))
            if len(path) > 2:
                add_bm(bm, sweep(path, 0.008, PAINT))
    me2 = bpy.data.meshes.new("body_full_sf90")
    bm.to_mesh(me2); bm.free()
    for m in mats: me2.materials.append(m)
    for p in me2.polygons: p.use_smooth = True
    bpy.data.meshes.remove(full_me)
    return me2, surf


def overrides(rig, surf, new_mat):
    """Per-part geometry relative to the part's pos: {part_id: (bmesh, [materials], axis)}. With axis True the
    geometry is built about +Y and the lab rotates it to the part's dir, as it does for its own wheel prim."""
    out = {}
    parts = {p["id"]: p for p in rig["parts"]}
    lens = new_mat("sf90-lamp", "#f3f1ec", metal=0.0, rough=0.05, emit="#fff4e2", strength=2.0)
    housing = new_mat("sf90-lamp-housing", "#0e0f11", metal=0.6, rough=0.3)
    tail = new_mat("sf90-taillamp", "#7a0a0a", metal=0.0, rough=0.08, emit="#ff1a10", strength=3.0)
    rim = new_mat("sf90-rim", "#2a2c2f", metal=0.85, rough=0.32, coat=0.5)
    tyre = new_mat("sf90-tyre", "#121213", metal=0.0, rough=0.85)
    cal = new_mat("sf90-caliper", "#b5140f", metal=0.2, rough=0.35, coat=0.8)
    paint = new_mat("sf90-paint", "#8c0b0b", metal=0.2, rough=0.3, coat=1.0)

    def local(bm, pid):
        p = Vector(parts[pid]["pos"])
        for v in bm.verts: v.co -= p
        return bm

    for s, tag in ((1, "l"), (-1, "r")):
        # headlamps: slim swept LED units tucked under the fender crown, sloping down and in towards the nose
        bm = bmesh.new()
        path = [Vector((2.24 - 0.33 * t, 0.43 + 0.13 * t, s * (0.56 + 0.32 * t))) for t in (i / 24 for i in range(25))]
        strip(bm, surf, [p + Vector((0, 0, 0)) for p in path], (0.55, 0.6, s * 0.45), 0.09, 1, lift=0.001, depth=0.02, taper=lambda t: 0.5 + 0.7 * math.sin(math.pi * min(t * 1.2, 1)))
        strip(bm, surf, path, (0.55, 0.6, s * 0.45), 0.026, 0, lift=0.006, depth=0.01, taper=lambda t: 0.4 + 0.6 * math.sin(math.pi * min(t * 1.2, 1)))
        out[f"headlamp-{tag}"] = (local(bm, f"headlamp-{tag}"), [lens, housing])
        # tail lamps: two thin horizontal bars per side across the upper tail
        bm = bmesh.new()
        for dy in (0.0, -0.055):
            path = [Vector((-2.3, 0.79 + dy - 0.02 * t, s * (0.42 + 0.42 * t))) for t in (i / 20 for i in range(21))]
            strip(bm, surf, path, (-1, 0.15, s * 0.25), 0.03, 0, lift=0.004, depth=0.01)
        out[f"taillamp-{tag}"] = (local(bm, f"taillamp-{tag}"), [tail])
        # wheels and calipers
        for ax in ("f", "r"):
            wid = f"wheel-{ax}{tag}"
            pr = parts[wid]["prim"]
            out[wid] = (wheel(pr["r"], pr["w"], pr["rim"], s), [tyre, rim, housing], True)
            cid = f"caliper-{ax}{tag}"
            if cid in parts:
                out[cid] = (caliper(parts[wid], parts[f"disc-{ax}{tag}"], parts[cid], ax), [cal])
    # shut-off gurney: lies flush on the tail deck rather than floating above it
    if "shutoff-gurney" in parts:
        bm = bmesh.new()
        rows = []
        for i in range(11):
            x = -1.95 - 0.24 * i / 10
            row = []
            for k in range(25):
                z = -0.62 + 1.24 * k / 24
                loc, n = surf.hit((x, 0.9, z), (0, 1, 0))
                y = (loc.y if loc else 0.88) + 0.006
                row.append(bm.verts.new((x, y, z)))
            rows.append(row)
        for i in range(10):
            for k in range(24):
                f = bm.faces.new((rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k])); f.material_index = 0; f.smooth = True
        bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.012)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        out["shutoff-gurney"] = (local(bm, "shutoff-gurney"), [paint])
    return out


def wheel(r, w, rimr, s):
    """Tyre plus a ten-spoke (five twin pairs) rim, built about +Y (outward), like the lab's wheel prim."""
    bm = bmesh.new()
    # tyre: rounded shoulders, slight sidewall bulge; slot 0
    prof = [(rimr + 0.008, -w / 2 + 0.01), (rimr + 0.03, -w / 2 - 0.004), (r - 0.035, -w / 2 - 0.006), (r - 0.012, -w / 2 + 0.012),
            (r - 0.002, -w / 2 + 0.04), (r, -w / 4), (r, w / 4), (r - 0.002, w / 2 - 0.04), (r - 0.012, w / 2 - 0.012), (r - 0.035, w / 2 + 0.006),
            (rimr + 0.03, w / 2 + 0.004), (rimr + 0.008, w / 2 - 0.01)]
    rev(bm, prof, 0, 72)
    # rim barrel and lip; slot 1
    rev(bm, [(rimr + 0.012, w / 2 - 0.005), (rimr + 0.004, w / 2 - 0.02), (rimr - 0.014, w / 2 - 0.03), (rimr - 0.02, -w / 2 + 0.01), (rimr, -w / 2 + 0.005), (rimr + 0.01, -w / 2 + 0.012)], 1, 72)
    # hub and centre cap
    rev(bm, [(0.0, w * 0.37), (0.045, w * 0.37), (0.06, w * 0.33), (0.085, w * 0.28), (0.09, w * 0.1)], 1, 40)
    rev(bm, [(0.0, w * 0.375), (0.035, w * 0.374), (0.042, w * 0.36)], 2, 32)
    # spokes: five pairs, each pair splitting from the hub; concave face
    for k in range(5):
        base = 2 * math.pi * k / 5
        for off in (-0.21, 0.21):
            a0, a1 = base + off * 0.35, base + off
            p0 = Vector((math.cos(a0) * 0.075, w * 0.31, math.sin(a0) * 0.075))
            pm = Vector((math.cos((a0 + a1) / 2) * rimr * 0.55, w * 0.345, math.sin((a0 + a1) / 2) * rimr * 0.55))
            p1 = Vector((math.cos(a1) * (rimr - 0.006), w * 0.43, math.sin(a1) * (rimr - 0.006)))
            spoke(bm, [p0, pm, p1], 0.022, 0.015, 0.028, 1)
    # five wheel bolts
    for k in range(5):
        a = 2 * math.pi * (k + 0.5) / 5
        c = Vector((math.cos(a) * 0.055, w * 0.35, math.sin(a) * 0.055))
        add_bm(bm, tube(c - Vector((0, 0.01, 0)), c + Vector((0, 0.022, 0)), 0.009, 0.009, 1, seg=8))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if s < 0:
        pass  # the lab rotates +Y to the part's outward direction (dir), so both sides share one build
    return bm


def rev(bm, prof, mi, seg):
    rings = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        rings.append([bm.verts.new((rho * math.cos(a), y, rho * math.sin(a))) for rho, y in prof])
    n = len(prof)
    for i in range(seg):
        a, b = rings[i], rings[(i + 1) % seg]
        for j in range(n - 1):
            f = bm.faces.new((a[j], a[j + 1], b[j + 1], b[j])); f.smooth = True; f.material_index = mi


def spoke(bm, pts, w0, w1, d, mi):
    """A tapered bar through pts; cross-section w (tangential) by d (axial)."""
    sm = []
    for i in range(9):
        t = i / 8
        a, b, c = pts
        p = a * (1 - t) ** 2 + b * 2 * t * (1 - t) + c * t * t
        sm.append(p)
    ring = []
    for i, p in enumerate(sm):
        t = i / (len(sm) - 1)
        tan = (sm[min(i + 1, len(sm) - 1)] - sm[max(i - 1, 0)]).normalized()
        ax = Vector((0, 1, 0))
        side = tan.cross(ax).normalized()
        up = side.cross(tan).normalized()
        w = w0 + (w1 - w0) * t
        dd = d * (1 - 0.3 * t)
        ring.append([bm.verts.new(p + side * sx * w / 2 + up * sy * dd / 2) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))])
    for i in range(len(ring) - 1):
        for j in range(4):
            k = (j + 1) % 4
            f = bm.faces.new((ring[i][j], ring[i][k], ring[i + 1][k], ring[i + 1][j])); f.material_index = mi; f.smooth = False
    for r, rv in ((ring[0], True), (ring[-1], False)):
        f = bm.faces.new(list(reversed(r)) if rv else r); f.material_index = mi


def caliper(wp, dp, cp, ax):
    """A curved monobloc caliper hugging the disc edge; geometry in the rig frame relative to the caliper's pos."""
    bm = bmesh.new()
    c = Vector(wp["pos"]); s = 1 if wp["pos"][2] > 0 else -1
    R = dp["prim"]["r"]
    ang = math.radians(150 if ax == "f" else 30)
    z0 = dp["pos"][2]
    span, seg = math.radians(46), 14
    rings = []
    for k in range(seg + 1):
        a = ang - span / 2 + span * k / seg
        u = Vector((math.cos(a), math.sin(a), 0))
        bulge = 1 + 0.15 * math.sin(math.pi * k / seg)
        r_in, r_out = R - 0.055, R + 0.03 * bulge
        th = 0.05 * bulge
        rings.append([bm.verts.new(c + u * rr + Vector((0, 0, z0 - c.z + dz))) for rr, dz in ((r_in, -th), (r_out, -th), (r_out, th), (r_in, th))])
    for k in range(seg):
        for j in range(4):
            jj = (j + 1) % 4
            f = bm.faces.new((rings[k][j], rings[k][jj], rings[k + 1][jj], rings[k + 1][j])); f.smooth = True
    for r, rv in ((rings[0], True), (rings[-1], False)):
        bm.faces.new(list(reversed(r)) if rv else r)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    p = Vector(cp["pos"])
    for v in bm.verts: v.co -= p
    return bm
