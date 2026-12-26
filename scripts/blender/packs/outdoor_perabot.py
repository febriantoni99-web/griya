"""Perabot halaman: tempat duduk, peneduh, dan permainan anak."""
import math, random
from griya import *
from outdoor_tanaman import ATAS, Rimbun, V, lengkung


def taruh(obs, loc=ZERO, rz=0.0):
    """Gabung lalu pindahkan/putar satu kelompok yang dibuat di titik asal."""
    ob = join(obs)
    ob.location, ob.rotation_euler = loc, (0, 0, math.radians(rz))
    return ob


def pita_busur(r0, r1, a0, a1, n, z0, z1, material, ky=1.0, loc=ZERO, smooth=40):
    """Dinding melengkung padat (sandaran kursi, sepatbor). z0/z1 = tinggi bawah/atas sebagai fungsi t 0..1."""
    vs, fs = [], []
    for i in range(n + 1):
        t = i / n
        a = math.radians(a0 + (a1 - a0) * t)
        c, s = math.cos(a), math.sin(a) * ky
        vs += [(r0 * c, r0 * s, z0(t)), (r1 * c, r1 * s, z0(t)), (r1 * c, r1 * s, z1(t)), (r0 * c, r0 * s, z1(t))]
        if i:
            k = 4 * i
            fs += [(k - 4 + j, k - 4 + (j + 1) % 4, k + (j + 1) % 4, k + j) for j in range(4)]
    fs += [(3, 2, 1, 0), (4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3)]
    return mesh(vs, fs, loc, material, smooth=smooth)


def cincin(c, r, tebal, material, n=28, plane='xy', seg=8, ky=1.0):
    p = arc((0, 0, 0), r, 0, 360, n, plane)[:-1]
    return tube([(x, y * (ky if plane == 'xy' else 1), z) for x, y, z in p], tebal, material, seg=seg, closed=True, loc=c)


@asset('ayunan_rotan_gantung', 'Ayunan Rotan Telur', 'kursi_taman', placement='floor', price=1950000, styles=['tropis', 'scandinavian'],
       tags=['duduk', 'taman', 'ayunan'], tri_budget=11000, effects=dict(kenyamanan=14, comfort=6, beauty=6), clearance=dict(front=0.6))
def ayunan_rotan_gantung():
    zc, R = 0.98, (0.47, 0.42, 0.6)

    def titik(ph, th, k=1.0):
        return (R[0] * k * math.sin(ph) * math.cos(th), 0.02 + R[1] * k * math.cos(ph), zc + R[2] * k * math.sin(ph) * math.sin(th))
    buka, nr, ns = math.radians(122), 9, 26
    vs, fs = [], []
    for k in (1.0, 0.95):   # cangkang anyaman dua lapis, terbuka ke depan
        b = len(vs)
        vs.append(titik(0, 0, k))
        for i in range(1, nr + 1):
            vs += [titik(buka * i / nr, math.tau * j / ns, k) for j in range(ns)]
        for j in range(ns):
            fs.append((b, b + 1 + j, b + 1 + (j + 1) % ns))
            for i in range(nr - 1):
                p, q = b + 1 + i * ns, b + 1 + (i + 1) * ns
                fs.append((p + j, q + j, q + (j + 1) % ns, p + (j + 1) % ns))
    m = len(vs) // 2
    o = 1 + (nr - 1) * ns
    fs += [(o + j, o + m + j, o + m + (j + 1) % ns, o + (j + 1) % ns) for j in range(ns)]
    mesh(vs, fs, material='rotan', smooth=60)
    for j in range(12):   # rusuk rotan utuh
        th = math.tau * (j + 0.5) / 12
        tube([titik(buka * (0.06 + 0.94 * i / 8), th, 1.012) for i in range(9)], 0.007, 'kayu_oak', seg=5)
    for f in (0.35, 0.68):
        tube([titik(buka * f, math.tau * j / 24, 1.014) for j in range(24)], 0.007, 'kayu_oak', seg=5, closed=True)
    tube([titik(buka, math.tau * j / 28, 0.985) for j in range(28)], 0.019, 'kayu_oak', seg=8, closed=True)
    sphere(1, (0, -0.02, 0.515), 'kain_krem', scale=(0.33, 0.29, 0.075), seg=20)
    cushion((0.42, 0.14, 0.40), (0, 0.17, 0.60), 'kain_hijau', puff=0.5, seg=6, rot=(-14, 0, 0))
    cushion((0.27, 0.11, 0.27), (0.14, 0.03, 0.585), 'kain_krem', puff=0.6, seg=5, rot=(-20, 0, -14))
    # rangka penyangga
    cincin((0, 0.08, 0.022), 0.52, 0.022, 'baja_hitam', 32)
    tube([(0, 0.6, 0.022), (0, 0.63, 0.35), (0, 0.63, 1.2), (0, 0.58, 1.7), (0, 0.42, 1.97), (0, 0.2, 2.07), (0, 0.04, 2.03), (0, 0.0, 1.96)], 0.024, 'baja_hitam', seg=12)
    tube([(-0.46, 0.33, 0.03), (-0.2, 0.55, 0.1), (0, 0.63, 0.36)], 0.014, 'baja_hitam', seg=8)
    tube([(0.46, 0.33, 0.03), (0.2, 0.55, 0.1), (0, 0.63, 0.36)], 0.014, 'baja_hitam', seg=8)
    for i in range(7):   # rantai
        cincin((0, 0.0, 1.925 - i * 0.052), 0.019, 0.0045, 'stainless', 10, 'xz' if i % 2 else 'yz', seg=5)
    cyl(0.035, 0.02, (0, 0.015, 1.555), 'baja_hitam', seg=16)
    interact('duduk', ['sit', 'relax', 'read'], (0, -0.06, 0.575), 0, 'sit', approach=(0, -0.72))
    collider((0.98, 1.0, 1.9), (0, 0.13, 0))


