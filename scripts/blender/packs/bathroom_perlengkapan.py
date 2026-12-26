"""Pack bathroom: shower, pemanas, rak, cermin, cucian, dan perlengkapan kecil."""
from bathroom_lib import *


@asset('bilik_shower', 'Bilik Shower Kaca 90', 'shower', price=5900000, styles=['minimalis', 'industrial'], tags=['mandi', 'kaca'], preview=True,
       tri_budget=9000, utilities=dict(water=True, drain=True), effects=dict(kebersihan=74, kenyamanan=10, comfort=7, beauty=6), clearance=dict(front=0.7))
def bilik_shower():
    A, a, H = 'aluminium', 0.92, 2.02
    h = a / 2
    R = lambda i, z, r=0.02: (rounded_rect(a - 2 * i, a - 2 * i, r, 4), z)
    shell([R(0, 0), R(0, 0.085), R(0.006, 0.095)], [R(0.052, 0.095, 0.03), R(0.060, 0.088, 0.03), R(0.075, 0.050, 0.03), R(0.40, 0.042, 0.03)], 'keramik_putih')
    for i in (0, 1, 2, 4, 5, 6):         # alur anti licin
        box((0.56, 0.012, 0.010), (0, -0.24 + 0.080 * i, 0.041), 'keramik_putih', bevel=0.0015, seg=1)
    lathe([(0.045, 0), (0.045, 0.004), (0.036, 0.005), (0, 0.005)], (0, 0, 0.043), 'krom', seg=22)
    z0 = 0.093
    # profil tegak dan datar
    for x, y in ((h - 0.02, -h + 0.02), (h - 0.02, h - 0.02), (-h + 0.02, -h + 0.02)):
        box((0.032, 0.032, H - z0), (x, y, z0), A, bevel=0.004)
    for z in (z0, H - 0.032):
        box((0.026, a - 0.07, 0.032), (h - 0.02, 0, z), A, bevel=0.003)
        box((a - 0.07, 0.026, 0.032 if z > 1 else 0.02), (0, -h + 0.02, z + (0 if z > 1 else 0)), A, bevel=0.003)
    box((0.008, a - 0.07, H - z0 - 0.06), (h - 0.02, 0, z0 + 0.03), 'kaca_bening', bevel=0)
    fx = 0.26                            # panel depan tetap selebar fx di kanan
    box((fx, 0.008, H - z0 - 0.05), (h - 0.036 - fx / 2, -h + 0.02, z0 + 0.018), 'kaca_bening', bevel=0)
    x1 = h - 0.036 - fx
    box((0.020, 0.024, H - z0 - 0.05), (x1, -h + 0.02, z0 + 0.018), A, bevel=0.003)
    # pintu kaca berengsel di kiri
    xl, dw, dz, dh = -h + 0.038, x1 - 0.012 + h - 0.038, z0 + 0.024, H - z0 - 0.062
    y = -h + 0.020
    p = [box((dw, 0.008, dh), (xl + dw / 2, y, dz), 'kaca_bening', bevel=0), box((0.012, 0.014, dh), (xl + dw - 0.004, y, dz), 'karet_hitam', bevel=0.003, seg=1)]
    for z in (0.22, 1.52):
        p.append(box((0.06, 0.022, 0.07), (xl + 0.025, y, dz + z), 'krom', bevel=0.004))
    for s in (-1, 1):
        p.append(tube([(xl + dw - 0.07, y, 0.98), (xl + dw - 0.07, y + s * 0.045, 0.98), (xl + dw - 0.07, y + s * 0.045, 1.24), (xl + dw - 0.07, y, 1.24)], 0.008, 'krom', seg=8))
    moving('pintu', p, (xl, y, dz), axis=(0, 0, 1), range=(0, -95))
    # kolom shower
    py = h - 0.03
    box((0.17, 0.05, 1.22), (-0.08, py - 0.0, 0.72), 'stainless', bevel=0.010, seg=3)
    for z in (0.98, 1.10, 1.22):
        lathe([(0.026, 0), (0.026, 0.006), (0.020, 0.010), (0, 0.010)], (-0.08, py - 0.024, z), 'krom', seg=18, rot=(90, 0, 0))
        for k in range(6):
            q = math.radians(60 * k)
            cyl(0.0025, 0.004, (-0.08 + 0.012 * math.cos(q), py - 0.036, z + 0.012 * math.sin(q)), 'karet_hitam', seg=5, axis='y', bevel=0)
    for z in (1.42, 1.54):
        cyl(0.026, 0.035, (-0.08, py - 0.04, z), 'krom', seg=20, axis='y', bevel=0.004)
        box((0.010, 0.012, 0.05), (-0.08, py - 0.062, z - 0.005), 'krom', bevel=0.003)
    tube([(-0.08, py, 1.88), (-0.08, py - 0.26, 1.90)], 0.012, 'krom', seg=10)
    cyl(0.014, 0.05, (-0.08, py - 0.26, 1.865), 'krom', seg=12)
    box((0.22, 0.22, 0.012), (-0.08, py - 0.26, 1.853), 'krom', bevel=0.004)
    for i in range(5):
        for j in range(5):
            cyl(0.003, 0.004, (-0.08 + 0.04 * (i - 2), py - 0.26 + 0.04 * (j - 2), 1.850), 'karet_hitam', seg=5, bevel=0)
    sprayer((0.075, py - 0.045, 1.30), (12, 0, 0), kind='mandi')
    cyl(0.010, 0.05, (0.045, py - 0.03, 1.33), 'krom', seg=10, axis='x')
    hose([(0.075, py - 0.043, 1.29), (0.12, py - 0.05, 1.0), (0.10, py - 0.045, 0.70), (0.02, py - 0.04, 0.62), (-0.04, py - 0.01, 0.74)], 0.006, n=5)
    collider((a, a, H))
    interact('mandi', ['shower'], (-0.08, 0.12, 0.05), 0, 'stand', approach=(-0.12, -0.74))
    snap('buang', 'drain', (0, 0, 0), (0, 0, -1))
    snap('air', 'water', (-0.08, h, 0.9))


