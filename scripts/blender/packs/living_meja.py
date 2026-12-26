"""Pack living, gelombang 2: meja, bufet, dan rak."""
from living_alat import *


@asset('meja_tamu_bundar', 'Meja Tamu Bundar Susun', 'meja', price=1750000, styles=['minimalis', 'scandinavian'], tags=['meja', 'marmer', 'bundar'],
       effects=dict(comfort=2, beauty=6), clearance=dict(front=0.35, back=0.35))
def meja_tamu_bundar():
    for (cx, cy), R, h, m in (((-0.17, 0.06), 0.38, 0.43, 'marmer_putih'), ((0.32, -0.12), 0.25, 0.34, 'kayu_walnut')):
        t = 0.024
        lathe([(0, 0), (R - 0.02, 0), (R - 0.004, 0.009), (R, t * 0.6), (R - 0.003, t - 0.003), (R - 0.008, t), (0, t)], (cx, cy, h - t), m, seg=56)
        cincin(R - 0.055, h - t - 0.006, 0.006, 'baja_hitam', seg=6, n=40, c=(cx, cy))
        for i in range(3):                      # kaki jepit rambut
            a = math.radians(120 * i + (30 if R > 0.3 else 90))
            u, v = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
            c, z = Vector((cx, cy, 0)), Vector((0, 0, 1))
            atas, bawah = R - 0.055, R - 0.03
            tube(halus([c + u * atas + v * 0.055 + z * (h - t), c + u * (bawah - 0.006) + v * 0.02 + z * 0.06, c + u * bawah + z * 0.0055,
                        c + u * (bawah - 0.006) - v * 0.02 + z * 0.06, c + u * atas - v * 0.055 + z * (h - t)], 5), 0.0055, 'baja_hitam', seg=7)
            p = box((0.14, 0.04, 0.004), ZERO, 'baja_hitam', bevel=0.001, seg=1)
            p.location, p.rotation_euler = c + u * (atas - 0.008) + z * (h - t - 0.004), (0, 0, a + math.pi / 2)
        collider((R * 1.72, R * 1.72, h), (cx, cy, 0))
    surface(-0.17 - 0.26, 0.06 - 0.26, -0.17 + 0.26, 0.06 + 0.26, 0.43)
    surface(0.32 - 0.16, -0.12 - 0.16, 0.32 + 0.16, -0.12 + 0.05, 0.34)


@asset('meja_sudut_besi', 'Meja Sudut Besi Industrial', 'meja', price=720000, styles=['industrial'], tags=['meja', 'besi', 'kayu', 'sudut'],
       effects=dict(comfort=1, beauty=4))
