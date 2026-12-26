"""Pack bedroom: lemari, laci, peti, nakas, gantungan baju."""
from bedroom_lib import *


@asset('lemari_geser_cermin', 'Lemari Geser Cermin 180', 'lemari', price=7900000, styles=['minimalis'], tags=['pakaian', 'cermin', 'simpan'],
       tri_budget=12000, effects=dict(comfort=5, beauty=6), clearance=dict(front=0.7))
def lemari_geser_cermin():
    W, O, w, d, h = 'kayu_putih', 'kayu_oak', 1.80, 0.62, 2.20
    yf, yb = -d / 2, d / 2
    for s in (-1, 1):
        box((0.025, d, h), (s * (w / 2 - 0.0125), 0, 0), W, bevel=0.002, seg=1)
    box((w - 0.05, d, 0.025), (0, 0, h - 0.025), W, bevel=0.002, seg=1)
    box((w - 0.05, d - 0.02, 0.02), (0, 0.01, 0.08), W, bevel=0.001, seg=1)
    box((w - 0.05, 0.02, 0.08), (0, yf + 0.03, 0), W, bevel=0.001, seg=1)
    box((w - 0.05, 0.008, h - 0.10), (0, yb - 0.006, 0.08), O, bevel=0)
    # rel ganda
    for z, t in ((0.10, 0.010), (h - 0.085, 0.060)):
        box((w - 0.052, 0.085, t), (0, yf + 0.045, z), 'aluminium', bevel=0.002, seg=1)
    di = d - 0.12
    yi = yb - 0.012 - di / 2
    for x in (-0.29, 0.31):
        box((0.018, di, h - 0.13), (x, yi, 0.10), W, bevel=0.001, seg=1)
    # kiri: gantungan panjang; tengah: laci + gantungan pendek; kanan: rak
    x0, x1, x2, x3 = -w / 2 + 0.025, -0.29, 0.31, w / 2 - 0.025
    for a, b, zr in ((x0, x1, 1.78), (x1, x2, 1.78)):
        box((b - a - 0.018, di - 0.02, 0.018), ((a + b) / 2, yi, 1.84), W, bevel=0.001, seg=1)
        cyl(0.011, b - a - 0.02, ((a + b) / 2, yi, zr), 'stainless', seg=10, axis='x', bevel=0)
        n = 5
        for i in range(n):
            m = ['kain_biru', 'kain_putih', 'kain_batik', 'kain_abu', 'kain_hijau', 'kain_krem', 'kain_terakota'][(i + (3 if a > -0.5 else 0)) % 7]
            shirt(a + 0.08 + (b - a - 0.16) * i / (n - 1), yi, zr, m, (1.18 if a < -0.5 and i % 2 else 0.74), 0.40, (0.12, 0.40, 0.24)[i % 3], 0.034, lean=(-4, 5, -2, 6, 3)[i])
        folded((b - a) * 0.55, 0.34, 2, ((a + b) / 2, yi, 1.859), ['kain_krem', 'kain_abu'], 0.075, seed=int(a * 10) + 9)
    for i in range(3):
        z = 0.105 + 0.20 * i
        box((x2 - x1 - 0.03, 0.018, 0.19), ((x1 + x2) / 2, yi - di / 2 + 0.015, z), O, bevel=0.003, seg=1)
        box((0.16, 0.012, 0.012), ((x1 + x2) / 2, yi - di / 2 + 0.002, z + 0.15), 'baja_hitam', bevel=0.003, seg=1)
    box((x2 - x1 - 0.02, di - 0.02, 0.018), ((x1 + x2) / 2, yi, 0.71), O, bevel=0.001, seg=1)
    xm = (x2 + x3) / 2
    mats = [['kain_putih', 'kain_abu', 'kain_biru'], ['kain_krem', 'kain_terakota'], ['kain_hijau', 'kain_putih', 'kain_hijau', 'kain_krem'], ['kain_abu', 'kain_biru']]
    for i in range(6):
        z = 0.10 + 0.345 * i
        if i:
            box((x3 - x2 - 0.012, di - 0.02, 0.018), (xm, yi, z - 0.018), W, bevel=0.001, seg=1)
        if i in (0, 5):
            box((0.40, 0.34, 0.19), (xm, yi, z), 'rotan', bevel=0.012)
        else:
            folded(0.30, 0.36, len(mats[i - 1]), (xm + 0.05 * (-1) ** i, yi, z), mats[i - 1], 0.055, seed=i + 3)
    # daun geser: kiri cermin (depan), kanan panel oak dengan pita cermin
    dw, z0, dh = w / 2 + 0.005, 0.112, h - 0.112 - 0.052
    for s, nm, y in ((-1, 'kiri', yf + 0.018), (1, 'kanan', yf + 0.058)):
        x = s * (w / 2 - 0.027 - dw / 2)
        p = [box((0.030, 0.030, dh), (x + t * (dw / 2 - 0.015), y, z0), 'aluminium', bevel=0.003) for t in (-1, 1)]
        p += [box((dw - 0.06, 0.028, 0.035), (x, y, z), 'aluminium', bevel=0.003) for z in (z0, z0 + dh - 0.035)]
        if s < 0:
            p.append(box((dw - 0.055, 0.010, dh - 0.066), (x, y, z0 + 0.033), 'cermin', bevel=0))
            p.append(box((dw - 0.055, 0.004, dh - 0.066), (x, y + 0.008, z0 + 0.033), O, bevel=0))
        else:
            zs = [z0 + 0.033, z0 + 0.72, z0 + 1.30, z0 + dh - 0.033]
            for k in range(3):
                p.append(box((dw - 0.055, 0.012, zs[k + 1] - zs[k]), (x, y, zs[k]), 'cermin' if k == 1 else O, bevel=0, grain=2))
            p += [box((dw - 0.06, 0.024, 0.018), (x, y, z - 0.009), 'aluminium', bevel=0.002, seg=1) for z in zs[1:3]]
        if s < 0:                        # hanya daun cermin yang bergeser; bila keduanya, bukaan saling menutup
            moving('pintu_kiri', p, (x, y, z0), 'slide', (1, 0, 0), (0, dw - 0.06))
    collider((w, d, h))
    interact('buka', 'open_door', (-0.45, -0.70, 0), 180, 'stand', approach=(-0.45, -0.72))
    interact('bercermin', 'mirror', (-0.45, -0.85, 0), 180, 'stand', approach=(-0.45, -0.85))
    snap('belakang', 'wall-back', (0, yb, 0))


