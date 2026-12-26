"""Jendela gelombang penuh (13) dan skylight (2)."""
from architecture_ragam import *


def jendela(id, nama, w, h, sill, harga, gaya, tags=(), **ex):
    ex = dict(thumb_az=24, thumb_el=10, effects=dict(beauty=3)) | ex

    def deco(fn):
        def bangun():
            opening(w, h, sill, 0.15)
            fn(w, h)
        asset(id, nama, 'jendela', placement='opening', price=harga, styles=gaya, tags=['jendela', *tags], **ex)(bangun)
        return fn
    return deco


@jendela('jendela_krepyak_ganda', 'Jendela Krepyak Ganda', 1.2, 1.3, 0.8, 1850000, ['tropis', 'klasik', 'kampung'], ['krepyak', 'kolonial'], effects=dict(beauty=4, comfort=1))
def _(w, h):
    m = 'kayu_putih'
    k = kusen(w, h, f=0.052, t_daun=0.034, buka=-1, bawah=True, material=m)
    ambang_jendela(w, m)

    def isi(lub, sx):
        p = []
        for cx, z, wi, hi in lub:
            p += krepyak(wi + 0.004, z, z + hi, cx, k.yd, round(hi / 0.044), m, 0.046, 0.007, 45) + [balok((0.011, 0.009, hi - 0.05), (cx, k.muka + k.t + 0.004, z + 0.025), m, bevel=0.002)]
        return p

    def alat(sx, tepi, z0, z1):
        y = k.muka + k.t
        q = hak_angin(*sorted((tepi - sx * 0.05, tepi - sx * 0.20)), y, z0 + 0.035, 1, 'baja_hitam')
        return q + (gerendel(tepi - 0.034, y, z1 - 0.16, 0.13, 1, 'baja_hitam', 1) + rambuncis(tepi - 0.075, y, 0.62, 1, 'baja_hitam') if sx > 0 else [])
    pasang_daun(k, isi, True, 0.062, 0.075, 0.062, [(0.62, 0.05)], m, (0.12, 0.88), 'baja_hitam', alat, sudut=100, tinggi_engsel=0.07)


@jendela('jendela_bulat', 'Jendela Bulat', 0.8, 0.8, 1.2, 1600000, ['minimalis', 'klasik'], ['bulat', 'aksen'], effects=dict(beauty=5))
def _(w, h):
    n, c = 40, (0, h / 2)
    a0 = 180 / n
    pelat_lubang(w, h, lingkaran(0.375, n, 0, c[1], a0), 0.15, c, material='cat_putih')
    cincin(lingkaran(0.377, n, 0, c[1], a0), lingkaran(0.325, n, 0, c[1], a0), 2 * D, material='kayu_jati', tirus=0.010, kedalaman=0.012)
    prism(lingkaran(0.331, n, 0, c[1], a0), 0.008, material='kaca_bening', bevel=0)
    cincin(lingkaran(0.120, 24, 0, c[1]), lingkaran(0.098, 24, 0, c[1]), 0.034, material='kayu_jati', tirus=0.003, kedalaman=0.004)
    for i in range(4):
        a = math.radians(45 + 90 * i)
        bilah_antara((0.112 * math.cos(a), c[1] + 0.112 * math.sin(a)), (0.332 * math.cos(a), c[1] + 0.332 * math.sin(a)), 0.022, 0.030, 0, 'kayu_jati', 0.003)


