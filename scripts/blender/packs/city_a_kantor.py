"""Kota bagian A: kantor, dari ruko kantor tiga lantai sampai menara 48 lantai dan kantor pusat. Depan = -Y."""
import math
import random
from mathutils import Vector
from city_kit import (GELAP, LT, ac_atap, ac_dinding, antena, aset, atap_datar, balok, beam, besar, bidang, bidang2, deret_jendela, etalase, garis_kisi,
                      helipad, jala, jendela, kanopi, kisi, kotak, lampu_taman, lantai, limas, massa, meja_payung, menara_kaca, mobil, pagar, palem, panel_surya,
                      panjang, papan, parkir, pelat, pelataran, perdu, persegi, pintu, piringan, pohon, poligon, prisma, putar_titik, rangka, rumah_tangga,
                      rumput_petak, sabuk, semak, serpih, silinder, sirip, sisi_poligon, susut, tandon, tiang, tulis, undakan)

K = 'kantor'


def kaca(R, s, u0, u1, z0, z1, latar=GELAP):
    """Bidang kaca berlatar gelap (4 segitiga)."""
    bidang(R, s, u0, u1, z0, z1, 0.05, latar)
    bidang(R, s, u0, u1, z0, z1, 0.14, 'kaca_bening')


# ==================================================================== 1x1

@aset('kantor_3lt', 'Kantor Tiga Lantai', K, 1, 1, 4_800_000_000, ('tropis', 'minimalis'), ['kantor'], el=22, az=30)
def kantor3():
    pelataran(1, 1, 'paving')
    R = (-6.4, 6.4, -1.0, 6.6)
    massa(R, 0, 10.6, 'cat_putih')
    # layar kerawang terakota di depan pita kaca
    for i in range(3):
        z = 0.5 + i * 3.4
        kaca(R, 'd', 0.6, 8.6, z, z + 2.3)
        balok(R, 'd', 0.2, 9.0, z + 2.6, z + 2.8, 0, 1.3, 'cat_putih', punggung=False)
        if i:
            for k in range(9):
                bidang(R, 'd', 0.5 + k * 0.96, 0.95 + k * 0.96, z - 0.6, z + 2.6, 1.2, 'cat_terakota')
    # kotak tangga batu alam menembus atap
    T = (2.8, 6.8, -2.4, 3.0)
    massa(T, 0, 12.6, 'batu_alam')
    kaca(T, 'd', 1.4, 2.6, 3.4, 11.0)
    pelat(T, 12.6, 0.25, 0.3, 'beton_halus')
    pintu(T, 'd', 2.0, 0.1, 1.8, 2.5, 'kayu_jati', 'cat_putih', 2)
    kanopi(T, 'd', 0.3, 3.7, 2.8, 1.5, 0.2, 'kayu_jati')
    limas((-6.4, 2.8, -1.0, 6.6), 10.6, 26, 'genteng_beton', 0.9)
    papan(T, 'd', 2.0, 11.5, 3.7, 0.85, 'KANTOR', 'kayu_jati', 'cat_putih', 0.12, 0.62)
    for s in 'ai':
        for i in range(3):
            jendela(R, s, 5.6 if s == 'a' else 2.4, i * 3.4 + 1.0, 1.6, 1.4, None)
            ac_dinding(R, s, 7.0 if s == 'a' else 4.2, i * 3.4 + 1.2)
    deret_jendela(R, 'b', 2, 0, 3, 3.4, 3.2, 1.3, 1.1, None)
    parkir(-7.3, 0.4, -7.4, -3.6, 3)
    mobil(-6.0, -5.4, LT + 0.04, 180, 'cat_putih')
    semak(2.2, 7.4, -7.3, -6.4, h=0.55, pot='batu_alam')
    pohon(5.6, -4.6, 5.2, 1.5, 'daun_hijau', 3, 2, gumpalan=2)
    perdu(-6.9, -2.6, 0.5, 'daun_muda', 2, LT, None, 2)


@aset('kantor_koperasi', 'Kantor Koperasi', K, 1, 1, 2_600_000_000, ('kampung', 'tropis'), ['kantor', 'koperasi', 'simpan pinjam'], el=24, az=-28)
def koperasi():
    pelataran(1, 1, 'paving')
    R = (-6.2, 6.2, -0.4, 6.4)
    massa(R, 0.4, 4.2, 'cat_hijau_sage'); kotak(-7.0, 7.0, -3.4, 6.8, 0, 0.4, 'ubin_tegel_merah', bawah=False)
    for u in (1.7, 3.9, 8.5, 10.7):
        jendela(R, 'd', u, 1.3, 1.5, 1.8, 'kayu_jati', kisi_n=2)
    pintu(R, 'd', 6.2, 0.42, 2.0, 2.6, 'kayu_jati', 'cat_putih', 2)
    # pendopo depan bertiang empat, atap bertumpang
    for x in (-5.9, -2.2, 2.2, 5.9):
        kotak(x - 0.24, x + 0.24, -3.2, -2.72, 0.4, 0.9, 'batu_candi', bawah=False); tiang(x, -2.96, 0.9, 4.0, 0.26, 'kayu_jati')
    kotak(-6.2, 6.2, -3.1, -2.8, 3.7, 4.0, 'kayu_jati')
    z, B = limas((-6.4, 6.4, -3.2, 6.4), 4.2, 24, 'genteng_tanah', 0.95, potong=1.9)
    kotak(B[0] + 0.3, B[1] - 0.3, B[2] + 0.3, B[3] - 0.3, z - 0.1, z + 0.7, 'kayu_jati', bawah=False)
    limas(susut(B, 0.3), z + 0.75, 44, 'genteng_tanah', 0.55, jurai=False)
    for x in (-6.9, -2.9):
        tiang(x, -7.0, 0, 2.2, 0.2, 'kayu_jati')
    papan((-7.0, -2.8, -7.1, -6.9), 'd', 2.1, 1.0, 4.2, 1.05, 'KOPERASI', 'plastik_hijau', 'cat_putih', 0.1, 0.6)
    for s in 'aib':
        L = panjang(R, s)
        for u in (L * 0.3, L * 0.7):
            jendela(R, s, u, 1.4, 1.4, 1.5, 'kayu_jati')
    # tiang bendera, papan pengumuman, lumbung kecil
    silinder(-5.8, -5.6, 0, 0.3, 0.35, 'beton_halus', 8); silinder(-5.8, -5.6, 0.3, 0.05, 7.0, 'baja_putih', 6)
    bidang2([[(-5.75, -5.6, 6.4), (-3.95, -5.6, 6.4), (-3.95, -5.6, 7.0), (-5.75, -5.6, 7.0)]], 'plastik_merah')
    bidang2([[(-5.75, -5.6, 5.8), (-3.95, -5.6, 5.8), (-3.95, -5.6, 6.4), (-5.75, -5.6, 6.4)]], 'cat_putih')
    for i, (m, h) in enumerate((('kertas', 0.6), ('kertas', 0.9), ('kayu_pinus', 0.5))):
        kotak(4.0 + i * 0.75, 4.65 + i * 0.75, -2.2, -1.5, 0.4, 0.4 + h, m, bawah=False)
    rumput_petak((-7.4, -2.6, -7.4, -4.4), tepi='batu_kali'); rumput_petak((2.6, 7.4, -7.4, -4.4), tepi='batu_kali')
    pohon(5.2, -5.9, 5.0, 1.5, 'daun_hijau', 4, 2, gumpalan=2)
    for x in (-6.6, -3.4, 3.2):
        perdu(x, -4.9, 0.42, 'daun_muda' if x < 0 else 'daun_tua', int(x), 0.1, None, 1)


