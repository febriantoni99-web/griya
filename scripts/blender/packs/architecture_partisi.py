"""Partisi ruang (6). Berdiri di lantai, dua sisi sama baiknya."""
from architecture_ragam import *


def partisi(id, nama, harga, gaya, tags=(), **ex):
    ex = dict(effects=dict(beauty=5), thumb_az=26, thumb_el=12) | ex
    return asset(id, nama, 'partisi', price=harga, styles=gaya, tags=['partisi', 'penyekat', *tags], **ex)


@partisi('partisi_kisi_kayu', 'Partisi Kisi Bilah Kayu', 2400000, ['minimalis', 'scandinavian', 'tropis'], ['kisi', 'oak'])
def _():
    m, W, H = 'kayu_oak', 1.5, 2.7
    for z, t in ((0, 0.05), (H - 0.05, 0.05)):
        balok((W, 0.10, t), (0, 0, z), m, bevel=0.004, grain=0)
    n = 19
    for i in range(n):   # bilah berselang dalam-dangkal
        x = -W / 2 + 0.02 + (W - 0.04) * i / (n - 1)
        balok((0.026, 0.085 if i % 3 == 0 else 0.055, H - 0.10), (x, 0, 0.05), m, bevel=0.003, grain=2)
    for z in (0.92, 1.84):
        cyl(0.007, W - 0.04, (0, 0, z), 'baja_hitam', seg=8, axis='x', bevel=0)


@partisi('gebyok_jawa', 'Gebyok Jawa Ukir', 24500000, ['klasik', 'tropis'], ['gebyok', 'ukir', 'jati'], effects=dict(beauty=14), tri_budget=14000, preview=True, thumb_az=18)
def _():
    """Lebar 2,8 m: ambang tengah terbuka 0,95 m, dua sayap berpanel ukir, mahkota kerawang."""
    m, W, H, zb = 'kayu_jati', 2.8, 2.6, 2.08
    xs = (-1.36, -0.52, 0.52, 1.36)
    for x in xs:   # saka berumpak
        balok((0.16, 0.16, 0.10), (x, 0, 0), m, bevel=0.012)
        balok((0.085, 0.10, H - 0.10), (x, 0, 0.10), m, bevel=0.006, grain=2)
        for z in (0.10, 1.02, zb - 0.06):
            balok((0.11, 0.125, 0.035), (x, 0, z), m, bevel=0.008)
        for s in (-1, 1):
            kelopak((x, s * 0.05, 0.16), 90, 0.34, 0.07, 0.010, s)
            bunga((x, s * 0.05, zb + 0.16), 0.036, 6, s, 0.010, inti=False)
    for z, t in ((zb, 0.075), (H - 0.07, 0.07)):
        balok((W, 0.088, t), (0, 0, z), m, bevel=0.006, grain=0)
    balok((W + 0.10, 0.15, 0.035), (0, 0, H), m, bevel=0.010, grain=0)
    # mahkota bergelombang di atas balok
    n = 24
    puncak = [(-1.30 + 2.60 * i / n, H + 0.045 + 0.17 * math.exp(-((-1.30 + 2.60 * i / n) / 0.55) ** 2) + 0.022 * abs(math.sin(math.pi * 6 * i / n))) for i in range(n + 1)]
    prism([(1.30, H + 0.03), (-1.30, H + 0.03)] + puncak, 0.034, ZERO, m, bevel=0.004, grain=0)
    for s in (-1, 1):
        y = s * 0.017
        bunga((0, y, H + 0.125), 0.062, 10, s, 0.012)
        for e in (-1, 1):
            ikal((e * 0.17, y, H + 0.105), 0.042, 90, -e, 1.3, 0.006, s, n=14, seg=4)
            for d in (0.26, 0.42, 0.60, 0.80):
                kelopak((e * d, y, H + 0.032 + 0.07 * math.exp(-(d / 0.55) ** 2)), 90 - e * 80, 0.13, 0.036, 0.009, s)
    # kerawang antara dua balok
    for a, b in zip(xs, xs[1:]):
        x0, x1, k = a + 0.0425, b - 0.0425, 3 if b - a < 0.9 else 4
        w = (x1 - x0) / k
        for i in range(k):
            c, z = x0 + w * (i + 0.5), (zb + 0.075 + H - 0.07) / 2
            r = min(w, H - 0.07 - zb - 0.075) / 2
            cincin(lingkaran(r + 0.002, 14, c, z), lingkaran(r - 0.016, 14, c, z), 0.030, material=m)
            for q in range(4):
                a0, L = math.radians(45 + 90 * q), r - 0.010
                ps = [(L * u, 0.026 * v) for u, v in ((0, 0), (0.25, 0.75), (0.5, 1), (0.75, 0.7), (1, 0), (0.75, -0.7), (0.5, -1), (0.25, -0.75))]
                prism([(c + u * math.cos(a0) - v * math.sin(a0), z + u * math.sin(a0) + v * math.cos(a0)) for u, v in ps], 0.022, material=m, bevel=0)
        for i in range(k + 1):
            balok((0.014, 0.026, H - zb - 0.14), (x0 + w * i, 0, zb + 0.072), m, bevel=0.002, grain=2)
    for e in (-1, 1):   # sayap: panel ukir bawah, kisi atas
        cx, w = e * 0.94, 0.84 - 0.085
        for z, t in ((0.12, 0.07), (0.98, 0.06)):
            balok((w + 0.006, 0.06, t), (cx, 0, z), m, bevel=0.004, grain=0)
        z0, h0 = 0.19, 0.79
        bingkai(w, h0, [(0, -0.024), (0.006, -0.024), (0.022, -0.012), (0.022, 0.012), (0.006, 0.024), (0, 0.024)], cx, z0)
        persegi_berundak(w - 0.03, h0 - 0.03, [(0, -0.010), (0, 0.010)], cx, z0 + 0.015)
        for s in (-1, 1):
            sulur(cx, z0 + h0 / 2, s * 0.010, s, w - 0.06, h0 - 0.06, halus=14)
        z1, h1 = 1.04, zb - 1.04
        bingkai(w, h1, [(0, -0.024), (0.006, -0.024), (0.018, -0.014), (0.018, 0.014), (0.006, 0.024), (0, 0.024)], cx, z1)
        kisi_wajik(w - 0.02, h1 - 0.02, cx, z1 + 0.01, 0, 3, 4, m, 0.018, 0.022)
        # lengkung penghias ambang tengah
        g = [(e * 0.4775, zb), (e * 0.4775, zb - 0.34)] + [(e * (0.4775 - 0.40 * (1 - math.cos(t))), zb - 0.34 + 0.30 * math.sin(t) + 0.010 * math.sin(6 * t)) for t in [math.pi / 2 * i / 10 for i in range(1, 11)]] + [(e * 0.0775, zb)]
        prism(g, 0.030, ZERO, m, bevel=0.004, grain=0)
        for s in (-1, 1):
            ikal((e * 0.415, s * 0.015, zb - 0.070), 0.045, -90, e, 1.3, 0.006, s, n=14, seg=4)
            kelopak((e * 0.355, s * 0.015, zb - 0.040), 90 + e * 86, 0.18, 0.042, 0.010, s)
            kelopak((e * 0.452, s * 0.015, zb - 0.135), -90, 0.14, 0.034, 0.010, s)
    for e in (-1, 1):
        collider((0.96, 0.14, H), (e * 0.94, 0, 0))
    interact('lewat', 'open_door', (0, -0.6, 0), 180, 'stand')


