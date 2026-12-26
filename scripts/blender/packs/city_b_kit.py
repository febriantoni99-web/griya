"""Alat aset kota bagian B: massa bangunan, fasad per bidang, atap ringan, vegetasi, dan perlengkapan tapak.

Hemat LOD: lod.py menghitung jatah per bagian lepas (<= 12 segitiga) dan 16% dari LOD0. Karena itu LOD0 dijaga <= 5.500
segitiga (1x1 <= 3.000) dan benda berulang digabung dengan titik bersama atau dibuat dari bidang tunggal 2 segitiga.
Koordinat: meter, Z ke atas, depan = -Y.
"""
import functools
import math
import random
import sys

import bmesh
import bpy
from mathutils import Vector, noise

import griya as g

SISI = 'dkbl'   # depan, kanan, belakang, kiri


def kota(id, name, category, W, D, price, styles=('tropis',), tags=(), el=26, az=32, **k):
    """Pendaftaran bangunan kota dengan tapak W x D petak."""
    daftar = g.asset(id, name, category, placement='ground', price=price, styles=styles, tags=[f'tapak:{W}x{D}', *tags],
                     preview=False, tri_budget=5000 if W * D == 1 else 7000 if W * D == 2 else 9000 if W * D <= 4 else 13000,
                     colliders=False, thumb_el=el, thumb_az=az, **k)

    def deco(fn):
        @functools.wraps(fn)
        def isi():
            BATAS[:] = W * 8 - 0.25, D * 8 - 0.25
            fn()
        return daftar(isi)
    return deco


def alat(id, name, price, styles=('minimalis',), tags=(), el=16, az=35, **k):
    """Pendaftaran perlengkapan jalan dan proyek."""
    return g.asset(id, name, 'perlengkapan', placement='ground', price=price, styles=styles, tags=['kota', *tags],
                   preview=False, tri_budget=1500, colliders=False, thumb_el=el, thumb_az=az, **k)


# ------------------------------------------------------------------ inti

def _uv(co, n):
    """Pemetaan meter: v menaiki bidang, sehingga genteng dan bata selalu searah kemiringan."""
    if abs(n.z) > 0.995:
        return co.x, co.y
    e = Vector((-n.y, n.x, 0)).normalized()
    return co.dot(e), co.dot(n.cross(e))


def M(vs, fs, m, idx=None, fix=False, smooth=32, name='m'):
    """Mesh bebas. m = material atau daftar material; idx = nomor material per muka; fix = arah muka dihitung (benda pejal)."""
    mats = [m] if isinstance(m, str) else list(m)
    if name == 'm':                      # nama pemanggil, dibaca alat hitung jatah LOD
        fr = sys._getframe(1)
        while fr.f_back and fr.f_globals.get('__name__') == __name__ and fr.f_back.f_globals.get('__name__') == __name__:
            fr = fr.f_back
        name = f'{fr.f_code.co_name}@{fr.f_back.f_lineno}' if fr.f_globals.get('__name__') == __name__ else f'M@{fr.f_lineno}'
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in vs], [], fs)
    if idx:
        me.polygons.foreach_set('material_index', idx)
    if fix:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    for x in mats:
        me.materials.append(g.mat(x))
    me.update()
    lay = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        p.use_smooth = True
        for li in p.loop_indices:
            lay.data[li].uv = _uv(me.vertices[me.loops[li].vertex_index].co, p.normal)
    me.set_sharp_from_angle(angle=math.radians(smooth))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def grup(fn, *a, loc=(0, 0, 0), rz=0, sc=1.0, **k):
    """Jalankan fn lalu pindahkan semua objek barunya sebagai satu kesatuan."""
    sc_ = bpy.context.scene
    before = set(sc_.objects)
    fn(*a, **k)
    new = [o for o in sc_.objects if o not in before]
    o = g.join(new, 'grup')
    o.location, o.rotation_euler, o.scale = loc, (0, 0, math.radians(rz)), (sc,) * 3
    return o


def rot2(x, y, a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return x * c - y * s, x * s + y * c


# ------------------------------------------------------------------ massa

def rg(x0, x1, y0, y1, z0, z1, m, top=None, bot=False, t=1.0):
    """Balok dari rentang. top = material sisi atas; bot = pakai sisi bawah; t = skala sisi atas."""
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    vs = [(x, y, z0) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    vs += [(cx + (x - cx) * t, cy + (y - cy) * t, z1) for x, y, _ in vs]
    # sisi atas ditulis pertama: lod.py mencatat luas bagian pada material muka pertamanya, sehingga remah rumput bisa gugur
    fs = [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)] + ([(3, 2, 1, 0)] if bot else [])
    return M(vs, fs, [m, top or m], [1, 0, 0, 0, 0] + [0] * bot)


def bx(x, y, z, w, d, h, m, rz=0, top=None, bot=False, t=1.0, rx=0, ry=0):
    """Balok berpusat di (x, y), alas z."""
    o = rg(-w / 2, w / 2, -d / 2, d / 2, 0, h, m, top, bot, t)
    o.location, o.rotation_euler = (x, y, z), [math.radians(a) for a in (rx, ry, rz)]
    return o


def blok(x0, x1, y0, y1, z0, z1, m, par=0.7, t=0.35, roof='beton_halus', cap=None):
    """Massa beratap datar dengan parapet; z1 = tinggi pelat atap, parapet naik par di atasnya."""
    a = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    i = [(x0 + t, y0 + t), (x1 - t, y0 + t), (x1 - t, y1 - t), (x0 + t, y1 - t)]
    vs = [(x, y, z0) for x, y in a] + [(x, y, z1 + par) for x, y in a] + [(x, y, z1 + par) for x, y in i] + [(x, y, z1) for x, y in i]
    fs, ix = [], []
    for k in range(4):
        j = (k + 1) % 4
        fs += [(k, j, 4 + j, 4 + k), (4 + k, 4 + j, 8 + j, 8 + k), (8 + k, 8 + j, 12 + j, 12 + k)]
        ix += [0, 1, 0]
    return M(vs, fs + [(12, 13, 14, 15)], [m, cap or m, roof], ix + [2])


def pelat(pts, z0, z1, m, top=None):
    """Pelat poligon (titik berlawanan jarum jam) setebal z0..z1."""
    n = len(pts)
    vs = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n)), tuple(range(n))[::-1]]
    return M(vs, fs, [m, top or m], [0] * n + [1, 0])


def ngon(r, n, c=(0, 0), a0=0.0, ry=None):
    return [(c[0] + r * math.cos(math.radians(a0) + 2 * math.pi * i / n), c[1] + (ry or r) * math.sin(math.radians(a0) + 2 * math.pi * i / n)) for i in range(n)]


def tumpuk(rings, m, tutup=True, alas=False, idx=None, smooth=32):
    """Kulit dari tumpukan penampang [(titik2D, z atau daftar z)] berjumlah titik sama. idx = nomor material per tingkat."""
    n, vs, fs, ix = len(rings[0][0]), [], [], []
    for pts, z in rings:
        zs = z if isinstance(z, (list, tuple)) else [z] * n
        vs += [(p[0], p[1], q) for p, q in zip(pts, zs)]
    for k in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            fs.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
            ix.append(idx[k] if idx else 0)
    if tutup:
        fs.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
        ix.append(idx[-1] if idx else 0)
    if alas:
        fs.append(tuple(range(n))[::-1])
        ix.append(idx[0] if idx else 0)
    return M(vs, fs, m, ix, smooth=smooth)