@jendela('jendela_lengkung', 'Jendela Lengkung Kipas', 1.0, 1.7, 0.6, 3400000, ['klasik', 'tropis'], ['lengkung', 'kolonial'], effects=dict(beauty=7))
def _(w, h):
    n, zs, z0 = 20, 1.17, 0.045
    pusat = (0, zs)
    pelat_lubang(w, h, bentuk_lengkung(0.485, zs, 0.004, n), 0.15, (0, 0.9), material='cat_putih')
    cincin(bentuk_lengkung(0.488, zs, 0.0, n), bentuk_lengkung(0.432, zs, 0.052, n), 2 * D, material='kayu_putih', tirus=0.010, kedalaman=0.014)
    ambang_jendela(w, 'teraso', 0.045, 0.030)
    lembar = bentuk_lengkung(0.438, zs, 0.046, n)
    prism(lembar, 0.008, material='kaca_bening', bevel=0)
    m, t = 'kayu_putih', 0.044
    balok((0.88, 0.075, 0.055), (0, 0, zs - 0.0275), m, bevel=0.006, grain=0)
    balok((0.045, t + 0.012, zs - 0.07), (0, 0, 0.05), m, bevel=0.005, grain=2)
    for s in (-1, 1):
        kisi_persegi(0.41, zs - 0.08, s * 0.227, 0.052, 0, 2, 4, m, 0.018, 0.030)
    busur_pelat(*pusat, 0.001, 0.085, 0, 180, t, 0, 12, m)
    busur_pelat(*pusat, 0.250, 0.270, 0, 180, 0.030, 0, 18, m)
    for i in range(1, 6):
        a = math.pi * i / 6
        bilah_antara((0.08 * math.cos(a), zs + 0.08 * math.sin(a)), (0.437 * math.cos(a), zs + 0.437 * math.sin(a)), 0.018, 0.034, 0, m, 0.002)
    prism([(-0.035, 1.575), (0.035, 1.575), (0.05, 1.69), (-0.05, 1.69)], 2 * D + 0.012, material='beton_halus', bevel=0.004)   # batu kunci


@jendela('jendela_boven_panjang', 'Jendela Boven Panjang Tiga Daun', 1.8, 0.45, 2.0, 1700000, ['minimalis', 'tropis', 'scandinavian'], ['boven', 'jungkit', 'ventilasi'], effects=dict(beauty=2, comfort=2))
def _(w, h):
    k, m = kusen(w, h, f=0.042, t_daun=0.032, buka=-1, bawah=True, material='baja_hitam', hias=False), 0.05
    lebar = (2 * k.lx + (m - 2 * TAKIK)) / 3   # jarak antar-sumbu tiang, termasuk takik
    xs = [-k.lx - (m / 2 - TAKIK) + lebar * i for i in range(4)]
    for x in xs[1:3]:
        tiang_jungkit(k, x, m, 'baja_hitam')
    for i in range(3):
        a, b = xs[i] + m / 2 - TAKIK + CELAH, xs[i + 1] - m / 2 + TAKIK - CELAH
        daun_jungkit(f'daun_{i + 1}', k, a, b, isi_kaca(k, 'kayu_jati'), 0.040, 'kayu_jati', 'baja_hitam', 35)


@jendela('jendela_jalusi_sirip', 'Jendela Jalusi Sirip Aluminium', 1.0, 1.25, 0.8, 2600000, ['minimalis', 'industrial'], ['jalusi', 'sirip', 'peneduh'], effects=dict(beauty=4, comfort=2))
def _(w, h):
    f, m = 0.045, 'aluminium'
    kusen_polos(w, h, f, m, hias=False)
    wi, hi, yk = w - 2 * f, h - 2 * f, 0.055
    lembar_kaca(wi, hi, 0, f, yk)
    for s in (-1, 1):
        bingkai(wi, hi, [(0, s * 0.003), (0.014, s * 0.003), (0.014, s * 0.010), (0.008, s * 0.018), (0, s * 0.018)], 0, f, yk, 'karet_hitam')
    n, yp = 8, -0.032
    jarak, r = hi / n, hi / n / 2 - 0.003
    elips = [(r * math.cos(a), 0.010 * math.sin(a)) for a in [2 * math.pi * i / 14 for i in range(14)]]
    for i in range(n):
        z = f + jarak * (i + 0.5)
        for s in (-1, 1):
            pasak(0.008, 0.012, (s * (wi / 2 - 0.004), yp, z), 'baja_hitam', 'x', 10)
        o = prism([(b, a) for a, b in elips], wi - 0.026, (0, yp, z), m, plane='yz', bevel=0.0, grain=0, smooth=60)
        moving(f'sirip_{i + 1}', [o], (0, yp, z), axis=(1, 0, 0), range=(0, -65))
    x = wi / 2 - 0.035
    pasak(0.004, 0.45, (x, D - 0.006, 0.35), m, seg=8)   # batang pemutar sisi dalam
    balok((0.03, 0.022, 0.03), (x, D - 0.008, 0.79), m, bevel=0.003)


