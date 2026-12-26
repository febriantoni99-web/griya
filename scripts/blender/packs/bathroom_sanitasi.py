"""Pack bathroom: kloset, bak, bathtub, wastafel (katalog penuh)."""
from bathroom_lib import *

WD = dict(water=True, drain=True)


@asset('kloset_jongkok', 'Kloset Jongkok Undakan Ubin', 'kloset', price=650000, styles=['kampung', 'tropis'], tags=['toilet', 'sanitasi'],
       tri_budget=6000, utilities=WD, effects=dict(kebersihan=5, comfort=1, beauty=1), clearance=dict(front=0.6))
def kloset_jongkok():
    P, h = 'keramik_putih', 0.19
    w, d = 0.80, 0.84
    egg28 = lambda ww, a, b, pb=2.6: egg(ww, a, b, n=28, pf=2.3, pb=pb, mid=0.5)
    R = lambda i, z: (rounded_rect(w - 2 * i, d - 2 * i, 0.012, 6), z)
    loft([R(0, 0), R(0, h - 0.004), R(0.004, h), (egg28(0.44, -0.33, 0.30, 3.2), h)], ZERO, 'ubin_abu_60', caps=(False, False), smooth=30)
    for s in (-1, 1):                    # nosing ubin di tepi undakan
        tile_strip((-w / 2, s * (d / 2 - 0.022)), (w / 2, s * (d / 2 - 0.022)), 4, 0.012, h - 0.004, 0.046, 'ubin_putih_60', bevel=0.003)
        tile_strip((s * (w / 2 - 0.022), -d / 2 + 0.046), (s * (w / 2 - 0.022), d / 2 - 0.046), 4, 0.012, h - 0.004, 0.046, 'ubin_putih_60', bevel=0.003)
    out = [(0.452, -0.336, 0.306, h - 0.01), (0.456, -0.338, 0.308, h + 0.012), (0.446, -0.332, 0.302, h + 0.022)]
    ins = [(0.200, -0.262, 0.205, h + 0.018), (0.176, -0.250, 0.190, h + 0.004), (0.160, -0.235, 0.170, h - 0.06), (0.125, -0.205, 0.10, h - 0.11), (0.085, -0.185, -0.02, h - 0.15), (0.05, -0.165, -0.08, h - 0.165)]
    loft([(egg28(a, b, c, 3.2), z) for a, b, c, z in out] + [(egg28(a, b, c), z) for a, b, c, z in ins], ZERO, P, caps=(False, True), smooth=60)
    disc(egg28(0.098, -0.190, 0.02), h - 0.135)
    for s in (-1, 1):                    # pijakan bergerigi
        box((0.098, 0.285, 0.016), (s * 0.155, -0.02, h + 0.014), P, bevel=0.007, seg=2)
        for i in range(9):
            box((0.082, 0.010, 0.007), (s * 0.155, -0.02 - 0.12 + 0.03 * i, h + 0.028), P, bevel=0.003, seg=1)
    # pipa bilas dengan katup tekan di belakang
    tube([(0, 0.215, h + 0.012), (0, 0.33, h + 0.03), (0, 0.36, h + 0.06), (0, 0.36, h + 0.44)], 0.015, 'krom', seg=12)
    lathe([(0.026, 0), (0.026, 0.004), (0.018, 0.010)], (0, 0.36, h), 'krom', seg=16)
    lathe([(0.016, 0), (0.026, 0.01), (0.028, 0.05), (0.022, 0.062), (0.022, 0.074), (0.015, 0.080), (0, 0.082)], (0, 0.36, h + 0.42), 'krom', seg=18)
    tube([(0, 0.335, h + 0.455), (0, 0.27, h + 0.462)], 0.007, 'krom', seg=8, radii=[0.006, 0.009])
    tube([(0, 0.36, h + 0.45), (0, d / 2, h + 0.45)], 0.012, 'krom', seg=10)
    collider((w, d, h + 0.02))
    interact('jongkok', 'toilet', (0, -0.02, h + 0.034), 0, 'squat', approach=(0, -0.72))
    snap('belakang', 'wall-back', (0, d / 2, 0))
    snap('buang', 'drain', (0, 0, 0), (0, 0, -1))