@asset('pemanas_air', 'Pemanas Air Tabung & Shower Tangan', 'shower', placement='wall', price=2750000, styles=['minimalis', 'industrial'], tags=['mandi', 'air panas', 'listrik', 'pasang:0.95'],
       tri_budget=8000, utilities=dict(watts=350, water=True, drain=True), effects=dict(kebersihan=68, kenyamanan=14, comfort=7, beauty=2), clearance=dict(front=0.8))
def pemanas_air():
    W, zc, r, L, yc = 'baja_putih', 0.98, 0.175, 0.62, -0.20
    prof = [(0, -L / 2), (0.10, -L / 2 + 0.004), (0.150, -L / 2 + 0.018), (r, -L / 2 + 0.055), (r + 0.002, -L / 2 + 0.06), (r + 0.002, -L / 2 + 0.07), (r, -L / 2 + 0.075)]
    lathe(prof + [(a, -z) for a, z in reversed(prof)], (0, yc, zc), W, seg=36, rot=(0, 90, 0), smooth=50)
    for s in (-1, 1):
        box((0.045, 0.05, 0.24), (s * 0.18, -0.025, zc - 0.12), 'stainless', bevel=0.003)
        cyl(0.008, 0.02, (s * 0.18, -0.055, zc + 0.10), 'baja_hitam', seg=8, axis='y')
    # panel kendali di ujung kanan depan
    box((0.15, 0.018, 0.09), (0.0, yc - r - 0.004, zc - 0.045), 'plastik_hitam', bevel=0.006)
    lathe([(0.026, 0), (0.026, 0.006), (0.020, 0.014), (0, 0.014)], (-0.030, yc - r - 0.013, zc), 'krom', seg=18, rot=(90, 0, 0))
    box((0.003, 0.003, 0.016), (-0.030, yc - r - 0.0285, zc + 0.002), 'plastik_merah', bevel=0)
    for k, m in enumerate(('lampu_hangat', 'plastik_hijau')):
        cyl(0.005, 0.005, (0.035, yc - r - 0.015, zc + 0.014 - 0.028 * k), m, seg=8, axis='y', bevel=0)
    # pipa panas/dingin ke keran campur
    zm = 0.40
    for s, m in ((-1, 'plastik_merah'), (1, 'plastik_biru')):
        cyl(0.016, 0.03, (s * 0.075, yc, zc - r - 0.024), 'kuningan', seg=12)
        hose([(s * 0.075, yc, zc - r - 0.02), (s * 0.075, yc + 0.01, zc - r - 0.10), (s * 0.075, yc + 0.12, zc - r - 0.20), (s * 0.075, -0.045, zm + 0.03)], 0.008, n=5)
        lathe([(0.0175, 0), (0.0175, 0.006)], (s * 0.075, yc, zc - r - 0.018), m, seg=12)
        flange((s * 0.075, 0, zm), 0.030)
        cyl(0.013, 0.05, (s * 0.075, -0.030, zm), 'krom', seg=12, axis='y')
    cyl(0.020, 0.20, (0, -0.055, zm), 'krom', seg=18, axis='x', bevel=0.004)
    tube([(0, -0.075, zm + 0.005), (0, -0.10, zm + 0.03), (0, -0.145, zm + 0.045)], 0.008, 'krom', seg=8, radii=[0.012, 0.008, 0.006])
    tube(smooth_path([(0, -0.058, zm - 0.015), (0, -0.09, zm - 0.03), (0, -0.16, zm - 0.03), (0, -0.175, zm - 0.055)], 3), 0.011, 'krom', seg=10)
    # shower tangan pada gantungan samping
    hx = 0.23
    flange((hx, 0, 0.58), 0.024)
    cyl(0.012, 0.045, (hx, -0.028, 0.58), 'krom', seg=12, axis='y')
    sprayer((hx, -0.062, 0.54), (12, 0, 0), kind='mandi')
    cyl(0.017, 0.030, (hx, -0.060, 0.565), 'krom', seg=14)
    hose([(hx, -0.060, 0.53), (hx + 0.012, -0.062, 0.36), (hx - 0.02, -0.070, 0.08), (hx - 0.10, -0.072, 0.014), (0.075, -0.066, 0.12), (0.055, -0.056, zm - 0.02)], 0.0065, n=5)
    # stop kontak
    box((0.08, 0.012, 0.08), (-0.27, -0.006, 0.66), 'plastik_putih', bevel=0.004)
    cyl(0.018, 0.028, (-0.27, -0.024, 0.70), 'plastik_putih', seg=12, axis='y')
    hose([(-0.27, -0.035, 0.695), (-0.27, -0.055, 0.66), (-0.24, -0.09, 0.70), (-0.22, yc + 0.03, zc - r + 0.01)], 0.004, 'plastik_hitam', n=4, seg=6)
    collider((L, 0.38, 0.36), (0, -0.19, zc - 0.18))
    collider((0.30, 0.12, 0.30), (0, -0.06, 0.28))
    interact_wall('mandi', ['shower'], -0.61, 0.95, facing=0, x=0.0)
    snap('listrik', 'power', (-0.27, 0, 0.70))
    snap('air', 'water', (0.075, 0, zm))


@asset('rak_handuk', 'Rak Handuk Krom Dua Susun', 'rak', placement='wall', price=420000, styles=['minimalis'], tags=['handuk', 'simpan', 'pasang:1.2'],
       tri_budget=7000, effects=dict(comfort=2, beauty=3), clearance=dict(front=0.3))
