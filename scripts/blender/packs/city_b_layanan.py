"""Kota bagian B: layanan warga (kesehatan, pendidikan, keamanan). Transportasi ada di modul city_c_*.py. Depan = -Y."""
import math

from city_b_kit import *  # noqa: F401,F403


# ==================================================================== kesehatan

@kota('puskesmas', 'Puskesmas', 'layanan', 1, 1, 2_200_000_000, ['tropis', 'minimalis'], ['kesehatan', 'era:kampung'])
def puskesmas():
    tapak(1, 1, 'paving')
    rumput(-7.5, -2.9, -7.5, -4.6)
    R = (-7.0, 7.0, 0.4, 7.0)
    rg(*R, 0, 3.7, 'cat_putih')
    panel(R, 'd', 0, 14, 0.1, 0.95, 'plastik_hijau')
    panel(R, 'k', 0, 6.6, 0.1, 0.95, 'plastik_hijau')
    limas(-7.6, 7.6, -0.6, 7.6, 3.7, 30, r=0.13)
    jendela(R, 'd', [1.3], 5, 1.4, 1.5, bing='plastik_hijau', tepi=0.7, lewat={('d', 0, 1), ('d', 0, 2)})
    jendela(R, 'kb', [1.3], {'k': 2, 'b': 4}, 1.4, 1.5, tepi=0.9)
    # selasar masuk beratap pelana dengan palang hijau
    G = (-4.6, 0.6, -3.4, 0.6)
    rg(-4.8, 0.8, -3.6, 0.4, 0, 0.25, 'teraso')
    tiang([(-4.3, -3.1), (0.3, -3.1)], 0.25, 3.3, 0.2, 'cat_putih', 4)
    pelana(-5.2, 1.2, -4.0, 1.6, 3.6, 32, arah='y', isi='cat_putih', od=0.35)
    palang((-4.6, 0.6, -3.7, 0), 'd', 2.6, 4.55, 1.05, alas=None)
    pintu(R, 'd', 5.0, 2.6, 2.6, 0.2, kaca=True)
    rumpun(-7.4, 7.4, 7.1, 7.7, 0.08, 40, 'paving', 2, 0.8)
    rumpun(-7.4, -2.9, -7.4, -4.6, 0.16, 30, 'rumput', 2)
    nama('PUSKESMAS', 0.46, -2.0, -4.12, 2.95, 'plastik_hijau', 'cat_putih', w=4.6)
    # teras ambulans
    rg(2.4, 6.8, -4.4, 0.4, 3.0, 3.25, 'cat_putih', bot=True)
    tiang([(2.7, -4.1), (6.5, -4.1)], 0.05, 3.0, 0.12, 'plastik_hijau', 4)
    mobil(4.6, -2.4, 0, 'cat_putih', kotak=True, sirene=True)
    B = Bidang()
    for s in (-1, 1):
        p = [(4.6 + s * 0.92, -1.9, 0.75), (4.6 + s * 0.92, -0.4, 0.75), (4.6 + s * 0.92, -0.4, 1.05), (4.6 + s * 0.92, -1.9, 1.05)]
        B.q(p if s > 0 else p[::-1], 'plastik_hijau')
    B.jadi()
    pohon(-6.2, -5.8, 4.8, 1.2, seed=3, n=1)
    pohon(-4.0, -6.2, 3.8, 0.9, seed=5, n=1)
    perdu(-7.4, -3.0, -7.5, -7.0, 0.6)


@kota('rumah_sakit', 'Rumah Sakit', 'layanan', 3, 2, 85_000_000_000, ['minimalis'], ['kesehatan', 'era:kota'], el=24)
def rumah_sakit():
    tapak(3, 2, 'paving')
    rumput(-23.4, -7, -15.4, -11.5)
    rumput(-23.4, -19.5, -11, 15)
    # blok rawat inap enam lantai
    R = (-18.0, 13.0, 3.0, 14.4)
    blok(*R, 0, 24.2, 'cat_putih', 0.9)
    pita(R, 'd', [1.0 + 4 * i for i in range(2, 6)], 2.0, tepi=1.0, n=6)
    pita(R, 'b', [1.0 + 4 * i for i in range(6)], 2.0, tepi=1.0, n=4)
    pita(R, 'l', [1.0 + 4 * i for i in range(6)], 2.0, tepi=1.4, n=1)
    for i in range(3, 6):
        rg(-18.4, 13.0, 2.2, 3.0, 4 * i - 0.05, 4 * i + 0.35, 'cat_hijau_sage', bot=True)
    # menara tangga hijau berpalang
    T = (13.0, 19.0, 1.0, 14.4)
    blok(*T, 0, 28.0, 'plastik_hijau', 0.8)
    palang(T, 'd', 3.0, 24.6, 4.0, 'cat_putih', None)
    palang(T, 'k', 6.7, 24.6, 4.0, 'cat_putih', None)
    pita(T, 'k', [1 + 4 * i for i in range(5)], 1.8, tepi=2.0, n=2)
    jendela(T, 'd', [2.0 + 4 * i for i in range(2, 5)], 1, 3.4, 2.2)
    # podium poliklinik dua lantai
    P = (-18.0, 10.5, -7.5, 3.0)
    blok(*P, 0, 8.0, 'cat_putih', 0.7)
    pita(P, 'dl', [0.7, 4.7], 2.5, tepi=0.7, n={'d': 6, 'l': 2})
    lis(*P, 3.75, 0.35, 0.3, 'cat_hijau_sage')
    rumpun(-17, 9.5, -6.8, 2.5, 8.05, 40, 'beton_halus', 3)
    # kanopi masuk dan UGD
    rg(-8.4, 1.4, -11.4, -7.5, 4.2, 4.8, 'cat_putih', bot=True)
    tiang([(-7.6, -10.8), (0.6, -10.8)], 0.05, 4.2, 0.25, 'plastik_hijau', 6)
    pintu(P, 'd', 14.4, 5.0, 3.0, 0.05, kaca=True, daun=3)
    nama('RUMAH SAKIT', 0.98, -3.5, -11.55, 4.75, 'cat_putih', 'plastik_hijau', w=9.6, h=1.5)
    U = (10.5, 21.5, -6.5, 1.0)
    blok(*U, 0, 4.6, 'cat_putih', 0.6)
    rg(10.8, 22.6, -11.0, -6.0, 3.9, 4.6, 'plastik_merah', bot=True)
    tiang([(12.0, -10.4), (21.6, -10.4)], 0.05, 3.9, 0.22, 'cat_putih', 4)
    pintu(U, 'd', 5.5, 6.0, 3.0, 0.05, kaca=True, daun=2)
    tulis('UGD', 0.9, 16.7, -11.06, 4.25, 'cat_putih')
    jendela(U, 'k', [1.2], 2, 2.0, 1.6)
    mobil(14.2, -8.2, 0, 'cat_putih', kotak=True, sirene=True)
    mobil(18.8, -8.6, 0, 'cat_putih', kotak=True, sirene=True)
    parkir(8, 23, -15.4, -12.0, 6)
    mobil(9.4, -13.7, 0, 'plastik_merah')
    mobil(19, -13.7, 180, 'cat_abu')
    # atap
    mesin(-12, 9, 24.2, 3.4, 2.2, 1.6)
    mesin(-5, 9, 24.2, 3.4, 2.2, 1.6)
    toren(6, 10, 24.2, 1.3, 2.6)
    for i, x in enumerate((-21.3, -15, -9.5)):
        pohon(x, -13.4, 6.2, 1.8, 'daun_hijau', i + 1, 1)
    pohon(-21.4, 2, 7.5, 1.8, 'daun_tua', 7, 1)
    pohon(-21.4, 10, 7.5, 1.8, 'daun_tua', 9, 1)