def meja_sudut_besi():
    b, w, h = 'baja_hitam', 0.46, 0.56
    q = w / 2 - 0.006
    # rangka besi siku: tiap tiang dua sirip tegak lurus
    for sx in S:
        for sy in S:
            box((0.036, 0.005, h - 0.03), (sx * (w / 2 - 0.018), sy * (w / 2 - 0.0025), 0.004), b, bevel=0.0012, seg=1)
            box((0.005, 0.036, h - 0.03), (sx * (w / 2 - 0.0025), sy * (w / 2 - 0.018), 0.004), b, bevel=0.0012, seg=1)
            cyl(0.02, 0.006, (sx * (w / 2 - 0.016), sy * (w / 2 - 0.016), 0), 'karet_hitam', seg=12, bevel=0.001)
    for z in (0.14, h - 0.062):
        for s in S:
            box((w - 0.012, 0.005, 0.03), (0, s * (w / 2 - 0.007), z), b, bevel=0.001, seg=1)
            box((0.005, w - 0.012, 0.03), (s * (w / 2 - 0.007), 0, z), b, bevel=0.001, seg=1)
    for sx in S:                                # paku keling
        for sy in S:
            for z in (0.155, h - 0.047):
                sphere(0.0058, (sx * (w / 2 - 0.018), sy * (w / 2 + 0.0005), z), 'stainless', scale=(1, 0.6, 1), seg=8)
                sphere(0.0058, (sx * (w / 2 + 0.0005), sy * (w / 2 - 0.018), z), 'stainless', scale=(0.6, 1, 1), seg=8)
    for s in S:                                 # silang penguat samping
        for a in S:
            tongkat((s * (w / 2 - 0.011), -a * q, 0.17), (s * (w / 2 - 0.011), a * q, h - 0.06), 0.004, None, b, 6)
        lathe([(0, 0), (0.018, 0), (0.018, 0.004), (0, 0.006)], (s * (w / 2 - 0.013), 0, (h + 0.11) / 2), b, seg=14, rot=(0, 90 * s, 0))
    # daun papan bekas
    for i in range(4):
        box((w - 0.004, w / 4 - 0.004, 0.03), (0, -w / 2 + (i + 0.5) * w / 4, h - 0.03), 'kayu_walnut', bevel=0.004, grain=0)
    # rak bawah kawat dengan majalah
    for i in range(12):
        tongkat((-q, -q + 2 * q * (i + 0.5) / 12, 0.165), (q, -q + 2 * q * (i + 0.5) / 12, 0.165), 0.0028, None, b, 6)
    for i in range(3):
        tongkat((-0.15 + 0.15 * i, -q, 0.1605), (-0.15 + 0.15 * i, q, 0.1605), 0.0035, None, b, 6)
    rnd = random.Random(8)
    for i, m in enumerate(('cat_arang', 'cat_terakota', 'kertas', 'cat_kuning', 'plastik_biru')):
        box((0.21, 0.275, 0.006), (rnd.uniform(-0.02, 0.02) - 0.04, rnd.uniform(-0.015, 0.015), 0.168 + i * 0.0062), m, bevel=0.001, seg=1, rot=(0, 0, rnd.uniform(-9, 9)))
    surface(-w / 2 + 0.02, -w / 2 + 0.02, w / 2 - 0.02, w / 2 - 0.02, h)


@asset('meja_konsol_klasik', 'Meja Konsol Mahoni', 'meja', price=2650000, styles=['klasik'], tags=['meja', 'konsol', 'mahoni', 'ukir'],
       effects=dict(comfort=1, beauty=10), clearance=dict(front=0.4))
