"""Kolom (5), balok/konsol/lis (8), kanopi (3), talang (2)."""
from architecture_ragam import *


def kolom(id, nama, harga, gaya, tags=(), **ex):
    ex = dict(effects=dict(beauty=4), thumb_az=24, thumb_el=8) | ex
    return asset(id, nama, 'kolom', price=harga, styles=gaya, tags=['kolom', *tags], **ex)


def persegi(a, b=None):
    b = a if b is None else b
    return [(a, b), (-a, b), (-a, -b), (a, -b)]


@kolom('kolom_kayu_ukir', 'Kolom Kayu Ukir Pendapa', 3800000, ['klasik', 'tropis'], ['kayu', 'ukir', 'pendapa'], effects=dict(beauty=8))
def _():
    m, H = 'kayu_jati', 3.0
    box((0.34, 0.34, 0.06), ZERO, 'granit_abu', bevel=0.006)
    loft([(persegi(0.15), 0.058), (persegi(0.15), 0.10), (persegi(0.135), 0.12), (persegi(0.105), 0.30), (persegi(0.105), 0.32)], material='granit_abu', smooth=20)
    balok((0.17, 0.17, H - 0.32), (0, 0, 0.32), m, bevel=0.016, grain=2)
    for z, t, a in ((0.32, 0.05, 0.20), (0.92, 0.03, 0.19), (2.18, 0.03, 0.19), (2.62, 0.04, 0.20)):
        box((a, a, t), (0, 0, z), m, bevel=0.008)
    for q in range(4):   # ukiran empat sisi: tumpal bawah, bunga, tumpal atas
        p, y = [], -0.085
        p += [kelopak((0, y, 0.40), 90, 0.46, 0.13, 0.016, material=m), kelopak((-0.045, y, 0.40), 96, 0.27, 0.06, 0.012, material=m), kelopak((0.045, y, 0.40), 84, 0.27, 0.06, 0.012, material=m)]
        p += [kelopak((0, y, 2.58), -90, 0.34, 0.13, 0.016, material=m), kelopak((-0.045, y, 2.58), -96, 0.2, 0.06, 0.012, material=m), kelopak((0.045, y, 2.58), -84, 0.2, 0.06, 0.012, material=m)]
        p += bunga((0, y, 1.55), 0.062, 8, -1, 0.014, material=m)
        p += [kelopak((0, y, 1.55 + s * 0.07), 90 * s, 0.16, 0.05, 0.012, material=m) for s in (-1, 1)]
        for o in p:
            o.data.transform(Matrix.Rotation(math.radians(90 * q), 4, 'Z') @ o.matrix_basis)
            o.matrix_basis = Matrix.Identity(4)
    for i, (a, t) in enumerate(((0.23, 0.05), (0.29, 0.06), (0.36, 0.07))):   # kepala bertumpang
        z = H - 0.18 + (0, 0.05, 0.11)[i]
        box((a, a, t), (0, 0, z), m, bevel=0.010)
    collider((0.32, 0.32, H))


@kolom('kolom_besi_h', 'Kolom Baja H', 2600000, ['industrial', 'minimalis'], ['baja', 'struktur'])
def _():
    b, H, w, tf, tw, r = 'baja_hitam', 3.0, 0.20, 0.014, 0.009, 0.014
    q = [(w / 2, w / 2), (w / 2, w / 2 - tf), (tw / 2 + r, w / 2 - tf), (tw / 2 + r * 0.3, w / 2 - tf - r * 0.3), (tw / 2, w / 2 - tf - r)]
    pts = q + [(x, -y) for x, y in reversed(q)] + [(-x, -y) for x, y in q] + [(-x, y) for x, y in reversed(q)]
    prism(pts, H - 0.055, (0, 0, 0.045), b, plane='xy', bevel=0, grain=2)
    box((0.34, 0.34, 0.025), (0, 0, 0), 'beton_halus', bevel=0.003)
    box((0.30, 0.30, 0.020), (0, 0, 0.025), b, bevel=0.002)
    box((0.26, 0.26, 0.012), (0, 0, H - 0.012), b, bevel=0.002)
    for sx in (-1, 1):
        for sy in (-1, 1):   # angkur dan mur
            cyl(0.010, 0.05, (sx * 0.125, sy * 0.125, 0.045), 'stainless', seg=10)
            cyl(0.018, 0.015, (sx * 0.125, sy * 0.125, 0.045), 'stainless', seg=6, bevel=0.001)
    for s in (-1, 1):   # rusuk kaki, pelat sambung, baut
        prism([(s * px, z) for px, z in ((0.10, 0), (0.145, 0), (0.145, 0.02), (0.105, 0.13), (0.10, 0.13))], 0.010, (0, 0.093, 0.045), b, bevel=0.001)
        prism([(s * px, z) for px, z in ((0.10, 0), (0.145, 0), (0.145, 0.02), (0.105, 0.13), (0.10, 0.13))], 0.010, (0, -0.093, 0.045), b, bevel=0.001)
        balok((w / 2 - tw / 2 - 0.004, w - 2 * tf + 0.004, 0.010), (s * (w / 4 + tw / 4 - 0.002), 0, 1.45), b, bevel=0.001)
        balok((0.16, 0.010, 0.30), (0, s * (w / 2 + 0.005), 2.45), b, bevel=0.001)
        for x in (-0.05, 0.05):
            for z in (2.51, 2.60, 2.69):
                pasak(0.013, 0.010, (x, s * (w / 2 + 0.015), z), 'stainless', 'y', 6)
    collider((0.24, 0.24, H))