@kota('rumah_sakit_pusat', 'Rumah Sakit Pusat', 'layanan', 3, 3, 420_000_000_000, ['minimalis'], ['kesehatan', 'era:metropolitan'], el=18)
def rumah_sakit_pusat():
    tapak(3, 3, 'paving')
    rumput(-23.4, 23.4, -23.4, -20)
    P = (-20, 20, -11, 20)
    blok(*P, 0, 12.6, 'cat_putih', 0.8)
    pita(P, 'dkbl', [0.8, 5.0, 9.0], 2.6, tepi=0.8, n={'d': 6, 'k': 4, 'b': 4, 'l': 3})
    # menara A dengan helipad
    A = (-15.5, 0.5, -1.0, 15.0)
    blok(*A, 12.6, 43.0, 'cat_putih', 0.6)
    pita(A, 'dkbl', [13.8 + 3.8 * i for i in range(8)], 2.1, tepi=1.6, n=1)
    tonjol(A, 'd', [0.45, 15.55], 0.9, 12.6, 43.6, 0.5, 'plastik_hijau', False)
    tonjol(A, 'k', [0.45, 15.55], 0.9, 12.6, 43.6, 0.5, 'plastik_hijau', False)
    for i, (x, y) in enumerate(((-13, 1.5), (-2, 1.5), (-13, 12.5), (-2, 12.5))):
        batang((x, y, 43.0), (x + (-7.5 - x) * -0.12, y + (7 - y) * -0.12, 46.9), 0.5, 'baja_putih')
    pelat(ngon(9.6, 12, (-7.5, 7.0), 15), 46.8, 47.5, 'baja_putih', 'beton_halus')
    B = Bidang()
    c = (-7.5, 7.0)
    B.q([(*p, 47.55) for p in ngon(7.2, 20, c)], 'cat_putih')
    B.q([(*p, 47.6) for p in ngon(6.6, 20, c)], 'aspal')
    for x0, x1, y0, y1 in ((-2.3, -1.3, -2.8, 2.8), (1.3, 2.3, -2.8, 2.8), (-1.3, 1.3, -0.5, 0.5)):
        B.datar(c[0] + x0, c[0] + x1, c[1] + y0, c[1] + y1, 47.66, 'cat_putih')
    B.jadi()
    # menara B lebih rendah dan jembatan penghubung
    C = (7.0, 18.0, 1.0, 18.0)
    blok(*C, 12.6, 31.0, 'cat_hijau_sage', 0.7)
    pita(C, 'dkb', [13.8 + 3.7 * i for i in range(5)], 2.1, tepi=0.9, n=2)
    J = (0.5, 7.0, 5.0, 9.5)
    for z in (17.2, 24.6):
        rg(*J, z, z + 3.0, 'cat_putih', bot=True)
        pita(J, 'd', [z + 0.6], 1.9, tepi=0.2, n=2)
    palang((-15.5, 0.5, -1.2, 15), 'd', 8.0, 40.0, 4.6, 'plastik_hijau', 'cat_putih', 0.2)
    palang(A, 'k', 8.0, 40.0, 4.6, 'plastik_hijau', 'cat_putih', 0.25)
    # taman atap
    rumput(-19, -16.4, -9.5, 18, 12.85)
    rumput(1.5, 6.4, -9.5, 3.5, 12.85)
    pohon(4, -5, 4.2, 1.6, 'daun_hijau', 3, 1, 12.8)
    mesin(12.5, 13, 31.0, 5, 3, 2.0)
    toren(12.5, 5, 31.0, 1.6, 3.0)
    # pintu utama
    rg(-9, 9, -17.5, -11, 5.2, 6.1, 'cat_putih', bot=True)
    tiang([(-7.8, -16.6), (7.8, -16.6)], 0.05, 5.2, 0.4, 'plastik_hijau', 8)
    pintu(P, 'd', 20, 9, 3.8, 0.05, kaca=True, daun=4)
    nama('RUMAH SAKIT PUSAT', 1.45, 0, -17.7, 6.0, 'cat_putih', 'plastik_hijau', w=18.5, h=2.2)
    rg(12.5, 22.8, -16.5, -11, 4.0, 4.7, 'plastik_merah', bot=True)
    tiang([(13.5, -15.8), (21.8, -15.8)], 0.05, 4.0, 0.25, 'cat_putih', 4)
    tulis('UGD', 1.45, 17.6, -16.7, 5.4, 'plastik_merah')
    mobil(16, -13.8, 0, 'cat_putih', kotak=True, sirene=True)
    mobil(19.4, -14.2, 0, 'cat_putih', kotak=True, sirene=True)
    for i, x in enumerate((-20, -13, 13, 20)):
        pohon(x, -21.6, 7, 1.9, 'daun_tua' if i % 2 else 'daun_hijau', i + 2, 1)
    parkir(-22.8, -11, -18.6, -13.4, 4)
    mobil(-21, -16, 0, 'cat_arang')
    mobil(-15.6, -16, 0, 'plastik_biru')


# ==================================================================== pendidikan