def _kursi_teras():
    p = []
    for s in (-1, 1):
        p.append(tube([(s * 0.25, -0.24, 0), (s * 0.27, -0.255, 0.38), (s * 0.275, -0.25, 0.60)], 0.016, 'kayu_jati', seg=8))
        p.append(tube([(s * 0.21, 0.24, 0), (s * 0.22, 0.225, 0.36)], 0.016, 'kayu_jati', seg=8))
    p.append(prism([(0.29 * math.cos(math.radians(a)), 0.02 + 0.265 * math.sin(math.radians(a))) for a in range(0, 181, 15)] + [(-0.285, -0.24), (0.285, -0.24)], 0.045, (0, 0, 0.33), 'rotan', plane='xy', bevel=0.008))
    lengan = lambda t: 0.60 + 0.22 * math.sin(math.pi * t) ** 1.5
    p.append(pita_busur(0.272, 0.298, 0, 180, 18, lambda t: 0.36, lengan, 'rotan', ky=0.94, loc=(0, 0.02, 0)))
    for s in (-1, 1):
        p.append(box((0.026, 0.27, 0.25), (s * 0.285, -0.115, 0.36), 'rotan', bevel=0.006))
    rim = [(-0.285, -0.25, 0.612)] + [(0.285 * math.cos(math.radians(a)), 0.02 + 0.27 * math.sin(math.radians(a)), lengan((180 - a) / 180) + 0.008) for a in range(180, -1, -12)] + [(0.285, -0.25, 0.612)]
    p.append(tube(rim, 0.019, 'kayu_jati', seg=8))
    p.append(cushion((0.50, 0.46, 0.09), (0, -0.01, 0.37), 'kain_krem', puff=0.35, seg=6))
    return p


@asset('set_teras_rotan', 'Set Meja Kursi Teras Rotan', 'kursi_taman', placement='floor', price=2750000, styles=['tropis', 'klasik'],
       tags=['duduk', 'taman', 'teras'], tri_budget=12000, effects=dict(kenyamanan=9, comfort=6, beauty=5), clearance=dict(front=0.6))
