"""Pack living, gelombang 1: 10 aset wajib ruang keluarga. Helper ada di living_alat.py."""
from living_alat import *


# ================================================================ sofa & kursi

@asset('sofa_minimalis_2', 'Sofa Minimalis 2 Dudukan', 'sofa', price=4200000, styles=['minimalis', 'scandinavian'],
       tags=['duduk', 'sofa', 'kain'], preview=True, effects=dict(kenyamanan=18, hiburan=2, comfort=7, beauty=5), clearance=dict(front=0.6))
def sofa_minimalis_2():
    w, d, kain = 1.62, 0.86, 'kain_abu'
    la, zb = 0.135, 0.165                       # tebal lengan, alas badan
    wi = w - 2 * la
    # kaki dan plint kayu
    for sx in S:
        for sy in S:
            kaki(sx * (w / 2 - 0.12), sy * (d / 2 - 0.11), 0.135, 0.012, 0.021, sx * 0.025, sy * 0.025, sepatu='kuningan')
    for sy in S:
        box((w - 0.09, 0.05, 0.032), (0, sy * (d / 2 - 0.1), 0.133), 'kayu_oak', bevel=0.006)
    for sx in S:
        box((0.05, d - 0.25, 0.032), (sx * (w / 2 - 0.12), 0, 0.133), 'kayu_oak', bevel=0.006)
    # badan: dek, sandaran, lengan
    box((wi + 0.02, d - 0.06, 0.1), (0, 0, zb), kain, bevel=0.012)
    jok(wi + 0.01, 0.58, 0.13, (0, d / 2 - 0.004, zb + 0.29), kain, rot=(90, 0, 0), crown=0.008, crown_b=0.008, r=0.04, wrinkle=0)
    for sx in S:
        jok(d, 0.455, la, (sx * (w / 2) if sx < 0 else w / 2 - la, 0, zb + 0.2275), kain, rot=(90, 0, 90),
            crown=0.012, crown_b=0.012, r=0.05, bulge=0.004, wrinkle=0)
    # jok & sandaran lepas
    cw = wi / 2 - 0.004
    for i, sx in enumerate(S):
        jok(cw, 0.655, 0.185, (sx * wi / 4, -0.095, zb + 0.098), kain, r=0.04, crown=0.034, wrinkle=0.0015, seed=i)
        jok(cw - 0.006, 0.43, 0.17, (sx * wi / 4, 0.276, 0.64), kain, rot=(79, 0, 0), r=0.05, crown=0.05, crown_b=0.012, wrinkle=0.003, seed=i + 5)
    bantal(0.4, 0.4, 0.14, (-0.462, -0.03, 0.444), 'kain_terakota', rot=(-16, 0, 12), seed=1)
    bantal(0.42, 0.29, 0.12, (0.45, -0.03, 0.444), 'kain_krem', rot=(-16, 0, -10), seed=2)
    collider((w, d, 0.44))
    collider((w, 0.24, 0.42), (0, d / 2 - 0.12, 0.44))
    dudukan([-wi / 4, wi / 4], -0.06, 0.44, -d / 2, ('sit', 'watch_tv', 'read', 'relax', 'nap', 'chat'))
    snap('belakang', 'wall-back', (0, d / 2, 0))


@asset('sofa_jati_3', 'Kursi Tamu Jati 3 Dudukan', 'sofa', price=6750000, styles=['klasik', 'tropis', 'kampung'],
       tags=['duduk', 'sofa', 'jati', 'kayu'], preview=True, effects=dict(kenyamanan=14, hiburan=2, comfort=6, beauty=8), clearance=dict(front=0.6))
