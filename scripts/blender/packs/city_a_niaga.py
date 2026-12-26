"""Kota bagian A: niaga. Toko 1x1, pasar, pusat belanja, hotel, dan hiburan. Depan = -Y."""
import math
import random
from mathutils import Vector
from city_kit import (serpih, GELAP, LT, ac_atap, ac_dinding, aset, atap_datar, balkon, balok, beam, bidang, bidang2, deret_jendela, etalase, garis_kisi, gumpal,
                      jala, jangkar, jendela, kanopi, kisi, kotak, lampu_taman, lantai, limas, massa, meja_payung, mobil, palem, panjang, papan, parkir,
                      pelana, pelat, pelataran, perdu, persegi, pintu, pintu_gulung, pohon, poligon, prisma, rumah_tangga, rumput_petak, semak, silinder,
                      sirip, susut, tandon, tenda, tiang, tirai_kaca, tulis, undakan)

N = 'niaga'


# ==================================================================== toko 1x1

@aset('ruko_2lt', 'Ruko Dua Lantai', N, 1, 1, 2_000_000_000, ('kampung', 'tropis'), ['ruko', 'toko'], el=26, az=26)
def ruko2():
    pelataran(1, 1, 'paving')
    R = (-7.4, 7.4, -1.8, 6.6)
    unit = (('cat_kuning', 'SINAR', 'plastik_merah', 0.45), ('cat_biru_langit', 'MEKAR', 'plastik_biru', 0.0), ('cat_krem', 'JAYA', 'plastik_hijau', 0.7))
    for i, (cat, nama, warna, buka) in enumerate(unit):
        x0 = -7.4 + i * 4.93
        U = (x0, x0 + 4.93, -1.8, 6.6)
        massa(U, 0, 7.0, cat)
        pintu_gulung(U, 'd', 2.46, 0.1, 3.7, 2.4, 'aluminium', 'cat_putih', buka)
        papan(U, 'd', 2.46, 3.05, 4.3, 0.75, nama, warna, 'cat_putih', 0.3, 0.6)
        jendela(U, 'd', 1.35, 4.7, 1.3, 1.5, 'kayu_putih', topi=None)
        jendela(U, 'd', 3.55, 4.7, 1.3, 1.5, 'kayu_putih', topi=None)
        sirip(U, 'd', 0.0 if i else 0.13, 0, 6.4, 0.24, 0.3, 'cat_putih', atas=False)
        jendela(U, 'b', 2.4, 4.4, 1.6, 1.2, None)
        ac_dinding(U, 'd', 2.45, 5.2)
    pelana(R, 7.0, 27, 'genteng_tanah', 'x', 0.34, 'cat_putih')
    tenda(R, 'd', 5.2, 9.6, 3.0, 1.7, 0.5, ('plastik_biru', 'kain_putih'), 0.63, 0.25)
    # barang di depan toko
    for x, m in ((-6.6, 'plastik_biru'), (-5.9, 'plastik_hijau'), (4.0, 'kayu_pinus'), (4.8, 'kayu_pinus')):
        kotak(x - 0.3, x + 0.3, -2.8, -2.2, 0, 0.62, m, bawah=False)
        gumpal(0.26, (x, -2.5, 0.66), 'bunga_kuning' if m == 'kayu_pinus' else 'daun_muda', (1, 1, 0.6), 0)
    jangkar((-7, 7, -1.5, 6), 0.5, 6.5, 'bunga_kuning', 'daun_muda')
    lantai((-7.3, 7.3, -7.4, -3.2), 'aspal')
    for i in range(6):
        x = -7.2 + i * 2.88
        lantai((x - 0.06, x + 0.06, -7.2, -3.4), 'cat_putih', LT + 0.06)
    mobil(-5.7, -5.4, LT + 0.04, 180, 'cat_terakota')
    pohon(6.6, -4.9, 5.0, 1.0, 'daun_hijau', 3, 2, gumpalan=2)


@aset('ruko_3lt', 'Ruko Tiga Lantai', N, 1, 1, 3_400_000_000, ('minimalis', 'industrial'), ['ruko', 'toko'], el=22, az=-28)
def ruko3():
    pelataran(1, 1, 'ubin_abu_60')
    A, B = (-7.4, 0.0, -1.6, 7.0), (0.0, 7.4, -2.2, 7.0)
    # unit kiri: kotak putih dengan bingkai kayu; unit kanan: bata dengan sirip baja
    massa(A, 0, 10.8, 'cat_putih'); massa(B, 0, 11.8, 'bata_merah')
    etalase(A, 'd', 0.5, 6.9, 0.1, 3.0, 4, 'baja_hitam', 1, 'kain_terakota')
    etalase(B, 'd', 0.5, 6.9, 0.1, 3.0, 4, 'baja_hitam', 2, 'kain_biru')
    for z in (4.6, 8.0):
        bidang(A, 'd', 0.9, 6.5, z, z + 2.0, 0.05, GELAP); bidang(A, 'd', 0.9, 6.5, z, z + 2.0, 0.1, 'kaca_bening')
        for u in (0.7, 6.7):
            sirip(A, 'd', u, z - 0.2, z + 2.1, 0.28, 0.8, 'kayu_oak', atas=False)
        balok(A, 'd', 0.55, 6.85, z + 2.05, z + 2.3, 0, 0.8, 'kayu_oak', punggung=False)
        kotak(-6.6, -0.8, -2.2, -1.8, z - 0.1, z + 0.35, 'daun_hijau', bawah=False)
    bidang(B, 'd', 0.8, 6.6, 4.2, 10.4, 0.05, GELAP); bidang(B, 'd', 0.8, 6.6, 4.2, 10.4, 0.1, 'kaca_bening')
    bidang(B, 'd', 0.8, 6.6, 7.0, 7.5, 0.16, 'baja_hitam')
    for i in range(8):
        sirip(B, 'd', 0.8 + i * 0.83, 4.0, 10.6, 0.12, 0.55, 'baja_hitam', atas=False)
    papan(A, 'd', 3.7, 3.15, 6.8, 0.8, 'BUSANA', 'cat_arang', 'cat_putih', 0.3, 0.6)
    papan(B, 'd', 3.7, 3.15, 6.8, 0.8, 'OPTIK', 'baja_hitam', 'bunga_kuning', 0.5, 0.6)
    za, zb = atap_datar(A, 10.8, 'cat_putih', 0.8), atap_datar(B, 11.8, 'bata_merah', 0.7)
    tandon(-5.6, 5.0, za, 0.75, 1.9, 'plastik_biru', 0)
    ac_atap(3.0, 3.0, zb, 1.8, 1.2, 1.1, 1)
    perdu(6.7, -3.9, 0.45, 'daun_muda', 2, 0.1, None, 2); perdu(5.3, -6.7, 0.5, 'daun_hijau', 3, 0.1, None, 2)
    for s, R in (('i', A), ('a', B)):
        for i in range(2):
            jendela(R, s, 3.0 + 2.6 * (i % 2), 1.4 + i * 3.4, 1.2, 1.2, None)
            ac_dinding(R, s, 5.0 - 2.6 * (i % 2), 1.5 + i * 3.4)
    deret_jendela(A, 'b', 1, 0, 3, 3.5, 3.4, 1.2, 1.2, None); deret_jendela(B, 'b', 1, 0, 3, 3.7, 3.4, 1.2, 1.2, None)
    parkir(-7.3, 4.3, -7.4, -3.2, 4)
    mobil(-5.8, -5.3, LT + 0.04, 180, 'cat_putih')
    rumput_petak((4.7, 7.4, -7.3, -3.4), tepi='beton_halus')
    palem(6.0, -5.4, 6.2, 1.7, 3, daun=8)


@aset('minimarket', 'Minimarket', N, 1, 1, 1_800_000_000, ('minimalis',), ['toko', 'belanja'], el=26, az=28)
def minimarket():
    pelataran(1, 1, 'paving')
    R = (-6.6, 6.6, -0.6, 7.0)
    massa(R, 0, 4.1, 'cat_putih')
    etalase(R, 'd', 0.4, 12.8, 0.1, 2.9, 7, 'aluminium', 3, 'kain_krem')
    atap_datar(R, 4.1, 'cat_putih', 0.5)
    # lisplang tiga pita warna mengelilingi sudut
    for z, h, m, k in ((3.1, 0.35, 'bunga_kuning', 0.62), (3.45, 1.0, 'plastik_hijau', 0.7), (4.45, 0.35, 'bunga_kuning', 0.62)):
        balok(R, 'd', -0.3, 13.5, z, z + h, 0, k, m); balok(R, 'a', 0, 5.0, z, z + h, 0, k * 0.5, m, punggung=False)
        balok(R, 'i', 2.6, 7.6, z, z + h, 0, k * 0.5, m, punggung=False)
    tulis('WARGA MART', 0.62, (0, -1.36, 3.95), 'cat_putih')
    kotak(-6.9, 6.9, -2.6, -0.6, 2.9, 3.05, 'cat_putih')
    lantai((-6.6, 6.6, -2.4, -0.6), 'ubin_putih_60', LT + 0.05)
    # etalase luar: galon, lemari es krim, bangku
    kotak(-6.2, -4.8, -1.5, -0.8, 0, 1.0, 'plastik_merah', bawah=False)
    bidang2([[(-6.1, -1.45, 1.02), (-4.9, -1.45, 1.02), (-4.9, -0.85, 1.02), (-6.1, -0.85, 1.02)]], 'cat_putih')
    for i in range(5):
        for k in range(2):
            silinder(3.3 + i * 0.36, -1.2, LT + k * 0.33, 0.155, 0.31, 'plastik_biru', 8)
    for x in (1.4, 2.4):
        kotak(x - 0.25, x + 0.25, -2.3, -1.8, 0.05, 0.5, 'plastik_hijau')
    jangkar(R, 0.2, 3.8, 'plastik_biru', 'plastik_hijau')
    deret_jendela(R, 'b', 3, 0, 1, 3, 1.2, 0.6, 2.4, None)
    pintu(R, 'b', 1.4, 0, 1.0, 2.2, 'baja_hitam')
    ac_atap(-2.5, 4.5, 4.12, 2.2, 1.5, 1.2); ac_atap(1.5, 4.5, 4.12, 2.2, 1.5, 1.2)
    parkir(-7.3, 4.4, -7.4, -3.2, 4)
    mobil(-2.9, -5.2, LT + 0.04, 180, 'cat_arang')
    # papan tiang
    kotak(5.6, 5.9, -6.9, -6.6, 0, 6.0, 'aluminium', bawah=False)
    kotak(4.7, 6.8, -7.0, -6.5, 4.4, 6.6, 'plastik_hijau')
    kotak(4.7, 6.8, -7.03, -6.47, 4.9, 5.2, 'bunga_kuning')
    tulis('24', 0.9, (5.75, -7.06, 5.85), 'cat_putih')
    semak(5.0, 7.3, -5.6, -3.4, h=0.6)
    perdu(6.1, -4.5, 0.8, 'daun_muda', 2, 0.6, None, 2)


def atap_gonjong(x0, x1, y0, y1, z, naik, ujung, m='atap_sirap', ruas=8, t=0.22, dinding='kayu_jati'):
    """Atap pelana berpunggung lengkung: bubungan turun di tengah dan melancip naik di kedua ujung (sepanjang X)."""
    cx, hw, cy, hd = (x0 + x1) / 2, (x1 - x0) / 2, (y0 + y1) / 2, (y1 - y0) / 2
    v, f = [], []
    for i in range(ruas + 1):
        s = -1 + 2 * i / ruas
        k = abs(s)
        x = cx + hw * s
        r = z + naik + ujung * k ** 2.6
        e = z + ujung * 0.22 * k ** 2
        w = hd * (1 - 0.35 * k ** 3)
        v += [(x, cy - w, e), (x, cy - w * 0.42, e + (r - e) * 0.42), (x, cy, r), (x, cy + w * 0.42, e + (r - e) * 0.42), (x, cy + w, e),
              (x, cy - w, e - t), (x, cy, r - t * 1.6), (x, cy + w, e - t)]
    for i in range(ruas):
        a, b = i * 8, i * 8 + 8
        for k in range(4):
            f.append([a + k, b + k, b + k + 1, a + k + 1])
        f += [[a + 5, b + 5, b, a], [a + 4, b + 4, b + 7, a + 7], [a + 6, b + 6, b + 5, a + 5], [a + 7, b + 7, b + 6, a + 6]]
    jala(v, f, m, 60)
    for i, tanda in ((0, 1), (ruas, -1)):
        q = [v[i * 8 + k] for k in (5, 0, 1, 2, 3, 4, 7)]
        dx = 0.35 * tanda
        q = [(p[0] + dx, p[1] * 1.0, p[2] - 0.12) for p in q]
        bidang2([q[::-1] if tanda < 0 else q], dinding)
        p = v[i * 8 + 2]
        silinder(p[0], p[1], p[2] - 0.25, 0.1, 1.1, 'kuningan', 3, 0.02)


@aset('rumah_makan', 'Rumah Makan Selera', N, 1, 1, 1_600_000_000, ('klasik', 'kampung'), ['makan', 'restoran'], el=20, az=26)
def rumah_makan():
    pelataran(1, 1, 'paving')
    R = (-5.6, 5.6, -1.4, 5.8)
    kotak(-6.6, 6.6, -2.8, 6.4, 0, 0.55, 'batu_kali', bawah=False)
    massa(R, 0.55, 4.0, 'cat_krem')
    # dinding berukir: panel kayu dan jendela tinggi
    for i in range(5):
        u = 1.1 + i * 2.25
        if i != 2:
            jendela(R, 'd', u, 1.4, 1.35, 1.8, 'kayu_mahoni', kisi_n=3)
            bidang(R, 'd', u - 0.75, u + 0.75, 0.6, 1.2, 0.05, 'kayu_mahoni')
    pintu(R, 'd', 5.6, 0.55, 1.8, 2.5, 'kayu_jati', 'kayu_mahoni', 2)
    for s in 'ai':
        for u in (2.0, 5.2):
            jendela(R, s, u, 1.4, 1.4, 1.7, 'kayu_mahoni', kisi_n=2)
    deret_jendela(R, 'b', 3, 0.4, 1, 3, 1.3, 1.2, 1.2, None)
    for x in (-6.0, -2.2, 2.2, 6.0):
        tiang(x, -2.4, 0.55, 4.2, 0.28, 'kayu_mahoni')
    balok(R, 'd', 0, 11.2, 3.35, 3.95, 0, 0.12, 'kain_batik', punggung=False)
    atap_gonjong(-7.6, 7.6, -3.3, 6.9, 4.1, 2.9, 2.6)
    atap_gonjong(-3.6, 3.6, -3.75, -0.2, 5.0, 1.5, 1.4, ruas=6)
    papan((0.9, 2.9, -7.2, -6.9), 'd', 1.0, 1.3, 3.0, 0.95, 'SELERA', 'kayu_mahoni', 'bunga_kuning', 0.1, 0.6)
    for x in (0.75, 3.05):
        tiang(x, -7.1, 0, 2.6, 0.18, 'kayu_mahoni')
    undakan((-1.6, 1.6, -2.8, 0), 'd', 0, 3.2, 0.55, 2, 0.4, 'batu_kali')
    # meja di teras, etalase piring
    for x in (-4.1, 4.1):
        kotak(x - 0.7, x + 0.7, -2.35, -1.75, 1.2, 1.28, 'kayu_jati', bawah=False)
        for dx in (-0.95, 0.95):
            kotak(x + dx - 0.16, x + dx + 0.16, -2.2, -1.88, 0.55, 0.87, 'kayu_jati')
    parkir(-7.3, 0.6, -7.4, -4.0, 3)
    mobil(-3.3, -5.7, LT + 0.04, 180, 'cat_putih')
    rumput_petak((3.0, 7.3, -7.2, -4.2), tepi='batu_kali')
    pohon(5.3, -5.7, 5.0, 1.6, 'daun_hijau', 7, 2, gumpalan=1)
    for x in (3.7, 6.7):
        perdu(x, -6.6, 0.42, 'bunga_merah', 3, 0.15, None, 1)
    jangkar(R, 0.8, 3.8, 'bunga_merah')