@kolom('kolom_batu_alam', 'Kolom Batu Susun', 2900000, ['tropis', 'minimalis', 'kampung'], ['batu', 'teras'], tri_budget=8000, effects=dict(beauty=6))
def _():
    H, z, lapis = 2.88, 0.10, 0
    box((0.46, 0.46, 0.10), ZERO, 'beton_halus', bevel=0.010)
    balok((0.35, 0.35, H - 0.10), (0, 0, 0.10), 'beton_ekspos', bevel=0)
    while z < H - 0.02:   # batu belah tak beraturan, sudut berselang
        t = min(random.uniform(0.085, 0.15), H - z)
        if H - z - t < 0.06:
            t = H - z
        for q in range(4):
            a, b = -0.20, 0.20
            if (q + lapis) % 2:
                a, b = a + 0.045, b - 0.045
            potong = sorted([a, b] + [random.uniform(a + 0.09, b - 0.09)] * (1 if random.random() < 0.75 else 0))
            for x0, x1 in zip(potong, potong[1:]):
                d = random.uniform(0.045, 0.062)
                o = balok((x1 - x0 - 0.006, d, t - 0.006), ZERO, 'granit_abu' if random.random() < 0.3 else 'beton_ekspos' if random.random() < 0.35 else 'batu_kali', bevel=random.uniform(0.006, 0.012))
                o.data.transform(Matrix.Rotation(math.radians(90 * q), 4, 'Z') @ Matrix.Translation(((x0 + x1) / 2, -0.155 - d / 2, z + 0.003)))
        z += t
        lapis += 1
    box((0.48, 0.48, 0.05), (0, 0, H), 'beton_halus', bevel=0.012)
    box((0.42, 0.42, 0.07), (0, 0, H + 0.05), 'beton_halus', bevel=0.006)
    collider((0.44, 0.44, 3.0))


@kolom('kolom_bulat_halus', 'Kolom Bulat Halus', 1350000, ['minimalis', 'scandinavian'], ['bulat', 'beton'], effects=dict(beauty=3))
def _():
    m = 'cat_putih'
    lathe([(0, 0), (0.150, 0), (0.150, 0.035), (0.132, 0.040), (0.132, 0.055)], material='baja_hitam', seg=36)   # sepatu bayangan
    lathe([(0.10, 0.054), (0.148, 0.055), (0.150, 0.060), (0.150, 0.98), (0.1485, 0.985), (0.146, 0.986), (0.146, 0.992), (0.1485, 0.993), (0.150, 0.998), (0.150, 1.98), (0.1485, 1.985),
           (0.146, 1.986), (0.146, 1.992), (0.1485, 1.993), (0.150, 1.998), (0.150, 2.93), (0.146, 2.935), (0.10, 2.936)], material=m, seg=36, smooth=13)
    lathe([(0.10, 2.93), (0.136, 2.935), (0.136, 2.965), (0.10, 2.966)], material='baja_hitam', seg=36)
    lathe([(0.10, 2.963), (0.175, 2.965), (0.178, 2.968), (0.178, 2.997), (0.175, 3.0), (0, 3.0)], material=m, seg=36)
    collider((0.29, 0.29, 3.0))


