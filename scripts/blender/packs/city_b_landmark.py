"""Kota bagian B: landmark orisinal. Depan = -Y."""
import math
import random

from mathutils import Vector

from city_b_kit import *  # noqa: F401,F403


def bilah(pts, dalam, m, y=0.0, fix=True):
    """Pelat tegak (bidang XZ) dari poligon, tebal `dalam` berpusat di y."""
    n = len(pts)
    vs = [(p[0], y + s * dalam / 2, p[1]) for s in (-1, 1) for p in pts]
    return M(vs, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, fix=fix, smooth=20)


@kota('gapura_kota', 'Gapura Kota', 'landmark', 1, 1, 3_500_000_000, ['klasik', 'tropis'], ['gerbang', 'era:kota_kecil', 'era:kota'], el=16, az=28)
def gapura_kota():
    """Candi bentar bergaya orisinal: dua belahan berundak dengan sayap perunggu; jalan setapak menembus sepanjang Y."""
    tapak(1, 1, 'batu_alam')
    B = Bidang()
    B.datar(-2.2, 2.2, -7.7, 7.7, 0.12, 'paving')
    B.jadi()
    for s in (-1, 1):
        def R(x0, x1):
            return sorted((s * x0, s * x1))
        z = 0
        # undakan: lebar luar mengecil, sisi dalam tegak lurus
        for i, (w, d, h, m) in enumerate(((5.0, 4.6, 1.3, 'batu_candi'), (4.3, 3.7, 3.6, 'bata_merah'), (3.4, 3.1, 3.2, 'bata_merah'), (2.3, 2.4, 4.0, 'bata_merah'))):
            rg(*R(2.3, 2.3 + w), -d / 2, d / 2, z, z + h, m)
            if i:
                rg(*R(2.3, 2.3 + w + 0.3), -d / 2 - 0.28, d / 2 + 0.28, z + h - 0.35, z + h, 'batu_candi', bot=True)
            z += h
        # sayap perunggu melengkung di sisi luar tiap undakan
        for x, z0, k in ((6.7, 4.9, 1.0), (5.8, 7.7, 0.8)):
            bilah([(s * (x + p[0] * k), z0 + p[1] * k) for p in ((-0.9, 0), (0.2, 0), (0.75, 0.7), (0.7, 1.9), (0.25, 1.1), (-0.3, 0.7))], 0.4, 'kuningan')
        # pucuk
        bilah([(s * p[0], 12.1 + p[1]) for p in ((2.3, 0), (3.5, 0), (3.2, 0.9), (2.6, 1.5), (2.3, 3.2))], 1.0, 'batu_candi')
        # panel motif kawung pada muka depan
        B = Bidang()
        for zc in (3.0, 6.4):
            xc = s * (4.4 if zc < 5 else 4.0)
            y = -(3.7 if zc < 5 else 3.1) / 2 - 0.06
            q = 1.15 if zc < 5 else 0.85
            B.q([(xc - q, y, zc - q), (xc + q, y, zc - q), (xc + q, y, zc + q), (xc - q, y, zc + q)], 'batu_candi')
            for a in (45, 135, 225, 315):
                c, n = math.cos(math.radians(a)), math.sin(math.radians(a))
                B.q([(xc + c * q * 0.62 + (e * c - f * n) * q * 0.55, y - 0.06, zc + n * q * 0.62 + (e * n + f * c) * q * 0.55) for e, f in ((-1, 0), (-0.3, -0.42), (0.5, -0.36), (1, 0), (0.5, 0.36), (-0.3, 0.42))], 'kuningan')
        B.jadi()
        rumput(*R(3.0, 7.4), -7.4, -3.2)
        rumput(*R(3.0, 7.4), 3.2, 7.4)
        bx(s * 3.2, -5.6, 0.1, 0.9, 0.9, 1.0, 'batu_candi', t=0.85)
        bola(s * 3.2, -5.6, 1.45, 0.42, 'lampu_hangat', 1)
        semak(s * 5.6, -5.4, 0.8, 'bunga_merah' if s > 0 else 'bunga_kuning', 3 + s)
    rumpun(-7.6, 7.6, -3, 3, 0.08, 90, 'batu_alam', 3, 0.8)
    # pita selamat datang di dasar
    tulis('KOTA', 0.48, -4.9, -2.4, 0.7, 'kuningan')
    tulis('GRIYA', 0.48, 4.9, -2.4, 0.7, 'kuningan')


