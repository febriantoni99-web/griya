"""Isi halaman: elemen air, memasak luar, alat kebun, dan perlengkapan rumah bagian luar."""
import math, random
from griya import *
from outdoor_perabot import cincin, pita_busur
from outdoor_tanaman import ATAS, Rimbun, V, lengkung, pot, rawat


def miring(p0, p1, r, material, seg=8, **kw):
    return tube([p0, p1], r, material, seg=seg, **kw)


def wadah(luar_bawah, luar_atas, tebal, h, loc, material, z0=0.0, r=0.03, geser=(0, 0), rot=ZERO, seg=4):
    """Bak terbuka berdinding: penampang persegi membulat (w, d) bawah dan atas. geser = pergeseran tengah sisi atas."""
    def pp(w, d, c=(0, 0)):
        return rounded_rect(w, d, r, seg, c)
    (w0, d0), (w1, d1) = luar_bawah, luar_atas
    k = tebal / h
    c1 = (geser[0] * k, geser[1] * k)
    return loft([(pp(w0, d0), z0), (pp(w1, d1, geser), z0 + h), (pp(w1 - 2 * tebal, d1 - 2 * tebal, geser), z0 + h),
                 (pp(w0 + (w1 - w0) * k - 2 * tebal, d0 + (d1 - d0) * k - 2 * tebal, c1), z0 + tebal)], loc, material, rot=rot, smooth=35)


# ---------------------------------------------------------------- air

@asset('kolam_ikan', 'Kolam Ikan Koi', 'kolam', placement='ground', price=3800000, styles=['tropis', 'klasik'],
       tags=['taman', 'ikan'], tri_budget=12000, effects=dict(hiburan=6, beauty=10))
def kolam_ikan():
    rnd = random.Random(17)

    def tepi(a, k=1.0):
        r = 1 + 0.09 * math.sin(2 * a + 0.6) + 0.05 * math.sin(3 * a + 2)
        return (1.02 * k * r * math.cos(a), 0.68 * k * r * math.sin(a))
    lingkar = lambda k, n=30: [tepi(math.tau * i / n, k) for i in range(n)]
    prism(lingkar(0.99), 0.15, material='batu_kali', plane='xy', bevel=0.01)
    prism(lingkar(0.93), 0.012, (0, 0, 0.148), 'air', plane='xy', bevel=0)
    n = 19
    for i in range(n):   # batu tepi
        a = math.tau * (i + rnd.uniform(-0.12, 0.12)) / n
        x, y = tepi(a, 0.99)
        w = rnd.uniform(0.26, 0.36)
        o = rock((w, w * rnd.uniform(0.65, 0.85), rnd.uniform(0.17, 0.27)), (x, y, -0.005), 'batu_kali' if i % 3 else 'batu_alam', seed=i, detail=2, amount=0.3)
        o.rotation_euler.z = a + math.pi / 2 + rnd.uniform(-0.3, 0.3)
    rb = Rimbun()
    z = 0.163
    for i, (x, y, a, b1, b2) in enumerate(((-0.42, 0.05, 20, 'cat_terakota', 'bunga_putih'), (-0.08, -0.3, 160, 'bunga_putih', 'cat_terakota'), (0.35, 0.0, 75, 'bunga_kuning', 'bunga_putih'), (0.02, 0.22, -35, 'cat_terakota', 'bunga_putih'))):
        d = V((math.cos(math.radians(a)), math.sin(math.radians(a)), 0))
        s = V((-d.y, d.x, 0))
        p = V((x, y, z))
        pts = [p + d * t + s * 0.018 * math.sin(t * 16 + i) for t in (0.12, 0.10, 0.05, -0.01, -0.07, -0.12)]
        rb.batang(pts[:4], 0.02, bahan=b1, seg=8, radii=[0.004, 0.018, 0.028, 0.026])
        rb.batang(pts[3:], 0.02, bahan=b2, seg=8, radii=[0.026, 0.017, 0.006])
        for k in (-1, 1):
            rb.helai(pts[-1] + d * 0.01, -d + s * k * 0.45, 0.075, 0.03, b2, luar=ATAS, baris=1)
            rb.helai(pts[2], s * k - d * 0.5, 0.05, 0.028, b2, luar=ATAS, baris=1)
    for i, (x, y, r) in enumerate(((0.5, 0.3, 0.13), (0.66, 0.12, 0.10), (0.34, 0.38, 0.09), (-0.58, -0.22, 0.12), (-0.42, -0.36, 0.085))):   # daun teratai bercelah
        a0 = i * 77
        ring = [V((x, y, z + 0.004))] + [V((x + r * math.cos(math.radians(a0 + 25 + 310 * j / 12)), y + r * math.sin(math.radians(a0 + 25 + 310 * j / 12)), z + 0.008)) for j in range(13)]
        rb.tambah(ring, [ATAS] * 14, [(0, j, j + 1) for j in range(1, 13)], [(v.x, v.y) for v in ring], 'daun_hijau' if i % 2 else 'daun_muda')
    for x, y in ((0.52, 0.3), (-0.56, -0.24)):
        for m, (k, r) in enumerate(((1.0, 0.07), (0.55, 0.06))):
            rb.bunga(V((x, y, z + 0.02 + 0.012 * m)), ATAS, r, 'bunga_merah' if x > 0 else 'bunga_putih', rnd, n=8, buka=k, lebar=0.5, inti='bunga_kuning' if m else None)
    for x, y in ((-0.72, 0.42), (0.82, -0.36)):   # rumput air di sela batu
        for j in range(13):
            a = rnd.uniform(0, math.tau)
            rb.helai(V((x, y, 0.08)), V((math.cos(a) * 0.4, math.sin(a) * 0.4, 1)), rnd.uniform(0.28, 0.5), 0.022, 'daun_hijau' if j % 3 else 'daun_muda', atas=V((-math.cos(a), -math.sin(a), 0.2)),
                     baris=3, lengkung=0.45, luar=ATAS, halus=0.5)
    # pancuran bambu
    x, y = 0.12, 0.66
    miring((x, y + 0.1, 0), (x, y + 0.1, 0.62), 0.032, 'bambu', 10)
    miring((x, y + 0.2, 0.60), (x, y - 0.24, 0.50), 0.024, 'bambu', 10)
    for k in range(3):
        cincin((x, y + 0.1, 0.545 + k * 0.014), 0.036, 0.006, 'kulit_pohon', 10, seg=4)
    rb.batang([V((x, y - 0.235, 0.495)), V((x, y - 0.27, 0.47)), V((x, y - 0.29, 0.38)), V((x, y - 0.30, z))], 0.011, 0.007, 'air', seg=6)
    rb.jadi(satu=True)
    for r in (0.05, 0.095):
        cincin((x, y - 0.30, z + 0.001), r, 0.004, 'air', 16, seg=4)
    collider((2.2, 1.5, 0.3))
    interact('rawat', ['relax', 'garden'], (0, -1.08, 0), 180, 'stand')


@asset('air_mancur_gentong', 'Air Mancur Gentong', 'kolam', placement='ground', price=1950000, styles=['tropis', 'klasik'],
       tags=['taman', 'dekorasi'], tri_budget=9000, utilities=dict(watts=25), effects=dict(hiburan=4, beauty=9))