@partisi('partisi_rak_pemisah', 'Rak Pemisah Ruang Tangga', 3900000, ['scandinavian', 'industrial', 'minimalis'], ['rak', 'pajangan'])
def _():
    m, b, W, H, dl = 'kayu_oak', 'baja_hitam', 1.6, 2.0, 0.32
    for x in (-W / 2 + 0.012, -0.27, 0.27, W / 2 - 0.012):   # rangka baja persegi
        for s in (-1, 1):
            balok((0.024, 0.024, H), (x, s * (dl / 2 - 0.012), 0), b, bevel=0.002, grain=2)
        for z in (0.05, H - 0.024):
            balok((0.024, dl - 0.048, 0.024), (x, 0, z), b, bevel=0.001, grain=1)
    papan_ = [(-0.80, 0.27, 0.10), (-0.27, 0.80, 0.46), (-0.80, -0.27, 0.62), (-0.27, 0.80, 0.90), (-0.80, 0.27, 1.12), (0.27, 0.80, 1.32), (-0.80, 0.27, 1.56), (-0.80, 0.80, 1.90)]
    for a, c, z in papan_:
        balok((c - a - 0.026, dl - 0.052, 0.028), ((a + c) / 2, 0, z), m, bevel=0.003, grain=0)
        for s in (-1, 1):
            balok((c - a, 0.012, 0.020), ((a + c) / 2, s * (dl / 2 - 0.012), z + 0.004), b, bevel=0.001, grain=0)
        surface(a + 0.03, -dl / 2 + 0.03, c - 0.03, dl / 2 - 0.03, z + 0.028)
    for x, z, h in ((0.535, 0.488, 0.40), (-0.535, 1.148, 0.40)):   # dua kotak tertutup dengan pintu dorong
        for s in (-1, 1):
            balok((0.50, 0.018, h), (x, s * (dl / 2 - 0.036), z), m, bevel=0.003, grain=0)
            pasak(0.020, 0.006, (x + 0.18, s * (dl / 2 - 0.026), z + h / 2), b, 'y', 14)
    for x, z, w, t, r in ((-0.60, 0.65, 0.030, 0.24, 0), (-0.565, 0.65, 0.026, 0.22, 0), (-0.53, 0.65, 0.035, 0.25, 0), (-0.485, 0.65, 0.028, 0.21, 9), (0.42, 1.35, 0.032, 0.23, 0), (0.46, 1.35, 0.028, 0.25, 0), (0.50, 1.35, 0.036, 0.22, 0)):
        balok((w, 0.17, t), (x, 0, z), 'kain_hijau' if t > 0.23 else 'kain_krem', bevel=0.002, rot=(0, r, 0))
        balok((w - 0.006, 0.164, t - 0.008), (x, 0.0045, z + 0.004), 'kertas', bevel=0, rot=(0, r, 0))
    for x in (-W / 2 + 0.012, -0.27, 0.27, W / 2 - 0.012):
        for s in (-1, 1):
            pasak(0.016, 0.006, (x, s * (dl / 2 - 0.012), 0), 'karet_hitam', seg=10)


