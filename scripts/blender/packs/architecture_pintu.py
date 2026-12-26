"""Pintu gelombang penuh (14)."""
from architecture_ragam import *


def pintu(id, nama, w, h, harga, gaya, tags=(), **ex):
    """Dekorator pintu: mengisi opening, titik lewat, dan collider tiang."""
    ex = dict(thumb_az=24, thumb_el=12, effects=dict(beauty=3)) | ex

    def deco(fn):
        def bangun():
            opening(w, h, 0, 0.15)
            f = fn(w, h) or 0.05
            collider_tiang(w, h, f)
            lewat()
        asset(id, nama, 'pintu', placement='opening', price=harga, styles=gaya, tags=['pintu', *tags], **ex)(bangun)
        return fn
    return deco


def tuas_dua_sisi(k, z=1.02, m=0.05, logam='stainless', **kw):
    def f(sx, tepi, z0, z1):
        x = tepi - sx * m
        return [q for s in (-1, 1) for q in handel_tuas(x, k.yd + s * k.t / 2, z, s, -sx, logam, **kw)]
    return f


@pintu('pintu_kaca_dorong_ganda', 'Pintu Dorong Kaca Ganda', 1.6, 2.2, 9200000, ['minimalis', 'industrial'], ['kaca', 'dorong', 'toko'])
def _(w, h):
    k = kusen(w, h, f=0.045, t_daun=0.044, material='stainless', hias=False)
    ambang(k, 'granit_abu', 0.010)

    def isi(lub, sx):
        cx, z, wi, hi = lub[0]
        q = lis_panel(wi, hi, cx, z, k.yd, k.t, 'stainless', 0.008, 0.005) + [lembar_kaca(wi, hi, cx, z, k.yd, t=0.010)]
        return q + [balok((wi + 0.02, 0.016, 0.05), (cx, k.yd, 1.02), 'stainless', bevel=0.003, grain=0)]

    def alat(sx, tepi, z0, z1):
        x, p = tepi - sx * 0.045, []
        p += handel_tarik(x, k.yd - k.t / 2, 0.62, 1.55, -1, 'stainless', 0.013, 0.05)
        p += handel_tarik(x, D, 0.82, 1.32, 1, 'stainless', 0.013, 0.05)
        c = -sx * 0.50   # penutup pintu hidrolik: badan pada daun, lengan terlipat
        p += [balok((0.24, 0.045, 0.055), (c, D + 0.0225, z1 - 0.075), 'aluminium', bevel=0.006), pasak(0.012, 0.012, (c + sx * 0.07, D + 0.022, z1 - 0.022), 'aluminium'),
              balok((0.20, 0.018, 0.006), (c - sx * 0.02, D + 0.022, z1 - 0.012), 'baja_hitam', bevel=0.001)]
        return p
    pasang_daun(k, isi, True, 0.05, 0.16, 0.08, material='stainless', logam='stainless', alat=alat, lis=False, engsel_z=(0.08, 0.5, 0.92))
    return k.f


@pintu('pintu_jati_ukir', 'Pintu Jati Ukir Sulur', 1.0, 2.2, 12500000, ['klasik', 'tropis'], ['jati', 'ukir', 'utama'], effects=dict(beauty=10), preview=True)
def _(w, h):
    k = kusen(w, h, f=0.065, t_daun=0.044)
    ambang(k, 'kayu_jati', 0.012)

    def isi(lub, sx):
        p = []
        for i, (cx, z, wi, hi) in enumerate(lub):
            p += lis_panel(wi, hi, cx, z, k.yd, k.t, lebar=0.018)
            p.append(persegi_berundak(wi, hi, [(0, -0.009), (0, 0.009)], cx, z, k.yd))
            for s in (-1, 1):
                y = k.yd + s * 0.009
                if i == 1:
                    p += [ikal((cx + d * wi * 0.28, y, z + hi / 2), 0.045, 180 if d > 0 else 0, d, 1.3, 0.006, s) for d in (-1, 1)] + bunga((cx, y, z + hi / 2), 0.05, 8, s)
                    p += [kelopak((cx + d * wi * 0.36, y, z + hi / 2 + e * 0.03), 90 - d * (90 - e * 25), 0.075, 0.03, 0.009, s) for d in (-1, 1) for e in (-1, 1)]
                else:
                    p += sulur(cx, z + hi / 2, y, s, wi, hi)
        return p
    pasang_daun(k, isi, tiang=0.10, bawah=0.17, atas=0.11, tengah=[(0.78, 0.08), (1.04, 0.08)], alat=tuas_dua_sisi(k, 1.02, 0.055, 'kuningan'), engsel_z=(0.1, 0.37, 0.64, 0.9))
    return k.f


