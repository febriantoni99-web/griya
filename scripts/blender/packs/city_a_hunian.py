"""Kota bagian A: hunian bertingkat, dari rusun empat lantai sampai menara 38 lantai. Depan = -Y."""
import random
from city_kit import (GELAP, LT, jangkar, ac_atap, ac_dinding, antena, aset, atap_datar, balkon, balok, bangku, bidang, bidang2, deret_jendela, garis_kisi, jendela,
                      kanopi, kisi, kotak, lampu_taman, lantai, limas, massa, mobil, pagar, palem, panjang, papan, parkir, pelana, pelat, pelataran,
                      perdu, persegi, pintu, pohon, rumah_tangga, rumput_petak, semak, silinder, sirip, susut, tandon, tiang, undakan)


def taman_bermain(x, y):
    """Perosotan dan ayunan kecil."""
    lantai((x - 2.6, x + 2.6, y - 1.7, y + 1.7), 'pasir', LT + 0.08)
    kotak(x - 2.2, x - 1.1, y - 0.5, y + 0.5, 1.4, 1.55, 'bunga_kuning')
    kotak(x - 2.1, x - 1.2, y - 0.4, y + 0.4, 0, 1.4, 'plastik_biru', bawah=False, atas=False)
    bidang2([[(x + 0.7, y - 0.35, 0.25), (x + 0.7, y + 0.35, 0.25), (x - 1.1, y + 0.35, 1.5), (x - 1.1, y - 0.35, 1.5)]], 'plastik_merah')
    for dx in (1.0, 2.4):
        tiang(x + dx, y + 0.9, 0, 2.2, 0.1, 'plastik_hijau')
    kotak(x + 0.95, x + 2.45, y + 0.85, y + 0.95, 2.1, 2.2, 'plastik_hijau')
    kotak(x + 1.4, x + 2.0, y + 0.75, y + 1.05, 0.5, 0.56, 'plastik_merah')