@partisi('partisi_kaca_lipat', 'Partisi Kaca Lipat Setengah Buka', 7800000, ['minimalis', 'industrial'], ['kaca', 'lipat', 'rel'], thumb_el=20)
def _():
    """Empat panel pada rel atas dan bawah dalam pose zigzag; bentang rel 2,6 m, sisi kanan terbuka."""
    b, L, H = 'baja_hitam', 2.6, 2.4
    prism([(-0.035, H - 0.07), (0.035, H - 0.07), (0.035, H), (-0.035, H), (-0.035, H - 0.07 + 0.001)], L, material=b, plane='yz', bevel=0, grain=0)
    balok((L, 0.050, 0.010), ZERO, b, bevel=0.002, grain=0)
    balok((L, 0.006, 0.0015), (0, 0, 0.0095), 'stainless', bevel=0)
    for x in (-L / 2 + 0.03, L / 2 - 0.03):
        balok((0.06, 0.075, H - 0.06), (x, 0, 0.0), b, bevel=0.003, grain=2)
    w, sudut, z0, z1 = 0.62, 52, 0.020, H - 0.085
    c, s = math.cos(math.radians(sudut)), math.sin(math.radians(sudut))
    x = -L / 2 + 0.075
    for i in range(4):
        naik = 1 if i % 2 == 0 else -1
        y0 = w * s / 2 * naik
        p, lub = rangka_daun(0.004, w - 0.004, z0, z1, 0, 0.036, 0.045, [(z0, 0.09), (z1 - 0.05, 0.05)], b)
        cx, z, wi, hi = lub[0]
        p += [lembar_kaca(wi, hi, cx, z)] + lis_panel(wi, hi, cx, z, 0, 0.036, b, 0.008, 0.003) + [balok((wi, 0.024, 0.022), (cx, 0, 1.0), b, bevel=0.001, grain=0)]
        if i == 3:
            p += handel_tarik(w - 0.028, -0.018, 0.92, 1.22, -1, 'stainless', 0.007, 0.035)
        o = join(p, 'panel')
        o.data.transform(Matrix.Translation((x, y0, 0)) @ Matrix.Rotation(math.radians(-sudut * naik), 4, 'Z'))
        pasak(0.007, 0.05, (x + w * c / 2, 0, z1 - 0.005), 'stainless')   # gantungan rel di tengah panel
        pasak(0.007, 0.014, (x + w * c / 2, 0, 0.008), 'stainless')
        x += w * c
        if i < 3:   # engsel lipat
            for z in (0.3, 1.2, 2.1):
                cyl(0.009, 0.10, (x, -naik * (w * s / 2 + 0.020), z), 'stainless', seg=10)
    collider((4 * w * c + 0.06, w * s + 0.08, H), (-L / 2 + 0.03 + 2 * w * c, 0, 0))
    interact('lewat', 'open_door', (0.75, -0.7, 0), 180, 'stand')


