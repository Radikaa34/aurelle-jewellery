"""
Path-traces every photograph used on the site with Blender Cycles.

    pip install bpy numpy pillow
    python scripts/render_assets.py            # all shots
    python scripts/render_assets.py hero ring  # a selection
    PREVIEW=1 python scripts/render_assets.py  # fast, low resolution
"""
import math, os, random, sys, tempfile
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, noise
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "images")
PREVIEW = bool(os.environ.get("PREVIEW"))
QUALITY = float(os.environ.get("QUALITY", "1"))  # <1 renders faster
TMP = tempfile.mkdtemp()


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


# ---------------------------------------------------------------- environment
def make_env(kind):
    """Equirectangular studio: soft boxes and pin lights that give diamonds their fire."""
    w, h = 1024, 512
    u, v = np.meshgrid((np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h)
    th, ph = (u - 0.5) * 2 * math.pi, (0.5 - v) * math.pi
    d = np.stack([np.cos(ph) * np.cos(th), np.cos(ph) * np.sin(th), np.sin(ph)], -1)  # Z up
    up = d[..., 2]
    if kind == "light":
        base = np.interp(up, [-1, -0.2, 0.4, 1], [0.12, 0.28, 0.75, 0.9])
        img = base[..., None] * np.array([1.0, 0.95, 0.88])
    elif kind == "cave":
        img = np.ones((h, w, 3)) * np.array([0.015, 0.008, 0.005])
    else:
        base = np.interp(up, [-1, 0, 1], [0.01, 0.03, 0.2])
        img = base[..., None] * np.array([0.95, 0.97, 1.05])

    def box(direction, sx, sy, colour):
        c = np.array(direction, float); c /= np.linalg.norm(c)
        a = np.cross([0, 0, 1] if abs(c[2]) < 0.95 else [1, 0, 0], c); a /= np.linalg.norm(a)
        b = np.cross(c, a)
        z = d @ c
        zz = np.where(z > 0.05, z, 1)
        m = (z > 0.05) * np.clip((sx - np.abs(d @ a / zz)) / 0.03 + .5, 0, 1) * np.clip((sy - np.abs(d @ b / zz)) / 0.03 + .5, 0, 1)
        nonlocal img
        img = img * (1 - m[..., None]) + m[..., None] * np.array(colour)

    if kind == "light":
        for c, sx, sy in [((0.0, -1, 0.3), .42, .38), ((-.8, .6, 0), .5, .6), ((1, -.1, .3), .16, .8), ((.3, 1, .4), .3, .4), ((-.6, -.5, .62), .16, .2), ((.35, -.2, .92), .14, .14), ((.1, .5, -.85), .6, .6)]:
            box(c, sx, sy, (0.025, 0.02, 0.016))
    if kind != "cave":
        rb = random.Random(11)
        for _ in range(46):  # alternating bright and black cards
            z = rb.uniform(-.1, .98); a = rb.uniform(0, 6.283); r = math.sqrt(1 - z * z)
            tone = (rb.choice([0.004, 0.01, 1.6, 2.6]),) * 3
            box((r * math.cos(a), r * math.sin(a), z), rb.uniform(.05, .14), rb.uniform(.05, .14), tone)
    warm = (1.3, 0.6, 0.2) if kind == "cave" else (5, 4.4, 3.4)
    k = 0.8 if kind == "cave" else 1.0
    box((.55, -.55, .62), .26, .18, (9 * k, 9 * k, 9.2 * k))
    box((-.9, -.15, .35), .07, .6, (6 * k, 6.2 * k, 7 * k))
    box((.85, .45, .12), .05, .55, warm)
    box((-.15, .85, .5), .5, .07, (4.5, 4.5, 4.5))
    box((0, 0, 1), .2, .2, (3 * k,) * 3)
    box((-.4, -.8, -.45), .2, .1, (1.8, 1.4, 1.0))
    rnd = random.Random(3)
    for _ in range(70 if kind != "cave" else 30):
        z = rnd.uniform(-.2, .95); a = rnd.uniform(0, 6.283); r = math.sqrt(1 - z * z)
        s = rnd.uniform(.012, .035)
        box((r * math.cos(a), r * math.sin(a), z), s, s, (rnd.uniform(5, 14),) * 3)
    path = os.path.join(TMP, kind + ".exr")
    bi = bpy.data.images.new(kind, w, h, alpha=True, float_buffer=True)
    rgba = np.ones((h, w, 4), np.float32); rgba[..., :3] = img[::-1]
    bi.pixels.foreach_set(rgba.ravel())
    bi.filepath_raw = path; bi.file_format = "OPEN_EXR"; bi.save()
    return bi


def setup(env="dark", backdrop="#101010", res=(1200, 1500), samples=110, strength=1.35, gradient=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 24 if PREVIEW else int(samples * 0.36 * QUALITY)
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.045
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 10
    sc.cycles.transmission_bounces = 10
    sc.cycles.glossy_bounces = 8
    sc.cycles.sample_clamp_indirect = 12
    sc.cycles.caustics_reflective = True
    sc.cycles.caustics_refractive = True
    scale = 0.4 if PREVIEW else 0.75 * math.sqrt(QUALITY)
    sc.render.resolution_x, sc.render.resolution_y = int(res[0] * scale), int(res[1] * scale)
    sc.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
    nt = world.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    tex = nt.nodes.new("ShaderNodeTexEnvironment"); tex.image = make_env(env)
    b_env = nt.nodes.new("ShaderNodeBackground"); b_env.inputs["Strength"].default_value = strength
    nt.links.new(tex.outputs["Color"], b_env.inputs["Color"])
    b_cam = nt.nodes.new("ShaderNodeBackground")
    b_cam.inputs["Color"].default_value = (*lin(backdrop), 1)
    if gradient:
        win = nt.nodes.new("ShaderNodeTexCoord")
        sub = nt.nodes.new("ShaderNodeVectorMath"); sub.operation = "DISTANCE"
        sub.inputs[1].default_value = (0.5, 0.56, 0)
        nt.links.new(win.outputs["Window"], sub.inputs[0])
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = (*lin(gradient), 1)
        ramp.color_ramp.elements[1].position = 0.75
        ramp.color_ramp.elements[1].color = (*lin(backdrop), 1)
        nt.links.new(sub.outputs["Value"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], b_cam.inputs["Color"])
    lp = nt.nodes.new("ShaderNodeLightPath")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
    nt.links.new(b_env.outputs[0], mix.inputs[1])
    nt.links.new(b_cam.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return sc


# ---------------------------------------------------------------- materials
def principled(name, colour, metallic=0.0, rough=0.4, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*colour, 1)
    p.inputs["Metallic"].default_value = metallic
    p.inputs["Roughness"].default_value = rough
    for k, v in kw.items():
        p.inputs[k.replace("_", " ")].default_value = v
    return m


def diamond_mat(rough=0.0, tint=(1, 1, 1)):
    """Three glass lobes with separate IORs reproduce dispersion ('fire')."""
    m = bpy.data.materials.new("diamond"); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    lobes = []
    for ior, col in [(2.408, (1, 0, 0)), (2.42, (0, 1, 0)), (2.438, (0, 0, 1))]:
        g = nt.nodes.new("ShaderNodeBsdfGlass")
        g.inputs["IOR"].default_value = ior
        g.inputs["Roughness"].default_value = rough
        g.inputs["Color"].default_value = (col[0] * tint[0], col[1] * tint[1], col[2] * tint[2], 1)
        lobes.append(g)
    a = nt.nodes.new("ShaderNodeAddShader"); b = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(lobes[0].outputs[0], a.inputs[0]); nt.links.new(lobes[1].outputs[0], a.inputs[1])
    nt.links.new(a.outputs[0], b.inputs[0]); nt.links.new(lobes[2].outputs[0], b.inputs[1])
    white = nt.nodes.new("ShaderNodeBsdfGlass")
    white.inputs["IOR"].default_value = 2.42
    white.inputs["Roughness"].default_value = rough
    white.inputs["Color"].default_value = (*tint, 1)
    lobes.append(white)
    fire = nt.nodes.new("ShaderNodeMixShader"); fire.inputs["Fac"].default_value = 0.22  # share of dispersion
    nt.links.new(white.outputs[0], fire.inputs[1]); nt.links.new(b.outputs[0], fire.inputs[2])
    nt.links.new(fire.outputs[0], out.inputs["Surface"])
    if rough:  # stepped, pitted skin of a natural crystal
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 3.4; n.inputs["Detail"].default_value = 9
        nt.links.new(geo.outputs["Position"], n.inputs["Vector"])
        bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.65; bump.inputs["Distance"].default_value = 0.22
        nt.links.new(n.outputs["Fac"], bump.inputs["Height"])
        for g in lobes:
            nt.links.new(bump.outputs["Normal"], g.inputs["Normal"])
    return m


def platinum(rough=0.13):
    return principled("pt", (0.72, 0.70, 0.67), 1.0, rough)


def gold(rough=0.2):
    return principled("au", lin("#c6a46a"), 1.0, rough)


def rock_mat(veins=0.0, base="#1c1512"):
    m = principled("rock", lin(base), 0.15, 0.62)
    nt = m.node_tree; p = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeNewGeometry")
    n1 = nt.nodes.new("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = 2.2; n1.inputs["Detail"].default_value = 12
    nt.links.new(tc.outputs["Position"], n1.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position = 0.42; e[0].color = (*lin("#0b0908"), 1)
    e[1].position = 0.68; e[1].color = (*lin("#3d2b22"), 1)
    nt.links.new(n1.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], p.inputs["Base Color"])
    n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 13; n2.inputs["Detail"].default_value = 8
    nt.links.new(tc.outputs["Position"], n2.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.8; bump.inputs["Distance"].default_value = 0.12
    nt.links.new(n2.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], p.inputs["Normal"])
    if veins:
        vo = nt.nodes.new("ShaderNodeTexVoronoi"); vo.feature = "DISTANCE_TO_EDGE"; vo.inputs["Scale"].default_value = 0.8
        warp = nt.nodes.new("ShaderNodeVectorMath"); warp.operation = "ADD"
        nw = nt.nodes.new("ShaderNodeTexNoise"); nw.inputs["Scale"].default_value = 1.6; nw.inputs["Detail"].default_value = 6
        nt.links.new(tc.outputs["Position"], nw.inputs["Vector"])
        nt.links.new(tc.outputs["Position"], warp.inputs[0]); nt.links.new(nw.outputs["Color"], warp.inputs[1])
        nt.links.new(warp.outputs[0], vo.inputs["Vector"])
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = 0.0; mr.inputs["From Max"].default_value = 0.022
        mr.inputs["To Min"].default_value = veins; mr.inputs["To Max"].default_value = 0
        nt.links.new(vo.outputs["Distance"], mr.inputs["Value"])
        mask = nt.nodes.new("ShaderNodeMath"); mask.operation = "MULTIPLY"
        mm = nt.nodes.new("ShaderNodeMapRange"); mm.inputs["From Min"].default_value = 0.52; mm.inputs["From Max"].default_value = 0.66
        nt.links.new(n1.outputs["Fac"], mm.inputs["Value"])
        nt.links.new(mr.outputs[0], mask.inputs[0]); nt.links.new(mm.outputs[0], mask.inputs[1])
        p.inputs["Emission Color"].default_value = (1.0, 0.27, 0.035, 1)
        nt.links.new(mask.outputs[0], p.inputs["Emission Strength"])
    return m


# ---------------------------------------------------------------- geometry
def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def load_obj(name, mat):
    """Loads a model with the site's Y-up coordinates converted to Z-up."""
    verts, faces = [], []
    for line in open(os.path.join(ROOT, "public", "models", name + ".obj")):
        t = line.split()
        if not t:
            continue
        if t[0] == "v":
            x, y, z = map(float, t[1:4]); verts.append((x, -z, y))
        elif t[0] == "f":
            faces.append([int(i) - 1 for i in t[1:]])
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    me.materials.append(mat)
    return me


_gem = {}


def gem(pos, r, mat, normal=(0, 0, 1), spin=0.0):
    key = mat.name
    if key not in _gem or _gem[key].name not in bpy.data.meshes:
        _gem[key] = load_obj("brilliant", mat)
    o = link(bpy.data.objects.new("gem", _gem[key]))
    q = Vector(normal).normalized().to_track_quat("Z", "Y")
    o.matrix_world = Matrix.LocRotScale(Vector(pos), q @ Matrix.Rotation(spin, 3, "Z").to_quaternion(), Vector((r, r, r)))
    return o


def curve(points, radius, mat, cyclic=False, parent=None, taper=None):
    cu = bpy.data.curves.new("c", "CURVE"); cu.dimensions = "3D"
    cu.bevel_depth = radius; cu.bevel_resolution = 8; cu.use_fill_caps = True; cu.resolution_u = 24
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(points) - 1)
    for i, (bp, p) in enumerate(zip(sp.bezier_points, points)):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
        if taper:
            bp.radius = taper[i]
    sp.use_cyclic_u = cyclic
    cu.materials.append(mat)
    o = link(bpy.data.objects.new("c", cu))
    if parent:
        o.parent = parent
    return o


def sphere(pos, r, mat, parent=None):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
    for f in bm.faces:
        f.smooth = True
    me = bpy.data.meshes.new("s"); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    o = link(bpy.data.objects.new("s", me)); o.location = pos; o.parent = parent
    return o


def empty():
    return link(bpy.data.objects.new("e", None))


def circle_pts(r, z, n=24):
    return [(r * math.cos(i / n * 6.2832), r * math.sin(i / n * 6.2832), z) for i in range(n)]


def setting(metal, mat, claws=6, rails=True):
    """Claw head around a unit stone whose girdle sits at z = 0."""
    root = empty()
    g = gem((0, 0, 0), 1.0, mat, spin=0.15); g.parent = root
    for i in range(claws):
        a = i / claws * 6.2832 + 0.52
        pts = [(r * math.cos(a), r * math.sin(a), z) for r, z in
               [(0.16, -1.2), (0.42, -0.97), (0.67, -0.65), (0.95, -0.27), (1.065, -0.01), (1.05, 0.14), (0.94, 0.225)]]
        curve(pts, 0.068, metal, parent=root)
        sphere(pts[-1], 0.076, metal, root)
    if rails:
        curve(circle_pts(0.67, -0.62), 0.045, metal, True, root)
        curve(circle_pts(0.39, -0.99), 0.058, metal, True, root)
    return root


def band(metal, parent=None, R=2.5, centre=-3.62, seg=260, sides=40):
    verts, faces = [], []
    for i in range(seg):
        a = i / seg * 6.2832
        top = (math.cos(a - math.pi / 2) + 1) / 2
        radial = 0.17 + (0.13 - 0.17) * top
        width = 0.3 + (0.2 - 0.3) * top * top
        for j in range(sides):
            b = j / sides * 6.2832
            c, s = math.cos(b), math.sin(b)
            x = math.copysign(abs(c) ** 0.75, c) * radial
            y = math.copysign(abs(s) ** 0.8, s) * width
            verts.append((math.cos(a) * (R + x), y, centre + math.sin(a) * (R + x)))
    for i in range(seg):
        for j in range(sides):
            a, b = i * sides + j, ((i + 1) % seg) * sides + j
            a2, b2 = i * sides + (j + 1) % sides, ((i + 1) % seg) * sides + (j + 1) % sides
            faces.append((a, b, b2, a2))
    me = bpy.data.meshes.new("band"); me.from_pydata(verts, [], faces)
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(metal)
    o = link(bpy.data.objects.new("band", me)); o.parent = parent
    return o


def solitaire(metal, mat):
    root = setting(metal, mat)
    band(metal, root)
    return root


def mini_setting(pos, r, metal, mat, normal=(0, 0, 1)):
    """Four-claw basket used for line jewellery."""
    gem(pos, r, mat, normal, spin=0.4)
    q = Vector(normal).normalized().to_track_quat("Z", "Y")
    P = lambda x, y, z: Vector(pos) + q @ (Vector((x, y, z)) * r)
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4
        c, s = math.cos(a), math.sin(a)
        curve([P(.5 * c, .5 * s, -.95), P(.98 * c, .98 * s, -.35), P(1.07 * c, 1.07 * s, .06), P(.94 * c, .94 * s, .2)], 0.1 * r, metal)
        sphere(P(.94 * c, .94 * s, .2), 0.12 * r, metal)
    curve([P(.72 * math.cos(t / 16 * 6.2832), .72 * math.sin(t / 16 * 6.2832), -.6) for t in range(16)], 0.09 * r, metal, True)


def rock(pos, size, mat, seed, detail=6, scale=(1, 1, 1), rough=0.42):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
    rnd = random.Random(seed)
    cuts = [(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))).normalized(), rnd.uniform(.62, .9)) for _ in range(12)]
    off = Vector((seed * 3.1, seed * 1.7, seed * 5.3))
    for v in bm.verts:
        p = v.co.copy()
        for n, d in cuts:
            over = p.dot(n) - d
            if over > 0:
                p -= n * over
        p *= 1 + noise.fractal(p * 1.7 + off, 0.9, 2.1, 6) * rough
        v.co = p
    me = bpy.data.meshes.new("rock"); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    o = link(bpy.data.objects.new("rock", me))
    o.location = pos; o.scale = [size * s for s in scale]
    o.rotation_euler = (rnd.uniform(0, 6), rnd.uniform(0, 6), rnd.uniform(0, 6))
    return o


