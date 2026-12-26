"""Pack living, gelombang 2: tempat duduk."""
from living_alat import *


@asset('sofa_sudut_l', 'Sofa Sudut L', 'sofa', price=8900000, styles=['minimalis', 'industrial'], tags=['duduk', 'sofa', 'kain', 'sudut'],
       preview=True, effects=dict(kenyamanan=22, hiburan=3, comfort=10, beauty=6), clearance=dict(front=0.5))
def sofa_sudut_l():
    k, la, zb = 'kain_hijau', 0.16, 0.13
    # badan: bagian lurus (x -1.25..1.25, y -0.1..0.8) + selonjoran kanan (x 0.41..1.25, y -0.8..)
    box((2.34, 0.86, 0.12), (0.075, 0.355, zb), k, bevel=0.014)
    box((0.83, 0.72, 0.12), (0.83, -0.425, zb), k, bevel=0.014)
    jok(2.49, 0.55, 0.14, (0, 0.8, zb + 0.275), k, rot=(90, 0, 0), crown=0.008, crown_b=0.008, r=0.04, wrinkle=0)
    jok(0.9, 0.43, la, (-1.25, 0.35, zb + 0.215), k, rot=(90, 0, 90), crown=0.012, crown_b=0.012, r=0.04, bulge=0.004, wrinkle=0)
    for i, x in enumerate((-0.715, 0.035)):
        jok(0.742, 0.71, 0.19, (x, 0.262, zb + 0.112), k, crown=0.034, r=0.04, wrinkle=0.0015, seed=i)
    jok(0.832, 1.4, 0.19, (0.83, -0.083, zb + 0.112), k, crown=0.032, r=0.045, wrinkle=0.0015, seed=4)
    for i, (x, w) in enumerate(((-0.715, 0.738), (0.035, 0.738), (0.83, 0.826))):
        jok(w, 0.4, 0.18, (x, 0.645, 0.625), k, rot=(78, 0, 0), crown=0.055, crown_b=0.01, r=0.055, wrinkle=0.003, seed=i + 7)
    bantal(0.42, 0.42, 0.14, (-0.86, 0.33, 0.44), 'kain_krem', rot=(-17, 0, 12), seed=3)
    bantal(0.44, 0.3, 0.12, (0.9, 0.33, 0.438), 'kain_terakota', rot=(-17, 0, -8), seed=6)
    for x, y in ((-1.14, 0.68), (-1.14, 0.02), (0.05, 0.68), (0.05, 0.02), (1.14, 0.68), (1.14, -0.68), (0.52, -0.68)):
        box((0.045, 0.045, 0.008), (x, y, 0), 'baja_hitam', bevel=0.002, seg=1)
        box((0.022, 0.022, 0.125), (x, y, 0.006), 'baja_hitam', bevel=0.002, seg=1)
    collider((2.5, 0.9, 0.44), (0, 0.35, 0))
    collider((2.5, 0.26, 0.42), (0, 0.67, 0.44))
    collider((0.84, 0.7, 0.44), (0.83, -0.45, 0))
    a = ('sit', 'watch_tv', 'read', 'relax', 'nap', 'chat')
    dudukan([-0.715, 0.0], 0.24, 0.445, -0.1, a)
    interact('selonjor', a, (0.83, -0.42, 0.445), 0, 'sit', approach=(0.83, -1.15))
    snap('belakang', 'wall-back', (0, 0.8, 0))


@asset('kursi_santai_skandi', 'Kursi Santai Oak Skandinavia', 'kursi', price=2350000, styles=['scandinavian', 'minimalis'],
       tags=['duduk', 'kursi', 'kayu', 'kain'], effects=dict(kenyamanan=16, hiburan=1, comfort=6, beauty=7), clearance=dict(front=0.55))
