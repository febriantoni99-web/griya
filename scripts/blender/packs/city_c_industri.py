"""Kota bagian C: industri, dari penggilingan padi kampung sampai pabrik robotik. Depan = -Y."""
import math
import random
from mathutils import Vector
from city_kit import (GELAP, LT, ac_atap, aset, atap_datar, balok, beam, besar, bidang, bidang2, deret_jendela, garis_kisi, gumpal, jala, jendela, kanopi,
                      kotak, lantai, limas, massa, mobil, palem, panel_surya, panjang, papan, parkir, pelana, pelat, pelataran, perdu, pintu, pintu_gulung,
                      pohon, poligon, prisma, rumah_tangga, rumput_petak, semak, serpih, silinder, sirip, susut, tandon, tiang, tulis)
from city_c_utilitas import cerobong, drum, pagar_kawat, pipa, silo

I = 'industri'


def roda(x, y, z, r=0.42, sisi=-1):
    """Roda datar pada sisi depan (-1) atau belakang (+1) kendaraan yang memanjang di sumbu X."""
    q = [(x + r * math.cos(math.pi * i / 5), y, z + r * math.sin(math.pi * i / 5)) for i in range(10)]
    serpih(bidang2([q if sisi < 0 else q[::-1]], GELAP))


def truk(x, y, m='cat_putih', kabin='plastik_biru', L=6.0, arah=1, z=LT + 0.04):
    """Truk boks memanjang di sumbu X; arah 1 = kabin di kanan."""
    s = arah
    a, b = sorted((x - s * L / 2, x + s * (L / 2 - 1.9)))
    kotak(a, b, y - 1.15, y + 1.15, z + 0.85, z + 3.3, m)
    a, b = sorted((x + s * (L / 2 - 1.75), x + s * L / 2))
    K = (a, b, y - 1.1, y + 1.1)
    kotak(*K, z + 0.5, z + 2.5, kabin)
    bidang(K, 'a' if s > 0 else 'i', 0.2, 2.0, z + 1.5, z + 2.3, 0.03, GELAP)
    bidang(K, 'd', 0.3, 1.4, z + 1.5, z + 2.3, 0.03, GELAP)
    for dx in (-L / 2 + 1.0, -L / 2 + 2.0, L / 2 - 0.9):
        roda(x + s * dx, y - 1.18, z + 0.45); roda(x + s * dx, y + 1.18, z + 0.45, sisi=1)


def karung(x, y, z, n, m='kertas', w=0.9, d=0.6, t=0.3, lapis=3):
    """Tumpukan karung: satu balok inti + kerutan garis."""
    kotak(x, x + n * w, y, y + d * 2, z, z + lapis * t, m, bawah=False)
    for k in range(1, lapis):
        serpih(bidang((x, x + n * w, y, y + d * 2), 'd', 0, n * w, z + k * t - 0.03, z + k * t + 0.03, 0.02, 'kayu_oak'))
    for i in range(1, n):
        serpih(bidang((x, x + n * w, y, y + d * 2), 'd', i * w - 0.03, i * w + 0.03, z, z + lapis * t, 0.02, 'kayu_oak'))


def gerigi(R, z, n, m='atap_spandek', tinggi=2.4, dinding='cat_putih', muka='d'):
    """Atap gigi gergaji berjajar sepanjang X; kaca tegak menghadap kiri."""
    x0, x1, y0, y1 = R
    w = (x1 - x0) / n
    for i in range(n):
        a, b = x0 + i * w, x0 + (i + 1) * w
        jala([(a, y0, z), (b, y0, z), (b, y1, z), (a, y1, z), (a, y0, z + tinggi), (a, y1, z + tinggi)], [[4, 1, 2, 5]], m)
        bidang2([[(a, y0, z), (b, y0, z), (a, y0, z + tinggi)], [(b, y1, z), (a, y1, z), (a, y1, z + tinggi)], [(a, y1, z), (a, y0, z), (a, y0, z + tinggi), (a, y1, z + tinggi)]], dinding)
        bidang2([[(a - 0.05, y1 - 0.5, z + 0.5), (a - 0.05, y0 + 0.5, z + 0.5), (a - 0.05, y0 + 0.5, z + tinggi - 0.3), (a - 0.05, y1 - 0.5, z + tinggi - 0.3)]], GELAP)
        bidang2([[(a - 0.12, y1 - 0.5, z + 0.5), (a - 0.12, y0 + 0.5, z + 0.5), (a - 0.12, y0 + 0.5, z + tinggi - 0.3), (a - 0.12, y1 - 0.5, z + tinggi - 0.3)]], 'kaca_bening')


def pita_kaca(R, s, u0, u1, z0, z1, n=0, m='cat_putih', latar=GELAP):
    bidang(R, s, u0, u1, z0, z1, 0.06, latar)
    bidang(R, s, u0, u1, z0, z1, 0.12, 'kaca_bening')
    for i in range(1, n):
        u = u0 + (u1 - u0) * i / n
        serpih(bidang(R, s, u - 0.07, u + 0.07, z0, z1, 0.18, m))


# ==================================================================== 1x1

