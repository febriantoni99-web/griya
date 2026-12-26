"""Pack bedroom: katalog ranjang dan kelambu."""
from mathutils.bvhtree import BVHTree
from bedroom_lib import *
from bedroom import bedding

SLEEP = ['sleep', 'nap', 'relax']


def spiral(c, r0, r1, a0, sweep, n=14, y=None):
    """Titik spiral pada bidang XZ (gulungan besi). c = (x, y, z); sudut derajat."""
    out = []
    for i in range(n + 1):
        t = i / n
        a, r = math.radians(a0 + sweep * t), r0 + (r1 - r0) * t
        out.append((c[0] + r * math.cos(a), c[1], c[2] + r * math.sin(a)))
    return out


def lie_pair(x, y, z, ax):
    for s, k in ((-1, 'kiri'), (1, 'kanan')):
        interact(f'tidur_{k}', SLEEP, (s * x, y, z), 0, 'lie', approach=(s * ax, y))


@asset('ranjang_king_modern', 'Ranjang King Berlapis Kain', 'ranjang', price=9750000, styles=['minimalis', 'scandinavian'], tags=['tidur', 'king'], preview=True,
       effects=dict(energi=64, kenyamanan=32, comfort=10, beauty=8), clearance=dict(front=0.6, left=0.6, right=0.6))
def ranjang_king_modern():
    K, yh = 'kain_abu', 1.06
    box((1.60, 1.80, 0.12), (0, 0, 0), 'baja_hitam', bevel=0.004, seg=1)       # alas mundur: kesan melayang
    box((1.92, 2.09, 0.19), (0, -0.01, 0.12), K, bevel=0.03, seg=3)
    box((1.90, 2.07, 0.006), (0, -0.01, 0.116), 'kayu_walnut', bevel=0)
    # kepala ranjang: panel lebar, kanal empuk tegak
    box((2.06, 0.05, 1.06), (0, yh + 0.035, 0.04), 'kayu_walnut', bevel=0.005, seg=1)
    n = 9
    for i in range(n):
        w = 1.98 / n
        pad(w + 0.002, 0.74, 0.075, 0.035, 0.030, 0.012, (-0.99 + w * (i + 0.5), yh + 0.014, 0.70), K, rot=(90, 0, 0), seg=3)
    box((2.06, 0.095, 0.018), (0, yh + 0.012, 1.095), 'kayu_walnut', bevel=0.004, seg=1)
    box((1.8, 2.0, 0.21), (0, 0, 0.29), 'kain_putih', bevel=0.045, seg=2)
    bedding(1.8, -1.0, 1.0, 0.495, 0.962, -1.058, blanket='kain_krem', lining='kain_putih', runner='kain_terakota', blanket_y=0.42, drop=0.26, seed=12)
    for s in (-1, 1):
        pillow(0.74, 0.50, 0.16, (s * 0.46, 0.925, 0.525), 'kain_abu', rot=(66, 0, s * 2), seed=s * 2.2, n=8)
        pillow(0.70, 0.46, 0.15, (s * 0.46, 0.665, 0.515), rot=(14, 0, s * -3), seed=s * 5.1, dent=0.1, n=8)
    pillow(0.52, 0.32, 0.13, (0.02, 0.50, 0.530), 'kain_terakota', rot=(38, 0, 4), seed=8, n=8)
    lie_pair(0.46, 0.05, 0.535, 1.27)
    snap('kepala', 'wall-back', (0, yh + 0.06, 0))


@asset('ranjang_susun', 'Ranjang Susun Oak', 'ranjang', price=4900000, styles=['scandinavian', 'minimalis'], tags=['tidur', 'anak', 'susun'],
       effects=dict(energi=52, kenyamanan=16, comfort=6, beauty=5), clearance=dict(front=0.4, right=0.6))