def kursi_santai_skandi():
    o = 'kayu_oak'
    for s in S:
        tongkat((s * 0.335, -0.345, 0), (s * 0.315, -0.285, 0.555), 0.0115, 0.019, o)
        tongkat((s * 0.33, 0.37, 0), (s * 0.312, 0.245, 0.53), 0.0115, 0.019, o)
        tongkat((s * 0.262, 0.215, 0.27), (s * 0.262, 0.405, 0.8), 0.017, 0.012, o)
        # rel samping miring, menembus kedua kaki
        balok((s * 0.292, -0.3, 0.325), (s * 0.292, 0.3, 0.265), 0.022, 0.05, o)
        # sandaran tangan pahat: denah melengkung, lebar di depan
        pts = [(-0.02, 0.34), (-0.022, 0.1), (-0.028, -0.15), (-0.032, -0.29)] + \
              [(0.034 * math.cos(math.radians(a)) + 0.002, -0.325 + 0.036 * math.sin(math.radians(a))) for a in range(190, 351, 20)] + \
              [(0.036, -0.29), (0.03, -0.15), (0.02, 0.1), (0.016, 0.34)]
        prism([(s * x, y) for x, y in pts], 0.026, (s * 0.316, 0, 0.545), o, plane='xy', bevel=0.009, rot=(-2.5, 0, 0), grain=1)
    for y, z in ((-0.283, 0.318), (0.255, 0.27)):
        box((0.6, 0.024, 0.05), (0, y, z - 0.024), o, bevel=0.005, grain=0)
    # sandaran: bilah bulat dan palang atas melengkung ke belakang
    atas = halus([(-0.272, 0.402, 0.785), (-0.14, 0.428, 0.8), (0, 0.436, 0.805), (0.14, 0.428, 0.8), (0.272, 0.402, 0.785)], 4)
    tube(atas, 0.018, o, seg=10, radii=[0.015 + 0.005 * math.sin(math.pi * i / (len(atas) - 1)) for i in range(len(atas))])
    for i in range(7):
        x = -0.2 + i * 0.4 / 6
        yb = 0.43 - 0.028 * (x / 0.2) ** 2 * 0.8
        tongkat((x, 0.25, 0.285), (x, yb, 0.795), 0.0075, 0.006, o, seg=8)
    jok(0.55, 0.56, 0.125, (0, -0.028, 0.322), 'kain_biru', rot=(-5.5, 0, 0), r=0.05, crown=0.032, wrinkle=0.002)
    jok(0.52, 0.47, 0.13, (0, 0.33, 0.625), 'kain_biru', rot=(70, 0, 0), r=0.05, crown=0.045, wrinkle=0.002, seed=2)
    collider((0.72, 0.74, 0.44), (0, 0.0, 0))
    collider((0.6, 0.2, 0.38), (0, 0.33, 0.44))
    dudukan([0], -0.06, 0.445, -0.37, ('sit', 'watch_tv', 'read', 'relax', 'chat'))


@asset('kursi_goyang_jati', 'Kursi Goyang Jati', 'kursi', price=1950000, styles=['klasik', 'kampung', 'tropis'], tags=['duduk', 'kursi', 'jati', 'goyang'],
       effects=dict(kenyamanan=15, hiburan=4, comfort=5, beauty=7), clearance=dict(front=0.6, back=0.3))