@kolom('kolom_persegi_umpak', 'Saka Persegi Umpak Batu', 1950000, ['tropis', 'kampung', 'klasik'], ['kayu', 'umpak', 'saka'], effects=dict(beauty=5))
def _():
    m, H = 'kayu_jati', 3.0
    loft([(persegi(0.19), 0), (persegi(0.19), 0.05), (persegi(0.17), 0.065), (persegi(0.115), 0.27), (persegi(0.115), 0.285), (persegi(0.10), 0.295)], material='beton_ekspos', smooth=20)
    a, k = 0.07, 0.018   # tiang dengan tepi berceruk
    pts = []
    for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        q = [(sx * a, sy * (a - k)), (sx * (a - k * 0.55), sy * (a - k * 0.55)), (sx * (a - k), sy * a)]
        pts += q if sx * sy > 0 else list(reversed(q))
    prism(pts, H - 0.29, (0, 0, 0.29), m, plane='xy', bevel=0, grain=2, smooth=30)
    balok((0.165, 0.165, 0.045), (0, 0, 0.29), m, bevel=0.012)
    for q in range(2):   # sunduk kili dan siku penyangga
        for s in (-1, 1):
            g = [(0.066, 2.45), (0.066, 2.52)] + [(0.40 - 0.33 * math.cos(t), 2.53 + 0.36 * math.sin(t)) for t in [math.pi / 2 * i / 6 for i in range(1, 7)]] + [(0.44, 2.89), (0.44, 2.84)]
            g += [(0.42 - 0.27 * math.cos(t), 2.46 + 0.34 * math.sin(t)) for t in [math.pi / 2 * i / 6 for i in range(6, 0, -1)]]
            o = prism([(s * x, z) for x, z in g], 0.05, ZERO, m, bevel=0.004, grain=0)
            o.data.transform(Matrix.Rotation(math.radians(90 * q), 4, 'Z'))
        o = balok((0.92, 0.09, 0.11 - 0.01 * q), ZERO, m, bevel=0.006, grain=0)
        o.data.transform(Matrix.Rotation(math.radians(90 * q), 4, 'Z') @ Matrix.Translation((0, 0, 2.89)))
    collider((0.24, 0.24, H))


# ---------------------------------------------------------------- balok, konsol, lis

@asset('balok_kayu_ekspos_2m', 'Balok Kayu Ekspos 2 m', 'balok', placement='ceiling', price=1250000, styles=['tropis', 'klasik', 'scandinavian'], tags=['balok', 'plafon', 'kayu'],
       effects=dict(beauty=3), colliders=False, thumb_el=-14)
def _():
    m, L = 'kayu_jati', 2.0
    balok((L - 0.36, 0.14, 0.18), (0, 0, -0.18), m, bevel=0.007, grain=0)
    for s in (-1, 1):   # ujung berukir gelombang
        q = [(0.82, 0.0), (1.0, 0.0), (1.0, -0.055)] + [(0.985 - 0.05 * math.sin(math.pi * i / 6), -0.055 - 0.05 * i / 6) for i in range(1, 7)] + [(0.95, -0.12), (0.92, -0.15), (0.87, -0.172), (0.82, -0.18)]
        prism([(s * x, z) for x, z in q], 0.14, ZERO, m, bevel=0.005, grain=0)
        for y in (-1, 1):
            bunga((s * 0.905, y * 0.07, -0.07), 0.042, 8, y, 0.010, material=m)
        balok((0.05, 0.156, 0.196), (s * 0.70, 0, -0.196), 'baja_hitam', bevel=0.002)   # sabuk besi
        for y in (-1, 1):
            for z in (-0.05, -0.14):
                pasak(0.010, 0.008, (s * 0.70, y * 0.081, z), 'baja_hitam', 'y', 8)