def ranjang_susun():
    O, hx, hy = 'kayu_oak', 0.485, 0.99
    for s in (-1, 1):
        for t in (-1, 1):
            box((0.062, 0.062, 1.80), (s * hx, t * hy, 0), O, bevel=0.010, seg=2)
    for lv, z in enumerate((0.24, 1.22)):
        for s in (-1, 1):
            box((0.026, 2 * hy - 0.05, 0.13), (s * hx, 0, z), O, bevel=0.005, seg=1)
            box((2 * hx - 0.05, 0.026, 0.13), (0, s * hy, z), O, bevel=0.005, seg=1)
            for t in (-1, 1):
                cyl(0.009, 0.004, (s * (hx + 0.032), t * hy, z + 0.065), 'stainless', seg=10, axis='x', bevel=0.001)
        box((0.93, 1.93, 0.014), (0, 0, z + 0.052), 'kayu_pinus', bevel=0)
        box((0.92, 1.92, 0.14), (0, 0, z + 0.066), 'kain_putih', bevel=0.035, seg=2)
        zt = z + 0.206
        kw = dict(r=0.035, amp=0.004, wave=0.3, foot=False, step=0.10, nd=2, hem=0.008, wrinkle=0.010, flare=0)
        drape(0.462, -0.955, 0.38, zt + 0.014, 0.10, ('kain_hijau', 'kain_biru')[lv], seed=3 + lv, **kw)
        drape(0.466, 0.16, 0.41, zt + 0.026, 0.09, 'kain_putih', seed=3 + lv, **kw)
        pillow(0.58, 0.38, 0.12, (0, 0.70, zt + 0.004), ('kain_putih', 'kain_krem')[lv], rot=(4, 0, 4 - 7 * lv), seed=lv * 4 + 1, dent=0.12, n=8)
        # papan kepala dan kaki: bilah tegak
        for t in (-1, 1):
            zz = z + 0.13
            hh = 0.36
            box((2 * hx - 0.05, 0.024, 0.055), (0, t * hy, zz + hh), O, bevel=0.007, seg=2)
            for i in range(6):
                box((0.05, 0.014, hh + 0.01), (-0.35 + 0.14 * i, t * hy, zz - 0.004), O, bevel=0.003, seg=1)
    # pagar pengaman atas; kanan terputus untuk tangga
    for zr in (1.48, 1.62):
        box((0.022, 2 * hy - 0.05, 0.06), (-hx, 0, zr), O, bevel=0.007, seg=2)
        box((0.022, 1.40, 0.06), (hx, 0.255, zr), O, bevel=0.007, seg=2)
    box((0.026, 0.05, 0.50), (hx, -0.42, 1.22), O, bevel=0.005, seg=1)
    # tangga miring di sisi kanan
    y0, y1, foot = -0.90, -0.52, 0.17
    for y in (y0, y1):
        L = math.hypot(foot, 1.50)
        box((0.030, 0.055, L), (hx + 0.055 + foot - 0.02, y, 0), O, bevel=0.006, rot=(0, -math.degrees(math.atan2(foot, 1.5)), 0), seg=2, grain=2)
    for i in range(5):
        z = 0.24 + 0.265 * i
        box((0.075, y1 - y0 - 0.02, 0.022), (hx + 0.035 + foot * (1 - z / 1.5), (y0 + y1) / 2, z), O, bevel=0.005, seg=1)
    collider((1.04, 2.06, 1.80))
    collider((0.22, 0.44, 1.5), (hx + 0.13, (y0 + y1) / 2, 0))
    interact('tidur_bawah', SLEEP, (0.0, 0.05, 0.475), 0, 'lie', approach=(0.82, 0.20))
    interact('tidur_atas', SLEEP, (0.0, 0.05, 1.455), 0, 'lie', approach=(1.02, -0.71))
    snap('kepala', 'wall-back', (0, hy + 0.031, 0))


@asset('ranjang_besi_klasik', 'Ranjang Besi Tempa Klasik', 'ranjang', price=4350000, styles=['klasik', 'industrial'], tags=['tidur', 'besi', 'queen'],
       effects=dict(energi=56, kenyamanan=20, comfort=7, beauty=8), clearance=dict(front=0.6, left=0.6, right=0.6))