def jendela_menonjol(w, h, denah, m, kaca='kaca_bening', alas=0.10, atap=0.20, nz=1, langit='genteng_beton'):
    """Jendela menonjol: denah = titik (x, y) dari kiri dinding ke kanan. Lantai, atap miring, tiang sudut, dan panel kaca tiap sisi."""
    f = 0.045
    kusen_polos(w, h, f, m, hias=False)
    a = [(-w / 2 + 0.004, -D + 0.01), *denah, (w / 2 - 0.004, -D + 0.01)]
    c = (0, -D)

    def besar(p, k):
        return [(x * k, c[1] + (y - c[1]) * k if y < -D else y) for x, y in p]
    prism(list(reversed(a)), alas, ZERO, m, plane='xy', bevel=0.006)
    prism(list(reversed(besar(a, 0.97))), 0.03, (0, 0, alas), m, plane='xy', bevel=0.003)
    zt = h - atap
    prism(list(reversed(besar(a, 0.985))), 0.045, (0, 0, zt - 0.045), m, plane='xy', bevel=0.004)
    pt = besar(a, 1.0)
    loft([(pt, zt), (pt, zt + 0.018), ([(x * 0.80, c[1] + 0.02 + (y - c[1]) * 0.12) for x, y in pt], h - 0.004)], material=langit, smooth=20)
    balok((w - 2 * f + 0.004, D + 0.10, 0.030), (0, (D + 0.10) / 2, alas), m, bevel=0.006, grain=0)   # ambang dalam
    for s in (-1, 1):
        kaki = max(0.004, alas - 0.09)
        prism([(D, kaki), (D + 0.012, kaki), (D + 0.085, alas - 0.012), (D + 0.085, alas), (D, alas)], 0.03, (s * (w / 2 - 0.16), 0, 0), m, plane='yz', bevel=0.003)
    z0, z1, d = alas + 0.03, zt - 0.045, besar(a, 0.93)
    for x, y in d[1:-1]:
        balok((0.055, 0.055, z1 - z0), (x, y, z0), m, bevel=0.012, grain=2)
    for p, q in zip(d, d[1:]):
        L, sudut = math.dist(p, q), math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))
        mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
        for z, t in ((z0, 0.05), (z1 - 0.045, 0.045)):
            balok((L - 0.02, 0.040, t), (mx, my, z), m, rot=(0, 0, sudut), grain=0)
        box((L - 0.03, 0.006, z1 - z0 - 0.07), (mx, my, z0 + 0.035), kaca, bevel=0, rot=(0, 0, sudut))
        for i in range(1, nz):
            balok((L - 0.03, 0.026, 0.018), (mx, my, z0 + (z1 - z0) * i / nz), m, rot=(0, 0, sudut), grain=0)
        if L > 0.8:
            balok((0.03, 0.034, z1 - z0 - 0.06), (mx, my, z0 + 0.03), m, rot=(0, 0, sudut), grain=2)
    return d


@jendela('jendela_sudut', 'Jendela Sudut Menyiku', 1.2, 1.5, 0.6, 4800000, ['minimalis', 'scandinavian'], ['sudut', 'menjorok', 'kaca'], effects=dict(beauty=7), thumb_az=12)
def _(w, h):
    jendela_menonjol(w, h, [(0, -D - 0.45)], 'baja_hitam', alas=0.07, atap=0.12, langit='atap_spandek')