@aset('kedai_kopi', 'Kedai Kopi', N, 1, 1, 1_400_000_000, ('industrial', 'minimalis'), ['kafe', 'kopi'], el=24, az=30)
def kedai_kopi():
    R = pelataran(1, 1, 'ubin_abu_60')
    A = (-6.8, 1.4, -0.6, 6.6)
    # massa beratap miring
    x0, x1, y0, y1 = A
    v = [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0), (x0, y0, 6.2), (x1, y0, 6.2), (x1, y1, 3.6), (x0, y1, 3.6)]
    jala(v, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], 'cat_arang')
    o = [(x0 - 0.5, y0 - 1.2, 6.75), (x1 + 0.5, y0 - 1.2, 6.75), (x1 + 0.5, y1 + 0.5, 3.55), (x0 - 0.5, y1 + 0.5, 3.55)]
    b = [(p[0], p[1], p[2] - 0.22) for p in o]
    jala(o + b, [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]], 'atap_spandek')
    etalase(A, 'd', 0.5, 7.7, 0.1, 5.4, 5, 'kayu_oak', 2, 'kayu_oak')
    bidang(A, 'd', 0.5, 7.7, 2.9, 3.05, 0.15, 'kayu_oak')
    # sayap bata dan cangkir raksasa di atapnya
    B = (1.4, 6.8, 0.8, 6.6)
    massa(B, 0, 3.4, 'bata_merah')
    zb = atap_datar(B, 3.4, 'bata_merah', 0.4, topi='baja_hitam')
    bidang(B, 'd', 0.8, 4.6, 1.1, 2.6, 0.05, GELAP); bidang(B, 'd', 0.8, 4.6, 1.1, 2.6, 0.1, 'lampu_hangat')
    balok(B, 'd', 0.6, 4.8, 0.95, 1.1, 0, 0.55, 'kayu_oak', punggung=False)
    tenda(B, 'd', 0.4, 5.0, 3.2, 1.3, 0.5, ('kulit_coklat', 'kain_krem'), 0.58, 0.22)
    c = (4.1, 3.7)
    silinder(*c, zb, 1.5, 0.12, 'keramik_putih', 16)
    silinder(*c, zb + 0.12, 0.62, 1.5, 'keramik_putih', 16, 1.15)
    silinder(*c, zb + 1.5, 1.02, 0.15, 'kayu_walnut', 16)
    jala([(c[0] + 1.0 + 0.75 * math.sin(a) + r * math.sin(a), c[1] + y, zb + 0.95 + (0.48 + r) * math.cos(a)) for a in [math.pi * k / 6 for k in range(7)] for r, y in ((0, -0.1), (0.16, -0.1), (0.16, 0.1), (0, 0.1))],
         [[k * 4 + j, k * 4 + (j + 1) % 4, k * 4 + 4 + (j + 1) % 4, k * 4 + 4 + j] for k in range(6) for j in range(4)], 'keramik_putih')
    papan(A, 'd', 4.1, 4.55, 4.4, 1.1, 'KOPI', 'kayu_walnut', 'lampu_hangat', 0.35, 0.72)
    for s, Q in (('i', A), ('a', B)):
        jendela(Q, s, 2.2, 1.0, 1.8, 1.4, 'kayu_oak');
    deret_jendela(A, 'b', 2, 0, 1, 3, 1.4, 1.0, 1.4, None)
    # teras kayu berpayung
    kotak(-7.2, 7.2, -5.6, -0.8, 0, 0.22, 'dek_kayu', bawah=False)
    for i, (x, y) in enumerate(((-4.8, -3.4), (-0.6, -3.6), (4.6, -3.0))):
        meja_payung(x, y, 0.2, 1.35, 'kain_krem' if i % 2 else 'kain_terakota')
    jangkar(A, 0.3, 3.4, 'kayu_oak', 'baja_putih', 'daun_muda')
    for x0, x1 in ((-7.4, -1.6), (1.6, 7.4)):
        semak(x0, x1, -6.7, -5.9, h=0.75, pot='cat_arang')
    pohon(6.3, -1.0, 4.8, 1.0, 'daun_muda', 4, 2, gumpalan=2)
    # lampu gantung teras
    for x in (-7.0, 7.0):
        tiang(x, -5.4, 0.2, 3.3, 0.12, 'baja_hitam')
    beam((-7.0, -5.4, 3.25), (7.0, -5.4, 3.25), 0.06, 0.06, 'baja_hitam')
    for i in range(9):
        kotak(-6.2 + i * 1.55 - 0.1, -6.2 + i * 1.55 + 0.1, -5.5, -5.3, 2.98, 3.2, 'lampu_hangat')


@aset('bengkel_motor', 'Bengkel Motor', N, 1, 1, 900_000_000, ('industrial', 'kampung'), ['bengkel', 'motor'], el=24, az=-30)
def bengkel():
    pelataran(1, 1, 'beton_ekspos')
    R = (-6.8, 6.8, -1.0, 6.8)
    massa((-6.8, 6.8, 6.4, 6.8), 0, 4.4, 'cat_abu'); massa((-6.8, -6.5, -1.0, 6.5), 0, 4.4, 'cat_abu'); massa((6.5, 6.8, -1.0, 6.5), 0, 4.4, 'cat_abu')
    massa((1.6, 6.5, 0.4, 6.4), 0, 3.2, 'cat_terakota')
    K = (1.6, 6.5, 0.4, 6.4)
    etalase(K, 'd', 0.4, 4.5, 0.9, 2.6, 3, 'baja_putih'); pintu(K, 'i', 4.6, 0, 1.0, 2.2, 'baja_putih')
    lantai((-6.5, 1.6, -0.8, 6.4), 'granit_abu', LT + 0.05)
    # rangka dan atap spandek setengah lengkung
    n, v, f = 8, [], []
    for i in range(n + 1):
        a = math.pi * i / n
        x, z = -7.3 * math.cos(a), 4.35 + 2.5 * math.sin(a)
        v += [(x, -1.7, z), (x, 7.3, z), (x, -1.7, z - 0.14), (x, 7.3, z - 0.14)]
    for i in range(n):
        a, b = i * 4, i * 4 + 4
        f += [[a, b, b + 1, a + 1], [a + 3, b + 3, b + 2, a + 2], [a + 2, b + 2, b, a], [a + 1, b + 1, b + 3, a + 3]]
    jala(v, f, 'atap_spandek', 60)
    muka = [(-6.8, 4.3)] + [(-6.9 * math.cos(math.pi * i / n), 4.35 + 2.35 * math.sin(math.pi * i / n)) for i in range(1, n)] + [(6.8, 4.3)]
    bidang2([[(x, -0.95, z) for x, z in [muka[0], muka[-1]] + muka[-2:0:-1]]], 'cat_terakota')
    bidang2([[(x, 6.75, z) for x, z in muka]], 'cat_abu')
    for x in (-6.65, -2.5, 1.6, 6.65):
        tiang(x, -0.85, 0, 4.4, 0.3, 'plastik_merah')
    kotak(-6.8, 6.8, -1.05, -0.65, 4.05, 4.45, 'plastik_merah')
    tulis('BENGKEL', 0.95, (0, -1.0, 5.3), 'cat_putih')
    # motor di dongkrak, rak ban, drum oli, kompresor
    def motor(x, y, z, m):
        for dy in (-0.6, 0.6):
            serpih(bidang2([[(x + 0.05, y + dy + 0.3 * math.cos(t), z + 0.3 + 0.3 * math.sin(t)) for t in [math.pi * k / 4 for k in range(8)]],
                            [(x - 0.05, y + dy - 0.3 * math.cos(t), z + 0.3 + 0.3 * math.sin(t)) for t in [math.pi * k / 4 for k in range(8)]]], GELAP))
        kotak(x - 0.14, x + 0.14, y - 0.35, y + 0.45, z + 0.32, z + 0.66, m)
        serpih(kotak(x - 0.12, x + 0.12, y - 0.05, y + 0.75, z + 0.66, z + 0.78, GELAP, bawah=False))
        for k in range(3):
            q = 0.6 - 0.25 * k / 3
            kotak(x - 0.05, x + 0.05, y - q, y - q + 0.1, z + 0.3 + k * 0.24, z + 0.54 + k * 0.24, 'aluminium', bawah=False)
        for sx in (-1, 1):
            kotak(x + sx * 0.16 - 0.16, x + sx * 0.16 + 0.16, y - 0.38, y - 0.3, z + 0.95, z + 1.02, GELAP)
    for x, m in ((-5.2, 'plastik_merah'), (-2.9, 'plastik_biru')):
        kotak(x - 0.4, x + 0.4, 0.2, 2.6, 0, 0.55, 'bunga_kuning', bawah=False)
        motor(x, 1.4, 0.55, m)
    motor(-6.0, -4.6, LT, 'plastik_hijau'); motor(-4.8, -4.6, LT, 'plastik_biru'); motor(-3.6, -4.6, LT, 'plastik_merah')
    for i in range(3):
        silinder(3.2 + i * 0.85, -1.9, LT, 0.36, 1.0, 'karet_hitam', 12)
        for k in range(4):
            for j in range(12):
                a, b = 2 * math.pi * j / 12, 2 * math.pi * (j + 1) / 12
                bidang2([[(3.2 + i * 0.85 + 0.4 * math.cos(t), -1.9 + 0.4 * math.sin(t), LT + k * 0.25 + zz) for t, zz in ((a, 0.03), (b, 0.03), (b, 0.21), (a, 0.21))]], GELAP)
    for x in (-0.6, 0.2):
        silinder(x, 5.4, 0, 0.32, 0.95, 'plastik_biru', 10)
    kotak(-6.3, -1.4, 5.7, 6.3, 0, 1.0, 'baja_hitam', bawah=False); kotak(-6.2, -1.5, 6.2, 6.38, 1.5, 2.9, 'plastik_merah')
    jangkar((1.6, 6.5, 0.4, 6.4), 0.2, 3.0, 'plastik_biru', 'plastik_merah', GELAP, 'karet_hitam')
    lantai((-6.9, -2.6, -5.9, -3.4), 'aspal')
    kotak(5.9, 6.2, -6.6, -6.3, 0, 4.2, 'baja_hitam', bawah=False); kotak(4.9, 7.2, -6.7, -6.2, 3.4, 4.9, 'bunga_kuning')
    tulis('OLI', 0.8, (6.05, -6.74, 4.15), 'cat_arang')
    pohon(6.3, -4.4, 4.4, 1.0, 'daun_hijau', 6, 2, gumpalan=1)


@aset('apotek', 'Apotek', N, 1, 1, 1_500_000_000, ('minimalis',), ['apotek', 'kesehatan', 'toko'], el=25, az=32)
def apotek():
    pelataran(1, 1, 'ubin_putih_60')
    # denah bersudut lengkung: persegi dengan sudut kiri depan membulat
    r, x0, x1, y0, y1 = 4.2, -6.6, 6.4, -1.6, 6.6
    busur = [(x0 + r - r * math.cos(math.radians(a)), y0 + r - r * math.sin(math.radians(a))) for a in (0, 18, 36, 54, 72, 90)]
    P = busur + [(x1, y0), (x1, y1), (x0, y1)]
    prisma(P, 0, 7.4, 'cat_putih', atas=False, lepas=False)
    from city_kit import besar, sabuk
    K = besar(P, 0.06)
    prisma(besar(P, 0.03), 0.3, 2.9, GELAP, atas=False, lepas=False)
    prisma(K, 0.3, 2.9, 'kaca_bening', atas=False, lepas=False)
    Q = besar(P, 0.12)
    for i in range(len(Q) - 3):                                             # rangka kaca lantai dasar
        a, b = Vector((*Q[i], 0)), Vector((*Q[i + 1], 0))
        k = 1 if i < 5 else 4
        for j in range(k):
            c = a.lerp(b, j / k)
            e = (b - a).normalized() * 0.06
            bidang2([[(c.x - e.x, c.y - e.y, 0.1), (c.x + e.x, c.y + e.y, 0.1), (c.x + e.x, c.y + e.y, 2.95), (c.x - e.x, c.y - e.y, 2.95)]], 'plastik_hijau')
    sabuk(P, 2.95, 1.0, 'plastik_hijau', 0.35, atas=True, bawah=True)
    sabuk(P, 7.0, 0.7, 'cat_putih', 0.2, atas=False); prisma(P, 7.38, 7.4, 'beton_halus')
    R = (x0, x1, y0, y1)
    tulis('APOTEK', 0.68, (2.1, y0 - 0.42, 3.45), 'cat_putih')
    for s in 'ab':
        for u in (2.2, 5.8) if s == 'a' else (2.4, 6.4, 10.4):
            jendela(R, s, u, 4.8, 1.8, 1.3, None)
    for x in (-1.0, 1.9, 4.8):
        jendela(R, 'd', x - x0, 4.7, 1.9, 1.5, 'plastik_hijau')
    # salib hijau pada tiang papan dan fasad
    for cx, cy, cz, q in ((-6.0, -6.4, 5.0, 0.55),):
        tiang(cx, cy, 0, 4.0, 0.22, 'aluminium')
        kotak(cx - q * 3, cx + q * 3, cy - 0.25, cy + 0.25, cz - q, cz + q, 'plastik_hijau')
        for a, b in ((q, q * 3), (-q * 3, -q)):
            kotak(cx - q, cx + q, cy - 0.25, cy + 0.25, cz + a, cz + b, 'plastik_hijau')
        kotak(cx - q * 2.6, cx + q * 2.6, cy - 0.28, cy + 0.28, cz - q * 0.35, cz + q * 0.35, 'lampu_putih')
        kotak(cx - q * 0.35, cx + q * 0.35, cy - 0.29, cy + 0.29, cz - q * 2.6, cz + q * 2.6, 'lampu_putih')
    ac_atap(3.4, 4.2, 7.4, 1.9, 1.3, 1.2); rumah_tangga(-3.0, 4.4, 7.4, 2.4, 2.6, 2.2)
    semak(-2.0, 6.8, -2.8, -2.2, h=0.55, pot='cat_putih')
    parkir(-3.4, 7.3, -7.4, -3.6, 4)
    mobil(-1.9, -5.4, LT + 0.04, 180, 'cat_putih')
    lantai((-7.2, -4.4, -4.6, -1.8), 'rumput')
    for x, y in ((-6.4, -3.4), (-5.2, -2.6), (-6.9, -2.2)):
        perdu(x, y, 0.55, 'daun_hijau', int(x * 5), 0.1, None, 2)


