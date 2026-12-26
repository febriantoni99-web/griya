"""Kota bagian B: pemerintahan dan rumah ibadah. Depan = -Y."""
import math

from city_b_kit import *  # noqa: F401,F403


# ==================================================================== pemerintahan

@kota('balai_desa', 'Balai Desa', 'pemerintahan', 1, 1, 650_000_000, ['kampung', 'klasik'], ['era:kampung'])
def balai_desa():
    a, b = tapak(1, 1, 'paving')
    rumput(-7.5, -5.9, -7.5, 7.4)
    rumput(5.9, 7.5, -4.5, 7.4)
    # pendapa joglo terbuka
    rg(-5.4, 5.4, -4.6, 3.0, 0, 0.6, 'batu_kali', top='ubin_tegel_merah')
    tangga(0, -5.6, 3.6, 0.6, 3)
    tiang([(x, y) for x in (-4.8, -1.7, 1.7, 4.8) for y in (-4.1, 2.5)] + [(x, -0.8) for x in (-4.8, 4.8)], 0.6, 2.75, 0.13, 'kayu_jati', 4)
    tiang([(x, y) for x in (-1.7, 1.7) for y in (-2.3, 0.7)], 0.6, 4.2, 0.18, 'kayu_mahoni', 4)
    joglo(-6.4, 6.4, -5.7, 4.1, 3.3, 17, 50, 0.5, r=0.13)
    # kantor desa di belakang
    R = (-5.4, 5.4, 3.6, 7.0)
    rg(*R, 0, 3.4, 'cat_krem')
    panel(R, 'd', 0, 10.8, 0.6, 1.3, 'ubin_tegel_merah')
    limas(-6.2, 6.2, 3.0, 7.6, 3.35, 34, r=0.12)
    pintu(R, 'd', 5.4, 1.7, 2.4, 0.6)
    jendela(R, 'd', [1.4], 4, 1.1, 1.4, bing='kayu_putih', tepi=0.7)
    jendela(R, 'kl', [1.3], 1, 1.2, 1.4, bing='kayu_putih')
    nama('BALAI DESA', 0.46, 0, -5.75, 2.65, 'kayu_mahoni', 'kayu_putih')
    bendera(-6.7, -6.2, 6.5)
    palem(6.7, -2, 6, 1.7, 3)
    palem(-6.8, 1, 6.5, 1.7, 5)
    pohon(-6.7, 6.0, 5.4, 1.0, 'daun_tua', 7, 1)
    semak(-6.7, -3.4, 0.6, 'bunga_merah', 5)
    rumpun(-5.4, 5.4, 7.0, 7.6, 0.08, 34, 'paving', 3, 0.7)


@kota('kantor_kelurahan', 'Kantor Kelurahan', 'pemerintahan', 1, 1, 850_000_000, ['tropis', 'klasik'], ['era:kampung', 'era:kota_kecil'])
def kantor_kelurahan():
    tapak(1, 1, 'paving')
    rumput(-7.5, -5.2, -7.5, -2.5)
    # massa L dua lantai di kiri, satu lantai di kanan
    R1, R2 = (-6.9, 0.7, -0.6, 7.0), (0.7, 7.0, 1.6, 7.0)
    rg(*R1, 0, 6.6, 'cat_krem')
    rg(*R2, 0, 3.5, 'cat_krem')
    limas(-7.55, 1.4, -1.4, 7.6, 6.6, 33, r=0.13)
    pelana(0.4, 7.7, 0.9, 7.7, 3.5, 28, isi='cat_krem', od=0.5)
    lis(*R1, 3.2, 0.25, 0.12, 'cat_putih')
    for z in (0, 3.45):
        panel(R1, 'd', 0.05, 7.55, z + 0.1, z + 0.75, 'cat_terakota', 0.03)
    jendela(R1, 'd', [4.3], 4, 1.15, 1.6, bing='kayu_putih', tepi=0.6)
    jendela(R1, 'd', [1.0], 2, 1.3, 1.6, bing='kayu_putih', tepi=0.5)
    jendela(R1, 'lb', [1.0, 4.3], 3, 1.2, 1.5, bing='kayu_putih')
    jendela(R2, 'dkb', [1.0], {'d': 3, 'k': 2, 'b': 2}, 1.2, 1.5, bing='kayu_putih', tepi=0.6)
    # emper masuk beratap pelana
    pintu(R1, 'd', 3.8, 1.8, 2.5, 0.05, kaca=True)
    rg(-5.4, -1.0, -4.0, -0.6, 0, 0.3, 'beton_halus', top='ubin_tegel_kunci')
    tiang([(-5.0, -3.6), (-1.4, -3.6)], 0.3, 2.9, 0.16, 'cat_putih', 6)
    pelana(-5.9, -0.5, -4.5, -0.5, 3.2, 30, arah='y', isi='cat_putih', od=0.35)
    nama('KANTOR LURAH', 0.44, -3.2, -4.6, 2.65, 'cat_putih', 'baja_hitam', w=4.6)
    bendera(3.2, -4.8, 7)
    parkir(1.4, 7.4, -3.8, 0.4, 3)
    perdu(-7.4, -2.6, -7.5, -6.9)
    perdu(2.2, 7.4, -7.5, -6.9)
    pohon(-6.3, -4.6, 5.2, 1.5, seed=4)
    palem(6.7, -5.6, 5.5, 1.7, 2)