@pintu('pintu_koboi', 'Pintu Koboi Krepyak', 0.9, 2.1, 1450000, ['klasik', 'industrial'], ['ayun', 'dapur', 'krepyak'], effects=dict(beauty=2))
def _(w, h):
    f, m, t = 0.05, 'kayu_mahoni', 0.032
    kusen_polos(w, h, f, m, 'LRT')
    lx = w / 2 - f
    for sx, nama in ((1, 'daun_kiri'), (-1, 'daun_kanan')):
        px, z0, z1 = -sx * lx, 0.55, 1.42
        x0, x1 = sorted((px + sx * 0.033, -sx * 0.004))
        cx, wi = (x0 + x1) / 2, x1 - x0 - 0.13
        p, lub = rangka_daun(x0, x1, z0, z1, 0, t, 0.065, [(z0, 0.08), (z1 - 0.06, 0.06)], m)
        c, z, wi, hi = lub[0]
        p += krepyak(wi + 0.004, z, z + hi, c, 0, 14, m, 0.045, 0.007, 45)
        n, L = 12, x1 - x0   # mahkota bergelombang, tinggi di sisi engsel
        atas = [(x0 + L * i / n, 0.05 + 0.055 * math.cos(math.pi * (i / n if sx > 0 else 1 - i / n)) + 0.012 * math.sin(2 * math.pi * i / n) * sx) for i in range(n + 1)]
        p.append(prism([(x1, 0), (x0, 0)] + atas, t, (0, 0, z1), m, bevel=0.003))
        p += [balok((0.05, 0.003, 0.14), (-sx * 0.045, s * (t / 2 + 0.0015), 0.98), 'kuningan', bevel=0.001) for s in (-1, 1)]
        for z in (z0 + 0.09, z1 - 0.12):   # engsel pegas dua arah
            cyl(0.0095, 0.12, (px + sx * 0.021, 0, z - 0.04), 'kuningan', seg=12, bevel=0.002)
            balok((0.014, 0.014, 0.09), (px + sx * 0.007, 0, z - 0.025), 'kuningan', bevel=0.001)
            p.append(balok((0.003, 0.028, 0.09), (px + sx * 0.0325, 0, z - 0.025), 'kuningan', bevel=0))
        moving(nama, p, (px + sx * 0.021, 0, 0), axis=(0, 0, 1), range=(0, 85 * sx))
    return f


@pintu('pintu_kasa', 'Pintu Kasa Nyamuk', 0.9, 2.1, 780000, ['scandinavian', 'kampung', 'tropis'], ['kasa', 'nyamuk', 'dapur'], effects=dict(comfort=2, beauty=1))
def _(w, h):
    m = 'kayu_pinus'
    k = kusen(w, h, f=0.05, t_daun=0.032, buka=-1, material=m)

    def isi(lub, sx):
        p = []
        for i, (cx, z, wi, hi) in enumerate(lub):
            p += [kasa(wi + 0.01, hi + 0.01, cx, z - 0.005, k.yd)] + lis_panel(wi, hi, cx, z, k.yd, k.t, m, 0.010, 0.003)
            if i == 0:
                p += [bilah_antara((cx - e * wi / 2, z), (cx + e * wi / 2, z + hi), 0.032, 0.022 - (0.004 if e < 0 else 0), k.yd, m) for e in (-1, 1)]
            else:   # siku hias sudut atas
                p += [busur_pelat(cx + e * (wi / 2 - 0.14), z + hi - 0.14, 0.128, 0.146, 0 if e > 0 else 90, 90 if e > 0 else 180, 0.018, k.yd, 8, m) for e in (-1, 1)]
        return p

    def alat(sx, tepi, z0, z1):
        p = []
        for s, y in ((-1, k.muka), (1, k.muka + k.t)):
            p += [tube([(tepi - 0.04, y, 0.98), (tepi - 0.04, y + s * 0.03, 0.99), (tepi - 0.04, y + s * 0.032, 1.05), (tepi - 0.04, y + s * 0.03, 1.11), (tepi - 0.04, y, 1.12)], 0.005, 'baja_hitam', seg=6)]
        return p
    pasang_daun(k, isi, tiang=0.075, bawah=0.13, atas=0.09, tengah=[(0.86, 0.08)], material=m, logam='baja_hitam', alat=alat, engsel_z=(0.1, 0.5, 0.9), tinggi_engsel=0.07)
    return k.f