def meja_konsol_klasik():
    m, w, d, h = 'kayu_mahoni', 1.15, 0.38, 0.8
    # daun meja: denah depan bergelombang (serpentin), dua lapis moulding
    def denah(k):
        n = 26
        f = [(-w / 2 + k + (w - 2 * k) * i / n, -d / 2 + k + 0.03 * math.cos(2 * math.pi * i / n) ** 2 - 0.0) for i in range(n + 1)]
        return f + [(w / 2 - k, d / 2), (-w / 2 + k, d / 2)]
    prism(denah(0), 0.018, (0, 0, h - 0.018), m, plane='xy', bevel=0.005, grain=0)
    prism(denah(0.012), 0.012, (0, 0, h - 0.03), m, plane='xy', bevel=0.003, grain=0)
    zb, yf = h - 0.15, -d / 2 + 0.05
    # badan dengan dua laci
    for s in S:
        box((0.02, d - 0.07, 0.12), (s * (w / 2 - 0.055), 0.015, zb), m, bevel=0.002)
    box((w - 0.11, 0.016, 0.12), (0, d / 2 - 0.018, zb), m, bevel=0.002, grain=0)
    box((0.03, d - 0.08, 0.12), (0, 0.01, zb), m, bevel=0.002, grain=2)
    box((w - 0.13, d - 0.08, 0.01), (0, 0.01, zb), m, bevel=0, grain=0)
    # lis bawah bergelombang (apron) + ukiran
    n, L = 40, w / 2 - 0.075
    tepi = [(-L + 2 * L * i / n, zb + 0.004 - 0.052 * math.cos(math.pi * (i / n - 0.5)) ** 6 - 0.02 * abs(math.sin(3 * math.pi * i / n)) ** 0.8) for i in range(n + 1)]
    prism(tepi + [(L, zb + 0.018), (-L, zb + 0.018)], 0.018, (0, yf + 0.004, 0), m, bevel=0.003, grain=0)
    y = yf - 0.0052
    bunga_ukir(0, zb - 0.02, y, 0.03, m, 8, 0.007)
    for s in S:
        sulur(s * 0.075, zb - 0.011, 0.021, y, m, arah=s, a0=90 + 90 * s, tebal=0.0045, n=13)
        sulur(s * 0.135, zb - 0.003, 0.0155, y, m, arah=-s, a0=90 + 90 * s, tebal=0.0038, n=13)
        daun_ukir(s * 0.165, zb - 0.002, y, 0.05, 0.016, m, s * 82, 0.006)
    lw = w / 2 - 0.055 - 0.01 - 0.015 - 0.004

    def muka(loc):
        x, yy, z = loc
        return [box((lw, 0.02, 0.1), (x, yy + 0.01, z), m, bevel=0.004, grain=0), box((lw - 0.045, 0.006, 0.062), (x, yy - 0.001, z + 0.019), m, bevel=0.0028, grain=0)]

    def tarikan(c):                             # pegangan cincin kuningan
        x, yy, z = c
        o = [lathe([(0, 0), (0.016, 0), (0.013, 0.004), (0.005, 0.006), (0.005, 0.012), (0, 0.013)], ZERO, 'kuningan', seg=14)]
        o[0].location, o[0].rotation_euler = (x, yy - 0.004, z + 0.006), (math.pi / 2, 0, 0)
        return o + [tube([(x + 0.017 * math.cos(math.radians(a)), yy - 0.0135 - 0.0015 * math.cos(math.radians(a)) ** 2, z - 0.01 + 0.017 * math.sin(math.radians(a))) for a in range(0, 360, 24)], 0.0021, 'kuningan', seg=5, closed=True)]
    for s, nm in ((-1, 'laci_kiri'), (1, 'laci_kanan')):
        laci(nm, lw, 0.1, d - 0.1, (s * (0.017 + lw / 2), yf - 0.004, zb + 0.013), m, pegangan=tarikan, muka=muka)
    for sx in S:
        for sy in S:
            box((0.05, 0.05, 0.125), (sx * (w / 2 - 0.06), sy * (d / 2 - 0.06) + 0.005, zb - 0.005), m, bevel=0.004)
            kaki_cabriole(sx * (w / 2 - 0.06), sy * (d / 2 - 0.06) + 0.005, zb, sx * 0.8, -1 if sy < 0 else 0.15, m, 1.0)
            if sy < 0:
                daun_ukir(sx * (w / 2 - 0.052), zb - 0.09, -d / 2 + 0.018, 0.085, 0.034, m, 0, 0.008)
    collider((w, d, h))
    surface(-w / 2 + 0.03, -d / 2 + 0.04, w / 2 - 0.03, d / 2 - 0.02, h)
    snap('belakang', 'wall-back', (0, d / 2, 0))


@asset('bufet_tv_klasik', 'Bufet TV Ukir Mahoni', 'bufet', price=5600000, styles=['klasik'], tags=['rak', 'bufet', 'tv', 'penyimpanan', 'ukir'],
       effects=dict(comfort=2, beauty=11), clearance=dict(front=0.55))
