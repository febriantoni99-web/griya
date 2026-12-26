"""
Pustaka modeling Griya untuk Blender 5.x. Dipakai semua pack aset.

KOORDINAT BLENDER: meter, Z ke atas, DEPAN BENDA = -Y. Ekspor glTF mengubahnya menjadi Y-up, depan = +Z.
`loc` pada semua primitif = titik tengah ALAS benda (x, y, z_bawah), kecuali disebut lain.
UV selalu 1 unit = 1 meter; serat kayu mengikuti sumbu V sepanjang sisi terpanjang bagian.
"""
import bpy, bmesh, json, math, os, random
from mathutils import Matrix, Vector, noise

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
with open(os.path.join(ROOT, 'scripts', 'blender', 'materials.json'), encoding='utf-8') as fh:
    MATERIALS = {m['id']: m for m in json.load(fh)}

REGISTRY = {}
ZERO = (0.0, 0.0, 0.0)


class Ctx:
    """Metadata aset yang sedang dibuat."""
    def __init__(self):
        self.interactions, self.snaps, self.colliders = [], [], []
        self.moving, self.surfaces, self.light, self.opening = [], [], None, None


C = Ctx()


def asset(id, name, category, placement='floor', price=0, styles=(), tags=(), preview=False, tri_budget=12000, **extra):
    """Dekorator pendaftaran aset. extra: utilities, effects, clearance, colliders=False, lods=False ..."""
    def deco(fn):
        assert id not in REGISTRY, f'id ganda: {id}'
        REGISTRY[id] = dict(id=id, name=name, category=category, placement=placement, price=price,
                            styles=list(styles), tags=list(tags), preview=preview, tri_budget=tri_budget,
                            extra=extra, fn=fn, module=fn.__module__)
        return fn
    return deco


# ---------------------------------------------------------------- util

def b2g(v):
    """Koordinat Blender -> runtime (three.js)."""
    return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]