def floor(z, mat, size=200):
    me = bpy.data.meshes.new("floor")
    me.from_pydata([(-size, -size, z), (size, -size, z), (size, size, z), (-size, size, z)], [], [(0, 1, 2, 3)])
    me.materials.append(mat)
    return link(bpy.data.objects.new("floor", me))


def area(pos, power, size, colour=(1, 1, 1), target=(0, 0, 0)):
    l = bpy.data.lights.new("a", "AREA"); l.energy = power; l.size = size; l.color = colour
    o = link(bpy.data.objects.new("a", l)); o.location = pos
    o.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    o.visible_glossy = False
    return o


def camera(pos, target, lens=90, fstop=None, shift=(0, 0), focus=None):
    c = bpy.data.cameras.new("c"); c.lens = lens
    c.shift_x, c.shift_y = shift
    o = link(bpy.data.objects.new("c", c)); o.location = pos
    o.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    if fstop:
        c.dof.use_dof = True
        c.dof.focus_distance = (Vector(focus or target) - Vector(pos)).length
        c.dof.aperture_fstop = fstop
    bpy.context.scene.camera = o
    return o


def render(name):
    sc = bpy.context.scene
    png = os.path.join(TMP, name + ".png")
    sc.render.filepath = png
    bpy.ops.render.render(write_still=True)
    Image.open(png).convert("RGB").save(os.path.join(OUT, name + ".jpg"), quality=88, optimize=True, progressive=True)
    _gem.clear()
    print("DONE", name, flush=True)