def bufet_tv_klasik():
    m, w, d, h = 'kayu_mahoni', 1.8, 0.48, 0.66
    f = -d / 2 + 0.02
    # alas berundak, kaki braket, mahkota berlapis
    for sx in S:
        for sy in S:
            pts = [(0, 0), (0.05, 0), (0.06, 0.02), (0.085, 0.04), (0.14, 0.05), (0.14, 0.075), (0, 0.075)]
            prism([(sx * (w / 2 - a), z) for a, z in pts], 0.03, (0, sy * (d / 2 - 0.016), 0), m, bevel=0.003)
            box((0.03, 0.12, 0.074), (sx * (w / 2 - 0.0165), sy * (d / 2 - 0.075), 0), m, bevel=0.003)
    box((w, d, 0.022), (0, 0, 0.07), m, bevel=0.006, grain=0)
    box((w - 0.03, d - 0.03, 0.016), (0, 0, 0.09), m, bevel=0.003, grain=0)
    for k, z, t in ((0.03, h - 0.05, 0.014), (0.012, h - 0.037, 0.014), (0.0, h - 0.024, 0.024)):
        box((w - 2 * k, d - 2 * k, t), (0, 0, z), m, bevel=0.005, grain=0)
    zi, zt, xd = 0.106, h - 0.05, 0.36
    for x in (-w / 2 + 0.035, -xd, xd, w / 2 - 0.035):
        box((0.026, d - 0.06, zt - zi), (x, 0.004, zi), m, bevel=0.002)
    box((w - 0.07, 0.01, zt - zi), (0, d / 2 - 0.03, zi), m, bevel=0, grain=0)
    # pilaster bubut di sudut depan dan di sisi relung
    for x in (-w / 2 + 0.032, w / 2 - 0.032, -xd, xd):
        lathe([(0, 0), (0.019, 0), (0.019, 0.02), (0.012, 0.028), (0.016, 0.05), (0.0145, 0.22), (0.017, 0.4), (0.011, 0.425), (0.018, 0.44), (0.018, zt - zi), (0, zt - zi)], (x, f - 0.004, zi), m, seg=14)
    # pintu ukir kiri-kanan
    dw, dh = w / 2 - 0.05 - xd - 0.022, zt - zi - 0.008
    for s, nm in ((-1, 'pintu_kiri'), (1, 'pintu_kanan')):
        cx, z0 = s * (xd + w / 2 - 0.032) / 2, zi + 0.004
        p = pintu_panel(dw, dh, (cx, f, z0), m)
        cz, y = z0 + dh / 2, f - 0.0005
        p += bunga_ukir(cx, cz, y, 0.05, m, 8, 0.01)
        for a in S:
            for b in S:
                p += sulur(cx + a * 0.062, cz + b * 0.088, 0.034, y, m, arah=a * b, a0=90 + 90 * a, tebal=0.0055, n=14)
            p.append(daun_ukir(cx, cz + a * 0.05, y, 0.075, 0.032, m, 0 if a > 0 else 180, 0.009))
            p.append(daun_ukir(cx + a * 0.05, cz, y, 0.055, 0.026, m, 90 * a, 0.008))
        p.append(kenop((cx - s * (dw / 2 - 0.028), f, cz), r=0.011))
        moving(nm, p, (cx + s * dw / 2, f, z0), axis=(0, 0, 1), range=(0, s * 100))
    # relung tengah terbuka dan dua laci
    zl = zi + 0.19
    box((2 * xd - 0.026, d - 0.07, 0.018), (0, 0.004, zl), m, bevel=0.002, grain=0)
    box((0.02, d - 0.07, zl - zi), (0, 0.004, zi), m, bevel=0.002)
    lw = xd - 0.013 - 0.01 - 0.006
    for s, nm in ((-1, 'laci_kiri'), (1, 'laci_kanan')):
        cx = s * (0.013 + lw / 2)

        def muka(loc, cx=cx):
            x, yy, z = loc
            return [box((lw, 0.02, 0.184), (x, yy + 0.01, z), m, bevel=0.002, grain=0), box((lw - 0.06, 0.008, 0.12), (x, yy - 0.001, z + 0.03), m, bevel=0.0035, grain=0)]
        laci(nm, lw, 0.18, d - 0.09, (cx, f + 0.002, zi + 0.003), m, muka=muka, pegangan=lambda c: [kenop((c[0] + q * 0.075, c[1] - 0.004, c[2]), r=0.01) for q in S])
    # lengkung ukir di atas relung
    n, L = 24, xd - 0.018
    prism([(-L + 2 * L * i / n, zt - 0.018 - 0.03 * abs(2 * i / n - 1) ** 2.5) for i in range(n + 1)] + [(L, zt), (-L, zt)], 0.014, (0, f + 0.012, 0), m, bevel=0.002, grain=0)
    collider((w, d, h))
    surface(-w / 2 + 0.03, -d / 2 + 0.03, w / 2 - 0.03, d / 2 - 0.03, h)
    surface(-xd + 0.03, -d / 2 + 0.05, xd - 0.03, d / 2 - 0.06, zl + 0.018)
    snap('belakang', 'wall-back', (0, d / 2, 0))