@jendela('jendela_bay', 'Jendela Bay Bangku Baca', 1.8, 1.65, 0.45, 7200000, ['klasik', 'scandinavian'], ['bay', 'menjorok', 'bangku'], effects=dict(beauty=9, comfort=3), thumb_az=20)
def _(w, h):
    jendela_menonjol(w, h, [(-0.56, -D - 0.45), (0.56, -D - 0.45)], 'kayu_putih', alas=0.12, atap=0.24, nz=3)
    cushion((1.02, 0.36, 0.07), (0, -0.30, 0.15), 'kain_krem', puff=0.2, seg=6, edge=0.02)
    for x in (-0.62, 0.62):   # konsol penyangga
        prism([(-D + 0.004, 0.0), (-D - 0.24, 0.0), (-D - 0.22, 0.012), (-D + 0.004, 0.012)], 0.05, (x, 0, 0), 'kayu_putih', plane='yz', bevel=0.002)


@jendela('jendela_prancis', 'Jendela Prancis Berbalkon', 1.2, 2.2, 0.1, 5600000, ['klasik', 'scandinavian'], ['prancis', 'menjorok', 'balkon'], effects=dict(beauty=8))
def _(w, h):
    m, b = 'kayu_putih', 'baja_hitam'
    k = kusen(w, h, f=0.05, t_daun=0.038, bawah=True, material=m)
    ambang_jendela(w, 'marmer_putih', 0.05, 0.03)

    def alat(sx, tepi, z0, z1):   # espagnolet pada daun aktif
        if sx < 0:
            return []
        x, y = -0.004, D + 0.0085
        return [pasak(0.006, z1 - z0 - 0.10, (x, y + 0.006, z0 + 0.05), 'kuningan', seg=8), *[balok((0.022, 0.014, 0.025), (x, y + 0.006, z), 'kuningan', bevel=0.002) for z in (0.16, 0.55, 1.5, 1.98)],
                *handel_tuas(x, y, 0.95, 1, -1, 'kuningan', (0.026, 0.12), False)]
    pasang_daun(k, isi_kaca(k, m, nx=2, nz=5), True, 0.058, 0.20, 0.065, material=m, alat=alat, engsel_z=(0.1, 0.37, 0.63, 0.9))
    y = -D - 0.10   # pagar balkon dangkal
    for z in (0.16, 0.92):
        balok((w - 0.02, 0.022, 0.014), (0, y, z), b, bevel=0.002, grain=0)
        for s in (-1, 1):
            balok((0.014, 0.12, 0.014), (s * (w / 2 - 0.018), y + 0.055, z), b, bevel=0.001)
    for i in range(12):
        x = -w / 2 + 0.05 + (w - 0.10) * i / 11
        balok((0.010, 0.010, 0.75), (x, y, 0.172), b, bevel=0, grain=2)
    for i in range(3):
        x = -0.36 + 0.36 * i
        bunga((x, y - 0.008, 0.55), 0.055, 8, -1, 0.010, material=b)
        tube([(x + p, y - 0.004, 0.55 + q) for p, q in lingkaran(0.085, 18)], 0.005, b, seg=6, closed=True)


