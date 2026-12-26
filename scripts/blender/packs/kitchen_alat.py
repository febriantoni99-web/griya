"""Pack dapur gelombang 2: kompor, elektronik, peralatan masak dan makan. Helper di kitchen_lib.py."""
from griya import *
from kitchen_lib import *

KECIL = dict(category='alat_masak', placement='surface', tri_budget=3000)


# ================================================================ memasak

@asset('kompor_tanam_3tungku', 'Kompor Tanam 3 Tungku', 'kompor', placement='surface', price=2650000, styles=['minimalis'], tags=['dapur', 'memasak'],
       utilities=dict(watts=5), effects=dict(lapar=14, beauty=2))
def kompor_tanam_3tungku():
    prism(rounded_rect(0.86, 0.48, 0.02, 4), 0.004, (0, 0, 0), 'stainless', plane='xy', bevel=0.001)
    prism(rounded_rect(0.846, 0.466, 0.016, 4), 0.006, (0, 0, 0.003), 'marmer_hitam', plane='xy', bevel=0.002)
    z = 0.009
    for x, y, r in ((-0.275, 0.045, 0.110), (0.275, 0.045, 0.110), (0, 0.105, 0.080)):
        burner(x, y, z, r)
        surface(x - 0.09, y - 0.09, x + 0.09, y + 0.09, z + 0.040)
    for x in (-0.07, 0, 0.07):
        knob(x, -0.165, z)
    collider((0.86, 0.48, 0.05))
    interact('masak', 'cook', (0, -0.57, 0), 180, 'stand')


@asset('kompor_gas_2tungku', 'Kompor Gas 2 Tungku', 'kompor', placement='surface', price=385000, styles=['kampung', 'minimalis'], tags=['dapur', 'memasak'],
       effects=dict(lapar=8))
def kompor_gas_2tungku():
    W, D = 0.70, 0.36
    prism([(-D / 2, 0.022), (-D / 2 + 0.012, 0.018), (D / 2, 0.018), (D / 2, 0.096), (D / 2 - 0.006, 0.102), (-D / 2 + 0.040, 0.102), (-D / 2 + 0.026, 0.096)], W, material='stainless', plane='yz', bevel=0.002, smooth=30)
    for s in (-1, 1):
        prism([(-D / 2 - 0.004, 0.016), (D / 2 + 0.003, 0.016), (D / 2 + 0.003, 0.100), (D / 2 - 0.006, 0.106), (-D / 2 + 0.038, 0.106), (-D / 2 + 0.022, 0.099)], 0.012, (s * (W / 2 + 0.004), 0, 0), 'baja_hitam', plane='yz', bevel=0.002)
        for y in (-0.13, 0.13):
            cyl(0.016, 0.020, (s * 0.30, y, 0), 'karet_hitam', 12, r2=0.013)
        burner(s * 0.18, 0.035, 0.1015, 0.098)
        surface(s * 0.18 - 0.09, -0.055, s * 0.18 + 0.09, 0.125, 0.1415)
        # kenop di muka miring
        cyl(0.027, 0.003, (s * 0.18, -D / 2 + 0.009, 0.056), 'aluminium', 20, 0, rot=(-19, 0, 0), axis='y')
        cyl(0.021, 0.024, (s * 0.18, -D / 2 - 0.004, 0.0605), 'plastik_hitam', 18, 0.004, rot=(-19, 0, 0), axis='y')
        box((0.007, 0.010, 0.036), (s * 0.18, -D / 2 - 0.0165, 0.046), 'plastik_hitam', bevel=0.002, seg=1, rot=(-19, 0, 0))
    box((0.10, 0.002, 0.016), (0, -D / 2 + 0.0085, 0.052), 'plastik_merah', bevel=0, rot=(-19, 0, 0))
    cyl(0.007, 0.035, (0.22, D / 2 + 0.014, 0.06), 'kuningan', 10, axis='y')
    collider((0.72, 0.40, 0.14))
    interact('masak', 'cook', (0, -0.57, 0), 180, 'stand')


@asset('anglo_arang', 'Anglo Arang dan Kipas Bambu', 'kompor', price=135000, styles=['kampung', 'tropis'], tags=['dapur', 'memasak', 'tradisional'],
       effects=dict(lapar=6, beauty=3), clearance=dict(front=0.6))
def anglo_arang():
    T = 'cat_terakota'
    body = lathe([(0, 0), (0.125, 0), (0.132, 0.010), (0.122, 0.055), (0.112, 0.095), (0.128, 0.145), (0.160, 0.205), (0.176, 0.245), (0.176, 0.262), (0.150, 0.262),
                  (0.138, 0.215), (0.095, 0.150), (0.088, 0.130), (0, 0.130)], material=T, seg=36)
    cut(body, prism([(-0.055, 0.022), (0.055, 0.022), (0.055, 0.060), (0.030, 0.084), (0, 0.092), (-0.030, 0.084), (-0.055, 0.060)], 0.22, (0, -0.10, 0), T, plane='xz', bevel=0))
    uv_box(body.data, 2)
    for i in range(3):                                      # tanduk penyangga panci
        a = math.radians(90 + 120 * i)
        box((0.040, 0.034, 0.040), (0.155 * math.cos(a), 0.155 * math.sin(a), 0.250), T, bevel=0.010, seg=3, taper=0.7, rot=(0, 0, math.degrees(a)))
    rnd = random.Random(4)
    for i in range(16):
        a, r = i * 2.4, 0.024 * math.sqrt(i)
        rock((0.045, 0.036, 0.034), (r * math.cos(a), r * math.sin(a), 0.128 + 0.026 * (i < 7) + rnd.random() * 0.01), 'bunga_kuning' if i in (2, 5) else 'plastik_merah' if i in (3, 9, 12) else 'aspal', i, 1, 0.35)
    # kipas sate anyaman bambu di samping
    fan = prism([(x, y) for x, y in ((-0.095, 0), (0.095, 0), (0.115, 0.13), (0.075, 0.19), (0, 0.205), (-0.075, 0.19), (-0.115, 0.13))], 0.005, (0, 0, 0), 'rotan', plane='xy', bevel=0.0015)
    stick = [cyl(0.008, 0.34, (0, 0.035, 0.0085), 'bambu', 10, 0.002, axis='y')]
    stick += [box((0.19 + 0.02 * k, 0.010, 0.009), (0, 0.012 + 0.11 * k, 0), 'bambu', bevel=0.002, seg=1) for k in (0, 1)]
    k = join([fan] + stick, 'kipas')
    k.location, k.rotation_euler = (0.30, -0.02, 0.001), (0, 0, math.radians(-18))
    k.location.x = 0.29
    recenter((-0.115, 0, 0))
    collider((0.36, 0.36, 0.28), (-0.115, 0, 0))
    interact('masak', 'cook', (-0.115, -0.56, 0), 180, 'squat')


