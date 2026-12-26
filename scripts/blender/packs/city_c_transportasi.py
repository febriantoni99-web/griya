"""Kota bagian C: transportasi. Terminal, stasiun, bandara, pelabuhan, gedung parkir. Depan = -Y."""
import math
import random
from mathutils import Vector
from city_kit import (GELAP, LT, ac_atap, antena, aset, atap_datar, balok, beam, besar, bidang, bidang2, garis_kisi, gumpal, jala, jendela, kanopi, kotak,
                      lampu_taman, lantai, limas, massa, mobil, palem, panel_surya, panjang, papan, parkir, pelana, pelat, pelataran, perdu, pintu, pohon,
                      poligon, prisma, rumah_tangga, rumput_petak, semak, serpih, silinder, sirip, susut, tenda, tiang, tulis, undakan)
from city_c_industri import pita_kaca, roda, truk
from city_c_utilitas import pagar_kawat, silo

X = 'transportasi'


# ==================================================================== alat

def bus(x, y, m='plastik_biru', pita='cat_putih', L=9.0, z=LT + 0.05, arah=1, sumbu='x'):
    """Bus memanjang di sumbu X (moncong ke kanan bila arah 1) atau Y (moncong ke depan bila arah -1)."""
    H, W = 3.0, 2.4
    if sumbu == 'x':
        R = (x - L / 2, x + L / 2, y - W / 2, y + W / 2)
        muka, sisi = 'a' if arah > 0 else 'i', 'db'
    else:
        R = (x - W / 2, x + W / 2, y - L / 2, y + L / 2)
        muka, sisi = 'b' if arah > 0 else 'd', 'ai'
    kotak(*R, z + 0.35, z + H, m)
    for s in sisi:
        bidang(R, s, 0.3, L - 0.3, z + 1.45, z + 2.45, 0.03, GELAP)
        serpih(bidang(R, s, 0.0, L, z + 1.0, z + 1.2, 0.03, pita))
        for u in (L * 0.18, L * 0.8):
            o = {'d': (R[0] + u, R[2]), 'b': (R[1] - u, R[3]), 'a': (R[1], R[2] + u), 'i': (R[0], R[3] - u)}[s]
            q = [(0.45 * math.cos(math.pi * i / 4), 0.45 + 0.45 * math.sin(math.pi * i / 4)) for i in range(8)]
            f = {'d': [(o[0] + a, o[1] - 0.05, z + b) for a, b in q], 'b': [(o[0] - a, o[1] + 0.05, z + b) for a, b in q],
                 'a': [(o[0] + 0.05, o[1] + a, z + b) for a, b in q], 'i': [(o[0] - 0.05, o[1] - a, z + b) for a, b in q]}[s]
            serpih(bidang2([f], GELAP))
    bidang(R, muka, 0.15, W - 0.15, z + 1.2, z + 2.6, 0.03, GELAP)


def angkot(x, y, m='plastik_hijau', arah=1, z=LT + 0.05):
    """Mobil angkot kotak kecil memanjang di sumbu X."""
    R = (x - 1.9, x + 1.9, y - 0.8, y + 0.8)
    kotak(*R, z + 0.28, z + 1.9, m)
    for s in 'db':
        bidang(R, s, 0.3, 3.5, z + 1.1, z + 1.7, 0.03, GELAP)
    bidang(R, 'a' if arah > 0 else 'i', 0.12, 1.48, z + 1.05, z + 1.72, 0.03, GELAP)
    for u in (-1.2, 1.2):
        roda(x + u, y - 0.83, z + 0.3, 0.3); roda(x + u, y + 0.83, z + 0.3, 0.3, 1)


def lengkung(x0, x1, y0, y1, z, naik, m, n=10, sumbu='y', t=0.0, bawah=None):
    """Atap lengkung (busur sepanjang X bila sumbu 'y' = punggung sejajar Y; sebaliknya). bawah = material plafon."""
    if sumbu == 'y':
        q = [(x0 + (x1 - x0) * i / n, z + naik * math.sin(math.pi * i / n)) for i in range(n + 1)]
        v = [(x, y, h) for y in (y0, y1) for x, h in q]
        f = [[i, i + 1, n + 2 + i, n + 1 + i] for i in range(n)]
    else:
        q = [(y0 + (y1 - y0) * i / n, z + naik * math.sin(math.pi * i / n)) for i in range(n + 1)]
        v = [(x, y, h) for x in (x0, x1) for y, h in q]
        f = [[i, n + 1 + i, n + 2 + i, i + 1] for i in range(n)]
    jala(v, f, m, 80)
    if bawah:
        jala([(a, b, c - (t or 0.25)) for a, b, c in v], [g[::-1] for g in f], bawah, 80)
    return q


def gerbong(x0, x1, y, z, m='cat_putih', pita='plastik_merah', lebar=2.9, tinggi=3.3):
    R = (x0, x1, y - lebar / 2, y + lebar / 2)
    kotak(*R, z, z + tinggi, m)
    for s in 'db':
        L = x1 - x0
        bidang(R, s, 0.4, L - 0.4, z + 1.5, z + 2.6, 0.03, GELAP)
        bidang(R, s, 0, L, z + 0.5, z + 1.0, 0.03, pita)
        for i in range(1, int(L / 2.6)):
            serpih(bidang(R, s, i * 2.6 - 0.25, i * 2.6 + 0.25, z + 1.5, z + 2.6, 0.05, m))
    return R


def rel(x0, x1, y, z=LT + 0.05):
    """Balas koral, bantalan, dan dua batang rel."""
    lantai((x0, x1, y - 1.5, y + 1.5), 'koral', z)
    for i in range(int((x1 - x0) / 1.3)):
        serpih(lantai((x0 + 0.4 + i * 1.3, x0 + 0.75 + i * 1.3, y - 1.1, y + 1.1), 'kayu_walnut', z + 0.03), 0.98)
    for dy in (-0.72, 0.72):
        kotak(x0, x1, y + dy - 0.05, y + dy + 0.05, z, z + 0.16, 'baja_hitam', bawah=False)


