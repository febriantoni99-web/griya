"""Ragam hias dan perakit lanjutan pack architecture (tanpa aset): cincin/pelat berlubang, ukiran timbul, daun kasemen, jungkit, kisi, kasa."""
from architecture_kit import *


# ---------------------------------------------------------------- bidang berlubang

def lingkaran(r, n=24, cx=0.0, cz=0.0, a0=0.0):
    return [(cx + r * math.cos(math.radians(a0) + 2 * math.pi * i / n), cz + r * math.sin(math.radians(a0) + 2 * math.pi * i / n)) for i in range(n)]


def bentuk_lengkung(a, zs, z0, n=16):
    """Garis pintu/jendela lengkung: kaki di z0, pusat busur (0, zs), setengah lebar a. Berurutan dari kanan bawah."""
    return [(a, z0), (a, (z0 + zs) / 2)] + [(a * math.cos(math.pi * i / n), zs + a * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(-a, (z0 + zs) / 2), (-a, z0), (0, z0)]


def cincin(luar, dalam, t, y=0.0, z0=0.0, material='beton_halus', tirus=0.0, cx=0.0, kedalaman=0.008, smooth=35):
    """Bidang di antara dua poligon berjumlah titik sama, tebal t. tirus = lubang melebar sejauh ini di kedua muka."""
    n, h = len(luar), t / 2
    c = (sum(p[0] for p in dalam) / n, sum(p[1] for p in dalam) / n)

    def lebar(p):
        d = math.hypot(p[0] - c[0], p[1] - c[1]) or 1
        return p[0] + (p[0] - c[0]) / d * tirus, p[1] + (p[1] - c[1]) / d * tirus
    ring = [(luar, -h), ([lebar(p) for p in dalam], -h)] + ([(dalam, -h + kedalaman), (dalam, h - kedalaman)] if tirus else []) + [([lebar(p) for p in dalam], h), (luar, h)]
    v = [(p[0], q, p[1]) for pts, q in ring for p in pts]
    m = len(ring)
    f = [(k * n + i, k * n + (i + 1) % n, (k + 1) % m * n + (i + 1) % n, (k + 1) % m * n + i) for k in range(m) for i in range(n)]
    return acak_uv(mesh(v, f, (cx, y, z0), material, smooth=smooth))


def pelat_lubang(w, h, dalam, t, pusat, y=0.0, material='beton_halus', tirus=0.0):
    """Pelat persegi (alas z=0) dengan lubang poligon berbentuk bintang terhadap `pusat`; sudut pelat dijaga siku."""
    luar = []
    for x, z in dalam:
        dx, dz = x - pusat[0], z - pusat[1]
        k = min(((w / 2 if dx > 0 else -w / 2) - pusat[0]) / dx if abs(dx) > 1e-9 else 1e9, ((h if dz > 0 else 0) - pusat[1]) / dz if abs(dz) > 1e-9 else 1e9)
        luar.append((pusat[0] + dx * k, pusat[1] + dz * k))
    for s in ((-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)):
        i = min(range(len(luar)), key=lambda j: math.dist(luar[j], s))
        luar[i] = s
    return cincin(luar, dalam, t, y, 0, material, tirus)


def busur_pelat(cx, cz, r0, r1, a0, a1, t, y=0.0, n=10, material='beton_halus', bevel=0.0):
    """Potongan cincin datar dari sudut a0 ke a1 (derajat)."""
    def p(r, i):
        a = math.radians(a0 + (a1 - a0) * i / n)
        return cx + r * math.cos(a), cz + r * math.sin(a)
    return prism([p(r1, i) for i in range(n + 1)] + [p(r0, i) for i in range(n, -1, -1)], t, (0, y, 0), material, bevel=bevel)


def bilah_antara(p, q, lebar, t, y=0.0, material='baja_hitam', bevel=0.001):
    """Bilah lurus pada bidang XZ dari titik p ke q."""
    m = balok((math.dist(p, q), t, lebar), ZERO, material, bevel=bevel, grain=0)
    m.data.transform(Matrix.Rotation(-math.atan2(q[1] - p[1], q[0] - p[0]), 4, 'Y') @ Matrix.Translation((0, 0, -lebar / 2)))
    m.location = ((p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2)
    return m


def kisi_persegi(w, h, cx, z0, y, nx, nz, material='kayu_jati', lebar=0.018, t=0.022):
    out = [balok((lebar, t, h + 0.006), (cx - w / 2 + w * i / nx, y, z0 - 0.003), material, grain=2) for i in range(1, nx)]
    return out + [balok((w + 0.006, t - 0.003, lebar), (cx, y, z0 + h * i / nz - lebar / 2), material, grain=0) for i in range(1, nz)]


def kasa(w, h, cx, z0, y, langkah=0.025, material='plastik_hitam', r=0.0009):
    """Kawat kasa: batang segitiga tipis dua arah dalam satu mesh."""
    v, f = [], []

    def kawat(a, b, u):
        o = len(v)
        for p in (a, b):
            for k in range(3):
                q = 2 * math.pi * k / 3
                v.append((p[0] + u[0] * r * math.cos(q), y + r * math.sin(q), p[1] + u[1] * r * math.cos(q)))
        f.extend((o + k, o + (k + 1) % 3, o + 3 + (k + 1) % 3, o + 3 + k) for k in range(3))
    nx, nz = round(w / langkah), round(h / langkah)
    for i in range(1, nx):
        x = cx - w / 2 + w * i / nx
        kawat((x, z0), (x, z0 + h), (1, 0))
    for i in range(1, nz):
        z = z0 + h * i / nz
        kawat((cx - w / 2, z), (cx + w / 2, z), (0, 1))
    return mesh(v, f, ZERO, material)


# ---------------------------------------------------------------- ukiran timbul. o = titik pada muka, s = arah normal; bidang 'xz' (dinding) atau 'xy' (plafon)

def _basis(s, bidang):
    return (Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, s, 0))) if bidang == 'xz' else (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, s)))