@asset('kloset_gantung', 'Kloset Gantung Tangki Tanam', 'kloset', placement='wall', price=4650000, styles=['minimalis'], tags=['toilet', 'sanitasi', 'pasang:0.16'],
       tri_budget=7000, utilities=WD, effects=dict(kebersihan=7, kenyamanan=5, comfort=6, beauty=5), clearance=dict(front=0.55, left=0.15, right=0.15))
def kloset_gantung():
    P = 'keramik_putih'
    e = lambda w, a, b, pb=6.0: egg(w, a, b, pf=2.6, pb=pb, mid=0.45)
    out = [(0.22, -0.26, 0.0, 0.0), (0.27, -0.33, 0.0, 0.012), (0.315, -0.42, 0.0, 0.07), (0.345, -0.49, 0.0, 0.15), (0.360, -0.525, 0.0, 0.215), (0.360, -0.528, 0.0, 0.235), (0.352, -0.522, -0.004, 0.243)]
    ins = [(0.250, -0.468, -0.115, 0.243), (0.240, -0.460, -0.120, 0.236), (0.232, -0.448, -0.128, 0.19), (0.18, -0.40, -0.17, 0.11), (0.10, -0.33, -0.22, 0.05), (0.07, -0.31, -0.24, 0.035)]
    shell([(e(w, a, b), z) for w, a, b, z in out], [(e(w, a, b, 2.6), z) for w, a, b, z in ins], P)
    disc(e(0.172, -0.392, -0.178, 2.6), 0.10)
    ring = [(0.358, -0.528, -0.075, 0.246), (0.364, -0.532, -0.072, 0.252), (0.362, -0.530, -0.074, 0.260), (0.246, -0.462, -0.120, 0.260), (0.232, -0.452, -0.128, 0.246), (0.358, -0.528, -0.075, 0.246)]
    loft([(e(w, a, b, 4), z) for w, a, b, z in ring], ZERO, 'plastik_putih', caps=(False, False))
    lid = [(0.36, -0.530, -0.074, 0.263), (0.366, -0.533, -0.072, 0.268), (0.362, -0.530, -0.074, 0.276), (0.33, -0.50, -0.09, 0.280), (0.12, -0.36, -0.20, 0.282)]
    parts = [loft([(e(w, a, b, 4), z) for w, a, b, z in lid], ZERO, 'plastik_putih'), cyl(0.010, 0.20, (0, -0.066, 0.262), 'plastik_putih', seg=12, axis='x')]
    moving('tutup', parts, (0, -0.066, 0.262), axis=(1, 0, 0), range=(0, -95))
    for s in (-1, 1):
        cyl(0.012, 0.010, (s * 0.075, -0.045, 0.241), 'krom', seg=14)
        cyl(0.011, 0.005, (s * 0.151, -0.10, 0.10), 'krom', seg=10, axis='x', bevel=0.001)
    # pelat siram
    box((0.246, 0.012, 0.164), (0, -0.006, 0.80), 'stainless', bevel=0.004, seg=3)
    for s, w in ((-1, 0.128), (1, 0.074)):
        box((w, 0.007, 0.126), (-0.041 if s < 0 else 0.069, -0.0135, 0.819), 'krom', bevel=0.003)
    collider((0.37, 0.53, 0.28), (0, -0.265, 0))
    interact('pakai', 'toilet', (0, -0.27, 0.27), 0, 'sit', approach=(0, -0.90))
    snap('buang', 'drain', (0, 0, 0.08))
    snap('air', 'water', (0, 0, 0.88))


@asset('bathtub_berdiri', 'Bathtub Berdiri Oval', 'bathtub', price=11500000, styles=['minimalis', 'klasik'], tags=['mandi', 'berendam'], preview=True,
       tri_budget=9000, utilities=WD, effects=dict(kebersihan=75, kenyamanan=35, comfort=9, beauty=9), clearance=dict(front=0.6))