@asset('lemari_ukir_3pintu', 'Lemari Ukir Mahoni 3 Pintu', 'lemari', price=8650000, styles=['klasik', 'tropis'], tags=['pakaian', 'ukir', 'simpan'], preview=True,
       tri_budget=12000, effects=dict(comfort=5, beauty=10), clearance=dict(front=0.7))
def lemari_ukir_3pintu():
    M, w, d, z0, top = 'kayu_mahoni', 1.62, 0.58, 0.16, 1.92
    yf, yb, h = -d / 2, d / 2, top - z0
    # kaki bulat bubut dan plin
    for s in (-1, 1):
        for t in (-1, 1):
            lathe([(0.026, 0), (0.036, 0.015), (0.046, 0.045), (0.042, 0.075), (0.026, 0.092), (0.034, 0.102), (0.034, 0.112)], (s * (w / 2 - 0.05), t * (d / 2 - 0.05), 0), M, seg=16)
    box((w + 0.03, d + 0.03, 0.055), (0, 0, 0.108), M, bevel=0.014, seg=3)
    for s in (-1, 1):
        box((0.024, d, h), (s * (w / 2 - 0.012), 0, z0), M, bevel=0.002, seg=1)
        cyl(0.018, h - 0.16, (s * (w / 2 - 0.012), yf - 0.004, z0 + 0.08), M, seg=12, bevel=0.004)   # tiang setengah
        for z in (z0 + 0.03, top - 0.08):
            box((0.046, 0.030, 0.05), (s * (w / 2 - 0.014), yf - 0.004, z), M, bevel=0.005, seg=1)
    for z in (z0, top - 0.022):
        box((w - 0.05, d, 0.022), (0, 0, z), M, bevel=0.001, seg=1)
    box((w - 0.05, 0.010, h), (0, yb - 0.006, z0), 'kayu_pinus', bevel=0)
    for k, (o, t) in enumerate(((0.012, 0.022), (0.034, 0.030), (0.020, 0.018))):
        box((w + 2 * o, d + 2 * o - 0.01, t), (0, -0.012, top + (0, 0.022, 0.052)[k]), M, bevel=0.007, seg=2)
    # mahkota gunungan dengan kawung
    n = 24
    cr = [(-0.70 + 1.40 * i / n, 0.02 + 0.20 * max(0, math.cos(math.pi * (i / n - 0.5))) ** 3 + 0.035 * abs(math.sin(4 * math.pi * i / n))) for i in range(n + 1)]
    prism([(-0.70, 0.0), (0.70, 0.0)] + cr[::-1], 0.026, (0, yf + 0.02, top + 0.068), M, bevel=0.005)
    kawung(0.15, 0.15, 1, 1, (0, yf + 0.0072, top + 0.088), M, t=0.012)
    for s in (-1, 1):
        for k, (x, sz) in enumerate(((0.17, 0.09), (0.28, 0.07), (0.375, 0.055))):
            kawung(sz, sz, 1, 1, (s * x, yf + 0.0072, top + 0.085 - 0.004 * k), M, t=0.009)
    # sekat dan isi
    bw = (w - 0.048) / 3
    xs = [-w / 2 + 0.024 + bw * i for i in range(4)]
    for x in xs[1:3]:
        box((0.020, d - 0.03, h - 0.044), (x, 0.005, z0 + 0.022), M, bevel=0.001, seg=1)
    zi = z0 + 0.022
    zr = top - 0.30
    for a, b in ((xs[0], xs[1]), (xs[1], xs[2])):
        box((b - a - 0.02, d - 0.05, 0.016), ((a + b) / 2, 0.01, top - 0.24), M, bevel=0, seg=1)
        cyl(0.010, b - a - 0.02, ((a + b) / 2, 0, zr), 'kuningan', seg=10, axis='x', bevel=0)
        for i in range(4):
            m = ('kain_batik', 'kain_putih', 'kain_terakota', 'kain_biru', 'kain_batik', 'kain_krem', 'kain_hijau', 'kain_putih')[i + (4 if a > -0.5 else 0)]
            shirt(a + 0.09 + (b - a - 0.18) * i / 3, 0, zr, m, 0.72 + 0.28 * (i % 2), 0.38, (0.24, 0.38, 0.12, 0.38)[i], 0.034, lean=(-4, 3, 5, -3)[i])
    xm = (xs[2] + xs[3]) / 2
    for i in range(5):
        z = zi + 0.345 * i
        if i:
            box((bw - 0.02, d - 0.05, 0.016), (xm, 0.01, z - 0.016), M, bevel=0, seg=1)
        folded(0.30, 0.36, (3, 4, 2, 3, 2)[i], (xm, -0.02, z), (['kain_batik', 'kain_krem'], ['kain_putih', 'kain_biru', 'kain_abu'], ['kain_batik'], ['kain_terakota', 'kain_krem'], ['kain_hijau', 'kain_putih'])[i], 0.05, seed=i + 11)
    # daun: tengah bercermin, tepi berpanel ukir
    t, dh = 0.024, h - 0.008
    for i, nm in enumerate(('kiri', 'tengah', 'kanan')):
        dw, x, y = bw - 0.005, (xs[i] + xs[i + 1]) / 2, yf - 0.002 - t / 2
        if i == 1:
            p = framed_panel(dw, dh, t, (x, y, z0 + 0.004), M, stile=0.060, rails=[(0.36, 0.05)], panel=[M, 'cermin'], inset=0.007, seg=1)
        else:
            p = framed_panel(dw, dh, t, (x, y, z0 + 0.004), M, stile=0.065, rails=[(0.50, 0.05), (0.98, 0.05)], panel=[M, M, M], inset=0.007, seg=1)
            p.append(kawung(dw - 0.17, (dw - 0.17) * 3 / 2, 2, 3, (x, y - t / 2 + 0.0068, z0 + 1.18), M, t=0.010, m=6))
            p.append(kawung(0.24, 0.36, 2, 3, (x, y - t / 2 + 0.0068, z0 + 0.585), M, t=0.009, m=6))
        # bidang bawah: pahatan belah ketupat
        zc, hh = (z0 + 0.225, 0.11) if i == 1 else (z0 + 0.295, 0.17)
        ww = dw * 0.27
        p.append(raw([(x - ww, y - t / 2 + 0.0065, zc), (x, y - t / 2 + 0.0065, zc - hh), (x + ww, y - t / 2 + 0.0065, zc), (x, y - t / 2 + 0.0065, zc + hh), (x, y - t / 2 - 0.007, zc)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], M, 20))
        side = 1 if i == 0 else -1       # sisi gagang
        kx = x + side * (dw / 2 - 0.030)
        p.append(box((0.026, 0.004, 0.10), (kx, y - t / 2 - 0.002, z0 + 0.90), 'kuningan', bevel=0.0015, seg=1))
        p.append(knob((kx, y - t / 2 - 0.003, z0 + 0.965), 'kuningan', 0.85))
        ox = x - side * dw / 2
        moving(f'pintu_{nm}', p, (ox, yf - 0.002, z0), axis=(0, 0, 1), range=(0, -side * 105))
    collider((w + 0.03, d + 0.03, top + 0.07))
    interact('buka', 'open_door', (0, -0.86, 0), 180, 'stand', approach=(0, -0.90))
    interact('bercermin', 'mirror', (0, -0.80, 0), 180, 'stand', approach=(0, -0.80))
    snap('belakang', 'wall-back', (0, yb, 0))


