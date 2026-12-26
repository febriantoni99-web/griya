"""Alat bantu kendaraan. LV = tingkat detail yang sedang dibuat (0 penuh, 1 sedang, 2 jauh). d = level terakhir bagian muncul."""
import math
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import griya as g
from environment_kit import raw, sweep

LV = 0
_CUR = None
DARK, GLASS, TYRE, RIM = 'plastik_hitam', 'plastik_hitam', 'karet_hitam', 'aluminium'
HEAD, TAIL, YELLOW = 'lampu_putih', 'plastik_merah', 'bunga_kuning'


def pick(a, b, c):
    return (a, b, c)[LV]


# ------------------------------------------------------------------ pendaftaran dan LOD

def vehicle(id, name, category, price, tags=(), **extra):
    def deco(fn):
        def run():
            global _CUR, LV
            _CUR, LV = fn, 0
            fn()
        run.__module__ = fn.__module__
        extra.setdefault('thumb_az', 38)
        extra.setdefault('thumb_el', 18)
        g.asset(id, name, category, placement='ground', price=price, tags=['kendaraan', *tags], tri_budget=5000, colliders=False, **extra)(run)
        return fn
    return deco


def _tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def _lods(main):
    global LV
    prev, out, note = _tris(main), [], []
    for level in (1, 2):
        LV = level
        before = set(bpy.context.scene.objects)
        g.random.seed(level)
        _CUR()
        o = g.join([o for o in bpy.context.scene.objects if o.type == 'MESH' and o not in before], 'lod')
        n = _tris(o)
        note.append(n)
        if n > prev * 0.9:
            me = o.data
            bpy.data.objects.remove(o)
            bpy.data.meshes.remove(me)
            continue
        out.append((len(out) + 1, o))
        o.name = o.data.name = f'LOD{len(out)}'
        prev = n
    LV = 0
    print('   lod', note, '' if note[1] <= 350 and len(out) == 2 else '  <<<<<< LOD2 BESAR ATAU HILANG')
    return out


def _hook():
    """build.py dijalankan sebagai __main__; hanya proses yang membangun pack ini yang memakai pembuat LOD di atas."""
    m = sys.modules['__main__']
    if hasattr(m, 'make_lods') and 'vehicle' in getattr(m, 'argv', [])[:1]:
        m.make_lods = _lods


_hook()


# ------------------------------------------------------------------ primitif bertingkat

def B(size, loc, m, bevel=0.02, d=2, **k):
    if LV > d:
        return None
    return g.box(size, loc, m, bevel=bevel if LV == 0 else 0, seg=1, **k)