@asset('rak_gantung_heksagon', 'Rak Gantung Sarang Lebah', 'rak_dinding', placement='wall', price=420000, styles=['scandinavian', 'minimalis'],
       tags=['rak', 'gantung', 'dinding', 'pasang:1.35'], effects=dict(beauty=7))
def rak_gantung_heksagon():
    R, t, d = 0.2, 0.016, 0.13                  # jari-jari luar, tebal papan, dalam
    ap = R * math.cos(math.pi / 6)

    def heks(cx, cz, m, punggung):
        for k in range(6):                      # enam papan bersambung miring (miter)
            hl, k2 = R / 2, t * math.tan(math.pi / 6)
            o = prism([(-hl, ap), (hl, ap), (hl - k2, ap - t), (-hl + k2, ap - t)], d, ZERO, m, bevel=0.0015, grain=0)
            o.matrix_world = Matrix.Translation((cx, -d / 2 - 0.001, cz)) @ Matrix.Rotation(math.radians(60 * k), 4, 'Y')
        if punggung:
            q = [((R - t) * math.cos(math.radians(60 * i)), (R - t) * math.sin(math.radians(60 * i))) for i in range(6)]
            prism(q, 0.006, (cx, -0.005, cz), punggung, bevel=0)
    dx, dz = 1.5 * R + 0.003, ap + 0.002
    pos = [(-dx, ap, 'kayu_pinus', None), (0, ap + dz, 'kayu_pinus', 'cat_hijau_sage'), (dx, ap, 'kayu_pinus', None), (0, ap + 3 * dz, 'kayu_pinus', None), (dx, ap + 2 * dz, 'kayu_pinus', 'cat_terakota')]
    for x, z, m, p in pos:
        heks(x, z, m, p)
    a = -ap + t
    # isi: tanaman, buku, kendi kecil, lilin
    pot_tanaman(0, -0.07, ap + 3 * dz + a, 0.036, 0.06, 'cat_terakota', 11, 0.12, seed=3, depan=True)
    rnd, x = random.Random(5), -dx - 0.075
    for i in range(5):
        o = buku(rnd.uniform(0.016, 0.026), rnd.uniform(0.15, 0.19), 0.105, SAMPUL[(i * 5 + 1) % len(SAMPUL)], [(0.7, 0.02, 'kertas')] if i % 2 else [])
        w = max(v.co.x for v in o.data.vertices)
        o.location = (x, -0.122, ap + a)
        x += w + 0.001
    lathe([(0, 0), (0.022, 0), (0.04, 0.03), (0.042, 0.05), (0.024, 0.085), (0.012, 0.105), (0.018, 0.13), (0.013, 0.13), (0.008, 0.105), (0, 0.1)], (0, -0.066, ap + dz + a), 'keramik_putih', seg=18)
    for q, h in ((-0.03, 0.08), (0.035, 0.055)):
        lathe([(0, 0), (0.021, 0), (0.021, h), (0.004, h + 0.002), (0, h + 0.002)], (dx + q, -0.065, ap + 2 * dz + a), 'kain_putih', seg=14)
        cyl(0.0012, 0.012, (dx + q, -0.065, ap + 2 * dz + a + h), 'karet_hitam', seg=5, bevel=0)
    surface(dx - 0.085, -d + 0.01, dx + 0.085, -0.012, ap + a)


@asset('rak_pipa_industrial', 'Rak Pipa Besi Industrial', 'rak', price=2850000, styles=['industrial'], tags=['rak', 'buku', 'besi', 'penyimpanan'],
       effects=dict(hiburan=6, comfort=1, beauty=8), clearance=dict(front=0.55))