@asset('rak_baju_industrial', 'Rak Baju Terbuka Pipa Besi', 'lemari', price=2150000, styles=['industrial', 'minimalis'], tags=['pakaian', 'terbuka', 'simpan'],
       tri_budget=12000, effects=dict(comfort=3, beauty=5), clearance=dict(front=0.6))
def rak_baju_industrial():
    S, P, w, d, H = 'baja_hitam', 'kayu_pinus', 1.50, 0.42, 1.90
    xs = (-w / 2 + 0.02, 0.22, w / 2 - 0.02)
    y0, y1 = -d / 2 + 0.03, d / 2 - 0.03
    for x in xs:
        for y in (y0, y1):
            cyl(0.0135, H if y > 0 or x != xs[1] else 1.42, (x, y, 0), S, seg=12, bevel=0)
            lathe([(0.032, 0), (0.032, 0.006), (0.018, 0.010), (0.018, 0.026)], (x, y, 0), S, seg=14)
        for z in (0.22, 1.40) + ((H,) if x != xs[1] else ()):
            tube([(x, y0, z), (x, y1, z)], 0.0135, S, seg=10)
            for y in (y0, y1):
                cyl(0.019, 0.034, (x, y, z - 0.017), S, seg=12, bevel=0.003)
    for y in (y1,):
        tube([(xs[0], y, H), (xs[2], y, H)], 0.0135, S, seg=10)
    for y in (y0, y1):
        for x in (xs[0], xs[2]):
            sphere(0.0185, (x, y, H), S, seg=10)
    yr, zr = 0.0, 1.66
    tube([(xs[0], y1, H - 0.02), (xs[0], yr, zr + 0.02), (xs[0], yr, zr)], 0.010, S, seg=8)
    tube([(xs[0] - 0.01, yr, zr), (xs[1] + 0.02, yr, zr)], 0.0125, S, seg=10)
    tube([(xs[1], y1, zr), (xs[1], yr, zr)], 0.0115, S, seg=10)
    cyl(0.018, 0.03, (xs[1], yr, zr), S, seg=12, axis='x')
    # papan
    box((w, d, 0.028), (0, 0, 0.235), P, bevel=0.004)
    xm, bw = (xs[1] + xs[2]) / 2, xs[2] - xs[1]
    for z in (0.62, 1.01, 1.415):
        box((bw - 0.03 if z < 1.4 else bw + 0.04, d if z > 1.4 else d - 0.03, 0.026), (xm, 0, z), P, bevel=0.004)
        if z < 1.4:
            for x in (xs[1], xs[2]):
                tube([(x, y0, z - 0.012), (x, y1, z - 0.012)], 0.010, S, seg=8)
    # pakaian dan barang
    ms = [('kain_putih', 0.72, 0.40), ('kain_abu', 0.74, 0.40), ('kain_biru', 0.70, 0.22), ('kain_hijau', 0.72, 0.22), ('kain_batik', 0.74, 0.24), ('kulit_hitam', 0.66, 0.42), ('kain_krem', 1.08, 0.10), ('kain_terakota', 0.98, 0.12)]
    for i, (m, ln, sl) in enumerate(ms):
        shirt(xs[0] + 0.10 + i * 0.098, yr, zr, m, ln, 0.39, sl, 0.036, lean=(-6, 3, -2, 5, -4, 2, 6, -3)[i])
    for k, (x, m) in enumerate(((-0.55, 'kulit_coklat'), (-0.27, 'kain_putih'))):   # dua pasang sepatu
        for s in (-1, 1):
            shoe((x + s * 0.052, 0.0, 0.263), m, 'karet_hitam' if k == 0 else 'plastik_putih')
    folded(0.30, 0.30, 4, (xm, 0, 1.036), ['kain_biru', 'kain_abu', 'kain_biru', 'kain_putih'], 0.05, seed=2)
    folded(0.28, 0.30, 3, (xm - 0.02, 0, 0.646), ['kain_krem', 'kain_terakota', 'kain_krem'], 0.055, seed=3)
    box((0.38, 0.32, 0.22), (xm, 0, 0.263), 'rotan', bevel=0.012)
    box((0.34, 0.24, 0.16), (xm - 0.02, 0.02, 1.441), 'kulit_coklat', bevel=0.012)     # koper kecil
    for s in (-1, 1):
        box((0.020, 0.246, 0.166), (xm - 0.02 + s * 0.10, 0.02, 1.439), 'kayu_walnut', bevel=0.003, seg=1)
        box((0.030, 0.006, 0.022), (xm - 0.02 + s * 0.10, -0.106, 1.515), 'kuningan', bevel=0.002, seg=1)
    tube(smooth_path([(xm - 0.07, -0.102, 1.535), (xm - 0.06, -0.125, 1.555), (xm + 0.02, -0.125, 1.555), (xm + 0.03, -0.102, 1.535)], 3), 0.006, 'kayu_walnut', seg=6)
    collider((w, d, H))
    interact('buka', 'open_door', (-0.2, -0.62, 0), 180, 'stand', approach=(-0.2, -0.62))
    snap('belakang', 'wall-back', (0, d / 2, 0))