def putar(prof, x, y, z, m, seg=16, smooth=40, idx=None):
    """Benda putar [(r, z)] dari bawah ke atas; r = 0 menutup."""
    vs, fs, ix, rows = [], [], [], []
    for r, h in prof:
        if r < 1e-6:
            rows.append([len(vs)] * seg)
            vs.append((x, y, z + h))
        else:
            rows.append(list(range(len(vs), len(vs) + seg)))
            vs += [(x + r * math.cos(2 * math.pi * i / seg), y + r * math.sin(2 * math.pi * i / seg), z + h) for i in range(seg)]
    for k, (a, b) in enumerate(zip(rows, rows[1:])):
        for i in range(seg):
            j = (i + 1) % seg
            f = [a[i], a[j], b[j], b[i]]
            f = [v for n, v in enumerate(f) if v not in f[:n]]
            if len(f) > 2:
                fs.append(tuple(f))
                ix.append(idx[k] if idx else 0)
    return M(vs, fs, m, ix, smooth=smooth)


def sil(x, y, z, r, h, m, seg=8, r2=None, tutup=False):
    """Silinder tanpa alas; tutup = sisi atas."""
    r2 = r if r2 is None else r2
    return tumpuk([(ngon(r, seg, (x, y), 180 / seg), z), (ngon(r2, seg, (x, y), 180 / seg), z + h)], m, tutup)


def pipa(pts, r, m, seg=6, closed=False):
    return g.tube(pts, r, m, seg=seg, closed=closed)