def ranjang_besi_klasik():
    S, hw = 'baja_hitam', 0.815
    for y, h, top, zb in ((1.03, 1.16, 0.27, 0.52), (-1.03, 0.62, 0.17, 0.26)):
        for s in (-1, 1):
            cyl(0.020, h, (s * hw, y, 0.0), S, seg=12, bevel=0.003)
            lathe([(0.020, 0), (0.027, 0.004), (0.020, 0.012), (0.014, 0.02), (0.030, 0.045), (0.032, 0.060), (0.022, 0.082), (0, 0.090)], (s * hw, y, h), 'kuningan', seg=12, smooth=60)
            for z in (0.16, h - 0.10):
                lathe([(0.019, -0.012), (0.026, -0.006), (0.026, 0.006), (0.019, 0.012)], (s * hw, y, z), S, seg=12)
        arch = [(-hw + 2 * hw * i / 18, y, h - 0.06 + top * math.sin(math.pi * i / 18)) for i in range(19)]
        tube(arch, 0.014, S, seg=8)
        for z in (zb, h - 0.06):
            tube([(-hw, y, z), (hw, y, z)], 0.011, S, seg=8)
        xs = [-0.62, -0.43, -0.24, 0.24, 0.43, 0.62]
        for x in xs:
            tube([(x, y, zb), (x, y, h - 0.06 + top * math.sin(math.pi * (x + hw) / (2 * hw)))], 0.0065, S, seg=6)
            lathe([(0.0065, -0.02), (0.014, 0), (0.0065, 0.02)], (x, y, (zb + h - 0.06) / 2), 'kuningan', seg=10)
        # gulungan simetris di tengah
        zc = (zb + h - 0.06) / 2
        k = (h - 0.06 - zb) / 0.58
        for s in (-1, 1):
            for v in (-1, 1):
                c = (s * 0.105, y, zc + v * 0.135 * k)
                pts = spiral(c, 0.088 * min(1, k + 0.25), 0.014, 90 if v > 0 else -90, -s * v * 560, 18)
                tube(pts, 0.006, S, seg=5)
        tube([(0.0, y, zb), (0.0, y, h - 0.06 + top)], 0.0065, S, seg=6)
        for s in (-1, 1):                # gulungan kecil di bawah lengkung
            tube(spiral((s * 0.12, y, h - 0.06 + top * 0.45), 0.082 * (top / 0.27), 0.012, 90, s * 520, 16), 0.0055, S, seg=5)
        lathe([(0.030, 0), (0.030, 0.006), (0.016, 0.014), (0, 0.016)], (0, y - 0.008, zc), 'kuningan', seg=14, rot=(90, 0, 0))
    for s in (-1, 1):
        box((0.030, 2.02, 0.05), (s * 0.80, 0, 0.24), S, bevel=0.003, seg=1)
    box((1.58, 2.0, 0.016), (0, 0, 0.272), 'kayu_pinus', bevel=0)
    box((1.55, 1.98, 0.21), (0, 0, 0.288), 'kain_krem', bevel=0.045, seg=2)
    bedding(1.55, -0.99, 0.99, 0.498, 0.818, 0, blanket='kain_batik', lining='kain_krem', foot=False, blanket_y=0.40, drop=0.30, seed=21)
    for s in (-1, 1):
        pillow(0.64, 0.42, 0.15, (s * 0.40, 0.745, 0.512), rot=(8, 0, s * 4), seed=s * 6.3, dent=0.1, n=8)
    bolster(0.90, 0.09, (0.02, 0.52, 0.532), 'kain_krem', rz=90, seed=4, band='kain_batik')
    lie_pair(0.40, 0.05, 0.535, 1.16)
    snap('kepala', 'wall-back', (0, 1.05, 0))


@asset('ranjang_rotan', 'Ranjang Rotan Kipas', 'ranjang', price=5600000, styles=['tropis', 'scandinavian'], tags=['tidur', 'rotan', 'queen'], preview=True,
       effects=dict(energi=57, kenyamanan=23, comfort=8, beauty=9), clearance=dict(front=0.6, left=0.6, right=0.6))
def ranjang_rotan():
    R, y, zc = 'rotan', 1.035, 0.52
    hoop = lambda r, n, z0=0.0: [(r * math.cos(math.radians(a)), y, zc + z0 + r * 0.92 * math.sin(math.radians(a))) for a in [180 * i / n for i in range(n + 1)]]
    # kipas: tiga busur dan jeruji
    for r, t in ((0.84, 0.020), (0.80, 0.010), (0.50, 0.011), (0.24, 0.012)):
        pts = hoop(r, 28)
        if r > 0.83:
            pts = [(r, y, 0.0), (r, y, 0.25)] + pts + [(-r, y, 0.25), (-r, y, 0.0)]
        tube(pts, t, R, seg=8)
    for i in range(1, 24):
        a = math.radians(180 * i / 24)
        c, s = math.cos(a), math.sin(a)
        tube([(0.24 * c, y, zc + 0.24 * 0.92 * s), (0.80 * c, y, zc + 0.80 * 0.92 * s)], 0.0055, R, seg=5)
    for i in range(16):                  # lengkung sulur di antara busur luar
        a0, a1 = math.pi * i / 16, math.pi * (i + 1) / 16
        am = (a0 + a1) / 2
        p = [(r * math.cos(a), y - 0.006, zc + r * 0.92 * math.sin(a)) for r, a in ((0.51, a0), (0.66, a0 + 0.02), (0.77, am), (0.66, a1 - 0.02), (0.51, a1))]
        tube(smooth_path(p, 2), 0.0050, R, seg=5)
    prism([(p[0], p[2]) for p in hoop(0.235, 16)], 0.012, (0, y, 0), R, bevel=0)
    tube([(-0.84, y, zc), (0.84, y, zc)], 0.015, R, seg=8)
    prism([(-0.83, 0.25), (0.83, 0.25), (0.83, zc), (-0.83, zc)], 0.012, (0, y, 0), R, bevel=0)
    # rangka bawah berbalut anyaman
    for s in (-1, 1):
        box((0.030, 2.03, 0.15), (s * 0.812, 0, 0.17), R, bevel=0.010, seg=2)
        for z in (0.165, 0.325):
            tube([(s * 0.815, -1.02, z), (s * 0.815, 1.02, z)], 0.013, 'bambu', seg=8)
        cyl(0.030, 0.36, (s * 0.80, -1.01, 0), 'bambu', seg=14, bevel=0.005)
        for z in (0.10, 0.17, 0.33):
            tube([(s * 0.80 + 0.032 * math.cos(q), -1.01 + 0.032 * math.sin(q), z) for q in [2 * math.pi * i / 12 for i in range(12)]], 0.006, R, seg=5, closed=True)
    box((1.58, 0.030, 0.15), (0, -1.015, 0.17), R, bevel=0.010, seg=2)
    for z in (0.165, 0.325):
        tube([(-0.80, -1.02, z), (0.80, -1.02, z)], 0.013, 'bambu', seg=8)
    box((1.59, 2.0, 0.02), (0, 0, 0.262), 'kayu_pinus', bevel=0)
    box((1.58, 1.99, 0.21), (0, 0, 0.283), 'kain_putih', bevel=0.045, seg=2)
    bedding(1.58, -0.995, 0.995, 0.494, 0.832, -1.036, blanket='kain_terakota', lining='kain_krem', blanket_y=0.10, drop=0.27, seed=31)
    for s in (-1, 1):
        pillow(0.66, 0.46, 0.15, (s * 0.40, 0.72, 0.507), 'kain_krem', rot=(10, 0, s * -4), seed=s * 3.7, dent=0.1, n=8)
    pillow(0.46, 0.46, 0.15, (-0.05, 0.56, 0.60), 'kain_hijau', rot=(50, 0, 8), seed=9, n=8)
    lie_pair(0.42, 0.05, 0.535, 1.18)
    snap('kepala', 'wall-back', (0, y + 0.02, 0))