def rak_handuk():
    K, zt, w = 'stainless', 0.52, 0.62
    for s in (-1, 1):
        x = s * w / 2
        flange((x, 0, zt), 0.024, K)
        flange((x, 0, zt - 0.14), 0.024, K)
        tube([(x, -0.004, zt), (x, -0.235, zt), (x, -0.245, zt + 0.010), (x, -0.245, zt + 0.035)], 0.007, K, seg=8)
        tube([(x, -0.004, zt - 0.14), (x, -0.09, zt - 0.14)], 0.007, K, seg=8)
    for k in range(5):
        tube([(-w / 2, -0.03 - 0.05 * k, zt), (w / 2, -0.03 - 0.05 * k, zt)], 0.005, K, seg=8)
    tube([(-w / 2, -0.245, zt + 0.035), (w / 2, -0.245, zt + 0.035)], 0.005, K, seg=8)
    tube([(-w / 2 - 0.012, -0.09, zt - 0.14), (w / 2 + 0.012, -0.09, zt - 0.14)], 0.009, K, seg=10)
    for k, m in enumerate(('kain_putih', 'kain_hijau', 'kain_putih')):
        rolled((-0.205 + 0.112 * k, -0.125, zt + 0.004), 0.054, 0.215, m)
    folded(0.18, 0.21, 3, (0.185, -0.125, zt + 0.004), ['kain_krem', 'kain_putih', 'kain_krem'], 0.038, seed=5)
    hung_towel(-0.12, -0.09, zt - 0.14, 0.32, 0.36, 0.30, 'kain_hijau', r=0.0095, seed=1, band='kain_putih')
    hung_towel(0.17, -0.09, zt - 0.14, 0.20, 0.24, 0.20, 'kain_krem', r=0.0095, seed=3)
    collider((w + 0.03, 0.25, 0.63), (0, -0.125, 0.01))
    surface(-w / 2, -0.24, w / 2, -0.01, zt + 0.006)


@asset('gantungan_handuk', 'Gantungan Handuk Papan Jati', 'gantungan', placement='wall', price=185000, styles=['tropis', 'scandinavian'], tags=['handuk', 'jati', 'pasang:1.04'],
       tri_budget=6000, effects=dict(comfort=1, beauty=3), clearance=dict(front=0.3))
def gantungan_handuk():
    J, z, w = 'kayu_jati', 0.648, 0.66
    box((w, 0.020, 0.095), (0, -0.010, z), J, bevel=0.005, seg=3)
    box((w - 0.06, 0.004, 0.006), (0, -0.021, z + 0.078), 'kayu_walnut', bevel=0)
    xs = [-0.255, -0.085, 0.085, 0.255]
    for x in xs:
        lathe([(0.013, 0), (0.011, 0.01), (0.010, 0.040), (0.016, 0.050), (0.018, 0.060), (0.013, 0.067), (0, 0.068)], (x, -0.018, z + 0.040), J, seg=14, rot=(76, 0, 0))
    gathered((xs[0], -0.022, z + 0.062), 0.72, 0.23, 0.095, 'kain_biru', 5, seed=0.4)
    gathered((xs[2], -0.022, z + 0.062), 0.50, 0.19, 0.085, 'kain_krem', 4, seed=2.0)
    # keranjang tali kecil berisi spons gosok di pasak terakhir
    rnd = random.Random(4)
    c = Vector((xs[3], -0.060, z - 0.135))
    tube([(xs[3] - 0.012, -0.058, z + 0.056), (xs[3] - 0.02, -0.060, z - 0.03), c + Vector((0, 0, 0.05)), (xs[3] + 0.02, -0.060, z - 0.03), (xs[3] + 0.012, -0.058, z + 0.056)], 0.0025, 'kain_putih', seg=5)
    for k in range(26):
        d = Vector((rnd.uniform(-1, 1), rnd.uniform(-0.8, 0.8), rnd.uniform(-1, 1))).normalized()
        q = d.orthogonal().normalized()
        b = d.cross(q)
        tube([c + d * 0.030 + (q * math.cos(t) + b * math.sin(t)) * 0.024 + d * 0.010 * math.sin(3 * t) for t in [2 * math.pi * i / 7 for i in range(7)]], 0.005, 'bunga_merah', seg=4, closed=True)
    collider((w, 0.12, 0.75), (0, -0.06, 0))


@asset('rak_sudut', 'Rak Sudut Bambu Tiga Tingkat', 'rak', price=325000, styles=['tropis', 'kampung', 'scandinavian'], tags=['simpan', 'sudut', 'bambu'],
       tri_budget=8000, effects=dict(comfort=2, beauty=3), clearance=dict(front=0.3))
def rak_sudut():
    B, R, c = 'bambu', 0.36, (-0.18, 0.18)
    q = lambda r: [(c[0], c[1])] + [(c[0] + r * math.cos(math.radians(a)), c[1] - r * math.sin(math.radians(a))) for a in range(0, 91, 9)]
    zs = (0.10, 0.44, 0.78)
    for z in zs:
        prism(q(R)[::-1], 0.016, (0, 0, z), B, plane='xy', bevel=0.004)
        tube([(x, y, z + 0.055) for x, y in q(R - 0.012)[1:]], 0.006, B, seg=8)
    for x, y in ((c[0] + 0.014, c[1] - 0.014), (c[0] + R - 0.018, c[1] - 0.016), (c[0] + 0.016, c[1] - R + 0.018)):
        cyl(0.014, 1.02, (x, y, 0), B, seg=12, bevel=0.004)
        for z in (0.27, 0.62, 0.95):
            lathe([(0.0135, -0.005), (0.0165, 0), (0.0135, 0.005)], (x, y, z), B, seg=12)
    tube([(c[0] + R - 0.018, c[1] - 0.016, 1.0), (c[0] + 0.014, c[1] - 0.014, 1.0), (c[0] + 0.016, c[1] - R + 0.018, 1.0)], 0.009, B, seg=8)
    a = zs[2] + 0.016
    bottle((-0.10, 0.09, a), 0.21, 0.032, 'plastik_hijau', pump=True)
    bottle((-0.02, 0.11, a), 0.17, 0.026, 'plastik_biru')
    bottle((-0.12, 0.00, a), 0.14, 0.024, 'bunga_putih', cap='kuningan')
    b = zs[1] + 0.016
    folded(0.17, 0.17, 4, (-0.075, 0.075, b), ['kain_putih', 'kain_krem', 'kain_putih', 'kain_hijau'], 0.036, seed=9)
    e = zs[0] + 0.016
    lathe([(0, 0), (0.075, 0), (0.088, 0.01), (0.098, 0.13), (0.092, 0.13), (0.082, 0.015), (0, 0.012)], (-0.065, 0.065, e), 'rotan', seg=22)
    for k in range(3):
        rolled((-0.095 + 0.03 * k, 0.05 + 0.015 * k, e + 0.075), 0.028, 0.10, ('kain_terakota', 'kain_putih', 'kain_krem')[k])
    collider((0.36, 0.36, 1.02))
    snap('sudut', 'corner', (-0.18, 0.18, 0))
    surface(-0.16, -0.05, 0.05, 0.16, a)