@kota('tugu_perjuangan', 'Tugu Perjuangan', 'landmark', 2, 2, 28_000_000_000, ['klasik', 'minimalis'], ['monumen', 'era:kota_kecil', 'era:kota'], el=12, az=28)
def tugu_perjuangan():
    """Tiga bilah segitiga setinggi 45 m saling bersandar, dililit pita merah putih."""
    tapak(2, 2, 'paving')
    for sx in (-1, 1):
        for sy in (-1, 1):
            rumput(*sorted((sx * 4.4, sx * 15.4)), *sorted((sy * 4.4, sy * 15.4)), rapat=0.7)
            pohon(sx * 12.8, sy * 12.4, 5.4, 1.7, 'daun_tua' if sx * sy > 0 else 'daun_hijau', 3 + sx + 2 * sy, 1)
    n = 12
    for i, (r, h) in enumerate(((9.0, 0.6), (7.4, 1.2), (5.8, 1.8))):
        pelat(ngon(r, n, a0=15), 0 if i == 0 else h - 0.6, h, 'granit_abu', 'marmer_putih')
    # tiga bilah
    for i, (h, m) in enumerate(((44.8, 'marmer_putih'), (37.5, 'cat_putih'), (30.5, 'marmer_putih'))):
        a = 120 * i - 90
        d = (math.cos(math.radians(a)), math.sin(math.radians(a)))
        t = (-d[1], d[0])
        alas = [(d[0] * 4.4, d[1] * 4.4), (d[0] * 0.5 + t[0] * 2.0, d[1] * 0.5 + t[1] * 2.0), (d[0] * 0.5 - t[0] * 2.0, d[1] * 0.5 - t[1] * 2.0)]
        mid = [(d[0] * 1.9 + (p[0] - d[0] * 1.9) * 0.5, d[1] * 1.9 + (p[1] - d[1] * 1.9) * 0.5) for p in alas]
        pc = [(d[0] * 0.7 + (p[0] - d[0] * 1.9) * 0.04, d[1] * 0.7 + (p[1] - d[1] * 1.9) * 0.04) for p in alas]
        tumpuk([(alas, 1.8), (mid, 1.8 + (h - 1.8) * 0.45), (pc, h)], m, True, smooth=15)
    # pita merah putih mengulir naik
    for off, m in ((0.0, 'plastik_merah'), (1.15, 'cat_putih')):
        vs, fs, k = [], [], 40
        for i in range(k + 1):
            t = i / k
            a = 2 * math.pi * 1.6 * t - 1.2
            z = 6.0 + 27 * t + off
            r = 4.9 * (1 - t) ** 0.8 + 1.5
            vs += [(r * math.cos(a), r * math.sin(a), z), (r * math.cos(a), r * math.sin(a), z + 1.15)]
        for i in range(k):
            fs.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
        M(vs, fs, m, smooth=60)
        M(vs, [f[::-1] for f in fs], m, smooth=60)
    # relief perunggu dan tangga
    for i in range(3):
        a = 120 * i + 90
        x, y = 5.2 * math.cos(math.radians(a - 180)), 5.2 * math.sin(math.radians(a - 180))
        if i:
            bx(x, y, 1.8, 4.0, 0.4, 1.8, 'kuningan', rz=a - 90)
    tangga(0, -10.6, 5.0, 1.8, 9, 'granit_abu', 0.5)
    for s in (-1, 1):
        bx(s * 3.4, -9.8, 0, 0.9, 0.9, 1.6, 'granit_abu')
        putar([(0.2, 0), (0.6, 0.35), (0.6, 0.5)], s * 3.4, -9.8, 1.6, 'kuningan', 8, 40)
        bola(s * 3.4, -9.8, 2.4, 0.42, 'lampu_hangat', 1, (0.8, 0.8, 1.5))
        perdu(*sorted((s * 5, s * 15)), -15.2, -14.5, 0.6)


@kota('monumen_sayap', 'Monumen Sayap', 'landmark', 2, 2, 22_000_000_000, ['minimalis'], ['monumen', 'era:kota', 'era:metropolitan'], el=16, az=22)
def monumen_sayap():
    """Dua sayap dari bilah-bilah logam terbuka di atas kolam pantul."""
    tapak(2, 2, 'paving')
    rg(-13.5, 13.5, -8.5, 6.5, 0, 0.5, 'granit_abu')
    M([(-13.0, -8.0, 0.56), (13.0, -8.0, 0.56), (13.0, 6.0, 0.56), (-13.0, 6.0, 0.56)], [(0, 1, 2, 3)], 'air')
    pelat(ngon(4.2, 8, (0, 1.0), 22.5), 0, 2.2, 'granit_abu', 'marmer_putih')
    # bulu: 9 bilah tiap sisi, makin panjang ke luar lalu memendek
    n = 9
    for s in (-1, 1):
        for i in range(n):
            t = i / (n - 1)
            a = math.radians(82 - 66 * t)
            L = 13.5 + 10.5 * math.sin(math.pi * (0.25 + 0.6 * t)) - 5.5 * t
            x0, z0 = 0.7 + 1.5 * t, 2.2 + 3.6 * (1 - t) * 0.9
            d, k = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
            w = 1.25
            lim = min(L, (14.9 - x0) / max(0.2, d[0]))
            p = [(x0 - k[0] * 0.25, z0 - k[1] * 0.25), (x0 + d[0] * lim * 0.65 - k[0] * w * 0.6, z0 + d[1] * lim * 0.65 - k[1] * w * 0.6),
                 (x0 + d[0] * lim, z0 + d[1] * lim), (x0 + d[0] * lim * 0.6 + k[0] * w * 0.55, z0 + d[1] * lim * 0.6 + k[1] * w * 0.55), (x0 + k[0] * 0.3, z0 + k[1] * 0.3)]
            bilah([(s * q[0], q[1]) for q in p], 0.28, 'cat_putih' if i % 3 else 'kuningan', 1.0 + 0.5 * t - 0.16 * i)
    # inti: tetes emas
    putar([(0.6, 0), (1.5, 1.6), (1.7, 3.0), (1.1, 5.2), (0.35, 7.4), (0, 8.6)], 0, 1.0, 2.2, 'kuningan', 14, 60)
    # pancuran tepi kolam, jalan tengah, tanaman
    rg(-1.6, 1.6, -9.6, -2.6, 0, 0.75, 'marmer_putih')
    for s in (-1, 1):
        for x in (5.0, 10.0):
            putar([(0.08, 0), (0.14, 1.3), (0.8, 1.9), (1.0, 1.2)], s * x, -4.8, 0.5, 'cat_biru_langit', 7, 60)
        rumput(*sorted((s * 3.2, s * 15.4)), -15.4, -10.6)
        rumput(*sorted((s * 1.0, s * 15.4)), 8.4, 15.4)
        pohon(s * 13, 12, 6.4, 1.9, 'daun_tua', 4 + s, 1)
        pohon(s * 6.4, 12.4, 5.6, 1.7, 'daun_hijau', 8 + s, 1)
        cemara(s * 13.8, -13, 4.6, 0.9)
        cemara(s * 5.0, -13, 4.6, 0.9)
        bangku(s * 8.4, -9.6, 180)


