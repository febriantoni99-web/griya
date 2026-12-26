"""Kota bagian B: perlengkapan jalan dan proyek, taman, olahraga, dan rekreasi. Depan = -Y."""
import math
import random

from mathutils import Vector

from city_b_kit import *  # noqa: F401,F403
from outdoor_tanaman import ATAS, Rimbun, V, lengkung as busur3, fibonacci


# ==================================================================== lampu dan rambu

@alat('lampu_led', 'Lampu Jalan LED', 6_500_000, ['minimalis'], ['lampu', 'jalan'], el=10, az=60)
def lampu_led():
    bx(0, 0, 0, 0.42, 0.42, 0.25, 'beton_halus')
    sil(0, 0, 0.25, 0.11, 6.6, 'baja_hitam', 8, 0.06)
    bx(0, -0.13, 1.0, 0.16, 0.06, 0.4, 'aluminium', bot=True)
    pipa([(0, 0, 6.8), (0, -0.15, 7.35), (0, -0.7, 7.75), (0, -1.5, 7.92)], 0.05, 'baja_hitam', 6)
    pipa([(0, 0.02, 6.1), (0, -0.5, 7.0), (0, -0.95, 7.8)], 0.025, 'baja_hitam', 4)
    bx(0, -2.0, 7.86, 0.34, 1.3, 0.1, 'aluminium', bot=True, t=0.85)
    B = Bidang()
    B.q([(-0.13, -1.45, 7.85), (-0.13, -2.55, 7.85), (0.13, -2.55, 7.85), (0.13, -1.45, 7.85)][::-1], 'lampu_putih')
    B.jadi()
    bx(0, -2.0, 7.96, 0.24, 0.9, 0.04, 'baja_hitam')


@alat('lampu_lalu_lintas', 'Lampu Lalu Lintas', 38_000_000, ['minimalis'], ['jalan'], el=10, az=28)
def lampu_lalu_lintas():
    """Tiang di trotoar, lengan ke atas jalan (+X) dan penyeimbang bersinyal pejalan (-X), muka lampu ke -Y."""
    bx(0, 0, 0, 0.5, 0.5, 0.22, 'beton_halus')
    sil(0, 0, 0.22, 0.12, 5.6, 'baja_hitam', 8, 0.09)
    sil(0, 0, 0.9, 0.125, 0.5, 'bunga_kuning', 8)
    batang((-2.2, 0, 5.66), (2.75, 0, 5.72), 0.13, 'baja_hitam')
    batang((0, 0, 4.7), (1.2, 0, 5.62), 0.07, 'baja_hitam')
    batang((0, 0, 4.7), (-1.2, 0, 5.6), 0.07, 'baja_hitam')

    def kepala(x, y, z):
        rg(x - 0.2, x + 0.2, y - 0.13, y + 0.13, z, z + 1.12, 'plastik_hitam', bot=True)
        rg(x - 0.3, x + 0.3, y + 0.13, y + 0.16, z - 0.1, z + 1.22, 'baja_hitam', bot=True)
        B = Bidang()
        for k, m in enumerate(('plastik_hijau', 'bunga_kuning', 'plastik_merah')):
            B.q([(x + p[0], y - 0.14, z + 0.2 + 0.36 * k + p[1]) for p in ngon(0.135, 8)], m)
        B.jadi()
        for k in range(3):
            rg(x - 0.16, x + 0.16, y - 0.34, y - 0.13, z + 0.34 + 0.36 * k, z + 0.37 + 0.36 * k, 'plastik_hitam', bot=True)
    kepala(2.45, -0.12, 4.55)
    # papan nama jalan di lengan penyeimbang
    rg(-2.2, -0.75, -0.09, 0.0, 5.02, 5.5, 'plastik_hijau', bot=True)
    tulis('JL KOTA', 0.27, -1.47, -0.12, 5.26, 'cat_putih')
    kepala(0, -0.26, 2.7)
    bx(0, 0.22, 0.9, 0.5, 0.3, 1.0, 'aluminium', bot=True)
    # penghitung waktu
    rg(1.2, 1.8, -0.2, 0.0, 5.0, 5.55, 'plastik_hitam', bot=True)
    B = Bidang()
    B.q([(1.26, -0.22, 5.06), (1.74, -0.22, 5.06), (1.74, -0.22, 5.49), (1.26, -0.22, 5.49)], 'layar')
    B.jadi()
    tulis('24', 0.42, 1.5, -0.25, 5.27, 'bunga_kuning')


@alat('halte_bus', 'Halte Bus', 85_000_000, ['minimalis', 'tropis'], ['transportasi', 'duduk'], el=14, az=28)
def halte_bus():
    rg(-3.6, 3.6, -1.1, 1.1, 0, 0.18, 'beton_halus', top='paving')
    tiang([(x, 0.85) for x in (-3.0, -1.0, 1.0, 3.0)], 0.18, 2.5, 0.06, 'baja_hitam', 6)
    for x in (-3.0, 3.0):
        batang((x, 0.85, 2.6), (x, -1.1, 2.86), 0.1, 'baja_hitam')
    miring(-3.7, 3.7, -1.4, 1.2, 2.98, 2.62, 'atap_spandek', 0.12, 'plastik_hijau')
    B = Bidang()
    for x in (-2.95, -0.95, 1.05):      # kaca belakang berbingkai, dua sisi
        for o, m in ((0.0, 'kaca_buram'),):
            p = [(x, 0.85 - o, 0.5), (x + 1.9, 0.85 - o, 0.5), (x + 1.9, 0.85 - o, 2.4), (x, 0.85 - o, 2.4)]
            B.q(p, m)
            B.q(p[::-1], m)
    B.jadi()
    rg(-2.6, 1.2, 0.2, 0.62, 0.58, 0.66, 'kayu_jati', bot=True)
    for x in (-2.3, -0.7, 0.9):
        rg(x - 0.05, x + 0.05, 0.25, 0.57, 0.18, 0.58, 'baja_hitam')
    rg(2.0, 2.16, -0.75, 0.75, 0.3, 2.3, 'baja_hitam')         # kotak informasi
    B = Bidang()
    B.q([(2.17, -0.65, 0.45), (2.17, 0.65, 0.45), (2.17, 0.65, 2.2), (2.17, -0.65, 2.2)], 'layar')
    B.q([(1.99, 0.65, 0.45), (1.99, -0.65, 0.45), (1.99, -0.65, 2.2), (1.99, 0.65, 2.2)], 'kertas')
    B.jadi()
    rg(-1.5, 1.5, -1.44, -1.36, 3.0, 3.5, 'plastik_hijau', bot=True)
    tulis('HALTE BUS', 0.36, 0, -1.47, 3.25, 'cat_putih')
    sil(-3.4, -0.9, 0.18, 0.04, 2.6, 'baja_hitam', 6)
    B = Bidang()
    for s in (1, -1):
        p = [(-3.4 + s * q[0], -0.95 if s > 0 else -0.85, 2.85 + q[1]) for q in ngon(0.32, 10)]
        B.q(p, 'plastik_biru')
    B.jadi()
    bx(3.3, -0.7, 0.18, 0.36, 0.36, 0.75, 'plastik_hijau', t=1.12)


# ==================================================================== pohon jalan (extra lod='daun')

def _tajuk(rb, gumpal, n, L, W, rnd, bobot, inti='daun_tua', pusat=(0, 0, 0), k=0.84, seg=7, cincin=4, buka=1.0, bunga=None):
    """Inti gumpal rendah + n helai besar (2 segitiga) merata di permukaan."""
    pusat = V(pusat)
    G = [(V(c), V(r)) for c, r in gumpal]
    for i, (c, r) in enumerate(G):
        rb.bola(c, r * k, inti, seg, cincin, kasar=0.3, benih=i * 1.7 + 0.5)
    luas = [r.x * r.y + r.x * r.z + r.y * r.z for _, r in G]
    for i, (c, r) in enumerate(G):
        for o in fibonacci(max(6, round(n * luas[i] / sum(luas))), -0.55):
            q = c + V((o.x * r.x, o.y * r.y, o.z * r.z)) * rnd.uniform(0.86, 1.0)
            if any(j != i and sum(((q[a] - c2[a]) / r2[a]) ** 2 for a in range(3)) < 0.7 for j, (c2, r2) in enumerate(G)):
                continue
            nn = ((q - pusat).normalized() * 0.7 + V((o.x / r.x, o.y / r.y, o.z / r.z)).normalized() * 0.5 + ATAS * 0.2).normalized()
            d = (V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.5, 0.35))) * buka + V((o.x, o.y, o.z * 0.3)) * 0.8).normalized()
            m = rnd.choices([b[0] for b in bobot], [b[1] for b in bobot])[0]
            f = rnd.uniform(0.8, 1.2)
            rb.helai(q - d * L * 0.4, d, L * f, W * f, m, atas=nn, baris=1, lengkung=0.25, luar=nn, halus=0.8)


@alat('pohon_trembesi', 'Pohon Trembesi', 4_800_000, ['tropis'], ['tanaman', 'peneduh'], el=8, lod='daun')
def pohon_trembesi():
    rnd, rb = random.Random(5), Rimbun()
    rb.batang([V((0, 0, -0.02)), V((0.05, 0, 0.5)), V((0.0, 0.08, 1.6)), V((0.05, 0.0, 2.7))], 0.4, seg=8, radii=[0.55, 0.38, 0.32, 0.34], kasar=0.15, tutup=False)
    G = [((0.1, 0, 7.5), (2.4, 2.4, 1.15))]
    for i in range(6):
        a = math.radians(60 * i + rnd.uniform(-10, 10))
        R = rnd.uniform(2.9, 3.3)
        c = V((R * math.cos(a), R * math.sin(a), rnd.uniform(6.1, 6.7)))
        G.append((c, (1.85, 1.85, 0.95)))
        rb.batang([V((0.04, 0, 2.5)), V((c.x * 0.4, c.y * 0.4, 4.3)), V((c.x * 0.9, c.y * 0.9, c.z - 0.2))], 0.17, seg=5, radii=[0.2, 0.13, 0.05], tutup=False)
    _tajuk(rb, G, 560, 1.05, 0.62, rnd, (('daun_hijau', 0.65), ('daun_tua', 0.2), ('daun_muda', 0.15)), pusat=(0, 0, 3.5))
    rb.jadi(satu=True)


@alat('pohon_tabebuia', 'Pohon Tabebuia', 3_600_000, ['tropis'], ['tanaman', 'bunga'], el=8, lod='daun')
def pohon_tabebuia():
    rnd, rb = random.Random(8), Rimbun()
    rb.batang([V((0, 0, -0.02)), V((0.04, 0.02, 1.0)), V((-0.03, 0, 2.3))], 0.17, seg=7, radii=[0.24, 0.15, 0.13], tutup=False)
    G = [((0, 0, 5.4), (1.4, 1.4, 1.15))]
    for i in range(5):
        a = math.radians(72 * i + 20)
        c = V((1.5 * math.cos(a), 1.5 * math.sin(a), rnd.uniform(3.9, 4.6)))
        G.append((c, (1.1, 1.1, 0.95)))
        rb.batang([V((-0.03, 0, 2.2)), V((c.x * 0.5, c.y * 0.5, 3.2)), c], 0.08, seg=4, radii=[0.1, 0.07, 0.03], tutup=False)
    _tajuk(rb, G, 560, 0.62, 0.42, rnd, (('bunga_kuning', 0.82), ('daun_muda', 0.1), ('bunga_putih', 0.08)), 'bunga_kuning', (0, 0, 3.0), 0.8)
    for i in range(16):     # bunga gugur
        a, r = rnd.uniform(0, 6.28), rnd.uniform(0.4, 2.2)
        rb.helai(V((r * math.cos(a), r * math.sin(a), 0.03)), V((math.cos(a * 3), math.sin(a * 3), 0)), 0.26, 0.2, 'bunga_kuning', baris=1, lengkung=0)
    rb.jadi(satu=True)