@jendela('jendela_sorong_tegak', 'Jendela Sorong Tegak', 0.8, 1.4, 0.8, 2100000, ['klasik', 'scandinavian'], ['sorong', 'sash'], effects=dict(beauty=4))
def _(w, h):
    f, m, rel, t = 0.055, 'kayu_putih', 0.024, 0.036
    g = f - TAKIK
    bingkai(w, h, [(0, -D), (f - 0.004, -D), (f, -D + 0.004), (f, -0.046), (g, -0.046), (g, -0.004), (f - 0.004, -0.004), (f - 0.004, 0.004), (g, 0.004), (g, 0.046), (f, 0.046), (f, D - 0.004), (f - 0.004, D), (0, D)], material=m)
    ambang_jendela(w, m, 0.04)
    lx, z0, z1, temu = w / 2 - g - 0.002, g + 0.003, h - g - 0.003, 0.045
    H = (z1 - z0 + temu) / 2

    def daun(za, y, nx, nz, hb, ha):
        p, lub = rangka_daun(-lx, lx, za, za + H, y, t, 0.050, [(za, hb), (za + H - ha, ha)], m)
        cx, z, wi, hi = lub[0]
        return p + lis_panel(wi, hi, cx, z, y, t, m, 0.010, 0.003) + [lembar_kaca(wi, hi, cx, z, y)] + kisi_persegi(wi, hi, cx, z, y, nx, nz, m, 0.016)
    daun(z1 - H, -rel, 3, 2, temu, 0.055)
    p = daun(z0, rel, 1, 1, 0.075, temu)
    muka = rel + t / 2
    for x in (-0.18, 0.18):
        p += [tube([(x - 0.035, muka, z0 + 0.045), (x - 0.03, muka + 0.018, z0 + 0.040), (x + 0.03, muka + 0.018, z0 + 0.040), (x + 0.035, muka, z0 + 0.045)], 0.005, 'kuningan', seg=6)]
    p += [balok((0.06, 0.024, 0.010), (0, rel, z0 + H), 'kuningan', bevel=0.002), pasak(0.010, 0.010, (0, rel, z0 + H + 0.010), 'kuningan', seg=10), balok((0.045, 0.010, 0.006), (0.018, rel, z0 + H + 0.018), 'kuningan', bevel=0.001)]
    moving('daun_bawah', p, (0, rel, z0), type='slide', axis=(0, 0, 1), range=(0, round(H - 0.09, 3)))


@jendela('jendela_teralis_tempa', 'Jendela Teralis Tempa', 1.2, 1.2, 0.9, 2300000, ['klasik', 'tropis', 'kampung'], ['teralis', 'keamanan'], effects=dict(beauty=4))
def _(w, h):
    f, b, y = 0.052, 'baja_hitam', -0.055
    kusen_polos(w, h, f)
    ambang_jendela(w)
    wi, hi, c = w - 2 * f, h - 2 * f, h / 2
    balok((0.05, 0.07, hi + 0.004), (0, 0.022, f - 0.002), bevel=0.004, grain=2)
    for s in (-1, 1):
        a = (wi - 0.05) / 2
        lembar_kaca(a, hi, s * (a + 0.05) / 2, f, 0.022)
        lis_panel(a, hi, s * (a + 0.05) / 2, f, 0.022, 0.044, lebar=0.014, dalam=0.003)
    for s in (-1, 1):   # rangka teralis dan jeruji
        balok((wi, 0.012, 0.014), (0, y, c + s * hi * 0.33 - 0.007), b, bevel=0.001, grain=0)
    for i in range(1, 10):
        x = -wi / 2 + wi * i / 10
        if i in (4, 5, 6):
            for z, q in ((f - 0.004, hi * 0.17 + 0.004), (c + hi * 0.33, hi * 0.17 + 0.004)):
                balok((0.012, 0.012, q), (x, y, z), b, bevel=0.001, grain=2)
        else:
            balok((0.012, 0.012, hi + 0.008), (x, y, f - 0.004), b, bevel=0.001, grain=2)
    tube([(p, y, c + q) for p, q in lingkaran(0.155, 24)], 0.007, b, seg=6, closed=True)
    bunga((0, y - 0.004, c), 0.085, 8, -1, 0.008, material=b, lebar=0.6)
    for i in range(8):
        a = math.radians(22.5 + 45 * i)
        bilah_antara((0.09 * math.cos(a), c + 0.09 * math.sin(a)), (0.155 * math.cos(a), c + 0.155 * math.sin(a)), 0.007, 0.006, y, b)
    for sx in (-1, 1):
        for sz in (-1, 1):
            ikal((sx * wi * 0.106, y, c + sz * hi * 0.265), 0.052, 90 if sz > 0 else -90, sx * sz, 1.3, 0.005, -1, material=b)
            ikal((sx * wi * 0.35, y - 0.012, c + sz * 0.11), 0.095, -90 if sz > 0 else 90, sx * sz, 1.5, 0.006, -1, material=b, n=18)


