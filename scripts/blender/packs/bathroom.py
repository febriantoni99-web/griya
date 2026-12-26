"""Pack bathroom: lima aset wajib. Helper bersama ada di bathroom_lib.py."""
from bathroom_lib import *


@asset('kloset_duduk', 'Kloset Duduk dengan Jet Washer', 'kloset', price=2350000, styles=['minimalis', 'scandinavian'], tags=['toilet', 'sanitasi'],
       preview=True, tri_budget=9000, utilities=dict(water=True, drain=True), effects=dict(kebersihan=6, kenyamanan=4, comfort=4, beauty=2),
       clearance=dict(front=0.55, left=0.15, right=0.15))
def kloset_duduk():
    P, K = 'keramik_putih', 'krom'
    # badan: satu loft dari alas, naik ke bibir, lalu masuk ke mangkuk
    out = [(0.232, -0.195, 0.335, 0.0), (0.240, -0.202, 0.336, 0.012), (0.226, -0.192, 0.336, 0.05), (0.216, -0.182, 0.336, 0.12), (0.232, -0.205, 0.336, 0.19),
           (0.285, -0.262, 0.337, 0.255), (0.335, -0.318, 0.338, 0.315), (0.360, -0.345, 0.339, 0.355), (0.364, -0.350, 0.340, 0.378), (0.360, -0.346, 0.339, 0.390), (0.348, -0.336, 0.334, 0.395)]
    ins = [(0.262, -0.292, 0.062, 0.395), (0.250, -0.284, 0.056, 0.390), (0.246, -0.280, 0.052, 0.36), (0.226, -0.262, 0.034, 0.30), (0.165, -0.215, -0.01, 0.235), (0.105, -0.170, -0.055, 0.185), (0.07, -0.145, -0.075, 0.165)]
    loft([(egg(w, a, b, pb=5.0, mid=0.42), z) for w, a, b, z in out] + [(egg(w, a, b, pb=2.2, mid=0.5), z) for w, a, b, z in ins], ZERO, P, smooth=60)
    disc(egg(0.172, -0.222, -0.004, pb=2.2, mid=0.5), 0.243)
    for s in (-1, 1):
        sphere(0.011, (s * 0.110, 0.12, 0.045), P, (1, 1, 1), seg=10)
    # dudukan + tutup
    ring = [(0.366, -0.354, 0.118, 0.398), (0.374, -0.358, 0.120, 0.404), (0.372, -0.357, 0.119, 0.413), (0.352, -0.346, 0.110, 0.419),
            (0.250, -0.288, 0.050, 0.417), (0.232, -0.278, 0.040, 0.410), (0.232, -0.278, 0.040, 0.398), (0.366, -0.354, 0.118, 0.398)]
    loft([(egg(w, a, b, pb=3.2, mid=0.5), z) for w, a, b, z in ring], ZERO, 'plastik_putih', caps=(False, False), smooth=50)
    hy, hz = 0.128, 0.424
    lid = [(0.350, -0.344, 0.118, 0.4215), (0.370, -0.357, 0.122, 0.4215), (0.376, -0.360, 0.123, 0.428), (0.372, -0.357, 0.122, 0.436), (0.345, -0.340, 0.112, 0.443), (0.26, -0.28, 0.07, 0.448), (0.12, -0.18, -0.02, 0.4495)]
    parts = [loft([(egg(w, a, b, pb=3.2, mid=0.5), z) for w, a, b, z in lid], ZERO, 'plastik_putih', smooth=50)]
    parts += [cyl(0.009, 0.05, (s * 0.075, hy, hz), 'plastik_putih', seg=12, axis='x', bevel=0.002) for s in (-1, 1)]
    moving('tutup', parts, (0, hy, hz), axis=(1, 0, 0), range=(0, -93))
    for s in (-1, 1):
        cyl(0.013, 0.022, (s * 0.075, hy + 0.004, 0.394), K, seg=14)
    # tangki
    c = (0, 0.264)
    loft([(rounded_rect(0.335, 0.138, 0.03, 5, c), 0.392), (rounded_rect(0.350, 0.150, 0.035, 5, c), 0.402), (rounded_rect(0.366, 0.158, 0.036, 5, c), 0.60), (rounded_rect(0.374, 0.160, 0.036, 5, c), 0.755)], ZERO, P)
    lr = [(0.372, 0.158, 0.036, 0.755), (0.392, 0.166, 0.040, 0.759), (0.394, 0.168, 0.041, 0.775), (0.386, 0.160, 0.038, 0.786), (0.360, 0.134, 0.030, 0.790)]
    loft([(rounded_rect(w, d, r, 5, c), z) for w, d, r, z in lr], ZERO, P, smooth=45)
    lathe([(0.029, 0), (0.029, 0.004), (0.026, 0.006), (0.024, 0.003), (0, 0.003)], (0, c[1], 0.789), K, seg=24)
    for s, f in ((-1, 1.0), (1, 0.72)):    # tombol siram ganda
        half = [(s * 0.0012, -0.0215)] + [(s * (0.0012 + 0.0205 * math.sin(math.radians(a))), -0.0215 * math.cos(math.radians(a))) for a in range(20, 180, 20)] + [(s * 0.0012, 0.0215)]
        prism(half if s > 0 else half[::-1], 0.005 * f + 0.001, (0, c[1], 0.791), K, plane='xy', bevel=0.001)
    # pasokan air tangki (kiri) dan jet washer (kanan)
    stop_valve((-0.205, 0.345, 0.20))
    hose([(-0.205, 0.30, 0.215), (-0.212, 0.298, 0.27), (-0.19, 0.285, 0.33), (-0.135, 0.268, 0.36), (-0.12, 0.264, 0.395)], 0.005)
    stop_valve((0.235, 0.345, 0.22))
    tube([(0.180, 0.25, 0.60), (0.225, 0.25, 0.60)], 0.007, K, seg=8)
    cyl(0.021, 0.024, (0.238, 0.245, 0.588), K, seg=16)
    sprayer((0.238, 0.245, 0.545), (0, 0, 20))
    hose([(0.238, 0.245, 0.535), (0.245, 0.235, 0.44), (0.262, 0.215, 0.25), (0.262, 0.225, 0.11), (0.245, 0.265, 0.09), (0.235, 0.297, 0.14), (0.235, 0.30, 0.205)], 0.006, n=5)
    collider((0.40, 0.70, 0.79), (0, -0.005, 0))
    interact('pakai', 'toilet', (0, -0.09, 0.42), 0, 'sit', approach=(0, -0.72))
    snap('belakang', 'wall-back', (0, 0.345, 0))
    snap('buang', 'drain', (0, 0.10, 0), (0, 0, -1))
    snap('air', 'water', (-0.205, 0.345, 0.20))