@kota('candi_bata', 'Candi Bata', 'landmark', 2, 2, 12_000_000_000, ['klasik'], ['sejarah', 'era:kampung', 'era:kota_kecil'], el=20, az=30)
def candi_bata():
    """Candi bata langsing bertingkat dengan parit dan candi perwara; bentuk orisinal."""
    tapak(2, 2, 'rumput', 0.1)
    rumpun(-15, 15, -15, 15, 0.1, 110, s=1.2)
    B = Bidang()
    B.datar(-1.6, 1.6, -15.7, -6, 0.14, 'batu_candi')
    B.jadi()
    # batur berundak dengan penampil di empat sisi
    def tapih(r, p, z0, z1, m, t=1.0):
        """Denah palang: persegi r dengan tonjolan p di tiap sisi."""
        k = r * 0.5
        o = [(-r, -r), (-k, -r), (-k, -r - p), (k, -r - p), (k, -r), (r, -r), (r, -k), (r + p, -k), (r + p, k), (r, k), (r, r), (k, r), (k, r + p), (-k, r + p), (-k, r), (-r, r), (-r, k), (-r - p, k), (-r - p, -k), (-r, -k)]
        c = [(x, y + 2.0) for x, y in o]
        e = [(x * t, y * t + 2.0) for x, y in o]
        return tumpuk([(c, z0), (e, z1)], m, True, smooth=10)
    tapih(8.2, 0.8, 0.1, 1.3, 'batu_candi')
    tapih(6.8, 0.8, 1.3, 2.9, 'bata_merah')
    tapih(7.0, 0.8, 2.9, 3.3, 'batu_candi')
    # kaki, tubuh ramping, pelipit
    tapih(4.6, 0.7, 3.3, 5.0, 'bata_merah', 0.92)
    tapih(3.6, 0.6, 5.0, 10.4, 'bata_merah')
    tapih(3.8, 0.7, 7.4, 7.8, 'batu_candi')
    z, r = 10.4, 4.4
    for i in range(5):                          # atap lima tingkat mengecil
        tapih(r, 0.5 * r / 4.4, z, z + 0.45, 'batu_candi')
        tapih(r * 0.82, 0.45 * r / 4.4, z + 0.45, z + 1.75, 'bata_merah', 0.94)
        for sx in (-1, 1):                      # menara sudut kecil
            if i < 3:
                putar([(0.42, 0), (0.36, 0.5), (0.12, 1.1), (0, 1.5)], sx * r * 0.9, 2.0 - r * 0.9, z + 0.45, 'batu_candi', 5, 40)
        z += 1.75
        r *= 0.77
    putar([(1.1, 0), (0.8, 0.5), (0.95, 0.9), (0.4, 1.8), (0, 3.0)], 0, 2.0, z, 'batu_candi', 8, 40)
    # pintu dan relung
    for k, a in enumerate((0, 90, 180, 270)):
        def relung():
            R = (-1.4, 1.4, -4.2, 0)
            busur(R, 'd', [1.4], 1.3, 2.9, 5.4, 'plastik_hitam', 'batu_candi', 0.32, lancip=1.5, o=0.08)
        o = grup(relung)
        o.location, o.rotation_euler = (0, 2.0, 0), (0, 0, math.radians(a))
    tangga(0, -8.6, 2.6, 3.3, 9, 'batu_candi', 0.42)
    for s in (-1, 1):
        rg(*sorted((s * 1.3, s * 1.9)), -8.2, -4.9, 0.1, 2.0, 'bata_merah', top='batu_candi')
        # candi perwara
        x = s * 10.6
        for y in (-7.4,):
            bx(x, y, 0.1, 3.4, 3.4, 0.8, 'batu_candi')
            bx(x, y, 0.9, 2.3, 2.3, 2.3, 'bata_merah')
            bx(x, y, 3.2, 2.8, 2.8, 0.35, 'batu_candi', bot=True)
            bx(x, y, 3.55, 2.0, 2.0, 1.0, 'bata_merah', t=0.8)
            bx(x, y, 4.55, 1.3, 1.3, 1.5, 'batu_candi', t=0.2)
        pohon(s * 12.8, 11.6, 8, 2.1, 'daun_tua', 4 + s, 1)
        pohon(s * 13.2, -13.6, 5.6, 1.5, 'daun_hijau', 8 + s, 1)
        tembok([(s * 2.8, -15.2, s * 15.4, -15.2)], 0.9, 0.5, 'bata_merah', 'batu_candi')