@kota('balai_kota', 'Balai Kota', 'pemerintahan', 3, 2, 48_000_000_000, ['klasik', 'tropis'], ['era:kota', 'landmark'], el=22)
def balai_kota():
    a, b = tapak(3, 2, 'paving')
    for s in (-1, 1):
        x0, x1 = sorted((s * 5.5, s * 22.8))
        rumput(x0, x1, -15, -4.6)
        perdu(x0 + 0.4, x1 - 0.4, -14.6, -13.9, 0.7)
        pohon(s * 20.5, -8.6, 8, 2.5, 'daun_tua', 3 + s, 1)
        palem(s * 10.5, -10.5, 8.5, 2.6, 6 + s)
    # sayap dua lantai berserambi
    for s in (-1, 1):
        x0, x1 = sorted((s * 5.5, s * 22.0))
        R = (x0, x1, 0.4, 13.0)
        rg(*R, 0, 9.6, 'cat_putih')
        limas(x0 - 1.1, x1 + 1.1, -1.4, 14.2, 9.6, 33, r=0.17)
        # serambi berpelengkung
        S = (x0, x1, -1.8, 0.4)
        rg(*S, 0, 4.9, 'cat_putih', top='ubin_tegel_kunci')
        busur(S, 'd', letak(16.5, 4, 2.6, 0.9), 2.6, 3.7, 0.35, 'plastik_hitam')


        jendela(R, 'd', [5.7], 5, 1.4, 2.7, 'kayu_jati', 'cat_krem', 0.9)
        jendela(R, 'b', [1.0, 5.7], 3, 2.4, 2.6, 'kayu_jati', 'cat_krem', 1.4)
        jendela(R, 'k' if s > 0 else 'l', [1.0, 5.7], 3, 1.9, 2.6, 'kayu_jati', 'cat_krem', 1.2)

    # massa tengah dan portiko
    C = (-6.2, 6.2, -2.4, 13.6)
    rg(*C, 0, 11.4, 'cat_putih')
    limas(-7.2, 7.2, -3.4, 14.6, 11.4, 30, r=0.17)
    rg(-6.2, 6.2, -6.6, -2.4, 0, 0.9, 'batu_alam', top='teraso')
    tangga(0, -8.7, 9.5, 0.9, 6)
    tiang([(x, -6.0) for x in (-5.2, -2.6, 2.6, 5.2)], 0.9, 8.4, 0.45, 'cat_putih', 8, 0.38)
    rg(-6.6, 6.6, -7.0, -2.4, 9.3, 10.3, 'cat_krem', bot=True)
    pelana(-7.0, 7.0, -7.4, -2.0, 10.4, 24, arah='y', isi='cat_putih', od=0.5)
    busur(C, 'd', [3.0, 6.2, 9.4], 2.0, 4.0, 0.9, 'kayu_mahoni', 'cat_krem')
    jendela(C, 'd', [6.0], 3, 1.5, 2.5, 'kayu_jati', 'cat_krem', 2.2)
    # menara jam
    T = (-2.9, 2.9, 1.2, 7.0)
    rg(*T, 11.0, 23.0, 'cat_putih')
    lis(*T, 16.4, 0.4, 0.25, 'cat_krem')
    lis(*T, 22.6, 0.6, 0.45, 'cat_krem')
    busur(T, 'dkbl', [2.9], 2.4, 3.0, 13.0, 'plastik_hitam', None)
    for x, y, r in ((0, 1.2, 0), (2.9, 4.1, 90), (-2.9, 4.1, 270)):
        jam(x, y, 19.7, 1.7, r)
    U = (-2.1, 2.1, 2.0, 6.2)
    rg(*U, 23.0, 25.6, 'cat_krem')
    busur(U, 'dkbl', [2.1], 1.8, 2.0, 23.2, 'plastik_hitam', None)
    joglo(-3.3, 3.3, 0.8, 7.4, 25.6, 24, 58, 0.42, r=0.12)
    sil(0, 4.1, 30.2, 0.09, 3.0, 'kuningan', 5, 0.03)
    nama('BALAI KOTA', 0.95, 0, -7.12, 9.3, 'cat_krem', 'baja_hitam', w=8.5, h=1.0, d=0.1)
    bendera(0, -12.2, 11, w=2.6)



@kota('gedung_dewan', 'Gedung Dewan Kota', 'pemerintahan', 3, 2, 62_000_000_000, ['minimalis', 'tropis'], ['era:kota', 'era:metropolitan'], el=25)
def gedung_dewan():
    tapak(3, 2, 'paving')
    rumput(-23, -9, -15, -7)
    rumput(9, 23, -15, -7)
    # podium panjang bersirip
    R = (-21.5, 21.5, -2.5, 14.5)
    blok(*R, 0, 8.0, 'cat_putih', 0.8)
    pita(R, 'dkbl', [0.8, 4.6], 2.6, tepi=0.8, n={'d': 8, 'b': 8, 'k': 3, 'l': 3})
    tonjol(R, 'd', lambda L: [1.0 + i * 2.4 for i in range(18) if not 6 < i < 11], 0.4, 0.05, 8.8, 0.9, 'kayu_jati', False)
    tonjol(R, 'kl', lambda L: [1.0 + i * 3 for i in range(6)], 0.4, 0.05, 8.8, 0.9, 'kayu_jati', False)
    # ruang sidang bundar dengan atap caping bertingkat
    cx, cy = 0, 2.2
    n = 16
    tumpuk([(ngon(9.6, n, (cx, cy)), 0.05), (ngon(9.6, n, (cx, cy)), 12.0)], 'cat_krem', False)
    tumpuk([(ngon(9.75, n, (cx, cy)), 9.0), (ngon(9.75, n, (cx, cy)), 11.6)], 'baja_hitam', False)
    tumpuk([(ngon(9.85, n, (cx, cy)), 9.3), (ngon(9.85, n, (cx, cy)), 11.4)], 'kaca_bening', False)
    for x, y in ngon(10.6, 10, (cx, cy), 18):
        batang((x, y, 8.6), (cx + (x - cx) * 1.17, cy + (y - cy) * 1.17, 12.6), 0.5, 'cat_putih')
    prof = [(12.9, 0), (13.3, 0.35), (13.3, 0.75), (8.2, 3.0), (8.2, 4.2), (4.2, 7.4), (4.2, 8.4), (0, 12.0)]
    putar(prof, cx, cy, 12.2, ['atap_sirap', 'cat_putih', 'kaca_bening'], n, 20, [1, 1, 0, 2, 0, 2, 0])
    putar([(0.0, 0), (12.9, 0.01)], cx, cy, 12.19, 'kayu_oak', n)
    sil(cx, cy, 24.0, 0.12, 3.4, 'kuningan', 5, 0.03)
    # kanopi masuk
    rg(-7, 7, -8.5, -2.5, 0, 0.7, 'batu_alam', top='teraso')
    tangga(0, -10.6, 11, 0.7, 5, dy=0.42)
    rg(-7.6, 7.6, -9.2, -3.2, 5.6, 6.3, 'cat_putih', bot=True)
    tiang([(x, -8.2) for x in (-6.4, -2.2, 2.2, 6.4)], 0.7, 4.9, 0.22, 'kayu_jati', 6)
    pintu((-9.6, 9.6, -4.5, 5), 'd', 9.6, 6.4, 3.4, 0.7, kaca=True, daun=4)
    nama('GEDUNG DEWAN KOTA', 0.92, 0, -9.35, 6.3, 'cat_putih', 'baja_hitam', w=14, h=1.3)
    for i, x in enumerate((-20, -13, 13, 20)):
        palem(x, -9.2, 8, 2.4, i + 1)
    for s in (-1, 1):
        perdu(min(s * 9.6, s * 22.4), max(s * 9.6, s * 22.4), -14.6, -13.7, 0.7)
        parkir(*sorted((s * 11, s * 22)), -6.6, -3.8, 4)
    bendera(0, -13, 11, w=2.6)