def batang(p, q, w, m, h=None):
    """Batang persegi dari p ke q (tanpa tutup ujung: 8 segitiga)."""
    p, q, h = Vector(p), Vector(q), h or w
    z = (q - p).normalized()
    up = Vector((0, 0, 1)) if abs(z.z) < 0.95 else Vector((0, 1, 0))
    x = up.cross(z).normalized()
    y = z.cross(x)
    c = [x * (a * w / 2) + y * (b * h / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return M([p + k for k in c] + [q + k for k in c], [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], m)


def rangka(ruas, w, m):
    """Banyak batang dalam satu mesh; hemat objek, tetap bagian lepas."""
    vs, fs = [], []
    for p, q in ruas:
        p, q = Vector(p), Vector(q)
        z = (q - p).normalized()
        up = Vector((0, 0, 1)) if abs(z.z) < 0.95 else Vector((0, 1, 0))
        x = up.cross(z).normalized()
        y = z.cross(x)
        n = len(vs)
        for o in (p, q):
            vs += [o + x * (a * w / 2) + y * (b * w / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        fs += [(n + i, n + (i + 1) % 4, n + 4 + (i + 1) % 4, n + 4 + i) for i in range(4)]
    return M(vs, fs, m)


def kisi(ruas, w, m):
    """Rangka jauh: tiap batang prisma segitiga (6 segitiga). Kota digambar satu sisi, jadi bidang tunggal tidak dipakai."""
    vs, fs = [], []
    for p, q in ruas:
        p, q = Vector(p), Vector(q)
        z = (q - p).normalized()
        up = Vector((0, 0, 1)) if abs(z.z) < 0.95 else Vector((0, 1, 0))
        x = up.cross(z).normalized()
        y = z.cross(x)
        n = len(vs)
        for o in (p, q):
            vs += [o - x * w * 0.5 - y * w * 0.3, o + x * w * 0.5 - y * w * 0.3, o + y * w * 0.57]
        fs += [(n + i, n + (i + 1) % 3, n + 3 + (i + 1) % 3, n + 3 + i) for i in range(3)]
    return M(vs, fs, m)


def bola(x, y, z, r, m, sub=2, sc=(1, 1, 1), jit=0.0, seed=0):
    """Bola ikosa; jit = ketidakrataan (tajuk pohon, batu)."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    off = Vector((seed * 7.3, seed * 1.7, seed * 3.1))
    vs = [v.co * (1 + jit * noise.noise(v.co * 1.7 + off) + (jit * 0.3 * noise.noise(v.co * 5 + off) if sub > 2 else 0)) for v in bm.verts]
    fs = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return M([(x + v.x * r * sc[0], y + v.y * r * sc[1], z + v.z * r * sc[2]) for v in vs], fs, m, smooth=80)


# ------------------------------------------------------------------ fasad

class Muka:
    """Bidang fasad. u = jarak dari tepi kiri dilihat dari luar, o = jarak ke luar dari dinding."""
    def __init__(s, x0, x1, y0, y1, sisi):
        s.s, s.L = sisi, (x1 - x0) if sisi in 'db' else (y1 - y0)
        s.r = (x0, x1, y0, y1)

    def P(s, u, o, z):
        x0, x1, y0, y1 = s.r
        return {'d': (x0 + u, y0 - o, z), 'k': (x1 + o, y0 + u, z), 'b': (x1 - u, y1 + o, z), 'l': (x0 - o, y1 - u, z)}[s.s]


class Bidang:
    """Pengumpul bidang datar sebanyak apa pun menjadi satu objek."""
    def __init__(s):
        s.vs, s.fs, s.ix, s.m = [], [], [], []

    def q(s, pts, m):
        if m not in s.m:
            s.m.append(m)
        n = len(s.vs)
        s.vs += pts
        s.fs.append(tuple(range(n, n + len(pts))))
        s.ix.append(s.m.index(m))

    def r(s, F, u0, u1, z0, z1, o, m):
        s.q([F.P(u0, o, z0), F.P(u1, o, z0), F.P(u1, o, z1), F.P(u0, o, z1)], m)

    def datar(s, x0, x1, y0, y1, z, m):
        s.q([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], m)

    def jadi(s):
        return M(s.vs, s.fs, s.m, s.ix) if s.fs else None


def letak(L, n, w, tepi):
    """n pusat bukaan merata sepanjang L."""
    a, b = tepi + w / 2, L - tepi - w / 2
    return [L / 2] if n == 1 else [a + (b - a) * i / (n - 1) for i in range(n)]


def jendela(R, sisi, zs, n, w, h, kus='baja_hitam', bing=None, tepi=1.0, kaca='kaca_bening', lewat=(), f=0.14, bagi=1, bs='d'):
    """Jendela berderet. R = (x0, x1, y0, y1); n = jumlah per sisi (int, atau dict per sisi) ; bing = bingkai luar.
    lewat = {(sisi, baris, kolom)} yang dikosongkan; bagi = jumlah daun kaca; bs = sisi yang diberi bingkai luar (hemat LOD2)."""
    B = Bidang()
    for s in sisi:
        F = Muka(*R, s)
        k = n[s] if isinstance(n, dict) else n
        if k < 1:           # 0..1 = jarak antar pusat tidak dipakai
            continue
        for ri, z in enumerate(zs):
            for ci, u in enumerate(letak(F.L, k, w, tepi)):
                if (s, ri, ci) in lewat:
                    continue
                if bing and s in bs:
                    B.r(F, u - w / 2 - f, u + w / 2 + f, z - f, z + h + f, 0.05, bing)
                if s in 'dk':       # di game kaca kota buram; latar hanya perlu di sisi yang tampak pada gambar katalog
                    B.r(F, u - w / 2, u + w / 2, z, z + h, 0.1, kus)
                e, pw = 0.07, w / bagi
                for i in range(bagi):
                    B.r(F, u - w / 2 + pw * i + e, u - w / 2 + pw * (i + 1) - e, z + e, z + h - e, 0.15, kaca)
    return B.jadi()


def pita(R, sisi, zs, h, kus='baja_hitam', tepi=0.4, n=1, kaca='kaca_bening', o=0.06):
    """Jendela pita per lantai, terbagi n bidang."""
    B = Bidang()
    for s in sisi:
        F = Muka(*R, s)
        for z in zs:
            if s in 'dk':
                B.r(F, tepi, F.L - tepi, z, z + h, o, kus)
            k = n[s] if isinstance(n, dict) else n
            w = (F.L - 2 * tepi) / k
            for i in range(k):
                B.r(F, tepi + w * i + 0.08, tepi + w * (i + 1) - 0.08, z + 0.08, z + h - 0.08, o + 0.06, kaca)
    return B.jadi()


def panel(R, sisi, u0, u1, z0, z1, m, o=0.05):
    """Satu bidang warna pada fasad."""
    B = Bidang()
    B.r(Muka(*R, sisi), u0, u1, z0, z1, o, m)
    return B.jadi()


def tonjol(R, sisi, us, w, z0, z1, d, m, atas=True):
    """Sirip/pilaster/kosen timbul: balok tanpa sisi belakang di posisi us (tepi kiri bila w = lebar)."""
    vs, fs = [], []
    for s in sisi:
        F = Muka(*R, s)
        for u in (us(F.L) if callable(us) else us):
            n = len(vs)
            for z in (z0, z1):
                vs += [F.P(u - w / 2, 0, z), F.P(u - w / 2, d, z), F.P(u + w / 2, d, z), F.P(u + w / 2, 0, z)]
            fs += [(n, n + 1, n + 5, n + 4), (n + 1, n + 2, n + 6, n + 5), (n + 2, n + 3, n + 7, n + 6)]
            if atas:
                fs.append((n + 4, n + 5, n + 6, n + 7))
    return M(vs, fs, m)


def lis(x0, x1, y0, y1, z, h, o, m):
    """Lis/kanopi keliling menonjol o dari dinding."""
    return rg(x0 - o, x1 + o, y0 - o, y1 + o, z, z + h, m, bot=True)


def pintu(R, sisi, u, w, h, z=0.0, m='kayu_jati', kus='kayu_putih', kaca=False, o=0.08, daun=2):
    B = Bidang()
    F = Muka(*R, sisi)
    B.r(F, u - w / 2 - 0.15, u + w / 2 + 0.15, z, z + h + 0.15, o, kus)
    B.r(F, u - w / 2, u + w / 2, z, z + h, o + 0.05, 'baja_hitam' if kaca else m)
    if kaca:
        for i in range(daun):
            p = w / daun
            B.r(F, u - w / 2 + p * i + 0.06, u - w / 2 + p * (i + 1) - 0.06, z + 0.1, z + h - 0.08, o + 0.1, 'kaca_bening')
    elif daun > 1:
        B.r(F, u - 0.04, u + 0.04, z, z + h, o + 0.1, 'kayu_walnut')
    return B.jadi()


def tulis(s, size, x, y, z, m='baja_hitam', rz=0, tebal=0.0, rx=90):
    """Tulisan datar berpusat di (x, y, z), menghadap -Y lalu diputar rz."""
    cu = bpy.data.curves.new('teks', 'FONT')
    cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y = s, size, tebal, 'CENTER', 'CENTER'
    cu.resolution_u, cu.offset, cu.space_character = 1, 0.012 * size, 1.08
    t = bpy.data.objects.new('teks', cu)
    bpy.context.scene.collection.objects.link(t)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(t, do_unlink=True)
    vs, fs = [v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons]
    up = sum(p.normal.z * p.area for p in me.polygons)
    bpy.data.meshes.remove(me)
    if up < 0 and not tebal:
        fs = [f[::-1] for f in fs]
    o = M(vs, fs, m)
    o.location, o.rotation_euler = (x, y, z), (math.radians(rx), 0, math.radians(rz))
    return o


def nama(s, size, x, y, z, papan='cat_putih', huruf='baja_hitam', rz=0, w=None, h=None, d=0.16, kaki=0):
    """Papan nama: kotak + tulisan. (x, y) = pusat muka depan, z = alas papan."""
    w, h = w or len(s) * size * 0.68 + size * 0.9, h or size * 1.55
    dx, dy = rot2(0, d / 2, rz)
    bx(x + dx, y + dy, z, w, d, h, papan, rz=rz, bot=True)
    dx, dy = rot2(0, -0.05, rz)
    tulis(s, size, x + dx, y + dy, z + h / 2, huruf, rz)
    for k in ((-1, 1) if kaki else ()):
        dx, dy = rot2(k * (w / 2 - 0.25), d / 2, rz)
        bx(x + dx, y + dy, 0, 0.16, 0.14, z, 'baja_hitam', rz=rz)


# ------------------------------------------------------------------ atap

def bubungan(ruas, w, m):
    """Genteng bubung: strip berbentuk tenda, 4 segitiga per ruas."""
    vs, fs = [], []
    for p, q in ruas:
        p, q = Vector(p), Vector(q)
        s = (q - p).cross(Vector((0, 0, 1))).normalized() * w / 2
        n, d = len(vs), Vector((0, 0, w * 0.42))
        up = Vector((0, 0, w * 0.12))
        vs += [p + s - d, q + s - d, q + up, p + up, q - s - d, p - s - d]
        fs += [(n, n + 1, n + 2, n + 3), (n + 3, n + 2, n + 4, n + 5)]
    return M(vs, fs, m)


def cincin(x0, x1, y0, y1, naik=0.0, z=0.0, tengah=1, ceper=1.0):
    """8 titik per tingkat; naik = kenaikan sudut (atap melengkung ujungnya)."""
    xs, ys = (x0, (x0 + x1) / 2, x1), (y0, (y0 + y1) / 2, y1)
    pts = [(xs[0], ys[0]), (xs[1], ys[0]), (xs[2], ys[0]), (xs[2], ys[1]), (xs[2], ys[2]), (xs[1], ys[2]), (xs[0], ys[2]), (xs[0], ys[1])]
    return pts, [z + (naik if i % 2 == 0 else 0) for i in range(8)]


def atap(tingkat, m='genteng_tanah', lis_m='kayu_putih', plafon='kayu_putih', t=0.22, bubung=True, r=0.16):
    """Atap bertingkat kemiringan: tingkat = [(x0, x1, y0, y1, z), ...] dari teritisan ke puncak. Limasan: 2 tingkat dengan puncak garis.
    Joglo: 3 tingkat. Pejal, dengan lisplang dan plafon."""
    vs, fs, ix = [], [], []
    x0, x1, y0, y1, z = tingkat[0]
    for h in (z - t, z):
        vs += [(x0, y0, h), (x1, y0, h), (x1, y1, h), (x0, y1, h)]
    for a0, a1, b0, b1, h in tingkat[1:]:
        vs += [(a0, b0, h), (a1, b0, h), (a1, b1, h), (a0, b1, h)]
    for k in range(len(tingkat)):
        for i in range(4):
            j = (i + 1) % 4
            f = [k * 4 + i, k * 4 + j, k * 4 + 4 + j, k * 4 + 4 + i]
            f = [v for n, v in enumerate(f) if vs[v] not in [vs[w] for w in f[:n]]]
            if len(f) > 2:
                fs.append(tuple(f))
                ix.append(1 if k == 0 else 0)
    fs.append((3, 2, 1, 0))
    ix.append(2)
    a0, a1, b0, b1, h = tingkat[-1]
    if a1 - a0 > 0.01 and b1 - b0 > 0.01:
        n = len(vs) - 4
        fs.append((n, n + 1, n + 2, n + 3))
        ix.append(0)
    out = [M(vs, fs, [m, lis_m, plafon], ix, smooth=20)]
    if bubung:
        ruas = []
        for p, q in zip(tingkat, tingkat[1:]):
            for i, j in ((0, 2), (1, 2), (1, 3), (0, 3)):
                a, b = (p[i], p[j], p[4]), (q[i], q[j], q[4])
                ruas.append((Vector(a) + Vector((0, 0, 0.05)), Vector(b) + Vector((0, 0, 0.05))))
        if a1 - a0 > 0.05 or b1 - b0 > 0.05:
            ruas.append(((a0, b0, h + 0.06), (a1, b1, h + 0.06)))
        out.append(bubungan(ruas, r * 2.6, m))
    return out


def limas(x0, x1, y0, y1, z, der=32, m='genteng_tanah', **k):
    """Atap limas penuh; mengembalikan tinggi puncak."""
    run = min(x1 - x0, y1 - y0) / 2
    H = run * math.tan(math.radians(der))
    atap([(x0, x1, y0, y1, z), (x0 + run, x1 - run, y0 + run, y1 - run, z + H)], m, **k)
    return z + H


def joglo(x0, x1, y0, y1, z, d1=16, d2=48, k=0.5, m='genteng_tanah', **a):
    """Atap joglo: bidang bawah landai, bidang atas (soko guru) curam. k = bagian bentang untuk bidang landai."""
    run = min(x1 - x0, y1 - y0) / 2
    r1 = run * k
    r2 = run - r1
    z1 = z + r1 * math.tan(math.radians(d1))
    z2 = z1 + r2 * math.tan(math.radians(d2))
    atap([(x0, x1, y0, y1, z), (x0 + r1, x1 - r1, y0 + r1, y1 - r1, z1), (x0 + run, x1 - run, y0 + run, y1 - run, z2)], m, **a)
    return z2


def pelana(x0, x1, y0, y1, z, der=30, m='genteng_tanah', arah='x', lis_m='kayu_putih', isi=None, od=0.6, t=0.2):
    """Atap pelana; arah = sumbu bubungan. isi = material segitiga tembok (mundur od dari tepi)."""
    if arah == 'x':
        run, c = (y1 - y0) / 2, (y0 + y1) / 2
        P, A, B = (lambda s, u, h: (u, c + s, h)), x0, x1
    else:
        run, c = (x1 - x0) / 2, (x0 + x1) / 2
        P, A, B = (lambda s, u, h: (c - s, u, h)), y0, y1
    H = run * math.tan(math.radians(der))
    pr = [(-run, z), (0, z + H), (run, z), (run, z - t), (0, z + H - t), (-run, z - t)]
    vs = [P(s, u, h) for u in (A, B) for s, h in pr]
    fs, ix = [], []
    for i in range(6):
        j = (i + 1) % 6
        fs.append((i, j, 6 + j, 6 + i))
        ix.append(0 if i < 2 else 1)
    fs += [(5, 4, 1, 0), (4, 3, 2, 1), (6, 7, 10, 11), (7, 8, 9, 10)]
    ix += [1] * 4
    M(vs, fs, [m, lis_m], ix, fix=True, smooth=15)
    bubungan([(P(0, A, z + H + 0.05), P(0, B, z + H + 0.05))], 0.42, m)
    if isi:
        r = run * 0.97
        h = z + H * 0.97 - t * 0.5
        for u, k in ((A + od, 0), (B - od, 1)):
            f = [P(-r, u, z - t), P(r, u, z - t), P(0, u, h)]
            M(f, [(0, 1, 2) if k else (2, 1, 0)], isi)
    return z + H


def miring(x0, x1, y0, y1, z0, z1, m='atap_spandek', t=0.15, lis_m='baja_putih', arah='y'):
    """Atap satu kemiringan: z0 di y0 (atau x0), z1 di y1 (atau x1)."""
    h = {'y': (z0, z0, z1, z1), 'x': (z0, z1, z1, z0)}[arah]
    c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    vs = [(x, y, q - t) for (x, y), q in zip(c, h)] + [(x, y, q) for (x, y), q in zip(c, h)]
    return M(vs, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)], [m, lis_m], [1, 1, 1, 1, 0, 1])


def lengkung(x0, x1, y0, y1, z, naik, m='atap_spandek', arah='x', seg=10, t=0.25, lis_m='baja_putih', isi=None, od=0.3):
    """Atap lengkung tong; arah = sumbu memanjang. isi = penutup ujung."""
    if arah == 'x':
        c, w, P, A, B = (y0 + y1) / 2, (y1 - y0) / 2, (lambda s, u, h: (u, c + s, h)), x0, x1
    else:
        c, w, P, A, B = (x0 + x1) / 2, (x1 - x0) / 2, (lambda s, u, h: (c - s, u, h)), y0, y1
    R = (w * w + naik * naik) / (2 * naik)
    a = math.asin(min(1, w / R)) if naik <= w else math.pi - math.asin(min(1, w / R))
    pr = [(R * math.sin(-a + 2 * a * i / seg), z + naik - R + R * math.cos(-a + 2 * a * i / seg)) for i in range(seg + 1)]
    n = seg + 1
    vs = [P(s, u, h) for u in (A, B) for s, h in pr] + [P(s, u, h - t) for u in (A, B) for s, h in pr]
    fs, ix = [], []
    for i in range(seg):
        fs += [(i, i + 1, n + i + 1, n + i), (2 * n + i, 2 * n + i + 1, 3 * n + i + 1, 3 * n + i), (i, i + 1, 2 * n + i + 1, 2 * n + i), (n + i, n + i + 1, 3 * n + i + 1, 3 * n + i)]
        ix += [0, 1, 1, 1]
    for i in (0, seg):
        fs.append((i, n + i, 3 * n + i, 2 * n + i))
        ix.append(1)
    M(vs, fs, [m, lis_m], ix, fix=True, smooth=40)
    if isi:
        for u, k in ((A + od, 0), (B - od, 1)):
            f = [P(s, u, h - t * 0.6) for s, h in pr]
            M(f, [tuple(range(n)) if not k else tuple(range(n))[::-1]], isi)


def gergaji(x0, x1, y0, y1, z, n, h, m='atap_spandek', dinding='cat_putih', kaca='kaca_bening'):
    """Atap gigi gergaji pabrik: sisi tegak berkaca menghadap depan."""
    vs, fs, ix, B = [], [], [], Bidang()
    p = (y1 - y0) / n
    for i in range(n):
        a, b, k = y0 + p * i, y0 + p * (i + 1), len(vs)
        vs += [(x0, a, z), (x1, a, z), (x1, a, z + h), (x0, a, z + h), (x1, b, z), (x0, b, z)]
        fs += [(k, k + 1, k + 2, k + 3), (k + 3, k + 2, k + 4, k + 5), (k + 1, k + 4, k + 2), (k + 5, k, k + 3)]
        ix += [1, 0, 1, 1]
        F = Muka(x0, x1, a, b, 'd')
        w = (x1 - x0 - 0.8) / max(1, round((x1 - x0) / 6))
        B.r(F, 0.3, x1 - x0 - 0.3, z + 0.35, z + h - 0.3, 0.05, 'baja_hitam')
        for j in range(max(1, round((x1 - x0) / 6))):
            B.r(F, 0.4 + w * j + 0.06, 0.4 + w * (j + 1) - 0.06, z + 0.45, z + h - 0.4, 0.1, kaca)
    M(vs, fs, [m, dinding], ix)
    B.jadi()


# ------------------------------------------------------------------ tapak

def tapak(W, D, m='paving', h=0.08, tepi=None):
    """Pelataran penuh W x D petak. Mengembalikan setengah lebar dan setengah dalam."""
    a, b = W * 8 - 0.25, D * 8 - 0.25
    BATAS[:] = a, b
    rg(-a, a, -b, b, 0, h, tepi or 'beton_halus', top=m)
    return a, b


def rumpun(x0, x1, y0, y1, z, n, m='rumput', seed=1, s=1.0):
    """Rumpun kecil (limas 3 segitiga, < 0,3 m): hiasan jarak dekat yang gugur sebagai remah di LOD2."""
    rd, vs, fs = random.Random(int(seed * 97 + x0 * 31 + y0 * 17)), [], []
    for _ in range(n):
        x, y, r, h, a = rd.uniform(x0 + 0.2, x1 - 0.2), rd.uniform(y0 + 0.2, y1 - 0.2), rd.uniform(0.07, 0.12) * s, rd.uniform(0.14, 0.27) * s, rd.uniform(0, 2)
        k = len(vs)
        vs += [(x + r * math.cos(a + i * 2.094), y + r * math.sin(a + i * 2.094), z - 0.01) for i in range(3)] + [(x + rd.uniform(-0.05, 0.05), y + rd.uniform(-0.05, 0.05), z + h)]
        fs += [(k, k + 1, k + 3), (k + 1, k + 2, k + 3), (k + 2, k, k + 3)]
    return M(vs, fs, m, smooth=80) if fs else None


def rumput(x0, x1, y0, y1, h=0.16, m='rumput', tepi='beton_halus', rapat=1.1):
    if m == 'rumput':
        rumpun(x0, x1, y0, y1, h, min(110, int((x1 - x0) * (y1 - y0) * rapat)))
    # hamparan dan tepi dipisah: lod.py menilai remah terhadap luas bagian bermaterial sama
    M([(x0, y0, h), (x1, y0, h), (x1, y1, h), (x0, y1, h)], [(0, 1, 2, 3)], m)
    c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    return M([(x, y, z) for z in (0.02 if h < 1 else h - 0.25, h) for x, y in c], [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], tepi)


def garis(ruas, z=0.11, m='cat_putih', w=0.14):
    """Marka cat di pelataran: [(x0, y0, x1, y1), ...] sejajar sumbu."""
    B = Bidang()
    for x0, y0, x1, y1 in ruas:
        if abs(x1 - x0) >= abs(y1 - y0):
            B.datar(min(x0, x1), max(x0, x1), y0 - w / 2, y0 + w / 2, z, m)
        else:
            B.datar(x0 - w / 2, x0 + w / 2, min(y0, y1), max(y0, y1), z, m)
    return B.jadi()


def parkir(x0, x1, y0, y1, n, z=0.11):
    """Petak parkir di atas aspal; garis sejajar Y, n kotak."""
    B = Bidang()
    B.datar(x0, x1, y0, y1, z - 0.015, 'aspal')
    for i in range(n + 1):
        x = x0 + 0.15 + (x1 - x0 - 0.3) * i / n
        B.datar(x - 0.07, x + 0.07, y0 + 0.2, y1 - 0.2, z + 0.02, 'cat_putih')
    return B.jadi()


def perdu(x0, x1, y0, y1, h=0.8, m='daun_tua', z=0.05):
    return rg(x0, x1, y0, y1, z, z + h, m, t=0.94)


BATAS = [1e9, 1e9]


def muat(x, y, r):
    """Geser tanaman ke dalam supaya tajuknya tidak keluar tapak."""
    a, b = max(0, BATAS[0] - r), max(0, BATAS[1] - r)
    return max(-a, min(a, x)), max(-b, min(b, y))


def pohon(x, y, h=6.0, r=2.2, m='daun_hijau', seed=1, n=2, z=0.05):
    """Pohon peneduh sederhana: batang + n gumpal tajuk."""
    rd = random.Random(seed * 31 + 7)
    x, y = muat(x, y, r * 1.3)
    sil(x, y, z, 0.05 * h * 0.7, h * 0.62, 'kulit_pohon', 5, 0.022 * h)
    bola(x, y, z + h - r * 0.8, r, m, 3, (1, 1, 0.78), 0.45, seed)
    for i in range(n - 1):
        a = rd.uniform(0, 6.28)
        k = rd.uniform(0.55, 0.72)
        bola(x + math.cos(a) * r * 0.62, y + math.sin(a) * r * 0.62, z + h - r * rd.uniform(1.2, 1.5), r * k, m, 3, (1, 1, 0.8), 0.45, seed + 5 + i)


def cemara(x, y, h=6.0, r=1.1, m='daun_tua', z=0.05):
    """Pohon tiang/glodokan: kerucut ramping."""
    x, y = muat(x, y, r)
    putar([(r * 0.7, 0), (r, h * 0.22), (r * 0.7, h * 0.6), (0, h)], x, y, z, m, 7, 60)


def palem(x, y, h=7.0, r=2.2, seed=1, z=0.05, n=8, m='daun_hijau', lengkung_=0.0):
    """Palem atau kelapa: pelepah berbagi titik pangkal sehingga dihitung satu bagian."""
    rd = random.Random(seed * 17 + 3)
    x, y = muat(x, y, r + lengkung_)
    ax, ay = rd.uniform(-1, 1) * lengkung_, rd.uniform(-1, 1) * lengkung_
    top = Vector((x + ax, y + ay, z + h - r * 0.25))
    tumpuk([(ngon(0.2, 5, (x, y)), z), (ngon(0.14, 5, (x + ax * 0.35, y + ay * 0.35)), z + h * 0.5), (ngon(0.1, 5, (top.x, top.y)), top.z)], 'kulit_pohon', False)
    vs, fs = [top], []
    for i in range(n):
        a = 2 * math.pi * (i + rd.uniform(-0.2, 0.2)) / n
        d, s, nv = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)), len(vs)
        lift = rd.uniform(0.16, 0.4)
        p1, p2, w = top + d * r * 0.5 + Vector((0, 0, r * lift)), top + d * r + Vector((0, 0, -r * (0.42 - lift * 0.6))), r * 0.19
        t = Vector((0, 0, w * 0.55))            # sayap terlipat turun dari tulang daun
        vs += [p1 - s * w - t, p1, p1 + s * w - t, p2 - s * w * 0.5 - t * 0.5, p2, p2 + s * w * 0.5 - t * 0.5]
        fs += [(0, nv, nv + 1), (0, nv + 1, nv + 2), (nv, nv + 3, nv + 4, nv + 1), (nv + 1, nv + 4, nv + 5, nv + 2)]
    return M(vs, fs, m, smooth=80)


def semak(x, y, r=0.7, m='daun_hijau', seed=1, z=0.05):
    return bola(x, y, z + r * 0.7, r, m, 2, (1, 1, 0.75), 0.4, seed)


def bendera(x, y, h=8.0, z=0.05, w=1.8):
    """Tiang dan bendera merah putih."""
    bx(x, y, z, 0.7, 0.7, 0.4, 'beton_halus')
    sil(x, y, z + 0.4, 0.06, h, 'aluminium', 5, 0.04)
    B = Bidang()
    k = w * 0.33
    for i, m in enumerate(('kain_putih', 'plastik_merah')):
        p = [(x + 0.06, y, z + h + 0.3 - 2 * k + k * i), (x + w, y - 0.12, z + h + 0.18 - 2 * k + k * i), (x + w, y - 0.12, z + h + 0.18 - k + k * i), (x + 0.06, y, z + h + 0.3 - k + k * i)]
        B.q(p, m)
        if not m.startswith('kain'):        # kain sudah digandakan oleh game
            B.q(p[::-1], m)
    B.jadi()


def tembok(ruas, h=1.0, t=0.2, m='cat_putih', topi='beton_halus', z=0.03):
    """Tembok pagar rendah: [(x0, y0, x1, y1), ...] sejajar sumbu."""
    for x0, y0, x1, y1 in ruas:
        a, b, c, d = min(x0, x1), max(x0, x1), min(y0, y1), max(y0, y1)
        if b - a >= d - c:
            rg(a, b, c - t / 2, c + t / 2, z, z + h, m, top=topi)
        else:
            rg(a - t / 2, a + t / 2, c, d, z, z + h, m, top=topi)


def pagar(ruas, h=1.8, m='baja_hitam', jarak=3.0, rel=3, z=0.05):
    """Pagar besi: tiang dan rel mendatar berupa bidang silang."""
    R = []
    for x0, y0, x1, y1 in ruas:
        L = math.hypot(x1 - x0, y1 - y0)
        n = max(1, round(L / jarak))
        for i in range(n + 1):
            x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
            R.append(((x, y, z), (x, y, z + h)))
        for k in range(rel):
            q = z + h * (0.2 + 0.75 * k / max(1, rel - 1))
            R.append(((x0, y0, q), (x1, y1, q)))
    return kisi(R, 0.1, m)


def tiang(pts, z, h, r, m, seg=8, r2=None, umpak=None):
    """Kolom berderet; umpak = material alas."""
    for x, y in pts:
        if seg == 4:
            tumpuk([([(x + i * r, y + j * r) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], k) for k in (z, z + h)], m, False)
        else:
            sil(x, y, z, r, h, m, seg, r2)
        if umpak:
            bx(x, y, z, r * 3.2, r * 3.2, r * 1.4, umpak)


def tangga(x, y0, w, z, n, m='beton_halus', dy=0.35, z0=0.05):
    """Anak tangga menghadap depan: bibir terbawah di y0, naik ke +Y setinggi z."""
    vs, fs = [], []
    hs = (z - z0) / n
    for i in range(n):
        a = y0 + dy * i
        vs += [(x - w / 2, a, z0 + hs * i), (x - w / 2, a, z0 + hs * (i + 1))]
    vs += [(x - w / 2, y0 + dy * n, z0 + hs * n), (x - w / 2, y0 + dy * n, z0)]
    k = len(vs)
    vs += [(x + w / 2, p[1], p[2]) for p in vs]
    for i in range(k):
        j = (i + 1) % k
        fs.append((i, j, k + j, k + i))
    fs += [tuple(range(k)), tuple(range(k, 2 * k))]
    return M(vs, fs, m, fix=True, smooth=10)


def mesin(x, y, z, w=1.8, d=1.2, h=1.1, m='aluminium'):
    """Unit pendingin di atap."""
    rg(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + h, m)
    B = Bidang()
    B.datar(x - w * 0.36, x + w * 0.36, y - d * 0.36, y + d * 0.36, z + h + 0.04, 'plastik_hitam')
    B.jadi()


def toren(x, y, z, r=0.8, h=1.8, m='plastik_biru'):
    return putar([(r, 0), (r, h * 0.8), (r * 0.45, h), (0, h)], x, y, z, m, 9, 50)


def lampu_taman(x, y, h=3.6, z=0.05):
    sil(x, y, z, 0.07, h, 'baja_hitam', 4)
    bola(x, y, z + h + 0.18, 0.26, 'lampu_hangat', 1)


def mobil(x, y, rz=0, m='cat_putih', z=0.1, kotak=False, sirene=False):
    """Mobil jauh sederhana, hidung ke -Y lokal. kotak = badan van."""
    def badan():
        prof = ([(-2.3, 0.35), (-2.3, 0.95), (-1.7, 1.15), (-1.2, 1.95), (2.2, 1.95), (2.3, 0.35)] if kotak else
                [(-2.1, 0.3), (-2.1, 0.75), (-1.1, 0.92), (-0.55, 1.42), (1.0, 1.42), (1.6, 0.95), (2.1, 0.9), (2.1, 0.3)])
        n = len(prof)
        vs = [(s * 0.86, a, b) for s in (-1, 1) for a, b in prof]
        M(vs, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, fix=True, smooth=10)
        B = Bidang()
        a = (-1.0, 2.0) if kotak else (-0.7, 1.15)
        lo, hi = (1.2, 1.75) if kotak else (0.95, 1.32)
        for s in (-1, 1):
            p = [(s * 0.89, a[0], lo), (s * 0.89, a[1], lo), (s * 0.89, a[1] - 0.25, hi), (s * 0.89, a[0] + 0.3, hi)]
            B.q(p if s > 0 else p[::-1], 'baja_hitam')
            for yy in (-1.35, 1.3):
                p = [(s * 0.88, yy + 0.33 * math.cos(t), 0.33 + 0.33 * math.sin(t)) for t in (0, 1.05, 2.1, 3.14, 4.19, 5.24)]
                B.q(p if s > 0 else p[::-1], 'baja_hitam')
        if sirene:
            B.q([(-0.6, -0.4, 2.02), (0.6, -0.4, 2.02), (0.6, -0.1, 2.02), (-0.6, -0.1, 2.02)], 'lampu_putih')
        B.jadi()
    return grup(badan, loc=(x, y, z), rz=rz)


def tanaman_baris(p, q, w, h, m, n=5, z=0.3, gelombang=0.3, seed=1):
    """Baris tanaman bersambung dari p ke q (x, y): punggung bergelombang, satu bagian lepas."""
    (x0, y0), (x1, y1) = p, q
    n = min(n, 6)               # jumlah gundukan; punggungnya tidak bisa disederhanakan LOD, jadi ruasnya sedikit
    L = math.hypot(x1 - x0, y1 - y0)
    nx, ny = -(y1 - y0) / L, (x1 - x0) / L
    vs, fs = [], []
    for j in range(n + 1):
        x, y = x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n
        k = (1 - gelombang) if j % 2 == 0 else 1 + 0.12 * math.sin(j * 2.3 + seed)
        a = w / 2 * (0.5 + 0.5 * k)
        vs += [(x + nx * a, y + ny * a, z), (x, y, z + h * k), (x - nx * a, y - ny * a, z)]
    for j in range(n):
        fs += [(3 * j, 3 * j + 3, 3 * j + 4, 3 * j + 1), (3 * j + 1, 3 * j + 4, 3 * j + 5, 3 * j + 2)]
    e = len(vs) - 3
    return M(vs, fs + [(0, 1, 2), (e + 2, e + 1, e)], m, fix=True, smooth=75)


# ------------------------------------------------------------------ unsur khas

def busur(R, sisi, us, w, h, z, m='baja_hitam', bing=None, f=0.25, o=0.06, seg=4, kaca=None, lancip=1.0, bs='d'):
    """Bukaan berlengkung setengah lingkaran; h = tinggi total. lancip > 1 membuat puncak lebih tinggi."""
    B = Bidang()

    def garis_(F, u, w, h, z, o, mm):
        r = w / 2
        y0 = z + h - r * lancip
        B.q([F.P(u - r, o, z), F.P(u + r, o, z)] + [F.P(u + r * math.cos(math.pi * i / seg), o, y0 + r * lancip * math.sin(math.pi * i / seg)) for i in range(seg + 1)], mm)
    for s in sisi:
        F = Muka(*R, s)
        for u in (us(F.L) if callable(us) else us):
            if bing and s in bs:
                garis_(F, u, w + 2 * f, h + f, z, o, bing)
            if not kaca or s in 'dk':
                garis_(F, u, w, h, z, o + 0.05, m)
            if kaca:
                garis_(F, u, w - 0.2, h - 0.2, z + 0.1, o + 0.1, kaca)
    return B.jadi()


def pagoda(x0, x1, y0, y1, z, h, naik, m='genteng_tanah', lis_m='plastik_merah', plafon='kayu_mahoni', t=0.25, inti=0.3, ujung=0.0):
    """Atap Tionghoa: bidang cekung, sudut terangkat. inti = tebal bubungan; ujung = bubungan disisakan sebagai bidang (x)."""
    run = min(x1 - x0, y1 - y0) / 2 - inti / 2
    k = 0.42
    A, za = cincin(x0, x1, y0, y1, naik, z - t)
    B_, zb = cincin(x0, x1, y0, y1, naik, z)
    C_, zc = cincin(x0 + run * k, x1 - run * k, y0 + run * k, y1 - run * k, naik * 0.15, z + h * 0.27)
    r2 = run - ujung
    D_, zd = cincin(x0 + r2, x1 - r2, y0 + r2, y1 - r2, 0, z + h)
    return tumpuk([(A, za), (B_, zb), (C_, zc), (D_, zd)], [m, lis_m, plafon], True, True, idx=[1, 0, 0], smooth=22)


def jam(x, y, z, r, rz=0, o=0.08):
    """Muka jam menghadap -Y diputar rz; (x, y) titik pada dinding."""
    B = Bidang()
    for rr, oo, m in ((r, 0, 'baja_hitam'), (r * 0.88, 0.05, 'cat_putih')):
        B.q([(rr * math.cos(2 * math.pi * i / 10), -oo, rr * math.sin(2 * math.pi * i / 10)) for i in range(10)], m)
    w = r * 0.09
    B.q([(-w, -0.1, -r * 0.1), (w, -0.1, -r * 0.1), (w, -0.1, r * 0.75), (-w, -0.1, r * 0.75)], 'baja_hitam')
    B.q([(0, -0.1, -w), (r * 0.5, -0.1, r * 0.22 - w), (r * 0.5, -0.1, r * 0.22 + w), (0, -0.1, w)], 'baja_hitam')
    ob = B.jadi()
    dx, dy = rot2(0, -o, rz)
    ob.location, ob.rotation_euler = (x + dx, y + dy, z), (0, 0, math.radians(rz))
    return ob


def kubah(x, y, z, r, m='ubin_mosaik_biru', seg=16, h=1.0, leher=0.0, pucuk=True, bawang=0.08):
    """Kubah bawang; h = tinggi relatif terhadap r; mustaka kuningan."""
    pr = [(r, 0)] + ([(r, leher)] if leher else [])
    for a in (12, 28, 45, 62, 76):
        k = math.radians(a)
        pr.append((r * (math.cos(k) + bawang * math.sin(k * 2) * (1.6 if a < 45 else 0.4)), leher + r * h * math.sin(k)))
    pr.append((0, leher + r * h * 1.08))
    putar(pr, x, y, z, m, seg, 60)
    if pucuk:
        t = z + leher + r * h * 1.02
        putar([(r * 0.05, 0), (r * 0.05, r * 0.12), (r * 0.12, r * 0.2), (r * 0.04, r * 0.3), (r * 0.03, r * 0.5), (0, r * 0.52)], x, y, t, 'kuningan', 6, 60)


def salib(x, y, z, h, m='cat_putih', t=0.0):
    t = t or h * 0.12
    bx(x, y, z, t, t, h, m)
    bx(x, y, z + h * 0.58, h * 0.6, t, t, m, bot=True)


def palang(R, sisi, u, z, s, m='plastik_hijau', alas='cat_putih', o=0.08):
    """Lambang layanan kesehatan: palang hijau di atas bidang putih; (u, z) pusat, s = lebar."""
    B, F, k = Bidang(), Muka(*R, sisi), s / 6
    if alas:
        B.r(F, u - s * 0.72, u + s * 0.72, z - s * 0.72, z + s * 0.72, o, alas)
    B.r(F, u - k, u + k, z - s / 2, z + s / 2, o + 0.06, m)
    B.r(F, u - s / 2, u + s / 2, z - k, z + k, o + 0.07, m)
    return B.jadi()


def tandon_air(x, y, z, r=0.8, h=1.8):
    return toren(x, y, z, r, h)


def bangku(x, y, rz=0, m='kayu_jati'):
    bx(x, y, 0.35, 1.8, 0.5, 0.12, m, rz=rz, bot=True)
    bx(x, y, 0.05, 1.3, 0.3, 0.3, 'beton_halus', rz=rz)


def air_mancur(x, y, r=3.0, z=0.05, seg=16):
    putar([(r, 0), (r, 0.6), (r - 0.35, 0.6), (r - 0.35, 0.42)], x, y, z, 'batu_alam', seg, 20)
    M([(p[0], p[1], z + 0.45) for p in ngon(r - 0.33, seg, (x, y))], [tuple(range(seg))], 'air')
    putar([(r * 0.12, 0.3), (r * 0.09, 1.4), (r * 0.42, 1.6), (r * 0.42, 1.75), (r * 0.08, 1.7), (r * 0.06, 2.5), (r * 0.2, 2.65), (0, 2.8)], x, y, z, 'batu_alam', 8, 30)


def bola_dunia(x, y, z, r, m, seg=10):
    return bola(x, y, z, r, m, 2)


# ------------------------------------------------------------------ kendaraan hiasan (jauh)

def _roda(B, w, ys, r):
    for s in (-1, 1):
        for yy in ys:
            p = [(s * (w + 0.03), yy + r * math.cos(t), r + r * math.sin(t)) for t in (0, 1.05, 2.1, 3.14, 4.19, 5.24)]
            B.q(p if s > 0 else p[::-1], 'baja_hitam')


def bus(x, y, rz=0, m='cat_putih', lis_m='plastik_hijau', L=11.0, z=0.1):
    """Bus: hidung ke -Y lokal."""
    def badan():
        a, w = L / 2, 1.25
        pr = [(-a, 0.35), (-a - 0.05, 1.3), (-a + 0.35, 3.1), (a, 3.1), (a, 0.35)]
        n = len(pr)
        M([(s * w, p, q) for s in (-1, 1) for p, q in pr], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, fix=True, smooth=10)
        B = Bidang()
        for s in (-1, 1):
            for y0, y1, z0, z1, mm in ((-a + 0.35, a - 0.3, 1.5, 2.65, 'baja_hitam'), (-a + 0.1, a - 0.1, 0.75, 1.2, lis_m)):
                p = [(s * (w + 0.03), y0, z0), (s * (w + 0.03), y1, z0), (s * (w + 0.03), y1, z1), (s * (w + 0.03), y0, z1)]
                B.q(p if s > 0 else p[::-1], mm)
        B.q([(-1.1, -a - 0.06, 1.35), (1.1, -a - 0.06, 1.35), (1.1, -a + 0.2, 2.75), (-1.1, -a + 0.2, 2.75)], 'baja_hitam')
        _roda(B, w, (-a + 2.0, a - 2.6), 0.48)
        B.jadi()
    return grup(badan, loc=(x, y, z), rz=rz)


def truk(x, y, rz=0, kabin='plastik_merah', bak='plastik_merah', L=7.5, h=2.9, z=0.1, sirene=False):
    """Truk: kabin di -Y lokal, bak kotak di belakang."""
    def badan():
        a = L / 2
        rg(-1.15, 1.15, -a, -a + 2.0, 0.5, 2.7, kabin, bot=True)
        rg(-1.2, 1.2, -a + 2.2, a, 0.75, h, bak, bot=True)
        B = Bidang()
        B.q([(-1.0, -a - 0.04, 1.5), (1.0, -a - 0.04, 1.5), (1.0, -a - 0.04, 2.45), (-1.0, -a - 0.04, 2.45)], 'baja_hitam')
        for s in (-1, 1):
            p = [(s * 1.18, -a + 0.3, 1.5), (s * 1.18, -a + 1.7, 1.5), (s * 1.18, -a + 1.7, 2.4), (s * 1.18, -a + 0.3, 2.4)]
            B.q(p if s > 0 else p[::-1], 'baja_hitam')
        _roda(B, 1.2, (-a + 1.1, a - 1.5), 0.5)
        if sirene:
            B.q([(-0.9, -a + 0.6, 2.75), (0.9, -a + 0.6, 2.75), (0.9, -a + 1.0, 2.75), (-0.9, -a + 1.0, 2.75)], 'lampu_putih')
        B.jadi()
    return grup(badan, loc=(x, y, z), rz=rz)


def kereta(x0, x1, y, z, m='cat_putih', lis_m='plastik_biru', n=3, w=1.5, h=3.6):
    """Rangkaian kereta sepanjang X; hidung miring di kedua ujung."""
    L = (x1 - x0) / n
    for i in range(n):
        a, b = x0 + L * i + 0.12, x0 + L * (i + 1) - 0.12
        p = [(a, z), (a, z + h) if i else (a + 1.4, z + h), (b, z + h) if i < n - 1 else (b - 1.4, z + h), (b, z)]
        vs = [(u, y + s * w, q) for s in (-1, 1) for u, q in p]
        M(vs, [(0, 1, 2, 3), (4, 5, 6, 7)] + [(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k) for k in range(4)], m, fix=True, smooth=10)
        R = (a, b, y - w, y + w)
        B = Bidang()
        for s in 'db':
            F = Muka(*R, s)
            B.r(F, 1.4, F.L - 1.4, z + 1.65, z + 2.75, 0.05, 'baja_hitam')
            B.r(F, 0.1, F.L - 0.1, z + 0.75, z + 1.2, 0.05, lis_m)
        B.jadi()


def pesawat(x, y, z, rz=0, s=1.0, m='cat_putih', ekor='plastik_biru'):
    """Pesawat penumpang sederhana, hidung ke -Y lokal; panjang 30 m pada s = 1."""
    def badan():
        pr = [(0, -15), (0.7, -14.4), (1.35, -13), (1.75, -10.5), (1.75, 6), (1.2, 11), (0.35, 15)]
        n = 10
        vs, fs = [], []
        for r, u in pr[1:]:
            q = 0.9 * max(0, (u - 6) / 9)
            vs += [(r * math.cos(2 * math.pi * i / n), u, 3.4 + q + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
        for k in range(len(pr) - 2):
            fs += [(k * n + i, k * n + (i + 1) % n, k * n + n + (i + 1) % n, k * n + n + i) for i in range(n)]
        vs.append((0, -15, 3.3))
        fs += [(len(vs) - 1, i, (i + 1) % n) for i in range(n)] + [tuple(range(len(vs) - 1 - n, len(vs) - 1))]
        M(vs, fs, m, fix=True, smooth=60)

        def sayap(pts, t):
            k = len(pts)
            M([(*p, ) for p in pts] + [(p[0], p[1], p[2] + t) for p in pts], [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)], 'aluminium', fix=True, smooth=10)
        for d in (-1, 1):
            sayap([(d * 1.2, -3.6, 2.4), (d * 14.5, 4.6, 3.5), (d * 14.5, 6.3, 3.5), (d * 1.2, 3.4, 2.4)], 0.35)
            sayap([(d * 0.6, 10.6, 4.2), (d * 5.0, 13.4, 4.6), (d * 5.0, 14.6, 4.6), (d * 0.6, 13.9, 4.2)], 0.22)
            g.cyl(0.85, 3.4, (d * 5.0, -1.8, 1.75), 'aluminium', 9, 0, r2=0.62, axis='y')
        f = [(10.2, 5.0), (13.4, 9.6), (15.3, 9.6), (14.6, 4.6)]
        M([(e, *p) for e in (-0.18, 0.18) for p in f], [(0, 1, 2, 3), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], ekor, fix=True, smooth=10)
        B = Bidang()
        for d in (-1, 1):
            p = [(d * 1.74, -10.4, 3.75), (d * 1.74, 6.0, 3.75), (d * 1.66, 6.0, 4.15), (d * 1.66, -10.4, 4.15)]
            B.q(p if d > 0 else p[::-1], 'baja_hitam')
            p = [(d * 1.78, -10.4, 3.0), (d * 1.78, 6.2, 3.0), (d * 1.78, 6.2, 3.35), (d * 1.78, -10.4, 3.35)]
            B.q(p if d > 0 else p[::-1], ekor)
        B.q([(-0.7, -13.95, 4.0), (0.7, -13.95, 4.0), (0.75, -13.1, 4.6), (-0.75, -13.1, 4.6)], 'baja_hitam')
        B.jadi()
        for u, w in ((-10.6, 0.3), (1.6, 2.4)):
            rg(-w, w, u - 0.35, u + 0.35, 0, 2.2, 'baja_hitam')
    return grup(badan, loc=(x, y, z), rz=rz, sc=s)


def kontainer(x, y, z, m, rz=0, L=6.0):
    return bx(x, y, z, L, 2.4, 2.6, m, rz=rz)