def kursi_goyang_jati():
    j, R = 'kayu_jati', 1.12

    def busur(y, dz=0.0):
        return R - math.sqrt(R * R - y * y) + dz
    ys = [-0.5 + i * 1.06 / 18 for i in range(19)]
    bubut = [(0.013, 0), (0.017, 0.03), (0.0135, 0.05), (0.02, 0.13), (0.014, 0.2), (0.018, 0.215), (0.014, 0.23), (0.014, 0.26)]
    for s in S:
        x = s * 0.27
        prism([(y, busur(y)) for y in ys] + [(y, busur(y) + 0.042) for y in ys[::-1]], 0.032, (x, 0, 0), j, plane='yz', bevel=0.005, grain=1)
        lathe(bubut, (x, -0.2, busur(0.2) + 0.03), j, seg=12)
        lathe(bubut, (x, 0.2, busur(0.2) + 0.03), j, seg=12)
        balok((x, -0.25, 0.345), (x, 0.24, 0.315), 0.032, 0.05, j)
        # tiang lengan + tiang sandaran condong
        lathe([(0.015, 0), (0.021, 0.02), (0.013, 0.05), (0.019, 0.12), (0.013, 0.19), (0.017, 0.23)], (x, -0.2, 0.36), j, seg=12)
        balok((s * 0.25, 0.2, 0.3), (s * 0.25, 0.43, 1.04), 0.034, 0.036, j, bevel=0.006)
        lengan = halus([(s * 0.285, -0.285, 0.575), (s * 0.288, -0.25, 0.6), (s * 0.285, -0.05, 0.602), (s * 0.268, 0.15, 0.585), (s * 0.25, 0.3, 0.6)], 4)
        tube(lengan, 0.02, j, seg=10, radii=[0.024 - 0.008 * i / (len(lengan) - 1) for i in range(len(lengan))])
    for y, z in ((-0.23, 0.32), (0.215, 0.292)):
        box((0.52, 0.03, 0.05), (0, y, z), j, bevel=0.004, grain=0)
    for y in (-0.2, 0.2):
        lathe([(0.009, 0), (0.016, 0.1), (0.011, 0.2), (0.018, 0.255), (0.011, 0.31), (0.016, 0.41), (0.009, 0.51)], (-0.255, y, 0.15), j, seg=10, rot=(0, 90, 0))
    # dudukan anyaman rotan sungguhan
    kelompok(panel_anyam(0.5, 0.43, 17, 14, r=0.0085, amp=0.004), (0, -0.005, 0.362), (-3.5, 0, 0))
    # sandaran: 7 jari bubut, palang bawah, dan mahkota berukir; dibuat tegak lalu dicondongkan
    p = [box((0.48, 0.026, 0.05), (0, 0, 0.1), j, bevel=0.004, grain=0)]
    for i in range(7):
        p.append(lathe([(0.007, 0), (0.0125, 0.08), (0.008, 0.17), (0.014, 0.205), (0.008, 0.24), (0.0125, 0.34), (0.007, 0.43)], ((i - 3) * 0.064, 0, 0.145), j, seg=9))
    n = 20
    mah = [(-0.285 + 0.57 * i / n, 0.72 + 0.055 * math.cos(math.pi * (i / n - 0.5)) ** 2 + 0.012 * math.cos(6 * math.pi * (i / n - 0.5)) ** 2) for i in range(n + 1)]
    p.append(prism([(0.285, 0.59), (0.2, 0.572), (-0.2, 0.572), (-0.285, 0.59)] + mah, 0.034, ZERO, j, bevel=0.007, grain=0))
    for s in S:
        p += sulur(s * 0.12, 0.665, 0.042, -0.0175, j, arah=-s, a0=90 - 90 * s, tebal=0.0065)
    p += bunga_ukir(0, 0.672, -0.0165, 0.036, j, 8, 0.007)
    kelompok(p, (0, 0.2, 0.29), (-17.3, 0, 0))
    collider((0.62, 0.8, 0.42), (0, 0.02, 0))
    collider((0.58, 0.2, 0.6), (0, 0.35, 0.42))
    dudukan([0], -0.03, 0.375, -0.38, ('sit', 'relax', 'read', 'nap', 'chat'))


@asset('bangku_ukir_jati', 'Bangku Panjang Ukir Jati', 'bangku', price=3200000, styles=['klasik', 'tropis', 'kampung'], tags=['duduk', 'bangku', 'jati', 'ukir'],
       effects=dict(kenyamanan=8, comfort=3, beauty=11), clearance=dict(front=0.5))
