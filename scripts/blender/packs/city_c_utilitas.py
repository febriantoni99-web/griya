"""Kota bagian C: utilitas (listrik, air, sampah, telekomunikasi). Depan = -Y."""
import math
import random
from mathutils import Vector
from city_kit import (GELAP, LT, ac_atap, aset, atap_datar, balok, beam, besar, bidang, bidang2, deret_jendela, gumpal, jala, jendela, kotak, lantai, limas,
                      massa, mobil, panjang, papan, parkir, pelana, pelat, pelataran, perdu, persegi, pintu, pintu_gulung, pohon, poligon, prisma,
                      rumput_petak, semak, serpih, silinder, susut, tiang, tulis)

U = 'utilitas'


# ==================================================================== alat bersama industri/utilitas/transportasi

def pagar_kawat(titik, h=2.0, jarak=3.2, m='baja_hitam', isi=True):
    """Pagar kawat: tiang, dua bilah, anyaman tipis berupa garis pecahan (hilang di LOD2)."""
    for a, b in zip(titik, titik[1:]):
        p, q = Vector((*a, 0)), Vector((*b, 0))
        d = q - p
        n = Vector((d.y, -d.x, 0)).normalized()
        up = Vector((0, 0, 1))
        k = max(1, round(d.length / jarak))
        for i in range(k + 1):
            c = p + d * (i / k)
            tiang_remah(c.x, c.y, 0, h, 0.12, m)
        for z in (h * 0.4, h - 0.1) if isi else (h - 0.1,):
            f = [p + up * (z - 0.04), q + up * (z - 0.04), q + up * (z + 0.04), p + up * (z + 0.04)]
            bidang2([f, f[::-1]], m)


def tiang_remah(x, y, z0, z1, w, m):
    """Tiang tipis dari ruas pendek (masing-masing satu bagian lepas) yang hilang utuh di LOD2."""
    from city_kit import REMAH
    k = max(1, math.ceil((z1 - z0) / ((REMAH or 9) * 0.98)))
    for i in range(k):
        tiang(x, y, z0 + (z1 - z0) * i / k, z0 + (z1 - z0) * (i + 1) / k, w, m)


def tangga_menara(x, y, z0, z1, m='baja_hitam', arah=-1):
    """Tangga monyet pada sisi depan (arah -1) atau belakang."""
    for dx in (-0.2, 0.2):
        bidang((x + dx - 0.04, x + dx + 0.04, y, y + 0.02), 'd', 0, 0.08, z0, z1, 0, m)
    for i in range(int((z1 - z0) / 0.7)):
        z = z0 + 0.35 + i * 0.7
        bidang((x - 0.16, x + 0.16, y, y + 0.02), 'd', 0, 0.32, z, z + 0.07, 0.01, m)


def rangka_menara(c, r0, r1, z0, z1, ruas, m1='baja_putih', m2=None, sisi=4, tebal=0.16, silang=True):
    """Menara rangka baja: kaki menerus dan palang silang berupa bidang (silang 4 segitiga per sisi per ruas)."""
    m2 = m2 or m1

    def titik(t):
        r = r0 + (r1 - r0) * t
        return [Vector((c[0] + r * math.cos(math.radians(45 + 360 * k / sisi)), c[1] + r * math.sin(math.radians(45 + 360 * k / sisi)), z0 + (z1 - z0) * t)) for k in range(sisi)]
    a, b = titik(0), titik(1)
    for k in range(sisi):
        beam(a[k], b[k], tebal * 1.5, tebal * 1.5, m1)
    for i in range(ruas):
        p, q = titik(i / ruas), titik((i + 1) / ruas)
        for k in range(sisi):
            j = (k + 1) % sisi
            m, e = (m1, m2)[i % 2], Vector((0, 0, tebal * 0.55))
            pasangan = ((p[k], q[j]), (p[j], q[k]), (q[k], q[j]))
            if (i + k) % 2:
                pasangan = (pasangan[1], pasangan[0], pasangan[2])
            for no, (u, v) in enumerate(pasangan):
                f = [[u - e, v - e, v + e, u + e], [u + e, v + e, v - e, u - e]]
                if no == 0:
                    bidang2(f, m)
                elif silang:                         # palang kedua hanya untuk jarak dekat
                    serpih(bidang2(f, m), 0.02 * z1 if z1 > 20 else (z1 - z0) / ruas * 0.3)
                elif no == 2 and i % 2:
                    bidang2(f, m)


def pipa(titik, r, m='baja_putih', seg=6):
    """Pipa lurus berantai; tiap ruas silinder tanpa tutup."""
    for a, b in zip(titik, titik[1:]):
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        u = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))).normalized()
        w = d.cross(u)
        a, b = a - d * r * 0.6, b + d * r * 0.6
        v = [p + (u * math.cos(2 * math.pi * i / seg) + w * math.sin(2 * math.pi * i / seg)) * r for p in (a, b) for i in range(seg)]
        jala(v, [[i, (i + 1) % seg, seg + (i + 1) % seg, seg + i] for i in range(seg)], m, 80)