@asset('lemari_cermin', 'Lemari Cermin Dinding Berlampu', 'cermin', placement='wall', price=1650000, styles=['minimalis'], tags=['simpan', 'rias', 'pasang:1.2'],
       tri_budget=7000, utilities=dict(watts=12), effects=dict(comfort=3, beauty=5), clearance=dict(front=0.5))
def lemari_cermin():
    W, w, h, d = 'kayu_putih', 0.70, 0.66, 0.135
    y0 = -d
    for s in (-1, 1):
        box((0.015, d, h), (s * (w / 2 - 0.0075), -d / 2, 0), W, bevel=0.002)
    for z in (0, h - 0.015):
        box((w - 0.03, d, 0.015), (0, -d / 2, z), W, bevel=0.001, seg=1)
    box((w - 0.03, 0.008, h), (0, -0.005, 0), W, bevel=0)
    for z in (0.22, 0.43):
        box((w - 0.032, d - 0.025, 0.006), (0, -d / 2 + 0.004, z), 'kaca_bening', bevel=0)
    # kap lampu atas
    box((w, d + 0.05, 0.030), (0, -(d + 0.05) / 2, h), 'aluminium', bevel=0.004)
    box((w - 0.06, 0.028, 0.006), (0, -d - 0.030, h - 0.004), 'lampu_putih', bevel=0.001, seg=1)
    # isi
    bottle((-0.25, -0.065, 0.015), 0.16, 0.028, 'plastik_biru')
    bottle((-0.17, -0.065, 0.015), 0.13, 0.022, 'plastik_hijau')
    bottle((0.10, -0.065, 0.015), 0.17, 0.026, 'plastik_putih', cap='plastik_merah')
    box((0.10, 0.06, 0.07), (0.23, -0.065, 0.015), 'plastik_merah', bevel=0.003)
    box((0.030, 0.003, 0.008), (0.23, -0.0965, 0.046), 'plastik_putih', bevel=0)
    box((0.008, 0.003, 0.030), (0.23, -0.0965, 0.035), 'plastik_putih', bevel=0)
    for k in range(4):
        bottle((-0.27 + 0.055 * k, -0.065, 0.226), (0.07, 0.10, 0.08, 0.11)[k], 0.018, ('kaca_buram', 'bunga_kuning', 'plastik_putih', 'kaca_buram')[k], cap='kuningan', seg=12)
    folded(0.20, 0.09, 3, (0.18, -0.068, 0.226), ['kain_putih', 'kain_krem'], 0.030, seed=1)
    bottle((-0.20, -0.065, 0.436), 0.14, 0.024, 'bunga_putih')
    lathe([(0, 0), (0.028, 0), (0.030, 0.05), (0.026, 0.05), (0, 0.045)], (0.05, -0.065, 0.436), 'teraso', seg=14)
    dw = w / 2 - 0.0015
    for s, nm in ((-1, 'kiri'), (1, 'kanan')):
        x, yy = s * (dw / 2 + 0.001), y0 - 0.010
        p = [box((dw, 0.016, h - 0.004), (x, yy + 0.001, 0.002), W, bevel=0.002)]
        p.append(loft([(rounded_rect(dw - 0.012, h - 0.016, 0.004, 2, (x, h / 2)), -yy + 0.007), (rounded_rect(dw - 0.030, h - 0.034, 0.004, 2, (x, h / 2)), -yy + 0.0095)], ZERO, 'cermin', caps=(False, True), rot=(90, 0, 0), smooth=5))
        p.append(box((0.010, 0.012, 0.06), (s * 0.014, yy - 0.011, 0.03), 'krom', bevel=0.003))
        moving(f'pintu_{nm}', p, (s * (w / 2 - 0.001), y0, 0), axis=(0, 0, 1), range=(0, s * 100))
    light('point', '#f4f8ff', 450, (0, -0.22, h - 0.03), 3)
    collider((w, d + 0.05, h + 0.03), (0, -(d + 0.05) / 2, 0))
    interact_wall('bercermin', ['mirror'], -0.72, 1.2)


@asset('cermin_bulat', 'Cermin Bulat Rotan Tali Gantung', 'cermin', placement='wall', price=480000, styles=['tropis', 'scandinavian'], tags=['rias', 'rotan', 'pasang:1.1'],
       tri_budget=8000, effects=dict(comfort=1, beauty=7), clearance=dict(front=0.5))