@jendela('jendela_papan_kampung', 'Jendela Papan Jeruji Kayu', 0.8, 1.0, 0.9, 680000, ['kampung', 'tropis'], ['papan', 'jeruji'], effects=dict(beauty=2))
def _(w, h):
    k = kusen(w, h, f=0.055, t_daun=0.026, buka=-1, bawah=True, hias=False)
    ambang_jendela(w)
    for i in range(1, 6):   # jeruji bubut
        x = -w / 2 + k.f + (w - 2 * k.f) * i / 6
        hi = h - 2 * k.f
        lathe([(0.009, 0), (0.009, hi * 0.12), (0.014, hi * 0.16), (0.008, hi * 0.20), (0.013, hi * 0.36), (0.015, hi * 0.5), (0.013, hi * 0.64), (0.008, hi * 0.80), (0.014, hi * 0.84), (0.009, hi * 0.88), (0.009, hi)], (x, 0.045, k.f), 'kayu_jati', seg=8)
    z0, z1, m = k.dasar + CELAH, k.atas - CELAH, 'kayu_pinus'
    for sx, nama in ((1, 'daun_kiri'), (-1, 'daun_kanan')):
        px = -sx * k.lx
        x0, x1 = sorted((px + sx * CELAH, -sx * 0.003))
        cx, y = (x0 + x1) / 2, k.muka + k.t
        p = papan(x1 - x0, z1 - z0, cx, z0, k.yd, 3, k.t, m, bevel=0.005)
        p += [balok((x1 - x0 - 0.07, 0.018, 0.06), (cx, y + 0.009, z), 'kayu_jati', bevel=0.003, grain=0) for z in (0.17, 0.76)]
        p += [bilah_antara((cx - sx * 0.11, 0.24), (cx + sx * 0.10, 0.75), 0.05, 0.016, y + 0.009, 'kayu_jati', 0.003)]
        if sx > 0:
            p += [balok((0.10, 0.014, 0.028), (-0.058, y + 0.007, 0.48), 'kayu_jati', bevel=0.003)]
        p += engsel(px, k, (0.165, 0.755), sx, 'baja_hitam', 0.07)
        daun_ayun(nama, p, px, k, sx, 105)


@jendela('jendela_poros_industri', 'Jendela Poros Petak Baja', 1.5, 1.5, 0.8, 3900000, ['industrial', 'minimalis'], ['poros', 'petak', 'baja'], effects=dict(beauty=6))
def _(w, h):
    f, m = 0.035, 'baja_hitam'
    kusen_polos(w, h, f, m, hias=False)
    wi, hi, nx, nz, e = w - 2 * f, h - 2 * f, 4, 4, 0.024
    px, pz = wi / nx, hi / nz
    xa, xb, za, zb = -px, px, f + pz, f + 3 * pz   # bukaan poros 2 x 2 petak
    for i in range(1, nx):
        x = -wi / 2 + px * i
        for z, q in ([(f, hi)] if i != 2 else [(f, pz), (zb, pz)]):
            balok((e, 0.045, q), (x, 0, z), m, bevel=0.002, grain=2)
    for j in range(1, nz):
        z = f + pz * j
        for x0, x1 in ([(-wi / 2, wi / 2)] if j != 2 else [(-wi / 2, xa), (xb, wi / 2)]):
            balok((x1 - x0, 0.040, e), ((x0 + x1) / 2, 0, z - e / 2), m, bevel=0.002, grain=0)
    for i in range(nx):
        for j in range(nz):
            if not (i in (1, 2) and j in (1, 2)):
                lembar_kaca(px - e, pz - e, -wi / 2 + px * (i + 0.5), f + pz * j + e / 2, 0, 'kaca_bening')
    W, H, zc = 2 * px - e - 0.008, 2 * pz - e - 0.008, f + 2 * pz
    p = bingkai(W, H, [(0, -0.016), (0.022, -0.016), (0.022, 0.016), (0, 0.016)], 0, zc - H / 2, 0, m)
    p += [balok((0.018, 0.030, H - 0.04), (0, 0, zc - H / 2 + 0.02), m, bevel=0.001, grain=2), balok((W - 0.04, 0.028, 0.018), (0, 0, zc - 0.009), m, bevel=0.001, grain=0)]
    p += [lembar_kaca(W - 0.044, H - 0.044, 0, zc - H / 2 + 0.022, 0)]
    p += [tube([(0.0, 0.014, zc - H / 2 + 0.012), (0.0, 0.05, zc - H / 2 + 0.014), (0.0, 0.055, zc - H / 2 + 0.05)], 0.005, 'stainless', seg=6)]
    for s in (-1, 1):
        pasak(0.007, 0.012, (s * (W / 2 + 0.003), 0, zc), 'stainless', 'x', 10)
    moving('panel', p, (0, 0, zc), axis=(1, 0, 0), range=(0, -55))