def air_mancur_gentong():
    rnd = random.Random(3)
    lathe([(0, 0), (0.46, 0), (0.48, 0.015), (0.50, 0.17), (0.53, 0.2), (0.53, 0.235), (0.515, 0.245), (0.455, 0.245), (0.44, 0.23), (0.42, 0.1), (0, 0.1)], material='batu_alam', seg=36)
    lathe([(0, 0.17), (0.432, 0.17), (0.432, 0.176), (0, 0.176)], material='air', seg=32)
    for i in range(20):
        a, r = i * 2.4, 0.25 + 0.15 * rnd.random()
        s = rnd.uniform(0.035, 0.06)
        sphere(s, (r * math.cos(a), r * math.sin(a), 0.135 + 0.02 * rnd.random()), ('koral', 'batu_kali', 'kertas')[i % 3], scale=(1.2, 0.9, 0.6), seg=8, rot=(0, 0, i * 40))
    cyl(0.17, 0.12, (0, 0, 0.1), 'batu_alam', seg=20, bevel=0.012)
    prof = [(0.12, 0), (0.135, 0.01), (0.2, 0.12), (0.243, 0.26), (0.24, 0.36), (0.19, 0.47), (0.135, 0.525), (0.125, 0.55), (0.15, 0.575), (0.17, 0.585), (0.172, 0.605), (0.155, 0.612)]
    lathe([(0, 0)] + prof + [(0.13, 0.60), (0.11, 0.56), (0, 0.55)], (0, 0, 0.21), 'cat_terakota', 36)
    for z, r in ((0.30, 0.2445), (0.33, 0.2425), (0.44, 0.207)):
        cincin((0, 0, 0.21 + z), r, 0.006, 'cat_terakota', 30, seg=5)
    lathe([(0, 0.603), (0.148, 0.6), (0.148, 0.606), (0.05, 0.614), (0, 0.63)], (0, 0, 0.21), 'air', 24)
    # kubah semburan dan tirai air yang mengikuti badan gentong
    rb = Rimbun()
    for i in range(7):
        a = math.tau * i / 7
        d = V((math.cos(a), math.sin(a), 0))
        rb.batang([V((0, 0, 0.83)), d * 0.03 + ATAS * 0.93, d * 0.07 + ATAS * 0.945, d * 0.115 + ATAS * 0.90, d * 0.135 + ATAS * 0.82], 0.008, 0.005, 'air', seg=5)
    luar = [(0.172, 0.612), (0.183, 0.59), (0.178, 0.56)] + [(r + 0.012, z) for r, z in reversed(prof[2:7])] + [(0.18, 0.03), (0.2, -0.035)]
    for k in range(5):
        a0 = k * 72 + 20 + rnd.uniform(-10, 10)
        verts, nor, uvs, faces = [], [], [], []
        for i, (r, z) in enumerate(luar):
            w = 15 + 4 * math.sin(i * 1.5 + k) - i
            for j in range(4):
                a = math.radians(a0 + w * (j / 3 - 0.5) * 2)
                d = V((math.cos(a), math.sin(a), 0))
                verts.append(d * (r + 0.004 * (j in (1, 2))) + ATAS * (0.21 + z))
                nor.append((d + ATAS * 0.2).normalized())
                uvs.append((r * a, z))
                if i and j < 3:
                    q = 4 * i + j
                    faces.append((q - 4, q - 3, q + 1, q))
        rb.tambah(verts, nor, faces, uvs, 'air')
    for i in range(16):   # paku-pakuan kecil di kaki
        a = 200 + (i % 8) * 9
        c = V((0.42 * math.cos(math.radians(230)), 0.42 * math.sin(math.radians(230)), 0.17))
        rb.helai(c, V((math.cos(i * 2.4) * 0.8, math.sin(i * 2.4) * 0.8, 0.9)), 0.2 + 0.05 * (i % 3), 0.035, 'daun_hijau' if i % 3 else 'daun_muda', baris=3, lengkung=0.5, luar=ATAS, halus=0.5)
    rb.jadi(satu=True)
    collider((1.0, 1.0, 0.8))
    interact('nikmati', ['relax'], (0, -0.95, 0), 180, 'stand')


@asset('tangga_kolam', 'Tangga Kolam Renang', 'kolam', placement='ground', price=2650000, styles=['minimalis', 'klasik'],
       tags=['kolam_renang'], tri_budget=5000, effects=dict(), thumb_el=10)
def tangga_kolam():
    for s in (-1, 1):
        x = s * 0.25
        tube([(x, 0.34, 0), (x, 0.34, 0.42)] + [(x, 0.12 + 0.22 * math.cos(math.radians(a)), 0.55 + 0.22 * math.sin(math.radians(a)) * 1.1) for a in range(10, 171, 20)] + [(x, -0.115, 0.42), (x, -0.13, 0.1), (x, -0.13, -1.02), (x, -0.10, -1.10)],
             0.0215, 'stainless', seg=12)
        lathe([(0.021, 0), (0.048, 0), (0.05, 0.006), (0.036, 0.018), (0.024, 0.024)], (x, 0.34, 0), 'stainless', 20)
        cyl(0.03, 0.03, (x, -0.085, -1.10), 'karet_hitam', seg=14, axis='y')
        for a in (0, 120, 240):
            cyl(0.005, 0.005, (x + 0.038 * math.cos(math.radians(a)), 0.34 + 0.038 * math.sin(math.radians(a)), 0.008), 'krom', seg=6, bevel=0.001)
    for i in range(4):
        z = -0.18 - i * 0.255
        box((0.49, 0.085, 0.026), (0, -0.13, z), 'stainless', bevel=0.007)
        for k in range(4):
            box((0.40, 0.007, 0.004), (0, -0.158 + k * 0.019, z + 0.0255), 'plastik_hitam', bevel=0.001, seg=1)
    collider((0.56, 0.12, 0.8), (0, 0.34, 0))


@asset('pancuran_luar', 'Pancuran Mandi Luar', 'shower_luar', placement='ground', price=3150000, styles=['tropis', 'minimalis'],
       tags=['mandi', 'kolam', 'taman'], tri_budget=8000, utilities=dict(water=True, drain=True), effects=dict(kebersihan=6, comfort=3, beauty=4), clearance=dict(front=0.6))
def pancuran_luar():
    box((1.0, 1.05, 0.05), (0, 0, 0), 'koral', bevel=0.01)
    for s in (-1, 1):
        box((0.05, 1.05, 0.075), (s * 0.5, 0, 0), 'beton_halus', bevel=0.008)
        box((1.05, 0.05, 0.075), (0, s * 0.5, 0), 'beton_halus', bevel=0.008)
    for i in range(7):   # alas kaki kayu
        box((0.62, 0.066, 0.022), (0, -0.30 + i * 0.082, 0.066), 'dek_kayu', bevel=0.004, seg=1)
    for s in (-1, 1):
        box((0.04, 0.56, 0.018), (s * 0.22, -0.054, 0.049), 'dek_kayu', bevel=0.003, seg=1)
        box((0.07, 0.07, 2.16), (s * 0.44, 0.42, 0.05), 'kayu_jati', bevel=0.006)
        box((0.085, 0.085, 0.02), (s * 0.44, 0.42, 2.21), 'kayu_jati', bevel=0.006)
    for i in range(16):   # dinding bilah mendatar bercelah
        box((0.82, 0.024, 0.105), (0, 0.42, 0.17 + i * 0.125), 'kayu_jati', bevel=0.004, seg=1)
    xk = 0.0
    tube([(xk, 0.375, 0.95), (xk, 0.375, 2.12), (xk, 0.36, 2.19), (xk, 0.30, 2.225), (xk, 0.0, 2.225), (xk, -0.03, 2.215), (xk, -0.04, 2.18)], 0.0125, 'stainless', seg=12)
    lathe([(0, 0), (0.118, 0), (0.122, 0.004), (0.12, 0.01), (0.03, 0.02), (0.022, 0.045), (0, 0.045)], (xk, -0.04, 2.135), 'stainless', 32)
    lathe([(0, -0.002), (0.106, -0.002), (0.106, 0.001), (0, 0.001)], (xk, -0.04, 2.135), 'plastik_hitam', 28)
    for z in (1.35, 2.0):
        box((0.035, 0.035, 0.022), (xk, 0.392, z), 'stainless', bevel=0.004)
    box((0.20, 0.045, 0.05), (xk, 0.372, 0.94), 'stainless', bevel=0.012, seg=3)
    for s, m in ((-1, 'plastik_merah'), (1, 'plastik_biru')):
        lathe([(0, 0), (0.026, 0), (0.028, 0.01), (0.024, 0.036), (0, 0.04)], (s * 0.115, 0.372, 0.965), 'stainless', 16, rot=(0, s * 90, 0))
        cyl(0.008, 0.003, (s * 0.157, 0.372, 0.965), m, seg=10, axis='x', bevel=0.0005)
    tube([(xk, 0.35, 0.955), (xk, 0.28, 0.955), (xk, 0.262, 0.94), (xk, 0.26, 0.90)], 0.011, 'stainless', seg=10)
    box((0.3, 0.11, 0.018), (0.22, 0.352, 1.24), 'kayu_jati', bevel=0.004)
    lathe([(0, 0), (0.026, 0), (0.028, 0.01), (0.028, 0.11), (0.012, 0.125), (0.012, 0.145), (0, 0.145)], (0.14, 0.35, 1.258), 'kaca_buram', 16)
    box((0.075, 0.05, 0.022), (0.28, 0.345, 1.258), 'kain_hijau', bevel=0.009, seg=3)
    for x in (-0.34, -0.24):
        tube([(x, 0.41, 1.72), (x, 0.355, 1.71), (x, 0.345, 1.735)], 0.007, 'stainless', seg=7)
    sheet(0.26, 0.62, (-0.29, 0.352, 1.10), 'kain_putih', waves=2, depth=0.014, thickness=0.008, seg_per_wave=6, rows=5, seed=4)
    lathe([(0, 0), (0.045, 0), (0.045, 0.006), (0, 0.006)], (0.3, -0.36, 0.049), 'stainless', 18)
    snap('air', 'air', (xk, 0.42, 0.95), (0, 1, 0))
    interact('mandi', ['shower'], (0, -0.04, 0.088), 0, 'stand', approach=(0, -0.82))
    collider((0.98, 0.1, 2.2), (0, 0.42, 0))


@asset('bak_cuci_luar', 'Bak Cuci Tangan Luar', 'wastafel_luar', placement='ground', price=1250000, styles=['kampung', 'tropis'],
       tags=['cuci', 'taman'], tri_budget=8000, utilities=dict(water=True, drain=True), effects=dict(kebersihan=5, beauty=3), clearance=dict(front=0.6))
