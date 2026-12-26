"""Railing modul 1 m (6), railing tangga (1), dan tangga pracetak (4). Modul railing menyambung mulus di x = +-0,5."""
from architecture_ragam import *


def railing(id, nama, harga, gaya, tags=(), tebal=0.08, tinggi=1.0, **ex):
    ex = dict(effects=dict(beauty=2)) | ex

    def deco(fn):
        def bangun():
            fn()
            collider((1.0, tebal, tinggi))
            for s, n in ((-1, 'kiri'), (1, 'kanan')):
                snap(f'ujung_{n}', 'railing', (s * 0.5, 0, 0), (s, 0, 0))
        asset(id, nama, 'railing', price=harga, styles=gaya, tags=['railing', 'modul', *tags], **ex)(bangun)
        return fn
    return deco


def tapak(x, m, r=0.045):
    lathe([(r, 0), (r, 0.006), (r * 0.75, 0.012), (r * 0.5, 0.014)], (x, 0, 0), m, seg=20)


@railing('railing_kaca_1m', 'Railing Kaca Tanpa Rangka 1 m', 1850000, ['minimalis', 'scandinavian'], ['kaca'])
def _():
    prism([(-0.038, 0), (0.038, 0), (0.038, 0.10), (0.032, 0.106), (0.010, 0.106), (0.010, 0.03), (-0.010, 0.03), (-0.010, 0.106), (-0.032, 0.106), (-0.038, 0.10)], 1.0, material='aluminium', plane='yz', bevel=0, grain=0)
    for s in (-1, 1):
        box((0.488, 0.012, 0.925), (s * 0.25, 0, 0.032), 'kaca_bening', bevel=0.0015, seg=1)
        balok((1.0, 0.005, 0.008), (0, s * 0.0085, 0.100), 'karet_hitam', bevel=0, grain=0)
    prism([(-0.021, 0.965), (-0.015, 0.990), (0, 1.0), (0.015, 0.990), (0.021, 0.965), (0.021, 0.944), (0.009, 0.944), (0.009, 0.957), (-0.009, 0.957), (-0.009, 0.944), (-0.021, 0.944)], 1.0,
          material='stainless', plane='yz', bevel=0, grain=0)


@railing('railing_kayu_1m', 'Railing Kayu Bilah Silang 1 m', 780000, ['tropis', 'kampung', 'scandinavian'], ['kayu', 'teras'])
def _():
    m = 'kayu_jati'
    prism([(-0.048, 0.955), (-0.048, 0.972), (-0.030, 0.995), (0, 1.0), (0.030, 0.995), (0.048, 0.972), (0.048, 0.955)], 1.0, material=m, plane='yz', bevel=0, grain=0)
    for z, a in ((0.905, 0.05), (0.60, 0.045), (0.10, 0.055)):
        balok((1.0, 0.042, a), (0, 0, z), m, bevel=0, grain=0)
    for x in (-0.25, 0.25):
        balok((0.075, 0.075, 0.957), (x, 0, 0), m, bevel=0.006, grain=2)
        balok((0.088, 0.088, 0.018), (x, 0, 0.66), m, bevel=0.005)
    for i in range(10):
        x = -0.45 + 0.1 * i
        if abs(abs(x) - 0.25) > 0.01:
            lathe([(0.010, 0.15), (0.010, 0.19), (0.018, 0.205), (0.010, 0.22), (0.017, 0.33), (0.019, 0.38), (0.012, 0.53), (0.018, 0.545), (0.010, 0.56), (0.010, 0.602)], (x, 0, 0), m, seg=8)
    for a, b in ((-0.215, 0.215), (0.285, 0.489), (-0.489, -0.285)):   # pita silang; bentang ujung bertemu di sambungan modul
        w, zz = b - a, (0.645, 0.905)
        if w > 0.3:
            for x0, x1 in ((a, 0), (0, b)):
                bilah_antara((x0, zz[0]), (x1, zz[1]), 0.026, 0.026, 0, m, 0.002)
                bilah_antara((x0, zz[1]), (x1, zz[0]), 0.026, 0.022, 0, m, 0.002)
        else:
            bilah_antara((a, zz[0]), (b, zz[1]), 0.026, 0.026, 0, m, 0.002)
            bilah_antara((a, zz[1]), (b, zz[0]), 0.026, 0.022, 0, m, 0.002)