def shoe(loc, upper='kulit_coklat', sole='karet_hitam', L=0.27):
    """Sepatu rendah, ujung ke -Y; loc = tengah alas."""
    def outline(k, w, z):
        pts = []
        for i in range(20):
            a = 2 * math.pi * i / 20
            y = -math.cos(a) * L / 2 * k
            pinch = 1 - 0.20 * math.exp(-((y - 0.02) / 0.045) ** 2)
            pts.append((w / 2 * math.sin(a) * pinch * (1.0 if y < 0 else 0.86), y))
        return pts, z
    a = loft([outline(1.0, 0.094, 0), outline(1.01, 0.096, 0.004), outline(1.0, 0.094, 0.022)], ZERO, sole)
    top = [outline(0.98, 0.090, 0.021), outline(0.985, 0.092, 0.040), outline(0.93, 0.080, 0.062), outline(0.70, 0.062, 0.080)]
    b = loft(top, ZERO, upper, smooth=70)
    warp(b, lambda x, y, z: (x, y + (0.035 * max(0, (z - 0.045) / 0.035) if z > 0.045 else 0), z + (0.016 if y > 0.05 and z > 0.06 else 0)))
    c = loft([([(x * 0.62, y * 0.42 + 0.045) for x, y in outline(1, 0.09, 0)[0]], 0.0805), ([(x * 0.55, y * 0.36 + 0.045) for x, y in outline(1, 0.09, 0)[0]], 0.0835)], ZERO, 'karet_hitam')
    ob = join([a, b, c], 'sepatu')
    ob.location = loc
    return ob


@asset('laci_tinggi', 'Laci Tinggi Lima Susun', 'laci', price=2650000, styles=['scandinavian', 'minimalis'], tags=['simpan', 'pakaian', 'laci'],
       tri_budget=9000, effects=dict(comfort=3, beauty=5), clearance=dict(front=0.6))