# ---------------------------------------------------------------- shots
def shot_solitaire():
    setup("light", "#cfbd9d", (1280, 1600), 120, strength=0.92, gradient="#efe7d8")
    r = solitaire(platinum(), diamond_mat())
    r.rotation_euler = (math.radians(17), math.radians(-4), math.radians(30))
    floor(-6.55, principled("paper", lin("#d8cab0"), 0, 0.28))
    area((6, -7, 9), 600, 5, (1, .96, .9))
    camera((0, -26, 9), (0, 0, -2.4), 105, 0.12, focus=(0, -1.2, 0))
    render("solitaire")


def shot_finale():
    setup("dark", "#0d0c0b", (2000, 1125), 120, gradient="#2b211b")
    r = solitaire(platinum(0.1), diamond_mat())
    r.rotation_euler = (math.radians(12), 0, math.radians(-28))
    floor(-6.5, principled("obsidian", lin("#0a0807"), 0, Specular_IOR_Level=0.03, rough=0.34))
    area((-8, -3, 6), 700, 3, (1, .86, .65))
    area((7, 4, 5), 500, 2, (.85, .9, 1))
    camera((0, -34, 5.5), (0, 0, -2.4), 105, 0.14, focus=(0, -1, 0))
    render("finale")


def shot_hero():
    setup("cave", "#070505", (2200, 1300), 130, strength=1.3)
    crystal = load_obj("rough", diamond_mat(0.07))
    o = link(bpy.data.objects.new("crystal", crystal))
    o.location = (0, 0, 0.1); o.scale = (1.25,) * 3
    o.rotation_euler = (math.radians(8), math.radians(-13), math.radians(24))
    m = rock_mat(veins=3.6)
    far = rock_mat(veins=1.1)
    rnd = random.Random(8)
    for i in range(24):  # cradle
        a = rnd.uniform(0, 6.28); d = rnd.uniform(1.3, 3.1)
        rock((d * math.cos(a), d * math.sin(a) * .7 + .4, -1.75 - rnd.uniform(0, .7) - (d - 1.3) * .2), rnd.uniform(.5, 1.05), m, i + 2, 5, (1, 1, .75))
    for i in range(46):  # walls
        a = rnd.uniform(0, 6.28); d = rnd.uniform(5, 12)
        rock((d * math.cos(a) * 1.25, rnd.uniform(3.5, 8), d * math.sin(a) * .8), rnd.uniform(1.4, 3.0), far, 100 + i, 5)
    rock((0, 12, 0), 12, far, 77, 7, (1.4, .35, 1), 0.3)
    dust = principled("dust", (0, 0, 0), 0, 1, Emission_Color=(1, .55, .2, 1), Emission_Strength=3.0)
    for _ in range(220):
        sphere((rnd.uniform(-9, 9), rnd.uniform(-4, 3), rnd.uniform(-3, 5)), rnd.uniform(.004, .018), dust)
    area((5, -5, 6), 520, 2.4, (1, .93, .82))
    area((-6, 1, 2), 260, 1.5, (.65, .75, 1))
    area((0.2, 2.2, 0.2), 90, 1.2, (1, .7, .4))
    area((0, -1, -4), 60, 3, (1, .4, .1))
    camera((0, -19, 2.4), (0, 0, -0.35), 75, 0.09, shift=(-0.19, 0), focus=(0, -1.2, 0))
    render("hero")


