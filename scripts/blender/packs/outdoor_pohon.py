"""Pohon, perdu, dan tanaman pot. Helper ada di outdoor_tanaman.py."""
import math, random
from mathutils import Matrix, Vector
from griya import asset, collider, tube
from outdoor_tanaman import ATAS, Rimbun, V, dahan, kerangka, lengkung, pada, pot, rawat


@asset('pohon_mangga', 'Pohon Mangga', 'pohon', placement='ground', price=1850000, styles=['tropis', 'kampung'],
       tags=['tanaman', 'peneduh', 'buah'], preview=True, tri_budget=9000, lod='daun', effects=dict(beauty=9, comfort=3))
def pohon_mangga():
    rnd, rb = random.Random(11), Rimbun()
    c0 = V((0, 0, 3.05))
    gumpal = [((0.05, 0.0, 3.75), (1.05, 1.0, 0.75))]
    for i, (a, r, z) in enumerate(((20, 1.05, 3.2), (78, 1.0, 3.0), (140, 1.1, 3.25), (200, 1.0, 2.95), (262, 1.08, 3.15), (322, 1.0, 2.9))):
        k = 0.86 + 0.1 * (i % 3)
        gumpal.append(((r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), z), (k, k, k * 0.76)))
    # batang pendek berakar lebar, bercabang pada 1,2 m
    pts = [V(p) for p in ((0, 0, 0), (0.01, 0, 0.1), (0.03, 0.01, 0.32), (0.05, 0.0, 0.75), (0.02, 0.02, 1.25))]
    rb.batang(pts, 0.2, bahan='kulit_pohon', seg=12, radii=[0.27, 0.2, 0.165, 0.15, 0.17], kasar=0.3, tutup=False)
    for a in range(0, 360, 72):  # banir akar
        d = V((math.cos(math.radians(a + 15)), math.sin(math.radians(a + 15)), 0))
        rb.batang([d * 0.1 + ATAS * 0.24, d * 0.21 + ATAS * 0.07, d * 0.34 - ATAS * 0.02], 0.085, 0.045, seg=6)
    garpu = pts[-1] - ATAS * 0.08
    for i, (c, r) in enumerate(gumpal):
        c = V(c)
        ujung = garpu.lerp(c, 0.93)
        rb.batang(dahan(garpu, ujung, 5, 0.05, -0.06, rnd), 0.1 if i else 0.12, 0.035, seg=7, tutup=False, kasar=0.2)
        for _ in range(2):  # anak cabang yang terlihat dari bawah
            q = garpu.lerp(c, 0.55)
            e = c + V((rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), rnd.uniform(-0.3, 0.1)))
            rb.batang(dahan(q, e, 3, 0.06, 0, rnd), 0.04, 0.014, seg=5, tutup=False)
    ujung = rb.tajuk(gumpal, 0.41, rnd, 0.36, 0.118, per_gugus=7, pusat=c0, inti=0.72, cincin_inti=5, zmin=-0.7, kulai=0.4,
                     bobot=(('daun_hijau', 0.6), ('daun_tua', 0.3), ('daun_muda', 0.1)))
    # buah menggantung pada tangkai di sisi bawah tajuk
    calon = sorted((u for u in ujung if u[0].z < 3.15 and (u[0] - c0).xy.length > 1.1), key=lambda u: math.atan2(u[0].y, u[0].x))
    for i in range(0, len(calon), max(1, len(calon) // 9)):
        p = calon[i][0] - calon[i][1] * 0.02
        L = rnd.uniform(0.12, 0.2)
        rb.batang([p, p - ATAS * L], 0.006, 0.005, 'daun_muda', seg=3, tutup=False)
        for j in range(1 + (i % 2)):
            q = p - ATAS * (L + 0.07) + V((j * 0.1, j * 0.03, -0.03 * j))
            R = Matrix.Rotation(rnd.uniform(0, 6), 3, 'Z') @ Matrix.Rotation(0.25, 3, 'X')
            rb.bola(q, (0.062, 0.055, 0.088), 'bunga_kuning' if i % 3 == 0 else 'daun_muda', 8, 6, miring=R, bentuk=lambda t: 1 + 0.12 * t)
    rb.jadi()
    collider((0.4, 0.4, 2.0))
    rawat(0.85)


def rumpun_pisang(rb, p, tinggi, r, daun, panjang, lebar, rnd, buah=False, az0=0, potong=13, condong=(0, 0)):
    """Satu batang pisang; mengembalikan pucuk."""
    p = V(p)
    atas = p + V((condong[0], condong[1], tinggi))
    pts = [p.lerp(atas, t) for t in (0, 0.06, 0.3, 0.65, 1)]

    def jari_batang(t):
        k = [(0, 1.25), (0.06, 1.12), (0.3, 1), (0.65, 0.82), (1, 0.55)]
        return next(a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]) for a, b in zip(k, k[1:]) if t <= b[0])
    rb.batang(pts, r, bahan='daun_muda', seg=11, radii=[r * 1.25, r * 1.12, r, r * 0.82, r * 0.55], kasar=0.12)
    for i in range(6):  # upih kering yang membungkus batang semu
        a = az0 + i * 67
        z0 = tinggi * rnd.uniform(0.0, 0.3) if i % 2 else 0
        rb.upih(lambda z: p.lerp(atas, z / tinggi), lambda z: jari_batang(z / tinggi) * r, z0, z0 + tinggi * rnd.uniform(0.35, 0.6), a, rnd.uniform(75, 120),
                'kulit_pohon' if i % 3 == 0 else 'daun_hijau')
    for i in range(daun):
        k = i / max(1, daun - 1)      # 0 = daun tua terbawah, 1 = daun muda tegak
        a = az0 + i * 137.5 + rnd.uniform(-10, 10)
        L = panjang * (0.86 + 0.2 * math.sin(math.pi * min(1, k + 0.2)))
        e0, e1 = 48 + 34 * k, -62 + 78 * k + rnd.uniform(-8, 8)
        kurva = lengkung(atas - ATAS * (0.12 * (1 - k) * tinggi * 0.5), a, e0, e1, L, 9)
        rb.daun_pisang(kurva, lebar * (1 - 0.2 * k), rnd, 'daun_muda' if k > 0.85 else 'daun_hijau' if i % 3 else 'daun_tua', potong,
                       sobek=0.6 - 0.45 * k, r=0.03 * r / 0.13, kulai=34 - 14 * k)
    return atas


