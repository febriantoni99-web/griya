"""Kota bagian B: tani. Industri dan utilitas ada di modul city_c_*.py. Depan = -Y."""
import math
import random

from city_b_kit import *  # noqa: F401,F403


# ==================================================================== tani

def gubuk(x, y, w=2.4, d=2.0, h=2.0, lantai=0.7, atap_m='atap_sirap'):
    """Saung bertiang di pinggir lahan."""
    tiang([(x + i * w / 2, y + j * d / 2) for i in (-1, 1) for j in (-1, 1)], 0, lantai + h, 0.08, 'bambu', 4)
    rg(x - w / 2 - 0.1, x + w / 2 + 0.1, y - d / 2 - 0.1, y + d / 2 + 0.1, lantai - 0.1, lantai, 'bambu', bot=True)
    pelana(x - w / 2 - 0.5, x + w / 2 + 0.5, y - d / 2 - 0.6, y + d / 2 + 0.6, lantai + h, 36, atap_m, lis_m='bambu', t=0.12)


@kota('sawah', 'Sawah', 'tani', 1, 1, 180_000_000, ['kampung'], ['era:kampung'], el=32)
def sawah():
    a = 7.75
    rg(-a, a, -a, a, 0, 0.12, 'tanah')
    rumpun(-7.6, 7.6, -7.6, 7.6, 0.12, 40, 'tanah', 9)

    # empat petak bertingkat dipisah pematang
    petak = [(-7.2, 0.9, -7.2, -1.2, 0.2, 'muda'), (1.7, 7.2, -7.2, 0.6, 0.2, 'kuning'), (-7.2, -1.6, -0.4, 7.2, 0.42, 'hijau'), (-0.8, 7.2, 1.4, 7.2, 0.42, 'semai')]
    for x0, x1, y0, y1, z, jenis in petak:
        blok(x0 - 0.42, x1 + 0.42, y0 - 0.42, y1 + 0.42, 0, z, 'tanah', 0.2, 0.42, 'air' if jenis in ('muda', 'semai') else 'tanah', 'rumput')
        if jenis == 'kuning':
            rumpun(x0 + 0.2, x1 - 0.2, y0 + 0.2, y1 - 0.2, 0.75, 60, 'bambu', 2, 1.1)
        if jenis == 'hijau':
            rumpun(x0 + 0.2, x1 - 0.2, y0 + 0.2, y1 - 0.2, 0.9, 60, 'daun_hijau', 2, 1.1)
        w = x1 - x0
        if jenis == 'semai':
            n = 6
            for i in range(n):
                y = y0 + 0.4 + (y1 - y0 - 0.8) * i / (n - 1)
                bubungan([((x0 + 0.3, y, z + 0.2), (x1 - 0.3, y, z + 0.2))], 0.2, 'daun_muda')
        else:
            n = {'muda': 5, 'hijau': 8, 'kuning': 8}[jenis]
            h, m, tb = {'muda': (0.42, 'daun_muda', 0.42), 'hijau': (0.72, 'daun_hijau', 0), 'kuning': (0.78, 'bambu', 0)}[jenis]
            dy = (y1 - y0 - 0.2) / n
            if tb:                                      # rumpun muda berjarak, air tampak di antaranya
                for i in range(n):
                    y = y0 + 0.1 + dy * (i + 0.5)
                    tanaman_baris((x0 + 0.15, y), (x1 - 0.15, y), tb, h, m, 4, z, 0.25, i)
                continue
            vs, fs, seg = [], [], 9                     # hamparan rapat: lembah antar baris bersambung
            for r in range(2 * n + 1):
                y = y0 + 0.1 + dy * r / 2
                for j in range(seg + 1):
                    q = h * (0.88 + 0.12 * math.sin(j * 2.3 + r * 1.7)) if r % 2 else (h * 0.5 if 0 < r < 2 * n else 0)
                    vs.append((x0 + 0.15 + (w - 0.3) * j / seg, y, z + q))
            for r in range(2 * n):
                for j in range(seg):
                    k = r * (seg + 1) + j
                    fs.append((k, k + 1, k + seg + 2, k + seg + 1))
            M(vs, fs, m, smooth=60)
            for x, s in ((x0 + 0.15, -1), (x1 - 0.15, 1)):
                p = [(x, y0 + 0.1, z), (x, y1 - 0.1, z), (x, y1 - 0.1 - dy / 2, z + h * 0.8), (x, y0 + 0.1 + dy / 2, z + h * 0.8)]
                M(p, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], m)
    gubuk(4.6, 0.9, 1.9, 1.5, 1.7, 0.95)
    # orang-orangan sawah
    batang((4.4, -4.2, 0.2), (4.4, -4.2, 2.3), 0.1, 'bambu')
    batang((3.7, -4.2, 1.75), (5.1, -4.2, 1.75), 0.09, 'bambu')
    bx(4.4, -4.2, 1.15, 0.6, 0.25, 0.8, 'plastik_merah', bot=True)
    putar([(0.5, 0), (0, 0.4)], 4.4, -4.2, 2.2, 'bambu', 7)
    palem(-6.9, -0.9, 6.5, 1.7, 4)