def laci_tinggi():
    O, w, d, zb, zt = 'kayu_oak', 0.82, 0.46, 0.15, 1.18
    yf, yb = -d / 2, d / 2
    for s in (-1, 1):
        for t in (-1, 1):
            tapered_leg((s * (w / 2 - 0.07), t * (d / 2 - 0.07), 0), zb + 0.004, 0.022, 0.012, (s * 0.035, t * 0.025), material=O)
        box((0.022, d, zt - zb), (s * (w / 2 - 0.011), 0, zb), O, bevel=0.003)
    for z in (zb, zt - 0.022):
        box((w - 0.042, d - 0.002, 0.022), (0, 0, z), O, bevel=0.002, seg=1)
    box((w - 0.042, 0.008, zt - zb), (0, yb - 0.006, zb), 'kayu_pinus', bevel=0)
    box((w + 0.02, d + 0.02, 0.020), (0, 0, zt), 'kayu_putih', bevel=0.007, seg=3)
    hs = [0.232, 0.212, 0.192, 0.172, 0.152]
    z = zb + 0.026
    fills = [['kain_abu', 'kain_biru'], ['kain_krem', 'kain_hijau'], ['kain_putih', 'kain_terakota'], ['kain_putih', 'kain_krem'], ['kain_biru', 'kain_putih']]
    for i, h in enumerate(hs):
        fw = w - 0.052
        inside = []
        for s in (-1, 1):
            inside += folded(0.28, 0.30, 2, (s * 0.18, 0.02, z + 0.026), fills[i][::s], 0.05, seed=i * 2 + s)
        # muka laci dengan ceruk jari melengkung
        front = prism([(-fw / 2, 0), (fw / 2, 0), (fw / 2, h - 0.006), (0.11, h - 0.006)] + [(0.10 * math.cos(math.radians(a)), h - 0.006 - 0.034 * math.sin(math.radians(a))) for a in range(0, 181, 15)] + [(-0.11, h - 0.006), (-fw / 2, h - 0.006)],
                      0.020, (0, yf + 0.004, z), O, bevel=0.003, grain=0)
        drawer(f'laci_{i + 1}', fw - 0.02, h - 0.035, d - 0.05, (0, yf + 0.006, z), O, travel=0.30, handle='', front_t=0.008, extra=inside + [front])
        z += h + 0.0035
    collider((w + 0.02, d + 0.02, zt + 0.02))
    interact('buka', 'open_door', (0, -0.66, 0), 180, 'stand', approach=(0, -0.68))
    snap('belakang', 'wall-back', (0, yb, 0))
    surface(-w / 2, yf, w / 2, yb, zt + 0.020)


@asset('peti_kayu', 'Peti Kayu Jati Berlapis Kuningan', 'peti', price=1450000, styles=['klasik', 'kampung', 'tropis'], tags=['simpan', 'jati', 'antik'],
       tri_budget=8000, effects=dict(comfort=2, beauty=7), clearance=dict(front=0.5))
def peti_kayu():
    J, B, w, d, h = 'kayu_jati', 'kuningan', 0.98, 0.50, 0.40
    zb = 0.055
    for s in (-1, 1):
        for t in (-1, 1):
            lathe([(0.030, 0), (0.042, 0.012), (0.042, 0.038), (0.028, 0.056)], (s * (w / 2 - 0.07), t * (d / 2 - 0.07), 0), J, seg=14)
    t = 0.022
    for k in range(3):                   # papan melintang dengan alur
        z, hh = zb + (h - zb) * k / 3, (h - zb) / 3 - 0.0025
        for s in (-1, 1):
            box((w, t, hh), (0, s * (d / 2 - t / 2), z), J, bevel=0.0035, seg=1)
            box((t, d - 2 * t, hh), (s * (w / 2 - t / 2), 0, z), J, bevel=0.0035, seg=1)
    box((w - 2 * t, d - 2 * t, 0.018), (0, 0, zb), 'kayu_pinus', bevel=0)
    box((w + 0.024, d + 0.024, 0.035), (0, 0, zb - 0.008), J, bevel=0.008)
    # lapis sudut dan pita kuningan
    for s in (-1, 1):
        for q in (-1, 1):
            for z in (zb + 0.030, h - 0.075):
                box((0.075, 0.003, 0.070), (s * (w / 2 - 0.036), q * (d / 2 + 0.0008), z), B, bevel=0.001, seg=1)
                box((0.003, 0.075, 0.070), (s * (w / 2 + 0.0008), q * (d / 2 - 0.036), z), B, bevel=0.001, seg=1)
                sphere(0.006, (s * (w / 2 - 0.050), q * (d / 2 + 0.002), z + 0.035), B, (1, 0.6, 1), seg=8)
        box((0.038, 0.003, h - zb - 0.03), (s * 0.24, -d / 2 - 0.0008, zb + 0.028), B, bevel=0.001, seg=1)
        for k in range(4):
            sphere(0.0055, (s * 0.24, -d / 2 - 0.002, zb + 0.07 + 0.075 * k), B, (1, 0.6, 1), seg=8)
        # gagang samping
        for y in (-0.055, 0.055):
            lathe([(0.018, 0), (0.018, 0.003), (0.008, 0.007), (0.008, 0.018)], (s * (w / 2 + 0.0005), y, 0.27), B, seg=12, rot=(0, s * 90, 0))
        tube(smooth_path([(s * (w / 2 + 0.014), -0.055, 0.27), (s * (w / 2 + 0.022), -0.050, 0.225), (s * (w / 2 + 0.024), 0, 0.212), (s * (w / 2 + 0.022), 0.050, 0.225), (s * (w / 2 + 0.014), 0.055, 0.27)], 4), 0.0065, B, seg=8)
    lathe([(0.048, 0), (0.048, 0.003), (0.040, 0.006), (0, 0.006)], (0, -d / 2, h - 0.075), B, seg=24, rot=(90, 0, 0))
    box((0.007, 0.003, 0.022), (0, -d / 2 - 0.007, h - 0.10), 'karet_hitam', bevel=0)
    kawung(0.32, 0.16, 4, 2, (0, -d / 2 - 0.0002, zb + 0.055), J, t=0.007)
    # isi: kain batik lipat dan surat
    folded(0.36, 0.34, 3, (-0.22, 0, zb + 0.018), ['kain_batik', 'kain_krem', 'kain_batik'], 0.07, seed=2)
    folded(0.34, 0.34, 2, (0.21, 0.0, zb + 0.018), ['kain_putih', 'kain_terakota'], 0.075, seed=4)
    # tutup lengkung berbilah
    p, n, r, rise = [], 7, 0.0, 0.10
    prof = lambda a: ((d / 2 + 0.006) * math.cos(a), h + 0.030 + rise * math.sin(a))
    ang = [math.pi * i / n for i in range(n + 1)]
    ends = [(-(d / 2 + 0.006), h + 0.003)] + [prof(a) for a in ang[::-1]] + [(d / 2 + 0.006, h + 0.003)]
    inner = [(y * 0.92, h + 0.003 + (z - h - 0.003) * 0.80) for y, z in ends]
    for s in (-1, 1):
        p.append(prism(ends, 0.022, (s * (w / 2 - 0.005), 0, 0), J, plane='yz', bevel=0.003))
    for i in range(n):
        (ya, za), (yb_, zb_) = prof(ang[i]), prof(ang[i + 1])
        ny, nz = (zb_ - za), -(yb_ - ya)
        L = math.hypot(ny, nz)
        ny, nz = ny / L * 0.018, nz / L * 0.018
        if nz < 0:
            ny, nz = -ny, -nz
        q = [(ya * 0.995 + yb_ * 0.005, za), (yb_ * 0.995 + ya * 0.005, zb_), (yb_ - ny, zb_ - nz), (ya - ny, za - nz)]
        p.append(prism(q, w - 0.03, ZERO, J, plane='yz', bevel=0.003, grain=0))
    for s in (-1, 1):
        p.append(box((w, 0.018, 0.034), (0, s * (d / 2 - 0.003), h + 0.003), J, bevel=0.004))
        for x in (s * 0.24, s * (w / 2 - 0.03)):
            pts = [(x, y * 1.006, z + 0.0008) for y, z in [prof(a) for a in ang]]
            band = []
            for (xx, y, z) in pts:
                band += [(xx - 0.019, y, z), (xx + 0.019, y, z)]
            p.append(raw(band, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(n)], B, 20))
            for (xx, y, z) in pts[1:-1]:
                p.append(sphere(0.0055, (xx, y, z), B, seg=6))
    p.append(box((0.045, 0.006, 0.085), (0, -d / 2 - 0.0085, h - 0.052), B, bevel=0.002, seg=1))
    p.append(tube([(0.014 * math.cos(a), -d / 2 - 0.018, h - 0.045 + 0.016 * math.sin(a)) for a in [2 * math.pi * i / 12 for i in range(12)]], 0.0035, B, seg=6, closed=True))
    moving('tutup', p, (0, d / 2, h + 0.003), axis=(1, 0, 0), range=(0, -80))
    collider((w, d, h + 0.13))
    interact('buka', 'open_door', (0, -0.62, 0), 180, 'stand', approach=(0, -0.62))