@asset('dipan_laci', 'Dipan Sofa Berlaci', 'ranjang', price=3950000, styles=['scandinavian', 'klasik'], tags=['tidur', 'duduk', 'simpan'],
       effects=dict(energi=50, kenyamanan=18, comfort=7, beauty=6), clearance=dict(front=0.7))
def dipan_laci():
    W, w, d = 'kayu_putih', 2.08, 0.98
    yf, yb = -d / 2, d / 2
    # badan dan sandaran tiga sisi
    box((w - 0.05, d - 0.02, 0.02), (0, 0, 0.305), W, bevel=0.001, seg=1)
    box((w - 0.05, 0.016, 0.27), (0, yb - 0.012, 0.05), W, bevel=0)
    for x in (-w / 2 + 0.016, w / 2 - 0.016):
        box((0.032, d, 0.80), (x, 0, 0.0), W, bevel=0.006)
        box((0.050, d + 0.02, 0.028), (x, 0, 0.80), W, bevel=0.009, seg=2)
        for k in range(5):               # alur papan
            box((0.004, 0.004, 0.44), (x - math.copysign(0.016, x), -0.32 + 0.16 * k, 0.345), 'kayu_oak', bevel=0)
    box((w - 0.06, 0.028, 0.56), (0, yb - 0.018, 0.32), W, bevel=0.003, seg=1)
    n = 24
    crest = [(-w / 2 + 0.03 + (w - 0.06) * i / n, 0.86 + 0.09 * math.sin(math.pi * i / n) ** 1.5) for i in range(n + 1)]
    prism([(-w / 2 + 0.03, 0.80), (w / 2 - 0.03, 0.80)] + crest[::-1], 0.034, (0, yb - 0.018, 0), W, bevel=0.006)
    box((w - 0.06, 0.02, 0.035), (0, yf + 0.012, 0.292), W, bevel=0.003, seg=1)
    box((w - 0.06, 0.02, 0.05), (0, yf + 0.030, 0.0), W, bevel=0.002, seg=1)
    for x in (-0.337, 0.337):
        box((0.020, d - 0.06, 0.25), (x, 0, 0.05), W, bevel=0.001, seg=1)
    fills = [folded(0.42, 0.40, 2, (-0.675, -0.12, 0.085), ['kain_putih', 'kain_krem'], 0.06, seed=1),
             [cushion((0.50, 0.36, 0.13), (0, -0.12, 0.082), 'kain_hijau', puff=0.4, seg=5, edge=0.03)],
             folded(0.40, 0.38, 3, (0.675, -0.12, 0.085), ['kain_biru', 'kain_krem', 'kain_biru'], 0.045, seed=4)]
    for i in range(3):
        drawer(f'laci_{i + 1}', 0.652, 0.225, 0.72, (-0.675 + 0.675 * i, yf + 0.002, 0.058), W, travel=0.48, handle='', extra=fills[i] + pull((-0.675 + 0.675 * i, yf + 0.002, 0.185), 0.15, 'x', 'kuningan'))
    # kasur, sprei, bantal
    box((w - 0.075, d - 0.06, 0.15), (0, -0.012, 0.325), 'kain_krem', bevel=0.035, seg=3)
    for y in (yf + 0.022,):
        tube([(-w / 2 + 0.06, y, 0.455), (w / 2 - 0.06, y, 0.455)], 0.005, 'kain_putih', seg=5)
    ob = drape(0.44, -0.42, 0.42, 0.489, 0.14, 'kain_biru', r=0.035, amp=0.012, wave=0.16, foot=True, step=0.07, nd=3, hem=0.008, wrinkle=0.012, seed=5)
    ob.scale = (0.62, 1.0, 1.0)
    ob.location = (0.52, -0.055, 0)
    for k, (x, m, s) in enumerate(((-0.62, 'kain_putih', 0.50), (-0.12, 'kain_krem', 0.50), (0.38, 'kain_putih', 0.50))):
        pillow(s, 0.44, 0.17, (x, yb - 0.150, 0.675), m, rot=(72, 0, (-3, 2, 4)[k]), seed=k * 3 + 1, n=8)
    for s in (-1, 1):
        bolster(0.72, 0.085, (s * (w / 2 - 0.125), -0.03, 0.473), 'kain_biru' if s < 0 else 'kain_putih', rz=0, seed=s, band='kain_krem')
    collider((w, d, 0.48))
    collider((w, 0.06, 0.9), (0, yb - 0.02, 0))
    interact('tidur', SLEEP, (0.0, -0.08, 0.495), 90, 'lie', approach=(0, -0.80))
    for s, k in ((-1, 'kiri'), (1, 'kanan')):
        interact(f'duduk_{k}', ['sit', 'read', 'watch_tv'], (s * 0.42, -0.24, 0.48), 0, 'sit', approach=(s * 0.42, -0.80))
    snap('belakang', 'wall-back', (0, yb, 0))


