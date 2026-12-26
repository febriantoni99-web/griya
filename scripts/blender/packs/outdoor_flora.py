"""Katalog tanaman gelombang 2: pohon besar, semak, rumput, dan tanaman pot. Tiap dahan/pelepah satu bagian lepas agar LOD ringan."""
import math, random
from mathutils import Matrix, Vector
from griya import asset, box, collider, cyl, lathe, snap, tube
from outdoor_tanaman import ATAS, Rimbun, V, acak_arah, dahan, fibonacci, kerangka, lengkung, pada, pot, rawat


def arah(az, el=0.0):
    a, e = math.radians(az), math.radians(el)
    return V((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))


@asset('pohon_kelapa', 'Pohon Kelapa', 'pohon', placement='ground', price=1250000, styles=['tropis', 'kampung'],
       tags=['tanaman', 'peneduh', 'buah', 'palem'], tri_budget=9000, lod='daun', effects=dict(beauty=8, comfort=2))
def pohon_kelapa():
    rnd, rb = random.Random(4), Rimbun()
    sumbu = [V((-0.42 + 0.75 * (t ** 1.7), 0.05 * math.sin(t * 3), 4.9 * t)) for t in (i / 24 for i in range(25))]
    pts, rad = [], []
    for i, p in enumerate(sumbu):  # bekas pelepah: cincin bergerigi halus
        t = i / 24
        r = 0.115 - 0.035 * t + 0.10 * max(0, 1 - t * 9) ** 1.5
        pts += [p, p + ATAS * 0.035]
        rad += [r * 1.05, r * 0.97]
    rb.batang(pts, 0.12, bahan='kulit_pohon', seg=9, radii=rad, kasar=0.06)
    puncak = sumbu[-1] + V((0.02, 0, 0.1))
    rb.bola(puncak - ATAS * 0.05, (0.15, 0.15, 0.26), 'kulit_pohon', 8, 6)
    n = 17
    for i in range(n):
        k = i / (n - 1)                      # 0 = pelepah tua terkulai, 1 = pucuk tegak
        a = i * 137.5 + rnd.uniform(-8, 8)
        L = 2.25 * (0.92 + 0.16 * math.sin(math.pi * k)) * (1 - 0.25 * k ** 4)
        e0, e1 = -8 + 88 * k ** 0.8, -88 + 92 * k + rnd.uniform(-8, 8)
        kurva = lengkung(puncak + arah(a) * 0.08 + ATAS * 0.12 * k, a, e0, e1, L, 20)
        bobot = (('daun_muda', 0.7), ('daun_hijau', 0.3)) if k > 0.85 else (('daun_hijau', 0.7), ('daun_tua', 0.3)) if k > 0.25 else (('daun_tua', 0.6), ('daun_hijau', 0.4))
        rb.sirip(kurva, 0.62, 0.062, rnd, bobot, r=0.034, mulai=3, vee=0.15, kulai=0.5, maju=0.55)
    for i in range(9):  # dua tandan kelapa
        a = 215 + (i % 5) * 26 if i < 5 else 20 + (i - 5) * 30
        q = puncak + arah(a, -20 - 14 * (i % 2)) * (0.25 + 0.03 * (i % 3)) - ATAS * (0.12 + 0.1 * (i % 3))
        rb.batang([puncak, puncak.lerp(q, 0.6) + ATAS * 0.05, q], 0.012, 0.01, 'daun_muda', seg=3, tutup=False)
        rb.bola(q - ATAS * 0.08, (0.10, 0.095, 0.125), 'daun_muda' if i % 3 else 'bunga_kuning', 8, 6, bentuk=lambda t: 1 - 0.12 * t)
    rb.jadi(satu=True)
    collider((0.34, 0.34, 2.2), (-0.38, 0, 0))
    rawat(0.8)


@asset('pohon_kamboja', 'Pohon Kamboja', 'pohon', placement='ground', price=1100000, styles=['tropis', 'klasik'],
       tags=['tanaman', 'bunga'], tri_budget=9000, lod='daun', effects=dict(beauty=9))