@aset('barbershop', 'Barbershop', N, 1, 1, 850_000_000, ('industrial', 'klasik'), ['barbershop', 'jasa'], el=22, az=30)
def barbershop():
    pelataran(1, 1, 'paving')
    R = (-5.2, 5.2, -0.8, 6.0)
    massa(R, 0, 5.2, 'bata_merah')
    # muka bergaya toko lama: parapet bertangga
    for a, b, h in ((-5.4, 5.4, 5.2), (-3.8, 3.8, 6.5), (-1.8, 1.8, 7.2)):
        kotak(a, b, -1.1, -0.75, 4.4 if a < -5 else h - 1.4, h, 'cat_arang')
        kotak(a - 0.12, b + 0.12, -1.2, -0.65, h, h + 0.16, 'cat_krem')
    etalase(R, 'd', 0.8, 9.6, 0.5, 3.3, 5, 'kayu_mahoni', 2, 'kulit_coklat')
    balok(R, 'd', 0.5, 9.9, 0, 0.5, 0, 0.16, 'kayu_mahoni', punggung=False)
    tenda(R, 'd', 0.6, 9.8, 4.2, 1.5, 0.75, ('kain_biru', 'kain_putih'), 0.77, 0.28)
    tulis('PANGKAS', 0.72, (0, -1.15, 5.92), 'bunga_kuning')
    # tiang pangkas: silinder bergaris merah putih biru
    def tiang_pangkas(x, y, z, r, h):
        seg, putar = 6, 10
        for w, m in enumerate(('plastik_merah', 'cat_putih', 'plastik_biru')):
            p = []
            for i in range(putar):
                for k in range(w, seg, 3):
                    a0, a1 = [2 * math.pi * (k + q) / seg + i * 0.35 for q in (0, 1)]
                    z0, z1 = z + h * i / putar, z + h * (i + 1) / putar
                    p.append([(x + r * math.cos(a0), y + r * math.sin(a0), z0), (x + r * math.cos(a1), y + r * math.sin(a1), z0),
                              (x + r * math.cos(a1 + 0.35), y + r * math.sin(a1 + 0.35), z1), (x + r * math.cos(a0 + 0.35), y + r * math.sin(a0 + 0.35), z1)])
            serpih(bidang2(p, m), 0.22)
        if r > 0.4:
            silinder(x, y, z - 0.25, r * 1.25, 0.28, 'stainless', 10); silinder(x, y, z + h - 0.02, r * 1.25, 0.28, 'stainless', 10, r * 0.5)
    for x in (-5.0, 5.0):
        tiang_pangkas(x, -1.4, 1.5, 0.24, 1.6)
    silinder(5.6, -6.2, 0, 0.16, 2.6, 'baja_hitam', 8); tiang_pangkas(5.6, -6.2, 2.8, 0.55, 2.6)
    jangkar(R, 0.6, 5.0, 'plastik_merah', 'plastik_biru', 'cat_putih', 'stainless', n=2)
    zr = atap_datar(R, 5.2, 'bata_merah', 0.3)
    ac_atap(2.4, 3.6, zr, 1.8, 1.2, 1.1, 1); tandon(-3.2, 4.2, zr, 0.7, 1.7, 'plastik_biru', 0)
    for s in 'ai':
        for u in (2.6, 5.2):
            jendela(R, s, u, 1.6, 1.2, 1.6, 'kayu_mahoni', kisi_n=2)
    jendela(R, 'b', 5.2, 1.6, 2.4, 1.2, None)
    # bangku tunggu, motor, pot
    for x in (-3.0, 3.0):
        kotak(x - 0.8, x + 0.8, -1.7, -1.25, 0.42, 0.52, 'kayu_jati'); kotak(x - 0.7, x + 0.7, -1.6, -1.35, 0, 0.42, 'baja_hitam', bawah=False)
    parkir(-7.3, 1.6, -7.4, -3.8, 3)
    mobil(-5.8, -5.5, LT + 0.04, 180, 'plastik_biru')
    rumput_petak((3.2, 7.4, -7.3, -4.4), tepi='bata_merah')
    pohon(-6.6, 1.6, 5.4, 1.1, 'daun_tua', 2, 2, gumpalan=1)
    pohon(6.6, 3.0, 5.0, 1.1, 'daun_hijau', 5, 2, gumpalan=1)


@aset('toko_bangunan', 'Toko Bangunan', N, 1, 1, 1_700_000_000, ('industrial', 'kampung'), ['toko', 'material'], el=30, az=30)
def toko_bangunan():
    pelataran(1, 1, 'beton_ekspos')
    A = (-7.4, -0.4, -0.4, 6.8)
    massa(A, 0, 6.6, 'cat_kuning')
    pintu_gulung(A, 'd', 3.5, 0.1, 5.4, 2.9, 'aluminium', 'cat_arang', 0.85)
    papan(A, 'd', 3.5, 3.5, 7.0, 1.0, 'BANGUNAN', 'plastik_merah', 'cat_putih', 0.4, 0.6)
    for u in (1.8, 5.2):
        jendela(A, 'd', u, 4.9, 1.8, 1.1, 'cat_putih')
    pelana(A, 6.6, 20, 'atap_spandek', 'x', 0.33, 'cat_kuning')
    # gudang terbuka
    B = (-0.4, 7.4, 0.6, 6.8)
    for x in (0.0, 3.6, 7.2):
        tiang(x, 0.8, 0, 5.0, 0.24, 'baja_hitam')
    v = [(-0.4, 0.0, 5.2), (7.5, 0.0, 5.2), (7.5, 7.2, 4.0), (-0.4, 7.2, 4.0)]
    jala(v + [(a, b, c - 0.16) for a, b, c in v], [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2]], 'atap_spandek')
    massa((-0.4, 7.4, 6.6, 6.8), 0, 3.9, 'bata_putih')
    # rak pipa dan kayu di gudang
    for k, (z, m) in enumerate(((0.5, 'kayu_pinus'), (1.5, 'plastik_putih'), (2.5, 'kayu_oak'))):
        kotak(0.6, 6.8, 4.6, 6.2, z, z + 0.1, 'baja_hitam')
        for i in range(3):
            kotak(0.8 + 0.1 * k, 6.6 - 0.3 * k, 4.7 + i * 0.5, 5.08 + i * 0.5, z + 0.1, z + 0.38 + 0.12 * (i % 2), m, bawah=False)
    for i in range(3):                                                      # palet semen
        kotak(1.0 + i * 1.9, 2.4 + i * 1.9, 2.0, 3.4, 0.15, 1.3 + 0.2 * (i % 2), 'kertas', bawah=False); kotak(0.95 + i * 1.9, 2.45 + i * 1.9, 1.95, 3.45, 0, 0.15, 'kayu_pinus', bawah=False, atas=False)
    # tumpukan pasir, batu, dan bata di halaman
    def gunung(x, y, r, h, m, s):
        rd = random.Random(s)
        v = [(x, y, h)] + [(x + r * 0.55 * math.cos(a) * rd.uniform(0.85, 1.15), y + r * 0.55 * math.sin(a) * rd.uniform(0.85, 1.15), h * 0.52) for a in [math.pi * k / 5 for k in range(10)]] \
            + [(x + r * math.cos(a) * rd.uniform(0.85, 1.1), y + r * math.sin(a) * rd.uniform(0.85, 1.1), 0.04) for a in [math.pi * k / 5 for k in range(10)]]
        jala(v, [[0, 1 + k, 1 + (k + 1) % 10] for k in range(10)] + [[1 + k, 11 + k, 11 + (k + 1) % 10, 1 + (k + 1) % 10] for k in range(10)], m, 80)
    for a, b, m, s in ((0.0, 2.3, 'pasir', 1), (2.5, 4.8, 'koral', 2), (5.0, 7.3, 'tanah', 3)):
        kotak(a - 0.1, a + 0.1, -5.2, -2.0, 0, 0.9, 'bata_putih', bawah=False)
        gunung((a + b) / 2 + 0.1, -3.6, 1.0, 1.3, m, s)
    kotak(7.3, 7.5, -5.2, -2.0, 0, 0.9, 'bata_putih', bawah=False); kotak(-0.1, 7.5, -2.0, -1.8, 0, 0.9, 'bata_putih', bawah=False)
    for i, (x, y) in enumerate(((-6.4, -2.4),)):
        kotak(x - 0.6, x + 0.6, y - 0.5, y + 0.5, 0, 1.0 + 0.3 * i, 'bata_merah', bawah=False)
    # mobil bak
    mobil(-3.0, -5.2, LT, 90, 'plastik_biru', True)
    kotak(-2.6, -0.7, -6.0, -4.4, 1.05, 1.5, 'plastik_biru')
    pohon(-6.4, -5.9, 4.6, 1.1, 'daun_hijau', 4, 2, gumpalan=2)
    jendela(A, 'i', 3.6, 4.4, 2.0, 1.2, None); jendela(A, 'b', 3.5, 4.4, 2.0, 1.2, None)


# ==================================================================== 2x1