@asset('kasur_lantai', 'Kasur Kapuk Lantai & Tikar', 'ranjang', price=650000, styles=['kampung', 'tropis'], tags=['tidur', 'lesehan', 'kapuk'],
       tri_budget=8000, effects=dict(energi=42, kenyamanan=12, comfort=3, beauty=3), clearance=dict(front=0.4))
def kasur_lantai():
    # tikar pandan dengan tepi kain
    box((1.36, 2.16, 0.006), (0, 0, 0), 'rotan', bevel=0.002, seg=1)
    for s in (-1, 1):
        box((0.035, 2.17, 0.009), (s * 0.675, 0, 0), 'kain_terakota', bevel=0.003, seg=1)
    # kasur kapuk: empat ruas jahitan menggembung
    n, ruas = 4, []
    for i in range(n):
        L = 1.94 / n
        ruas.append(pad(0.94, L + 0.012, 0.135, 0.045, 0.05, 0.022, (0, -0.97 + L * (i + 0.5), 0.006), 'kain_krem', seg=3))
    for s in (-1, 1):                    # lis jahitan samping
        tube([(s * 0.468, -0.95, 0.075), (s * 0.468, 0.95, 0.075)], 0.006, 'kain_biru', seg=6)
    bpy.context.view_layer.update()
    trees = [BVHTree.FromPolygons([o.matrix_world @ v.co for v in o.data.vertices], [tuple(q.vertices) for q in o.data.polygons]) for o in ruas]
    def ztop(x, y):
        return max([h[0].z for h in (b.ray_cast(Vector((x, y, 1)), Vector((0, 0, -1))) for b in trees) if h[0]] or [0.05])
    for k in range(6):                   # garis lurik mengikuti permukaan
        x = -0.375 + 0.15 * k
        vs = []
        for j in range(61):
            y = -0.945 + 1.89 * j / 60
            vs += [(x + e, y, ztop(x + e, y) + 0.0022) for e in (-0.011, 0.011)]
        raw(vs, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(60)], 'kain_biru', 80)
    pillow(0.60, 0.40, 0.13, (0, 0.72, 0.128), 'kain_krem', rot=(3, 0, -4), seed=2, dent=0.12)
    bolster(0.86, 0.088, (0.335, 0.03, 0.136), 'kain_krem', rz=4, seed=6, band='kain_biru')
    # sarung batik terlipat longgar di kaki
    for k in range(3):
        box((0.52 - 0.03 * k, 0.30 - 0.015 * k, 0.020), (-0.12 + 0.012 * k, -0.72, 0.140 + 0.018 * k), 'kain_batik', bevel=0.009, rot=(0, 0, 8 + 3 * k))
    collider((0.96, 1.96, 0.14))
    interact('tidur', SLEEP, (-0.06, 0.03, 0.15), 0, 'lie', approach=(-0.80, 0))