def _pelepah(rb, p, az, e0, e1, L, lebar, m, ruas=4):
    """Pelepah lebar: dua sayap terlipat, 4 segitiga per ruas; helai lepas per ruas supaya tepinya bergerigi."""
    pts = busur3(p, az, e0, e1, L, ruas)
    for i in range(ruas):
        a, b = pts[i], pts[i + 1]
        d = (b - a).normalized()
        s = d.cross(ATAS).normalized()
        u = s.cross(d)
        for sisi in (-1, 1):
            w0 = lebar * (0.35, 0.95, 1.0, 0.75, 0.5)[min(4, i)]
            w1 = lebar * (0.95, 1.0, 0.75, 0.3, 0.1)[min(4, i)]
            q = [a, b + d * L * 0.03, b + s * sisi * w1 - u * w1 * 0.55 + d * L * 0.09, a + s * sisi * w0 - u * w0 * 0.5 + d * L * 0.03]
            n = (u + s * sisi * 0.35).normalized()
            rb.tambah(q, [n] * 4, [(0, 1, 2, 3)], [(0, 0), (0, L / ruas), (w1, L / ruas), (w0, 0)], m)


@alat('palem_raja', 'Palem Raja', 3_200_000, ['tropis', 'klasik'], ['tanaman', 'palem'], el=6, lod='daun')
def palem_raja():
    rnd, rb = random.Random(11), Rimbun()
    z = [0, 0.3, 1.5, 3.6, 5.6, 6.9]
    rb.batang([V((0, 0, h - 0.02)) for h in z], 0.25, seg=9, radii=[0.36, 0.27, 0.22, 0.27, 0.23, 0.17], bahan='beton_halus', tutup=False)
    rb.batang([V((0, 0, 6.85)), V((0, 0, 7.3)), V((0, 0, 8.3))], 0.2, seg=8, radii=[0.18, 0.21, 0.08], bahan='daun_muda')
    for i in range(14):
        k = i / 13
        _pelepah(rb, V((0, 0, 8.1)), i * 137.5, 20 + 62 * k, -62 + 70 * k, 2.9 - 0.7 * k, 0.44, 'daun_hijau' if i % 3 else 'daun_tua', 5)
    rb.jadi(satu=True)


@alat('pohon_kelapa_jalan', 'Pohon Kelapa Jalan', 1_900_000, ['tropis', 'kampung'], ['tanaman', 'palem'], el=6, lod='daun')
def pohon_kelapa_jalan():
    rnd, rb = random.Random(23), Rimbun()
    pts = [V((-0.55 + 1.05 * (t ** 1.6), 0.18 * math.sin(t * 2.6), 7.6 * t - 0.02)) for t in (i / 7 for i in range(8))]
    rb.batang(pts, 0.17, seg=7, radii=[0.3, 0.2, 0.17, 0.155, 0.145, 0.135, 0.125, 0.13])
    p = pts[-1] + V((0.02, 0, 0.08))
    for i in range(16):
        k = i / 15
        _pelepah(rb, p, i * 137.5 + rnd.uniform(-8, 8), -4 + 80 * k, -86 + 84 * k, 3.1 * (0.92 + 0.15 * math.sin(math.pi * k)), 0.42,
                 'daun_tua' if k < 0.25 else 'daun_hijau' if k < 0.85 else 'daun_muda', 5)
    for i in range(7):
        a = i * 0.9
        rb.bola(p + V((0.26 * math.cos(a), 0.26 * math.sin(a), -0.28 - 0.1 * (i % 2))), (0.15, 0.15, 0.18), 'daun_muda' if i % 3 else 'bunga_kuning', 6, 4)
    rb.jadi(satu=True)


@alat('semak_taman', 'Semak Taman', 250_000, ['tropis'], ['tanaman', 'perdu'], el=22, lod='daun')
def semak_taman():
    rnd, rb = random.Random(3), Rimbun()
    G = [((-0.75, 0.05, 0.42), (0.62, 0.55, 0.5)), ((0.1, 0.1, 0.52), (0.7, 0.6, 0.62)), ((0.85, 0, 0.4), (0.55, 0.52, 0.47))]
    _tajuk(rb, G, 330, 0.3, 0.17, rnd, (('daun_hijau', 0.55), ('daun_muda', 0.3), ('bunga_merah', 0.15)), pusat=(0, 0, 0.1), seg=8, cincin=5)
    for i in range(22):
        x = -1.35 + 2.7 * i / 21
        for j in range(3):
            a = rnd.uniform(-2.9, -0.2)
            rb.helai(V((x, -0.5, 0.0)), V((math.cos(a) * 0.7, math.sin(a) * 0.5, 1.0)), 0.36, 0.09, 'daun_muda' if j else 'bunga_kuning', baris=1, lengkung=0.4)
    rb.jadi(satu=True)


# ==================================================================== proyek

@alat('perancah_rumah', 'Perancah Bambu', 4_500_000, ['kampung'], ['proyek'], el=24)
def perancah_rumah():
    """Kerangka 11 x 11 x 7 m, kosong di tengah."""
    rnd, R, a, d = random.Random(6), [], 5.45, 0.95
    n = 5
    for r in range(4):
        def P(u, o, z):
            x, y = rot2(u, -(a - o), 90 * r)
            return (x, y, z)
        for o in (0, d):
            m = a - o
            for i in range(n):
                u = -m + 2 * m * i / n
                R.append((P(u, o, 0), P(u + rnd.uniform(-0.08, 0.08), o, 7.0 - rnd.uniform(0, 0.7))))
            for z in (2.0, 4.1, 6.2):
                R.append((P(-m - 0.05, o, z + rnd.uniform(-0.05, 0.05)), P(m + 0.05, o, z + rnd.uniform(-0.05, 0.05))))
        for z in (2.0, 4.1):
            for i in range(1, n):
                u = -a + 2 * a * i / n
                R.append((P(u, 0.0, z + 0.08), P(u, d, z + 0.08)))
        R.append((P(-a + 0.2, 0, 0.1), P(-a + 4.6, 0, 6.4)))
        R.append((P(a - 0.2, 0, 0.1), P(a - 4.6, 0, 6.4)))
    kisi(R, 0.15, 'bambu')
    for r in range(4):                      # papan pijakan
        for z, u0, u1 in ((2.17, -4.4, 4.4), (4.27, -4.4, 2.0 if r % 2 else 4.4)):
            x, y = rot2((u0 + u1) / 2, -(a - d / 2), 90 * r)
            bx(x, y, z, u1 - u0, 0.7, 0.07, 'kayu_pinus', rz=90 * r, bot=True)
    # tangga bambu dan terpal
    kisi([((2.4, -6.3 + 0.95, 0), (2.4, -4.9, 4.4)), ((3.0, -5.35, 0), (3.0, -4.9, 4.4))] + [((2.4, -5.33 + 0.045 * i, 0.4 + 0.44 * i), (3.0, -5.33 + 0.045 * i, 0.4 + 0.44 * i)) for i in range(9)], 0.09, 'bambu')
    B = Bidang()
    for p in ([(-5.52, 3.6, 4.2), (-5.52, -1.4, 4.2), (-5.52, -1.4, 6.3), (-5.52, 3.6, 6.3)], [(5.52, -4.2, 2.1), (5.52, 0.2, 2.1), (5.52, 0.2, 4.2), (5.52, -4.2, 4.2)]):
        B.q(p, 'plastik_biru')
        B.q(p[::-1], 'plastik_biru')
    B.jadi()


@alat('perancah_gedung', 'Perancah Baja Modul', 28_000_000, ['industrial'], ['proyek'], el=24)
def perancah_gedung():
    """Kerangka 14 x 14 x 12 m, kosong di tengah; bisa ditumpuk ke atas."""
    R, a, d, n, L = [], 6.95, 1.0, 4, 4
    for r in range(4):
        def P(u, o, z):
            x, y = rot2(u, -(a - o), 90 * r)
            return (x, y, z)
        for o in (0, d):
            m = a - o
            for i in range(n):
                u = -m + 2 * m * i / n
                R.append((P(u, o, 0), P(u, o, 12.0)))
            for l in range(1, L + 1):
                R.append((P(-m, o, l * 3.0 - 0.1), P(m, o, l * 3.0 - 0.1)))
        for l in range(1, L):
            R.append((P(-a, 0, l * 3 + 1.0), P(a, 0, l * 3 + 1.0)))
        for i in range(n):
            u = -a + 2 * a * i / n
            for l in range(L):
                if (i + l) % 2 == 0:
                    R.append((P(u, 0, l * 3 + 0.1), P(u + 2 * a / n, 0, l * 3 + 2.9)))
    kisi(R, 0.1, 'stainless')
    B = Bidang()
    for r in range(4):
        for l in range(1, L):
            x, y = rot2(0, -(a - d / 2), 90 * r)
            bx(x, y, l * 3.0, 2 * a - 2.1, 0.8, 0.09, 'kayu_pinus' if l % 2 else 'aluminium', rz=90 * r, bot=True)
        # jaring pengaman
        for l0, u0, u1, m in ((1, -a, -a + 6.95, 'plastik_hijau'), (2, 0, a, 'plastik_hijau')):
            if (r + l0) % 2:
                q = [(*rot2(u, -(a + 0.03), 90 * r), z) for u, z in ((u0, l0 * 3), (u1, l0 * 3), (u1, l0 * 3 + 3), (u0, l0 * 3 + 3))]
                B.q(q, m)
                B.q(q[::-1], m)
    B.jadi()
    for l in range(3):                      # tangga zigzag di muka depan
        s = 1 if l % 2 else -1
        batang((4.2 - s * 1.4, -6.45, l * 3 + 0.1), (4.2 + s * 1.4, -6.45, l * 3 + 3.05), 0.6, 'aluminium', 0.08)


@alat('derek_menara', 'Derek Menara', 1_850_000_000, ['industrial'], ['proyek'], el=8, az=20)
def derek_menara():
    """Tiang di titik asal; lengan sepanjang +X, jungkit ke -X."""
    K, h, w = 'bunga_kuning', 39.0, 0.95
    bx(0, 0, 0, 4.4, 4.4, 0.9, 'beton_ekspos')
    c = [(-w, -w), (w, -w), (w, w), (-w, w)]
    rangka([((x, y, 0.9), (x, y, h)) for x, y in c], 0.24, K)
    R, n = [], 13
    for i in range(n):
        z0, z1 = 0.9 + (h - 0.9) * i / n, 0.9 + (h - 0.9) * (i + 1) / n
        for k in range(4):
            p, q = c[k], c[(k + 1) % 4]
            R.append(((*(p if (i + k) % 2 else q), z0), (*(q if (i + k) % 2 else p), z1)))
            if i % 2 == 0 and k % 2 == 0:
                R.append(((*p, z1), (*q, z1)))
    kisi(R, 0.14, K)
    # meja putar, kabin, puncak
    bx(0, 0, h, 2.6, 2.6, 0.8, 'baja_hitam', bot=True)
    rg(0.6, 2.3, -2.7, -1.0, h + 0.2, h + 2.3, 'cat_putih', bot=True)
    pita((0.6, 2.3, -2.7, -1.0), 'dk', [h + 0.9], 1.1, tepi=0.12)
    T = (0, 0, h + 6.3)
    rangka([((x * 0.8, y * 0.8, h + 0.8), T) for x, y in c], 0.18, K)
    z = h + 1.3
    # lengan depan: penampang segitiga
    J, x1 = [], 27.0
    rangka([((0.8, -0.65, z), (x1, -0.65, z)), ((0.8, 0.65, z), (x1, 0.65, z)), ((0.8, 0, z + 1.3), (x1 - 1.5, 0, z + 1.3))], 0.17, K)
    n = 13
    for i in range(n):
        a, b = 0.8 + (x1 - 0.8) * i / n, 0.8 + (x1 - 0.8) * (i + 1) / n
        m = (a + b) / 2
        for s in (-1, 1):
            J += [((a, s * 0.65, z), (m, 0, z + 1.3)), ((m, 0, z + 1.3), (b, s * 0.65, z))]
        J.append(((a, -0.65, z), (b, 0.65, z)))
    kisi(J, 0.1, K)
    # lengan belakang dan bandul
    rangka([((-0.8, s * 0.6, z), (-10.5, s * 0.6, z)) for s in (-1, 1)], 0.2, K)
    rg(-10.5, -1.4, -0.5, 0.5, z - 0.05, z + 0.05, 'aluminium', bot=True)
    for i in range(3):
        rg(-10.3 + i * 0.95, -9.5 + i * 0.95, -0.8, 0.8, z - 2.2, z + 0.4, 'beton_ekspos', bot=True)
    rg(-6.6, -4.8, -0.55, 0.55, z + 0.1, z + 1.3, 'baja_hitam')
    kisi([(T, (15.5, 0, z + 1.3)), (T, (24.5, 0, z + 1.3)), (T, (-9.6, 0.5, z)), (T, (-9.6, -0.5, z))], 0.09, 'baja_hitam')
    # troli, kabel, kait
    rg(16.6, 18.2, -0.8, 0.8, z - 0.35, z - 0.05, 'baja_hitam', bot=True)
    kisi([((17.1, 0, z - 0.3), (17.1, 0, 22)), ((17.7, 0, z - 0.3), (17.7, 0, 22))], 0.06, 'baja_hitam')
    bx(17.4, 0, 21.2, 0.9, 0.5, 1.0, 'plastik_merah', bot=True)
    for i in range(3):
        rg(15.2, 19.6, -0.5 + 0.36 * i, -0.22 + 0.36 * i, 19.0, 19.3, 'baja_hitam', bot=True)
    kisi([((15.8, 0, 19.3), (17.4, 0, 21.2)), ((19.0, 0, 19.3), (17.4, 0, 21.2))], 0.05, 'baja_hitam')
    bx(0, 0, h + 6.2, 0.3, 0.3, 0.3, 'lampu_hangat', bot=True)