@aset('rusun_4lt', 'Rusun Empat Lantai', 'hunian', 2, 1, 14_000_000_000, ('tropis', 'minimalis'), ['rusun', 'hunian'], el=24, az=28)
def rusun():
    pelataran(2, 1, 'paving')
    R, fh = (-14.2, 14.2, -1.2, 6.4), 3.1
    top = 4 * fh + 0.4
    massa(R, 0, top, 'cat_krem')
    # selasar depan: pelat, pagar, dan pilar
    G = (-14.2, 14.2, -3.0, -1.2)
    for i in range(1, 5):
        kotak(-14.4, 14.4, -3.05, -1.1, i * fh + 0.15, i * fh + 0.4, 'beton_halus')
    for i in range(1, 4):
        for a, b in ((-14.2, -3.0), (3.0, 14.2)):
            kotak(a, b, -3.0, -2.86, i * fh + 0.4, i * fh + 1.35, 'cat_hijau_sage', bawah=False, sisi='db')
    for x in (-14.0, -9.5, -5.0, 5.0, 9.5, 14.0):
        tiang(x, -2.85, 0, top, 0.42, 'cat_putih')
    # pintu dan jendela unit di balik selasar
    for i in range(4):
        for x in (-12.4, -8.0, -3.9, 3.9, 8.0, 12.4):
            u = x + 14.2
            jendela(R, 'd', u + (0.8 if x < 0 else -0.8), i * fh + 1.2, 1.5, 1.3, None)
            pintu(R, 'd', u + (-0.7 if x < 0 else 0.7), i * fh + 0.42, 0.9, 2.1, 'kayu_mahoni', None)
    # tangga tengah berkerawang
    T = (-2.9, 2.9, -4.3, -1.2)
    massa(T, 0, top + 1.2, 'cat_terakota')
    pelat(T, top + 1.2, 0.25, 0.4, 'beton_halus')
    for i in range(1, 4):
        bidang(T, 'd', 0.9, 4.9, i * fh - 0.2, i * fh + 2.1, 0.04, GELAP)
        for k in range(4):
            bidang(T, 'd', 1.15 + k * 1.0, 1.65 + k * 1.0, i * fh - 0.2, i * fh + 2.1, 0.1, 'roster_beton')
    bidang(T, 'd', 1.7, 4.1, 0.1, 2.5, 0.05, GELAP)
    papan(T, 'd', 2.9, top - 0.6, 5.0, 1.1, 'RUSUN MELATI', 'cat_terakota', 'cat_putih', 0.1, 0.5)
    kanopi(T, 'd', 0.4, 5.4, 2.8, 1.6, 0.2, 'cat_putih')
    # belakang dan samping
    deret_jendela(R, 'b', 6, 0.2, 4, fh, 2.4, 1.3, 1.0, None, 0.6)
    jangkar(R, 0, top, 'kain_biru', 'kain_putih', 'kain_terakota', 'bunga_kuning', 'bunga_merah')
    for s in 'ai':
        deret_jendela(R, s, 2, 0.2, 4, fh, 1.2, 1.3, 1.0, 'cat_putih', 0.8, lewati={(0, 0)})
    rd = random.Random(4)
    for i in range(4):
        for j in range(6):
            if rd.random() < 0.8:
                ac_dinding(R, 'b', 0.4 + 27.2 * (j + 0.98) / 6, i * fh + 0.7)
    # jemuran dan pot di selasar
    warna = ['kain_biru', 'kain_putih', 'kain_terakota', 'bunga_kuning', 'bunga_merah']
    for i in range(1, 4):
        for x in (-11.3, -6.9, 6.9, 11.3):
            for k in range(3):
                if rd.random() < 0.8:
                    kotak(x + k * 0.6, x + k * 0.6 + 0.48, -3.12, -3.05, i * fh + 0.75, i * fh + 1.42, rd.choice(warna), bawah=False)
    limas((-14.4, 14.4, -3.0, 6.4), top, 24, 'genteng_tanah', 0.9)
    tandon(0, -3.0, top + 1.45, 0.75, 1.4, 'plastik_biru', 0.4)
    # halaman
    rumput_petak((-15.2, -9.6, -7.4, -4.2), tepi='beton_halus')
    taman_bermain(-12.4, -5.8)
    parkir(4.4, 15.2, -7.5, -3.6, 4, 'aspal')
    mobil(5.9, -5.4, LT + 0.05, 180, 'cat_putih')
    mobil(11.2, -5.4, LT + 0.05, 180, 'plastik_merah')
    pohon(-7.6, -5.9, 6.0, 1.7, 'daun_hijau', 3, 1, gumpalan=2)
    pohon(3.6, -6.2, 4.6, 1.3, 'daun_tua', 5, 1, gumpalan=1)
    semak(9.0, 15.4, 7.0, 7.6)