@asset('konsol_ukir', 'Konsol Kayu Ukir', 'konsol', placement='wall', price=460000, styles=['klasik', 'tropis'], tags=['konsol', 'ukir', 'pasang:2.4'], effects=dict(beauty=2), colliders=False, thumb_az=55)
def _():
    m, t = 'kayu_jati', 0.07
    box((0.12, 0.022, 0.50), (0, -0.011, 0), m, bevel=0.005)
    # siluet huruf S menyangga papan atas
    luar = [(-0.02, 0.03), (-0.055, 0.045), (-0.075, 0.09), (-0.075, 0.14), (-0.09, 0.20), (-0.13, 0.255), (-0.20, 0.30), (-0.27, 0.335), (-0.31, 0.385), (-0.31, 0.46), (-0.02, 0.46)]
    prism(luar, t, ZERO, m, plane='yz', bevel=0.008, grain=1)
    box((0.13, 0.36, 0.04), (0, -0.18, 0.46), m, bevel=0.008)
    for s in (-1, 1):
        def sisi(o):   # pindahkan ukiran bidang XZ ke muka samping (bidang YZ)
            o.data.transform(Matrix.Translation((s * t / 2, 0, 0)) @ Matrix.Rotation(math.radians(-90), 4, 'Z') @ Matrix.Diagonal((1, -s, 1, 1)) @ o.matrix_basis)
            if s > 0:
                o.data.flip_normals()
            o.matrix_basis = Matrix.Identity(4)
        for o in [ikal((0.235, 0, 0.395), 0.052, 200, -1, 1.4, 0.007, -1, material=m), ikal((0.062, 0, 0.105), 0.032, 60, 1, 1.2, 0.006, -1, material=m),
                  kelopak((0.07, 0, 0.19), 55, 0.16, 0.05, 0.009, -1, material=m, lengkung=-0.12)]:
            sisi(o)


@asset('siku_besi_tempa', 'Siku Rak Besi Tempa', 'konsol', placement='wall', price=185000, styles=['industrial', 'klasik', 'kampung'], tags=['konsol', 'besi', 'pasang:1.5'], colliders=False, tri_budget=3000, thumb_az=55)
def _():
    b = 'baja_hitam'
    balok((0.032, 0.005, 0.30), (0, -0.0025, 0), b, bevel=0.001)
    balok((0.032, 0.26, 0.005), (0, -0.13, 0.295), b, bevel=0.001)
    n = 12
    tube([(0, -0.012 - 0.225 * math.sin(math.pi / 2 * i / n), 0.03 + 0.262 * (1 - math.cos(math.pi / 2 * i / n))) for i in range(n + 1)], 0.007, b, seg=8)
    pts = []
    for i in range(19):
        t = i / 18
        a, r = math.radians(470 * t), 0.053 * (1 - 0.8 * t)
        pts.append((0, -0.062 + r * math.cos(a), 0.200 + r * math.sin(a)))
    tube(pts, 0.0055, b, seg=8)
    for z in (0.05, 0.25):
        pasak(0.008, 0.006, (0, -0.007, z), 'stainless', 'y', 8)
    for y in (-0.06, -0.21):
        pasak(0.007, 0.004, (0, y, 0.291), 'stainless', 'z', 8)


def lis(id, nama, harga, gaya, profil, material, tags, tambahan=None, **ex):
    """Lis dinding 1 m menyambung mulus; profil (y, z) dengan dinding di y = 0."""
    ex = dict(colliders=False, effects=dict(beauty=1), thumb_az=30, tri_budget=6000) | ex

    def fn():
        prism(profil, 1.0, ZERO, material, plane='yz', bevel=0, grain=0, smooth=30)
        if tambahan:
            tambahan(material)
    asset(id, nama, 'lis', placement='wall', price=harga, styles=gaya, tags=['lis', 'modul', *tags], **ex)(fn)


def _dentil(m):
    for i in range(12):
        box((0.045, 0.030, 0.030), (-0.5 + (i + 0.5) / 12, -0.040, 0.028), m, bevel=0.002, seg=1)


lis('lis_plafon_klasik_1m', 'Lis Plafon Klasik Dentil 1 m', 145000, ['klasik'],
    [(0, 0), (-0.012, 0), (-0.016, 0.010), (-0.026, 0.018), (-0.026, 0.060), (-0.032, 0.064), (-0.046, 0.072), (-0.066, 0.092), (-0.078, 0.112), (-0.090, 0.116), (-0.100, 0.122), (-0.100, 0.140), (0, 0.140)],
    'cat_putih', ['plafon', 'gypsum', 'pasang:2.86'], _dentil, thumb_el=-8)