def sofa_jati_3():
    j, X, XM = 'kayu_jati', 0.93, 0.31
    # kaki depan bubut + tiang lengan
    kaki_p = [(0, 0), (0.017, 0), (0.021, 0.012), (0.016, 0.03), (0.024, 0.075), (0.033, 0.15), (0.03, 0.2), (0.019, 0.232), (0.029, 0.244), (0.029, 0.256), (0.022, 0.265), (0.022, 0.29)]
    lengan_p = [(0.022, 0), (0.028, 0.012), (0.018, 0.03), (0.026, 0.09), (0.018, 0.145), (0.027, 0.16), (0.021, 0.175), (0.021, 0.19)]
    for x in (-X, -XM, XM, X):
        lathe(kaki_p, (x, -0.33, 0), j, seg=16)
        box((0.064, 0.064, 0.125), (x, -0.33, 0.28), j, bevel=0.005)
        if abs(x) == X:
            lathe(lengan_p, (x, -0.33, 0.403), j, seg=16)
        # tiang belakang menekuk mengikuti condong sandaran
        prism([(0.335, 0), (0.383, 0), (0.352, 0.4), (0.425, 0.86), (0.382, 0.86), (0.29, 0.4), (0.29, 0.28)], 0.05, (x, 0, 0), j, plane='yz', bevel=0.005)
    # rangka dudukan
    box((2 * X - 0.05, 0.034, 0.085), (0, -0.334, 0.293), j, bevel=0.004)
    box((2 * X - 0.05, 0.03, 0.075), (0, 0.312, 0.295), j, bevel=0.004)
    for x in (-X, X):
        box((0.034, 0.6, 0.085), (x, -0.01, 0.293), j, bevel=0.004)
        box((0.028, 0.62, 0.035), (x, 0.01, 0.11), j, bevel=0.004)
    for x in (-XM, XM):
        slat((0.03, 0.6, 0.06), (x, -0.01, 0.305), j)
    slat((2 * X, 0.028, 0.035), (0, 0.02, 0.112), j, bevel=0.004)
    for i in range(7):
        slat((2 * X - 0.05, 0.06, 0.014), (0, -0.27 + i * 0.088, 0.363), j)
    # sandaran tangan: denah melebar di depan, ujung membulat
    for sx in S:
        pts = [(-0.028, 0.39), (-0.028, 0.05), (-0.03, -0.18), (-0.044, -0.3)]
        pts += [(0.046 * math.cos(math.radians(a)), -0.345 + 0.05 * math.sin(math.radians(a))) for a in range(180, 361, 20)]
        pts += [(0.044, -0.3), (0.03, -0.18), (0.028, 0.05), (0.028, 0.39)]
        prism(pts, 0.03, (sx * X, 0, 0.592), j, plane='xy', bevel=0.009, grain=1)
        for i in range(5):                      # kisi samping
            slat((0.016, 0.032, 0.222), (sx * X, -0.235 + i * 0.11, 0.375), j)
    # sandaran berkisi, dibuat tegak lalu dicondongkan
    p = [box((2 * X, 0.032, 0.05), (0, 0, 0.055), j, bevel=0.004), box((2 * X, 0.03, 0.04), (0, 0, 0.36), j, bevel=0.004)]
    n = 28
    top = [(-1.0 + 2.0 * i / n) for i in range(n + 1)]
    crest = [(x, 0.462 + 0.062 * math.cos(math.pi / 2 * x) ** 2 + 0.016 * math.cos(3 * math.pi * x) ** 2) for x in top]
    p.append(prism([(1.0, 0.425), (0.94, 0.412), (-0.94, 0.412), (-1.0, 0.425)] + crest, 0.036, ZERO, j, bevel=0.007, grain=0))
    wajik = [(0.055, 0), (0, 0.085), (-0.055, 0), (0, -0.085)]
    for b in (-1, 0, 1):
        cx = b * 0.62
        panel = box((0.17, 0.016, 0.262), (cx, 0, 0.102), j, bevel=0.003)
        p.append(cut(panel, prism(wajik, 0.1, (cx, 0, 0.233), j, bevel=0)))
        p.append(prism([(a * 0.42, c * 0.42) for a, c in wajik], 0.02, (cx, 0, 0.233), j, bevel=0.004))
        p.append(slat((0.012, 0.01, 0.19), (cx, 0, 0.138), j, bevel=0.002))
        p.append(slat((0.13, 0.01, 0.012), (cx, 0, 0.227), j, bevel=0.002))
        for s in S:
            for q in (0.125, 0.175, 0.225):
                p.append(slat((0.022, 0.016, 0.262), (cx + s * q, 0, 0.102), j))
        for q in (-0.2, 0, 0.2):                # roset antara dua palang atas
            p.append(slat((0.03, 0.018, 0.02), (cx + q, 0, 0.396), j))
    p.append(prism([(a * 1.5, c * 0.32) for a, c in wajik], 0.012, (0, -0.02, 0.482), j, bevel=0.004))
    kelompok(p, (0, 0.325, 0.4), (-9, 0, 0))
    # jok kain dan bantal batik
    for i, x in enumerate((-0.607, 0, 0.607)):
        jok(0.598, 0.6, 0.085, (x, -0.035, 0.377), 'kain_krem', r=0.03, edge=0.016, crown=0.022, bulge=0.004, seed=i, wrinkle=0.003)
    for sx in S:
        bantal(0.4, 0.4, 0.13, (sx * 0.66, 0.16, 0.452), 'kain_batik', rot=(-20, 0, -sx * 10), pipe_mat='kain_krem', seed=sx + 3)
    collider((1.97, 0.76, 0.46), (0, 0.0, 0))
    collider((1.97, 0.16, 0.46), (0, 0.36, 0.46))
    dudukan([-0.607, 0, 0.607], -0.06, 0.46, -0.4, ('sit', 'watch_tv', 'read', 'relax', 'nap', 'chat'))
    snap('belakang', 'wall-back', (0, 0.45, 0))


@asset('kursi_rotan', 'Kursi Rotan Anyam', 'kursi', price=1350000, styles=['tropis', 'kampung', 'scandinavian'],
       tags=['duduk', 'kursi', 'rotan', 'anyaman'], effects=dict(kenyamanan=12, hiburan=1, comfort=5, beauty=7), clearance=dict(front=0.55))