def kabel(a, b, w=0.05, m=GELAP):
    """Kabel tipis: dua bidang bersilang (8 segitiga)."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    u = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))).normalized() * w
    v = d.cross(u).normalized() * w
    f = []
    for e in (u, v):
        q = [a - e, b - e, b + e, a + e]
        f += [q, q[::-1]]
    bidang2(f, m)


def silo(x, y, z, r, h, m='aluminium', seg=12, kubah=0.45, lis='baja_putih', kerucut=False):
    """Silo/tangki tegak berkubah; badan dan kubah satu mesh. Cincin hiasan hilang di LOD2."""
    p = [(r, 0), (r, h)] + ([(0.12 * r, h + kubah * r)] if kerucut else [(0.72 * r, h + kubah * r * 0.7), (0.25 * r, h + kubah * r)])
    v = [(x + k * math.cos(2 * math.pi * i / seg), y + k * math.sin(2 * math.pi * i / seg), z + zz) for k, zz in p for i in range(seg)]
    f = [[a * seg + i, a * seg + (i + 1) % seg, a * seg + seg + (i + 1) % seg, a * seg + seg + i] for a in range(len(p) - 1) for i in range(seg)] + [list(range((len(p) - 1) * seg, len(p) * seg))]
    jala(v, f, m, 50)
    if lis:
        for t in (0.25, 0.5, 0.75, 1.0):
            q = [(x + r * 1.02 * math.cos(2 * math.pi * i / seg), y + r * 1.02 * math.sin(2 * math.pi * i / seg)) for i in range(seg)]
            serpih(prisma(q, z + h * t - 0.1, z + h * t, lis, atas=False))


def cerobong(x, y, z, r, h, m='beton_halus', garis=('plastik_merah', 'cat_putih'), seg=12, puncak=0.72):
    """Cerobong meruncing dengan belang peringatan di ujung."""
    R = lambda t: r * (1 - (1 - puncak) * t)
    n = 4 if garis else 0
    t0 = 0.72 if garis else 1.0
    silinder(x, y, z, r, h * t0, m, seg, R(t0))
    for i in range(n):
        a, b = t0 + (1 - t0) * i / n, t0 + (1 - t0) * (i + 1) / n
        silinder(x, y, z + h * a, R(a), h * (b - a), garis[i % 2], seg, R(b))
    prisma(poligon(8, R(1) * 0.8, 0, (x, y)), z + h, z + h + 0.03, GELAP)


def drum(x, y, z=LT, m='plastik_biru', r=0.3, h=0.9):
    serpih(silinder(x, y, z, r, h, m, 8))


# ==================================================================== listrik

@aset('genset_desa', 'Genset Desa', U, 1, 1, 450_000_000, ('kampung', 'industrial'), ['listrik', 'desa'], el=26, az=30)
def genset_desa():
    pelataran(1, 1, 'tanah', 'batu_kali')
    lantai((-6.6, 6.6, -4.2, 6.6), 'beton_ekspos', LT + 0.05)
    # rumah genset: dinding bata setengah, kisi kayu, atap seng pelana
    R = (-6.0, 1.2, -0.6, 5.8)
    massa(R, 0, 1.3, 'bata_merah'); massa(susut(R, 0.12), 1.3, 3.4, GELAP, atas=False)
    for s in 'dabi':
        L = panjang(R, s)
        for i in range(int(L / 0.62)):
            bidang(R, s, 0.1 + i * 0.62, 0.5 + i * 0.62, 1.3, 3.4, 0.0, 'kayu_pinus') if not (s == 'd' and 1.4 < i * 0.62 < 4.0) else None
    for x in (-5.9, 1.1):
        for y in (-0.5, 5.7):
            tiang(x, y, 0, 3.5, 0.26, 'kayu_jati')
    bidang(R, 'd', 1.6, 4.2, 0.05, 2.9, 0.06, GELAP); bidang(R, 'd', 1.6, 2.7, 0.05, 2.8, 0.1, 'kayu_mahoni')
    pelana(R, 3.5, 24, 'atap_spandek', 'x', 0.7, 'kayu_pinus', 'kayu_jati')
    papan(R, 'd', 5.6, 1.6, 2.8, 0.8, 'LISTRIK', 'bunga_kuning', 'cat_arang', 0.12, 0.5)
    # genset kuning di luar, di bawah tudung
    G = (2.2, 6.4, 1.6, 4.0)
    kotak(1.9, 6.7, 1.3, 4.3, 0, 0.35, 'beton_halus', bawah=False)
    kotak(*G, 0.35, 2.1, 'bunga_kuning', bawah=False)
    for i in range(5):
        bidang(G, 'd', 0.4 + i * 0.36, 0.62 + i * 0.36, 0.7, 1.7, 0.03, GELAP)
    bidang(G, 'd', 2.6, 3.8, 0.8, 1.7, 0.03, 'cat_arang'); serpih(bidang(G, 'd', 2.8, 3.1, 1.3, 1.55, 0.06, 'plastik_hijau')); serpih(bidang(G, 'd', 3.3, 3.6, 1.3, 1.55, 0.06, 'plastik_merah'))
    silinder(5.6, 2.8, 2.1, 0.16, 2.0, 'baja_hitam', 6); kotak(5.4, 6.0, 2.6, 3.0, 4.0, 4.2, 'baja_hitam')
    # tangki solar di atas kaki
    for x in (2.8, 5.6):
        for y in (-2.6, -1.4):
            tiang(x, y, 0, 1.7, 0.16, 'baja_hitam')
    v = [(xx, -2.0 + 0.85 * math.cos(2 * math.pi * i / 12), 2.3 + 0.85 * math.sin(2 * math.pi * i / 12)) for xx in (2.4, 6.0) for i in range(12)]
    jala(v, [[i, 12 + i, 12 + (i + 1) % 12, (i + 1) % 12][::-1] for i in range(12)] + [list(range(12))[::-1], list(range(12, 24))], 'plastik_merah', 50)
    # tiang listrik kayu dengan trafo dan kabel
    silinder(-5.6, -4.6, 0, 0.17, 8.4, 'kulit_pohon', 7, 0.12)
    for z in (7.4, 8.0):
        kotak(-6.8, -4.4, -4.68, -4.52, z, z + 0.14, 'kayu_jati')
        for dx in (-1.0, -0.4, 0.4, 1.0):
            serpih(silinder(-5.6 + dx, -4.6, z + 0.14, 0.07, 0.26, 'keramik_putih', 6))
    silinder(-5.6, -4.2, 5.6, 0.36, 1.1, 'cat_abu', 10)
    for dx in (-1.0, 1.0):
        beam((-5.6 + dx, -4.6, 8.2), (-3.0 + dx * 0.3, -0.7, 4.3), 0.05, 0.05, GELAP)
    pagar_kawat([(-7.4, 7.2), (7.4, 7.2), (7.4, -6.8), (1.6, -6.8)], 1.5, 3.0, 'kayu_jati'); pagar_kawat([(-7.4, 7.2), (-7.4, -6.8), (-1.6, -6.8)], 1.5, 3.0, 'kayu_jati')
    for i, (x, y) in enumerate(((-3.4, -3.0), (-2.7, -2.7), (-3.0, -3.7), (0.2, -1.4), (0.9, -1.5))):
        drum(x, y, 0.13, ('plastik_biru', 'plastik_merah', 'cat_arang')[i % 3])
    pohon(5.4, -5.0, 5.4, 1.8, 'daun_hijau', 3, 2, gumpalan=2); gumpal(0.8, (-6.4, 6.4, 0.5), 'daun_tua', rinci=1, seed=3)


@aset('gardu_induk', 'Gardu Induk', U, 1, 1, 9_500_000_000, ('industrial',), ['listrik', 'gardu'], el=26, az=30)
def gardu_induk():
    pelataran(1, 1, 'koral')
    # rumah kontrol
    R = (-7.0, -2.6, 2.6, 7.0)
    massa(R, 0, 3.4, 'cat_putih'); pelat(R, 3.4, 0.25, 0.35, 'beton_halus')
    pintu(R, 'd', 1.1, 0.05, 1.0, 2.2, 'plastik_biru'); jendela(R, 'd', 3.0, 1.1, 1.6, 1.2); jendela(R, 'i', 2.2, 1.1, 1.8, 1.2, None)
    papan(R, 'd', 2.2, 2.6, 3.8, 0.75, 'GARDU', 'bunga_kuning', 'cat_arang', 0.45, 0.6)
    # dua trafo besar bersirip dan berisolator
    for x in (0.6, 5.0):
        kotak(x - 1.7, x + 1.7, -1.6, 1.4, 0, 0.35, 'beton_halus', bawah=False)
        T = (x - 1.2, x + 1.2, -0.8, 0.8)
        massa(T, 0.35, 2.7, 'cat_hijau_sage')
        for s in 'db':
            for i in range(6):
                serpih(balok(T, s, 0.12 + i * 0.4, 0.24 + i * 0.4, 0.7, 2.3, 0, 0.45, 'cat_hijau_sage', punggung=False))
        for i in (-0.75, 0, 0.75):
            silinder(x + i, 0, 2.7, 0.16, 1.1, 'genteng_tanah', 6, 0.08)
            for k in range(3):
                serpih(prisma(poligon(8, 0.22, 0, (x + i, 0)), 2.85 + k * 0.28, 2.93 + k * 0.28, 'genteng_tanah'))
        v = [(x - 0.9 + 1.8 * t, 0.62 + 0.3 * math.cos(2 * math.pi * i / 8), 3.35 + 0.3 * math.sin(2 * math.pi * i / 8)) for t in (0, 1) for i in range(8)]
        jala(v, [[i, 8 + i, 8 + (i + 1) % 8, (i + 1) % 8][::-1] for i in range(8)] + [list(range(8))[::-1], list(range(8, 16))], 'cat_hijau_sage', 50)
    # gantri baja dengan rel daya
    for y in (3.4, -4.0):
        for x in (-1.2, 7.0):
            tiang(x, y, 0, 6.6, 0.32, 'aluminium')
        kotak(-1.6, 7.4, y - 0.18, y + 0.18, 6.2, 6.7, 'aluminium')
        for i in range(6):
            serpih(silinder(0.0 + i * 1.2, y, 5.5, 0.12, 0.7, 'genteng_tanah', 6))
    for i in range(3):
        x = 0.0 + i * 2.4
        kabel((x, 3.4, 5.5), (x, -4.0, 5.5), 0.05)
    for x in (0.6, 5.0):
        for i in (-0.75, 0.75):
            kabel((x + i, 0, 3.8), (x + i, 0.3, 5.5), 0.04)
    # menara transmisi kecil di sudut
    rangka_menara((-5.0, -2.6), 1.5, 0.35, 0, 12.0, 5, 'aluminium', tebal=0.12, silang=False)
    for z in (8.6, 10.6):
        for sg in (-1, 1):
            q = [(-5.0, -2.7, z), (-5.0 + sg * 2.3, -2.7, z + 0.15), (-5.0 + sg * 2.3, -2.7, z + 0.3), (-5.0, -2.7, z + 0.65)]
            bidang2([q, q[::-1]], 'aluminium')
            serpih(silinder(-5.0 + sg * 2.2, -2.7, z - 0.5, 0.09, 0.7, 'genteng_tanah', 6))
    pagar_kawat([(-1.2, -7.4), (7.5, -7.4), (7.5, 7.5), (-7.5, 7.5), (-7.5, -7.4), (-4.6, -7.4)], 2.0, 3.0)
    for x, m in ((-0.4, 'bunga_kuning'), (6.4, 'bunga_kuning')):
        bidang2([[(x - 0.55, -7.5, 0.7), (x + 0.55, -7.5, 0.7), (x, -7.5, 1.7)]], m)
        serpih(bidang2([[(x - 0.12, -7.54, 0.82), (x + 0.12, -7.54, 1.12), (x + 0.02, -7.54, 1.15), (x + 0.12, -7.54, 1.45), (x - 0.12, -7.54, 1.1), (x - 0.02, -7.54, 1.07)]], GELAP))


@aset('kincir_angin', 'Kincir Angin', U, 1, 1, 6_800_000_000, ('minimalis',), ['listrik', 'angin', 'hijau'], el=12, az=24)
def kincir():
    pelataran(1, 1, 'rumput', 'beton_halus')
    H = 45.6
    prisma(poligon(12, 3.2), 0, 0.5, 'beton_halus'); prisma(poligon(12, 2.2), 0.5, 1.1, 'beton_ekspos')
    silinder(0, 0, 1.0, 1.45, H, 'cat_putih', 14, 0.75)
    prisma(poligon(14, 1.36), 4.6, 5.1, 'plastik_hijau', atas=False)
    prisma(poligon(14, 1.33), 5.7, 6.0, 'plastik_hijau', atas=False)
    pintu((-0.55, 0.55, -1.5, 0), 'd', 0.55, 1.1, 0.8, 1.9, 'plastik_hijau', 'aluminium')
    z = H + 1.9
    # nasel
    v = [(x, y, z + dz) for y, w, h in ((-2.0, 0.75, 0.8), (1.0, 1.0, 1.0), (4.2, 0.7, 0.62)) for x, dz in ((-w, -h), (w, -h), (w, h * 0.75), (w * 0.5, h), (-w * 0.5, h), (-w, h * 0.75))]
    jala(v, [list(range(6)), list(range(12, 18))[::-1]] + [[a * 6 + i, a * 6 + 6 + i, a * 6 + 6 + (i + 1) % 6, a * 6 + (i + 1) % 6] for a in (0, 1) for i in range(6)], 'cat_putih', 40)
    serpih(kotak(-0.05, 0.05, 3.4, 3.5, z + 0.6, z + 1.9, 'baja_hitam')); kotak(-0.2, 0.2, 2.6, 3.0, z + 0.7, z + 1.1, 'plastik_merah')
    # hidung kerucut dan tiga bilah
    v = [(k * math.cos(2 * math.pi * i / 10), y, z + k * math.sin(2 * math.pi * i / 10)) for k, y in ((0.85, -2.0), (0.7, -2.8), (0.12, -3.5)) for i in range(10)]
    jala(v, [[a * 10 + i, a * 10 + (i + 1) % 10, a * 10 + 10 + (i + 1) % 10, a * 10 + 10 + i] for a in (0, 1) for i in range(10)] + [list(range(20, 30))], 'cat_putih', 60)
    for b in range(3):
        a = math.radians(90 + 120 * b + 14)
        d, e = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        o = Vector((0, -2.5, z))
        sek = ((0.6, 0.38, 0.32, 0.0), (2.2, 0.95, 0.24, 0.4), (4.8, 0.72, 0.16, 0.22), (7.25, 0.18, 0.06, 0.05))
        vs = []
        for r, w, t, pil in sek:
            c = o + d * r
            u = (e * math.cos(pil) + Vector((0, -1, 0)) * math.sin(pil))
            n = d.cross(u)
            vs += [c - u * w * 0.45, c + n * t * 0.5, c + u * w, c - n * t * 0.5]
        jala(vs, [[i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j][::-1] for i in range(3) for j in range(4)] + [[12, 13, 14, 15][::-1]], 'cat_putih', 50)
        p, q = o + d * 6.2, o + d * 6.9
        w0, w1 = 0.46, 0.3
        bidang2([[p - e * w0 * 0.5 - Vector((0, 0.16, 0)), q - e * w1 * 0.5 - Vector((0, 0.16, 0)), q + e * w1 - Vector((0, 0.16, 0)), p + e * w0 - Vector((0, 0.16, 0))][::-1]], 'plastik_merah')
    # rumah trafo, jalan servis, tanaman
    S = (3.6, 6.4, 1.4, 4.0)
    massa(S, 0, 2.4, 'cat_hijau_sage'); pelat(S, 2.4, 0.18, 0.2, 'beton_halus'); pintu(S, 'd', 1.4, 0.05, 1.2, 1.9, 'aluminium')
    lantai((-1.2, 1.2, -7.4, -2.2), 'koral', LT + 0.05); lantai((1.2, 6.0, -1.6, 0.6), 'koral', LT + 0.05)
    for i, (x, y) in enumerate(((-5.6, -5.4), (-6.0, 4.6), (5.6, -5.6), (-3.8, 6.2), (6.4, 6.4))):
        perdu(x, y, 0.75, ('daun_hijau', 'daun_muda', 'bunga_kuning')[i % 3], i, 0.1)
    pagar_kawat([(-1.8, -7.3), (-7.4, -7.3), (-7.4, 7.4), (7.4, 7.4), (7.4, -7.3), (1.8, -7.3)], 1.3, 3.6, 'cat_putih')


@aset('plts', 'Pembangkit Surya', U, 2, 2, 24_000_000_000, ('minimalis',), ['listrik', 'surya', 'hijau'], el=34, az=30)
def plts():
    pelataran(2, 2, 'rumput', 'beton_halus')
    # enam baris panel miring menghadap depan, ditopang rangka baja
    for b in range(5):
        y = -9.4 + b * 5.0
        blok = ((-15.0, -1.2), (1.2, 15.0)) if b < 3 else ((-15.0, -1.2), (1.2, 7.4))
        for x0, x1 in blok:
            y0, y1, z0, z1 = y - 1.75, y + 1.75, 0.8, 2.6
            v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)]
            jala(v + [(a, c, d - 0.12) for a, c, d in v], [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]], 'kain_biru')
            n = round((x1 - x0) / 1.55)
            for i in range(n + 1):
                x = x0 + (x1 - x0) * i / n
                serpih(bidang2([[(x - 0.04, y0, z0 + 0.03), (x + 0.04, y0, z0 + 0.03), (x + 0.04, y1, z1 + 0.03), (x - 0.04, y1, z1 + 0.03)]], 'aluminium'))
            for t in (0.0, 0.5, 1.0):
                yy, zz = y0 + (y1 - y0) * t, z0 + (z1 - z0) * t + 0.035
                serpih(bidang2([[(x0, yy - 0.04, zz), (x1, yy - 0.04, zz), (x1, yy + 0.04, zz + 0.04), (x0, yy + 0.04, zz + 0.04)]], 'aluminium'))
            for x in (x0 + 1.2, (x0 + x1) / 2, x1 - 1.2):
                tiang(x, y1 - 0.5, 0, 2.2, 0.16, 'aluminium')
                serpih(tiang(x, y0 + 0.5, 0, 0.95, 0.14, 'aluminium'))
    lantai((-1.0, 1.0, -15.2, 13.4), 'koral', LT + 0.05); lantai((-15.2, 15.2, 13.0, 15.2), 'koral', LT + 0.05)
    # rumah inverter dan baterai
    R = (8.4, 14.8, 4.0, 8.6)
    massa(R, 0, 3.4, 'cat_putih'); limas(R, 3.4, 26, 'genteng_beton', 0.8)
    pintu(R, 'd', 1.4, 0.05, 1.1, 2.2, 'plastik_hijau'); jendela(R, 'd', 4.2, 1.0, 2.0, 1.3)
    papan(R, 'd', 3.2, 2.5, 4.6, 0.75, 'SURYA', 'plastik_hijau', 'cat_putih', 0.1, 0.6)
    for i in range(3):
        B = (8.6 + i * 2.2, 10.4 + i * 2.2, 10.0, 12.6)
        kotak(*B, 0.2, 2.6, 'cat_putih', bawah=False); bidang(B, 'd', 0.25, 1.55, 0.5, 2.2, 0.04, 'cat_abu'); bidang(B, 'd', 0.0, 1.8, 2.25, 2.45, 0.05, 'plastik_hijau')
    # menara matahari kecil: pelacak bulat di gerbang
    silinder(4.6, -13.4, 0, 0.22, 3.6, 'aluminium', 8)
    q = poligon(12, 1.7)
    c = Vector((4.6, -13.7, 4.4))
    n = Vector((0, -0.75, 0.66)); e = Vector((1, 0, 0)); u = Vector((0, 0.66, 0.75))
    bidang2([[c + e * x + u * y for x, y in q]], 'kain_biru'); bidang2([[c - n * 0.06 + e * x * 1.08 + u * y * 1.08 for x, y in q]], 'bunga_kuning'); bidang2([[c - n * 0.1 + e * x * 1.08 + u * y * 1.08 for x, y in q][::-1]], 'aluminium')
    pagar_kawat([(-1.6, -15.4), (-15.5, -15.4), (-15.5, 15.4), (15.5, 15.4), (15.5, -15.4), (1.6, -15.4)], 1.8, 4.4)
    for i, x in enumerate((-13.6, -9.0, 9.4, 13.8)):
        perdu(x, -13.8, 0.9, ('daun_hijau', 'daun_tua', 'daun_muda')[i % 3], i, 0.1, None, 1)
    for i in range(9):
        serpih(gumpal(0.28, (-14 + i * 3.3, -14.7, 0.3), ('bunga_kuning', 'bunga_putih')[i % 2], rinci=0, seed=i))


@aset('pltu', 'Pembangkit Listrik Uap', U, 3, 2, 260_000_000_000, ('industrial',), ['listrik', 'uap', 'industri'], el=22, az=30)
def pltu():
    pelataran(3, 2, 'beton_ekspos')
    # rumah turbin, rumah ketel bertingkat
    T, B = (-14.0, 4.0, -4.0, 5.0), (-10.0, 2.0, 5.0, 13.6)
    massa(T, 0, 11.0, 'cat_abu'); massa(B, 0, 24.0, 'cat_arang')
    pelana(T, 11.0, 12, 'atap_spandek', 'x', 0.4, 'cat_abu')
    for s, z0, z1 in (('d', 6.8, 9.6), ('i', 6.8, 9.6)):
        bidang(T, s, 1.0, panjang(T, s) - 1.0, z0, z1, 0.06, GELAP); bidang(T, s, 1.0, panjang(T, s) - 1.0, z0, z1, 0.12, 'kaca_bening')
        for i in range(1, int(panjang(T, s) / 1.8)):
            bidang(T, s, i * 1.8 - 0.08, i * 1.8 + 0.08, z0, z1, 0.18, 'cat_abu') if i % 2 else serpih(bidang(T, s, i * 1.8 - 0.05, i * 1.8 + 0.05, z0, z1, 0.18, 'cat_abu'))
    pintu_gulung(T, 'd', 3.4, 0.1, 4.0, 4.6, 'aluminium', 'bunga_kuning'); papan(T, 'd', 12.0, 3.6, 8.0, 1.8, 'PLTU', 'plastik_biru', 'cat_putih', 0.2, 0.65)
    for i in range(6):                                                       # lantai rangka ketel
        pelat(B, 4.0 + i * 3.6, 0.3, 0.5, 'baja_hitam')
    for x in (B[0] - 0.4, B[1] + 0.4):
        for y in (B[2] + 0.4, B[3] + 0.4):
            tiang(x, y, 0, 24.6, 0.5, 'plastik_merah')
    for i in range(4):
        bidang(B, 'a', 1.0 + i * 2.0, 2.2 + i * 2.0, 12.0, 23.0, 0.08, 'aluminium'); bidang(B, 'd', 1.0 + i * 2.8, 2.6 + i * 2.8, 13.5, 23.0, 0.08, 'aluminium')
    ac_atap(-4.0, 9.0, 24.0, 5.0, 3.4, 2.4)
    # dua menara pendingin hiperbolik
    for x, y in ((11.4, 7.0), (18.6, 7.6)):
        prof = [(3.55, 0.0), (2.9, 6.0), (2.45, 12.0), (2.35, 15.0), (2.65, 19.0)]
        seg = 16
        v = [(x + r * math.cos(2 * math.pi * i / seg), y + r * math.sin(2 * math.pi * i / seg), z + 1.2) for r, z in prof for i in range(seg)]
        jala(v, [[a * seg + i, a * seg + (i + 1) % seg, a * seg + seg + (i + 1) % seg, a * seg + seg + i] for a in range(4) for i in range(seg)], 'beton_halus', 80)
        bidang2([[(*q, 18.5) for q in poligon(12, 2.2, 0, (x, y))]], 'cat_abu')
        for i in range(12):
            a = 2 * math.pi * i / 12
            serpih(kotak(x + 3.4 * math.cos(a) - 0.12, x + 3.4 * math.cos(a) + 0.12, y + 3.4 * math.sin(a) - 0.12, y + 3.4 * math.sin(a) + 0.12, 0, 1.3, 'beton_halus', bawah=False, atas=False))
        prisma(poligon(12, 3.5, 0, (x, y)), 0, 0.4, 'air', lepas=False)
        for i in range(3):                                                   # uap tipis
            gumpal((1.5, 1.9, 1.3)[i], (x + 0.5 * i, y + 0.6 * i, 21.6 + i * 2.3), 'bunga_putih', (1, 1, 0.8), 1, seed=i + int(x))
    cerobong(-14.6, 10.6, 0, 1.5, 44.0)
    pipa([(-9.8, 10.6, 14.0), (-14.0, 10.6, 14.0)], 0.8, 'aluminium', 8)
    # timbunan batu bara dan ban berjalan
    for x, y, r, h in ((-19.4, -7.6, 3.6, 3.0), (-14.0, -9.6, 3.2, 2.6), (-20.0, -1.6, 2.8, 2.2)):
        n = 12
        rd = random.Random(int(x))
        v = [(x, y, h)] + [(x + r * k * math.cos(2 * math.pi * i / n) * rd.uniform(0.88, 1.1), y + r * k * math.sin(2 * math.pi * i / n) * rd.uniform(0.88, 1.1), zz) for k, zz in ((0.5, h * 0.55), (1.0, 0.05)) for i in range(n)]
        jala(v, [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)] + [[1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n] for i in range(n)], 'marmer_hitam', 80)
    beam((-19.6, -6.0, 3.6), (-10.4, 8.0, 20.0), 1.8, 1.6, 'bunga_kuning')
    for t in (0.3, 0.6):
        c = Vector((-19.6, -6.0, 3.6)).lerp(Vector((-10.4, 8.0, 20.0)), t)
        for dx in (-0.7, 0.7):
            tiang(c.x + dx, c.y, 0, c.z, 0.3, 'baja_hitam')
    # halaman trafo, tangki, kantor
    for i in range(3):
        x = 7.6 + i * 3.6
        kotak(x - 1.2, x + 1.2, -4.4, -2.4, 0.3, 2.8, 'cat_hijau_sage', bawah=False)
        for k in (-0.6, 0.6):
            serpih(silinder(x + k, -3.4, 2.8, 0.14, 1.2, 'genteng_tanah', 6))
    for x in (6.0, 17.0):
        tiang(x, -1.2, 0, 8.0, 0.4, 'aluminium')
    kotak(5.6, 17.4, -1.4, -1.0, 7.6, 8.1, 'aluminium')
    silo(20.4, -2.0, 0, 2.2, 5.0, 'cat_putih', 14)
    K = (8.0, 17.0, -12.6, -7.4)
    massa(K, 0, 7.0, 'cat_putih')
    for z in (1.0, 4.4):
        for s in 'da':
            bidang(K, s, 0.6, panjang(K, s) - 0.6, z, z + 1.6, 0.06, GELAP); bidang(K, s, 0.6, panjang(K, s) - 0.6, z, z + 1.6, 0.12, 'kaca_bening')
    limas(K, 7.0, 26, 'genteng_beton', 0.9, jurai=False)
    parkir(-8.0, 4.0, -13.6, -9.4, 5); mobil(-6.8, -11.6, LT + 0.05, 180, 'cat_putih', True); mobil(0.4, -11.6, LT + 0.05, 180, 'plastik_biru')
    lantai((-9.6, 7.4, -9.0, -5.4), 'aspal')
    pagar_kawat([(4.6, -15.4), (23.4, -15.4), (23.4, 15.4), (-23.4, 15.4), (-23.4, -15.4), (-2.0, -15.4)], 2.2, 5.0)
    for i, x in enumerate((-20.6, -13.6, 7.0, 20.6)):
        pohon(x, -14.0, 5.6, 1.35, ('daun_hijau', 'daun_tua')[i % 2], i, 1, gumpalan=1)


# ==================================================================== air

@aset('menara_air', 'Menara Air', U, 1, 1, 620_000_000, ('kampung', 'industrial'), ['air', 'desa'], el=18, az=30)
def menara_air():
    pelataran(1, 1, 'rumput', 'batu_kali')
    lantai((-3.8, 3.8, -3.2, 4.4), 'beton_ekspos', LT + 0.05); lantai((-0.9, 0.9, -7.4, -3.2), 'paving', LT + 0.05)
    c, H = (0, 0.6), 9.6
    kaki = [(sx, sy) for sx in (-1, 1) for sy in (-1, 1)]
    for sx, sy in kaki:
        kotak(c[0] + sx * 2.6 - 0.4, c[0] + sx * 2.6 + 0.4, c[1] + sy * 2.6 - 0.4, c[1] + sy * 2.6 + 0.4, 0, 0.6, 'beton_halus', bawah=False)
        beam((c[0] + sx * 2.6, c[1] + sy * 2.6, 0.4), (c[0] + sx * 1.7, c[1] + sy * 1.7, H), 0.32, 0.32, 'cat_putih')
    for i in range(3):                                                       # palang dan silang
        t0, t1 = i / 3, (i + 1) / 3
        r0, r1 = 2.6 - 0.9 * t0, 2.6 - 0.9 * t1
        z0, z1 = 0.6 + (H - 0.6) * t0, 0.6 + (H - 0.6) * t1
        p = [(c[0] + a * r0, c[1] + b * r0, z0) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        q = [(c[0] + a * r1, c[1] + b * r1, z1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for k in range(4):
            j = (k + 1) % 4
            e = Vector((0, 0, 0.07))
            f = []
            for u, v in ((p[k], q[j]) if (i + k) % 2 else (p[j], q[k]), (q[k], q[j])):
                u, v = Vector(u), Vector(v)
                f += [[u - e, v - e, v + e, u + e], [v - e, u - e, u + e, v + e]]
            bidang2(f, 'cat_putih')
    # tangki kayu berlingkar besi dengan atap kerucut genteng
    prisma(poligon(12, 3.0, 0, c), H, H + 0.3, 'kayu_jati', bawah=True)
    silinder(*c, H + 0.3, 2.45, 3.6, 'plastik_biru', 14, 2.35)
    for z in (0.9, 1.9, 2.9):
        prisma(poligon(14, 2.5, 0, c), H + z, H + z + 0.16, 'aluminium', atas=False, lepas=False)
    silinder(*c, H + 3.85, 2.85, 1.5, 'genteng_tanah', 14, 0.18)
    silinder(*c, H + 5.3, 0.12, 0.9, 'kuningan', 5, 0.03)
    for i in range(12):                                                      # pagar platform
        a, b = [2 * math.pi * (i + k) / 12 for k in (0, 1)]
        for z in (0.75, 1.15):
            f = [(c[0] + 2.95 * math.cos(a), c[1] + 2.95 * math.sin(a), H + z), (c[0] + 2.95 * math.cos(b), c[1] + 2.95 * math.sin(b), H + z)]
            f = [f[0], f[1], (*f[1][:2], H + z + 0.07), (*f[0][:2], H + z + 0.07)]
            serpih(bidang2([f, f[::-1]], 'baja_hitam'))
        serpih(tiang(c[0] + 2.95 * math.cos(a), c[1] + 2.95 * math.sin(a), H + 0.3, H + 1.2, 0.07, 'baja_hitam'))
    pipa([(c[0], c[1], 0.3), (c[0], c[1], H)], 0.2, 'plastik_biru', 7)
    tangga_menara(1.0, c[1] - 2.35, 0.2, H + 0.2)
    # rumah pompa dan keran umum
    R = (-6.8, -3.9, 3.0, 6.4)
    massa(R, 0, 2.7, 'cat_krem'); pelana(R, 2.7, 28, 'genteng_tanah', 'x', 0.35, 'cat_krem')
    pintu(R, 'd', 1.0, 0.05, 0.9, 2.0, 'kayu_jati'); jendela(R, 'd', 2.2, 1.0, 0.7, 0.9)
    kotak(3.6, 7.0, -4.4, -3.2, 0, 0.7, 'ubin_mosaik_biru', bawah=False); lantai((3.8, 6.8, -4.2, -3.4), 'air', 0.74)
    kotak(3.6, 7.0, -3.2, -3.0, 0, 1.5, 'ubin_mosaik_biru', bawah=False)
    for x in (4.2, 5.3, 6.4):
        serpih(kotak(x - 0.05, x + 0.05, -3.5, -3.2, 1.1, 1.2, 'kuningan'))
    for i, (x, m) in enumerate(((3.9, 'plastik_merah'), (4.7, 'plastik_hijau'), (5.6, 'bunga_kuning'))):
        serpih(silinder(x, -5.0, LT + 0.03, 0.17, 0.32, m, 8, 0.22))
    pohon(-5.2, -4.6, 5.8, 1.9, 'daun_hijau', 4, 2, gumpalan=2)
    for i, (x, y) in enumerate(((6.2, 5.6), (4.8, 6.4))):
        perdu(x, y, 0.6, ('daun_muda', 'daun_tua')[i % 2], i, 0.1, None, 1)


@aset('instalasi_air', 'Instalasi Air Bersih', U, 2, 2, 42_000_000_000, ('industrial', 'minimalis'), ['air', 'pengolahan'], el=34, az=30)
def instalasi_air():
    pelataran(2, 2, 'rumput', 'beton_halus')
    lantai((-15.2, 15.2, -9.4, -6.6), 'aspal'); lantai((-1.8, 1.8, -15.3, -9.4), 'aspal')
    # dua bak pengendap bundar dengan jembatan penyapu
    for x in (-9.4, 1.0):
        c, r = (x, 9.4), 4.9
        n = 20
        P, Q = poligon(n, r, 0, c), poligon(n, r - 0.45, 0, c)
        v = [(*p, z) for z, pp in ((0, P), (1.8, P), (1.8, Q), (1.2, Q)) for p in pp]
        jala(v, [[a * n + i, a * n + (i + 1) % n, a * n + n + (i + 1) % n, a * n + n + i] for a in range(3) for i in range(n)], 'beton_halus', 40)
        prisma(Q, 1.3, 1.35, 'air', lepas=False)
        kotak(x - r, x + r, 9.1, 9.7, 1.95, 2.1, 'baja_hitam'); silinder(*c, 1.2, 0.5, 1.5, 'plastik_biru', 8)
        for y in (9.12, 9.68):
            for z in (2.5, 2.95):
                f = [(x - r, y, z), (x + r, y, z), (x + r, y, z + 0.06), (x - r, y, z + 0.06)]
                serpih(bidang2([f, f[::-1]], 'bunga_kuning'))
    # bak saringan bersekat
    F = (-14.6, 4.4, -4.8, 2.6)
    kotak(*F, 0, 1.5, 'beton_halus', bawah=False)
    for i in range(4):
        x0 = F[0] + 0.4 + i * 4.65
        for j in range(2):
            y0 = F[2] + 0.4 + j * 3.45
            lantai((x0, x0 + 4.2, y0, y0 + 3.1), ('air', 'ubin_mosaik_biru')[(i + j) % 2], 1.54)
    kotak(F[0] + 9.37, F[0] + 9.53, F[2], F[3], 1.5, 2.4, 'plastik_biru')
    pipa([(4.0, -1.0, 0.8), (8.0, -1.0, 0.8), (8.0, 3.6, 0.8)], 0.4, 'plastik_biru', 8); pipa([(-9.4, 4.8, 0.8), (-9.4, 2.4, 0.8)], 0.4, 'plastik_biru', 8); pipa([(1.0, 4.8, 0.8), (1.0, 2.4, 0.8)], 0.4, 'plastik_biru', 8)
    # gedung pompa berjendela tinggi dan menara reservoir jamur
    G = (6.6, 15.0, 3.6, 10.0)
    massa(G, 0, 5.4, 'cat_putih'); pelana(G, 5.4, 22, 'genteng_beton', 'x', 0.55, 'cat_putih')
    for u in (1.4, 3.6, 5.8):
        jendela(G, 'd', u, 1.2, 1.2, 2.8, 'plastik_biru')
    bidang(G, 'd', 6.9, 8.1, 0.1, 2.6, 0.06, 'plastik_biru'); papan(G, 'd', 4.2, 4.35, 6.4, 0.9, 'AIR BERSIH', 'plastik_biru', 'cat_putih', 0.62, 0.6)
    c = (11.4, -1.6)
    prof = [(1.5, 0), (1.0, 3.0), (1.0, 12.0), (3.5, 15.0), (3.7, 17.4), (2.4, 18.6), (0.3, 19.0)]
    n = 14
    v = [(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n), z) for r, z in prof for i in range(n)]
    jala(v, [[a * n + i, a * n + (i + 1) % n, a * n + n + (i + 1) % n, a * n + n + i] for a in range(6) for i in range(n)], 'cat_putih', 50)
    q = lambda r, z0, z1, m: prisma(poligon(n, r, 0, c), z0, z1, m, atas=False)
    q(3.74, 15.6, 16.6, 'plastik_biru')
    # tangki kimia, truk, pohon
    for i, x in enumerate((6.4, 8.8)):
        silo(x, 13.0, 0, 1.0, 3.0, ('cat_putih', 'plastik_hijau')[i], 10)
    kotak(10.6, 14.6, 11.8, 14.6, 0, 1.2, 'beton_halus', bawah=False); lantai((10.9, 14.3, 12.1, 14.3), 'air', 1.24)
    mobil(-7.0, -8.0, LT + 0.05, 90, 'plastik_biru', True)
    K = (4.0, 8.0, -14.6, -11.2)
    massa(K, 0, 3.0, 'cat_krem'); pelat(K, 3.0, 0.22, 0.4, 'cat_putih'); jendela(K, 'd', 2.8, 1.0, 1.6, 1.2); pintu(K, 'd', 0.9, 0.05, 0.9, 2.1, 'plastik_biru')
    pagar_kawat([(-2.2, -15.4), (-15.5, -15.4), (-15.5, 15.4), (15.5, 15.4), (15.5, -15.4), (2.2, -15.4)], 1.8, 4.4)
    for i, (x, y) in enumerate(((-12.8, -12.6), (-7.0, -12.8), (12.0, -12.4))):
        pohon(x, y, 6.4, 2.0, ('daun_hijau', 'daun_tua')[i % 2], i, 1, gumpalan=2 if i == 0 else 1)


@aset('ipal', 'Instalasi Pengolahan Air Limbah', U, 2, 2, 38_000_000_000, ('minimalis', 'tropis'), ['air', 'limbah', 'hijau'], el=36, az=-30)
def ipal():
    pelataran(2, 2, 'rumput', 'batu_kali')
    # kolam oksidasi memanjang berujung bundar, tiga saluran
    def lonjong(cx, cy, L, r, n=6):
        a = [(cx + L / 2 + r * math.cos(math.radians(-90 + 180 * i / n)), cy + r * math.sin(math.radians(-90 + 180 * i / n))) for i in range(n + 1)]
        return a + [(cx - L / 2 + r * math.cos(math.radians(90 + 180 * i / n)), cy + r * math.sin(math.radians(90 + 180 * i / n))) for i in range(n + 1)]
    for cy, m in ((10.8, 'ubin_mosaik_biru'), (3.8, 'air')):
        P, Q = lonjong(-4.6, cy, 14.0, 3.1), lonjong(-4.6, cy, 14.0, 2.7)
        prisma(P, 0, 1.0, 'beton_halus', lepas=False); prisma(Q, 1.0, 1.04, m, lepas=False)
        kotak(-11.6, 2.4, cy - 0.15, cy + 0.15, 1.0, 1.5, 'beton_halus', bawah=False)
        for x in (-8.0, -1.4):                                               # rotor aerasi
            for sy in (-1.4, 1.4):
                kotak(x - 0.35, x + 0.35, cy + sy - 1.2, cy + sy + 1.2, 1.2, 1.75, ('bunga_kuning', 'plastik_hijau')[sy > 0], bawah=False)
                for k in range(3):
                    serpih(gumpal(0.3, (x + 0.7 + k * 0.35, cy + sy + (k - 1) * 0.6, 1.05), 'bunga_putih', (1, 1, 0.4), 0, seed=k))
    # dua pencerna telur hijau
    for x in (7.8, 12.6):
        prof = [(1.2, 0.0), (1.9, 1.6), (2.25, 3.6), (1.95, 5.8), (1.1, 7.6), (0.35, 8.3)]
        n = 12
        v = [(x + r * math.cos(2 * math.pi * i / n), 11.4 + r * math.sin(2 * math.pi * i / n), z) for r, z in prof for i in range(n)]
        jala(v, [[a * n + i, a * n + (i + 1) % n, a * n + n + (i + 1) % n, a * n + n + i] for a in range(5) for i in range(n)] + [list(range(5 * n, 6 * n))], 'cat_hijau_sage', 80)
    kotak(7.6, 12.8, 11.1, 11.7, 8.2, 8.4, 'baja_hitam'); pipa([(10.2, 11.4, 8.3), (10.2, 11.4, 0)], 0.25, 'bunga_kuning', 6)
    # rumah gas bulat (bola)
    gumpal(1.9, (13.0, 5.4, 2.3), 'cat_putih', (1, 1, 1), 1, 0.0, 1)
    for a in range(4):
        tiang(13.0 + 1.5 * math.cos(a * math.pi / 2 + 0.78), 5.4 + 1.5 * math.sin(a * math.pi / 2 + 0.78), 0, 1.8, 0.18, 'baja_hitam')
    # gedung kendali beratap hijau
    G = (5.4, 14.8, -4.6, 1.4)
    massa(G, 0, 4.2, 'cat_putih')
    bidang(G, 'd', 0.6, 6.4, 0.9, 3.0, 0.06, GELAP); bidang(G, 'd', 0.6, 6.4, 0.9, 3.0, 0.12, 'kaca_bening'); pintu(G, 'd', 7.9, 0.05, 1.4, 2.4, 'kayu_jati')
    for i in range(6):
        serpih(bidang(G, 'd', 0.6 + i * 1.16, 0.68 + i * 1.16, 0.9, 3.0, 0.16, 'cat_putih'))
    kotak(*susut(G, -0.6), 4.2, 4.6, 'beton_halus'); lantai(susut(G, -0.3), 'rumput', 4.63)
    papan(G, 'd', 3.6, 3.25, 5.0, 0.8, 'IPAL', 'plastik_hijau', 'cat_putih', 0.12, 0.65)
    # lahan basah berundak: air makin jernih, ditumbuhi teratai dan papirus
    for i in range(3):
        a = -14.8 + i * 6.4
        kotak(a, a + 6.0, -7.8 + i * 0.0, -2.2, 0, 0.75 - i * 0.18, 'batu_kali', bawah=False)
        lantai((a + 0.35, a + 5.65, -7.45, -2.55), ('ubin_mosaik_biru', 'air', 'air')[i], 0.79 - i * 0.18)
        rd = random.Random(i)
        for k in range(9):
            x, y = a + rd.uniform(0.8, 5.2), rd.uniform(-7.0, -3.0)
            serpih(gumpal(0.32, (x, y, 0.95 - i * 0.18), ('daun_hijau', 'daun_muda', 'bunga_merah')[k % 3], (1, 1, 0.35 if k % 3 else 1.3), 0, seed=k))
    lantai((-15.2, 15.2, -10.6, -8.4), 'paving'); lantai((8.4, 11.2, -15.3, -10.6), 'paving')
    for i, (x, y) in enumerate(((-13.0, -13.0), (-7.4, -13.2), (-1.6, -13.0), (4.6, -13.2), (13.4, -13.0))):
        pohon(x, y, 6.2, 1.9, ('daun_hijau', 'daun_tua', 'daun_muda')[i % 3], i, 1, gumpalan=2 if i % 3 == 0 else 1)
    pagar_kawat([(8.0, -15.4), (-15.5, -15.4), (-15.5, 15.4), (15.5, 15.4), (15.5, -15.4), (11.6, -15.4)], 1.5, 4.4, 'plastik_hijau')


# ==================================================================== sampah

@aset('tps3r', 'TPS 3R', U, 1, 1, 750_000_000, ('kampung', 'industrial'), ['sampah', 'daur ulang'], el=28, az=30)
def tps3r():
    pelataran(1, 1, 'paving')
    R = (-7.0, 3.6, 0.4, 7.0)
    massa((-7.0, 3.6, 6.7, 7.0), 0, 3.6, 'bata_putih'); massa((-7.0, -6.7, 0.4, 6.7), 0, 3.6, 'bata_putih')
    lantai((-6.7, 3.6, 0.4, 6.7), 'beton_ekspos', LT + 0.05)
    for x in (-6.8, -1.8, 3.4):
        tiang(x, 0.6, 0, 4.4, 0.28, 'plastik_hijau')
    v = [(-7.4, -0.8, 4.9), (4.2, -0.8, 4.9), (4.2, 7.4, 3.7), (-7.4, 7.4, 3.7)]
    jala(v + [(a, b, c - 0.16) for a, b, c in v], [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]], 'atap_spandek')
    papan((-7.2, 3.9, -0.6, 0), 'd', 5.6, 3.75, 7.0, 0.95, 'DAUR ULANG', 'plastik_hijau', 'cat_putih', 0.12, 0.6)
    # bilik pilah berwarna berisi bahan
    rd = random.Random(3)
    for i, m in enumerate(('plastik_biru', 'bunga_kuning', 'plastik_merah', 'plastik_hijau')):
        x = -6.4 + i * 2.5
        kotak(x + 2.2, x + 2.32, 3.4, 6.7, 0, 1.5, 'beton_halus', bawah=False)
        gumpal(1.0, (x + 1.1, 5.4, 0.5), m, (1, 1.1, 0.9), 1, 0.7, i)
        for k in range(6):
            a = rd.uniform(0.12, 0.16)
            cx, cy = x + rd.uniform(0.4, 1.9), rd.uniform(3.8, 6.2)
            kotak(cx - a, cx + a, cy - a, cy + a, 0.5, 0.5 + a * 2, ('kertas', m)[k % 2])
    # meja pilah berjalan
    kotak(-5.6, 1.6, 1.6, 2.4, 0.8, 0.95, 'cat_arang')
    for x in (-5.2, -2.0, 1.2):
        kotak(x - 0.1, x + 0.1, 1.7, 2.3, 0, 0.8, 'baja_hitam', bawah=False, atas=False)
    # komposter dan bak sampah
    for i in range(3):
        silinder(5.8, 5.8 - i * 1.9, 0, 0.7, 1.4, 'plastik_hijau', 10, 0.55)
        serpih(prisma(poligon(8, 0.35, 0, (5.8, 5.8 - i * 1.9)), 1.4, 1.5, 'cat_arang'))
    for i, m in enumerate(('plastik_hijau', 'bunga_kuning', 'plastik_merah')):
        x = -6.2 + i * 1.5
        kotak(x - 0.5, x + 0.5, -2.6, -1.8, 0.1, 1.05, m, bawah=False); kotak(x - 0.55, x + 0.55, -2.65, -1.75, 1.05, 1.15, 'cat_arang')
    # gerobak motor pengangkut
    kotak(-0.8, 1.4, -4.8, -3.2, 0.55, 1.5, 'plastik_hijau'); gumpal(0.65, (0.3, -4.0, 1.5), 'cat_arang', (1.3, 1, 0.6), 1, 0.7, 2)
    kotak(1.6, 2.9, -4.2, -3.8, 0.5, 0.95, 'plastik_merah'); serpih(kotak(1.7, 2.4, -4.2, -3.8, 0.95, 1.1, GELAP))
    for x, y in ((-0.2, -4.86), (0.8, -4.86), (2.8, -4.1)):
        serpih(bidang2([[(x + 0.32 * math.cos(math.pi * i / 4), y, 0.4 + 0.32 * math.sin(math.pi * i / 4)) for i in range(8)]], GELAP))
    rumput_petak((3.6, 7.4, -7.3, -4.9), tepi='batu_kali'); rumput_petak((-7.4, -2.4, -7.3, -4.9), tepi='batu_kali')
    pohon(5.6, -6.0, 5.0, 1.4, 'daun_hijau', 5, 2, gumpalan=2)
    for i, x in enumerate((-6.6, -5.2, -3.6)):
        perdu(x, -6.1, 0.55, ('daun_muda', 'daun_tua')[i % 2], i, 0.15, None, 2 if i == 1 else 1)


@aset('tpa', 'Tempat Pemrosesan Akhir Sampah', U, 2, 2, 16_000_000_000, ('industrial',), ['sampah', 'daur ulang'], el=34, az=30)
def tpa():
    pelataran(2, 2, 'tanah', 'batu_kali')
    lantai((-2.4, 2.4, -15.3, -8.6), 'aspal'); lantai((-15.2, 15.2, -11.0, -8.0), 'aspal')
    # bukit berundak: tahap tertutup rumput, tahap terbuka
    rd = random.Random(9)

    def bukit(cx, cy, w, d, tahap, seed):
        r = random.Random(seed)
        z = 0.0
        for k, (h, m) in enumerate(tahap):
            s0, s1 = 1 - k * 0.22, 1 - k * 0.22 - 0.13
            j = [(r.uniform(-0.25, 0.25), r.uniform(-0.25, 0.25)) for _ in range(12)]
            P = [(x + a, y + b) for (x, y), (a, b) in zip(poligon(12, w * s0, 0, (cx, cy), d * s0), j)]
            Q = [(x + a, y + b) for (x, y), (a, b) in zip(poligon(12, w * s1, 0, (cx, cy), d * s1), j)]
            prisma(P, z, z + h, m, Q, lepas=False)
            z += h
        return z
    zt = bukit(-7.4, 4.2, 7.4, 9.6, ((2.0, 'rumput'), (2.0, 'rumput'), (1.8, 'tanah')), 1)
    bukit(8.0, 8.4, 6.6, 5.8, ((1.8, 'tanah'), (1.6, 'koral')), 2)
    warna = ('kertas', 'plastik_biru', 'cat_putih', 'plastik_merah', 'bunga_kuning', 'plastik_hijau', 'cat_arang')
    for i in range(110):                                                     # sampah kecil di area terbuka
        a, q = rd.uniform(0, 6.28), rd.random() ** 0.5
        if i < 72:
            x, y, z = 8.0 + 4.2 * q * math.cos(a), 8.4 + 3.6 * q * math.sin(a), 3.4
        else:
            x, y, z = -7.4 + 2.6 * q * math.cos(a), 4.2 + 3.4 * q * math.sin(a), zt
        s = rd.uniform(0.13, 0.28)
        kotak(x - s, x + s, y - s, y + s, z - 0.05, z + rd.uniform(0.15, 0.45), warna[i % 7], bawah=False)
    # pipa gas metana di bukit tertutup
    for x, y, z in ((-11.4, 1.0, 2.0), (-3.6, 1.6, 2.0), (-10.0, 9.0, 2.0), (-7.4, 4.2, zt)):
        silinder(x, y, z, 0.13, 1.7, 'bunga_kuning', 6); serpih(kotak(x - 0.1, x + 0.4, y - 0.1, y + 0.1, z + 1.55, z + 1.75, 'bunga_kuning'))
    # ekskavator di puncak area terbuka
    x, y, z = 6.4, 6.8, 3.4
    for dx in (-0.8, 0.8):
        kotak(x + dx - 0.3, x + dx + 0.3, y - 1.3, y + 1.3, z, z + 0.6, GELAP, bawah=False)
    kotak(x - 1.0, x + 1.0, y - 0.8, y + 1.4, z + 0.7, z + 1.7, 'bunga_kuning'); kotak(x - 1.0, x - 0.1, y - 0.9, y + 0.3, z + 1.7, z + 2.7, GELAP)
    beam((x + 0.4, y - 0.6, z + 1.5), (x + 0.4, y - 3.0, z + 3.6), 0.35, 0.45, 'bunga_kuning'); beam((x + 0.4, y - 3.0, z + 3.6), (x + 0.4, y - 4.2, z + 1.2), 0.28, 0.36, 'bunga_kuning')
    kotak(x, x + 0.8, y - 4.6, y - 3.8, z + 0.5, z + 1.3, 'baja_hitam')
    # gedung pilah, jembatan timbang, kolam lindi
    G = (4.2, 14.8, -6.6, -0.4)
    massa(G, 0, 5.4, 'cat_hijau_sage'); pelana(G, 5.4, 16, 'atap_spandek', 'x', 0.45, 'cat_hijau_sage')
    for u in (2.4, 6.2):
        pintu_gulung(G, 'd', u, 0.1, 3.0, 3.6, 'aluminium', 'cat_putih', 0.9 if u < 3 else 0.0)
    papan(G, 'd', 4.4, 4.2, 6.4, 1.0, 'OLAH SAMPAH', 'plastik_hijau', 'cat_putih', 0.55, 0.55); jendela(G, 'd', 9.2, 1.1, 1.6, 1.3)
    kotak(-14.8, -8.4, -7.4, -5.6, 0, 0.5, 'beton_halus', bawah=False); lantai((-14.4, -8.8, -7.1, -5.9), 'cat_hijau_sage', 0.54)
    kotak(-1.5, 1.5, -14.6, -9.4, 0.08, 0.3, 'aluminium', bawah=False)
    J = (2.8, 5.4, -14.2, -11.8)
    massa(J, 0, 2.8, 'cat_putih'); pelat(J, 2.8, 0.18, 0.4, 'plastik_hijau'); jendela(J, 'i', 1.2, 1.0, 1.5, 1.2); jendela(J, 'd', 1.3, 1.0, 1.5, 1.2)
    # truk sampah
    kotak(-10.6, -9.0, -10.5, -8.6, 0.5, 2.5, 'plastik_hijau'); kotak(-8.9, -4.8, -10.6, -8.5, 0.8, 3.2, 'cat_hijau_sage'); bidang((-10.6, -9.0, -10.5, -8.6), 'i', 0.2, 1.7, 1.5, 2.3, 0.04, GELAP); bidang((-10.6, -9.0, -10.5, -8.6), 'd', 0.3, 1.2, 1.5, 2.3, 0.04, GELAP)
    for x in (-9.8, -7.4, -5.8):
        serpih(bidang2([[(x + 0.5 * math.cos(math.pi * i / 4), -10.64, 0.55 + 0.5 * math.sin(math.pi * i / 4)) for i in range(8)]], GELAP))
    pagar_kawat([(-2.8, -15.4), (-15.5, -15.4), (-15.5, 15.4), (15.5, 15.4), (15.5, -15.4), (2.8, -15.4)], 2.2, 4.4)
    for i, x in enumerate((-13.4, -9.2, -5.2, 8.6, 13.0)):
        pohon(x, -13.4, 5.6, 1.6, ('daun_hijau', 'daun_tua')[i % 2], i, 1, gumpalan=1)
    semak(-15.2, 15.2, 14.5, 15.2, h=1.2, m='daun_tua')


# ==================================================================== telekomunikasi

@aset('menara_bts', 'Menara BTS', U, 1, 1, 1_800_000_000, ('industrial',), ['sinyal', 'telekomunikasi'], el=12, az=24)
def menara_bts():
    pelataran(1, 1, 'koral')
    c, H = (0, 1.2), 35.4
    for a in range(4):
        x, y = c[0] + 3.0 * math.cos(math.radians(45 + 90 * a)), c[1] + 3.0 * math.sin(math.radians(45 + 90 * a))
        kotak(x - 0.5, x + 0.5, y - 0.5, y + 0.5, 0, 0.6, 'beton_halus', bawah=False)
    # belang merah putih: empat bagian bertumpuk
    n = 5
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        r = lambda t: 3.0 * (1 - t) ** 1.25 + 0.55
        rangka_menara(c, r(t0), r(t1), 0.5 + H * t0, 0.5 + H * t1, 2, ('plastik_merah', 'cat_putih')[i % 2], tebal=0.17, silang=True)
    # dua panggung antena sektoral dan antena gelombang mikro
    for z, k in ((26.5, 1.25), (32.4, 1.15)):
        prisma(poligon(6, k, 0, c), z, z + 0.16, 'baja_hitam', bawah=True)
        for i in range(6):
            a = math.radians(60 * i + 30)
            x, y = c[0] + (k + 0.25) * math.cos(a), c[1] + (k + 0.25) * math.sin(a)
            e, o = Vector((-math.sin(a), math.cos(a), 0)) * 0.2, Vector((math.cos(a), math.sin(a), 0)) * 0.16
            p = Vector((x, y, z - 0.9))
            v = [p + s * e + t * o + Vector((0, 0, h)) for h in (0, 2.3) for s, t in ((-1, -1), (-1, 1), (1, 1), (1, -1))]
            jala(v, [[0, 3, 2, 1][::-1], [4, 5, 6, 7][::-1], [0, 1, 5, 4][::-1], [1, 2, 6, 5][::-1], [2, 3, 7, 6][::-1], [3, 0, 4, 7][::-1]], 'cat_putih')
    for z, a in ((22.0, -90), (24.0, 20), (20.0, 160)):
        d = Vector((math.cos(math.radians(a)), math.sin(math.radians(a)), 0))
        e, o = Vector((-d.y, d.x, 0)), Vector((c[0], c[1], z)) + d * 0.95
        q = [2 * math.pi * i / 12 for i in range(12)]
        v = [o + d * t + e * (0.75 * math.cos(w)) + Vector((0, 0, 0.75 * math.sin(w))) for t in (0, 0.5) for w in q]
        jala(v, [[i, (i + 1) % 12, 12 + (i + 1) % 12, 12 + i] for i in range(12)] + [list(range(12, 24)), list(range(12))[::-1]], 'cat_putih', 40)
    silinder(*c, H + 0.4, 0.1, 6.0, 'baja_putih', 5, 0.03); kotak(c[0] - 0.22, c[0] + 0.22, c[1] - 0.22, c[1] + 0.22, H + 0.6, H + 1.1, 'plastik_merah')
    tangga_menara(c[0], c[1] - 0.4, 0.5, 12.0)
    # kabin peralatan, genset, lemari
    R = (3.4, 7.0, 2.2, 6.4)
    massa(R, 0.3, 3.1, 'cat_putih'); kotak(*susut(R, -0.2), 0, 0.3, 'beton_halus', bawah=False); pelat(R, 3.1, 0.2, 0.2, 'cat_abu')
    pintu(R, 'd', 1.0, 0.35, 0.95, 2.1, 'plastik_biru'); bidang(R, 'd', 2.1, 3.3, 1.6, 2.6, 0.05, 'aluminium')
    for i in range(3):
        kotak(-6.8 + i * 1.2, -5.8 + i * 1.2, 4.4, 5.4, 0.2, 2.1, ('cat_abu', 'cat_putih', 'cat_abu')[i], bawah=False); serpih(bidang((-6.8 + i * 1.2, -5.8 + i * 1.2, 4.4, 5.4), 'd', 0.2, 0.8, 0.5, 1.8, 0.04, 'aluminium'))
    kotak(3.8, 6.6, -2.4, -0.8, 0.2, 1.7, 'bunga_kuning', bawah=False); bidang((3.8, 6.6, -2.4, -0.8), 'd', 0.3, 1.5, 0.5, 1.4, 0.04, GELAP)
    pagar_kawat([(-1.4, -4.6), (-7.3, -4.6), (-7.3, 7.3), (7.3, 7.3), (7.3, -4.6), (1.4, -4.6)], 2.2, 2.9)
    papan((-1.4, 1.4, -4.7, -4.5), 'd', 1.4, 2.2, 2.8, 0.7, 'BTS', 'plastik_biru', 'cat_putih', 0.08, 0.6)
    for x in (-1.4, 1.4):
        tiang(x, -4.6, 0, 2.9, 0.18, 'baja_hitam')
    lantai((-7.4, 7.4, -7.4, -5.0), 'rumput'); lantai((-1.3, 1.3, -7.4, -4.6), 'paving', LT + 0.06)
    for i, x in enumerate((-6.2, -4.4, 4.4, 6.2)):
        perdu(x, -6.2, 0.65, ('daun_hijau', 'daun_muda')[i % 2], i, 0.1, None, 2 if i in (0, 3) else 1)