lis('lis_plafon_bayangan_1m', 'Lis Plafon Lampu Tersembunyi 1 m', 210000, ['minimalis', 'scandinavian'],
    [(0, 0), (-0.13, 0), (-0.13, 0.055), (-0.115, 0.055), (-0.115, 0.015), (-0.018, 0.015), (-0.018, 0.13), (0, 0.13)],
    'plafon_gypsum', ['plafon', 'led', 'pasang:2.86'], lambda m: (balok((1.0, 0.012, 0.006), (0, -0.055, 0.0148), 'aluminium', bevel=0, grain=0), balok((1.0, 0.008, 0.003), (0, -0.055, 0.0205), 'lampu_hangat', bevel=0, grain=0),
                                                                *[balok((0.018, 0.10, 0.04), (x, -0.066, 0.012), m, bevel=0.002) for x in (-0.35, 0, 0.35)]), thumb_el=24)
lis('lis_dinding_1m', 'Lis Dinding Kayu Papan Lambris 1 m', 165000, ['klasik', 'scandinavian', 'tropis'],
    [(0, 0), (-0.018, 0), (-0.018, 0.085), (-0.013, 0.095), (-0.011, 0.100), (-0.011, 0.860), (-0.020, 0.866), (-0.034, 0.880), (-0.036, 0.892), (-0.030, 0.900), (0, 0.900)],
    'kayu_putih', ['dinding', 'lambris', 'pasang:0'], lambda m: [q for x in (-0.25, 0.25) for q in (*bingkai(0.40, 0.60, [(0, 0.001), (0, -0.007), (0.006, -0.011), (0.012, -0.009), (0.022, -0.002), (0.022, 0.001)], x, 0.18, -0.011, m), persegi_berundak(0.30, 0.50, [(0.014, -0.006), (0, 0), (0, 0.002)], x, 0.23, -0.011, m))])


@asset('medali_plafon', 'Medali Plafon Padma', 'lis', placement='ceiling', price=390000, styles=['klasik'], tags=['plafon', 'medali', 'gypsum'], effects=dict(beauty=3), colliders=False, thumb_el=-55)
def _():
    m, r = 'cat_putih', 0.36
    lathe([(0, -0.020), (0.10, -0.020), (0.112, -0.030), (0.124, -0.030), (0.132, -0.018), (0.255, -0.016), (0.268, -0.028), (0.285, -0.034), (0.302, -0.028), (0.312, -0.016), (0.345, -0.014), (r, -0.008), (r, 0), (0, 0)], material=m, seg=48)
    bunga((0, 0, -0.020), 0.095, 12, -1, 0.012, 'xy', 'kuningan')
    for i in range(16):
        a = 360 * i / 16
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        kelopak((0.134 * c, 0.134 * s, -0.017), a, 0.115, 0.046, 0.012, -1, 'xy', m if i % 2 else 'kuningan')
    for i in range(32):
        a = math.radians(360 * i / 32)
        sphere(0.007, (0.328 * math.cos(a), 0.328 * math.sin(a), -0.016), 'kuningan', seg=8)


@asset('listplang_ukir_1m', 'Listplang Ukir Tumpal 1 m', 'listplang', placement='wall', price=275000, styles=['kampung', 'tropis', 'klasik'], tags=['listplang', 'atap', 'ukir', 'modul', 'pasang:2.7'],
       effects=dict(beauty=2), colliders=False, thumb_az=18, thumb_el=4)
def _():
    m, n, t = 'kayu_jati', 5, 0.024
    y = -t / 2
    prism([(-0.5, 0.17), (0.5, 0.17), (0.5, 0.30), (-0.5, 0.30)], t, (0, y, 0), m, bevel=0, grain=0)
    balok((1.0, 0.036, 0.022), (0, -0.018, 0.285), m, bevel=0, grain=0)
    balok((1.0, 0.032, 0.012), (0, -0.016, 0.172), m, bevel=0, grain=0)
    for i in range(n):   # tumpal bergerigi dengan lubang tetes
        x, a = -0.5 + (i + 0.5) / n, 0.5 / n
        q = [(a, 0.172), (a, 0.150), (a * 0.80, 0.128), (a * 0.72, 0.100), (a * 0.45, 0.090), (a * 0.38, 0.055), (a * 0.14, 0.040), (0, 0)]
        luar = [(px, z) for px, z in q] + [(-px, z) for px, z in reversed(q[:-1])]
        c = (0, 0.115)
        dalam = [(0.020 * math.cos(b), c[1] + 0.030 * math.sin(b)) for b in [math.atan2(z - c[1], px) for px, z in luar]]
        cincin(luar, dalam, t, y, 0, m, cx=x)
        bunga((x, -t, 0.228), 0.036, 8, -1, 0.008, material=m)
        for s in (-1, 1):
            kelopak((x + s * 0.040, -t, 0.228), 90 - s * 90, 0.052, 0.024, 0.006, material=m)