def bangku_ukir_jati():
    j, w, d = 'kayu_jati', 1.6, 0.44
    for i in range(4):
        box((w, d / 4 - 0.003, 0.028), (0, -d / 2 + (i + 0.5) * d / 4, 0.417), j, bevel=0.004, grain=0)
    lx, ly = w / 2 - 0.09, d / 2 - 0.05
    for sx in S:
        for sy in S:
            lathe([(0, 0), (0.026, 0), (0.033, 0.014), (0.022, 0.035), (0.026, 0.06), (0.038, 0.13), (0.034, 0.18), (0.02, 0.215), (0.033, 0.232), (0.033, 0.246), (0.024, 0.26), (0.024, 0.29)], (sx * lx, sy * ly, 0), j, seg=14)
            box((0.066, 0.066, 0.142), (sx * lx, sy * ly, 0.278), j, bevel=0.005)
        box((0.026, 2 * ly - 0.05, 0.08), (sx * lx, 0, 0.335), j)
        lathe([(0.01, 0), (0.019, 0.07), (0.012, 0.12), (0.022, 0.145), (0.012, 0.17), (0.019, 0.22), (0.01, 0.29)], (sx * lx, 0.145, 0.13), j, seg=10, rot=(90, 0, 0))
    lathe([(0.011, 0), (0.02, 0.2), (0.013, 0.55), (0.024, 0.66), (0.013, 0.77), (0.02, 1.12), (0.011, 1.32)], (-0.66, 0, 0.13), j, seg=10, rot=(0, 90, 0))
    # papan ukir depan & belakang bertepi gelombang
    n, L = 48, lx - 0.03
    tepi = [(-L + 2 * L * i / n, 0.345 - 0.05 * abs(math.cos(math.pi * 2 * i / n)) ** 0.7 - 0.018 * math.cos(8 * math.pi * i / n) ** 2) for i in range(n + 1)]
    for sy in S:
        prism(tepi + [(L, 0.418), (-L, 0.418)], 0.022, (0, sy * ly, 0), j, bevel=0.003, grain=0)
        y = sy * (ly + 0.0115)
        for s in S:
            sulur(s * 0.18, 0.352, 0.04, y, j, arah=s, a0=90 + 90 * s, tebal=0.0068, seg=5)
            sulur(s * 0.335, 0.365, 0.033, y, j, arah=-s, a0=90 + 90 * s, tebal=0.0062)
            sulur(s * 0.485, 0.36, 0.035, y, j, arah=s, a0=90 + 90 * s, tebal=0.0062)
            for x, z, a in ((0.255, 0.33, 60), (0.41, 0.385, 105), (0.56, 0.35, 75)):
                daun_ukir(s * x, z, y, 0.055, 0.026, j, s * a, 0.008 if sy < 0 else -0.008)
        bunga_ukir(0, 0.352, y, 0.048, j, 8, 0.009 if sy < 0 else -0.009)
    # tangan-tangan gulung rendah di kedua ujung
    for s in S:
        for sy in S:
            lathe([(0.012, 0), (0.018, 0.02), (0.011, 0.05), (0.017, 0.09), (0.013, 0.125)], (s * (w / 2 - 0.05), sy * 0.15, 0.443), j, seg=10)
        tube(halus([(s * (w / 2 - 0.05), -0.21, 0.555), (s * (w / 2 - 0.05), -0.19, 0.575), (s * (w / 2 - 0.05), 0, 0.568), (s * (w / 2 - 0.05), 0.19, 0.575), (s * (w / 2 - 0.05), 0.21, 0.555)], 4), 0.019, j, seg=10)
    collider((w, d, 0.445))
    dudukan([-0.48, 0, 0.48], -0.02, 0.447, -d / 2, ('sit', 'relax', 'chat', 'read'))


@asset('bean_bag', 'Bean Bag Kulit', 'puf', price=650000, styles=['industrial', 'minimalis'], tags=['duduk', 'puf', 'santai'],
       effects=dict(kenyamanan=14, hiburan=3, comfort=6, beauty=2), clearance=dict(front=0.5))
