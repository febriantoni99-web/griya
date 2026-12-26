"""Pack living, gelombang 2: lampu dan kipas."""
from living_alat import *


def bohlam(x, y, z, r=0.03, material='lampu_hangat'):
    """Bohlam menghadap bawah; (x, y, z) = pangkal ulir."""
    return lathe([(0, -r * 2.9), (r * 0.55, -r * 2.75), (r * 0.95, -r * 2.2), (r, -r * 1.75), (r * 0.8, -r * 1.0), (r * 0.45, -r * 0.35), (r * 0.42, 0), (0, 0)], (x, y, z), material, seg=16, smooth=80)


@asset('lampu_meja_gerabah', 'Lampu Meja Gerabah', 'lampu', placement='surface', price=285000, styles=['tropis', 'klasik', 'scandinavian'],
       tags=['lampu', 'penerangan', 'gerabah'], utilities=dict(watts=7), effects=dict(comfort=2, beauty=5), tri_budget=3000)
def lampu_meja_gerabah():
    # badan gerabah bergurat, leher kuningan, kap kain berlipit
    lathe([(0, 0), (0.052, 0), (0.056, 0.008), (0.05, 0.014), (0.068, 0.04), (0.083, 0.075), (0.085, 0.1), (0.0815, 0.103), (0.0835, 0.107), (0.0795, 0.111), (0.081, 0.115),
           (0.066, 0.145), (0.042, 0.17), (0.026, 0.19), (0.022, 0.215), (0.03, 0.222), (0.03, 0.23), (0, 0.23)], ZERO, 'cat_terakota', seg=28)
    lathe([(0.0, 0), (0.014, 0), (0.014, 0.012), (0.007, 0.018), (0.007, 0.05), (0.016, 0.054), (0.016, 0.085), (0, 0.085)], (0, 0, 0.229), 'kuningan', seg=12)
    n, z0, z1, r0, r1 = 44, 0.262, 0.44, 0.145, 0.085
    V, F = [], []
    for z, r in ((z0, r0), (z1, r1)):
        for i in range(2 * n):
            a = math.pi * i / n
            q = r + (0.0045 if i % 2 else -0.0045) * r / r0
            V.append((q * math.cos(a), q * math.sin(a), z))
    m = 2 * n
    V += [(x * 0.985, y * 0.985, z) for x, y, z in V]
    for i in range(m):
        j = (i + 1) % m
        F += [(i, j, m + j, m + i), (2 * m + j, 2 * m + i, 3 * m + i, 3 * m + j), (j, i, 2 * m + i, 2 * m + j), (m + i, m + j, 3 * m + j, 3 * m + i)]
    mesh(V, F, ZERO, 'kain_krem', smooth=20)
    cincin(r0 + 0.0028, z0 + 0.002, 0.0042, 'kain_terakota', n=36, seg=5)
    cincin(r1 + 0.0016, z1 - 0.001, 0.0038, 'kain_terakota', n=28, seg=5)
    for i in range(3):
        a = 2 * math.pi * i / 3
        tongkat((0.012 * math.cos(a), 0.012 * math.sin(a), 0.31), (r1 * math.cos(a), r1 * math.sin(a), z1 - 0.006), 0.0014, None, 'kuningan', 4)
    lathe([(0, 0), (0.012, 0), (0.012, 0.01), (0.026, 0.045), (0.028, 0.06), (0.018, 0.082), (0, 0.09)], (0, 0, 0.312), 'lampu_hangat', seg=14, smooth=80)
    batang([(0, 0.05, 0.012), (0.01, 0.075, 0.004), (0.05, 0.1, 0.0035), (0.11, 0.1, 0.0035)], 0.0028, 'karet_hitam', seg=5, n=3)
    collider((0.17, 0.17, 0.44))
    light('point', '#ffd59a', 470, (0, 0, 0.37), 4)


@asset('lampu_dinding_kuningan', 'Lampu Dinding Leher Angsa', 'lampu', placement='wall', price=320000, styles=['klasik', 'industrial'],
       tags=['lampu', 'penerangan', 'dinding', 'pasang:1.7'], utilities=dict(watts=6), effects=dict(comfort=1, beauty=5), colliders=False, tri_budget=3000)