def kelopak(o, sudut, L, W, H=0.008, s=-1, bidang='xz', material='kayu_jati', lengkung=0.0):
    """Kelopak/daun timbul berpunggung, pangkal di o, menuju `sudut` derajat. lengkung = simpangan samping ujung (fraksi L)."""
    ex, ez, en = _basis(s, bidang)
    a = math.radians(sudut)
    u, w = ex * math.cos(a) + ez * math.sin(a), -ex * math.sin(a) + ez * math.cos(a)
    o = Vector(o) - en * 0.0015
    st = ((0.0, 0.0, 0.25), (0.22, 0.72, 0.8), (0.5, 1.0, 1.0), (0.78, 0.62, 0.7), (1.0, 0.0, 0.1))
    v = []
    for t, b, k in st:
        c = o + u * (L * t) + w * (lengkung * L * t * t)
        v += [c + w * (W / 2 * b), c + en * (H * k + 0.0015), c - w * (W / 2 * b)]
    f = []
    for i in range(4):
        p, q = 3 * i, 3 * i + 3
        f += [(p, p + 1, q + 1, q), (p + 1, p + 2, q + 2, q + 1), (p, q, q + 2, p + 2)]
    bm_v = [tuple(x) for x in v]
    f = [tuple(dict.fromkeys(_satu(bm_v, i) for i in g)) for g in f]
    f = [g for g in f if len(g) > 2]
    pakai = sorted({i for g in f for i in g})
    peta = {i: k for k, i in enumerate(pakai)}
    return mesh([bm_v[i] for i in pakai], [tuple(peta[i] for i in g) for g in f], ZERO, material, smooth=50)


def _satu(v, i):
    """Indeks titik kembar pertama (ujung kelopak menyatu)."""
    return next(j for j in range(len(v)) if math.dist(v[j], v[i]) < 1e-7)