@aset('bank_cabang', 'Bank Cabang', K, 1, 1, 6_500_000_000, ('klasik',), ['bank', 'kantor'], el=22, az=28)
def bank():
    pelataran(1, 1, 'granit_abu')
    R = (-6.2, 6.2, 0.4, 6.8)
    kotak(-7.0, 7.0, -2.6, 7.2, 0, 0.8, 'marmer_putih', bawah=False)
    massa(R, 0.8, 7.6, 'cat_krem')
    # serambi berkolom enam dengan mahkota segitiga rendah
    for i in range(6):
        x = -5.6 + i * 2.24
        silinder(x, -1.6, 1.1, 0.36, 5.2, 'marmer_putih', 12, 0.3)
        serpih(kotak(x - 0.48, x + 0.48, -2.08, -1.12, 0.8, 1.1, 'marmer_putih', bawah=False)); kotak(x - 0.45, x + 0.45, -2.05, -1.15, 6.3, 6.6, 'marmer_putih')
    kotak(-6.4, 6.4, -2.2, 0.6, 6.6, 7.8, 'marmer_putih')
    v = [(-6.7, -2.4, 7.8), (6.7, -2.4, 7.8), (0, -2.4, 9.6), (-6.7, 1.0, 7.8), (6.7, 1.0, 7.8), (0, 1.0, 9.6)]
    jala(v, [[0, 1, 2], [4, 3, 5], [1, 4, 5, 2], [3, 0, 2, 5]], 'marmer_putih')
    q = [2 * math.pi * i / 12 for i in range(12)]
    bidang2([[(0.55 * math.cos(t), -2.46, 8.45 + 0.55 * math.sin(t)) for t in q]], 'kuningan')
    tulis('BANK', 0.8, (0, -2.26, 7.2), 'kuningan')
    for u in (1.9, 4.0, 8.4, 10.5):
        bidang(R, 'd', u - 0.62, u + 0.62, 1.7, 5.8, 0.04, 'kuningan'); kaca(R, 'd', u - 0.5, u + 0.5, 1.8, 5.7)
    kaca(R, 'd', 5.1, 7.3, 0.9, 4.4, 'kayu_mahoni')
    for s in 'aib':
        L = panjang(R, s)
        for i in range(3 if s != 'b' else 1):
            u = L * (i + 0.5) / (3 if s != 'b' else 1)
            kaca(R, s, u - 0.55, u + 0.55, 1.9, 5.7)
    pelat(R, 7.3, 0.4, 0.25, 'marmer_putih')
    atap_datar((-6.2, 6.2, 1.0, 6.8), 7.7, 'cat_krem', 0.7); ac_atap(2.6, 4.6, 7.72, 1.8, 1.3, 1.1)
    undakan((-3.2, 3.2, -2.6, 0), 'd', 0, 6.4, 0.8, 3, 0.35, 'marmer_putih')
    # bilik ATM dan brankas berlogo umum
    A = (4.6, 7.2, -5.6, -3.6)
    massa(A, 0, 2.9, 'plastik_biru'); kaca(A, 'd', 0.3, 2.3, 0.2, 2.2, 'layar'); tulis('ATM', 0.42, (5.9, -5.66, 2.52), 'cat_putih')
    pelat(A, 2.9, 0.14, 0.15, 'cat_putih')
    parkir(-7.3, -0.6, -7.4, -4.2, 3)
    mobil(-3.9, -5.7, LT + 0.04, 180, 'cat_arang')
    for x in (-6.4, 6.4):
        perdu(x, -3.1, 0.55, 'daun_tua', int(x), LT, 'marmer_putih', 2)
    palem(2.4, -6.2, 5.4, 1.4, 3, daun=8)


@aset('studio_kreatif', 'Studio Kreatif', K, 1, 1, 2_900_000_000, ('industrial',), ['kantor', 'desain', 'freelance'], el=26, az=30)
def studio_kreatif():
    pelataran(1, 1, 'beton_ekspos')
    # peti kemas bertumpuk silang
    def peti(x0, x1, y0, y1, z, m, muka='d'):
        kotak(x0, x1, y0, y1, z, z + 2.8, m)
        R = (x0, x1, y0, y1)
        for s in 'dabi':
            L = panjang(R, s)
            n = max(3, round(L / 0.62))
            if s == muka:
                kaca(R, s, 0.25, L - 0.25, z + 0.25, z + 2.5)
                serpih(bidang(R, s, L / 2 - 0.05, L / 2 + 0.05, z + 0.25, z + 2.5, 0.18, 'baja_hitam'), 0.6 if L > 5 else None)
            else:
                for i in range(n):                                          # gelombang pelat baja
                    u = L * (i + 0.5) / n
                    bidang(R, s, u - 0.1, u + 0.1, z + 0.15, z + 2.65, 0.04, 'atap_spandek' if m == 'cat_abu' else m) if i % 2 and L > 5 and s != 'b' else None
    peti(-7.0, -1.0, -1.0, 1.5, 0.1, 'plastik_merah'); peti(-7.0, -1.0, 2.2, 6.6, 0.1, 'cat_abu')
    peti(1.6, 4.2, -2.6, 6.6, 0.1, 'plastik_biru'); peti(4.4, 7.0, -0.6, 6.6, 0.1, 'cat_arang')
    peti(-5.6, 5.6, -1.8, 0.8, 2.92, 'bunga_kuning'); peti(-6.6, -3.8, 0.9, 6.6, 2.92, 'plastik_hijau', 'i')
    peti(2.0, 4.8, -4.2, 4.6, 5.74, 'cat_terakota')
    for x in (2.2, 4.6):
        tiang(x, -4.0, 0, 5.74, 0.18, 'baja_hitam')
    # dek atap dengan pagar, payung, dan tangga luar
    kotak(-3.6, 1.9, 0.9, 6.6, 2.95, 3.1, 'dek_kayu')
    lantai((-5.5, 1.9, -1.7, 0.7), 'dek_kayu', 5.76)
    for a, b, y in ((-5.5, 1.9, -1.72),):
        for z in (0.45, 0.9):
            serpih(bidang((a, b, y, y + 1), 'd', 0, b - a, 5.74 + z, 5.8 + z, 0, 'baja_hitam'))
        for i in range(5):
            serpih(tiang(a + (b - a) * i / 4, y, 5.74, 6.7, 0.07, 'baja_hitam'))
    meja_payung(-3.6, -0.4, 5.76, 1.15, 'kain_krem'); meja_payung(-1.6, 3.4, 3.1, 1.15, 'kain_terakota')
    for i in range(8):
        serpih(lantai((-0.9 + i * 0.3, -0.6 + i * 0.3, 0.95, 1.9), 'baja_hitam', 0.3 + i * 0.36))
    papan((-5.6, 5.6, -1.8, 0.8), 'd', 3.0, 5.72, 4.4, 0.8, 'IDE', 'cat_arang', 'bunga_kuning', 0.12, 0.7)
    # mural bulat dan pensil raksasa
    prisma(poligon(6, 0.42, 30, (6.6, -4.6)), 0.0, 5.2, 'bunga_kuning', atas=False)
    prisma(poligon(6, 0.42, 30, (6.6, -4.6)), 5.2, 6.1, 'kayu_pinus', poligon(6, 0.12, 30, (6.6, -4.6)), atas=False)
    prisma(poligon(6, 0.12, 30, (6.6, -4.6)), 6.1, 6.4, GELAP, poligon(6, 0.02, 30, (6.6, -4.6)))
    prisma(poligon(6, 0.45, 30, (6.6, -4.6)), 0.0, 0.5, 'plastik_merah')
    for i, (x, m) in enumerate(((-6.4, 'plastik_biru'), (-5.0, 'bunga_kuning'), (-3.6, 'plastik_merah'))):
        kotak(x - 0.5, x + 0.5, -4.6, -4.0, 0, 0.45, m, bawah=False)
    semak(-7.3, -0.2, -7.3, -6.3, h=0.6, pot='kayu_pinus')
    pohon(-6.2, -2.7, 5.4, 1.2, 'daun_muda', 2, 2, gumpalan=2)
    pohon(0.4, -6.2, 4.4, 1.2, 'daun_hijau', 5, 2, gumpalan=2)


# ==================================================================== 2x1

@aset('kantor_startup', 'Kantor Rintisan', K, 2, 1, 22_000_000_000, ('minimalis', 'industrial'), ['kantor', 'teknologi'], el=26, az=28)
def startup():
    pelataran(2, 1, 'paving')
    # tiga pelat lantai yang bergeser membentuk teras berundak
    L = ((-14.4, 10.6, -2.6, 7.0, 0), (-12.0, 13.0, -1.0, 7.0, 4.0), (-9.6, 14.6, 0.8, 7.0, 8.0))
    for i, (a, b, c, d, z) in enumerate(L):
        R = (a, b, c, d)
        massa(susut(R, 0.5), z, z + 4.0, 'kain_biru', atas=False)
        for s in 'dai':
            I = susut(R, 0.5)
            bidang(I, s, 0, panjang(I, s), z, z + 3.6, 0.12, 'kaca_bening')
        kotak(a, b, c, d, z + 3.45, z + 4.0, 'cat_putih')
        bidang(susut(R, 0.5), 'b', 0, b - a - 1, z, z + 3.6, 0.08, 'cat_abu')
        n = 11
        for k in range(n):                                                  # bilah miring berwarna
            u = 0.8 + k * (b - a - 1.8) / (n - 1)
            o = Vector((a + u, c + 0.3, z))
            t = 0.35 if (k + i) % 2 else -0.35
            beam((o.x - t, o.y, z), (o.x + t, o.y, z + 3.5), 0.14, 0.26, ('kayu_oak', 'cat_putih', 'kayu_oak')[i])
    z2 = 12.0
    # teras hijau di undakan
    for (a, b, y0, y1, z) in ((-14.0, -4.0, -2.3, -1.1, 4.0), (-11.6, 2.0, -0.7, 0.7, 8.0)):
        semak(a, b, y0, y0 + 0.5, z, 0.5, 'daun_hijau')
        lantai((a, b + 6, y0 + 0.5, y1), 'dek_kayu', z + 0.03)
    # perosotan antarlantai yang ikonik
    q = [(14.0 - 0.25 * i, 0.2 - 0.62 * i, 8.6 * (1 - i / 9) ** 1.15 + 0.5) for i in range(10)]
    v = []
    for x, y, z in q:
        v += [(x - 0.7, y, z + 0.45), (x - 0.45, y, z), (x + 0.45, y, z), (x + 0.7, y, z + 0.45)]
    jala(v, [[i * 4 + j, i * 4 + 4 + j, i * 4 + 5 + j, i * 4 + 1 + j][::-1] for i in range(9) for j in range(3)], 'plastik_merah', 60)
    jala([(x, y, z - 0.06) for x, y, z in v], [[i * 4 + j, i * 4 + 4 + j, i * 4 + 5 + j, i * 4 + 1 + j] for i in range(9) for j in range(3)], 'plastik_merah', 60)
    for i in (2, 5):
        tiang(q[i][0], q[i][1], 0, q[i][2], 0.18, 'baja_putih')
    # atap: taman, panel surya, kotak rapat
    lantai((-9.2, 2.6, 1.2, 6.6), 'rumput', z2 + 0.04)
    kotak(4.0, 9.0, 2.0, 6.4, z2, z2 + 3.0, 'bunga_kuning', bawah=False); kaca((4.0, 9.0, 2.0, 6.4), 'd', 0.5, 4.5, z2 + 0.4, z2 + 2.5)
    panel_surya(12.0, 4.0, z2, 3, 2, 1.3, 1.8)
    pohon(-6.8, 4.2, 3.8, 1.4, 'daun_hijau', 4, 1, z2, 2); meja_payung(-2.4, 3.6, z2, 1.3, 'kain_terakota'); meja_payung(0.8, 4.4, z2, 1.3, 'kain_krem')
    papan((-14.4, 10.6, -2.6, 7.0), 'd', 6.0, 3.45, 9.0, 1.0, 'RINTIS', 'cat_arang', 'bunga_kuning', 0.12, 0.66)
    pintu((-13.9, 10.1, -2.1, 6.5), 'd', 16.0, 0.1, 2.4, 2.8, 'baja_putih', 'plastik_merah', 2)
    # halaman: parkir sepeda, meja pingpong, pohon
    lantai((-15.2, -6.0, -7.4, -4.4), 'rumput')
    kotak(-13.6, -10.8, -6.6, -5.1, 0.72, 0.8, 'plastik_hijau'); kotak(-12.25, -12.15, -6.75, -4.95, 0.8, 0.98, 'cat_putih')
    for x in (-13.2, -11.2):
        kotak(x - 0.1, x + 0.1, -6.4, -5.3, 0, 0.72, 'baja_hitam', bawah=False)
    parkir(1.0, 11.0, -7.5, -4.0, 4); mobil(2.4, -5.7, LT + 0.04, 180, 'cat_putih'); mobil(7.3, -5.7, LT + 0.04, 180, 'plastik_hijau')
    for i, x in enumerate((-8.0, -3.0)):
        pohon(x, -6.0, 5.6, 1.5, ('daun_hijau', 'daun_tua')[i], i, 1, gumpalan=2)
    semak(-5.6, 0.0, -4.4, -3.6, h=0.6)