def pohon_kamboja():
    rnd, rb = random.Random(12), Rimbun()
    ujung = []

    def cabang(p, d, L, r, lv):
        q = p + d * L
        rb.batang([p - d * r * 0.4, p.lerp(q, 0.5) + acak_arah(rnd) * L * 0.05 - ATAS * L * 0.05, q, q + d * r * 0.5], r, bahan='kulit_pohon', seg=8 if lv < 2 else 6,
                  radii=[r, r * 0.86, r * 0.98, r * 0.55], kasar=0.12)
        if lv == 4:
            ujung.append((q + d * r * 0.4, d))
            return
        m = 3 if lv in (0, 2) else 2
        a0 = rnd.uniform(0, 360)
        _, s, u = kerangka(d, V((0.3, 0.9, 0.2)))
        for i in range(m):
            a = math.radians(a0 + 360 * i / m + rnd.uniform(-15, 15))
            e = (d * 0.95 + (s * math.cos(a) + u * math.sin(a)) * rnd.uniform(0.65, 0.95) + ATAS * 0.28).normalized()
            cabang(q, e, L * rnd.uniform(0.72, 0.86) if lv else 0.62, r * 0.74, lv + 1)
    cabang(V((0, 0, -0.02)), V((0.05, -0.02, 1)).normalized(), 0.72, 0.105, 0)
    pusat = sum((q for q, _ in ujung), V((0, 0, 0))) / len(ujung)
    for i, (q, d) in enumerate(ujung):  # roset daun lonjong di ujung ranting gemuk
        o = ((q - pusat).normalized() * 0.5 + ATAS * 0.7 + d * 0.4).normalized()
        rb.gugus(q, o, 9, 0.3, 0.092, rnd, (('daun_hijau', 0.75), ('daun_tua', 0.25)), buka=1.0, kulai=0.12, baris=3, halus=0.55)
        if i % 5 != 4:
            for j in range(5):
                b = (o + acak_arah(rnd) * 0.75).normalized()
                p = q + o * 0.05 + b * 0.085
                rb.bunga(p, b, 0.062, 'bunga_putih', rnd)
    for j in range(5):  # bunga gugur
        a = rnd.uniform(0, 360)
        rb.bunga(arah(a) * rnd.uniform(0.35, 0.95) + ATAS * 0.006, ATAS, 0.06, 'bunga_putih', rnd)
    rb.jadi(satu=True)
    collider((0.26, 0.26, 1.2))
    rawat(0.75)


@asset('ketapang_kencana', 'Ketapang Kencana', 'pohon', placement='ground', price=950000, styles=['minimalis', 'tropis'],
       tags=['tanaman', 'peneduh'], tri_budget=9000, lod='daun', effects=dict(beauty=8, comfort=2))