@kota('museum_nusantara', 'Museum Nusantara', 'landmark', 2, 2, 46_000_000_000, ['tropis', 'klasik'], ['budaya', 'era:kota'], el=22, az=30)
def museum_nusantara():
    """Tiga atap perahu besar melayang di atas ruang kaca."""
    tapak(2, 2, 'paving')
    R = (-13.4, 13.4, -4.6, 13.4)
    rg(-14.4, 14.4, -7.0, 14.2, 0, 1.1, 'batu_alam', top='teraso')
    rg(*R, 1.1, 6.6, 'plastik_hitam')
    pita(R, 'dkbl', [1.3], 5.0, tepi=0.1, n={'d': 9, 'k': 5, 'b': 4, 'l': 4})
    tonjol(R, 'dk', lambda L: letak(L, 4, 0.4, 0.05), 0.5, 1.1, 6.6, 0.6, 'kayu_jati', False)

    def perahu(x, w, z, h, y0, y1, ujung):
        """Atap pelana berbubungan cekung: ujung depan dan belakang naik menjulang."""
        n, vs, fs, ix = 7, [], [], []
        for i in range(n + 1):
            t = i / n
            u = abs(2 * t - 1)
            y = y0 + (y1 - y0) * t
            e = z + 0.5 * u ** 2
            b_ = z + h + ujung * u ** 2.3
            ww = w * (1 - 0.35 * u ** 2)
            jorok = (-1 if t < 0.5 else 1) * 2.0 * u ** 3
            vs += [(x - ww, y, e), (x - ww * 0.45, y + jorok * 0.4, e + (b_ - e) * 0.42), (x, y + jorok, b_), (x + ww * 0.45, y + jorok * 0.4, e + (b_ - e) * 0.42), (x + ww, y, e), (x + ww * 0.9, y, e - 0.35), (x, y + jorok * 0.8, e + (b_ - e) * 0.72), (x - ww * 0.9, y, e - 0.35)]
        for i in range(n):
            for j in range(8):
                k = (j + 1) % 8
                fs.append((8 * i + j, 8 * i + 8 + j, 8 * i + 8 + k, 8 * i + k))
                ix.append(0 if j < 4 else 1)
        fs += [tuple(range(8)), tuple(range(8 * n, 8 * n + 8))]
        M(vs, fs, ['atap_sirap', 'kayu_jati'], ix + [1, 1], fix=True, smooth=35)
        # papan muka berukir di ujung depan
        F = Bidang()
        F.q([(x - w * 0.5, y0 - 0.1, z + 0.6), (x + w * 0.5, y0 - 0.1, z + 0.6), (x, y0 - 1.0, z + h * 0.92 + ujung * 0.6)], 'kuningan')
        F.jadi()
    perahu(0, 6.0, 7.4, 6.2, -7.6, 13.5, 4.2)
    perahu(-9.8, 4.4, 6.8, 4.2, -5.0, 13.6, 2.6)
    perahu(9.8, 4.4, 6.8, 4.2, -5.0, 13.6, 2.6)
    tiang([(-2.6, -6.4), (2.6, -6.4)], 1.1, 7.2, 0.34, 'kayu_jati', 8)
    pintu(R, 'd', 13.4, 4.4, 3.6, 1.1, 'kayu_mahoni', 'kuningan', o=0.25)
    tangga(0, -10.0, 9, 1.1, 6, 'batu_alam', 0.5)
    nama('MUSEUM NUSANTARA', 0.72, -9.0, -10.6, 0.3, 'batu_alam', 'teraso', w=9.4, h=1.2, d=0.5)
    for s in (-1, 1):
        rumput(*sorted((s * 5.4, s * 15.4)), -15.4, -11.4)
        pohon(s * 12.6, -13.4, 6, 1.8, 'daun_tua' if s > 0 else 'daun_hijau', 4 + s, 1)
    # arca batu dan bendera
    tumpuk([(ngon(0.9, 7, (7.4, -12.6)), 0.15), (ngon(0.7, 7, (7.4, -12.6)), 1.2), (ngon(0.85, 7, (7.4, -12.6)), 2.0), (ngon(0.5, 7, (7.4, -12.6)), 2.6), (ngon(0.55, 7, (7.4, -12.6)), 3.3), (ngon(0.15, 7, (7.4, -12.6)), 4.0)], 'batu_candi', True, smooth=60)
    for i, m in enumerate(('plastik_merah', 'bunga_kuning', 'plastik_hijau')):
        x = 3.4 + i * 1.2
        sil(x, -14.6, 0.05, 0.06, 5.0, 'bambu', 4)
        B = Bidang()
        p = [(x + 0.05, -14.6, 2.2), (x + 0.6, -14.7, 2.0), (x + 0.6, -14.7, 4.8), (x + 0.05, -14.6, 5.0)]
        B.q(p, m)
        B.q(p[::-1], m)
        B.jadi()


@kota('gedung_kesenian', 'Gedung Kesenian', 'landmark', 3, 2, 120_000_000_000, ['klasik', 'minimalis'], ['budaya', 'era:kota', 'era:metropolitan'], el=20, az=26)
def gedung_kesenian():
    """Muka gedung berupa gunungan raksasa berlapis; ruang pertunjukan di belakangnya beratap kipas."""
    tapak(3, 2, 'paving')
    rg(-22.5, 22.5, -5.4, 15.2, 0, 1.2, 'granit_abu', top='teraso')

    def gunungan(cx, z, w, h):
        """Garis luar gunungan (daun meruncing) dari dasar, berlawanan jarum jam dari depan."""
        kanan = [(0.42, 0.0), (0.5, 0.10), (0.42, 0.2), (0.47, 0.34), (0.40, 0.52), (0.27, 0.7), (0.13, 0.86), (0.05, 0.95)]
        return [(cx + w * a, z + h * b_) for a, b_ in kanan] + [(cx, z + h)] + [(cx - w * a, z + h * b_) for a, b_ in kanan[::-1]]
    bilah(gunungan(0, 1.2, 25, 24.5), 1.0, 'kuningan', -3.6)
    B = Bidang()
    for k, o, m in ((0.86, 0.06, 'kayu_mahoni'), (0.70, 0.12, 'plastik_merah'), (0.5, 0.18, 'kuningan')):
        B.q([(p[0], -4.1 - o, p[1]) for p in gunungan(0, 1.2 + (1 - k) * 6.5, 25 * k, 24.5 * k)], m)
    # pohon hayat pada bidang tengah
    B.q([(-0.45, -4.36, 4.4), (0.45, -4.36, 4.4), (0.2, -4.36, 14.0), (-0.2, -4.36, 14.0)], 'kayu_mahoni')
    for i in range(4):
        zc, L = 7.4 + i * 1.7, 3.4 - 0.62 * i
        for s in (-1, 1):
            p = [(0, -4.38, zc), (s * L * 0.7, -4.38, zc + 0.7), (s * L, -4.38, zc + 1.9), (s * L * 0.55, -4.38, zc + 1.3)]
            B.q(p if s > 0 else p[::-1], 'kayu_mahoni')
    B.jadi()
    busur((-12, 12, -4.3, 0), 'd', [12.0], 6.4, 5.6, 1.25, 'plastik_hitam', 'kuningan', 0.45, seg=8, o=0.3, kaca='kaca_bening')
    # dua gunungan samping lebih kecil, mundur
    for s in (-1, 1):
        bilah(gunungan(s * 15.2, 1.2, 12.5, 13.0), 0.8, 'kayu_mahoni', -2.0)
        B = Bidang()
        B.q([(p[0], -2.46, p[1]) for p in gunungan(s * 15.2, 2.2, 10.0, 10.4)], 'kuningan')
        B.q([(p[0], -2.52, p[1]) for p in gunungan(s * 15.2, 3.0, 7.6, 7.9)], 'plastik_merah')
        B.jadi()
        R = (*sorted((s * 9.4, s * 21.5)), -1.6, 13.0)
        blok(*R, 1.2, 7.6, 'cat_krem', 0.6)
        pita(R, 'k' if s > 0 else 'l', [2.4], 3.4, tepi=1.0, n=4)
    # ruang pertunjukan dan rumah panggung beratap kipas berlipat
    H = (-9.4, 9.4, -3.1, 14.4)
    rg(*H, 1.2, 12.0, 'cat_krem')
    n = 8
    vs, fs = [], []
    for i in range(n + 1):
        t = -1 + 2 * i / n
        z = 15.6 - 3.2 * t * t + (0.8 if i % 2 else 0)
        vs += [(t * 10.0, -3.0, z - 1.0), (t * 11.2, 15.0, z)]
    for i in range(n):
        fs.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    e = len(vs)
    vs += [(-10.0, -3.0, 11.0), (10.0, -3.0, 11.0), (11.2, 15.0, 11.0), (-11.2, 15.0, 11.0)]
    fs += [(e, e + 1) + tuple(2 * i for i in range(n, -1, -1)), (e + 2, e + 3) + tuple(2 * i + 1 for i in range(n + 1)), (e + 1, e + 2, 2 * n + 1, 2 * n), (e + 3, e, 0, 1), (e + 3, e + 2, e + 1, e)]
    M(vs, fs, ['atap_sirap', 'cat_krem'], [0] * n + [1] * 5, fix=True, smooth=10)
    jendela(H, 'b', [4.0], 4, 2.4, 3.6, tepi=1.6)
    tangga(0, -8.9, 15, 1.2, 7, 'granit_abu', 0.5)
    nama('GEDUNG KESENIAN', 0.98, 0, -10.4, 0.1, 'granit_abu', 'kuningan', w=12, h=1.5, d=0.6)
    for s in (-1, 1):
        rumput(*sorted((s * 8.4, s * 23.4)), -15.4, -7.6)
        pohon(s * 20, -11.4, 7, 2.2, 'daun_tua', 4 + s, 1)
        palem(s * 12.4, -11.6, 8, 2.3, 6 + s)
        perdu(*sorted((s * 9, s * 23)), -15.0, -14.3, 0.6)
        air = (s * 5.6, -13.0)
        lampu_taman(*air, 4.4)