@aset('kantor_7lt', 'Kantor Tujuh Lantai', K, 2, 1, 62_000_000_000, ('minimalis',), ['kantor', 'gedung'], el=20, az=-30)
def kantor7():
    pelataran(2, 1, 'ubin_abu_60')
    R = (-13.6, 6.0, -2.0, 7.0)
    P = (-13.0, 5.4, -1.4, 6.4)
    massa(P, 0, 4.2, 'granit_abu')
    kaca(P, 'd', 0.6, 17.8, 0.3, 3.6); kaca(P, 'i', 0.8, 7.0, 0.3, 3.6)
    for x in (-13.2, -9.5, -5.8, -2.1, 1.6, 5.2):
        tiang(x, -1.75, 0, 4.2, 0.5, 'cat_putih')
    top = kisi(R, 4.2, 6, 3.7, 'cat_putih', nx=8, ny=3, ambang=0.7, kolom=0.35, tebal=0.7, sisi='dbi', per=6)
    # tirai matahari mendatar di tiap lantai
    for i in range(6):
        balok(R, 'd', 0.2, 19.4, 4.2 + i * 3.7 + 2.5, 4.2 + i * 3.7 + 2.62, -0.6, 0.55, 'aluminium', punggung=False)
    # balok inti terakota dan menara kaca sudut
    C = (6.0, 10.0, -2.8, 7.2)
    massa(C, 0, top + 3.0, 'cat_terakota')
    for i in range(6):
        for k in (0.6, 2.2):
            jendela(C, 'd', k + 0.6, 5.0 + i * 3.7, 0.7, 2.2, None)
    papan(C, 'd', 2.0, top + 0.9, 3.8, 1.5, 'K7', 'cat_terakota', 'cat_putih', 0.08, 0.8)
    G = (10.0, 14.4, -1.4, 6.4)
    massa(susut(G, 0.12), 0, top - 3.0, 'kain_biru')
    for s in 'dab':
        for i in range(7):
            bidang(G, s, 0, panjang(G, s), 0.4 + i * 3.35, 3.55 + i * 3.35, 0.02, 'kaca_bening')
        garis_kisi([tuple(p) for p in sudut(G, s, 0.4, top - 3.0)], 3 if s != 'a' else 5, 1, 0.12, 'aluminium', 99, 0.1)
    pelat(G, top - 3.0, 0.4, 0.2, 'cat_putih')
    zr = atap_datar(R, top, 'cat_putih', 0.9)
    for i in range(3):
        ac_atap(-10.5 + i * 3.6, 3.6, zr, 2.8, 1.9, 1.6)
    tandon(1.6, 4.4, zr, 0.95, 1.8, 'stainless', 0.6)
    lantai((10.4, 14.0, -1.0, 6.0), 'rumput', top - 2.56); perdu(12.4, 2.4, 1.0, 'daun_hijau', 3, top - 2.6)
    kanopi(P, 'd', 7.0, 12.4, 3.5, 2.6, 0.3, 'cat_terakota', 'cat_putih')
    parkir(4.6, 15.2, -7.5, -3.8, 4)
    mobil(6.0, -5.6, LT + 0.04, 180, 'cat_arang'); mobil(11.2, -5.6, LT + 0.04, 180, 'cat_putih')
    semak(-15.3, -6.4, -7.5, -6.6, h=0.6, pot='granit_abu'); semak(-0.4, 3.8, -7.5, -6.6, h=0.6, pot='granit_abu')
    for i, x in enumerate((-13.4, -8.8)):
        pohon(x, -5.0, 6.2, 1.5, 'daun_hijau' if i else 'daun_tua', i, 1, gumpalan=2)


def sudut(R, s, z0, z1):
    """Empat sudut sisi s (kiri bawah, kanan bawah, kanan atas, kiri atas dari luar)."""
    o, e, n, L = rangka(R, s)
    up = Vector((0, 0, 1))
    return [o + up * z0, o + e * L + up * z0, o + e * L + up * z1, o + up * z1]


@aset('pusat_data', 'Pusat Data', K, 2, 1, 140_000_000_000, ('industrial', 'minimalis'), ['kantor', 'teknologi', 'server'], el=28, az=30)
def pusat_data():
    pelataran(2, 1, 'beton_ekspos')
    R = (-14.6, 6.6, -1.8, 7.2)
    massa(R, 0, 10.6, 'cat_abu')
    # panel logam berselang dan garis cahaya
    for i in range(10):
        u = 0.3 + i * 2.08
        if i not in (3, 4):
            bidang(R, 'd', u, u + 1.86, 0.5, 9.9, 0.12, ('cat_arang', 'aluminium', 'cat_putih')[(i * 7) % 3])
            bidang(R, 'd', u + 1.9, u + 2.02, 0.5, 9.9, 0.06, 'lampu_putih')
    for s in 'bi':
        L = panjang(R, s)
        for i in range(4):
            u = L * (i + 0.5) / 4
            bidang(R, s, u - L / 10, u + L / 10, 5.4, 9.4, 0.06, 'cat_arang')
            for k in range(5):
                bidang(R, s, u - L / 10, u + L / 10, 5.6 + k * 0.78, 5.95 + k * 0.78, 0.14, 'aluminium')
    # pintu masuk kaca dua lantai
    E = (-8.6, -4.0, -3.4, -1.8)
    massa(E, 0, 6.4, 'cat_arang'); kaca(E, 'd', 0.4, 4.2, 0.2, 5.4, 'layar')
    for k in range(4):
        for j in range(5):
            serpih(bidang(E, 'd', 0.7 + k * 0.9, 1.2 + k * 0.9, 0.9 + j * 0.9, 1.05 + j * 0.9, 0.18, ('plastik_hijau', 'plastik_biru')[(k + j) % 2]))
    papan(E, 'd', 2.3, 5.5, 4.4, 0.8, 'DATA', 'cat_arang', 'lampu_putih', 0.12, 0.7)
    zr = atap_datar(R, 10.6, 'cat_abu', 1.0)
    # deret pendingin besar di atap
    for i in range(5):
        for y in (0.8, 4.8):
            ac_atap(-12.4 + i * 4.1, y, zr, 3.4, 2.8, 2.0, 2)
    kotak(-14.0, 6.0, 2.5, 3.1, zr + 0.6, zr + 1.0, 'stainless')
    # halaman mesin: genset, tangki, trafo, pagar
    for i in range(3):
        y = 5.6 - i * 3.6
        kotak(8.2, 13.6, y - 1.1, y + 1.1, 0.3, 3.0, ('bunga_kuning', 'cat_hijau_sage', 'bunga_kuning')[i], bawah=False)
        kotak(8.0, 13.8, y - 1.2, y + 1.2, 0, 0.3, 'beton_halus', bawah=False)
        silinder(12.8, y, 3.0, 0.28, 2.0, 'stainless', 8)
        G = (8.2, 13.6, y - 1.1, y + 1.1)
        bidang(G, 'd', 0.5, 3.4, 0.8, 2.5, 0.04, GELAP); bidang(G, 'a', 0.3, 1.9, 0.8, 2.5, 0.04, GELAP)
    for x in (9.4, 12.6):
        silinder(x, -5.4, 0.3, 1.25, 3.4, 'cat_putih', 14); silinder(x, -5.4, 3.7, 1.25, 0.5, 'cat_putih', 14, 0.3)
    for a, b in (((-15.3, -7.5), (-9.0, -7.5)), ((-3.6, -7.5), (15.3, -7.5)), ((15.3, -7.5), (15.3, 7.5))):
        p, q = Vector((*a, 0)), Vector((*b, 0))
        for z in (0.5, 1.2, 1.9):
            beam((p.x, p.y, z), (q.x, q.y, z), 0.06, 0.08, 'baja_hitam')
        k = max(2, round((q - p).length / 3.2))
        for i in range(k + 1):
            c = p.lerp(q, i / k)
            tiang(c.x, c.y, 0, 2.1, 0.14, 'baja_hitam')
    J = (-10.6, -8.8, -7.2, -5.4)
    massa(J, 0, 2.7, 'cat_putih'); kaca(J, 'a', 0.3, 1.5, 1.0, 2.2); kaca(J, 'd', 0.3, 1.5, 1.0, 2.2); pelat(J, 2.7, 0.15, 0.25, 'cat_arang')
    lantai((-8.6, -3.8, -7.4, -3.5), 'aspal')
    parkir(-2.6, 6.4, -7.1, -3.4, 4); mobil(-1.4, -5.2, LT + 0.04, 180, 'cat_putih', True)
    semak(-15.2, -11.0, -7.0, -6.2, h=0.7); pohon(-13.0, -4.6, 5.2, 1.5, 'daun_tua', 2, 1, gumpalan=2)