@asset('nakas_modern', 'Nakas Bulat Modern', 'nakas', price=1150000, styles=['minimalis', 'scandinavian'], tags=['simpan', 'bulat'],
       tri_budget=6000, effects=dict(comfort=2, beauty=5), clearance=dict(front=0.35))
def nakas_modern():
    W, O, r, zb, zt = 'kayu_putih', 'kayu_oak', 0.225, 0.10, 0.50
    n = 40
    arc_pts = lambda rr, a0, a1, k: [(rr * math.cos(math.radians(a0 + (a1 - a0) * i / k)), rr * math.sin(math.radians(a0 + (a1 - a0) * i / k))) for i in range(k + 1)]
    lathe([(0.17, 0), (0.17, zb)], ZERO, 'baja_hitam', seg=32)
    lathe([(0, zb), (r - 0.004, zb), (r, zb + 0.004), (r, zb + 0.022), (0, zb + 0.022)], ZERO, W, seg=n)
    lathe([(0, zt), (r + 0.006, zt), (r + 0.012, zt + 0.006), (r + 0.012, zt + 0.018), (r + 0.006, zt + 0.024), (0, zt + 0.024)], ZERO, O, seg=n)
    lathe([(0, 0.312), (r - 0.010, 0.312), (r - 0.010, 0.326), (0, 0.326)], ZERO, W, seg=n)
    # kulit lengkung berbilah; terbuka di depan (sudut -90 +- 58)
    a0, a1 = -90 + 58, 270 - 58
    prism(arc_pts(r, a0, a1, 22) + arc_pts(r - 0.012, a1, a0, 22), zt - zb - 0.02, (0, 0, zb + 0.02), W, plane='xy', bevel=0)
    k = 25
    for i in range(k):
        a = math.radians(a0 + 4 + (a1 - a0 - 8) * i / (k - 1))
        cyl(0.0085, zt - zb - 0.024, ((r + 0.001) * math.cos(a), (r + 0.001) * math.sin(a), zb + 0.022), W, seg=6, bevel=0)
    # laci bermuka lengkung
    z, h = 0.334, zt - 0.334 - 0.005
    f = [prism(arc_pts(r + 0.004, -90 - 56, -90 + 56, 16) + arc_pts(r - 0.012, -90 + 56, -90 - 56, 16), h, (0, 0, z), O, plane='xy', bevel=0.003)]
    f += [box((0.27, 0.008, h - 0.04), (0, 0.10, z + 0.008), 'kayu_pinus', bevel=0), box((0.27, 0.245, 0.006), (0, -0.02, z + 0.008), 'kayu_pinus', bevel=0)]
    f += [box((0.008, 0.215, h - 0.04), (s * 0.135, -0.005, z + 0.008), 'kayu_pinus', bevel=0) for s in (-1, 1)]
    f += [book(0.13, 0.18, 0.016, (-0.04, 0.0, z + 0.015), 'plastik_hijau', (0, 0, 8)), lathe([(0.014, 0), (0.016, 0.02), (0.022, 0.024), (0.022, 0.030), (0, 0.032)], (0, -r - 0.003, z + h / 2), 'kuningan', seg=16, rot=(90, 0, 0))]
    moving('laci', f, (0, 0, z), 'slide', (0, -1, 0), (0, 0.17))
    book(0.15, 0.21, 0.022, (-0.02, -0.02, zb + 0.022), 'plastik_merah', (0, 0, 82))
    book(0.13, 0.19, 0.018, (-0.02, -0.02, zb + 0.044), 'kain_krem', (0, 0, 95))
    lathe([(0.026, 0), (0.036, 0.02), (0.034, 0.05), (0.018, 0.066), (0.020, 0.078), (0.016, 0.077), (0, 0.06)], (-0.02, -0.02, zb + 0.062), 'cat_terakota', seg=16)
    collider((0.47, 0.47, zt + 0.02))
    interact('buka', 'read', (0, -0.58, 0), 180, 'stand', approach=(0, -0.58))
    surface(-0.16, -0.16, 0.16, 0.16, zt + 0.024)