def ketapang_kencana():
    rnd, rb = random.Random(31), Rimbun()
    H = 4.7
    rb.batang([V((0.02 * math.sin(i * 1.3), 0.02 * math.cos(i * 1.7), H * i / 9)) for i in range(10)], 0.075, 0.014, seg=8, kasar=0.1)
    for lv, (z, R, m) in enumerate(((1.55, 1.35, 6), (2.15, 1.42, 6), (2.75, 1.25, 6), (3.3, 1.0, 5), (3.78, 0.75, 5), (4.2, 0.5, 4), (4.55, 0.3, 4))):
        for i in range(m):   # payung datar bertingkat, ciri ketapang
            a = lv * 31 + 360 * i / m + rnd.uniform(-9, 9)
            L = R * rnd.uniform(0.86, 1.06)
            n = max(3, round(L / 0.19))
            utama = [V((0, 0, z)) + arah(a, 16) * 0.12 * min(1, j) + arah(a, 3 + rnd.uniform(-2, 2)) * (L * j / n) for j in range(n + 1)]
            kw = dict(buka=1.3, kulai=0.0, baris=1, halus=0.75)
            bobot = (('daun_hijau', 0.7), ('daun_muda', 0.3)) if lv % 2 else (('daun_hijau', 0.6), ('daun_tua', 0.4))
            rb.dahan_daun(utama, rnd, 7, 0.168, 0.09, bobot, mulai=max(1, n // 3), r=0.016 * R + 0.004, **kw)
            for j in range(max(1, n // 3), n, 2):   # ranting samping zigzag
                sisi = 1 if j % 4 < 2 else -1
                for sg in ((sisi,) if L < 0.7 else (sisi, -sisi)):
                    w = 0.17 + 0.34 * L * (1 - j / n) * 0.8
                    d = arah(a + sg * 58, 2)
                    k = max(2, round(w / 0.16))
                    rb.dahan_daun([utama[j] + d * w * q / k for q in range(k + 1)], rnd, 6, 0.165, 0.09, bobot, r=0.006, **kw)
    rb.jadi(satu=True)
    collider((0.24, 0.24, 1.5))
    rawat(0.7)


@asset('rumpun_bambu', 'Rumpun Bambu Kuning', 'pohon', placement='ground', price=425000, styles=['tropis', 'kampung'],
       tags=['tanaman', 'peneduh', 'bambu'], tri_budget=9000, lod='daun', effects=dict(beauty=6))
def rumpun_bambu():
    rnd, rb = random.Random(77), Rimbun()
    for i in range(12):
        a, r = i * 137.5, 0.085 * math.sqrt(i + 0.3)
        p, H = arah(a) * r, rnd.uniform(3.1, 4.9)
        miring = arah(a + rnd.uniform(-20, 20)) * (0.12 + r * 0.9) * H * 0.32
        n = 11
        f = lambda t: p + miring * (t ** 2.2) * 1.5 + ATAS * H * (t - 0.10 * t ** 3)
        pts, rad, R = [], [], rnd.uniform(0.026, 0.037)
        for j in range(n + 1):   # buku bambu
            t = j / n
            q = f(t)
            pts += [q, q + ATAS * 0.018]
            rad += [R * (1.18 - 0.8 * t), R * (1.0 - 0.78 * t)]
        rb.batang(pts, R, bahan='bunga_kuning' if i % 4 == 1 else 'daun_muda' if i % 2 else 'bambu', seg=6, radii=rad)
        for j in range(5 + i % 2, n + 1):   # cabang berdaun runcing di tiap buku atas
            q, k = pts[2 * j], j / n
            for sg in (0, 180) if j % 2 else (90,):
                az = a + sg + rnd.uniform(-50, 50)
                L = rnd.uniform(0.45, 0.7) * (1.15 - 0.4 * k)
                rb.dahan_daun(lengkung(q, az, 38, -30, L, 3), rnd, 5, 0.27, 0.042, (('daun_hijau', 0.55), ('daun_muda', 0.35), ('daun_tua', 0.1)), r=0.004, bahan='daun_muda',
                              buka=0.9, kulai=0.75, baris=1, halus=0.5)
    for i in range(3):  # rebung
        q = arah(40 + 120 * i) * 0.42
        rb.batang([q, q + ATAS * 0.12, q + ATAS * 0.3], 0.04, bahan='kulit_pohon', seg=7, radii=[0.045, 0.038, 0.004])
    rb.jadi(satu=True)
    collider((0.72, 0.72, 2.0))
    rawat(0.85)


@asset('semak_bougenville', 'Semak Bugenvil', 'perdu', placement='ground', price=145000, styles=['tropis', 'klasik'],
       tags=['tanaman', 'perdu', 'bunga'], tri_budget=8000, lod='daun', effects=dict(beauty=6))
def semak_bougenville():
    rnd, rb = random.Random(19), Rimbun()
    for a in (10, 130, 250):
        rb.batang(dahan((0.03, 0, -0.01), arah(a) * 0.16 + ATAS * 0.42, 3, 0.08, 0, rnd), 0.03, 0.016, seg=6, tutup=False)
    rb.bola((0, 0, 0.66), (0.50, 0.46, 0.42), 'daun_tua', 11, 8, kasar=0.35, benih=3)
    pusat = V((0, 0, 0.5))
    luar = lambda p: ((p - pusat).normalized() + ATAS * 0.2).normalized()
    for i, d in enumerate(fibonacci(74, -0.5)):   # sulur pendek melengkung dari badan semak, ujungnya penuh braktea
        az, el = math.degrees(math.atan2(d.y, d.x)), math.degrees(math.asin(d.z))
        panjang = i % 9 == 4                       # beberapa sulur liar yang menjulur
        L = rnd.uniform(0.62, 0.8) if panjang else rnd.uniform(0.3, 0.44)
        awal = V((d.x * 0.36, d.y * 0.33, 0.64 + d.z * 0.32))
        kurva = lengkung(awal, az + rnd.uniform(-25, 25), min(80, el + 30), el - 50 + 25 * max(0, d.z), L, 7 if panjang else 4)
        mekar = 0.35 if d.z > -0.1 and rnd.random() < 0.72 else 0.95
        rb.dahan_daun(kurva, rnd, 5, 0.088, 0.066, lambda t, b=mekar: (('bunga_merah', 0.95), ('daun_muda', 0.05)) if t > b else (('daun_hijau', 0.7), ('daun_tua', 0.3)),
                      mulai=1, r=0.005, luar=luar, buka=0.75, kulai=0.05, baris=1, halus=0.7)
    rb.jadi(satu=True)
    collider((0.7, 0.7, 0.9))
    rawat(0.85)


@asset('rumpun_alang_alang', 'Rumpun Alang-alang', 'perdu', placement='ground', price=45000, styles=['tropis', 'minimalis'],
       tags=['tanaman', 'rumput'], tri_budget=5000, lod='daun', effects=dict(beauty=3), colliders=False)
def rumpun_alang_alang():
    rnd, rb = random.Random(6), Rimbun()
    for i in range(15):
        a = i * 137.5
        p = arah(a) * 0.055 * math.sqrt(i)
        for j in range(9):   # satu rumpun kecil = satu bagian
            d = (arah(a + rnd.uniform(-100, 100)) * rnd.uniform(0.12, 0.5) + ATAS).normalized()
            rb.helai(p, d, rnd.uniform(0.5, 0.95), 0.02, ('daun_hijau', 'daun_muda', 'daun_hijau', 'daun_tua')[(i + j) % 4], atas=-arah(a) + ATAS * 0.2, baris=3,
                     lengkung=rnd.uniform(-0.55, -0.2), luar=(arah(a) * 0.5 + ATAS).normalized(), halus=0.6)
        if i % 2 == 0:   # malai putih berbulu
            t = lengkung(p, a, 82, 58, rnd.uniform(0.85, 1.12), 6)
            rb.batang(t, 0.0035, 0.002, 'daun_muda', seg=3, tutup=False)
            e = (t[-1] - t[-2]).normalized()
            rb.batang([t[-1] - e * 0.02, t[-1] + e * 0.05, t[-1] + e * 0.13, t[-1] + e * 0.21 + arah(a) * 0.015], 0.02, bahan='bunga_putih', seg=6, radii=[0.004, 0.017, 0.014, 0.002])
    rb.jadi(satu=True)
    rawat(0.65)


# ---------------------------------------------------------------- tanaman pot

@asset('pot_lidah_mertua', 'Lidah Mertua Pot Berkaki', 'tanaman_pot', placement='floor', price=195000, styles=['minimalis', 'scandinavian'],
       tags=['tanaman', 'pot', 'indoor'], tri_budget=4000, lod='daun', effects=dict(beauty=5))
def pot_lidah_mertua():
    rnd, rb = random.Random(9), Rimbun()
    for a in range(45, 405, 90):  # dudukan kayu berkaki empat
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        box((0.026, 0.026, 0.27), (0.147 * c, 0.147 * s, 0), 'kayu_oak', bevel=0.005, rot=(0, 0, a))
    for r in (0, 90):
        box((0.28, 0.022, 0.03), (0, 0, 0.115 - 0.0005 * r / 90), 'kayu_oak', bevel=0.004, rot=(0, 0, 45 + r))
    lathe([(0, 0), (0.105, 0), (0.12, 0.01), (0.129, 0.06), (0.131, 0.19), (0.127, 0.198), (0.118, 0.198), (0.115, 0.185), (0.113, 0.165)], (0, 0, 0.146), 'keramik_putih', 32)
    lathe([(0.113, 0.165), (0.06, 0.172), (0, 0.175)], (0, 0, 0.146), 'tanah', 20)
    z = 0.146 + 0.165
    for i in range(12):
        a = i * 137.5
        r = 0.022 * math.sqrt(i)
        L = (0.66 - 0.027 * i) * rnd.uniform(0.9, 1.08)
        rb.pedang(arah(a) * r + ATAS * z, (arah(a) * (0.07 + 0.032 * i) + ATAS * 1.4), L, 0.062, 'daun_tua' if i % 3 else 'daun_hijau', atas=-arah(a + rnd.uniform(-50, 50)),
                  puntir=rnd.uniform(-0.7, 0.7), lengkung=-0.06, cekung=0.3, baris=6, tepi='daun_muda' if i % 4 else 'bunga_kuning')
    rb.jadi(satu=True)
    collider((0.32, 0.32, 0.8))
    rawat(0.6)


@asset('tanaman_gantung', 'Tanaman Sirih Gading Gantung', 'tanaman_pot', placement='ceiling', price=125000, styles=['tropis', 'scandinavian'],
       tags=['tanaman', 'pot', 'gantung', 'indoor'], tri_budget=5000, lod='daun', effects=dict(beauty=5), colliders=False)
def tanaman_gantung():
    rnd, rb = random.Random(14), Rimbun()
    lathe([(0, -0.012), (0.03, -0.012), (0.034, -0.004), (0.034, 0)], material='kuningan', seg=20)
    tube([(0, 0, -0.01), (0, 0, -0.035), (0.012, 0, -0.05), (0.012, 0, -0.066), (0, 0, -0.078), (-0.011, 0, -0.068)], 0.003, 'kuningan', seg=6)
    z = -0.62
    for i in range(3):   # tali rami bersimpul
        d = arah(90 + 120 * i)
        tube([(0, 0, -0.075), tuple(d * 0.055 + ATAS * -0.33), tuple(d * 0.128 + ATAS * (z + 0.13)), tuple(d * 0.115 + ATAS * z), tuple(d * 0.02 - ATAS * (0.018 - z))], 0.0035, 'kain_krem', seg=5)
        rb.bola(d * 0.055 - ATAS * 0.33, (0.010, 0.010, 0.012), 'kain_krem', 6, 4)
    rb.bola((0, 0, -0.09), (0.013, 0.013, 0.02), 'kain_krem', 7, 5)
    lathe([(0, 0), (0.05, 0), (0.09, 0.02), (0.118, 0.065), (0.124, 0.125), (0.12, 0.13), (0.112, 0.125), (0.108, 0.105)], (0, 0, z), 'cat_terakota', 26)
    lathe([(0.108, 0.105), (0.05, 0.115), (0, 0.118)], (0, 0, z), 'tanah', 16)
    lathe([(0.02, -0.075), (0.008, -0.03), (0.012, -0.018), (0, -0.012)], (0, 0, z), 'kain_krem', 8)
    for i in range(11):   # sulur menjuntai
        a, L = i * 137.5, rnd.uniform(0.35, 0.95)
        n = max(5, round(L / 0.075) + 2)
        awal = arah(a) * 0.06 + ATAS * (z + 0.11)
        kurva = [awal, arah(a) * 0.105 + ATAS * (z + 0.165), arah(a) * 0.15 + ATAS * (z + 0.13)]
        for j in range(n - 3):
            kurva.append(kurva[-1] - ATAS * 0.078 + arah(a + 90) * 0.02 * math.sin(j * 1.1 + i) + arah(a) * (0.016 if j < 2 else -0.004))
        rb.pita(kurva, 0.0035, 0.002, 'daun_muda', atas=arah(a))
        for j in range(1, len(kurva)):
            sg = 1 if j % 2 else -1
            f = 1.1 - 0.5 * j / len(kurva)
            d = arah(a + sg * 55, 5) + ATAS * -0.75 if j > 2 else arah(a + sg * 50, 30)
            rb.helai(kurva[j], d, 0.10 * f, 0.082 * f, 'daun_muda' if (i + j) % 3 == 0 else 'daun_hijau', atas=arah(a) + ATAS * 0.3, baris=2, lengkung=0.2, tengah=True, lipat=0.2,
                     luar=(arah(a) + ATAS * 0.5).normalized(), halus=0.45, puncak=0.32)
    for i in range(9):
        a = i * 137.5 + 60
        rb.helai(V((0, 0, z + 0.115)) + arah(a) * 0.03, arah(a, 35 + 5 * i), 0.13, 0.085, 'daun_hijau' if i % 2 else 'daun_muda', baris=2, tengah=True, lipat=0.2, luar=ATAS, halus=0.4, puncak=0.32)
    rb.jadi(satu=True)


@asset('deret_pot_terakota', 'Deret Pot Tanah Liat', 'tanaman_pot', placement='ground', price=265000, styles=['kampung', 'tropis'],
       tags=['tanaman', 'pot', 'bunga', 'dapur_hidup'], tri_budget=8000, lod='daun', effects=dict(beauty=6))
def deret_pot_terakota():
    rnd, rb = random.Random(23), Rimbun()
    # 1: cabai berbuah
    x = -0.56
    z = pot(0.13, 0.23, loc=(x, 0.01, 0), seg=22)
    p = V((x, 0.01, z - 0.02))
    for i in range(7):
        a = i * 137.5
        kurva = lengkung(p + ATAS * (0.1 + 0.02 * i), a, 62, 22, 0.24, 3)
        rb.dahan_daun(kurva, rnd, 5, 0.075, 0.032, (('daun_hijau', 0.8), ('daun_muda', 0.2)), r=0.004, bahan='daun_hijau', buka=1.0, kulai=0.35, baris=1)
        for k in (2, 3):
            q = kurva[k] + arah(a + 60 * k) * 0.02
            rb.batang([q, q - ATAS * 0.03, q - ATAS * 0.075 + arah(a) * 0.008], 0.007, bahan='bunga_merah' if (i + k) % 3 else 'daun_muda', seg=5, radii=[0.005, 0.0075, 0.001])
    rb.batang([p, p + V((0.006, 0, 0.12)), p + ATAS * 0.24], 0.009, 0.005, 'daun_hijau', seg=5)
    # 2: aglonema berdaun merah
    x = -0.17
    z = pot(0.165, 0.27, loc=(x, 0, 0), seg=24, bibir=0.05)
    for i in range(14):
        a, k = i * 137.5, i / 13
        t = lengkung(V((x, 0, z - 0.01)) + arah(a) * 0.02, a, 58 + 26 * k, 25 + 50 * k, 0.16 + 0.05 * k, 3)
        rb.pita(t, 0.004, 0.003, 'daun_muda')
        rb.helai(t[-1], arah(a, 14 + 40 * k), 0.2 - 0.05 * k, 0.092, ('bunga_merah', 'daun_hijau', 'daun_tua')[i % 3 if k < 0.75 else 0], baris=3, tengah=True, lipat=0.25, lengkung=0.4, luar=(ATAS + arah(a) * 0.4).normalized(), halus=0.4)
    # 3: kaktus kolom berusuk
    x = 0.22
    z = pot(0.115, 0.17, loc=(x, -0.05, 0), seg=22)
    for dx, dy, h, r in ((0, 0, 0.36, 0.05), (0.055, 0.02, 0.17, 0.034), (-0.045, 0.03, 0.12, 0.03)):
        ring, m = [], 16
        verts, nor, uvs, faces = [], [], [], []
        prof = [(0.8, 0), (1, 0.18), (1.0, 0.75), (0.86, 0.9), (0.5, 0.98), (0.05, 1.0)]
        for i, (kr, kz) in enumerate(prof):
            for j in range(m + 1):
                an = math.tau * j / m
                rr = r * kr * (1.0 if j % 2 else 0.78)
                d = V((math.cos(an), math.sin(an), 0))
                verts.append(V((x + dx, -0.05 + dy, z - 0.01 + h * kz)) + d * rr)
                nor.append((d + ATAS * (0.0 if i < 3 else 0.5 * (i - 2))).normalized())
                uvs.append((an * r, h * kz))
                if i and j < m:
                    q = i * (m + 1) + j
                    faces.append((q - m - 1, q - m, q + 1, q))
        rb.tambah(verts, nor, faces, uvs, 'daun_hijau')
    rb.bunga(V((x, -0.05, z + 0.348)), ATAS, 0.045, 'bunga_merah', rnd, n=7)
    rb.bunga(V((x + 0.055, -0.03, z + 0.158)), ATAS, 0.032, 'bunga_kuning', rnd, n=6)
    # 4: lidah buaya
    x = 0.56
    z = pot(0.15, 0.2, loc=(x, 0.01, 0), seg=24)
    for i in range(15):
        k = i / 14
        a = i * 137.5
        rb.pedang(V((x, 0.01, z - 0.015)) + arah(a) * (0.045 - 0.035 * k), arah(a, 28 + 52 * k), 0.3 - 0.06 * k, 0.05, 'daun_hijau' if i % 3 else 'daun_muda', atas=ATAS,
                  lengkung=-0.35 + 0.3 * k, baris=5, tebal=0.016)
    rb.jadi(satu=True)
    collider((1.4, 0.34, 0.6))
    rawat(0.65)