def CY(r, h, loc, m, seg=16, d=2, axis='z', bevel=0, **k):
    if LV > d:
        return None
    return g.cyl(r, h, loc, m, seg=pick(seg, max(6, round(seg * .6)), max(5, min(8, seg // 2))), bevel=bevel if LV == 0 else 0, axis=axis, **k)


def SP(r, loc, m, seg=12, d=2, **k):
    if LV > d:
        return None
    if LV == 2:
        return g.lathe([(0, -r), (r * .8, -r * .55), (r * .8, r * .55), (0, r)], loc, m, seg=5)
    return g.sphere(r, loc, m, seg=pick(seg, 8, 6), **k)


def thin(st, keep=None):
    if LV < 2 or len(st) <= 3:
        return st
    if keep:
        return [st[i] for i in keep]
    return [st[0], st[len(st) // 2], st[-1]]


def SW(st, m, seg=12, power=2.6, d=2, keep=None, smooth=55, s2=6, caps=True):
    if LV > d:
        return None
    return sweep(thin(st, keep), m, pick(seg, max(6, round(seg * .6)), s2), power, smooth, caps)


def TU(pts, r, m, seg=6, d=2, keep=None, **k):
    if LV > d:
        return None
    return g.tube(thin(pts, keep), r, m, seg=pick(seg, max(4, seg - 2), 3), **k)


def PR(points, depth, loc, m, plane='yz', bevel=0.02, d=2, **k):
    if LV > d:
        return None
    return g.prism(points, depth, loc, m, plane, bevel=bevel if LV == 0 else 0, **k)


def LA(prof, loc, m, seg=16, d=2, **k):
    if LV > d:
        return None
    return g.lathe(prof, loc, m, seg=pick(seg, max(6, round(seg * .6)), 6), **k)


def both(fn):
    """Jalankan fn(sisi) untuk kiri dan kanan."""
    for s in (1, -1):
        fn(s)


def beam(p, q, w, h, m, d=2, up=(0, 0, 1)):
    if LV > d:
        return None
    from environment_kit import beam as bm
    return bm(p, q, w, h, m, up)


# ------------------------------------------------------------------ badan bertumpuk

def ring(z, yF, yR, hw, r=0.2, bf=0.10, br=0.07, cuts=(0, 1)):
    """Penampang mendatar badan. Mengembalikan titik dan tanda tiap ruas (F depan, cf/cr sudut, 0..n sisi, R belakang)."""
    nf, nc = pick(2, 1, 0), pick(3, 2, 0)
    r = min(r * (.6 if LV == 2 else 1), hw * .95, (yR - yF) * .3)
    x1 = hw - r
    fy = lambda x, y, bow: y + bow * (x / max(hw, 1e-3)) ** 2
    H, T = [], []
    for i in range(nf + 1) if nf else (1,):
        x = x1 * i / max(nf, 1)
        H.append((x, fy(x, yF, bf)))
        T.append('F')
    T[-1] = 'cf'
    a, b = H[-1][1], fy(x1, yR, -br)
    for i in range(1, nc + 1):
        t = math.radians(90 * i / (nc + 1))
        H.append((x1 + r * math.sin(t), a + r * (1 - math.cos(t))))
        T.append('cf')
    y0, y1 = a + r, b - r
    for i, c in enumerate(cuts):
        H.append((hw, y0 + (y1 - y0) * c))
        T.append(i if i < len(cuts) - 1 else 'cr')
    for i in range(nc, 0, -1):
        t = math.radians(90 * i / (nc + 1))
        H.append((x1 + r * math.sin(t), b - r * (1 - math.cos(t))))
        T.append('cr')
    for i in range(nf, -1, -1) if nf else (1,):
        x = x1 * i / max(nf, 1)
        H.append((x, fy(x, yR, -br)))
        T.append('R')
    seg = T[:-1]
    P = H + [(-x, y) for x, y in reversed(H) if x > 1e-6]
    S = seg + (['R'] if H[-1][0] > 1e-6 else []) + seg[::-1] + (['F'] if H[0][0] > 1e-6 else [])
    return [Vector((x, y, z)) for x, y in P], S


def stack(levels, m, cuts=(0, 1), pat='g', cuts2=None, pat2=None, mats=None, wrap=False, front=True, rear=True, smooth=38, warp=None, under=DARK, glass=GLASS):
    """Badan dari penampang mendatar bertumpuk. levels = [(pita, z, y_depan, y_belakang, setengah_lebar[, r, bow_depan, bow_belakang])].
    pita = nama material/peran bidang DI ATAS level itu: body, glass, roof, dark, atau id material. '-pita' hanya LOD0/1; 'a|b' = LOD0-1 | LOD2.
    pat = isi tiap ruas sisi pada pita glass: g kaca, p cat, x gelap."""
    if LV == 2 and cuts2:
        cuts, pat = cuts2, pat2
    L = []
    for l in levels:
        n = l[0].split('|')
        n = n[-1] if LV == 2 else n[0]
        if n.startswith('-'):
            if LV == 2:
                continue
            n = n[1:]
        L.append((n, *l[1:]))
    table = {'body': m, 'roof': m, 'dark': DARK, **(mats or {})}
    names, idx, vs, fs, tags = [], [], [], [], None

    def slot(x):
        if x not in names:
            names.append(x)
        return names.index(x)

    def paint(band, tag):
        if band != 'glass':
            return table.get(band, band)
        if tag == 'F':
            return glass if front else m
        if tag == 'R':
            return glass if rear else m
        if tag in ('cf', 'cr'):
            return glass if wrap else m
        return {'g': glass, 'p': m, 'x': DARK}[pat[tag]]
    for l in L:
        P, tags = ring(*l[1:], cuts=cuts)
        vs += [warp(p) for p in P] if warp else P
    n = len(tags)
    for i in range(len(L) - 1):
        for j in range(n):
            k = (j + 1) % n
            fs.append([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j])
            idx.append(slot(paint(L[i][0], tags[j])))
    fs.append(list(range(n))[::-1])
    idx.append(slot(under))
    fs.append([(len(L) - 1) * n + j for j in range(n)])
    idx.append(slot(table.get(L[-1][0], m if L[-1][0] == 'glass' else L[-1][0])))
    o = raw(vs, fs, names, lambda c, _n: (0, 0), idx, smooth)
    g.uv_box(o.data)
    return o


def arches(o, spots, depth=0.34, hw=None, seg=20):
    """Lubang spatbor sungguhan pada LOD0/1; spots = [(y, z, jari-jari)]. Dinding dalamnya gelap."""
    if LV == 2:
        return o
    x = hw if hw is not None else max(v.co.x for v in o.data.vertices)
    for y, z, r in spots:
        for s in (1, -1):
            c = g.cyl(r, depth + 0.3, (s * (x - depth / 2 + 0.15), y, z), DARK, seg=pick(seg, 12, 8), bevel=0, axis='x')
            md = o.modifiers.new('cut', 'BOOLEAN')
            md.operation, md.object, md.solver = 'DIFFERENCE', c, 'EXACT'
            md.material_mode = 'TRANSFER'
            g.apply_mods(o)
            bpy.data.objects.remove(c, do_unlink=True)
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(34))
    return o


# ------------------------------------------------------------------ tempelan pada permukaan

_DIR = {'f': (0, 1, 0), 'b': (0, -1, 0), 'l': (-1, 0, 0), 'r': (1, 0, 0), 't': (0, 0, -1)}


def _tree(o):
    if '_n' not in o or o['_n'] != len(o.data.polygons) or o.name not in _TREES:
        bpy.context.view_layer.update()
        M = o.matrix_world
        _TREES[o.name] = BVHTree.FromPolygons([M @ v.co for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons])
        o['_n'] = len(o.data.polygons)
    return _TREES[o.name]


_TREES = {}
_SINK = 0.0


def hit(o, u, v, side):
    """Titik permukaan o dilihat dari arah side. f/b: (x, z); l/r: (y, z); t: (x, y)."""
    d = Vector(_DIR[side])
    p = {'f': (u, -60, v), 'b': (u, 60, v), 'l': (60, u, v), 'r': (-60, u, v), 't': (u, v, 60)}[side]
    q = _tree(o).ray_cast(Vector(p), d)[0]
    if q is None:
        q = _tree(o).find_nearest(Vector(p) + d * 58)[0]
    return q


def on(o, quad, side, m, nu=1, nv=1, off=0.008, d=2):
    """Panel tipis mengikuti permukaan o. quad = 4 titik 2D (searah jarum apa pun) pada bidang pandang side."""
    if LV > d:
        return None
    if LV == 2:
        nu, nv, off = 1, 1, max(off, 0.02)
    elif LV == 1:
        nu, nv = (nu + 1) // 2, (nv + 1) // 2
    A, C, D, E = (Vector(q) for q in quad)
    dr = Vector(_DIR[side])

    def at(a, b):
        q = A.lerp(C, a).lerp(E.lerp(D, a), b)
        return hit(o, q.x, q.y, side)
    P = [[at(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)]
    sink = 0.0                       # permukaan cembung menonjol di antara titik jaring: angkat panel secukupnya
    for j in range(nv):
        for i in range(nu):
            for a in (0, .25, .5, .75, 1):
                for b in (0, .5, 1):
                    flat = P[j][i].lerp(P[j][i + 1], a).lerp(P[j + 1][i].lerp(P[j + 1][i + 1], a), b)
                    sink = max(sink, (flat - at((i + a) / nu, (j + b) / nv)).dot(dr))
    global _SINK
    _SINK = min(sink, .12)
    vs, fs = [p - dr * (off + _SINK) for r in P for p in r], []
    for j in range(nv):
        for i in range(nu):
            k = j * (nu + 1) + i
            fs.append([k, k + 1, k + nu + 2, k + nu + 1])
    n = (vs[1] - vs[0]).cross(vs[nu + 1] - vs[0])
    if n.dot(dr) > 0:
        fs = [f[::-1] for f in fs]
    r = raw(vs, fs, [m], lambda c, _n: (0, 0), smooth=60)
    g.uv_box(r.data)
    return r


def rect(u0, v0, u1, v1):
    return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]


def twin(o, quad, side, m, nu=1, nv=1, off=0.008, d=2):
    """on() untuk dua sisi: 's' = kiri dan kanan; f/b/t = dicerminkan terhadap x."""
    if side == 's':
        return [on(o, quad, k, m, nu, nv, off, d) for k in 'lr']
    return [on(o, quad, side, m, nu, nv, off, d), on(o, [(-u, v) for u, v in quad], side, m, nu, nv, off, d)]


def lamp(o, quad, side='f', m=HEAD, nu=5, nv=2, pad=.025):
    """Sepasang lampu dengan rumah gelap di sekelilingnya, supaya terbaca di badan putih."""
    cu, cv = sum(q[0] for q in quad) / 4, sum(q[1] for q in quad) / 4
    big = [(u + math.copysign(pad, u - cu), v + math.copysign(pad, v - cv)) for u, v in quad]
    twin(o, big, side, DARK, nu, nv, .008, 1)
    twin(o, quad, side, m, nu, nv, .012 + (_SINK if LV < 2 else 0))


def line(o, y, z0, z1, w=0.012, d=0, side='s', nv=3):
    r = rect(y - w / 2, z0, y + w / 2, z1)
    return twin(o, r, 's', DARK, 1, nv, 0.004, d) if side == 's' else on(o, r, side, DARK, 1, nv, 0.004, d)


def text(s, size, loc, m, side='f', d=1, bold=0.0, sx=1.0):
    """Tulisan datar tanpa tebal, berpusat di loc."""
    if LV > d:
        return None
    cu = bpy.data.curves.new('teks', 'FONT')
    cu.body, cu.size, cu.align_x, cu.align_y = s, size, 'CENTER', 'CENTER'
    cu.resolution_u, cu.offset = 1, bold
    t = bpy.data.objects.new('teks', cu)
    bpy.context.scene.collection.objects.link(t)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(t, do_unlink=True)
    me.materials.clear()
    me.materials.append(g.mat(m))
    for p in me.polygons:
        p.material_index = 0
    for v in me.vertices:
        v.co.x *= sx
    g.uv_box(me)
    o = bpy.data.objects.new('teks', me)
    o.location = loc
    o.rotation_euler = [math.radians(a) for a in {'f': (90, 0, 0), 'b': (90, 0, 180), 'l': (90, 0, 90), 'r': (90, 0, -90), 't': (0, 0, 0)}[side]]
    bpy.context.scene.collection.objects.link(o)
    return o


def tag(o, s, size, u, v, side, m, off=0.014, d=1, **k):
    """Tulisan di permukaan o pada (u, v) sisi pandang."""
    if LV > d:
        return None
    for sd in ('lr' if side == 's' else side):
        text(s, size, hit(o, u, v, sd) - Vector(_DIR[sd]) * off, m, sd, d, **k)


# ------------------------------------------------------------------ roda

def wheel(x, y, r, w, rim=0.62, spokes=5, m=RIM, side=None, seg=16, z=None, dish=0.45, cheap=False):
    """Roda, muka luar pada |x|+w/2. x bertanda menentukan sisi luar."""
    side = side or (1 if x > 0 else -1)
    h, R, n = w / 2, r * rim, pick(12 if cheap else seg, 10, 8)
    z = r if z is None else z
    rot = (0, 90 * side, 0)
    if LV == 2:
        n = 6 if cheap else n
        a0 = math.pi / n
        P = [(-math.cos(a0 + 2 * math.pi * i / n) * r / math.cos(a0), math.sin(a0 + 2 * math.pi * i / n) * r / math.cos(a0)) for i in range(n)]
        vs = [(p, q, -h) for p, q in P] + [(p, q, h) for p, q in P] + [(R * math.cos(i * math.pi / 3), R * math.sin(i * math.pi / 3), h + 0.012) for i in range(6)]
        fs = [[(i + 1) % n, i, n + i, n + (i + 1) % n] for i in range(n)] + [[n + i for i in range(n)][::-1], [2 * n + i for i in range(6)]]
        o = raw(vs[:2 * n], fs[:-1], [TYRE], lambda c, _n: (c.x, c.y), None, 50) if cheap else raw(vs, fs, [TYRE, m], lambda c, _n: (c.x, c.y), [0] * (n + 1) + [1], 50)
        o.location, o.rotation_euler = (x, y, z), [math.radians(a) for a in rot]
        return o
    tyre = [(R, -h), (r * .94, -h), (r, -h * .6), (r, h * .6), (r * .94, h), (R, h * .95)]
    g.lathe(tyre if LV == 0 else [tyre[0], (r, -h * .8), (r, h * .8), tyre[5]], (x, y, z), TYRE, seg=n, rot=rot, smooth=50)
    g.lathe([(0, -h * .9), (R, -h)], (x, y, z), DARK, seg=n, rot=rot)
    if spokes and LV == 0:
        g.lathe([(R, h * .95), (R * .9, h * .9), (R * .84, h * .25), (0, h * .15)], (x, y, z), DARK, seg=n, rot=rot, smooth=30)
        g.lathe([(R * 1.0, h * .97), (R * .86, h * .99)], (x, y, z), m, seg=n, rot=rot)
        parts = []
        for i in range(spokes):
            a = 2 * math.pi * i / spokes
            c, s = math.cos(a), math.sin(a)
            w0, w1 = R * .15, R * .20
            vs = [(R * .1 * c - w0 * s, R * .1 * s + w0 * c, h * .72), (R * .1 * c + w0 * s, R * .1 * s - w0 * c, h * .72),
                  (R * .92 * c + w1 * s, R * .92 * s - w1 * c, h * .92), (R * .92 * c - w1 * s, R * .92 * s + w1 * c, h * .92)]
            parts.append(raw(vs, [[0, 1, 2, 3]], [m], lambda c, _n: (c.x, c.y)))
        o = g.join(parts, 'palang')
        o.location, o.rotation_euler = (x, y, z), [math.radians(a) for a in rot]
    else:
        g.lathe([(R, h * .95), (R * .92, h * .9), (R * .7, h * (1 - dish)), (R * .34, h * (1 - dish)), (R * .28, h * .9), (0, h * .92)] if LV == 0
                else [(R, h * .95), (R * .6, h * (1 - dish)), (0, h * .8)], (x, y, z), m, seg=n, rot=rot, smooth=35)


def axle(ys, x, r, w, hull=None, **k):
    """Sepasang roda per sumbu. hull = setengah lebar badan: pada LOD2 (tanpa lubang spatbor) roda digeser ke muka badan."""
    if LV == 2 and hull:
        x = hull - w / 2 + .03
    for y in ys if isinstance(ys, (list, tuple)) else [ys]:
        wheel(x, y, r, w, **k)
        wheel(-x, y, r, w, **k)


def cyc(y, r, w, z=None, x=0, solid=True, spokes=0, rim=RIM, seg=20, ratio=None, m=TYRE):
    """Roda dua. solid: velg terisi (motor); selain itu cincin terbuka (sepeda)."""
    z = r if z is None else z
    n, h, q = pick(seg, 12, 8), w / 2, r * (ratio or (.66 if solid else .90))
    a0 = math.pi / n
    k = 1 / math.cos(a0) if LV == 2 else 1
    if LV == 2:                      # cincin/cakram datar dua sisi, plus tapak
        c = [(math.cos(a0 + 2 * math.pi * i / n) * k, math.sin(a0 + 2 * math.pi * i / n) * k) for i in range(n)]
        vs = [(s, y + a * rr, z + b * rr) for s, rr in ((x + h, r), (x - h, r)) for a, b in c]
        fs = [[n + i, n + (i + 1) % n, (i + 1) % n, i] for i in range(n)]
        mm, ix = [m], [0] * n
        if solid:
            vs += [(s, y + a * q, z + b * q) for s in (x + h + .008, x - h - .008) for a, b in c[::2]]
            fs += [list(range(n)), list(range(n, 2 * n))[::-1], [2 * n + i for i in range(n // 2)], [2 * n + n // 2 + i for i in range(n // 2)][::-1]]
            mm, ix = [m, rim], ix + [0, 0, 1, 1]
        else:
            vs = [(x, y + a * rr, z + b * rr) for rr in (r, r * .86) for a, b in c]
        return raw(vs, fs, mm, lambda c, _n: (c.y, c.z), ix, 50)
    rot = (0, 90, 0)
    prof = [(q, -h), (r * .95, -h), (r, -h * .4), (r, h * .4), (r * .95, h), (q, h), (q, -h)] if LV == 0 else [(q, -h), (r, -h * .6), (r, h * .6), (q, h)]
    g.lathe(prof, (x, y, z), m, seg=n, rot=rot, smooth=50)
    if solid:
        g.lathe([(0, -h * .5), (q * .3, -h * .5), (q * .34, -h * .2), (q * .9, -h * .2), (q, -h)], (x, y, z), rim if not spokes else DARK, seg=n, rot=rot, smooth=30)
        g.lathe([(q, h), (q * .9, h * .2), (q * .34, h * .2), (q * .3, h * .5), (0, h * .5)], (x, y, z), rim if not spokes else DARK, seg=n, rot=rot, smooth=30)
        if spokes and LV == 0:
            for i in range(spokes):
                a = 2 * math.pi * i / spokes
                g.box((w * .7, q * .16, q * .94), (x, y, z), rim, 0, rot=(math.degrees(a), 0, 0))
    else:
        g.lathe([(q, -h * .6), (q * .93, 0), (q, h * .6)], (x, y, z), rim, seg=n, rot=rot)
        g.cyl(.03, w * 1.6, (x, y, z), rim, seg=8, bevel=0, axis='x')
        for i in range(spokes if LV == 0 else spokes // 2):
            a = 2 * math.pi * i / (spokes if LV == 0 else spokes // 2)
            u = Vector((0, math.cos(a), math.sin(a)))
            v = u.cross(Vector((1, 0, 0))) * .004
            p, e = Vector((x, y, z)), Vector((x, y, z)) + u * q * .95
            raw([p - v, p + v, e + v, e - v], [[0, 1, 2, 3]], ['stainless'], lambda c, _n: (c.y, c.z))


# ------------------------------------------------------------------ perlengkapan umum

def plate(y, z, rz=0, s='G 2045 YA', w=0.42):
    """Pelat nomor: putih, tulisan hanya LOD0."""
    if LV > 0:
        return
    k = -1 if rz == 0 else 1
    B((w, 0.014, w * .3), (0, y, z), 'plastik_putih', 0)
    text(s, w * .19, (0, y + k * .012, z + w * .15), DARK, 'f' if rz == 0 else 'b', 0)


def mirrors(x, y, z, m=DARK, s=1.0, d=1):
    def one(k):
        B((.15 * s, .07 * s, .11 * s), (k * (x + .08 * s), y, z), m, .02, d=d)
        B((.10, .035, .03), (k * (x - .01), y + .02, z + .01), DARK, 0, d=0)
        if LV == 0:
            B((.12 * s, .004, .085 * s), (k * (x + .08 * s), y + .037 * s, z + .012 * s), 'cermin', 0)
    both(one)


def lightbar(y, z, w=1.1, a='plastik_biru', c='plastik_merah'):
    """Lampu rotator: kiri merah, kanan biru."""
    B((w * .3, .24, .05), (0, y, z), DARK, 0, d=1)
    for s, m in ((1, c), (-1, a)):
        B((w * .42, .26, .12), (s * w * .28, y, z + .01), m, .03)
    B((w * .14, .25, .11), (0, y, z + .01), HEAD, .01, d=1)


def bays(n, frac=0.1, first=0.0, last=1.0):
    """Potongan sisi untuk n jendela: (cuts, pat)."""
    c, p, w = [0.0] if first > 0 else [], 'p' if first > 0 else '', (last - first) / n
    for i in range(n):
        a = first + w * i
        c += [a + (w * frac / 2 if i else 0), a + w * (1 - frac / 2 if i < n - 1 else 1)]
        p += 'g' + ('p' if i < n - 1 else '')
    if last < 1:
        c.append(1.0)
        p += 'p'
    return tuple(c), p