def _srgb(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_linear(h):
    h = h.lstrip('#')
    return tuple(_srgb(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


def mat(mid):
    """Material bersama 'M_<id>'. id harus ada di materials.json."""
    if mid not in MATERIALS:
        raise KeyError(f"material '{mid}' tidak ada di materials.json")
    name = f'M_{mid}'
    m = bpy.data.materials.get(name)
    if m:
        return m
    d = MATERIALS[mid]
    m = bpy.data.materials.new(name)
    if hasattr(m, 'use_nodes') and not m.node_tree:
        m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = hex_linear(d['color'])
    b.inputs['Roughness'].default_value = d['roughness']
    b.inputs['Metallic'].default_value = d['metallic']
    if d.get('opacity', 1) < 1:
        b.inputs['Alpha'].default_value = d['opacity']
        if hasattr(m, 'surface_render_method'):
            m.surface_render_method = 'BLENDED'
    if d.get('emissive'):
        b.inputs['Emission Color'].default_value = hex_linear(d['emissive'])
        b.inputs['Emission Strength'].default_value = 2.0
    m.use_backface_culling = False
    return m


def attach_textures():
    """Pasang tekstur PBR ke semua material M_ (dipanggil setelah ekspor GLB, sebelum render & simpan .blend)."""
    for m in bpy.data.materials:
        if not m.name.startswith('M_') or m.get('textured'):
            continue
        d = MATERIALS.get(m.name[2:])
        folder = os.path.join(ROOT, 'assets', 'textures', m.name[2:])
        if not d or not os.path.isdir(folder):
            continue
        nt = m.node_tree
        b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        uv, mp = nt.nodes.new('ShaderNodeUVMap'), nt.nodes.new('ShaderNodeMapping')
        s = 1.0 / d['tile']
        mp.inputs['Scale'].default_value = (s, s, s)
        nt.links.new(uv.outputs[0], mp.inputs[0])

        def tex(kind, data):
            for ext in ('jpg', 'png'):
                p = os.path.join(folder, f'{kind}.{ext}')
                if os.path.exists(p):
                    n = nt.nodes.new('ShaderNodeTexImage')
                    n.image = bpy.data.images.load(p, check_existing=True)
                    if data:
                        n.image.colorspace_settings.name = 'Non-Color'
                    nt.links.new(mp.outputs[0], n.inputs[0])
                    return n
        c = tex('color', False)
        if c:
            nt.links.new(c.outputs[0], b.inputs['Base Color'])
        o = tex('orm', True)
        if o:
            sep = nt.nodes.new('ShaderNodeSeparateColor')
            nt.links.new(o.outputs[0], sep.inputs[0])
            nt.links.new(sep.outputs[1], b.inputs['Roughness'])
            nt.links.new(sep.outputs[2], b.inputs['Metallic'])
        n = tex('normal', True)
        if n:
            nm = nt.nodes.new('ShaderNodeNormalMap')
            nt.links.new(n.outputs[0], nm.inputs['Color'])
            nt.links.new(nm.outputs[0], b.inputs['Normal'])
        m['textured'] = True


# ---------------------------------------------------------------- inti mesh

def uv_box(me, grain=None):
    """Proyeksi kotak dalam meter. grain = 0/1/2 sumbu serat (default: sisi terpanjang)."""
    if not me.vertices:
        return
    co = [v.co for v in me.vertices]
    if grain is None:
        ext = [max(c[i] for c in co) - min(c[i] for c in co) for i in range(3)]
        grain = ext.index(max(ext))
    layer = me.uv_layers.active or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n = p.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        rest = [i for i in range(3) if i != ax]
        v = grain if grain in rest else rest[1]
        u = rest[0] if v == rest[1] else rest[1]
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            layer.data[li].uv = (c[u], c[v])


def _finish(bm, name, loc, rot, material, smooth=40, grain=None, uv=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(smooth))
    if uv:
        uv_box(me, grain)
    me.materials.append(mat(material) if isinstance(material, str) else material)
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    ob.rotation_euler = [math.radians(a) for a in rot]
    bpy.context.scene.collection.objects.link(ob)
    return ob


def box(size, loc=ZERO, material='kayu_jati', bevel=0.004, seg=2, rot=ZERO, grain=None, taper=1.0, name='box'):
    """Balok berbevel. taper = skala sisi atas terhadap alas. rot derajat, berputar pada titik loc."""
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if v.co.z > 0 else 1.0
        v.co = Vector((v.co.x * sx * k, v.co.y * sy * k, (v.co.z + 0.5) * sz))
    b = min(bevel, min(size) * 0.45)
    if b > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
    return _finish(bm, name, loc, rot, material, grain=grain)


def cyl(r, h, loc=ZERO, material='baja_hitam', seg=24, bevel=0.002, rot=ZERO, r2=None, axis='z', name='cyl'):
    """Silinder/kerucut terpancung. axis 'x'/'y': berbaring, berpusat di loc sepanjang sumbunya."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if bevel > 0:
        rim = [e for e in bm.edges if len({round(v.co.z, 5) for v in e.verts}) == 1]
        bmesh.ops.bevel(bm, geom=rim, offset=min(bevel, h * 0.4, r * 0.4), segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
    if axis == 'z':
        bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    else:
        bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 2, 3, 'Y' if axis == 'x' else 'X'), verts=bm.verts)
    return _finish(bm, name, loc, rot, material)


def sphere(r, loc=ZERO, material='keramik_putih', scale=(1, 1, 1), seg=20, rot=ZERO, name='sphere'):
    """loc = PUSAT bola."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r)
    for v in bm.verts:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2]))
    return _finish(bm, name, loc, rot, material, smooth=80)