def kursi_rotan():
    b = 'bambu'

    def bibir(th):
        s = max(0.0, math.sin(math.radians(th)))
        return super_elips(0.355, 0.33, th, 0.62, 0.02, 0.61 + 0.25 * s ** 1.6)

    def dasar(th):
        return super_elips(0.3, 0.29, th, 0.55, 0.0, 0.345)
    # satu batang menerus: kaki depan -> lengan -> sandaran -> lengan -> kaki depan
    kiri = [(-0.3, -0.3, 0), (-0.288, -0.285, 0.2), (-0.286, -0.278, 0.4), (-0.292, -0.268, 0.53)]
    rim = [bibir(th) for th in range(-35, 216, 14)]
    batang([(-x, y, z) for x, y, z in kiri] + rim + kiri[::-1], 0.0145, b, seg=8, n=3)
    # gelang dudukan ganda, gelang bawah, kaki belakang
    for dz in (0, -0.03):
        tube([dasar(a) + Vector((0, 0, dz)) for a in range(0, 360, 12)], 0.012, b, seg=7, closed=True)
    tube([super_elips(0.285, 0.28, a, 0.55, 0.0, 0.13) for a in range(0, 360, 15)], 0.009, b, seg=6, closed=True)
    for sx in S:
        batang([(sx * 0.28, 0.315, 0), (sx * 0.262, 0.285, 0.2), (sx * 0.258, 0.278, 0.36), (sx * 0.272, 0.312, 0.6), (sx * 0.268, 0.312, 0.758)], 0.0135, b, n=3)
        # busur penguat kaki
        batang([(sx * 0.288, -0.24, 0.14), (sx * 0.292, -0.12, 0.27), (sx * 0.295, 0, 0.312), (sx * 0.29, 0.12, 0.27), (sx * 0.27, 0.25, 0.14)], 0.007, b, seg=6, n=3)
    batang([(-0.24, -0.283, 0.14), (-0.12, -0.288, 0.27), (0, -0.29, 0.312), (0.12, -0.288, 0.27), (0.24, -0.283, 0.14)], 0.007, b, seg=6, n=3)

    # sandaran: lungsin silang (lubang wajik) + pakan rapat di bawah dan atas
    def muka(u, v):
        th = -32 + 244 * u
        p = dasar(th).lerp(bibir(th), v)
        n = Vector((p.x / 0.33, (p.y - 0.01) / 0.31, 0)).normalized()
        return p + n * 0.016 * math.sin(math.pi * v), n
    m = 24
    for arah in S:
        for i in range(m + 1):
            pts = [muka(min(1, max(0, (i + arah * 1.5 * (v - 0.5)) / m)), v)[0] for v in (0, 0.25, 0.5, 0.75, 1)]
            tube(pts, 0.0032, 'rotan', seg=4)
    us = [i / (2 * m) for i in range(2 * m + 1)]
    anyam(muka, us, [0.06, 0.12, 0.18, 0.24, 0.72, 0.785, 0.85, 0.915], r_pakan=0.0065, amp=0.0045)
    # lilitan di setiap sambungan
    for sx in S:
        lilit((sx * 0.287, -0.279, 0.34), (0, 0, 1), 0.017, 0.07, 8, ppt=6)
        lilit((sx * 0.29, -0.287, 0.13), (0, 0, 1), 0.015, 0.035, 4, ppt=6)
        lilit((sx * 0.259, 0.279, 0.33), (0, 0, 1), 0.016, 0.07, 8, ppt=6)
        lilit((sx * 0.266, 0.295, 0.13), (0, 0, 1), 0.015, 0.035, 4, ppt=6)
        th = -14
        lilit(bibir(th), bibir(th + 8) - bibir(th - 8), 0.0155, 0.09, 10, ppt=6)
    lilit(bibir(90), (1, 0, 0), 0.0155, 0.12, 13, ppt=6)
    # dudukan: bilah di bawah jok
    for i in range(6):
        tube([(-0.29, -0.2 + i * 0.08, 0.35), (0.29, -0.2 + i * 0.08, 0.35)], 0.008, b, seg=5)
    jok(0.555, 0.53, 0.095, (0, -0.005, 0.358), 'kain_krem', r=0.17, edge=0.022, crown=0.03, cs=5, ns=2, bulge=0.004, wrinkle=0.003)
    collider((0.72, 0.66, 0.44), (0, 0.015, 0))
    collider((0.66, 0.12, 0.42), (0, 0.3, 0.44))
    dudukan([0], -0.03, 0.445, -0.31)


# ================================================================ meja & rak

@asset('meja_tamu_jati', 'Meja Tamu Jati', 'meja', price=1850000, styles=['klasik', 'tropis', 'minimalis'],
       tags=['meja', 'jati', 'kayu'], effects=dict(comfort=2, beauty=4), clearance=dict(front=0.35, back=0.35))