@kota('kebun_sayur', 'Kebun Sayur', 'tani', 1, 1, 120_000_000, ['kampung'], ['era:kampung'], el=32)
def kebun_sayur():
    a = 7.75
    rg(-a, a, -a, a, 0, 0.1, 'tanah', top='tanah')
    B = Bidang()
    B.datar(-0.7, 0.7, -7.7, 7.7, 0.13, 'pasir')
    B.datar(-7.4, 7.4, 2.7, 3.7, 0.12, 'pasir')
    B.jadi()
    rumpun(-7.6, 7.6, 3.8, 7.6, 0.1, 60, 'tanah', 3, 0.9)
    rumpun(-7.6, 7.6, -7.6, 2.6, 0.1, 60, 'tanah', 4, 0.8)

    def bedeng(x0, x1, y, w=1.1):
        rg(x0, x1, y - w / 2, y + w / 2, 0.05, 0.34, 'tanah', t=0.94)

    def baris(x0, x1, y, n, r, m, h=0.8, seg=6):
        tanaman_baris((x0 + 0.1, y), (x1 - 0.1, y), r * 2.3, r * 1.25, m, 6, 0.3, 0.4, n)
    for i, (m, n, r) in enumerate((('daun_muda', 7, 0.34), ('daun_hijau', 7, 0.36), ('bunga_merah', 7, 0.3), ('daun_tua', 7, 0.36), ('daun_muda', 7, 0.34), ('daun_hijau', 7, 0.34))):
        y = -6.7 + i * 1.62
        bedeng(-7.3, -1.1, y)
        baris(-7.3, -1.1, y, n, r, m)
    # kacang panjang pada ajir bambu
    for i in range(3):
        y = -6.4 + i * 1.9

        ruas = [((x, y + s * 0.45, 0.3), (x, y - s * 0.12, 2.3)) for x, s in ((1.4, -1), (7.05, 1))]
        if i < 2:
            kisi(ruas, 0.08, 'bambu')
        tanaman_baris((1.6, y), (6.9, y), 0.75, 1.65, 'daun_hijau' if i % 2 else 'daun_muda', 5, 0.3, 0.35, i)
    # jagung
    for i in range(2):
        y = -0.7 + i * 1.7

        tanaman_baris((1.3, y), (7.1, y), 0.85, 1.9, 'daun_tua', 7, 0.3, 0.55, i)
    # gudang alat dan tandon
    R = (-6.9, -3.3, 4.4, 7.2)
    rg(*R, 0, 2.4, 'kayu_pinus')
    pelana(-7.3, -2.9, 3.9, 7.6, 2.4, 28, 'atap_spandek', isi='kayu_pinus', od=0.4, t=0.12)
    pintu(R, 'd', 1.8, 1.1, 1.9, 0.05, 'kayu_mahoni', 'kayu_putih')
    rg(1.7, 2.7, 5.7, 6.7, 0, 1.9, 'kayu_jati')
    rg(1.4, 3.0, 5.4, 7.0, 1.9, 2.0, 'kayu_jati', bot=True)
    bx(2.2, 6.2, 2.0, 1.2, 1.2, 1.2, 'plastik_biru')
    pohon(5.8, 5.6, 5.0, 1.6, 'daun_tua', 3)