@pintu('pintu_rolling', 'Rolling Door Ruko', 2.8, 2.6, 6900000, ['industrial', 'minimalis'], ['rolling', 'garasi', 'ruko'], thumb_el=6, effects=dict(beauty=0))
def _(w, h):
    f, m = 0.055, 'baja_putih'
    bingkai(w, h, [(0, -D), (f - 0.003, -D), (f, -D + 0.003), (f, -0.018), (f - 0.03, -0.018), (f - 0.03, 0.018), (f, 0.018), (f, D - 0.003), (f - 0.003, D), (0, D)], material=m, sisi='LRT')
    wi, zb = w - 2 * f, h - f - 0.31
    for y in (-1, 1):   # kotak gulungan berongga
        balok((wi + 0.004, 0.012, 0.315), (0, y * (D - 0.008), zb), m, bevel=0.003, grain=0)
        balok((wi + 0.004, 0.052, 0.012), (0, y * 0.049, zb), m, bevel=0.002, grain=0)
        for i in range(1, 6):
            balok((0.006, 0.003, 0.29), (-wi / 2 + wi * i / 6, y * (D - 0.001), zb + 0.012), 'aluminium', bevel=0)
    n = 11
    tinggi, lebar = (zb + 0.03) / n, w - 2 * (f - 0.03) - 0.012
    for i in range(n):
        z0, t = 0.006 + tinggi * i, tinggi / 3
        muka = [q for j in range(3) for q in ((-0.004, z0 + t * j + 0.001), (-0.011, z0 + t * j + 0.012), (-0.011, z0 + t * (j + 1) - 0.014), (-0.004, z0 + t * (j + 1) - 0.003))]
        p = [prism(muka + [(y + 0.0035, z) for y, z in reversed(muka)], lebar, ZERO, 'aluminium', plane='yz', bevel=0, grain=0)]
        if i == 0:
            p += [balok((wi - 0.012, 0.030, 0.055), (0, -0.002, 0.004), 'baja_hitam', bevel=0.003, grain=0)]
            p += [balok((0.12, 0.012, 0.05), (x, -0.020, 0.10), 'baja_hitam', bevel=0.004) for x in (-0.6, 0.6)]
        if i == 3:
            p += [pasak(0.026, 0.010, (0, -0.015, z0 + t * 1.5), 'stainless', 'y', 16), balok((0.004, 0.003, 0.016), (0, -0.0205, z0 + t * 1.5 - 0.008), 'baja_hitam', bevel=0),
                  balok((0.34, 0.008, 0.014), (0, -0.013, z0 + t * 1.5 - 0.007), 'stainless', bevel=0.002)]
        shift(p, (0, 0.0009 * (i - n / 2), 0))
        moving(f'bilah_{i + 1}', p, (0, 0, z0), type='slide', axis=(0, 0, 1), range=(0, round(zb + 0.045 - z0, 3)))
    return f