# ==================================================================== 2x2

@aset('kantor_12lt', 'Kantor Dua Belas Lantai', K, 2, 2, 175_000_000_000, ('minimalis',), ['kantor', 'gedung'], el=16, az=30)
def kantor12():
    pelataran(2, 2, 'ubin_abu_60')
    fh = 3.7
    P = (-13.6, 13.6, -7.6, 13.4)
    massa(P, 0, 4.8, 'batu_alam')
    for s in 'dai':
        kaca(P, s, 1.2, panjang(P, s) - 1.2, 0.4, 3.9)
    atap_datar(P, 4.8, 'batu_alam', 0.7, 0.4, 'rumput')
    # badan utama bersirip rapat; sayap kaca lebih rendah menembusnya
    R = (-7.6, 9.6, -3.6, 9.8)
    top = 4.8 + 11 * fh
    massa(susut(R, 0.5), 4.8, top, 'kain_biru')
    I = susut(R, 0.5)
    for s in 'dabi':
        bidang(I, s, 0, panjang(I, s), 4.8, top, 0.12, 'kaca_bening')
        L = panjang(R, s)
        n = 12 if s in 'db' else 9
        for k in range(n + 1):
            sirip(R, s, 0.2 + (L - 0.4) * k / n, 4.8, top + 1.6, 0.34, 0.05, 'cat_krem', -0.5, atas=False)
    for i in range(11):
        z = 4.8 + i * fh
        kotak(*susut(R, 0.25), z, z + 0.9, 'cat_abu', bawah=False)
    W = (-12.4, -5.0, -5.8, 5.6)
    menara_kaca([(W[0], W[2]), (W[1], W[2]), (W[1], W[3]), (W[0], W[3])], 4.8, 4.8 + 7 * fh, latar=GELAP, per=7)
    for i in range(1, 8):
        z = 4.8 + i * fh
        kotak(*susut(W, -0.18), z - 0.35, z, 'cat_putih', bawah=False)
    for s in 'di':
        garis_kisi([tuple(p) for p in sudut(W, s, 4.8, 4.8 + 7 * fh)], 5 if s == 'd' else 7, 7, 0.12, 'cat_putih', 0.95, 0.1, datar=False)
    zt = 4.8 + 7 * fh
    lantai((-12.0, -7.8, -5.4, 5.2), 'dek_kayu', zt + 0.03)
    for i, (x, y) in enumerate(((-10.2, 2.4), (-10.8, -3.6), (-8.8, -4.2), (-9.0, 4.0))):
        perdu(x, y, 0.42, ('daun_hijau', 'daun_muda', 'daun_tua')[i % 3], i, zt + 0.05)
    atap_datar(susut(R, 0.5), top, 'cat_abu', 1.2)
    rumah_tangga(5.0, 6.0, top, 5.0, 4.4, 3.6, 'cat_arang'); ac_atap(-2.0, 4.6, top, 4.6, 3.4, 2.4)
    papan(R, 'd', 12.4, top - 1.9, 7.6, 1.9, 'ADIDAYA', 'cat_arang', 'cat_putih', 0.15, 0.62)
    kanopi(P, 'd', 10.4, 18.8, 4.0, 4.4, 0.45, 'cat_krem', 'batu_alam')
    # plaza
    parkir(5.8, 15.0, -15.2, -10.6, 4); mobil(7.0, -13.0, LT + 0.04, 180, 'cat_putih'); mobil(11.6, -13.0, LT + 0.04, 180, 'cat_arang')
    kotak(-14.8, -6.2, -15.0, -10.6, 0, 0.45, 'batu_alam', bawah=False); lantai((-14.4, -6.6, -14.6, -11.0), 'air', 0.49)
    for i, x in enumerate((-4.6, 4.4)):
        pohon(x, -13.6, 6.6, 1.7, ('daun_hijau', 'daun_tua')[i], i, 1, gumpalan=2)
    semak(-15.3, 15.3, 14.3, 15.3, h=1.0)


@aset('studio_tv', 'Studio Televisi', K, 2, 2, 120_000_000_000, ('industrial', 'minimalis'), ['kantor', 'media', 'televisi'], el=24, az=30)
def studio_tv():
    pelataran(2, 2, 'ubin_abu_60')
    # studio besar tanpa jendela dengan pita pelangi
    S = (-14.8, 4.4, -2.0, 15.0)
    massa(S, 0, 13.0, 'cat_arang')
    for i, m in enumerate(('plastik_merah', 'bunga_kuning', 'plastik_hijau', 'plastik_biru')):
        u0 = 1.0 + i * 1.5
        bidang2([[(S[0] + u0, S[2] - 0.08, 0.1), (S[0] + u0 + 1.3, S[2] - 0.08, 0.1), (S[0] + u0 + 8.3, S[2] - 0.08, 12.9), (S[0] + u0 + 7.0, S[2] - 0.08, 12.9)]], m)
        bidang(S, 'i', 1.0, 16.0, 7.4 + i * 1.1, 8.3 + i * 1.1, 0.06, m)
    pintu_besar = (12.4, 17.6)
    bidang(S, 'd', *pintu_besar, 0.1, 6.2, 0.06, 'aluminium')
    for k in range(6):
        bidang(S, 'd', *pintu_besar, 0.8 + k * 0.95, 0.92 + k * 0.95, 0.12, 'cat_arang')
    z = atap_datar(S, 13.0, 'cat_arang', 0.8)
    piringan(-10.6, 1.8, z, 2.7, 10, 42); piringan(-3.4, 2.4, z, 2.1, -30, 50)
    ac_atap(-9.0, 9.8, z, 4.4, 3.0, 2.2); ac_atap(-3.0, 9.8, z, 4.4, 3.0, 2.2)
    # gedung redaksi
    B = (4.4, 15.0, -4.6, 13.0)
    top = kisi(B, 0.6, 6, 3.6, 'cat_putih', nx=3, ny=5, ambang=1.0, kolom=0.4, tebal=0.45, sisi='dab', per=6)
    massa(B, 0, 0.6, 'granit_abu')
    zb = atap_datar(B, top, 'cat_putih', 0.8); piringan(12.4, -1.0, zb, 1.6, 20, 45)
    helipad(9.6, 7.4, zb, 4.2)
    # layar siaran di sudut
    balok(B, 'd', 0.8, 9.8, 12.2, 19.0, 0, 0.7, 'baja_hitam', punggung=False); bidang(B, 'd', 1.1, 9.5, 12.5, 18.7, 0.76, 'layar')
    bidang(B, 'd', 1.1, 9.5, 12.5, 13.7, 0.8, 'plastik_merah'); tulis('LANGSUNG', 0.75, (9.7, -5.45, 13.1), 'cat_putih')
    bidang(B, 'd', 3.8, 6.8, 13.9, 17.0, 0.8, 'cat_biru_langit')
    # rangka menara pemancar segitiga
    c, h = (-1.0, 12.4), 34.0
    def titik(t):
        r = 2.2 * (1 - t) + 0.25 * t
        return [(c[0] + r * math.cos(math.radians(90 + 120 * k)), c[1] + r * math.sin(math.radians(90 + 120 * k)), 13.0 + h * t) for k in range(3)]
    ruas = 9
    for k in range(3):
        beam(titik(0)[k], titik(1)[k], 0.28, 0.28, 'plastik_merah')
    for i in range(ruas):
        a, b = titik(i / ruas), titik((i + 1) / ruas)
        for k in range(3):
            m = 'cat_putih' if i % 2 else 'plastik_merah'
            p, q = Vector(a[k]), Vector(b[(k + 1) % 3])
            e = Vector((0, 0, 0.11))
            bidang2([[p - e, q - e, q + e, p + e], [p + e, q + e, q - e, p - e]], m)
    silinder(c[0], c[1], 13.0 + h, 0.12, 7.0, 'cat_putih', 6, 0.05)
    for zz in (30.0, 36.0):
        silinder(c[0] - 0.9, c[1] - 0.6, zz, 0.5, 1.4, 'baja_putih', 8)
    # lobi
    kanopi(B, 'd', 1.4, 9.2, 4.0, 3.2, 0.4, 'plastik_merah', 'cat_putih')
    papan((6.0, 13.4, -7.8, -7.5), 'd', 3.7, 4.4, 7.4, 1.8, 'TV NUSA', 'cat_arang', 'cat_putih', 0.1, 0.65)
    # mobil siaran dan plaza
    mobil(-8.6, -8.4, LT + 0.04, 90, 'cat_putih', True); piringan(-7.8, -8.4, 1.9, 0.75, 0, 50)
    lantai((-15.2, 2.6, -10.4, -4.0), 'aspal')
    rumput_petak((-15.2, -2.0, -15.2, -11.4), tepi='beton_halus'); rumput_petak((3.4, 15.2, -15.2, -11.4), tepi='beton_halus')
    for i, x in enumerate((-13.0, -8.4, -4.0, 5.4, 13.4)):
        pohon(x, -13.4, 6.0, 1.7, ('daun_hijau', 'daun_tua')[i % 2], i, 1, gumpalan=1)