def bak_cuci_luar():
    box((0.74, 0.44, 0.66), (0, 0.02, 0), 'bata_merah', bevel=0.006, grain=2)
    box((0.80, 0.50, 0.05), (0, 0.02, 0), 'beton_halus', bevel=0.01)
    s = box((0.92, 0.56, 0.17), (0, 0, 0.66), 'teraso', bevel=0.014, seg=3)
    cut(s, box((0.56, 0.34, 0.2), (-0.10, -0.03, 0.70), 'teraso', bevel=0.05, seg=4))
    uv_box(s.data)
    for i in range(4):    # papan gilas di sisi kanan
        box((0.012, 0.32, 0.01), (0.27 + i * 0.045, -0.03, 0.826), 'teraso', bevel=0.004, seg=1)
    lathe([(0, 0), (0.028, 0), (0.032, 0.003), (0.03, 0.006), (0.02, 0.004), (0, 0.004)], (-0.10, -0.03, 0.701), 'stainless', 18)
    box((0.92, 0.07, 0.34), (0, 0.245, 0.82), 'bata_merah', bevel=0.006, grain=2)
    box((0.96, 0.10, 0.035), (0, 0.245, 1.16), 'teraso', bevel=0.01)
    # keran kuningan
    lathe([(0, 0), (0.03, 0), (0.032, 0.006), (0.016, 0.012), (0, 0.012)], (-0.10, 0.21, 1.02), 'kuningan', 16, rot=(90, 0, 0))
    tube([(-0.10, 0.21, 1.02), (-0.10, 0.10, 1.02), (-0.10, 0.075, 1.01), (-0.10, 0.068, 0.975)], 0.012, 'kuningan', seg=10, radii=[0.012, 0.014, 0.012, 0.011])
    cyl(0.011, 0.05, (-0.10, 0.125, 1.022), 'kuningan', seg=10)
    box((0.075, 0.014, 0.010), (-0.10, 0.125, 1.068), 'kuningan', bevel=0.004)
    # sabun, gayung, ember
    lathe([(0, 0), (0.05, 0), (0.06, 0.012), (0.055, 0.012), (0.046, 0.005), (0, 0.005)], (0.32, 0.15, 0.83), 'keramik_putih', 18)
    box((0.07, 0.045, 0.024), (0.32, 0.15, 0.836), 'kain_hijau', bevel=0.01, seg=3)
    x, y = 0.60, -0.02
    lathe([(0, 0), (0.105, 0), (0.115, 0.01), (0.145, 0.25), (0.155, 0.255), (0.155, 0.268), (0.14, 0.268), (0.112, 0.02), (0, 0.02)], (x, y, 0), 'plastik_biru', 26)
    lathe([(0, 0.2), (0.132, 0.2), (0.132, 0.204), (0, 0.204)], (x, y, 0), 'air', 20)
    tube(arc((x, y - 0.01, 0.262), 0.15, 0, -180, 10, 'xy'), 0.004, 'stainless', seg=6)
    lathe([(0, 0), (0.05, 0), (0.062, 0.10), (0.066, 0.102), (0.066, 0.108), (0.059, 0.108), (0.047, 0.006), (0, 0.006)], (x - 0.02, y + 0.02, 0.185), 'plastik_merah', 18, rot=(18, 0, 20))
    tube([(x - 0.06, y - 0.02, 0.285), (x - 0.13, y - 0.10, 0.315), (x - 0.17, y - 0.15, 0.32)], 0.009, 'plastik_merah', seg=7)
    snap('air', 'air', (-0.10, 0.28, 1.0), (0, 1, 0))
    interact('cuci', ['wash_hands', 'wash_dishes'], (-0.10, -0.55, 0), 180, 'stand', approach=(-0.10, -0.55))
    collider((0.92, 0.56, 1.1))


# ---------------------------------------------------------------- memasak & api

@asset('panggangan_sate', 'Panggangan Sate Arang', 'panggangan', placement='ground', price=385000, styles=['kampung', 'industrial'],
       tags=['memasak', 'taman'], tri_budget=9000, effects=dict(hiburan=5, lapar=4), clearance=dict(front=0.6))
def panggangan_sate():
    rnd = random.Random(5)
    L, W, z = 0.92, 0.24, 0.72
    for s in (-1, 1):
        for t in (-1, 1):
            tube([(s * 0.47, t * 0.17, 0), (s * 0.40, t * 0.10, z + 0.02)], 0.011, 'baja_hitam', seg=8)
        tube([(s * 0.448, -0.148, 0.22), (s * 0.448, 0.148, 0.22)], 0.007, 'baja_hitam', seg=6)
        box((0.012, W, 0.15), (s * L / 2, 0, z), 'baja_hitam', bevel=0.003)
        box((L, 0.010, 0.15), (0, s * (W / 2 - 0.005), z), 'baja_hitam', bevel=0.003)
        box((L + 0.03, 0.022, 0.012), (0, s * (W / 2 - 0.004), z + 0.146), 'baja_hitam', bevel=0.003)
        tube([(s * (L / 2 + 0.005), -0.05, z + 0.09), (s * (L / 2 + 0.05), -0.05, z + 0.09), (s * (L / 2 + 0.05), 0.05, z + 0.09), (s * (L / 2 + 0.005), 0.05, z + 0.09)], 0.007, 'kayu_oak', seg=7)
        for i in range(7):
            cyl(0.011, 0.004, (-0.36 + i * 0.12, s * (W / 2 + 0.001), z + 0.045), 'plastik_hitam', seg=10, axis='y', bevel=0)
    box((L, W, 0.012), (0, 0, z), 'baja_hitam', bevel=0.002)
    box((0.88, 0.30, 0.018), (0, 0, 0.215), 'kayu_jati', bevel=0.004)
    for i in range(46):   # arang, sebagian membara
        k = rnd.uniform(0.028, 0.045)
        box((k * 1.3, k, k * 0.8), (rnd.uniform(-0.42, 0.42), rnd.uniform(-0.09, 0.09), z + 0.03 + 0.03 * rnd.random()), 'bunga_merah' if i % 6 == 0 else 'lampu_hangat' if i % 6 == 3 else 'karet_hitam',
            bevel=0.004, seg=1, rot=(rnd.uniform(-25, 25), rnd.uniform(-25, 25), rnd.uniform(0, 180)))
    for i in range(10):   # tusuk sate
        x = -0.40 + i * 0.066
        tube([(x, -0.215, z + 0.166), (x + 0.004, 0.135, z + 0.163)], 0.0028, 'bambu', seg=5)
        for j in range(4):
            box((0.026, 0.038, 0.021), (x + rnd.uniform(-0.003, 0.003), -0.078 + j * 0.048, z + 0.152), 'kulit_coklat' if (i + j) % 4 else 'kayu_mahoni', bevel=0.007, seg=1, rot=(0, rnd.uniform(-12, 12), 0))
    # kipas anyam, piring, dan mangkuk bumbu di rak bawah
    prism([(0.115 * math.cos(math.radians(a)) * 1.05, 0.05 + 0.115 * math.sin(math.radians(a))) for a in range(-35, 216, 14)], 0.006, (0.34, -0.01, z + 0.163), 'rotan', plane='xy', bevel=0.001, rot=(0, 0, 25))
    tube([(0.34 + 0.115, -0.24, z + 0.166), (0.315, 0.03, z + 0.168)], 0.007, 'bambu', seg=7)
    lathe([(0, 0), (0.07, 0), (0.105, 0.016), (0.103, 0.019), (0.068, 0.005), (0, 0.005)], (-0.2, 0, 0.233), 'keramik_putih', 22)
    lathe([(0, 0), (0.035, 0), (0.06, 0.04), (0.056, 0.04), (0.033, 0.006), (0, 0.006)], (0.08, 0.02, 0.233), 'keramik_putih', 18)
    lathe([(0, 0.026), (0.047, 0.026), (0, 0.030)], (0.08, 0.02, 0.233), 'kulit_coklat', 16)
    lathe([(0, 0), (0.026, 0), (0.028, 0.008), (0.028, 0.10), (0.012, 0.125), (0.012, 0.15), (0, 0.15)], (0.25, 0.03, 0.233), 'plastik_hitam', 14)
    interact('bakar', ['cook'], (0, -0.52, 0), 180, 'stand', approach=(0, -0.55))
    collider((1.0, 0.36, 0.9))


@asset('tungku_api', 'Tungku Api Unggun', 'perapian', placement='ground', price=950000, styles=['tropis', 'industrial'],
       tags=['taman', 'api'], tri_budget=9000, effects=dict(hiburan=6, comfort=4, beauty=6))