def meja_tamu_jati():
    w, d, h, j = 1.1, 0.6, 0.42, 'kayu_jati'
    # daun meja: 4 papan memanjang + papan ujung (breadboard) dengan pasak
    n, bw = 4, 0.09
    for i in range(n):
        pw = d / n - 0.002
        box((w - 2 * bw - 0.002, pw, 0.028), (0, -d / 2 + (i + 0.5) * d / n, h - 0.028), j, bevel=0.003, grain=0)
    for sx in S:
        box((bw, d, 0.03), (sx * (w / 2 - bw / 2), 0, h - 0.029), j, bevel=0.005)
        for y in (-0.21, 0, 0.21):
            cyl(0.006, 0.003, (sx * (w / 2 - bw / 2), y, h - 0.0005), 'kayu_walnut', seg=10, bevel=0.0006)
    # kaki meruncing ke bawah + rangka
    lx, ly = w / 2 - 0.075, d / 2 - 0.065
    for sx in S:
        for sy in S:
            box((0.038, 0.038, h - 0.029), (sx * lx, sy * ly, 0), j, bevel=0.004, taper=1.5)
        box((0.02, 2 * ly - 0.04, 0.06), (sx * lx, 0, h - 0.088), j)
        box((0.026, 2 * ly - 0.03, 0.034), (sx * lx, 0, 0.105), j)
    for sy in S:
        pts = [(-lx, 0.06), (-lx, 0), (-lx + 0.1, 0.004), (-lx + 0.2, 0.018), (lx - 0.2, 0.018), (lx - 0.1, 0.004), (lx, 0), (lx, 0.06)]
        prism(pts, 0.02, (0, sy * ly, h - 0.088), j, bevel=0.002, grain=0)
    # rak bawah berbilah
    for i in range(8):
        box((2 * lx + 0.05, 0.043, 0.014), (0, -0.189 + i * 0.054, 0.139), j, bevel=0.003, grain=0)
    surface(-w / 2 + 0.02, -d / 2 + 0.02, w / 2 - 0.02, d / 2 - 0.02, h + 0.002)
    surface(-lx + 0.04, -0.2, lx - 0.04, 0.2, 0.153)


@asset('rak_tv_oak', 'Rak TV Oak', 'rak', price=2450000, styles=['scandinavian', 'minimalis'],
       tags=['rak', 'tv', 'penyimpanan', 'kayu'], effects=dict(comfort=1, beauty=5), clearance=dict(front=0.5))