def cermin_bulat():
    r, zc = 0.25, 0.345
    circ = lambda rr, n, y: [(rr * math.cos(2 * math.pi * i / n), y, zc + rr * math.sin(2 * math.pi * i / n)) for i in range(n)]
    cyl(r + 0.02, 0.010, (0, -0.007, zc), 'kayu_walnut', seg=40, axis='y', bevel=0.002)
    lathe([(r, 0), (r - 0.012, 0.003), (0, 0.003)], (0, -0.012, zc), 'cermin', seg=48, rot=(90, 0, 0), smooth=4)
    tube(circ(r + 0.004, 40, -0.020), 0.011, 'rotan', seg=8, closed=True)
    tube(circ(r + 0.090, 48, -0.012), 0.007, 'rotan', seg=6, closed=True)
    n = 24
    for i in range(n):                   # lengkung kelopak rotan
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 2) / n
        am, r0, r1 = (a0 + a1) / 2, r + 0.008, r + 0.088
        pts = [(rr * math.cos(a), -0.014 - 0.004 * (i % 2), zc + rr * math.sin(a)) for rr, a in ((r0, a0), (r0 + (r1 - r0) * 0.7, a0 + (am - a0) * 0.25), (r1, am), (r0 + (r1 - r0) * 0.7, a1 - (a1 - am) * 0.25), (r0, a1))]
        tube(smooth_path(pts, 2), 0.0042, 'rotan', seg=5)
    top = zc + r + 0.095
    for s in (-1, 1):
        tube([(s * 0.12, -0.016, zc + 0.315), (s * 0.06, -0.018, top + 0.055), (s * 0.006, -0.022, top + 0.125)], 0.005, 'kain_krem', seg=6)
        sphere(0.010, (s * 0.12, -0.018, zc + 0.313), 'kain_krem', seg=8)
    lathe([(0.012, 0), (0.010, 0.028), (0.017, 0.034), (0.017, 0.044), (0, 0.047)], (0, 0, top + 0.122), 'kayu_jati', seg=14, rot=(90, 0, 0))
    collider((0.70, 0.05, 0.80), (0, -0.025, 0))
    interact_wall('bercermin', ['mirror'], -0.65, 1.1)


@asset('tempat_sikat_gigi', 'Set Sikat Gigi & Sabun', 'aksesori', placement='surface', price=95000, styles=['minimalis', 'scandinavian'], tags=['sabun', 'sikat gigi'],
       tri_budget=3000, effects=dict(kebersihan=3, beauty=2), colliders=False)
def tempat_sikat_gigi():
    prism(rounded_rect(0.30, 0.13, 0.03, 4), 0.010, ZERO, 'kayu_jati', plane='xy', bevel=0.004)
    z = 0.010
    lathe([(0.030, 0), (0.034, 0.004), (0.037, 0.095), (0.033, 0.095), (0.030, 0.008), (0, 0.007)], (-0.095, 0.01, z), 'keramik_putih', seg=18)
    toothbrush((-0.10, 0.01, z + 0.01), (-0.135, 0.015, z + 0.185), 'plastik_biru')
    toothbrush((-0.09, 0.015, z + 0.01), (-0.055, 0.022, z + 0.18), 'plastik_merah')
    bottle((0.0, 0.020, z), 0.165, 0.028, 'kaca_buram', cap='krom', pump=True, seg=14)
    lathe([(0, 0), (0.030, 0), (0.048, 0.013), (0.045, 0.015), (0.028, 0.005), (0, 0.004)], (0.095, -0.005, z), 'keramik_putih', seg=16)
    box((0.062, 0.040, 0.020), (0.095, -0.005, z + 0.006), 'bunga_kuning', bevel=0.008, seg=2)
    # pasta gigi rebah di depan
    ob = loft([(oval(0.012, 0.012, 12), 0.0), (oval(0.026, 0.024, 12), 0.012), (oval(0.028, 0.020, 12), 0.06), (oval(0.034, 0.003, 12), 0.115)], ZERO, 'plastik_putih', rot=(0, 90, 0))
    ob.location = (-0.100, -0.044, z + 0.0125)
    cyl(0.008, 0.012, (-0.107, -0.044, z + 0.0125), 'plastik_merah', seg=10, axis='x')


@asset('keranjang_cucian', 'Keranjang Cucian Rotan Bertutup', 'keranjang', price=275000, styles=['tropis', 'kampung', 'scandinavian'], tags=['cucian', 'rotan', 'simpan'],
       tri_budget=7000, effects=dict(comfort=1, beauty=3), clearance=dict(front=0.3))
def keranjang_cucian():
    R, o = 'rotan', lambda w, d: oval(w, d, 28, 3.0)
    shell([(o(0.34, 0.27), 0.03), (o(0.36, 0.29), 0.04), (o(0.42, 0.335), 0.50)], [(o(0.405, 0.32), 0.50), (o(0.345, 0.275), 0.05)], R, smooth=50)
    for z, w, d in ((0.035, 0.362, 0.292), (0.27, 0.396, 0.316), (0.50, 0.424, 0.339)):
        tube([(x, y, z) for x, y in o(w, d)], 0.010, 'kayu_jati' if z != 0.27 else R, seg=7, closed=True)
    for s in (-1, 1):
        for t in (-1, 1):
            cyl(0.013, 0.035, (s * 0.125, t * 0.09, 0), 'kayu_jati', seg=10)
        tube(smooth_path([(s * 0.196, -0.06, 0.40), (s * 0.235, -0.05, 0.405), (s * 0.240, 0.0, 0.41), (s * 0.235, 0.05, 0.405), (s * 0.196, 0.06, 0.40)], 3), 0.008, 'kulit_coklat', seg=7)
    # cucian: gundukan kain dan lengan baju menjuntai
    for k, (x, y, rz, m) in enumerate(((-0.08, 0.02, 20, 'kain_biru'), (0.08, -0.02, -30, 'kain_putih'), (0.01, 0.05, 70, 'kain_terakota'))):
        cushion((0.24, 0.17, 0.10), (x, y, 0.352 + 0.012 * k), m, puff=0.5, seg=6, edge=0.04, rot=(6, -5, rz), wrinkle=0.02)
    parts = [prism(o(0.43, 0.345), 0.012, (0, 0, 0.511), R, plane='xy', bevel=0.004), tube([(x, y, 0.519) for x, y in o(0.43, 0.345)], 0.009, 'kayu_jati', seg=7, closed=True),
             tube(smooth_path([(-0.05, 0, 0.520), (-0.035, 0, 0.545), (0.035, 0, 0.545), (0.05, 0, 0.520)], 3), 0.006, 'kulit_coklat', seg=7)]
    moving('tutup', parts, (0, 0.165, 0.512), axis=(1, 0, 0), range=(0, -80))
    collider((0.45, 0.35, 0.53))
    interact('cucian', 'laundry', (0, -0.48, 0), 180, 'stand', approach=(0, -0.50))