@aset('toko_elektronik', 'Toko Elektronik', N, 2, 1, 6_500_000_000, ('minimalis', 'industrial'), ['toko', 'elektronik'], el=22, az=28)
def toko_elektronik():
    pelataran(2, 1, 'ubin_abu_60')
    R = (-14.0, 10.0, -1.6, 6.8)
    massa(R, 0, 9.0, 'cat_arang')
    etalase(R, 'd', 0.6, 14.2, 0.1, 3.6, 8, 'aluminium', 4, 'layar')
    # kisi panel layar berselang warna
    rd = random.Random(12)
    for i in range(12):
        for j in range(3):
            u, z = 0.6 + i * 1.62, 4.5 + j * 1.42
            m = ('plastik_biru', 'cat_biru_langit', 'cat_putih')[(i * 2 + j * 3 + i // 3) % 3]
            if u < 14.4:
                bidang(R, 'd', u, u + 1.48, z, z + 1.28, 0.08 + 0.08 * ((i + j) % 2), m)
    # videotron
    balok(R, 'd', 15.4, 23.4, 3.9, 9.4, 0, 0.7, 'baja_hitam')
    bidang(R, 'd', 15.7, 23.1, 4.2, 9.1, 0.75, 'layar')
    for k, (h, m) in enumerate(((1.4, 'lampu_putih'), (2.6, 'plastik_biru'), (3.6, 'lampu_putih'), (2.2, 'plastik_merah'))):
        bidang(R, 'd', 16.4 + k * 1.6, 17.4 + k * 1.6, 4.7, 4.7 + h, 0.8, m)
    etalase(R, 'd', 15.4, 23.4, 0.1, 3.4, 5, 'aluminium', None, 'kain_abu')
    # menara sudut
    T = (10.0, 14.2, -2.6, 6.8)
    massa(T, 0, 12.4, 'plastik_biru')
    bidang(T, 'd', 0.6, 3.6, 0.2, 2.8, 0.05, GELAP); bidang(T, 'd', 0.6, 3.6, 0.2, 2.8, 0.1, 'kaca_bening')
    for i, c in enumerate('VOLTA'):
        tulis(c, 1.25, (12.1, -2.66, 10.9 - i * 1.7), 'cat_putih')
    atap_datar(T, 12.4, 'plastik_biru', 0.5, topi='lampu_putih')
    zr = atap_datar(R, 9.0, 'cat_arang', 0.6)
    ac_atap(-10, 3.4, zr); ac_atap(-6.6, 3.4, zr); ac_atap(-3.2, 3.4, zr)
    rumah_tangga(4.0, 4.0, zr, 3, 3.2, 2.4, 'cat_abu')
    kanopi(R, 'd', 5.6, 10.8, 3.75, 1.8, 0.25, 'plastik_biru')
    papan(R, 'd', 7.4, 8.5, 9.0, 1.1, 'ELEKTRONIK', 'cat_arang', 'cat_putih', 0.3, 0.75)
    deret_jendela(R, 'b', 6, 0, 2, 4.2, 2.0, 1.2, 2.0, None)
    bidang(T, 'a', 2.0, 7.4, 4.0, 11.2, 0.05, GELAP); bidang(T, 'a', 2.0, 7.4, 4.0, 11.2, 0.1, 'kaca_bening')
    parkir(-15.2, 2.0, -7.5, -3.3, 6)
    mobil(-13.8, -5.3, LT + 0.04, 180, 'cat_putih'); mobil(-5.2, -5.3, LT + 0.04, 180, 'plastik_merah')
    for i, x in enumerate((5.0, 9.0, 13.6)):
        semak(x - 1.4, x + 1.4, -6.9, -5.7, h=0.6, pot='cat_abu')
        pohon(x, -6.3, 5.0, 1.2, 'daun_hijau' if i % 2 else 'daun_tua', i, 1, gumpalan=2)


@aset('pusat_kuliner', 'Pusat Kuliner', N, 2, 1, 3_200_000_000, ('tropis', 'kampung'), ['makan', 'kuliner'], el=30, az=26)
def pusat_kuliner():
    pelataran(2, 1, 'paving')
    warna = (('plastik_merah', 'kain_putih'), ('plastik_hijau', 'kain_krem'), ('bunga_kuning', 'kain_putih'), ('plastik_biru', 'kain_putih'),
             ('kain_terakota', 'kain_krem'), ('plastik_merah', 'bunga_kuning'), ('plastik_hijau', 'kain_putih'))
    # deret kios belakang
    K = (-15.0, 15.0, 3.6, 7.4)
    massa(K, 0, 3.4, 'cat_krem')
    kotak(-15.3, 15.3, 3.2, 7.6, 3.4, 3.6, 'cat_terakota')
    for i, w in enumerate(warna):
        u = 0.3 + i * 4.24
        bidang(K, 'd', u + 0.2, u + 3.8, 1.05, 2.7, 0.05, GELAP)
        bidang(K, 'd', u + 0.35, u + 3.65, 1.9, 2.5, 0.08, 'lampu_hangat')
        balok(K, 'd', u + 0.1, u + 3.9, 0.0, 1.05, 0, 0.5, w[0], punggung=False)
        balok(K, 'd', u + 0.1, u + 3.9, 1.05, 1.13, 0, 0.62, 'kayu_oak', punggung=False)
        tenda(K, 'd', u, u + 4.0, 3.35, 1.7, 0.6, w, 0.67, 0.25)
    for i, t in enumerate(('SATE', 'SOTO', 'MIE', 'BAKSO', 'GUDEG', 'JUS', 'ES')):
        papan(K, 'd', 2.3 + i * 4.24, 3.62, 2.6, 0.75, t, warna[i][0], 'cat_putih', 0.1, 0.62)
    # pendopo makan di tengah
    for x in (-5.2, 0, 5.2):
        for y in (-5.0, 0.4):
            tiang(x, y, 0, 3.6, 0.3, 'kayu_jati')
    kotak(-6.0, 6.0, -5.8, 1.0, 0, 0.3, 'ubin_tegel_merah', bawah=False)
    z, B = limas((-5.6, 5.6, -5.4, 0.8), 3.6, 22, 'genteng_tanah', 0.9, potong=1.7)
    kotak(B[0] + 0.3, B[1] - 0.3, B[2] + 0.3, B[3] - 0.3, z - 0.1, z + 0.6, 'kayu_jati', bawah=False)
    limas(susut(B, 0.2), z + 0.6, 42, 'genteng_tanah', 0.5)
    for x in (-4.0, 0, 4.0):
        for y in (-3.8, -0.9):
            kotak(x - 0.9, x + 0.9, y - 0.4, y + 0.4, 1.0, 1.08, 'kayu_oak', bawah=False)
            for dy in (-0.72, 0.72):
                serpih(kotak(x - 0.8, x + 0.8, y + dy - 0.15, y + dy + 0.15, 0.62, 0.7, 'kayu_oak', bawah=False))
    for i, (x, y) in enumerate(((-9.4, -1.0), (-12.4, -3.6), (-9.0, -5.0), (9.2, -0.8), (12.2, -3.4), (8.8, -5.0))):
        meja_payung(x, y, LT, 1.35, ('kain_terakota', 'plastik_hijau', 'bunga_kuning')[i % 3])
    jangkar((-14.8, 14.8, 3.8, 7.2), 0.1, 3.3, 'kayu_oak', 'baja_putih', 'lampu_hangat')
    # gerbang
    for x in (-3.0, 3.0):
        kotak(x - 0.3, x + 0.3, -7.4, -6.8, 0, 4.0, 'bata_merah', bawah=False)
    papan((-3.6, 3.6, -7.3, -6.9), 'd', 3.6, 3.4, 7.2, 1.1, 'KULINER', 'cat_arang', 'bunga_kuning', 0.12, 0.65)
    # untaian lampu
    for x0 in (-14.6, 6.6):
        for y in (-6.6, 1.6):
            for x in (x0, x0 + 8.0):
                serpih(tiang(x, y, 0, 3.8, 0.12, 'baja_hitam'))
            serpih(bidang((x0, x0 + 8.0, y, y + 1), 'd', 0, 8.0, 3.67, 3.72, 0, 'baja_hitam'))
            for i in range(7):
                kotak(x0 + 0.6 + i * 1.1, x0 + 0.8 + i * 1.1, y - 0.1, y + 0.1, 3.42, 3.64, 'lampu_hangat')
    for x in (-14.4, 14.4):
        pohon(x, -5.4 if x < 0 else -6.0, 6.0, 1.15, 'daun_hijau', int(x), 1, gumpalan=2)
    semak(-15.4, -5.0, -7.6, -7.0, h=0.6); semak(5.0, 15.4, -7.6, -7.0, h=0.6)


@aset('spbu', 'Stasiun Bahan Bakar', N, 2, 1, 12_000_000_000, ('minimalis',), ['spbu', 'transportasi'], el=26, az=28)
def spbu():
    pelataran(2, 1, 'beton_ekspos')
    lantai((-14.6, 9.0, -7.2, 2.0), 'aspal')
    # kanopi besar bertepi miring
    kotak(-13.6, 5.6, -6.6, 1.4, 5.0, 5.9, 'cat_putih')
    K = (-13.6, 5.6, -6.6, 1.4)
    for s in 'dabi':
        L = panjang(K, s)
        balok(K, s, -0.1, L + 0.1, 5.15, 5.75, 0, 0.12, 'plastik_hijau', punggung=False)
        bidang(K, s, 0, L, 5.38, 5.52, 0.16, 'bunga_kuning')
    bidang2([[(-13.0, 0.8, 4.97), (5.0, 0.8, 4.97), (5.0, -6.0, 4.97), (-13.0, -6.0, 4.97)]], 'plafon_gypsum')
    for x in (-10.6, -4.0, 2.6):
        for y in (-4.4, -0.8):
            bidang2([[(x - 1.0, y + 0.4, 4.94), (x + 1.0, y + 0.4, 4.94), (x + 1.0, y - 0.4, 4.94), (x - 1.0, y - 0.4, 4.94)]], 'lampu_putih')
    for x in (-10.6, -4.0, 2.6):
        kotak(x - 0.7, x + 0.7, -4.6, -0.6, 0, 0.28, 'beton_halus', bawah=False)
        kotak(x - 0.35, x + 0.35, -2.95, -2.25, 0.28, 5.0, 'cat_putih', bawah=False)
        kotak(x - 0.37, x + 0.37, -2.97, -2.23, 1.0, 1.7, 'plastik_hijau', bawah=False)
        for y in (-4.0, -1.2):
            kotak(x - 0.42, x + 0.42, y - 0.32, y + 0.32, 0.28, 1.5, 'plastik_merah' if y < -2 else 'plastik_biru', bawah=False)
            kotak(x - 0.44, x + 0.44, y - 0.34, y + 0.34, 1.5, 2.15, 'cat_putih')
            for sx in (-1, 1):
                kotak(x + sx * 0.45 - 0.02, x + sx * 0.45 + 0.02, y - 0.2, y + 0.2, 1.62, 1.95, 'layar')
    # toko dan kantor
    R = (6.4, 15.0, 1.4, 7.0)
    massa(R, 0, 4.0, 'cat_putih')
    etalase(R, 'd', 0.4, 8.2, 0.1, 2.9, 5, 'aluminium', 2, 'kain_krem')
    papan(R, 'd', 4.3, 3.0, 8.6, 1.1, 'WARUNG 24', 'plastik_hijau', 'cat_putih', 0.6, 0.55)
    atap_datar(R, 4.0, 'cat_putih', 0.5); ac_atap(11, 4.6, 4.02, 2, 1.4, 1.1)
    # musala kecil dan toilet
    M = (-14.8, -9.4, 3.2, 7.0)
    massa(M, 0, 3.0, 'cat_hijau_sage')
    limas(M, 3.0, 30, 'genteng_beton', 0.6)
    pintu(M, 'd', 1.6, 0, 1.0, 2.1, 'kayu_jati'); jendela(M, 'd', 3.8, 1.0, 1.2, 1.2)
    for i in range(3):
        kotak(-7.6 + i * 1.9, -6.0 + i * 1.9, 5.0, 7.0, 0, 2.6, 'cat_abu', bawah=False); bidang((-7.6 + i * 1.9, -6.0 + i * 1.9, 5.0, 7.0), 'd', 0.3, 1.3, 0.1, 2.1, 0.05, 'plastik_biru')
    # tiang harga
    T = (11.0, 13.4, -6.9, -6.3)
    massa(T, 0, 8.2, 'plastik_hijau')
    for i, m in enumerate(('bunga_kuning', 'cat_putih', 'cat_putih', 'cat_putih')):
        bidang(T, 'd', 0.2, 2.2, 6.4 - i * 1.25, 7.4 - i * 1.25, 0.05, m if i == 0 else 'layar')
    tulis('BBM', 0.7, (12.2, -6.97, 6.9), 'cat_arang')
    for i, h in enumerate(('10.0', '12.5', '14.0')):
        tulis(h, 0.55, (12.2, -6.97, 5.65 - i * 1.25), 'lampu_hangat')
    mobil(-12.4, -2.6, LT + 0.04, 180, 'cat_putih'); mobil(-5.9, -2.2, LT + 0.04, 180, 'plastik_merah'); mobil(0.8, -3.0, LT + 0.04, 0, 'cat_arang', True)
    rumput_petak((9.6, 15.3, -7.4, -4.6), tepi='beton_halus')
    pohon(14.4, -5.4, 4.8, 1.0, 'daun_hijau', 3, 1, gumpalan=2); palem(10.4, -5.4, 5.6, 1.5, 2, daun=7)


@aset('dealer_mobil', 'Dealer Mobil', N, 2, 1, 18_000_000_000, ('minimalis',), ['mobil', 'ruang pamer'], el=22, az=30)
def dealer():
    pelataran(2, 1, 'ubin_putih_60')
    # ruang pamer kaca berdinding condong di bawah atap sayap
    a, b = [(-14.0, -2.4), (6.0, -2.4), (6.0, 6.6), (-14.0, 6.6)], [(-14.8, -3.6), (6.0, -3.6), (6.0, 6.6), (-14.8, 6.6)]
    kotak(-14.0, 6.0, -2.2, 6.6, 0, 0.35, 'granit_abu', bawah=False)
    # isi ruang: dinding belakang terang dan mobil pajangan di balik rangka tanpa kaca penuh
    massa((-13.8, 6.0, 4.2, 6.6), 0.3, 7.0, 'cat_putih')
    for x, m in ((-11.6, 'plastik_merah'), (-7.8, 'cat_kuning'), (-4.0, 'plastik_biru'), (-0.2, 'cat_putih')):
        silinder(x, 0.4, 0.35, 1.75, 0.14, 'baja_putih', 14)
        mobil(x, 0.4, 0.5, 200, m, x < -10)
    for i in range(11):
        t = i / 10
        x0, x1 = -14.0 + 20 * t, -14.8 + 20.8 * t
        beam((x0, -2.4, 0.3), (x1, -3.6, 7.0), 0.16, 0.2, 'baja_putih')
    for k in (0.36, 0.68):
        beam((-14.0 - 0.8 * k, -2.4 - 1.2 * k, 0.3 + 6.7 * k), (6.0, -2.4 - 1.2 * k, 0.3 + 6.7 * k), 0.12, 0.16, 'baja_putih')
    q = [(-14.1, -2.3, 0.35), (6.0, -2.3, 0.35), (6.0, -3.02, 4.86), (-14.55, -3.02, 4.86)]
    bidang2([[(-14.62, -3.1, 4.9), (6.0, -3.1, 4.9), (6.0, -3.45, 6.95), (-14.85, -3.45, 6.95)]], 'kain_biru')
    bidang2([[(-14.62, -3.2, 4.9), (6.0, -3.2, 4.9), (6.0, -3.55, 6.95), (-14.85, -3.55, 6.95)]], 'kaca_bening')
    # atap sayap menukik
    v = [(-15.4, -5.4, 8.6), (6.6, -5.4, 7.4), (6.6, 7.2, 7.0), (-15.4, 7.2, 7.6)]
    jala(v + [(x, y, z - 0.45) for x, y, z in v], [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]], 'aluminium')
    bidang2([[(-15.0, 6.9, 7.06), (6.2, 6.9, 6.52), (6.2, -5.1, 6.9), (-15.0, -5.1, 8.08)]], 'kayu_oak')
    # menara servis
    S = (6.0, 14.8, -1.6, 6.8)
    massa(S, 0, 9.4, 'cat_arang')
    pintu_gulung(S, 'd', 2.4, 0.1, 3.4, 3.2, 'aluminium', 'plastik_merah', 0.0); pintu_gulung(S, 'd', 6.4, 0.1, 3.4, 3.2, 'aluminium', 'plastik_merah', 0.6)
    bidang(S, 'd', 0.6, 8.2, 5.0, 6.6, 0.05, GELAP); bidang(S, 'd', 0.6, 8.2, 5.0, 6.6, 0.1, 'kaca_bening')
    papan(S, 'd', 4.4, 7.3, 8.0, 1.6, 'OTO PRIMA', 'plastik_merah', 'cat_putih', 0.35, 0.6)
    bidang(S, 'a', 1.0, 7.4, 5.0, 6.6, 0.05, GELAP); bidang(S, 'a', 1.0, 7.4, 5.0, 6.6, 0.1, 'kaca_bening')
    zr = atap_datar(S, 9.4, 'cat_arang', 0.6); ac_atap(9, 4, zr); ac_atap(12, 4, zr)
    deret_jendela((-13.8, 6.0, 4.2, 6.6), 'b', 4, 0.3, 2, 3.2, 2.6, 1.2, 1.2, None)
    jangkar((6.3, 14.5, -1.2, 6.4), 0.3, 9, 'baja_putih')
    # halaman pajang
    for i, (x, m) in enumerate(((8.0, 'cat_terakota'), (10.8, 'cat_biru_langit'), (13.6, 'cat_putih'))):
        mobil(x, -5.0, LT, 195, m, i == 2)
    lantai((6.6, 15.2, -7.5, -2.4), 'aspal')
    semak(-15.3, -4.0, -7.5, -6.7, h=0.5, pot='granit_abu')
    for i, x in enumerate((-12.6, -8.6, -4.8)):
        gumpal(0.6, (x, -7.05, 0.7), ('daun_hijau', 'daun_muda', 'daun_tua')[i], (1, 0.55, 0.9), 2, seed=i)
    for i, x in enumerate((-14.0, -10.2, -6.4)):                             # umbul-umbul
        tiang(x, -7.1, 0, 6.2, 0.1, 'aluminium')
        kotak(x + 0.05, x + 1.0, -7.12, -7.08, 2.6, 6.0, ('plastik_merah', 'cat_putih', 'plastik_merah')[i])


@aset('hotel_bintang3', 'Hotel Bintang Tiga', N, 2, 1, 85_000_000_000, ('minimalis',), ['hotel', 'wisata'], el=18, az=30)
def hotel3():
    pelataran(2, 1, 'paving')
    P = (-14.6, 14.6, -3.4, 7.2)
    massa(P, 0, 4.6, 'batu_alam')
    bidang(P, 'd', 1.0, 28.2, 0.3, 3.7, 0.05, GELAP); bidang(P, 'd', 1.0, 28.2, 0.3, 3.7, 0.1, 'kaca_bening')
    for i in range(12):
        bidang(P, 'd', 1.0 + i * 2.47 - 0.1, 1.0 + i * 2.47 + 0.1, 0.3, 3.7, 0.15, 'batu_alam')
    zp = atap_datar(P, 4.6, 'batu_alam', 0.7, 0.3, 'paving')
    R, fh, z0 = (-12.6, 8.6, -1.6, 6.4), 3.2, 4.6
    top = z0 + 8 * fh
    massa(R, z0, top, 'cat_putih')
    # jendela kamar berbingkai kotak warna, berselang
    rd = random.Random(33)
    for i in range(8):
        for j in range(6):
            u = 1.9 + j * 3.48
            m = 'cat_terakota' if (i + j) % 3 == 0 else 'cat_kuning' if (i * 2 + j) % 5 == 0 else None
            z = z0 + i * fh + 0.7
            if m:
                bidang(R, 'd', u - 1.5, u + 1.5, z - 0.3, z + 2.2, 0.04, m)
            bidang(R, 'd', u - 1.15, u + 1.15, z, z + 1.85, 0.08, GELAP); bidang(R, 'd', u - 1.15, u + 1.15, z, z + 1.85, 0.13, 'kaca_bening')
        for j in range(5):
            bidang(R, 'b', 1.2 + j * 4.2, 3.4 + j * 4.2, z0 + i * fh + 0.9, z0 + i * fh + 2.4, 0.06, 'kaca_buram')
    # menara lift bersirip dan mahkota nama
    T = (8.6, 13.0, -2.8, 6.8)
    massa(T, 0, top + 4.0, 'cat_arang')
    bidang(T, 'd', 0.8, 3.6, 5.2, top + 0.6, 0.05, GELAP); bidang(T, 'd', 0.8, 3.6, 5.2, top + 0.6, 0.12, 'kaca_bening')
    for i in range(16):
        bidang(T, 'd', 0.8, 3.6, 6.2 + i * 1.58, 6.34 + i * 1.58, 0.18, 'cat_arang')
    for u in (0.35, 4.05):
        sirip(T, 'd', u, 0, top + 4.0, 0.35, 0.5, 'cat_terakota')
    papan(T, 'd', 2.2, top + 1.6, 3.4, 1.4, 'HOTEL', 'cat_arang', 'lampu_hangat', 0.3, 0.75)
    papan(P, 'd', 4.2, 3.85, 6.0, 0.7, 'MELATI RAYA', 'batu_alam', 'cat_putih', 0.12, 0.7)
    for i in range(3):
        tulis('*', 1.1, (9.9 + i * 0.9, -2.86, top + 3.35), 'bunga_kuning')
    zr = atap_datar(R, top, 'cat_putih', 1.0, topi='cat_terakota')
    ac_atap(-9, 3, zr); ac_atap(-5.6, 3, zr); tandon(3.0, 3.4, zr, 0.9, 1.7, 'cat_putih', 0.6); atap_datar(T, top + 4.0, 'cat_arang', 0.4)
    kanopi(P, 'd', 10.6, 18.6, 3.7, 3.2, 0.4, 'cat_terakota', 'cat_putih')
    jangkar(R, z0, top, 'daun_hijau')
    parkir(5.4, 15.2, -7.5, -4.0, 4, 'aspal')
    mobil(9.2, -5.7, LT + 0.04, 180, 'cat_putih')
    semak(-15.3, -5.2, -7.5, -6.7, h=0.6)
    palem(-13.6, -5.4, 6.4, 1.7, 1, daun=8); palem(-9.8, -5.4, 7.0, 1.7, 2, daun=8)
    kotak(11.6, 14.0, 0.0, 6.0, zp, zp + 0.02, 'rumput', bawah=False)


@aset('gedung_konser_mini', 'Gedung Konser Mini', N, 2, 1, 24_000_000_000, ('klasik', 'minimalis'), ['musik', 'hiburan'], el=24, az=28)
def konser():
    R0 = pelataran(2, 1, 'ubin_abu_60')
    # auditorium: kipas berlipat menghadap depan
    pts, n = [], 12
    for i in range(n + 1):
        a = math.radians(205 + 130 * i / n)
        r = 10.6 + (0.75 if i % 2 else 0)
        pts.append((-3.0 + r * 1.05 * math.cos(a), 6.2 + r * math.sin(a)))
    P = pts + [(7.6, 7.2), (-13.6, 7.2)]
    prisma(P, 0, 9.6, 'cat_terakota', atas=False, lepas=False)
    from city_kit import besar
    for i in range(n):                                                      # lipatan berselang bahan kayu
        if i % 2:
            a, b = pts[i], pts[i + 1]
            na = Vector((b[1] - a[1], a[0] - b[0], 0)).normalized() * 0.06
            bidang2([[(a[0] + na.x, a[1] + na.y, 4.2), (b[0] + na.x, b[1] + na.y, 4.2), (b[0] + na.x, b[1] + na.y, 9.4), (a[0] + na.x, a[1] + na.y, 9.4)]], 'kayu_jati')
    c = (-3.0, 1.0)
    atas = [(c[0] + (x - c[0]) * 1.06, c[1] + (y - c[1]) * 1.06) for x, y in P]
    atas = [(x, min(y, 7.5)) for x, y in atas]
    puncak = [(c[0] + (x - c[0]) * 0.72, 7.0 + (y - 7.0) * 0.62) for x, y in atas]
    prisma(atas, 9.4, 9.9, 'kuningan', atas=False, bawah=True, lepas=False)
    prisma(atas, 9.9, 12.4, 'atap_spandek', puncak, lepas=False)
    # lobi kaca melengkung
    lob = [(-3.0 + 11.9 * 1.05 * math.cos(math.radians(218 + 104 * i / 8)), 6.2 + 11.9 * math.sin(math.radians(218 + 104 * i / 8))) for i in range(9)]
    L = lob + [(5.0, 0.0), (-11.0, 0.0)]
    prisma(besar(L, -0.1), 0, 3.6, 'kayu_oak', atas=False, lepas=False)
    prisma(L, 0.2, 3.5, 'kaca_bening', atas=False, lepas=False)
    prisma(besar(L, 0.5), 3.5, 3.95, 'cat_putih', bawah=True, lepas=False)
    for i in range(9):
        tiang(lob[i][0], lob[i][1] - 0.15, 0, 3.5, 0.2, 'kuningan')
    # papan marquee
    M = (-6.6, 0.6, -6.5, -5.7)
    kotak(*M, 3.7, 5.7, 'cat_arang'); bidang(M, 'd', 0.25, 6.95, 3.95, 5.45, 0.05, 'lampu_putih')
    tulis('KONSER', 1.05, (-3.0, -6.6, 4.7), 'plastik_merah')
    for i in range(13):
        kotak(-6.55 + i * 0.58, -6.4 + i * 0.58, -6.62, -6.5, 5.72, 5.88, 'lampu_hangat')
    # menara panggung dan sayap latihan
    kotak(-9.0, 3.0, 3.4, 7.3, 9.0, 14.6, 'cat_arang', bawah=False)
    S = (7.8, 15.0, -2.6, 7.0)
    massa(S, 0, 6.4, 'cat_krem')
    for i in range(4):
        u = 1.0 + i * 1.75
        bidang(S, 'd', u - 0.55, u + 0.55, 0.8, 5.4, 0.05, GELAP); bidang(S, 'd', u - 0.55, u + 0.55, 0.8, 5.4, 0.1, 'kaca_bening')
        sirip(S, 'a', 1.2 + i * 2.4, 0, 6.4, 0.4, 0.4, 'cat_terakota')
    zs = atap_datar(S, 6.4, 'cat_krem', 0.6, topi='kuningan'); ac_atap(11.5, 3.5, zs)
    # poster dan patung nada
    for x, m in ((9.4, 'plastik_merah'), (11.6, 'plastik_biru'), (13.8, 'bunga_kuning')):
        kotak(x - 0.7, x + 0.7, -4.8, -4.6, 0.5, 2.9, m); tiang(x, -4.7, 0, 0.5, 0.2, 'baja_hitam')
    silinder(-13.2, -5.6, 0, 1.0, 0.5, 'granit_abu', 12)
    for dx, r in ((-0.45, 0), (0.55, 0.25)):
        gumpal(0.36, (-13.2 + dx, -5.6, 1.0 + r), 'kuningan', (1.2, 0.6, 0.9), 1, 0); kotak(-13.2 + dx + 0.28, -13.2 + dx + 0.42, -5.68, -5.52, 1.0 + r, 3.4 + r, 'kuningan')
    beam((-13.3, -5.6, 3.3), (-12.3, -5.6, 3.55), 0.18, 0.4, 'kuningan')
    for i, x in enumerate((8.2, 14.6)):
        pohon(x, -6.4, 5.0, 0.95, 'daun_tua', i, 1, gumpalan=2)


# ==================================================================== 1x1 sisanya

@aset('hotel_melati', 'Hotel Melati', N, 1, 1, 7_500_000_000, ('tropis', 'klasik'), ['hotel', 'penginapan'], el=22, az=30)
def hotel_melati():
    pelataran(1, 1, 'paving')
    R = (-6.8, 6.8, -1.0, 6.8)
    massa(R, 0, 9.6, 'cat_krem')
    for z in (3.2, 6.4):
        kotak(-7.0, 7.0, -2.5, -0.9, z - 0.2, z, 'cat_putih')
        bidang2([[(-7.0, -2.5, z), (7.0, -2.5, z), (7.0, -2.5, z + 0.95), (-7.0, -2.5, z + 0.95)]], 'cat_putih')
        for i in range(14):
            serpih(bidang((-7.0, 7.0, -2.5, 0), 'd', 0.2 + i, 0.5 + i, z + 0.12, z + 0.82, 0.05, 'cat_hijau_sage'))
    for x in (-6.8, -2.3, 2.3, 6.8):
        tiang(x, -2.35, 0, 9.6, 0.32, 'cat_putih')
    for i in range(3):
        for u in (2.2, 6.8, 11.4):
            if i or u != 6.8:
                pintu(R, 'd', u - 0.75, i * 3.2 + 0.03, 0.9, 2.1, 'kayu_jati', None)
                jendela(R, 'd', u + 0.75, i * 3.2 + 1.0, 1.3, 1.2, 'kayu_jati')
    bidang(R, 'd', 5.6, 8.0, 0.05, 2.7, 0.05, GELAP); bidang(R, 'd', 5.6, 8.0, 0.05, 2.7, 0.1, 'lampu_hangat')
    limas((-7.0, 7.0, -2.5, 6.8), 9.6, 30, 'genteng_tanah', 0.6)
    deret_jendela(R, 'b', 3, 0, 3, 3.2, 1.8, 1.1, 1.1, None)
    for x, s in ((-6.6, 0.42), (-5.4, 0.5), (-4.1, 0.42), (-2.9, 0.48)):
        perdu(x, -3.6, s, 'daun_muda' if s < 0.45 else 'daun_hijau', int(x * 7), 0.6, None, 2 if s > 0.45 else 1)
    for i in range(3):
        for u in (2.4,):
            jendela(R, 'a', u, i * 3.2 + 1.1, 1.5, 1.1, None); jendela(R, 'i', u + 3.0, i * 3.2 + 1.1, 1.5, 1.1, None)
        ac_dinding(R, 'a', 3.9, i * 3.2 + 1.6, 'cat_putih')
    # teras masuk beratap kecil dan papan berdiri
    limas((-1.7, 1.7, -4.6, -2.5), 3.0, 30, 'genteng_tanah', 0.4, jurai=False)
    for x in (-1.6, 1.6):
        tiang(x, -4.5, 0, 3.0, 0.25, 'kayu_jati')
    T = (-6.9, -4.9, -6.9, -6.5)
    massa(T, 0, 5.4, 'cat_terakota')
    for i, c in enumerate('HOTEL'):
        tulis(c, 0.62, (-5.9, -6.95, 4.85 - i * 0.9), 'cat_putih')
    parkir(1.8, 7.3, -7.4, -4.0, 2)
    mobil(3.3, -5.7, LT + 0.04, 180, 'plastik_hijau')
    jangkar(R, 0.3, 9.2, 'bunga_merah', 'cat_hijau_sage', 'daun_hijau')
    for x in (-5.6, -3.4, 3.4, 5.6):
        for z in (3.2, 6.4):
            serpih(gumpal(0.26, (x, -2.6, z + 1.0), 'bunga_merah', (1.3, 1, 0.8), 0, seed=int(x + z)))
    palem(-6.4, -4.4, 5.6, 1.2, 3, daun=7)


@aset('pusat_kebugaran', 'Pusat Kebugaran', N, 1, 1, 4_200_000_000, ('industrial', 'minimalis'), ['olahraga', 'gym'], el=22, az=-30)
def kebugaran():
    pelataran(1, 1, 'ubin_abu_60')
    R = (-6.6, 6.6, -2.0, 6.8)
    massa(R, 0, 8.6, 'cat_arang')
    # kotak kaca dua lantai dibingkai pita jingga menerus
    bidang(R, 'd', 1.0, 10.4, 0.2, 7.6, 0.05, 'kain_biru'); bidang(R, 'd', 1.0, 10.4, 0.2, 7.6, 0.12, 'kaca_bening')
    balok(R, 'd', 1.0, 10.4, 3.7, 4.1, 0, 0.2, 'cat_arang', punggung=False)
    garis_kisi([(-5.6, -2.12, 0.2), (3.8, -2.12, 0.2), (3.8, -2.12, 7.6), (-5.6, -2.12, 7.6)], 6, 1, 0.1, 'aluminium', 99, 0.03)
    # siluet alat olahraga di balik kaca
    for x in (-4.6, -2.6, -0.6, 1.6):
        bidang2([[(x - 0.5, -2.09, 4.15), (x + 0.5, -2.09, 4.15), (x + 0.5, -2.09, 4.4), (x - 0.5, -2.09, 4.4)], [(x + 0.35, -2.09, 4.4), (x + 0.5, -2.09, 4.4), (x + 0.5, -2.09, 5.4), (x + 0.35, -2.09, 5.4)]], GELAP)
    for a, b, c, e in ((0.4, 1.0, 0.0, 8.2), (0.4, 11.0, 7.6, 8.2), (10.4, 11.0, 0.0, 8.2)):
        balok(R, 'd', a, b, c, e, 0, 0.9, 'plastik_merah', punggung=False)
    # dinding panjat di sisi kanan
    W = (6.6, 7.2, -2.0, 6.8)
    v = [(6.6, -1.6, 0), (6.6, 4.4, 0), (7.4, 4.4, 5.0), (7.4, -1.6, 5.0), (6.8, 4.4, 8.4), (6.8, -1.6, 8.4)]
    jala(v, [[0, 1, 2, 3], [3, 2, 4, 5], [0, 3, 5], [1, 4, 2]], 'kayu_pinus')
    rd = random.Random(5)
    for i in range(34):
        z = rd.uniform(0.6, 7.9)
        x = 6.6 + 0.8 * z / 5 if z < 5 else 7.4 - 0.6 * (z - 5) / 3.4
        y = rd.uniform(-1.3, 4.1)
        kotak(x - 0.02, x + 0.1, y - 0.12, y + 0.12, z - 0.1, z + 0.1, rd.choice(['plastik_merah', 'plastik_biru', 'bunga_kuning', 'plastik_hijau']))
    jangkar(R, 0.2, 8.4, 'plastik_biru', 'bunga_kuning', 'plastik_hijau')
    papan(R, 'd', 5.7, 8.25, 6.4, 1.3, 'KUAT', 'plastik_merah', 'cat_putih', 0.9, 0.7)
    zr = atap_datar(R, 8.6, 'cat_arang', 0.5)
    # halter raksasa di atap
    for sx in (-1, 1):
        for k, r in ((1.7, 1.0), (2.05, 0.75)):
            jala([(sx * k + dx * sx, 2.6 + r * math.cos(math.pi * i / 6), zr + 1.25 + r * math.sin(math.pi * i / 6)) for dx in (0, 0.32) for i in range(12)],
                 [[i, (i + 1) % 12, 12 + (i + 1) % 12, 12 + i][::sx] for i in range(12)] + [list(range(12, 24))[::sx], list(range(12))[::-sx]], 'baja_hitam')
    beam((-2.6, 2.6, zr + 1.25), (2.6, 2.6, zr + 1.25), 0.2, 0.2, 'stainless')
    for x in (-0.9, 0.9):
        kotak(x - 0.15, x + 0.15, 2.4, 2.8, zr, zr + 1.15, 'cat_arang', bawah=False)
    ac_atap(-4.4, 5.2, zr, 1.8, 1.2, 1.1, 1)
    deret_jendela(R, 'i', 3, 0, 2, 4.2, 1.8, 1.2, 1.8, None); deret_jendela(R, 'b', 4, 0, 2, 4.2, 1.8, 1.0, 2.0, None)
    pintu(R, 'd', 11.9, 0.05, 1.3, 2.4, 'plastik_merah', 'cat_putih')
    # palang latihan luar
    lantai((-7.3, -1.8, -7.3, -3.6), 'ubin_tegel_merah')
    for x in (-6.6, -4.6, -2.6):
        tiang(x, -5.4, 0, 2.6, 0.12, 'bunga_kuning')
    beam((-6.6, -5.4, 2.55), (-2.6, -5.4, 2.55), 0.1, 0.1, 'bunga_kuning')
    parkir(-0.8, 7.2, -7.4, -3.6, 3)
    mobil(3.2, -5.5, LT + 0.04, 180, 'cat_putih')
    pohon(-6.6, -2.9, 4.6, 0.9, 'daun_hijau', 2, 2, gumpalan=1)


@aset('studio_konten', 'Studio Konten', N, 1, 1, 5_800_000_000, ('minimalis', 'industrial'), ['influencer', 'media', 'studio'], el=22, az=28)
def studio_konten():
    pelataran(1, 1, 'ubin_abu_60')
    # tiga kotak warna bertumpuk dan bergeser
    A, B, D = (-6.8, 5.2, -1.6, 6.6), (-4.6, 7.0, -3.0, 5.4), (-6.8, 1.6, -2.2, 5.8)
    massa(A, 0, 3.6, 'cat_putih'); kotak(*B, 3.6, 7.4, 'cat_kuning'); kotak(*D, 7.4, 11.0, 'plastik_biru')
    etalase(A, 'd', 0.6, 9.4, 0.1, 3.1, 5, 'baja_hitam', 3, 'kain_terakota')
    # bukaan berbingkai cembung
    def layar_jendela(R, u0, u1, z0, z1, m, dlm='kain_biru'):
        for a, b, c, e in ((u0 - 0.3, u0, z0 - 0.3, z1 + 0.3), (u1, u1 + 0.3, z0 - 0.3, z1 + 0.3), (u0, u1, z0 - 0.3, z0), (u0, u1, z1, z1 + 0.3)):
            balok(R, 'd', a, b, c, e, 0, 0.5, m, punggung=False)
        bidang(R, 'd', u0, u1, z0, z1, 0.05, dlm); bidang(R, 'd', u0, u1, z0, z1, 0.12, 'kaca_bening')
    layar_jendela(B, 0.9, 4.6, 4.5, 6.6, 'cat_putih'); layar_jendela(D, 4.6, 7.8, 8.2, 10.2, 'cat_putih')
    # videotron kecil dengan tombol putar
    balok(B, 'd', 5.6, 11.2, 4.1, 7.1, 0, 0.45, 'baja_hitam', punggung=False)
    bidang(B, 'd', 5.8, 11.0, 4.3, 6.9, 0.5, 'layar')
    o = (-4.6 + 8.4, -3.0 - 0.56)
    bidang2([[(o[0] - 0.55, o[1], 4.85), (o[0] + 0.85, o[1], 5.6), (o[0] - 0.55, o[1], 6.35)]], 'lampu_putih')
    bidang(B, 'd', 6.0, 10.8, 4.42, 4.54, 0.55, 'plastik_merah')
    # lampu cincin raksasa di atap
    zr = atap_datar(D, 11.0, 'plastik_biru', 0.4)
    c, r, w = (-2.6, 0.2, zr + 2.0), 1.5, 0.32
    for off, m, rr, ww in ((0.0, 'lampu_putih', r, w), (0.14, 'cat_putih', r + 0.05, w + 0.1)):
        q = [2 * math.pi * i / 18 for i in range(18)]
        v = [(c[0] + k * math.cos(t), c[1] + off + dy, c[2] + k * math.sin(t)) for k, dy in ((rr - ww, 0), (rr, 0), (rr, 0.14), (rr - ww, 0.14)) for t in q]
        jala(v, [[a * 18 + i, a * 18 + (i + 1) % 18, ((a + 1) % 4) * 18 + (i + 1) % 18, ((a + 1) % 4) * 18 + i][::-1] for a in range(4) for i in range(18)], m)
    tiang(c[0], c[1] + 0.2, zr, zr + 0.6, 0.16, 'baja_hitam')
    zb = atap_datar((1.6, 7.0, -3.0, 5.4), 7.4, 'cat_kuning', 0.5, 0.25, 'dek_kayu')
    meja_payung(4.4, -0.4, zb, 1.2, 'kain_terakota'); perdu(6.2, 3.8, 0.6, 'daun_hijau', 3, zb, 'cat_putih')
    papan(A, 'd', 5.0, 3.0, 5.4, 0.6, 'KONTEN', 'cat_arang', 'cat_putih', 0.15, 0.7)
    for s, Q, z in (('a', B, 4.4), ('i', D, 8.2), ('i', A, 1.0), ('a', A, 1.0)):
        for u in (2.4, 5.8):
            jendela(Q, s, u, z, 1.7, 1.7, None)
    deret_jendela(A, 'b', 3, 0, 1, 3, 1.8, 1.4, 1.2, None); deret_jendela(D, 'b', 2, 7.4, 1, 3, 1.8, 1.4, 1.2, None)
    tiang(6.4, -2.6, 0, 3.6, 0.3, 'baja_hitam'); tiang(6.4, 4.8, 0, 3.6, 0.3, 'baja_hitam')
    jangkar(A, 0.2, 3.4, 'kayu_oak')
    # sudut swafoto: dinding sayap warna
    kotak(-7.2, -3.6, -6.4, -6.0, 0, 3.0, 'cat_putih', bawah=False)
    for sx in (-1, 1):
        for k in range(4):
            bidang2([[(-5.4 + sx * 0.2, -6.44, 1.0 + k * 0.22), (-5.4 + sx * 0.2, -6.44, 1.2 + k * 0.3), (-5.4 + sx * (1.5 - k * 0.12), -6.44, 1.75 + k * 0.32), (-5.4 + sx * (1.35 - k * 0.12), -6.44, 1.45 + k * 0.3)][::sx]],
                    ('plastik_merah', 'bunga_kuning', 'plastik_hijau', 'plastik_biru')[k])
    parkir(-1.6, 4.6, -7.4, -3.8, 2); mobil(0.0, -5.6, LT + 0.04, 180, 'cat_putih')
    rumput_petak((4.9, 7.4, -7.3, -4.0), tepi='beton_halus'); palem(6.1, -5.6, 5.4, 1.2, 2, daun=7)


# ==================================================================== blok besar

@aset('pasar_tradisional', 'Pasar Tradisional', N, 2, 2, 9_000_000_000, ('kampung', 'tropis'), ['pasar', 'belanja'], el=30, az=28)
def pasar():
    pelataran(2, 2, 'paving')
    # empat los beratap pelana berjajar, bubungan ke belakang
    warna = ['plastik_merah', 'plastik_biru', 'plastik_hijau', 'bunga_kuning', 'kain_terakota']
    rd = random.Random(21)
    kotak(-14.4, 14.4, -6.6, 13.4, 0, 0.25, 'beton_halus', bawah=False)
    for i in range(4):
        cx = -10.8 + i * 7.2
        R = (cx - 3.4, cx + 3.4, -6.0, 12.8)
        top = pelana(R, 4.2, 30, 'genteng_tanah', 'y', 0.45, None, 'kayu_putih')
        # kepala ampig: kisi kayu dan lubang angin
        bidang2([[(cx + 3.3, -5.7, 4.25), (cx, -5.7, 6.1), (cx - 3.3, -5.7, 4.25)]], ('cat_hijau_sage', 'cat_kuning')[i % 2])
        bidang2([[(cx - 3.3, 12.6, 4.25), (cx, 12.6, 6.1), (cx + 3.3, 12.6, 4.25)]], ('cat_hijau_sage', 'cat_kuning')[i % 2])
        # jambul ventilasi
        kotak(cx - 0.8, cx + 0.8, -3.0, 10.0, top - 0.5, top + 0.55, 'kayu_jati', bawah=False)
        for sx in (-1, 1):
            bidang2([[(cx + sx * 1.3, -3.4, top + 0.45), (cx + sx * 1.3, 10.4, top + 0.45), (cx, 10.4, top + 1.05), (cx, -3.4, top + 1.05)][::sx]], 'genteng_tanah')
        for y in (-5.6, 3.4, 12.4):
            for sx in (-1, 1):
                if sx < 0 or i == 3:
                    tiang(cx + sx * 3.4, y, 0.25, 4.2, 0.36, 'cat_putih')
        # lapak dan dagangan
        for j in range(4):
            y = -4.6 + j * 4.5
            for sx in (-1, 1):
                if j % 2 == 0:
                    kotak(cx + sx * 1.9 - 0.8, cx + sx * 1.9 + 0.8, y, y + 7.6, 0.25, 1.1, 'kayu_pinus' if (i + j // 2) % 2 else 'cat_putih', bawah=False)
                m = rd.choice(['bunga_merah', 'bunga_kuning', 'daun_muda', 'daun_hijau', 'kain_terakota'])
                for k in range(6):
                    gumpal(0.23, (cx + sx * (1.6 + 0.6 * (k % 2)), y + 0.4 + (k // 2) * 0.6, 1.2), m, (1.2, 1.1, 0.8), 0, seed=k + j)
    # gapura masuk beratap limas
    G = (-4.2, 4.2, -9.6, -6.2)
    for x in (-3.7, 3.7):
        for y in (-9.2, -6.6):
            kotak(x - 0.45, x + 0.45, y - 0.4, y + 0.4, 0, 5.2, 'bata_merah', bawah=False)
    kotak(-4.4, 4.4, -9.8, -6.0, 5.2, 5.6, 'cat_putih')
    limas((-4.2, 4.2, -9.6, -6.2), 5.7, 34, 'genteng_tanah', 0.9)
    papan((-4.2, 4.2, -10.6, -9.4), 'd', 4.2, 3.0, 7.4, 1.7, 'PASAR', 'plastik_hijau', 'cat_putih', 0.15, 0.68)
    # lapak payung di halaman
    for i, (x, y) in enumerate(((-13.0, -9.4), (-9.6, -10.6), (9.2, -9.6), (12.6, -11.0), (6.8, -12.6))):
        w = warna[i % 5]
        kotak(x - 0.9, x + 0.9, y - 0.6, y + 0.6, 0, 0.85, 'kayu_pinus', bawah=False)
        serpih(silinder(x, y, 0, 0.06, 2.6, 'baja_putih', 4)); silinder(x, y, 2.3, 1.7, 0.6, w, 8, 0.05)
        for k in range(3):
            gumpal(0.26, (x - 0.5 + k * 0.5, y, 0.95), rd.choice(['bunga_merah', 'bunga_kuning', 'daun_muda']), (1, 1, 0.7), 0, seed=k)
    # bidang jangkar di dalam atap (tertutup genteng) agar buah kecil hilang di LOD2
    for i, m in enumerate(('bunga_merah', 'bunga_kuning', 'daun_muda', 'daun_hijau', 'kain_terakota')):
        lantai((-14.0, 14.0, -6.0, 13.0), m, 0.1 + i * 0.02)
    # parkir pikap dan becak barang
    lantai((-15.2, 15.2, -15.4, -13.8), 'aspal')
    mobil(-11.0, -14.5, LT + 0.05, 90, 'cat_putih', True); mobil(3.5, -14.5, LT + 0.05, 90, 'plastik_biru', True)
    pohon(-14.2, -12.2, 5.6, 1.4, 'daun_hijau', 1, 1, gumpalan=1); pohon(14.3, -7.6, 5.6, 1.2, 'daun_tua', 2, 1, gumpalan=1)


@aset('supermarket', 'Supermarket', N, 2, 2, 28_000_000_000, ('minimalis',), ['belanja', 'toko'], el=30, az=30)
def supermarket():
    pelataran(2, 2, 'aspal')
    R = (-14.6, 14.6, -0.6, 15.0)
    massa(R, 0, 7.0, 'cat_putih')
    # atap gerigi berkaca (cahaya utara)
    for i in range(4):
        x0 = -13.6 + i * 6.8
        v = [(x0, 1.6, 7.0), (x0 + 6.6, 1.6, 7.0), (x0 + 6.6, 14.2, 7.0), (x0, 14.2, 7.0), (x0, 1.6, 9.2), (x0, 14.2, 9.2)]
        jala(v, [[4, 1, 2, 5], [0, 1, 4], [2, 3, 5]], 'atap_spandek')
        bidang2([[(x0 - 0.05, 14.0, 7.6), (x0 - 0.05, 1.8, 7.6), (x0 - 0.05, 1.8, 9.0), (x0 - 0.05, 14.0, 9.0)]], 'kaca_bening')
        bidang2([[(x0, 14.2, 7.0), (x0, 1.6, 7.0), (x0, 1.6, 9.2), (x0, 14.2, 9.2)]], GELAP)
    atap_datar(R, 7.0, 'cat_putih', 0.8)
    # muka: gerbang lengkung, etalase, dan pita merah
    etalase(R, 'd', 0.8, 9.2, 0.2, 3.6, 5, 'aluminium', None, 'kain_krem'); etalase(R, 'd', 20.0, 28.4, 0.2, 3.6, 5, 'aluminium', None, 'kain_krem')
    balok(R, 'd', 0, 29.2, 4.0, 4.5, 0, 1.6, 'plastik_merah', punggung=False)
    n = 12
    luar = [(5.2 * math.cos(math.pi * i / n), 3.4 + 5.6 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    v = [(x, y, z) for y in (-2.6, 0.2) for x, z in [(5.2, 0)] + luar + [(-5.2, 0)]]
    k = n + 3
    jala(v, [list(range(k))[::-1]] + [[i, i + 1, k + i + 1, k + i] for i in range(k - 1)], 'plastik_merah')
    dal = [(4.3 * math.cos(math.pi * i / n), 3.4 + 4.6 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for off, m in ((0.05, GELAP), (0.12, 'kaca_bening')):
        bidang2([[(x, -2.6 - off, z) for x, z in [(-4.3, 0.1), (4.3, 0.1)] + dal]], m)
    for x in (-2.6, -0.9, 0.9, 2.6):
        kotak(x - 0.07, x + 0.07, -2.82, -2.72, 0.1, 4.9, 'aluminium')
    kotak(-4.3, 4.3, -2.84, -2.74, 2.8, 3.0, 'aluminium')
    papan((-4.6, 4.6, -2.9, -2.6), 'd', 4.6, 4.9, 9.2, 1.7, 'SWALAYAN', 'cat_putih', 'plastik_merah', 0.15, 0.62)
    # keranjang belanja raksasa sebagai ikon di sudut
    c = (11.0, 0.9)
    tiang(c[0], c[1], 7.0, 9.4, 0.5, 'aluminium')
    P = [(c[0] - 1.5, c[1] - 1.0), (c[0] + 1.5, c[1] - 1.0), (c[0] + 1.5, c[1] + 1.0), (c[0] - 1.5, c[1] + 1.0)]
    Q = [(c[0] + (x - c[0]) * 1.35, c[1] + (y - c[1]) * 1.35) for x, y in P]
    prisma(P, 9.4, 11.4, 'plastik_merah', Q, atas=False, bawah=True)
    for x, m, h in ((-0.9, 'plastik_hijau', 1.0), (0.1, 'bunga_kuning', 1.5), (1.0, 'plastik_biru', 0.8)):
        kotak(c[0] + x - 0.45, c[0] + x + 0.45, c[1] - 0.6, c[1] + 0.6, 10.4, 11.4 + h, m, bawah=False)
    for s in 'ai':
        for u in (3, 7.5, 12):
            bidang(R, s, u - 1.6, u + 1.6, 4.6, 6.0, 0.05, GELAP); bidang(R, s, u - 1.6, u + 1.6, 4.6, 6.0, 0.1, 'kaca_bening')
            bidang(R, s, u - 1.6, u + 1.6, 0.6, 3.6, 0.06, 'plastik_merah' if u == 7.5 else 'cat_abu')
    for u in (6, 14, 22):
        pintu_gulung(R, 'b', u, 0.1, 4.0, 3.6, 'aluminium')
    # parkir
    parkir(-15.0, -5.8, -15.2, -10.6, 4, None); parkir(5.8, 15.0, -15.2, -10.6, 4, None)
    parkir(-15.0, -5.8, -7.6, -3.4, 4, None); parkir(5.8, 15.0, -7.6, -3.4, 4, None)
    for x, y, r, m in ((-13.8, -12.9, 180, 'cat_putih'), (-9.2, -12.9, 180, 'plastik_biru'), (7.0, -12.9, 180, 'cat_arang'), (13.8, -5.4, 0, 'plastik_merah'), (-7.0, -5.4, 0, 'cat_putih')):
        mobil(x, y, LT + 0.04, r, m)
    lantai((-2.2, 2.2, -15.2, -2.8), 'paving')
    for i in range(7):
        lantai((-1.9 + i * 0.6, -1.6 + i * 0.6, -9.8, -8.4), 'cat_putih', LT + 0.06)
    for x in (-3.8, 3.8):
        rumput_petak((x - 1.2, x + 1.2, -15.0, -11.0), tepi='beton_halus'); pohon(x, -13.0, 5.6, 1.3, 'daun_hijau', int(x), 1, gumpalan=2)
    jangkar(susut(R, 1), 0.3, 6.5, 'aluminium')


@aset('bioskop', 'Bioskop', N, 2, 2, 45_000_000_000, ('klasik', 'industrial'), ['bioskop', 'hiburan'], el=24, az=30)
def bioskop():
    pelataran(2, 2, 'ubin_abu_60')
    # tiga studio berundak di belakang lobi
    for i, (x0, x1, h) in enumerate(((-14.8, -5.2, 12.0), (-5.0, 5.0, 14.4), (5.2, 14.8, 12.0))):
        S = (x0, x1, 0.6, 15.0)
        massa(S, 0, h, ('cat_arang', 'cat_terakota', 'cat_arang')[i])
        for k in range(5):
            u = 0.9 + k * (x1 - x0 - 1.8) / 4
            sirip(S, 'b', u, 0, h, 0.5, 0.4, ('cat_arang', 'cat_terakota', 'cat_arang')[i])
        z = atap_datar(S, h, ('cat_arang', 'cat_terakota', 'cat_arang')[i], 0.6)
        ac_atap((x0 + x1) / 2, 9.0, z, 3.6, 2.4, 1.7)
        ac_atap((x0 + x1) / 2, 4.6, z, 3.6, 2.4, 1.7)
    for s, S in (('i', (-14.8, -5.2, 0.6, 15.0)), ('a', (5.2, 14.8, 0.6, 15.0))):
        for k in range(4):                                                  # panel poster film di dinding samping
            bidang(S, s, 1.0 + k * 3.4, 3.6 + k * 3.4, 2.0, 6.2, 0.08, ('plastik_merah', 'plastik_biru', 'bunga_kuning', 'plastik_hijau')[k])
    # lobi kaca
    L = (-13.0, 13.0, -6.2, 0.6)
    massa(L, 0, 7.6, 'kain_biru')
    for s in 'dai':
        bidang(L, s, 0.2, panjang(L, s) - 0.2, 0.2, 7.2, 0.12, 'kaca_bening')
        garis_kisi([tuple(p) for p in _sudut(L, s, 0.2, 7.2)], 10 if s == 'd' else 3, 2, 0.16, 'kuningan', 99, 0.18)
    kotak(-13.8, 13.8, -7.2, 0.6, 7.3, 8.4, 'cat_putih')
    for i in range(44):                                                     # lampu bohlam tepi kanopi
        kotak(-13.6 + i * 0.625, -13.4 + i * 0.625, -7.32, -7.2, 7.4, 7.6, 'lampu_hangat')
    # marquee tengah dan layar poster
    M = (-6.0, 6.0, -8.4, -7.2)
    kotak(*M, 6.0, 9.4, 'plastik_merah'); bidang(M, 'd', 0.4, 11.6, 6.4, 9.0, 0.06, 'lampu_putih')
    tulis('BIOSKOP', 1.7, (0, -8.5, 7.7), 'cat_arang')
    for i, m in enumerate(('plastik_biru', 'bunga_kuning', 'plastik_hijau', 'plastik_merah')):
        x = (-11.4, -8.6, 8.6, 11.4)[i]
        kotak(x - 1.1, x + 1.1, -6.9, -6.5, 1.0, 4.6, 'baja_hitam'); bidang2([[(x - 0.95, -6.94, 1.15), (x + 0.95, -6.94, 1.15), (x + 0.95, -6.94, 4.45), (x - 0.95, -6.94, 4.45)]], m)
        gumpal(0.5, (x, -7.0, 3.2), 'cat_krem', (1, 0.12, 1), 0)
    # menara tegak seni deko
    T = (6.6, 9.2, -8.0, -5.4)
    massa(T, 0, 19.0, 'cat_krem')
    for k, (g0, h) in enumerate(((0.35, 20.2), (0.7, 21.2))):
        kotak(*susut(T, g0), 19.0 if k == 0 else 20.2, h, 'cat_krem', bawah=False)
    for u in (0.35, 2.25):
        sirip(T, 'd', u, 8.6, 18.8, 0.22, 0.25, 'kuningan')
    for i, c in enumerate('CITRA'):
        tulis(c, 1.35, (7.9, -8.08, 17.6 - i * 1.95), 'plastik_merah')
    # rol film di atas marquee
    for x, r in ((-3.6, 1.7), (0.4, 1.25)):
        q = [2 * math.pi * i / 16 for i in range(16)]
        jala([(x + r * math.cos(t), y, 9.4 + r + r * math.sin(t)) for y in (-8.1, -7.6) for t in q], [list(range(16)), list(range(16, 32))[::-1]] + [[i, 16 + i, 16 + (i + 1) % 16, (i + 1) % 16] for i in range(16)], 'baja_hitam')
        for k in range(5):
            a = 2 * math.pi * k / 5 + 0.3
            bidang2([[(x + r * 0.55 * math.cos(a) + r * 0.24 * math.cos(t), -8.14, 9.4 + r + r * 0.55 * math.sin(a) + r * 0.24 * math.sin(t)) for t in [math.pi * j / 4 for j in range(8)]]], 'lampu_hangat')
    # pelataran depan
    for i in range(3):
        lantai((-11.5 + i * 9, -6.5 + i * 9, -14.6, -9.6), 'ubin_tegel_merah')
    for i, x in enumerate((-13.6, -4.6, 4.6, 13.6)):
        semak(x - 1.0, x + 1.0, -13.6, -11.6, h=0.6, pot='granit_abu'); pohon(x, -12.6, 6.0, 1.7, ('daun_hijau', 'daun_tua')[i % 2], i, 1, gumpalan=2)
    jangkar((-14, 14, 1.2, 14.4), 0.2, 11.6, 'lampu_hangat', 'cat_krem')


def _sudut(R, s, z0, z1):
    """Empat sudut sisi s (kiri bawah, kanan bawah, kanan atas, kiri atas dari luar)."""
    from city_kit import rangka
    o, e, n, L = rangka(R, s)
    up = Vector((0, 0, 1))
    return [o + up * z0, o + e * L + up * z0, o + e * L + up * z1, o + up * z1]


@aset('hotel_bintang5', 'Hotel Bintang Lima', N, 2, 2, 480_000_000_000, ('klasik', 'tropis'), ['hotel', 'wisata', 'mewah'], el=15, az=30)
def hotel5():
    from city_kit import besar, sabuk
    pelataran(2, 2, 'marmer_putih')
    P = (-14.6, 14.6, -6.4, 14.6)
    massa(P, 0, 7.6, 'marmer_putih')
    for s in 'dai':
        L = panjang(P, s)
        n = 9 if s == 'd' else 6
        for i in range(n):
            u = L * (i + 0.5) / n
            bidang(P, s, u - 1.05, u + 1.05, 0.5, 6.0, 0.05, GELAP); bidang(P, s, u - 1.05, u + 1.05, 0.5, 6.0, 0.12, 'kaca_bening')
    pelat(P, 6.7, 0.5, 0.4, 'kuningan')
    zp = atap_datar(P, 7.6, 'marmer_putih', 0.8, 0.4, 'dek_kayu')
    # menara: busur cekung menghadap depan (denah sabit)
    def busur(r, a0, a1, n, c=(0, -19.0)):
        return [(c[0] + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), c[1] + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    dpn, blk = busur(20.0, 122, 58, 3), busur(30.6, 66, 114, 2)
    nd, na = 3, 3 + 1 + 2                                                   # jumlah sisi depan; indeks sisi ujung kiri
    pts = dpn + [(p[0], min(p[1], 13.0)) for p in blk]
    fh, z0, n = 3.4, 7.6, 20
    top = z0 + n * fh
    # tiap lantai: pelat menerus; kaca di belakangnya
    dalam = [(x, y) for x, y in pts]
    prisma(dalam, z0, top, 'kain_biru', lepas=False)
    muka = [(dalam[i], dalam[i + 1]) for i in range(len(dalam) - 1)] + [(dalam[-1], dalam[0])]
    def luar(a, b, k):
        d = (Vector(b) - Vector(a)).normalized()
        return Vector((d.y, -d.x)) * k
    for a, b in muka:
        o = luar(a, b, 0.12)
        bidang2([[(a[0] + o.x, a[1] + o.y, z0), (b[0] + o.x, b[1] + o.y, z0), (b[0] + o.x, b[1] + o.y, top), (a[0] + o.x, a[1] + o.y, top)]], 'kaca_bening')
    pj = {True: 0.95, False: 0.3}
    rd = random.Random(55)
    for i in range(n):
        z = z0 + i * fh
        polys, tutup = [], []
        for k, (a, b) in enumerate(muka):
            depan = k < nd
            if k in (nd, na):
                continue
            o = luar(a, b, pj[depan])
            A, B = (a[0] + o.x, a[1] + o.y), (b[0] + o.x, b[1] + o.y)
            h = 1.05 if depan else 1.3
            polys.append([(*A, z), (*B, z), (*B, z + h), (*A, z + h)])
            if depan:
                tutup.append([(*A, z + h), (*B, z + h), (*b, z + h), (*a, z + h)])
        bidang2(polys + tutup, 'cat_krem')
        for k, (a, b) in enumerate(muka[:nd]):                              # sekat balkon dan pot
            o = luar(a, b, 0.85)
            for t in (0.25, 0.5, 0.75):
                x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
                bidang2([[(x, y, z + 1.05), (x + o.x, y + o.y, z + 1.05), (x + o.x, y + o.y, z + 2.6), (x, y, z + 2.6)]], 'cat_krem')
            if rd.random() < 0.7:
                t = rd.uniform(0.1, 0.9)
                perdu(a[0] + (b[0] - a[0]) * t + o.x * 0.8, a[1] + (b[1] - a[1]) * t + o.y * 0.8, 0.42, rd.choice(['daun_hijau', 'daun_muda']), i, z + 0.85, None, 0)
    # dinding ujung berpita emas
    for k in (nd, na):
        a, b = muka[k]
        o, d = luar(a, b, 0.7), (Vector(b) - Vector(a))
        c = [(a[0] + o.x, a[1] + o.y), (b[0] + o.x, b[1] + o.y), (b[0] - o.x, b[1] - o.y), (a[0] - o.x, a[1] - o.y)]
        c = [(x, max(y, -5.4)) for x, y in c]
        prisma(c, z0, top + 2.2, 'cat_krem')
        e = luar(a, b, 0.8)
        for t in (0.3, 0.6):
            p, q = Vector(a) + d * t, Vector(a) + d * (t + 0.1)
            bidang2([[(p.x + e.x, p.y + e.y, z0 + 1), (q.x + e.x, q.y + e.y, z0 + 1), (q.x + e.x, q.y + e.y, top + 1), (p.x + e.x, p.y + e.y, top + 1)]], 'kuningan')
    jangkar((-6, 6, 4.0, 10.0), z0, top, 'daun_hijau', 'daun_muda')
    # mahkota: restoran atap dan limasan bertumpang
    prisma(besar(pts, 0.5), top, top + 0.8, 'cat_krem', lepas=False)
    K = (-6.2, 6.2, 3.6, 10.4)
    massa(K, top + 0.8, top + 4.4, GELAP);
    for s in 'dabi':
        bidang(K, s, 0, panjang(K, s), top + 0.9, top + 4.2, 0.12, 'kaca_bening')
    z, B = limas(K, top + 4.6, 24, 'genteng_beton', 1.3, 'kuningan', 'kayu_jati', potong=1.8, jurai=False)
    limas(susut(B, 0.4), z + 0.5, 48, 'genteng_beton', 0.4, 'kuningan', 'kayu_jati', jurai=False)
    # serambi kedatangan beratap limasan
    for x in (-5.4, -1.8, 1.8, 5.4):
        kotak(x - 0.45, x + 0.45, -12.2, -11.3, 0, 5.4, 'marmer_putih', bawah=False)
    kotak(-6.6, 6.6, -12.8, -6.4, 5.4, 6.2, 'kuningan')
    limas((-6.4, 6.4, -12.6, -6.4), 6.3, 30, 'genteng_beton', 0.8, 'kuningan', jurai=False)
    tulis('GRAHA SAGARA', 0.55, (0, -12.86, 5.8), 'cat_arang')
    # kolam dak podium dan air mancur
    kotak(8.4, 13.6, -5.2, 2.0, zp, zp + 0.4, 'ubin_putih_60', bawah=False); lantai((8.8, 13.2, -4.8, 1.6), 'air', zp + 0.44)
    kotak(-13.6, -8.6, -5.4, -3.4, zp, zp + 0.8, 'daun_hijau', bawah=False)
    silinder(0, -14.2, 0, 1.3, 0.45, 'marmer_putih', 12); silinder(0, -14.2, 0.45, 1.1, 0.03, 'air', 12); silinder(0, -14.2, 0.4, 0.5, 1.2, 'air', 8, 0.1)
    lantai((-15.2, 15.2, -12.8, -7.0), 'granit_abu')
    for x0, x1 in ((-15.2, -3.0), (3.0, 15.2)):
        rumput_petak((x0, x1, -15.4, -13.2), tepi='marmer_putih')
    for i, x in enumerate((-13.6, -9.4, 9.4, 13.6)):
        if abs(x) < 12:
            palem(x, -13.6, 8.4, 1.8, i, daun=8)
        else:
            perdu(x, -14.2, 0.85, 'daun_tua', i, 0.2)
    mobil(-9.6, -9.4, LT + 0.05, 90, 'cat_arang', True)


@aset('resor_tropis', 'Resor Tropis', N, 2, 2, 36_000_000_000, ('tropis', 'kampung'), ['hotel', 'wisata', 'resor'], el=34, az=30)
def resor():
    pelataran(2, 2, 'rumput', 'batu_alam')
    # laguna berliku
    pts = [(9.8 * math.cos(t) * (1 + 0.16 * math.sin(3 * t + 0.6)), -2.4 + 5.0 * math.sin(t) * (1 + 0.14 * math.cos(2 * t))) for t in [2 * math.pi * i / 20 for i in range(20)]]
    from city_kit import besar
    prisma([(-2.0 + (x + 2.0) * 1.0, y) for x, y in besar(pts, 1.1)], 0, 0.22, 'pasir', lepas=False)
    prisma(besar(pts, 0.3), 0.1, 0.32, 'batu_alam', lepas=False)
    prisma(pts, 0.2, 0.36, 'air', lepas=False)
    # pulau bar beratap alang-alang
    silinder(2.4, -2.2, 0, 1.9, 0.6, 'dek_kayu', 12)
    silinder(2.4, -2.2, 0.6, 1.1, 1.0, 'bambu', 10); serpih(silinder(2.4, -2.2, 0.6, 0.12, 2.6, 'kayu_jati', 4))
    silinder(2.4, -2.2, 2.7, 2.5, 2.0, 'atap_sirap', 12, 0.15)
    kotak(2.0, 2.8, -7.6, -3.8, 0.4, 0.55, 'dek_kayu')
    # bangunan utama: dua sayap balkon dan lobi joglo
    for a, b in ((-15.0, -4.6), (4.6, 15.0)):
        R = (a, b, 8.6, 14.6)
        massa(R, 0, 6.8, 'cat_krem')
        for k in (0, 1):
            for j in range(3):
                u = 1.9 + j * 3.3
                bidang(R, 'd', u - 1.2, u + 1.2, 0.4 + k * 3.4, 2.7 + k * 3.4, 0.05, GELAP); bidang(R, 'd', u - 1.2, u + 1.2, 0.4 + k * 3.4, 2.7 + k * 3.4, 0.1, 'kaca_bening')
        kotak(a, b, 7.2, 8.6, 3.2, 3.42, 'dek_kayu'); kotak(a, b, 7.2, 7.3, 3.42, 4.3, 'kayu_jati', bawah=False)
        kotak(a, b, 7.0, 8.6, 0, 0.35, 'dek_kayu', bawah=False)
        for x in (a + 0.2, b - 0.2):
            tiang(x, 7.3, 0, 6.8, 0.26, 'kayu_jati')
        limas((a, b, 7.2, 14.6), 6.8, 32, 'atap_sirap', 0.35, 'kayu_jati')
        deret_jendela(R, 'b', 3, 0, 2, 3.4, 1.4, 1.2, 1.0, None)
    J = (-4.4, 4.4, 5.2, 13.6)
    kotak(-4.8, 4.8, 4.8, 14.0, 0, 0.5, 'batu_alam', bawah=False)
    for x in (-3.9, -1.4, 1.4, 3.9):
        for y in (5.6, 13.2):
            tiang(x, y, 0.5, 4.6, 0.3, 'kayu_jati')
    kotak(-2.2, 2.2, 8.4, 11.6, 0.5, 5.0, 'kayu_jati', bawah=False)
    z, B = limas(J, 4.6, 20, 'atap_sirap', 1.0, 'kayu_jati', potong=1.9, jurai=False)
    limas(susut(B, 0.1), z + 0.1, 52, 'atap_sirap', 0.15, None, None, jurai=False)
    # vila di tepi air
    for i, (x, y) in enumerate(((-12.4, -11.6), (-6.2, -12.6), (12.2, -10.8))):
        V = persegi(x, y, 3.8, 3.8)
        kotak(*susut(V, -0.7), 0, 0.6, 'dek_kayu', bawah=False)
        massa(V, 0.6, 3.2, 'bambu')
        bidang(V, 'd' if i == 2 else 'b', 0.7, 3.1, 0.7, 2.7, 0.05, 'kain_krem')
        bidang(V, 'd', 1.0, 2.8, 0.7, 2.7, 0.08, GELAP); bidang(V, 'd', 1.0, 2.8, 0.7, 2.7, 0.12, 'kaca_bening')
        limas(V, 3.3, 44, 'atap_sirap', 0.75, 'kayu_jati', jurai=False)
    # setapak, kursi jemur, payung
    for i in range(9):
        serpih(lantai((-1.0 + 0.5 * math.sin(i), 0.4 + 0.5 * math.sin(i), -15.2 + i * 0.85, -14.6 + i * 0.85), 'batu_alam', 0.15))
    for i, x in enumerate((-11.2, -9.4, 11.0, 12.6)):
        serpih(kotak(x - 0.35, x + 0.35, 3.0, 4.8, 0.25, 0.42, 'cat_putih', bawah=False))
    for x in (-10.3, 11.8):
        serpih(silinder(x, 3.9, 0, 0.06, 2.4, 'kayu_jati', 4)); silinder(x, 3.9, 2.2, 1.4, 0.6, 'atap_sirap', 8, 0.05)
    for i, (x, y, h) in enumerate(((-13.8, -5.6, 7.6), (-9.6, -8.0, 6.2), (4.4, -12.6, 8.0), (14.0, -3.8, 7.4))):
        palem(x, y, h, 2.2 if abs(x) < 13 else 1.5, i, daun=7)
    for i, (x, y) in enumerate(((-3.4, -13.8), (8.6, -14.0), (-15.0 + 0.9, -14.2), (14.4, -14.4))):
        perdu(x, y, 0.85, ('daun_muda', 'bunga_merah', 'daun_tua')[i % 3], i, 0.1, None, 0)


@aset('mal_kota', 'Mal Kota', N, 3, 3, 190_000_000_000, ('minimalis',), ['mal', 'belanja'], el=30, az=30)
def mal_kota():
    pelataran(3, 3, 'ubin_abu_60')
    # tiga balok bergeser mengapit atrium kaca
    A, B, D = (-22.6, -5.6, -8.6, 22.0), (5.6, 22.6, -12.0, 22.0), (-22.6, 22.6, 9.0, 23.0)
    massa(A, 0, 17.0, 'cat_putih'); massa(B, 0, 20.4, 'cat_terakota'); massa(D, 0, 18.6, 'cat_abu')
    # fasad kiri: pita kaca dan sirip kayu
    for z in (0.6, 6.0, 11.4):
        bidang(A, 'd', 1.0, 16.0, z, z + 3.6, 0.06, GELAP); bidang(A, 'd', 1.0, 16.0, z, z + 3.6, 0.14, 'kaca_bening')
        bidang(A, 'i', 14.0, 29.6, z, z + 3.6, 0.06, GELAP); bidang(A, 'i', 14.0, 29.6, z, z + 3.6, 0.14, 'kaca_bening')
    for i in range(12):
        sirip(A, 'd', 1.15 + i * 1.32, 5.2, 15.8, 0.36, 0.6, 'kayu_jati', atas=False)
    # fasad kanan: panel berlian timbul
    for i in range(5):
        for j in range(4):
            if (i + j) % 5 == 4:
                continue
            u, z = 2.2 + i * 3.15, 6.6 + j * 3.4
            o = (B[0] + u, B[2])
            p = [(o[0] - 1.4, o[1], z), (o[0], o[1], z - 1.55), (o[0] + 1.4, o[1], z), (o[0], o[1], z + 1.55)]
            c = (o[0], o[1] - 0.6, z)
            m = ('cat_kuning', 'cat_krem', 'cat_putih')[(i + j) % 3]
            bidang2([[p[k], p[(k + 1) % 4], c] for k in range(4)], m)
    etalase(B, 'd', 0.8, 16.2, 0.2, 4.0, 8, 'baja_hitam', None, 'kain_krem')
    bidang(B, 'a', 1.0, 20.0, 0.4, 4.0, 0.05, GELAP); bidang(B, 'a', 1.0, 20.0, 0.4, 4.0, 0.12, 'kaca_bening')
    for k in range(4):                                                      # spanduk besar di sisi kanan
        bidang(B, 'a', 2.5 + k * 5, 6.0 + k * 5, 6.5, 17.5, 0.1, ('plastik_merah', 'plastik_biru', 'bunga_kuning', 'plastik_hijau')[k])
    # atrium: dinding kaca dan atap lengkung
    T = (-5.6, 5.6, -7.0, 12.0)
    massa(T, 0, 15.0, 'kain_biru'); bidang(T, 'd', 0, 11.2, 0.2, 15.0, 0.12, 'kaca_bening')
    garis_kisi([(-5.6, -7.12, 0.2), (5.6, -7.12, 0.2), (5.6, -7.12, 15), (-5.6, -7.12, 15)], 5, 5, 0.16, 'baja_putih', 99, 0.06)
    n = 10
    q = [(-6.2 * math.cos(math.pi * i / n), 15.0 + 5.4 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    v = [(x, y, z) for y in (-8.2, 12.0) for x, z in q]
    jala(v, [[i, i + 1, n + 2 + i, n + 1 + i] for i in range(n)], 'kain_biru', 80)
    v2 = [(x * 1.03, y, 15.0 + (z - 15.0) * 1.03) for x, y, z in v]
    jala(v2, [[i, i + 1, n + 2 + i, n + 1 + i] for i in range(n)], 'kaca_bening', 80)
    bidang2([[(x, -7.05, z) for x, z in reversed(q)]], 'kain_biru')
    for i in (3, 5, 7):
        x, z = q[i][0] * 1.045, 15 + (q[i][1] - 15) * 1.045
        bidang2([[(x - 0.12, -8.2, z + 0.03), (x + 0.12, -8.2, z + 0.03), (x + 0.12, 12.0, z + 0.03), (x - 0.12, 12.0, z + 0.03)]], 'baja_putih')
    for y in (-8.05, -3.0, 2.0, 7.0):
        bidang2([[(q[i][0] * 1.05, y - 0.15, 15 + (q[i][1] - 15) * 1.05), (q[i + 1][0] * 1.05, y - 0.15, 15 + (q[i + 1][1] - 15) * 1.05),
                  (q[i + 1][0] * 1.05, y + 0.15, 15 + (q[i + 1][1] - 15) * 1.05), (q[i][0] * 1.05, y + 0.15, 15 + (q[i][1] - 15) * 1.05)] for i in range(n)], 'baja_putih')
    # kanopi masuk dan nama
    kotak(-7.4, 7.4, -14.6, -7.0, 4.6, 5.2, 'cat_putih')
    bidang2([[(-7.0, -7.2, 4.57), (7.0, -7.2, 4.57), (7.0, -14.2, 4.57), (-7.0, -14.2, 4.57)]], 'lampu_hangat')
    for x in (-6.4, 6.4):
        tiang(x, -13.8, 0, 4.6, 0.5, 'kayu_jati')
    tulis('MAL KOTA', 1.7, (0, -14.4, 6.2), 'plastik_merah'); kotak(-5.6, 5.6, -14.3, -14.1, 5.2, 5.4, 'baja_hitam')
    # videotron pojok
    kotak(-22.2, -14.6, -9.6, -8.6, 9.0, 15.6, 'baja_hitam'); bidang((-22.2, -14.6, -9.6, -8.6), 'd', 0.3, 7.3, 9.3, 15.3, 0.06, 'layar')
    tulis('DISKON', 1.3, (-18.4, -9.72, 13.4), 'bunga_kuning'); tulis('50%', 2.2, (-18.4, -9.72, 11.0), 'plastik_merah')
    # atap: parkir mobil, AC, panel surya
    za = atap_datar(A, 17.0, 'cat_putih', 0.9); zb = atap_datar(B, 20.4, 'cat_terakota', 0.9); zd = atap_datar((-22.6, 22.6, 12.0, 23.0), 18.6, 'cat_abu', 0.9, lantai='aspal')
    from city_kit import panel_surya
    for y in (-4.0, 3.0):
        panel_surya(-14.0, y, za, 10, 2, 1.4, 2.0)
    for i in range(3):
        ac_atap(9.6 + (i % 2) * 7, -4 + (i // 2) * 8, zb, 4.0, 2.6, 2.0)
    for i in range(12):
        serpih(lantai((-21.0 + i * 3.6, -20.8 + i * 3.6, 13.4, 18.0), 'cat_putih', zd + 0.05))
    for i, m in enumerate(('cat_putih', 'plastik_merah')):
        mobil(-19.0 + i * 14.4, 15.6, zd + 0.05, 180, m)
    for u in (8, 22, 36):
        pintu_gulung(D, 'b', u, 0.1, 6, 4.4, 'aluminium')
    # plaza depan
    lantai((-22.8, 22.8, -23.4, -18.6), 'aspal')
    for i in range(2):
        for sx in (-1, 1):
            x = sx * (11.6 + i * 7.4)
            semak(x - 1.7, x + 1.7, -17.4, -15.6, h=0.7, pot='granit_abu')
            pohon(x, -16.5, 7.4, 2.2, ('daun_hijau', 'daun_tua')[i % 2], i + sx, 1, gumpalan=1)
    silinder(0, -18.4, 0, 2.6, 0.5, 'granit_abu', 14); silinder(0, -18.4, 0.5, 2.3, 0.03, 'air', 14)
    for i, x in enumerate((-18,)):
        mobil(x, -21.0, LT + 0.04, 90, ('cat_putih', 'plastik_biru', 'cat_arang')[i], i == 1)
    jangkar(A, 0.3, 16.5, 'baja_putih')


@aset('mal_megah', 'Mal Megah', N, 4, 3, 620_000_000_000, ('minimalis', 'tropis'), ['mal', 'belanja', 'mewah'], el=28, az=28)
def mal_megah():
    from city_kit import besar, panel_surya, sabuk
    pelataran(4, 3, 'granit_abu')
    # badan utama melengkung bertumpuk tiga, makin ke atas makin mundur
    def muka(r, y0, w):
        a = [(w * math.sin(math.radians(-52 + 104 * i / 8)) / math.sin(math.radians(52)), y0 - r * (math.cos(math.radians(-52 + 104 * i / 8)) - math.cos(math.radians(52)))) for i in range(9)]
        return a + [(w, 22.6), (-w, 22.6)]
    lapis = ((muka(24, -7.0, 30.4), 0, 11.0, 'cat_putih'), (muka(19, -2.0, 27.0), 11.0, 20.0, 'cat_krem'), (muka(14, 3.0, 23.0), 20.0, 27.6, 'cat_putih'))
    for k, (P, z0, z1, m) in enumerate(lapis):
        prisma(P, z0, z1, m, atas=False, lepas=False)
        bidang2([[(*p, z1 - 0.02) for p in P]], 'rumput' if k < 2 else 'beton_halus')
        K0, K1 = besar(P, 0.06), besar(P, 0.14)
        n = 8
        pita = ((z0 + 0.6, z0 + 5.0), (z0 + 6.4, z1 - 1.2)) if k == 0 else ((z0 + 1.6, z1 - 1.8),)
        for a, b in pita:
            v = lambda Q, mm: jala([(*p, z) for z in (a, b) for p in Q[:n + 1]], [[i, i + 1, n + 2 + i, n + 1 + i] for i in range(n)], mm, 80)
            v(K0, 'kain_biru'); v(K1, 'kaca_bening')
        # bibir pelat menonjol bertanaman
        L = besar(P, 1.0)
        for z, h, mm, Q in ((z1 - 0.9, 0.9, 'cat_putih', L),):
            jala([(*p, q) for q in (z, z + h) for p in Q[:n + 1]] + [(*p, z + h) for p in P[:n + 1]] + [(*p, z) for p in P[:n + 1]],
                 [[i, i + 1, n + 2 + i, n + 1 + i] for i in range(n)] + [[n + 1 + i, n + 2 + i, 2 * n + 3 + i, 2 * n + 2 + i] for i in range(n)] + [[3 * n + 3 + i, 3 * n + 4 + i, i + 1, i] for i in range(n)], mm, 50)
        if k == 0:
            H = besar(P, 0.85)
            jala([(*p, q) for q in (z1 - 0.1, z1 + 0.6) for p in H[:n + 1]] + [(*p, z1 + 0.6) for p in besar(P, -0.2)[:n + 1]],
                 [[i, i + 1, n + 2 + i, n + 1 + i] for i in range(n)] + [[n + 1 + i, n + 2 + i, 2 * n + 3 + i, 2 * n + 2 + i] for i in range(n)], 'daun_hijau', 80)
        # rusuk tegak pada kaca
        for i in range(n):
            a, b = Vector(besar(P, 0.2)[i]), Vector(besar(P, 0.2)[i + 1])
            for t in ((0.0, 0.33, 0.66) if k == 0 else (0.0, 0.5)):
                c, e = a.lerp(b, t), (b - a).normalized() * 0.12
                o = bidang2([[(c.x - e.x, c.y - e.y, pita[0][0]), (c.x + e.x, c.y + e.y, pita[0][0]), (c.x + e.x, c.y + e.y, pita[-1][1]), (c.x - e.x, c.y - e.y, pita[-1][1])]], 'baja_putih' if k != 1 else 'kuningan')
                if t:
                    serpih(o)
    # gerbang kaca tengah menjulang dan kubah
    G = (-7.0, 7.0, -20.6, 0)
    massa((-7.0, 7.0, -18.6, -4.0), 0, 18.0, 'kain_biru', atas=False)
    Gg = (-7.0, 7.0, -18.6, -4.0)
    for s in 'dai':
        bidang(Gg, s, 0, panjang(Gg, s), 0.2, 18.0, 0.12, 'kaca_bening')
        garis_kisi([tuple(p) for p in _sudut(Gg, s, 0.2, 18.0)], 6, 6, 0.18, 'kuningan', 99, 0.2)
    kotak(-7.8, 7.8, -19.6, -4.0, 18.0, 20.6, 'cat_arang')
    tulis('GRAND NUSA', 1.4, (0, -19.7, 19.3), 'bunga_kuning')
    kotak(-7.9, 7.9, -19.7, -3.9, 20.6, 21.0, 'kuningan')
    c, r = (0.0, 11.0), 9.4
    silinder(*c, 27.5, r + 0.6, 2.2, 'cat_putih', 20)
    prof = [(1.0, 0), (0.93, 0.36), (0.74, 0.68), (0.45, 0.9), (0.0, 1.0)]
    for k, m in ((1.0, 'kain_biru'), (1.015, 'kaca_bening')):
        v, f = [], []
        for q, h in prof[:-1]:
            v += [(c[0] + r * k * q * math.cos(math.pi * i / 10), c[1] + r * k * q * math.sin(math.pi * i / 10), 29.7 + 7.0 * k * h) for i in range(20)]
        v.append((*c, 29.7 + 7.0 * k))
        for j in range(3):
            f += [[j * 20 + i, j * 20 + (i + 1) % 20, j * 20 + 20 + (i + 1) % 20, j * 20 + 20 + i] for i in range(20)]
        f += [[60 + i, 60 + (i + 1) % 20, 80] for i in range(20)]
        jala(v, f, m, 80)
    for i in range(10):
        a = math.pi * i / 5
        for (q0, h0), (q1, h1) in zip(prof, prof[1:]):
            p0, p1 = [Vector((c[0] + r * 1.03 * q * math.cos(a), c[1] + r * 1.03 * q * math.sin(a), 29.7 + 7.2 * h)) for q, h in ((q0, h0), (q1, h1))]
            e = Vector((-math.sin(a), math.cos(a), 0)) * 0.14
            serpih(bidang2([[p0 - e, p0 + e, p1 + e, p1 - e]], 'baja_putih'))
    silinder(*c, 36.6, 0.5, 1.6, 'kuningan', 8, 0.05)
    # videotron melengkung di sayap
    for sx in (-1, 1):
        x0, x1 = (-28.0, -17.0) if sx < 0 else (17.0, 28.0)
        kotak(x0, x1, -12.4, -11.6, 6.4, 13.4, 'baja_hitam'); bidang((x0, x1, -12.4, -11.6), 'd', 0.3, 10.7, 6.7, 13.1, 0.06, 'layar')
        for k, m in enumerate(('plastik_merah', 'bunga_kuning', 'plastik_biru')):
            bidang((x0, x1, -12.4, -11.6), 'd', 1.0 + k * 3.2, 3.6 + k * 3.2, 7.4, 9.0 + k * 1.5, 0.1, m)
        tiang((x0 + x1) / 2, -11.9, 0, 6.4, 0.9, 'baja_hitam')
    for sx in (-1, 1):
        panel_surya(sx * 16.5, 16.0, 27.6, 7, 2, 1.4, 2.0); ac_atap(sx * 13.0, 7.0, 27.6, 4, 2.6, 2.0)
        pohon(sx * 25.0, 14.0, 5.4, 1.8, 'daun_hijau', sx + 3, 1, 20.0, 1)
    D = (-30.4, 30.4, 10.0, 22.6)
    for u in (10, 30, 50):
        pintu_gulung(D, 'b', u, 0.1, 7, 4.8, 'aluminium')
    # plaza: air mancur, palem, jalur antar
    lantai((-31.2, 31.2, -23.4, -20.6), 'aspal')
    for sx in (-1, 1):
        silinder(sx * 13.0, -17.6, 0, 2.6, 0.5, 'marmer_putih', 14); silinder(sx * 13.0, -17.6, 0.5, 2.3, 0.03, 'air', 14)
        rumput_petak((min(sx * 18, sx * 30.6), max(sx * 18, sx * 30.6), -19.6, -14.4), tepi='marmer_putih')
        palem(sx * 24.0, -17.0, 9.0, 2.6, sx + 2, daun=9)
        for x in (19.6, 21.6, 26.6, 28.8):
            perdu(sx * x, -17.0, 0.55, 'daun_tua', int(x), 0.2)
        mobil(sx * 20, -22.0, LT + 0.04, 90, 'cat_putih' if sx < 0 else 'cat_arang', sx < 0)