@kota('paud', 'PAUD', 'layanan', 1, 1, 750_000_000, ['kampung', 'tropis'], ['pendidikan', 'era:kampung'], el=28)
def paud():
    tapak(1, 1, 'rumput', 0.1)
    B = Bidang()
    B.datar(-1.4, 1.4, -7.7, 1, 0.13, 'paving')
    B.q([(p[0], p[1], 0.14) for p in ngon(2.5, 12, (4.6, -4.4))], 'pasir')
    B.jadi()
    rumpun(-7.6, -1.6, -7.6, 1, 0.1, 40)
    # tiga rumah kecil berwarna
    for x0, x1, h, m, g_ in ((-7.0, -2.6, 2.9, 'cat_kuning', 'plastik_biru'), (-2.6, 2.6, 3.9, 'cat_terakota', 'genteng_tanah'), (2.6, 7.0, 2.9, 'cat_biru_langit', 'plastik_hijau')):
        y0 = 0.4 if abs(x0 + x1) < 1 else 1.4
        R = (x0, x1, y0, 7.0)
        rg(*R, 0, h, m)
        pelana(x0 - 0.35, x1 + 0.35, y0 - 0.6, 7.4, h, 42, g_, 'y', isi=m, od=0.6)
        c = (x0 + x1) / 2
        if y0 < 1:
            pintu(R, 'd', 2.6, 1.7, 2.3, 0.1, 'bunga_kuning', 'cat_putih')
            F = Muka(*R, 'd')
            B = Bidang()
            B.q([(c + p[0], y0 - 0.12, 4.9 + p[1]) for p in ngon(0.75, 10)], 'cat_putih')
            B.q([(c + p[0], y0 - 0.17, 4.9 + p[1]) for p in ngon(0.6, 10)], 'baja_hitam')
            B.jadi()
        else:
            jendela(R, 'dkl' if x0 > 0 else 'dl', [1.0], {'d': 2, 'k': 3, 'l': 3}, 1.1, 1.2, bing='cat_putih', tepi=0.6)
    nama('PAUD CERIA', 0.42, 0, 0.0, 2.9, 'cat_putih', 'plastik_merah', w=3.6, h=0.6)
    # perosotan
    rg(3.4, 4.6, -3.6, -2.5, 1.5, 1.62, 'plastik_merah', bot=True)
    tiang([(3.45, -3.5), (4.55, -3.5), (3.45, -2.6), (4.55, -2.6)], 0.05, 3.0, 0.07, 'bunga_kuning', 4)
    atap([(3.1, 4.9, -3.9, -2.2, 3.0), (4, 4, -3.05, -3.05, 3.8)], 'plastik_biru', 'plastik_biru', 'plastik_biru', 0.08, False)
    M([(3.6, -3.6, 1.6), (4.4, -3.6, 1.6), (4.4, -6.0, 0.25), (3.6, -6.0, 0.25)], [(3, 2, 1, 0)], 'plastik_hijau')
    for x in (3.55, 4.45):
        batang((x, -3.6, 1.72), (x, -6.0, 0.37), 0.09, 'plastik_hijau', 0.3)
    # ayunan
    kisi([((-6.6, -4.5, 0.1), (-6.3, -4.0, 2.4)), ((-6.6, -3.5, 0.1), (-6.3, -4.0, 2.4)), ((-3.2, -4.5, 0.1), (-3.5, -4.0, 2.4)), ((-3.2, -3.5, 0.1), (-3.5, -4.0, 2.4)), ((-6.3, -4.0, 2.4), (-3.5, -4.0, 2.4))], 0.13, 'plastik_merah')
    for x in (-5.6, -4.2):
        kisi([((x - 0.25, -4.0, 2.4), (x - 0.25, -4.0, 0.6)), ((x + 0.25, -4.0, 2.4), (x + 0.25, -4.0, 0.6))], 0.05, 'baja_putih')
        rg(x - 0.3, x + 0.3, -4.15, -3.85, 0.5, 0.6, 'plastik_biru', bot=True)
    # pagar pensil warna
    for i in range(8):
        x = (-7.2 + i * 1.6) if i < 4 else (2.4 + (i - 4) * 1.6)
        m = ('plastik_merah', 'bunga_kuning', 'plastik_biru', 'plastik_hijau')[i % 4]
        putar([(0.24, 0), (0.24, 1.1), (0, 1.6)], x, -7.4, 0.05, m, 5, 20)
    for s in (-1, 1):
        rg(*sorted((s * 1.9, s * 7.6)), -7.5, -7.4, 0.45, 0.6, 'cat_putih', bot=True)
    pohon(-6.6, -0.9, 4.6, 1.1, 'daun_hijau', 2, 1)
    pohon(6.9, -0.6, 4.0, 0.9, 'daun_tua', 4, 1)


@kota('sekolah_dasar', 'Sekolah Dasar', 'layanan', 2, 1, 3_800_000_000, ['tropis', 'kampung'], ['pendidikan', 'era:kampung'], el=28)
def sekolah_dasar():
    tapak(2, 1, 'paving')
    rumput(-15.4, -10, -7.4, -4.6)
    rumput(9.6, 15.4, -7.4, -4.6)
    B = Bidang()
    B.datar(-7.5, 7.5, -5.0, 1.2, 0.12, 'tanah')
    B.jadi()
    garis([(-6.6, -4.4, 6.6, -4.4), (-6.6, 0.6, 6.6, 0.6), (-6.6, -4.4, -6.6, 0.6), (6.6, -4.4, 6.6, 0.6), (0, -4.4, 0, 0.6)], 0.15)
    # kelas berderet berselasar
    R = (-9.2, 9.2, 3.4, 7.4)
    rg(*R, 0, 3.8, 'cat_krem')
    panel(R, 'd', 0, 18.4, 0.3, 1.15, 'plastik_merah')
    rg(-9.2, 9.2, 1.7, 3.4, 0, 0.3, 'ubin_tegel_merah')
    tiang([(-9 + 3.6 * i, 1.9) for i in range(6)], 0.3, 3.0, 0.13, 'cat_putih', 4)
    pelana(-9.9, 9.9, 0.9, 7.7, 3.7, 29, isi='cat_krem', od=0.7)
    jendela(R, 'd', [1.4], 6, 1.9, 1.4, bing='cat_putih', tepi=1.9)
    for u in (0.95, 6.2, 12.2, 17.45):
        pintu(R, 'd', u, 1.0, 2.3, 0.3, 'kayu_jati', 'cat_putih', daun=1)
    # sayap kiri dan kanan
    for s in (-1, 1):
        x0, x1 = sorted((s * 10.2, s * 15.0))
        S = (x0, x1, -3.6, 7.2)
        rg(*S, 0, 3.8, 'cat_krem')
        pelana(x0 - 0.6, x1 + 0.6, -4.3, 7.6, 3.8, 31, arah='y', isi='cat_krem', od=0.6)
        k = 'l' if s > 0 else 'k'
        panel(S, k, 0, 10.8, 0.1, 1.05, 'plastik_merah')
        panel(S, 'd', 0, 4.8, 0.1, 1.05, 'plastik_merah')
        jendela(S, k + 'd', [1.4], {'k': 4, 'l': 4, 'd': 2}, 1.4, 1.4, bing='cat_putih', tepi=0.8, bs='dkl')
        if s > 0:
            jendela(S, 'k', [1.4], 4, 1.4, 1.4, tepi=0.8)
    bendera(0, -0.2, 8)
    # gerbang
    for x in (-3.4, 3.4):
        bx(x, -7.1, 0, 0.8, 0.8, 3.0, 'cat_krem', top='genteng_tanah')
    nama('SEKOLAH DASAR', 0.66, 0, -7.35, 2.75, 'plastik_merah', 'cat_putih', w=7.8, h=1.0)
    tembok([(-15.4, -7.4, -3.9, -7.4), (3.9, -7.4, 15.4, -7.4)], 1.1, 0.22, 'cat_krem')
    pohon(-8.7, -3.4, 5.6, 1.7, 'daun_tua', 3, 2)
    pohon(8.7, -3.6, 5.2, 1.5, 'daun_hijau', 5, 1)
    pohon(12.8, -6.0, 4.4, 1.1, 'daun_hijau', 6, 1)