@asset('panci_set', 'Set Panci 3 Ukuran', price=475000, styles=['minimalis'], tags=['dapur', 'memasak'], effects=dict(beauty=1), **KECIL)
def panci_set():
    def panci(x, y, z, r, h, m='stainless'):
        lathe([(0, 0), (r * 0.94, 0), (r, 0.008), (r, h), (r + 0.004, h + 0.003), (r * 0.97, h + 0.004)], (x, y, z), m, 24)
        lathe([(r + 0.003, h + 0.001), (r + 0.004, h + 0.007), (r * 0.92, h + 0.011), (r * 0.5, h + 0.024), (0, h + 0.029)], (x, y, z), 'kaca_buram', 24)
        lathe([(0, 0), (0.007, 0), (0.007, 0.008), (0.017, 0.013), (0.015, 0.021), (0, 0.023)], (x, y, z + h + 0.027), 'plastik_hitam', 12)
        for s in (-1, 1):
            tube([(x + s * (r - 0.003), y - 0.030, z + h * 0.80), (x + s * (r + 0.026), y - 0.024, z + h * 0.84), (x + s * (r + 0.026), y + 0.024, z + h * 0.84), (x + s * (r - 0.003), y + 0.030, z + h * 0.80)], 0.0055, 'plastik_hitam', 6)
    panci(-0.135, 0.02, 0, 0.115, 0.135)
    panci(0.115, 0.055, 0, 0.092, 0.095)
    # panci susu bergagang
    lathe([(0, 0), (0.060, 0), (0.065, 0.006), (0.067, 0.075), (0.070, 0.078), (0.064, 0.078), (0.061, 0.008), (0, 0.007)], (0.055, -0.115, 0), 'stainless', 22)
    tube([(0.118, -0.128, 0.064), (0.150, -0.136, 0.070), (0.262, -0.164, 0.080)], 0.0075, 'plastik_hitam', 8, radii=[0.005, 0.0075, 0.009])


@asset('wajan_gantung', 'Rel Gantung Wajan dan Sodet', 'rak_dapur', placement='wall', price=365000, styles=['industrial', 'kampung'], tags=['dapur', 'memasak', 'pasang:1.3'],
       effects=dict(beauty=3))
def wajan_gantung():
    zr = 0.476
    cyl(0.008, 0.80, (0, -0.045, zr), 'baja_hitam', 12, 0.002, axis='x')
    for s in (-1, 1):
        cyl(0.018, 0.005, (s * 0.34, -0.003, zr), 'baja_hitam', 14, 0.001, axis='y')
        cyl(0.007, 0.045, (s * 0.34, -0.024, zr), 'baja_hitam', 10, 0, axis='y')
        sphere(0.012, (s * 0.40, -0.045, zr), 'baja_hitam', seg=10)

    def kait(x):
        tube(arc((x, -0.045, zr), 0.0105, 0, 200, 6, 'yz') + [(x, -0.052, zr - 0.02)] + arc((x, -0.045, zr - 0.034), 0.010, 180, 380, 6, 'yz'), 0.0022, 'krom', 6)
    zk = zr - 0.046

    def wajan(x, r, d, m, L):
        pr = [(0, 0), (r * 0.60, 0), (r * 0.90, d * 0.55), (r, d), (r - 0.004, d), (r * 0.88, d * 0.55 + 0.002), (r * 0.58, 0.004), (0, 0.004)]
        zc = zk - L - r
        lathe(pr, (x, -0.018, zc), m, 28, rot=(90, 0, 0))
        box((0.022, 0.009, L - 0.01), (x, -0.018 - d + 0.005, zc + r - 0.004), 'plastik_hitam', bevel=0.004)
        tube(arc((x, -0.018 - d + 0.005, zk - 0.005), 0.009, 0, 360, 10, 'xz')[:-1], 0.0025, 'krom', 6, closed=True)
        kait(x)
    wajan(-0.27, 0.13, 0.042, 'baja_hitam', 0.17)
    wajan(0.02, 0.10, 0.036, 'aluminium', 0.15)

    def gagang(x, L):
        kait(x)
        tube(arc((x, -0.045, zk - 0.004), 0.008, 0, 360, 8, 'xz')[:-1], 0.002, 'krom', 6, closed=True)
        cyl(0.009, 0.11, (x, -0.045, zk - 0.125), 'kayu_jati', 10, 0.003)
        cyl(0.0035, L - 0.12, (x, -0.045, zk - L), 'stainless', 8, 0)
        return zk - L
    z = gagang(0.18, 0.27)
    box((0.066, 0.003, 0.085), (0.18, -0.045, z - 0.075), 'stainless', bevel=0.001, seg=1, taper=0.75)
    z = gagang(0.27, 0.26)
    sphere(0.036, (0.27, -0.050, z - 0.014), 'stainless', (1, 0.55, 1), 14)
    z = gagang(0.35, 0.25)
    for i in range(5):                                      # pengocok/garpu adonan
        a = math.pi * i / 5
        c, s = 0.028 * math.cos(a), 0.028 * math.sin(a)
        tube([(0.35, -0.045, z + 0.01), (0.35 + c * 0.8, -0.045 + s * 0.8, z - 0.03), (0.35 + c, -0.045 + s, z - 0.06), (0.35, -0.045, z - 0.09), (0.35 - c, -0.045 - s, z - 0.06), (0.35 - c * 0.8, -0.045 - s * 0.8, z - 0.03), (0.35, -0.045, z + 0.01)], 0.0014, 'krom', 4)