@railing('railing_stainless_1m', 'Railing Stainless Pipa 1 m', 920000, ['minimalis', 'industrial'], ['stainless'])
def _():
    m = 'stainless'
    cyl(0.025, 1.0, (0, 0, 0.965), m, seg=16, axis='x', bevel=0)
    for z in (0.25, 0.40, 0.55, 0.70):
        cyl(0.008, 1.0, (0, -0.030, z), m, seg=8, axis='x', bevel=0)
    for x in (-0.25, 0.25):
        cyl(0.021, 0.90, (x, 0, 0.004), m, seg=16)
        tapak(x, m, 0.05)
        lathe([(0.021, 0.895), (0.024, 0.905), (0.012, 0.915), (0.012, 0.945)], (x, 0, 0), m, seg=14)
        for z in (0.25, 0.40, 0.55, 0.70):
            cyl(0.013, 0.022, (x, -0.030, z), m, seg=10, axis='x', bevel=0.002)


@railing('railing_kabel_1m', 'Railing Kabel Baja 1 m', 1150000, ['industrial', 'scandinavian'], ['kabel', 'baja'])
def _():
    b = 'baja_hitam'
    balok((1.0, 0.065, 0.032), (0, 0, 0.968), 'kayu_oak', bevel=0, grain=0)
    balok((1.0, 0.040, 0.008), (0, 0, 0.960), b, bevel=0, grain=0)
    for x in (-0.25, 0.25):
        for s in (-1, 1):   # tiang pelat kembar
            balok((0.050, 0.008, 0.955), (x, s * 0.016, 0.006), b, bevel=0.001, grain=2)
        for z in (0.03, 0.48, 0.92):
            pasak(0.008, 0.050, (x, 0, z), 'stainless', 'y', 6)
        balok((0.10, 0.075, 0.008), (x, 0, 0), b, bevel=0.002)
    for i in range(8):
        z = 0.12 + 0.105 * i
        cyl(0.0032, 1.0, (0, 0, z), 'stainless', seg=6, axis='x', bevel=0)
        for x in (-0.25, 0.25):
            cyl(0.0065, 0.066, (x, 0, z), 'stainless', seg=8, axis='x', bevel=0.001)


@railing('balustrade_tembok_1m', 'Balustrade Tembok Klasik 1 m', 1250000, ['klasik'], ['tembok', 'balustrade'], tebal=0.24)
def _():
    m = 'cat_putih'
    prism([(-0.11, 0), (0.11, 0), (0.11, 0.09), (0.10, 0.105), (0.085, 0.115), (0.085, 0.13), (-0.085, 0.13), (-0.085, 0.115), (-0.10, 0.105), (-0.11, 0.09)], 1.0, material=m, plane='yz', bevel=0, grain=0)
    prism([(-0.080, 0.84), (0.080, 0.84), (0.086, 0.86), (0.105, 0.875), (0.120, 0.90), (0.120, 0.955), (0.110, 0.975), (0.06, 1.0), (-0.06, 1.0), (-0.110, 0.975), (-0.120, 0.955), (-0.120, 0.90), (-0.105, 0.875), (-0.086, 0.86)],
          1.0, material=m, plane='yz', bevel=0, grain=0)
    prof = [(0.055, 0.03), (0.050, 0.045), (0.034, 0.055), (0.030, 0.075), (0.045, 0.12), (0.062, 0.19), (0.064, 0.235), (0.052, 0.31), (0.034, 0.41), (0.026, 0.50), (0.026, 0.55), (0.040, 0.565), (0.042, 0.585), (0.030, 0.60), (0.034, 0.63), (0.050, 0.655), (0.052, 0.675)]
    for i in range(5):
        x = -0.4 + 0.2 * i
        box((0.13, 0.13, 0.034), (x, 0, 0.128), m, bevel=0.003, seg=1)
        lathe([(r, z + 0.13) for r, z in prof], (x, 0, 0), m, seg=16)
        box((0.12, 0.12, 0.040), (x, 0, 0.802), m, bevel=0.003, seg=1)