def ring_basket(x, y, rz):
    def r():
        batang((0, 0.9, 0), (0, 0.9, 3.0), 0.2, 'baja_hitam')
        batang((0, 0.9, 2.9), (0, 0, 3.3), 0.16, 'baja_hitam')
        rg(-0.95, 0.95, -0.05, 0.05, 2.9, 4.1, 'cat_putih', bot=True)
        rg(-0.25, 0.25, -0.5, -0.05, 3.05, 3.12, 'plastik_merah', bot=True)
    return grup(r, loc=(x, y, 0.05), rz=rz)


@kota('sekolah_menengah', 'Sekolah Menengah', 'layanan', 2, 2, 14_500_000_000, ['minimalis', 'tropis'], ['pendidikan', 'era:kota_kecil', 'era:kota'], el=28)
def sekolah_menengah():
    tapak(2, 2, 'paving')
    rumput(-15.4, -4.4, -15.4, -11.8)
    rumput(4.4, 15.4, -15.4, -11.8)
    # gedung kelas U tiga lantai berselasar terbuka
    R = (-13.6, 13.6, 7.4, 14.6)
    rg(*R, 0, 11.4, 'cat_krem')
    limas(-14.6, 14.6, 6.0, 15.4, 11.4, 30, r=0.15)
    L = (-14.8, -7.6, -8.6, 7.4)
    rg(*L, 0, 11.4, 'cat_krem')
    pelana(-15.4, -7.0, -9.4, 9.6, 11.4, 30, arah='y', isi='cat_krem', od=0.8)
    for z in (3.7, 7.4):
        rg(-6.0, 13.6, 5.8, 7.4, z - 0.25, z, 'cat_putih', bot=True)
        rg(-6.0, 13.6, 5.75, 5.85, z, z + 1.0, 'plastik_biru', bot=True)
        rg(-7.6, -6.0, -8.6, 7.4, z - 0.25, z, 'cat_putih', bot=True)
        rg(-6.05, -5.95, -8.6, 5.8, z, z + 1.0, 'plastik_biru', bot=True)
    tiang([(-2.5, 5.9), (2.8, 5.9), (8.1, 5.9), (13.4, 5.9), (-6.1, -8.4), (-6.1, -3.6), (-6.1, 1.2), (-6.1, 5.9)], 0.05, 11.2, 0.2, 'cat_putih', 4)
    jendela(R, 'd', [1.2, 4.9, 8.6], 5, 2.2, 1.5, tepi=8.6)
    jendela(R, 'bk', [1.2, 4.9, 8.6], {'b': 6, 'k': 2}, 2.4, 1.5, tepi=1.2)
    jendela(L, 'kld', [1.2, 4.9, 8.6], {'k': 4, 'l': 4, 'd': 2}, 2.2, 1.5, tepi=1.0)
    # aula beratap lengkung
    A = (4.6, 15.0, -9.0, 2.6)
    rg(*A, 0, 5.4, 'cat_biru_langit')
    lengkung(4.2, 15.4, -9.6, 3.2, 5.4, 2.3, 'atap_spandek', 'y', 8, 0.2, isi='cat_biru_langit', od=0.6)
    pintu(A, 'd', 5.2, 3.2, 3.0, 0.05, kaca=True)
    jendela(A, 'kl', [2.6], 4, 1.8, 1.8, tepi=0.9)
    tulis('AULA', 0.66, 9.8, -9.12, 4.5, 'cat_putih')
    # lapangan basket
    B = Bidang()
    B.datar(-5.4, 3.8, -9.8, 4.6, 0.12, 'plastik_hijau')
    B.datar(-4.5, 2.9, -9.0, 3.8, 0.15, 'plastik_biru')
    B.q([(-0.8 + p[0], -2.6 + p[1], 0.18) for p in ngon(1.4, 12)], 'cat_putih')
    B.q([(-0.8 + p[0], -2.6 + p[1], 0.2) for p in ngon(1.25, 12)], 'plastik_biru')
    B.jadi()
    garis([(-4.5, -9.0, 2.9, -9.0), (-4.5, 3.8, 2.9, 3.8), (-4.5, -9, -4.5, 3.8), (2.9, -9, 2.9, 3.8), (-4.5, -2.6, 2.9, -2.6)], 0.22)
    ring_basket(-0.8, 3.6, 0)
    ring_basket(-0.8, -8.8, 180)
    bendera(-0.8, -11.2, 9)
    for x in (-3.8, 3.8):
        bx(x, -14.9, 0, 1.0, 1.0, 3.6, 'plastik_biru', top='cat_putih')
    nama('SEKOLAH MENENGAH', 0.7, 0, -15.3, 3.4, 'cat_putih', 'plastik_biru', w=9.2, h=1.1)
    tembok([(-15.4, -15.2, -4.3, -15.2), (4.3, -15.2, 15.4, -15.2)], 1.2, 0.25, 'cat_krem')
    for i, (x, y) in enumerate(((-13, -12.6), (-7.4, -12.8), (7.6, -12.8), (13.2, -12.6))):
        pohon(x, y, 5.6, 1.6, 'daun_tua' if i % 2 else 'daun_hijau', i + 3, 1)