def lathe(profile, loc=ZERO, material='keramik_putih', seg=28, rot=ZERO, smooth=40, name='lathe'):
    """Benda putar. profile = [(radius, z), ...] dari bawah ke atas. radius 0 menutup ujung."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    return _finish(bm, name, loc, rot, material, smooth=smooth, grain=2)


def prism(points, depth, loc=ZERO, material='kayu_jati', plane='xz', bevel=0.003, rot=ZERO, grain=None, smooth=40, name='prism'):
    """Ekstrusi poligon 2D. plane 'xy': naik +Z sebesar depth; 'xz': tebal sepanjang Y berpusat di 0; 'yz': tebal sepanjang X."""
    bm = bmesh.new()

    def at(p, d):
        if plane == 'xy':
            return (p[0], p[1], d)
        if plane == 'xz':
            return (p[0], d - depth / 2, p[1])
        return (d - depth / 2, p[0], p[1])
    a = [bm.verts.new(at(p, 0)) for p in points]
    b = [bm.verts.new(at(p, depth)) for p in points]
    n = len(points)
    fa, fb = bm.faces.new(a), bm.faces.new(b)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    if bevel > 0:
        rim = list({e for f in (fa, fb) for e in f.edges})
        bmesh.ops.bevel(bm, geom=rim, offset=min(bevel, depth * 0.4), segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    return _finish(bm, name, loc, rot, material, smooth=smooth, grain=grain)


def rounded_rect(w, d, r, seg=6, center=(0, 0)):
    """Titik poligon persegi bersudut bulat, untuk prism()/loft()."""
    r = min(r, w / 2 - 1e-4, d / 2 - 1e-4)
    pts = []
    for cx, cy, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((center[0] + cx + r * math.cos(a), center[1] + cy + r * math.sin(a)))
    return pts


def loft(sections, loc=ZERO, material='keramik_putih', caps=(True, True), rot=ZERO, smooth=50, name='loft'):
    """Sambung penampang. sections = [(points2D_xy, z), ...] jumlah titik sama. Untuk kloset, bathtub, wastafel."""
    bm = bmesh.new()
    rings = [[bm.verts.new((p[0], p[1], z)) for p in pts] for pts, z in sections]
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if caps[0]:
        bm.faces.new(rings[0])
    if caps[1]:
        bm.faces.new(rings[-1])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    return _finish(bm, name, loc, rot, material, smooth=smooth)


def tube(points, r, material='baja_hitam', seg=10, closed=False, loc=ZERO, rot=ZERO, radii=None, name='tube'):
    """Pipa mengikuti titik 3D. radii opsional per titik. Titik ujung ditutup."""
    pts = [Vector(p) for p in points]
    n = len(pts)
    tang = []
    for i in range(n):
        p0 = pts[(i - 1) % n] if closed or i else pts[0]
        p1 = pts[(i + 1) % n] if closed or i < n - 1 else pts[-1]
        tang.append((p1 - p0).normalized())
    up = Vector((0, 0, 1)) if abs(tang[0].z) < 0.9 else Vector((1, 0, 0))
    nrm = tang[0].cross(up).normalized()
    bm = bmesh.new()
    rings = []
    for i in range(n):
        nrm = (nrm - tang[i] * nrm.dot(tang[i])).normalized()
        bi = tang[i].cross(nrm)
        k = 1.0
        if 0 < i < n - 1 or closed:  # jaga tebal pada siku
            a, b = (pts[i] - pts[i - 1]), (pts[(i + 1) % n] - pts[i])
            if a.length > 1e-6 and b.length > 1e-6:
                k = min(1.6, 1 / max(0.5, math.cos(a.angle(b) / 2)))
        rr = (radii[i] if radii else r) * k
        rings.append([bm.verts.new(pts[i] + (nrm * math.cos(2 * math.pi * j / seg) + bi * math.sin(2 * math.pi * j / seg)) * rr) for j in range(seg)])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for a, b in pairs:
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if not closed:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1])
    return _finish(bm, name, loc, rot, material, smooth=60)


def arc(center, r, a0, a1, n=10, plane='xz'):
    """Titik busur untuk tube(). Sudut derajat."""
    out = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        c, s = r * math.cos(a), r * math.sin(a)
        out.append({'xz': (center[0] + c, center[1], center[2] + s), 'xy': (center[0] + c, center[1] + s, center[2]),
                    'yz': (center[0], center[1] + c, center[2] + s)}[plane])
    return out


def cushion(size, loc=ZERO, material='kain_abu', puff=0.35, seg=10, rot=ZERO, edge=0.03, wrinkle=0.0, name='cushion'):
    """Bantal/jok empuk: tepi membulat dan tengah menggembung. puff 0..1. Dimensi luar tetap = size."""
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=seg, use_grid_fill=True)
    e = max(edge / min(sx, sy, sz) * 2, 0.02)
    for v in bm.verts:
        x, y, z = v.co
        side = [abs(c) for c in (x, y, z)]
        # tepi membulat
        inner = [max(-1 + e, min(1 - e, c)) for c in (x, y, z)]
        d = Vector((x - inner[0], y - inner[1], z - inner[2]))
        if d.length > 1e-6:
            d = d.normalized() * e
        q = [inner[0] + d.x, inner[1] + d.y, inner[2] + d.z]
        # gembung pada sumbu tertipis
        t = (sx, sy, sz).index(min(sx, sy, sz))
        a, b = [i for i in range(3) if i != t]
        dome = (1 - q[a] ** 4) * (1 - q[b] ** 4)
        q[t] *= (1 - puff) + puff * dome
        if wrinkle and side[t] > 0.5:
            q[t] += wrinkle / min(sx, sy, sz) * noise.noise(Vector((q[0] * sx, q[1] * sy, q[2] * sz)) * 9)
        v.co = Vector((q[0] * sx / 2, q[1] * sy / 2, (q[2] + 1) * sz / 2))
    return _finish(bm, name, loc, rot, material, smooth=75)


def sheet(w, h, loc=ZERO, material='kain_putih', waves=8, depth=0.03, thickness=0.004, seg_per_wave=8, rows=6, flare=0.0, seed=0, rot=ZERO, name='sheet'):
    """Kain berlipat menggantung (gorden, handuk) pada bidang XZ, alas di loc."""
    rnd = random.Random(seed)
    ph = [rnd.uniform(-0.5, 0.5) for _ in range(waves + 1)]
    nx = max(2, waves * seg_per_wave)
    bm = bmesh.new()
    grid = []
    for r in range(rows + 1):
        k = r / rows
        row = []
        for i in range(nx + 1):
            t = i / nx
            w0 = t * waves
            y = math.sin(w0 * 2 * math.pi + ph[int(min(w0, waves))] * (1 - k) * 0.6) * depth * (1 + flare * (1 - k))
            row.append(bm.verts.new(((t - 0.5) * w * (1 + 0.04 * flare * (1 - k)), y, k * h)))
        grid.append(row)
    for r in range(rows):
        for i in range(nx):
            bm.faces.new((grid[r][i], grid[r][i + 1], grid[r + 1][i + 1], grid[r + 1][i]))
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=thickness)
    return _finish(bm, name, loc, rot, material, smooth=80, grain=2)


def leaf(length, width, loc=ZERO, material='daun_hijau', rot=ZERO, bend=0.35, fold=0.25, seg=6, tip=1.6, name='leaf'):
    """Daun: pangkal di loc, memanjang ke +Y lokal, melengkung turun. Permukaan tunggal dua sisi."""
    bm = bmesh.new()
    rows = []
    for i in range(seg + 1):
        t = i / seg
        w = width / 2 * max(0.0, math.sin(math.pi * min(1, t ** (1 / tip) * 0.96 + 0.04)))
        y, z = length * t * (1 - 0.15 * bend * t), -length * bend * t * t
        rows.append([bm.verts.new((-w, y, z + w * fold)), bm.verts.new((0, y, z)), bm.verts.new((w, y, z + w * fold))])
    for a, b in zip(rows, rows[1:]):
        bm.faces.new((a[0], a[1], b[1], b[0]))
        bm.faces.new((a[1], a[2], b[2], b[1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return _finish(bm, name, loc, rot, material, smooth=90, grain=1)


def rock(size, loc=ZERO, material='batu_alam', seed=0, detail=3, amount=0.25, name='rock'):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=0.5)
    off = Vector((seed * 7.3, seed * 1.7, seed * 3.1))
    for v in bm.verts:
        d = 1 + amount * noise.noise(v.co * 2.2 + off) + amount * 0.4 * noise.noise(v.co * 6 + off)
        v.co = v.co * d
    lo, hi = min(v.co.z for v in bm.verts), max(v.co.z for v in bm.verts)
    for v in bm.verts:
        z = max(v.co.z, lo * 0.55)
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], (z - lo * 0.55) / (hi - lo * 0.55) * size[2]))
    return _finish(bm, name, loc, ZERO, material, smooth=35)


def mesh(verts, faces, loc=ZERO, material='kayu_jati', rot=ZERO, smooth=40, uv=True, name='mesh'):
    """Mesh bebas."""
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    return _finish(bm, name, loc, rot, material, smooth=smooth, uv=uv)


# ---------------------------------------------------------------- operasi

def cut(target, *cutters):
    """Boolean difference eksak. Cutter dihapus. Untuk lubang sungguhan (wastafel, roster, dll.)."""
    for c in cutters:
        m = target.modifiers.new('cut', 'BOOLEAN')
        m.operation, m.object, m.solver = 'DIFFERENCE', c, 'EXACT'
        apply_mods(target)
        bpy.data.objects.remove(c, do_unlink=True)
    for p in target.data.polygons:
        p.use_smooth = True
    target.data.set_sharp_from_angle(angle=math.radians(40))
    return target


def apply_mods(ob):
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    new = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    old = ob.data
    ob.modifiers.clear()
    ob.data = new
    if not old.users:
        bpy.data.meshes.remove(old)


def join(obs, name='part'):
    """Gabung menjadi satu mesh; UV dan material dipertahankan; transform diterapkan."""
    obs = [o for o in obs if o]
    bpy.context.view_layer.update()
    mats, bm = [], bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    for o in obs:
        me = o.data.copy()
        me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0:
            me.flip_normals()
        remap = []
        for m in o.data.materials:
            if m not in mats:
                mats.append(m)
            remap.append(mats.index(m))
        n0 = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[n0:]:
            f.material_index = remap[f.material_index] if remap else 0
        bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    for o in obs:
        bpy.data.objects.remove(o, do_unlink=True)
    return ob


def clone(ob, loc=None, rot=None, scale=None):
    """Salinan objek (mesh terpisah). loc/rot absolut."""
    c = ob.copy()
    c.data = ob.data.copy()
    bpy.context.scene.collection.objects.link(c)
    if loc is not None:
        c.location = loc
    if rot is not None:
        c.rotation_euler = [math.radians(a) for a in rot]
    if scale is not None:
        c.scale = scale
    return c


def mirror(obs, axis='x'):
    """Salinan cermin terhadap bidang x=0 (atau y=0). Mengembalikan daftar objek baru."""
    out = []
    bpy.context.view_layer.update()
    s = Matrix.Diagonal((-1, 1, 1, 1) if axis == 'x' else (1, -1, 1, 1))
    for o in obs if isinstance(obs, (list, tuple)) else [obs]:
        c = clone(o)
        c.data.transform(s @ o.matrix_world)
        c.data.flip_normals()
        c.matrix_world = Matrix.Identity(4)
        out.append(c)
    return out


def shift(obs, d):
    for o in obs if isinstance(obs, (list, tuple)) else [obs]:
        o.location = Vector(o.location) + Vector(d)
    return obs


# ---------------------------------------------------------------- metadata (koordinat BLENDER, depan = -Y)

def moving(name, parts, origin, type='hinge', axis=(0, 0, 1), range=(0, 90)):
    """Bagian bergerak: parts digabung menjadi node MOVE_<name> dengan origin pada engsel.
    axis & range: hinge = derajat mengelilingi axis; slide = meter sepanjang axis."""
    ob = join(parts, f'MOVE_{name}')
    ob.data.transform(Matrix.Translation(-Vector(origin)))
    ob.location = origin
    r = [math.radians(a) for a in range] if type == 'hinge' else list(range)
    C.moving.append(dict(node=f'MOVE_{name}', type=type, axis=b2g(axis), range=[round(x, 4) for x in r]))
    return ob


def interact(id, actions, pos, facing=0, pose='stand', approach=None):
    """facing derajat: 0 = menghadap depan benda (-Y Blender), 180 = menghadap benda dari depan.
    pos: sit = titik duduk (pinggul) di permukaan jok; lie = tengah badan di atas kasur; stand = telapak kaki.
    approach: titik lantai (x, y) tempat karakter berdiri sebelum memakai."""
    ap = approach if approach is not None else (pos[0], pos[1])
    C.interactions.append(dict(id=id, actions=[actions] if isinstance(actions, str) else list(actions), pos=b2g(pos),
                               facing=round(math.radians(facing), 4), pose=pose, approach=b2g((ap[0], ap[1], 0))))


def collider(size, loc=ZERO):
    """Kotak tabrakan; loc = tengah alas."""
    C.colliders.append(dict(center=b2g((loc[0], loc[1], loc[2] + size[2] / 2)), size=[round(size[0], 4), round(size[2], 4), round(size[1], 4)]))


def snap(id, type, pos, dir=(0, 1, 0)):
    C.snaps.append(dict(id=id, type=type, pos=b2g(pos), dir=b2g(dir)))


def surface(xmin, ymin, xmax, ymax, z):
    """Permukaan tempat benda kecil bisa diletakkan (koordinat Blender)."""
    C.surfaces.append([round(xmin, 4), round(-ymax, 4), round(xmax, 4), round(-ymin, 4), round(z, 4)])


def light(type, color, lumens, pos, range=6):
    C.light = dict(type=type, color=color, lumens=lumens, pos=b2g(pos), range=range)


def opening(width, height, sill=0.0, depth=0.15):
    C.opening = dict(width=width, height=height, sill=sill, depth=depth)


def reset():
    global C
    bpy.ops.wm.read_factory_settings(use_empty=True)
    C = Ctx()
    s = bpy.context.scene
    s.unit_settings.system, s.unit_settings.length_unit = 'METRIC', 'METERS'
    return s


def ctx():
    return C