def tungku_api():
    rnd = random.Random(7)
    n = 11
    for i in range(n):
        a = math.tau * i / n
        o = rock((0.27, 0.20, 0.21 + 0.04 * rnd.random()), (0.41 * math.cos(a), 0.41 * math.sin(a), -0.004), 'batu_alam' if i % 3 else 'batu_kali', seed=i + 40, detail=2, amount=0.24)
        o.rotation_euler.z = a + math.pi / 2
    lathe([(0, 0), (0.36, 0), (0.34, 0.03), (0.2, 0.055), (0, 0.065)], material='pasir', seg=24)
    for i in range(6):   # kayu disusun tenda
        a = math.tau * i / 6 + 0.3
        c, s = math.cos(a), math.sin(a)
        tube([(0.27 * c, 0.27 * s, 0.055), (0.13 * c, 0.13 * s, 0.20), (-0.02 * c, -0.02 * s, 0.37)], 0.034, 'kulit_pohon', seg=8, radii=[0.037, 0.034, 0.028])
        cyl(0.030, 0.004, (0.275 * c, 0.275 * s, 0.036), 'kayu_pinus', seg=8, bevel=0, rot=(0, -42, math.degrees(a)))
    for i in range(12):
        a = rnd.uniform(0, math.tau)
        r = rnd.uniform(0.02, 0.2)
        box((0.05, 0.035, 0.03), (r * math.cos(a), r * math.sin(a), 0.055), 'lampu_hangat' if i % 3 == 0 else 'karet_hitam', bevel=0.006, seg=1, rot=(rnd.uniform(-20, 20), 0, rnd.uniform(0, 180)))
    rb = Rimbun()
    for i in range(9):   # lidah api
        a, r = i * 2.4, 0.035 * math.sqrt(i)
        p = V((r * math.cos(a), r * math.sin(a), 0.09))
        h = 0.50 - 0.036 * i
        g = V((math.cos(a + 1.5), math.sin(a + 1.5), 0)) * 0.03
        rb.batang([p, p + ATAS * h * 0.22 + g * 0.4, p + ATAS * h * 0.5 - g * 0.7, p + ATAS * h * 0.78 + g * 0.6, p + ATAS * h], 0.05, bahan='lampu_hangat' if i % 3 else 'bunga_kuning', seg=7,
                  radii=[k * (1.1 - 0.05 * i) for k in (0.030, 0.058, 0.043, 0.02, 0.002)])
    rb.jadi(satu=True)
    light('point', '#ff9a4a', 850, (0, 0, 0.5), 7)
    for i, (x, y, f) in enumerate(((0, -0.92, 180), (0.92, 0, 270), (-0.92, 0, 90))):
        interact(f'hangat{i + 1}', ['relax', 'chat'], (x, y, 0), f, 'stand')
    collider((0.98, 0.98, 0.5))


# ---------------------------------------------------------------- rumah tangga luar

def _kaus(w, h, loc, material, rnd):
    k = w / 2
    pts = [(-k * 0.62, 0), (k * 0.62, 0), (k * 0.60, h * 0.62), (k * 0.94, h * 0.55), (k * 1.08, h * 0.78), (k * 0.58, h * 0.985), (k * 0.26, h), (k * 0.14, h * 0.93), (0, h * 0.905),
           (-k * 0.14, h * 0.93), (-k * 0.26, h), (-k * 0.58, h * 0.985), (-k * 1.08, h * 0.78), (-k * 0.94, h * 0.55), (-k * 0.60, h * 0.62)]
    return prism(pts, 0.016, loc, material, plane='xz', bevel=0, smooth=50, rot=(rnd.uniform(-3, 3), 0, 0))


@asset('jemuran_baju', 'Jemuran Baju Lipat', 'jemuran', placement='ground', price=325000, styles=['kampung', 'minimalis'],
       tags=['cuci', 'jemur'], tri_budget=11000, effects=dict(kebersihan=3), clearance=dict(front=0.6))
def jemuran_baju():
    rnd = random.Random(9)
    W, H = 1.55, 1.42
    for s in (-1, 1):
        x = s * W / 2
        for t in (-1, 1):
            tube([(x, t * 0.36, 0.01), (x, -t * 0.27, H)], 0.0125, 'stainless', seg=10)
            cyl(0.018, 0.03, (x, t * 0.36, 0), 'plastik_hitam', seg=12)
        tube([(x, -0.27, H), (x, 0.27, H)], 0.0105, 'stainless', seg=8)
        cyl(0.012, 0.03, (x, 0, 0.815), 'plastik_hitam', seg=12, axis='x')
        tube([(x, -0.31, 0.12), (x, 0.31, 0.12)], 0.008, 'stainless', seg=7)
    rel = [-0.27, -0.09, 0.09, 0.27]
    for y in rel:
        tube([(-W / 2, y, H), (W / 2, y, H)], 0.008, 'stainless', seg=8)
    tube([(-W / 2, 0.31, 0.12), (W / 2, 0.31, 0.12)], 0.009, 'stainless', seg=8)

    def lipat(x, y, w, h1, h2, m, sd):   # kain dilipat melewati palang
        sheet(w, h1, (x, y - 0.018, H - h1 + 0.004), m, waves=2, depth=0.009, thickness=0.004, seg_per_wave=6, rows=5, flare=0.6, seed=sd)
        sheet(w, h2, (x, y + 0.018, H - h2 + 0.004), m, waves=2, depth=0.009, thickness=0.004, seg_per_wave=6, rows=5, flare=0.6, seed=sd + 1)
        tube([(x - w / 2, y, H + 0.006), (x + w / 2, y, H + 0.006)], 0.0195, m, seg=8)
    lipat(-0.40, -0.27, 0.56, 0.86, 0.7, 'kain_batik', 1)
    lipat(0.42, 0.09, 0.46, 0.66, 0.60, 'kain_putih', 5)
    lipat(-0.30, 0.27, 0.62, 0.78, 0.74, 'kain_terakota', 8)
    for x, y, m in ((0.14, -0.27, 'kain_biru'), (0.55, -0.27, 'kain_krem'), (-0.42, -0.09, 'kain_hijau')):   # kaus pada gantungan
        _kaus(0.40, 0.52, (x, y, H - 0.60), m, rnd)
        tube([(x - 0.16, y, H - 0.10), (x, y, H - 0.045), (x + 0.16, y, H - 0.10)], 0.006, 'plastik_biru', seg=6)
        tube([(x, y, H - 0.05), (x, y, H - 0.015), (x + 0.012, y, H + 0.012), (x, y, H + 0.02), (x - 0.012, y, H + 0.012)], 0.0028, 'stainless', seg=5)
    for i in range(4):
        x = 0.0 + i * 0.09
        prism([(-0.03, 0), (0.03, 0.0), (0.03, 0.17), (-0.03, 0.17), (-0.03, 0.06), (-0.075, 0.05), (-0.08, 0.012)], 0.012, (x, 0.27 if i > 1 else -0.09, H - 0.185), 'kain_abu' if i % 2 else 'kain_putih', bevel=0)
        box((0.012, 0.022, 0.05), (x, 0.27 if i > 1 else -0.09, H - 0.03), 'plastik_merah', bevel=0.003, seg=1)
    interact('jemur', ['laundry'], (0, -0.72, 0), 180, 'stand')
    collider((1.6, 0.74, 1.45))


def _roda(x, r=0.325, jari=14):
    cincin((x, 0, r), r - 0.017, 0.017, 'karet_hitam', 30, 'xz', seg=8)
    cincin((x, 0, r), r - 0.038, 0.010, 'stainless', 30, 'xz', seg=6)
    cyl(0.02, 0.075, (x, 0, r), 'stainless', seg=12, axis='y')
    for i in range(jari):
        a = math.tau * i / jari
        s = 0.028 * (1 if i % 2 else -1)
        tube([(x + 0.016 * math.cos(a), s, r + 0.016 * math.sin(a)), (x + (r - 0.04) * math.cos(a), 0, r + (r - 0.04) * math.sin(a))], 0.0016, 'stainless', seg=3)


@asset('sepeda_jengki', 'Sepeda Jengki Keranjang', 'sepeda', placement='ground', price=1350000, styles=['kampung', 'klasik'],
       tags=['kendaraan', 'olahraga'], tri_budget=11000, effects=dict(hiburan=8, beauty=3), clearance=dict(front=0.5))