def lampu_dinding_kuningan():
    m = 'kuningan'
    kelompok([lathe([(0, 0), (0.052, 0), (0.055, 0.004), (0.05, 0.01), (0.036, 0.013), (0.03, 0.022), (0.014, 0.026), (0, 0.027)], ZERO, m, seg=28)], (0, 0, 0.19), (90, 0, 0))
    leher = halus([(0, -0.02, 0.19), (0, -0.06, 0.19), (0, -0.1, 0.225), (0, -0.115, 0.28), (0, -0.15, 0.315), (0, -0.19, 0.305), (0, -0.205, 0.265)], 5)
    tube(leher, 0.0065, m, seg=10)
    lathe([(0, 0.02), (0.01, 0.02), (0.014, 0.012), (0.018, -0.005), (0.018, -0.03), (0.034, -0.042), (0.036, -0.05), (0, -0.05)], (0, -0.205, 0.255), m, seg=20)
    # kap kaca buram berbentuk lonceng, terbuka di bawah, bibir bergelombang
    n, prof = 32, [(0.03, 0), (0.045, -0.02), (0.062, -0.06), (0.07, -0.1), (0.082, -0.13), (0.094, -0.142)]
    V, F = [], []
    for i, (r, z) in enumerate(prof):           # satu dinding: material kaca dua sisi, dinding ganda membuat urutan transparansi kacau
        for j in range(n):
            a = 2 * math.pi * j / n
            g = 1 + 0.045 * math.cos(8 * a) * (i / 5) ** 3
            V.append((r * g * math.cos(a), r * g * math.sin(a), z))
    for i in range(len(prof) - 1):
        F += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    tube([V[(len(prof) - 1) * n + j] for j in range(n)], 0.002, 'kaca_buram', seg=4, closed=True, loc=(0, -0.205, 0.206))
    mesh(V, F, (0, -0.205, 0.206), 'kaca_buram', smooth=70)
    bohlam(0, -0.205, 0.206, 0.026)
    sphere(0.009, (0, -0.03, 0.166), m, seg=10)             # tarikan sakelar
    tongkat((0, -0.03, 0.1), (0, -0.03, 0.166), 0.001, None, m, 4)
    sphere(0.006, (0, -0.03, 0.098), 'kayu_jati', scale=(1, 1, 1.4), seg=8)
    geser_semua((0, 0, -0.064))
    light('point', '#ffd59a', 470, (0, -0.205, 0.086), 4)


@asset('lampu_plafon_datar', 'Lampu Plafon Bundar Oak', 'lampu', placement='ceiling', price=375000, styles=['minimalis', 'scandinavian'],
       tags=['lampu', 'penerangan', 'plafon'], utilities=dict(watts=24), effects=dict(comfort=3, beauty=3), colliders=False, tri_budget=3000, thumb_el=-28)
def lampu_plafon_datar():
    lathe([(0, -0.028), (0.13, -0.028), (0.135, -0.024), (0.135, 0), (0, 0)], ZERO, 'baja_putih', seg=36)
    putar_tutup([(0.225, -0.03), (0.225, -0.085), (0.219, -0.09), (0.2, -0.09), (0.2, -0.026), (0.221, -0.026)], ZERO, 'kayu_oak', seg=48)
    lathe([(0, -0.104), (0.09, -0.102), (0.15, -0.096), (0.185, -0.086), (0.1995, -0.072), (0.1995, -0.04), (0, -0.04)], ZERO, 'lampu_putih', seg=48, smooth=60)
    for i in range(3):                          # klip kuningan dan baut
        a = 120 * i + 30
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        o = box((0.034, 0.014, 0.0022), ZERO, 'kuningan', bevel=0.0008, seg=1)
        o.location, o.rotation_euler = (0.206 * c, 0.206 * s, -0.0925), (0, 0, math.radians(a))
        cyl(0.0045, 0.003, (0.212 * c, 0.212 * s, -0.095), 'kuningan', seg=10, bevel=0.0008)
        o = box((0.09, 0.02, 0.01), ZERO, 'baja_putih', bevel=0.002, seg=1)
        o.location, o.rotation_euler = (0.17 * c, 0.17 * s, -0.026), (0, 0, math.radians(a))
    light('point', '#fff1dc', 2000, (0, 0, -0.16), 8)