def shot_story():
    setup("dark", "#0e0c0b", (1200, 1500), 120, gradient="#2e231d")
    crystal = load_obj("rough", diamond_mat(0.05))
    o = link(bpy.data.objects.new("crystal", crystal))
    o.location = (0, 0, 0.55); o.rotation_euler = (math.radians(16), math.radians(-8), math.radians(50))
    m = rock_mat(base="#2a1e18")
    rock((0, .3, -2.15), 2.35, m, 4, 7, (1.25, 1.05, .68), 0.34)
    for i, (x, y, z, s) in enumerate([(-2.6, -.8, -3, .8), (2.7, -.4, -3.1, 1), (1.2, -2.4, -3.4, .5)]):
        rock((x, y, z), s, m, 20 + i)
    floor(-3.65, principled("slate", lin("#15110f"), 0, Specular_IOR_Level=0.2, rough=0.45))
    area((5, -5, 7), 650, 2.5, (1, .92, .8))
    area((-5, 3, 3), 300, 2, (.8, .86, 1))
    camera((0, -17, 5.6), (0, 0, -.75), 90, 0.12, focus=(0, -.9, .6))
    render("story-rough")


def shot_story_detail():
    setup("dark", "#12100e", (1200, 900), 120, gradient="#332820")
    mat = diamond_mat()
    gem((-1.25, 0, 0.05), 1.0, mat, (0.12, -0.55, 0.83), 0.2)
    crystal = load_obj("rough", diamond_mat(0.08))
    o = link(bpy.data.objects.new("crystal", crystal))
    o.location = (1.35, .2, .1); o.scale = (.8,) * 3; o.rotation_euler = (.3, -.2, .7)
    floor(-0.95, principled("velvet", lin("#17120f"), 0, Specular_IOR_Level=0.2, rough=0.3))
    area((4, -4, 6), 350, 2, (1, .93, .84))
    area((-5, 2, 2), 160, 1.5)
    camera((0, -10, 5.2), (0, 0, -.2), 80, 0.18, focus=(-1, -.4, .2))
    render("rough-and-brilliant")