@jendela('jendela_patri', 'Jendela Kaca Patri Teratai', 0.6, 1.3, 0.9, 2750000, ['klasik', 'tropis'], ['patri', 'aksen'], effects=dict(beauty=8))
def _(w, h):
    f, t = 0.05, 0.012
    kusen_polos(w, h, f)
    ambang_jendela(w)
    wi, hi = w - 2 * f, h - 2 * f
    lis_panel(wi, hi, 0, f, 0, 0.05, lebar=0.016, dalam=0.003)
    b, z0 = 'kuningan', f + 0.016
    # kelopak teratai dari potongan kaca buram, latar kaca bening
    lembar_kaca(wi, hi, 0, f, 0, 'kaca_bening', 0.004)
    c = (0, 0.36)

    def mata(p, a, L, W, isi):
        a, n = math.radians(a), 6
        q = [(L * i / n, W / 2 * math.sin(math.pi * i / n) ** 0.8 if 0 < i < n else 0) for i in range(n + 1)]
        q = q + [(u, -v) for u, v in reversed(q[1:-1])]
        q = [(p[0] + u * math.cos(a) - v * math.sin(a), p[1] + u * math.sin(a) + v * math.cos(a)) for u, v in q]
        prism(q, 0.007, material=isi, bevel=0)
        tube([(x, 0, z) for x, z in q], 0.0042, b, seg=5, closed=True)
    for a, L, W in ((90, 0.27, 0.115), (52, 0.24, 0.095), (128, 0.24, 0.095), (18, 0.21, 0.075), (162, 0.21, 0.075)):
        mata(c, a, L, W, 'kaca_buram')
    for i in range(3):   # riak air
        z = 0.31 - 0.07 * i
        tube([(x, 0, z + 0.012 * math.sin(x * 26 + i * 2)) for x in [-0.246 + 0.492 * j / 12 for j in range(13)]], 0.0042, b, seg=5)
    zm = 0.93
    tube([(x, 0, zm + z) for x, z in lingkaran(0.13, 24)], 0.0045, b, seg=5, closed=True)
    prism(lingkaran(0.128, 24, 0, zm), 0.007, material='kaca_buram', bevel=0)
    for i in range(12):
        a = math.radians(30 * i)
        ca, sa = math.cos(a), math.sin(a)
        R = min((wi / 2 - 0.012) / abs(ca) if abs(ca) > 1e-6 else 9, (h - f - 0.012 - zm) / sa if sa > 1e-6 else (zm - 0.66) / -sa if sa < -1e-6 else 9)
        bilah_antara((0.13 * ca, zm + 0.13 * sa), (R * ca, zm + R * sa), 0.007, t - 0.003, 0, b)
    balok((wi - 0.02, t, 0.008), (0, 0, 0.655), b, bevel=0.001, grain=0)


# ---------------------------------------------------------------- skylight (diletakkan di atas pelat atap datar)