@asset('kipas_plafon', 'Kipas Plafon Lima Bilah', 'kipas', placement='ceiling', price=1150000, styles=['tropis', 'klasik'],
       tags=['kipas', 'pendingin', 'lampu', 'plafon'], utilities=dict(watts=65, cooling=2), effects=dict(comfort=7, beauty=5), colliders=False, thumb_el=-20)
def kipas_plafon():
    m = 'kuningan'
    lathe([(0, -0.07), (0.018, -0.07), (0.03, -0.062), (0.058, -0.03), (0.066, -0.012), (0.066, 0), (0, 0)], ZERO, m, seg=28)
    cyl(0.011, 0.2, (0, 0, -0.26), m, seg=12, bevel=0)
    lathe([(0, 0), (0.09, 0), (0.105, 0.012), (0.112, 0.03), (0.112, 0.065), (0.1, 0.085), (0.055, 0.1), (0.028, 0.115), (0.022, 0.14), (0, 0.14)], (0, 0, -0.375), 'baja_putih', seg=36)
    for i in range(10):                         # celah ventilasi motor
        a = 36 * i
        o = box((0.004, 0.018, 0.022), ZERO, 'plastik_hitam', bevel=0, seg=1)
        o.location, o.rotation_euler = (0.1115 * math.cos(math.radians(a)), 0.1115 * math.sin(math.radians(a)), -0.342), (0, 0, math.radians(a))
    p = [lathe([(0, 0), (0.07, 0), (0.078, 0.006), (0.078, 0.018), (0.07, 0.022), (0, 0.022)], (0, 0, -0.4), m, seg=28)]
    for i in range(5):
        a = 72 * i + 18
        d = [(0.2, -0.045), (0.24, -0.06), (0.45, -0.068), (0.6, -0.07), (0.635, -0.062), (0.65, -0.04), (0.65, 0.04), (0.635, 0.062), (0.6, 0.07), (0.45, 0.068), (0.24, 0.06), (0.2, 0.045)]
        p.append(prism(d, 0.007, (0, 0, -0.392), 'kayu_jati', plane='xy', bevel=0.002, rot=(11, 0, a), grain=0))
        # lengan bilah: garpu pipih berbentuk daun
        g = [(0.06, -0.016), (0.13, -0.014), (0.18, -0.03), (0.25, -0.034), (0.29, -0.012), (0.29, 0.012), (0.25, 0.034), (0.18, 0.03), (0.13, 0.014), (0.06, 0.016)]
        p.append(prism(g, 0.005, (0, 0, -0.3975), m, plane='xy', bevel=0.0015, rot=(11, 0, a), grain=0))
        for x, y in ((0.225, -0.02), (0.225, 0.02), (0.27, 0)):
            b = math.radians(a)
            p.append(cyl(0.0045, 0.0035, (x * math.cos(b) - y * math.sin(b), x * math.sin(b) + y * math.cos(b), -0.4005 + y * 0.19), m, seg=8, bevel=0.0008, rot=(11, 0, a)))
    moving('baling', p, (0, 0, -0.39), axis=(0, 0, 1), range=(0, 360))
    lathe([(0, 0), (0.05, 0), (0.095, 0.022), (0.1, 0.034), (0.1, 0.044), (0, 0.044)], (0, 0, -0.446), m, seg=30)
    lathe([(0, -0.075), (0.04, -0.071), (0.075, -0.05), (0.093, -0.02), (0.096, 0.012), (0, 0.012)], (0, 0, -0.43), 'lampu_hangat', seg=30, smooth=70)
    for x, z in ((0.045, -0.62), (-0.045, -0.58)):          # rantai tarik
        tongkat((x, -0.075, z), (x, -0.075, -0.43), 0.0011, None, m, 4)
        sphere(0.0065, (x, -0.075, z), 'kayu_jati', scale=(1, 1, 1.5), seg=8)
    light('point', '#ffe0b0', 1100, (0, 0, -0.55), 7)


@asset('kipas_berdiri', 'Kipas Angin Berdiri', 'kipas', price=385000, styles=['minimalis', 'kampung'], tags=['kipas', 'pendingin', 'elektronik'],
       utilities=dict(watts=45, cooling=1), effects=dict(comfort=5), clearance=dict(front=0.3))