@railing('railing_bambu_1m', 'Railing Bambu Ikat 1 m', 420000, ['kampung', 'tropis'], ['bambu'])
def _():
    def bambu(p, q, r, ruas=0.24, material='bambu'):
        p, q = Vector(p), Vector(q)
        L, n = (q - p).length, max(2, round((q - p).length / ruas))
        pts, rad = [], []
        for i in range(n + 1):
            for dt, k in ((-0.012, 1.0), (0, 1.13), (0.012, 1.0)) if 0 < i < n else ((0, 1.0),):
                pts.append(p + (q - p) * min(1, max(0, i / n + dt / L)))
                rad.append(r * k)
        return tube(pts, r, material, seg=9, radii=rad)
    bambu((-0.5, 0, 0.965), (0.5, 0, 0.965), 0.033)
    for z in (0.16, 0.72):
        bambu((-0.5, 0, z), (0.5, 0, z), 0.021)
    for x in (-0.25, 0.25):
        bambu((x, 0.0, 0), (x, 0.0, 0.94), 0.034, 0.30)
        for z in (0.16, 0.72, 0.915):   # ikatan ijuk
            for d in (-0.012, 0, 0.012):
                tube([(x + 0.039 * math.cos(a), 0.041 * math.sin(a), z + d + 0.010 * math.sin(a * 2)) for a in [2 * math.pi * i / 12 for i in range(12)]], 0.005, 'karet_hitam', seg=5, closed=True)
    for a, b in ((-0.215, 0.215), (0.285, 0.486), (-0.486, -0.285)):
        bambu((a, -0.012, 0.18), (b, -0.012, 0.70), 0.014, 0.2)
        bambu((a, 0.012, 0.70), (b, 0.012, 0.18), 0.014, 0.2)
    for x in (-0.4, -0.33, 0.33, 0.4, -0.1, 0, 0.1):
        bambu((x, 0, 0.74), (x, 0, 0.945), 0.010, 0.1)


@asset('railing_tangga_besi', 'Railing Tangga Besi Miring', 'railing', price=1350000, styles=['industrial', 'minimalis', 'klasik'], tags=['railing', 'tangga', 'besi'], effects=dict(beauty=2), thumb_az=20)
def _():
    """Bentang datar 1,0 m naik 0,7 m (sesuai tanjakan 0,175/0,25) ke arah +X; ujung menyambung modul berikutnya."""
    b, naik = 'baja_hitam', 0.7
    a = math.atan2(naik, 1.0)

    def miring(y, z, tebal, tinggi, material, bevel=0.0):   # batang sejajar kemiringan, ujung tegak lurus lantai
        v = [(x, y + sy * tebal / 2, z + naik * (x + 0.5) + sz * tinggi) for x in (-0.5, 0.5) for sy, sz in ((-1, 0), (1, 0), (1, 1), (-1, 1))]
        return acak_uv(mesh(v, [(0, 1, 2, 3), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], ZERO, material))
    pr = [(-0.026, 0), (0.026, 0), (0.030, 0.014), (0.022, 0.034), (0, 0.042), (-0.022, 0.034), (-0.030, 0.014)]
    n = len(pr)
    mesh([(x, y, 0.90 + naik * (x + 0.5) + z) for x in (-0.5, 0.5) for y, z in pr], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], material='kayu_jati')
    miring(0, 0.888, 0.030, 0.013, b)
    miring(0, 0.755, 0.018, 0.012, b)
    miring(0, 0.10, 0.018, 0.014, b)
    for i in range(8):
        x = -0.4375 + 0.125 * i
        z = naik * (x + 0.5)
        if i in (1, 5):
            zt = 0.175 * int((x + 0.5) / 0.25)   # tiang berdiri di injakan
            balok((0.034, 0.034, z + 0.894 - zt), (x, 0, zt), b, bevel=0.003, grain=2)
            balok((0.08, 0.08, 0.008), (x, 0, zt), b, bevel=0.002)
        else:
            balok((0.012, 0.012, 0.79), (x, 0, z + 0.105), b, bevel=0.001, grain=2)
            lathe([(0.006, 0), (0.017, 0.015), (0.017, 0.03), (0.006, 0.045)], (x, 0, z + 0.42 + (0.12 if i % 2 else 0)), b, seg=8)
            tube([(x + p, 0, z + 0.828 + q) for p, q in lingkaran(0.046, 14)], 0.0045, b, seg=5, closed=True)
    collider((1.0, 0.08, 1.0 + naik))