def bathtub_berdiri():
    P, L, W = 'keramik_putih', 1.62, 0.74
    o = lambda l, w, p=2.5: oval(l, w, 40, p)
    out = [(1.26, 0.50, 0.0), (1.30, 0.535, 0.012), (1.34, 0.57, 0.08), (1.42, 0.625, 0.24), (1.52, 0.69, 0.42), (1.60, 0.735, 0.545), (1.63, 0.755, 0.570), (1.636, 0.760, 0.582), (1.62, 0.748, 0.592)]
    ins = [(1.575, 0.705, 0.590), (1.555, 0.688, 0.578), (1.50, 0.645, 0.48), (1.40, 0.57, 0.28), (1.26, 0.47, 0.15), (1.08, 0.36, 0.115), (0.5, 0.16, 0.112)]
    ob = shell([(o(a, b), z) for a, b, z in out], [(o(a, b), z) for a, b, z in ins], P)
    # ujung sandaran sedikit lebih tinggi
    warp(ob, lambda x, y, z: (x, y, z + 0.075 * max(0, z / 0.59) ** 3 * (abs(x) / 0.82) ** 3))
    disc(o(1.462, 0.615), 0.435)
    lathe([(0.026, 0), (0.026, 0.004), (0, 0.006)], (0.0, 0.300, 0.52), 'krom', seg=18, rot=(76, 0, 0))
    # keran lantai
    x, y = 0.36, 0.47
    lathe([(0.055, 0), (0.055, 0.006), (0.020, 0.014), (0.016, 0.03)], (x, y, 0), 'krom', seg=22)
    tube([(x, y, 0.02), (x, y, 0.93)] + [(x, y - 0.07 + 0.07 * math.cos(math.radians(a)), 0.93 + 0.07 * math.sin(math.radians(a))) for a in (30, 60, 90)] + [(x, y - 0.20, 1.0), (x, y - 0.235, 0.985), (x, y - 0.245, 0.95)], 0.015, 'krom', seg=12)
    cyl(0.022, 0.10, (x, y, 0.72), 'krom', seg=16, axis='x', bevel=0.004)
    tube([(x + 0.05, y, 0.72), (x + 0.075, y, 0.725), (x + 0.085, y, 0.80)], 0.006, 'krom', seg=8)
    cyl(0.010, 0.05, (x - 0.065, y, 0.735), 'krom', seg=10, axis='x')
    sprayer((x - 0.085, y, 0.70), (0, 0, 0), kind='mandi')
    hose([(x - 0.085, y, 0.69), (x - 0.10, y - 0.005, 0.50), (x - 0.10, y + 0.01, 0.24), (x - 0.05, y + 0.015, 0.16), (x - 0.015, y + 0.01, 0.30), (x, y, 0.62)], 0.006, n=5)
    # papan melintang: sabun, lilin, handuk kecil
    bx = -0.02
    for k in range(4):
        box((0.030, 0.80, 0.014), (bx - 0.054 + 0.036 * k, 0, 0.594), 'bambu', bevel=0.004)
    for s in (-1, 1):
        box((0.14, 0.022, 0.012), (bx, s * 0.30, 0.583), 'bambu', bevel=0.003)
    soap((bx, -0.16, 0.608), 'bunga_kuning')
    lathe([(0.030, 0), (0.033, 0.004), (0.033, 0.055), (0.029, 0.055), (0.029, 0.045), (0, 0.043)], (bx, 0.02, 0.608), 'teraso', seg=18)
    cyl(0.0015, 0.014, (bx, 0.02, 0.650), 'karet_hitam', seg=5, bevel=0)
    rolled((bx, 0.17, 0.608), 0.032, 0.11, 'kain_krem')
    collider((L, W, 0.62))
    collider((0.16, 0.12, 1.0), (x, y - 0.02, 0))
    interact('berendam', ['bathe', 'relax'], (-0.42, 0, 0.42), 90, 'sit', approach=(-0.35, -0.72))
    snap('buang', 'drain', (0, 0, 0), (0, 0, -1))
    snap('air', 'water', (x, y, 0))


@asset('bak_teraso', 'Bak Teraso Bundar & Gayung Batok', 'bak_mandi', price=1950000, styles=['kampung', 'tropis', 'industrial'], tags=['mandi', 'gayung', 'air'],
       tri_budget=7000, utilities=WD, effects=dict(kebersihan=58, kenyamanan=5, comfort=3, beauty=5), clearance=dict(front=0.8))