@aset('penggilingan_padi', 'Penggilingan Padi', I, 1, 1, 480_000_000, ('kampung', 'tropis'), ['padi', 'desa', 'usaha'], el=26, az=30)
def penggilingan():
    pelataran(1, 1, 'tanah', 'batu_kali')
    R = (-6.8, 2.6, 0.2, 6.6)
    # dinding papan di atas umpak bata, atap genteng dengan jambul ventilasi
    massa(R, 0, 1.0, 'bata_merah'); massa(susut(R, 0.06), 1.0, 4.2, 'kayu_pinus', atas=False)
    for s in 'dai':
        L = panjang(R, s)
        for i in range(int(L / 0.7) + 1):
            if i % 2 == 0:
                serpih(bidang(R, s, min(L - 0.06, i * 0.7), min(L, i * 0.7 + 0.06), 1.0, 4.2, 0.0, 'kayu_jati'))
    top = pelana(R, 4.2, 30, 'genteng_tanah', 'x', 0.7, 'kayu_pinus', 'kayu_jati')
    J = (-4.4, 0.2, 2.5, 4.3)
    massa(J, top - 0.8, top + 0.5, 'kayu_jati'); pelana(J, top + 0.5, 30, 'genteng_tanah', 'x', 0.35, 'kayu_jati', None)
    bidang(R, 'd', 2.6, 5.4, 0.05, 3.2, 0.08, GELAP)
    for u in (1.9, 6.1):
        bidang(R, 'd', u - 0.7, u + 0.7, 0.1, 3.2, 0.12, 'kayu_mahoni')
    for x in (2.7, 7.1):
        tiang(x, -7.2, 0, 2.3, 0.18, 'kayu_jati')
    papan((2.6, 7.2, -7.3, -7.1), 'd', 2.3, 1.2, 4.6, 0.95, 'GILING PADI', 'plastik_hijau', 'cat_putih', 0.1, 0.6)
    # corong dan cerobong sekam
    pipa([(1.6, 3.4, 4.4), (1.6, 3.4, 7.4), (4.8, 3.4, 6.2)], 0.24, 'aluminium', 7)
    prisma(poligon(10, 1.9, 0, (5.2, 3.2)), 0, 0.04, 'bunga_kuning')
    n = 10
    v = [(5.2, 3.2, 2.0)] + [(5.2 + 1.8 * math.cos(2 * math.pi * i / n) * (1 + 0.08 * (i % 2)), 3.2 + 1.8 * math.sin(2 * math.pi * i / n), 0.06) for i in range(n)]
    jala(v, [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)], 'pasir', 80)
    # lantai jemur padi berpetak
    lantai((-7.0, 7.0, -6.8, -1.4), 'beton_halus', LT + 0.05)
    for i in range(3):
        a = -6.6 + i * 4.5
        lantai((a, a + 4.0, -6.4, -1.9), 'bunga_kuning' if i != 1 else 'pasir', LT + 0.09)
        for k in range(4):
            serpih(lantai((a + 0.4 + k * 0.96, a + 0.52 + k * 0.96, -6.2, -2.1), 'pasir' if i != 1 else 'bunga_kuning', LT + 0.12))
    beam((-0.4, -3.6, 0.35), (1.4, -4.8, 1.0), 0.09, 0.09, 'bambu'); serpih(kotak(-1.0, 0.0, -3.9, -3.7, 0.12, 0.4, 'kayu_jati'))
    # karung dan gerobak
    karung(-6.2, -0.9, 0.0, 3, lapis=3); karung(0.4, -0.9, 0.0, 2, lapis=2)
    kotak(4.6, 6.6, -0.6, 0.6, 0.6, 1.1, 'kayu_jati'); beam((4.6, 0, 0.8), (3.2, 0, 0.5), 0.08, 0.6, 'kayu_jati'); roda(5.6, -0.66, 0.5, 0.48); karung(4.8, -0.5, 1.1, 2, w=0.8, d=0.45, lapis=1)
    pohon(5.8, 5.9, 5.8, 1.5, 'daun_hijau', 3, 2, gumpalan=2)
    for i in range(3):
        serpih(gumpal(0.24, (-7.2, 1.0 + i * 1.9, 0.35), 'daun_muda', rinci=0, seed=i))


@aset('mebel_kayu', 'Bengkel Mebel Kayu', I, 1, 1, 690_000_000, ('kampung', 'industrial'), ['kayu', 'mebel', 'usaha'], el=28, az=-30)
def mebel():
    pelataran(1, 1, 'beton_ekspos')
    # los kerja terbuka berkuda-kuda; ruang pamer kecil di kiri
    P = (-7.0, -2.0, 0.6, 6.8)
    massa(P, 0, 3.6, 'cat_terakota')
    pita_kaca(P, 'd', 0.4, 3.4, 0.4, 2.7, 3, 'kayu_jati', 'kayu_oak'); pintu(P, 'd', 4.2, 0.05, 1.0, 2.3, 'kayu_jati', None)
    L = (-2.0, 7.0, 0.6, 6.8)
    massa((-2.0, 7.0, 6.6, 6.8), 0, 3.6, 'bata_merah')
    for x in (1.0, 4.0, 6.85):
        tiang(x, 0.8, 0, 3.7, 0.26, 'kayu_jati')
    pelana((-7.0, 7.0, 0.6, 6.8), 3.7, 25, 'genteng_tanah', 'x', 0.42, 'kayu_oak', 'kayu_jati')
    lantai((-1.9, 6.9, 0.7, 6.5), 'pasir', LT + 0.05)
    papan((-7.0, 7.0, 0.3, 1), 'd', 7.0, 3.0, 6.0, 0.95, 'MEBEL JATI', 'kayu_walnut', 'bunga_kuning', 0.14, 0.6)
    # meja gergaji, rak papan, lemari setengah jadi
    kotak(0.4, 2.6, 2.4, 3.8, 0.75, 0.95, 'aluminium'); kotak(0.7, 2.3, 2.6, 3.6, 0, 0.75, 'plastik_hijau', bawah=False, atas=False)
    serpih(bidang2([[(1.5 + 0.34 * math.cos(math.pi * i / 6), 3.1, 0.95 + 0.34 * math.sin(math.pi * i / 6)) for i in range(7)]], 'aluminium'))
    for k, m in enumerate(('kayu_pinus', 'kayu_oak', 'kayu_walnut')):
        kotak(3.4, 6.6, 5.0, 6.3, 0.2 + k * 0.62, 0.62 + k * 0.62, m, bawah=False)
    kotak(4.6, 6.0, 1.8, 2.5, 0.1, 2.1, 'kayu_oak', bawah=False); bidang((4.6, 6.0, 1.8, 2.5), 'd', 0.12, 1.28, 0.25, 1.95, 0.03, 'kayu_walnut')
    # kayu gelondong bertumpuk dan papan jemur
    for k, (y, z) in enumerate(((-2.2, 0.38), (-3.0, 0.38), (-3.8, 0.38), (-2.6, 1.06), (-3.4, 1.06), (-3.0, 1.74))):
        v = [(x, y + 0.38 * math.cos(math.pi * i / 4), z + 0.08 + 0.38 * math.sin(math.pi * i / 4)) for x in (2.4, 6.9) for i in range(8)]
        jala(v, [[i, 8 + i, 8 + (i + 1) % 8, (i + 1) % 8][::-1] for i in range(8)], 'kulit_pohon', 60)
        for x, sg in ((2.39, -1), (6.91, 1)):
            q = [(x, y + 0.36 * math.cos(math.pi * i / 4), z + 0.08 + 0.36 * math.sin(math.pi * i / 4)) for i in range(8)]
            bidang2([q[::sg]], 'kayu_pinus')
    for i in range(5):                                                       # papan disandarkan
        x = -6.6 + i * 0.62
        bidang2([[(x, -0.6, 0.1), (x + 0.42, -0.6, 0.1), (x + 0.42, 0.5, 2.9), (x, 0.5, 2.9)]], ('kayu_oak', 'kayu_pinus')[i % 2])
    # kursi dan meja jadi dipajang di depan
    for x in (-5.8, -3.8):
        kotak(x - 0.3, x + 0.3, -2.7, -2.1, 0.4, 0.5, 'kayu_jati'); serpih(kotak(x - 0.3, x + 0.3, -2.14, -2.06, 0.5, 1.1, 'kayu_jati'))
        for a in (-0.25, 0.25):
            for b in (-2.65, -2.15):
                serpih(kotak(x + a - 0.04, x + a + 0.04, b - 0.04, b + 0.04, 0.08, 0.4, 'kayu_jati'))
    kotak(-5.2, -4.4, -2.8, -2.0, 0.68, 0.76, 'kayu_jati'); serpih(kotak(-4.86, -4.74, -2.46, -2.34, 0.08, 0.68, 'kayu_jati'))
    truk(-3.6, -5.6, 'kayu_pinus', 'plastik_hijau', 5.4)
    rumput_petak((2.6, 7.4, -7.3, -5.2), tepi='beton_halus'); pohon(5.6, -6.2, 4.8, 1.2, 'daun_hijau', 6, 2, gumpalan=2); perdu(3.6, -6.3, 0.55, 'daun_muda', 2, 0.15, None, 2)