@asset('wastafel_dinding', 'Wastafel Dinding Keramik', 'wastafel', placement='wall', price=980000, styles=['minimalis', 'scandinavian'],
       tags=['cuci tangan', 'sanitasi', 'pasang:0.42'], tri_budget=6000, utilities=dict(water=True, drain=True), effects=dict(kebersihan=10, comfort=2, beauty=3),
       clearance=dict(front=0.55))
def wastafel_dinding():
    P, K = 'keramik_putih', 'krom'
    out = [(0.20, 0.20, 0.06, 0.215), (0.30, 0.27, 0.08, 0.235), (0.42, 0.36, 0.09, 0.285), (0.495, 0.415, 0.085, 0.335), (0.520, 0.440, 0.075, 0.365), (0.524, 0.444, 0.072, 0.392), (0.518, 0.438, 0.070, 0.400), (0.508, 0.430, 0.066, 0.402)]
    ins = [(0.434, 0.290, 0.105, 0.125, 0.402), (0.422, 0.280, 0.102, 0.130, 0.397), (0.410, 0.270, 0.100, 0.135, 0.37), (0.370, 0.240, 0.095, 0.150, 0.315), (0.270, 0.180, 0.080, 0.180, 0.272), (0.10, 0.09, 0.044, 0.225, 0.262)]
    loft([(rback(w, d, r), z) for w, d, r, z in out] + [(rback(w, d, r, o), z) for w, d, r, o, z in ins], ZERO, P, smooth=60)
    dy = -0.27
    lathe([(0.030, 0), (0.030, 0.003), (0.021, 0.004), (0.019, 0.001), (0, 0.001)], (0, dy, 0.262), K, seg=20)
    lathe([(0.016, 0.004), (0.017, 0.008), (0.012, 0.011), (0, 0.012)], (0, dy, 0.261), K, seg=16)
    lathe([(0.011, 0), (0.011, 0.003), (0.007, 0.004), (0.006, -0.001), (0, -0.001)], (0, -0.1395, 0.362), K, seg=14, rot=(98, 0, 0))
    basin_tap((0, -0.062, 0.401), 0.15, 0.125)
    # sifon botol + pasokan
    cyl(0.017, 0.155, (0, dy, 0.10), K, seg=16)
    cyl(0.027, 0.022, (0, dy, 0.222), K, seg=20)
    lathe([(0, 0), (0.024, 0), (0.033, 0.007), (0.034, 0.03), (0.036, 0.032), (0.036, 0.042), (0.034, 0.044), (0.034, 0.098), (0.028, 0.110), (0.018, 0.112)], (0, dy, 0), K, seg=22)
    tube([(0, dy + 0.02, 0.085), (0, -0.004, 0.085)], 0.014, K, seg=12)
    cyl(0.019, 0.016, (0, dy + 0.044, 0.085), K, seg=16, axis='y')
    flange((0, 0, 0.085), 0.034)
    for s in (-1, 1):
        cyl(0.012, 0.006, (s * 0.10, -0.10, 0.232), K, seg=10)
    stop_valve((0.12, 0, 0.10))
    hose([(0.12, -0.045, 0.115), (0.118, -0.047, 0.165), (0.075, -0.052, 0.20), (0.03, -0.060, 0.235), (0.012, -0.066, 0.29)], 0.005)
    bottle((0.185, -0.062, 0.401), 0.15, 0.024, 'plastik_hijau', pump=True)
    collider((0.52, 0.44, 0.40), (0, -0.22, 0))  # badan mulai dari bidang dinding
    interact_wall('cuci', ['wash_hands'], -0.68, 0.42)
    snap('air', 'water', (0.12, 0, 0.10))
    snap('buang', 'drain', (0, 0, 0.085))
    surface(-0.24, -0.115, -0.06, -0.01, 0.402)