@asset('cobek_ulekan', 'Cobek dan Ulekan Batu', price=95000, styles=['kampung', 'tropis'], tags=['dapur', 'memasak', 'tradisional'], effects=dict(beauty=2), **KECIL)
def cobek_ulekan():
    B = 'batu_candi'
    lathe([(0, 0), (0.068, 0), (0.074, 0.006), (0.074, 0.014), (0.095, 0.022), (0.124, 0.040), (0.136, 0.054), (0.134, 0.060), (0.124, 0.059), (0.095, 0.040), (0.055, 0.028), (0, 0.025)], material=B, seg=32, smooth=50)
    u = lathe([(0, -0.024), (0.018, -0.021), (0.027, -0.008), (0.025, 0.010), (0.015, 0.030), (0.0125, 0.060), (0.017, 0.110), (0.015, 0.128), (0, 0.133)], (-0.004, 0.028, 0.062), 'batu_alam', 16, rot=(0, 66, 28), smooth=60)
    u.name = 'ulekan'
    for x, y, a, m in ((-0.045, -0.030, 20, 'plastik_merah'), (-0.030, -0.052, 60, 'plastik_merah'), (-0.062, 0.004, -30, 'daun_hijau')):          # cabai
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        tube([(x, y, 0.038), (x + 0.018 * c, y + 0.018 * s, 0.040), (x + 0.036 * c, y + 0.036 * s, 0.041), (x + 0.050 * c, y + 0.046 * s, 0.045)], 0.005, m, 7, radii=[0.0045, 0.0055, 0.004, 0.0012])
        sphere(0.0042, (x, y, 0.0385), 'daun_tua', seg=6)
    sphere(0.017, (0.030, -0.045, 0.049), 'bunga_merah', (1, 1, 0.85), 12)
    for x, y in ((0.062, -0.022), (0.052, -0.008)):
        sphere(0.010, (x, y, 0.046), 'keramik_putih', (1, 0.8, 1.1), 8)