@kota('universitas', 'Universitas', 'layanan', 4, 3, 260_000_000_000, ['tropis', 'minimalis'], ['pendidikan', 'era:kota', 'era:metropolitan'], el=26)
def universitas():
    tapak(4, 3, 'rumput', 0.1)
    B = Bidang()
    B.datar(-4, 4, -23.7, 4, 0.13, 'paving')
    B.datar(-31.7, 31.7, -8.5, -4.5, 0.14, 'paving')
    B.q([(p[0], p[1], 0.16) for p in ngon(8.5, 24, (0, -6.5))], 'paving')
    B.jadi()
    rumpun(-31, -5, -23, -9, 0.1, 80)
    rumpun(5, 31, -23, -9, 0.1, 80)
    air_mancur(0, -6.5, 3.6, seg=10)
    # rektorat: menara delapan lantai bertopi limasan susun
    P = (-13, 13, 6, 21)
    blok(*P, 0, 8.4, 'cat_putih', 0.7)
    pita(P, 'dkbl', [0.9, 4.9], 2.5, tepi=0.8, n={'d': 6, 'k': 3, 'b': 3, 'l': 3})
    T = (-7, 7, 8, 20)
    rg(*T, 8.4, 34, 'cat_putih')
    pita(T, 'dkbl', [9.6 + 4 * i for i in range(6)], 2.3, tepi=1.3, n=1)
    tonjol(T, 'dk', lambda L: [0.6, L / 2, L - 0.6], 0.8, 8.4, 34, 0.7, 'kayu_jati', False)
    atap([(-9.4, 9.4, 5.6, 22.4, 34), (-4.6, 4.6, 10.4, 17.6, 36.2)], r=0.2)
    rg(-4.2, 4.2, 10.8, 17.2, 36, 38, 'cat_putih')
    joglo(-6.4, 6.4, 8.6, 19.4, 38, 22, 52, 0.45, r=0.18)
    putar([(0.35, 0), (0.55, 0.6), (0.15, 1.4), (0, 3.4)], 0, 14, 45.0, 'kuningan', 6, 40)
    rg(-6, 6, 1.4, 6, 5.2, 6.0, 'cat_putih', bot=True)
    tiang([(-5, 2.2), (5, 2.2)], 0.1, 5.1, 0.35, 'kayu_jati', 6)
    pintu(P, 'd', 13, 6.5, 3.4, 0.1, kaca=True, daun=4)
    # dua gedung fakultas bertepi teritisan
    for s in (-1, 1):
        x0, x1 = sorted((s * 17, s * 30.6))
        F = (x0, x1, 4, 21)
        rg(*F, 0, 15.6, 'cat_krem' if s < 0 else 'cat_terakota')
        pita(F, 'dkbl', [1.0, 4.9, 8.8, 12.4], 2.2, tepi=1.0, n=1)
        limas(x0 - 1.0, x1 + 0.95 if s > 0 else x1 + 1.0, 2.8, 22.2, 15.6, 28, bubung=False)
        rg(*sorted((s * 13, s * 17)), 11, 15, 4.6, 7.8, 'cat_putih', bot=True)
    # auditorium berkubah pipih dan perpustakaan
    c = (-21.5, -14.6)
    sil(*c, 0, 7.2, 4.6, 'cat_putih', 16)
    sil(*c, 1.0, 7.3, 2.6, 'kaca_bening', 16)
    putar([(8.6, 0), (8.6, 0.5), (6.8, 1.9), (4.0, 3.0), (0, 3.6)], *c, 4.6, ['atap_spandek', 'cat_putih'], 16, 40, [1, 0, 0, 0])
    putar([(0, 0), (8.6, 0.01)], *c, 4.59, 'cat_putih', 16)
    Q = (14.5, 29, -21, -11.5)
    blok(*Q, 0, 7.6, 'cat_putih', 0.6)
    pita(Q, 'dkl', [0.8, 4.4], 2.4, tepi=0.6, n={'d': 4, 'k': 2, 'l': 2})

    # gerbang
    for s in (-1, 1):
        bx(s * 6.2, -22.6, 0, 2.2, 1.4, 5.6, 'bata_merah', t=0.8, top='batu_candi')

    nama('UNIVERSITAS GRIYA', 1.3, 0, -23.3, 5.5, 'cat_putih', 'baja_hitam', w=16.5, h=2.0, d=0.6)
    for i, (x, y) in enumerate(((-9.5, -18), (10.2, -14.5), (-14.5, 0), (28.5, -2))):
        pohon(x, y, 8.5, 2.7, 'daun_tua' if i % 2 else 'daun_hijau', i + 2, 1)


@kota('perpustakaan', 'Perpustakaan', 'layanan', 2, 1, 9_600_000_000, ['minimalis', 'tropis'], ['pendidikan', 'era:kota'], el=22)
def perpustakaan():
    tapak(2, 1, 'paving')
    rumput(-15.4, -8.6, -7.4, -4.2)
    rumput(9.4, 15.4, -7.4, 0)
    # empat massa bertumpuk menyerupai buku yang digeser
    lapis = [(-11.5, 8.5, -3.6, 6.8, 'cat_terakota'), (-9.0, 11.6, -4.6, 6.0, 'cat_krem'), (-12.4, 7.4, -3.4, 7.2, 'cat_hijau_sage'), (-8.6, 10.6, -4.4, 6.4, 'cat_biru_langit')]
    for i, (x0, x1, y0, y1, m) in enumerate(lapis):
        z = 0.1 + 3.7 * i
        # sampul: pelat bawah, pelat atas, punggung; isi: kaca bergaris halaman
        rg(x0, x1, y0, y1, z, z + 0.42, m, bot=True)
        rg(x0, x1, y0, y1, z + 3.28, z + 3.7, m, bot=True)
        kiri = i % 2 == 0
        rg(*((x0, x0 + 0.6) if kiri else (x1 - 0.6, x1)), y0, y1, z + 0.42, z + 3.28, m)
        K = (x0 + 0.6, x1 - 0.8, y0 + 0.8, y1 - 0.7) if kiri else (x0 + 0.8, x1 - 0.6, y0 + 0.8, y1 - 0.7)
        rg(*K, z + 0.42, z + 3.28, 'cat_putih')
        pita(K, 'd', [z + 0.62], 2.45, tepi=0.5, n=5)
        pita(K, 'k' if kiri else 'l', [z + 0.62], 2.45, tepi=0.6, n=3)
        pita(K, 'b', [z + 0.62], 2.45, tepi=0.8, n=3)
        if not kiri:
            panel((x0, x1, y0, y1), 'k', 0.6, 10.0, z + 1.4, z + 1.9, 'kuningan')
            panel((x0, x1, y0, y1), 'k', 0.6, 10.0, z + 2.3, z + 2.5, 'kuningan')
    # pembatas buku merah menjulur di muka
    rg(3.0, 4.6, -5.15, -4.45, 2.6, 15.2, 'plastik_merah', bot=True)
    M([(3.0, -5.15, 2.6), (3.8, -5.15, 2.6), (3.0, -5.15, 1.5), (3.8, -5.15, 2.6), (4.6, -5.15, 2.6), (4.6, -5.15, 1.5)], [(2, 1, 0), (5, 4, 3)], 'plastik_merah')
    pintu((-10.9, 7.7, -2.8, 6), 'd', 8.6, 4.2, 2.7, 0.2, kaca=True, daun=3)
    tangga(-2.3, -5.6, 7, 0.45, 3, 'beton_halus', 0.65)
    nama('PERPUSTAKAAN', 0.86, -4.2, -4.75, 7.5, 'cat_krem', 'baja_hitam', w=9.4, h=1.05, d=0.12)
    # atap hijau dan ruang baca luar
    rumput(-7.6, 9.6, -3.4, 5.4, 15.05)
    pohon(-4.5, 1.5, 3.4, 1.3, 'daun_hijau', 3, 1, 15)
    pohon(5.6, 2.5, 3.0, 1.1, 'daun_tua', 5, 1, 15)
    pohon(12.8, -4.2, 6.5, 2.0, 'daun_tua', 8, 1)
    pohon(-13.2, -5.4, 5.4, 1.5, 'daun_hijau', 9, 1)
    bangku(11, -6.4)
    bangku(-10.4, -6.6)


# ==================================================================== keamanan