def set_teras_rotan():
    a = taruh(_kursi_teras())
    b = clone(a)
    for s, o in ((-1, a), (1, b)):
        o.location, o.rotation_euler = (s * 0.68, 0.06, 0), (0, 0, math.radians(s * -24))
        x, y, r = s * 0.68, 0.06, math.radians(s * -24)
        dx, dy = math.sin(r), -math.cos(r)          # arah depan kursi
        interact(f'duduk{1 if s < 0 else 2}', ['sit', 'relax', 'drink', 'read'], (x + dx * 0.02, y + dy * 0.02, 0.45), s * -24, 'sit', approach=(x + dx * 0.68, y + dy * 0.68))
        collider((0.62, 0.62, 0.8), (x, y, 0))
    lathe([(0, 0), (0.2, 0), (0.205, 0.02), (0.16, 0.09), (0.095, 0.24), (0.10, 0.3), (0.17, 0.44), (0.2, 0.47), (0, 0.47)], (0, -0.04, 0), 'rotan', 28)
    for z, r in ((0.012, 0.208), (0.245, 0.102), (0.462, 0.205)):
        cincin((0, -0.04, z), r, 0.010, 'kayu_jati', 24, seg=6)
    lathe([(0, 0.478), (0.285, 0.478), (0.29, 0.483), (0.285, 0.49), (0, 0.49)], (0, -0.04, 0), 'kaca_bening', 36)
    # teko kecil dan dua cangkir
    lathe([(0, 0), (0.035, 0), (0.052, 0.02), (0.055, 0.045), (0.04, 0.075), (0.026, 0.082), (0.024, 0.09), (0.008, 0.094), (0.009, 0.106), (0, 0.108)], (0.02, 0.03, 0.49), 'cat_terakota', 18)
    tube([(0.07, 0.03, 0.525), (0.095, 0.03, 0.545), (0.105, 0.03, 0.572)], 0.008, 'cat_terakota', seg=7, radii=[0.011, 0.008, 0.006])
    tube(arc((-0.03, 0.03, 0.535), 0.024, 90, 270, 6), 0.005, 'cat_terakota', seg=6)
    for x, y in ((-0.12, -0.12), (0.13, -0.13)):
        lathe([(0, 0), (0.045, 0.004), (0.048, 0.009), (0.02, 0.006), (0.022, 0.012), (0.034, 0.045), (0.031, 0.045), (0.019, 0.016), (0, 0.014)], (x, y, 0.49), 'keramik_putih', 16)
    collider((0.42, 0.42, 0.5), (0, -0.04, 0))
    surface(-0.17, -0.24, 0.17, 0.13, 0.49)


def _atap_lapis(a, b, a2, b2, z, z2, tebal, material, rnd, n=9, kasar=0.045):
    """Satu lapis atap rumbia padat: bingkai limas terpancung dengan tepi bawah tidak rata."""
    def keliling(x, y):
        p = []
        for (x0, y0), (x1, y1) in (((-x, -y), (x, -y)), ((x, -y), (x, y)), ((x, y), (-x, y)), ((-x, y), (-x, -y))):
            p += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n)]
        return p
    lo, hi, m = keliling(a, b), keliling(a2, b2), 4 * n
    j = [rnd.uniform(-kasar, kasar * 0.3) for _ in range(m)]
    vs = [(p[0], p[1], z + j[i]) for i, p in enumerate(lo)] + [(p[0], p[1], z2) for p in hi]
    vs += [(p[0], p[1], z2 - tebal) for p in hi] + [(p[0] * 0.985, p[1] * 0.985, z + j[i] - tebal * 0.75) for i, p in enumerate(lo)]
    fs = [(k * m + i, k * m + (i + 1) % m, ((k + 1) % 4) * m + (i + 1) % m, ((k + 1) % 4) * m + i) for k in range(4) for i in range(m)]
    return mesh(vs, fs, material=material, smooth=30)


@asset('saung_bambu', 'Saung Bambu Lesehan', 'gazebo', placement='ground', price=8500000, styles=['tropis', 'kampung'],
       tags=['duduk', 'taman', 'peneduh'], preview=True, tri_budget=12000, effects=dict(kenyamanan=12, comfort=8, beauty=9), clearance=dict(front=0.7))