def bak_teraso():
    T, n = 'teraso', 40
    o = lambda w, d, p=2.6: oval(w, d, n, p)
    out = [(0.78, 0.70, 0.0), (0.80, 0.72, 0.01), (0.80, 0.72, 0.07), (0.775, 0.695, 0.085), (0.80, 0.72, 0.25), (0.845, 0.765, 0.52), (0.865, 0.785, 0.62), (0.90, 0.82, 0.645), (0.91, 0.83, 0.67), (0.90, 0.82, 0.692), (0.88, 0.80, 0.70)]
    ins = [(0.75, 0.67, 0.70), (0.725, 0.645, 0.690), (0.715, 0.635, 0.66), (0.70, 0.62, 0.40), (0.66, 0.58, 0.16), (0.60, 0.52, 0.11)]
    shell([(o(a, b), z) for a, b, z in out], [(o(a, b), z) for a, b, z in ins], T)
    disc(o(0.712, 0.632), 0.585)
    for z in (0.22, 0.40):               # nat kuningan khas teraso
        w = 0.795 + 0.045 * (z - 0.22) / 0.27
        tube([(x, y, z) for x, y in o(w + 0.002, w - 0.078)], 0.004, 'kuningan', seg=5, closed=True)
    # papan penutup separuh
    for k in range(3):
        box((0.118, (0.80, 0.72, 0.60)[k], 0.020), (0.13 + 0.122 * k, 0, 0.701), 'kayu_jati', bevel=0.004, grain=1)
    for s in (-1, 1):
        box((0.36, 0.045, 0.018), (0.252, s * 0.20, 0.720), 'kayu_jati', bevel=0.003)
    # pancuran bambu pada tiang
    px, py = -0.18, 0.40
    cyl(0.030, 1.02, (px, py, 0), 'bambu', seg=14, bevel=0.003)
    for z in (0.25, 0.55, 0.86):
        lathe([(0.030, -0.006), (0.0335, 0), (0.030, 0.006)], (px, py, z), 'bambu', seg=14)
    sp = tube([(px, py + 0.03, 0.975), (px, py - 0.12, 0.955), (px, py - 0.27, 0.93)], 0.021, 'bambu', seg=12)
    cyl(0.016, 0.004, (px, py - 0.271, 0.918), 'kayu_walnut', seg=12, axis='y', bevel=0, rot=(10, 0, 0))
    tube([(px, py - 0.268, 0.925), (px, py - 0.285, 0.86), (px, py - 0.288, 0.585)], 0.006, 'air', seg=6)
    for dz in (0.0, 0.012, 0.024):
        tube([(px + 0.033 * math.cos(a), py + 0.033 * math.sin(a), 0.925 + dz) for a in [2 * math.pi * i / 12 for i in range(12)]], 0.005, 'rotan', seg=5, closed=True)
    dipper_shell((-0.10, -0.355, 0.70), (0, 0, 165))
    collider((0.90, 0.82, 0.72))
    interact('mandi', ['shower', 'bathe', 'wash_hands'], (-0.10, -0.70, 0), 180, 'stand', approach=(-0.10, -0.76))
    snap('air', 'water', (px, py, 0))
    snap('buang', 'drain', (0, 0, 0), (0, 0, -1))


@asset('gentong_air', 'Gentong Tanah Liat & Batok', 'bak_mandi', price=385000, styles=['kampung', 'tropis'], tags=['air', 'wudu', 'gayung'],
       tri_budget=6000, utilities=dict(water=True), effects=dict(kebersihan=18, comfort=1, beauty=5), clearance=dict(front=0.5))