@kota('istana_gubernur', 'Istana Gubernur', 'pemerintahan', 3, 3, 95_000_000_000, ['klasik', 'tropis'], ['era:kota', 'era:metropolitan'], el=26)
def istana_gubernur():
    tapak(3, 3, 'rumput', 0.1)
    # jalan masuk melingkar
    B = Bidang()
    B.datar(-3, 3, -23.7, -1, 0.14, 'paving')
    B.datar(-17, 17, -2.6, 1.0, 0.15, 'paving')
    B.q([(p[0], p[1], 0.16) for p in ngon(8.4, 24, (0, -12))], 'paving')
    B.jadi()
    air_mancur(0, -12, 4.2, seg=10)
    # bangunan induk
    C = (-9.5, 9.5, 2.6, 17)
    rg(*C, 0, 1.2, 'batu_alam')
    rg(*C, 1.2, 11.4, 'cat_putih')
    atap([(-11, 11, 1.0, 18.6, 11.4), (-7, 7, 5.0, 14.6, 13.6), (-2.6, 2.6, 9.8, 9.8, 17.4)], r=0.18)
    lis(*C, 11.0, 0.4, 0.35, 'cat_krem')
    # portiko setengah segi delapan bertiang besar
    P = [(-8.4, 2.6), (-8.4, -0.6), (-4.6, -3.4), (4.6, -3.4), (8.4, -0.6), (8.4, 2.6)]
    pelat(P, 0, 1.2, 'batu_alam', 'marmer_putih')
    tangga(0, -5.5, 8.4, 1.2, 6)
    tiang([(-7.6, -0.4), (-4.4, -2.7), (4.4, -2.7), (7.6, -0.4)], 1.2, 8.2, 0.55, 'cat_putih', 9, 0.45)
    pelat([(-8.9, 3), (-8.9, -0.9), (-4.9, -3.9), (4.9, -3.9), (8.9, -0.9), (8.9, 3)], 9.4, 10.7, 'cat_putih')
    for p, q in (((-8.5, -0.8), (-4.8, -3.6)), ((-4.8, -3.6), (4.8, -3.6)), ((4.8, -3.6), (8.5, -0.8)))[1:2]:
        batang((*p, 11.1), (*q, 11.1), 0.2, 'cat_krem', 0.8)
    busur(C, 'd', [3.4, 6.4, 9.5, 12.6, 15.6], 1.9, 4.2, 1.3, 'kayu_mahoni', 'cat_krem')
    jendela(C, 'd', [6.9], 5, 1.5, 2.6, 'kayu_jati', 'cat_krem', 2.4)
    jendela(C, 'b', [2.2, 6.9], 2, 4.4, 2.6, 'kayu_jati', 'cat_krem', 1.8)
    # sayap dan paviliun
    for s in (-1, 1):
        x0, x1 = sorted((s * 9.5, s * 16.4))
        S = (x0, x1, 5.0, 14.2)
        rg(*S, 0, 6.6, 'cat_putih')
        limas(x0 - 0.9, x1 + 0.9, 3.8, 15.4, 6.6, 30, bubung=False)
        busur(S, 'd', letak(6.9, 2, 1.8, 1.1), 1.8, 3.4, 0.9, 'kayu_mahoni')
        x0, x1 = sorted((s * 15.6, s * 22.8))
        S = (x0, x1, -1.0, 17.0)
        rg(*S, 0, 8.4, 'cat_putih')
        limas(x0 - 0.7, x1 + 0.7, -2.0, 18.0, 8.4, 34, bubung=False)
        jendela(S, 'dkl', [1.3, 5.2], {'d': 2, 'k': 4 if s > 0 else 0, 'l': 0 if s > 0 else 4}, 2.0, 2.3, 'kayu_jati', 'cat_krem', 1.0)
    # taman resmi, pagar, gardu jaga
    for s in (-1, 1):


        for x in (15.5,):
            M([(p[0], p[1], 0.25) for p in ngon(1.7, 8, (s * x, -10.5))], [tuple(range(8))], 'bunga_merah' if x < 15 else 'bunga_kuning')
        pohon(s * 15.5, -17, 8, 2.7, 'daun_tua', 15 + s, 1)
        tembok([(s * 4.2, -23.4, s * 23.4, -23.4)], 1.4, 0.35, 'cat_putih')

        bx(s * 3.7, -23.1, 0, 1.1, 1.1, 3.2, 'cat_putih', top='cat_krem')
        bx(s * 3.7, -23.1, 3.2, 0.7, 0.7, 0.7, 'lampu_hangat')
        G = (s * 6.4 - 1.1, s * 6.4 + 1.1, -22.6, -20.4)
        rg(*G, 0, 2.7, 'cat_putih')
        jendela(G, 'd', [1.0], 1, 1.1, 1.2)
        limas(G[0] - 0.5, G[1] + 0.5, -23.1, -19.9, 2.7, 40, bubung=False)
        rumpun(*sorted((s * 9.6, s * 22.6)), -22.8, -4, 0.1, 60, 'rumput', s)
        tembok([(s * 23.35, -23.4, s * 23.35, 23.4)], 2.0, 0.3, 'cat_putih')

    tembok([(-23.4, 23.4, 23.4, 23.4)], 2.0, 0.3, 'cat_putih')
    bendera(0, -18.6, 13, w=3)