# ---------------------------------------------------------------- kanopi dan talang

@asset('kanopi_polikarbonat', 'Kanopi Polikarbonat Lengkung', 'kanopi', placement='wall', price=2400000, styles=['minimalis', 'industrial', 'kampung'], tags=['kanopi', 'teras', 'pasang:2.4'],
       effects=dict(comfort=2, beauty=2), thumb_az=35, thumb_el=12)
def _():
    b, L, P, n = 'baja_hitam', 2.4, 1.2, 10

    def busur(i, dz=0.0):
        t = i / n
        return -0.03 - (P - 0.05) * t, 0.46 - 0.36 * t ** 1.9 + dz
    for x in (-L / 2 + 0.04, 0, L / 2 - 0.04):
        tube([(x, *busur(i)) for i in range(n + 1)], 0.016, b, seg=8)
        balok((0.05, 0.008, 0.46), (x, -0.004, 0.03), b, bevel=0.001)
        tube([(x, -0.012, 0.08), (x, -0.30, 0.13), (x, busur(6)[0], busur(6)[1] - 0.012)], 0.012, b, seg=8)
        ikal((x, -0.012, 0.27), 0.055, 90, 1, 1.3, 0.006, material=b)
        for z in (0.08, 0.42):
            pasak(0.009, 0.007, (x, -0.0115, z), 'stainless', 'y', 6)
    for i in (0, 4, 7, 10):
        y, z = busur(i)
        cyl(0.011, L - 0.08, (0, y, z), b, seg=8, axis='x', bevel=0)
    v, f = [], []   # lembar polikarbonat bergelombang mengikuti busur
    nx = 48
    for i in range(n + 1):
        y, z = busur(i, 0.026)
        for j in range(nx + 1):
            v.append((-L / 2 + L * j / nx, y - (0.03 if i == n else 0), z + 0.006 * (1 if j % 2 else -1)))
    m = len(v)
    v += [(x, y, z + 0.003) for x, y, z in v]
    for i in range(n):
        for j in range(nx):
            a = i * (nx + 1) + j
            f += [(a, a + 1, a + nx + 2, a + nx + 1), (m + a, m + a + nx + 1, m + a + nx + 2, m + a + 1)]
    for j in range(nx):
        a = n * (nx + 1) + j
        f += [(a, a + 1, m + a + 1, m + a), (j, m + j, m + j + 1, j + 1)]
    mesh(v, f, ZERO, 'kaca_buram', smooth=20)
    alaskan()
    collider((L, P, 0.5), (0, -P / 2, 0))


@asset('kanopi_kaca_gantung', 'Kanopi Kaca Gantung', 'kanopi', placement='wall', price=4700000, styles=['minimalis', 'scandinavian', 'industrial'], tags=['kanopi', 'kaca', 'pasang:2.35'],
       effects=dict(beauty=5), thumb_az=35, thumb_el=16)
def _():
    m, L, P, zk, turun = 'stainless', 2.0, 1.05, 0.10, 0.06

    def di(y):
        return zk - turun * (-y / P)
    a = math.degrees(math.atan2(turun, P))
    for s in (-1, 1):
        o = box((L / 2 - 0.006, P - 0.03, 0.014), ZERO, 'kaca_bening', bevel=0.002, seg=1)
        o.data.transform(Matrix.Translation((s * L / 4, -0.03 - (P - 0.03) / 2, di(-P / 2 - 0.015))) @ Matrix.Rotation(math.radians(a), 4, 'X'))
    balok((L, 0.030, 0.045), (0, -0.015, zk - 0.018), m, bevel=0.003, grain=0)
    for x in (-L / 2 + 0.22, L / 2 - 0.22):
        o = balok((0.040, P - 0.10, 0.030), ZERO, m, bevel=0.003, grain=1)
        o.data.transform(Matrix.Translation((x, -0.02 - (P - 0.10) / 2, di(-P / 2) - 0.031)) @ Matrix.Rotation(math.radians(a), 4, 'X'))
        for y in (-0.28, -0.80):
            lathe([(0.030, 0), (0.030, 0.006), (0.012, 0.012), (0, 0.012)], (x, y, di(y) + 0.014), m, seg=16)
        y1 = -0.80
        lathe([(0.045, 0), (0.045, 0.010), (0.020, 0.018), (0.020, 0.03)], (x, 0, 0.78), m, seg=16, rot=(90, 0, 0))
        tube([(x, -0.03, 0.78), (x, y1, di(y1) + 0.03)], 0.008, m, seg=8)
        for k in (0.12, 0.88):   # mur penegang
            p = Vector((x, -0.03, 0.78)).lerp(Vector((x, y1, di(y1) + 0.03)), k)
            q = Vector((x, -0.03, 0.78)).lerp(Vector((x, y1, di(y1) + 0.03)), k + 0.07 if k < 0.5 else k - 0.07)
            tube([p, q], 0.013, m, seg=8)
        sphere(0.016, (x, y1, di(y1) + 0.034), m, seg=10)
    collider((L, P, 0.2), (0, -P / 2, 0))