def gentong_air():
    G = 'cat_terakota'
    # tatakan kayu bulat berkaki
    lathe([(0.24, 0.115), (0.255, 0.12), (0.255, 0.140), (0.24, 0.146), (0, 0.146)], ZERO, 'kayu_jati', seg=28)
    for i in range(4):
        a = math.radians(45 + 90 * i)
        tapered_leg((0.19 * math.cos(a), 0.19 * math.sin(a), 0), 0.122, 0.024, 0.017, (0.02 * math.cos(a), 0.02 * math.sin(a)), tip=None)
    prof = [(0, 0), (0.135, 0), (0.150, 0.010), (0.205, 0.10), (0.248, 0.21), (0.262, 0.30), (0.250, 0.39), (0.212, 0.465), (0.185, 0.492), (0.182, 0.510), (0.205, 0.528), (0.214, 0.540), (0.208, 0.552),
            (0.190, 0.548), (0.170, 0.522), (0.172, 0.495), (0.200, 0.455), (0.235, 0.38), (0.245, 0.30), (0.20, 0.13), (0, 0.10)]
    warp(lathe(prof, (0, 0, 0.146), G, seg=36, smooth=60), lambda x, y, z: (x * (1 + 0.012 * noise.noise(Vector((x * 5, y * 5, z * 5)))), y * (1 + 0.012 * noise.noise(Vector((x * 5, y * 5, z * 5 + 3)))), z))
    disc([(0.194 * math.cos(2 * math.pi * i / 24), 0.194 * math.sin(2 * math.pi * i / 24)) for i in range(24)], 0.605)
    # sabuk ukir: pita dan titik cap
    for z, r in ((0.485, 0.2585), (0.525, 0.2505)):
        lathe([(r - 0.004, -0.006), (r + 0.005, 0), (r - 0.004, 0.006)], (0, 0, z), G, seg=36)
    for i in range(18):
        a = 2 * math.pi * i / 18
        sphere(0.013, (0.254 * math.cos(a), 0.254 * math.sin(a), 0.505), G, (1, 1, 0.9), seg=8)
    # pancuran wudu kecil dengan sumbat
    cyl(0.020, 0.05, (0, -0.225, 0.262), G, seg=12, axis='y', rot=(-14, 0, 0))
    cyl(0.013, 0.035, (0, -0.255, 0.258), 'kayu_walnut', seg=10, axis='y', rot=(-14, 0, 0))
    # tutup kayu setengah terbuka dan gayung batok
    lid = [cyl(0.205, 0.018, ZERO, 'kayu_jati', seg=30, bevel=0.004), box((0.30, 0.035, 0.016), (0, 0, 0.017), 'kayu_jati', bevel=0.003), box((0.035, 0.11, 0.03), (0, 0, 0.030), 'kayu_walnut', bevel=0.008)]
    lid = join(lid)
    lid.location, lid.rotation_euler = (-0.085, 0.045, 0.6985), (0, 0, math.radians(35))
    dipper_shell((0.105, -0.075, 0.664), (0, -16, -38))
    collider((0.52, 0.52, 0.70))
    interact('basuh', ['wash_hands', 'shower'], (0, -0.55, 0), 180, 'stand', approach=(0, -0.56))


def cabinet_box(w, d, z0, z1, m, t=0.018, back=True):
    """Badan kabinet terbuka di depan (y = -d/2 .. d/2)."""
    for s in (-1, 1):
        box((t, d, z1 - z0), (s * (w / 2 - t / 2), 0, z0), m, bevel=0.002)
    box((w - 2 * t, d - 0.002, t), (0, 0, z0), m, bevel=0.001, seg=1)
    if back:
        box((w - 2 * t, 0.008, z1 - z0), (0, d / 2 - 0.005, z0), m, bevel=0)


@asset('wastafel_kabinet', 'Wastafel Kabinet Oak 80', 'wastafel', price=3250000, styles=['minimalis', 'scandinavian'], tags=['cuci tangan', 'simpan', 'sanitasi'],
       tri_budget=9000, utilities=WD, effects=dict(kebersihan=12, comfort=4, beauty=6), clearance=dict(front=0.6))