# ==================================================================== ibadah

@kota('musala', 'Musala Kampung', 'ibadah', 1, 1, 320_000_000, ['kampung', 'tropis'], ['era:kampung'])
def musala():
    tapak(1, 1, 'paving')
    rumput(-7.5, -5.3, -2, 7.5)
    R = (-4.4, 4.4, -2.4, 6.4)
    rg(-5.0, 5.0, -5.0, 6.9, 0, 0.5, 'beton_halus', top='ubin_putih_60')
    rg(*R, 0.5, 4.0, 'cat_putih')
    panel(R, 'd', 0, 8.8, 0.5, 1.3, 'ubin_mosaik_biru')
    panel(R, 'k', 0, 8.8, 0.5, 1.3, 'ubin_mosaik_biru')
    panel(R, 'l', 0, 8.8, 0.5, 1.3, 'ubin_mosaik_biru')
    busur(R, 'd', [4.4], 1.8, 2.9, 0.5, 'kayu_jati', 'plastik_hijau', 0.2)
    busur(R, 'd', [1.6, 7.2], 1.2, 1.9, 1.5, 'baja_hitam', 'plastik_hijau', 0.15, kaca='kaca_bening')
    busur(R, 'kl', letak(8.8, 3, 1.2, 1.0), 1.2, 1.9, 1.5, 'baja_hitam', 'plastik_hijau', 0.15, kaca='kaca_bening')
    # atap tajug tumpang tiga
    tiang([(x, -4.5) for x in (-4.5, -1.6, 1.6, 4.5)], 0.5, 3.1, 0.14, 'kayu_jati', 4)
    atap([(-5.7, 5.7, -5.7, 7.6, 3.7), (-2.6, 2.6, -1.4, 5.0, 5.3)], r=0.12)
    rg(-2.5, 2.5, -0.5, 4.5, 5.2, 6.0, 'cat_putih')
    atap([(-3.6, 3.6, -1.6, 5.6, 6.0), (-1.3, 1.3, 0.7, 3.3, 7.7)], r=0.12)
    rg(-1.2, 1.2, 0.8, 3.2, 7.6, 8.1, 'cat_putih')
    atap([(-1.9, 1.9, 0.1, 3.9, 8.1), (0, 0, 2, 2, 10.2)], r=0.1)
    putar([(0.12, 0), (0.3, 0.3), (0.1, 0.6), (0.18, 0.8), (0, 1.5)], 0, 2, 10.1, 'kuningan', 6, 50)
    # menara pengeras suara dan tempat wudu
    sil(-6.4, -5.8, 0.05, 0.3, 7.5, 'baja_putih', 5, 0.18)
    lis(-6.7, -6.1, -6.1, -5.5, 7.5, 0.12, 0.35, 'baja_putih')
    kubah(-6.4, -5.8, 7.9, 0.6, 'plastik_hijau', 8)
    dx, dy = rot2(0, -0.5, 30)
    bx(-6.4 + dx, -5.8 + dy, 7.0, 0.5, 0.4, 0.4, 'aluminium', rz=30)
    W = (5.6, 7.4, 1.0, 6.0)
    rg(*W, 0, 2.3, 'ubin_mosaik_biru')
    miring(5.2, 7.7, 0.6, 6.4, 2.4, 2.4, 'genteng_tanah')
    nama('MUSALA', 0.46, 0, -5.85, 3.0, 'plastik_hijau', 'cat_putih')
    palem(6.4, -5.4, 6.5, 1.8, 3)
    semak(-6.4, 0.6, 0.55, 'bunga_kuning', 4)
    semak(-6.4, -1.0, 0.5, 'daun_hijau', 5)
    pohon(-6.4, 3.6, 5.4, 1.1, seed=2, n=1)


def menara_masjid(x, y, h, m='marmer_putih', k='ubin_mosaik_biru'):
    sil(x, y, 0, 2.3, 5, m, 8, 2.1, True)
    sil(x, y, 5, 1.6, h * 0.52, m, 8, 1.35)
    putar([(1.4, 0), (2.5, 0.9), (2.5, 1.9), (1.3, 1.9)], x, y, h * 0.52 + 4.6, k, 8, 20)
    sil(x, y, h * 0.52 + 6, 1.15, h * 0.22, m, 8, 1.05)
    putar([(1.1, 0), (2.0, 0.7), (2.0, 1.5), (0.9, 1.5)], x, y, h * 0.74 + 5.8, k, 8, 20)
    sil(x, y, h * 0.74 + 7, 0.75, h * 0.07, 'kuningan', 8)
    putar([(1.15, 0), (0.75, 1.6), (0.25, 3.4), (0.06, 4.6), (0, 6.4)], x, y, h * 0.81 + 7, k, 8, 40)