@asset('shower_set', 'Set Shower Tiang Krom', 'shower', placement='wall', price=1450000, styles=['minimalis', 'industrial'], tags=['mandi', 'pasang:0.65'],
       tri_budget=9000, utilities=dict(water=True, drain=True), effects=dict(kebersihan=70, kenyamanan=8, comfort=5, beauty=4), clearance=dict(front=0.8))
def shower_set():
    K, yp = 'krom', -0.058
    # keran campur mendatar
    zm = 0.40
    cyl(0.021, 0.21, (0, yp, zm), K, seg=22, axis='x', bevel=0.004)
    for s in (-1, 1):
        flange((s * 0.075, 0, zm), 0.031)
        cyl(0.013, 0.05, (s * 0.075, -0.028, zm), K, seg=14, axis='y')
        cyl(0.024, 0.042, (s * 0.129, yp, zm), K, seg=10, axis='x', bevel=0.005)
        tube([(s * 0.135, yp - 0.018, zm), (s * 0.135, yp - 0.052, zm + 0.004)], 0.005, K, seg=8)
        cyl(0.0245, 0.004, (s * 0.1035, yp, zm), 'plastik_merah' if s < 0 else 'plastik_biru', seg=16, axis='x', bevel=0)
    tube([(0, yp, zm - 0.015), (0, yp, zm - 0.045)], 0.010, K, seg=10)
    # tiang, lengan, kepala hujan
    ztop, yh = 1.40, -0.40
    path = [(0, yp, zm + 0.018), (0, yp, ztop - 0.07)] + [(0, yp - 0.07 + 0.07 * math.cos(math.radians(a)), ztop - 0.07 + 0.07 * math.sin(math.radians(a))) for a in (22, 45, 68, 90)]
    path += [(0, yh + 0.035, ztop + 0.004), (0, yh + 0.010, ztop - 0.004), (0, yh, ztop - 0.026)]
    tube(path, 0.0105, K, seg=12)
    sphere(0.017, (0, yh, ztop - 0.035), K, seg=14)
    lathe([(0.105, 0), (0.112, 0.003), (0.112, 0.008), (0.100, 0.012), (0.030, 0.020), (0.016, 0.034), (0, 0.034)], (0, yh, ztop - 0.082), K, seg=32)
    lathe([(0, -0.001), (0.100, -0.001), (0.104, 0.002)], (0, yh, ztop - 0.082), 'plastik_putih', seg=32)
    for rr, n in ((0.022, 6), (0.050, 12), (0.080, 18)):
        for i in range(n):
            a = 2 * math.pi * i / n
            cyl(0.0032, 0.004, (rr * math.cos(a), yh + rr * math.sin(a), ztop - 0.086), 'karet_hitam', seg=6, bevel=0)
    for z in (0.98, 1.24):
        flange((0, 0, z), 0.022)
        cyl(0.008, 0.05, (0, -0.030, z), K, seg=10, axis='y')
        cyl(0.017, 0.022, (0, yp, z - 0.011), K, seg=14)
    # gagang shower pada penjepit geser + selang
    zs = 0.80
    cyl(0.019, 0.046, (0, yp, zs - 0.023), K, seg=16, bevel=0.003)
    cyl(0.012, 0.028, (0.026, yp, zs), K, seg=12, axis='x', bevel=0.003)
    cyl(0.016, 0.026, (0, yp - 0.034, zs - 0.014), K, seg=14, rot=(-14, 0, 0))
    sprayer((0, yp - 0.024, zs - 0.045), (14, 0, 0), kind='mandi')
    hose([(0, yp - 0.022, zs - 0.055), (0.012, yp - 0.016, zs - 0.13), (0.075, yp - 0.030, 0.42), (0.105, yp - 0.040, 0.16), (0.075, yp - 0.030, 0.025), (0.030, yp - 0.012, 0.07), (0.003, yp, 0.22), (0, yp, zm - 0.045)], 0.0065, n=5)
    # rak kawat: botol dan sabun
    xr, zr, w, d = 0.275, 0.56, 0.25, 0.12
    ring = rounded_rect(w, d, 0.02, 3, (xr, -0.012 - d / 2))
    for z in (zr, zr + 0.05):
        tube([(x, y, z) for x, y in ring], 0.0035, 'stainless', seg=6, closed=True)
    for i in range(7):
        x = xr - w / 2 + w * (i + 0.5) / 7
        tube([(x, -0.012, zr), (x, -0.012 - d, zr)], 0.0022, 'stainless', seg=5)
    for x in (xr - w / 2 + 0.03, xr + w / 2 - 0.03, xr):
        tube([(x, -0.012 - d, zr), (x, -0.012 - d, zr + 0.05)], 0.0025, 'stainless', seg=5)
    for s in (-1, 1):
        flange((xr + s * 0.08, 0, zr + 0.05), 0.013, 'stainless', 0.010)
    bottle((xr - 0.080, -0.072, zr + 0.002), 0.19, 0.027, 'plastik_biru')
    bottle((xr - 0.018, -0.070, zr + 0.002), 0.165, 0.025, 'plastik_hijau', cap='plastik_hitam')
    soap((xr + 0.068, -0.072, zr + 0.002), 'bunga_kuning')
    # gayung tergantung pada kait
    hx, hz = -0.245, 0.80
    flange((hx, 0, hz), 0.016)
    tube(smooth_path([(hx, -0.004, hz), (hx, -0.060, hz - 0.012), (hx, -0.100, hz - 0.012), (hx, -0.114, hz + 0.010)], 3), 0.004, K, seg=8)
    g1 = gayung(ZERO, ZERO, 'plastik_merah')
    g1.matrix_world = Matrix.Translation((hx, -0.004, hz - 0.203)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Rotation(math.pi / 2, 4, 'Z')
    collider((0.30, 0.12, 1.0), (0, -0.06, 0.0))
    collider((0.26, 0.14, 0.22), (xr, -0.07, zr))
    interact_wall('mandi', ['shower'], -0.42, 0.65, facing=0)
    snap('air', 'water', (0, 0, zm))
    snap('buang', 'drain', (0, -0.40, -0.65), (0, 0, -1))


@asset('bak_mandi', 'Bak Mandi Keramik & Gayung', 'bak_mandi', price=1600000, styles=['kampung', 'tropis'], tags=['mandi', 'gayung', 'air'],
       tri_budget=8000, utilities=dict(water=True, drain=True), effects=dict(kebersihan=60, kenyamanan=4, comfort=2, beauty=3), clearance=dict(front=0.8))
def bak_mandi():
    P, M = 'keramik_putih', 'ubin_mosaik_biru'
    w, d, h, t = 0.90, 0.70, 0.72, 0.085
    rect = lambda i, r=0.006: rounded_rect(w - 2 * i, d - 2 * i, r, 1)
    loft([(rect(0.004), 0.0), (rect(0.004), h - 0.03)], ZERO, M, caps=(False, False), smooth=30)
    inner = lambda i: rounded_rect(w - 2 * (t + i), d - 2 * (t + i), 0.03, 3)
    loft([(inner(0), h - 0.012), (inner(0), 0.13), (inner(0.03), 0.10)], ZERO, P, caps=(False, True), smooth=50)
    # plin dan nosing dari ubin satuan
    for z, sz, dep, off in ((0.0, 0.085, 0.012, 0.0), (h - 0.034, 0.034, t + 0.012, t / 2 - 0.006)):
        x, y, trim = w / 2 - off, d / 2 - off, dep / 2
        for s in (-1, 1):
            tile_strip((-x - trim, s * y), (x + trim, s * y), 6, sz, z, dep, P)
            tile_strip((s * x, -y + trim), (s * x, y - trim), 4, sz, z, dep, P)
    # air: riak halus
    nx, ny, wx, wy = 14, 10, w - 2 * t, d - 2 * t
    vs = [(-wx / 2 + wx * i / nx, -wy / 2 + wy * j / ny, 0.0) for j in range(ny + 1) for i in range(nx + 1)]
    ring = lambda x, y: 0.0035 * math.sin(42 * math.hypot(x - 0.17, y - 0.10)) * math.exp(-4 * math.hypot(x - 0.17, y - 0.10))
    raw([(x, y, 0.60 + ring(x, y)) for x, y, _ in vs], [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)], 'air', 80, name='air')
    # keran pada pipa tegak di sudut belakang
    px, py = 0.17, d / 2 - 0.03
    cyl(0.013, 0.33, (px, py, h - 0.002), 'stainless', seg=14)
    lathe([(0.026, 0), (0.026, 0.004), (0.016, 0.012), (0, 0.012)], (px, py, h), 'krom', seg=18)
    sphere(0.017, (px, py, h + 0.328), 'stainless', seg=12)
    wall_tap((px, py - 0.008, h + 0.25), reach=0.13)
    # lubang kuras dengan sumbat di kaki bak
    cyl(0.024, 0.03, (-0.28, -d / 2 - 0.006, 0.13), 'plastik_putih', seg=16, axis='y', bevel=0.003)
    cyl(0.017, 0.022, (-0.28, -d / 2 - 0.024, 0.13), 'karet_hitam', seg=14, axis='y', bevel=0.004)
    # gayung bertengger di bibir, sabun, sikat
    gayung((-0.13, -d / 2 + t / 2 + 0.004, h), (0, 0, 172), 'plastik_merah', water=True)
    lathe([(0, 0), (0.045, 0), (0.055, 0.012), (0.052, 0.014), (0.042, 0.005), (0, 0.004)], (0.33, d / 2 - t / 2, h), 'plastik_putih', seg=18)
    soap((0.33, d / 2 - t / 2, h + 0.005), 'bunga_kuning')
    collider((w, d, h))
    interact('mandi', ['shower', 'bathe', 'wash_hands'], (0, -0.66, 0), 180, 'stand', approach=(0, -0.72))
    snap('belakang', 'wall-back', (0, d / 2, 0))
    snap('air', 'water', (px, py, h))
    snap('buang', 'drain', (-0.28, -d / 2, 0), (0, 0, -1))