def sepeda_jengki():
    r, xb, xd = 0.325, -0.54, 0.53       # roda belakang & depan
    cat, bb = 'plastik_hijau', (-0.07, 0, 0.28)
    _roda(xb)
    _roda(xd)
    kepala0, kepala1 = (0.335, 0, 0.60), (0.295, 0, 0.80)
    sadel = (-0.21, 0, 0.72)
    tube([kepala0, kepala1], 0.021, cat, seg=12)
    tube([(0.33, 0, 0.625), (0.20, 0, 0.46), (0.06, 0, 0.33), bb], 0.017, cat, seg=10)       # pipa bawah melengkung
    tube([(0.303, 0, 0.765), (0.16, 0, 0.60), (0.0, 0, 0.47), (-0.135, 0, 0.44)], 0.015, cat, seg=10)
    tube([bb, sadel], 0.0165, cat, seg=10)
    cyl(0.026, 0.085, bb, cat, seg=14, axis='y')
    for s in (-1, 1):
        tube([(-0.09, s * 0.02, 0.285), (xb, s * 0.05, r)], 0.009, cat, seg=8)
        tube([(-0.195, s * 0.018, 0.675), (xb, s * 0.05, r)], 0.008, cat, seg=8)
        tube([(0.342, s * 0.012, 0.585), (0.36, s * 0.048, 0.54), (0.42, s * 0.05, 0.47), (xd, s * 0.05, r)], 0.0105, cat, seg=8)
        cyl(0.012, 0.012, (xb, s * 0.06, r), 'stainless', seg=8, axis='y')
        cyl(0.012, 0.012, (xd, s * 0.06, r), 'stainless', seg=8, axis='y')
    # sepatbor
    for x, a0, a1 in ((xb, 18, 190), (xd, 40, 172)):
        o = pita_busur(r + 0.012, r + 0.016, a0, a1, 16, lambda t: -0.026, lambda t: 0.026, cat)
        o.rotation_euler, o.location = (math.radians(90), 0, 0), (x, 0, r)
    # sadel, setang, keranjang
    cyl(0.0125, 0.12, (-0.232, 0, 0.72), 'stainless', seg=10, rot=(0, -12, 0))
    loft([([(0.13, -0.012), (0.13, 0.012), (0.03, 0.03), (-0.06, 0.09), (-0.12, 0.085), (-0.13, 0), (-0.12, -0.085), (-0.06, -0.09), (0.03, -0.03)], 0),
          ([(0.135, -0.018), (0.135, 0.018), (0.03, 0.038), (-0.06, 0.1), (-0.13, 0.092), (-0.14, 0), (-0.13, -0.092), (-0.06, -0.1), (0.03, -0.038)], 0.03),
          ([(0.12, -0.012), (0.12, 0.012), (0.03, 0.026), (-0.06, 0.075), (-0.115, 0.07), (-0.122, 0), (-0.115, -0.07), (-0.06, -0.075), (0.03, -0.026)], 0.056)], (-0.24, 0, 0.835), 'kulit_coklat', smooth=70)
    for s in (-1, 1):
        cincin((-0.33, s * 0.045, 0.812), 0.022, 0.004, 'stainless', 10, 'xz', seg=5)
    tube([(0.297, 0, 0.79), (0.283, 0, 0.87)], 0.013, 'stainless', seg=10)
    tube([(0.06, -0.27, 0.93), (0.14, -0.265, 0.935), (0.235, -0.2, 0.945), (0.285, -0.08, 0.90), (0.288, 0, 0.88), (0.285, 0.08, 0.90), (0.235, 0.2, 0.945), (0.14, 0.265, 0.935), (0.06, 0.27, 0.93)], 0.0105, 'stainless', seg=9)
    for s in (-1, 1):
        tube([(0.045, s * 0.271, 0.929), (0.135, s * 0.2655, 0.935)], 0.0165, 'kulit_coklat', seg=10)
        tube([(0.155, s * 0.25, 0.925), (0.10, s * 0.25, 0.905)], 0.005, 'stainless', seg=6)
    sphere(0.02, (0.24, -0.15, 0.965), 'stainless', seg=10)
    wadah((0.19, 0.24), (0.27, 0.34), 0.012, 0.22, (0.50, 0, 0.72), 'rotan', r=0.05)
    tube([(x, y, 0.942) for x, y in rounded_rect(0.272, 0.342, 0.05, 4, (0.50, 0))], 0.009, 'kayu_oak', seg=6, closed=True)
    tube([(0.33, 0, 0.72), (0.43, 0, 0.725)], 0.007, 'stainless', seg=6)
    for s in (-1, 1):
        tube([(0.46, s * 0.09, 0.722), (xd, s * 0.055, r + 0.01)], 0.0045, 'stainless', seg=6)
    lathe([(0, 0), (0.02, 0.003), (0.034, 0.03), (0.036, 0.045), (0, 0.05)], (0.385, 0, 0.665), 'stainless', 16, rot=(0, 90, 0))
    # boncengan, rantai, pedal, standar
    for k in range(5):
        box((0.30, 0.012, 0.008), (xb - 0.02, -0.056 + k * 0.028, 0.695), 'baja_hitam', bevel=0.002, seg=1)
    for x in (-0.42, -0.70):
        box((0.012, 0.13, 0.010), (x, 0, 0.687), 'baja_hitam', bevel=0.002, seg=1)
    for s in (-1, 1):
        tube([(xb - 0.10, s * 0.058, 0.69), (xb, s * 0.055, r + 0.01)], 0.0055, 'baja_hitam', seg=6)
    tube([(xb - 0.02, -0.036, r + 0.058), (-0.05, -0.036, bb[2] + 0.088), (0.02, -0.036, bb[2] + 0.055), (0.03, -0.036, bb[2]), (0.02, -0.036, bb[2] - 0.055), (-0.05, -0.036, bb[2] - 0.088), (xb - 0.02, -0.036, r - 0.055), (xb - 0.07, -0.036, r)],
         0.012, 'baja_hitam', seg=6, closed=True)
    cyl(0.082, 0.006, (bb[0], -0.036, bb[2]), 'stainless', seg=26, axis='y', bevel=0.001)
    for s, a in ((-1, -35), (1, 145)):
        c, d = math.cos(math.radians(a)) * 0.165, math.sin(math.radians(a)) * 0.165
        tube([(bb[0], s * 0.055, bb[2]), (bb[0] + c, s * 0.062, bb[2] + d)], 0.0085, 'stainless', seg=7)
        box((0.085, 0.075, 0.022), (bb[0] + c, s * 0.108, bb[2] + d - 0.011), 'karet_hitam', bevel=0.005)
    tube([(-0.16, 0.03, 0.29), (-0.2, 0.10, 0.15), (-0.215, 0.155, 0.008), (-0.245, 0.17, 0.006)], 0.008, 'baja_hitam', seg=7)
    box((0.012, 0.05, 0.035), (xb - r - 0.022, 0, 0.42), 'plastik_merah', bevel=0.004)
    interact('gowes', ['exercise', 'play'], (0, -0.62, 0), 180, 'stand')
    collider((1.72, 0.42, 0.95))


@asset('tempat_sampah_roda', 'Tempat Sampah Beroda 120 L', 'tempat_sampah', placement='ground', price=465000, styles=['minimalis', 'industrial'],
       tags=['kebersihan'], tri_budget=5000, effects=dict(kebersihan=3))
def tempat_sampah_roda():
    m = 'plastik_hijau'
    wadah((0.36, 0.36), (0.47, 0.50), 0.012, 0.80, (0, 0.03, 0), m, z0=0.05, r=0.05, geser=(0, -0.02))
    tube([(x, y, 0.838) for x, y in rounded_rect(0.485, 0.515, 0.055, 4, (0, 0.01))], 0.016, m, seg=7, closed=True)
    for x in (-0.145, 0.145):   # rusuk badan
        box((0.022, 0.012, 0.60), (x, -0.187, 0.13), m, bevel=0.004, seg=1, rot=(4.8, 0, 0))
    box((0.2, 0.01, 0.13), (0, -0.2085, 0.50), 'plastik_putih', bevel=0.003, rot=(5.6, 0, 0))
    rb = Rimbun()   # lambang daun sederhana
    rb.helai(V((-0.035, -0.2195, 0.518)), V((0.6, -0.08, 0.8)), 0.115, 0.07, 'daun_hijau', atas=V((0, -1, 0)), baris=3, lengkung=0, tengah=True)
    rb.jadi()
    for s in (-1, 1):
        cyl(0.095, 0.045, (s * 0.235, 0.215, 0.095), 'karet_hitam', seg=24, axis='x', bevel=0.008)
        cyl(0.05, 0.05, (s * 0.235, 0.215, 0.095), 'plastik_putih', seg=16, axis='x', bevel=0.004)
        box((0.05, 0.07, 0.06), (s * 0.15, 0.2, 0.065), m, bevel=0.008)
        box((0.03, 0.06, 0.05), (s * 0.17, 0.285, 0.80), m, bevel=0.006)
    cyl(0.011, 0.46, (0, 0.215, 0.095), 'stainless', seg=10, axis='x')
    cyl(0.013, 0.40, (0, 0.312, 0.835), m, seg=12, axis='x')
    # tutup berengsel di belakang
    pts = lambda w, d, r, c: rounded_rect(w, d, r, 4, c)
    tutup = [loft([(pts(0.50, 0.53, 0.055, (0, 0.0)), 0.856), (pts(0.51, 0.54, 0.058, (0, 0.0)), 0.872), (pts(0.47, 0.50, 0.055, (0, 0.0)), 0.905), (pts(0.30, 0.34, 0.05, (0, 0.0)), 0.925)], material=m, smooth=35)]
    tutup += [box((0.16, 0.03, 0.022), (0, -0.275, 0.858), m, bevel=0.007)]
    tutup += [cyl(0.018, 0.07, (s * 0.10, 0.29, 0.868), m, seg=12, axis='x') for s in (-1, 1)]
    tutup += [box((0.06, 0.05, 0.016), (s * 0.10, 0.262, 0.866), m, bevel=0.004) for s in (-1, 1)]
    moving('tutup', tutup, (0, 0.29, 0.868), axis=(1, 0, 0), range=(0, -105))
    collider((0.5, 0.58, 0.9))