@kota('masjid_agung', 'Masjid Agung', 'ibadah', 3, 3, 120_000_000_000, ['klasik', 'tropis'], ['era:kota', 'landmark'], el=24)
def masjid_agung():
    tapak(3, 3, 'marmer_putih')
    R = (-14, 14, -3, 21)
    rg(-16, 16, -5.5, 22.5, 0, 1.0, 'batu_alam', top='marmer_putih')
    rg(*R, 1.0, 11.5, 'marmer_putih')
    lis(*R, 11.2, 0.9, 0.5, 'ubin_mosaik_biru')
    us = letak(28, 7, 2.6, 0.9)
    busur(R, 'd', [2.4, 6.2, 21.8, 25.6], 2.6, 7.4, 1.2, 'baja_hitam', 'ubin_mosaik_biru', 0.35, kaca='kaca_bening', lancip=1.35)
    busur(R, 'kbl', lambda L: letak(L, 4, 3.4, 1.6), 3.4, 7.8, 1.2, 'baja_hitam', kaca='kaca_bening', lancip=1.35)
    del us
    # gerbang utama tinggi
    G = (-5.2, 5.2, -5.4, -3)
    rg(*G, 0.9, 14.5, 'marmer_putih')
    lis(*G, 14.3, 0.8, 0.3, 'kuningan')
    busur(G, 'd', [5.2], 6.0, 10.6, 1.0, 'ubin_mosaik_biru', 'kuningan', 0.45, lancip=1.35, seg=8)
    busur((-5.2, 5.2, -5.5, -3), 'd', [5.2], 3.4, 7.0, 1.0, 'kayu_mahoni', 'marmer_putih', 0.3, lancip=1.35)
    tangga(0, -7.9, 11, 1.0, 6, 'marmer_putih', 0.4)
    # kubah induk di atas tambur
    sil(0, 9, 12.0, 9.2, 1.8, 'marmer_putih', 16, tutup=True)
    T = 8.3
    sil(0, 9, 13.8, T, 3.6, 'marmer_putih', 16)
    B = Bidang()
    for i in range(16):
        a = math.radians(22.5 * i + 22.5)
        c, s = math.cos(a), math.sin(a)
        r = T * math.cos(math.pi / 16) + 0.08
        p = [(r * c + s * 0.8, 9 + r * s - c * 0.8), (r * c - s * 0.8, 9 + r * s + c * 0.8)]
        B.q([(*p[0], 14.4), (*p[1], 14.4), (*p[1], 16.8), (*p[0], 16.8)], 'kaca_bening' if i % 2 else 'ubin_mosaik_biru')
    B.jadi()
    kubah(0, 9, 17.3, 8.6, 'ubin_mosaik_biru', 20, 1.0, 0.7)
    for x in (-10.8, 10.8):
        for y in (0.4, 17.6):
            kubah(x, y, 11.7, 2.7, 'ubin_mosaik_biru', 10, 1.0, 1.4, pucuk=False)
    # menara
    for x in (-19.5, 19.5):
        menara_masjid(x, -17.5, 44)
    # serambi keliling halaman depan dan kolam
    for s in (-1, 1):
        S = (*sorted((s * 17.5, s * 21.5)), -12.5, 4)
        tiang([(s * 17.8, y) for y in (-12, -4.2, 3.6)], 0, 4.2, 0.35, 'marmer_putih', 4)
        rg(S[0], S[1], S[2], S[3], 4.2, 4.9, 'marmer_putih', top='ubin_mosaik_biru', bot=True)
        rg(*sorted((s * 21.1, s * 21.5)), -12.5, 4, 0, 4.2, 'marmer_putih')
        rumput(*sorted((s * 17.4, s * 23.2)), 6, 23)
        palem(s * 20.3, 14, 9, 2.6, 9 + s)

    rg(-3.4, 3.4, -20.5, -11.5, 0, 0.45, 'batu_alam', top='air')
    for s in (-1, 1):
        rumput(*sorted((s * 5.2, s * 15)), -21.5, -11)
        perdu(*sorted((s * 5.5, s * 14.7)), -21.3, -20.6, 0.6)