@kota('pos_polisi', 'Pos Polisi', 'layanan', 1, 1, 900_000_000, ['minimalis'], ['keamanan', 'era:kampung', 'era:kota_kecil'], el=24)
def pos_polisi():
    tapak(1, 1, 'paving')
    rumput(-7.4, -4.8, -2, 7.4)
    rumput(-7.4, 7.4, 6.0, 7.4)
    R = (-4.4, 3.4, -1.2, 5.4)
    rg(*R, 0, 3.5, 'cat_putih')
    U = (-4.4, 0.4, -1.2, 5.4)
    rg(*U, 3.5, 6.7, 'cat_putih')
    limas(-5.1, 1.1, -2.0, 6.1, 6.7, 28, 'genteng_beton', r=0.12)
    rg(0.4, 3.7, -1.5, 5.7, 3.5, 3.8, 'cat_putih')
    for r, z in ((R, 2.65), (U, 5.9)):
        B = Bidang()
        for s in 'dkl':
            F = Muka(*r, s)
            B.r(F, 0, F.L, z, z + 0.65, 0.05, 'plastik_biru')
        B.jadi()
    panel(R, 'd', 0, 7.8, 0, 0.7, 'cat_arang')
    jendela(R, 'dk', [1.0], {'d': 2, 'k': 2}, 1.8, 1.4, tepi=0.7)
    jendela(U, 'dklb', [4.4], {'d': 2, 'k': 2, 'l': 2, 'b': 2}, 1.5, 1.3, tepi=0.6)
    pintu(R, 'd', 3.9, 1.5, 2.4, 0.05, kaca=True)
    # kanopi bertulisan dan lampu rotator
    rg(-4.8, 3.8, -3.6, -1.2, 3.0, 3.35, 'plastik_biru', bot=True)
    tiang([(-4.4, -3.3), (3.4, -3.3)], 0.05, 3.0, 0.1, 'cat_putih', 4)
    nama('POS POLISI', 0.48, -0.5, -3.75, 3.3, 'plastik_biru', 'cat_putih', w=4.6)
    rg(-2.6, -1.4, 1.6, 2.4, 8.4, 8.9, 'baja_hitam')
    rg(-2.55, -2.05, 1.65, 2.35, 8.9, 9.25, 'plastik_merah')
    rg(-1.95, -1.45, 1.65, 2.35, 8.9, 9.25, 'plastik_biru')
    sil(2.2, 4.4, 3.8, 0.06, 5.0, 'aluminium', 4)
    # mobil patroli, portal, dan rambu
    mobil(5.8, 1.0, 0, 'cat_putih', sirene=True)
    B = Bidang()
    for s in (-1, 1):
        p = [(5.8 + s * 0.9, -0.9, 0.62), (5.8 + s * 0.9, 2.8, 0.62), (5.8 + s * 0.9, 2.8, 0.88), (5.8 + s * 0.9, -0.9, 0.88)]
        B.q(p if s > 0 else p[::-1], 'plastik_biru')
    B.jadi()
    bx(4.4, -6.2, 0, 0.5, 0.5, 1.1, 'plastik_biru')
    batang((4.4, -6.2, 1.0), (7.6, -6.2, 1.0), 0.14, 'plastik_merah')
    for x in (-6, -4.2, -2.4):
        putar([(0.28, 0), (0.05, 0.75), (0, 0.76)], x, -6.6, 0.05, 'plastik_merah', 6, 30)
    bendera(-6.6, -4.2, 6.5)
    pohon(-6.2, 3.0, 5.4, 1.1, 'daun_hijau', 4, 1)
    pohon(6.4, 6.2, 5.0, 1.0, 'daun_tua', 5, 1)


@kota('kantor_polisi', 'Kantor Polisi', 'layanan', 2, 1, 12_000_000_000, ['minimalis'], ['keamanan', 'era:kota'], el=24)
def kantor_polisi():
    tapak(2, 1, 'paving')
    rumput(-15.4, -9, -7.4, -5.6)
    R = (-13.6, 7.2, 0.2, 7.2)
    blok(*R, 0, 11.4, 'cat_putih', 0.8)
    pita(R, 'dkl', [1.0, 4.9, 8.6], 1.9, tepi=0.9, n={'d': 5, 'k': 2, 'l': 2})
    pita(R, 'b', [1.0, 4.9, 8.6], 1.9, tepi=0.9, n=3)
    lis(*R, 3.5, 0.55, 0.12, 'plastik_biru')
    lis(*R, 7.3, 0.55, 0.12, 'plastik_biru')
    # bidang depan miring berlambang bintang
    T = (-6.6, 0.4, -1.4, 0.4)
    rg(*T, 0, 14.4, 'plastik_biru')
    B = Bidang()
    c = (-3.1, 11.2)
    B.q([(c[0] + p[0], -1.5, c[1] + p[1]) for p in ngon(2.1, 14)], 'cat_putih')
    st = [(c[0] + r * math.cos(math.radians(90 + 36 * i)), -1.58, c[1] + r * math.sin(math.radians(90 + 36 * i))) for i, r in enumerate([1.75, 0.72] * 5)]
    for i in range(0, 10, 2):
        B.q([(c[0], -1.58, c[1]), st[i - 1], st[i], st[i + 1]], 'kuningan')
    B.jadi()
    rg(-8.4, 2.2, -4.6, -1.2, 3.6, 4.2, 'cat_putih', bot=True)
    tiang([(-7.8, -4.1), (1.6, -4.1)], 0.05, 3.6, 0.22, 'cat_putih', 6)
    pintu(T, 'd', 3.5, 4.2, 2.8, 0.05, kaca=True, daun=3)
    nama('KANTOR POLISI', 0.78, -3.1, -4.75, 4.1, 'cat_putih', 'plastik_biru', w=8.2, h=1.1)
    # garasi patroli dan menara radio
    G = (8.0, 15.2, 1.6, 7.2)
    blok(*G, 0, 4.0, 'cat_putih', 0.5)
    for u in (2.0, 5.2):
        panel(G, 'd', u - 1.35, u + 1.35, 0.05, 2.9, 'atap_spandek', 0.08)
    panel(G, 'd', 0, 7.2, 3.2, 3.9, 'plastik_biru', 0.08)
    kisi([((11.6 + sx * 0.8, 4.6 + sy * 0.8, 4.0), (11.6 + sx * 0.15, 4.6 + sy * 0.15, 17)) for sx in (-1, 1) for sy in (-1, 1)] + [((11.6 - 0.62, 4.6 - 0.6, 7), (11.6 + 0.5, 4.6 - 0.5, 10)), ((11.6 + 0.5, 4.6 - 0.5, 10), (11.6 - 0.35, 4.6 - 0.35, 13))], 0.16, 'plastik_merah')
    for i, x in enumerate((9.4, 12.4)):
        mobil(x, -1.6, 0, 'cat_putih', sirene=True)
        B = Bidang()
        for s in (-1, 1):
            p = [(x + s * 0.9, -3.5, 0.62), (x + s * 0.9, 0.2, 0.62), (x + s * 0.9, 0.2, 0.9), (x + s * 0.9, -3.5, 0.9)]
            B.q(p if s > 0 else p[::-1], 'plastik_biru')
        B.jadi()
    parkir(4.4, 15.3, -7.4, -5.2, 5)
    mesin(-10, 4, 11.4, 2.6, 1.8, 1.4)
    toren(4.4, 4.2, 11.4, 1.0, 2.2)
    bendera(-11.4, -3.2, 10)
    pohon(-13.4, -6.0, 5.4, 1.4, 'daun_tua', 3, 1)
    pohon(-9.6, -6.4, 4.4, 1.1, 'daun_hijau', 4, 1)