@asset('kotak_surat', 'Kotak Surat Rumah Mungil', 'dekorasi_taman', placement='ground', price=275000, styles=['klasik', 'scandinavian'],
       tags=['taman', 'surat'], tri_budget=4000, effects=dict(beauty=3))
def kotak_surat():
    box((0.24, 0.24, 0.05), (0, 0, 0), 'beton_ekspos', bevel=0.012)
    box((0.075, 0.075, 0.98), (0, 0, 0.05), 'kayu_jati', bevel=0.007)
    for s in (-1, 1):
        prism([(s * 0.035, 0.86), (s * 0.14, 1.025), (s * 0.115, 1.025), (s * 0.035, 0.90)], 0.035, (0, 0, 0), 'kayu_jati', bevel=0.003)
    box((0.34, 0.40, 0.022), (0, 0, 1.025), 'kayu_jati', bevel=0.005)
    badan = [(-0.13, 0), (0.13, 0), (0.13, 0.19), (0, 0.30), (-0.13, 0.19)]
    prism(badan, 0.33, (0, 0.01, 1.047), 'kayu_putih', plane='xz', bevel=0.004)
    for s in (-1, 1):   # atap bersusun sirap
        for i in range(4):
            t = 0.12 + i * 0.245
            x, z = s * (0.168 * (1 - t) + 0.004), 1.047 + 0.30 - 0.142 * (1 - t) + 0.012
            box((0.062, 0.40, 0.011), (x, 0.005, z), 'atap_sirap', bevel=0.003, seg=1, rot=(0, s * 44, 0))
    miring((0, -0.2, 1.364), (0, 0.21, 1.364), 0.014, 'atap_sirap', 8)
    box((0.15, 0.006, 0.014), (0, -0.1575, 1.235), 'plastik_hitam', bevel=0.001, seg=1)
    box((0.17, 0.012, 0.012), (0, -0.161, 1.252), 'kuningan', bevel=0.003)
    pintu = [box((0.19, 0.014, 0.135), (0, -0.162, 1.075), 'cat_terakota', bevel=0.004), sphere(0.009, (0.07, -0.176, 1.145), 'kuningan', seg=10)]
    pintu += [box((0.022, 0.004, 0.10), (s * 0.05, -0.170, 1.092), 'kayu_putih', bevel=0.001, seg=1) for s in (-1, 1)]
    moving('pintu', pintu, (0, -0.158, 1.075), axis=(1, 0, 0), range=(0, 95))
    cyl(0.013, 0.012, (0.138, -0.05, 1.16), 'kuningan', seg=12, axis='x')   # bendera penanda
    box((0.006, 0.014, 0.15), (0.147, -0.05, 1.15), 'plastik_merah', bevel=0.002)
    box((0.006, 0.075, 0.05), (0.147, -0.085, 1.255), 'plastik_merah', bevel=0.002)
    # nomor rumah dan tanaman kecil di kaki
    box((0.05, 0.006, 0.075), (0, -0.0405, 0.72), 'kayu_putih', bevel=0.002)
    for z, w in ((0.74, 0.006), (0.755, 0.022), (0.77, 0.006)):
        box((w, 0.003, 0.012), (0, -0.0445, z), 'baja_hitam', bevel=0)
    rnd, rb = random.Random(2), Rimbun()
    for i in range(12):
        a = i * 2.4
        rb.helai(V((0.09 * math.cos(a), 0.09 * math.sin(a), 0.04)), V((math.cos(a) * 0.6, math.sin(a) * 0.6, 1)), rnd.uniform(0.14, 0.26), 0.02, 'daun_hijau' if i % 3 else 'daun_muda', baris=3, lengkung=0.5, luar=ATAS, halus=0.5)
    rb.bunga(V((0.10, -0.09, 0.17)), V((0.4, -0.6, 1)), 0.035, 'bunga_kuning', rnd)
    rb.bunga(V((-0.09, -0.11, 0.15)), V((-0.3, -0.7, 1)), 0.035, 'bunga_putih', rnd)
    rb.jadi()
    collider((0.3, 0.38, 1.35))


@asset('lampu_dinding_luar', 'Lampu Dinding Leher Angsa', 'lampu_luar', placement='wall', price=295000, styles=['industrial', 'kampung'],
       tags=['lampu', 'pasang:2.1'], tri_budget=3000, utilities=dict(watts=9), effects=dict(beauty=4), colliders=False)
def lampu_dinding_luar():
    lathe([(0, 0), (0.06, 0), (0.063, 0.004), (0.06, 0.014), (0.03, 0.024), (0.018, 0.04), (0, 0.04)], (0, 0, 0.17), 'baja_hitam', 28, rot=(90, 0, 0))
    for a in (90, 210, 330):
        cyl(0.005, 0.005, (0.045 * math.cos(math.radians(a)), -0.02, 0.17 + 0.045 * math.sin(math.radians(a))), 'kuningan', seg=6, axis='y', bevel=0.001)
    tube([(0, -0.03, 0.17), (0, -0.07, 0.175), (0, -0.115, 0.215), (0, -0.155, 0.275), (0, -0.215, 0.30), (0, -0.275, 0.275), (0, -0.30, 0.215), (0, -0.30, 0.165)], 0.0095, 'baja_hitam', seg=10)
    lathe([(0.012, 0.155), (0.03, 0.15), (0.034, 0.115), (0.05, 0.10), (0.10, 0.072), (0.150, 0.028), (0.160, 0.008), (0.163, 0.0), (0.158, 0.0), (0.146, 0.022), (0.096, 0.064), (0.045, 0.092), (0, 0.095)],
          (0, -0.30, 0.02), 'plastik_hijau', 36, smooth=50)
    cincin((0, -0.30, 0.02), 0.1615, 0.0035, 'kuningan', 32, seg=5)
    lathe([(0, -0.012), (0.024, -0.004), (0.036, 0.02), (0.03, 0.05), (0.017, 0.072), (0.016, 0.094), (0, 0.094)], (0, -0.30, 0.02), 'lampu_hangat', 18, smooth=80)
    light('point', '#ffcf8a', 620, (0, -0.30, 0.0), 6)


@asset('batu_pijak', 'Batu Pijak Andesit', 'jalan_taman', placement='ground', price=240000, styles=['tropis', 'minimalis'],
       tags=['taman', 'jalan'], tri_budget=3500, effects=dict(beauty=2), colliders=False, thumb_el=35)
def batu_pijak():
    rnd, rb = random.Random(13), Rimbun()
    for i in range(5):
        x, y = 0.09 * (1 if i % 2 else -1), 1.02 - i * 0.51
        n, a0 = 9, rnd.uniform(0, 6)
        rx, ry = rnd.uniform(0.25, 0.29), rnd.uniform(0.19, 0.22)
        pts = [(x + rx * rnd.uniform(0.86, 1.08) * math.cos(a0 + math.tau * j / n), y + ry * rnd.uniform(0.86, 1.08) * math.sin(a0 + math.tau * j / n)) for j in range(n)]
        prism(pts, 0.045, material='batu_alam' if i % 2 else 'batu_kali', plane='xy', bevel=0.012, smooth=30)
        for j in range(4):   # rumput dan kerikil di sela
            a = rnd.uniform(0, math.tau)
            c = V((x + (rx + 0.03) * math.cos(a), y + (ry + 0.03) * math.sin(a), 0))
            if j < 2:
                for k in range(7):
                    b = rnd.uniform(0, math.tau)
                    rb.helai(c, V((math.cos(b) * 0.6, math.sin(b) * 0.6, 1)), rnd.uniform(0.05, 0.10), 0.011, 'daun_hijau' if k % 3 else 'daun_muda', baris=2, lengkung=0.4, luar=ATAS, halus=0.6)
            else:
                sphere(0.022, (c.x, c.y, 0.006), 'koral', scale=(1.3, 1, 0.6), seg=6, rot=(0, 0, j * 50))
    rb.jadi(satu=True)


@asset('sangkar_perkutut', 'Sangkar Perkutut & Tiang', 'dekorasi_taman', placement='ground', price=650000, styles=['klasik', 'kampung'],
       tags=['taman', 'burung', 'hewan'], tri_budget=9000, effects=dict(hiburan=8, beauty=5))