@kota('kandang_ayam', 'Kandang Ayam', 'tani', 1, 1, 240_000_000, ['kampung', 'industrial'], ['era:kampung'], el=26)
def kandang_ayam():
    a = 7.75
    rg(-a, a, -a, a, 0, 0.1, 'rumput', top='rumput')
    rumpun(-a, a, -4, a, 0.1, 90, 'rumput', 5)
    B = Bidang()
    B.datar(-7.6, 7.6, -7.6, -4.0, 0.13, 'tanah')
    B.jadi()
    # kandang panggung berdinding kawat
    x0, x1, y0, y1 = -7.0, 3.4, -2.6, 5.6
    tiang([(x, y) for x in (-6.8, -3.4, 0, 3.2) for y in (y0 + 0.2, y1 - 0.2)], 0, 3.7, 0.12, 'kayu_jati', 4)
    rg(x0, x1, y0, y1, 1.2, 1.4, 'bambu', bot=True)
    R = (x0 + 0.15, x1 - 0.15, y0 + 0.15, y1 - 0.15)
    rg(*R, 1.4, 1.9, 'kayu_pinus')
    rg(R[0] + 0.1, R[1] - 0.1, R[2] + 0.1, R[3] - 0.1, 1.9, 3.5, 'plastik_hitam')
    B = Bidang()
    for s in 'dkbl':     # bilah bambu tegak
        F = Muka(*R, s)
        n = round(F.L / 0.8)
        for i in range(n + 1):
            u = 0.07 + (F.L - 0.14) * i / n
            B.r(F, u - 0.07, u + 0.07, 1.8, 3.6, 0.0, 'bambu')
        B.r(F, 0, F.L, 2.6, 2.74, 0.04, 'bambu')
    B.jadi()
    # atap bersusun dengan lubang angin
    cy, H = (y0 + y1) / 2, 3.6
    miring(x0 - 0.6, x1 + 0.6, y0 - 0.9, cy - 0.7, H, H + 1.75, 'atap_spandek', 0.1)
    miring(x0 - 0.6, x1 + 0.6, cy + 0.7, y1 + 0.9, H + 1.75, H, 'atap_spandek', 0.1)
    pelana(x0 - 0.4, x1 + 0.4, cy - 1.3, cy + 1.3, H + 2.15, 22, 'atap_spandek', lis_m='baja_putih', t=0.1)
    kisi([((x, cy + s * 0.7, H + 1.7), (x, cy + s * 0.7, H + 2.3)) for x in (-6.8, -1.8, 3.2) for s in (-1, 1)], 0.1, 'kayu_jati')
    for x in (x0 + 0.1, x1 - 0.1):
        M([(x, y0, H), (x, y1, H), (x, cy + 0.6, H + 1.7), (x, cy - 0.6, H + 1.7)], [(0, 1, 2, 3) if x > 0 else (3, 2, 1, 0)], 'kayu_pinus')
    tangga(-1.8, -4.6, 1.6, 1.4, 5, 'kayu_jati', 0.4)
    # silo pakan
    tiang([(5.6 + 0.6 * i, 3.2 + 0.6 * j) for i in (-1, 1) for j in (-1, 1)], 0, 2.4, 0.07, 'baja_hitam', 4)
    putar([(0.2, 0), (1.05, 1.0), (1.05, 3.4), (0.15, 4.0)], 5.6, 3.2, 1.7, 'aluminium', 10, 25)
    pipa([(5.0, 2.6, 2.1), (3.2, 1.6, 2.6)], 0.1, 'baja_hitam', 5)
    # umbaran berpagar kawat dan ayam
    pagar([(4.2, -3.2, 7.5, -3.2), (7.5, -3.2, 7.5, 0.8)], 1.2, 'kayu_jati', 4.0, 2)
    rn = random.Random(4)
    for i in range(14):                 # ayam: sekecil remah supaya hilang di LOD2
        x, y = (rn.uniform(4.7, 7.0), rn.uniform(-2.7, 0.3)) if i < 7 else (rn.uniform(-6, 3), rn.uniform(-6.6, -5.2))
        m = 'baja_putih' if i % 4 else 'kayu_jati'
        bola(x, y, 0.32, 0.16, m, 1, (0.8, 1.05, 0.95))
        bola(x, y - 0.17, 0.5, 0.09, m, 1)
    pohon(-6.2, 6.6, 5.5, 1.1, 'daun_tua', 2, 1)
    palem(6.4, 6.0, 7, 1.7, 5)