@asset('boks_bayi', 'Boks Bayi Jeruji & Mainan Gantung', 'ranjang_bayi', price=2850000, styles=['scandinavian', 'minimalis'], tags=['bayi', 'anak', 'tidur'],
       effects=dict(comfort=4, beauty=6), clearance=dict(front=0.5))
def boks_bayi():
    W, O, L, d = 'kayu_putih', 'kayu_oak', 1.26, 0.68
    hx, hy = L / 2 - 0.022, d / 2 - 0.022
    for s in (-1, 1):
        for t in (-1, 1):
            box((0.044, 0.044, 0.94), (s * hx, t * hy, 0.055), W, bevel=0.008)
            sphere(0.024, (s * hx, t * hy, 1.005), O, seg=12)
            cyl(0.006, 0.02, (s * hx, t * hy, 0.04), 'stainless', seg=8, bevel=0)
            cyl(0.024, 0.018, (s * hx, t * hy, 0.024), 'plastik_hitam', seg=14, axis='x', bevel=0.004)
    for y, zt in ((-hy, 0.80), (hy, 0.90)):
        box((L - 0.08, 0.030, 0.045), (0, y, zt), O, bevel=0.010, seg=3)
        box((L - 0.08, 0.026, 0.045), (0, y, 0.24), W, bevel=0.005)
        for i in range(17):
            cyl(0.0085, zt - 0.275, (-L / 2 + 0.115 + (L - 0.23) * i / 16, y, 0.28), W, seg=8, bevel=0)
    for s in (-1, 1):                    # ujung: panel lengkung berlubang bulan
        pts = [(-hy + 0.02, 0.24), (hy - 0.02, 0.24)] + [(math.cos(math.radians(a)) * (hy - 0.02), 0.88 + 0.075 * math.sin(math.radians(a))) for a in range(0, 181, 15)]
        ob = prism(pts, 0.020, (s * hx, 0, 0), W, plane='yz', bevel=0.004)
        cut(ob, cyl(0.075, 0.1, (s * hx, 0, 0.74), W, seg=24, axis='x', bevel=0))
        lathe([(0.075, -0.012), (0.083, -0.008), (0.083, 0.008), (0.075, 0.012)], (s * hx, 0, 0.74), O, seg=24, rot=(0, 90, 0))
    box((L - 0.07, d - 0.07, 0.016), (0, 0, 0.36), W, bevel=0)
    box((L - 0.085, d - 0.085, 0.10), (0, 0, 0.376), 'kain_putih', bevel=0.03, seg=3)
    ob = drape(0.285, -0.40, 0.14, 0.486, 0.05, 'kain_hijau', r=0.02, amp=0.003, wave=0.2, foot=False, step=0.08, nd=1, hem=0.006, wrinkle=0.010, flare=0, seed=8)
    ob.rotation_euler = (0, 0, math.radians(90))
    ob.location = (0.13, 0, 0)
    pillow(0.24, 0.34, 0.06, (-0.42, 0, 0.476), 'kain_krem', seed=3, n=8)
    for s in (-1, 1):
        bolster(0.34, 0.045, (-0.12, s * 0.20, 0.490), 'kain_krem', rz=90, seed=s, band='kain_hijau')
    # mainan gantung
    ax = -L / 2 + 0.022
    tube(smooth_path([(ax, 0, 0.93), (ax, 0, 1.18), (ax + 0.05, 0, 1.33), (ax + 0.20, 0, 1.38), (ax + 0.32, 0, 1.36)], 4), 0.009, O, seg=8)
    cx, cz = ax + 0.32, 1.33
    cyl(0.004, 0.05, (cx, 0, cz - 0.02), O, seg=6, bevel=0)
    tube([(cx + 0.13 * math.cos(q), 0.13 * math.sin(q), cz - 0.02) for q in [2 * math.pi * i / 20 for i in range(20)]], 0.006, O, seg=6, closed=True)
    for a in (0, 90):
        q = math.radians(a)
        tube([(cx - 0.13 * math.cos(q), -0.13 * math.sin(q), cz - 0.02), (cx + 0.13 * math.cos(q), 0.13 * math.sin(q), cz - 0.02)], 0.004, O, seg=5)
    for i, m in enumerate(('bunga_kuning', 'plastik_biru', 'bunga_merah', 'plastik_hijau')):
        q = math.radians(90 * i)
        x, y, dz = cx + 0.13 * math.cos(q), 0.13 * math.sin(q), 0.10 + 0.03 * (i % 2)
        tube([(x, y, cz - 0.02), (x, y, cz - 0.02 - dz)], 0.0015, 'kain_putih', seg=4)
        if i % 2:
            sphere(0.026, (x, y, cz - 0.04 - dz), m, (1.25, 1, 0.8), seg=12)
            sphere(0.015, (x + 0.026, y, cz - 0.026 - dz), m, seg=8)
        else:
            star = [((0.034 if k % 2 == 0 else 0.015) * math.sin(math.pi * k / 5), (0.034 if k % 2 == 0 else 0.015) * math.cos(math.pi * k / 5)) for k in range(10)]
            prism(star, 0.012, (x, y, cz - 0.045 - dz), m, bevel=0.003)
    collider((L, d, 1.0))
    snap('belakang', 'wall-back', (0, d / 2, 0))