@asset('talenan_pisau', 'Talenan, Pisau, dan Wortel', price=145000, styles=['scandinavian', 'kampung'], tags=['dapur', 'memasak'], effects=dict(beauty=2), **KECIL)
def talenan_pisau():
    W, D, t = 0.36, 0.23, 0.020
    b = slab_top(W, D, t, 0.003, 'kayu_oak', 0.022, 0.004)
    cut(b, prism(rounded_rect(0.080, 0.020, 0.0099, 5, (-0.0, 0.092)), 0.06, (0, 0, -0.02), 'kayu_oak', plane='xy', bevel=0))
    uv_box(b.data, 0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(0.008, 0.004, (sx * 0.15, sy * 0.09, 0), 'karet_hitam', 10, 0)
    z = 0.023
    # pisau: bilah, gagang berpaku
    P = [prism([(0, 0.002), (0.02, 0.002), (0.165, 0.014), (0.178, 0.022), (0.160, 0.036), (0.10, 0.043), (0, 0.044)], 0.0022, (0, 0, 0.001), 'stainless', plane='xy', bevel=0.0008)]
    P.append(prism([(0.004, 0.018), (0.004, 0.044), (-0.05, 0.043), (-0.095, 0.046), (-0.112, 0.040), (-0.110, 0.020), (-0.09, 0.016), (-0.05, 0.021)], 0.014, (0, 0, 0), 'kayu_walnut', plane='xy', bevel=0.004))
    P += [cyl(0.003, 0.0148, (x, 0.031, 0), 'kuningan', 8, 0) for x in (-0.02, -0.055, -0.09)]
    k = join(P, 'pisau')
    k.location, k.rotation_euler = (-0.02, -0.105, z), (0, 0, math.radians(8))
    # wortel dan irisannya
    c = lathe([(0, 0), (0.006, 0.004), (0.011, 0.04), (0.015, 0.09), (0.0165, 0.115), (0.012, 0.122), (0, 0.123)], (-0.135, 0.030, z + 0.0155), 'cat_terakota', 12, rot=(0, 90, 8), smooth=60)
    c.name = 'wortel'
    for i in range(3):
        leaf(0.05, 0.012, (-0.012, 0.047, z + 0.0155), 'daun_hijau', rot=(15 * (i - 1), 0, -82 + 22 * (i - 1)), seg=3)
    for i in range(6):
        cyl(0.0145 - i * 0.0007, 0.004, (0.075 + (i % 3) * 0.031, 0.020 + (i // 3) * 0.034, z), 'cat_terakota', 14, 0.001)


# ================================================================ elektronik

@asset('microwave', 'Microwave', 'alat_masak', placement='surface', price=1350000, styles=['minimalis'], tags=['dapur', 'elektronik', 'memasak'],
       utilities=dict(watts=600), effects=dict(lapar=6, comfort=1))
def microwave():
    W, D, H = 0.48, 0.36, 0.28
    f, m = -D / 2 + 0.030, 'baja_putih'
    body = box((W, D - 0.030, H - 0.012), (0, 0.015, 0.012), m, bevel=0.006)
    cut(body, box((0.32, 0.29, 0.20), (-0.065, f + 0.135, 0.045), bevel=0))
    uv_box(body.data)
    x0, x1 = -0.225, 0.095
    for s, x in ((-1, x0 + 0.003), (1, x1 - 0.003)):
        box((0.004, 0.278, 0.198), (x, f + 0.140, 0.046), 'keramik_putih', bevel=0)
    box((0.316, 0.278, 0.003), (-0.065, f + 0.140, 0.046), 'keramik_putih', bevel=0)
    box((0.316, 0.004, 0.198), (-0.065, f + 0.277, 0.046), 'keramik_putih', bevel=0)
    lathe([(0, 0), (0.115, 0), (0.125, 0.006), (0.122, 0.008), (0.112, 0.004), (0, 0.004)], (-0.065, f + 0.145, 0.058), 'kaca_buram', 28)
    bowl(-0.065, f + 0.145, 0.063, 0.065, 0.055, 'keramik_putih')
    for sx in (-1, 1):
        for y in (-0.10, 0.13):
            cyl(0.013, 0.013, (sx * 0.20, y, 0), 'karet_hitam', 10)
    # panel tombol
    box((0.122, 0.026, H - 0.020), (0.176, f - 0.013, 0.016), 'plastik_hitam', bevel=0.004)
    box((0.090, 0.002, 0.032), (0.176, f - 0.0262, 0.226), 'layar', bevel=0)
    for i, x in enumerate((0.150, 0.165, 0.187, 0.202)):
        box((0.008, 0.001, 0.016), (x, f - 0.0276, 0.234), 'lampu_putih', bevel=0)
    for r in range(4):
        for c in range(3):
            box((0.024, 0.003, 0.015), (0.146 + c * 0.030, f - 0.0270, 0.188 - r * 0.024), 'plastik_putih', bevel=0.001, seg=1)
    box((0.090, 0.004, 0.030), (0.176, f - 0.0272, 0.045), 'aluminium', bevel=0.0015, seg=1)
    xa, xb = -W / 2 + 0.001, 0.112
    dw, cx = xb - xa, (xa + xb) / 2
    parts = [box((0.045, 0.026, H - 0.020), (x, f - 0.014, 0.016), 'plastik_hitam', bevel=0.004) for x in (xa + 0.0225, xb - 0.0225)]
    parts += [box((dw - 0.086, 0.025, 0.040), (cx, f - 0.014, z), 'plastik_hitam', bevel=0.003) for z in (0.016, H - 0.044)]
    parts.append(box((dw - 0.086, 0.006, H - 0.090), (cx, f - 0.018, 0.052), 'layar', bevel=0))
    parts.append(tube([(xb - 0.020, f - 0.024, 0.060), (xb - 0.020, f - 0.046, 0.070), (xb - 0.020, f - 0.046, 0.226), (xb - 0.020, f - 0.024, 0.236)], 0.0055, 'krom', 8))
    moving('pintu', parts, (xa, f - 0.027, 0.016), axis=(0, 0, -1), range=(0, 100))
    collider((W, D, H))
    interact('panaskan', 'get_food', (0, -0.58, 0), 180, 'stand')


@asset('kulkas_1pintu', 'Kulkas 1 Pintu Retro', 'kulkas', price=2450000, styles=['kampung', 'klasik'], tags=['dapur', 'elektronik', 'makanan'],
       utilities=dict(watts=75), effects=dict(lapar=5, comfort=1, beauty=3), clearance=dict(front=0.7))
def kulkas_1pintu():
    W, H, yb, yf, m = 0.54, 1.16, 0.28, -0.20, 'cat_biru_langit'
    z0 = 0.075
    sh = prism(rounded_rect(W, H - z0, 0.055, 6, (0, (H + z0) / 2)), yb - yf, (0, (yb + yf) / 2, 0), m, plane='xz', bevel=0.012)
    cut(sh, box((0.45, 0.42, 0.98), (0, yf + 0.16, 0.125), bevel=0))
    uv_box(sh.data)
    L = 'plastik_putih'
    for s in (-1, 1):
        box((0.006, 0.366, 0.978), (s * 0.222, yf + 0.186, 0.126), L, bevel=0)
    for z in (0.126, 1.098):
        box((0.438, 0.366, 0.006), (0, yf + 0.186, z), L, bevel=0)
    box((0.438, 0.006, 0.97), (0, yf + 0.366, 0.13), L, bevel=0)
    # kotak pembeku kecil di atas
    box((0.436, 0.27, 0.008), (0, yf + 0.225, 0.905), 'aluminium', bevel=0)
    box((0.434, 0.012, 0.165), (0, yf + 0.095, 0.915), 'kaca_buram', bevel=0.003, seg=1)
    box((0.10, 0.008, 0.014), (0, yf + 0.086, 0.99), L, bevel=0.002, seg=1)
    for z in (0.33, 0.52, 0.71):                              # rak kawat
        for y in (yf + 0.095, yf + 0.355):
            cyl(0.0035, 0.436, (0, y, z), 'krom', 6, 0, axis='x')
        for i in range(11):
            cyl(0.0022, 0.262, (-0.20 + i * 0.04, yf + 0.225, z + 0.003), 'krom', 5, 0, axis='y')
    box((0.42, 0.24, 0.135), (0, yf + 0.225, 0.136), 'kaca_buram', bevel=0.008)
    for x, c in ((-0.13, 'daun_hijau'), (-0.02, 'plastik_merah'), (0.10, 'daun_muda')):
        sphere(0.045, (x, yf + 0.21, 0.19), c, (1.1, 1, 0.9), 10)
    pot(-0.10, yf + 0.23, 0.336, 0.085, 0.09)
    tub(0.15, 0.13, 0.07, 0.12, yf + 0.22, 0.527)
    bowl(-0.10, yf + 0.22, 0.527, 0.075, 0.055)
    for i in range(3):
        bottle(-0.15 + i * 0.08, yf + 0.22, 0.717, 0.030, 0.17, ('plastik_merah', 'bunga_kuning', 'daun_hijau')[i], 'plastik_putih', 10)
    for sx in (-1, 1):
        for y in (-0.13, 0.22):
            cyl(0.018, 0.080, (sx * 0.20, y, 0), 'krom', 12, r2=0.024)
    # pintu cembung bersudut bulat
    d = 0.060
    parts = [prism(rounded_rect(W - 0.002, H - z0 - 0.002, 0.055, 6, (0, (H + z0) / 2)), d, (0, yf - 0.006 - d / 2, 0), m, plane='xz', bevel=0.020)]
    parts.append(box((0.42, 0.014, 0.94), (0, yf - 0.002, 0.145), L, bevel=0.004, seg=1))
    parts.append(box((0.45, 0.008, 1.00), (0, yf - 0.0045, 0.115), 'karet_hitam', bevel=0))
    for z, items in ((0.24, (('plastik_putih', 0.24), ('air', 0.24), ('kayu_mahoni', 0.22))), (0.58, (('kaca_buram', 0.12), ('bunga_kuning', 0.13)))):
        parts.append(box((0.40, 0.075, 0.007), (0, yf + 0.040, z), L, bevel=0))
        parts.append(box((0.40, 0.004, 0.055), (0, yf + 0.0765, z), 'kaca_buram', bevel=0))
        for i, (c, h) in enumerate(items):
            parts += bottle(-0.11 + i * 0.10, yf + 0.040, z + 0.007, 0.031, h, c, 'plastik_biru', 10)
    ff = yf - 0.006 - d
    parts.append(tube([(-0.215, ff + 0.004, 0.70), (-0.215, ff - 0.028, 0.715), (-0.215, ff - 0.034, 0.80), (-0.215, ff - 0.028, 0.885), (-0.215, ff + 0.004, 0.90)], 0.009, 'krom', 10))
    parts.append(box((0.16, 0.005, 0.012), (0.10, ff - 0.001, 0.985), 'krom', bevel=0.002, seg=1))
    moving('pintu', parts, (W / 2 - 0.012, ff + 0.008, z0), axis=(0, 0, 1), range=(0, 108))
    collider((W, yb - ff, H), (0, (yb + ff) / 2, 0))
    snap('belakang', 'wall-back', (0, yb, 0))
    interact('ambil', 'get_food', (0, -0.66, 0), 180, 'stand')


@asset('blender_dapur', 'Blender Bumbu', price=425000, styles=['minimalis'], tags=['dapur', 'elektronik', 'memasak'], utilities=dict(watts=300), effects=dict(lapar=2), **KECIL)
def blender_dapur():
    loft([(rounded_rect(0.170, 0.170, 0.05, 4), 0.006), (rounded_rect(0.176, 0.176, 0.052, 4), 0.014), (rounded_rect(0.168, 0.168, 0.05, 4), 0.050), (rounded_rect(0.118, 0.118, 0.045, 4), 0.125), (rounded_rect(0.110, 0.110, 0.045, 4), 0.132)], material='plastik_merah')
    box((0.150, 0.150, 0.010), (0, 0, 0), 'karet_hitam', bevel=0.004)
    cyl(0.021, 0.014, (0, -0.083, 0.048), 'krom', 20, 0.003, rot=(-12, 0, 0), axis='y')
    box((0.006, 0.010, 0.030), (0, -0.092, 0.035), 'plastik_hitam', bevel=0.002, seg=1, rot=(-12, 0, 0))
    lathe([(0.050, 0.132), (0.052, 0.134), (0.052, 0.156), (0.046, 0.160), (0, 0.160)], material='plastik_hitam', seg=24)
    lathe([(0.044, 0.158), (0.052, 0.200), (0.062, 0.300), (0.066, 0.345), (0.063, 0.345), (0.058, 0.300), (0.048, 0.200), (0.040, 0.162), (0, 0.162)], material='kaca_bening', seg=24)
    lathe([(0, 0.166), (0.040, 0.166), (0.047, 0.204), (0.054, 0.262), (0, 0.266)], material='bunga_merah', seg=24)            # sambal
    tube([(0.060, 0, 0.325), (0.105, 0, 0.330), (0.112, 0, 0.310), (0.104, 0, 0.225), (0.092, 0, 0.205), (0.050, 0, 0.205)], 0.009, 'kaca_buram', 8)
    lathe([(0.060, 0.338), (0.069, 0.342), (0.069, 0.358), (0.062, 0.364), (0.030, 0.366), (0.030, 0.382), (0.024, 0.386), (0, 0.386)], material='plastik_hitam', seg=24)
    for i in range(5):
        box((0.014, 0.001, 0.0018), (-0.004, -0.0525 - i * 0.0018, 0.215 + i * 0.022), 'plastik_putih', bevel=0)


@asset('teko_listrik', 'Teko Listrik', price=275000, styles=['minimalis', 'scandinavian'], tags=['dapur', 'elektronik', 'minum'], utilities=dict(watts=600), effects=dict(comfort=1, beauty=1), **KECIL)
def teko_listrik():
    lathe([(0, 0), (0.082, 0), (0.086, 0.005), (0.084, 0.018), (0.070, 0.023), (0, 0.023)], material='plastik_hitam', seg=32)
    lathe([(0, 0.025), (0.076, 0.025), (0.080, 0.034), (0.079, 0.060), (0.071, 0.130), (0.064, 0.178), (0.061, 0.184), (0, 0.184)], material='stainless', seg=32, smooth=50)
    lathe([(0.0795, 0.036), (0.0815, 0.038), (0.0812, 0.050), (0.079, 0.052)], material='plastik_hitam', seg=32)
    lathe([(0.0615, 0.183), (0.060, 0.192), (0.040, 0.200), (0, 0.203)], material='plastik_hitam', seg=32)
    lathe([(0, 0), (0.008, 0), (0.008, 0.008), (0.015, 0.012), (0.012, 0.020), (0, 0.021)], (0, 0, 0.201), 'plastik_hitam', 12)
    # cerat
    prism([(-0.052, 0.132), (-0.052, 0.182), (-0.098, 0.186), (-0.101, 0.180), (-0.074, 0.146)], 0.034, (0, 0, 0), 'stainless', plane='yz', bevel=0.007)
    tube([(0, 0.056, 0.176), (0, 0.085, 0.188), (0, 0.120, 0.182), (0, 0.130, 0.155), (0, 0.124, 0.095), (0, 0.108, 0.060), (0, 0.074, 0.052)], 0.0115, 'plastik_hitam', 10)
    box((0.016, 0.020, 0.010), (0, 0.105, 0.193), 'plastik_merah', bevel=0.003, rot=(-18, 0, 0))
    tube(flex([(0.05, 0.06, 0.008), (0.10, 0.10, 0.004), (0.145, 0.085, 0.004), (0.15, 0.03, 0.004)], 3), 0.0035, 'plastik_hitam', 6)
    recenter((-0.032, 0, 0))


@asset('mesin_cuci_depan', 'Mesin Cuci Bukaan Depan', 'mesin_cuci', price=4200000, styles=['minimalis'], tags=['elektronik', 'cuci_baju', 'servis'],
       utilities=dict(watts=400, water=True, drain=True), effects=dict(kebersihan=6, comfort=2), clearance=dict(front=0.7))
def mesin_cuci_depan():
    W, D, H, zc = 0.60, 0.56, 0.85, 0.42
    f, m = -D / 2 + 0.02, 'baja_putih'
    b = box((W, D - 0.02, H - 0.015), (0, 0.01, 0.015), m, bevel=0.012, seg=3)
    cut(b, cyl(0.185, 0.40, (0, f + 0.15, zc), m, 40, 0, axis='y'))
    uv_box(b.data)
    # tabung: gelang karet, drum, sirip
    ring = lambda prof, mm, y, seg=36: lathe(prof, (0, y, zc), mm, seg, rot=(90, 0, 0))
    ring([(0.184, -0.03), (0.184, 0.002), (0.176, 0.006), (0.160, -0.004), (0.158, -0.03)], 'karet_hitam', f)
    ring([(0.183, -0.03), (0.183, -0.33), (0, -0.34)], 'stainless', f)
    for i in range(3):
        a = math.radians(90 + 120 * i)
        box((0.030, 0.26, 0.030), (0.166 * math.cos(a), f + 0.18, zc + 0.166 * math.sin(a) - 0.015), 'plastik_putih', bevel=0.008, seg=1)
    cushion((0.22, 0.20, 0.10), (0.01, f + 0.16, zc - 0.175), 'kain_biru', puff=0.6, seg=5)
    cushion((0.16, 0.14, 0.09), (-0.05, f + 0.15, zc - 0.10), 'kain_terakota', puff=0.6, seg=5, rot=(0, 0, 25))
    # panel atas
    box((W - 0.012, 0.012, 0.110), (0, f - 0.005, H - 0.128), 'plastik_putih', bevel=0.004)
    box((0.185, 0.012, 0.085), (-0.185, f - 0.011, H - 0.115), 'plastik_putih', bevel=0.004)
    box((0.07, 0.006, 0.010), (-0.185, f - 0.018, H - 0.110), 'plastik_hitam', bevel=0.002, seg=1)
    lathe([(0.036, 0), (0.036, 0.004), (0.029, 0.006), (0.027, 0.026), (0.023, 0.029), (0, 0.029)], (0.0, f - 0.010, H - 0.073), 'krom', 28, rot=(90, 0, 0))
    box((0.13, 0.003, 0.045), (0.150, f - 0.0115, H - 0.095), 'layar', bevel=0)
    for i, x in enumerate((0.112, 0.128, 0.152, 0.168)):
        box((0.009, 0.001, 0.020), (x, f - 0.0135, H - 0.083), 'lampu_putih', bevel=0)
    for i in range(3):
        cyl(0.0075, 0.006, (0.236 + 0.022 * (i % 2), f - 0.012, H - 0.055 - i * 0.018), 'plastik_hijau' if i == 0 else 'plastik_hitam', 12, 0.001, axis='y')
    box((0.12, 0.006, 0.055), (0.20, f - 0.002, 0.045), 'plastik_putih', bevel=0.002, seg=1)
    for sx in (-1, 1):
        for y in (-0.20, 0.22):
            cyl(0.022, 0.018, (sx * 0.24, y, 0), 'karet_hitam', 12)
    # pintu bundar kaca cembung
    df = f - 0.004
    parts = [ring([(0.150, 0), (0.212, 0), (0.216, 0.006), (0.208, 0.030), (0.186, 0.038), (0.160, 0.030), (0.150, 0.014), (0.150, 0)], 'krom', df),
             ring([(0.152, 0.016), (0.140, 0.004), (0.110, -0.045), (0, -0.060)], 'kaca_buram', df),
             box((0.020, 0.018, 0.085), (-0.196, df - 0.038, zc - 0.0425), 'plastik_hitam', bevel=0.005)]
    moving('pintu', parts, (0.222, df - 0.012, zc), axis=(0, 0, 1), range=(0, 115))
    collider((W, D, H))
    surface(-0.28, -0.22, 0.28, 0.26, H)
    snap('belakang', 'wall-back', (0, D / 2, 0))
    interact('cuci', 'laundry', (0, -0.62, 0), 180, 'stand')


# ================================================================ makan, minum, simpan

@asset('tudung_saji', 'Tudung Saji Rotan dan Lauk', 'perlengkapan_makan', placement='surface', price=185000, styles=['kampung', 'tropis'], tags=['makan', 'makanan', 'tradisional'],
       tri_budget=6000, effects=dict(lapar=4, beauty=4))
def tudung_saji():
    plates(-0.075, 0.055, 0, 0.095, 1)
    for i in range(4):                                       # tempe goreng
        box((0.052, 0.034, 0.012), (-0.095 + (i % 2) * 0.045, 0.040 + (i // 2) * 0.034, 0.016 + 0.004 * i), 'kayu_oak', bevel=0.003, seg=1, rot=(0, 6, i * 17))
    bowl(0.095, 0.045, 0, 0.075, 0.055, 'keramik_putih')
    cyl(0.062, 0.004, (0.095, 0.045, 0.040), 'daun_muda', 18, 0)
    for i in range(5):
        leaf(0.045, 0.022, (0.095 + 0.03 * math.cos(i * 1.25), 0.045 + 0.03 * math.sin(i * 1.25), 0.046), 'daun_hijau', rot=(0, 0, i * 77), seg=3, bend=0.1)
    bowl(0.010, -0.095, 0, 0.060, 0.045, 'keramik_putih')
    lathe([(0, 0.030), (0.048, 0.030), (0.030, 0.038), (0, 0.041)], (0.010, -0.095, 0), 'bunga_merah', 16)
    R, H = 0.215, 0.165
    prof = [(R * math.cos(a), H * math.sin(a) ** 0.92) for a in [math.radians(k) for k in (0, 10, 22, 36, 50, 64, 78)]]
    parts = [lathe([(r, z + 0.004) for r, z in prof] + [(0, H + 0.003)] + [(max(r - 0.005, 0), z) for r, z in reversed(prof)] + [prof[0][:1] + (0.004,)], material='rotan', seg=30, smooth=60)]
    for k in (0, 26, 50):                                    # gelang anyaman
        a = math.radians(k)
        r, z = R * math.cos(a) + 0.001, H * math.sin(a) ** 0.92 + 0.004
        parts.append(tube([(r * math.cos(t), r * math.sin(t), z) for t in [i * math.pi / 12 for i in range(24)]], 0.0048 if k else 0.0065, 'kain_terakota' if k == 26 else 'bambu', 6, closed=True))
    parts.append(lathe([(0, 0), (0.020, 0), (0.012, 0.010), (0.010, 0.018), (0.018, 0.028), (0.014, 0.038), (0, 0.041)], (0, 0, H + 0.002), 'kayu_jati', 14))
    moving('tudung', parts, (0, 0, 0), 'slide', (0, 0, 1), (0, 0.28))
    collider((0.43, 0.43, 0.20))
    interact('ambil', 'get_food', (0, -0.66, 0), 180, 'stand')


@asset('set_piring', 'Set Piring dan Mangkuk', 'perlengkapan_makan', placement='surface', price=225000, styles=['minimalis', 'scandinavian'], tags=['makan'], tri_budget=3000, effects=dict(beauty=2))
def set_piring():
    plates(-0.09, 0.02, 0, 0.125, 6, 'keramik_putih', 28)
    lathe([(0, 0), (0.05, 0), (0.088, 0.013), (0.088, 0.016), (0.05, 0.005), (0, 0.004)], (-0.09, 0.02, 0.042), 'cat_hijau_sage', 24)
    for i in range(3):
        bowl(0.115, 0.045, i * 0.018, 0.068, 0.058, 'cat_hijau_sage' if i == 2 else 'keramik_putih', 22)
    # wadah sendok garpu
    lathe([(0, 0), (0.032, 0), (0.036, 0.095), (0.0335, 0.095), (0.030, 0.005), (0, 0.005)], (0.10, -0.085, 0), 'kayu_oak', 18)
    for i in range(5):
        a = i * 1.257
        x, y = 0.10 + 0.017 * math.cos(a), -0.085 + 0.017 * math.sin(a)
        t = (9 * math.sin(a) * -1, 9 * math.cos(a), 0)
        cyl(0.0028, 0.145, (x, y, 0.008), 'stainless', 6, 0, rot=t)
        hx, hy = x + 0.158 * math.sin(math.radians(9)) * math.cos(a), y + 0.158 * math.sin(math.radians(9)) * math.sin(a)
        if i % 2:
            sphere(0.0125, (hx, hy, 0.168), 'stainless', (1, 0.35, 1.5), 8, rot=t)
        else:
            R = Matrix.Rotation(math.radians(t[1]), 3, 'Y') @ Matrix.Rotation(math.radians(t[0]), 3, 'X')
            box((0.018, 0.0022, 0.012), (hx, hy, 0.148), 'stainless', bevel=0, rot=t)
            for q in (-0.0072, 0, 0.0072):
                e = R @ Vector((q, 0, 0.011))
                box((0.0034, 0.0018, 0.026), (hx + e.x, hy + e.y, 0.148 + e.z), 'stainless', bevel=0, rot=t)


@asset('set_gelas', 'Set Gelas dan Teko Kaca', 'perlengkapan_makan', placement='surface', price=165000, styles=['minimalis', 'kampung'], tags=['minum'], tri_budget=3000, effects=dict(beauty=2, comfort=1))
def set_gelas():
    slab_top(0.42, 0.28, 0.010, 0, 'kayu_jati', 0.035, 0.003)
    band_pts = [(x, y, 0.016) for x, y in rounded_rect(0.41, 0.27, 0.033, 3)]
    tube(band_pts, 0.0065, 'kayu_jati', 6, closed=True)
    lathe([(0, 0), (0.050, 0), (0.060, 0.020), (0.062, 0.070), (0.044, 0.135), (0.040, 0.165), (0.050, 0.195), (0.047, 0.195), (0.037, 0.165), (0.041, 0.135), (0.058, 0.070), (0.055, 0.020), (0.045, 0.006), (0, 0.006)], (-0.105, 0.025, 0.010), 'kaca_bening', 24, smooth=60)
    lathe([(0, 0.008), (0.044, 0.008), (0.054, 0.022), (0.056, 0.070), (0.047, 0.105), (0, 0.105)], (-0.105, 0.025, 0.010), 'kayu_mahoni', 20)      # es teh
    tube(flex([(-0.152, 0.025, 0.190), (-0.185, 0.025, 0.172), (-0.186, 0.025, 0.110), (-0.164, 0.025, 0.075)], 3), 0.006, 'kaca_buram', 7)
    for i in range(4):
        x, y = 0.045 + (i % 2) * 0.090, 0.050 - (i // 2) * 0.095
        cup(x, y, 0.010, 0.032, 0.095, 'kaca_bening', 18)
        if i < 2:
            cyl(0.026, 0.055, (x, y, 0.018), 'kayu_mahoni', 14, 0, r2=0.0285)


@asset('termos_air', 'Termos Air Panas', 'perlengkapan_makan', placement='surface', price=125000, styles=['kampung', 'klasik'], tags=['minum', 'tradisional'], tri_budget=3000, effects=dict(comfort=1, beauty=2))
def termos_air():
    lathe([(0, 0), (0.060, 0), (0.064, 0.005), (0.064, 0.022), (0.060, 0.026)], material='krom', seg=32)
    lathe([(0.0605, 0.024), (0.0605, 0.225), (0.057, 0.245), (0.044, 0.268), (0.036, 0.276)], material='plastik_merah', seg=32, smooth=50)
    lathe([(0.0605, 0.150), (0.0618, 0.152), (0.0618, 0.166), (0.0605, 0.168)], material='krom', seg=32)
    lathe([(0.040, 0.268), (0.041, 0.272), (0.041, 0.286), (0.034, 0.292), (0, 0.292)], material='krom', seg=32)
    lathe([(0, 0.290), (0.036, 0.290), (0.037, 0.294), (0.034, 0.345), (0.029, 0.352), (0, 0.353)], material='krom', seg=32)
    tube([(0.057, 0, 0.238), (0.092, 0, 0.240), (0.102, 0, 0.215), (0.102, 0, 0.115), (0.092, 0, 0.090), (0.058, 0, 0.088)], 0.0075, 'plastik_hitam', 8)
    for k in range(6):                                        # bunga lukis sederhana di muka
        a = k * math.pi / 3
        cyl(0.0085, 0.003, (0.014 * math.cos(a), -0.0600, 0.092 + 0.014 * math.sin(a)), 'bunga_putih', 10, 0, axis='y')
    cyl(0.0075, 0.004, (0, -0.0605, 0.092), 'bunga_kuning', 10, 0, axis='y')
    cup(-0.110, -0.030, 0, 0.034, 0.055, 'keramik_putih', 18)
    tube([(-0.143, -0.030, 0.045), (-0.160, -0.030, 0.043), (-0.162, -0.030, 0.022), (-0.140, -0.030, 0.014)], 0.0038, 'keramik_putih', 6)


@asset('toples_kerupuk', 'Toples Kerupuk', 'perlengkapan_makan', placement='surface', price=78000, styles=['kampung', 'tropis'], tags=['makanan', 'camilan'], tri_budget=3000, effects=dict(lapar=2, beauty=2))
def toples_kerupuk():
    R, H = 0.120, 0.265
    lathe([(0, 0), (R - 0.012, 0), (R, 0.012), (R, H - 0.030), (R - 0.018, H - 0.006), (R - 0.018, H)], material='kaca_bening', seg=28, smooth=60)
    rnd = random.Random(7)
    for i in range(17):
        lv = i // 4
        a, r = i * 1.57 + lv * 0.7, 0.050 if i < 16 else 0
        z = 0.040 + lv * 0.050
        k = lathe([(0, 0.004), (0.022, 0), (0.044, 0.008), (0.046, 0.013), (0.022, 0.007), (0, 0.011)], (r * math.cos(a), r * math.sin(a), z), ('kertas', 'bunga_putih', 'kain_krem')[i % 3], 9,
                  rot=(rnd.uniform(35, 75), 0, math.degrees(a) + 90), smooth=60)
        k.name = 'kerupuk'
    lathe([(R - 0.014, H - 0.010), (R - 0.008, H - 0.008), (R - 0.008, H + 0.016), (R - 0.018, H + 0.026), (0.030, H + 0.034), (0, H + 0.034)], material='plastik_merah', seg=28)
    lathe([(0, 0), (0.010, 0), (0.010, 0.010), (0.022, 0.018), (0.018, 0.030), (0, 0.032)], (0, 0, H + 0.033), 'plastik_merah', 14)
    interact('camilan', 'get_food', (0, -0.62, 0), 180, 'stand')


@asset('rak_bumbu', 'Rak Bumbu Kayu 2 Tingkat', 'rak_dapur', placement='surface', price=155000, styles=['kampung', 'scandinavian'], tags=['dapur', 'bumbu'], tri_budget=3500, effects=dict(beauty=2, lapar=1))
def rak_bumbu():
    m = 'kayu_pinus'
    for s in (-1, 1):
        prism([(-0.075, 0), (0.075, 0), (0.075, 0.300), (0.045, 0.315), (0.010, 0.300), (-0.010, 0.215), (-0.075, 0.150)], 0.012, (s * 0.176, 0, 0), m, plane='yz', bevel=0.003, grain=2)
    for z in (0.012, 0.158):
        d = 0.146 if z < 0.1 else 0.085
        box((0.342, d, 0.010), (0, 0.075 - d / 2 - 0.004, z), m, bevel=0.001, seg=1, grain=0)
        y = 0.075 - d
        cyl(0.004, 0.342, (0, y + 0.003, z + 0.042), 'kayu_jati', 8, 0, axis='x')
    box((0.342, 0.008, 0.10), (0, 0.068, 0.20), m, bevel=0.001, seg=1, grain=0)
    isi = ('tanah', 'bunga_kuning', 'kain_terakota', 'pasir', 'daun_tua', 'kertas', 'kayu_mahoni', 'aspal')
    for i in range(8):
        x, up = -0.120 + (i % 4) * 0.080, i // 4
        y, z = (-0.028, 0.022) if not up else (0.034, 0.168)
        jar(x, y, z, 0.029, 0.082, isi[i], 'kayu_jati' if up else 'krom', 12, 0.55 + 0.08 * (i % 4))
        box((0.030, 0.0012, 0.022), (x, y - 0.0295, z + 0.028), 'kertas', bevel=0)


@asset('rak_piring_baja', 'Rak Piring Stainless', 'rak_dapur', placement='surface', price=235000, styles=['minimalis', 'kampung'], tags=['dapur', 'cuci_piring'], tri_budget=5500, effects=dict(kebersihan=2, beauty=1))
def rak_piring_baja():
    W, D = 0.46, 0.27
    prism(rounded_rect(W - 0.02, D - 0.01, 0.02, 4), 0.012, (0, 0, 0), 'plastik_hitam', plane='xy', bevel=0.003)
    for s in (-1, 1):                                          # rangka samping
        tube([(s * W / 2, -D / 2, 0.012), (s * W / 2, -D / 2, 0.10), (s * W / 2, -0.06, 0.225), (s * W / 2, -0.03, 0.36), (s * W / 2, D / 2 - 0.02, 0.36), (s * W / 2, D / 2, 0.34), (s * W / 2, D / 2, 0.012)], 0.0055, 'krom', 8)
    for y, z in ((-D / 2, 0.065), (D / 2, 0.065), (-D / 2, 0.10), (D / 2, 0.10), (-0.045, 0.265), (D / 2, 0.265), (-0.030, 0.36), (D / 2 - 0.02, 0.36)):
        cyl(0.0035, W, (0, y, z), 'krom', 6, 0, axis='x')
    n = 17
    for i in range(n):
        x = -W / 2 + W * (i + 1) / (n + 1)
        cyl(0.0018, D, (x, 0, 0.065), 'krom', 5, 0, axis='y')
        cyl(0.0018, D / 2 + 0.045, (x, (D / 2 - 0.045) / 2, 0.265), 'krom', 5, 0, axis='y')
        if i < 11:
            cyl(0.0016, 0.045, (x, 0.02, 0.066), 'krom', 5, 0)
    for i in range(6):
        x = -W / 2 + W * (i + 1.5) / (n + 1)
        lathe([(0, 0), (0.055, 0), (0.098, 0.012), (0.098, 0.015), (0.055, 0.004), (0, 0.004)], (x - 0.004, 0.02, 0.166), 'keramik_putih' if i % 3 else 'plastik_biru', 18, rot=(0, 84, 0))
    for i in range(2):                                          # mangkuk telungkup
        lathe([(0.058, 0), (0.060, 0.003), (0.046, 0.034), (0.026, 0.050), (0, 0.050)], (0.115 + i * 0.012, 0.025 - i * 0.012, 0.067 + i * 0.014), 'keramik_putih', 16)
    for i in range(4):
        lathe([(0.033, 0), (0.031, 0.002), (0.026, 0.088), (0, 0.088)], (-0.165 + i * 0.085, 0.045, 0.267), 'kaca_buram', 12)


@asset('tempat_sampah_injak', 'Tempat Sampah Injak', 'tempat_sampah', price=285000, styles=['minimalis', 'industrial'], tags=['dapur', 'kebersihan'], tri_budget=3500, effects=dict(kebersihan=3))
def tempat_sampah_injak():
    R, H = 0.145, 0.52
    lathe([(0, 0), (R + 0.004, 0), (R + 0.006, 0.006), (R + 0.004, 0.045), (R, 0.048)], material='plastik_hitam', seg=36)
    lathe([(R, 0.046), (R, H - 0.02), (R - 0.004, H - 0.016), (R - 0.008, H - 0.02), (R - 0.008, 0.06), (0, 0.058)], material='stainless', seg=36)
    lathe([(R - 0.010, H - 0.050), (R - 0.006, H - 0.012), (R + 0.004, H - 0.012), (R + 0.004, H - 0.020), (R + 0.001, H - 0.020)], material='plastik_hitam', seg=36)
    for i in range(3):
        cushion((0.11, 0.10, 0.06), (0.045 * math.cos(i * 2.1), 0.045 * math.sin(i * 2.1), H - 0.17), ('kertas', 'plastik_putih', 'daun_muda')[i], puff=0.6, seg=3, rot=(12 * i, 9, i * 50))
    # pedal
    box((0.070, 0.075, 0.010), (0, -R - 0.034, 0.012), 'plastik_hitam', bevel=0.004, rot=(8, 0, 0))
    box((0.030, 0.050, 0.030), (0, R + 0.006, H - 0.035), 'plastik_hitam', bevel=0.005)
    parts = [lathe([(0, H - 0.010), (R - 0.002, H - 0.010), (R + 0.005, H - 0.006), (R + 0.004, H + 0.006), (R - 0.020, H + 0.024), (R * 0.55, H + 0.036), (0, H + 0.040)], material='stainless', seg=36, smooth=50),
             cyl(0.007, 0.050, (0, R + 0.018, H + 0.004), 'plastik_hitam', 10, axis='x'), box((0.030, 0.026, 0.008), (0, R + 0.004, H - 0.002), 'plastik_hitam', bevel=0.002, seg=1)]
    moving('tutup', parts, (0, R + 0.018, H + 0.004), axis=(-1, 0, 0), range=(0, 78))
    collider((0.30, 0.30, H + 0.04))