@aset('pabrik_tahu', 'Pabrik Tahu', I, 1, 1, 560_000_000, ('kampung', 'industrial'), ['makanan', 'usaha', 'desa'], el=26, az=30)
def pabrik_tahu():
    pelataran(1, 1, 'beton_ekspos')
    R = (-6.8, 3.4, -0.4, 6.6)
    massa(R, 0, 3.8, 'cat_putih')
    bidang(R, 'd', 0, 10.2, 0, 1.0, 0.03, 'ubin_mosaik_biru')
    # atap ganda: pelana lebar dengan lubang uap menerus
    top = pelana(R, 3.8, 24, 'genteng_beton', 'x', 0.55, 'cat_putih')
    J = (-5.8, 2.4, 2.1, 4.1)
    massa(J, top - 0.7, top + 0.6, GELAP)
    for i in range(9):
        bidang(J, 'd', i * 0.95, i * 0.95 + 0.4, top - 0.4, top + 0.6, 0.05, 'kayu_oak')
    pelana(J, top + 0.6, 22, 'genteng_beton', 'x', 0.3, 'kayu_oak', None)
    bidang(R, 'd', 3.6, 6.4, 0.05, 2.8, 0.07, GELAP)
    for u in (1.8, 8.2):
        jendela(R, 'd', u, 1.3, 2.0, 1.3, 'kayu_jati', kisi_n=3)
    for u in (2.2, 4.8):
        jendela(R, 'a', u, 1.3, 1.6, 1.2, None)
    for x in (-6.9, -3.7):
        tiang(x, -7.2, 0, 2.3, 0.18, 'kayu_jati')
    papan((-7.0, -3.6, -7.3, -7.1), 'd', 1.7, 1.2, 3.4, 1.0, 'TAHU', 'bunga_kuning', 'plastik_merah', 0.1, 0.66)
    # cerobong bata dan tungku
    tiang(5.0, 5.4, 0, 9.0, 1.1, 'bata_merah'); kotak(4.3, 5.7, 4.7, 6.1, 9.0, 9.35, 'beton_halus'); kotak(3.4, 6.6, 3.4, 6.4, 0, 1.3, 'bata_merah', bawah=False)
    for i in range(3):
        gumpal((0.55, 0.75, 0.95)[i], (5.1 + 0.3 * i, 5.4 + 0.2 * i, 10.0 + 1.0 * i), 'bunga_putih', (1, 1, 0.85), 1, seed=i)
    # rak tahu di teras: baki kayu bersusun
    for x in (-5.4, -3.2, 1.4):
        kotak(x - 0.9, x + 0.9, -2.0, -0.9, 0, 0.7, 'kayu_oak', bawah=False)
        for a in range(4):
            for b in range(2):
                serpih(kotak(x - 0.8 + a * 0.42, x - 0.5 + a * 0.42, -1.9 + b * 0.48, -1.6 + b * 0.48, 0.7, 0.92, 'kain_krem', bawah=False))
    # tong rendam, kayu bakar, sumur
    for i in range(4):
        silinder(4.6 + (i % 2) * 1.3, -0.4 + (i // 2) * 1.4, 0, 0.55, 0.95, 'plastik_biru', 10, 0.62); serpih(prisma(poligon(8, 0.52, 0, (4.6 + (i % 2) * 1.3, -0.4 + (i // 2) * 1.4)), 0.95, 0.97, 'kain_krem'))
    kotak(4.0, 7.0, -3.4, -2.4, 0, 1.0, 'kulit_pohon', bawah=False)
    for i in range(24):
        a, b = i % 8, i // 8
        bidang2([[(4.2 + a * 0.37 + 0.15 * math.cos(math.pi * k / 3), -3.42, 0.18 + b * 0.32 + 0.15 * math.sin(math.pi * k / 3)) for k in range(6)]], 'kayu_pinus')
    mobil(-4.0, -5.6, LT, 90, 'plastik_hijau', True); kotak(-3.6, -1.7, -6.4, -4.8, 1.05, 1.6, 'plastik_hijau')
    for i in range(3):
        serpih(kotak(-3.4 + i * 0.55, -3.0 + i * 0.55, -6.1, -5.1, 1.6, 1.85, 'kain_krem'))
    rumput_petak((2.2, 7.4, -7.4, -4.8), tepi='batu_kali'); pohon(5.8, -6.0, 4.8, 1.3, 'daun_hijau', 4, 2, gumpalan=2); perdu(3.2, -6.2, 0.55, 'daun_tua', 2, 0.15, None, 2)


# ==================================================================== 2x1

@aset('gudang', 'Gudang', I, 2, 1, 7_200_000_000, ('industrial',), ['logistik', 'gudang'], el=28, az=30)
def gudang():
    pelataran(2, 1, 'beton_ekspos')
    R = (-14.6, 10.0, -1.4, 7.0)
    x0, x1, y0, y1 = R
    massa(R, 0, 6.6, 'cat_biru_langit')
    for s in 'dai':                                                           # rusuk lembaran logam
        L = panjang(R, s)
        for i in range(1, int(L / 1.2)):
            serpih(bidang(R, s, i * 1.2 - 0.05, i * 1.2 + 0.05, 4.6 if s == 'd' else 1.2, 6.4, 0.04, 'cat_putih'))
    kotak(x0 - 0.06, x1 + 0.06, y0 - 0.06, y1 + 0.06, 0, 1.1, 'cat_arang', bawah=False, atas=False)
    # atap lengkung landai
    n = 8
    f = lambda t: (y0 - 0.5 + (y1 - y0 + 1.0) * t, 6.6 + 1.9 * math.sin(math.pi * t))
    v = [(x, *f(i / n)) for x in (x0 - 0.35, x1 + 0.35) for i in range(n + 1)]
    jala(v, [[i, n + 1 + i, n + 2 + i, i + 1] for i in range(n)], 'atap_spandek', 80)
    for x, sg in ((x0 + 0.02, -1), (x1 - 0.02, 1)):
        q = [(x, *f(i / n)) for i in range(n + 1)]
        bidang2([q[::-1] if sg > 0 else q], 'cat_putih')
    for i in range(5):
        c = x0 + 2.6 + i * 4.8
        silinder(c, 2.8, 8.3, 0.45, 0.5, 'aluminium', 8); silinder(c, 2.8, 8.8, 0.62, 0.4, 'aluminium', 8, 0.2)
    # empat dok bongkar muat
    kotak(x0 + 0.6, x1 - 0.8, -2.6, -1.4, 0, 1.0, 'beton_halus', bawah=False)
    for i in range(4):
        u = 3.3 + i * 5.6
        pintu_gulung(R, 'd', u, 1.0, 3.4, 3.0, 'aluminium', 'bunga_kuning', (0.0, 0.9, 0.0, 0.5)[i])
        balok(R, 'd', u - 2.1, u + 2.1, 4.35, 4.55, 0, 1.8, 'plastik_merah', punggung=False)
        for k in (-1.95, 1.95):
            serpih(balok(R, 'd', u + k - 0.12, u + k + 0.12, 0.15, 0.9, 1.2, 1.32, 'bunga_kuning'))
    papan(R, 'd', 12.3, 5.0, 9.6, 1.3, 'GUDANG 7', 'cat_arang', 'cat_putih', 0.15, 0.65)
    truk(-5.7, -5.6, 'cat_putih', 'plastik_merah', 7.0)
    # kantor kecil
    K = (10.0, 14.8, 0.2, 7.0)
    massa(K, 0, 6.8, 'cat_putih'); atap_datar(K, 6.8, 'cat_putih', 0.5)
    pita_kaca(K, 'd', 0.5, 4.3, 4.0, 5.6, 4); pita_kaca(K, 'd', 0.5, 2.6, 0.8, 2.6, 2); pintu(K, 'd', 3.6, 0.05, 1.1, 2.3, 'plastik_merah'); pita_kaca(K, 'a', 0.8, 6.0, 4.0, 5.6, 5); ac_atap(12.4, 4.6, 6.82, 2, 1.4, 1.1)
    # palet dan peti di halaman, forklift
    for i, (x, h, m) in enumerate(((3.4, 1.0, 'kayu_pinus'), (4.9, 1.6, 'kayu_oak'), (6.4, 0.9, 'kertas'))):
        kotak(x - 0.6, x + 0.6, -5.0, -3.8, 0.15, 0.15 + h, m, bawah=False)
        serpih(bidang((x - 0.6, x + 0.6, -5.0, -3.8), 'd', 0, 1.2, 0.15 + h / 2 - 0.04, 0.15 + h / 2 + 0.04, 0.02, 'cat_arang'))
    kotak(8.0, 9.4, -5.0, -4.0, 0.3, 1.2, 'bunga_kuning'); kotak(8.7, 9.3, -4.9, -4.1, 2.0, 2.1, 'baja_hitam')
    for x in (7.85, ):
        kotak(x - 0.08, x + 0.08, -4.95, -4.05, 0.1, 2.5, 'baja_hitam')
    serpih(kotak(6.9, 7.8, -4.8, -4.65, 0.2, 0.28, 'baja_hitam')); serpih(kotak(6.9, 7.8, -4.35, -4.2, 0.2, 0.28, 'baja_hitam')); roda(8.4, -5.04, 0.4, 0.32); roda(9.1, -5.04, 0.4, 0.32)
    serpih(tiang(9.25, -4.9, 1.2, 2.0, 0.07, 'baja_hitam')); serpih(tiang(8.75, -4.9, 1.2, 2.0, 0.07, 'baja_hitam'))
    parkir(10.4, 15.2, -7.4, -3.2, 2, 'aspal'); mobil(11.6, -5.2, LT + 0.05, 180, 'cat_arang')
    semak(-15.4, -10.2, -7.5, -6.8, h=0.7); pohon(-13.6, -5.4, 5.4, 1.5, 'daun_tua', 2, 1, gumpalan=2)


# ==================================================================== 2x2 dan 3x2

@aset('pabrik_tekstil', 'Pabrik Tekstil', I, 2, 2, 46_000_000_000, ('industrial', 'klasik'), ['tekstil', 'pabrik'], el=32, az=30)
def pabrik_tekstil():
    pelataran(2, 2, 'beton_ekspos')
    # aula tenun bata berjendela lengkung dengan atap gigi gergaji
    R = (-14.8, 8.8, -3.4, 13.0)
    massa(R, 0, 7.0, 'bata_merah'); pelat(R, 6.6, 0.4, 0.15, 'cat_krem')
    gerigi(R, 7.0, 5, 'genteng_beton', 2.6, 'bata_merah')
    for i in range(7):
        u = 1.8 + i * 3.32
        a = [(0.95 * math.cos(math.pi * k / 6), 4.6 + 0.95 * math.sin(math.pi * k / 6)) for k in range(7)]
        for off, m, sk in ((0.03, 'cat_krem', 1.18), (0.07, GELAP, 1.0), (0.12, 'kaca_bening', 1.0)):
            bidang2([[(R[0] + u + x * sk, R[2] - off, z if k not in (0, 1) else z - (0.12 if sk > 1 else 0)) for k, (x, z) in enumerate([(-0.95, 1.6), (0.95, 1.6)] + [(x, 4.6 + (z - 4.6) * sk) for x, z in a])]], m)
        for x in (-0.32, 0.32):
            serpih(bidang(R, 'd', u + x - 0.04, u + x + 0.04, 1.6, 5.4, 0.16, 'cat_krem'))
        sirip(R, 'd', u + 1.66, 0, 7.0, 0.5, 0.25, 'bata_merah', atas=False) if i < 6 else None
    for s in 'ab':
        L = panjang(R, s)
        pita_kaca(R, s, 1.2, L - 1.2, 2.4, 4.8, 8, 'cat_krem')
    # rumah ketel dan cerobong bata bersegi
    B = (9.4, 14.8, 4.0, 13.0)
    massa(B, 0, 5.6, 'bata_merah'); pelana(B, 5.6, 22, 'genteng_beton', 'y', 0.4, 'bata_merah')
    prisma(poligon(8, 1.25, 22.5, (12.2, 14.0 - 0.6)), 0, 20.0, 'bata_merah', poligon(8, 0.85, 22.5, (12.2, 13.4)), atas=False, lepas=False)
    prisma(poligon(8, 1.1, 22.5, (12.2, 13.4)), 19.4, 20.4, 'cat_krem', bawah=True, lepas=False)
    # gulungan kain warna-warni di dok dan kain dijemur di atas bak celup
    for i, m in enumerate(('plastik_merah', 'bunga_kuning', 'plastik_biru', 'plastik_hijau', 'kain_batik')):
        y = -5.0
        x = 9.9 + i * 1.02
        v = [(x + 0.42 * math.cos(math.pi * k / 4), yy, 0.52 + 0.42 * math.sin(math.pi * k / 4)) for yy in (-5.6, -3.8) for k in range(8)]
        jala(v, [[k, (k + 1) % 8, 8 + (k + 1) % 8, 8 + k] for k in range(8)] + [list(range(8))[::-1], list(range(8, 16))], m, 50)
    for x in (9.8, 14.6):
        for y in (-2.2, 2.6):
            tiang(x, y, 0, 4.4, 0.2, 'kayu_jati')
    for y in (-2.2, 2.6):
        kotak(9.6, 14.8, y - 0.08, y + 0.08, 4.3, 4.5, 'kayu_jati')
    for i, m in enumerate(('kain_batik', 'plastik_biru', 'bunga_kuning', 'kain_terakota', 'plastik_hijau')):
        x = 10.3 + i * 0.95
        for a, b, z0, z1 in ((-2.2, -0.6, 4.35, 3.5), (-0.6, 1.0, 3.5, 3.5), (1.0, 2.6, 3.5, 4.35)):
            q = [(x - 0.36, a, z0), (x + 0.36, a, z0), (x + 0.36, b, z1), (x - 0.36, b, z1)]
            bidang2([q, [(p[0], p[1], p[2] - 0.02) for p in q][::-1]], m)
    # muka: kantor bertiang, papan nama
    K = (-6.6, 1.0, -7.6, -3.4)
    massa(K, 0, 7.6, 'cat_krem'); atap_datar(K, 7.6, 'cat_krem', 0.7)
    for z in (1.2, 4.6):
        for u in (1.3, 3.8, 6.3):
            if z > 3 or u != 3.8:
                jendela(K, 'd', u, z, 1.4, 1.9, 'bata_merah')
    pintu(K, 'd', 3.8, 0.05, 1.7, 2.7, 'kayu_mahoni', 'bata_merah', 2); papan(K, 'd', 3.8, 7.0, 6.4, 1.2, 'TENUN NUSA', 'bata_merah', 'cat_krem', 0.16, 0.6)
    lantai((-15.2, 15.2, -11.6, -8.0), 'aspal'); truk(9.4, -9.8, 'cat_putih', 'plastik_biru', 7.0, -1); lantai((-4.2, -1.4, -15.3, -7.8), 'paving', LT + 0.05)
    for i, (a, b) in enumerate(((-15.2, -4.8), (-0.8, 15.2))):
        rumput_petak((a, b, -15.2, -12.2), tepi='bata_merah')
    for i, x in enumerate((-13.0, -7.6, 3.0, 8.0, 13.2)):
        pohon(x, -13.7, 5.8, 1.5, ('daun_hijau', 'daun_tua')[i % 2], i, 1, gumpalan=1)


@aset('pabrik_makanan', 'Pabrik Makanan', I, 2, 2, 58_000_000_000, ('industrial', 'minimalis'), ['makanan', 'pabrik'], el=30, az=-30)
def pabrik_makanan():
    pelataran(2, 2, 'beton_ekspos')
    R = (-14.8, 5.6, -4.6, 9.6)
    massa(R, 0, 8.6, 'cat_putih'); zr = atap_datar(R, 8.6, 'cat_putih', 0.8, topi='plastik_hijau')
    bidang(R, 'd', 0, 20.4, 5.6, 6.6, 0.05, 'plastik_hijau'); bidang(R, 'd', 0, 20.4, 5.2, 5.5, 0.05, 'bunga_kuning'); bidang(R, 'a', 0, 14.2, 5.6, 6.6, 0.05, 'plastik_hijau'); bidang(R, 'i', 0, 14.2, 5.6, 6.6, 0.05, 'plastik_hijau')
    pita_kaca(R, 'd', 11.4, 19.6, 1.2, 3.8, 6, 'plastik_hijau')
    for i in range(3):
        pintu_gulung(R, 'd', 2.3 + i * 3.3, 0.1, 2.6, 3.4, 'aluminium', 'plastik_hijau', (0, 0.85, 0)[i])
    papan(R, 'd', 7.2, 6.75, 9.6, 1.6, 'PANGAN LESTARI', 'plastik_hijau', 'cat_putih', 0.16, 0.5)
    for i in range(4):
        ac_atap(-12.0 + i * 4.4, 5.8, zr, 3.0, 2.2, 1.7)
    for i in range(3):
        silinder(-11.0 + i * 5.0, 0.4, zr, 0.5, 1.6, 'stainless', 8); silinder(-11.0 + i * 5.0, 0.4, zr + 1.6, 0.75, 0.5, 'stainless', 8, 0.2)
    # deret silo biji bersambung jembatan pipa
    for i in range(3):
        for j in range(2):
            if (i, j) != (2, 0):
                silo(8.0 + i * 3.1, 11.8 - j * 4.4, 0, 1.4, 11.0 - j * 2.0, 'aluminium', 12, kerucut=True)
    kotak(6.6, 15.0, 11.3, 12.3, 12.1, 12.9, 'plastik_hijau'); beam((6.8, 11.8, 12.2), (4.8, 8.0, 9.0), 0.9, 0.8, 'plastik_hijau')
    tiang(6.7, 12.4, 0, 12.2, 0.4, 'baja_hitam')
    # tangki susu putih dan pipa warna
    for i in range(2):
        x = 8.4 + i * 3.6
        v = [(x + 1.2 * math.cos(2 * math.pi * k / 12), yy, 1.9 + 1.2 * math.sin(2 * math.pi * k / 12)) for yy in (0.0, 4.6) for k in range(12)]
        jala(v, [[k, (k + 1) % 12, 12 + (k + 1) % 12, 12 + k] for k in range(12)] + [list(range(12))[::-1], list(range(12, 24))], 'cat_putih', 50)
        for y in (0.9, 3.7):
            kotak(x - 0.9, x + 0.9, y - 0.2, y + 0.2, 0, 1.0, 'beton_halus', bawah=False)
    pipa([(8.4, 0.6, 3.1), (8.4, 0.6, 4.4), (5.7, 0.6, 4.4)], 0.18, 'plastik_biru'); pipa([(12.0, 1.2, 3.1), (12.0, 1.2, 5.0), (5.7, 1.2, 5.0)], 0.18, 'bunga_kuning')
    # patung cabai dan jagung raksasa di taman depan: ikon pabrik
    silinder(11.6, -12.6, 0, 1.3, 0.6, 'batu_alam', 12)
    v, n = [], 10
    for r, z in ((0.25, 0.6), (0.75, 1.4), (0.85, 2.6), (0.62, 3.9), (0.12, 4.7)):
        v += [(11.6 + r * math.cos(2 * math.pi * i / n), -12.6 + r * math.sin(2 * math.pi * i / n), z) for i in range(n)]
    jala(v, [[a * n + i, a * n + (i + 1) % n, a * n + n + (i + 1) % n, a * n + n + i] for a in range(4) for i in range(n)] + [list(range(4 * n, 5 * n))], 'bunga_kuning', 60)
    for a in (0.4, 2.5, 4.6):
        d, e = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        o = Vector((11.6, -12.6, 0.6))
        q = [o + d * 0.35, o + d * 1.25 + e * 0.5 + Vector((0, 0, 1.3)), o + d * 1.5 + Vector((0, 0, 3.0)), o + d * 1.25 - e * 0.5 + Vector((0, 0, 1.3))]
        bidang2([q, q[::-1]], 'daun_hijau')
    # halaman
    lantai((-15.2, 15.2, -9.8, -5.2), 'aspal'); truk(-10.6, -7.6, 'cat_putih', 'plastik_hijau', 7.0); truk(1.6, -7.6, 'cat_putih', 'bunga_kuning', 6.0)
    J = (4.4, 7.4, -13.6, -10.8)
    massa(J, 0, 3.0, 'cat_putih'); pelat(J, 3.0, 0.2, 0.5, 'plastik_hijau'); jendela(J, 'd', 1.5, 1.0, 1.9, 1.3)
    parkir(-15.0, -4.6, -15.0, -10.6, 4); mobil(-13.7, -12.8, LT + 0.05, 180, 'cat_arang'); mobil(-5.9, -12.8, LT + 0.05, 180, 'plastik_merah')
    rumput_petak((8.6, 15.2, -15.2, -10.4), tepi='beton_halus')
    for i, (x, y) in enumerate(((-13.6, 12.8), (-8.4, 13.0), (-3.2, 12.8), (14.2, -14.2))):
        pohon(x, y, 5.8, 1.7 if y > 0 else 0.95, ('daun_hijau', 'daun_tua')[i % 2], i, 1, gumpalan=1)
    pagar_kawat([(3.6, -15.4), (-15.5, -15.4), (-15.5, 15.4), (15.5, 15.4), (15.5, -9.0)], 1.8, 5.0)


@aset('pabrik_elektronik', 'Pabrik Elektronik', I, 2, 2, 125_000_000_000, ('minimalis', 'industrial'), ['elektronik', 'pabrik', 'teknologi'], el=28, az=30)
def pabrik_elektronik():
    pelataran(2, 2, 'ubin_abu_60')
    # ruang bersih: kotak putih bersisip garis sirkuit
    R = (-14.8, 14.8, -1.0, 14.4)
    massa(R, 0, 9.4, 'cat_putih'); zr = atap_datar(R, 9.4, 'cat_putih', 0.9)
    jalur = (([(0.8, 1.6), (5.0, 1.6), (6.6, 3.2), (6.6, 6.6), (8.2, 8.2), (13.0, 8.2)], 'plastik_biru'), ([(28.8, 2.0), (24.0, 2.0), (22.4, 3.6), (22.4, 5.8), (20.4, 7.8), (15.0, 7.8)], 'plastik_hijau'),
             ([(0.8, 4.6), (3.6, 4.6), (4.8, 5.8), (4.8, 8.4)], 'plastik_hijau'), ([(28.8, 5.4), (26.0, 5.4), (24.8, 6.6), (24.8, 8.6)], 'plastik_biru'))
    for titik, m in jalur:
        for (a, b), (c, e) in zip(titik, titik[1:]):
            d = Vector((c - a, e - b)).normalized() * 0.14
            n = Vector((-d.y, d.x))
            p = [(a - d.x - n.x, b - d.y - n.y), (c + d.x - n.x, e + d.y - n.y), (c + d.x + n.x, e + d.y + n.y), (a - d.x + n.x, b - d.y + n.y)]
            bidang2([[(R[0] + u, R[2] - 0.05, z) for u, z in p]], m)
        for u, z in (titik[0], titik[-1]):
            serpih(bidang2([[(R[0] + u + 0.42 * math.cos(math.pi * i / 4), R[2] - 0.08, z + 0.42 * math.sin(math.pi * i / 4)) for i in range(8)]], 'cat_arang'))
    for s in 'ai':
        for k in range(3):
            pita_kaca(R, s, 1.4 + k * 4.6, 4.8 + k * 4.6, 5.6, 7.8, 3)
    # blok riset kaca menonjol, bertudung cip raksasa
    K = (-5.4, 5.4, -6.4, -1.0)
    massa(K, 0, 11.6, 'kain_biru', atas=False)
    for s in 'dai':
        for i in range(3):
            bidang(K, s, 0, panjang(K, s), 0.3 + i * 3.8, 3.7 + i * 3.8, 0.12, 'kaca_bening')
    for i in range(1, 3):
        pelat(K, i * 3.8 - 0.1, 0.4, 0.22, 'cat_putih')
    kotak(-6.4, 6.4, -7.4, 0.4, 11.6, 13.0, 'cat_arang'); kotak(-2.6, 2.6, -5.8, -1.2, 13.0, 13.4, 'aluminium', bawah=False)
    C = (-6.4, 6.4, -7.4, 0.4)
    for s in 'dai':
        L = panjang(C, s)
        n = 9 if s == 'd' else 5
        for i in range(n):
            u = L * (i + 0.5) / n
            balok(C, s, u - 0.28, u + 0.28, 12.1, 12.5, 0, 0.55, 'kuningan', punggung=False)
    papan((-6.4, 6.4, -6.62, 0), 'd', 6.4, 9.6, 6.4, 1.5, 'SIRKUIT', 'cat_arang', 'bunga_kuning', 0.14, 0.62)
    pintu(K, 'd', 5.4, 0.05, 2.4, 2.7, 'aluminium', 'cat_putih', 2); kanopi(K, 'd', 2.6, 8.2, 3.2, 2.0, 0.25, 'cat_putih')
    # instalasi atap: kipas saring berderet, pipa, surya
    for i in range(6):
        ac_atap(-12.2 + i * 4.9, 11.6, zr, 3.6, 2.8, 1.9)
    for m, y in (('plastik_biru', 8.6), ('bunga_kuning', 8.0)):
        kotak(-14.0, 14.0, y - 0.18, y + 0.18, zr + 0.5, zr + 0.86, m, bawah=False)
    panel_surya(-10.0, 3.6, zr, 6, 2, 1.3, 2.0); panel_surya(10.0, 3.6, zr, 6, 2, 1.3, 2.0)
    # tangki nitrogen, taman, parkir
    for x in (-13.4, -10.8):
        silo(x, -3.0, 0, 0.95, 5.4, 'cat_putih', 12)
    parkir(6.4, 15.2, -15.0, -10.6, 4); mobil(7.6, -12.8, LT + 0.05, 180, 'cat_putih'); mobil(11.9, -12.8, LT + 0.05, 180, 'plastik_biru')
    lantai((-15.2, 15.2, -10.4, -7.6), 'aspal'); truk(10.6, -9.0, 'cat_putih', 'cat_arang', 6.4)
    for a, b in ((-15.2, -2.4), (2.4, 5.8)):
        rumput_petak((a, b, -15.2, -11.0), tepi='beton_halus')
    for i, x in enumerate((-13.0, -8.6, -4.4, 4.1)):
        pohon(x, -13.1, 5.8, 1.7 if i < 3 else 1.3, ('daun_hijau', 'daun_tua')[i % 2], i, 1, gumpalan=1)


@aset('pabrik_otomotif', 'Pabrik Otomotif', I, 3, 2, 310_000_000_000, ('industrial', 'minimalis'), ['otomotif', 'pabrik', 'mobil'], el=30, az=30)
def pabrik_otomotif():
    pelataran(3, 2, 'beton_ekspos')
    # aula rakit panjang: atap bergelombang empat lengkung
    R = (-23.0, 12.0, -1.0, 14.4)
    massa(R, 0, 9.0, 'cat_abu')
    n, m4 = 6, 5
    w = (R[1] - R[0]) / m4
    for k in range(m4):
        a = R[0] + k * w
        q = [(a + w * i / n, 9.0 + 2.2 * math.sin(math.pi * i / n)) for i in range(n + 1)]
        v = [(x, y, z) for y in (R[2] - 0.8, R[3] + 0.3) for x, z in q]
        jala(v, [[i, i + 1, n + 2 + i, n + 1 + i] for i in range(n)], 'atap_spandek', 80)
        bidang2([[(x, R[2] - 0.05, z) for x, z in reversed(q)]], 'kain_biru'); bidang2([[(x, R[2] - 0.12, z) for x, z in reversed(q)]], 'kaca_bening'); bidang2([[(x, R[3] + 0.05, z) for x, z in q]], 'cat_putih')
        tiang(a + 0.3, R[2] - 0.5, 0, 9.1, 0.5, 'plastik_merah')
    tiang(R[1] - 0.3, R[2] - 0.5, 0, 9.1, 0.5, 'plastik_merah')
    kotak(R[0], R[1], R[2] - 0.8, R[2] - 0.2, 8.5, 9.1, 'plastik_merah')
    # dinding depan kaca memperlihatkan lini perakitan
    bidang(R, 'd', 7.6, 34.4, 0.4, 6.8, 0.05, 'cat_arang')
    lini = ('plastik_merah', 'cat_putih', 'plastik_biru', 'bunga_kuning', 'cat_putih')
    for i, m in enumerate(lini):                                             # siluet badan mobil di balik kaca
        u = 9.4 + i * 5.1
        q = [(u, 1.5), (u + 3.4, 1.5), (u + 3.4, 2.2), (u + 2.7, 2.35), (u + 2.1, 2.95), (u + 1.0, 2.95), (u + 0.5, 2.35), (u, 2.2)]
        bidang2([[(R[0] + x, R[2] - 0.1, z) for x, z in q]], m)
        serpih(bidang(R, 'd', u - 0.9, u - 0.6, 1.0, 5.4, 0.1, 'bunga_kuning')); serpih(bidang(R, 'd', u - 0.8, u + 0.8, 5.1, 5.4, 0.1, 'bunga_kuning'))
    bidang(R, 'd', 7.6, 34.4, 0.7, 1.0, 0.1, 'aluminium')
    for i in range(10):
        serpih(bidang(R, 'd', 7.6 + i * 2.98 - 0.07, 7.6 + i * 2.98 + 0.07, 0.4, 6.8, 0.2, 'cat_putih')) if i % 2 else bidang(R, 'd', 7.6 + i * 2.98 - 0.09, 7.6 + i * 2.98 + 0.09, 0.4, 6.8, 0.2, 'cat_putih')
    pintu_gulung(R, 'd', 3.6, 0.1, 5.0, 5.4, 'aluminium', 'plastik_merah', 0.4)
    for s in 'ib':
        L = panjang(R, s)
        pita_kaca(R, s, 1.5, L - 1.5, 6.2, 7.8, 12)
    # gedung pers dan bengkel cat dengan cerobong pendek
    B = (12.0, 23.0, 3.0, 14.4)
    massa(B, 0, 13.0, 'cat_arang'); zb = atap_datar(B, 13.0, 'cat_arang', 0.8)
    for i in range(3):
        silinder(14.2 + i * 3.2, 11.6, zb, 0.65, 4.2, 'stainless', 10); silinder(14.2 + i * 3.2, 11.6, zb + 4.2, 0.85, 0.4, 'plastik_merah', 10)
        ac_atap(14.2 + i * 3.2, 6.4, zb, 2.6, 2.2, 1.7)
    for i in range(4):
        bidang(B, 'a', 1.0 + i * 2.7, 2.6 + i * 2.7, 1.0, 12.0, 0.06, 'aluminium'); bidang(B, 'd', 0.8 + i * 2.7, 2.2 + i * 2.7, 8.0, 12.2, 0.06, 'aluminium')
    # kantor dan menara merek berbentuk roda gigi
    K = (12.6, 23.0, -4.6, 3.0)
    massa(K, 0, 7.6, 'cat_putih')
    for z in (0.8, 4.4):
        for s in 'da':
            pita_kaca(K, s, 0.6, panjang(K, s) - 0.6, z, z + 2.0, 6)
    atap_datar(K, 7.6, 'cat_putih', 0.6, topi='plastik_merah'); papan(K, 'd', 5.2, 6.5, 8.6, 1.5, 'OTOMOTIF', 'plastik_merah', 'cat_putih', 0.18, 0.62)
    g = []
    for i in range(24):
        r = 1.9 if (i // 2) % 2 else 1.5
        g.append((20.6 + r * math.cos(2 * math.pi * i / 24), 9.6 + r * math.sin(2 * math.pi * i / 24)))
    jala([(x, y, z + 0.4) for y in (-4.4, -4.0) for x, z in g], [list(range(24)), list(range(24, 48))[::-1]] + [[i, 24 + i, 24 + (i + 1) % 24, (i + 1) % 24] for i in range(24)], 'plastik_merah', 30)
    bidang2([[(20.6 + 0.7 * math.cos(math.pi * i / 6), -4.46, 10.0 + 0.7 * math.sin(math.pi * i / 6)) for i in range(12)]], 'cat_putih')
    # lintasan uji oval dan mobil jadi berbaris
    lantai((-23.4, 23.4, -14.8, -5.2), 'aspal')
    warna = ('cat_putih', 'plastik_merah', 'cat_arang', 'plastik_biru', 'cat_putih', 'bunga_kuning')
    for i in range(6):
        mobil(-20.8 + i * 3.0, -8.2, LT + 0.05, 180, warna[i])
    for i in range(17):
        serpih(lantai((-22.4 + i * 1.5 - 0.06, -22.4 + i * 1.5 + 0.06, -10.6, -5.8), 'cat_putih', LT + 0.06), 0.98) if i % 2 == 0 else None
    kotak(1.0, 10.2, -10.0, -7.4, 1.0, 1.3, 'plastik_biru'); kotak(1.0, 9.0, -10.0, -7.4, 2.9, 3.1, 'plastik_biru'); kotak(10.4, 12.2, -9.9, -7.5, 0.5, 3.0, 'plastik_merah')    # truk gendong mobil
    bidang((10.4, 12.2, -9.9, -7.5), 'a', 0.3, 2.1, 1.6, 2.7, 0.04, GELAP); bidang((10.4, 12.2, -9.9, -7.5), 'd', 0.4, 1.4, 1.6, 2.7, 0.04, GELAP)
    for x in (2.6, 4.0, 8.0, 11.2):
        roda(x, -10.04, 0.55, 0.45)
    for x in (1.2, 5.0, 8.8):
        for y in (-9.95, -7.45):
            serpih(tiang(x, y, 1.3, 2.9, 0.14, 'plastik_biru'))
    for x, z, m in ((3.4, 1.0, 'cat_putih'), (6.6, 2.75, 'plastik_merah')):
        mobil(x, -8.7, z + 0.25, 90, m)
    for a, b in ((-23.4, -4.0), (4.0, 23.4)):
        rumput_petak((a, b, -15.5, -13.4), tepi='beton_halus')
    for i, x in enumerate((-20.0, -12.0, 9.0, 16.0, 21.6)):
        pohon(x, -14.45, 6.0, 0.95, ('daun_hijau', 'daun_tua')[i % 2], i, 1, gumpalan=1)


@aset('pabrik_robotik', 'Pabrik Robotik', I, 2, 2, 420_000_000_000, ('minimalis',), ['robotik', 'pabrik', 'teknologi'], el=28, az=30)
def pabrik_robotik():
    pelataran(2, 2, 'ubin_putih_60')
    # badan segi delapan memanjang bertumpuk pita cahaya
    P = [(-10.8, -3.0), (10.8, -3.0), (14.6, 0.8), (14.6, 10.8), (10.8, 14.6), (-10.8, 14.6), (-14.6, 10.8), (-14.6, 0.8)]
    prisma(P, 0, 8.6, 'cat_putih', atas=False)
    Q = besar(P, 0.06)
    prisma(Q, 1.0, 3.8, 'kain_biru', atas=False); prisma(besar(P, 0.14), 1.0, 3.8, 'kaca_bening', atas=False)
    prisma(besar(P, 0.5), 4.2, 5.4, 'cat_putih', bawah=True); prisma(besar(P, 0.54), 4.7, 4.95, 'lampu_putih', atas=False)
    prisma(besar(P, 0.1), 6.0, 7.4, 'cat_arang', atas=False)
    prisma(besar(P, 0.35), 8.2, 9.2, 'cat_putih', bawah=True)
    T = besar(P, -1.2)
    prisma(T, 9.2, 9.25, 'rumput')
    # kubah laboratorium geodesik
    c, r, n = (0.0, 6.0), 6.0, 12
    prof = [(1.0, 0.0), (0.9, 0.42), (0.62, 0.78), (0.0, 1.0)]
    for k, m in ((0.985, 'kain_biru'), (1.0, 'kaca_bening')):
        v = [(c[0] + r * k * q * math.cos(2 * math.pi * (i + 0.5 * a) / n), c[1] + r * k * q * math.sin(2 * math.pi * (i + 0.5 * a) / n), 9.2 + r * 0.72 * k * h) for a, (q, h) in enumerate(prof[:3]) for i in range(n)] + [(c[0], c[1], 9.2 + r * 0.72 * k)]
        f = []
        for a in range(2):
            for i in range(n):
                p, q, s, t = a * n + i, a * n + (i + 1) % n, a * n + n + i, a * n + n + (i - 1) % n
                f += [[p, q, s], [p, s, t]]
        f += [[2 * n + i, 2 * n + (i + 1) % n, 3 * n] for i in range(n)]
        jala(v, f, m, 5)
        if k == 1.0:
            for a, b in {tuple(sorted((x, y))) for g in f for x, y in zip(g, g[1:] + g[:1])}:
                A, B = Vector(v[a]), Vector(v[b])
                o = ((A + B) / 2 - Vector((*c, 9.2))).normalized()
                e = (B - A).cross(o).normalized() * 0.09
                serpih(bidang2([[A + o * 0.06 + e, A + o * 0.06 - e, B + o * 0.06 - e, B + o * 0.06 + e][::-1]], 'cat_putih'))
    prisma(poligon(12, 6.3, 0, c), 9.2, 9.8, 'cat_putih', atas=False)
    # lengan robot raksasa sebagai ikon di depan
    b = Vector((-9.6, -9.6, 0))
    silinder(b.x, b.y, 0, 1.9, 0.6, 'cat_arang', 12); silinder(b.x, b.y, 0.6, 1.2, 1.4, 'bunga_kuning', 12, 0.95)
    p = [b + Vector(q) for q in ((0, 0, 2.2), (-1.4, 0, 6.2), (3.2, 0, 8.6), (5.2, 0, 6.4))]
    for (u, v), w in zip(zip(p, p[1:]), (1.0, 0.8, 0.5)):
        beam(u, v, w, w * 1.15, 'bunga_kuning')
    for q, rr in ((p[0], 0.85), (p[1], 0.75), (p[2], 0.6)):
        v = [(q.x + rr * math.cos(2 * math.pi * i / 10), y, q.z + rr * math.sin(2 * math.pi * i / 10)) for y in (q.y - 0.75, q.y + 0.75) for i in range(10)]
        jala(v, [[i, (i + 1) % 10, 10 + (i + 1) % 10, 10 + i][::-1] for i in range(10)] + [list(range(10)), list(range(10, 20))[::-1]], 'cat_arang', 40)
    for dx in (-0.45, 0.45):
        beam(p[3] + Vector((dx * 0.5, 0, 0)), p[3] + Vector((dx * 1.5, 0, -1.3)), 0.24, 0.4, 'aluminium')
    # pintu utama, papan, drone, robot pengantar
    E = (-3.0, 3.0, -5.0, -3.0)
    massa(E, 0, 5.8, 'cat_arang'); bidang(E, 'd', 0.8, 5.2, 0.1, 3.6, 0.05, 'kain_biru'); bidang(E, 'd', 0.8, 5.2, 0.1, 3.6, 0.12, 'kaca_bening'); bidang(E, 'd', 0.6, 5.4, 3.7, 3.9, 0.08, 'lampu_putih')
    papan(E, 'd', 3.0, 4.2, 5.4, 1.3, 'ROBOTIKA', 'cat_arang', 'cat_putih', 0.12, 0.6)
    prisma(poligon(8, 1.9, 22.5, (9.8, 1.6)), 9.26, 9.6, 'cat_putih'); prisma(poligon(8, 1.5, 22.5, (9.8, 1.6)), 9.6, 9.62, 'plastik_biru')
    kotak(9.4, 10.2, 1.2, 2.0, 9.9, 10.2, 'cat_arang')
    for sx in (-1, 1):
        for sy in (-1, 1):
            beam((9.8, 1.6, 10.1), (9.8 + sx, 1.6 + sy, 10.2), 0.1, 0.1, 'cat_arang'); serpih(prisma(poligon(8, 0.5, 0, (9.8 + sx, 1.6 + sy)), 10.25, 10.28, 'aluminium'))
    for i, x in enumerate((3.6, 6.4, 9.2)):
        kotak(x - 0.55, x + 0.55, -7.2, -6.4, 0.25, 1.15, 'cat_putih'); serpih(bidang((x - 0.55, x + 0.55, -7.2, -6.4), 'd', 0.2, 0.9, 0.75, 0.95, 0.03, 'plastik_biru'))
        roda(x - 0.35, -7.24, 0.27, 0.2); roda(x + 0.35, -7.24, 0.27, 0.2); serpih(tiang(x + 0.4, -6.6, 1.15, 1.8, 0.06, 'baja_hitam'))
    lantai((2.0, 11.0, -7.9, -5.8), 'cat_abu', LT + 0.05); serpih(lantai((2.0, 11.0, -6.86, -6.74), 'plastik_biru', LT + 0.08))
    # taman segi enam
    for i, (x, y) in enumerate(((13.0, -4.6), (4.6, -11.6), (9.0, -13.4), (13.2, -10.8), (0.4, -13.4))):
        h = poligon(6, 1.75, 30, (x, y))
        prisma(h, 0, 0.5, 'cat_abu', atas=False); prisma(besar(h, -0.15), 0.3, 0.5, 'rumput')
        pohon(x, y, 5.4, 1.3, ('daun_hijau', 'daun_tua')[i % 2], i, 1, 0.4, 1)
    parkir(-15.0, -11.8, -15.2, -11.0, 1); mobil(-13.4, -13.2, LT + 0.05, 180, 'cat_putih')
    semak(-6.6, -1.8, -15.2, -14.4, h=0.6)