@aset('apartemen_8lt', 'Apartemen Delapan Lantai', 'hunian', 2, 1, 58_000_000_000, ('minimalis', 'tropis'), ['apartemen', 'hunian'], el=20, az=30)
def apartemen8():
    pelataran(2, 1, 'paving')
    R, fh = (-13.6, 13.6, -2.2, 6.8), 3.1
    B = susut(R, -0.3)
    massa(B, 0, 3.4, 'batu_alam')
    for x in (-10.5, -6.2, 6.2, 10.5):
        bidang(B, 'd', x + 13.9 - 1.7, x + 13.9 + 1.7, 0.4, 2.8, 0.05, GELAP)
        bidang(B, 'd', x + 13.9 - 1.7, x + 13.9 + 1.7, 0.4, 2.8, 0.1, 'kaca_bening')
    top = kisi(R, 3.4, 7, fh, 'cat_putih', nx=9, ambang=0.95, kolom=0.55, tebal=0.4, sisi='db', per=7)
    jangkar(susut(R, 0.5), 3.4, top, 'genteng_tanah', 'daun_muda', 'daun_tua', 'daun_hijau')
    # sayap bata yang menjepit fasad
    for a, b in ((-14.2, -12.6), (12.6, 14.2)):
        kotak(a, b, -3.0, 7.1, 0, top + 1.3, 'bata_merah', bawah=False)
    # balkon menyambung berselang tinggi
    for i in range(7):
        z = 3.4 + i * fh + 0.12
        for u, w in ((5.55, 4.9), (21.65, 4.9)):
            balkon(R, 'd', u, z, w, 1.4, 'beton_halus', 'cat_abu' if i % 2 else 'kayu_oak', 0.95)
    # poros lift kaca di tengah
    C = (-2.6, 2.6, -3.4, 0)
    massa(C, 0, top + 2.6, 'cat_arang')
    bidang(C, 'd', 1.0, 4.2, 3.9, top + 1.6, 0.05, GELAP)
    bidang(C, 'd', 1.0, 4.2, 3.9, top + 1.6, 0.12, 'kaca_bening')
    for i in range(1, 15):
        bidang(C, 'd', 1.0, 4.2, 3.9 + i * 1.55, 4.0 + i * 1.55, 0.16, 'baja_putih')
    bidang(C, 'd', 1.0, 4.2, 0.1, 2.7, 0.08, 'kaca_bening')
    kanopi(C, 'd', -0.6, 5.8, 2.95, 2.3, 0.3, 'kayu_jati', 'baja_hitam')
    papan(C, 'd', 2.6, top + 1.75, 4.6, 0.7, 'GRIYA ASRI', 'cat_arang', 'cat_putih', 0.08, 0.7)
    pelat(C, top + 2.6, 0.2, 0.3, 'beton_halus')
    zr = atap_datar((-12.6, 12.6, -2.2, 6.8), top, 'cat_putih', 1.0)
    ac_atap(-8, 3.5, zr); ac_atap(-4.8, 3.5, zr)
    tandon(6.0, 4.2, zr, 0.9, 1.8, 'stainless'); tandon(8.4, 4.2, zr, 0.9, 1.8, 'stainless')
    rumah_tangga(10.8, 3.8, zr, 2.8, 3.4, 2.5)
    rd = random.Random(8)
    for i in range(7):
        for j in range(9):
            if rd.random() < 0.55:
                ac_dinding(R, 'b', 1.3 + j * 3.05, 3.45 + i * fh)
        for u in (4.0, 7.2, 20.1, 23.2):
            if rd.random() < 0.7:
                perdu(u - 13.6, -3.25, 0.28, rd.choice(['daun_hijau', 'daun_muda', 'daun_tua']), i, 3.5 + i * fh, 'genteng_tanah')
    semak(-15.3, -4.4, -4.5, -3.7, h=0.7)
    semak(4.4, 15.3, -4.5, -3.7, h=0.7)
    parkir(5.0, 15.2, -7.5, -4.8, 3)
    palem(-12.4, -6.2, 7.0, 2.2, 5)
    pohon(-6.0, -6.1, 4.8, 1.4, 'daun_hijau', 2, 1, gumpalan=2)