@pintu('pintu_geser_teleskopik', 'Pintu Geser Tiga Daun Oak', 2.4, 2.2, 8800000, ['scandinavian', 'minimalis'], ['geser', 'kaca', 'oak'], effects=dict(beauty=6))
def _(w, h):
    f, m, rel, t, lap = 0.045, 'kayu_oak', 0.044, 0.032, 0.06
    g = f - TAKIK
    bingkai(w, h, [(0, -D), (f - 0.003, -D), (f, -D + 0.003), (f, -0.066), (g, -0.066), (g, 0.066), (f, 0.066), (f, D - 0.003), (f - 0.003, D), (0, D)], material=m, sisi='LRT')
    balok((w - 2 * f + 0.004, 2 * D - 0.006, 0.012), ZERO, 'aluminium', bevel=0.002, grain=0)
    for y in (-rel, 0, rel):
        balok((w - 2 * f + 0.004, 0.005, 0.006), (0, y, 0.0115), 'stainless', bevel=0)
    lx = w / 2 - g - 0.002
    ws = (2 * lx + 2 * lap) / 3
    for i, y in enumerate((-rel, 0, rel)):
        x0 = -lx + i * (ws - lap)
        p, lub = rangka_daun(x0, x0 + ws, 0.020, h - g - 0.004, y, t, 0.062, [(0.020, 0.10), (h - g - 0.069, 0.065)], m)
        c, z, wi, hi = lub[0]
        p += lis_panel(wi, hi, c, z, y, t, m, 0.010, 0.003) + [lembar_kaca(wi, hi, c, z, y)] + kisi_persegi(wi, hi, c, z, y, 1, 4, m, 0.020, 0.020)
        if i == 2:
            xh = x0 + ws - 0.032
            p += [balok((0.026, 0.0025, 0.20), (xh, y + s * (t / 2 + 0.001), 0.95), 'baja_hitam', bevel=0.001) for s in (-1, 1)]
            p += [balok((0.012, 0.022, 0.16), (xh, y + t / 2 + 0.011, 0.97), 'baja_hitam', bevel=0.003)]
        if i:
            moving(f'daun_{i}', p, (x0 + ws, y, 0), type='slide', axis=(-1, 0, 0), range=(0, round(i * (ws - lap) - 0.05 * (i == 2) - 0.02, 3)))
    return f


@pintu('pintu_gudang_geser', 'Pintu Gudang Geser Rel Luar', 0.8, 2.1, 4300000, ['industrial', 'scandinavian'], ['geser', 'rel', 'menjorok'], effects=dict(beauty=5))
def _(w, h):
    m, b, f, y = 'kayu_pinus', 'baja_hitam', 0.05, -D - 0.034
    kusen_polos(w, h, f, m, 'LRT')
    W, t, z0, z1, depan = 0.88, 0.036, 0.012, 2.12, y - 0.018
    p = papan(W, z1 - z0, 0, z0, y, 6, t - 0.012, m, bevel=0.004)
    p += [balok((W, 0.012, 0.12), (0, depan + 0.006, z), m, grain=0) for z in (z0, 0.98, z1 - 0.12)]
    p += [balok((0.10, 0.012, z1 - z0 - 0.24), (s * (W / 2 - 0.05), depan + 0.0062, z0 + 0.12), m, grain=2) for s in (-1, 1)]
    p += [bilah_antara((-W / 2 + 0.15, a + 0.05), (W / 2 - 0.15, c - 0.05), 0.095, 0.0115, depan + 0.0065, m, 0.002) for a, c in ((z0 + 0.12, 0.98), (1.10, z1 - 0.12))]
    zr = 2.185
    for s in (-1, 1):   # gantungan beroda
        x = s * 0.30
        p += [balok((0.045, 0.006, 0.36), (x, depan - 0.003, 1.90), b, bevel=0.001), balok((0.045, 0.006, 0.05), (x, depan - 0.003, 2.255), b, bevel=0.001),
              cyl(0.038, 0.014, (x, y, zr + 0.045 + 0.0385), b, seg=20, axis='y', bevel=0.002), pasak(0.009, 0.040, (x, y - 0.008, zr + 0.0835), 'stainless', 'y', 8)]
        p += [pasak(0.009, 0.006, (x, depan - 0.008, z), 'stainless', 'y', 6) for z in (1.95, 2.06)]
    p += handel_tarik(-W / 2 + 0.05, depan, 0.92, 1.26, -1, b, 0.009, 0.05)
    balok((1.84, 0.008, 0.045), (0.36, y, zr), b, bevel=0.001, grain=0)
    for x in (-0.46, 0.02, 0.52, 0.90, 1.18):
        cyl(0.011, 0.040, (x, y + 0.024, zr + 0.022), b, seg=10, axis='y', bevel=0)
        pasak(0.010, 0.007, (x, y - 0.0065, zr + 0.022), b, 'y', 6)
    for x in (-0.545, 1.265):
        balok((0.02, 0.03, 0.05), (x, y, zr + 0.04), 'karet_hitam', bevel=0.003)
    moving('daun', p, (0, y, 0), type='slide', axis=(1, 0, 0), range=(0, 0.80))
    return f