@asset('skylight_kubah', 'Skylight Kubah', 'skylight', placement='floor', price=3600000, styles=['minimalis', 'scandinavian'], tags=['skylight', 'atap', 'cahaya'], effects=dict(beauty=4), thumb_el=30)
def _():
    n, a = 32, 0.5
    bingkai_datar(1.1, 1.1, 0.10, 0.16, 'beton_halus')
    bingkai_datar(1.16, 1.16, 0.10, 0.035, 'aluminium', 0.16)

    def ring(k, r):   # superelips: persegi bulat di tepi menjadi lingkaran di puncak
        e = 2 / (2 + 3 * k)
        return [(r * math.copysign(abs(math.cos(t)) ** e, math.cos(t)), r * math.copysign(abs(math.sin(t)) ** e, math.sin(t))) for t in [2 * math.pi * i / n for i in range(n)]]
    luar = [(ring(1 - i / 7, a * math.cos(math.pi / 2 * i / 7.6)), 0.195 + 0.30 * math.sin(math.pi / 2 * i / 7.6)) for i in range(8)]
    loft(luar, material='kaca_buram', caps=(False, True), smooth=70)
    loft([(ring(1, a + 0.035), 0.19), (ring(1, a + 0.035), 0.203), (ring(1, a - 0.01), 0.206)], material='karet_hitam')
    for sx in (-1, 1):
        for sy in (-1, 1):
            pasak(0.014, 0.008, (sx * 0.545, sy * 0.545, 0.195), 'stainless', seg=8)


def bingkai_datar(w, d, tebal, tinggi, material, z=0.0):
    """Bingkai persegi mendatar berlubang."""
    o = cincin([(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)], [(-w / 2 + tebal, -d / 2 + tebal), (w / 2 - tebal, -d / 2 + tebal), (w / 2 - tebal, d / 2 - tebal), (-w / 2 + tebal, d / 2 - tebal)],
               tinggi, material=material)
    o.data.transform(Matrix.Translation((0, 0, z + tinggi / 2)) @ Matrix.Rotation(math.radians(90), 4, 'X'))
    return o


@asset('skylight_pelana', 'Skylight Pelana Kaca', 'skylight', placement='floor', price=5900000, styles=['industrial', 'minimalis', 'klasik'], tags=['skylight', 'atap', 'cahaya'], effects=dict(beauty=6), thumb_el=26)
def _():
    L, W, z0, H, m = 1.8, 1.1, 0.18, 0.42, 'baja_hitam'
    bingkai_datar(L, W, 0.09, z0, 'beton_halus')
    bingkai_datar(L + 0.04, W + 0.04, 0.10, 0.02, m, z0)
    zb, hy = z0 + 0.02, W / 2 - 0.03
    lereng, panjang = math.degrees(math.atan2(H, hy)), math.hypot(H, hy)
    balok((L - 0.02, 0.05, 0.04), (0, 0, zb + H - 0.02), m, bevel=0.006, grain=0)
    n = 5
    for s in (-1, 1):
        def miring(o, naik=0.0):   # letakkan benda datar (sepanjang Y) pada lereng
            o.data.transform(Matrix.Translation((0, s * hy, zb)) @ Matrix.Rotation(math.radians(-lereng * s), 4, 'X') @ Matrix.Translation((0, -s * panjang / 2, naik)))
            return o
        for i in range(n + 1):
            x = -L / 2 + 0.03 + (L - 0.06) * i / n
            o = miring(balok((0.03, panjang, 0.034), ZERO, m, bevel=0.003, grain=1))
            o.location = (x, 0, 0)
        miring(box((L - 0.06, panjang - 0.01, 0.008), ZERO, 'kaca_bening', bevel=0), 0.014)
        balok((L - 0.02, 0.03, 0.035), (0, s * hy, zb), m, bevel=0.003, grain=0)
    for sx in (-1, 1):   # muka segitiga
        x = sx * (L / 2 - 0.03)
        prism([(-hy + 0.02, zb + 0.01), (hy - 0.02, zb + 0.01), (0, zb + H - 0.01)], 0.008, (x, 0, 0), 'kaca_bening', plane='yz', bevel=0)
        balok((0.026, 0.026, H - 0.01), (x, 0, zb), m, bevel=0.002, grain=2)