# ---------------------------------------------------------------- tangga pracetak

@asset('tangga_putar_besi', 'Tangga Putar Pracetak', 'tangga', price=18500000, styles=['industrial', 'minimalis'], tags=['tangga', 'putar', 'besi'], effects=dict(beauty=7), thumb_el=14)
def _():
    """Tinggi lantai ke lantai 3,15 m, diameter 1,6 m, 15 langkah, putaran 330 derajat."""
    b, R, n, H, da = 'baja_hitam', 0.8, 15, 3.15, 22.0
    tiang = H + 1.0
    cyl(0.05, tiang, ZERO, b, seg=20)
    lathe([(0.17, 0), (0.17, 0.012), (0.09, 0.018), (0.06, 0.05)], material=b, seg=24)
    sphere(0.06, (0, 0, tiang + 0.02), 'kuningan', seg=14)

    def titik(i, r, z=0.0):
        a = math.radians(da * i - 90)
        return (r * math.cos(a), r * math.sin(a), H * i / n + z)
    for i in range(1, n + 1):
        a, dz = da * (i - 0.5) - 90, H * i / n
        L, w0, w1 = R - 0.045, 0.055, R * math.radians(da) / 2 + 0.018
        o = prism([(0.045, -w0), (L, -w1), (R - 0.01, -w1 * 0.55), (R, 0), (R - 0.01, w1 * 0.55), (L, w1), (0.045, w0)], 0.032, (0, 0, dz - 0.032), 'kayu_oak', plane='xy', bevel=0.005, rot=(0, 0, a), grain=1)
        q = balok((L - 0.06, 0.03, 0.045), (0, 0, 0), b, bevel=0.002)
        q.data.transform(Matrix.Rotation(math.radians(a), 4, 'Z') @ Matrix.Translation((L / 2 + 0.02, 0, dz - 0.077)))
        cyl(0.064, 0.085, (0, 0, dz - 0.09), b, seg=16, bevel=0.004)
        if i < n:
            for k in (0.25, 0.75):   # jeruji
                x, y, _z = titik(i - 1 + k, R - 0.03)
                cyl(0.007, 0.90 + H / n * (k - 1), (x, y, dz - 0.02), b, seg=6, bevel=0)
    rel = [titik(i * 0.5, R - 0.03, 0.89) for i in range(0, 2 * n - 1)]
    tube(rel, 0.020, 'kayu_jati', seg=8)
    x, y, _z = titik(0, R - 0.03)
    cyl(0.018, 0.90, (x, y, 0), b, seg=10)
    lathe([(0.04, 0), (0.04, 0.006), (0.018, 0.01)], (x, y, 0), b, seg=12)
    collider((0.34, 0.34, tiang))
    collider((1.0, 1.0, tiang))
    snap('naik', 'stair-start', (0.25, -0.95, 0), (0, -1, 0))