def pesawat(x, y, z, m='cat_putih', ekor='plastik_biru', s=1.0, rz=180.0):
    """Pesawat penumpang sederhana, panjang 26 m x s. rz 0 = hidung ke +Y; 180 = hidung ke -Y."""
    a = math.radians(rz)

    def P(px, py, pz):
        return (x + s * (px * math.cos(a) - py * math.sin(a)), y + s * (px * math.sin(a) + py * math.cos(a)), z + s * pz)
    n, v, f = 10, [], []
    for py, r, dz in ((13.0, 0.25, -0.35), (12.0, 1.0, -0.15), (9.6, 1.6, 0), (-6.5, 1.6, 0), (-10.5, 0.95, 0.45), (-13.0, 0.25, 0.8)):
        v += [P(r * math.cos(2 * math.pi * i / n), py, 2.6 + dz + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
    for k in range(5):
        f += [[k * n + i, k * n + n + i, k * n + n + (i + 1) % n, k * n + (i + 1) % n][::-1] for i in range(n)]
    f += [list(range(n))[::-1], list(range(5 * n, 6 * n))]
    jala(v, [g[::-1] for g in f], m, 60)

    def papan3(pts, h, mm):
        q = [P(*p) for p in pts]
        b = [P(p[0], p[1], p[2] - h) for p in pts]
        k = len(q)
        if (Vector(q[1]) - Vector(q[0])).cross(Vector(q[2]) - Vector(q[0])).z < 0:
            q, b = q[::-1], b[::-1]
        jala(q + b, [list(range(k)), list(range(k, 2 * k))[::-1]] + [[k + i, k + (i + 1) % k, (i + 1) % k, i] for i in range(k)], mm)
    for sx in (-1, 1):
        papan3([(sx * 1.2, 3.4, 2.0), (sx * 12.0, -3.4, 2.7), (sx * 12.0, -4.8, 2.7), (sx * 1.2, -1.6, 2.0)], 0.3, 'cat_abu')
        papan3([(sx * 0.6, -10.0, 3.3), (sx * 4.6, -12.4, 3.6), (sx * 4.6, -13.3, 3.6), (sx * 0.6, -12.2, 3.3)], 0.2, 'cat_abu')
        e = [P(sx * 4.4 + 0.72 * math.cos(2 * math.pi * i / 8), py, 1.2 + 0.72 * math.sin(2 * math.pi * i / 8)) for py in (2.6, -0.8) for i in range(8)]
        jala(e, [[i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i] for i in range(8)] + [list(range(8))[::-1], list(range(8, 16))], ekor, 60)
        w = [P(sx * 1.63, 8.6, 2.75), P(sx * 1.63, -7.0, 2.75), P(sx * 1.63, -7.0, 3.1), P(sx * 1.63, 8.6, 3.1)]
        serpih(bidang2([w if sx > 0 else w[::-1]], GELAP)) if s > 0.8 else bidang2([w if sx > 0 else w[::-1]], GELAP)
    t = [(0, -8.8, 4.0), (0, -12.0, 7.6), (0, -13.4, 7.6), (0, -12.7, 3.6)]
    q = [P(p[0] + d, p[1], p[2]) for d in (-0.12, 0.12) for p in t]
    jala(q, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3]], ekor, 30)
    c = [P(-0.9, 11.2, 3.3), P(0.9, 11.2, 3.3), P(0.75, 12.0, 2.95), P(-0.75, 12.0, 2.95)]
    bidang2([c if (Vector(c[1]) - Vector(c[0])).cross(Vector(c[2]) - Vector(c[0])).z > 0 else c[::-1]], GELAP)
    for px, py in ((0, 9.0), (-1.6, -1.6), (1.6, -1.6)):
        p = P(px, py, 0)
        kotak(p[0] - 0.25, p[0] + 0.25, p[1] - 0.35, p[1] + 0.35, z, z + 1.3 * s, GELAP, bawah=False)


# ==================================================================== 2x1

@aset('terminal_angkot', 'Terminal Angkot', X, 2, 1, 3_600_000_000, ('kampung', 'tropis'), ['angkot', 'terminal'], el=30, az=30)
def terminal_angkot():
    pelataran(2, 1, 'aspal')
    # tiga peron beratap pelana genteng dengan bangku
    for k, y in enumerate((-3.8, 1.6)):
        R = (-9.6, 9.6, y - 1.0, y + 1.0)
        kotak(*R, 0, 0.32, 'beton_halus', bawah=False); kotak(R[0], R[1], R[2] - 0.02, R[2] + 0.16, 0.32, 0.34, 'bunga_kuning', bawah=False)
        for x in (-8.6, -2.9, 2.9, 8.6):
            tiang(x, y, 0.3, 3.3, 0.26, 'plastik_hijau')
        pelana((-9.4, 9.4, y - 0.9, y + 0.9), 3.3, 24, 'genteng_tanah', 'x', 0.55, None)
        kotak(-9.3, 9.3, y - 0.1, y + 0.1, 3.15, 3.35, 'kayu_jati')
        for x in (-5.7, 0.0, 5.7):
            serpih(kotak(x - 1.2, x + 1.2, y - 0.28, y + 0.28, 0.72, 0.8, 'kayu_oak')); serpih(kotak(x - 1.0, x - 0.8, y - 0.2, y + 0.2, 0.32, 0.72, 'beton_halus')); serpih(kotak(x + 0.8, x + 1.0, y - 0.2, y + 0.2, 0.32, 0.72, 'beton_halus'))
    for i, (x, y, m, a) in enumerate(((-6.8, -5.9, 'plastik_hijau', 1), (-1.6, -5.9, 'plastik_biru', 1), (6.2, -5.9, 'plastik_merah', 1), (-7.4, -1.1, 'bunga_kuning', -1), (0.6, -1.1, 'plastik_hijau', -1), (6.0, -1.1, 'plastik_biru', -1))):
        angkot(x, y, m, a)
    # kantor retribusi limasan, warung, menara jam kecil
    K = (-6.6, 0.6, 4.6, 7.2)
    massa(K, 0, 3.4, 'cat_kuning'); limas(K, 3.4, 30, 'genteng_tanah', 0.55, jurai=False)
    pintu(K, 'd', 3.6, 0.05, 1.1, 2.2); jendela(K, 'd', 1.6, 1.0, 1.7, 1.3); jendela(K, 'd', 5.6, 1.0, 1.7, 1.3)
    papan((-9.4, 9.4, -5.2, -4.4), 'd', 9.4, 3.05, 6.2, 0.95, 'TERMINAL', 'plastik_hijau', 'cat_putih', 0.12, 0.62)
    W = (3.0, 11.4, 5.0, 7.2)
    massa(W, 0, 2.8, 'cat_hijau_sage'); pelat(W, 2.8, 0.15, 0.2, 'atap_spandek')
    for i, w in enumerate((('plastik_merah', 'kain_putih'), ('plastik_biru', 'kain_putih'), ('bunga_kuning', 'kain_terakota'))):
        bidang(W, 'd', 0.3 + i * 2.8, 2.5 + i * 2.8, 1.0, 2.2, 0.05, GELAP); tenda(W, 'd', 0.1 + i * 2.8, 2.7 + i * 2.8, 2.75, 1.0, 0.4, w, 0.65, 0.2)
    tiang(13.4, 5.4, 0, 6.4, 1.1, 'cat_putih'); limas((12.85, 13.95, 4.85, 5.95), 6.4, 45, 'genteng_tanah', 0.4, jurai=False)
    bidang2([[(13.4 + 0.45 * math.cos(math.pi * i / 6), 4.82, 5.5 + 0.45 * math.sin(math.pi * i / 6)) for i in range(12)]], 'cat_krem'); serpih(kotak(13.37, 13.43, 4.76, 4.8, 5.5, 5.85, GELAP)); serpih(kotak(13.4, 13.65, 4.76, 4.8, 5.47, 5.53, GELAP))
    for i in range(12):                                                      # marka jalur
        serpih(lantai((-14.6 + i * 2.5, -13.2 + i * 2.5, -7.3, -7.18), 'cat_putih', LT + 0.05))
    for x0, x1 in ((-15.4, -11.4), (11.8, 15.4)):
        rumput_petak((x0, x1, -4.6, 2.6), tepi='beton_halus')
    pohon(-13.4, -1.0, 6.4, 2.0, 'daun_hijau', 3, 1, gumpalan=2); pohon(13.6, -1.0, 6.0, 1.7, 'daun_tua', 5, 1, gumpalan=2)
    pohon(-10.6, 6.2, 5.0, 1.4, 'daun_hijau', 7, 1, gumpalan=1); perdu(-13.6, 2.0, 0.55, 'daun_muda', 2, 0.15); perdu(13.4, 1.8, 0.5, 'daun_muda', 4, 0.15)