def shot_rings():
    setup("dark", "#15100e", (1200, 1500), 110, gradient="#3a2b22")
    mat = diamond_mat()
    a = solitaire(platinum(0.11), mat)
    a.scale = (.9,) * 3; a.location = (-.5, 0, .2); a.rotation_euler = (math.radians(-8), math.radians(9), math.radians(34))
    # eternity band lying in front
    metal = gold(0.16)
    centre = Vector((1.35, -3.1, -5.05)); R = 1.95
    tilt = Matrix.Rotation(math.radians(13), 3, "X")
    curve([centre + tilt @ Vector((R * math.cos(i / 40 * 6.2832), R * math.sin(i / 40 * 6.2832), -.12)) for i in range(40)], 0.17, metal, True)
    for i in range(36):
        t = i / 36 * 6.2832
        p = centre + tilt @ Vector((R * math.cos(t), R * math.sin(t), .12))
        mini_setting(p, 0.165, metal, mat, tilt @ Vector((math.cos(t) * .25, math.sin(t) * .25, 1)))
    floor(-5.5, principled("stone", lin("#1b1512"), 0, Specular_IOR_Level=0.2, rough=0.2))
    area((6, -7, 8), 800, 3, (1, .9, .76))
    area((-7, 2, 4), 380, 2)
    camera((0, -30, 8.5), (0.1, -1, -2.45), 105, 0.1, focus=(-.5, -.9, .2))
    render("collection-rings")