@kota('tambak', 'Tambak', 'tani', 1, 1, 260_000_000, ['kampung'], ['era:kampung'], el=34)
def tambak():
    a = 7.75
    # tanggul: cincin dan sekat di atas air
    rg(-a, a, -a, a, 0, 0.18, 'tanah', top='air')
    for q in ((-a, a, -a, -6.5), (-a, a, 6.5, a), (-a, -6.6, -6.5, 6.5), (6.6, a, -6.5, 6.5)):
        rumpun(*q, 0.62, 62, 'rumput', q[0] + q[2], 1.1)
    for x0, x1, y0, y1 in ((-a, a, -a, -6.5), (-a, a, 6.5, a), (-a, -6.6, -6.5, 6.5), (6.6, a, -6.5, 6.5), (-0.6, 0.6, -6.5, 6.5), (-6.6, 6.6, -0.5, 0.5)):
        rg(x0, x1, y0, y1, 0.02, 0.62, 'rumput')
    # kincir air tambak
    for x, y, r in ((-3.6, -3.4, 0), (3.4, -3.4, 90)):
        def kincir():
            for s in (-1, 1):
                rg(s * 1.0 - 0.16, s * 1.0 + 0.16, -1.1, 1.1, 0.15, 0.42, 'plastik_biru', bot=True)
            rg(-1.0, 1.0, -0.12, 0.12, 0.42, 0.52, 'aluminium')
            bx(0, 0, 0.5, 0.5, 0.4, 0.4, 'plastik_merah')
            batang((-1.7, 0, 0.6), (1.7, 0, 0.6), 0.08, 'baja_hitam')
            for x_ in (-1.45, 1.45):
                for k in range(2):
                    c, s = math.cos(math.pi * k / 2 + 0.4), math.sin(math.pi * k / 2 + 0.4)
                    batang((x_, -0.6 * c, 0.6 - 0.6 * s), (x_, 0.6 * c, 0.6 + 0.6 * s), 0.4, 'plastik_putih', 0.07)

        grup(kincir, loc=(x, y, 0), rz=r)
    # anco: jaring angkat
    c = (-3.6, 3.3)
    kisi([((c[0] + i * 1.7, c[1] + j * 1.7, 1.2), (c[0], c[1], 2.6)) for i in (-1, 1) for j in (-1, 1)] + [((c[0], c[1], 2.6), (-7.0, 3.3, 3.6)), ((-7.0, 3.3, 0.5), (-7.0, 3.3, 3.7)), ((-7.0, 3.3, 3.6), (-7.0, 6.6, 0.6))], 0.11, 'bambu')
    M([(c[0] + i * 1.7, c[1] + j * 1.7, 1.2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(*c, 0.75)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'kain_putih')
    # rumah jaga
    x, y = 0, 0
    tiang([(x + i, y + j) for i in (-1.5, 1.5) for j in (-1.3, 1.3)], 0.1, 3.8, 0.1, 'kayu_jati', 4)
    R = (-1.5, 1.5, -1.3, 1.3)
    rg(*R, 1.4, 3.7, 'bambu', bot=True)
    rg(-1.9, 1.9, -2.3, 1.7, 1.25, 1.4, 'kayu_jati', bot=True)
    limas(-2.3, 2.3, -2.4, 2.1, 3.7, 34, 'atap_sirap', lis_m='kayu_jati', plafon='bambu', r=0.1)
    pintu(R, 'd', 0.9, 0.8, 1.8, 1.4, 'kayu_mahoni', 'kayu_jati', daun=1)
    jendela(R, 'dkl', [2.2], 1, 0.8, 0.8, tepi=1.0, lewat={('d', 0, 0)})
    jendela(R, 'd', [2.2], 2, 0.8, 0.8, tepi=0.35, lewat={('d', 0, 0)})
    # pintu air

    # perahu dan tanaman tepi
    tumpuk([([(5.0, 1.0), (5.4, 1.5), (5.4, 3.4), (5.0, 4.2), (4.6, 3.4), (4.6, 1.5)], 0.12), ([(5.0, 0.6), (5.65, 1.4), (5.65, 3.6), (5.0, 4.6), (4.35, 3.6), (4.35, 1.4)], 0.5)], 'kayu_mahoni', False)
    M([(5.0, 0.95, 0.3), (5.45, 1.5, 0.3), (5.0, 4.2, 0.3), (4.55, 1.5, 0.3)], [tuple(range(4))], 'kayu_pinus')
    palem(-7.1, -7.0, 6.5, 1.8, 2, z=0.5)




@kota('kebun_kelapa', 'Kebun Kelapa', 'tani', 1, 1, 150_000_000, ['kampung', 'tropis'], ['era:kampung'], el=22)
def kebun_kelapa():
    a = 7.75
    rg(-a, a, -a, a, 0, 0.12, 'rumput')
    rumpun(-a, a, -a, a, 0.12, 190, 'rumput', 5, 1.05)
    B = Bidang()
    B.q([(-1.2, -7.7, 0.15), (1.0, -7.7, 0.15), (1.6, -2, 0.15), (0.4, 2.4, 0.15), (-1.4, 2.0, 0.15), (-0.4, -2, 0.15)], 'tanah')
    B.jadi()
    for i, (x, y, h) in enumerate(((-5.4, -5.0, 8.4), (-5.2, 0.4, 9.2), (-5.0, 5.4, 8.0), (4.8, -5.2, 9.0), (0.0, 5.4, 9.6))):
        palem(x, y, h, 2.5, i + 1, 0.1, 9, 'daun_hijau' if i % 2 else 'daun_tua', 0.5)

    # tumpukan kelapa dan sabut
    rn = random.Random(2)
    for i in range(14):
        k = 0 if i < 8 else 1 if i < 12 else 2
        n = (8, 4, 2)[k]
        j = i - (0, 8, 12)[k]
        r = (0.75, 0.42, 0.15)[k]
        bola(2.6 + r * 0.72 * math.cos(6.28 * j / n), 2.2 + r * 0.72 * math.sin(6.28 * j / n), 0.26 + 0.26 * k, 0.17, 'kulit_pohon' if rn.random() < 0.6 else 'daun_hijau', 1)
    # pondok pengolahan kopra dengan asap
    R = (2.6, 6.8, 3.8, 7.0)
    rg(*R, 0, 0.35, 'batu_kali')
    tiang([(x, y) for x in (2.8, 6.6) for y in (4.0, 6.8)], 0.35, 2.3, 0.1, 'kayu_jati', 4)
    rg(3.0, 6.4, 5.4, 6.8, 0.35, 2.5, 'bambu')
    pelana(2.1, 7.3, 3.2, 7.5, 2.65, 34, 'atap_sirap', lis_m='bambu', t=0.14)
    rg(3.2, 5.0, 4.2, 5.1, 0.35, 1.0, 'bata_merah', top='kulit_pohon')
    rg(5.6, 6.3, 4.2, 5.0, 0.35, 0.75, 'kulit_pohon')
    # gerobak
    rg(-3.2, -1.6, -4.2, -3.2, 0.55, 0.95, 'kayu_pinus', bot=True)
    for x in (-3.3, -1.5):
        bx(x, -3.6, 0.14, 0.08, 0.6, 0.6, 'kayu_mahoni')
    kisi([((-2.9, -4.2, 0.7), (-2.9, -5.4, 0.95)), ((-1.9, -4.2, 0.7), (-1.9, -5.4, 0.95))], 0.08, 'kayu_jati')
    pagar([(1.6, -7.5, 7.5, -7.5)], 0.9, 'bambu', 6.0, 2)
    semak(-3.0, -2.2, 0.5, 'daun_muda', 3, 0.1)


@kota('rumah_kaca', 'Rumah Kaca', 'tani', 1, 1, 950_000_000, ['minimalis', 'industrial'], ['era:kota', 'era:metropolitan'], el=26)
def rumah_kaca():
    tapak(1, 1, 'paving')
    # dua bentang lengkung kaca berusuk putih
    for x0, x1 in ((-7.0, -0.1), (0.1, 7.0)):
        y0, y1, z, naik = -4.6, 7.0, 2.6, 2.3
        rg(x0, x1, y0, y1, 0, 0.6, 'beton_halus')
        c, w, n = (x0 + x1) / 2, (x1 - x0) / 2, 6
        pr = [(-w, 0.6), (-w, z)] + [(-w * math.cos(math.pi * i / n), z + naik * math.sin(math.pi * i / n)) for i in range(1, n)] + [(w, z), (w, 0.6)]
        vs = [(c + s, y, h) for y in (y0, y1) for s, h in pr]
        m = len(pr)
        fs = [(i, m + i, m + i + 1, i + 1) for i in range(m - 1)]
        # inti hijau tampak di balik kaca pada gambar katalog
        M([(c + (v[0] - c) * 0.93, v[1] * 0.985 + 0.02, 0.6 + (v[2] - 0.6) * 0.94) for v in vs], fs, 'daun_tua', smooth=20)
        M(vs, fs + [tuple(range(m)), tuple(range(m, 2 * m))[::-1]], 'kaca_bening', smooth=20)
        for y in [y0 + (y1 - y0) * i / 4 for i in range(5)]:            # rusuk
            pts = [(c + s * 1.012, y, h + 0.02) for s, h in pr]
            vs2, fs2 = [], []
            for p in pts:
                vs2 += [(p[0], p[1] - 0.07, p[2]), (p[0], p[1] + 0.07, p[2])]
            for i in range(m - 1):
                fs2.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
            M([(c + (v[0] - c) * 1.02, v[1], v[2] + 0.05) for v in vs2], fs2, 'baja_putih')
        F = (x0, x1, y0, y1)
        B = Bidang()                                    # kisi muka depan
        for u in (0.05, 2.35, 4.4, 6.72):
            h = 4.6 if 2 < u < 5 else 2.6
            B.r(Muka(*F, 'd'), u, u + 0.13, 0.6, h, 0.05, 'baja_putih')
        B.r(Muka(*F, 'd'), 0, 6.9, 2.55, 2.7, 0.06, 'baja_putih')
        B.r(Muka(*F, 'd'), 2.5, 4.4, 0.1, 2.55, 0.09, 'baja_putih')
        B.r(Muka(*F, 'd'), 2.62, 4.28, 0.2, 2.45, 0.13, 'daun_hijau')
        B.jadi()
        batang((c, y0, z + naik + 0.12), (c, y1, z + naik + 0.12), 0.25, 'baja_putih')
    # bedeng semai di depan
    for i, m in enumerate(('daun_muda', 'daun_hijau', 'bunga_merah', 'bunga_kuning')):
        x = -6.2 + i * 2.5
        rg(x - 0.9, x + 0.9, -7.2, -5.8, 0.05, 0.6, 'kayu_pinus', top='tanah')
        tanaman_baris((x - 0.8, -6.5), (x + 0.8, -6.5), 1.0, 0.55, m, 4, 0.58, 0.45, i)
    toren(4.6, -6.4, 0.05, 0.75, 2.1, 'plastik_hijau')
    toren(6.4, -6.4, 0.05, 0.75, 2.1, 'plastik_biru')
    pohon(-7.0, -7.0, 3.4, 0.55, 'daun_hijau', 4, 1)
    pohon(7.0, 6.9, 3.4, 0.55, 'daun_hijau', 5, 1)
    rumpun(-7.6, 7.6, -7.7, -4.8, 0.08, 20, 'paving', 2, 0.7)


@kota('tani_vertikal', 'Menara Tani Vertikal', 'tani', 1, 1, 6_800_000_000, ['minimalis', 'tropis'], ['era:metropolitan'], el=16)
def tani_vertikal():
    tapak(1, 1, 'paving')
    rumput(-7.5, -5.9, -7.5, 7.5)
    # inti layanan dan enam lantai tanam terbuka
    rg(1.6, 6.6, 1.0, 6.6, 0, 18.0, 'cat_putih', top='beton_halus')
    pita((1.6, 6.6, 1.0, 6.6), 'k', [1.2 + 3 * i for i in range(6)], 1.4, tepi=0.9)
    for i in range(6):
        z = 0.2 + 2.95 * i
        k = 0.55 * (i % 2)
        x0, x1, y0, y1 = -5.6 + k, 6.6, -5.6 + k, 6.6
        rg(x0, x1, y0, y1, z, z + 0.28, 'cat_putih', bot=True)
        if i == 0:
            continue
        # rak tanaman bertingkat di tepi

        m = ('daun_muda', 'daun_hijau', 'daun_muda', 'daun_tua', 'daun_hijau')[i - 1]
        for q, r in (((x0 + 0.2, y0 + 0.5), (x1 - 0.2, y0 + 0.5)), ((x0 + 0.5, y0 + 0.9), (x0 + 0.5, y1 - 0.2)))[:2 if i % 2 else 1]:
            tanaman_baris(q, r, 1.0, 1.15, m, 5, z + 0.28, 0.35, i)
            rumpun(min(q[0], r[0]) - 0.4, max(q[0], r[0]) + 0.4, min(q[1], r[1]) - 0.4, max(q[1], r[1]) + 0.4, z + 0.7, 8, m, i, 1.2)
        # lampu tanam ungu diganti putih hangat, dan dinding kaca bagian dalam
        K = (-3.4, 6.55, -3.4, 6.4)
        pita(K, 'dl', [z + 0.4], 2.4, tepi=0.1, n={'d': 3, 'l': 1})
    rg(-3.4, 6.55, -3.4, 6.4, 0.3, 17.7, 'plastik_hitam')
    for i in range(1, 6):
        pita((1.6, 6.55, -3.4, 1.0), 'k', [0.6 + 2.95 * i], 2.4, tepi=0.1)
    tiang([(-4.7, -4.7), (6.2, -4.7), (-4.7, 6.2)], 0.2, 14.9, 0.17, 'baja_putih', 4)
    # lantai dasar kaca dan pasar hasil panen
    pita((-3.4, 6.55, -3.4, 6.4), 'dl', [0.6], 2.4, tepi=0.1, n=3)
    # atap: panel surya dan tandon
    z = 0.2 + 2.95 * 5 + 2.95
    rg(-4.4, 6.6, -4.4, 6.6, z, z + 0.3, 'cat_putih', bot=True)
    for i in range(2):
        miring(-3.9, 1.0, -3.7 + i * 3.0, -1.4 + i * 3.0, z + 0.45, z + 1.4, 'plastik_biru', 0.06, 'aluminium')
    toren(4.0, 4.0, z + 0.3, 1.0, 2.0, 'plastik_hijau')
    nama('TANI KOTA', 0.48, 1.5, -5.75, 2.35, 'plastik_hijau', 'cat_putih')
    pohon(-6.6, -6.4, 4.6, 0.9, seed=2, n=1)
    pohon(-6.6, 4.4, 5.6, 0.9, seed=6, n=1)