def bean_bag():
    prof = halus([(0.0, 0.0, 0), (0.3, 0, 0.0), (0.42, 0, 0.05), (0.48, 0, 0.16), (0.475, 0, 0.29), (0.43, 0, 0.42), (0.34, 0, 0.54), (0.2, 0, 0.64), (0.09, 0, 0.69), (0.05, 0, 0.71)], 3)
    n = 48

    def P(p, th, luar=0.0):
        a = math.radians(th)
        r, z = max(0, p.x), max(0.0, p.z)
        r *= 1 + 0.03 * abs(math.sin(3 * a)) ** 0.6 * min(1, z * 8)
        r *= 1 + 0.06 * noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, z * 3 + 4))) * min(1, z * 6)
        r += luar
        x, y = r * math.cos(a), r * math.sin(a)
        dep = max(0, -math.sin(a)) ** 0.8                          # cekungan duduk di sisi depan
        z2 = z - 0.21 * dep * math.exp(-((z - 0.52) / 0.17) ** 2) - 0.012 * abs(noise.noise(Vector((x * 9, y * 9, z * 7)))) * min(1, z * 5)
        return Vector((x, y + 0.19 * (z / 0.71) ** 1.8 - 0.03, z2))
    V = [tuple(P(p, 360 * i / n)) for p in prof[1:] for i in range(n)] + [(0, -0.03, 0)]
    m, F = len(prof) - 1, []
    for k in range(m - 1):
        F += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    F += [(len(V) - 1, (i + 1) % n, i) for i in range(n)] + [tuple((m - 1) * n + i for i in range(n))]
    mesh(V, F, ZERO, 'kulit_coklat', smooth=80)
    for q in range(6):
        tube([P(p, q * 60, 0.001) for p in prof[3:]], 0.0045, 'kulit_hitam', seg=5)
    c = P(prof[-1], 0) * 0.5 + P(prof[-1], 180) * 0.5
    lathe([(0, 0), (0.05, 0), (0.054, 0.006), (0.048, 0.014), (0, 0.016)], (c.x, c.y, c.z - 0.004), 'kulit_hitam', seg=16, rot=(-22, 0, 0))
    tube(halus([(-0.05, c.y + 0.012, c.z + 0.004), (-0.045, c.y + 0.03, c.z + 0.055), (0, c.y + 0.04, c.z + 0.075), (0.045, c.y + 0.03, c.z + 0.055), (0.05, c.y + 0.012, c.z + 0.004)], 4), 0.009, 'kulit_hitam', seg=6)
    collider((0.86, 0.84, 0.4), (0, 0, 0))
    dudukan([0], -0.08, 0.4, -0.45, ('sit', 'play', 'watch_tv', 'relax', 'read', 'nap'))


@asset('puf_rajut', 'Puf Rajut Kepang', 'puf', price=480000, styles=['scandinavian', 'tropis'], tags=['duduk', 'puf', 'rajut'],
       effects=dict(kenyamanan=7, comfort=4, beauty=5))
def puf_rajut():
    def P(t):                                   # t 0 bawah .. 1 atas
        a = math.radians(-78 + 156 * t)
        return 0.05 + 0.215 * abs(math.cos(a)) ** 0.62, 0.185 + 0.172 * math.copysign(abs(math.sin(a)) ** 0.8, math.sin(a))
    lathe([(0, 0.012)] + [(P(i / 14)[0] - 0.006, P(i / 14)[1]) for i in range(15)] + [(0, 0.362)], ZERO, 'kain_krem', seg=32, smooth=80)
    n, m = 18, 22
    for q in range(n):
        for s in S:
            pts = []
            for i in range(m + 1):
                t = i / m
                r, z = P(t)
                lebar = 0.42 * r * 2 * math.pi / n * 0.55
                ph = math.pi * t * 9
                a = 2 * math.pi * q / n + s * lebar * math.sin(ph) / r
                k = r + 0.006 + 0.005 * s * math.cos(ph)
                pts.append((k * math.cos(a), k * math.sin(a), max(0.006, z)))
            tube(pts, 0.016, 'kain_krem', seg=5, radii=[0.007 + 0.009 * math.sin(math.pi * min(1, max(0, i / m))) ** 0.5 for i in range(m + 1)])
    for z, s in ((0.362, 1), (0.006, 0)):
        lathe([(0, 0), (0.05, 0), (0.056, 0.008), (0.044, 0.016), (0, 0.018)] if s else [(0, 0), (0.05, 0), (0.05, 0.008), (0, 0.008)], (0, 0, z - 0.006), 'kain_krem', seg=16)
    collider((0.5, 0.5, 0.38))
    dudukan([0], 0, 0.375, -0.26, ('sit', 'relax', 'play'))