@kota('menara_pandang', 'Menara Pandang', 'landmark', 2, 2, 380_000_000_000, ['minimalis'], ['wisata', 'era:metropolitan'], el=8, az=30)
def menara_pandang():
    """Menara 135 m: kulit rangka terpuntir dengan ruang pandang berbentuk caping."""
    tapak(2, 2, 'paving')
    for sx in (-1, 1):
        for sy in (-1, 1):
            rumput(*sorted((sx * 5, sx * 15.4)), *sorted((sy * 5, sy * 15.4)), rapat=0.8)
            pohon(sx * 12.6, sy * 12.6, 7.5, 2.2, 'daun_tua' if sx > 0 else 'daun_hijau', 4 + sx + 2 * sy, 1)
    # paviliun dasar
    putar([(12.0, 0), (12.0, 0.8), (10.2, 0.8)], 0, 0, 0.05, 'granit_abu', 20, 20)
    sil(0, 0, 0.8, 8.6, 5.2, 'plastik_hitam', 16)
    sil(0, 0, 1.0, 8.75, 4.8, 'kaca_bening', 16)
    putar([(0, -0.02), (11.6, -0.02), (11.6, 0.8), (6.0, 3.0), (3.6, 5.6)], 0, 0, 6.0, ['cat_putih', 'atap_sirap'], 16, 20, [0, 0, 1, 1])
    # batang beton dan kulit terpuntir
    sil(0, 0, 6, 2.5, 97, 'cat_putih', 12, 1.9)
    n, lv = 8, 6
    R = lambda t: 5.6 - 3.0 * math.sin(math.pi * min(1, t * 1.12)) * 0.75 + (1.6 * max(0, t - 0.82) / 0.18)
    for i in range(n):
        for s in (-1, 1):
            pts = []
            for k in range(lv + 1):
                t = k / lv
                a = 2 * math.pi * i / n + s * 1.15 * t * math.pi * 0.6
                pts.append((R(t) * math.cos(a), R(t) * math.sin(a), 7.5 + 93 * t))
            if s > 0 or i % 2 == 0:
                g.tube(pts, 0.55 if s > 0 else 0.42, 'baja_putih' if s > 0 else 'plastik_merah', seg=3)
    for t in (0.25, 0.5, 0.75):
        r = R(t) + 0.15
        z = 7.5 + 93 * t
        tumpuk([(ngon(r, 12), z - 0.4), (ngon(r, 12), z + 0.4)], 'baja_putih', False, smooth=60)
    # ruang pandang dua lantai beratap caping
    putar([(2.4, 0), (6.6, 3.4), (7.2, 4.0)], 0, 0, 98.5, 'cat_putih', 20, 40)
    sil(0, 0, 102.5, 7.0, 3.4, 'kaca_bening', 20, 7.3)
    sil(0, 0, 105.9, 7.7, 0.9, 'plastik_merah', 20, 7.7)
    sil(0, 0, 106.8, 6.4, 3.2, 'kaca_bening', 20, 6.4)
    putar([(0, -0.02), (8.6, -0.02), (8.6, 0.6), (4.4, 3.2), (1.4, 6.4), (0.9, 7.4)], 0, 0, 110.0, ['cat_putih', 'kuningan'], 20, 40, [0, 0, 1, 1, 1])
    sil(0, 0, 117.2, 0.8, 9.0, 'baja_putih', 8, 0.45)
    sil(0, 0, 126.2, 0.36, 8.6, 'plastik_merah', 6, 0.08)
    # antrean dan loket
    rg(-1.8, 1.8, -13.6, -9.0, 3.4, 3.8, 'cat_putih', bot=True)
    tiang([(-1.5, -13.2), (1.5, -13.2)], 0.05, 3.4, 0.14, 'kuningan', 4)
    nama('MENARA PANDANG', 0.9, 0, -14.9, 0.4, 'granit_abu', 'cat_putih', w=10.4, h=1.4, d=0.5)