@aset('menara_kantor_22', 'Menara Kantor Dua Puluh Dua', K, 2, 2, 420_000_000_000, ('klasik', 'minimalis'), ['kantor', 'menara'], el=13, az=30)
def menara22():
    pelataran(2, 2, 'granit_abu')
    P = (-13.4, 13.4, -9.4, 13.2)
    massa(P, 0, 8.4, 'granit_abu')
    for s in 'dai':
        L = panjang(P, s)
        n = 7 if s == 'd' else 5
        for i in range(n):
            u = L * (i + 0.5) / n
            kaca(P, s, u - L / n * 0.34, u + L / n * 0.34, 0.6, 7.2)
    atap_datar(P, 8.4, 'granit_abu', 0.8, 0.4, 'paving')
    # tiga tingkat mundur, pilaster batu menerus, garis lantai kecil di antaranya
    tk = ((( -9.6, 9.6, -6.2, 10.0), 8.4, 11, 5, 4), ((-8.0, 8.0, -4.8, 8.6), 8.4 + 11 * 3.55, 6, 4, 3), ((-6.0, 6.0, -3.0, 6.8), 8.4 + 17 * 3.55, 3, 3, 2))
    for R, z0, n, nx, ny in tk:
        z1 = z0 + n * 3.55
        I = susut(R, 0.55)
        massa(I, z0, z1, 'kain_biru')
        for s in 'dabi':
            L, W = panjang(I, s), panjang(R, s)
            bidang(I, s, 0, L, z0, z1, 0.12, 'kaca_bening')
            k = nx if s in 'db' else ny
            for j in range(k + 1):
                sirip(R, s, 0.55 + (W - 1.1) * j / k, z0, z1 + 1.6, 1.1, 0.12, 'cat_krem', -0.55)
            for i in range(n):                                              # ambang antarpilaster: segmen <= bentang
                for j in range(k):
                    a, b = 0.55 + (W - 1.1) * j / k + 0.55 - 0.55, 0.55 + (W - 1.1) * (j + 1) / k - 0.55 - 0.55
                    m = (b - a) / 2
                    for q in range(2):
                        bidang(I, s, a + m * q + 0.0, a + m * (q + 1), z0 + i * 3.55, z0 + i * 3.55 + 1.05, 0.3, 'cat_krem') if s != 'b' or i % 2 == 0 else None
        kotak(*susut(R, 0.1), z1 - 0.2, z1 + 0.9, 'cat_krem')
    z = 8.4 + 20 * 3.55
    # mahkota: limasan tembaga berlentera
    M = (-4.4, 4.4, -1.4, 5.2)
    massa(M, z, z + 3.2, 'cat_krem')
    for s in 'dabi':
        kaca(M, s, 0.8, panjang(M, s) - 0.8, z + 0.9, z + 2.8)
    zt, B = limas(M, z + 3.4, 50, 'atap_sirap', 0.5, 'kuningan', None, jurai=False)
    silinder(0, 1.9, zt - 0.6, 0.5, 1.8, 'kuningan', 8, 0.3); silinder(0, 1.9, zt + 1.0, 0.14, 4.4, 'kuningan', 6, 0.04)
    # pintu utama
    balok(P, 'd', 9.6, 17.2, 0, 9.6, 0, 1.2, 'cat_krem', punggung=False); kaca((-13.4, 13.4, -10.6, 13), 'd', 10.8, 16.0, 0.2, 7.0)
    tulis('WISMA MERPATI', 0.62, (0, -10.72, 8.3), 'kuningan')
    kanopi((-13.4, 13.4, -10.6, 13), 'd', 10.2, 16.6, 4.4, 2.6, 0.35, 'kuningan')
    for sx in (-1, 1):
        rumput_petak((min(sx * 5, sx * 15.2), max(sx * 5, sx * 15.2), -15.2, -11.6), tepi='granit_abu')
        for i, x in enumerate((7.4, 12.6)):
            pohon(sx * x, -13.4, 7.0, 2.0, ('daun_hijau', 'daun_tua')[i], i + sx, 1, gumpalan=2 if i else 1)
    lantai((-4.4, 4.4, -15.2, -11.0), 'marmer_putih')


@aset('bursa_efek', 'Bursa Efek', K, 2, 2, 380_000_000_000, ('klasik', 'minimalis'), ['kantor', 'keuangan', 'investasi'], el=17, az=30)
def bursa():
    pelataran(2, 2, 'granit_abu')
    # podium bertiang dengan pita papan harga berjalan
    P = (-14.0, 14.0, -7.0, 14.6)
    kotak(-15.0, 15.0, -10.6, 15.2, 0, 1.2, 'marmer_putih', bawah=False)
    massa(P, 1.2, 9.6, 'cat_arang')
    kaca(P, 'd', 0.6, 27.4, 1.4, 7.4)
    for s in 'ai':
        kaca(P, s, 1.0, 20.6, 2.0, 7.4)
    for i in range(9):
        x = -13.4 + i * 3.35
        kotak(x - 0.45, x + 0.45, -9.6, -8.7, 1.2, 8.2, 'marmer_putih', bawah=False, atas=False)
    kotak(-14.8, 14.8, -10.2, 15.0, 8.2, 10.6, 'marmer_putih')
    T = (-14.8, 14.8, -10.2, 15.0)
    rd = random.Random(70)
    for s in 'da':
        L = panjang(T, s)
        bidang(T, s, 0.2, L - 0.2, 8.6, 10.1, 0.06, 'layar')
        for i in range(int(L / 2.4)):
            u, naik = 0.8 + i * 2.4, rd.random() > 0.35
            o, e, n, _ = rangka(T, s)
            c = o + e * u + n * 0.12
            q = [(0, 9.0), (0.7, 9.0), (0.35, 9.65)] if naik else [(0, 9.65), (0.35, 9.0), (0.7, 9.65)]
            bidang2([[c + e * a + Vector((0, 0, zz)) for a, zz in q]], 'plastik_hijau' if naik else 'plastik_merah')
            bidang(T, s, u + 0.9, u + 1.9, 9.1, 9.5, 0.12, 'lampu_putih')
    # empat batang menara naik bertahap seperti diagram
    tinggi = (30.0, 41.0, 54.0, 68.0)
    for i, h in enumerate(tinggi):
        x0 = -12.4 + i * 6.3
        R = (x0, x0 + 5.8, -4.6 + i * 0.7, 9.6)
        m = ('cat_biru_langit', 'cat_putih', 'cat_biru_langit', 'cat_putih')[i]
        massa(susut(R, 0.35), 10.6, h, 'kain_biru', atas=False)
        n = round((h - 10.6) / 4.5)
        fh = (h - 10.6) / n
        for s in ('dbi' if i == 0 else 'dba' if i == 3 else 'db'):
            I = susut(R, 0.35)
            bidang(I, s, 0, panjang(I, s), 10.6, h, 0.12, 'kaca_bening')
        for k in range(n):
            kotak(*R, 10.6 + k * fh, 10.6 + k * fh + 1.1, m, bawah=False, sisi='dabi' if i == 3 or 10.6 + k * fh > tinggi[min(3, i)] - 14 else 'dbi' if i == 0 else 'db')
        kotak(R[0] - 0.12, R[0] + 0.45, R[2] - 0.35, R[3] + 0.2, 10.6, h + 1.4, 'cat_arang', bawah=False)
        kotak(*R, h, h + 1.0, m)
        if i % 2:
            ac_atap(x0 + 3.1, 5.0, h + 1.0, 2.6, 2.2, 1.7)
    x1 = -12.4 + 3 * 6.3 + 5.8
    kotak(x1 - 0.3, x1 + 0.35, -2.8, 9.8, 10.6, 69.4, 'cat_arang', bawah=False)
    # garis tren emas menaiki puncak
    pts = [(-12.8, -5.4, 33.0), (-6.6, -4.9, 38.5), (-3.2, -4.6, 36.5), (0.4, -4.2, 50.0), (3.4, -3.7, 47.0), (9.6, -3.2, 66.0)]
    for a, b in zip(pts, pts[1:]):
        beam(a, b, 0.4, 0.7, 'kuningan')
    d = (Vector(pts[-1]) - Vector(pts[-2])).normalized()
    s = Vector((-d.z, 0, d.x))
    p = Vector(pts[-1])
    bidang2([[p + s * -1.4 + Vector((0, -0.4, 0)), p + d * 2.4 + Vector((0, -0.4, 0)), p + s * 1.4 + Vector((0, -0.4, 0))]], 'kuningan')
    tulis('BURSA', 1.25, (0, -10.4, 11.6), 'kuningan'); kotak(-3.4, 3.4, -10.3, -10.0, 10.6, 10.9, 'kuningan')
    undakan((-8.0, 8.0, -10.6, 0), 'd', 0, 16.0, 1.2, 3, 0.4, 'marmer_putih')
    # globe perunggu di plaza
    from griya import sphere
    silinder(-11.4, -13.4, 0, 1.2, 0.7, 'marmer_hitam', 10); sphere(1.2, (-11.4, -13.4, 1.9), 'kuningan', seg=10)
    for x in (8.6, 12.8):
        semak(x - 1.6, x + 1.6, -14.8, -12.8, h=0.7, pot='marmer_putih'); pohon(x, -13.8, 6.0, 1.4, 'daun_tua' if x > 10 else 'daun_hijau', int(x), 1, gumpalan=1)