@asset('pohon_pisang', 'Rumpun Pohon Pisang', 'pohon', placement='ground', price=325000, styles=['tropis', 'kampung'],
       tags=['tanaman', 'buah'], preview=True, tri_budget=9000, lod='daun', effects=dict(beauty=6))
def pohon_pisang():
    rnd, rb = random.Random(5), Rimbun()
    atas = rumpun_pisang(rb, (0, 0, 0), 2.1, 0.135, 10, 1.8, 0.64, rnd, az0=20, potong=14, condong=(0.06, -0.04))
    rumpun_pisang(rb, (0.55, 0.32, 0), 1.25, 0.09, 6, 1.2, 0.46, rnd, az0=70, potong=11, condong=(0.12, 0.08))
    rumpun_pisang(rb, (-0.42, 0.34, 0), 0.55, 0.055, 4, 0.75, 0.27, rnd, az0=160, potong=8, condong=(-0.06, 0.05))
    for a in (100, 235):  # daun kering menggantung
        rb.daun_pisang(lengkung(atas - ATAS * 0.22, a, 5, -88, 1.15, 7, 0.4), 0.3, rnd, 'kulit_pohon', 8, 0.6, 'kulit_pohon', 0.016, 75, layu=True)
    # tandan melengkung ke depan, sisir buah, lalu jantung
    t = lengkung(atas - ATAS * 0.1, -68, 62, -90, 1.35, 12, 0.75)
    rb.batang(t, 0.03, 0.014, 'daun_muda', seg=6)
    for i in range(6):
        p, d = pada(t, 0.47 + 0.075 * i)
        d, s, u = kerangka(d, V((0.3, 1, 0.1)))
        n = 9 - i // 2
        for j in range(n):
            a = math.tau * (j + 0.5 * (i % 2)) / n
            o = s * math.cos(a) + u * math.sin(a)
            L = 0.165 - 0.014 * i
            q = p + o * 0.02
            jari = [q, q + o * L * 0.42 + d * L * 0.1, q + o * L * 0.68 - d * L * 0.3, q + o * L * 0.78 - d * L * 0.72]
            rb.batang(jari, 0.02, bahan='bunga_kuning' if i < 2 else 'daun_muda', seg=5, radii=[0.010, 0.021, 0.020, 0.007])
    e, d = pada(t, 1.0)
    rb.bola(e + d * 0.1, (0.068, 0.068, 0.15), 'bunga_merah', 10, 8, miring=(-d).to_track_quat('Z', 'Y').to_matrix(), bentuk=lambda x: 1.05 + 0.3 * x)
    dd, s, u = kerangka(d, V((0, -1, 0)))
    for k in (-1, 1):  # kelopak jantung yang membuka
        rb.helai(e + d * 0.02 + s * k * 0.05, s * k + d * 0.7, 0.16, 0.12, 'bunga_merah', atas=-d, baris=2, lengkung=-0.3)
    rb.jadi()
    collider((0.32, 0.32, 1.9))
    collider((0.2, 0.2, 1.2), (0.57, 0.34, 0))
    rawat(0.75)