@aset('apartemen_16lt', 'Apartemen Enam Belas Lantai', 'hunian', 2, 2, 165_000_000_000, ('minimalis',), ['apartemen', 'hunian', 'menara'], el=16, az=32)
def apartemen16():
    pelataran(2, 2, 'paving')
    fh = 3.15
    P = (-13.2, 13.2, -8.0, 12.6)
    massa(P, 0, 5.2, 'cat_abu')
    for s in 'dai':
        bidang(P, s, 1.0, panjang(P, s) - 1.0, 0.5, 4.0, 0.06, GELAP)
        bidang(P, s, 1.0, panjang(P, s) - 1.0, 0.5, 4.0, 0.12, 'kaca_bening')
        for k in range(1, 6 if s == 'd' else 2):
            u = 1 + (panjang(P, s) - 2) * k / (6 if s == 'd' else 2)
            bidang(P, s, u - 0.15, u + 0.15, 0.5, 4.0, 0.16, 'cat_abu')
    atap_datar(P, 5.2, 'cat_abu', 0.9, 0.4, 'paving')
    # dua sayap bergeser: depan lebih rendah
    A, B = (-10.4, 3.0, -4.8, 7.0), (-2.2, 10.4, -1.0, 10.6)
    ta = kisi(A, 5.2, 13, fh, 'cat_putih', nx=3, ambang=1.2, kolom=0.8, tebal=0.4, per=13, sisi='dbi', bawah=False)
    jangkar(susut(A, 0.5), 5.2, ta, 'genteng_tanah', 'daun_muda', 'daun_hijau')
    tb = kisi(B, 5.2, 16, fh, 'cat_terakota', nx=3, ny=2, ambang=1.2, kolom=0.8, tebal=0.4, per=16, sisi='dab', bawah=False)
    kotak(2.6, 4.2, -2.4, 0, 0, tb + 3.4, 'cat_arang', bawah=False)
    for i in range(13):
        balkon(A, 'd', 6.7, 5.35 + i * fh, 5.6, 1.5, 'beton_halus', 'stainless', 1.0)
    za = atap_datar(A, ta, 'cat_putih', 1.1)
    zb = atap_datar(B, tb, 'cat_terakota', 1.1)
    # taman atap sayap depan
    lantai((-9.6, -1.0, -4.0, 6.0), 'rumput', za + 0.05)
    for i, (x, y) in enumerate(((-7.6, -2.0), (-4.0, 1.2), (-7.0, 4.4), (-2.4, -2.6))):
        perdu(x, y, 0.5, ('daun_hijau', 'daun_muda')[i % 2], i, za + 0.1)
    rumah_tangga(6.4, 6.6, zb, 4.4, 4.2, 3.2, 'cat_putih')
    ac_atap(0.4, 7.6, zb)
    bidang(susut(B, 0.4), 'i', 0, 10.8, ta - 1, tb, 0.1, 'kaca_bening')
    rd = random.Random(16)
    for i in range(16):
        for j in range(3):
            if rd.random() < 0.6:
                ac_dinding(B, 'b', 2.0 + j * 4.0, 5.4 + i * fh, 'cat_terakota')
        if i < 13:
            for u in (4.4, 6.5, 9.0):
                if rd.random() < 0.6:
                    perdu(-10.4 + u, -6.0, 0.34, rd.choice(['daun_hijau', 'daun_muda']), i, 5.4 + i * fh, 'genteng_tanah', 0)
    # lobi dan kolam di dak podium
    kanopi(P, 'd', 9.6, 16.8, 4.2, 3.4, 0.4, 'kayu_jati', 'baja_hitam')
    papan(P, 'd', 6.0, 4.15, 6.0, 0.85, 'APARTEMEN CEMPAKA', 'cat_abu', 'cat_arang', 0.1, 0.6)
    kotak(5.0, 12.0, -6.8, -3.0, 5.2, 5.55, 'ubin_putih_60', bawah=False)
    lantai((5.4, 11.6, -6.4, -3.4), 'air', 5.6)
    for x in (6.0, 7.6, 9.2, 10.8):
        kotak(x - 0.3, x + 0.3, -2.6, -1.4, 5.45, 5.65, 'cat_putih')
    # halaman depan
    parkir(-15.0, -5.6, -15.2, -10.4, 3); lantai((5.6, 15.0, -15.2, -10.4), 'rumput')
    pohon(10.4, -12.8, 6.5, 2.1, 'daun_tua', 2, 1, gumpalan=1)
    rumput_petak((-4.8, -2.4, -14.8, -10.0)); rumput_petak((2.4, 4.8, -14.8, -10.0))
    palem(-3.6, -12.6, 7.0, 2.2, 1, daun=8); perdu(3.6, -12.6, 0.5, 'daun_muda', 3)
    semak(-15.4, 15.4, 14.4, 15.3)