@kota('markas_tentara', 'Markas Tentara', 'layanan', 3, 2, 45_000_000_000, ['industrial'], ['keamanan', 'era:kota'], el=30)
def markas_tentara():
    tapak(3, 2, 'rumput', 0.1)
    rumpun(-23, 23, -15, -10, 0.1, 70)
    B = Bidang()
    B.datar(-3.2, 3.2, -15.7, -9, 0.13, 'aspal')
    B.datar(-13, 13, -9.2, 3.2, 0.14, 'aspal')
    B.jadi()
    garis([(-11.5, -8, 11.5, -8), (-11.5, 2, 11.5, 2), (-11.5, -8, -11.5, 2), (11.5, -8, 11.5, 2), (-11.5, -3, -4, -3), (4, -3, 11.5, -3)], 0.17, w=0.22)
    # markas komando
    R = (-11, 11, 6.0, 14.0)
    rg(*R, 0, 7.6, 'cat_hijau_sage')
    limas(-12, 12, 5.0, 15.0, 7.6, 28, 'genteng_beton', r=0.16)
    panel(R, 'd', 0, 22, 0, 0.9, 'daun_tua')
    jendela(R, 'dkbl', [1.4, 4.9], {'d': 6, 'k': 2, 'b': 5, 'l': 2}, 1.7, 1.5, bing='cat_putih', tepi=1.0)
    G = (-3.2, 3.2, 3.6, 6.2)
    rg(*G, 0, 8.6, 'cat_putih')
    pintu(G, 'd', 3.2, 2.8, 3.0, 0.1, 'kayu_jati', 'kuningan')
    B = Bidang()
    st = [(r * math.cos(math.radians(90 + 36 * i)), 3.5, 6.5 + r * math.sin(math.radians(90 + 36 * i))) for i, r in enumerate([1.3, 0.54] * 5)]
    for i in range(0, 10, 2):
        B.q([(0, 3.5, 6.5), st[i - 1], st[i], st[i + 1]], 'kuningan')
    B.jadi()
    # dua barak lengkung
    for s in (-1, 1):
        x0, x1 = sorted((s * 14.6, s * 22.6))
        rg(x0 + 0.4, x1 - 0.4, -7.4, 13.4, 0, 1.2, 'beton_halus')
        lengkung(x0, x1, -7.8, 13.8, 1.0, 3.8, 'daun_tua' if False else 'kain_hijau', 'y', 8, 0.2, 'cat_hijau_sage', isi='cat_hijau_sage', od=0.4)
        S = (x0, x1, -7.42, 13)
        pintu(S, 'd', 4.0, 2.2, 2.6, 0.1, 'kayu_mahoni', 'cat_putih')
        for y in (-3, 3, 9):
            p = (x0 if s < 0 else x1)
            rg(p - 0.35, p + 0.35, y - 1.0, y + 1.0, 1.4, 3.0, 'cat_hijau_sage')
    # menara jaga
    for x in (-20.5, 20.5):
        kisi([((x + sx * 1.2, -12.6 + sy * 1.2, 0.1), (x + sx * 0.9, -12.6 + sy * 0.9, 6.0)) for sx in (-1, 1) for sy in (-1, 1)] + [((x - 1.1, -13.7, 1.4), (x + 1.0, -13.6, 5)), ((x + 1.15, -13.75, 0.6), (x + 0.95, -11.6, 5))], 0.24, 'kayu_jati')
        W = (x - 1.4, x + 1.4, -14.0, -11.2)
        rg(*W, 5.9, 7.1, 'cat_hijau_sage', bot=True)
        tiang([(x + sx * 1.25, -12.6 + sy * 1.25) for sx in (-1, 1) for sy in (-1, 1)], 7.1, 1.5, 0.08, 'kayu_jati', 4)
        limas(x - 1.9, x + 1.9, -14.5, -10.7, 8.6, 34, 'genteng_beton', bubung=False)
    # gerbang dan truk
    for s in (-1, 1):
        bx(s * 4.2, -15.0, 0, 1.4, 1.2, 4.2, 'cat_hijau_sage', top='kuningan')
        tembok([(s * 4.9, -15.3, s * 23.5, -15.3), (s * 23.55, -15.3, s * 23.55, 15.5)], 1.9, 0.3, 'cat_hijau_sage')
    rg(-4.9, 4.9, -15.5, -14.5, 4.2, 5.5, 'cat_hijau_sage', bot=True)
    tulis('MARKAS TENTARA', 0.94, 0, -15.6, 4.85, 'cat_putih')
    batang((-3.4, -13.8, 1.1), (3.0, -13.8, 1.1), 0.18, 'plastik_merah')
    for x in (-8.6, 8.6):
        truk(x, -0.8, 0, 'cat_hijau_sage', 'kain_hijau', 6.8, 2.8)
    bendera(0, 0.6, 12, w=2.8)
    pohon(-12.6, -12.4, 6.6, 2.0, 'daun_tua', 3, 1)
    pohon(12.6, -12.4, 6.6, 2.0, 'daun_tua', 5, 1)