@kota('gereja', 'Gereja', 'ibadah', 2, 1, 4_800_000_000, ['klasik'], ['era:kota_kecil', 'era:kota'], el=20)
def gereja():
    tapak(2, 1, 'paving')
    rumput(-15.5, -8.6, -7.5, -3)
    rumput(3.4, 15.5, -7.5, -3.4)
    N = (-7.4, 13.0, -1.6, 6.6)
    rg(*N, 0, 5.6, 'cat_putih')
    rg(-7.5, 13.1, -1.7, 6.7, 0, 0.9, 'batu_alam')
    pelana(-7.9, 13.7, -2.5, 7.5, 5.6, 47, 'atap_sirap', isi='cat_putih', od=0.7)
    busur(N, 'd', [10.6, 13.2, 15.8, 18.4], 1.2, 3.4, 1.4, 'plastik_biru', 'batu_alam', 0.2, kaca='kaca_bening', lancip=1.7)
    busur(N, 'b', letak(20.4, 7, 1.2, 1.0), 1.2, 3.4, 1.4, 'plastik_biru', 'batu_alam', 0.2, kaca='kaca_bening', lancip=1.7)
    tonjol(N, 'd', [9.3, 11.9, 14.5, 17.1, 19.9], 0.45, 0, 4.7, 0.6, 'batu_alam')
    # muka pelana utama
    F = (-6.0, 1.4, -4.0, 0)
    rg(*F, 0, 6.6, 'cat_putih')
    pelana(-6.5, 1.9, -4.5, 3.0, 6.6, 52, 'atap_sirap', 'y', isi='cat_putih', od=0.45)
    busur(F, 'd', [3.7], 2.4, 3.7, 0.3, 'kayu_mahoni', 'batu_alam', 0.35, lancip=1.5)
    B = Bidang()
    for r, o, m in ((1.35, 0.06, 'batu_alam'), (1.1, 0.11, 'plastik_biru'), (1.05, 0.16, 'kaca_bening')):
        B.q([(-2.3 + p[0], -4.0 - o, 6.9 + p[1]) for p in ngon(r, 12)], m)
    for a in range(0, 180, 45):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        B.q([(-2.3 - c * 1.1 + s * 0.06, -4.2, 6.9 - s * 1.1 - c * 0.06), (-2.3 + c * 1.1 + s * 0.06, -4.2, 6.9 + s * 1.1 - c * 0.06), (-2.3 + c * 1.1 - s * 0.06, -4.2, 6.9 + s * 1.1 + c * 0.06), (-2.3 - c * 1.1 - s * 0.06, -4.2, 6.9 - s * 1.1 + c * 0.06)], 'batu_alam')
    B.jadi()
    tangga(-2.3, -5.0, 3.4, 0.3, 2)
    # menara lonceng
    T = (-11.4, -6.6, -4.2, 0.6)
    rg(*T, 0, 14.5, 'cat_putih')
    rg(-11.5, -6.5, -4.3, 0.7, 0, 1.2, 'batu_alam')
    for z in (7.2, 14.1):
        lis(*T, z, 0.35, 0.22, 'batu_alam')
    busur(T, 'dl', [2.4], 1.1, 3.2, 2.6, 'plastik_biru', 'batu_alam', 0.2, kaca='kaca_bening', lancip=1.7)
    busur(T, 'dkbl', [1.5, 3.3], 1.1, 3.6, 9.3, 'plastik_hitam', 'batu_alam', 0.18, lancip=1.7)
    atap([(-11.9, -6.1, -4.7, 1.1, 14.6), (-10.6, -7.4, -3.4, -0.2, 16.6), (-9, -9, -1.8, -1.8, 24.5)], 'atap_sirap', r=0.09)
    salib(-9, -1.8, 24.2, 2.2, 'cat_putih', 0.2)
    pohon(-13.6, -5.4, 5.6, 1.5, seed=3)
    cemara(5.2, -5.3, 5, 0.9)
    cemara(9.0, -5.3, 5, 0.9)
    cemara(12.8, -5.3, 5, 0.9)
    pohon(-13, 5, 7, 2.1, 'daun_tua', 5)


def meru(x, y, n, w, z=0.1, wall='bata_merah'):
    """Pelinggih meru beratap ijuk bertumpuk n."""
    bx(x, y, z, w * 1.25, w * 1.25, 0.9, 'batu_candi', t=0.9)
    bx(x, y, z + 0.9, w * 0.95, w * 0.95, 0.7, wall)
    bx(x, y, z + 1.6, w * 0.6, w * 0.6, 1.9, 'kayu_mahoni')
    q, k = z + 3.3, w
    for i in range(n):
        r = k * 0.78
        h = r * 0.8
        atap([(x - r, x + r, y - r, y + r, q), (x - r * 0.34, x + r * 0.34, y - r * 0.34, y + r * 0.34, q + h)], 'atap_sirap', 'kuningan', 'kayu_mahoni', 0.16, False)
        q += h
        q += 0.12 if i < n - 1 else 0
        k *= 0.86
    putar([(0.2, 0), (0.3, 0.25), (0.08, 0.6), (0, 1.1)], x, y, q - 0.05, 'kuningan', 5, 50)


def bentar(x, y, s, h, w, d, m='bata_merah', k='batu_candi'):
    """Setengah candi bentar; sisi dalam tegak di x, badan ke arah s (+1/-1) berundak."""
    lv = 3
    for i in range(lv):
        z0, z1 = h * (i / lv) ** 0.9, h * ((i + 1) / lv) ** 0.9
        ww, dd = w * (1 - 0.27 * i), d * (1 - 0.2 * i)
        x0, x1 = sorted((x, x + s * ww))
        rg(x0, x1, y - dd / 2, y + dd / 2, z0, z1 - 0.18, m)
        a, b = sorted((x, x + s * (ww + 0.16)))
        rg(a, b, y - dd / 2 - 0.16, y + dd / 2 + 0.16, z1 - 0.2, z1, k, bot=True)
    a, b = sorted((x, x + s * w * 0.2))
    rg(a, b, y - 0.3, y + 0.3, h, h + 0.9, k, t=0.45)


