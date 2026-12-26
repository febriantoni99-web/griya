"""Roster modul 0,2 x 0,2 x 0,1 (7 motif geometri) dan ventilasi (4)."""
from architecture_ragam import *

S, T = 0.2, 0.1
KOTAK = [(-S / 2, 0), (S / 2, 0), (S / 2, S), (-S / 2, S)]


def roster(id, nama, harga, gaya, bahan):
    def deco(fn):
        def bangun():
            opening(S, S, 1.2, T)
            fn(bahan)
        asset(id, nama, 'roster', placement='opening', price=harga, styles=gaya, tags=['roster', 'ventilasi', 'modul'], effects=dict(comfort=1, beauty=1), tri_budget=3000)(bangun)
        return fn
    return deco


def rangka(m, tepi=0.012):
    a = S / 2 - tepi
    return cincin(KOTAK, [(-a, tepi), (a, tepi), (a, S - tepi), (-a, S - tepi)], T, material=m, tirus=0.003, kedalaman=0.004)


@roster('roster_wajik', 'Roster Wajik Bertingkat', 26000, ['tropis', 'minimalis'], 'beton_halus')
def _(m):
    def wajik(r):
        return [(r * x, S / 2 + r * z) for x, z in ((1, 0), (0.5, 0.5), (0, 1), (-0.5, 0.5), (-1, 0), (-0.5, -0.5), (0, -1), (0.5, -0.5))]
    pelat_lubang(S, S, wajik(0.086), T, (0, S / 2), material=m, tirus=0.006)
    cincin(wajik(0.056), wajik(0.036), T * 0.7, material=m, tirus=0.004)
    for x, z in ((1, 0), (0, 1), (-1, 0), (0, -1)):
        bilah_antara((x * 0.048, S / 2 + z * 0.048), (x * 0.094, S / 2 + z * 0.094), 0.014, T * 0.7, 0, m)


@roster('roster_kincir', 'Roster Kincir Angin', 29000, ['tropis', 'scandinavian'], 'cat_putih')
def _(m):
    rangka(m)
    c = S / 2
    for q in range(4):   # empat baling-baling berbentuk busur menebal
        def p(r, a):
            a = math.radians(a + 90 * q)
            return r * math.cos(a), c + r * math.sin(a)
        n = 8
        luar = [p(0.012 + 0.098 * i / n, 62 * math.sin(math.pi / 2 * i / n)) for i in range(n + 1)]
        dalam = [p(0.012 + 0.098 * i / n, 62 * math.sin(math.pi / 2 * i / n) - 9 - 26 * math.sin(math.pi * i / n)) for i in range(n, -1, -1)]
        prism([(max(-0.092, min(0.092, x)), max(0.008, min(0.192, z))) for x, z in luar + dalam], T * 0.8, material=m, bevel=0.003)
    prism(lingkaran(0.021, 16, 0, c), T * 0.9, material=m, bevel=0.004)


@roster('roster_sirip', 'Roster Sirip Tempias', 24000, ['minimalis', 'industrial'], 'cat_abu')
def _(m):
    rangka(m, 0.014)
    balok((0.012, T - 0.012, S - 0.02), (0, 0, 0.01), m, bevel=0.002)
    for i in range(4):   # sirip miring penahan air hujan
        z = 0.014 + 0.043 * (i + 0.5)
        balok((S - 0.022, 0.098, 0.010), (0, 0, z - 0.004), m, bevel=0.002, rot=(33, 0, 0), grain=0)