@asset('tangga_loteng_lipat', 'Tangga Loteng Lipat', 'tangga', placement='ceiling', price=3400000, styles=['scandinavian', 'minimalis', 'kampung'], tags=['tangga', 'lipat', 'loteng'], tri_budget=9000, thumb_el=8, colliders=False)
def _():
    """Menggantung dari plafon 3,0 m; posisi turun. Tiga ruas dengan engsel lipat."""
    m, H = 'kayu_pinus', 3.0
    for s in (-1, 1):   # kotak rangka plafon
        balok((0.025, 1.20, 0.14), (s * 0.3375, 0, -0.14), m, bevel=0.002, grain=1)
        balok((0.65, 0.025, 0.14), (0, s * 0.5875, -0.14), m, bevel=0.002, grain=0)
    y0, a = 0.50, math.radians(66)
    c, s_ = math.cos(a), math.sin(a)

    def di(t, d=0.0):   # titik sepanjang lereng t meter dari atas; d = tegak lurus lereng
        return y0 - t * c + d * s_, -0.10 - t * s_ + d * c
    L = (H - 0.10) / s_
    bagian = [(0.02, L * 0.36), (L * 0.36 + 0.004, L * 0.70), (L * 0.70 + 0.004, L)]
    for t0, t1 in bagian:
        for sx in (-1, 1):
            (ya, za), (yb, zb) = di(t0), di(t1)
            o = balok((0.024, 0.085, t1 - t0), ZERO, m, bevel=0.003, grain=2)
            o.data.transform(Matrix.Rotation(-(math.pi / 2 - a), 4, 'X'))
            o.location = (sx * 0.20, yb, zb)
        k = max(2, round((t1 - t0) / 0.27))
        for i in range(k):
            y, z = di(t0 + (t1 - t0) * (i + 0.5) / k)
            balok((0.378, 0.095, 0.020), (0, y, z), m, bevel=0.003, grain=0)
            balok((0.30, 0.004, 0.003), (0, y - 0.03, z + 0.0195), 'karet_hitam', bevel=0)
    for t in (L * 0.36 + 0.002, L * 0.70 + 0.002):   # engsel lipat
        for sx in (-1, 1):
            y, z = di(t, 0.045)
            cyl(0.008, 0.036, (sx * 0.20, y, z), 'baja_hitam', seg=10, axis='x')
            for d in (-0.05, 0.05):
                y, z = di(t + d, 0.0)
                balok((0.003, 0.05, 0.05), (sx * 0.2135, y, z - 0.025), 'stainless', bevel=0)
    for sx in (-1, 1):   # daun plafon, pegas, lengan
        ya, za = di(1.0, 0.0)
        tube([(sx * 0.305, -0.20, -0.07), (sx * 0.305, ya + 0.10, za)], 0.007, 'baja_hitam', seg=6)
        tube([(sx * 0.300, -0.45, -0.05), (sx * 0.300, -0.05, -0.20)], 0.013, 'stainless', seg=8)
        y, z = di(L - 0.03, 0.0)
        balok((0.034, 0.10, 0.03), (sx * 0.20, y, -H), 'karet_hitam', bevel=0.004)
    o = balok((0.58, 1.12, 0.018), ZERO, 'kayu_putih', bevel=0.002)
    o.data.transform(Matrix.Translation((0, 0.56, -0.135)) @ Matrix.Rotation(a, 4, 'X') @ Matrix.Translation((0, -0.56, -0.03)))
    y, z = di(1.05, 0.10)
    tube([(0.23, *di(0.25, 0.05)), (0.23, *di(0.30, 0.13)), (0.23, *di(1.0, 0.13)), (0.23, *di(1.05, 0.05))], 0.009, 'baja_hitam', seg=8)