@kota('pura', 'Pura', 'ibadah', 2, 2, 6_500_000_000, ['tropis', 'klasik'], ['era:kota_kecil', 'era:kota'], el=30)
def pura():
    tapak(2, 2, 'batu_alam', 0.1)
    rumput(-14.6, -2.6, -14.4, -4.2)
    rumput(2.6, 14.6, -14.4, -4.2)
    # tembok penyengker
    for s in (-1, 1):
        tembok([(s * 15.2, -15.2, s * 15.2, 15.2), (s * 4.8, -15.2, s * 15.2, -15.2), (s * 3.6, -3.4, s * 15.2, -3.4)], 1.9, 0.45, 'bata_merah', 'batu_candi')
        bx(s * 15.1, -15.1, 0, 1.2, 1.2, 2.8, 'bata_merah', top='batu_candi')
        bentar(s * 1.1, -14.4, s, 6.2, 3.0, 2.0)
        if s > 0:       # payung upacara
            sil(2.6, -5.6, 0.1, 0.06, 3.4, 'kayu_jati', 4)
            putar([(1.1, 0), (0.7, 0.45), (0, 0.8)], 2.6, -5.6, 3.1, 'bunga_kuning', 9, 50)
    tembok([(-15.2, 15.2, 15.2, 15.2)], 1.9, 0.45, 'bata_merah', 'batu_candi')
    # kori agung
    K = (-3.4, 3.4, -4.6, -2.2)
    rg(*K, 0, 5.4, 'bata_merah')
    lis(*K, 5.3, 0.4, 0.3, 'batu_candi')
    rg(-2.6, 2.6, -4.3, -2.5, 5.7, 7.1, 'bata_merah')
    lis(-2.6, 2.6, -4.3, -2.5, 7.1, 0.35, 0.3, 'batu_candi')
    rg(-1.8, 1.8, -4.1, -2.7, 7.4, 8.6, 'bata_merah')
    lis(-1.8, 1.8, -4.1, -2.7, 8.6, 0.3, 0.25, 'batu_candi')
    bx(0, -3.4, 8.9, 1.6, 1.0, 1.7, 'batu_candi', t=0.3)
    pintu(K, 'd', 3.4, 1.5, 3.0, 0.7, 'kuningan', 'batu_candi')
    tangga(0, -6.4, 2.4, 0.7, 4, 'batu_candi', 0.45)
    # jeroan: meru, padmasana, bale
    meru(-6.8, 9.8, 5, 4.6)
    meru(3.4, 10.8, 3, 3.2)
    bx(10.2, 10.6, 0.1, 3.4, 3.4, 1.4, 'batu_candi', t=0.85)
    bx(10.2, 10.6, 1.5, 2.3, 2.3, 1.8, 'bata_merah', t=0.8)
    bx(10.2, 10.6, 3.3, 2.0, 1.8, 0.4, 'batu_candi', bot=True)
    bx(10.2, 11.2, 3.7, 1.8, 0.4, 1.9, 'batu_candi', t=0.6)
    for x, y in ((-10.5, 2.2), (9.5, 2.8)):
        rg(x - 2.8, x + 2.8, y - 2.0, y + 2.0, 0, 0.8, 'bata_merah', top='batu_candi')
        tiang([(x + i, y + j) for i in (-2.3, 2.3) for j in (-1.5, 1.5)], 0.8, 2.4, 0.15, 'kayu_mahoni', 4)
        limas(x - 3.4, x + 3.4, y - 2.6, y + 2.6, 3.2, 38, 'atap_sirap', lis_m='kuningan', plafon='kayu_mahoni', r=0.12)
    pohon(-10, -9, 8, 3.0, 'daun_tua', 3)
    pohon(9.5, -9.4, 6, 2.2, 'daun_hijau', 8, 1)
    semak(5, -12.8, 0.8, 'bunga_merah', 2)
    semak(-5, -12.8, 0.8, 'bunga_kuning', 4)


@kota('wihara', 'Wihara', 'ibadah', 2, 1, 5_200_000_000, ['klasik', 'tropis'], ['era:kota'], el=24)
def wihara():
    tapak(2, 1, 'paving')
    rumput(5.0, 15.5, -7.5, -5.6)
    rumput(-15.5, -9.8, -7.5, -5.4)
    # aula beratap ganda
    rg(-9.6, 4.0, -4.2, 7.2, 0, 1.0, 'batu_alam', top='teraso')
    R = (-7.8, 2.2, -1.2, 6.2)
    rg(*R, 1.0, 5.2, 'cat_kuning')
    tiang([(x, -3.4) for x in (-8.6, -5.4, -0.2, 3.0)], 1.0, 3.9, 0.26, 'plastik_merah', 8)
    pagoda(-10.4, 4.8, -5.2, 7.7, 5.0, 3.6, 0.7, 'genteng_tanah', 'kuningan', 'plastik_merah', ujung=3.0)
    U = (-6.2, 0.6, 0.2, 4.0)
    rg(*U, 6.5, 8.8, 'cat_kuning')
    jendela(U, 'dkbl', [7.4], {'d': 4, 'b': 4, 'k': 2, 'l': 2}, 1.0, 1.0, 'kayu_mahoni', tepi=0.5)
    pagoda(-8.2, 2.6, -1.8, 6.0, 8.8, 3.6, 0.8, 'genteng_tanah', 'kuningan', 'plastik_merah')
    putar([(0.5, 0), (0.25, 0.5), (0.4, 0.8), (0.1, 1.2), (0, 2.2)], -2.8, 2.1, 12.2, 'kuningan', 6, 40)
    pintu(R, 'd', 5.0, 2.6, 3.0, 1.0, 'plastik_merah', 'kuningan')
    busur(R, 'd', [1.4, 8.6], 1.5, 1.6, 2.2, 'kayu_mahoni', 'kuningan', 0.12)
    jendela(R, 'lkb', [2.2], {'l': 3, 'k': 3, 'b': 4}, 1.2, 1.6, 'kayu_mahoni', 'kuningan')
    tangga(-2.8, -6.4, 4.4, 1.0, 5, dy=0.44)
    # stupa bertingkat
    x, y = 10.2, 1.0
    bx(x, y, 0, 10, 10, 1.0, 'batu_alam', top='teraso')
    bx(x, y, 1.0, 7.6, 7.6, 1.0, 'cat_putih', top='teraso')
    putar([(3.3, 0), (3.3, 0.5), (3.0, 0.6), (3.0, 1.1), (2.6, 1.2), (2.9, 2.2), (2.5, 3.8), (1.5, 4.9), (0.9, 5.1), (0.9, 5.9), (1.05, 6.0)], x, y, 2.0, 'cat_putih', 16, 30)
    putar([(1.05, 0), (0.55, 0.5), (0.62, 0.9), (0.4, 1.4), (0.45, 1.8), (0.22, 2.6), (0.1, 4.0), (0, 5.4)], x, y, 8.0, 'kuningan', 10, 40)
    for sx in (-1, 1):
        for sy in (-1, 1):
            putar([(0.55, 0), (0.6, 0.6), (0.3, 1.1), (0.08, 1.6), (0, 2.4)], x + sx * 4.1, y + sy * 4.1, 1.0, 'kuningan', 7, 50)
    # gerbang kecil dan pepohonan
    pohon(-13, 3.4, 7, 2.3, 'daun_tua', 4)
    pohon(-13, -3.4, 5.4, 1.7, 'daun_hijau', 6)
    cemara(14.6, -6.4, 4, 0.7)
    cemara(5.8, -6.4, 4, 0.7)
    putar([(0.7, 0), (0.9, 0.5), (0.6, 0.9), (0.9, 1.3), (0.9, 1.5), (0.6, 1.5)], -8.6, -6.2, 0.05, 'kuningan', 8, 40)