@kota('pos_damkar', 'Pos Pemadam Kebakaran', 'layanan', 2, 1, 9_500_000_000, ['minimalis', 'industrial'], ['keamanan', 'era:kota_kecil', 'era:kota'], el=22)
def pos_damkar():
    tapak(2, 1, 'paving')
    rumput(12.0, 15.4, -7.4, 0)
    # garasi tiga pintu
    R = (-13.6, 5.4, 0.0, 7.2)
    blok(*R, 0, 6.6, 'plastik_merah', 0.8, cap='cat_putih')
    B = Bidang()
    F = Muka(*R, 'd')
    for i in range(3):
        u = 3.3 + i * 6.2
        B.r(F, u - 2.6, u + 2.6, 0.05, 5.1, 0.06, 'cat_putih')
        if i != 1:
            B.r(F, u - 2.3, u + 2.3, 0.05, 4.8, 0.11, 'atap_spandek')
            B.r(F, u - 1.9, u + 1.9, 2.7, 3.6, 0.17, 'kaca_bening')
        else:
            B.r(F, u - 2.3, u + 2.3, 0.05, 4.8, 0.11, 'plastik_hitam')
    B.jadi()
    truk(-4.1, -3.2, 0, 'plastik_merah', 'plastik_merah', 7.6, 2.7, sirene=True)
    B = Bidang()
    for s in (-1, 1):
        p = [(-4.1 + s * 1.24, -4.7, 1.2), (-4.1 + s * 1.24, 0.5, 1.2), (-4.1 + s * 1.24, 0.5, 1.6), (-4.1 + s * 1.24, -4.7, 1.6)]
        B.q(p if s > 0 else p[::-1], 'cat_putih')
    B.jadi()
    rangka([((-4.1 + s * 0.35, -5.4, 3.0), (-4.1 + s * 0.35, 0.4, 3.3)) for s in (-1, 1)], 0.1, 'aluminium')
    for i in range(6):
        rg(-4.45, -3.75, -5.0 + i, -4.92 + i, 3.05 + 0.05 * i, 3.12 + 0.05 * i, 'aluminium')
    nama('PEMADAM KEBAKARAN', 0.8, -4.1, -0.15, 5.5, 'plastik_merah', 'cat_putih', w=11.5, h=1.3, d=0.1)
    # kantor dua lantai dan menara selang
    K = (5.4, 14.6, 1.2, 7.2)
    blok(*K, 0, 7.6, 'cat_putih', 0.6)
    pita(K, 'dk', [1.1, 4.7], 1.7, tepi=0.7, n={'d': 3, 'k': 2})
    pita(K, 'b', [1.1, 4.7], 1.7, tepi=0.7, n=2)
    pintu(K, 'd', 7.4, 1.8, 2.6, 0.05, kaca=True)
    T = (5.0, 8.4, -0.4, 3.0)
    rg(*T, 0, 16.0, 'plastik_merah')
    lis(*T, 14.6, 1.0, 0.18, 'cat_putih')
    rg(T[0] + 0.3, T[1] - 0.3, T[2] + 0.3, T[3] - 0.3, 15.5, 17.8, 'plastik_hitam')
    tiang([(x, y) for x in (5.15, 8.25) for y in (-0.25, 2.85)], 15.6, 2.4, 0.15, 'plastik_merah', 4)
    limas(4.3, 9.1, -1.1, 3.7, 18.0, 30, 'genteng_beton', r=0.1)
    jendela(T, 'dkl', [2.4, 6.4, 10.4], 1, 1.1, 2.2)
    # hidran, latihan, taman
    putar([(0.25, 0), (0.25, 0.7), (0.32, 0.72), (0.2, 1.0), (0, 1.1)], 9.4, -4.6, 0.05, 'plastik_merah', 7, 40)
    garis([(-10.8 + i * 6.2 + d, -7.2, -10.8 + i * 6.2 + d, -0.4) for i in range(3) for d in (-2.6, 2.6)], 0.11, 'bunga_kuning', 0.2)
    bendera(10.6, -5.4, 8)
    pohon(13.7, -5.6, 5.4, 1.4, 'daun_hijau', 3, 1)
    pohon(13.7, -1.6, 4.6, 1.1, 'daun_tua', 5, 1)
    toren(11.5, 4.6, 7.6, 0.95, 2.0)


@kota('pusat_vokasi', 'Pusat Vokasi', 'layanan', 2, 1, 8_800_000_000, ['industrial', 'minimalis'], ['pendidikan', 'era:kota_kecil', 'era:kota'], el=26)
def pusat_vokasi():
    tapak(2, 1, 'paving')
    rumput(-15.4, -4, -7.4, -5.4)
    # bengkel beratap gigi gergaji, sisi kaca menghadap depan
    W = (-14.8, 2.2, -2.8, 7.2)
    rg(*W, 0, 4.6, 'cat_abu')
    gergaji(*W, 4.6, 3, 2.2, 'atap_spandek', 'cat_abu')
    B = Bidang()
    F = Muka(*W, 'd')
    for u in (3.0, 8.4):
        B.r(F, u - 2.2, u + 2.2, 0.05, 3.8, 0.06, 'bunga_kuning')
        B.r(F, u - 1.95, u + 1.95, 0.05, 3.55, 0.12, 'plastik_hitam' if u < 5 else 'atap_spandek')
    B.jadi()
    jendela(W, 'd', [1.4], 1, 3.6, 1.8, tepi=12.1)
    jendela(W, 'l', [1.4], 3, 2.2, 1.8, tepi=0.8)
    # gedung kelas tiga lantai
    K = (2.2, 14.8, -1.0, 7.2)
    blok(*K, 0, 11.0, 'cat_terakota', 0.7)
    pita(K, 'dk', [1.0, 4.7, 8.2], 1.9, tepi=0.8, n={'d': 4, 'k': 2})
    pita(K, 'b', [1.0, 4.7, 8.2], 1.9, tepi=0.8, n=2)
    for z in (4.2, 7.8):
        rg(2.2, 14.8, -2.0, -1.0, z - 0.15, z + 0.1, 'cat_putih', bot=True)
    tonjol(K, 'd', [0.3, 3.3, 6.3, 9.3, 12.3], 0.3, 3.0, 11.0, 1.0, 'cat_putih', False)
    rg(5.4, 11.6, -5.2, -1.0, 3.1, 3.6, 'cat_putih', bot=True)
    tiang([(5.8, -4.8), (11.2, -4.8)], 0.05, 3.1, 0.18, 'bunga_kuning', 6)
    pintu(K, 'd', 6.3, 3.0, 2.7, 0.05, kaca=True)
    nama('PUSAT VOKASI', 0.8, 8.5, -5.35, 3.5, 'cat_putih', 'baja_hitam', w=7.8, h=1.1)
    # roda gigi besar sebagai lambang di dinding bengkel
    pts = []
    for i in range(32):
        r = 1.35 if i % 4 < 2 else 1.02
        a = 2 * math.pi * i / 32
        pts.append((r * math.cos(a), r * math.sin(a)))
    B = Bidang()
    B.q([(-1.0 + p[0], -4.35, 5.7 + p[1]) for p in pts] if False else [(0.4 + p[0], -2.95, 3.9 + p[1]) for p in pts], 'bunga_kuning')
    B.q([(0.4 + p[0], -3.02, 3.9 + p[1]) for p in ngon(0.55, 10)], 'cat_abu')
    B.jadi()
    # halaman praktik: rangka mobil, balok kayu, derek kecil
    mobil(-11.8, -4.8, 90, 'plastik_biru')
    rangka([((-6.6, -4.2, 0.05), (-6.6, -4.2, 3.0)), ((-3.6, -4.2, 0.05), (-3.6, -4.2, 3.0)), ((-6.8, -4.2, 3.0), (-3.4, -4.2, 3.0))], 0.2, 'bunga_kuning')
    rg(-5.4, -4.8, -4.5, -3.9, 0.6, 1.3, 'baja_hitam', bot=True)
    kisi([((-5.1, -4.2, 1.3), (-5.1, -4.2, 3.0))], 0.08, 'baja_hitam')
    pohon(-13.8, -6.3, 4.6, 1.1, 'daun_hijau', 3, 1)
    pohon(13.8, -5.8, 5.4, 1.4, 'daun_tua', 5, 1)
    mesin(12, 4, 11.0, 2.4, 1.6, 1.3)
    bendera(3.2, -6.3, 8)