def rak_pipa_industrial():
    b, w, d, h, rnd = 'baja_hitam', 1.15, 0.34, 1.86, random.Random(33)
    zs = [0.14, 0.55, 0.96, 1.37, 1.76]
    px, py = w / 2 - 0.09, d / 2 - 0.055

    def soket(p, ax, l=0.034, r=0.0175):        # sambungan pipa berulir
        x, y, z = p
        o = lathe([(r * 0.8, -l / 2), (r * 1.12, -l / 2 + 0.002), (r * 1.12, -l / 2 + 0.008), (r, -l / 2 + 0.01), (r, l / 2 - 0.01), (r * 1.12, l / 2 - 0.008), (r * 1.12, l / 2 - 0.002), (r * 0.8, l / 2)], ZERO, b, seg=10)
        o.location, o.rotation_euler = (x, y, z), {'z': (0, 0, 0), 'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0)}[ax]
    for sx in S:
        for sy in S:
            lathe([(0, 0), (0.034, 0), (0.034, 0.005), (0.018, 0.009), (0.018, 0.022), (0.0125, 0.022)], (sx * px, sy * py, 0), b, seg=14)
            cyl(0.0125, h - 0.03, (sx * px, sy * py, 0.01), b, seg=10, bevel=0)
            for z in zs:
                soket((sx * px, sy * py, z - 0.02), 'z')
            soket((sx * px, sy * py, h - 0.02), 'z', 0.036)
        for z in zs + [h + 0.012]:
            tongkat((sx * px, -py, z - 0.02), (sx * px, py, z - 0.02), 0.011, None, b, 8)
    tongkat((-px, py, 0.07), (px, py, 0.07), 0.011, None, b, 8)
    for a in S:                                 # silang tarik di punggung
        tongkat((-px, py + 0.016, zs[0] + 0.03 if a > 0 else zs[-1] - 0.05), (px, py + 0.016, zs[-1] - 0.05 if a > 0 else zs[0] + 0.03), 0.004, None, b, 6)
    for z in zs:
        for k in S:
            box((w, d / 2 - 0.004, 0.032), (0, k * d / 4, z - 0.008), 'kayu_walnut', bevel=0.005, seg=1, grain=0)
    a = [z + 0.024 for z in zs]
    # isi: peti kayu, buku, kaleng, tanaman; ambalan lain dibiarkan kosong untuk pemain
    for cx, wd in ((-0.3, 0.42), (0.2, 0.42)):
        for i in range(3):
            for s in S:
                box((wd, 0.012, 0.062), (cx, s * 0.125, a[0] + 0.004 + i * 0.072), 'kayu_pinus', bevel=0.002, seg=1, grain=0)
                box((0.012, 0.238, 0.062), (cx + s * (wd / 2 - 0.007), 0, a[0] + 0.004 + i * 0.072), 'kayu_pinus', bevel=0.002, seg=1, grain=1)
        box((wd - 0.02, 0.236, 0.01), (cx, 0, a[0] + 0.004), 'kayu_pinus', bevel=0, grain=0)
        for sx in S:
            for sy in S:
                box((0.02, 0.02, 0.2), (cx + sx * (wd / 2 - 0.024), sy * 0.108, a[0] + 0.006), 'kayu_pinus', bevel=0, grain=2)
    baris_buku(rnd, -w / 2 + 0.13, 0.0, a[1], 0.27, -0.12, dmax=0.19)
    tumpuk_buku(rnd, 0.3, -0.1, a[1], 4)
    tumpuk_buku(rnd, -0.3, -0.1, a[3], 3)
    baris_buku(rnd, 0.02, w / 2 - 0.12, a[3], 0.27, -0.12, dmax=0.19)
    # lampu pijar pajangan & kaleng
    for x, r, q, m in ((0.02, 0.045, 0.12, 'aluminium'), (0.13, 0.036, 0.09, 'plastik_merah')):
        lathe([(0, 0), (r, 0), (r, 0.004), (r - 0.0015, 0.007), (r - 0.0015, q - 0.007), (r, q - 0.004), (r, q), (r - 0.004, q), (r - 0.004, q - 0.004), (0, q - 0.004)], (x - 0.42, -0.02, a[4]), m, seg=18)
    pot_tanaman(0.35, 0, a[4], 0.075, 0.12, 'beton_halus', 14, 0.2, ('daun_tua', 'daun_hijau'), seed=9)
    interact('baca', ['read'], (0, -d / 2 - 0.4, 0), 180, 'stand')
    collider((w, d, h))
    surface(-w / 2 + 0.12, -d / 2 + 0.02, w / 2 - 0.12, d / 2 - 0.03, a[2])
    snap('belakang', 'wall-back', (0, d / 2 + 0.005, 0))