@roster('roster_cincin', 'Roster Cincin Bertaut', 31000, ['klasik', 'tropis'], 'cat_putih')
def _(m):
    rangka(m, 0.008)
    c, n = S / 2, 9
    for sx in (-1, 1):
        for sz in (-1, 1):   # empat busur dari sudut modul; menyambung jadi lingkaran antar-modul
            a0 = {(-1, -1): 0, (1, -1): 90, (1, 1): 180, (-1, 1): 270}[(sx, sz)]
            busur_pelat(sx * (S / 2 - 0.004), c + sz * (S / 2 - 0.004), 0.086, 0.104, a0 + 1, a0 + 89, T * (0.80 if sx * sz > 0 else 0.76), 0, n, m, 0.002)
    cincin(lingkaran(0.036, 20, 0, c), lingkaran(0.020, 20, 0, c), T * 0.9, material=m, tirus=0.003, kedalaman=0.005)


@roster('roster_sarang', 'Roster Sarang Lebah', 33000, ['minimalis', 'industrial'], 'beton_halus')
def _(m):
    rangka(m, 0.008)
    c, R, t = S / 2, 0.052, 0.0085
    heks = [(R * math.cos(math.radians(60 * i + 30)), c + R * math.sin(math.radians(60 * i + 30))) for i in range(6)]
    for i in range(6):
        p, q = heks[i], heks[(i + 1) % 6]
        bilah_antara(p, q, t, T * 0.86, 0, m, 0.002)
        a = math.radians(60 * i + 30)   # jari-jari menuju bingkai
        k = min(0.094 / abs(math.cos(a)) if abs(math.cos(a)) > 1e-6 else 9, 0.094 / abs(math.sin(a)))
        bilah_antara(p, (k * math.cos(a), c + k * math.sin(a)), t, T * 0.84, 0, m, 0.002)
        prism(lingkaran(0.0062, 8, *p), T * 0.88, material=m, bevel=0.0015)


@roster('roster_ombak', 'Roster Ombak', 30000, ['tropis', 'scandinavian'], 'cat_krem')
def _(m):
    rangka(m, 0.010)
    n = 14
    for k in range(4):
        x0 = -0.0675 + 0.045 * k
        def x(i, d):
            return x0 + 0.016 * math.sin(2 * math.pi * i / n) + d
        pts = [(x(i, 0.0065), 0.006 + 0.188 * i / n) for i in range(n + 1)] + [(x(i, -0.0065), 0.006 + 0.188 * i / n) for i in range(n, -1, -1)]
        prism(pts, T * 0.86, material=m, bevel=0.002)


@roster('roster_terakota_silang', 'Roster Terakota Silang', 22000, ['kampung', 'tropis'], 'cat_terakota')
def _(m):
    rangka(m, 0.011)
    c = S / 2
    for e in (-1, 1):   # bilah depan dan belakang bersilangan pada dua lapis
        for d in (-0.082, 0, 0.082):
            a, q = 0.092, abs(d)
            p0, p1 = (-a + max(0, -d * e) * 1.0, 0), (0, 0)
            x0, x1 = max(-a, -a - d), min(a, a - d)
            bilah_antara((x0, c + e * (x0 + d)), (x1, c + e * (x1 + d)), 0.016, 0.045, e * 0.024, m, 0.003)
    for x, z in ((0, 0), (-0.041, 0.041), (0.041, 0.041), (-0.041, -0.041), (0.041, -0.041)):
        prism(lingkaran(0.0125, 8, x, c + z, 22.5), 0.094, material=m, bevel=0.003)


# ---------------------------------------------------------------- ventilasi

@asset('lubang_angin_ukir', 'Lubang Angin Ukir Kerawang', 'ventilasi', placement='opening', price=720000, styles=['klasik', 'tropis', 'kampung'], tags=['ventilasi', 'ukir', 'jati'],
       effects=dict(beauty=3, comfort=2), thumb_az=20, thumb_el=8)