@aset('gedung_parkir', 'Gedung Parkir', X, 2, 1, 21_000_000_000, ('minimalis', 'industrial'), ['parkir', 'kendaraan'], el=30, az=30)
def gedung_parkir():
    pelataran(2, 1, 'beton_ekspos')
    R, fh, n = (-14.6, 10.4, -4.6, 7.0), 3.1, 5
    x0, x1, y0, y1 = R
    massa((-6.0, 6.0, 1.6, 2.2), 0, n * fh, 'beton_ekspos', atas=False)
    for i in range(1, n + 1):
        z = i * fh
        kotak(*R, z - 0.3, z, 'beton_halus')
        for s in 'dabi':                                                     # tembok pagar rendah berwarna berselang
            bidang(R, s, 0, panjang(R, s), z - 0.35, z + 0.95, 0.05, ('cat_putih', 'cat_hijau_sage')[i % 2]); o = bidang(susut(R, 0.1), {'d': 'b', 'b': 'd', 'a': 'i', 'i': 'a'}[s], 0.1, panjang(R, s) - 0.3, z, z + 0.95, -(y1 - y0 - 0.35) if s in 'db' else -(x1 - x0 - 0.35), 'beton_halus') if i == n else None
    for x in (-14.3, -8.1, -2.0, 4.0, 10.1):
        for y in (-4.3, 6.7):
            tiang(x, y, 0, n * fh - 0.3, 0.5, 'beton_halus')
    # layar sirip vertikal bergelombang di muka
    for i in range(26):
        u = 0.5 + i * 0.96
        d = 0.35 + 0.25 * math.sin(i * 0.55)
        z1 = n * fh + 0.6 + 0.9 * math.sin(i * 0.24)
        bidang2([[(x0 + u, y0 - 0.06, 3.6), (x0 + u + 0.16, y0 - 0.1 - d, 3.6), (x0 + u + 0.16, y0 - 0.1 - d, z1), (x0 + u, y0 - 0.06, z1)],
                 [(x0 + u + 0.16, y0 - 0.1 - d, 3.6), (x0 + u + 0.32, y0 - 0.06, 3.6), (x0 + u + 0.32, y0 - 0.06, z1), (x0 + u + 0.16, y0 - 0.1 - d, z1)]], ('plastik_hijau', 'daun_muda', 'cat_putih')[(i // 2) % 3])
    # mobil di dak atap dan terlihat di tiap lantai
    rd = random.Random(12)
    warna = ('cat_putih', 'cat_arang', 'plastik_merah', 'plastik_biru', 'cat_abu', 'bunga_kuning')
    for i, x in enumerate((-12.8, -7.2, -1.6, 6.8)):
        mobil(x, 4.0, n * fh + 0.02, 0, warna[i])
    for i in range(9):
        serpih(lantai((x0 + 0.6 + i * 2.7, x0 + 0.72 + i * 2.7, 1.6, 6.4), 'cat_putih', n * fh + 0.04))
    # menara tangga dan lift kaca
    T = (10.4, 14.8, -4.6, 1.6)
    massa(T, 0, n * fh + 4.0, 'cat_arang'); pita_kaca(T, 'd', 0.6, 2.4, 1.0, n * fh + 2.8, 0, latar='kain_biru'); pelat(T, n * fh + 4.0, 0.25, 0.3, 'cat_putih')
    for i in range(1, 7):
        bidang(T, 'd', 0.6, 2.4, i * 2.6, i * 2.6 + 0.2, 0.18, 'cat_putih')
    for k, c in enumerate('PARKIR'):
        tulis(c, 1.25, (13.9, -4.68, 16.6 - k * 2.2), 'bunga_kuning')
    # jalur melingkar (ram) di sisi kanan belakang
    c, r0, r1 = (12.6, 4.6), 0.55, 2.55
    m = 40
    for a, b in ((r1, 'beton_halus'),):
        v = []
        for i in range(m + 1):
            t = 2 * math.pi * i / 10
            z = 0.1 + (n * fh - 0.1) * i / m
            v += [(c[0] + r0 * math.cos(t), c[1] + r0 * math.sin(t), z), (c[0] + r1 * math.cos(t), c[1] + r1 * math.sin(t), z), (c[0] + r1 * math.cos(t), c[1] + r1 * math.sin(t), z + 0.9)]
        jala(v, [[i * 3, i * 3 + 1, i * 3 + 4, i * 3 + 3] for i in range(m)] + [[i * 3 + 1, i * 3 + 4, i * 3 + 5, i * 3 + 2][::-1] for i in range(m)], b, 60)
    silinder(*c, 0, 0.55, n * fh + 1.0, 'cat_putih', 10)
    # gerbang masuk
    lantai((-15.2, 9.6, -7.5, -4.9), 'aspal')
    for x, m in ((-6.0, 'plastik_hijau'), (-1.0, 'plastik_merah')):
        kotak(x - 0.25, x + 0.25, -6.0, -5.4, 0, 1.3, 'bunga_kuning', bawah=False); serpih(kotak(x + 0.25, x + 3.6, -5.76, -5.66, 1.0, 1.12, 'cat_putih'))
    papan(R, 'd', 11.3, 3.0 - 0.35, 7.0, 1.1, 'MASUK', 'plastik_hijau', 'cat_putih', 0.75, 0.6)
    mobil(-8.4, -6.2, LT + 0.05, 90, 'plastik_biru')
    semak(10.4, 15.3, -7.4, -6.6, h=0.7); perdu(12.0, -5.8, 0.55, 'daun_muda', 1); perdu(14.2, -5.7, 0.55, 'daun_tua', 2)


@aset('stasiun_mrt', 'Stasiun MRT', X, 2, 1, 160_000_000_000, ('minimalis',), ['kereta', 'mrt', 'layang'], el=24, az=30)
def stasiun_mrt():
    pelataran(2, 1, 'ubin_abu_60')
    # peron layang: kolom Y, dek, dua kereta, atap sayap ganda
    z = 7.4
    for x in (-11.4, -3.8, 3.8, 11.4):
        tiang(x, 1.0, 0, 4.6, 1.3, 'beton_halus')
        for sy in (-1, 1):
            beam((x, 1.0, 4.2), (x, 1.0 + sy * 4.2, z - 0.7), 1.1, 0.9, 'beton_halus', up=(1, 0, 0))
    kotak(-15.7, 15.7, -4.6, 6.6, z - 0.8, z, 'beton_halus')
    kotak(-15.7, 15.7, -0.9, 2.9, z, z + 1.1, 'ubin_putih_60', bawah=False)
    for y in (-0.8, 2.6):
        lantai((-15.7, 15.7, y, y + 0.2), 'bunga_kuning', z + 1.13)
    for y in (-4.62, 6.5):
        kotak(-15.7, 15.7, y, y + 0.12, z, z + 1.3, 'cat_putih', bawah=False)
    for y, a, b in ((-2.6, -15.2, 11.8), (4.6, -9.6, 15.2)):
        q = (b - a - 0.6) / 3
        for i in range(3):
            gerbong(a + i * (q + 0.3), a + i * (q + 0.3) + q, y, z + 0.25, 'cat_putih', 'plastik_biru', 2.7, 3.0)
    # atap: dua sayap melengkung bertumpu pada tiang tengah
    n = 8
    for i in (-13.2, -6.6, 0, 6.6, 13.2):
        tiang(i, 1.0, z + 1.1, z + 5.2, 0.35, 'cat_putih')
        for sy in (-1, 1):
            beam((i, 1.0, z + 4.4), (i, 1.0 + sy * 3.6, z + 5.9), 0.22, 0.3, 'cat_putih', up=(1, 0, 0))
    q = [(1.0 + 6.0 * (2 * i / n - 1), z + 5.3 + 1.5 * abs(2 * i / n - 1) ** 1.5) for i in range(n + 1)]
    v = [(x, y, h) for x in (-15.5, 15.5) for y, h in q]
    jala(v, [[i, n + 1 + i, n + 2 + i, i + 1] for i in range(n)], 'cat_putih', 60)
    jala([(a, b, c - 0.3) for a, b, c in v], [[i, n + 1 + i, n + 2 + i, i + 1][::-1] for i in range(n)], 'kayu_oak', 60)
    for y, h, sg in ((q[0][0], q[0][1], 1), (q[-1][0], q[-1][1], -1)):
        f = [(-15.5, y, h - 0.3), (15.5, y, h - 0.3), (15.5, y, h), (-15.5, y, h)]
        bidang2([f if sg > 0 else f[::-1]], 'plastik_biru')
    for i in range(7):
        serpih(bidang2([[(-13.0 + i * 4.2, -2.6, q[1][1] + 0.05), (-11.0 + i * 4.2, -2.6, q[1][1] + 0.05), (-11.0 + i * 4.2, -1.4, q[2][1] + 0.12), (-13.0 + i * 4.2, -1.4, q[2][1] + 0.12)]], 'kain_biru'))
    # lobi kaca dan tangga berjalan ke trotoar
    L = (-6.4, 6.4, -4.0, 5.6)
    massa(L, 0, 4.4, 'kain_biru', atas=False)
    for s in 'dai':
        bidang(L, s, 0, panjang(L, s), 0.2, 4.3, 0.12, 'kaca_bening')
        for i in range(1, 8):
            serpih(bidang(L, s, panjang(L, s) * i / 8 - 0.07, panjang(L, s) * i / 8 + 0.07, 0.2, 4.3, 0.2, 'cat_putih'))
    pelat(L, 4.2, 0.35, 0.5, 'cat_putih')
    papan(L, 'd', 6.4, 4.6, 8.6, 1.5, 'STASIUN MRT', 'plastik_biru', 'cat_putih', 0.9, 0.55)
    for sx in (-1, 1):
        a, b = sx * 14.6, sx * 7.4
        for y in (-7.0, -5.4):
            f = [(a, y, 0.1), (b, y, 6.4), (b, y, 7.6), (a, y, 1.3)]
            bidang2([f if sx < 0 else f[::-1], [(p[0], p[1] + 0.02, p[2]) for p in (f if sx > 0 else f[::-1])]], 'cat_putih')
        f = [(a, -7.0, 0.1), (b, -7.0, 6.4), (b, -5.4, 6.4), (a, -5.4, 0.1)]
        bidang2([f if sx < 0 else f[::-1], [(p[0], p[1], p[2] - 0.25) for p in (f if sx > 0 else f[::-1])]], 'cat_arang')
        for i in range(12):
            t0 = i / 12
            serpih(lantai((min(a + (b - a) * t0, a + (b - a) * (t0 + 0.06)), max(a + (b - a) * t0, a + (b - a) * (t0 + 0.06)), -6.9, -5.5), 'aluminium', 0.55 + 6.3 * t0 + 0.05))
        kotak(min(b, b - sx * 2.4), max(b, b - sx * 2.4), -7.0, -4.6, 6.1, 6.4, 'beton_halus'); tiang(b - sx * 0.6, -6.6, 0, 6.1, 0.4, 'beton_halus')
    for i, x in enumerate((-14.6, 14.6)):
        silinder(x, -4.0, 0, 0.12, 5.0, 'aluminium', 6)
        bidang2([[(x + 0.95 * math.cos(math.pi * k / 6), -4.2, 5.4 + 0.95 * math.sin(math.pi * k / 6)) for k in range(12)]], 'plastik_biru'); tulis('M', 0.95, (x, -4.26, 5.4), 'cat_putih')
    for i, x in enumerate((-3.6, 0, 3.6)):
        semak(x - 1.2, x + 1.2, -7.2, -6.2, h=0.6, pot='beton_halus')


# ==================================================================== terminal bus, stasiun kereta

@aset('terminal_bus', 'Terminal Bus', X, 2, 2, 34_000_000_000, ('tropis', 'minimalis'), ['bus', 'terminal'], el=32, az=30)
def terminal_bus():
    pelataran(2, 2, 'aspal')
    # gedung utama: atap limasan bertumpang panjang
    R = (-13.0, 13.0, 6.4, 13.4)
    massa(R, 0, 5.4, 'cat_putih')
    for s in 'dai':
        pita_kaca(R, s, 0.8, panjang(R, s) - 0.8, 0.5, 4.2, 12 if s == 'd' else 4, 'kayu_jati')
    z, B = limas(R, 5.6, 22, 'genteng_tanah', 1.3, 'kayu_putih', 'kayu_oak', potong=2.2)
    kotak(B[0] + 0.3, B[1] - 0.3, B[2] + 0.2, B[3] - 0.2, z - 0.1, z + 0.9, 'kayu_oak', bawah=False); limas(susut(B, 0.2), z + 0.95, 36, 'genteng_tanah', 0.7, jurai=False)
    papan((-13.0, 13.0, 4.9, 6), 'd', 13.0, 4.3, 10.4, 1.5, 'TERMINAL BUS', 'plastik_biru', 'cat_putih', 0.2, 0.6)
    # lima peron miring berkanopi membran
    for i in range(5):
        x = -12.4 + i * 5.7
        kotak(x - 0.9, x + 0.9, -4.6, 4.6, 0, 0.3, 'beton_halus', bawah=False); lantai((x - 0.85, x - 0.65, -4.5, 4.5), 'bunga_kuning', 0.33); lantai((x + 0.65, x + 0.85, -4.5, 4.5), 'bunga_kuning', 0.33)
        for y in (-3.4, 3.4):
            tiang(x, y, 0.3, 3.6, 0.28, 'cat_putih')
        v = [(x - 1.7, -5.0, 4.5), (x, -5.0, 3.7), (x + 1.7, -5.0, 4.5), (x - 1.7, 5.0, 4.5), (x, 5.0, 3.7), (x + 1.7, 5.0, 4.5)]
        jala(v, [[0, 1, 4, 3], [1, 2, 5, 4]], 'cat_putih'); jala([(a, b, c - 0.14) for a, b, c in v], [[3, 4, 1, 0], [4, 5, 2, 1]], 'cat_biru_langit')
        serpih(bidang((x - 0.5, x + 0.5, -4.4, -4.3), 'd', 0, 1.0, 2.5, 3.3, 0.0, 'plastik_biru')); tulis(str(i + 1), 0.55, (x, -4.46, 2.9), 'cat_putih')
        for y in (-1.6, 1.0):
            serpih(kotak(x - 0.25, x + 0.25, y - 0.8, y + 0.8, 0.7, 0.78, 'kayu_oak'))
    for i, (m, p) in enumerate((('plastik_merah', 'cat_putih'), ('plastik_biru', 'bunga_kuning'), ('cat_putih', 'plastik_hijau'), ('plastik_hijau', 'cat_putih'))):
        bus(-9.55 + i * 5.7, (0.0, 0.8, -0.6, 0.4)[i], m, p, 8.6, arah=-1, sumbu='y')
    bus(6.4, -8.4, 'bunga_kuning', 'plastik_merah', 9.0)
    # menara informasi, pulau hijau
    T = (12.6, 15.0, 0.6, 3.4)
    massa(T, 0, 12.0, 'cat_terakota'); limas(T, 12.0, 40, 'genteng_tanah', 0.45, jurai=False); bidang(T, 'd', 0.35, 2.05, 7.4, 11.0, 0.08, 'layar'); bidang(T, 'a', 0.4, 2.4, 8.4, 11.0, 0.08, 'layar')
    for k in range(3):
        serpih(bidang(T, 'd', 0.55, 1.85, 10.1 - k * 0.9, 10.5 - k * 0.9, 0.12, ('lampu_hangat', 'plastik_hijau', 'lampu_hangat')[k]))
    for i in range(9):
        serpih(lantai((-14.4 + i * 3.4, -12.8 + i * 3.4, -10.9, -10.75), 'cat_putih', LT + 0.05))
    for a, b in ((-15.2, -3.4), (3.4, 15.2)):
        rumput_petak((a, b, -15.2, -12.4), tepi='beton_halus')
    for i, x in enumerate((-13.0, -8.6, 5.4, 9.6, 13.6)):
        pohon(x, -13.8, 5.8, 1.6 if abs(x) < 13.5 else 1.4, ('daun_hijau', 'daun_tua')[i % 2], i, 1, gumpalan=1)
    pagar_kawat([(-15.5, 15.4), (15.5, 15.4)], 1.8, 5.0)


@aset('stasiun_kereta', 'Stasiun Kereta', X, 3, 1, 78_000_000_000, ('klasik', 'tropis'), ['kereta', 'stasiun'], el=26, az=30)
def stasiun_kereta():
    pelataran(3, 1, 'paving')
    # dua jalur rel di belakang dengan peron
    for y in (2.9, 6.0):
        rel(-23.7, 23.7, y)
    kotak(-22.6, 22.6, -0.2, 1.4, 0, 1.0, 'beton_halus', bawah=False); lantai((-22.6, 22.6, 1.1, 1.3), 'bunga_kuning', 1.03)
    # kereta: lokomotif berhidung miring dan tiga gerbong
    for i in range(3):
        gerbong(-22.0 + i * 11.2, -11.2 + i * 11.2, 2.9, 0.75, 'cat_putih', 'plastik_biru')
    L = [(11.6, 0.75), (21.4, 0.75), (21.4, 2.1), (19.4, 4.1), (11.6, 4.1)]
    jala([(x, y, z) for y in (1.45, 4.35) for x, z in L], [list(range(5)), list(range(5, 10))[::-1]] + [[i, 5 + i, 5 + (i + 1) % 5, (i + 1) % 5] for i in range(5)], 'plastik_biru', 30)
    q = Vector((21.38, 0, 2.2)), Vector((19.6, 0, 3.98)); o = Vector((0.04, 0, 0.04))
    bidang2([[(q[0].x + 0.04, 1.65, q[0].z), (q[0].x + 0.04, 4.15, q[0].z), (q[1].x + 0.04, 4.15, q[1].z + 0.02), (q[1].x + 0.04, 1.65, q[1].z + 0.02)]], GELAP)
    kotak(11.6, 21.45, 1.4, 4.4, 1.3, 1.6, 'bunga_kuning', bawah=False, atas=False)
    # atap peron: kuda-kuda baja lengkung
    lengkung(-22.8, 22.8, -0.9, 7.4, 5.6, 2.0, 'atap_spandek', 10, 'x', 0.2, 'cat_putih')
    for i in range(7):
        x = -21.6 + i * 7.2
        tiang(x, 7.4, 0, 5.7, 0.3, 'plastik_hijau')
        if i in (0, 3, 6):
            tiang(x, -0.1, 0, 5.8, 0.3, 'plastik_hijau')
    # gedung stasiun klasik: badan tengah berjendela lengkung, dua sayap berlimas
    for a, b in ((-20.6, -6.4), (6.4, 20.6)):
        S = (a, b, -4.8, -0.9)
        massa(S, 0, 5.2, 'cat_krem'); limas(S, 5.2, 33, 'genteng_tanah', 0.6)
        for i in range(5):
            jendela(S, 'd', 1.5 + i * 2.8, 1.1, 1.2, 2.5, 'cat_putih', kisi_n=2)
        bidang(S, 'd', 0, 14.2, 0, 0.8, 0.03, 'bata_merah')
    C = (-6.4, 6.4, -5.8, -0.6)
    massa(C, 0, 8.6, 'cat_putih')
    n = 8
    for x, w, h in ((-3.9, 1.05, 3.0), (0.0, 1.5, 3.4), (3.9, 1.05, 3.0)):
        a = [(w * math.cos(math.pi * k / n), h + w * math.sin(math.pi * k / n)) for k in range(n + 1)]
        for off, m, k in ((0.04, 'cat_terakota', 1.22), (0.08, GELAP, 1.0), (0.13, 'kaca_bening', 1.0)):
            bidang2([[(x + p * k, C[2] - off, z if z > h else z) for p, z in [(-w, 0.1), (w, 0.1)]] + [(x + p * k, C[2] - off, h + (z - h) * k) for p, z in a]], m)
        for dx in (-w / 3, w / 3):
            serpih(kotak(x + dx - 0.05, x + dx + 0.05, C[2] - 0.2, C[2] - 0.15, 0.1, h + w * 0.85, 'cat_putih'))
    pelat(C, 6.2, 0.35, 0.3, 'cat_terakota'); papan(C, 'd', 6.4, 6.55, 9.6, 1.05, 'STASIUN KOTA', 'cat_terakota', 'cat_putih', 0.5, 0.66)
    limas(C, 8.6, 38, 'genteng_tanah', 0.8, jurai=False)
    # menara jam
    T = (-1.5, 1.5, -5.0, -2.0)
    massa(T, 9.0, 15.0, 'cat_putih'); pelat(T, 14.6, 0.4, 0.3, 'cat_terakota'); limas(T, 15.0, 52, 'genteng_tanah', 0.5, jurai=False); silinder(0, -3.5, 17.2, 0.08, 1.9, 'kuningan', 5, 0.02)
    for s, p in (('d', lambda a, b: (a, -5.06, b)), ('a', lambda a, b: (1.56, -3.5 + a, b)), ('i', lambda a, b: (-1.56, -3.5 - a, b))):
        bidang2([[p(1.05 * math.cos(math.pi * i / 8), 13.2 + 1.05 * math.sin(math.pi * i / 8)) for i in range(16)]], 'kuningan')
        k = 1.03
        bidang2([[tuple(v * (1.0 if j == 2 else 1.012) for j, v in enumerate(p(0.88 * math.cos(math.pi * i / 8), 13.2 + 0.88 * math.sin(math.pi * i / 8)))) for i in range(16)]], 'cat_krem')
    serpih(kotak(-0.05, 0.05, -5.2, -5.14, 13.2, 13.9, GELAP)); serpih(kotak(0, 0.5, -5.2, -5.14, 13.15, 13.25, GELAP))
    # serambi dan halaman
    kanopi((-3.6, 3.6, -5.8, 0), 'd', 0, 7.2, 5.4, 1.5, 0.25, 'plastik_hijau', None)
    lantai((-23.2, -7.6, -7.4, -5.6), 'rumput')
    lantai((7.6, 23.2, -7.4, -5.6), 'rumput')
    for i, x in enumerate((-21.0, -15.8, -10.6, 10.6, 15.8, 21.0)):
        if i in (1, 4):
            palem(x, -6.5, 7.0, 1.15, i, daun=8)
        else:
            perdu(x, -6.5, 0.42, 'daun_hijau', i, 0.1)
    for x in (-3.0, 3.0):
        lampu_taman(x, -7.2)


# ==================================================================== bandara

@aset('bandara', 'Bandara', X, 6, 4, 2_800_000_000_000, ('minimalis', 'tropis'), ['pesawat', 'bandara', 'ikon'], el=36, az=28)
def bandara():
    pelataran(6, 4, 'rumput', 'beton_halus')
    # landasan pacu di belakang, landasan hubung, dan apron
    lantai((-47.4, 47.4, 19.4, 30.4), 'aspal'); lantai((-47.4, 47.4, 9.0, 13.4), 'aspal'); lantai((-46.0, 24.0, -6.0, 9.0), 'beton_ekspos')
    for x in (-40.0, 0.0, 36.0):
        lantai((x - 2.6, x + 2.6, 13.4, 19.4), 'aspal')
    for i in range(12):                                                      # garis tengah
        lantai((-37.0 + i * 6.4, -33.6 + i * 6.4, 24.7, 25.1), 'cat_putih', LT + 0.06)
    for sx in (-1, 1):
        for i in range(8):
            y = 20.4 + i * 1.22 + (0.4 if i > 3 else 0)
            serpih(lantai((min(sx * 45.8, sx * 41.8), max(sx * 45.8, sx * 41.8), y, y + 0.7), 'cat_putih', LT + 0.06))
        tulis('09' if sx < 0 else '27', 2.6, (0, 0, 0), 'cat_putih').matrix_world = rebah(sx * 38.6, 24.9, LT + 0.07, 90 * sx)
    for x0, x1 in ((-47.4, -2.6), (2.6, 47.4)):
        lantai((x0, x1, 11.1, 11.3), 'bunga_kuning', LT + 0.06)
    for i in range(16):
        for y in (19.1, 30.7):
            serpih(kotak(-46.5 + i * 6.2 - 0.15, -46.5 + i * 6.2 + 0.15, y - 0.15, y + 0.15, 0.08, 0.4, 'lampu_putih', bawah=False))
    # terminal: atap bergelombang tiga puncak seperti lereng gunung, muka kaca
    R = (-40.0, 20.0, -19.0, -9.0)
    massa(R, 0, 8.6, 'kain_biru', atas=False)
    for s in 'dabi':
        L = panjang(R, s)
        bidang(R, s, 0, L, 0.4, 8.4, 0.15, 'kaca_bening')
        for i in range(1, round(L / 3)):
            bidang(R, s, i * L / round(L / 3) - 0.13, i * L / round(L / 3) + 0.13, 0.4, 8.4, 0.25, 'cat_putih') if i % 2 else serpih(bidang(R, s, i * L / round(L / 3) - 0.1, i * L / round(L / 3) + 0.1, 0.4, 8.4, 0.25, 'cat_putih'))
    n = 36
    f = lambda t: 9.4 + 4.6 * abs(math.sin(math.pi * 3 * t)) ** 1.3 * (1.0 if 1 / 3 < t < 2 / 3 else 0.72)
    v = [(R[0] - 2.0 + 64.0 * i / n, y, f(i / n) + (1.6 if y < -15 else 0)) for y in (-23.0, -14.0, -7.4) for i in range(n + 1)]
    v = [(x, y, z if y != -14.0 else z + 0.9) for x, y, z in v]
    m = n + 1
    F = [[j * m + i, j * m + i + 1, j * m + m + i + 1, j * m + m + i] for j in (0, 1) for i in range(n)]
    jala(v, F, 'cat_putih', 60); jala([(x, y, z - 0.5) for x, y, z in v], [g[::-1] for g in F], 'kayu_oak', 60)
    bidang2([[(*v[i][:2], v[i][2] - 0.5), (*v[i + 1][:2], v[i + 1][2] - 0.5), v[i + 1], v[i]] for i in range(n)], 'kayu_oak')
    for i in range(1, 12, 2):                                                # tiang bercabang di serambi
        x = R[0] + i * 5.0
        z = f((x - R[0] + 2) / 64) + 1.0
        beam((x, -21.6, 0.1), (x - 1.2, -21.6, z), 0.4, 0.4, 'cat_putih', up=(0, 1, 0)); beam((x, -21.6, 0.1), (x + 1.2, -21.6, z), 0.4, 0.4, 'cat_putih', up=(0, 1, 0))
    papan((-20.0, 0.0, -23.3, -23.0), 'd', 10.0, 7.6, 17.0, 2.2, 'BANDARA NUSANTARA', 'cat_arang', 'cat_putih', 0.15, 0.55)
    # garbarata dan tiga pesawat
    for i, (x, ek) in enumerate(((-32.0, 'plastik_merah'), (-10.0, 'plastik_biru'), (12.0, 'plastik_hijau'))):
        kotak(x - 4.6, x - 2.2, -9.0, -1.6, 3.4, 6.0, 'cat_abu'); bidang((x - 4.6, x - 2.2, -9.0, -1.6), 'i', 0.4, 7.0, 4.2, 5.4, 0.04, GELAP); bidang((x - 4.6, x - 2.2, -9.0, -1.6), 'a', 0.4, 7.0, 4.2, 5.4, 0.04, GELAP)
        tiang(x - 3.4, -2.4, 0, 3.4, 0.8, 'cat_abu')
        pesawat(x + 0.6, 1.4, LT + 0.05, 'cat_putih', ek, 0.72, 180)
    pesawat(24.0, 24.9, LT + 0.06, 'cat_putih', 'bunga_kuning', 0.56, 90)
    # menara pengawas
    c = (30.0, -8.0)
    prof = [(3.4, 0), (1.6, 6.0), (1.35, 20.0), (3.3, 24.0)]
    k = 12
    v = [(c[0] + r * math.cos(2 * math.pi * i / k), c[1] + r * math.sin(2 * math.pi * i / k), z) for r, z in prof for i in range(k)]
    jala(v, [[a * k + i, a * k + (i + 1) % k, a * k + k + (i + 1) % k, a * k + k + i] for a in range(3) for i in range(k)], 'cat_putih', 50)
    prisma(poligon(k, 3.3, 0, c), 24.0, 27.2, 'kain_biru', poligon(k, 3.9, 0, c), atas=False, lepas=False); prisma(poligon(k, 3.4, 0, c), 24.0, 27.2, 'kaca_bening', poligon(k, 4.0, 0, c), atas=False, lepas=False)
    prisma(poligon(k, 4.3, 0, c), 27.2, 28.0, 'plastik_biru', bawah=True, lepas=False); silinder(*c, 28.0, 1.0, 1.6, 'cat_putih', 10); antena(c[0], c[1], 29.6, 6.0)
    # hanggar dan pemadam bandara
    H = (32.0, 46.4, -1.6, 7.6)
    massa(H, 0, 6.0, 'cat_abu', atas=False)
    q = lengkung(H[0] - 0.4, H[1] + 0.4, H[2] - 0.5, H[3] + 0.4, 5.9, 4.0, 'atap_spandek', 10, 'y')
    bidang2([[(x, H[2], z) for x, z in reversed(q)]], 'cat_putih'); bidang2([[(x, H[3], z) for x, z in q]], 'cat_putih')
    bidang(H, 'd', 1.4, 13.0, 0.1, 6.4, 0.08, GELAP); bidang(H, 'd', 1.4, 5.0, 0.1, 6.4, 0.14, 'aluminium'); bidang(H, 'd', 9.4, 13.0, 0.1, 6.4, 0.14, 'aluminium'); tulis('HANGGAR', 1.1, (39.2, -1.7, 7.9), 'plastik_biru')
    lantai((30.0, 47.0, -5.0, -1.8), 'beton_ekspos')
    # kendaraan darat: kereta bagasi, truk tangki
    for i in range(4):
        kotak(-22.6 + i * 1.9, -21.1 + i * 1.9, -3.0, -1.9, 0.4, 1.3, ('bunga_kuning', 'cat_abu', 'cat_abu', 'cat_abu')[i], bawah=False)
    truk(1.2, -4.6, 'cat_putih', 'bunga_kuning', 6.0); truk(20.0, 6.0, 'cat_putih', 'plastik_merah', 6.0)
    # jalan antar, parkir, taman gerbang
    lantai((-47.4, 47.4, -28.4, -23.8), 'aspal'); parkir(22.6, 46.6, -22.6, -13.6, 8, 'aspal')
    for i, mm in enumerate(('cat_putih', 'plastik_merah', 'cat_arang', 'plastik_biru')):
        mobil(24.2 + (0, 3, 9, 18)[i], -18.2, LT + 0.05, 180, mm)
    bus(-12.0, -26.0, 'plastik_biru', 'cat_putih', 10.0); mobil(6.0, -26.6, LT + 0.05, 90, 'bunga_kuning'); mobil(14.0, -25.4, LT + 0.05, 270, 'cat_putih')
    for i in range(14):
        serpih(lantai((-45 + i * 6.6, -42.2 + i * 6.6, -26.2, -26.0), 'cat_putih', LT + 0.06))
    for i, x in enumerate((-44.0, -30.0, -16.0, 16.0, 30.0, 44.0)):
        palem(x, -30.0, 9.0, 1.6, i, daun=8)
    for i in range(12):
        perdu(-41.0 + i * 7.4, -30.0, 0.8, ('daun_muda', 'bunga_merah', 'daun_tua')[i % 3], i, 0.1, None, 0)
    # radar berputar kecil dan kantong angin
    tiang(42.0, 15.8, 0, 5.4, 0.7, 'plastik_merah'); kotak(40.0, 44.0, 15.6, 16.0, 5.4, 6.8, 'cat_putih')
    silinder(-44.0, 16.2, 0, 0.12, 5.0, 'cat_putih', 5); silinder(-44.0, 16.2, 4.6, 0.02, 0.4, 'cat_putih', 4)
    v = [(-44.0 + a, 16.2 + r * math.cos(math.pi * i / 3), 4.9 + r * math.sin(math.pi * i / 3)) for a, r in ((0.1, 0.45), (2.6, 0.22)) for i in range(6)]
    jala(v, [[i, 6 + i, 6 + (i + 1) % 6, (i + 1) % 6][::-1] for i in range(6)], 'plastik_merah', 60)


def rebah(x, y, z, rz):
    """Matriks teks rebah di tanah."""
    from mathutils import Matrix
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z')


# ==================================================================== pelabuhan

@aset('pelabuhan', 'Pelabuhan', X, 4, 2, 950_000_000_000, ('industrial',), ['kapal', 'pelabuhan', 'logistik'], el=30, az=28)
def pelabuhan():
    pelataran(4, 2, 'beton_ekspos')
    # tepi laut di belakang: air, dinding dermaga, bantalan
    kotak(-31.8, 31.8, 4.0, 15.8, 0.0, 0.14, 'air', bawah=False)
    kotak(-31.8, 31.8, 3.2, 4.0, 0, 0.9, 'beton_halus', bawah=False)
    for i in range(14):
        serpih(kotak(-30.6 + i * 4.7 - 0.3, -30.6 + i * 4.7 + 0.3, 3.96, 4.3, 0.15, 0.8, 'karet_hitam')); serpih(silinder(-29.0 + i * 4.6, 3.6, 0.9, 0.2, 0.5, 'bunga_kuning', 8, 0.28))
    # kapal peti kemas
    H = [(-27.0, 5.2), (14.0, 5.2), (19.6, 7.0), (22.6, 9.6), (19.6, 12.2), (14.0, 14.0), (-27.0, 14.0)]
    G = [(x * 0.97, 9.6 + (y - 9.6) * 0.8) for x, y in H]
    prisma(G, 0.1, 1.2, 'plastik_merah', [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(G, H)], atas=False)
    prisma([((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(G, H)], 1.2, 4.6, 'cat_arang', H, atas=False)
    prisma(H, 4.55, 4.6, 'cat_hijau_sage')
    A = (-25.4, -20.4, 6.0, 13.2)
    massa(A, 4.6, 12.4, 'cat_putih'); kotak(-24.8, -20.8, 5.0, 14.2, 12.4, 14.4, 'cat_putih')
    bidang((-24.8, -20.8, 5.0, 14.2), 'a', 0.3, 8.9, 13.0, 14.0, 0.05, GELAP); bidang((-24.8, -20.8, 5.0, 14.2), 'd', 0.3, 3.7, 13.0, 14.0, 0.05, GELAP)
    for z in (5.8, 8.0, 10.2):
        for s in 'da':
            pita_kaca(A, s, 0.5, panjang(A, s) - 0.5, z, z + 1.0, 4)
    kotak(-24.6, -22.4, 8.6, 10.6, 14.4, 17.4, 'plastik_biru', bawah=False); kotak(-24.62, -22.38, 8.58, 10.62, 16.2, 16.8, 'bunga_kuning', bawah=False, atas=False); antena(-21.4, 9.6, 14.4, 4.0)
    warna = ('plastik_merah', 'plastik_biru', 'plastik_hijau', 'bunga_kuning', 'cat_putih', 'cat_terakota')
    rd = random.Random(44)

    def peti(x, y, z, nx, m, L=6.0):
        """Blok peti kemas nx buah berderet sepanjang X sebagai satu balok + celah gelap."""
        R = (x, x + nx * L, y, y + 2.3)
        kotak(*R, z, z + 2.4, m, bawah=False)
        for i in range(1, nx):
            for s, u in (('d', i * L), ('b', (nx - i) * L)):
                serpih(bidang(R, s, u - 0.07, u + 0.07, z, z + 2.4, 0.02, GELAP))
        for i in range(nx * 3):
            serpih(bidang(R, 'd', 0.8 + i * 2.0, 0.92 + i * 2.0, z + 0.2, z + 2.2, 0.02, 'cat_arang'))
    for j in range(3):
        for i in range(5):
            for k in range(2 + (rd.random() > 0.45)):
                peti(-18.8 + i * 6.2, 6.0 + j * 2.5, 4.6 + k * 2.45, 1, warna[(i * 2 + j + k * 3) % 6])
    # dua derek dermaga raksasa
    for x, m in ((-8.0, 'plastik_biru'), (10.0, 'plastik_merah')):
        for dx in (-2.6, 2.6):
            for y in (-1.6, 3.0):
                tiang(x + dx, y, 0.1, 17.0, 0.6, m)
            kotak(x + dx - 0.3, x + dx + 0.3, -1.6, 3.0, 8.0, 8.8, m)
            beam((x + dx, -1.4, 0.8), (x + dx, 2.8, 8.0), 0.3, 0.35, m)
        for y in (-1.6, 3.0):
            kotak(x - 2.6, x + 2.6, y - 0.3, y + 0.3, 16.2, 17.2, m)
        for dx in (-0.9, 0.9):
            kotak(x + dx - 0.25, x + dx + 0.25, -7.0, 14.6, 17.2, 18.0, m)
        kotak(x - 0.4, x + 0.4, 2.6, 3.2, 18.0, 24.0, m, bawah=False)
        for y in (13.6, -6.4):
            beam((x, 2.9, 23.8), (x, y, 18.0), 0.18, 0.18, 'baja_hitam')
        kotak(x - 1.5, x + 1.5, -6.6, -3.0, 18.0, 20.4, 'cat_putih', bawah=False); kotak(x - 0.8, x + 0.8, 8.4, 10.2, 16.0, 17.1, 'bunga_kuning')
        for dx in (-0.6, 0.6):
            beam((x + dx, 9.3, 16.0), (x + dx, 9.3, 14.4 if x < 0 else 13.0), 0.08, 0.08, 'baja_hitam')
    peti(-11.0, 8.2, 12.0, 1, 'plastik_hijau'); peti(7.0, 8.2, 10.6, 1, 'cat_terakota')
    # lapangan penumpukan: blok bertingkat
    for bx in (-30.6, -17.2):
        for j in range(2):
            for k in range(3 - j):
                peti(bx, -6.4 + j * 2.6, 0.1 + k * 2.45, 2, warna[(int(bx) + j * 2 + k) % 6])
    peti(14.4, -6.4, 0.1, 2, 'plastik_biru'); peti(14.4, -6.4, 2.55, 1, 'bunga_kuning'); peti(20.4, -3.8, 0.1, 1, 'plastik_merah')
    # terminal penumpang beratap layar dan mercusuar
    T = (15.4, 30.4, -13.4, -8.4)
    massa(T, 0, 5.0, 'cat_putih'); pita_kaca(T, 'd', 0.8, 14.2, 0.6, 4.0, 8); pita_kaca(T, 'a', 0.6, 4.4, 0.6, 4.0, 3)
    for i in range(3):                                                       # tiga layar segitiga
        a = 15.8 + i * 4.9
        v = [(a, -14.2, 5.4), (a + 4.6, -14.2, 5.4), (a + 2.6, -8.0, 9.6), (a + 0.4, -7.6, 5.4), (a + 4.4, -7.6, 5.4)]
        jala(v, [[0, 1, 2], [1, 4, 2], [3, 0, 2], [4, 3, 2]], ('cat_putih', 'cat_biru_langit', 'cat_putih')[i], 20)
    papan(T, 'd', 7.5, 4.15, 9.0, 1.1, 'PELABUHAN', 'plastik_biru', 'cat_putih', 0.3, 0.62)
    c = (28.4, 0.4)
    prisma(poligon(12, 2.0, 0, c), 0, 1.0, 'batu_kali')
    for i in range(5):
        r0, r1 = 1.45 - i * 0.14, 1.45 - (i + 1) * 0.14
        silinder(*c, 1.0 + i * 2.6, r0, 2.6, ('cat_putih', 'plastik_merah')[i % 2], 12, r1)
    prisma(poligon(12, 1.35, 0, c), 14.0, 14.3, 'baja_hitam', bawah=True, lepas=False); silinder(*c, 14.3, 0.65, 1.5, 'lampu_hangat', 8); silinder(*c, 15.8, 0.95, 1.0, 'plastik_merah', 10, 0.08)
    # gudang transit dan kendaraan
    W = (-30.8, -16.4, -14.6, -8.6)
    massa(W, 0, 5.6, 'cat_biru_langit'); pelana(W, 5.6, 16, 'atap_spandek', 'x', 0.4, 'cat_putih')
    for i in range(4):
        u = 2.2 + i * 3.4
        bidang(W, 'd', u - 1.2, u + 1.2, 0.1, 3.4, 0.06, 'aluminium' if i != 1 else GELAP)
        serpih(balok(W, 'd', u - 1.4, u + 1.4, 3.55, 3.7, 0, 0.9, 'plastik_merah', punggung=False))
    lantai((-15.6, 14.6, -14.4, -7.4), 'aspal'); truk(-9.0, -9.4, 'plastik_hijau', 'cat_putih', 8.4); truk(4.0, -12.0, 'plastik_merah', 'cat_putih', 8.4, -1)
    for i in range(8):
        serpih(lantai((-14.6 + i * 3.6, -12.8 + i * 3.6, -10.85, -10.7), 'cat_putih', LT + 0.05))
    for i, x in enumerate((-3.0, 0.4)):
        mobil(x + 8.6, -9.0, LT + 0.05, 90, 'cat_putih') if i else None
    # kapal pandu kecil
    B = [(24.6, 6.2), (28.6, 6.2), (30.6, 7.4), (28.6, 8.6), (24.6, 8.6)]
    prisma(B, 0.12, 1.3, 'plastik_hijau', besar(B, 0.3)); kotak(25.2, 27.4, 6.6, 8.2, 1.3, 3.0, 'cat_putih', bawah=False); bidang((25.2, 27.4, 6.6, 8.2), 'd', 0.2, 2.0, 2.0, 2.7, 0.03, GELAP); bidang((25.2, 27.4, 6.6, 8.2), 'a', 0.2, 1.4, 2.0, 2.7, 0.03, GELAP)
    pagar_kawat([(14.8, -15.4), (31.4, -15.4)], 1.6, 4.0); pagar_kawat([(-31.4, -15.4), (-15.8, -15.4)], 1.6, 4.0)
    for i, x in enumerate((17.0, 23.0, 29.0)):
        palem(x, -14.4 + 0.2, 6.6, 1.1, i, daun=7)