def bunga(o, r, n=8, s=-1, H=0.010, bidang='xz', material='kayu_jati', a0=0.0, lebar=0.9, inti=True):
    """Bunga padma: n kelopak dan putik setengah bola."""
    out = [kelopak(o, a0 + 360 * i / n, r, r * math.tan(math.pi / n) * 1.5 * lebar, H, s, bidang, material) for i in range(n)]
    if inti:
        en = _basis(s, bidang)[2]
        m = lathe([(r * 0.27, 0), (r * 0.25, H * 0.7), (r * 0.14, H * 1.25), (0, H * 1.4)], tuple(o), material, seg=10, rot=(-90 * s, 0, 0) if bidang == 'xz' else ((180, 0, 0) if en.z < 0 else ZERO))
        out.append(m)
    return out


def ikal(o, r, a0, arah=1, putaran=1.35, tebal=0.006, s=-1, bidang='xz', material='kayu_jati', n=22, seg=5):
    """Sulur ikal: spiral mengecil berpusat di o, ujung luar pada sudut a0."""
    ex, ez, en = _basis(s, bidang)
    pts = []
    for i in range(n + 1):
        t = i / n
        a, q = math.radians(a0 + arah * 360 * putaran * t), r * (1 - 0.82 * t)
        pts.append(Vector(o) + ex * (q * math.cos(a)) + ez * (q * math.sin(a)))
    return tube(pts, tebal, material, seg=seg, radii=[tebal * (0.75 + 0.5 * min(1, 2 * i / n)) for i in range(n + 1)])


def sulur(cx, z, y, s, w, h, material='kayu_jati', H=0.010, halus=22):
    """Rangkaian sulur simetris mengisi panel w x h: tangkai, empat ikal, daun, dan bunga di tengah."""
    out, t = [], min(w, h) * 0.028
    out.append(tube([(cx, y, z - h * 0.46), (cx, y, z + h * 0.46)], t, material, seg=6))
    for sx in (-1, 1):
        for sz in (-1, 1):
            r = min(w * 0.19, h * 0.13)
            c = (cx + sx * w * 0.25, y, z + sz * h * 0.24)
            out.append(ikal(c, r, 180 if sx > 0 else 0, sx * sz, 1.4, t * 1.05, s, material=material, n=halus, seg=5 if halus > 16 else 4))
            out += [kelopak((cx, y, z + sz * h * 0.24), 90 - sx * (90 - sz * q), L, L * 0.36, H, s, material=material, lengkung=0.15 * sx) for q, L in ((62, h * 0.21), (-48, h * 0.15), (25, h * 0.13))]
            out.append(kelopak((c[0], y, c[2] + sz * r * 0.9), 90 * sz - sx * sz * 25, h * 0.17, h * 0.065, H, s, material=material))
            out.append(kelopak((c[0] + sx * r * 0.7, y, c[2] - sz * r * 0.7), -45 * sz if sx > 0 else 180 + 45 * sz, h * 0.12, h * 0.05, H, s, material=material))
    for sz in (-1, 1):
        out.append(kelopak((cx, y, z + sz * h * 0.33), 90 * sz, h * 0.14, h * 0.06, H, s, material=material))
    return out + bunga((cx, y, z), min(w * 0.24, h * 0.13), 8, s, H * 1.3, material=material)


def alaskan():
    """Geser seluruh benda sehingga titik terendahnya tepat di z = 0."""
    bpy.context.view_layer.update()
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    shift(obs, (0, 0, -min((o.matrix_world @ v.co).z for o in obs for v in o.data.vertices)))


# ---------------------------------------------------------------- perakit kusen dan daun

def kusen_polos(w, h, f=0.05, material='kayu_jati', sisi='LRTB', hias=True):
    """Kusen tanpa takik, profil sama di kedua muka."""
    a = [(f - 0.013, D), (f - 0.011, D - 0.005), (f, D - 0.013)] if hias else [(f - 0.003, D), (f, D - 0.003)]
    return bingkai(w, h, [(0, -D)] + [(d, -q) for d, q in a] + list(reversed(a)) + [(0, D)], material=material, sisi=sisi)