@pintu('pintu_minimalis_alur', 'Pintu Minimalis Alur Mendatar', 0.8, 2.1, 2700000, ['minimalis', 'scandinavian'], ['walnut', 'kamar'])
def _(w, h):
    k = kusen(w, h, f=0.042, t_daun=0.040, material='kayu_walnut', hias=False)
    ambang(k, 'aluminium', 0.006)
    x0, x1, z1, m = -k.lx + CELAH, k.lx - CELAH, k.atas - CELAH, 'kayu_walnut'
    p, H, xs = [], z1 - k.dasar, x1 - 0.17
    n = 8
    for i in range(n):   # papan mendatar beralur dengan sisipan logam tiap dua papan
        p.append(balok((xs - x0 - 0.006, k.t, H / n - (0.007 if i % 2 else 0)), ((x0 + xs - 0.006) / 2, k.yd, k.dasar + H / n * i), m, bevel=0.0025, grain=0))
        if i % 2 and i < n - 1:
            p.append(balok((xs - x0 - 0.008, k.t - 0.003, 0.008), ((x0 + xs - 0.006) / 2, k.yd, k.dasar + H / n * (i + 1) - 0.0075), 'aluminium', bevel=0))
    p += [balok((0.006, k.t - 0.003, H), (xs - 0.003, k.yd, k.dasar), 'aluminium', bevel=0), balok((x1 - xs, k.t, H), ((x1 + xs) / 2, k.yd, k.dasar), m, bevel=0.0025, grain=2)]
    for s in (-1, 1):   # handel persegi
        y = k.yd + s * k.t / 2
        p += [balok((0.018, 0.012, 0.46), (x1 - 0.06, y + s * 0.042, 0.82), 'baja_hitam', bevel=0.002)] + [balok((0.014, 0.038, 0.014), (x1 - 0.06, y + s * 0.019, z), 'baja_hitam', bevel=0.001) for z in (0.88, 1.21)]
        p += [pasak(0.013, 0.004, (x1 - 0.06, y + s * 0.002, 0.74), 'baja_hitam', 'y', 14)]
    p += engsel(-k.lx, k, (0.2, 1.0, 1.8), 1, 'baja_hitam')
    daun_ayun('daun', p, -k.lx, k, 1)
    return k.f


@pintu('pintu_krepyak_ganda', 'Pintu Krepyak Ganda Kolonial', 1.2, 2.2, 4600000, ['klasik', 'tropis', 'kampung'], ['krepyak', 'teras'], effects=dict(beauty=5, comfort=2))
def _(w, h):
    m = 'kayu_putih'
    k = kusen(w, h, f=0.055, t_daun=0.038, buka=-1, material=m)
    ambang(k, 'teraso', 0.012)

    def isi(lub, sx):
        p = []
        for i, (cx, z, wi, hi) in enumerate(lub):
            if i == 0:
                p += lis_panel(wi, hi, cx, z, k.yd, k.t, m) + [panel_timbul(wi, hi, cx, z, k.yd, 0.034, m)]
            else:
                p += krepyak(wi + 0.004, z, z + hi, cx, k.yd, round(hi / 0.047), m, 0.050, 0.007, 45) + [balok((0.012, 0.010, hi - 0.06), (cx, k.muka + k.t + 0.004, z + 0.03), m, bevel=0.002)]
        return p

    def alat(sx, tepi, z0, z1):
        x, y = tepi - sx * 0.036, k.muka + k.t
        return gerendel(x, y, 0.05, 0.20, 1, 'baja_hitam', -1) + (handel_tuas(x, y, 1.05, 1, -sx, 'baja_hitam', (0.034, 0.16)) + handel_tuas(x, k.muka, 1.05, -1, -sx, 'baja_hitam', (0.034, 0.16)) if sx > 0 else [])
    pasang_daun(k, isi, True, 0.072, 0.13, 0.085, [(0.62, 0.07), (1.34, 0.06)], m, (0.08, 0.36, 0.64, 0.92), 'baja_hitam', alat)
    return k.f