@asset('kursi_kulit_industrial', 'Kursi Lounge Kulit Besi', 'kursi', price=3100000, styles=['industrial', 'minimalis'], tags=['duduk', 'kursi', 'kulit', 'besi'],
       effects=dict(kenyamanan=17, hiburan=1, comfort=6, beauty=8), clearance=dict(front=0.55))
def kursi_kulit_industrial():
    b = 'baja_hitam'
    for s in S:                                 # rangka samping: gelang pipa persegi membulat
        x = s * 0.335
        loop = halus([(x, -0.36, 0.05), (x, -0.375, 0.012), (x, -0.33, 0.012), (x, 0, 0.012), (x, 0.31, 0.012), (x, 0.35, 0.03), (x, 0.33, 0.08), (x, 0.24, 0.36),
                      (x, 0.2, 0.52), (x, 0.17, 0.565), (x, 0.1, 0.575), (x, -0.3, 0.575), (x, -0.355, 0.56), (x, -0.365, 0.51)], 3, True)
        tube(loop, 0.012, b, seg=8, closed=True)
        prism([(-0.3, 0), (-0.29, 0.022), (0.09, 0.022), (0.1, 0)], 0.05, (x, 0, 0.585), 'kayu_walnut', plane='yz', bevel=0.007, grain=1)
        tongkat((x, -0.366, 0.34), (x, 0.255, 0.3), 0.011, None, b, 8)
        for y in (-0.28, 0.08):
            cyl(0.006, 0.02, (x, y, 0.572), 'kuningan', seg=8, bevel=0.001)
        tongkat((s * 0.27, 0.19, 0.28), (s * 0.27, 0.43, 0.83), 0.011, None, b, 8)
    for y, z in ((-0.36, 0.34), (0.2, 0.303), (0.42, 0.8), (0.31, 0.55)):
        tongkat((-0.335 if z < 0.5 else -0.27, y, z), (0.335 if z < 0.5 else 0.27, y, z), 0.011, None, b, 8)

    def rol(L, m, t, w, mat='kulit_coklat'):
        """Bantalan kulit berjahit gulungan: penampang bergelombang di YZ, diekstrusi sepanjang X."""
        p = L / m
        pts = [(-L / 2 + p * (i + q / 5), t * 0.62 + t * 0.38 * math.sin(math.pi * q / 5) ** 0.6) for i in range(m) for q in range(5)] + [(L / 2, t * 0.62)]
        bw = [(L / 2 - p * (i + q / 5), t * 0.38 - t * 0.38 * math.sin(math.pi * q / 5) ** 0.6) for i in range(m) for q in range(5)] + [(-L / 2, t * 0.38)]
        return prism(pts + bw, w, ZERO, mat, plane='yz', bevel=0.012, grain=0, smooth=50)
    kelompok([rol(0.6, 6, 0.11, 0.6)], (0, -0.075, 0.335), (-4, 0, 0))
    kelompok([rol(0.52, 5, 0.1, 0.54)], (0, 0.29, 0.62), (66.5, 0, 0))
    # tali kulit bergesper mengikat sandaran ke palang
    for s in S:
        for y, z in ((0.42, 0.8), (0.31, 0.55)):
            tube([(s * 0.16, y + 0.017 * math.cos(math.radians(a)), z + 0.017 * math.sin(math.radians(a))) for a in range(0, 360, 36)], 0.004, 'kulit_hitam', seg=4, closed=True)
            box((0.034, 0.008, 0.026), (s * 0.16, y + 0.016, z - 0.013), 'kuningan', bevel=0.002, seg=1)
    collider((0.72, 0.72, 0.44), (0, -0.01, 0))
    collider((0.6, 0.2, 0.4), (0, 0.34, 0.44))
    dudukan([0], -0.07, 0.44, -0.375, ('sit', 'watch_tv', 'read', 'relax', 'chat'))