def sangkar_perkutut():
    lathe([(0, 0), (0.2, 0), (0.205, 0.012), (0.19, 0.04), (0.06, 0.06), (0.035, 0.10), (0, 0.10)], (0.0, 0.0, 0), 'beton_halus', 28)
    tube([(0, 0, 0.08), (0, 0, 2.05), (0, -0.03, 2.2), (0, -0.12, 2.3), (0, -0.24, 2.3), (0, -0.31, 2.23), (0, -0.32, 2.16)], 0.018, 'baja_hitam', seg=10)
    tube(arc((0, -0.115, 2.02), 0.09, 200, -70, 10, 'yz'), 0.007, 'baja_hitam', seg=6)
    x, y, z, R = 0, -0.32, 1.40, 0.19
    lathe([(0, 0), (R - 0.02, 0), (R + 0.008, 0.01), (R + 0.012, 0.03), (R + 0.004, 0.05), (R - 0.012, 0.05), (R - 0.02, 0.02), (0, 0.02)], (x, y, z), 'kayu_mahoni', 32)
    prof = [(R, 0.04), (R, 0.2), (R, 0.36), (R * 0.95, 0.43), (R * 0.76, 0.51), (R * 0.45, 0.575), (R * 0.12, 0.61)]
    for i in range(22):
        a = math.tau * (i + 0.5) / 22
        tube([(x + r * math.cos(a), y + r * math.sin(a), z + h) for r, h in prof], 0.0026, 'bambu', seg=4)
    for h, r in ((0.2, R), (0.36, R)):
        cincin((x, y, z + h), r + 0.002, 0.0055, 'kayu_mahoni', 30, seg=5)
    lathe([(0, 0), (0.035, 0), (0.05, 0.012), (0.03, 0.03), (0.018, 0.045), (0.024, 0.06), (0.008, 0.08), (0, 0.082)], (x, y, z + 0.6), 'kayu_mahoni', 20)
    tube([(x, y, z + 0.675), (x, y, z + 0.72), (x, y + 0.012, z + 0.74), (x, y, z + 0.757), (x, y - 0.012, z + 0.745)], 0.004, 'kuningan', seg=6)
    for i in range(6):   # ukiran kaki
        a = math.tau * i / 6
        sphere(0.013, (x + (R + 0.004) * math.cos(a), y + (R + 0.004) * math.sin(a), z - 0.004), 'kuningan', seg=8)
    # pintu kecil, tenggeran, cepuk pakan
    for s in (-1, 1):
        miring((x + s * 0.045, y - R - 0.003, z + 0.06), (x + s * 0.045, y - R - 0.003, z + 0.19), 0.005, 'kayu_mahoni', 5)
    miring((x - 0.05, y - R - 0.003, z + 0.19), (x + 0.05, y - R - 0.003, z + 0.19), 0.005, 'kayu_mahoni', 5)
    miring((x - R + 0.004, y, z + 0.17), (x + R - 0.004, y, z + 0.17), 0.007, 'kayu_oak', 7)
    for s in (-1, 1):
        lathe([(0, 0), (0.022, 0), (0.028, 0.035), (0.024, 0.035), (0.019, 0.006), (0, 0.006)], (x + s * 0.135, y + 0.06, z + 0.09), 'keramik_putih', 14)
    # burung perkutut
    rb = Rimbun()
    p = V((x + 0.01, y, z + 0.215))
    d = V((0.86, -0.25, 0.42)).normalized()
    rb.batang([p - d * 0.05, p - d * 0.035, p, p + d * 0.035, p + d * 0.055 + ATAS * 0.012], 0.03, bahan='kain_abu', seg=9, radii=[0.010, 0.022, 0.034, 0.026, 0.014])
    kp = p + d * 0.062 + ATAS * 0.024
    rb.bola(kp, (0.018, 0.017, 0.018), 'kain_abu', 9, 6)
    rb.helai(kp + V((0.015, -0.004, 0.0)), V((1, -0.28, -0.25)), 0.018, 0.007, 'baja_hitam', baris=1, luar=ATAS)
    for s in (-1, 1):
        n = V((0.28 * s * 0.9, s * 0.95, 0.1)).normalized()
        rb.helai(p + d * 0.03 + n * 0.03, -d - ATAS * 0.05, 0.095, 0.04, 'kulit_coklat', atas=n, baris=3, lengkung=0.12, luar=n)
        rb.bola(kp + V((0.007, 0.0145 * s, 0.004)), (0.003, 0.003, 0.003), 'plastik_hitam', 5, 4)
        rb.batang([p - ATAS * 0.025 + n * 0.012, p - ATAS * 0.042 + n * 0.012], 0.0025, bahan='bunga_merah', seg=4)
    for k in (-1, 0, 1):
        rb.helai(p - d * 0.04, -d + V((0.2 * k * 0.3, 0.2 * k, -0.1)), 0.11, 0.022, 'kulit_coklat' if k else 'kain_abu', baris=2, luar=ATAS)
    rb.jadi()
    interact('dengar', ['relax'], (0, -0.95, 0), 180, 'stand')
    collider((0.42, 0.42, 2.0))


# ---------------------------------------------------------------- alat kebun

@asset('gerobak_dorong', 'Gerobak Dorong Kebun', 'alat_kebun', placement='ground', price=525000, styles=['kampung', 'industrial'],
       tags=['kebun', 'alat'], tri_budget=8000, effects=dict(hiburan=2), clearance=dict(front=0.5))
def gerobak_dorong():
    rnd = random.Random(8)
    wadah((0.52, 0.40), (0.86, 0.62), 0.012, 0.25, (0.06, 0, 0.32), 'plastik_hijau', r=0.07, geser=(0.05, 0))
    tube([(x, y, 0.572) for x, y in rounded_rect(0.862, 0.622, 0.07, 4, (0.11, 0))], 0.011, 'plastik_hijau', seg=7, closed=True)
    for s in (-1, 1):    # rangka pipa menerus dari pegangan ke poros roda
        tube([(-0.78, s * 0.27, 0.62), (-0.60, s * 0.27, 0.56), (-0.32, s * 0.2, 0.36), (-0.18, s * 0.17, 0.305), (0.30, s * 0.13, 0.30), (0.62, s * 0.06, 0.20)], 0.016, 'baja_hitam', seg=10)
        tube([(-0.80, s * 0.27, 0.626), (-0.66, s * 0.27, 0.58)], 0.022, 'karet_hitam', seg=10)
        tube([(-0.26, s * 0.185, 0.32), (-0.33, s * 0.21, 0.012), (-0.22, s * 0.20, 0.012), (-0.02, s * 0.15, 0.30)], 0.013, 'baja_hitam', seg=9)
        tube([(0.62, s * 0.06, 0.20), (0.46, s * 0.17, 0.50)], 0.010, 'baja_hitam', seg=8)
        cyl(0.02, 0.014, (0.62, s * 0.066, 0.20), 'stainless', seg=10, axis='y')
    tube([(-0.275, -0.19, 0.2), (-0.275, 0.19, 0.2)], 0.010, 'baja_hitam', seg=8)
    cincin((0.62, 0, 0.20), 0.158, 0.042, 'karet_hitam', 26, 'xz', seg=10)
    cyl(0.125, 0.045, (0.62, 0, 0.20), 'plastik_merah', seg=24, axis='y', bevel=0.008)
    cyl(0.035, 0.09, (0.62, 0, 0.20), 'stainless', seg=14, axis='y')
    # gundukan tanah, sekop, bibit
    prs = [(rounded_rect(0.76, 0.54, 0.08, 4, (0.10, 0)), 0.50), (rounded_rect(0.62, 0.42, 0.12, 4, (0.12, 0.01)), 0.565), (rounded_rect(0.36, 0.24, 0.10, 4, (0.14, 0.0)), 0.625), (rounded_rect(0.1, 0.08, 0.035, 4, (0.15, 0)), 0.645)]
    loft(prs, material='tanah', smooth=70)
    tube([(0.02, 0.05, 0.60), (-0.34, 0.12, 0.98)], 0.014, 'kayu_oak', seg=8)
    tube([(-0.335, 0.055, 0.965), (-0.355, 0.055, 1.0), (-0.355, 0.185, 1.0), (-0.335, 0.185, 0.965)], 0.010, 'plastik_hitam', seg=7)
    prism([(-0.075, 0), (0.075, 0), (0.085, 0.12), (0.045, 0.20), (0, 0.225), (-0.045, 0.20), (-0.085, 0.12)], 0.006, (0.0, 0.055, 0.625), 'stainless', plane='xy', bevel=0.002, rot=(0, 46, -101))
    rb = Rimbun()
    for x, y, h in ((0.33, -0.12, 0.555), (0.38, 0.13, 0.555), (0.22, -0.2, 0.545)):
        cyl(0.045, 0.07, (x, y, h - 0.01), 'plastik_hitam', seg=14, r2=0.056)
        for i in range(9):
            a = i * 2.4
            rb.helai(V((x, y, h + 0.055)), V((math.cos(a), math.sin(a), 0.6 + 0.1 * i)), 0.13 - 0.005 * i, 0.05, 'daun_hijau' if i % 3 else 'daun_muda', baris=2, tengah=True, lipat=0.2, lengkung=0.3, luar=ATAS, halus=0.5)
        rb.bunga(V((x, y, h + 0.15)), ATAS, 0.04, 'bunga_kuning' if y > 0 else 'bunga_merah', rnd, n=6)
    rb.jadi(satu=True)
    interact('kebun', ['garden'], (0, -0.72, 0), 180, 'stand')
    collider((1.5, 0.64, 0.7))


@asset('selang_gulung', 'Selang Gulung Dinding', 'alat_kebun', placement='wall', price=345000, styles=['minimalis', 'kampung'],
       tags=['kebun', 'alat', 'pasang:0.7'], tri_budget=6000, effects=dict(hiburan=2), clearance=dict(front=0.5), colliders=False)