@asset('mesin_cuci_2tabung', 'Mesin Cuci Dua Tabung', 'mesin_cuci', price=1850000, styles=['minimalis', 'kampung'], tags=['cucian', 'listrik'],
       tri_budget=9000, utilities=dict(watts=340, water=True, drain=True), effects=dict(comfort=3), clearance=dict(front=0.6))
def mesin_cuci_2tabung():
    W, B, w, d, zt = 'plastik_putih', 'plastik_biru', 0.76, 0.44, 0.84
    R = lambda i, r=0.04: rounded_rect(w - 2 * i, d - 2 * i, r, 5)
    loft([(R(0.030), 0.03), (R(0.022), 0.05), (R(0.008), 0.60), (R(0.006), 0.70)], ZERO, W, smooth=40)
    loft([(R(0.012), 0.02), (R(0.012), 0.10), (R(0.022), 0.105)], ZERO, B, smooth=40)
    # rusuk tekan pada badan depan
    for i in range(6):
        for s in (-1, 1):
            box((0.24, 0.008, 0.012), (s * 0.18, -d / 2 + 0.016 - 0.0014 * i, 0.22 + 0.055 * i), W, bevel=0.003, seg=1)
    # geladak atas dengan dua lubang tabung sungguhan
    deck = loft([(R(0.0), 0.70), (R(0.0), zt - 0.03), (R(0.008), zt - 0.02)], ZERO, W, smooth=40)
    tubs = ((-0.155, 0.150), (0.225, 0.105))
    cut(deck, *[cyl(r, 0.3, (x, -0.035, 0.725), W, seg=32, bevel=0) for x, r in tubs])
    for i, (x, r) in enumerate(tubs):
        m = 'stainless' if i else W
        lathe([(r + 0.010, 0.0), (r + 0.010, 0.006), (r, 0.008), (r - 0.008, -0.01), (r - 0.012, -0.25), (r - 0.03, -0.27), (0, -0.26)], (x, -0.035, zt - 0.02), m, seg=30)
        if i == 0:                       # pengaduk
            lathe([(0.10, 0), (0.095, 0.012), (0.03, 0.03), (0, 0.032)], (x, -0.035, zt - 0.283), B, seg=20)
            for k in range(4):
                box((0.085, 0.012, 0.03), (x + 0.045 * math.cos(k * math.pi / 2), -0.035 + 0.045 * math.sin(k * math.pi / 2), zt - 0.275), B, bevel=0.005, rot=(0, 0, 90 * k))
    # panel belakang miring
    prism([(d / 2, zt - 0.03), (d / 2, zt + 0.12), (d / 2 - 0.05, zt + 0.125), (d / 2 - 0.10, zt - 0.02)], w - 0.01, ZERO, B, plane='yz', bevel=0.008)
    tilt = (69, 0, 0)
    for x in (-0.26, -0.05, 0.22):
        c = (x, d / 2 - 0.079, zt + 0.052)
        lathe([(0.036, 0), (0.036, 0.003), (0, 0.003)], c, W, seg=20, rot=tilt)
        k = join([lathe([(0.025, 0), (0.023, 0.022), (0, 0.024)], ZERO, W, seg=18), box((0.007, 0.046, 0.008), (0, 0, 0.021), B, bevel=0.002)])
        k.location, k.rotation_euler = c, [math.radians(v) for v in (tilt[0], 0, 0)]
    # tutup
    for i, (x, r, nm) in enumerate(((-0.155, 0.185, 'cuci'), (0.215, 0.140, 'peras'))):
        y0, y1 = -d / 2 + 0.008, d / 2 - 0.105
        pts = rounded_rect(2 * r, y1 - y0, 0.03, 4, (x, (y0 + y1) / 2))
        p = [prism(pts, 0.012, (0, 0, zt - 0.010), 'kaca_buram' if i == 0 else W, plane='xy', bevel=0.004), box((0.09, 0.022, 0.012), (x, y0 + 0.020, zt), B, bevel=0.004)]
        p.append(cyl(0.006, 2 * r - 0.06, (x, y1 - 0.004, zt - 0.004), W, seg=8, axis='x'))
        moving(f'tutup_{nm}', p, (x, y1 - 0.004, zt - 0.004), axis=(1, 0, 0), range=(0, -82))
    hose([(0.30, d / 2 - 0.02, 0.18), (0.36, d / 2 + 0.005, 0.20), (0.392, d / 2 - 0.05, 0.12), (0.395, 0.05, 0.018), (0.395, -0.12, 0.016)], 0.014, 'plastik_hitam', n=5, seg=8)
    for s in (-1, 1):
        for t in (-1, 1):
            cyl(0.02, 0.03, (s * (w / 2 - 0.09), t * (d / 2 - 0.08), 0), 'karet_hitam', seg=12)
    collider((w, d, zt + 0.10))
    interact('cuci', 'laundry', (0, -0.50, 0), 180, 'stand', approach=(0, -0.52))
    snap('belakang', 'wall-back', (0, d / 2, 0))


@asset('keset_anyam', 'Keset Anyam Oval', 'keset', price=75000, styles=['kampung', 'scandinavian', 'tropis'], tags=['alas', 'kain'],
       tri_budget=5000, effects=dict(comfort=1, beauty=2), colliders=False)
def keset_anyam():
    cols = ['kain_biru', 'kain_krem', 'kain_biru', 'kain_krem', 'kain_terakota', 'kain_krem', 'kain_biru']
    n = 44
    for k, m in enumerate(cols):         # kepang melingkar: jari-jari tabung bergelombang
        i = 0.014 + k * 0.0285
        L, W = 0.62 - 2 * i, 0.42 - 2 * i
        r, a = W / 2, (L - W) / 2
        pts, per = [], 2 * math.pi * r + 4 * a
        for j in range(n):
            s = per * j / n
            if s < 2 * a:
                p = (-a + s, -r)
            elif s < 2 * a + math.pi * r:
                q = (s - 2 * a) / r - math.pi / 2
                p = (a + r * math.cos(q), r * math.sin(q))
            elif s < 4 * a + math.pi * r:
                p = (a - (s - 2 * a - math.pi * r), r)
            else:
                q = (s - 4 * a - math.pi * r) / r + math.pi / 2
                p = (-a + r * math.cos(q), r * math.sin(q))
            pts.append((p[0], p[1], 0))
        ob = tube(pts, 0.0155, m, seg=6, closed=True, radii=[0.0145 + 0.0022 * (j % 2) for j in range(n)])
        warp(ob, lambda x, y, z: (x, y, 0.009 + z * 0.60))
    box((0.24, 0.018, 0.010), (0, 0, 0.004), 'kain_terakota', bevel=0.004)