@kota('kelenteng', 'Kelenteng', 'ibadah', 1, 1, 2_400_000_000, ['klasik'], ['era:kota_kecil', 'era:kota'], el=22)
def kelenteng():
    tapak(1, 1, 'batu_alam')
    rg(-6.6, 6.6, -3.6, 7.2, 0, 0.7, 'granit_abu', top='ubin_tegel_merah')
    R = (-6.0, 6.0, -0.8, 6.8)
    rg(*R, 0.7, 4.6, 'plastik_merah')
    tiang([(x, -3.0) for x in (-5.8, -2.4, 2.4, 5.8)], 0.7, 3.8, 0.26, 'plastik_merah', 8)
    rg(-6.4, 6.4, -3.3, -2.7, 4.2, 4.7, 'plastik_biru', bot=True)
    pintu(R, 'd', 6.0, 2.4, 2.9, 0.7, 'kayu_mahoni', 'kuningan')
    B = Bidang()
    F = Muka(*R, 'd')
    for u in (2.0, 10.0):
        B.q([F.P(u + p[0], 0.08, 2.4 + p[1]) for p in ngon(1.0, 10)], 'kuningan')
        B.q([F.P(u + p[0], 0.13, 2.4 + p[1]) for p in ngon(0.8, 10)], 'plastik_hijau')
    B.jadi()
    jendela(R, 'kl', [2.0], 2, 1.2, 1.5, 'kayu_mahoni', 'kuningan')

    def pelana_naga(x0, x1, y0, y1, z, h, naik, hias=True):
        """Atap pelana dengan bubungan melengkung naik di kedua ujung."""
        n, vs, fs, ix = 8, [], [], []
        cy = (y0 + y1) / 2
        for i in range(n + 1):
            t = i / n
            x = x0 + (x1 - x0) * t
            u = naik * abs(2 * t - 1) ** 2.4
            for y, q in ((y0, z + u * 0.6), ((y0 + cy) / 2, z + h * 0.38 + u * 0.7), (cy, z + h + u), ((y1 + cy) / 2, z + h * 0.38 + u * 0.7), (y1, z + u * 0.6)):
                vs.append((x, y, q))
            vs += [(x, y1, z + u * 0.6 - 0.25), (x, y0, z + u * 0.6 - 0.25)]
        for i in range(n):
            for j in range(7):
                k = (j + 1) % 7
                fs.append((i * 7 + j, i * 7 + 7 + j, i * 7 + 7 + k, i * 7 + k))
                ix.append(0 if j < 4 else 1)
        fs += [tuple(range(7)), tuple(range(n * 7, n * 7 + 7))]
        ix += [1, 1]
        M(vs, fs, ['genteng_beton' if not hias else 'genteng_tanah', 'plastik_merah'], ix, fix=True, smooth=25)
        # bubungan tebal hijau-emas dengan ujung ekor walet
        pts = [(x0 - 0.5, cy, z + h + naik * 1.45)] + [(x0 + (x1 - x0) * i / n, cy, z + h + naik * abs(2 * i / n - 1) ** 2.4 + 0.18) for i in range(n + 1)] + [(x1 + 0.5, cy, z + h + naik * 1.45)]
        g.tube(pts, 0.26, 'plastik_hijau', seg=4, radii=[0.06] + [0.26] * (n + 1) + [0.06])
    pelana_naga(-7.2, 7.2, -4.4, 1.6, 4.9, 1.9, 0.9)
    pelana_naga(-6.6, 6.6, 0.6, 7.6, 5.4, 2.9, 1.1)
    rg(-6.0, 6.0, 1.2, 6.8, 4.6, 5.8, 'plastik_merah')
    # mutiara di bubungan
    bola(0, 4.1, 9.3, 0.5, 'kuningan', 1)
    for s in (-1, 1):

        bola(s * 4.1, -3.5, 3.7, 0.45, 'lampu_hangat', 1, (1, 1, 0.85))
        # singa penjaga disederhanakan
        bx(s * 3.4, -5.4, 0.05, 0.9, 1.2, 1.6, 'granit_abu', t=0.8)
        bola(s * 3.4, -5.6, 1.95, 0.42, 'beton_halus', 1)
        tembok([(s * 7.4, -7.4, s * 7.4, 7.4), (s * 3.0, -7.4, s * 7.4, -7.4)], 1.5, 0.3, 'plastik_merah', None)
        bx(s * 2.7, -7.4, 0, 0.6, 0.6, 3.2, 'plastik_merah', top='kuningan')
    rg(-3.6, 3.6, -7.75, -7.05, 3.2, 3.5, 'kuningan', bot=True)
    pagoda(-3.75, 3.75, -7.75, -7.05, 3.5, 0.5, 0.35, 'genteng_beton', 'plastik_merah', inti=0.2)
    rumpun(-6.8, 6.8, -7.0, -4.6, 0.08, 24, 'batu_alam', 3, 0.8)
    tangga(0, -4.7, 3.4, 0.7, 3)
    pohon(-6.6, 5.6, 6.5, 1.0, 'daun_tua', 3, 1)
    # hiolo
    putar([(0.35, 0), (0.45, 0.4), (0.7, 0.7), (0.7, 1.1), (0.5, 1.1)], 0, -5.8, 0.05, 'kuningan', 8, 40)