@kota('patung_nelayan', 'Patung Nelayan', 'landmark', 1, 1, 4_200_000_000, ['tropis', 'klasik'], ['monumen', 'era:kampung', 'era:kota_kecil'], el=12, az=24)
def patung_nelayan():
    """Nelayan bercaping menebar jala di haluan perahu, di atas ombak batu."""
    tapak(1, 1, 'paving')
    K = 'kuningan'
    putar([(7.2, 0), (7.2, 0.5), (6.8, 0.5), (6.8, 0.35)], 0, 0, 0.05, 'granit_abu', 18, 20)
    M([(p[0], p[1], 0.42) for p in ngon(6.82, 18)], [tuple(range(18))], 'air')
    # ombak: tiga lidah melengkung
    for i, (r, h, a0) in enumerate(((4.6, 2.2, 20), (3.8, 3.0, 140), (4.3, 2.5, 260))):
        n, vs, fs = 4, [], []
        for k in range(n + 1):
            t = k / n
            a = math.radians(a0 + 105 * t)
            q = math.sin(math.pi * t) ** 0.8
            ca, sa = math.cos(a), math.sin(a)
            vs += [(r * 1.12 * ca, r * 1.12 * sa, 0.3), (r * ca, r * sa, 0.4 + h * 0.6 * q), (r * 1.12 * ca, r * 1.12 * sa, 0.45 + h * q), (r * 0.86 * ca, r * 0.86 * sa, 0.4 + h * 0.65 * q), (r * 0.6 * ca, r * 0.6 * sa, 0.3)]
        for k in range(n):
            for j in range(5):
                e = (j + 1) % 5
                fs.append((5 * k + j, 5 * k + 5 + j, 5 * k + 5 + e, 5 * k + e))
        M(vs, fs + [tuple(range(5)), tuple(range(5 * n, 5 * n + 5))], 'marmer_putih', fix=True, smooth=60)
    # haluan perahu
    A = [(0, -5.6), (1.25, -2.6), (1.5, 0.6), (1.1, 3.4), (-1.1, 3.4), (-1.5, 0.6), (-1.25, -2.6)]
    tumpuk([([(p[0] * 0.45, p[1] * 0.75) for p in A], 1.0), (A, [4.0, 2.9, 2.6, 2.7, 2.7, 2.6, 2.9])], K, False, True, smooth=30)
    M([(p[0] * 0.92, p[1] * 0.92, 2.5) for p in A], [tuple(range(7))], 'kayu_mahoni')
    batang((0, -5.1, 3.4), (0, -5.9, 5.0), 0.34, K)

    def limbs(*ruas):
        for pts, rad in ruas:
            g.tube(pts, 0.3, K, seg=6, radii=rad)
    # tubuh: kuda-kuda, badan condong, lengan melempar ke kiri depan
    limbs(([(0.35, 0.9, 7.0), (0.95, -0.5, 5.2), (0.75, -0.9, 2.7)], [0.58, 0.42, 0.26]), ([(-0.35, 1.1, 7.0), (-0.75, 2.2, 4.9), (-0.7, 2.4, 2.7)], [0.58, 0.42, 0.26]),
          ([(0, 1.0, 6.7), (0, 0.7, 8.2), (0, 0.25, 9.6), (0, 0.15, 10.0)], [0.75, 0.68, 0.95, 0.35]),
          ([(-0.85, 0.25, 9.6), (-1.9, -0.8, 9.2), (-2.6, -2.2, 9.9)], [0.36, 0.3, 0.2]), ([(0.85, 0.25, 9.6), (0.9, -1.3, 8.9), (-0.5, -2.4, 9.2)], [0.36, 0.3, 0.2]))
    putar([(0.95, 0), (0.95, 1.1), (0.7, 1.5)], 0, 0.95, 6.2, K, 9, 40)
    bola(0, 0.05, 10.75, 0.6, K, 2, (0.9, 1, 1.1))
    putar([(0, -0.05), (1.75, -0.02), (1.75, 0.08), (0.8, 0.7), (0, 1.2)], 0, 0.05, 11.05, K, 14, 40)
    # jala terbang mengembang: kerucut berumbai, dua sisi
    c = Vector((-3.6, -4.4, 8.4))
    n = 14
    vs = [Vector((-1.9, -2.3, 9.7))]
    for k, (r, z) in enumerate(((1.6, 0.6), (2.9, -0.9))):
        for i in range(n):
            a = 2 * math.pi * i / n
            vs.append(c + Vector((r * math.cos(a), r * math.sin(a) * 0.95, z - 0.35 * math.cos(a) + (0.3 if i % 2 and k else 0))))
    fs = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)]
    M(vs, fs, 'aluminium', smooth=60)
    M(vs, [f[::-1] for f in fs], 'aluminium', smooth=60)
    nama('NELAYAN NUSANTARA', 0.46, 0, -7.7, 0.1, 'granit_abu', 'marmer_putih', w=6.6, h=0.75, d=0.4)
    for s in (-1, 1):
        if s > 0:
            rumput(5.4, 7.5, 5.2, 7.5)
            pohon(6.5, 6.5, 3.8, 0.8, 'daun_hijau', 5, 1)
    rumpun(-7.4, 7.4, 6.4, 7.6, 0.08, 30, 'paving', 2, 0.7)