@aset('kondominium_26lt', 'Kondominium Taman Langit', 'hunian', 2, 2, 390_000_000_000, ('tropis', 'minimalis'), ['apartemen', 'hunian', 'menara', 'hijau'], el=14, az=34)
def kondominium():
    pelataran(2, 2, 'ubin_abu_60')
    fh = 3.2
    P = (-13.4, 13.4, -9.0, 12.8)
    massa(P, 0, 6.0, 'batu_alam')
    bidang(P, 'd', 3.0, 23.8, 0.3, 5.0, 0.06, GELAP); bidang(P, 'd', 3.0, 23.8, 0.3, 5.0, 0.12, 'kaca_bening')
    for k in range(9):
        bidang(P, 'd', 3.0 + k * 2.6 - 0.17, 3.0 + k * 2.6 + 0.17, 0.1, 5.4, 0.2, 'kayu_jati')
    atap_datar(P, 6.0, 'batu_alam', 0.7, 0.4, 'dek_kayu')
    R = (-8.6, 8.6, -5.0, 9.4)
    top = kisi(R, 6.0, 25, fh, 'cat_putih', ambang=1.0, tebal=0.5, per=5, bawah=False)
    jangkar(susut(R, 0.6), 6.0, top, 'daun_hijau', 'daun_muda', 'daun_tua', n=3)
    # dinding inti kayu/terakota di dua sudut
    kotak(-9.1, -6.6, 5.4, 9.9, 0, top + 4.5, 'cat_arang', bawah=False)
    kotak(6.6, 9.1, 5.4, 9.9, 0, top + 2.2, 'cat_arang', bawah=False)
    # taman langit: teras bertanaman berselang-seling melingkari sudut depan
    rd = random.Random(26)
    for i in range(12):
        z = 6.0 + (2 * i + 1) * fh
        kiri = i % 2 == 0
        a, b = (-11.0, 0.8) if kiri else (-0.8, 11.0)
        kotak(a, b, -7.4, -4.4, z, z + 1.0, 'cat_putih', sisi='dai')
        kotak(a + 0.2, b - 0.2, -7.2, -6.2, z + 1.0, z + 1.7, 'daun_hijau' if i % 3 else 'daun_tua', bawah=False, sisi='dai')
        for k in range(9):
            x = a + 0.9 + k * 1.25 + rd.uniform(-0.3, 0.3)
            perdu(x, -6.7 + rd.uniform(-0.3, 0.5), rd.uniform(0.6, 0.9), rd.choice(['daun_hijau', 'daun_muda', 'daun_tua']), k + i, z + 1.4, None, 0)
            kotak(x - 0.4, x + 0.25, -7.5, -7.42, z + rd.uniform(-0.7, 0.2), z + 1.2, 'daun_hijau', bawah=False)
    for s in 'dab':
        o = panjang(R, s)
        for i in range(25):
            for k in range(1, 7):
                u = o * k / 7
                bidang(R, s, u - 0.09, u + 0.09, 6.0 + i * fh + 1.0, 6.0 + i * fh + 2.1, -0.3, 'cat_arang')
    zr = atap_datar(R, top, 'cat_putih', 1.2)
    lantai((-6.0, 7.8, -4.2, 4.8), 'rumput', zr + 0.04)
    # pergola mahkota
    for x in (-7.8, -2.6, 2.6, 7.8):
        kotak(x - 0.2, x + 0.2, -5.4, 5.0, top + 4.4, top + 4.9, 'kayu_jati')
        if abs(x) > 5:
            tiang(x, -4.6, zr, top + 4.4, 0.4, 'cat_putih')
    for y in (-4.6, 0.2):
        kotak(-8.8, 8.8, y - 0.12, y + 0.12, top + 4.9, top + 5.2, 'kayu_jati')
    pohon(-4.6, 0.4, 4.2, 1.7, 'daun_hijau', 3, 1, zr, 1)
    kanopi(P, 'd', 9.4, 17.4, 5.0, 4.2, 0.4, 'cat_putih', 'kayu_jati')
    papan(P, 'd', 5.6, 5.2, 7.5, 0.9, 'TAMAN LANGIT', 'batu_alam', 'cat_putih', 0.12, 0.7)
    # kolam dan taman
    kotak(6.0, 15.2, -15.2, -11.0, 0, 0.45, 'batu_alam', bawah=False)
    lantai((6.3, 14.9, -14.9, -11.3), 'air', 0.5)
    rumput_petak((-15.2, -6.0, -15.2, -10.6), tepi='batu_alam')
    for i, (x, y) in enumerate(((-13.2, -13.0), (-9.8, -12.4))):
        pohon(x, y, 7.0, 2.1, 'daun_tua' if i else 'daun_hijau', i + 2, 1, gumpalan=1)
    semak(-15.3, 15.3, 14.0, 15.3, h=1.4, m='daun_tua')