@alat('molen_proyek', 'Molen Proyek', 14_500_000, ['industrial'], ['proyek'], el=16)
def molen_proyek():
    def drum():
        putar([(0.18, 0), (0.62, 0.12), (0.78, 0.45), (0.78, 0.85), (0.5, 1.35), (0.44, 1.42)], 0, 0, 0, 'plastik_merah', 12, 35)
        putar([(0.8, 0), (0.86, 0.02), (0.86, 0.12), (0.8, 0.14)], 0, 0, 0.55, 'baja_hitam', 12, 20)
        putar([(0.43, 1.42), (0.45, 1.0), (0, 0.7)], 0, 0, 0, 'beton_halus', 12, 40)
    o = grup(drum)
    o.location, o.rotation_euler = (0, 0.1, 0.85), (math.radians(52), 0, 0)
    for s in (-1, 1):
        batang((s * 0.95, -0.55, 0.12), (s * 0.95, 0.0, 1.25), 0.08, 'baja_hitam')
        batang((s * 0.95, 0.65, 0.12), (s * 0.95, 0.0, 1.25), 0.08, 'baja_hitam')
        batang((s * 0.95, -0.75, 0.16), (s * 0.95, 0.85, 0.16), 0.08, 'baja_hitam')
    pipa([(-1.05, 0, 1.2), (1.05, 0, 1.2)], 0.05, 'baja_hitam', 6)
    for y in (-0.55, 0.65):
        batang((-0.95, y, 0.2), (0.95, y, 0.2), 0.07, 'baja_hitam')
    for s in (-1, 1):
        g.cyl(0.26, 0.12, (s * 1.08, 0.65, 0.26), 'karet_hitam', 10, 0, axis='x')
        g.cyl(0.12, 0.14, (s * 1.08, 0.65, 0.26), 'aluminium', 8, 0, axis='x')
    rg(0.5, 0.9, 0.35, 0.95, 0.24, 0.85, 'bunga_kuning', bot=True)
    pipa([(-0.95, 0, 1.2), (-1.25, 0, 1.2)], 0.03, 'baja_hitam', 5)
    g.tube(g.arc((-1.25, 0, 1.2), 0.34, 0, 330, 11, 'yz'), 0.025, 'baja_hitam', seg=5, closed=True)
    # gerobak dorong, sak semen, ember
    for i in range(3):
        bx(1.9 + 0.04 * i, -0.2 + 0.05 * i, 0.17 * i, 0.75, 0.48, 0.16, 'kertas', rz=6 * i, bot=True)
    putar([(0.16, 0), (0.2, 0.3)], -1.7, -0.6, 0, 'plastik_hitam', 9)
    putar([(0.19, 0.2), (0, 0.24)], -1.7, -0.6, 0, 'beton_halus', 9)
    putar([(0.95, 0), (0.6, 0.18), (0.2, 0.34), (0, 0.38)], -1.9, 0.6, 0, 'beton_halus', 10, 60)