def wastafel_kabinet():
    O, w, d = 'kayu_oak', 0.80, 0.46
    for s in (-1, 1):
        for y in (-0.17, 0.17):
            tapered_leg((s * 0.34, y, 0), 0.165, 0.019, 0.013, tip='kuningan', material=O)
    cabinet_box(w, d, 0.16, 0.78, O)
    box((w - 0.036, 0.03, 0.05), (0, -d / 2 + 0.03, 0.73), O, bevel=0.002)
    # meja keramik dengan cekungan
    R = lambda i, z, r=0.014: (rounded_rect(w + 0.02 - 2 * i, d + 0.03 - 2 * i, r, 6, (0, -0.005)), z)
    I = lambda a, b, r, z, cy=-0.045: (rounded_rect(a, b, r, 6, (0, cy)), z)
    shell([R(0, 0.780), R(0, 0.822), R(0.005, 0.830)], [I(0.54, 0.31, 0.07, 0.830), I(0.525, 0.295, 0.066, 0.822), I(0.49, 0.265, 0.06, 0.74), I(0.40, 0.20, 0.05, 0.705), I(0.10, 0.09, 0.04, 0.700)], 'keramik_putih')
    drain_ring((0, -0.045, 0.700))
    box((w + 0.018, 0.012, 0.07), (0, d / 2 + 0.003, 0.828), 'keramik_putih', bevel=0.003)
    basin_tap((0, 0.165, 0.829), 0.16, 0.14, 'kuningan')
    # isi: sifon, botol, handuk
    cyl(0.018, 0.16, (0, -0.045, 0.545), 'plastik_putih', seg=14)
    tube(smooth_path([(0, -0.045, 0.56), (0, -0.045, 0.46), (0, 0.02, 0.43), (0, 0.07, 0.47), (0, 0.09, 0.52), (0, 0.22, 0.525)], 4), 0.017, 'plastik_putih', seg=10)
    bottle((-0.24, 0.02, 0.178), 0.26, 0.042, 'plastik_biru')
    bottle((-0.13, 0.05, 0.178), 0.22, 0.036, 'plastik_hijau')
    folded(0.24, 0.26, 3, (0.21, 0.02, 0.178), ['kain_krem', 'kain_terakota', 'kain_putih'], 0.05, seed=3)
    # daun pintu bilah tegak
    dw, dh, z0 = w / 2 - 0.004, 0.565, 0.163
    for s, nm in ((-1, 'kiri'), (1, 'kanan')):
        x, y = s * (dw / 2 + 0.002), -d / 2 - 0.011
        p = [box((dw, 0.010, dh), (x, y + 0.005, z0), O, bevel=0.001, seg=1)]
        n = 11
        for i in range(n):
            p.append(uv_shift(box((dw / n - 0.006, 0.012, dh), (x - dw / 2 + dw * (i + 0.5) / n, y - 0.004, z0), O, bevel=0.004, seg=1), i * 7 + s))
        p.append(knob((s * 0.035, y - 0.009, z0 + dh - 0.09), 'kuningan', 0.9))
        moving(f'pintu_{nm}', p, (s * (w / 2 - 0.002), -d / 2, z0), axis=(0, 0, 1), range=(0, s * 100))
    lathe([(0.030, 0), (0.034, 0.004), (0.035, 0.085), (0.031, 0.085), (0.029, 0.008), (0, 0.007)], (-0.32, 0.13, 0.829), 'teraso', seg=18)
    toothbrush((-0.325, 0.13, 0.838), (-0.295, 0.12, 0.99), 'plastik_biru')
    toothbrush((-0.315, 0.135, 0.838), (-0.355, 0.145, 0.985), 'plastik_merah')
    bottle((0.32, 0.13, 0.829), 0.15, 0.024, 'kaca_buram', cap='kuningan', pump=True)
    collider((w + 0.02, d + 0.03, 0.83), (0, -0.005, 0))
    interact('cuci', ['wash_hands'], (0, -0.52, 0), 180, 'stand', approach=(0, -0.56))
    snap('belakang', 'wall-back', (0, d / 2 + 0.01, 0))
    surface(-0.39, -0.235, -0.29, 0.20, 0.830)
    surface(0.29, -0.235, 0.39, 0.09, 0.830)


@asset('wastafel_pedestal', 'Wastafel Pedestal Klasik', 'wastafel', price=1850000, styles=['klasik'], tags=['cuci tangan', 'sanitasi'],
       tri_budget=8000, utilities=WD, effects=dict(kebersihan=11, comfort=3, beauty=5), clearance=dict(front=0.55))