@kota('observatorium', 'Observatorium', 'landmark', 2, 2, 58_000_000_000, ['minimalis', 'klasik'], ['ilmu', 'era:kota', 'era:metropolitan'], el=22, az=30)
def observatorium():
    tapak(2, 2, 'rumput', 0.1)
    rumpun(-15, 15, -15, -8, 0.1, 80, s=1.3)
    # bukit berundak
    for i, (r, z0, z1) in enumerate(((14.6, 0.05, 1.5), (12.0, 1.5, 3.0))):
        tumpuk([(ngon(r, 20, (0, 1.0)), z0), (ngon(r - 0.8, 20, (0, 1.0)), z1)], ['batu_kali', 'rumput'], True, idx=[0, 1], smooth=20)
    c = (0, 2.4)
    # tubuh silinder berjendela lengkung dan sayap
    sil(*c, 3.0, 7.4, 7.0, 'cat_putih', 20, tutup=True)
    tumpuk([(ngon(7.7, 20, c), 9.6), (ngon(7.7, 20, c), 10.3)], 'kuningan', True, smooth=60)
    B = Bidang()
    for i in range(10):
        a = math.radians(-162 + 36 * i)
        d, t = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        r = 7.36
        for w, h, o, m in ((0.95, 3.6, 0.06, 'batu_alam'), (0.7, 3.2, 0.12, 'kaca_bening')):
            if i == 2:
                continue
            q = [(-w, 0), (w, 0), (w, h * 0.75), (w * 0.6, h * 0.93), (0, h), (-w * 0.6, h * 0.93), (-w, h * 0.75)]
            B.q([(c[0] + d[0] * (r + o) + t[0] * u, c[1] + d[1] * (r + o) + t[1] * u, 4.6 + v) for u, v in q], m)
    B.jadi()
    for s in (-1, 1):
        x0, x1 = sorted((s * 6.6, s * 11.6))
        rg(x0, x1, -0.4, 5.2, 2.8, 7.0, 'cat_krem', top='beton_halus')
        lis(x0, x1, -0.4, 5.2, 6.8, 0.4, 0.25, 'kuningan')
        jendela((x0, x1, -0.4, 5.2), 'dk' if s > 0 else 'dl', [4.0], 2, 1.2, 1.8, tepi=0.7)
        sil(s * 10.4, 2.4, 7.0, 2.0, 0.8, 'cat_putih', 12)
        kubah(s * 10.4, 2.4, 7.8, 2.05, 'aluminium', 12, 1.0, 0, False, 0.0)
    # kubah utama dengan celah teropong
    R, zc, n, m = 7.0, 10.3, 20, 7
    vs, fs, ix = [], [], []
    for k in range(m + 1):
        e = math.radians(90 * k / m)
        for i in range(n):
            a = 2 * math.pi * i / n
            vs.append((c[0] + R * math.cos(e) * math.cos(a), c[1] + R * math.cos(e) * math.sin(a), zc + R * math.sin(e)))
    celah = {n * 3 // 4 - 1, n * 3 // 4}            # menghadap depan
    for k in range(m):
        for i in range(n):
            if i in celah and 1 <= k:
                continue
            f = (k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i)
            fs.append(f if k < m - 1 else f[:3])
    M(vs, fs, 'aluminium', smooth=60)
    vs2 = [(c[0] + (v[0] - c[0]) * 0.965, c[1] + (v[1] - c[1]) * 0.965, zc + (v[2] - zc) * 0.965) for v in vs]
    M(vs2, [f[::-1] for f in fs], 'cat_arang', smooth=60)
    M([(*p, zc + 0.4) for p in ngon(R * 0.97, 16, c)], [tuple(range(16))], 'baja_hitam')
    for s in (-1, 1):                               # bibir celah
        x = s * R * math.sin(math.pi / n) * 1.9
        g.tube([(x * math.cos(e) ** 0.3, c[1] - (R + 0.1) * math.cos(e) * 0.965, zc + (R + 0.1) * math.sin(e)) for e in [math.radians(14 + 11 * q) for q in range(7)]], 0.24, 'baja_putih', seg=4)
    # teropong
    batang((0, c[1] + 0.8, zc + 1.6), (0, c[1] - 6.6, zc + 6.6), 1.5, 'cat_putih')
    batang((0, c[1] - 6.2, zc + 6.33), (0, c[1] - 7.3, zc + 7.07), 1.9, 'plastik_biru')
    # tangga, pintu, taman tata surya
    tangga(0, -13.2, 4.4, 3.0, 12, 'batu_alam', 0.62)
    rg(-2.2, 2.2, -6.6, -4.4, 3.0, 7.4, 'cat_putih')
    pelana(-2.8, 2.8, -7.2, -4.0, 7.4, 28, 'aluminium', 'y', isi='cat_putih', od=0.4)
    pintu((-2.2, 2.2, -6.6, -4.4), 'd', 2.2, 1.9, 3.0, 3.05, 'kayu_mahoni', 'kuningan')
    for i, (x, y, r, w) in enumerate(((-12.4, -11.6, 1.2, 'kuningan'), (-9.2, -13.6, 0.55, 'cat_terakota'), (-13.8, -14.0, 0.7, 'plastik_biru'), (10.6, -12.6, 1.0, 'cat_kuning'))):
        bx(x, y, 0.05, 0.6, 0.6, 0.8, 'batu_alam')
        bola(x, y, 0.8 + r, r, w, 2)
        if i == 3:
            putar([(1.25, -0.06), (2.1, 0.0), (1.25, 0.06)], x, y, 0.8 + r, 'aluminium', 14, 60)
    pohon(13.2, 12.8, 6, 1.7, 'daun_tua', 4, 1)
    pohon(-13.2, 12.8, 6, 1.7, 'daun_hijau', 5, 1)
    cemara(13.6, -8.4, 5, 1.0)


@kota('menara_griya', 'Menara Griya', 'landmark', 3, 3, 4_800_000_000_000, ['minimalis', 'tropis'], ['pencakar_langit', 'era:metropolitan'], el=6, az=28)
def menara_griya():
    """Supertall 250 m: badan segi delapan berundak seperti ruas bambu, mahkota empat kelopak kawung."""
    tapak(3, 3, 'paving')
    for sx in (-1, 1):
        for sy in (-1, 1):
            rumput(*sorted((sx * 15.5, sx * 23.4)), *sorted((sy * 15.5, sy * 23.4)), rapat=0.8)
            pohon(sx * 19.4, sy * 19.4, 11, 2.9, 'daun_tua' if sx * sy > 0 else 'daun_hijau', 4 + sx + 2 * sy, 1)
    # podium pendapa: dinding kaca, atap joglo besar terpancung
    P = (-15.5, 15.5, -15.5, 15.5)
    rg(-17.5, 17.5, -17.5, 17.5, 0, 0.9, 'granit_abu', top='teraso')
    rg(*P, 0.9, 13.4, 'plastik_hitam')
    pita(P, 'dkbl', [1.2, 7.2], 5.4, tepi=0.5, n={'d': 5, 'k': 5, 'b': 2, 'l': 2})
    tiang([(x, y) for x in (-17, 17) for y in (-17, 17)] + [(-5.8, -17), (5.8, -17)], 0.9, 13.2, 0.75, 'kayu_jati', 4)
    atap([(-20.5, 20.5, -20.5, 20.5, 14.8), (-13.4, 13.4, -13.4, 13.4, 18.6), (-11.6, 11.6, -11.6, 11.6, 22.6)], 'atap_sirap', 'cat_putih', 'kayu_oak', 1.0, True, 0.4)

    def segi8(r, k=0.42):
        """Persegi bersudut potong; k = bagian potongan."""
        a, b_ = r, r * (1 - k)
        return [(-b_, -a), (b_, -a), (a, -b_), (a, b_), (b_, a), (-b_, a), (-a, b_), (-a, -b_)]
    # lima ruas menara: tiap ruas menyempit di pinggang lalu mekar di buku
    z = 22.4
    ruas = ((11.4, 46), (10.4, 43), (9.3, 40), (8.1, 35), (6.8, 26))
    for i, (r, h) in enumerate(ruas):
        A, C, D = segi8(r), segi8(r * 0.93), segi8(r * 0.99)
        inti = segi8(r * 0.9)           # lebih ramping dari pinggang ruas, supaya tidak menembus kaca saat LOD menyederhanakannya
        tumpuk([(inti, z), (inti, z + h)], 'plastik_hitam', False, smooth=15)
        # kaca per bidang: tujuh sabuk tiap ruas, digambar sebagai pita bersusun
        B = Bidang()
        nb = 4
        for b_ in range(nb):
            t0, t1 = b_ / nb + 0.012, (b_ + 1) / nb - 0.012
            for j in range(0, 8, 2):            # empat muka utama; sudut potong menjadi rusuk emas
                def titik(p0, p1, t, u):
                    f = lambda q, s_: q[0] + (q[1] - q[0]) * s_
                    if t < 0.5:
                        a0, a1, s_ = A[j], C[j], t * 2
                        c0, c1 = A[(j + 1) % 8], C[(j + 1) % 8]
                    else:
                        a0, a1, s_ = C[j], D[j], t * 2 - 1
                        c0, c1 = C[(j + 1) % 8], D[(j + 1) % 8]
                    x = (f((a0[0], a1[0]), s_), f((a0[1], a1[1]), s_))
                    y = (f((c0[0], c1[0]), s_), f((c0[1], c1[1]), s_))
                    q = (x[0] + (y[0] - x[0]) * u, x[1] + (y[1] - x[1]) * u)
                    return (q[0] * 1.035, q[1] * 1.035, z + h * t)
                B.q([titik(0, 0, t0, 0.04), titik(0, 0, t0, 0.96), titik(0, 0, t1, 0.96), titik(0, 0, t1, 0.04)], 'kaca_bening')
        B.jadi()
        # sudut potong berlapis emas dengan alur kaca sempit di tengah
        B = Bidang()
        for j in range(1, 8, 2):
            for P0, P1, z0, z1 in ((A, C, z, z + h * 0.5), (C, D, z + h * 0.5, z + h)):
                a, b_, c_, d = P0[j], P0[(j + 1) % 8], P1[(j + 1) % 8], P1[j]
                L = lambda p, q, u, k: ((p[0] + (q[0] - p[0]) * u) * k, (p[1] + (q[1] - p[1]) * u) * k)
                B.q([(*L(a, b_, 0, 1.04), z0), (*L(a, b_, 1, 1.04), z0), (*L(d, c_, 1, 1.04), z1), (*L(d, c_, 0, 1.04), z1)], 'kuningan')
                if i < 3:
                    B.q([(*L(a, b_, 0.36, 1.075), z0), (*L(a, b_, 0.64, 1.075), z0), (*L(d, c_, 0.64, 1.075), z1), (*L(d, c_, 0.36, 1.075), z1)], 'kaca_bening')
        B.jadi()
        # buku: teras hijau melingkar
        tumpuk([(segi8(r * 0.99), z + h - 0.6), (segi8(r * 1.1), z + h + 0.8), (segi8(r * 1.1), z + h + 2.2)], ['cat_putih', 'daun_hijau'], True, idx=[0, 0, 1], smooth=15)
        z += h + 1.6
    # mahkota kawung: empat kelopak elips tegak mengelilingi inti menyala
    sil(0, 0, z, 3.4, 12, 'lampu_hangat', 8, 1.6)
    for i in range(4):
        a = 90 * i + 45
        def kelopak():
            n, vs, fs = 8, [], []
            for k in range(n + 1):
                t = k / n
                w = 4.6 * math.sin(math.pi * (0.16 + 0.84 * t)) ** 0.8 if k < n else 0.05
                y = -5.0 - 1.9 * math.sin(math.pi * t * 0.9) + 3.2 * t ** 2
                h = 27.0 * t
                vs += [(-w, y + 1.4 * (w / 4.6), h), (0, y - 0.3, h), (w, y + 1.4 * (w / 4.6), h), (0, y + 0.5, h)]
            for k in range(n):
                for j in range(4):
                    e = (j + 1) % 4
                    fs.append((4 * k + j, 4 * k + e, 4 * k + 4 + e, 4 * k + 4 + j))
            M(vs, fs + [(0, 1, 2, 3), (4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3)], 'kuningan', fix=True, smooth=50)
        grup(kelopak, loc=(0, 0, z - 1.0), rz=a)
    sil(0, 0, z + 11, 0.9, 250 - z - 11, 'cat_putih', 6, 0.12)
    # kanopi dan nama
    rg(-6.5, 6.5, -22.6, -17.0, 6.4, 7.4, 'cat_putih', bot=True)
    tiang([(-5.8, -21.8), (5.8, -21.8)], 0.05, 6.4, 0.5, 'kuningan', 4)
    tulis('MENARA GRIYA', 1.55, 0, -22.7, 6.9, 'baja_hitam')