def tied_curtain(x, y, ztop, w, d, tie, material='kain_putih', seed=0.0, n=20, folds=5, lean=(0, 0)):
    """Kelambu yang diikat pada tiang: lebar di atas, menyempit di ikatan, mengembang ke lantai."""
    secs = []
    for z, s in ((ztop, 1.0), (ztop - 0.10, 0.94), (ztop - 0.32, 0.72), (tie + 0.22, 0.40), (tie + 0.05, 0.20), (tie, 0.16), (tie - 0.06, 0.20), (tie - 0.30, 0.34), (tie * 0.35, 0.42), (0.05, 0.46)):
        pts, k = [], (z - tie) / (ztop - tie) if z > tie else 0
        for i in range(n):
            a = 2 * math.pi * i / n
            f = 1 + 0.20 * math.cos(folds * a + seed)
            pts.append((lean[0] * k * w / 2 + w / 2 * s * f * math.cos(a), lean[1] * k * d / 2 + d / 2 * (0.35 + 0.65 * s) * f * math.sin(a)))
        secs.append((pts, z))
    return loft(secs[::-1], (x, y, 0), material, smooth=75, name='kelambu')


@asset('ranjang_kelambu', 'Ranjang Bertiang Kelambu', 'ranjang', price=12500000, styles=['klasik', 'tropis'], tags=['tidur', 'jati', 'kelambu', 'queen'], preview=True,
       effects=dict(energi=62, kenyamanan=27, comfort=9, beauty=11), clearance=dict(front=0.6, left=0.6, right=0.6))