@asset('kanopi_teritisan_genteng', 'Teritisan Genteng Kayu', 'kanopi', placement='wall', price=3300000, styles=['tropis', 'kampung', 'klasik'], tags=['kanopi', 'genteng', 'teritisan', 'pasang:2.3'],
       effects=dict(beauty=5, comfort=1), thumb_az=30, thumb_el=16)
def _():
    m, L, P, H = 'kayu_jati', 2.0, 0.85, 0.42   # H = kenaikan lereng
    zt, a = 0.78, math.atan2(H, P)
    pj = math.hypot(H, P)

    def lereng(o, x, t, naik=0.0):   # t = jarak dari tepi atas sepanjang lereng
        o.data.transform(Matrix.Translation((x, -t * math.cos(a), zt - t * math.sin(a))) @ Matrix.Rotation(a, 4, 'X') @ Matrix.Translation((0, 0, naik)) @ o.matrix_basis)
        o.matrix_basis = Matrix.Identity(4)
        return o
    for x in (-0.82, 0, 0.82):   # kuda-kuda kecil
        lereng(balok((0.05, pj - 0.045, 0.07), (0, 0, -0.085), m, bevel=0.004, grain=1), x, pj / 2 + 0.0225)
        balok((0.06, 0.045, 0.62), (x, -0.0225, 0.06), m, bevel=0.004, grain=2)
        q = [(-0.04, 0.10), (-0.04, 0.17)] + [(-0.04 - 0.50 * math.sin(t), 0.17 + 0.25 * (1 - math.cos(t))) for t in [math.pi / 2 * i / 6 for i in range(1, 7)]] + [(-0.585, 0.42), (-0.56, 0.37)]
        q += [(-0.05 - 0.45 * math.sin(t), 0.10 + 0.24 * (1 - math.cos(t))) for t in [math.pi / 2 * i / 6 for i in range(6, 0, -1)]]
        prism(q, 0.05, (x, 0, 0), m, plane='yz', bevel=0.004, grain=1)
        balok((0.055, 0.60, 0.055), (x, -0.30, 0.41), m, bevel=0.004, grain=1)
    for i in range(5):   # reng
        lereng(balok((L - 0.06, 0.035, 0.018), (0, 0, -0.016), m, bevel=0, grain=0), 0, 0.05 + (pj - 0.09) * i / 4)
    n, baris = 11, 4   # genteng bergelombang satu per satu
    g, e, seg = L / n, (pj + 0.05) / baris, 6
    for r in range(baris):
        for i in range(n):
            v = []
            for y, dz in ((-(e + 0.05) / 2, 0.016), ((e + 0.05) / 2, 0.0)):
                for th in (0, 0.012):
                    for j in range(seg + 1):
                        u = j / seg
                        v.append(((u - 0.5) * (g + 0.012), y, dz + th + 0.022 * math.sin(2 * math.pi * u + 0.5)))
            k, f = seg + 1, []
            for j in range(seg):
                f += [(j, j + 1, 2 * k + j + 1, 2 * k + j), (k + j, 3 * k + j, 3 * k + j + 1, k + j + 1), (j, k + j, k + j + 1, j + 1), (2 * k + j, 2 * k + j + 1, 3 * k + j + 1, 3 * k + j)]
            f += [(0, 2 * k, 3 * k, k), (seg, k + seg, 3 * k + seg, 2 * k + seg)]
            lereng(mesh(v, f, ZERO, 'cat_terakota', smooth=60), -L / 2 + g * (i + 0.5), pj + 0.04 - e * (r + 0.5) + 0.065, 0.022)
    balok((L, 0.022, 0.12), (0, -P - 0.012, zt - H - 0.105), m, bevel=0.003, grain=0)
    balok((L, 0.05, 0.05), (0, -0.026, zt + 0.02), 'beton_halus', bevel=0.008, grain=0)
    alaskan()
    collider((L, P, 0.45), (0, -P / 2, 0.29))