@pintu('pintu_belah_dua', 'Pintu Belah Dua Kupu', 0.85, 2.05, 3100000, ['scandinavian', 'kampung', 'klasik'], ['belah', 'dapur'], effects=dict(beauty=4))
def _(w, h):
    m = 'kayu_oak'
    k = kusen(w, h, f=0.05, t_daun=0.040, material=m)
    ambang(k, m, 0.010)

    def silang(lub, sx):
        cx, z, wi, hi = lub[0]
        p = papan(wi, hi, cx, z, k.yd, 5, 0.016, m)
        return p + [bilah_antara((cx - e * (wi / 2 - 0.004), z + 0.004), (cx + e * (wi / 2 - 0.004), z + hi - 0.004), 0.07, 0.034 - (0.004 if e < 0 else 0), k.yd, m, 0.003) for e in (-1, 1)]
    zb = 1.02
    pasang_daun(k, silang, tiang=0.095, bawah=0.14, atas=0.09, material=m, logam='baja_hitam', z1=zb, nama='daun_bawah', engsel_z=(0.18, 0.82),
                alat=lambda sx, tepi, a, b: gerendel(tepi - 0.20, D, 0.93, 0.12, 1, 'baja_hitam', -1, True)
                + [balok((0.50, 0.022, 0.018), (0, k.yd - k.t / 2 - 0.009, zb - 0.020), m, bevel=0.004)])
    pasang_daun(k, isi_kaca(k, m, nx=2, nz=2, lebar=0.022), tiang=0.095, bawah=0.09, atas=0.095, material=m, logam='baja_hitam', z0=zb + 0.004, nama='daun_atas', engsel_z=(0.18, 0.82),
                alat=lambda sx, tepi, a, b: [q for s in (-1, 1) for q in handel_tuas(tepi - 0.05, k.yd + s * k.t / 2, 1.24, s, -1, 'baja_hitam', (0.036, 0.13), False)])
    return k.f


@pintu('pintu_papan_kampung', 'Pintu Papan Palang Kayu', 0.8, 2.0, 890000, ['kampung', 'tropis'], ['papan', 'palang'], effects=dict(beauty=2))
def _(w, h):
    m = 'kayu_pinus'
    k = kusen(w, h, f=0.06, t_daun=0.030, material='kayu_jati', hias=False)
    ambang(k, 'kayu_jati', 0.014)
    x0, x1, z1 = -k.lx + CELAH, k.lx - CELAH, k.atas - CELAH
    lebar = [0.19, 0.155, 0.17, 0.14]
    sk = (x1 - x0) / sum(lebar)
    p, x = [], x0
    for b in lebar:   # papan tak seragam
        p.append(balok((b * sk, k.t, z1 - k.dasar), (x + b * sk / 2, k.yd, k.dasar), m, bevel=0.005, grain=2))
        x += b * sk
    cx, W, yb = (x0 + x1) / 2, x1 - x0, D + 0.011
    p += [balok((W - 0.05, 0.022, 0.10), (cx, yb, z), 'kayu_jati', bevel=0.004, grain=0) for z in (0.22, 0.98, 1.68)]
    p += [bilah_antara((x0 + 0.09, a), (x1 - 0.09, b), 0.085, 0.020, yb, 'kayu_jati', 0.004) for a, b in ((0.35, 0.95), (1.11, 1.65))]
    p += [pasak(0.008, 0.005, (cx + dx * W, y, z), 'baja_hitam', 'y', 8) for z in (0.27, 1.03, 1.73) for dx in (-0.4, -0.13, 0.13, 0.4) for y in (D - k.t - 0.0025,)]
    # palang kayu pengunci: rumah pada daun
    for dx in (0.10, 0.24):
        p += [balok((0.030, 0.045, 0.09), (x1 - dx, D + 0.022 + 0.022, 0.985), 'kayu_jati', bevel=0.004)]
    p += [balok((0.34, 0.020, 0.045), (x1 - 0.185, D + 0.044, 1.008), 'kayu_jati', bevel=0.004, grain=0), pasak(0.009, 0.03, (x1 - 0.17, D + 0.065, 1.03), 'kayu_jati', 'y', 8)]
    xr, yr = x1 - 0.09, k.yd - k.t / 2   # gelang tarik besi
    p += [pasak(0.026, 0.005, (xr, yr - 0.0025, 1.10), 'baja_hitam', 'y', 14), sphere(0.010, (xr, yr - 0.010, 1.10), 'baja_hitam', seg=8),
          tube([(xr + 0.04 * math.sin(a), yr - 0.013, 1.062 + 0.04 * math.cos(a)) for a in [2 * math.pi * i / 14 for i in range(14)]], 0.0045, 'baja_hitam', seg=6, closed=True)]
    p += engsel(-k.lx, k, (0.225, 0.985, 1.685), 1, 'baja_hitam')
    daun_ayun('daun', p, -k.lx, k, 1)
    return k.f