def rak_tv_oak():
    w, d, z0, z1, t, k = 1.6, 0.42, 0.15, 0.5, 0.02, 'kayu_oak'
    f, xd = -d / 2, 0.325                       # muka depan, posisi sekat
    box((w, d, t), (0, 0, z1 - t), k, bevel=0.003)
    box((w, d, t), (0, 0, z0), k, bevel=0.003)
    zi, hi = z0 + t, z1 - z0 - 2 * t
    for sx in S:
        box((t, d, hi + 0.002), (sx * (w / 2 - t / 2), 0, zi - 0.001), k, bevel=0.002)
        box((t * 0.9, d - 0.03, hi), (sx * xd, 0.005, zi), k, bevel=0.002)
    # punggung dengan lubang kabel nyata
    back = box((w - 2 * t, 0.008, hi), (0, d / 2 - 0.02, zi), k, bevel=0, grain=0)
    cut(back, cyl(0.028, 0.1, (0, d / 2 - 0.02, zi + 0.23), 'baja_hitam', axis='y', bevel=0))
    putar_tutup([(0.027, -0.004), (0.034, -0.004), (0.034, 0.003), (0.027, 0.003)], (0, 0, 0), 'plastik_hitam', seg=20).matrix_world = \
        Matrix.Translation((0, d / 2 - 0.026, zi + 0.23)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    zs = zi + 0.142
    box((2 * xd - 0.018, d - 0.03, 0.016), (0, 0.003, zs), k, bevel=0.002, grain=0)
    # kaki + palang
    for sx in S:
        for sy in S:
            kaki(sx * (w / 2 - 0.16), sy * (d / 2 - 0.075), z0, 0.011, 0.02, sx * 0.045, sy * 0.022, sepatu='kuningan')
        box((0.05, d - 0.09, 0.016), (sx * (w / 2 - 0.16), 0, z0 - 0.015), k, bevel=0.004)
    # pintu bilah tegak (tambour)
    dw, dh = w / 2 - t - xd - 0.009 - 0.005, hi - 0.006
    for sx, nm in ((-1, 'pintu_kiri'), (1, 'pintu_kanan')):
        xh = sx * (w / 2 - t - 0.0025)
        cx = xh - sx * dw / 2
        p = [slat((dw, 0.01, dh), (cx, f + 0.015, zi + 0.003), k, bevel=0.001, grain=2)]
        m = 17
        for i in range(m):
            p.append(slat((dw / m - 0.005, 0.012, dh), (cx - dw / 2 + (i + 0.5) * dw / m, f + 0.007, zi + 0.003), k, bevel=0.0035))
        xg = xh - sx * (dw - dw / m * 1.5)
        p.append(box((0.012, 0.014, 0.13), (xg, f - 0.009, zi + dh / 2 - 0.06), 'kuningan', bevel=0.004))
        p += [cyl(0.004, 0.012, (xg, f - 0.0005, zi + dh / 2 + q), 'kuningan', axis='y', seg=8, bevel=0) for q in (-0.045, 0.055)]
        moving(nm, p, (xh, f, zi), axis=(0, 0, 1), range=(0, sx * 105))
    # laci tengah
    lw = 2 * xd - 0.018 - 0.006
    laci('laci', lw, 0.134, d - 0.05, (0, f + 0.002, zi + 0.004), k,
         pegangan=lambda c: [box((0.13, 0.014, 0.012), (0, c[1] - 0.011, c[2] - 0.006), 'kuningan', bevel=0.004)] +
         [cyl(0.004, 0.012, (q, c[1] - 0.002, c[2]), 'kuningan', axis='y', seg=8, bevel=0) for q in (-0.05, 0.05)])
    surface(-w / 2 + 0.02, -d / 2 + 0.02, w / 2 - 0.02, d / 2 - 0.02, z1)
    surface(-xd + 0.03, -d / 2 + 0.03, xd - 0.03, d / 2 - 0.05, zs + 0.016)
    snap('belakang', 'wall-back', (0, d / 2, 0))


@asset('rak_buku', 'Rak Buku Berisi', 'rak', price=1950000, styles=['scandinavian', 'minimalis', 'klasik'],
       tags=['rak', 'buku', 'penyimpanan', 'kayu'], effects=dict(hiburan=8, comfort=1, beauty=6), clearance=dict(front=0.55))
def rak_buku():
    w, d, h, t, k, rnd = 0.9, 0.3, 1.82, 0.022, 'kayu_walnut', random.Random(21)
    for sx in S:
        box((t, d, h), (sx * (w / 2 - t / 2), 0, 0), k, bevel=0.003)
    wi = w - 2 * t
    box((wi, 0.008, h - 0.07), (0, d / 2 - 0.012, 0.065), k, bevel=0, grain=2)
    box((wi, 0.016, 0.06), (0, -d / 2 + 0.03, 0.003), k, bevel=0.002)
    rak = [0.063, 0.44, 0.775, 1.105, 1.43]
    for z in rak:
        box((wi, d - 0.02, t), (0, -0.005, z), k, bevel=0.002, grain=0)
    box((wi, d - 0.004, t), (0, 0, h - t - 0.012), k, bevel=0.002, grain=0)
    y, L, R = -0.105, -wi / 2 + 0.004, wi / 2 - 0.004
    a = [z + t for z in rak]
    # ambalan 1: dua keranjang rotan
    for sx in S:
        kw, kd, kh, cx = 0.39, 0.23, 0.22, sx * wi / 4
        us = [i / 28 for i in range(29)]

        def dinding(u, v, kw=kw, kd=kd, kh=kh):
            q = super_elips(kw / 2 * (0.93 + 0.07 * v), kd / 2 * (0.93 + 0.07 * v), 360 * u, 0.32, 0, 0.004 + (kh - 0.01) * v)
            return q, Vector((q.x / kw, q.y / kd, 0)).normalized()
        kr = [tube([dinding(u, v)[0] for u in us[:-1]], 0.0065, 'rotan', seg=4, closed=True) for v in (0, 1)]
        kr += [tube([dinding(u, 0)[0], dinding(u, 1)[0]], 0.0028, 'rotan', seg=3) for u in us[:-1:2]]
        kr += anyam(lambda u, v: dinding(u, v), us, [0.09 + 0.137 * i for i in range(7)], r_pakan=0.0125, amp=0.0055)
        kr.append(loft([([tuple(dinding(u, 0)[0])[:2] for u in us[:-1]], 0.003), ([tuple(dinding(u, 1)[0] * 0.965)[:2] for u in us[:-1]], kh - 0.03)], ZERO, 'rotan', caps=(False, False)))
        kr.append(loft([([tuple(dinding(u, 1)[0] * 0.965)[:2] for u in us[:-1]], kh - 0.03), ([tuple(dinding(u, 1)[0] * 0.88)[:2] for u in us[:-1]], kh - 0.008)], ZERO, 'kain_krem', caps=(False, True)))
        shift(kr, (cx, -0.01, a[0]))
    # ambalan 2-5: buku berdiri, bersandar, dan bertumpuk
    baris_buku(rnd, L, R - 0.27, a[1], 0.29, y)
    zt = tumpuk_buku(rnd, R - 0.14, y, a[1], 4)
    o = lathe([(0, 0), (0.026, 0), (0.042, 0.02), (0.045, 0.045), (0.03, 0.075), (0.016, 0.092), (0.021, 0.108), (0.017, 0.108), (0.013, 0.094), (0, 0.08)], ZERO, 'cat_terakota', seg=14)
    o.location = (R - 0.14, y + 0.09, zt)
    baris_buku(rnd, L, R, a[2], 0.285, y)
    tumpuk_buku(rnd, L + 0.14, y, a[3], 3)
    x = baris_buku(rnd, L + 0.29, R, a[3], 0.275, y, condong=False)
    x = baris_buku(rnd, L, L + 0.5, a[4], 0.29, y)
    # pot kecil dengan sukulen di ambalan atas
    px, pz = R - 0.13, a[4]
    lathe([(0, 0), (0.036, 0), (0.05, 0.085), (0.053, 0.088), (0.053, 0.1), (0.046, 0.1), (0.044, 0.09), (0, 0.09)], (px, -0.02, pz), 'keramik_putih', seg=16)
    for i in range(16):
        r = i % 3
        leaf(0.075 - r * 0.014, 0.022, (px, -0.02, pz + 0.09), ('daun_hijau', 'daun_muda')[i % 2], rot=(28 + r * 22, 0, i * 137.5), bend=0.1, fold=0.35, seg=2)
    interact('baca', ['read'], (0, -d / 2 - 0.42, 0), 180, 'stand')
    surface(-w / 2 + 0.03, -d / 2 + 0.02, w / 2 - 0.03, d / 2 - 0.03, h - 0.012)
    snap('belakang', 'wall-back', (0, d / 2, 0))


# ================================================================ elektronik

@asset('tv_layar_43', 'TV Layar Datar 43 Inci', 'tv', placement='surface', price=4350000, styles=['minimalis', 'industrial'],
       tags=['tv', 'elektronik', 'hiburan'], utilities=dict(watts=85), effects=dict(hiburan=22, beauty=2), clearance=dict(front=1.2), tri_budget=6000)
def tv_layar_43():
    w, h, z0, p = 0.962, 0.566, 0.062, 'plastik_hitam'
    b, bb = 0.009, 0.018                        # bezel samping/atas dan bawah
    # muka: bingkai + kaca layar sedikit masuk
    for sx in S:
        box((b, 0.022, h), (sx * (w - b) / 2, -0.011, z0), p, bevel=0.0025)
    box((w - 2 * b + 0.002, 0.022, b), (0, -0.011, z0 + h - b), p, bevel=0.0025)
    box((w - 2 * b + 0.002, 0.022, bb), (0, -0.011, z0), p, bevel=0.0025)
    box((w - 2 * b + 0.002, 0.012, h - b - bb + 0.002), (0, -0.0125, z0 + bb - 0.001), 'layar', bevel=0)
    box((w - 0.004, 0.006, h - 0.004), (0, 0.002, z0 + 0.002), 'aluminium', bevel=0.002)
    box((0.05, 0.006, 0.006), (0, -0.0205, z0 + 0.001), p, bevel=0.002)      # penerima inframerah
    cyl(0.0016, 0.002, (0.032, -0.0222, z0 + 0.008), 'lampu_putih', axis='y', seg=8, bevel=0)
    # tonjolan elektronik di belakang
    by, bh = 0.005, 0.33
    loft([(rounded_rect(0.8, bh, 0.03, 4), 0), (rounded_rect(0.79, bh - 0.01, 0.03, 4), 0.022), (rounded_rect(0.74, bh - 0.06, 0.03, 4), 0.036)],
         (0, by, z0 + 0.012 + bh / 2), p, rot=(-90, 0, 0), smooth=25)
    yb = by + 0.036
    for sx in S:                                # kisi ventilasi
        for i in range(12):
            slat((0.004, 0.003, 0.05), (sx * (0.2 + i * 0.011), yb + 0.0002, z0 + 0.235), 'karet_hitam', bevel=0)
    for sx in S:
        for z in (0.09, 0.19):                  # lubang braket dinding
            cyl(0.006, 0.003, (sx * 0.1, yb + 0.0005, z0 + z), 'baja_hitam', axis='y', seg=10, bevel=0)
    # panel port: ceruk aluminium, 3 HDMI, 2 USB, antena, LAN, daya
    box((0.034, 0.004, 0.2), (-0.27, yb + 0.0006, z0 + 0.03), 'baja_hitam', bevel=0.001)
    for i in range(3):
        box((0.0075, 0.004, 0.016), (-0.27, yb + 0.003, z0 + 0.045 + i * 0.026), 'krom', bevel=0.0008)
        box((0.004, 0.001, 0.012), (-0.27, yb + 0.0052, z0 + 0.047 + i * 0.026), 'karet_hitam', bevel=0)
    for i in range(2):
        box((0.006, 0.004, 0.014), (-0.27, yb + 0.003, z0 + 0.13 + i * 0.022), 'plastik_biru', bevel=0.0008)
    box((0.014, 0.005, 0.016), (-0.27, yb + 0.003, z0 + 0.178), 'krom', bevel=0.001)
    cyl(0.005, 0.012, (-0.27, yb + 0.006, z0 + 0.213), 'kuningan', axis='y', seg=10, bevel=0.001)
    box((0.03, 0.006, 0.022), (0.27, yb + 0.002, z0 + 0.04), 'karet_hitam', bevel=0.002)
    batang([(0.27, yb + 0.004, z0 + 0.05), (0.27, yb + 0.03, z0 + 0.045), (0.265, yb + 0.035, z0 - 0.02), (0.25, yb + 0.03, 0.006), (0.2, yb + 0.04, 0.0045), (0.1, yb + 0.045, 0.0045)], 0.0035, 'karet_hitam', seg=6, n=4)
    # kaki V terbalik
    for sx in S:
        x = sx * 0.36
        for sy in S:
            tube(halus([(x, sy * 0.004, z0 + 0.02), (x, sy * 0.02, z0 - 0.012), (x + sx * 0.008, sy * 0.085, 0.012), (x + sx * 0.01, sy * 0.115, 0.006)], 4), 0.006, 'aluminium', seg=8)
            cyl(0.0085, 0.004, (x + sx * 0.01, sy * 0.112, 0), 'karet_hitam', seg=10, bevel=0.001)
        box((0.03, 0.022, 0.03), (x, 0.004, z0 - 0.012), 'aluminium', bevel=0.004)
    collider((w, 0.06, h + z0), (0, 0.01, 0))
    interact('tonton', ['watch_tv', 'play'], (0, -1.8, 0), 180, 'stand')


# ================================================================ karpet

@asset('karpet_anyam', 'Karpet Anyam Motif Wajik', 'karpet', price=950000, styles=['tropis', 'kampung', 'scandinavian'],
       tags=['karpet', 'tenun', 'anyaman'], colliders=False, effects=dict(comfort=3, beauty=6))
def karpet_anyam():
    w, d, nr, nc = 2.0, 1.4, 42, 60
    dy, dx = d / nr, w / nc

    def warna(c, r):
        """Motif tenun: lis bertangga di ujung, tiga wajik bersusun di medan tengah."""
        e, ry = min(c, nc - 1 - c), abs(r - (nr - 1) / 2)
        if e < 2:
            return 'kain_terakota'
        if e in (2, 9):
            return 'kain_krem'
        if e < 9:                               # lis zigzag, 6 ulangan
            f, z = e - 3, abs(r % 7 - 3)
            return 'kain_terakota' if f <= z else 'kain_biru' if f <= z + 2 else 'kain_krem'
        if e < 11:
            return 'kain_biru'
        k = min(abs(c - m) for m in (18.5, 29.5, 40.5)) / 5.5 + ry / 18
        if k < 0.24 or 0.8 < k < 1.0:
            return 'kain_terakota'
        return 'kain_biru' if 0.42 < k < 0.64 else 'kain_krem'
    box((w, d, 0.006), ZERO, 'kain_krem', bevel=0.002, seg=1)
    # tiap lajur = benang pakan menonjol; warna digabung per deret agar hemat
    per = {}
    for r in range(nr):
        y0, c = -d / 2 + r * dy, 0
        while c < nc:
            m, c1 = warna(c, r), c
            while c1 < nc and warna(c1, r) == m:
                c1 += 1
            V, F = per.setdefault(m, ([], []))
            i, xa, xb = len(V), -w / 2 + c * dx, -w / 2 + c1 * dx
            for q, z in ((0, 0.0062), (0.5, 0.0112), (1, 0.0062)):
                V += [(xa, y0 + q * dy, z), (xb, y0 + q * dy, z)]
            F += [(i + 2 * a, i + 2 * a + 1, i + 2 * a + 3, i + 2 * a + 2) for a in range(2)]
            c = c1
    for m, (V, F) in per.items():
        o = mesh(V, F, ZERO, m, smooth=85)
        for p in o.data.polygons:               # permukaan terbuka: pastikan menghadap atas
            if p.normal.z < 0:
                p.flip()
    # rumbai: simpul + jurai di kedua ujung pendek
    rnd = random.Random(4)
    for sx in S:
        for i in range(38):
            y = -d / 2 + 0.018 + i * (d - 0.036) / 37
            j = rnd.uniform(-0.007, 0.007)
            tube([(sx * (w / 2 - 0.004), y, 0.005), (sx * (w / 2 + 0.012), y, 0.0055), (sx * (w / 2 + 0.062), y + j, 0.0045)],
                 0.004, 'kain_krem', seg=4, radii=[0.003, 0.0055, 0.0045])


# ================================================================ lampu

@asset('lampu_lantai', 'Lampu Lantai Tripod Jati', 'lampu', price=685000, styles=['scandinavian', 'tropis', 'minimalis'],
       tags=['lampu', 'penerangan'], utilities=dict(watts=9), effects=dict(comfort=2, beauty=5))
def lampu_lantai():
    zh, j = 1.12, 'kayu_jati'
    for i in range(3):
        a = math.radians(90 + 120 * i)
        c, s = math.cos(a), math.sin(a)
        kaki(0.034 * c, 0.034 * s, zh + 0.03, 0.0095, 0.0145, 0.235 * c, 0.235 * s, material=j, sepatu='kuningan')
        k = 1 - 0.42 / (zh + 0.03)
        tube([(0, 0, 0.42), ((0.034 + 0.235 * k) * c, (0.034 + 0.235 * k) * s, 0.42)], 0.0045, 'kuningan', seg=8)
        cyl(0.007, 0.006, (0.052 * c, 0.052 * s, zh - 0.02), 'kuningan', rot=(0, 90, math.degrees(a)), seg=10, bevel=0.001)
    lathe([(0, 0), (0.018, 0), (0.022, 0.006), (0.018, 0.012), (0, 0.012)], (0, 0, 0.414), 'kuningan', seg=18)
    lathe([(0, 0), (0.03, 0), (0.041, 0.008), (0.041, 0.05), (0.034, 0.058), (0.012, 0.066), (0.0095, 0.075), (0.0095, 0.15), (0.019, 0.153), (0.021, 0.16), (0.021, 0.2), (0, 0.2)],
          (0, 0, zh - 0.025), 'kuningan', seg=20)
    # kap kain tebal, dengan lis dan rangka kawat
    z0, z1, r0, r1 = 1.215, 1.5, 0.215, 0.165
    putar_tutup([(r0, z0), (r1, z1), (r1 - 0.003, z1), (r0 - 0.003, z0)], ZERO, 'kain_krem', seg=40)
    for r, z in ((r0, z0), (r1, z1)):
        tube([((r - 0.0012) * math.cos(math.radians(q)), (r - 0.0012) * math.sin(math.radians(q)), z) for q in range(0, 360, 10)], 0.0042, 'rotan', seg=6, closed=True)
    zc = zh + 0.172
    for i in range(3):
        a = math.radians(30 + 120 * i)
        tube(halus([(0.018 * math.cos(a), 0.018 * math.sin(a), zc), (0.08 * math.cos(a), 0.08 * math.sin(a), zc + 0.03), ((r1 - 0.003) * math.cos(a), (r1 - 0.003) * math.sin(a), z1 - 0.012)], 4), 0.002, 'kuningan', seg=5)
    lathe([(0, 0), (0.014, 0), (0.015, 0.02), (0.03, 0.055), (0.033, 0.075), (0.026, 0.1), (0.012, 0.112), (0, 0.115)], (0, 0, zc), 'lampu_hangat', seg=18, smooth=70)
    # tali tarik + kabel ke lantai dengan sakelar injak
    tube([(0.03, -0.02, zc), (0.05, -0.05, zc - 0.03), (0.05, -0.05, zc - 0.2)], 0.0012, 'kuningan', seg=5)
    sphere(0.008, (0.05, -0.05, zc - 0.205), j, seg=10)
    batang([(0, 0.03, zh - 0.01), (0.012, 0.09, 0.85), (0.013, 0.19, 0.4), (0.013, 0.262, 0.05), (0.02, 0.29, 0.006), (0.07, 0.3, 0.0045), (0.13, 0.285, 0.0045)], 0.003, 'karet_hitam', seg=6, n=4)
    box((0.055, 0.026, 0.016), (0.155, 0.282, 0), 'plastik_hitam', bevel=0.005, rot=(0, 0, -8))
    cyl(0.007, 0.004, (0.155, 0.282, 0.0155), 'plastik_putih', seg=12, bevel=0.001)
    collider((0.3, 0.3, 1.5), (0, 0, 0))
    light('point', '#ffd9a0', 806, (0, 0, 1.36), 6)


@asset('lampu_gantung_rotan', 'Lampu Gantung Anyaman Rotan', 'lampu', placement='ceiling', price=425000, styles=['tropis', 'kampung', 'scandinavian'],
       tags=['lampu', 'penerangan', 'rotan', 'anyaman'], utilities=dict(watts=9), effects=dict(comfort=2, beauty=7), colliders=False)
def lampu_gantung_rotan():
    zt, H, R = -0.5, 0.32, 0.235                # puncak kap, tinggi kap, radius bawah
    lathe([(0, -0.032), (0.012, -0.032), (0.03, -0.028), (0.05, -0.014), (0.053, 0), (0, 0)], ZERO, 'kayu_jati', seg=24)
    tube([(0, 0, -0.03), (0, 0, zt + 0.03)], 0.003, 'kain_krem', seg=8)
    lathe([(0, -0.085), (0.017, -0.085), (0.019, -0.08), (0.019, -0.03), (0.012, -0.012), (0.006, 0.02), (0.0045, 0.045), (0, 0.045)], (0, 0, zt), 'kuningan', seg=18)

    def P(t):
        a = math.radians(8 + 84 * t)
        return 0.032 + (R - 0.032) * math.sin(a) ** 0.95 * (1 + 0.04 * math.sin(math.pi * t)), zt - H * (1 - math.cos(a)) / (1 - math.cos(math.radians(92))) ** 1.0
    anyam_silang(P, 20, 9, r=0.0042, amp=0.0032, material='rotan', seg=3)

    def gelang(t, r, dr=0.0, dz=0.0, mt='bambu', seg=6, n=36):
        rr, z = P(t)
        return tube([((rr + dr) * math.cos(2 * math.pi * i / n), (rr + dr) * math.sin(2 * math.pi * i / n), z + dz) for i in range(n)], r, mt, seg=seg, closed=True)
    gelang(0, 0.007, n=20)
    for t in (0.42, 0.72):
        for q in S:
            gelang(t, 0.0034, 0.0068 * q, seg=4, n=30)
    gelang(1, 0.0095, dz=-0.003, seg=8)
    # lilitan tepi bawah
    rr, z = P(1)
    n = 16
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        lilit((rr * math.cos(a), rr * math.sin(a), z - 0.003), (-math.sin(a), math.cos(a), 0), 0.0092, 0.018, 3, 0.003, ppt=6)
    # tiga jari penahan fiting ke kap
    for i in range(3):
        a = 2 * math.pi * i / 3
        tube([(0.015 * math.cos(a), 0.015 * math.sin(a), zt - 0.012), (0.034 * math.cos(a), 0.034 * math.sin(a), zt - 0.002)], 0.002, 'kuningan', seg=5)
    sphere(0.045, (0, 0, zt - 0.135), 'lampu_hangat', scale=(1, 1, 1.08), seg=18)
    light('point', '#ffd59a', 806, (0, 0, zt - 0.17), 6)