@asset('palem_kuning', 'Palem Kuning', 'pohon', placement='ground', price=475000, styles=['tropis', 'minimalis'],
       tags=['tanaman', 'palem'], tri_budget=9000, lod='daun', effects=dict(beauty=7))
def palem_kuning():
    rnd, rb = random.Random(3), Rimbun()
    batang = [(0, 0, 1.55), (0.17, 0.06, 1.3), (-0.15, 0.1, 1.4), (0.05, -0.18, 1.05), (-0.17, -0.1, 0.85), (0.2, -0.13, 0.7), (0.02, 0.21, 1.0), (-0.28, 0.03, 0.45)]
    for i, (x, y, h) in enumerate(batang):
        d = V((x, y, 0))
        p0, p1 = d * 0.8, d * 2.1 + ATAS * h
        n = max(3, round(h / 0.17))
        pts, rad = [], []
        for j in range(n + 1):  # ruas: gelang menonjol di setiap buku
            c = p0.lerp(p1, j / n) + d * (-0.25 * math.sin(math.pi * j / n))
            if j:
                pts.append(c - ATAS * 0.012)
                rad.append(0.029)
            pts.append(c)
            rad.append(0.035 if 0 < j < n else 0.032)
            if j < n:
                pts.append(c + ATAS * 0.012)
                rad.append(0.029)
        rb.batang(pts, 0.03, bahan='bambu', seg=6, radii=rad, tutup=False)
        tj = (p1 - p0).normalized()
        q = p1 + tj * 0.3
        rb.batang([p1 - tj * 0.02, p1 + tj * 0.06, p1 + tj * 0.2, q], 0.04, bahan='daun_muda', seg=7, radii=[0.034, 0.043, 0.034, 0.018], tutup=False)
        m = 6 if h > 1.2 else 5 if h > 0.8 else 4
        a0 = math.degrees(math.atan2(y, x)) if i else 0
        for j in range(m):
            k = j / (m - 1)
            a = a0 + (j * 137.5 if i == 0 else (j - (m - 1) / 2) * 62) + rnd.uniform(-12, 12)
            L = (0.95 + 0.3 * h) * rnd.uniform(0.88, 1.08)
            e0 = 58 + 24 * rnd.random() + (10 if j == m // 2 else 0)
            rb.pelepah(lengkung(q - tj * 0.08, a, e0, -38 + 25 * rnd.random(), L, 6), 14 if h > 0.8 else 12, 0.38 * (0.75 + 0.2 * h), 0.042, rnd,
                       (('daun_hijau', 0.6), ('daun_muda', 0.4)) if (i + j) % 3 else (('daun_hijau', 0.8), ('daun_tua', 0.2)),
                       r=0.011, baris=2, kulai=0.35)
    rb.jadi()
    collider((0.55, 0.5, 1.4))
    rawat(0.8)


@asset('perdu_pucuk_merah', 'Perdu Pucuk Merah', 'perdu', placement='ground', price=95000, styles=['tropis', 'minimalis'],
       tags=['tanaman', 'perdu'], tri_budget=6500, lod='daun', effects=dict(beauty=4))
def perdu_pucuk_merah():
    rnd, rb = random.Random(8), Rimbun()
    for a in range(0, 360, 90):
        e = V((0.12 * math.cos(math.radians(a)), 0.12 * math.sin(math.radians(a)), 0.45))
        rb.batang(dahan((0.02 * (a % 180 > 0), 0, 0), e, 3, 0.05, 0, rnd), 0.022, 0.012, seg=5, tutup=False)
    gumpal = [((0, 0, 0.5), (0.36, 0.36, 0.34)), ((0.01, 0.01, 0.78), (0.32, 0.32, 0.36)), ((0, 0, 1.08), (0.225, 0.225, 0.36))]
    ujung = rb.tajuk(gumpal, 0.088, rnd, 0.095, 0.042, per_gugus=5, inti=0.86, zmin=-0.75, buka=0.9, kulai=0.05, baris=1, seg_inti=10,
                     bobot=(('daun_hijau', 0.62), ('daun_tua', 0.38)))
    for q, o in ujung:  # tunas merah di pucuk, makin rapat ke atas
        if rnd.random() < 0.12 + 0.85 * max(0, o.z + 0.15) ** 0.7 * (0.35 + q.z / 1.9):
            arah = (o + ATAS * 1.3).normalized()
            rb.gugus(q, arah, 4, 0.072, 0.028, rnd, (('bunga_merah', 0.75), ('cat_terakota', 0.25)), buka=0.45, kulai=-0.25, baris=1, normal=(o + ATAS * 0.4).normalized())
    rb.jadi()
    collider((0.5, 0.5, 1.3))
    rawat(0.7)


@asset('pot_monstera', 'Monstera dalam Pot Tanah Liat', 'tanaman_pot', placement='floor', price=285000, styles=['tropis', 'scandinavian', 'minimalis'],
       tags=['tanaman', 'pot', 'indoor'], tri_budget=6500, lod='daun', effects=dict(beauty=6))
def pot_monstera():
    rnd, rb = random.Random(21), Rimbun()
    z = pot(0.2, 0.34)
    # turus sabut dan batang merambat
    rb.batang([V((0.01, 0.05, z - 0.05)), V((0.01, 0.05, z + 0.3)), V((0.015, 0.05, z + 0.62))], 0.02, 0.018, 'kulit_pohon', seg=8, kasar=0.5)
    sulur = [V((0.03 * math.cos(i * 1.4) + 0.01, 0.05 + 0.034 * math.sin(i * 1.4) - 0.01, z - 0.03 + 0.085 * i)) for i in range(8)]
    rb.batang(sulur, 0.015, 0.009, 'daun_hijau', seg=6)
    n = 13
    for i in range(n):
        k = i / (n - 1)
        a = -90 + (i if i < n - 1 else 0.25) * 137.5 + rnd.uniform(-8, 8)
        p0 = pada(sulur, 0.1 + 0.85 * k)[0]
        L = 0.42 - 0.12 * k + rnd.uniform(-0.03, 0.03)
        t = lengkung(p0, a, 66 + 14 * k, 8 + 48 * k, L, 5)
        rb.batang(t, 0.0075, 0.005, 'daun_muda', seg=5, tutup=False)
        o = V((math.cos(math.radians(a)), math.sin(math.radians(a)), 0))
        turun = 0.75 - 0.35 * k
        arah = o * 0.75 - ATAS * turun
        besar = (0.36 - 0.10 * k) * rnd.uniform(0.9, 1.08)
        bahan = 'daun_muda' if i == n - 1 else 'daun_tua' if i % 3 == 0 else 'daun_hijau'
        rb.daun_belah(t[-1], arah, (o * turun + ATAS * 0.9).normalized(), besar, bahan, rnd, belah=0 if i == n - 1 else 3 if k > 0.7 else 4,
                      lubang=0 if i == n - 1 else 3, lengkung=rnd.uniform(0.12, 0.3), luar=(o + ATAS).normalized())
    rb.jadi()
    collider((0.42, 0.42, 1.0))
    rawat(0.65)