def shot_necklace():
    setup("dark", "#0f0e0e", (1200, 1500), 100)
    mat = diamond_mat(); metal = platinum(0.14)
    n = 47
    # graduated riviere resting on dark suede
    pts = []
    for k in range(400):
        t = -1 + 2 * k / 399
        pts.append(Vector((4.7 * math.sin(t * 1.5) * (1 - 0.08 * t * t), 7.6 * (abs(t) ** 1.75) - 4.4, 0)))
    length = [0]
    for i in range(1, len(pts)):
        length.append(length[-1] + (pts[i] - pts[i - 1]).length)
    radius = lambda s: 0.15 + 0.31 * math.cos((s / length[-1] - .5) * math.pi) ** 3
    s = 0.15; i = 0
    while s < length[-1] - .1:
        while length[i] < s:
            i += 1
        r = radius(s)
        mini_setting(pts[i] + Vector((0, 0, r)), r, metal, mat, (0, -0.12, 1))
        s += r * 2.17
    low = pts[200]
    curve([low + Vector((0, -.45, .35)), low + Vector((0, -.9, .3))], 0.04, metal)
    mini_setting(low + Vector((0, -1.75, .85)), 0.86, metal, mat, (0, -.12, 1))
    suede = principled("suede", lin("#0c0a09"), 0, 0.85, Specular_IOR_Level=0.1)
    floor(0, suede)
    area((6, -3, 9), 750, 2.5, (1, .93, .83))
    area((-8, 5, 5), 420, 2)
    camera((0, -11.5, 28), (0, -1.75, 0), 80, 0.16, focus=(0, -4.6, .6))
    render("collection-necklaces")


def shot_earrings():
    setup("light", "#c4b091", (1200, 1500), 110, strength=0.92, gradient="#ece3d3")
    mat = diamond_mat(); metal = platinum(0.12)
    for x, z, yaw in [(-1.75, .55, .3), (1.75, -.55, -.35)]:
        front = Vector((math.sin(yaw) * .5, -1, .06)).normalized()
        P = lambda dz: Vector((x, 0, z + dz))
        curve([P(2.75) + Vector((0, .9, -.15)), P(3.45) + Vector((0, .55, 0)), P(3.2) + Vector((0, .05, 0)), P(2.55)], 0.032, metal)
        mini_setting(P(2.15), .46, metal, mat, front)
        mini_setting(P(1.2), .27, metal, mat, front)
        mini_setting(P(.55), .21, metal, mat, front)
        c = P(-1.05)
        mini_setting(c, .92, metal, mat, front)
        q = front.to_track_quat("Z", "Y")
        for i in range(20):  # halo
            a = i / 20 * 6.2832
            mini_setting(c + q @ Vector((1.19 * math.cos(a), 1.19 * math.sin(a), .02)), .17, metal, mat, front)
        curve([P(.35), P(.15)], 0.045, metal)
    area((6, -9, 7), 800, 4, (1, .95, .87))
    camera((0, -30, 1.2), (0, 0, .55), 105, 0.2, focus=(0, -.9, 0))
    render("collection-earrings")


def shot_bracelet():
    setup("dark", "#15100d", (1200, 1500), 100, gradient="#2d221c")
    mat = diamond_mat(); metal = platinum(0.13)
    n = 54; R = 3.9
    for i in range(n):
        t = i / n * 6.2832
        p = Vector((R * math.cos(t) * .9, R * math.sin(t) * 1.16, .3 + .14 * math.sin(t * 2 + 1)))
        nrm = Vector((math.cos(t) * .5, math.sin(t) * .35, 1))
        mini_setting(p, 0.225, metal, mat, nrm)
    floor(-0.05, principled("lacquer", lin("#140f0d"), 0, Specular_IOR_Level=0.2, rough=0.16))
    area((7, -4, 8), 650, 2.5, (1, .88, .7))
    area((-7, 6, 5), 450, 2)
    camera((6.5, -19, 18), (0, -.4, 0), 85, 0.14, focus=(1.2, -4.2, .4))
    render("collection-bracelets")


def shot_setting_macro():
    setup("dark", "#0e0d0c", (1200, 1500), 110, gradient="#33271f")
    r = solitaire(platinum(0.16), diamond_mat())
    r.rotation_euler = (0, 0, math.radians(14))
    area((5, -5, 4), 300, 2, (1, .9, .75))
    area((-5, 2, 3), 180, 1.2)
    camera((0, -12.5, 3.4), (0, 0, -.55), 105, 0.12, focus=(0, -1, .1))
    render("craft-setting")