def kipas_berdiri():
    p, zc, yc = 'plastik_putih', 1.12, -0.03
    lathe([(0, 0), (0.195, 0), (0.2, 0.006), (0.19, 0.018), (0.11, 0.034), (0.04, 0.05), (0.03, 0.075), (0.024, 0.08), (0, 0.08)], ZERO, p, seg=36)
    cyl(0.0165, 0.52, (0, 0, 0.07), 'stainless', seg=14, bevel=0)
    lathe([(0.017, 0), (0.026, 0.004), (0.026, 0.05), (0.02, 0.058), (0.011, 0.058)], (0, 0, 0.57), p, seg=16)
    cyl(0.011, 0.32, (0, 0, 0.6), 'stainless', seg=12, bevel=0)
    # panel tombol
    box((0.095, 0.06, 0.13), (0, 0, 0.765), p, bevel=0.014, seg=3)
    box((0.07, 0.003, 0.1), (0, -0.0305, 0.78), 'plastik_hitam', bevel=0.001, seg=1)
    for i in range(4):
        box((0.013, 0.008, 0.02), (-0.0255 + 0.017 * i, -0.034, 0.84), ('plastik_merah', 'plastik_putih', 'plastik_putih', 'plastik_putih')[i], bevel=0.002, seg=1)
    kelompok([lathe([(0, 0), (0.016, 0), (0.014, 0.012), (0, 0.013)], ZERO, 'plastik_putih', seg=16)], (0, -0.031, 0.81), (90, 0, 0))
    box((0.04, 0.042, 0.24), (0, 0.043, 0.85), p, bevel=0.012)
    kelompok([lathe([(0, 0), (0.05, 0), (0.064, 0.012), (0.066, 0.06), (0.058, 0.1), (0.036, 0.125), (0, 0.13)], ZERO, p, seg=24)], (0, yc + 0.045, zc), (-90, 0, 0))
    cyl(0.006, 0.03, (0, 0.09, zc + 0.062), p, seg=10)
    # baling tiga helai berpuntir
    b = []
    for k in range(3):
        V, F, nr, nc = [], [], 5, 6
        for i in range(nr + 1):
            t = i / nr
            r = 0.028 + 0.142 * t
            for j in range(nc + 1):
                q = j / nc - 0.5
                sp = 0.95 * math.sin(math.pi * (0.22 + 0.62 * t)) * q
                a = math.radians(120 * k) + sp + 0.35 * t
                V.append((r * math.cos(a), r * math.sin(a), 0.055 * q * (1 - 0.45 * t) + 0.01 * math.cos(math.pi * q)))
        w = nc + 1
        F = [(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j) for i in range(nr) for j in range(nc)]
        o = mesh(V, F, ZERO, 'plastik_biru', smooth=80)
        m = o.modifiers.new('t', 'SOLIDIFY')
        m.thickness = 0.0022
        apply_mods(o)
        b.append(o)
    b.append(lathe([(0, -0.025), (0.034, -0.025), (0.036, 0.0), (0.03, 0.022), (0.016, 0.032), (0, 0.034)], ZERO, 'plastik_biru', seg=20))
    moving('baling', [hadap_depan(b, (0, yc, zc))], (0, yc, zc), axis=(0, 1, 0), range=(0, 360))
    # sangkar kawat depan dan belakang
    g, R = [], 0.2
    for s, dep in ((1, 0.052), (-1, 0.042)):
        for i in range(30):
            a = 2 * math.pi * i / 30
            c, q = math.cos(a), math.sin(a)
            g.append(tube([(0.04 * c, 0.04 * q, s * dep), (0.12 * c, 0.12 * q, s * dep * 0.97), (0.175 * c, 0.175 * q, s * dep * 0.72), (0.198 * c, 0.198 * q, s * 0.006)], 0.0012, 'krom', seg=3))
        g.append(cincin(0.12, s * dep * 0.97, 0.0014, 'krom', seg=3, n=36))
        g.append(cincin(0.175, s * dep * 0.72, 0.0014, 'krom', seg=3, n=36))
    g.append(putar_tutup([(R - 0.004, -0.008), (R + 0.004, -0.008), (R + 0.004, 0.008), (R - 0.004, 0.008)], ZERO, p, seg=40))
    g.append(lathe([(0, 0), (0.044, 0), (0.044, 0.004), (0.036, 0.008), (0, 0.009)], (0, 0, 0.049), 'plastik_biru', seg=24))
    g.append(lathe([(0.03, 0), (0.05, 0), (0.05, 0.006), (0.03, 0.006)], (0, 0, -0.047), p, seg=20))
    hadap_depan(g, (0, yc, zc))
    batang([(0, 0.11, 0.028), (0.02, 0.19, 0.012), (0.06, 0.21, 0.004), (0.13, 0.19, 0.004)], 0.0032, 'karet_hitam', seg=5, n=4)
    collider((0.4, 0.4, 1.32))