def _():
    w, h, f, t = 0.9, 0.35, 0.042, 0.026
    opening(w, h, 2.15, 0.15)
    kusen_polos(w, h, f)
    c, n = h / 2, 5
    for i in range(n):   # medali bunga berantai
        x = (i - (n - 1) / 2) * (w - 2 * f) / n
        r = (w - 2 * f) / n / 2
        cincin(lingkaran(r + 0.004, 20, x, c), lingkaran(r - 0.012, 20, x, c), t, material='kayu_jati')
        for k in range(8):
            for s in (-1, 1):
                kelopak((x, 0, c), 45 * k + 22.5, r - 0.008, 0.026, 0.010, s)
        for s in (-1, 1):
            lathe([(0.016, 0), (0.014, 0.010), (0, 0.016)], (x, 0, c), 'kayu_jati', seg=10, rot=(-90 * s, 0, 0))
    for i in range(n + 1):   # wajik pengisi sela
        x = (i - n / 2) * (w - 2 * f) / n
        for sz in (-1, 1):
            z = c + sz * (h / 2 - f)
            for e in (-1, 1):
                if abs(x + e * 0.04) < w / 2 - f + 0.005:
                    bilah_antara((x, z - sz * 0.075), (x + e * 0.045, z + sz * 0.003), 0.012, t - 0.006 - 0.001 * e, 0, 'kayu_jati', 0.002)
    for s in (-1, 1):
        balok((w - 2 * f + 0.01, t + 0.004, 0.010), (0, 0, c + s * (h / 2 - f - 0.004) - 0.005), bevel=0.002, grain=0)


@asset('ventilasi_slot_beton', 'Ventilasi Slot Beton Tiga Baris', 'ventilasi', placement='opening', price=260000, styles=['minimalis', 'industrial', 'kampung'], tags=['ventilasi', 'beton'],
       effects=dict(comfort=2), thumb_az=22, thumb_el=12)
def _():
    w, h, m = 0.6, 0.3, 'beton_halus'
    opening(w, h, 2.1, 0.15)
    bingkai(w, h, [(0, -D), (0.030, -D), (0.036, -D + 0.012), (0.036, D - 0.012), (0.030, D), (0, D)], material=m)
    for i in range(3):   # sirip bermata air
        z = 0.036 + 0.076 * i
        prism([(-0.078, z + 0.004), (-0.078, z + 0.022), (0.060, z + 0.074), (0.070, z + 0.070), (0.070, z + 0.056), (-0.066, z - 0.002)], w - 0.064, material=m, plane='yz', bevel=0.002, grain=0)
    for x in (-0.13, 0.13):
        balok((0.022, 0.13, h - 0.07), (x, 0.002, 0.035), m, bevel=0.003)


@asset('ventilasi_kipas_buang', 'Kipas Buang Dinding', 'ventilasi', placement='opening', price=540000, styles=['minimalis', 'industrial'], tags=['ventilasi', 'kipas', 'dapur', 'kamar mandi'],
       effects=dict(comfort=3), utilities=dict(watts=28), thumb_az=205, thumb_el=12)