def shot_bench():
    setup("dark", "#100e0d", (1400, 1050), 110, gradient="#2e251f")
    mat = diamond_mat()
    tilt = math.radians(-40.75)
    root = empty()
    g = gem((0, 0, 0), 1, mat); g.parent = root
    brass = gold(0.3); steel = principled("steel", (0.32, .31, .3), 1, .34)
    curve([(0, 0, .36), (0, 0, .95)], 0.44, brass, parent=root)
    curve([(0, 0, .9), (0, 0, 1.3)], 0.3, brass, parent=root)
    curve([(0, 0, 1.2), (0, 0, 8)], 0.17, steel, parent=root)
    root.rotation_euler = (0, -tilt, 0)
    lap = principled("lap", (0.2, .19, .175), 1, .34)
    nt = lap.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave"); wave.wave_type = "RINGS"; wave.rings_direction = "Z"
    wave.inputs["Scale"].default_value = 7; wave.inputs["Distortion"].default_value = 1.2; wave.inputs["Detail"].default_value = 5
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = .5; bump.inputs["Distance"].default_value = .03
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], nt.nodes["Principled BSDF"].inputs["Normal"])
    bpy.ops.mesh.primitive_cylinder_add(vertices=200, radius=5.2, depth=.5, location=(-2.6, 1.4, -.93))
    disc = bpy.context.object; disc.data.materials.append(lap)
    curve([(-2.6 + 5.55 * math.cos(i / 48 * 6.2832), 1.4 + 5.55 * math.sin(i / 48 * 6.2832), -1.0) for i in range(48)], .12, brass, True)
    area((4, -5, 6), 420, 2.5, (1, .9, .74))
    area((-6, 3, 4), 300, 1.5, (.85, .9, 1))
    camera((1.4, -12.5, 5.0), (.2, 0, .25), 85, 0.14, focus=(0, -.8, .1))
    render("craft-polishing")


# ---------------------------------------------------------------- catalogue
def rose(rough=0.17):
    return principled("rose", lin("#c99a86"), 1.0, rough)


def halo(centre, r, metal, mat, normal, n=18):
    q = Vector(normal).normalized().to_track_quat("Z", "Y")
    for i in range(n):
        a = i / n * 6.2832
        mini_setting(Vector(centre) + q @ (Vector((math.cos(a), math.sin(a), .0)) * r * 1.27), r * .19, metal, mat, normal)


def chain(points, radius, metal):
    curve(points, radius, metal)


def studio(name, build, cam, target, lens=105, fstop=0.3, ground=None, focus=None):
    """Every catalogue piece is shot on the same ivory set so the pop-up reads as one series."""
    setup("light", "#cdbb9c", (1000, 1000), 120, strength=0.92, gradient="#efe8da")
    build(diamond_mat())
    if ground is not None:
        floor(ground, principled("paper", lin("#d8cab0"), 0, 0.3))
    area((6, -9, 8), 600, 4, (1, .95, .88))
    camera(cam, target, lens, fstop, focus=focus or target)
    render("product-" + name)


def p_ring_solitaire(mat):
    r = solitaire(platinum(), mat); r.rotation_euler = (math.radians(15), 0, math.radians(28))


def p_ring_eternity(mat):
    metal = gold(0.16); R = 2.2
    tilt = Matrix.Rotation(math.radians(38), 3, "X")
    curve([tilt @ Vector((R * math.cos(i / 40 * 6.2832), R * math.sin(i / 40 * 6.2832), -.14)) for i in range(40)], 0.19, metal, True)
    for i in range(36):
        t = i / 36 * 6.2832
        mini_setting(tilt @ Vector((R * math.cos(t), R * math.sin(t), .14)), 0.185, metal, mat, tilt @ Vector((math.cos(t) * .2, math.sin(t) * .2, 1)))


def p_ring_halo(mat):
    metal = rose()
    r = setting(metal, mat, claws=4); band(metal, r)
    before = set(bpy.context.scene.collection.objects)
    halo((0, 0, -.05), 1.0, metal, mat, (0, 0, 1), 20)
    for o in set(bpy.context.scene.collection.objects) - before:
        w = o.matrix_world.copy() if o.type == "MESH" else None
        o.parent = r
    r.rotation_euler = (math.radians(24), 0, math.radians(26))


def p_neck_riviera(mat):
    metal = platinum(0.14)
    pts = [Vector((3.9 * math.sin(t * 1.5), 0, 5.6 * abs(t) ** 1.75 - 2.4)) for t in [-1 + 2 * k / 399 for k in range(400)]]
    length = [0]
    for i in range(1, 400):
        length.append(length[-1] + (pts[i] - pts[i - 1]).length)
    s, i = 0.1, 0
    while s < length[-1] - .1:
        while length[i] < s:
            i += 1
        r = 0.14 + 0.27 * math.cos((s / length[-1] - .5) * math.pi) ** 3
        mini_setting(pts[i], r, metal, mat, (0, -1, 0.05))
        s += r * 2.18