@asset('lampu_gantung_industrial', 'Lampu Gantung Tiga Kap Besi', 'lampu', placement='ceiling', price=890000, styles=['industrial'],
       tags=['lampu', 'penerangan', 'besi', 'meja makan'], utilities=dict(watts=27), effects=dict(comfort=2, beauty=8), colliders=False, thumb_el=-8)
def lampu_gantung_industrial():
    b = 'baja_hitam'
    box((0.3, 0.07, 0.022), (0, 0, -0.022), b, bevel=0.004)
    # balok kayu tua digantung dua rantai
    zb = -0.42
    box((1.05, 0.085, 0.075), (0, 0, zb), 'kayu_walnut', bevel=0.007, grain=0)
    for s in S:
        x0, x1, n = s * 0.12, s * 0.36, 13
        for i in range(n):                      # mata rantai berselang-seling
            t = (i + 0.5) / n
            p, a = Vector((x0 + (x1 - x0) * t, 0, -0.022 + (zb + 0.095 + 0.022) * t)), math.atan2(x1 - x0, -(zb + 0.117))
            o = tube([(0.0075 * math.cos(math.radians(q)), 0, 0.0185 * math.sin(math.radians(q))) for q in range(0, 360, 45)], 0.0026, b, seg=4, closed=True)
            o.matrix_world = Matrix.Translation(p) @ Matrix.Rotation(-a, 4, 'Y') @ Matrix.Rotation(math.pi / 2 * (i % 2), 4, 'Z')
        box((0.03, 0.092, 0.081), (s * 0.36, 0, zb - 0.003), b, bevel=0.002, seg=1)
        tube([(s * 0.36 + 0.012 * math.cos(math.radians(q)), 0, zb + 0.088 + 0.012 * math.sin(math.radians(q))) for q in range(0, 360, 36)], 0.003, b, seg=5, closed=True)
    for i, (x, l) in enumerate(((-0.38, 0.2), (0, 0.27), (0.38, 0.2))):
        z = zb - l
        for q in range(3):                      # lilitan kabel pada balok
            tube([(x - 0.012 + q * 0.012, sy * 0.047, zz) for sy, zz in ((-1, zb - 0.004), (1, zb - 0.004), (1, zb + 0.079), (-1, zb + 0.079))], 0.0034, 'karet_hitam', seg=5, closed=True)
        tongkat((x, 0, z + 0.05), (x, 0, zb), 0.0034, None, 'karet_hitam', 6)
        lathe([(0, 0.06), (0.012, 0.06), (0.02, 0.05), (0.021, 0.0), (0.026, -0.004), (0.026, -0.012), (0, -0.012)], (x, 0, z), 'kuningan', seg=16)
        # kap parabola: luar hitam, dalam putih
        lathe([(0, 0), (0.02, 0.0), (0.05, -0.012), (0.085, -0.04), (0.108, -0.08), (0.122, -0.125), (0.128, -0.128), (0.128, -0.133), (0.1195, -0.131), (0.1055, -0.0795), (0.0825, -0.041), (0.0485, -0.0135), (0, -0.0105)], (x, 0, z), b, seg=28)
        lathe([(0, -0.012), (0.048, -0.015), (0.082, -0.0425), (0.105, -0.081), (0.119, -0.1305), (0.1194, -0.13), (0.1054, -0.0801), (0.0823, -0.0416), (0.0483, -0.0141), (0, -0.0111)], (x, 0, z), 'baja_putih', seg=28)
        bohlam(x, 0, z - 0.012, 0.03)
    light('point', '#ffd9a0', 1500, (0, 0, zb - 0.42), 7)