def _():
    w, m, c = 0.3, 'plastik_putih', (0, 0.15)
    opening(w, w, 2.1, 0.15)
    pelat_lubang(w, w, lingkaran(0.122, 28, *c), 0.05, c, y=D - 0.025, material=m, tirus=0.006)
    cincin(lingkaran(0.132, 28, *c), lingkaran(0.124, 28, *c), 0.14, y=-0.012, material=m)
    pelat_lubang(w, w, lingkaran(0.124, 28, *c), 0.012, c, y=-D + 0.007, material=m)
    lathe([(0.036, 0), (0.036, 0.055), (0.030, 0.062), (0, 0.064)], (0, -0.01, 0.15), m, seg=20, rot=(-90, 0, 0))
    for i in range(6):   # baling-baling melintir
        a = 2 * math.pi * i / 6
        v, n = [], 5
        for j in range(n + 1):
            r, tw = 0.030 + 0.086 * j / n, math.radians(48 - 22 * j / n)
            hw = 0.5 * (0.034 + 0.036 * j / n)
            for e in (-1, 1):
                for d in (-0.0012, 0.0012):
                    u, y = e * hw * math.cos(tw), 0.018 + e * hw * math.sin(tw) + d
                    v.append((r * math.cos(a) - u * math.sin(a), y, 0.15 + r * math.sin(a) + u * math.cos(a)))
        f = [(0, 1, 3, 2), (4 * n, 4 * n + 1, 4 * n + 3, 4 * n + 2)]
        for j in range(n):
            p, q = 4 * j, 4 * j + 4
            f += [(p, p + 2, q + 2, q), (p + 1, p + 3, q + 3, q + 1), (p, p + 1, q + 1, q), (p + 2, p + 3, q + 3, q + 2)]
        mesh(v, f, ZERO, 'plastik_hitam', smooth=60)
    for r in (0.030, 0.058, 0.086, 0.112):   # kisi pelindung dalam
        tube([(x, D - 0.004, z) for x, z in lingkaran(r, 24, *c)], 0.0016, 'stainless', seg=5, closed=True)
    for i in range(8):
        a = 2 * math.pi * i / 8
        bilah_antara((0.028 * math.cos(a), 0.15 + 0.028 * math.sin(a)), (0.125 * math.cos(a), 0.15 + 0.125 * math.sin(a)), 0.003, 0.003, D - 0.006, 'stainless', 0)
    for i in range(5):   # kisi jatuh sisi luar
        z = 0.034 + 0.047 * i
        L = 2 * math.sqrt(max(0.0004, 0.120 ** 2 - (z + 0.02 - 0.15) ** 2))
        balok((L, 0.004, 0.050), (0, -D + 0.012, z), m, bevel=0.0012, rot=(-9, 0, 0), grain=0)


@asset('ventilasi_turbin', 'Turbin Ventilasi Atap', 'ventilasi', placement='floor', price=890000, styles=['industrial', 'minimalis'], tags=['ventilasi', 'atap', 'turbin'], effects=dict(comfort=3), thumb_el=14)
def _():
    m, n = 'stainless', 20
    box((0.52, 0.52, 0.012), ZERO, 'aluminium', bevel=0.003)
    lathe([(0.235, 0.010), (0.19, 0.030), (0.175, 0.05), (0.175, 0.19), (0.182, 0.194), (0.182, 0.206), (0.168, 0.208)], material='aluminium', seg=28)
    lathe([(0.03, 0.205), (0.19, 0.207), (0.195, 0.214), (0.19, 0.222), (0.03, 0.224)], material=m, seg=28)
    p = 8
    for i in range(n):   # bilah lengkung bola
        v = []
        for j in range(p + 1):
            t = j / p
            b = math.pi * (0.16 + 0.70 * t)
            r, z = 0.10 + 0.13 * math.sin(b), 0.215 + 0.30 * t
            for rr, da in ((r, 0.0), (r - 0.042, 0.15)):
                a = 2 * math.pi * i / n + da + 0.10 * math.sin(math.pi * t)
                v += [(rr * math.cos(a), rr * math.sin(a), z), ((rr - 0.002) * math.cos(a), (rr - 0.002) * math.sin(a), z)]
        f = [(0, 1, 3, 2), (4 * p, 4 * p + 1, 4 * p + 3, 4 * p + 2)]
        for j in range(p):
            k, q = 4 * j, 4 * j + 4
            f += [(k, k + 2, q + 2, q), (k + 1, k + 3, q + 3, q + 1), (k, k + 1, q + 1, q), (k + 2, k + 3, q + 3, q + 2)]
        mesh(v, f, ZERO, m, smooth=60)
    lathe([(0.03, 0.508), (0.155, 0.508), (0.160, 0.514), (0.155, 0.522), (0.08, 0.545), (0.02, 0.552), (0.014, 0.570), (0, 0.574)], material=m, seg=28)
    cyl(0.010, 0.34, (0, 0, 0.19), 'baja_hitam', seg=10)