@asset('tempat_tisu', 'Tempat Tisu Gulung Berambalan', 'aksesori', placement='wall', price=125000, styles=['minimalis', 'industrial'], tags=['tisu', 'pasang:0.7'],
       tri_budget=3000, effects=dict(kebersihan=2, beauty=1))
def tempat_tisu():
    K = 'baja_hitam'
    box((0.20, 0.010, 0.05), (0, -0.005, 0.105), K, bevel=0.003)
    box((0.20, 0.105, 0.008), (0, -0.0525, 0.150), 'kayu_jati', bevel=0.003, grain=0)
    box((0.20, 0.006, 0.02), (0, -0.103, 0.146), K, bevel=0.002)
    tube([(-0.085, -0.008, 0.125), (-0.085, -0.055, 0.120), (-0.085, -0.066, 0.110), (-0.085, -0.066, 0.075), (-0.075, -0.066, 0.066), (0.070, -0.066, 0.066), (0.078, -0.066, 0.074)], 0.0045, K, seg=8)
    z = 0.053
    lathe([(0.019, -0.05), (0.050, -0.05), (0.052, -0.047), (0.052, 0.047), (0.050, 0.05), (0.019, 0.05), (0.019, -0.05)], (-0.002, -0.066, z), 'kertas', seg=26, rot=(0, 90, 0))
    lathe([(0.0195, -0.0505), (0.0165, -0.0505), (0.0165, 0.0505), (0.0195, 0.0505)], (-0.002, -0.066, z), 'kain_krem', seg=16, rot=(0, 90, 0))
    # lembar terurai
    ys = [(-0.1185, 0.053), (-0.1195, 0.03), (-0.1185, 0.012), (-0.121, 0.0)]
    raw([(-0.052 + 0.1 * i, y, zz) for y, zz in ys for i in (0, 1)], [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(3)], 'kertas', 80)
    collider((0.20, 0.12, 0.16), (0, -0.06, 0))


@asset('ember_gayung', 'Ember, Gayung & Dingklik', 'ember', price=110000, styles=['kampung'], tags=['air', 'gayung', 'cucian'],
       tri_budget=7000, effects=dict(kebersihan=6, comfort=1), clearance=dict(front=0.3))
def ember_gayung():
    B = 'plastik_biru'
    x = -0.14
    lathe([(0, 0.008), (0.118, 0.008), (0.120, 0), (0.128, 0), (0.132, 0.012), (0.158, 0.235), (0.168, 0.238), (0.170, 0.262), (0.176, 0.266), (0.176, 0.274), (0.160, 0.274), (0.151, 0.235), (0.124, 0.018), (0, 0.016)], (x, 0.02, 0), B, seg=32, smooth=45)
    for z, r in ((0.09, 0.1405), (0.17, 0.1500)):
        lathe([(r, -0.005), (r + 0.004, 0), (r, 0.005)], (x, 0.02, z), B, seg=32)
    disc([(x + 0.1535 * math.cos(2 * math.pi * i / 24), 0.02 + 0.1535 * math.sin(2 * math.pi * i / 24)) for i in range(24)], 0.215)
    for s in (-1, 1):
        box((0.014, 0.034, 0.040), (x + s * 0.172, 0.02, 0.232), B, bevel=0.004)
    h = [(x + 0.176 * math.cos(a), 0.02 - 0.176 * math.sin(a) * math.cos(0.18), 0.250 + 0.176 * math.sin(a) * math.sin(0.18)) for a in [math.pi * i / 14 for i in range(15)]]
    tube(h, 0.003, 'stainless', seg=6)
    cyl(0.009, 0.09, (x, 0.02 - 0.173, 0.281), 'plastik_putih', seg=10, axis='x')
    gayung((x + 0.02, 0.03, 0.188), (4, 8, 68), 'plastik_merah')
    # dingklik plastik
    cx, S = 0.235, 'plastik_hijau'
    R = lambda i, r=0.03: rounded_rect(0.27 - 2 * i, 0.21 - 2 * i, r, 4, (cx, -0.01))
    loft([(R(0.0), 0.168), (R(0.0), 0.180), (R(0.007), 0.188), (R(0.03), 0.186)], ZERO, S)
    for s in (-1, 1):
        for t in (-1, 1):
            box((0.036, 0.034, 0.172), (cx + s * 0.108, -0.01 + t * 0.080, 0), S, bevel=0.007, taper=0.85)
        box((0.012, 0.15, 0.045), (cx + s * 0.112, -0.01, 0.126), S, bevel=0.003)
        box((0.20, 0.012, 0.045), (cx, -0.01 + s * 0.084, 0.126), S, bevel=0.003)
    for i in range(5):
        box((0.018, 0.10, 0.003), (cx - 0.07 + 0.035 * i, -0.01, 0.186), S, bevel=0.001, seg=1)
    shift([o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.parent], (0, -0.034, 0))   # pusatkan
    collider((0.36, 0.36, 0.27), (x, -0.014, 0))
    collider((0.27, 0.21, 0.19), (cx, -0.01, 0))
    interact('basuh', ['wash_hands'], (x, -0.40, 0), 180, 'stand', approach=(x, -0.42))


@asset('jemuran_handuk', 'Jemuran Handuk Lipat', 'jemuran', price=345000, styles=['scandinavian', 'minimalis'], tags=['handuk', 'cucian', 'kayu'],
       tri_budget=8000, effects=dict(comfort=1, beauty=2), clearance=dict(front=0.4))