@pintu('pintu_teralis_besi', 'Pintu Teralis Besi Tempa', 0.9, 2.1, 1950000, ['klasik', 'industrial'], ['teralis', 'keamanan', 'besi'])
def _(w, h):
    b = 'baja_hitam'
    k = kusen(w, h, f=0.045, t_daun=0.034, buka=-1, material=b, hias=False)

    def isi(lub, sx):
        p = []
        for i, (cx, z, wi, hi) in enumerate(lub):
            n = 7
            if i != 1:
                p += [balok((0.012, 0.012, hi + 0.006), (cx - wi / 2 + wi * j / n, k.yd, z - 0.003), b, bevel=0.001, grain=2) for j in range(1, n)]
            if i == 0:
                p += [balok((wi + 0.01, 0.003, hi * 0.55), (cx, k.yd + 0.008, z), b, bevel=0)]
            elif i == 1:   # pita ikal
                for j in (-1, 1):
                    for e in (-1, 1):
                        p.append(ikal((cx + j * wi * 0.25 + e * 0.062, k.yd, z + hi / 2), 0.058, 180 if e > 0 else 0, e, 1.3, 0.0055, -1, material=b, n=16))
                p += [tube([(cx + x, k.yd, z + hi / 2 + q) for x, q in lingkaran(0.05, 16)], 0.0055, b, seg=6, closed=True)] + bunga((cx, k.yd - 0.003, z + hi / 2), 0.030, 6, -1, material='kuningan')
            else:
                for j in range(1, n):   # simpul puntir dan pasangan ikal hati
                    p.append(lathe([(0.004, 0), (0.013, 0.012), (0.013, 0.03), (0.004, 0.042)], (cx - wi / 2 + wi * j / n, k.yd, z + hi * 0.5), b, seg=8))
                for e in (-1, 1):
                    p.append(ikal((cx + e * wi * 0.32, k.yd - 0.012, z + hi - 0.12), 0.075, 90, -e, 1.4, 0.0055, -1, material=b, n=16))
                    p.append(ikal((cx + e * wi * 0.32, k.yd - 0.012, z + 0.12), 0.075, -90, e, 1.4, 0.0055, -1, material=b, n=16))
        return p

    def alat(sx, tepi, z0, z1):
        p = [balok((0.09, 0.042, 0.13), (tepi - 0.055, k.yd, 0.96), b, bevel=0.003)]
        for s in (-1, 1):
            p += handel_tuas(tepi - 0.055, k.yd + s * 0.021, 1.05, s, -1, 'stainless', (0.03, 0.10), False)
        return p
    pasang_daun(k, isi, tiang=0.036, bawah=0.05, atas=0.036, tengah=[(0.88, 0.024), (1.10, 0.024)], material=b, logam=b, alat=alat, engsel_z=(0.1, 0.5, 0.9))
    return k.f