@aset('menara_kaca_36', 'Menara Kaca Tiga Puluh Enam', K, 2, 2, 880_000_000_000, ('minimalis',), ['kantor', 'menara', 'pencakar langit'], el=11, az=28)
def menara36():
    pelataran(2, 2, 'ubin_abu_60')
    # kristal: persegi bersudut potong yang berubah bentuk ke atas
    def segi(a, b, k, c=(0, 1.6)):
        """Persegi 2a x 2b dengan potongan sudut k."""
        return [(c[0] + x, c[1] + y) for x, y in ((-a + k, -b), (a - k, -b), (a, -b + k), (a, b - k), (a - k, b), (-a + k, b), (-a, b - k), (-a, -b + k))]
    kel = ((segi(10.6, 10.2, 0.6), 7.0), (segi(10.2, 9.8, 5.4), 62.0), (segi(8.6, 8.4, 1.2), 112.0), (segi(5.6, 6.0, 3.2), 136.0))
    rd = random.Random(36)
    for (p, z0), (q, z1) in zip(kel, kel[1:]):
        menara_kaca(p, z0, z1, q, per=4)
        n = round((z1 - z0) / 3.7)
        for i, quad in enumerate(sisi_poligon(p, z0, z1, q)):
            w = (Vector(quad[1]) - Vector(quad[0])).length
            if i % 2 == 0 and i != 4:
                garis_kisi(quad, 6, n, 0.34, 'aluminium', 2.9, 0.12, tegak=False)
        a = p
        # rusuk kristal
        for i in range(8):
            c0, c1 = Vector((0, 1.6)), 0.24
            a0, a1 = Vector(p[i]), Vector(q[i])
            for sg in (-1, 1):                                               # dua muka miring bertemu di rusuk
                o0, o1 = (a0 - c0).normalized(), (a1 - c0).normalized()
                e0, e1 = Vector((-o0.y, o0.x)) * sg, Vector((-o1.y, o1.x)) * sg
                f = [(*(a0 + e0 * 0.5 + o0 * 0.02), z0), (*(a0 + o0 * c1), z0), (*(a1 + o1 * c1), z1), (*(a1 + e1 * 0.5 + o1 * 0.02), z1)]
                bidang2([f if sg < 0 else f[::-1]], 'aluminium')
    for k in (1, 2):
        sabuk(kel[k][0], kel[k][1] - 0.5, 1.0, 'aluminium', 0.3)
    # mahkota miring: empat bilah kaca menjulang
    p = kel[3][0]
    prisma(besar(p, -0.3), 136.0, 137.0, 'cat_arang')
    h = [5.8, 5.8, 3.4, 1.6, 0.6, 0.6, 1.6, 3.4]
    for off, m in ((0.0, 'kain_biru'), (0.12, 'kaca_bening')):
        o = besar(p, off)
        bidang2([[(*o[i], 135.9), (*o[(i + 1) % 8], 135.9), (*o[(i + 1) % 8], 136.0 + h[(i + 1) % 8]), (*o[i], 136.0 + h[i])] for i in range(8)], m)
    for i in range(8):
        beam((*p[i], 136.0 + h[i]), (*p[(i + 1) % 8], 136.0 + h[(i + 1) % 8]), 0.4, 0.4, 'aluminium')
    # lobi setinggi dua lantai dengan kaki miring
    prisma(segi(8.6, 8.2, 0.6), 0, 7.2, GELAP, atas=False); prisma(segi(8.7, 8.3, 0.6), 0.2, 7.0, 'kaca_bening', atas=False)
    for x in (-10.0, -3.4, 3.4, 10.0):
        for y in (-8.2, 11.4):
            beam((x * 1.16, y + (-1.4 if y < 0 else 1.2), 0), (x, y, 7.2), 0.7, 0.7, 'aluminium', up=(0, 1, 0))
    sabuk(kel[0][0], 6.6, 0.9, 'cat_putih', 0.35, bawah=True)
    kanopi((-6, 6, -6.7, 0), 'd', 1.0, 11.0, 4.2, 6.0, 0.35, 'cat_putih')
    # plaza bergaris cahaya
    for i in range(5):
        a = -13.4 + i * 6.7
        serpih(lantai((a - 0.12, a + 0.12, -15.2, -11.4), 'lampu_putih', LT + 0.05))
    for sx in (-1, 1):
        kotak(min(sx * 8.4, sx * 15.0), max(sx * 8.4, sx * 15.0), -15.0, -11.0, 0, 0.5, 'granit_abu', bawah=False)
        lantai((min(sx * 8.7, sx * 14.7), max(sx * 8.7, sx * 14.7), -14.7, -11.3), 'air' if sx < 0 else 'rumput', 0.54)
    for i, (x, y) in enumerate(((13.6, -12.4), (10.0, -13.4), (-14.2, 13.6), (14.2, 13.6))):
        pohon(x, y, 7.4, 1.3 if y > 0 else 1.8, ('daun_hijau', 'daun_tua')[i % 2], i, 1, 0, 2)
    tulis('KRISTAL', 1.0, (0, -12.86, 5.3), 'cat_arang')