@asset('tangga_panggung_kayu', 'Tangga Panggung Kayu', 'tangga', placement='ground', price=1650000, styles=['kampung', 'tropis', 'klasik'], tags=['tangga', 'teras', 'panggung', 'kayu'], effects=dict(beauty=3), thumb_el=20)
def _():
    """Empat anak tangga menuju lantai panggung 0,75 m; pipi berukir gelung."""
    m, n, p, t = 'kayu_jati', 4, 0.28, 0.15
    y0 = -n * p / 2
    for i in range(n):
        balok((1.10, p + 0.03, 0.036), (0, y0 + p * (i + 0.5), t * (i + 1) - 0.036), m, bevel=0.005, grain=0)
        balok((1.08, 0.018, t - 0.036), (0, y0 + p * i + 0.03, t * i), m, bevel=0, grain=0)
    H = t * n
    for s in (-1, 1):
        x = s * 0.585
        pipi = [(y0 - 0.02, 0), (y0 - 0.02, 0.17), (y0 + 0.10, 0.22), (y0 + n * p, H + 0.13), (y0 + n * p, 0)]
        prism(pipi, 0.05, (x, 0, 0), m, plane='yz', bevel=0.004, grain=1)
        for z0, y, h in ((0, y0 + 0.03, 1.02), (0, y0 + n * p - 0.05, H + 0.98)):   # tiang pegangan
            balok((0.075, 0.075, h - z0), (x, y, z0), m, bevel=0.006, grain=2)
            lathe([(0.030, 0), (0.046, 0.012), (0.046, 0.022), (0.026, 0.035), (0.040, 0.065), (0.038, 0.090), (0.018, 0.115), (0, 0.125)], (x, y, h), m, seg=12)
        ya, yb, za, zb = y0 + 0.03, y0 + n * p - 0.05, 0.92, H + 0.88
        for dz, w, h in ((0, 0.055, 0.045), (-0.52, 0.035, 0.035)):
            L = math.hypot(yb - ya, zb - za)
            o = balok((w, L, h), ZERO, m, bevel=0.004, grain=1)
            o.data.transform(Matrix.Rotation(math.atan2(zb - za, yb - ya), 4, 'X'))
            o.location = (x, (ya + yb) / 2, (za + zb) / 2 + dz)
        for i in range(1, 7):
            k = i / 7
            y, z = ya + (yb - ya) * k, za + (zb - za) * k
            lathe([(0.009, -0.50), (0.009, -0.44), (0.017, -0.42), (0.010, -0.39), (0.017, -0.25), (0.010, -0.10), (0.017, -0.07), (0.009, -0.05), (0.009, 0.01)], (x, y, z), m, seg=8)
    collider((1.25, n * p, H / 2), ZERO)


@asset('tangga_monyet_besi', 'Tangga Monyet Besi Dinding', 'tangga', placement='wall', price=1450000, styles=['industrial', 'minimalis'], tags=['tangga', 'atap', 'servis', 'pasang:0'], thumb_el=8)
def _():
    b, H, y = 'baja_hitam', 3.4, -0.20
    for s in (-1, 1):
        x = s * 0.21
        atas = [(x, y, 0.02), (x, y, H - 0.32)] + [(x, y + 0.12 - 0.12 * math.cos(t), H - 0.32 + 0.12 * math.sin(t) + 0.10) for t in [math.pi / 2 * i / 5 for i in range(6)]] + [(x, -0.004, H - 0.10)]
        tube(atas, 0.019, b, seg=10)
        cyl(0.024, 0.03, (x, y, 0), 'karet_hitam', seg=12)
        for z in (0.35, 1.35, 2.35):
            cyl(0.011, 0.19, (x, y / 2, z), b, seg=8, axis='y', bevel=0)
        for z in (0.35, 1.35, 2.35, H - 0.10):
            balok((0.07, 0.006, 0.09), (x, -0.003, z - 0.045), b, bevel=0.001)
            for dz in (-0.03, 0.03):
                pasak(0.006, 0.005, (x, -0.008, z + dz), 'stainless', 'y', 6)
    for i in range(10):
        z = 0.30 + 0.30 * i
        cyl(0.012, 0.42, (0, y, z), b, seg=8, axis='x', bevel=0)
        cyl(0.0145, 0.30, (0, y, z), 'karet_hitam', seg=8, axis='x', bevel=0.002)