def wastafel_pedestal():
    P, y1 = 'keramik_putih', 0.24
    # tiang beralur
    prof = [(0.150, 0), (0.152, 0.02), (0.140, 0.035), (0.136, 0.055), (0.112, 0.075), (0.094, 0.11), (0.084, 0.20), (0.080, 0.42), (0.086, 0.55), (0.104, 0.62), (0.122, 0.645), (0.126, 0.66), (0.14, 0.70)]
    def flute(x, y, z):
        q, a = math.hypot(x, y), math.atan2(y, x)
        k = max(0, 1 - abs(z - 0.34) / 0.24) ** 0.4 if abs(z - 0.34) < 0.24 else 0
        q2 = q - 0.006 * k * (0.5 + 0.5 * math.cos(12 * a))
        return x / q * q2 if q else 0, (y / q * q2 if q else 0) * 0.92, z
    warp(lathe(prof, (0, 0.06, 0), P, seg=48, smooth=60), flute)
    e = lambda w, a, b, pb=5.0: egg(w, a, b, n=40, pf=2.15, pb=pb, mid=0.62)
    out = [(0.24, -0.06, 0.20, 0.655), (0.34, -0.12, 0.225, 0.68), (0.46, -0.185, 0.236, 0.735), (0.535, -0.225, 0.24, 0.785), (0.56, -0.238, 0.24, 0.800), (0.575, -0.246, 0.24, 0.805), (0.58, -0.25, 0.24, 0.820), (0.57, -0.245, 0.24, 0.830), (0.555, -0.235, 0.235, 0.832)]
    ins = [(0.50, -0.205, 0.105, 0.830), (0.488, -0.198, 0.098, 0.822), (0.465, -0.182, 0.088, 0.79), (0.38, -0.135, 0.06, 0.73), (0.20, -0.07, 0.02, 0.695), (0.08, -0.03, 0.0, 0.692)]
    shell([(e(w, a, b), z) for w, a, b, z in out], [(e(w, a, b, 2.4), z) for w, a, b, z in ins], P)
    drain_ring((0, -0.02, 0.691), 0.028)
    # punggung bertingkat
    prism([(-0.27, 0.825), (0.27, 0.825), (0.27, 0.87), (0.20, 0.875), (0.14, 0.905), (0.06, 0.918), (-0.06, 0.918), (-0.14, 0.905), (-0.20, 0.875), (-0.27, 0.87)], 0.026, (0, y1 - 0.013, 0), P, bevel=0.008, smooth=60)
    cross_tap((-0.10, 0.165, 0.831), mark='plastik_merah')
    cross_tap((0.10, 0.165, 0.831), mark='plastik_biru')
    lathe([(0.024, 0), (0.024, 0.005), (0.014, 0.012), (0.012, 0.03)], (0, 0.165, 0.831), 'krom', seg=16)
    tube(smooth_path([(0, 0.165, 0.85), (0, 0.160, 0.92), (0, 0.115, 0.955), (0, 0.065, 0.93), (0, 0.055, 0.895)], 4), 0.011, 'krom', seg=12)
    soap((0.215, 0.12, 0.832), 'bunga_putih')
    collider((0.58, 0.49, 0.85), (0, -0.005, 0))
    interact('cuci', ['wash_hands'], (0, -0.52, 0), 180, 'stand', approach=(0, -0.55))
    snap('belakang', 'wall-back', (0, y1, 0))


@asset('wastafel_batu', 'Wastafel Batu Kali di Meja Jati', 'wastafel', price=4200000, styles=['tropis', 'kampung'], tags=['cuci tangan', 'batu', 'jati'],
       tri_budget=9000, utilities=WD, effects=dict(kebersihan=11, comfort=4, beauty=9), clearance=dict(front=0.6))