@pintu('pintu_bovenlicht', 'Pintu Jati Bovenlicht Kipas', 0.95, 2.7, 5400000, ['klasik', 'tropis', 'kampung'], ['jati', 'boven', 'kolonial'], effects=dict(beauty=7), preview=True)
def _(w, h):
    k = kusen(w, h, f=0.058, t_daun=0.040)
    ambang(k, 'granit_abu', 0.012)
    zt, tb = 2.10, 0.06
    prism([(-D, 0.004), (-D + 0.004, 0), (D - 0.004, 0), (D, 0.004), (D, tb - 0.012), (D - 0.014, tb), (-D + 0.014, tb), (-D, tb - 0.012)], w - 2 * k.f + 2 * TAKIK - 0.002, (0, 0, zt), plane='yz', bevel=0, grain=0)
    zi, wi, hi = zt + tb, w - 2 * k.f, h - k.f - zt - tb   # boven kipas
    lembar_kaca(wi, hi, 0, zi, 0, 'kaca_buram')
    lis_panel(wi, hi, 0, zi, 0, 0.05, lebar=0.016, dalam=0.003)
    c, n = (0, zi + 0.012), 7
    for r0, r1 in ((0.0, 0.075), (0.235, 0.255)):
        busur_pelat(*c, max(r0, 0.001), r1, 0, 180, 0.030, 0, 16, 'kayu_jati')
    for i in range(1, n):
        a = math.pi * i / n
        R = min(wi / 2 / abs(math.cos(a)) if abs(math.cos(a)) > 1e-6 else 9, (hi - 0.012) / math.sin(a))
        bilah_antara((c[0] + 0.07 * math.cos(a), c[1] + 0.07 * math.sin(a)), (c[0] + R * math.cos(a), c[1] + R * math.sin(a)), 0.016, 0.027, 0, 'kayu_jati')

    def isi(lub, sx):
        p = []
        for i, (cx, z, wd, hd) in enumerate(lub):
            if i == 1:
                p += isi_kaca(k, nx=2, nz=3)([(cx, z, wd, hd)], sx)
            else:
                p += lis_panel(wd, hd, cx, z, k.yd, k.t)
                p += [panel_timbul((wd - 0.004) / 2, hd, cx + s * (wd - 0.004) / 4, z, k.yd) for s in (-1, 1)]
        return p
    pasang_daun(k, isi, tiang=0.10, bawah=0.18, atas=0.10, tengah=[(0.88, 0.12)], z1=zt - 0.004, alat=tuas_dua_sisi(k, 1.0, 0.055, 'kuningan'), engsel_z=(0.1, 0.5, 0.9))
    return k.f


@pintu('pintu_pivot_besar', 'Pintu Pivot Bilah Walnut', 1.2, 2.4, 14500000, ['minimalis', 'tropis'], ['pivot', 'utama', 'walnut'], effects=dict(beauty=9))
def _(w, h):
    f, m, t = 0.04, 'baja_hitam', 0.05
    kusen_polos(w, h, f, m, 'LRT', hias=False)
    balok((w - 2 * f + 0.004, 0.10, 0.008), ZERO, m, bevel=0.002, grain=0)
    lx = w / 2 - f - 0.005
    p = [balok((2 * lx, t - 0.022, h - f - 0.020), (0, 0, 0.014), 'kayu_walnut', bevel=0.001, grain=2)]
    n = 17
    for s in (-1, 1):   # bilah tegak berselang tebal
        for i in range(n):
            x = -lx + 2 * lx * (i + 0.5) / n
            d = 0.011 if i % 3 else 0.007
            if s < 0 and abs(x - (lx - 0.14)) < 0.05:
                continue
            p.append(balok((2 * lx / n - 0.010, d, h - f - 0.020), (x, s * (t / 2 - 0.011 + d / 2), 0.014), 'kayu_walnut', bevel=0.002, grain=2))
    p += handel_tarik(lx - 0.14, -t / 2 + 0.011, 0.35, 2.05, -1, m, 0.016, 0.065) + handel_tarik(lx - 0.14, t / 2, 0.85, 1.35, 1, m, 0.012, 0.05)
    px = -lx + 0.22
    p += [pasak(0.03, 0.003, (px, 0, 0.0115), 'stainless', 'z', 16)]
    moving('daun', p, (px, 0, 0), axis=(0, 0, 1), range=(0, 88))
    return f