def jemuran_handuk():
    O, w, h = 'kayu_oak', 0.68, 0.98
    pt = lambda f, t: (f * (0.23 - 0.46 * t), h * t)     # kaki bersilang di t = 0.5 (berbentuk X)
    for s in (-1, 1):
        for k, f in enumerate((-1, 1)):
            (y0, z0), (y1, z1) = pt(f, 0.0), pt(f, 1.0)
            x = s * (w / 2 - 0.018 * (k + 0.5) - 0.002)
            L = math.hypot(y1 - y0, z1 - z0)
            box((0.016, 0.032, L), (x, y0, z0 + 0.006), O, bevel=0.005, rot=(math.degrees(math.atan2(-(y1 - y0), z1 - z0)), 0, 0), grain=2)
        cyl(0.010, 0.045, (s * (w / 2 - 0.018), 0, h / 2 + 0.006), 'kuningan', seg=12, axis='x')
    bars = [(-1, 0.18), (1, 0.18), (-1, 0.78), (1, 0.78), (-1, 0.965), (1, 0.965)]
    for f, t in bars:
        y, z = pt(f, t)
        cyl(0.010, w - 0.02, (0, y, z + 0.006), O, seg=12, axis='x', bevel=0.002)
    cy = lambda f, t: (pt(f, t)[0], pt(f, t)[1] + 0.006)
    y, z = cy(1, 0.965)
    hung_towel(-0.10, y, z, 0.38, 0.52, 0.36, 'kain_putih', r=0.0105, seed=2, band='kain_biru')
    y, z = cy(-1, 0.965)
    hung_towel(0.04, y, z, 0.42, 0.30, 0.46, 'kain_terakota', r=0.0105, seed=5)
    collider((w, 0.48, h))
    interact('jemur', 'laundry', (0, -0.52, 0), 180, 'stand', approach=(0, -0.55))


@asset('saringan_lantai', 'Saringan Lantai Baja', 'saringan', price=85000, styles=['minimalis', 'industrial'], tags=['drainase', 'sanitasi'],
       tri_budget=3000, utilities=dict(drain=True), effects=dict(kebersihan=1), colliders=False)
def saringan_lantai():
    S = 'stainless'
    R = lambda i: rounded_rect(0.15 - 2 * i, 0.15 - 2 * i, 0.012, 4)
    shell([(R(0), 0.0), (R(0), 0.005), (R(0.003), 0.008)], [(R(0.014), 0.008), (R(0.016), 0.003), (R(0.030), 0.002)], S, smooth=35)
    box((0.114, 0.114, 0.001), (0, 0, 0.0025), 'karet_hitam', bevel=0)
    for i in range(9):                   # kisi bergelombang melingkar
        a = math.radians(40 * i)
        tube([(rr * math.cos(a + tw), rr * math.sin(a + tw), 0.0055) for rr, tw in ((0.013, 0), (0.026, 0.28), (0.040, 0.48), (0.052, 0.6))], 0.0032, S, seg=6)
    for r in (0.012, 0.0535):
        tube([(r * math.cos(2 * math.pi * i / 24), r * math.sin(2 * math.pi * i / 24), 0.0055) for i in range(24)], 0.0032, S, seg=6, closed=True)
    for s in (-1, 1):
        for t in (-1, 1):
            cyl(0.0045, 0.0015, (s * 0.057, t * 0.057, 0.008), S, seg=8, bevel=0)
    snap('buang', 'drain', (0, 0, 0), (0, 0, -1))


@asset('kipas_isap_plafon', 'Kipas Isap Plafon', 'ventilasi', placement='ceiling', price=295000, styles=['minimalis'], tags=['ventilasi', 'listrik'],
       tri_budget=5000, thumb_el=-32, utilities=dict(watts=22), effects=dict(comfort=2), colliders=False)
def kipas_isap_plafon():
    W, a = 'plastik_putih', 0.31
    R = lambda w, r: rounded_rect(w, w, r, 5)
    # bingkai cekung: z = 0 bidang plafon, badan ke bawah
    loft([(R(a, 0.03), 0.0), (R(a, 0.03), -0.010), (R(a - 0.012, 0.028), -0.020), (R(a - 0.050, 0.10), -0.026), (R(a - 0.075, 0.115), -0.018), (R(a - 0.080, 0.112), 0.0)], ZERO, W, caps=(False, False), smooth=45)
    cyl(0.122, 0.002, (0, 0, -0.003), 'karet_hitam', seg=28, bevel=0)
    for i in range(7):                   # bilah
        q = 2 * math.pi * i / 7
        vs, n = [], 5
        for k in range(n):
            r = 0.028 + 0.076 * k / (n - 1)
            for e, z in ((-0.36, -0.018), (0.36, -0.007)):
                an = q + e * (1.15 - 0.3 * k / (n - 1)) + 0.25 * k / (n - 1)
                vs.append((r * math.cos(an), r * math.sin(an), z))
        raw(vs, [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(n - 1)], 'plastik_hitam', 80)
    lathe([(0, -0.024), (0.022, -0.022), (0.030, -0.014), (0.030, -0.004)], ZERO, 'plastik_hitam', seg=18)
    for r in (0.045, 0.066, 0.087, 0.106):  # kisi pelindung
        tube([(r * math.cos(2 * math.pi * i / 28), r * math.sin(2 * math.pi * i / 28), -0.030 + 0.02 * r) for i in range(28)], 0.0022, W, seg=5, closed=True)
    for i in range(6):
        q = math.radians(60 * i + 15)
        tube([(0.024 * math.cos(q), 0.024 * math.sin(q), -0.030), (0.122 * math.cos(q), 0.122 * math.sin(q), -0.024)], 0.003, W, seg=6)
    lathe([(0, -0.035), (0.020, -0.034), (0.026, -0.029), (0.024, -0.026)], ZERO, W, seg=18)
    cyl(0.004, 0.003, (a / 2 - 0.030, -a / 2 + 0.030, -0.024), 'plastik_hijau', seg=8, bevel=0)