@asset('cermin_dinding', 'Cermin Dinding Bingkai Jati', 'cermin', placement='wall', price=650000, styles=['tropis', 'klasik'], tags=['rias', 'jati', 'pasang:1.0'],
       tri_budget=5000, effects=dict(comfort=1, beauty=6), clearance=dict(front=0.5))
def cermin_dinding():
    J, w, h = 'kayu_jati', 0.62, 0.92
    o = arched(w, h, 0.15)
    framed_outline(o, [(0.0, 0.0), (0.0, 0.016), (0.003, 0.021), (0.010, 0.022), (0.014, 0.027), (0.022, 0.030), (0.040, 0.030), (0.047, 0.026), (0.050, 0.020), (0.056, 0.020), (0.060, 0.012)], J)
    loft([(o(0.001), 0.001), (o(0.001), 0.004)], ZERO, 'kayu_walnut', rot=(90, 0, 0))
    # kaca bertepi serong: bidang rata + pinggul
    loft([(o(0.055), 0.0125), (o(0.074), 0.0155)], ZERO, 'cermin', caps=(False, True), rot=(90, 0, 0), smooth=5)
    # mahkota ukir dan sudut
    kawung(0.092, 0.092, 1, 1, (0, -0.0325, h - 0.036), J, t=0.008)
    lathe([(0.072, 0), (0.072, 0.028), (0.069, 0.033), (0.065, 0.033), (0.063, 0.029), (0, 0.029)], (0, -0.004, h + 0.010), J, seg=28, rot=(90, 0, 0))
    for s in (-1, 1):
        lathe([(0.017, 0), (0.017, 0.003), (0.009, 0.008), (0, 0.009)], (s * (w / 2 - 0.031), -0.029, 0.031), 'kuningan', seg=16, rot=(90, 0, 0))
    # ambalan kecil
    box((w + 0.03, 0.115, 0.018), (0, -0.0575, -0.004), J, bevel=0.005, seg=3)
    for s in (-1, 1):
        prism([(-0.002, -0.075), (-0.012, -0.075), (-0.03, -0.05), (-0.085, -0.018), (-0.095, -0.003), (-0.002, -0.003)], 0.018, (s * 0.20, 0, 0), J, plane='yz', bevel=0.002)
    shift([o for o in bpy.context.scene.objects], (0, 0, 0.075))    # origin = titik terbawah siku ambalan
    collider((w + 0.03, 0.115, h + 0.1), (0, -0.0575, 0))
    interact_wall('bercermin', ['mirror'], -0.70, 1.0)
    surface(-w / 2, -0.11, w / 2, -0.035, 0.089)