def saung_bambu():
    rnd = random.Random(2)
    W, D, zf, zt = 2.5, 2.0, 0.42, 2.15
    tiang = [(sx * (W / 2 - 0.08), sy * (D / 2 - 0.08)) for sx in (-1, 1) for sy in (-1, 1)]
    for x, y in tiang:
        box((0.24, 0.24, 0.14), (x, y, 0), 'batu_alam', bevel=0.02, taper=0.75)
        r = []
        zs = [0.14 + (zt - 0.14) * i / 7 for i in range(8)]
        for z in zs:
            r += [(x, y, z), (x, y, z + 0.02)]
        tube(r, 0.045, 'bambu', seg=10, radii=[0.05 if i % 2 == 0 else 0.044 for i in range(len(r))])
        for z in (zf - 0.06, zt - 0.09):   # ikatan ijuk
            for k in range(3):
                cincin((x, y, z + k * 0.016), 0.054, 0.008, 'kulit_pohon', 10, seg=4)
    for y in (-D / 2 + 0.08, 0, D / 2 - 0.08):
        cyl(0.04, W + 0.1, (0, y, zf - 0.075), 'bambu', seg=10, axis='x')
    for x in (-W / 2 + 0.08, 0, W / 2 - 0.08):
        cyl(0.035, D + 0.08, (x, 0, zf - 0.14 + 0.03), 'bambu', seg=10, axis='y')
    n = 21
    for i in range(n):   # lantai palupuh
        box(((W - 0.02) / n - 0.008, D, 0.028), (-W / 2 + W * (i + 0.5) / n, 0, zf - 0.035), 'bambu', bevel=0.008, seg=1)
    box((1.5, 1.15, 0.008), (0, 0.18, zf - 0.006), 'rotan', bevel=0.002)
    # pagar rendah tiga sisi
    def pagar(p0, p1, m):
        for z in (0.17, 0.42):
            tube([(p0[0], p0[1], zf + z), (p1[0], p1[1], zf + z)], 0.024, 'bambu', seg=8)
        for i in range(1, m):
            t = i / m
            x, y = p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t
            tube([(x, y, zf - 0.01), (x, y, zf + 0.42)], 0.014, 'bambu', seg=7)
    xk, yk = W / 2 - 0.08, D / 2 - 0.08
    pagar((-xk, yk), (xk, yk), 11)
    pagar((-xk, -yk), (-xk, yk), 9)
    pagar((xk, -yk), (xk, yk), 9)
    # rangka atap
    for s in (-1, 1):
        cyl(0.04, W + 0.5, (0, s * yk, zt), 'bambu', seg=10, axis='x')
        cyl(0.036, D + 0.45, (s * xk, 0, zt + 0.05), 'bambu', seg=10, axis='y')
        for sy in (-1, 1):
            tube([(s * (xk + 0.28), sy * (yk + 0.28), zt - 0.07), (s * 0.42, 0, zt + 0.98)], 0.028, 'bambu', seg=8)
        for x in (-0.6, 0.0, 0.6):
            tube([(x, s * (yk + 0.28), zt - 0.07), (x * 0.6, 0, zt + 0.98)], 0.02, 'bambu', seg=7)
    lap = [(1.66, 1.42, 0.0), (1.38, 1.06, 0.29), (1.08, 0.72, 0.57), (0.79, 0.39, 0.83), (0.52, 0.07, 1.1)]
    for (a, b, z), (a2, b2, z2) in zip(lap, lap[1:]):
        _atap_lapis(a, b, a2 - 0.03, b2 - 0.03 if b2 > 0.1 else b2, zt - 0.05 + z, zt + 0.07 + z2, 0.075, 'atap_sirap', rnd)
    tube([(-0.62, 0, zt + 1.13), (-0.3, 0, zt + 1.16), (0.3, 0, zt + 1.16), (0.62, 0, zt + 1.13)], 0.07, 'kulit_pohon', seg=9)
    for x in (-0.45, 0, 0.45):
        cincin((x, 0, zt + 1.155), 0.078, 0.009, 'bambu', 10, 'yz', seg=4)
    # meja lesehan dan bantal
    box((0.62, 0.42, 0.03), (0, 0.3, zf + 0.23), 'kayu_jati', bevel=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((0.04, 0.04, 0.23), (sx * 0.27, 0.3 + sy * 0.17, zf), 'kayu_jati', bevel=0.005)
    cushion((0.4, 0.4, 0.09), (-0.62, 0.3, zf), 'kain_batik', puff=0.4, seg=5)
    cushion((0.4, 0.4, 0.09), (0.62, 0.3, zf), 'kain_batik', puff=0.4, seg=5)
    for i, x in enumerate((-0.55, 0.55)):
        interact(f'duduk{i + 1}', ['sit', 'relax', 'chat'], (x, -D / 2 + 0.14, zf), 0, 'sit', approach=(x, -D / 2 - 0.42))
    interact('rebah', ['nap'], (0, -0.38, zf + 0.01), 90, 'lie', approach=(0, -D / 2 - 0.42))
    collider((W, D, zf + 0.02))
    for x, y in tiang:
        collider((0.12, 0.12, 2.1), (x, y, 0))


@asset('pergola_kayu', 'Pergola Kayu Rambat', 'gazebo', placement='ground', price=7200000, styles=['minimalis', 'klasik', 'tropis'],
       tags=['taman', 'peneduh', 'tanaman'], tri_budget=12000, lod='daun', effects=dict(beauty=9, comfort=4))
def pergola_kayu():
    X, Y, H = 1.35, 1.0, 2.2
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((0.22, 0.22, 0.10), (sx * X, sy * Y, 0), 'beton_ekspos', bevel=0.012)
            box((0.12, 0.12, H - 0.1), (sx * X, sy * Y, 0.10), 'kayu_jati', bevel=0.008)
            box((0.15, 0.15, 0.05), (sx * X, sy * Y, 0.10), 'kayu_jati', bevel=0.008)
            tube([(sx * (X - 0.03), sy * Y, H - 0.42), (sx * (X - 0.42), sy * Y, H + 0.02)], 0.032, 'kayu_jati', seg=4)
            tube([(sx * X, sy * (Y - 0.03), H - 0.42), (sx * X, sy * (Y - 0.40), H + 0.16)], 0.032, 'kayu_jati', seg=4)

    def ekor(L, h):   # balok berujung lengkung
        k = L / 2
        return [(-k, h * 0.55), (-k + 0.03, h * 0.3), (-k + 0.10, h * 0.12), (-k + 0.18, 0), (k - 0.18, 0), (k - 0.10, h * 0.12), (k - 0.03, h * 0.3), (k, h * 0.55), (k, h), (-k, h)]
    for sy in (-1, 1):
        for d in (-0.082, 0.082):
            prism(ekor(3.4, 0.17), 0.04, (0, sy * Y + d, H - 0.02), 'kayu_jati', plane='xz', bevel=0.004)
        for sx in (-1, 1):
            cyl(0.012, 0.22, (sx * X, sy * Y, H + 0.07), 'stainless', seg=8, axis='y')
    for i in range(9):
        prism(ekor(2.75, 0.13), 0.045, (-1.44 + i * 0.36, 0, H + 0.11), 'kayu_jati', plane='yz', bevel=0.004)
    for i in range(6):
        box((3.2, 0.035, 0.03), (0, -1.05 + i * 0.42, H + 0.24), 'kayu_jati', bevel=0.004, seg=1)
    # tanaman rambat memanjat tiang kanan belakang lalu menjalar di atas
    rnd, rb = random.Random(41), Rimbun()
    for k in range(3):
        p = [V((X + 0.085 * math.cos(t * 0.95 + k * 2.1), Y + 0.085 * math.sin(t * 0.95 + k * 2.1), 0.02 + t * 0.2)) for t in range(12)]
        rb.dahan_daun(p, rnd, 5, 0.10, 0.065, r=0.009, mulai=2, luar=lambda q: (q - V((X, Y, q.z))).normalized() + ATAS * 0.3, baris=1, kulai=0.3)
    for k in range(15):
        a = 180 + rnd.uniform(-40, 75) if k % 3 else 215
        s = V((X - rnd.uniform(0, 1.5) * (k > 4), Y - rnd.uniform(0, 1.2) * (k > 4), H + 0.29))
        kurva = [q + ATAS * 0.03 * math.sin(i * 1.7 + k) for i, q in enumerate(lengkung(s, a, 4, -2, rnd.uniform(0.7, 1.15), 6))]
        rb.dahan_daun(kurva, rnd, 6, 0.12, 0.075, lambda t, k=k: (('bunga_merah', 0.45), ('daun_hijau', 0.55)) if t > 0.6 and k % 2 else (('daun_hijau', 0.65), ('daun_tua', 0.2), ('daun_muda', 0.15)),
                      r=0.007, mulai=0, baris=1, kulai=0.35)
    for k in range(7):   # ujung sulur menjuntai dari kasau
        s = V((X - 0.18 - 0.36 * (k % 4), 0.9 - 0.28 * k, H + 0.12))
        rb.dahan_daun([s - ATAS * 0.1 * i + V((0.015 * math.sin(i * 2 + k), 0, 0)) for i in range(4 + k % 3)], rnd, 5, 0.09, 0.055, (('daun_hijau', 0.6), ('bunga_merah', 0.4)) if k % 2 else (('daun_hijau', 0.7), ('daun_muda', 0.3)),
                      r=0.004, luar=V((0, -0.4, -1)), baris=1, kulai=0.6)
    rb.jadi(satu=True)
    for sx in (-1, 1):
        for sy in (-1, 1):
            collider((0.2, 0.2, 2.2), (sx * X, sy * Y, 0))
    interact('teduh', ['relax', 'chat'], (0, 0, 0), 0, 'stand')


@asset('payung_taman', 'Payung Taman', 'payung', placement='ground', price=875000, styles=['tropis', 'minimalis'],
       tags=['taman', 'peneduh'], tri_budget=5000, effects=dict(beauty=4, comfort=3))
def payung_taman():
    lathe([(0, 0), (0.3, 0), (0.31, 0.012), (0.305, 0.045), (0.27, 0.065), (0.07, 0.085), (0.05, 0.1), (0.048, 0.24), (0.034, 0.25), (0, 0.25)], material='beton_halus', seg=32)
    cyl(0.021, 2.42, (0, 0, 0.2), 'kayu_jati', seg=14)
    cyl(0.006, 0.09, (0, 0.045, 0.2), 'stainless', seg=8, axis='y')
    R, z0, z1, n = 1.32, 2.02, 2.52, 8
    for k in range(n):   # panel kain cekung di antara rusuk
        a0, a1 = math.tau * k / n, math.tau * (k + 1) / n
        vs, fs, m = [], [], 4
        for i in range(m + 1):
            t = 0.1 + 0.9 * i / m
            for j in range(5):
                a = a0 + (a1 - a0) * j / 4
                q = 1 - 0.045 * t * math.sin(math.pi * j / 4)
                kr = R * t / math.cos((j / 4 - 0.5) * (a1 - a0)) * math.cos((a1 - a0) / 2)
                vs.append((kr * q * math.cos(a), kr * q * math.sin(a), z1 - (z1 - z0) * t ** 1.12 - 0.035 * t * math.sin(math.pi * j / 4)))
        vs += [(x * 1.004, y * 1.004, z - 0.10 - 0.035 * math.sin(math.pi * j / 4)) for j, (x, y, z) in enumerate(vs[-5:])]
        fs += [(i * 5 + j, (i + 1) * 5 + j, (i + 1) * 5 + j + 1, i * 5 + j + 1) for i in range(m + 1) for j in range(4)]
        mesh(vs, fs, material='kain_krem' if k % 2 else 'kain_terakota', smooth=35)
        c, s = math.cos(a0), math.sin(a0)
        tube([(0.03 * c, 0.03 * s, z1 - 0.03), (0.66 * c, 0.66 * s, z1 - 0.26), (1.31 * c, 1.31 * s, z0 - 0.012)], 0.009, 'kayu_jati', seg=5)
        tube([(0.035 * c, 0.035 * s, 1.88), (0.66 * c, 0.66 * s, z1 - 0.27)], 0.008, 'kayu_jati', seg=5)
        sphere(0.013, (1.325 * c, 1.325 * s, z0 - 0.012), 'kuningan', seg=8)
    lathe([(0.24, -0.075), (0.245, -0.07), (0.1, 0.03), (0, 0.055), (0, 0.045), (0.1, 0.02), (0.24, -0.075)], (0, 0, z1), 'kain_terakota', 24)
    lathe([(0, 0), (0.05, 0), (0.05, 0.05), (0.025, 0.07), (0, 0.07)], (0, 0, 1.84), 'kayu_jati', 16)
    lathe([(0.012, 0), (0.03, 0.02), (0.034, 0.045), (0.02, 0.07), (0, 0.078)], (0, 0, z1 + 0.05), 'kayu_jati', 14)
    collider((0.5, 0.5, 1.9))


@asset('kursi_berjemur', 'Kursi Berjemur Jati', 'kursi_taman', placement='ground', price=1850000, styles=['tropis', 'minimalis'],
       tags=['duduk', 'taman', 'kolam'], tri_budget=8000, effects=dict(kenyamanan=14, energi=2, comfort=6, beauty=3), clearance=dict(left=0.5, right=0.5))
def kursi_berjemur():
    w, zr = 0.62, 0.27
    for s in (-1, 1):
        box((0.035, 1.92, 0.07), (s * (w / 2 - 0.018), 0, zr), 'kayu_jati', bevel=0.007)
        box((0.045, 0.06, 0.27), (s * (w / 2 - 0.05), -0.78, 0), 'kayu_jati', bevel=0.006)
        box((0.045, 0.06, 0.20), (s * (w / 2 - 0.05), 0.72, 0.08), 'kayu_jati', bevel=0.006)
        cyl(0.09, 0.03, (s * (w / 2 + 0.002), 0.72, 0.09), 'kayu_jati', seg=22, axis='x', bevel=0.004)
        cyl(0.094, 0.018, (s * (w / 2 + 0.002), 0.72, 0.09), 'karet_hitam', seg=22, axis='x', bevel=0.004)
        cyl(0.016, 0.042, (s * (w / 2 + 0.002), 0.72, 0.09), 'stainless', seg=10, axis='x')
    cyl(0.012, w, (0, 0.72, 0.09), 'stainless', seg=10, axis='x')
    box((w - 0.08, 0.035, 0.05), (0, -0.78, 0.14), 'kayu_jati', bevel=0.005)
    n = 13
    for i in range(n):
        box((w - 0.075, 0.075, 0.018), (0, -0.915 + i * 0.0885, zr + 0.052), 'kayu_jati', bevel=0.004, seg=1)
    # sandaran terangkat 34 derajat, berengsel di y = 0.23
    th, y0, z0 = 34, 0.235, zr + 0.055
    c, s_ = math.cos(math.radians(th)), math.sin(math.radians(th))
    for i in range(9):
        q = 0.05 + i * 0.0885
        box((w - 0.075, 0.075, 0.018), (0, y0 + q * c, z0 + q * s_), 'kayu_jati', bevel=0.004, seg=1, rot=(th, 0, 0))
    for s in (-1, 1):
        box((0.03, 0.80, 0.035), (s * 0.23, y0 + 0.40 * c + 0.02, z0 + 0.40 * s_ - 0.032), 'kayu_jati', bevel=0.004, seg=1, rot=(th, 0, 0))
        tube([(s * 0.2, y0 + 0.5 * c, z0 + 0.5 * s_ - 0.03), (s * 0.2, 0.88, zr + 0.035)], 0.010, 'stainless', seg=8)
    cushion((0.55, 1.14, 0.075), (0, -0.345, zr + 0.069), 'kain_krem', puff=0.2, seg=7, edge=0.009)
    cushion((0.55, 0.80, 0.075), (0, y0 + 0.40 * c - 0.012, z0 + 0.40 * s_ + 0.018), 'kain_krem', puff=0.2, seg=7, edge=0.009, rot=(th, 0, 0))
    cushion((0.44, 0.2, 0.09), (0, y0 + 0.66 * c - 0.055, z0 + 0.66 * s_ + 0.085), 'kain_biru', puff=0.5, seg=6, edge=0.02, rot=(th, 0, 0))
    interact('rebah', ['relax', 'nap', 'read'], (0, 0.0, zr + 0.145), 0, 'lie', approach=(-0.72, -0.1))
    collider((0.66, 1.92, 0.5))


def rantai(p0, p1, r=0.007, n=16):
    """Rantai murah: tabung dengan radius bergantian."""
    a, b = V(p0), V(p1)
    return tube([a.lerp(b, i / n) for i in range(n + 1)], r, 'stainless', seg=5, radii=[r if i % 2 else r * 0.45 for i in range(n + 1)])


@asset('ayunan_anak', 'Ayunan Anak Ganda', 'permainan', placement='ground', price=1650000, styles=['kampung', 'minimalis'],
       tags=['bermain', 'anak', 'taman'], tri_budget=9000, effects=dict(hiburan=12, beauty=2), clearance=dict(front=0.9, back=0.6))
def ayunan_anak():
    W, H = 1.12, 1.95
    for s in (-1, 1):
        for sy in (-1, 1):
            tube([(s * (W + 0.1), sy * 0.62, 0), (s * W, sy * 0.045, H - 0.03)], 0.027, 'plastik_merah', seg=12)
            cyl(0.045, 0.03, (s * (W + 0.1), sy * 0.62, 0), 'karet_hitam', seg=14)
        tube([(s * (W + 0.066), 0.42, 0.66), (s * (W + 0.066), -0.42, 0.66)], 0.02, 'plastik_merah', seg=10)
        cyl(0.05, 0.10, (s * W, 0, H), 'plastik_hitam', seg=16, axis='x')
    cyl(0.032, 2 * W + 0.02, (0, 0, H), 'plastik_biru', seg=16, axis='x')
    for k, x in enumerate((-0.52, 0.52)):
        for s in (-1, 1):
            cyl(0.04, 0.035, (x + s * 0.2, 0, H), 'plastik_hitam', seg=14, axis='x')
            cincin((x + s * 0.2, 0, H - 0.055), 0.018, 0.0055, 'stainless', 10, 'yz', seg=5)
            rantai((x + s * 0.2, 0, H - 0.07), (x + s * 0.2, 0, 0.98), n=18)
            tube([(x + s * 0.2, 0, 1.12), (x + s * 0.2, 0, 0.86)], 0.013, 'plastik_hijau', seg=8)
            rantai((x + s * 0.2, 0, 0.88), (x + s * 0.2, 0, 0.45), n=10)
        alas = [(0.215 * (i / 5 - 1), 0.44 - 0.028 * math.sin(math.pi * i / 10)) for i in range(11)]  # dudukan lentur
        prism(alas + [(a, b + 0.022) for a, b in reversed(alas)], 0.19, (x, 0, 0), 'plastik_biru' if k else 'plastik_hijau', plane='xz', bevel=0.007)
        interact(f'ayun{k + 1}', ['play'], (x, 0, 0.445), 0, 'sit', approach=(x, -0.72))
        collider((0.46, 0.24, 0.5), (x, 0, 0))
    for s in (-1, 1):
        collider((0.12, 1.3, 1.9), (s * (W + 0.05), 0, 0))


@asset('perosotan_anak', 'Perosotan Anak', 'permainan', placement='ground', price=1450000, styles=['kampung', 'minimalis'],
       tags=['bermain', 'anak', 'taman'], tri_budget=9000, effects=dict(hiburan=12, beauty=2), clearance=dict(front=0.7, back=0.6))
def perosotan_anak():
    zp, w = 1.12, 0.46
    kurva = [(-1.22, 0.17), (-1.02, 0.165), (-0.82, 0.21), (-0.58, 0.36), (-0.3, 0.58), (-0.02, 0.80), (0.22, 0.985), (0.36, 1.07), (0.5, zp), (0.62, zp + 0.003)]
    vs, fs = [], []
    k = w / 2
    prof = [(-k - 0.022, 0.13), (-k + 0.012, 0.13), (-k + 0.024, 0.03), (-k + 0.06, 0), (k - 0.06, 0), (k - 0.024, 0.03), (k - 0.012, 0.13), (k + 0.022, 0.13),
            (k + 0.016, 0.0), (k - 0.04, -0.028), (-k + 0.04, -0.028), (-k - 0.016, 0.0)]
    m = len(prof)
    for i, (y, z) in enumerate(kurva):
        a, b = kurva[max(0, i - 1)], kurva[min(len(kurva) - 1, i + 1)]
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        ny, nz = -(b[1] - a[1]) / L, (b[0] - a[0]) / L
        vs += [(x, y + ny * h, z + nz * h) for x, h in prof]
        if i:
            o = m * i
            fs += [(o - m + j, o - m + (j + 1) % m, o + (j + 1) % m, o + j) for j in range(m)]
    e = m * (len(kurva) - 1)
    for o in (0, e):      # tutup ujung profil U dengan segi empat berpasangan
        fs += [(o + 0, o + 1, o + 8 + 3), (o + 1, o + 2, o + 11), (o + 2, o + 3, o + 10, o + 11), (o + 3, o + 4, o + 9, o + 10), (o + 4, o + 5, o + 8, o + 9), (o + 5, o + 6, o + 8), (o + 6, o + 7, o + 8)]
    mesh(vs, fs, material='plastik_biru', smooth=35)
    # panggung, tangga, rangka
    box((0.54, 0.46, 0.035), (0, 0.8, zp - 0.035), 'plastik_merah', bevel=0.008)
    for s in (-1, 1):
        x = s * 0.27
        tube([(x, 1.0, zp - 0.02), (x, 1.36, 0)], 0.021, 'plastik_merah', seg=10)
        tube([(x, 0.6, zp - 0.02), (x, 0.52, 0)], 0.021, 'plastik_merah', seg=10)
        tube([(x, 1.10, 0.8), (x, 1.05, 1.18), (x, 0.98, 1.52), (x, 0.86, 1.62), (x, 0.66, 1.58), (x, 0.56, 1.42), (x, 0.55, 1.10)], 0.017, 'plastik_hijau', seg=9)
        tube([(x, 0.8, zp - 0.01), (x, 0.8, 1.612)], 0.012, 'plastik_hijau', seg=7)
        tube([(x, 0.525, 0.12), (x, 1.32, 0.12)], 0.015, 'plastik_merah', seg=8)
        tube([(s * 0.2, -0.72, 0.25), (s * 0.24, -0.72, 0)], 0.016, 'plastik_merah', seg=8)
        for y in (1.36, 0.52):
            cyl(0.034, 0.025, (x, y, 0), 'karet_hitam', seg=12)
    tube([(-0.24, -0.72, 0.012), (0.24, -0.72, 0.012)], 0.016, 'plastik_merah', seg=8)
    for i in range(4):
        z = 0.2 + i * 0.225
        y = 1.36 - 0.36 * z / zp
        box((0.52, 0.10, 0.026), (0, y, z), 'plastik_hijau', bevel=0.007)
    interact('meluncur', ['play'], (0, 0.42, zp + 0.01), 0, 'sit', approach=(0, 1.72))
    collider((0.6, 0.95, 1.3), (0, 0.93, 0))
    collider((0.52, 1.7, 0.6), (0, -0.4, 0))