@aset('menara_pilin_48', 'Menara Pilin Empat Puluh Delapan', K, 2, 2, 1_450_000_000_000, ('minimalis',), ['kantor', 'menara', 'pencakar langit', 'ikon'], el=9, az=22)
def menara_pilin():
    pelataran(2, 2, 'ubin_putih_60')
    n, fh, z0, c = 48, 3.6, 7.2, (0, 0.8)
    a = 9.0
    dasar = [(-a, -a), (a, -a), (a, a), (-a, a)]
    dasar = [(x + c[0], y + c[1]) for x, y in dasar]
    def lantai_ke(i):
        t = i / n
        return putar_titik(dasar, 105 * t, c, 1.0 - 0.30 * t ** 1.4)
    # inti gelap bulat, kaca berpilin tiap dua lantai, pelat putih tiap lantai
    prisma(poligon(8, 5.2, 0, c), 7.0, z0 + n * fh, 'kain_biru', atas=False)
    for i in range(0, n, 2):
        p, q = besar(lantai_ke(i), -0.45), besar(lantai_ke(i + 2), -0.45)
        prisma(p, z0 + i * fh, z0 + (i + 2) * fh, 'kaca_bening', q, atas=False)
        if i % 4 == 0:
            q = besar(lantai_ke(i + 4), -0.62)
            prisma(besar(p, -0.17), z0 + i * fh, z0 + (i + 4) * fh, 'kain_biru', q, atas=False)
    for i in range(n + 1):
        p = lantai_ke(i)
        z = z0 + i * fh
        prisma(p, z - 0.35, z + 0.55, 'cat_putih', atas=i % 3 == 0)
        if i < n:                                                            # tiang sudut kecil dan taman sudut
            for k in range(4):
                e = Vector(c).lerp(Vector(p[k]), 0.93)
                bidang2([[(e.x - 0.18, e.y - 0.18, z + 0.5), (e.x + 0.18, e.y + 0.18, z + 0.5), (e.x + 0.18, e.y + 0.18, z + fh - 0.3), (e.x - 0.18, e.y - 0.18, z + fh - 0.3)]], 'cat_putih')
            if i % 3 == 0:
                e = Vector(c).lerp(Vector(p[(i // 3) % 4]), 0.86)
                perdu(e.x, e.y, 1.0, ('daun_hijau', 'daun_muda')[i % 2], i, z + 0.45, None, 0)
    # puncak: taman langit dan sepasang bilah berputar
    zt = z0 + n * fh + 0.55
    p = lantai_ke(n)
    lantai((c[0] - 3.4, c[0] + 3.4, c[1] - 3.4, c[1] + 3.4), 'rumput', zt + 0.03)
    prisma(poligon(8, 2.6, 0, c), zt, zt + 3.4, 'cat_abu')
    for k in (0, 2):
        A, B, D = Vector(p[k]), Vector(p[(k + 1) % 4]), Vector(c)
        M = A.lerp(B, 0.5)
        v = [(*A, zt), (*B, zt), (*M.lerp(B, 0.5), zt + 3.2), (*A.lerp(D, 0.12), zt + 7.4)]
        o = [(x + (D.x - A.x) * 0.05, y + (D.y - A.y) * 0.05, z) for x, y, z in v]
        jala(v + o, [[0, 1, 2, 3], [7, 6, 5, 4], [3, 2, 6, 7], [1, 5, 6, 2], [0, 3, 7, 4]], 'cat_putih')
    # podium melengkung
    P = besar(poligon(16, 12.8, 11.25, c, 11.8), 0)
    prisma(besar(P, -0.9), 0, 6.4, GELAP, atas=False, lepas=False); prisma(besar(P, -0.7), 0.1, 6.2, 'kaca_bening', atas=False, lepas=False)
    prisma(P, 6.0, 7.0, 'cat_putih', bawah=True, lepas=False)
    prisma(besar(P, -0.5), 7.0, 7.04, 'rumput', lepas=False)
    for i in range(16):
        x, y = besar(P, -0.45)[i]
        a, b = Vector((x, y, 0)), Vector((*besar(P, -0.45)[(i + 1) % 16], 6.0))
        e = Vector((b.x - a.x, b.y - a.y, 0)).normalized() * 0.2
        bidang2([[a - e, a + e, b + e, b - e]], 'cat_putih')
    kanopi((-5, 5, -10.6, 0), 'd', 0, 10, 4.0, 4.4, 0.35, 'cat_putih', 'kuningan')
    for i, (x, y) in enumerate(((-13.2, -13.0), (13.2, -13.0), (-13.4, 13.2), (13.4, 13.2))):
        prisma(poligon(6, 2.0, 0, (x, y)), 0, 0.5, 'granit_abu')
        if y < 0:
            pohon(x, y, 8.0, 1.9, ('daun_hijau', 'daun_tua')[i % 2], i, 1, 0.4, 1)
        else:
            perdu(x, y, 1.5, 'daun_tua', i, 0.4)
    for i in range(5):
        kotak(-4.0 + i * 2.0 - 0.15, -4.0 + i * 2.0 + 0.15, -15.2, -14.9, 0, 0.9, 'kuningan', bawah=False)


@aset('menara_kembar', 'Menara Kembar Layar', K, 3, 2, 1_900_000_000_000, ('minimalis', 'tropis'), ['kantor', 'menara', 'pencakar langit', 'ikon'], el=10, az=26)
def menara_kembar():
    pelataran(3, 2, 'granit_abu')
    # dua menara berbentuk layar perahu: lengkung di luar, tegak di dalam, puncak runcing miring berbeda tinggi
    fh = 3.8
    def denah(sx, t, c):
        """Lensa bersisi enam; sisi luar menyusut mengikuti lengkung layar."""
        luar = 10.6 * math.sqrt(max(0.0, 1 - (t * 0.94) ** 2.4)) + 0.4
        dy = 7.4 * (1 - 0.34 * t ** 2)
        p = [(0, -dy * 0.72), (luar * 0.55, -dy), (luar, -dy * 0.36), (luar, dy * 0.36), (luar * 0.55, dy), (0, dy * 0.72)]
        p = [(c[0] + sx * x, c[1] + y) for x, y in p]
        return p if sx > 0 else p[::-1]
    for sx, H, c in ((-1, 158.0, (-6.6, 1.8)), (1, 138.0, (6.6, 1.8))):
        n = 8
        for i in range(n):                                                   # badan kaca per ruas
            t0, t1 = i / n, (i + 1) / n
            z0, z1 = 9.0 + (H - 9.0) * t0, 9.0 + (H - 9.0) * t1
            p, q = denah(sx, t0, c), denah(sx, t1, c)
            prisma(p, z0, z1, 'kaca_bening', q, atas=False)
            if i % 2 == 0:                                                   # inti gelap cukup per dua ruas: talinya selalu di dalam lengkung
                t2, z2 = (i + 2) / n, 9.0 + (H - 9.0) * (i + 2) / n
                prisma(besar(p, -0.14), z0, z2, 'kain_biru', besar(denah(sx, t2, c), -0.14), atas=i == n - 2)
            m = round((z1 - z0) / fh)
            for k, quad in enumerate(sisi_poligon(p, z0, z1, q)):
                w = (Vector(quad[1]) - Vector(quad[0])).length
                if w > 2.0:
                    garis_kisi(quad, 1, m, 0.42, 'cat_putih', 3.3, 0.14, tegak=False)
        for i in range(2, n, 2):                                             # sabuk tebal tiap dua ruas
            t = i / n
            sabuk(denah(sx, t, c), 9.0 + (H - 9.0) * t - 0.5, 1.0, 'cat_putih', 0.35, atas=i > 6)
        # bilah layar emas di punggung dalam, menjulang melewati puncak
        y = c[1]
        kotak(c[0] - 0.55, c[0] + 0.55, y - 5.7, y + 5.7, 9.0, H * 0.62, 'cat_arang', bawah=False)
        v = [(y - 5.4, H * 0.62), (y + 5.4, H * 0.62), (y + 3.4, H), (y + 0.8, H + 7.0), (y - 3.4, H)]
        jala([(c[0] + d, yy, zz) for d in (-0.5, 0.5) for yy, zz in v], [[4, 3, 2, 1, 0], [5, 6, 7, 8, 9]] + [[i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i] for i in range(5)], 'cat_arang')
        p = denah(sx, 0, c)
        prisma(besar(p, -1.0), 0, 9.0, GELAP, atas=False); prisma(besar(p, -0.85), 0.2, 8.6, 'kaca_bening', atas=False)
        sabuk(p, 8.4, 1.2, 'cat_putih', 0.5, bawah=True)
        for x, yy in p[:2] + p[-2:]:
            tiang(x, yy, 0, 8.6, 0.7, 'cat_putih')
    # jembatan langit bertingkat dengan busur gantung
    for z, w in ((58.0, 4.4), (96.0, 3.4)):
        B = (-6.2, 6.2, 1.8 - w / 2, 1.8 + w / 2)
        kotak(*susut(B, 0.1), z, z + 5.0, 'kain_biru')
        for s in 'db':
            bidang(B, s, 0, 12.4, z + 0.4, z + 4.6, 0.02, 'kaca_bening')
        kotak(*susut(B, -0.15), z - 0.7, z + 0.3, 'cat_putih'); kotak(*susut(B, -0.15), z + 4.6, z + 5.4, 'cat_putih')
        for y in (B[2], B[3]):
            q = [(-6.0 + 2 * i, z - 0.6 - 6.5 * abs(i / 3 - 1) ** 1.6) for i in range(7)]
            for tepi in (y - 0.2, y + 0.2):
                r = [[(a[0], tepi, a[1] - 0.5), (b[0], tepi, b[1] - 0.5), (b[0], tepi, b[1]), (a[0], tepi, a[1])] for a, b in zip(q, q[1:])]
                bidang2(r if tepi < y else [f[::-1] for f in r], 'cat_putih')
        semak(-5.6, 5.6, 1.2, 2.4, z + 5.35, 0.8, 'daun_hijau')
    # podium berombak penghubung
    P = [(-22.6, -6.0), (-12.0, -9.8), (0, -8.2), (12.0, -9.8), (22.6, -6.0), (22.6, 13.8), (-22.6, 13.8)]
    prisma(P, 0, 5.6, 'cat_putih', atas=False); prisma(besar(P, 0.05), 0.5, 4.4, GELAP, atas=False); prisma(besar(P, 0.15), 0.5, 4.4, 'kaca_bening', atas=False)
    sabuk(P, 4.6, 1.5, 'cat_putih', 0.9, atas=False, bawah=True); prisma(besar(P, 0.9), 6.0, 6.08, 'rumput')
    for a, b in zip(P[:4], P[1:5]):
        for k in range(1, 3):
            t = Vector(a).lerp(Vector(b), k / 3)
            e = (Vector(b) - Vector(a)).normalized() * 0.2
            bidang2([[(t.x - e.x, t.y - e.y - 0.25, 0.1), (t.x + e.x, t.y + e.y - 0.25, 0.1), (t.x + e.x, t.y + e.y - 0.25, 4.6), (t.x - e.x, t.y - e.y - 0.25, 4.6)]], 'kayu_jati')
    kanopi((-7, 7, -8.6, 0), 'd', 1, 13, 4.7, 4.6, 0.4, 'kayu_jati', 'cat_putih')
    tulis('MENARA LAYAR', 0.95, (0, -13.35, 5.7), 'kuningan')
    # kolam panjang berjajar palem
    for sx in (-1, 1):
        R = (min(sx * 7.6, sx * 22.6), max(sx * 7.6, sx * 22.6), -15.0, -11.6)
        kotak(*R, 0, 0.45, 'marmer_putih', bawah=False); lantai(susut(R, 0.4), 'air', 0.49)
        palem(sx * 15.0, -10.8, 8.6, 2.2, sx + 2, daun=8)
        for i in range(4):
            perdu(sx * (10.0 + i * 3.4), -10.7, 1.1, ('daun_hijau', 'daun_tua')[i % 2], i, 0.1)
        for i in range(3):
            perdu(sx * (17.0 + i * 2.0), 11.4, 1.3, ('daun_tua', 'daun_hijau')[i % 2], i, 6.0)


@aset('kantor_pusat_megah', 'Kantor Pusat Megah', K, 3, 3, 1_250_000_000_000, ('minimalis', 'tropis'), ['kantor', 'menara', 'gerbang', 'ikon'], el=16, az=30)
def kantor_pusat():
    pelataran(3, 3, 'granit_abu')
    # gerbang raksasa: dua menara disatukan jembatan puncak delapan lantai
    fh, z0, n = 3.9, 6.0, 25
    top = z0 + n * fh
    A, B = (-20.6, -8.2, -5.0, 11.0), (8.2, 20.6, -5.0, 11.0)
    for R, dalam in ((A, 'a'), (B, 'i')):
        I = susut(R, 0.55)
        massa(I, 0, top, 'kain_biru', atas=False)
        for s in 'dabi':
            h = top if s != dalam else top - 8 * fh
            for i in range(2):
                bidang(I, s, 0, panjang(I, s), z0 + (h - z0) * i / 2, z0 + (h - z0) * (i + 1) / 2, 0.12, 'kaca_bening')
            bidang(I, s, 0, panjang(I, s), 0.2, z0, 0.12, 'kaca_bening')
        for i in range(n):
            z = z0 + i * fh
            if i % 3 == 0:
                kotak(*R, z, z + 1.0, 'cat_putih', bawah=False)
            else:                                                            # pita pecahan: LOD2 hanya menyisakan tiap lantai ketiga
                for s in 'dabi':
                    k = 6
                    for j in range(k):
                        bidang(R, s, panjang(R, s) * j / k, panjang(R, s) * (j + 1) / k, z, z + 1.0, 0, 'cat_putih') if panjang(R, s) / k < 2.45 else [
                            bidang(R, s, panjang(R, s) * (j + q / 2) / k, panjang(R, s) * (j + (q + 1) / 2) / k, z, z + 1.0, 0, 'cat_putih') for q in (0, 1)]
        # bingkai batu di sudut luar
        for x in (R[0], R[1]):
            for y in (R[2], R[3]):
                kotak(x - 0.7, x + 0.7, y - 0.7, y + 0.7, 0, top + 1.4, 'marmer_putih', bawah=False)
    J = (-8.2, 8.2, -5.0, 11.0)
    zj = top - 8 * fh
    I = (-8.2, 8.2, -4.45, 10.45)
    kotak(*I, zj, top, 'kain_biru', atas=False)
    for s in 'db':
        bidang(I, s, 0, 16.4, zj, top, 0.12, 'kaca_bening')
        for i in range(1, 8):
            if i % 3 == 1:
                balok(I, s, 0, 16.4, zj + i * fh, zj + i * fh + 1.0, 0, 0.55, 'cat_putih', punggung=False)
            else:
                serpih(bidang(I, s, 0, 16.4, zj + i * fh, zj + i * fh + 1.0, 0.55, 'cat_putih'), 2.4)
        # rangka silang besar pada jembatan
        y = -5.35 if s == 'd' else 11.35
        for a, b in (((-8.2, zj), (0, top)), ((0, top), (8.2, zj)), ((-8.2, top), (0, zj)), ((0, zj), (8.2, top))):
            q = [(a[0] - 0.4, y, a[1]), (a[0] + 0.4, y, a[1]), (b[0] + 0.4, y, b[1]), (b[0] - 0.4, y, b[1])]
            bidang2([q if (s == 'd') == (b[1] > a[1]) else q[::-1]], 'kuningan')
    kotak(-8.9, 8.9, -5.4, 11.4, zj - 1.4, zj, 'marmer_putih')
    bidang2([[(-7.6, 10.6, zj - 1.44), (7.6, 10.6, zj - 1.44), (7.6, -4.6, zj - 1.44), (-7.6, -4.6, zj - 1.44)]], 'lampu_hangat')
    # atap menerus dengan taman dan landasan heli
    kotak(-21.4, 21.4, -5.8, 11.8, top, top + 1.4, 'marmer_putih')
    lantai((-20.4, 6.0, -4.8, 10.8), 'rumput', top + 1.44)
    helipad(14.0, 3.0, top + 1.4, 5.6)
    Q = (-6.0, 4.0, 1.0, 9.0)
    massa(Q, top + 1.4, top + 5.4, 'cat_arang'); kaca(Q, 'd', 0.6, 9.4, top + 2.0, top + 4.8); pelat(Q, top + 5.4, 0.4, 0.8, 'marmer_putih')
    pohon(-15.4, 2.0, 6.0, 2.8, 'daun_hijau', 3, 1, top + 1.4, 1)
    for i, (x, y) in enumerate(((-18.6, -2.6), (-11.4, 7.4), (-10.4, -2.6), (-18.4, 8.0), (3.0, -3.4), (-3.0, -3.2))):
        perdu(x, y, 1.0, ('daun_hijau', 'daun_tua', 'daun_muda')[i % 3], i, top + 1.4, None, 0)
    # mulion pecahan supaya kaca terbaca berpetak dari dekat
    for R in (A, B):
        for s in 'dai':
            for i in range(n):
                for k in range(1, 6):
                    u = panjang(R, s) * k / 6
                    if (i + k) % 3 == 0 and (not ((R is A and s == 'a') or (R is B and s == 'i')) or i < n - 8):
                        bidang(susut(R, 0.55), s, u - 0.65, u - 0.45, z0 + i * fh + 1.0, z0 + i * fh + 3.1, 0.2, 'cat_putih')
    # podium dan plaza berundak di bawah gerbang
    for sx in (-1, 1):
        P = (min(sx * 9.0, sx * 23.0), max(sx * 9.0, sx * 23.0), -11.0, 18.0)
        massa(P, 0, 6.0, 'batu_alam')
        kaca(P, 'd', 0.8, 13.2, 0.4, 5.0); kaca(P, 'a' if sx > 0 else 'i', 1.5, 27.5, 0.4, 5.0)
        atap_datar(P, 6.0, 'batu_alam', 0.7, 0.4, 'rumput')
        for i in range(4):
            perdu(sx * (11.4 + i * 3.1), -8.6, 1.0, ('daun_hijau', 'daun_tua')[i % 2], i, 6.0, None, 0)
    kotak(-8.6, 8.6, -9.0, 16.0, 0, 0.5, 'marmer_putih', bawah=False); kotak(-7.6, 7.6, -6.0, 15.0, 0.5, 1.0, 'marmer_putih', bawah=False)
    # lobi limasan kaca di tengah gerbang: rujukan pendopo
    for x in (-5.4, 5.4):
        for y in (-0.6, 9.2):
            tiang(x, y, 1.0, 7.0, 0.7, 'kayu_jati')
    kaca((-4.6, 4.6, 0.6, 8.6), 'd', 0, 9.2, 1.0, 6.4); massa((-4.6, 4.6, 0.6, 8.6), 1.0, 6.6, 'kain_biru')
    z, b = limas((-5.8, 5.8, -1.0, 9.6), 7.0, 22, 'genteng_beton', 1.4, 'kuningan', 'kayu_jati', potong=2.4, jurai=False)
    limas(susut(b, 0.1), z + 0.1, 50, 'genteng_beton', 0.3, 'kuningan', None, jurai=False)
    # kolam cermin panjang, jajaran palem, dan nama
    kotak(-6.0, 6.0, -22.6, -12.0, 0, 0.5, 'marmer_putih', bawah=False); lantai((-5.5, 5.5, -22.1, -12.5), 'air', 0.54)
    kotak(-5.6, 5.6, -23.5, -22.9, 0, 1.9, 'marmer_hitam', bawah=False); tulis('NUSANTARA RAYA', 0.72, (0, -23.56, 1.0), 'kuningan')
    for sx in (-1, 1):
        palem(sx * 8.4, -17.0, 9.6, 2.5, sx + 2, daun=9)
        for i in range(4):
            perdu(sx * 8.4, -22.0 + i * 3.2, 0.9, 'daun_muda', i, 0.1, None, 0)
        rumput_petak((min(sx * 11, sx * 23.4), max(sx * 11, sx * 23.4), -23.2, -13.0), tepi='marmer_putih')
        pohon(sx * 17.2, -18.0, 9.0, 3.0, ('daun_hijau', 'daun_tua')[sx > 0], sx + 2, 1, 0, 2)
        for i in range(4):
            perdu(sx * (13.0 + i * 2.9), -14.6, 0.95, ('daun_muda', 'daun_tua')[i % 2], i, 0.2, None, 0)