def wastafel_batu():
    J, zt = 'kayu_jati', 0.70
    # meja papan utuh bertepi alami
    n = 18
    edge = lambda s, k: 0.235 + 0.018 * noise.noise(Vector((k * 4.1, s * 3.0, 0.5)))
    xs = [-0.50 + i / n for i in range(n + 1)]
    pts = [(x, -edge(1, x) - 0.012) for x in xs] + [(0.50, 0.235), (-0.50, 0.235)]
    prism(pts, 0.050, (0, 0, zt), J, plane='xy', bevel=0.009, grain=0)
    for s in (-1, 1):                    # kaki bingkai
        for y in (-0.16, 0.18):
            box((0.055, 0.055, zt), (s * 0.40, y, 0), J, bevel=0.007)
        box((0.045, 0.30, 0.06), (s * 0.40, 0.01, zt - 0.075), J, bevel=0.004)
        box((0.04, 0.30, 0.04), (s * 0.40, 0.01, 0.155), J, bevel=0.004)
    for k in range(6):                   # rak bilah bawah
        box((0.92, 0.042, 0.016), (0, -0.135 + 0.057 * k, 0.195), J, bevel=0.003, seg=1)
    # mangkuk batu tak beraturan
    m = 36
    def ringp(rx, ry, z, amp, sd=0):
        out = []
        for i in range(m):
            a = 2 * math.pi * i / m
            c, s = math.cos(a), math.sin(a)
            f = 1 + amp * noise.noise(Vector((c * 1.3 + 4, s * 1.3, z * 3 + sd))) + amp * 0.35 * noise.noise(Vector((c * 4, s * 4 + 2, z * 9 + sd)))
            out.append((rx * c * f, ry * s * f))
        return out, z
    zb = zt + 0.05
    o = [ringp(0.13, 0.10, zb - 0.002, 0.2), ringp(0.185, 0.145, zb + 0.018, 0.25), ringp(0.222, 0.175, zb + 0.06, 0.25), ringp(0.228, 0.180, zb + 0.10, 0.25), ringp(0.215, 0.168, zb + 0.137, 0.22)]
    loft(o + [ringp(0.205, 0.158, zb + 0.143, 0.2)], (-0.06, -0.02, 0), 'batu_kali', caps=(True, False), smooth=50)
    loft([ringp(0.205, 0.158, zb + 0.143, 0.2), ringp(0.182, 0.137, zb + 0.139, 0.12), ringp(0.17, 0.125, zb + 0.105, 0.06), ringp(0.13, 0.095, zb + 0.055, 0.03), ringp(0.05, 0.04, zb + 0.035, 0.0)], (-0.06, -0.02, 0), 'granit_abu', caps=(False, True), smooth=60)
    drain_ring((-0.06, -0.02, zb + 0.035), 0.024)
    # keran leher tinggi
    x, y = -0.06, 0.185
    lathe([(0.026, 0), (0.026, 0.006), (0.017, 0.012), (0.016, 0.03)], (x, y, zb), 'baja_hitam', seg=18)
    tube([(x, y, zb + 0.01), (x, y, zb + 0.22)] + [(x, y - 0.06 + 0.06 * math.cos(math.radians(a)), zb + 0.22 + 0.06 * math.sin(math.radians(a))) for a in (30, 60, 90, 120, 150, 175)] + [(x, y - 0.12, zb + 0.20)], 0.012, 'baja_hitam', seg=12)
    tube([(x + 0.012, y, zb + 0.10), (x + 0.035, y, zb + 0.105), (x + 0.075, y, zb + 0.125)], 0.006, 'baja_hitam', seg=8)
    # perlengkapan
    tube([(-0.06, 0.02, zt), (-0.06, 0.02, 0.48), (-0.06, 0.10, 0.44), (-0.06, 0.235, 0.44)], 0.016, 'baja_hitam', seg=10)
    for k in range(3):
        rolled((0.10 + 0.105 * k, 0.0, 0.211), 0.050, 0.26, ('kain_putih', 'kain_krem', 'kain_putih')[k])
    rolled((0.152, 0.0, 0.298), 0.050, 0.26, 'kain_krem')
    box((0.26, 0.24, 0.13), (-0.21, 0.0, 0.211), 'rotan', bevel=0.012)
    bottle((0.34, 0.12, zb), 0.17, 0.028, 'kaca_buram', cap='kayu_walnut', pump=True)
    lathe([(0, 0), (0.035, 0), (0.052, 0.012), (0.049, 0.014), (0.033, 0.005), (0, 0.004)], (0.30, -0.10, zb), 'teraso', seg=18)
    soap((0.30, -0.10, zb + 0.005), 'daun_muda')
    collider((1.0, 0.49, zb))
    interact('cuci', ['wash_hands'], (-0.06, -0.52, 0), 180, 'stand', approach=(-0.06, -0.56))
    snap('belakang', 'wall-back', (0, 0.235, 0))
    surface(0.19, -0.22, 0.48, 0.22, zb)