def selang_gulung():
    zc = 0.24
    box((0.12, 0.012, 0.36), (0, -0.006, zc - 0.18), 'baja_hitam', bevel=0.004)
    for z in (zc - 0.15, zc + 0.15):
        cyl(0.008, 0.005, (0, -0.0145, z), 'stainless', seg=8, axis='y', bevel=0.001)
    for s in (-1, 1):
        box((0.012, 0.20, 0.05), (s * 0.045, -0.105, zc - 0.025), 'baja_hitam', bevel=0.003)
    cyl(0.105, 0.135, (0, -0.125, zc), 'plastik_hitam', seg=26, axis='y')
    for y in (-0.05, -0.20):   # piringan gulungan berlubang jari
        cincin((0, y, zc), 0.215, 0.009, 'plastik_hitam', 32, 'xz', seg=7)
        cyl(0.12, 0.008, (0, y, zc), 'plastik_hitam', seg=26, axis='y')
        for i in range(6):
            a = math.tau * i / 6 + 0.26
            tube([(0.11 * math.cos(a), y, zc + 0.11 * math.sin(a)), (0.212 * math.cos(a), y, zc + 0.212 * math.sin(a))], 0.0085, 'plastik_hitam', seg=6)
    pts = []
    for lap, (r, y0, y1) in enumerate(((0.128, -0.065, -0.185), (0.153, -0.185, -0.065), (0.177, -0.065, -0.185))):
        n = 72
        for i in range(n + (lap == 2)):
            t = i / n
            a = math.tau * 4 * t
            pts.append((r * math.cos(a), y0 + (y1 - y0) * t, zc + r * math.sin(a)))
    pts += [(0.186, -0.187, zc - 0.05), (0.192, -0.19, zc - 0.16), (0.185, -0.19, zc - 0.28), (0.165, -0.185, zc - 0.36)]
    g0 = min(p[2] for p in pts)
    tube(pts, 0.0118, 'plastik_hijau', seg=6)
    x, y, z = pts[-1]
    tube([(x, y, z), (x - 0.012, y + 0.002, z - 0.045)], 0.015, 'kuningan', seg=10)
    tube([(x - 0.012, y + 0.002, z - 0.04), (x - 0.022, y + 0.003, z - 0.075), (x - 0.05, y + 0.003, z - 0.105), (x - 0.10, y + 0.003, z - 0.12)], 0.016, 'plastik_merah', seg=10, radii=[0.014, 0.017, 0.016, 0.013])
    cyl(0.019, 0.022, (x - 0.108, y + 0.003, z - 0.1215), 'plastik_hitam', seg=12, axis='x')
    tube([(x - 0.03, y + 0.003, z - 0.055), (x - 0.062, y + 0.003, z - 0.07), (x - 0.07, y + 0.003, z - 0.085)], 0.005, 'plastik_hitam', seg=6)
    # engkol
    cyl(0.012, 0.05, (0, -0.225, zc), 'stainless', seg=10, axis='y')
    tube([(0, -0.245, zc), (0.07, -0.245, zc + 0.05)], 0.009, 'plastik_hitam', seg=7)
    cyl(0.013, 0.06, (0.07, -0.275, zc + 0.05), 'kayu_oak', seg=12, axis='y')
    for o in list(bpy.context.scene.objects):   # alas benda dinding tepat di z = 0
        o.location.z += 0.2615
    interact('siram', ['garden'], (0, -0.62, 0), 180, 'stand')


@asset('rak_tanaman_tingkat', 'Rak Tanaman Tiga Tingkat', 'tanaman_pot', placement='floor', price=785000, styles=['scandinavian', 'tropis'],
       tags=['tanaman', 'pot', 'rak', 'indoor'], tri_budget=11000, lod='daun', effects=dict(beauty=8))
def rak_tanaman_tingkat():
    rnd, rb = random.Random(33), Rimbun()
    W = 0.96
    tingkat = [(-0.20, 0.16), (0.03, 0.50), (0.24, 0.86)]     # (y tengah, z papan)
    for s in (-1, 1):
        x = s * (W / 2 - 0.02)
        miring((x, -0.33, 0), (x, 0.32, 1.05), 0.019, 'kayu_oak', 4)
        box((0.032, 0.032, 1.05), (x, 0.335, 0), 'kayu_oak', bevel=0.004)
        for y, z in tingkat:
            box((0.028, 0.36 - y + 0.08 if z < 0.8 else 0.24, 0.03), (x - s * 0.028, (y - 0.09 + 0.35) / 2, z - 0.03), 'kayu_oak', bevel=0.003, seg=1)
    for y, z in tingkat:
        for k in range(3):
            box((W - 0.05, 0.062, 0.018), (0, y - 0.07 + k * 0.07, z), 'kayu_oak', bevel=0.003, seg=1)
    box((W - 0.08, 0.016, 0.04), (0, 0.335, 0.45), 'kayu_oak', bevel=0.003, seg=1)

    def isi(x, k, r, h, bahan, jenis):
        y, z = tingkat[k]
        c = V((x, y, pot(r, h, bahan, (x, y, z + 0.018), alas=False, bibir=0.022, seg=16)))
        if jenis == 'pakis':
            for i in range(9):
                a = i * 137.5
                rb.sirip(lengkung(c, a, 66, -38, 0.24 + 0.02 * (i % 3), 8), 0.065, 0.02, rnd, (('daun_hijau', 0.6), ('daun_muda', 0.4)), r=0.003, mulai=2, baris=1)
        elif jenis == 'sukulen':
            for i in range(20):
                q = i / 19
                a = math.radians(i * 137.5)
                rb.helai(c + ATAS * 0.012 * q, V((math.cos(a), math.sin(a), 0.25 + 1.6 * q)), r * (1.25 - 0.75 * q), 0.034, 'daun_muda' if i % 4 else 'daun_hijau', baris=2, tengah=True, lipat=0.35, lengkung=-0.25, luar=ATAS, halus=0.4, puncak=0.62)
        elif jenis == 'bunga':
            for i in range(11):
                a = math.radians(i * 137.5)
                d = V((math.cos(a), math.sin(a), 0))
                rb.helai(c, d + ATAS * 0.5, 0.11, 0.05, 'daun_hijau', baris=2, tengah=True, lipat=0.2, lengkung=0.35, luar=ATAS, halus=0.5)
                if i < 6:
                    t = lengkung(c, i * 137.5, 80, 62, 0.13 + 0.02 * (i % 3), 3)
                    rb.pita(t, 0.0025, 0.002, 'daun_muda')
                    rb.bunga(t[-1], d * 0.5 + ATAS, 0.036, 'bunga_merah' if x < 0 else 'bunga_kuning', rnd, inti='bunga_kuning' if x < 0 else 'kulit_pohon', n=6)
        elif jenis == 'pedang':
            for i in range(8):
                a = i * 137.5
                d = V((math.cos(math.radians(a)), math.sin(math.radians(a)), 0))
                rb.pedang(c + d * 0.012, d * 0.25 + ATAS, 0.27 - 0.018 * i, 0.034, 'daun_tua', atas=-d, puntir=0.4, baris=4, tepi='daun_muda')
        else:   # juntai
            for i in range(8):
                a = i * 137.5
                d = V((math.cos(math.radians(a)), math.sin(math.radians(a)) * 0.8 - 0.35, 0)).normalized()
                t = [c, c + d * r * 0.8 + ATAS * 0.035, c + d * (r + 0.02) + ATAS * 0.01] + [c + d * (r + 0.03) - ATAS * (0.035 + 0.045 * j) for j in range(2 + i % 4)]
                rb.pita(t, 0.0025, 0.0015, 'daun_muda', atas=d)
                for j, p in enumerate(t):
                    rb.helai(p, d * 0.7 + V((-d.y, d.x, 0)) * (1 if j % 2 else -1) - ATAS * 0.3, 0.05, 0.042, 'daun_hijau' if (i + j) % 3 else 'daun_muda', atas=d + ATAS * 0.4, baris=2, luar=(d + ATAS * 0.5).normalized(), halus=0.5)
    isi(-0.29, 0, 0.082, 0.13, 'cat_terakota', 'pakis')
    isi(0.02, 0, 0.066, 0.09, 'keramik_putih', 'sukulen')
    isi(0.30, 0, 0.078, 0.12, 'cat_terakota', 'bunga')
    isi(-0.32, 1, 0.066, 0.095, 'keramik_putih', 'sukulen')
    isi(-0.04, 1, 0.078, 0.12, 'cat_terakota', 'pedang')
    isi(0.29, 1, 0.072, 0.11, 'beton_halus', 'juntai')
    isi(-0.25, 2, 0.078, 0.12, 'beton_halus', 'bunga')
    isi(0.17, 2, 0.085, 0.13, 'cat_terakota', 'pakis')
    rb.jadi(satu=True)
    collider((W, 0.74, 1.05), (0, 0.0, 0))
    rawat(0.72)