def _pendant_chain(metal):
    curve([(-3.4, .3, 3.9), (-1.7, .1, 1.9), (0, 0, .95)], 0.045, metal)
    curve([(3.4, .3, 3.9), (1.7, .1, 1.9), (0, 0, .95)], 0.045, metal)
    curve([(0, 0, 1.15), (.22, 0, .8), (0, 0, .5), (-.22, 0, .8)], 0.06, metal, True)


def p_neck_pendant(mat):
    metal = gold(0.18); _pendant_chain(metal)
    mini_setting((0, 0, -.65), 1.05, metal, mat, (0, -1, 0.06))


def p_neck_halo(mat):
    metal = rose(); _pendant_chain(metal)
    mini_setting((0, 0, -.8), .98, metal, mat, (0, -1, 0.06))
    halo((0, .02, -.8), .98, metal, mat, (0, -1, 0.06))


def p_ear_studs(mat):
    metal = platinum(0.12)
    for x, z, y in [(-1.35, .25, .28), (1.35, -.25, -.3)]:
        n = Vector((math.sin(y), -1, .1))
        mini_setting((x, 0, z), 1.05, metal, mat, n)
        curve([(x, .6, z), (x - .35 * y, 2.6, z)], 0.07, metal)


def p_ear_drops(mat):
    metal = platinum(0.12)
    for x, z in [(-1.5, .3), (1.5, -.3)]:
        n = (0, -1, .08)
        curve([(x, .8, z + 2.3), (x, .45, z + 3), (x, 0, z + 2.75), (x, 0, z + 2.2)], 0.034, metal)
        mini_setting((x, 0, z + 1.8), .42, metal, mat, n)
        mini_setting((x, 0, z + .95), .24, metal, mat, n)
        mini_setting((x, 0, z - .55), .88, metal, mat, n)
        halo((x, 0, z - .55), .88, metal, mat, n, 18)


def p_ear_halo(mat):
    metal = gold(0.17)
    for x, z, y in [(-1.55, .3, .22), (1.55, -.3, -.24)]:
        n = (math.sin(y), -1, .08)
        mini_setting((x, 0, z), .95, metal, mat, n)
        halo((x, 0, z), .95, metal, mat, n, 18)


def _line(metal, mat, count=50, R=3.4, r=.215):
    for i in range(count):
        t = i / count * 6.2832
        mini_setting((R * math.cos(t), R * math.sin(t), .3), r, metal, mat, (math.cos(t) * .45, math.sin(t) * .45, 1))


def p_br_tennis(mat):
    _line(platinum(0.13), mat)


def p_br_gold(mat):
    _line(gold(0.17), mat, 38, 3.4, .28)


def p_br_station(mat):
    metal = rose(); R = 3.4
    curve([(R * math.cos(i / 60 * 6.2832), R * math.sin(i / 60 * 6.2832), .25) for i in range(60)], 0.06, metal, True)
    for i in range(9):
        t = i / 9 * 6.2832 + .35
        p = (R * math.cos(t), R * math.sin(t), .42)
        mini_setting(p, .42, metal, mat, (math.cos(t) * .3, math.sin(t) * .3, 1))


CATALOGUE = {
    "ring-solitaire": (p_ring_solitaire, (0, -27, 9), (0, 0, -2.4), -6.55),
    "ring-eternity": (p_ring_eternity, (0, -19, 7), (0, 0, 0), -1.75),
    "ring-halo": (p_ring_halo, (0, -27, 10), (0, 0, -2.35), -6.7),
    "necklace-riviera": (p_neck_riviera, (0, -31, 1), (0, 0, .2), None),
    "necklace-pendant": (p_neck_pendant, (0, -25, 1), (0, 0, .6), None),
    "necklace-halo": (p_neck_halo, (0, -25, 1), (0, 0, .5), None),
    "earrings-studs": (p_ear_studs, (0, -19, 1.5), (0, 0, 0), None),
    "earrings-drops": (p_ear_drops, (0, -26, 1), (0, 0, .8), None),
    "earrings-halo": (p_ear_halo, (0, -21, 1), (0, 0, 0), None),
    "bracelet-tennis": (p_br_tennis, (0, -20, 18), (0, -.2, 0), -.05),
    "bracelet-gold": (p_br_gold, (0, -20, 18), (0, -.2, 0), -.05),
    "bracelet-station": (p_br_station, (0, -20, 18), (0, -.2, 0), -.05),
}


def catalogue_shot(name):
    build, cam, target, ground = CATALOGUE[name]
    studio(name, build, cam, target, ground=ground, focus=(0, -1.2, target[2]) if "ring-" in name else None)


SHOTS = {
    **{name: (lambda n=name: catalogue_shot(n)) for name in CATALOGUE},
    "hero": shot_hero, "story": shot_story, "rough": shot_story_detail, "solitaire": shot_solitaire,
    "ring": shot_rings, "necklace": shot_necklace, "earrings": shot_earrings, "bracelet": shot_bracelet,
    "setting": shot_setting_macro, "bench": shot_bench, "finale": shot_finale,
}

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for key in (sys.argv[1:] or SHOTS):
        SHOTS[key]()