@alat('tumpukan_material', 'Tumpukan Material', 9_000_000, ['industrial'], ['proyek'], el=20)
def tumpukan_material():
    # pasir dan koral
    for x, y, r, h, m, s in ((-2.1, 0.9, 1.6, 1.15, 'pasir', 1), (-2.4, -1.5, 1.15, 0.75, 'koral', 2)):
        rn = random.Random(s)
        rings = []
        for k, q in ((1.0, 0.0), (0.82, 0.22), (0.55, 0.6), (0.25, 0.92), (0.04, 1.0)):
            rings.append(([(x + r * k * math.cos(2 * math.pi * i / 13) * rn.uniform(0.92, 1.06), y + r * k * math.sin(2 * math.pi * i / 13) * rn.uniform(0.92, 1.06)) for i in range(13)], h * q))
        tumpuk(rings, m, smooth=70)
    # bata bertumpuk di palet
    for y in (-0.55, 0, 0.55):
        rg(-0.3, 1.3, y - 0.06, y + 0.06, 0, 0.12, 'kayu_pinus')
    for i in range(7):
        rg(-0.3 + 0.03 * (i % 2), 1.27 + 0.03 * (i % 2), -0.6, 0.6, 0.12 + i * 0.13, 0.24 + i * 0.13, 'bata_merah', bot=True)
    for x, y in ((0.1, -0.2), (0.6, 0.15), (0.9, -0.3)):
        bx(x, y, 1.02, 0.4, 0.22, 0.12, 'bata_merah', rz=x * 40)
    # sak semen
    for i in range(4):
        for j in range(2):
            for k in range(2):
                bx(0.0 + j * 0.78, 1.45 + k * 0.52, 0.02 + i * 0.17, 0.74, 0.49, 0.16, 'kertas', rz=2 * ((i + j) % 3 - 1), bot=True)
    # besi beton dan kayu
    for i in range(10):
        a, z = (i % 5) * 0.12, 0.12 + 0.1 * (i // 5)
        pipa([(2.0 + a, -2.4, z), (2.0 + a, 2.6 - 0.1 * (i % 3), z)], 0.035, 'baja_hitam', 4)
    for y in (-1.8, 0, 1.8):
        rg(1.9, 3.7, y - 0.07, y + 0.07, 0, 0.1, 'kayu_pinus')
    for i in range(4):
        for j in range(4 - i % 2):
            rg(2.85 + j * 0.23, 3.05 + j * 0.23, -2.2 + 0.07 * i, 2.3 - 0.09 * j, 0.1 + i * 0.11, 0.2 + i * 0.11, 'kayu_pinus', bot=True)


@alat('pagar_proyek', 'Pagar Proyek', 1_400_000, ['industrial'], ['proyek'], el=14, az=26)
def pagar_proyek():
    """Panel 4 m sepanjang X, sambung ujung ke ujung."""
    rg(-2.0, 2.0, -0.03, 0.03, 0.12, 2.3, 'atap_spandek', bot=True)
    n = 10
    for s in (-1, 1):                       # gelombang seng
        vs, fs = [], []
        for i in range(n):
            x = -1.96 + 3.92 * i / n
            k = len(vs)
            q = [(x, 0.03), (x + 0.08, 0.075), (x + 0.24, 0.075), (x + 0.32, 0.03)]
            for z in (0.2, 2.2):
                vs += [(a, s * b, z) for a, b in q]
            for j in range(3):
                f = (k + j, k + j + 1, k + 5 + j, k + 4 + j)
                fs.append(f if s < 0 else f[::-1])
        M(vs, fs, 'atap_spandek')
    rg(-2.0, 2.0, -0.09, 0.09, 1.55, 1.95, 'plastik_biru', bot=True)
    rg(-2.0, 2.0, -0.07, 0.07, 2.28, 2.38, 'baja_putih', bot=True)
    rg(-2.0, 2.0, -0.07, 0.07, 0.1, 0.2, 'baja_putih', bot=True)
    B = Bidang()
    for i in range(8):                      # garis serong peringatan
        x = -1.95 + i * 0.5
        for s in (-1, 1):
            q = [(x, s * 0.1, 0.32), (x + 0.22, s * 0.1, 0.32), (x + 0.42, s * 0.1, 0.62), (x + 0.2, s * 0.1, 0.62)]
            B.q(q if s < 0 else q[::-1], 'bunga_kuning')
    B.jadi()
    for x in (-1.94, 1.94):
        rg(x - 0.05, x + 0.05, -0.05, 0.05, 0, 2.5, 'baja_hitam')
        batang((x, 0.05, 1.8), (x, 1.05, 0.08), 0.06, 'baja_hitam')
        rg(x - 0.2, x + 0.2, -0.45, 0.45, 0, 0.12, 'beton_halus')
        rg(x - 0.16, x + 0.16, 0.85, 1.2, 0, 0.2, 'beton_halus')
    tulis('AREA PROYEK', 0.3, 0, -0.11, 1.75, 'cat_putih')


@alat('papan_reklame', 'Papan Reklame', 65_000_000, ['minimalis'], ['iklan'], el=8, az=26)
def papan_reklame():
    bx(0, 0, 0, 1.8, 1.8, 0.35, 'beton_halus')
    sil(0, 0, 0.35, 0.4, 7.2, 'baja_hitam', 10, 0.34)
    rg(-4.9, 4.9, -0.4, 0.4, 7.0, 7.3, 'baja_hitam', bot=True)
    for s in (-1, 1):
        rg(-5.0, 5.0, *sorted((s * 0.45, s * 0.75)), 7.3, 11.9, 'baja_putih', bot=True)
        rg(-4.9, 4.9, *sorted((s * 0.75, s * 1.45)), 7.05, 7.12, 'aluminium', bot=True)
        for x in (-3.4, 0, 3.4):
            batang((x, s * 0.7, 12.0), (x, s * 1.6, 12.25), 0.07, 'baja_hitam')
            rg(x - 0.35, x + 0.35, *sorted((s * 1.45, s * 1.75)), 12.15, 12.3, 'lampu_putih', bot=True)
    # gambar: matahari, bukit, gelas kopi fiksi
    def gambar():
        B = Bidang()
        o = -0.78
        B.q([(-4.8, o, 7.5), (4.8, o, 7.5), (4.8, o, 11.7), (-4.8, o, 11.7)], 'cat_terakota')
        B.q([(1.2 + 1.75 * math.cos(2 * math.pi * i / 16) + 1.4, o - 0.03, 9.7 + 1.75 * math.sin(2 * math.pi * i / 16)) for i in range(16)], 'bunga_kuning')
        B.q([(-4.8, o - 0.06, 7.5), (4.8, o - 0.06, 7.5), (4.8, o - 0.06, 8.9), (2.6, o - 0.06, 8.3), (0.4, o - 0.06, 9.0), (-2.2, o - 0.06, 8.2), (-4.8, o - 0.06, 8.7)], 'plastik_hijau')
        B.q([(1.9, o - 0.09, 8.0), (3.3, o - 0.09, 8.0), (3.6, o - 0.09, 10.2), (1.6, o - 0.09, 10.2)], 'cat_putih')
        B.q([(1.72, o - 0.12, 9.5), (3.5, o - 0.12, 9.5), (3.58, o - 0.12, 10.05), (1.63, o - 0.12, 10.05)], 'kayu_walnut')
        B.jadi()
        tulis('KOPI', 1.25, -2.4, o - 0.12, 10.75, 'cat_putih')
        tulis('NUSANTARA', 0.72, -2.2, o - 0.12, 9.72, 'cat_putih')
    grup(gambar)
    grup(gambar, rz=180)
    kisi([((0.45, 0, 0.6), (0.45, 0, 7.0)), ((0.45, 0.45, 0.6), (0.45, 0.45, 7.0))] + [((0.45, 0, 0.9 + 0.6 * i), (0.45, 0.45, 0.9 + 0.6 * i)) for i in range(10)], 0.05, 'aluminium')


@alat('videotron_jalan', 'Videotron Jalan', 420_000_000, ['minimalis'], ['iklan', 'lampu'], el=8, az=26)
def videotron_jalan():
    bx(0, 0, 0, 2.2, 1.2, 0.3, 'granit_abu')
    for x in (-0.7, 0.7):
        rg(x - 0.16, x + 0.16, -0.2, 0.2, 0.3, 4.4, 'baja_hitam')
    rg(-0.5, 0.5, -0.12, 0.12, 0.3, 4.4, 'kayu_jati')
    rg(-2.3, 2.3, -0.4, 0.4, 4.4, 11.2, 'baja_hitam', bot=True)
    lis(-2.3, 2.3, -0.4, 0.4, 4.3, 0.14, 0.1, 'aluminium')
    lis(-2.3, 2.3, -0.4, 0.4, 11.2, 0.14, 0.1, 'aluminium')

    def muka():
        B = Bidang()
        o = -0.44
        B.q([(-2.1, o, 4.7), (2.1, o, 4.7), (2.1, o, 11.0), (-2.1, o, 11.0)], 'layar')
        # gambar kota malam: siluet gedung dan jendela menyala
        for i, (x, w, h) in enumerate(((-1.95, 0.55, 2.4), (-1.35, 0.7, 3.6), (-0.6, 0.6, 2.9), (0.05, 0.75, 4.3), (0.85, 0.5, 3.1), (1.4, 0.55, 2.2))):
            B.q([(x, o - 0.03, 4.8), (x + w, o - 0.03, 4.8), (x + w, o - 0.03, 4.8 + h), (x, o - 0.03, 4.8 + h)], ('plastik_biru', 'cat_biru_langit', 'ubin_mosaik_biru')[i % 3])
            for k in range(int(h / 0.55)):
                B.q([(x + 0.1, o - 0.06, 5.05 + k * 0.52), (x + w - 0.1, o - 0.06, 5.05 + k * 0.52), (x + w - 0.1, o - 0.06, 5.25 + k * 0.52), (x + 0.1, o - 0.06, 5.25 + k * 0.52)], 'lampu_hangat')
        B.q([(1.2 + 0.5 * math.cos(2 * math.pi * i / 12), o - 0.03, 10.2 + 0.5 * math.sin(2 * math.pi * i / 12)) for i in range(12)], 'lampu_putih')
        B.jadi()
        tulis('KOTA GRIYA', 0.42, -0.5, o - 0.06, 9.75, 'lampu_putih')
    grup(muka)
    grup(muka, rz=180)


@alat('jembatan_penyeberangan', 'Jembatan Penyeberangan', 1_250_000_000, ['minimalis', 'tropis'], ['jalan'], el=18, az=28)
def jembatan_penyeberangan():
    """Bentang 16 m sepanjang X (menyeberangi jalan searah Y), tangga di kedua ujung sejajar jalan."""
    z = 5.4
    for s in (-1, 1):
        x = s * 9.1
        tiang([(x, -0.8), (x, 0.8)], 0, z - 0.3, 0.22, 'beton_halus', 8)
        rg(x - 1.1, x + 1.1, -1.25, 1.25, z - 0.35, z, 'beton_halus', bot=True)
        # tangga dua ruas ke belakang (kiri) atau depan (kanan)
        for i in range(2):
            y0, y1 = 1.25 + 4.2 * i, 1.25 + 4.2 * i + 3.4
            z1, z0 = z - 2.7 * i, z - 2.7 * (i + 1)
            n = 7
            P = [(s * -1 * y0, z1)]
            vs, fs = [], []
            dy = (y1 - y0) / n
            pr = [(y0, z1)]
            for k in range(n):
                pr += [(y0 + dy * (k + 1), z1 - 2.7 * k / n), (y0 + dy * (k + 1), z1 - 2.7 * (k + 1) / n)]
            pr += [(y1, max(0, z0 - 0.3)), (y0, z1 - 0.45)]
            m = len(pr)
            vs = [(x + d * 1.0, -s * yy, zz) for d in (-1, 1) for yy, zz in pr]
            fs = [(k, (k + 1) % m, m + (k + 1) % m, m + k) for k in range(m)] + [tuple(range(m)), tuple(range(m, 2 * m))]
            M(vs, fs, 'beton_halus', fix=True, smooth=10)
            for d in (-1, 1):
                batang((x + d * 1.02, -s * y0, z1 + 0.6), (x + d * 1.02, -s * y1, z0 + 0.6), 0.06, 'plastik_hijau', 0.85)
            if i == 0:
                ya, yb = sorted((-s * y1, -s * (y1 + 0.8)))
                rg(x - 1.0, x + 1.0, ya, yb, z0 - 0.25, z0, 'beton_halus', bot=True)
                tiang([(x, (ya + yb) / 2)], 0, z0 - 0.2, 0.18, 'beton_halus', 6)
    rg(-8.0, 8.0, -1.2, 1.2, z - 0.35, z, 'beton_halus', bot=True)
    for y in (-1.2, 1.2):
        rg(-10.2, 10.2, y - 0.07, y + 0.07, z - 0.4, z + 1.15, 'plastik_hijau', bot=True)
        batang((-10.2, y, z + 2.75), (10.2, y, z + 2.75), 0.12, 'baja_putih')
        kisi([((x, y, z + 1.1), (x, y, z + 2.8)) for x in (-10.1, -7.6, -5, -2.5, 0, 2.5, 5, 7.6, 10.1)], 0.12, 'baja_putih')
    lengkung(-10.5, 10.5, -1.6, 1.6, z + 2.8, 0.75, 'atap_spandek', 'x', 6, 0.1)
    rg(-3.4, 3.4, -1.36, -1.26, z - 0.25, z + 0.95, 'plastik_biru', bot=True)
    tulis('SELAMAT DATANG', 0.62, 0, -1.4, z + 0.36, 'cat_putih')


@alat('umbul_umbul', 'Umbul-umbul', 350_000, ['kampung', 'tropis'], ['hiasan'], el=8, az=30)
def umbul_umbul():
    warna = ('plastik_merah', 'bunga_kuning', 'plastik_hijau')
    for i, x in enumerate((-1.3, 0, 1.3)):
        pts = [(x, 0, 0), (x, 0, 4.0), (x + 0.05, 0, 5.4), (x + 0.35, 0, 6.2), (x + 0.85, 0, 6.55)]
        g.tube(pts, 0.04, 'bambu', seg=5, radii=[0.05, 0.04, 0.03, 0.02, 0.012])
        n, vs, fs = 9, [], []
        for k in range(n + 1):
            t = k / n
            z = 6.1 - 4.9 * t
            w = 0.72 * (1 - 0.35 * t) * (1.0 if k < n else 0.06)
            y = 0.1 * math.sin(t * 7 + i)
            x0 = x + (0.32 if k == 0 else 0.08 if k == 1 else 0.05)
            vs += [(x0, y * 0.3, z), (x0 + w, y, z - 0.08)]
        for k in range(n):
            fs.append((2 * k + 2, 2 * k + 3, 2 * k + 1, 2 * k))
        for f in (fs, [q[::-1] for q in fs]):
            M(vs, f, [warna[i], 'cat_putih'], [1 if k % 3 == 2 else 0 for k in range(n)], smooth=70)
        bx(x, 0, 0, 0.3, 0.3, 0.3, 'beton_halus')


@alat('tiang_5g', 'Tiang Seluler 5G', 320_000_000, ['minimalis'], ['jaringan'], el=6, az=30)
def tiang_5g():
    bx(0, 0, 0, 1.1, 1.1, 0.3, 'beton_halus')
    sil(0, 0, 0.3, 0.2, 9.4, 'aluminium', 10, 0.13)
    putar([(0.2, 0), (0.42, 0.25), (0.42, 2.2), (0.2, 2.5), (0.05, 2.6)], 0, 0, 9.6, 'baja_putih', 10, 30)
    for r in (0, 120, 240):
        for z, w, h in ((7.6, 0.34, 1.5), (5.9, 0.26, 0.9)):
            x, y = rot2(0, -0.42, r)
            bx(x, y, z, w, 0.16, h, 'plastik_putih', rz=r, bot=True)
            x, y = rot2(0, -0.27, r)
            bx(x, y, z + h * 0.4, 0.07, 0.26, 0.1, 'baja_hitam', rz=r, bot=True)
    bx(0, -0.3, 0.3, 0.7, 0.42, 1.5, 'aluminium')
    bx(0, -0.3, 1.8, 0.8, 0.5, 0.06, 'baja_hitam', bot=True)
    rg(-0.28, 0.28, -0.53, -0.51, 0.6, 1.6, 'plastik_hitam')
    batang((0, 0, 4.4), (0, -1.5, 4.55), 0.07, 'aluminium')
    rg(-0.14, 0.14, -1.9, -1.0, 4.52, 4.6, 'aluminium', bot=True)
    B = Bidang()
    B.q([(-0.1, -1.85, 4.51), (0.1, -1.85, 4.51), (0.1, -1.05, 4.51), (-0.1, -1.05, 4.51)][::-1], 'lampu_putih')
    B.jadi()
    bx(0, 0, 12.2, 0.12, 0.12, 0.14, 'plastik_merah')
    sil(0, 0, 3.0, 0.215, 0.35, 'plastik_biru', 10, 0.205)


# ==================================================================== taman

def jalan_taman(ruas, m='paving', z=0.14):
    B = Bidang()
    for r in ruas:
        if isinstance(r[0], tuple):
            B.q([(p[0], p[1], z + 0.01) for p in r], m)
        else:
            B.datar(*r, z, m)
    return B.jadi()


def bunga_bundar(x, y, r, m='bunga_merah', m2='bunga_kuning', z=0.1, seg=12):
    """Bedeng bunga bundar bertingkat."""
    putar([(r, 0), (r, 0.35), (r * 0.62, 0.5), (r * 0.6, 0.8), (0, 1.0)], x, y, z, [m, m2, 'batu_alam'], seg, 50, [2, 0, 1, 1])


def gazebo(x, y, r=2.2, h=2.6, m='genteng_tanah', z=0.1, seg=8):
    sil(x, y, z, r, 0.4, 'batu_alam', seg, tutup=True)
    tiang(ngon(r * 0.84, seg // 2, (x, y), 45), z + 0.4, h, 0.1, 'kayu_jati', 4)
    putar([(r * 1.3, -0.12), (r * 1.3, 0), (r * 0.55, 0.75), (r * 0.5, 1.1), (0, 2.0)], x, y, z + 0.4 + h, [m, 'kayu_putih'], seg, 20, [1, 0, 0, 0])
    putar([(0, 0), (r * 1.3, 0.005)], x, y, z + 0.28 + h, 'kayu_pinus', seg)


def tenda_kaki_lima(x, y, m, rz=0, z=0.1):
    def t():
        tiang([(1.2, 0.9)], 0, 2.2, 0.06, 'baja_putih', 4)
        tiang([(-1.2, 0.9)], 0, 2.2, 0.06, 'baja_putih', 4)
        atap([(-1.5, 1.5, -1.2, 1.2, 2.3), (0, 0, 0, 0, 3.1)], m, m, m, 0.18, False)
        rg(-1.0, 1.0, -0.8, -0.2, 0, 0.95, 'kayu_pinus')
    return grup(t, loc=(x, y, z), rz=rz)


@kota('taman_kecil', 'Taman Kecil', 'taman', 1, 1, 220_000_000, ['tropis'], ['hijau', 'era:kampung'], el=30)
def taman_kecil():
    tapak(1, 1, 'rumput', 0.1)
    rumpun(-7.6, 7.6, -7.6, 7.6, 0.1, 110)
    jalan_taman([(-0.9, 0.9, -7.7, 7.7), (-7.7, 7.7, -0.9, 0.9), ngon(3.2, 16)])
    bunga_bundar(0, 0, 1.7)
    gazebo(-4.6, 4.4)
    pohon(4.8, 4.6, 6.4, 2.2, 'daun_tua', 3, 1)
    pohon(-5.0, -4.6, 5.4, 1.8, 'daun_hijau', 5, 1)
    pohon(5.4, -5.2, 4.4, 1.3, 'bunga_merah', 6, 1)
    for x, y, r in ((3.2, -1.7, 180),):
        bangku(x, y, r)
    for x, y in ((1.6, -6.4),):
        lampu_taman(x, y)
    perdu(1.6, 7.3, -7.5, -6.9, 0.6)
    perdu(-7.3, -1.6, -7.5, -6.9, 0.6)


@kota('taman_bermain', 'Taman Bermain', 'taman', 1, 1, 380_000_000, ['tropis', 'minimalis'], ['hijau', 'anak', 'era:kampung'], el=30)
def taman_bermain():
    tapak(1, 1, 'rumput', 0.1)
    rumpun(-7.6, 7.6, -7.6, 7.6, 0.1, 80)
    B = Bidang()
    B.q([(p[0], p[1], 0.14) for p in ngon(5.4, 16, (1.4, 1.2))], 'plastik_biru')
    B.q([(p[0], p[1], 0.17) for p in ngon(3.4, 14, (2.4, 2.0))], 'bunga_kuning')
    B.q([(p[0], p[1], 0.15) for p in ngon(2.4, 12, (-4.6, -4.2))], 'pasir')
    B.jadi()
    # menara mainan berjembatan
    for x, y, m in ((0.8, 3.4, 'plastik_merah'), (4.4, 3.4, 'plastik_hijau')):
        tiang([(x + i, y + j) for i, j in ((-0.8, -0.8), (0.8, -0.8), (0, 0.8))], 0.1, 3.4, 0.09, 'plastik_merah' if m != 'plastik_merah' else 'plastik_biru', 4)
        rg(x - 0.9, x + 0.9, y - 0.9, y + 0.9, 1.6, 1.75, 'bunga_kuning', bot=True)
        atap([(x - 1.2, x + 1.2, y - 1.2, y + 1.2, 3.5), (x, x, y, y, 4.9)], m, m, m, 0.1, False)
    rg(1.7, 3.5, 2.9, 3.9, 1.55, 1.7, 'kayu_pinus', bot=True)
    rg(1.7, 3.5, 2.85, 2.95, 1.7, 2.4, 'plastik_hijau', bot=True)
    # perosotan lurus dan perosotan pipa
    M([(0.35, 2.5, 1.7), (1.25, 2.5, 1.7), (1.25, -0.6, 0.35), (0.35, -0.6, 0.35)], [(3, 2, 1, 0)], 'plastik_hijau')
    for x in (0.3, 1.3):
        batang((x, 2.5, 1.85), (x, -0.6, 0.5), 0.09, 'plastik_hijau', 0.32)
    g.tube([(5.2, 3.4, 2.1), (6.0, 2.8, 1.9), (6.2, 1.8, 1.5), (5.6, 1.0, 1.05), (4.7, 0.9, 0.7), (4.2, 0.2, 0.5)], 0.48, 'plastik_merah', seg=8)
    # kubah panjat
    R = []
    c, n = (-4.6, -4.2), 5
    for k, (r, h) in enumerate(((1.9, 0.1), (1.6, 1.0))):
        for i in range(n):
            a, b_ = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            if k:
                R.append(((c[0] + r * math.cos(a), c[1] + r * math.sin(a), h), (c[0] + r * math.cos(b_), c[1] + r * math.sin(b_), h)))
            if k < 2:
                r2, h2 = ((1.6, 1.0), (0.1, 1.75))[k]
                R.append(((c[0] + r * math.cos(a), c[1] + r * math.sin(a), h), (c[0] + r2 * math.cos(a), c[1] + r2 * math.sin(a), h2)))
    kisi(R, 0.1, 'plastik_merah')
    # jungkat-jungkit
    batang((-6.4, 1.6, 0.5), (-3.2, 2.6, 1.0), 0.3, 'plastik_hijau', 0.12)
    bx(-4.8, 2.1, 0.1, 0.4, 0.5, 0.6, 'bunga_kuning')
    # ayunan
    kisi([((-6.6, 5.4, 0.1), (-6.4, 5.9, 2.5)), ((-6.6, 6.4, 0.1), (-6.4, 5.9, 2.5)), ((-2.2, 5.4, 0.1), (-2.4, 5.9, 2.5)), ((-2.2, 6.4, 0.1), (-2.4, 5.9, 2.5)), ((-6.4, 5.9, 2.5), (-2.4, 5.9, 2.5))], 0.13, 'plastik_biru')
    for x in (-4.4,):
        rg(x - 0.32, x + 0.32, 5.7, 6.1, 0.55, 0.65, 'plastik_merah', bot=True)
        kisi([((x, 5.9, 0.6), (x, 5.9, 2.5))], 0.07, 'baja_putih')
    pohon(5.8, -5.8, 5.4, 1.5, 'daun_tua', 3, 1)
    pohon(6.6, 6.6, 4.6, 0.85, 'daun_hijau', 4, 1)

    perdu(-7.4, -1.4, -7.6, -7.1, 0.6)
    perdu(1.4, 7.4, -7.6, -7.1, 0.6)


@kota('lapangan_futsal', 'Lapangan Futsal', 'taman', 1, 1, 420_000_000, ['minimalis'], ['olahraga', 'era:kampung', 'era:kota_kecil'], el=30)
def lapangan_futsal():
    tapak(1, 1, 'paving')
    B = Bidang()
    B.datar(-5.6, 5.6, -7.2, 7.2, 0.12, 'plastik_hijau')
    B.datar(-4.8, 4.8, -6.6, 6.6, 0.15, 'plastik_biru')
    B.q([(p[0], p[1], 0.18) for p in ngon(1.5, 14)], 'cat_putih')
    B.q([(p[0], p[1], 0.21) for p in ngon(1.36, 14)], 'plastik_biru')
    B.jadi()
    garis([(-4.8, -6.6, 4.8, -6.6), (-4.8, 6.6, 4.8, 6.6), (-4.8, -6.6, -4.8, 6.6), (4.8, -6.6, 4.8, 6.6), (-4.8, 0, 4.8, 0),
           (-2.4, -4.4, 2.4, -4.4), (-2.4, 4.4, 2.4, 4.4), (-2.4, -6.6, -2.4, -4.4), (2.4, -6.6, 2.4, -4.4), (-2.4, 4.4, -2.4, 6.6), (2.4, 4.4, 2.4, 6.6)], 0.24)
    for s in (-1, 1):                       # gawang
        y = s * 6.6
        kisi([((-1.5, y, 0.1), (-1.5, y, 2.0)), ((1.5, y, 0.1), (1.5, y, 2.0)), ((-1.5, y, 2.0), (1.5, y, 2.0)), ((-1.5, y, 2.0), (-1.5, y + s * 0.9, 0.1)), ((1.5, y, 2.0), (1.5, y + s * 0.9, 0.1))], 0.13, 'cat_putih')
    # kandang jaring: tiang dan rel
    pagar([(-5.7, -7.4, -5.7, 7.4), (5.7, -7.4, 5.7, 7.4), (-5.7, 7.4, 5.7, 7.4)], 4.0, 'plastik_hijau', 3.8, 3)
    for x in (-6.5, 6.5):
        sil(x, 0, 0.05, 0.12, 7.4, 'aluminium', 6, 0.08)
        rg(x - 0.5, x + 0.5, -0.9, 0.9, 7.3, 7.6, 'baja_hitam', bot=True)
        B = Bidang()
        s = -1 if x > 0 else 1
        p = [(x + s * 0.52, -0.8, 7.2), (x + s * 0.52, 0.8, 7.2), (x + s * 0.52, 0.8, 7.55), (x + s * 0.52, -0.8, 7.55)]
        B.q(p if s > 0 else p[::-1], 'lampu_putih')
        B.jadi()
    for i in range(3):                      # tribun kecil
        rg(-7.4 + 0.45 * i, -5.9, 2.0, 6.8, 0.05 + 0.4 * (2 - i), 0.45 + 0.4 * (2 - i), 'beton_halus')
    rg(-7.4, -6.0, -6.8, -3.4, 0, 2.3, 'cat_terakota')
    miring(-7.6, -5.8, -7.1, -3.1, 2.4, 2.4, 'atap_spandek', 0.1)
    rumpun(-7.6, 7.6, -7.7, -7.2, 0.08, 40, 'paving', 4, 0.6)
    rumpun(5.8, 7.6, -7.6, 7.6, 0.08, 40, 'paving', 5, 0.7)
    pohon(6.9, -6.2, 4.6, 0.6, 'daun_hijau', 3, 1)
    pohon(6.9, 5.6, 5.0, 0.6, 'daun_tua', 4, 1)


@kota('alun_alun', 'Alun-alun', 'taman', 2, 2, 2_600_000_000, ['tropis', 'klasik'], ['hijau', 'landmark', 'era:kota_kecil'], el=30)
def alun_alun():
    tapak(2, 2, 'paving')
    for sx in (-1, 1):
        for sy in (-1, 1):
            rumput(*sorted((sx * 1.6, sx * 12.4)), *sorted((sy * 1.6, sy * 12.4)), rapat=0.6)
    jalan_taman([ngon(5.2, 20)], z=0.17)
    # beringin kembar gumpal dengan akar gantung, berpagar melingkar
    sil(0, 0, 0.15, 3.4, 0.6, 'batu_alam', 12, tutup=True)
    M([(p[0], p[1], 0.78) for p in ngon(3.0, 12)], [tuple(range(12))], 'tanah')
    tumpuk([(ngon(1.6, 9), 0.7), (ngon(1.0, 9), 2.0), (ngon(1.15, 9), 4.4)], 'kulit_pohon', False, smooth=60)
    for i in range(6):
        a = 2 * math.pi * i / 6 + 0.3
        batang((0.6 * math.cos(a), 0.6 * math.sin(a), 3.8), (3.4 * math.cos(a), 3.4 * math.sin(a), 6.4), 0.5, 'kulit_pohon')
        if i % 2:
            kisi([((2.7 * math.cos(a), 2.7 * math.sin(a), 0.75), (2.9 * math.cos(a), 2.9 * math.sin(a), 6.0))], 0.2, 'kulit_pohon')
        bola(3.9 * math.cos(a), 3.9 * math.sin(a), 7.2, 2.7, 'daun_tua' if i % 2 else 'daun_hijau', 3, (1, 1, 0.72), 0.45, i)
    bola(0, 0, 8.8, 3.6, 'daun_tua', 3, (1, 1, 0.75), 0.4, 11)
    # tenda pedagang di tepi depan dan panggung kecil
    warna = ('plastik_merah', 'bunga_kuning', 'plastik_biru', 'plastik_hijau')
    for i in range(4):
        tenda_kaki_lima(-12.6 + i * 3.4 + (11.6 if i > 1 else 0), -14.0, warna[i])
    rg(-4.6, 4.6, 12.4, 15.2, 0, 0.9, 'bata_merah', top='teraso')
    tiang([(x, 14.8) for x in (-4.2, 4.2)] + [(x, 12.8) for x in (-4.2, 4.2)], 0.9, 3.0, 0.16, 'kayu_jati', 4)
    limas(-5.4, 5.4, 11.9, 15.6, 3.9, 34, bubung=False)
    # penanda alun-alun
    for i, h in enumerate('KOTAKU'):
        tulis(h, 1.6, -3.0 + i * 1.2, -13.0, 0.95, ('plastik_merah', 'plastik_biru')[i % 2])
    rg(-3.8, 3.8, -13.2, -12.8, 0.05, 0.4, 'beton_halus')
    for sx in (-1, 1):
        for sy in (-1, 1):
            pohon(sx * 13.4, sy * 10.4, 6.4, 1.6, 'daun_hijau' if sx * sy > 0 else 'daun_tua', sx + 2 * sy + 5, 1)
            if sy < 0:
                lampu_taman(sx * 5.9, sy * 1.0)
        bangku(sx * 8, -1.2)
    bendera(-8.0, 13.8, 11, w=2.6)


@kota('taman_kota', 'Taman Kota', 'taman', 3, 3, 9_500_000_000, ['tropis', 'minimalis'], ['hijau', 'era:kota'], el=34)
def taman_kota():
    tapak(3, 3, 'rumput', 0.1)
    rumpun(-23, 23, -23, -14, 0.1, 110, s=1.3)
    # danau berbentuk biji mete dengan tepi batu
    def bentuk(k):
        out = []
        for i in range(26):
            a = 2 * math.pi * i / 26
            r = 11.5 + 2.6 * math.cos(2 * a + 0.5) + 1.8 * math.sin(3 * a)
            out.append((3.0 + r * k * math.cos(a) * 1.1, 4.0 + r * k * math.sin(a)))
        return out
    A, B_, C = bentuk(1.07), bentuk(1.03), bentuk(1.0)
    tumpuk([(A, 0.08), (B_, 0.42), (C, 0.4), (C, 0.18)], 'batu_kali', False, smooth=60)
    M([(*p, 0.22) for p in C], [tuple(range(26))], 'air')
    # jalur lari melingkar dan plaza depan
    L = [(21.6 * math.cos(2 * math.pi * i / 28), 21.6 * math.sin(2 * math.pi * i / 28)) for i in range(28)]
    I = [(p[0] * 0.9, p[1] * 0.9) for p in L]
    vs = [(*p, 0.15) for p in L] + [(*p, 0.15) for p in I]
    M(vs, [(i, (i + 1) % 28, 28 + (i + 1) % 28, 28 + i) for i in range(28)], 'cat_terakota')
    jalan_taman([(-3, 3, -23.7, -14.0), ngon(6.0, 18, (0, -16.5))], z=0.18)
    bunga_bundar(0, -16.5, 2.4, 'bunga_kuning', 'bunga_merah')
    # jembatan lengkung kayu
    n = 8
    vs, fs = [], []
    for i in range(n + 1):
        t = i / n
        y, z = -10.4 + 13.6 * t, 0.3 + 2.0 * math.sin(math.pi * t)
        vs += [(-5.2, y, z), (-3.0, y, z), (-3.0, y, z - 0.3), (-5.2, y, z - 0.3)]
    for i in range(n):
        a = 4 * i
        fs += [(a, a + 1, a + 5, a + 4), (a + 1, a + 2, a + 6, a + 5), (a + 2, a + 3, a + 7, a + 6), (a + 3, a, a + 4, a + 7)]
    M(vs, fs + [(0, 1, 2, 3), (4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3)], 'dek_kayu', fix=True, smooth=40)
    for x in (-5.15, -3.05):
        g.tube([(x, -10.4 + 13.6 * i / 6, 1.2 + 2.0 * math.sin(math.pi * i / 6)) for i in range(7)], 0.09, 'plastik_merah', seg=4)
        kisi([((x, -10.4 + 13.6 * i / 6, 0.2 + 2.0 * math.sin(math.pi * i / 6)), (x, -10.4 + 13.6 * i / 6, 1.2 + 2.0 * math.sin(math.pi * i / 6))) for i in range(7)], 0.1, 'plastik_merah')
    # paviliun terapung dan perahu angsa
    tiang(ngon(2.4, 4, (9.6, 6.0), 45), 0.1, 0.6, 0.2, 'kayu_jati', 4)
    gazebo(9.6, 6.0, 3.0, 2.8, 'atap_sirap', 0.5)
    batang((12.6, 6.0, 0.8), (17.4, 6.0, 0.35), 1.6, 'dek_kayu', 0.2)
    for x, y, r in ((3.4, 0.8, 30), (5.0, 9.6, -60)):
        def angsa():
            tumpuk([([(0, -1.3), (0.6, -0.4), (0.6, 0.8), (0, 1.5), (-0.6, 0.8), (-0.6, -0.4)], 0), ([(0, -1.5), (0.8, -0.5), (0.8, 0.9), (0, 1.9), (-0.8, 0.9), (-0.8, -0.5)], 0.7)], 'cat_putih', True)
            g.tube([(0, -1.2, 0.6), (0, -1.5, 1.4), (0, -1.2, 2.0), (0, -1.65, 2.05)], 0.16, 'cat_putih', seg=5)
        grup(angsa, loc=(x, y, 0.25), rz=r)
    putar([(0.05, 0), (0.12, 2.2), (0.9, 3.0), (1.6, 1.4)], 3.0, 5.0, 0.2, 'cat_biru_langit', 8, 60)
    # pepohonan rindang dan bangku
    for i, (x, y, h, r, m) in enumerate(((-18.5, -18.5, 8.5, 2.9, 'daun_tua'), (-11.5, -19.5, 7, 2.3, 'daun_hijau'), (12, -19, 7.5, 2.6, 'daun_hijau'), (19, -18.5, 8.5, 2.8, 'daun_tua'),
                                         (-14, -3, 9.5, 3.2, 'daun_tua'), (-15, 6, 8, 2.7, 'daun_hijau'), (-13, 13.5, 9, 3.0, 'daun_tua'), (-20.5, 20.5, 8, 2.3, 'daun_hijau'),
                                         (20, 20.5, 8, 2.4, 'daun_tua'), (15.5, -8.5, 6, 1.9, 'bunga_merah'))):
        pohon(x, y, h, r, m, i + 1, 1)
    bangku(-7.4, -14.6)
    bangku(7.4, -14.6)
    for x in (-3.8, 3.8):
        lampu_taman(x, -21.5, 4.2)


def tiang_sorot(x, y, h, rz):
    """Lampu stadion."""
    def t():
        sil(0, 0, 0, 0.35, h, 'aluminium', 6, 0.2)
        rg(-1.9, 1.9, -0.2, 0.2, h - 0.6, h + 2.0, 'baja_hitam', bot=True)
        B = Bidang()
        for i in range(2):
            B.q([(-1.75, -0.26, h - 0.45 + 1.2 * i), (1.75, -0.26, h - 0.45 + 1.2 * i), (1.75, -0.26, h + 0.55 + 1.2 * i), (-1.75, -0.26, h + 0.55 + 1.2 * i)], 'lampu_putih')
        B.jadi()
    return grup(t, loc=(x, y, 0.05), rz=rz)


def lapangan(cx, cy, a, b, z=0.13, lajur=8):
    """Lapangan sepak bola a x b (setengah ukuran) bergaris rumput dua nada; panjang sepanjang X."""
    B = Bidang()
    for i in range(lajur):
        x0 = cx - a + 2 * a * i / lajur
        B.datar(x0, x0 + 2 * a / lajur, cy - b, cy + b, z, 'rumput' if i % 2 else 'daun_hijau')
    B.q([(cx + p[0], cy + p[1], z + 0.05) for p in ngon(b * 0.27, 14)], 'cat_putih')
    B.q([(cx + p[0], cy + p[1], z + 0.08) for p in ngon(b * 0.27 - 0.22, 14)], 'daun_hijau')
    B.jadi()
    q, k = b * 0.55, a * 0.28
    a, b = a - 0.6, b - 0.6
    garis([(cx - a, cy - b, cx + a, cy - b), (cx - a, cy + b, cx + a, cy + b), (cx - a, cy - b, cx - a, cy + b), (cx + a, cy - b, cx + a, cy + b), (cx, cy - b, cx, cy + b)]
          + [(cx + s * a, cy + t * q, cx + s * (a - k), cy + t * q) for s in (-1, 1) for t in (-1, 1)] + [(cx + s * (a - k), cy - q, cx + s * (a - k), cy + q) for s in (-1, 1)], z + 0.11, w=0.2)
    for s in (-1, 1):
        x = cx + s * a
        kisi([((x, cy - 1.9, z), (x, cy - 1.9, 2.3)), ((x, cy + 1.9, z), (x, cy + 1.9, 2.3)), ((x, cy - 1.9, 2.3), (x, cy + 1.9, 2.3)), ((x, cy - 1.9, 2.3), (x + s * 1.2, cy - 1.9, z)), ((x, cy + 1.9, 2.3), (x + s * 1.2, cy + 1.9, z))], 0.18, 'cat_putih')


@kota('lapangan_bola', 'Lapangan Sepak Bola', 'taman', 3, 2, 1_800_000_000, ['kampung', 'tropis'], ['olahraga', 'era:kampung', 'era:kota_kecil'], el=30)
def lapangan_bola():
    tapak(3, 2, 'rumput', 0.1)
    rumpun(-23, 23, -15.5, -12.5, 0.1, 100, s=1.4)
    lapangan(0, -1.2, 20.4, 11.0)
    # tribun beratap di sisi belakang
    vs = []
    n = 4
    pr = [(11.0, 0.1)]
    for i in range(n):
        pr += [(11.0 + 0.8 * i, 0.6 + 0.6 * i), (11.8 + 0.8 * i, 0.6 + 0.6 * i)]
    pr += [(14.9, 2.4), (14.9, 0.1)]
    m = len(pr)
    vs = [(s * 9.0, y, z) for s in (-1, 1) for y, z in pr]
    M(vs, [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)] + [tuple(range(m)), tuple(range(m, 2 * m))], ['beton_halus'], fix=True, smooth=10)
    B = Bidang()
    for i in range(n):
        B.datar(-8.8, 8.8, 11.3 + 0.8 * i, 11.75 + 0.8 * i, 0.68 + 0.6 * i, ('plastik_merah', 'cat_putih')[i % 2])
    B.jadi()
    tiang([(x, 14.6) for x in (-8.6, -2.9, 2.9, 8.6)], 0.1, 5.4, 0.16, 'baja_putih', 4)
    miring(-9.6, 9.6, 10.6, 15.5, 6.1, 5.4, 'atap_spandek', 0.14, 'plastik_merah')
    for x in (-21.8, 21.8):
        tiang_sorot(x, 13.8, 12, 0 if x == 0 else (-35 if x < 0 else 35))
        tiang_sorot(x, -14.2, 12, 180 + (35 if x < 0 else -35))
    # papan skor dan bangku pemain
    rg(13.6, 19.0, 13.6, 14.0, 2.4, 5.4, 'plastik_hijau', bot=True)
    tiang([(14.2, 13.8), (18.4, 13.8)], 0.1, 2.3, 0.14, 'baja_hitam', 4)
    tulis('2 - 1', 1.5, 16.3, 13.52, 3.9, 'cat_putih')
    for x in (-7, 7):
        rg(x - 2.2, x + 2.2, -14.6, -13.4, 0.1, 0.6, 'kayu_jati')
        miring(x - 2.5, x + 2.5, -14.9, -12.9, 2.1, 2.4, 'plastik_biru', 0.1)
        tiang([(x - 2.3, -14.6), (x + 2.3, -14.6)], 0.1, 2.0, 0.07, 'baja_hitam', 4)
    pohon(-15, 13.6, 7, 1.9, 'daun_tua', 3, 1)
    pohon(-21.8, 4, 6.4, 1.3, 'daun_hijau', 5, 1)


@kota('gor', 'Gelanggang Olahraga', 'taman', 2, 2, 28_000_000_000, ['minimalis', 'tropis'], ['olahraga', 'era:kota'], el=24)
def gor():
    tapak(2, 2, 'paving')
    rumput(-15.4, -7, -15.4, -12)
    rumput(7, 15.4, -15.4, -12)
    # aula segi delapan memanjang dengan atap pelana terpuntir
    R = (-13.6, 13.6, -6.4, 13.6)
    rg(*R, 0, 6.6, 'cat_putih')
    pita(R, 'dkl', [3.6], 2.2, tepi=0.8, n={'d': 6, 'k': 4, 'l': 4})
    panel(R, 'd', 0, 27.2, 0.1, 1.2, 'cat_terakota')
    panel(R, 'k', 0, 20, 0.1, 1.2, 'cat_terakota')
    n = 10                              # permukaan atap: tepi depan/belakang terangkat di sudut, bubungan melengkung
    vs, fs, ix = [], [], []
    for i in range(n + 1):
        t = i / n
        x = -15.0 + 30 * t
        u = abs(2 * t - 1)
        for y, z in ((-8.6, 7.0 + 3.4 * u ** 2), (-2.5, 11.4 + 0.6 * u ** 2), (3.6, 13.6 - 1.4 * u ** 2), (9.7, 11.4 + 0.6 * u ** 2), (15.4, 7.0 + 3.4 * u ** 2)):
            vs.append((x, y, z))
        for y, z in ((15.4, 6.5 + 3.4 * u ** 2), (-8.6, 6.5 + 3.4 * u ** 2)):
            vs.append((x, y, z))
    for i in range(n):
        for j in range(7):
            k = (j + 1) % 7
            fs.append((i * 7 + j, i * 7 + 7 + j, i * 7 + 7 + k, i * 7 + k))
            ix.append(0 if j < 4 else 1)
    fs += [tuple(range(7)), tuple(range(n * 7, n * 7 + 7))]
    M(vs, fs, ['atap_sirap', 'cat_putih'], ix + [1, 1], fix=True, smooth=30)
    # kolom miring luar
    for x in (-13.8, -7.0, 7.0, 13.8):
        batang((x * 0.94, -10.6, 0), (x, -8.2, 7.6 + 2.6 * abs(x / 15) ** 2), 0.45, 'cat_terakota')
    # pintu masuk
    rg(-5.4, 5.4, -9.8, -6.4, 3.8, 4.3, 'cat_terakota', bot=True)
    tiang([(-4.8, -9.3), (4.8, -9.3)], 0.05, 3.8, 0.2, 'cat_putih', 6)
    pintu(R, 'd', 13.6, 6.0, 3.2, 0.05, kaca=True, daun=4)
    nama('GELANGGANG', 1.0, 0, -9.95, 4.2, 'cat_putih', 'cat_terakota', w=9, h=1.4)
    # lapangan basket luar
    B = Bidang()
    B.datar(-5.2, 5.2, -15.2, -11.0, 0.13, 'plastik_biru')
    B.q([(p[0], -13.1 + p[1], 0.16) for p in ngon(1.1, 12)], 'bunga_kuning')
    B.jadi()
    for i, (x, y) in enumerate(((-13, -13.8), (-9, -13.4), (9, -13.4), (13, -13.8))):
        pohon(x, y, 5.6, 1.5, 'daun_tua' if i % 2 else 'daun_hijau', i + 3, 1)
    for x in (-13.8, 13.8):
        pohon(x, 14.6, 5, 0.8, 'daun_hijau', 8, 1)


@kota('stadion', 'Stadion', 'taman', 4, 4, 380_000_000_000, ['minimalis', 'tropis'], ['olahraga', 'landmark', 'era:kota', 'era:metropolitan'], el=34)
def stadion():
    tapak(4, 4, 'paving')
    n = 32

    def E(a, b_):
        """Superelips supaya sudut mangkuk membulat."""
        out = []
        for i in range(n):
            t = 2 * math.pi * i / n
            c, s = math.cos(t), math.sin(t)
            out.append((a * math.copysign(abs(c) ** 0.72, c), b_ * math.copysign(abs(s) ** 0.72, s)))
        return out
    lapangan(0, 0, 17.4, 11.2, 0.16, 8)
    B = Bidang()
    B.q([(*p, 0.12) for p in E(20.6, 14.4)], 'cat_terakota')
    B.jadi()
    # mangkuk tribun dua tingkat
    Q = [(E(20.6, 14.4), 0.1), (E(20.6, 14.4), 1.4), (E(24.4, 18.4), 4.6), (E(24.4, 18.4), 6.6), (E(28.0, 22.4), 11.4), (E(28.0, 22.4), 12.2)]
    for i, m in enumerate(('beton_halus', 'plastik_merah', 'cat_putih', 'plastik_merah', 'cat_putih')):
        # sabuk terpisah dan menghadap ke dalam, supaya LOD tidak menutup lubang lapangan
        a, b_ = Q[i], Q[i + 1]
        M([(*p, a[1]) for p in a[0]] + [(*p, b_[1]) for p in b_[0]], [(n + k, n + (k + 1) % n, (k + 1) % n, k) for k in range(n)], m, smooth=30)
    # dinding luar bersirip menyerupai anyaman
    tumpuk([(E(27.4, 26.2), 0), (E(29.6, 28.2), 13.0)], 'cat_krem', False)
    tumpuk([(E(29.6, 28.2), 13.0), (E(28.0, 22.4), 12.2)], 'beton_halus', False)
    tumpuk([(E(27.95, 26.75), 1.0), (E(28.35, 27.1), 3.6)], 'kaca_bening', False)
    for (x0, y0), (x1, y1), (x2, y2) in zip(E(27.6, 26.4), E(29.9, 28.5), E(29.9, 28.5)[1:] + E(29.9, 28.5)[:1]):
        batang((x0, y0, 0), (x2, y2, 13.4), 0.6, 'kayu_jati', 0.35)
    # atap cincin putih ditopang tiang miring
    A, C = E(31.0, 29.6), E(23.8, 18.8)
    tumpuk([(C, 17.6), (A, 15.2), (A, 15.9), (C, 18.1), (C, 17.6)], ['cat_putih', 'plastik_merah'], False, idx=[0, 1, 0, 1], smooth=25)
    for i in range(0, n, 4):
        x, y = E(30.4, 29.0)[i]
        batang((x * 0.96, y * 0.96, 13.0), (x, y, 15.4), 0.5, 'baja_putih')
    # papan skor, gerbang, tiang bendera
    for s in (-1, 1):
        rg(*sorted((s * 25.6, s * 26.2)), -5, 5, 12.4, 16.0, 'baja_hitam', bot=True)
        B = Bidang()
        p = [(s * 25.5, -4.7, 12.7), (s * 25.5, 4.7, 12.7), (s * 25.5, 4.7, 15.7), (s * 25.5, -4.7, 15.7)]
        B.q(p if s < 0 else p[::-1], 'layar')
        B.jadi()
    rg(-8, 8, -30.4, -26.0, 0, 6.6, 'cat_putih')
    pita((-8, 8, -30.4, -26.0), 'd', [0.4], 4.0, tepi=1.0, n=4)
    nama('STADION GRIYA', 1.9, 0, -30.65, 4.7, 'plastik_merah', 'cat_putih', w=16.4, h=2.7, d=0.3)
    for i, (x, y) in enumerate(((-28.5, -28.5), (28.5, -28.5), (28.5, 28.5), (-28.5, 28.5))):
        pohon(x, y, 7, 2.0, 'daun_hijau' if i % 2 else 'daun_tua', i + 3, 1)


@kota('kolam_renang', 'Kolam Renang', 'taman', 2, 1, 4_600_000_000, ['tropis', 'minimalis'], ['olahraga', 'era:kota_kecil', 'era:kota'], el=32)
def kolam_renang():
    tapak(2, 1, 'ubin_putih_60')
    rumput(-15.4, -12.4, -7.4, 7.4)
    # kolam lomba berlajur
    def kolam(x0, x1, y0, y1):
        blok(x0, x1, y0, y1, 0.02, 0.2, 'batu_alam', 0.14, 0.4, 'air')
    kolam(-11.6, 4.4, -5.0, 3.4)
    B = Bidang()
    for i in range(1, 6):
        y = -4.6 + 7.6 * i / 6
        B.datar(-11.0, 3.8, y - 0.09, y + 0.09, 0.26, 'plastik_merah' if i % 2 else 'plastik_biru')
    B.jadi()
    for i in range(6):
        bx(4.2, -4.0 + i * 1.27, 0.3, 0.6, 0.6, 0.5, 'cat_putih', top='plastik_biru')
    # kolam anak dan perosotan spiral
    c = (10.0, -2.6)
    putar([(4.0, 0), (4.0, 0.34), (3.6, 0.34), (3.6, 0.2)], *c, 0.02, 'batu_alam', 16, 20)
    M([(p[0], p[1], 0.24) for p in ngon(3.62, 16, c)], [tuple(range(16))], 'air')
    pts = [(12.8 + 1.7 * math.cos(a), 1.6 + 1.7 * math.sin(a), 5.2 - 0.62 * i) for i, a in enumerate([0.5 + 0.85 * k for k in range(7)])] + [(11.6, -1.6, 0.8), (10.8, -2.6, 0.45)]
    g.tube(pts, 0.52, 'plastik_merah', seg=7)
    tiang([(12.8, 1.6)], 0.05, 5.6, 0.2, 'baja_putih', 6)
    rg(11.8, 14.6, 1.4, 3.4, 4.6, 4.8, 'baja_putih', bot=True)
    tiang([(14.3, 3.1), (12.1, 3.1)], 0.05, 4.6, 0.1, 'baja_putih', 4)
    batang((14.9, -0.8, 0.2), (14.2, 3.0, 4.7), 0.8, 'aluminium', 0.12)
    putar([(0.1, 0), (0.1, 1.9), (1.0, 2.0), (0.7, 2.5), (0, 2.75)], 8.6, -3.8, 0.2, ['plastik_hijau', 'bunga_kuning'], 9, 50, [0, 1, 1, 1])
    # gedung ganti beratap limasan
    R = (-11.4, 6.0, 4.6, 7.4)
    rg(*R, 0, 3.4, 'cat_biru_langit')
    limas(-12.0, 6.6, 4.0, 7.55, 3.4, 32, bubung=False)
    for u, m in ((2.0, 'plastik_biru'), (15.4, 'plastik_merah')):
        pintu(R, 'd', u, 1.3, 2.3, 0.1, m, 'cat_putih', daun=1)
    pita(R, 'd', [2.1], 0.8, tepi=3.6, n=4)
    nama('KOLAM RENANG', 0.66, -2.7, 4.35, 0.95, 'cat_putih', 'plastik_biru', w=7.4, h=0.95, d=0.12)
    # payung dan kursi malas
    for i, m in enumerate(('plastik_merah', 'bunga_kuning', 'plastik_hijau')):
        x = -9.0 + i * 5.2
        kisi([((x, -6.5, 0.1), (x, -6.5, 2.4))], 0.1, 'kayu_jati')
        putar([(1.25, 0), (0, 0.55)], x, -6.5, 2.1, m, 8, 20)
        putar([(0, 0.5), (1.25, -0.02)], x, -6.5, 2.1, 'cat_putih', 8, 20)
        rg(x + 0.9, x + 1.6, -7.2, -5.7, 0.35, 0.5, 'cat_putih', bot=True)
    palem(-14, 5, 6.5, 1.7, 3)
    pohon(-13.9, -0.4, 5.0, 1.2, 'daun_hijau', 4, 1)
    palem(-14, -5.8, 6, 1.6, 6)
    pohon(9.4, 6.0, 5.4, 1.2, 'daun_tua', 6, 1)


@kota('pemakaman', 'Pemakaman Umum', 'taman', 1, 1, 160_000_000, ['kampung'], ['era:kampung'], el=32)
def pemakaman():
    tapak(1, 1, 'rumput', 0.1)
    rumpun(-7.6, 7.6, -7.4, 7.6, 0.1, 130)
    jalan_taman([(-0.8, 0.8, -7.7, 6.4)])
    rn = random.Random(5)
    B = Bidang()
    for i in range(5):                      # makam berderet rapi
        for x in (-6.0, -4.2, -2.4, 2.4, 4.2, 6.0):
            y = -4.6 + i * 2.3
            if (abs(x) > 5 and i in (0, 3, 4)) or (x > 0 and i == 4):
                continue
            m = ('beton_halus', 'ubin_abu_60', 'batu_alam')[rn.randrange(3)]
            B.datar(x - 0.42, x + 0.42, y - 0.8, y + 0.8, 0.32, m)
            for a, b_ in (((x - 0.42, y - 0.8), (x + 0.42, y - 0.8)), ((x + 0.42, y - 0.8), (x + 0.42, y + 0.8)), ((x - 0.42, y + 0.8), (x - 0.42, y - 0.8))):
                B.q([(*a, 0.05), (*b_, 0.05), (*b_, 0.32), (*a, 0.32)], m)
            B.q([(x - 0.24, y + 0.66, 0.3), (x + 0.24, y + 0.66, 0.3), (x + 0.24, y + 0.66, 1.0), (x, y + 0.66, 1.2), (x - 0.24, y + 0.66, 1.0)], 'cat_putih')
    B.jadi()
    # gapura beratap dan tembok
    for s in (-1, 1):
        tembok([(s * 1.5, -7.4, s * 7.6, -7.4)], 1.1, 0.25, 'bata_putih', 'genteng_tanah')
        rg(*sorted((s * 1.2, s * 1.8)), -7.7, -7.1, 0, 2.7, 'bata_putih')
    pelana(-2.4, 2.4, -7.65, -6.7, 2.7, 34, isi='kayu_jati', od=0.4, t=0.12)
    # pohon kamboja: percabangan gemuk berbunga putih
    for x, y, s in ((5.4, 5.4, 2),):
        batang((x, y, 0.05), (x + 0.2, y, 1.6), 0.34, 'kulit_pohon')
        for k in range(3):
            a = k * 2.1 + s
            batang((x + 0.2, y, 1.5), (x + 0.2 + 1.0 * math.cos(a), y + 1.0 * math.sin(a), 2.8), 0.2, 'kulit_pohon')
            bola(x + 0.2 + 1.05 * math.cos(a), y + 1.05 * math.sin(a), 3.2, 0.85, 'daun_hijau', 2, (1, 1, 0.6), 0.4, k + s)
        rumpun(x - 1.4, x + 1.6, y - 1.4, y + 1.4, 3.5, 14, 'bunga_putih', s, 1.2)
    pohon(-6.0, 6.2, 6.4, 1.4, 'daun_tua', 5, 1)


@kota('taman_hiburan', 'Taman Hiburan', 'taman', 4, 3, 145_000_000_000, ['minimalis', 'tropis'], ['hiburan', 'landmark', 'era:kota', 'era:metropolitan'], el=24)
def taman_hiburan():
    tapak(4, 3, 'paving')
    rumput(-31, -8, -23.4, -18.6)
    rumput(8, 31, -23.4, -18.6)
    # bianglala
    c, r = (-16.6, 6.0, 16.6), 14.0
    n = 12
    P = [(c[0] + r * math.cos(2 * math.pi * i / n), c[2] + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
    for y in (c[1] - 1.1, c[1] + 1.1):
        g.tube([(x, y, z) for x, z in P], 0.2, 'cat_putih', seg=4, closed=True)
        kisi([((c[0], y, c[2]), (x, y, z)) for x, z in P[::3]], 0.26, 'cat_putih')
        for s in (-1, 1):
            batang((c[0] + s * 7.0, y * 1.0 + (2.0 if y > c[1] else -2.0), 0), (c[0], y, c[2]), 0.75, 'plastik_merah')

    g.cyl(1.0, 3.2, c, 'plastik_merah', 10, 0, axis='y')
    warna = ('plastik_merah', 'bunga_kuning', 'plastik_biru', 'plastik_hijau')
    for i, (x, z) in enumerate(P):
        rg(x - 0.95, x + 0.95, c[1] - 0.8, c[1] + 0.8, z - 2.3, z + 0.1, warna[i % 4], t=0.8)
    # roller coaster: lintasan melingkar naik turun
    L = []
    m = 32
    for i in range(m):
        t = 2 * math.pi * i / m
        x = 13.5 + 15.2 * math.cos(t)
        y = 9.6 + 10.4 * math.sin(t) + 2.0 * math.sin(2 * t)
        z = 7.0 + 5.4 * math.sin(3 * t + 0.8) + 2.2 * math.cos(2 * t)
        L.append((x, min(y, 22.6), max(1.6, z)))
    g.tube(L, 0.42, 'plastik_biru', seg=4, closed=True)
    kisi([((x, y, 0), (x, y, z - 0.2)) for x, y, z in L[::5]], 0.45, 'cat_putih')
    for k in range(4):
        i = 6 + k
        a, b_ = Vector(L[i]), Vector(L[i + 1])
        batang(a.lerp(b_, 0.08) + Vector((0, 0, 0.9)), a.lerp(b_, 0.92) + Vector((0, 0, 0.9)), 1.5, 'plastik_merah', 1.1)
    # komidi putar bertenda belang
    cx, cy = 10.5, 6.5
    sil(cx, cy, 0, 4.8, 0.7, 'plastik_merah', 16, tutup=True)
    sil(cx, cy, 0.7, 0.9, 4.0, 'kuningan', 10)
    vs, fs, ix = [(cx, cy, 7.6)], [], []
    for i in range(16):
        a = 2 * math.pi * i / 16
        vs += [(cx + 5.4 * math.cos(a), cy + 5.4 * math.sin(a), 4.9), (cx + 5.4 * math.cos(a), cy + 5.4 * math.sin(a), 4.1)]
    for i in range(16):
        a, b_ = 1 + 2 * i, 1 + 2 * ((i + 1) % 16)
        fs += [(a, b_, 0), (a + 1, b_ + 1, b_, a)]
        ix += [i % 2, (i + 1) % 2]
    M(vs, fs, ['plastik_merah', 'cat_putih'], ix)
    putar([(0, 0), (5.4, 0.01)], cx, cy, 4.1, 'cat_kuning', 16)
    for i in range(6):
        a = 2 * math.pi * i / 6
        x, y = cx + 3.4 * math.cos(a), cy + 3.4 * math.sin(a)
        o = bola(0, 0, 0, 0.56, 'cat_putih', 1, (0.5, 1.2, 0.7))
        o.location, o.rotation_euler = (x, y, 1.9), (0, 0, a)
    # perahu ayun
    x, y = -1.6, 15.5
    rangka([((x + s * 4.2, y + t * 1.6, 0), (x, y + t * 1.2, 9.4)) for s in (-1, 1) for t in (-1, 1)], 0.45, 'bunga_kuning')
    kisi([((x + s * 3.2, y, 3.2), (x, y, 9.3)) for s in (-1, 1)], 0.3, 'baja_hitam')
    A = [(-5.4, 0), (-3.4, -0.9), (3.4, -0.9), (5.4, 0), (3.4, 0.9), (-3.4, 0.9)]
    tumpuk([([(x + p[0] * 0.55, y + p[1] * 0.6) for p in A], 1.4), ([(x + p[0], y + p[1]) for p in A], [4.0, 2.7, 2.7, 4.0, 2.7, 2.7])], 'kayu_mahoni', True, True)
    # istana gerbang
    for s in (-1, 1):
        sil(s * 6.0, -20.6, 0, 1.9, 9.0, 'cat_terakota', 10)
        putar([(2.4, 0), (1.2, 2.0), (0, 5.0)], s * 6.0, -20.6, 9.0, 'plastik_biru', 10, 40)
        sil(s * 11.4, -20.6, 0, 1.4, 6.0, 'cat_kuning', 10)
        putar([(1.8, 0), (0.9, 1.5), (0, 3.6)], s * 11.4, -20.6, 6.0, 'plastik_merah', 10, 40)
        rg(*sorted((s * 7.6, s * 10.2)), -21.2, -20.0, 0, 4.6, 'cat_krem')
    rg(-4.4, 4.4, -21.4, -19.8, 5.2, 8.2, 'cat_terakota', bot=True)
    nama('TAMAN RIA', 1.75, 0, -21.65, 5.5, 'bunga_kuning', 'plastik_merah', w=10.6, h=2.4, d=0.25)
    # kios dan pohon
    for i, (x, y) in enumerate(((20.5, -9.5),)):
        tenda_kaki_lima(x, y, warna[i])
    for i, (x, y) in enumerate(((-28.5, -20.8), (-20, -20.8), (24.5, -20.8))):
        pohon(x, y, 6.5, 1.8, 'daun_tua' if i % 2 else 'daun_hijau', i + 2, 1)
    bunga_bundar(0, -13, 2.6, 'bunga_merah', 'bunga_kuning')


@kota('kebun_raya', 'Kebun Raya', 'taman', 3, 3, 24_000_000_000, ['tropis', 'klasik'], ['hijau', 'landmark', 'era:kota'], el=32)
def kebun_raya():
    tapak(3, 3, 'rumput', 0.1)
    rumpun(-23, 23, -23, 23, 0.1, 110, s=1.5)
    jalan_taman([(-1.8, 1.8, -23.7, 4), (-20, 20, -7.2, -4.8), ngon(7.4, 20, (0, -6)), (-20, -17.6, -7, 18), (17.6, 20, -7, 18)])
    # rumah kaca besar: kubah tengah dan dua sayap tong
    c = (0, 11.5)
    for s in (-1, 1):
        x0, x1 = sorted((s * 6.0, s * 15.0))
        rg(x0, x1, c[1] - 3.8, c[1] + 3.8, 0, 1.0, 'batu_alam')
        lengkung(x0, x1, c[1] - 3.7, c[1] + 3.7, 1.0, 4.6, 'kaca_bening', 'x', 8, 0.15, 'baja_putih', isi='kaca_bening', od=0.1)
        for i in range(2):
            x = x0 + (x1 - x0) * (i + 0.5) / 2
            pts = [(x, c[1] + 3.85 * math.cos(math.pi * k / 6), 1.0 + 4.75 * math.sin(math.pi * k / 6)) for k in range(7)]
            g.tube(pts, 0.11, 'baja_putih', seg=3)
    sil(*c, 0, 7.0, 1.2, 'batu_alam', 16)
    sil(*c, 1.2, 6.8, 3.4, 'kaca_bening', 16)
    kubah(*c, 4.6, 6.6, 'kaca_bening', 16, 0.95, 0.0, True, 0.02)
    rusuk = []
    for i in range(4):
        a = 2 * math.pi * i / 4 + math.pi / 4
        ca, sa = math.cos(a), math.sin(a)
        rusuk.append([(c[0] + 6.9 * ca, c[1] + 6.9 * sa, 1.2), (c[0] + 6.85 * ca, c[1] + 6.85 * sa, 4.6)] + [(c[0] + 6.75 * math.cos(t) * ca, c[1] + 6.75 * math.cos(t) * sa, 4.6 + 6.5 * math.sin(t)) for t in (0.5, 1.0, 1.5)])
    for pts in rusuk:
        g.tube(pts, 0.13, 'baja_putih', seg=3)
    putar([(7.1, 0), (7.1, 0.35), (6.7, 0.36)], *c, 4.45, 'baja_putih', 16, 20)
    rg(-2.0, 2.0, 3.4, 5.4, 0, 3.6, 'batu_alam')
    pelana(-2.6, 2.6, 2.9, 5.8, 3.6, 32, 'kaca_bening', 'y', 'baja_putih', isi='kaca_bening', od=0.3)
    pintu((-2, 2, 3.4, 5), 'd', 2.0, 2.0, 2.7, 0.1, kaca=True)
    # taman bunga berpola kawung di tengah
    warna = ('bunga_merah', 'bunga_kuning', 'bunga_putih', 'bunga_kuning')
    for i in range(4):
        a = math.radians(45 + 90 * i)
        x, y = 3.7 * math.cos(a), -6 + 3.7 * math.sin(a)
        pts = [(x + 2.1 * math.cos(t) * math.cos(a) - 1.15 * math.sin(t) * math.sin(a), y + 2.1 * math.cos(t) * math.sin(a) + 1.15 * math.sin(t) * math.cos(a)) for t in [2 * math.pi * k / 8 for k in range(8)]]
        tumpuk([(pts, 0.1), (pts, 0.6)], ['daun_tua', warna[i]], True, idx=[0, 1])
    putar([(1.1, 0), (1.1, 0.7), (0.8, 0.7), (0, 0.6)], 0, -6, 0.1, ['batu_alam', 'air'], 10, 20, [0, 0, 1])
    # kolam teratai raksasa
    k = (-11.2, -14.6)
    putar([(5.4, 0), (5.4, 0.4), (5.0, 0.4), (5.0, 0.2)], *k, 0.05, 'batu_kali', 16, 20)
    M([(p[0], p[1], 0.3) for p in ngon(5.05, 16, k)], [tuple(range(16))], 'air')
    for i in range(4):
        a = i * 2.4
        x, y = k[0] + (1.2 + 0.8 * i) * math.cos(a), k[1] + (1.2 + 0.8 * i) * math.sin(a)
        M([(x + p[0], y + p[1], 0.38) for p in ngon(0.95, 9, a0=i * 40)] + [(x, y, 0.36)], [tuple(range(9))], 'daun_muda' if i % 2 else 'daun_hijau')
    # gerbang dan koleksi pohon
    for s in (-1, 1):
        bx(s * 3.6, -22.6, 0, 1.8, 1.8, 4.4, 'batu_alam', t=0.85, top='batu_candi')
        tembok([(s * 4.6, -23.2, s * 23.3, -23.2)], 1.1, 0.35, 'batu_alam', 'beton_halus')
    pelana(-4.8, 4.8, -23.6, -21.4, 4.4, 34, 'atap_sirap', isi='kayu_jati', od=0.6, t=0.16)
    nama('KEBUN RAYA', 1.0, 0, -23.45, 3.2, 'kayu_mahoni', 'beton_halus', w=6.6, h=1.15, d=0.12)
    for i, (x, y, h, r, m) in enumerate(((11, -15, 8.5, 2.9, 'daun_tua'), (18.5, -15.5, 7, 2.2, 'bunga_kuning'), (-20.5, -19.5, 7.5, 2.1, 'daun_hijau'), (-13, 1.0, 8, 2.5, 'daun_tua'), (21, 20.5, 7, 2.1, 'bunga_merah'))):
        pohon(x, y, h, r, m, i + 2, 1)
    for i, (x, y) in enumerate(((6.5, -18.5),)):
        palem(x, y, 9.5, 2.7, i + 3)