@asset('nakas_gantung', 'Nakas Gantung Berlampu', 'nakas', placement='wall', price=690000, styles=['minimalis', 'industrial'], tags=['simpan', 'melayang', 'pasang:0.38'],
       tri_budget=4000, effects=dict(comfort=2, beauty=4), clearance=dict(front=0.35))
def nakas_gantung():
    K, w, d = 'kayu_walnut', 0.52, 0.32
    # badan "U" rebah: rak terbuka di atas laci
    pts = [(-w / 2, 0), (w / 2, 0), (w / 2, 0.30), (w / 2 - 0.018, 0.30), (w / 2 - 0.018, 0.018), (-w / 2 + 0.018, 0.018), (-w / 2 + 0.018, 0.30), (-w / 2, 0.30)]
    prism(pts, d, (0, -d / 2, 0), K, bevel=0.0025, grain=0)
    box((w - 0.034, d - 0.02, 0.016), (0, -d / 2 + 0.008, 0.150), K, bevel=0.001, seg=1)
    box((w - 0.034, 0.010, 0.284), (0, -0.007, 0.016), K, bevel=0)
    box((w + 0.02, d - 0.10, 0.018), (0, -(d - 0.10) / 2, 0.300), K, bevel=0.004, grain=0)
    fw = w - 0.042
    drawer('laci', fw, 0.126, d - 0.03, (0, -d + 0.001, 0.021), K, travel=0.20, handle='', extra=[box((0.12, 0.012, 0.014), (0, -d - 0.004, 0.125), 'kuningan', bevel=0.003), box((0.16, 0.10, 0.02), (0.05, -0.14, 0.040), 'kertas', bevel=0.001, seg=1)])
    for i in range(4):                   # buku berdiri dan rebah di rak
        book(0.125, 0.16, 0.016 + 0.006 * (i % 2), (-0.205 + 0.026 * i, -0.13, 0.166), ('plastik_biru', 'kulit_coklat', 'plastik_merah', 'kain_krem')[i], upright=True)
    book(0.14, 0.19, 0.02, (0.10, -0.15, 0.166), 'plastik_hijau', (0, 0, 80))
    # lampu baca leher lentur
    lathe([(0.030, 0), (0.030, 0.010), (0.012, 0.016)], (0.19, -0.055, 0.318), 'kuningan', seg=18)
    tube(smooth_path([(0.19, -0.055, 0.33), (0.19, -0.045, 0.46), (0.17, -0.075, 0.56), (0.12, -0.135, 0.575)], 5), 0.006, 'kuningan', seg=8)
    lathe([(0, 0), (0.016, 0.0), (0.020, 0.012), (0.044, 0.060), (0.041, 0.060), (0.018, 0.016), (0, 0.016)], (0.125, -0.130, 0.580), 'baja_hitam', seg=20, rot=(150, 0, -38))
    sphere(0.018, (0.110, -0.149, 0.543), 'lampu_hangat', seg=10)
    light('spot', '#ffcf8a', 260, (0.105, -0.155, 0.53), 2.5)
    collider((w + 0.02, d, 0.32), (0, -d / 2, 0))
    surface(-w / 2, -0.215, 0.13, -0.01, 0.318)


@asset('gantungan_baju', 'Gantungan Baju Tegak Lengkung', 'gantungan', price=525000, styles=['klasik', 'scandinavian'], tags=['pakaian', 'topi', 'tas'],
       tri_budget=9000, effects=dict(comfort=1, beauty=5), clearance=dict(front=0.3))