def pasang_daun(k, isi, ganda=False, tiang=0.09, bawah=0.12, atas=0.10, tengah=(), material='kayu_jati', engsel_z=(0.2, 0.5, 0.85), logam='kuningan', alat=None,
                sudut=95, z0=None, z1=None, nama='daun', lis=True, tinggi_engsel=0.09):
    """Daun ayun tunggal/ganda pada kusen(). isi(lub, sx) -> parts pengisi; alat(sx, tepi, z0, z1) -> perangkat keras.
    tengah = palang tambahan [(z, tinggi)]; engsel_z = fraksi tinggi daun."""
    for sx in ((1, -1) if ganda else (1,)):
        px, tepi = -sx * k.lx, (-sx * 0.002 if ganda else k.lx - CELAH)
        x0, x1 = sorted((px + sx * CELAH, tepi))
        a = z0 if z0 is not None else k.dasar + (0 if k.dasar == 0.018 else CELAH)
        b = z1 if z1 is not None else k.atas - CELAH
        p, lub = rangka_daun(x0, x1, a, b, k.yd, k.t, tiang, [(a, bawah), *tengah, (b - atas, atas)], material)
        p += isi(lub, sx) or []
        if ganda and lis and sx > 0:
            p.append(balok((0.030, 0.008, b - a - 0.004), (-0.004, k.muka + k.buka * 0.0045, a + 0.002), material, bevel=0.002, grain=2))
        if alat:
            p += alat(sx, tepi, a, b)
        p += engsel(px, k, [a + (b - a) * q - tinggi_engsel / 2 for q in engsel_z], sx, logam, tinggi_engsel)
        daun_ayun(nama if not ganda else f"{nama}_{'kiri' if sx > 0 else 'kanan'}", p, px, k, sx, sudut)


def isi_kaca(k, material='kayu_jati', kaca='kaca_bening', nx=1, nz=1, lebar=0.018):
    """Pengisi kaca berlis dengan kisi nx x nz untuk setiap bukaan."""
    def f(lub, sx):
        p = []
        for cx, z, w, h in lub:
            p += lis_panel(w, h, cx, z, k.yd, k.t, material, 0.011, 0.003) + [lembar_kaca(w, h, cx, z, k.yd, kaca)]
            if nx * nz > 1:
                p += kisi_persegi(w, h, cx, z, k.yd, nx, max(1, round(nz * h / max(q[3] for q in lub))), material, lebar)
        return p
    return f


def tiang_jungkit(k, x, m=0.06, material='kayu_jati'):
    """Tiang tengah bertakik untuk jendela jungkit/kasemen yang membuka ke luar."""
    henti, mt = -(D - k.t - CELAH), m / 2 - TAKIK
    return prism([(-mt, -D), (mt, -D), (mt, henti), (m / 2, henti), (m / 2, D - 0.006), (m / 2 - 0.006, D), (-m / 2 + 0.006, D), (-m / 2, D - 0.006), (-m / 2, henti), (-mt, henti)],
                 k.h - 2 * k.f + 0.03, (x, 0, k.f - 0.015), material, plane='xy', bevel=0, grain=2)


def daun_jungkit(nama, k, x0, x1, isi, tiang=0.05, material='kayu_jati', logam='kuningan', sudut=42, alat=True):
    z0, z1, cx = k.dasar + CELAH, k.atas - CELAH, (x0 + x1) / 2
    p, lub = rangka_daun(x0, x1, z0, z1, k.yd, k.t, tiang, [(z0, tiang + 0.008), (z1 - tiang, tiang)], material)
    p += isi(lub, 1)
    if alat:
        p += rambuncis(cx - 0.02, k.muka + k.t, z0 + 0.034, 1, logam)
    p += engsel_atas(k, k.atas, (x0 + 0.08, x1 - 0.08), logam)
    moving(nama, p, (cx, k.py, k.atas), axis=(1, 0, 0), range=(0, -sudut))