@aset('menara_hunian_38', 'Menara Hunian Tiga Puluh Delapan', 'hunian', 2, 2, 720_000_000_000, ('minimalis',), ['apartemen', 'hunian', 'menara'], el=12, az=30)
def menara_hunian():
    pelataran(2, 2, 'ubin_abu_60')
    fh = 3.15
    P = (-14.0, 14.0, -10.0, 13.4)
    massa(P, 0, 7.6, 'cat_putih')
    for s in 'dai':
        L = panjang(P, s)
        for z in (0.6, 4.2):
            bidang(P, s, 0.8, L - 0.8, z, z + 2.6, 0.08, GELAP); bidang(P, s, 0.8, L - 0.8, z, z + 2.6, 0.18, 'kaca_bening')
        for k in range(1, 12):
            bidang(P, s, 0.8 + (L - 1.6) * k / 12 - 0.1, 0.8 + (L - 1.6) * k / 12 + 0.1, 0.6, 3.2, 0.24, 'cat_putih')
            bidang(P, s, 0.8 + (L - 1.6) * k / 12 - 0.1, 0.8 + (L - 1.6) * k / 12 + 0.1, 4.2, 6.8, 0.24, 'cat_putih')
    atap_datar(P, 7.6, 'cat_putih', 0.9, 0.4, 'paving')
    lantai((4.0, 12.6, -8.6, -5.8), 'air', 7.75)
    # badan utama: pelat putih, balkon menerus depan-belakang, bilah samping tinggi
    R = (-9.0, 9.0, -5.2, 8.8)
    n, z0 = 37, 7.6
    top = z0 + n * fh
    core = (-8.6, 8.6, -3.8, 7.4)
    jangkar(core, z0, top, 'daun_hijau', 'daun_muda', n=2)
    massa(core, z0, top, 'kain_biru')
    for s in 'db':
        for i in range(0, n, 2):
            bidang(core, s, 0, 17.2, z0 + i * fh, min(top, z0 + (i + 2) * fh), 0.12, 'kaca_bening')
    rd = random.Random(38)
    for i in range(n):
        z = z0 + i * fh
        geser = (i // 6) % 2                              # balkon berselang tiap enam lantai membentuk gelombang papan catur
        a, b = (-9.0, 4.6) if geser else (-4.6, 9.0)
        kotak(a, b, -5.4, 8.9, z, z + 0.95, 'cat_putih', bawah=False)
    for s in 'db':
        for i in range(n):
            z = z0 + i * fh
            for k in range(1, 6):
                u = 17.2 * k / 6
                bidang(core, s, u - 0.13, u + 0.13, z + 0.95, z + fh, 0.2, 'cat_putih')
            if rd.random() < 0.8:
                x = rd.uniform(-7.8, 7.8)
                perdu(x, -4.8 if s == 'd' else 8.3, 0.45, rd.choice(['daun_hijau', 'daun_muda']), i, z + 0.95, None, 0)
    for x0, x1, h in ((-10.0, -8.4, top + 6.0), (8.4, 10.0, top + 2.6)):
        kotak(x0, x1, -5.9, 9.4, 0, h, 'cat_arang', bawah=False)
        s = 'i' if x0 < 0 else 'a'
        S = (x0, x1, -5.9, 9.4)
        for u in (4.4, 10.9):
            bidang(S, s, u - 0.7, u + 0.7, 9.0, top - 1, 0.12, GELAP)
            bidang(S, s, u - 0.7, u + 0.7, 9.0, top - 1, 0.25, 'kaca_bening')
            for i in range(1, n):
                bidang(S, s, u - 0.7, u + 0.7, z0 + i * fh, z0 + i * fh + 0.7, 0.32, 'cat_arang')
    zr = atap_datar((-8.4, 8.4, -5.4, 8.9), top, 'cat_putih', 1.4)
    kotak(-8.4, 8.4, -1.0, 6.5, top, top + 4.2, 'cat_abu', bawah=False)
    kotak(-8.4, 8.4, -5.4, 6.9, top + 4.2, top + 4.8, 'cat_putih')
    ac_atap(-3, 3, top + 4.8, 4, 3, 2); ac_atap(3, 3, top + 4.8, 4, 3, 2)
    antena(-9.2, 6.0, top + 6.0, 6.0)
    kanopi(P, 'd', 9.0, 19.0, 4.0, 5.0, 0.5, 'kayu_jati', 'cat_putih')
    papan(P, 'd', 23.4, 7.0, 7.6, 1.1, 'MENARA GRIYA', 'cat_putih', 'cat_arang', 0.3, 0.7)
    rumput_petak((-15.3, -6.2, -15.3, -11.6), tepi='beton_halus'); rumput_petak((6.2, 15.3, -15.3, -11.6), tepi='beton_halus')
    for i, x in enumerate((-13.0, -8.6, 8.6, 13.0)):
        pohon(x, -13.4, 7.5, 2.0, 'daun_hijau' if i % 2 else 'daun_tua', i, 1, gumpalan=2)
    for x in (-15.0, 15.0):
        semak(x - 0.4, x + 0.4, -9.0, 12.0, h=1.2)
    silinder(0, -13.6, 0, 2.0, 0.5, 'batu_alam', 8); silinder(0, -13.6, 0.5, 1.7, 0.03, 'air', 8)