@asset('talang_air_1m', 'Talang Air Setengah Bulat 1 m', 'talang', placement='wall', price=95000, styles=['minimalis', 'kampung', 'klasik'], tags=['talang', 'atap', 'modul', 'pasang:2.55'], colliders=False, thumb_az=40, thumb_el=22)
def _():
    def kulit(r0, r1, L, x, bahan):   # kulit setengah lingkaran, muka segi empat saja
        v = [(px, c[0] + q * math.cos(math.pi * (1 + i / n)), c[1] + q * math.sin(math.pi * (1 + i / n))) for px in (x - L / 2, x + L / 2) for q in (r1, r0) for i in range(n + 1)]
        k = n + 1
        f = [g for i in range(n) for g in ((i, i + 1, 2 * k + i + 1, 2 * k + i), (k + i, 3 * k + i, 3 * k + i + 1, k + i + 1), (i, k + i, k + i + 1, i + 1), (2 * k + i, 2 * k + i + 1, 3 * k + i + 1, 3 * k + i))]
        return mesh(v, f + [(0, 2 * k, 3 * k, k), (n, k + n, 3 * k + n, 2 * k + n)], ZERO, bahan, smooth=60)
    m, r, n, c = 'baja_putih', 0.065, 10, (-0.085, 0.075)
    kulit(r - 0.004, r, 1.0, 0, m)
    kulit(r, r + 0.003, 0.06, 0, m)   # sambungan
    cyl(0.007, 1.0, (0, c[0] - r, c[1]), m, seg=8, axis='x', bevel=0)
    for x in (-0.3, 0.3):   # penggantung
        kulit(r + 0.001, r + 0.005, 0.025, x, 'baja_hitam')
        balok((0.025, 0.004, 0.11), (x, -0.002, 0.03), 'baja_hitam', bevel=0)
        balok((0.025, 0.170, 0.004), (x, -0.085 + 0.0, c[1] + 0.004), 'baja_hitam', bevel=0)
        pasak(0.006, 0.004, (x, -0.006, 0.125), 'stainless', 'y', 6)


@asset('talang_tegak_3m', 'Pipa Talang Tegak Berbak', 'talang', placement='wall', price=320000, styles=['minimalis', 'kampung', 'klasik'], tags=['talang', 'pipa', 'pasang:0'], colliders=False, thumb_az=35, thumb_el=6)
def _():
    m, r, y = 'baja_putih', 0.038, -0.075
    tube([(0, y, 2.72), (0, y, 0.24), (0, y, 0.16), (0, y - 0.025, 0.105), (0, y - 0.075, 0.075), (0, y - 0.13, 0.065)], r, m, seg=14)
    loft([(persegi(0.050, 0.045), 2.66), (persegi(0.055, 0.050), 2.70), (persegi(0.115, 0.062), 2.84), (persegi(0.120, 0.066), 2.85), (persegi(0.120, 0.066), 2.90), (persegi(0.128, 0.072), 2.905), (persegi(0.128, 0.072), 2.925),
          (persegi(0.108, 0.054), 2.925), (persegi(0.104, 0.050), 2.86)], (0, y, 0), m, smooth=20)
    for z in (0.55, 1.45, 2.35):   # klem
        lathe([(r, 0), (r + 0.004, 0.002), (r + 0.004, 0.028), (r, 0.030)], (0, y, z), 'baja_hitam', seg=14)
        balok((0.020, -y - r, 0.022), (0, (y + r) / 2, z + 0.004), 'baja_hitam', bevel=0.001)
        balok((0.09, 0.004, 0.026), (0, -0.002, z + 0.002), 'baja_hitam', bevel=0)
        for s in (-1, 1):
            pasak(0.006, 0.004, (s * 0.034, -0.006, z + 0.015), 'stainless', 'y', 6)
    lathe([(r, 0), (r + 0.006, 0.004), (r + 0.006, 0.055), (r, 0.06)], (0, y, 1.05), m, seg=14)
    box((0.34, 0.30, 0.05), (0, y - 0.13 + 0.05, 0), 'beton_ekspos', bevel=0.010)