def gantungan_baju():
    K = 'kayu_walnut'
    lathe([(0.022, 0.16), (0.026, 0.20), (0.020, 0.24), (0.024, 0.60), (0.022, 1.30), (0.028, 1.33), (0.020, 1.36), (0.019, 1.70), (0.028, 1.72), (0.030, 1.75), (0.016, 1.78), (0.022, 1.80), (0, 1.825)], ZERO, K, seg=16)
    for i in range(4):                   # kaki dan kait kayu lengkung
        a = math.radians(45 + 90 * i)
        c, s = math.cos(a), math.sin(a)
        tube([(c * r, s * r, z) for r, z in ((0.012, 0.42), (0.10, 0.40), (0.15, 0.30), (0.165, 0.18), (0.20, 0.06), (0.255, 0.014), (0.275, 0.022))], 0.013, K, seg=8, radii=[0.013, 0.013, 0.013, 0.013, 0.013, 0.014, 0.010])
        for zz, k, off in ((1.62, 1.0, 0.0), (1.34, 0.62, 45.0)):
            b = a + math.radians(off)
            c2, s2 = math.cos(b), math.sin(b)
            pts = [(c2 * r * k, s2 * r * k, zz + z * k) for r, z in ((0.015, 0.0), (0.09, -0.055), (0.16, -0.035), (0.185, 0.035), (0.165, 0.10), (0.185, 0.165))]
            tube(smooth_path(pts, 3), 0.010, K, seg=8)
            sphere(0.015, (c2 * 0.186 * k, s2 * 0.186 * k, zz + 0.168 * k), K, seg=10)
    tube([(0.20 * math.cos(q), 0.20 * math.sin(q), 0.055) for q in [2 * math.pi * i / 28 for i in range(28)]], 0.008, K, seg=6, closed=True)
    # jaket, syal, topi, tas
    p = lambda i, r, z: (r * math.cos(math.radians(45 + 90 * i)), r * math.sin(math.radians(45 + 90 * i)), z)
    x, y, z = p(3, 0.205, 1.665)
    coat = [gather_coat(0.88), ]
    coat[0].location, coat[0].rotation_euler = (x, y, z), (0, 0, math.radians(45))
    x, y, z = p(2, 0.18, 1.62)
    for s, L in ((-1, 0.62), (1, 0.50)):
        pad(0.12, L, 0.022, 0.012, 0.009, 0.003, (x + s * 0.045 * 0.7, y - s * 0.045 * 0.7, z - L / 2 + 0.02), 'kain_terakota', rot=(90, 0, -45), seg=2)
    x, y, z = p(1, 0.176, 1.772)
    lathe([(0.150, 0.0), (0.152, 0.004), (0.085, 0.014), (0.082, 0.018), (0.076, 0.085), (0.055, 0.105), (0, 0.108)], (x, y, z - 0.055), 'rotan', seg=28, rot=(10, -14, 0), smooth=60)
    lathe([(0.0845, 0.016), (0.0830, 0.036)], (x, y, z - 0.055), 'kain_biru', seg=28, rot=(10, -14, 0))
    x, y, z = 0.0, -0.115, 1.40           # tas selempang di kait bawah
    tube(smooth_path([(x - 0.10, y - 0.01, z - 0.44), (x - 0.055, y, z - 0.15), (x, y - 0.0, z - 0.02), (x + 0.055, y, z - 0.15), (x + 0.10, y - 0.01, z - 0.44)], 4), 0.005, 'kulit_coklat', seg=6)
    box((0.24, 0.065, 0.19), (x, y - 0.012, z - 0.62), 'kulit_coklat', bevel=0.016, seg=3)
    box((0.236, 0.010, 0.10), (x, y - 0.047, z - 0.525), 'kulit_coklat', bevel=0.004)
    box((0.024, 0.006, 0.030), (x, y - 0.054, z - 0.535), 'kuningan', bevel=0.002)
    collider((0.46, 0.46, 1.80))
    interact('ambil', 'open_door', (0, -0.60, 0), 180, 'stand', approach=(0, -0.60))


def gather_coat(h=0.9, material='kain_abu'):
    """Jaket tergantung dari kerahnya; origin = titik kait."""
    n, secs = 28, []
    for k, w, d in ((0.0, 0.05, 0.04), (0.03, 0.12, 0.08), (0.09, 0.30, 0.11), (0.16, 0.36, 0.125), (0.45, 0.33, 0.13), (0.75, 0.37, 0.14), (1.0, 0.41, 0.15)):
        pts = []
        for i in range(n):
            a = 2 * math.pi * i / n
            f = 1 + 0.10 * min(1, k * 2) * math.cos(5 * a + 0.5)
            pts.append((w / 2 * f * math.cos(a), d / 2 * f * math.sin(a)))
        secs.append((pts, -h * k))
    parts = [loft(secs[::-1], ZERO, material, smooth=70)]
    for s in (-1, 1):
        parts.append(tube([(s * 0.13, 0, -0.10 * h), (s * 0.195, -0.005, -0.30 * h), (s * 0.205, -0.015, -0.52 * h), (s * 0.20, -0.02, -0.70 * h)], 0.05, material, seg=10, radii=[0.045, 0.050, 0.044, 0.040]))
        parts.append(box((0.085, 0.012, 0.055), (s * 0.095, -0.066, -0.72 * h), material, bevel=0.004))
        parts.append(tube([(0, -0.012, -0.012), (s * 0.045, -0.050, -0.10 * h), (s * 0.016, -0.066, -0.27 * h)], 0.014, material, seg=6))
    for k in range(4):
        parts.append(cyl(0.008, 0.004, (0.012, -0.068 - 0.002 * k, -h * (0.34 + 0.13 * k)), 'kayu_walnut', seg=8, axis='y', bevel=0))
    return join(parts, 'jaket')