def ranjang_kelambu():
    J, hx, hy, H = 'kayu_mahoni', 0.855, 1.045, 2.08
    post = [(0.032, 0), (0.036, 0.02), (0.026, 0.06), (0.040, 0.13), (0.040, 0.20), (0.043, 0.21), (0.043, 0.42), (0.040, 0.43), (0.026, 0.47), (0.038, 0.53), (0.044, 0.60), (0.036, 0.74), (0.024, 0.84), (0.030, 0.86), (0.024, 0.88), (0.022, 1.30), (0.019, 1.72), (0.028, 1.75), (0.019, 1.78), (0.022, H)]
    for s in (-1, 1):
        for t in (-1, 1):
            lathe(post, (s * hx, t * hy, 0), J, seg=12, smooth=45)
            lathe([(0.020, 0), (0.030, 0.012), (0.016, 0.028), (0.030, 0.055), (0.024, 0.085), (0, 0.105)], (s * hx, t * hy, H + 0.03), J, seg=12)
        box((0.030, 2 * hy - 0.05, 0.17), (s * hx, 0, 0.22), J, bevel=0.006, seg=1)
        box((0.034, 2 * hy, 0.045), (s * hx, 0, H - 0.01), J, bevel=0.006, seg=1)
    box((2 * hx - 0.05, 0.030, 0.17), (0, -hy, 0.22), J, bevel=0.006, seg=1)
    for t in (-1, 1):
        box((2 * hx, 0.034, 0.045), (0, t * hy, H - 0.01), J, bevel=0.006, seg=1)
    # kepala ranjang: palang bubut dan panel lengkung
    box((2 * hx - 0.05, 0.036, 0.05), (0, hy, 0.55), J, bevel=0.006, seg=1)
    n = 20
    crest = [(-0.82 + 1.64 * i / n, 0.90 + 0.17 * math.sin(math.pi * i / n) ** 2 + 0.03 * math.sin(3 * math.pi * i / n) ** 2) for i in range(n + 1)]
    prism([(-0.82, 0.83), (0.82, 0.83)] + crest[::-1], 0.034, (0, hy, 0), J, bevel=0.006)
    for i in range(11):
        lathe([(0.011, 0), (0.016, 0.03), (0.010, 0.06), (0.018, 0.13), (0.010, 0.20), (0.016, 0.24), (0.011, 0.27)], (-0.70 + 0.14 * i, hy, 0.585), J, seg=8, smooth=60)
    kawung(0.20, 0.10, 2, 1, (0, hy - 0.0168, 0.90), J, t=0.008)
    # langit kain dan rumbai
    raw([(-hx, -hy, H + 0.036), (hx, -hy, H + 0.036), (hx, hy, H + 0.036), (-hx, hy, H + 0.036), (0, 0, H + 0.015)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'kain_putih')
    for t in (-1, 1):
        sheet(2 * hx - 0.06, 0.17, (0, t * (hy + 0.026), H - 0.165), 'kain_putih', waves=8, depth=0.010, thickness=0.003, seg_per_wave=3, rows=1, seed=t)
        sheet(2 * hy - 0.06, 0.17, (t * (hx + 0.026), 0, H - 0.165), 'kain_putih', waves=10, depth=0.010, thickness=0.003, seg_per_wave=3, rows=1, seed=t + 5, rot=(0, 0, 90))
    for s in (-1, 1):
        for t in (-1, 1):
            tied_curtain(s * (hx + 0.0), t * (hy + 0.0), H - 0.02, 0.36, 0.30, 1.02, seed=s + 2 * t, lean=(-s * 0.7, -t * 0.5))
            tube([(s * hx + 0.052 * math.cos(q), t * hy + 0.050 * math.sin(q), 1.02) for q in [2 * math.pi * i / 10 for i in range(10)]], 0.009, 'kain_batik', seg=5, closed=True)
    box((1.66, 2.0, 0.02), (0, 0, 0.29), 'kayu_pinus', bevel=0)
    box((1.60, 2.0, 0.20), (0, 0, 0.305), 'kain_putih', bevel=0.045, seg=2)
    kw = dict(r=0.045, amp=0.006, wave=0.3, foot=True, step=0.10, nd=2, hem=0.01, wrinkle=0.012, flare=0)
    drape(0.815, -1.012, 0.42, 0.522, 0.14, 'kain_krem', seed=41, **kw)
    kw['foot'] = False
    drape(0.822, 0.20, 0.45, 0.538, 0.12, 'kain_putih', seed=41, **kw)
    drape(0.820, -0.80, -0.35, 0.535, 0.12, 'kain_batik', seed=41, **kw)
    for s in (-1, 1):
        pillow(0.66, 0.44, 0.15, (s * 0.41, 0.74, 0.507), rot=(6, 0, s * -3), seed=s * 1.9, dent=0.1, n=8)
    bolster(0.90, 0.09, (0, 0.42, 0.55), 'kain_putih', rz=0, seed=2, band='kain_batik')
    lie_pair(0.42, 0.05, 0.55, 1.24)
    snap('kepala', 'wall-back', (0, hy + 0.045, 0))


@asset('kelambu_gantung', 'Kelambu Gantung Bundar', 'kelambu', placement='ceiling', price=285000, styles=['tropis', 'kampung', 'klasik'], tags=['kelambu', 'kain'],
       tri_budget=7000, effects=dict(kenyamanan=3, comfort=3, beauty=5), colliders=False)
def kelambu_gantung():
    lathe([(0, -0.030), (0.016, -0.028), (0.034, -0.010), (0.036, 0.0)], ZERO, 'kuningan', seg=18)
    tube([(0, 0, -0.028), (0, 0, -0.20)], 0.004, 'kain_krem', seg=6)
    zr, r = -0.40, 0.29
    for i in range(4):
        q = math.radians(90 * i + 45)
        tube([(0, 0, -0.20), (r * math.cos(q), r * math.sin(q), zr)], 0.003, 'kain_krem', seg=5)
    sphere(0.014, (0, 0, -0.20), 'kayu_jati', seg=10)
    tube([(r * math.cos(q), r * math.sin(q), zr) for q in [2 * math.pi * i / 28 for i in range(28)]], 0.008, 'bambu', seg=6, closed=True)
    n = 112

    def skirt(z0, z1, rows, r0, rx, ry, folds, amp, mat_, gap, p=1.0):
        """Tirai kerucut berlipat; gap = setengah sudut celah depan (-Y) dalam derajat."""
        vs = []
        for j in range(rows + 1):
            t = j / rows
            e = t ** p
            for i in range(n + 1):
                g_ = gap * min(1, 0.15 + t)
                a = math.radians(-90 + g_ + (360 - 2 * g_) * i / n)
                f = 1 + amp * (0.35 + 0.65 * t) * math.sin(folds * a + 0.6 * math.sin(3 * a))
                vs.append(((r0 + (rx - r0) * e) * f * math.cos(a), (r0 + (ry - r0) * e) * f * math.sin(a), z0 + (z1 - z0) * t + 0.008 * math.sin(5 * a) * t))
        m = n + 1
        raw(vs, [(j * m + i, (j + 1) * m + i, (j + 1) * m + i + 1, j * m + i + 1) for j in range(rows) for i in range(n)], mat_, 80, name='jala')
    skirt(zr + 0.012, -2.72, 8, r + 0.005, 0.98, 1.12, 28, 0.045, 'kaca_buram', 16, 0.72)
    skirt(zr + 0.018, zr - 0.20, 2, r + 0.012, 0.40, 0.41, 28, 0.04, 'kain_putih', 0)