@partisi('penyekat_anyam', 'Penyekat Lipat Anyam Tiga Panel', 1350000, ['tropis', 'kampung', 'scandinavian'], ['rotan', 'lipat', 'anyam'])
def _():
    m, w, H, sudut = 'kayu_jati', 0.55, 1.75, 32
    c, s = math.cos(math.radians(sudut)), math.sin(math.radians(sudut))
    x = -1.5 * w * c
    for i in range(3):
        naik = 1 if i % 2 == 0 else -1
        y0 = w * s / 2 * naik
        p, lub = rangka_daun(0.004, w - 0.004, 0, H, 0, 0.030, 0.038, [(0.14, 0.038), (0.74, 0.030), (1.36, 0.030), (H - 0.045, 0.045)], m)
        for j, (cx, z, wi, hi) in enumerate(lub):
            if j == 1:   # anyaman pita sungguhan: lungsi-pakan bergelombang
                nx, nz = 9, 12
                for a in range(nx):
                    xa = cx - wi / 2 + wi * (a + 0.5) / nx
                    v = [(xa + e * wi / nx * 0.42, 0.0035 * math.cos(math.pi * (k + a)) + d, z + hi * (k + 0.5) / nz if 0 <= k < nz else z + (hi if k >= nz else 0)) for k in range(-1, nz + 1) for e, d in ((-1, -0.001), (1, -0.001), (1, 0.001), (-1, 0.001))]
                    p.append(mesh(v, [tuple(4 * k + q for q in t) for k in range(nz + 1) for t in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))] + [(0, 1, 2, 3), tuple(4 * (nz + 1) + q for q in range(4))], ZERO, 'bambu', smooth=50))
                for k in range(nz):
                    za = z + hi * (k + 0.5) / nz
                    v = [(cx - wi / 2 + wi * (a + 0.5) / nx if 0 <= a < nx else cx + (wi / 2 if a >= nx else -wi / 2), -0.0035 * math.cos(math.pi * (k + a)) + d, za + e * hi / nz * 0.42) for a in range(-1, nx + 1) for e, d in ((-1, -0.001), (1, -0.001), (1, 0.001), (-1, 0.001))]
                    p.append(mesh(v, [tuple(4 * a + q for q in t) for a in range(nx + 1) for t in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))] + [(0, 1, 2, 3), tuple(4 * (nx + 1) + q for q in range(4))], ZERO, 'bambu', smooth=50))
            else:
                p.append(box((wi + 0.006, 0.006, hi + 0.006), (cx, 0, z - 0.003), 'rotan', bevel=0))
                p += lis_panel(wi, hi, cx, z, 0, 0.026, m, 0.008, 0.003)
        o = join(p, 'panel')
        o.data.transform(Matrix.Translation((x, y0, 0)) @ Matrix.Rotation(math.radians(-sudut * naik), 4, 'Z'))
        x += w * c
        if i < 2:
            for z in (0.25, 1.45):
                cyl(0.006, 0.07, (x, -y0 - 0.019 * naik, z), 'kuningan', seg=8)


@partisi('partisi_kaca_loteng', 'Partisi Kaca Petak Baja', 6200000, ['industrial', 'minimalis'], ['kaca', 'baja', 'loft'])
def _():
    b, W, H, e = 'baja_hitam', 2.4, 2.7, 0.03
    bingkai(W, H, [(0, -0.030), (0.045, -0.030), (0.045, 0.030), (0, 0.030)], material=b)
    zt = 0.95   # bawah panel pelat berrangka silang, atas petak kaca tak seragam
    balok((W - 0.08, 0.05, 0.05), (0, 0, zt - 0.05), b, bevel=0.002, grain=0)
    xs = [-W / 2 + 0.045, -0.62, 0.0, 0.62, W / 2 - 0.045]
    zs = [zt, 1.50, 2.05, H - 0.045]
    for x in xs[1:-1]:
        balok((e, 0.046, H - 0.08), (x, 0, 0.04), b, bevel=0.002, grain=2)
    for z in zs[1:-1]:
        balok((W - 0.08, 0.040, e * 0.8), (0, 0, z - e * 0.4), b, bevel=0.002, grain=0)
    for i, (a, c) in enumerate(zip(xs, xs[1:])):
        cx, w = (a + c) / 2, c - a
        box((w, 0.005, zt - 0.09), (cx, 0, 0.043), b, bevel=0)
        for s in (-1, 1):
            bilah_antara((cx - w / 2 + 0.01, 0.05), (cx + w / 2 - 0.01, zt - 0.055), 0.018, 0.012, s * 0.008, b)
            bilah_antara((cx - w / 2 + 0.01, zt - 0.055), (cx + w / 2 - 0.01, 0.05), 0.018, 0.010, s * 0.008, b)
            pasak(0.030, 0.008, (cx, s * 0.016, (zt - 0.005) / 2), b, 'y', 16)
        for j, (p, q) in enumerate(zip(zs, zs[1:])):
            box((w, 0.006, q - p), (cx, 0, p), 'kaca_buram' if (i + 2 * j) % 5 == 0 else 'kaca_bening', bevel=0)
            for s in (-1, 1):
                bingkai(w - e, q - p - e * 0.8, [(0, s * 0.003), (0.010, s * 0.003), (0, s * 0.014)], cx, p + e * 0.4, 0, b)
    for x in xs[1:-1]:
        for z in zs[1:-1]:
            for s in (-1, 1):
                pasak(0.009, 0.006, (x, s * 0.025, z), 'stainless', 'y', 6)
