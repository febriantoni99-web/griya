"""LOD2 khusus untuk aset living yang bentuknya rusak oleh decimate umum (buku kehilangan sampul, sangkar kipas, congklak).

  powershell -File scripts/heavy.ps1 blender-script scripts/blender/packs/living_lod.py [id ...]

LOD0/LOD1 tidak disentuh aturannya; penyimpanan .blend, GLB, dan metadata memakai relod.py apa adanya.
Jalankan lagi setelah aset di KHUSUS dibangun ulang atau setelah `relod.py living`, karena keduanya memakai LOD umum.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.dirname(HERE), HERE]
import bpy  # noqa: E402
import lod  # noqa: E402
from living_alat import *  # noqa: E402,F403


def bahan(o):
    p = o.data.polygons
    return o.data.materials[p[0].material_index].name[2:] if len(p) else ''


def buang(o):
    me = o.data
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me)


def kotak_miring(o):
    """Kotak berorientasi dari sebuah buku: (pusat, sumbu tebal/dalam/tinggi, setengah ukuran)."""
    me = o.data
    t = max(me.polygons, key=lambda p: p.area).normal.normalized()
    h = max(((me.vertices[e.vertices[1]].co - me.vertices[e.vertices[0]].co) for e in me.edges), key=lambda v: v.length)
    h = (h - t * h.dot(t)).normalized()
    if h.z < 0:
        h = -h
    d = t.cross(h)
    if d.y < 0:
        d, t = -d, -t
    c, half = Vector(), []
    for ax in (t, d, h):
        q = [v.co.dot(ax) for v in me.vertices]
        c += ax * (min(q) + max(q)) / 2
        half.append((max(q) - min(q)) / 2)
    return c, (t, d, h), half


def muka(c, ax, half, sisi, material):
    """Hanya muka kotak yang terpilih, normal keluar. sisi = [(sumbu, tanda), ...]"""
    V, F = [], []
    for a, s in sisi:
        i, j = [k for k in (0, 1, 2) if k != a]
        n, u, v = ax[a] * s, ax[i] * half[i], ax[j] * half[j]
        p, k = c + n * half[a], len(V)
        V += [p - u - v, p + u - v, p + u + v, p - u + v]
        F.append((k, k + 1, k + 2, k + 3) if u.cross(v).dot(n) > 0 else (k + 3, k + 2, k + 1, k))
    me = bpy.data.meshes.new('muka')
    me.from_pydata(V, [], F)
    me.update()
    uv_box(me)
    me.materials.append(mat(material))
    o = bpy.data.objects.new('muka', me)
    bpy.context.scene.collection.objects.link(o)
    return o


def buku_ringkas(parts):
    """Ganti tiap buku dengan sampul 3 muka + blok kertas 3 muka (12 segitiga), pita lebar menjadi satu muka."""
    sisa, baru = [], []
    for o in parts:
        n, m = len(o.data.vertices), bahan(o)
        if n == 22 and m != 'kertas':
            c, ax, half = kotak_miring(o)
            baru.append(muka(c, ax, half, [(1, -1), (0, -1), (0, 1)], m))
        elif n == 8 and m == 'kertas':
            c, ax, half = kotak_miring(o)
            baru.append(muka(c, ax, half, [(0, -1), (0, 1), (2, 1)], m))
        elif n == 12 and m in ('kuningan', 'kertas', 'cat_arang') and max(lod.extent(o.data)) < 0.06:
            e = sorted(lod.extent(o.data))
            if e[1] > 0.02:                     # label punggung yang cukup besar untuk terlihat
                lo = [min(v.co[k] for v in o.data.vertices) for k in range(3)]
                hi = [max(v.co[k] for v in o.data.vertices) for k in range(3)]
                c = Vector([(a + b) / 2 for a, b in zip(lo, hi)])
                baru.append(muka(c, (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))), [(b - a) / 2 for a, b in zip(lo, hi)], [(1, -1)], m))
        else:
            sisa.append(o)
            continue
        buang(o)
    return sisa, baru


def gabung_sederhana(sisa, baru, nama, ratio, crumb=0.0):
    rest = join(sisa, 'sisa')
    s = lod.simplify(rest, 'sisa_lod', ratio, crumb)
    buang(rest)
    return join([s] + baru, nama)


def rak_buku_lod(main, nama):
    sisa, baru = buku_ringkas(lod._split(main))
    tetap, keranjang = [], {}
    for o in sisa:
        if bahan(o) == 'rotan':
            q = [v.co.copy() for v in o.data.vertices]
            x = [v.x for v in q]
            keranjang.setdefault(min(x) + max(x) > 0, []).extend(q)
            buang(o)
        else:
            tetap.append(o)
    for q in keranjang.values():                # tiap keranjang: dinding anyam polos + bibir
        lo, hi = [[g(v[k] for v in q) for k in range(3)] for g in (min, max)]
        r = 0.013
        c = Vector([(a + b) / 2 for a, b in zip(lo, hi)])
        half = [(b - a) / 2 for a, b in zip(lo, hi)]
        dalam = [half[0] - r * 0.6, half[1] - r * 0.6, half[2] - r * 0.5]
        baru.append(muka(c, (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))), dalam, [(0, -1), (0, 1), (1, -1), (1, 1)], 'rotan'))
        baru.append(tube([(c.x + sx * (half[0] - r), c.y + sy * (half[1] - r), hi[2] - r) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))], r, 'rotan', seg=4, closed=True))
    return gabung_sederhana(tetap, baru, nama, 0.05)

def rak_umum_lod(ratio):
    def f(main, nama):
        sisa, baru = buku_ringkas(lod._split(main))
        return gabung_sederhana(sisa, baru, nama, ratio)
    return f


def kipas_lod(main, nama):
    sisa, g, R = [], [], 0.2
    for o in lod._split(main):
        e = lod.extent(o.data)
        if bahan(o) == 'krom' or (bahan(o) == 'plastik_putih' and e.x > 0.39 and e.z > 0.39):
            buang(o)
        else:
            sisa.append(o)
    for s, dep in ((1, 0.052), (-1, 0.042)):    # jari sangkar lebih sedikit dan lebih tebal
        for i in range(14):
            a = 2 * math.pi * i / 14
            g.append(tube([(r * math.cos(a), r * math.sin(a), z * s) for r, z in ((0.04, dep), (0.15, dep * 0.9), (0.198, 0.006))], 0.0019, 'krom', seg=3))
        g.append(cincin(0.13, s * dep * 0.95, 0.002, 'krom', seg=3, n=16))
    g.append(putar_tutup([(R - 0.004, -0.008), (R + 0.004, -0.008), (R + 0.004, 0.008), (R - 0.004, 0.008)], ZERO, 'plastik_putih', seg=20))
    return gabung_sederhana(sisa, [hadap_depan(g, (0, -0.03, 1.12))], nama, 0.14)


def utamakan(pilih, ratio, ratio_sisa, hapus=lambda o, e: False):
    """Bagian yang membentuk siluet (pilih) disederhanakan lebih halus daripada sisanya."""
    def f(main, nama):
        inti, sisa = [], []
        for o in lod._split(main):
            e = lod.extent(o.data)
            if hapus(o, e):
                buang(o)
            else:
                (inti if pilih(o, e) else sisa).append(o)
        for o in inti:
            o.modifiers.clear()
            o.modifiers.new('dec', 'DECIMATE').ratio = ratio
            apply_mods(o)
        return gabung_sederhana(sisa, inti, nama, ratio_sisa)
    return f


KHUSUS = {
    'rak_buku': rak_buku_lod,
    'rak_pipa_industrial': rak_umum_lod(0.14),
    'rak_gantung_heksagon': rak_umum_lod(0.2),
    'kipas_berdiri': kipas_lod,
    'congklak_kayu': utamakan(lambda o, e: e.x > 0.6 and e.y > 0.15 and len(o.data.vertices) > 300, 0.5, 0.1),
    'meja_konsol_klasik': utamakan(lambda o, e: e.x > 1.0 and e.y > 0.3, 0.5, 0.16),
    'gitar_akustik': utamakan(lambda o, e: e.x > 0.3 and e.z > 0.4, 0.42, 0.14, lambda o, e: bahan(o) == 'kain_krem' and e.z > 0.4),
}

if __name__ == '__main__':
    import runpy
    umum = lod.make_lods

    def make_lods(main):
        out = umum(main)
        aid = main.parent.name
        if aid in KHUSUS and len(out) == 2:
            buang(out[1][1])
            o = KHUSUS[aid](main, 'LOD2')
            o.name = o.data.name = 'LOD2'
            out[1] = (2, o)
        return out
    lod.make_lods = make_lods
    ids = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    dry = [a for a in ids if a.startswith('--')]
    ids = [a for a in ids if not a.startswith('--')] or list(KHUSUS)
    sys.argv = sys.argv[:1] + ['--', 'living/' + ','.join(ids)] + dry
    runpy.run_path(os.path.join(os.path.dirname(HERE), 'relod.py'), run_name='__main__')
