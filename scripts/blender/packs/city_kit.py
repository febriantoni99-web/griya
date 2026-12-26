"""Alat bantu pack `city`: gedung bertingkat hemat segitiga. STABIL: jangan ubah tanda tangan fungsi, dipakai semua city_*.py.

KOORDINAT: meter, Z ke atas, depan = -Y, origin di tengah tapak (1 petak = 16 m).

R = (x0, x1, y0, y1)   massa persegi (denah).
s = sisi massa: 'd' depan (-Y), 'a' kanan (+X), 'b' belakang (+Y), 'i' kiri (-X). 'dabi' = semua sisi.
u = jarak sepanjang sisi dari kiri ke kanan bila dilihat dari LUAR, 0..panjang sisi.

ANGGARAN LOD2 (<= 900; 1x1 <= 500). lod.py membuang remah (< 2,2% ukuran aset) dan menyederhanakan bagian lepas > 12 segitiga
sampai kira-kira 12. Bidang (2) dan kotak (10-12) tidak bisa disederhanakan lagi. Jadi: jumlahkan segitiga semua bidang + kotak
yang lebih besar dari 2,2% ukuran aset, tambah ~14 per gumpal daun; hasilnya harus di bawah batas. LOD0 juga <= 5.600
(1x1 <= 3.100) karena LOD2 paling sedikit 16% LOD0. Pohon, teks, dan silinder boleh rinci: menyusut otomatis.
"""
import math
import random
import bpy
from mathutils import Matrix, Vector
import griya as g
from environment_kit import beam, put, raw  # noqa: F401  (diekspor ulang)

PETAK = 16.0
LT = 0.08            # tebal pelataran; bangunan boleh mulai dari z = 0
GELAP = 'plastik_hitam'


# ==================================================================== dasar

def tapak(w, d):
    """Setengah ukuran (hx, hy) tapak w x d petak yang boleh dipakai."""
    return w * PETAK / 2 - 0.2, d * PETAK / 2 - 0.2


def persegi(cx, cy, w, d):
    """R dari titik tengah dan ukuran."""
    return (cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2)


def susut(R, k, ky=None):
    """R mengecil k meter tiap sisi (negatif = membesar)."""
    ky = k if ky is None else ky
    return (R[0] + k, R[1] - k, R[2] + ky, R[3] - ky)


def _uv(co, n):
    if abs(n.z) > 0.95:
        return co.x, co.y
    e = Vector((-n.y, n.x, 0)).normalized()
    return co.dot(e), co.dot(n.cross(e))


def jala(verts, faces, m, halus=40, name='jala'):
    """Mesh bebas; arah muka mengikuti urutan titik (berlawanan jarum jam dari luar). UV 1 = 1 m, V ke atas."""
    return raw(verts, faces, [m], _uv, None, halus, name)


def bidang2(polys, m):
    """Banyak bidang lepas dalam satu objek. polys = [[titik3D, ...], ...], berlawanan jarum jam dari luar."""
    vs, fs = [], []
    for p in polys:
        fs.append(list(range(len(vs), len(vs) + len(p))))
        vs += p
    return jala(vs, fs, m)


def kotak(x0, x1, y0, y1, z0, z1, m, bawah=True, atas=True, sisi='dabi'):
    """Kotak tanpa bevel, 12 segitiga (10 tanpa bawah). sisi = muka tegak yang dibuat."""
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    f = [q for k, q in (('d', [0, 1, 5, 4]), ('a', [1, 2, 6, 5]), ('b', [2, 3, 7, 6]), ('i', [3, 0, 4, 7])) if k in sisi]
    if atas:
        f.append([4, 5, 6, 7])
    if bawah:
        f.append([3, 2, 1, 0])
    return jala(v, f, m)


def massa(R, z0, z1, m, atas=True):
    """Badan bangunan (tanpa muka bawah)."""
    return kotak(*R, z0, z1, m, bawah=False, atas=atas)


def rangka(R, s):
    """(titik asal, arah u, normal luar, panjang) sisi s dari massa R."""
    x0, x1, y0, y1 = R
    return {'d': (Vector((x0, y0, 0)), Vector((1, 0, 0)), Vector((0, -1, 0)), x1 - x0),
            'a': (Vector((x1, y0, 0)), Vector((0, 1, 0)), Vector((1, 0, 0)), y1 - y0),
            'b': (Vector((x1, y1, 0)), Vector((-1, 0, 0)), Vector((0, 1, 0)), x1 - x0),
            'i': (Vector((x0, y1, 0)), Vector((0, -1, 0)), Vector((-1, 0, 0)), y1 - y0)}[s]


def panjang(R, s):
    return rangka(R, s)[3]


def bidang(R, s, u0, u1, z0, z1, off, m):
    """Satu bidang tegak (2 segitiga) sejauh `off` di luar sisi s."""
    o, e, n, _ = rangka(R, s)
    up = Vector((0, 0, 1))
    return bidang2([[o + e * u + n * off + up * z for u, z in ((u0, z0), (u1, z0), (u1, z1), (u0, z1))]], m)


def balok(R, s, u0, u1, z0, z1, d0, d1, m, punggung=True):
    """Kotak menempel pada sisi s, dari d0 sampai d1 meter ke arah luar. punggung=False: tanpa muka dalam (10 segitiga)."""
    o, e, n, _ = rangka(R, s)
    up = Vector((0, 0, 1))
    v = [o + e * u + n * d + up * z for z in (z0, z1) for u, d in ((u0, d1), (u1, d1), (u1, d0), (u0, d0))]
    f = [[0, 1, 5, 4], [1, 2, 6, 5], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]]
    if punggung:
        f.append([2, 3, 7, 6])
    return jala(v, f, m)


def sirip(R, s, u, z0, z1, w, d, m, d0=0.0, atas=True):
    """Sirip/kolom tegak tanpa punggung (8 segitiga, 6 tanpa tutup atas), berpusat di u."""
    o, e, n, _ = rangka(R, s)
    up = Vector((0, 0, 1))
    v = [o + e * (u + a) + n * k + up * z for z in (z0, z1) for a, k in ((-w / 2, d0), (-w / 2, d), (w / 2, d), (w / 2, d0))]
    return jala(v, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6]] + ([[4, 5, 6, 7]] if atas else []), m)


def silinder(x, y, z, r, h, m, seg=10, r2=None):
    """Silinder tegak tanpa tutup bawah."""
    r2 = r if r2 is None else r2
    a = [2 * math.pi * i / seg for i in range(seg)]
    v = [(x + r * math.cos(t), y + r * math.sin(t), z) for t in a] + [(x + r2 * math.cos(t), y + r2 * math.sin(t), z + h) for t in a]
    f = [[i, (i + 1) % seg, seg + (i + 1) % seg, seg + i] for i in range(seg)] + [list(range(seg, 2 * seg))]
    return jala(v, f, m)


def tiang(x, y, z0, z1, w, m):
    """Kolom persegi tanpa tutup (8 segitiga)."""
    return kotak(x - w / 2, x + w / 2, y - w / 2, y + w / 2, z0, z1, m, bawah=False, atas=False)


# ==================================================================== poligon (menara tidak persegi)

def poligon(n, r, putar=0.0, c=(0, 0), ry=None):
    """n titik pada lingkaran/elips, berlawanan jarum jam."""
    ry = r if ry is None else ry
    return [(c[0] + r * math.cos(2 * math.pi * i / n + math.radians(putar)), c[1] + ry * math.sin(2 * math.pi * i / n + math.radians(putar))) for i in range(n)]


def putar_titik(pts, deg, c=(0, 0), skala=1.0):
    a, b = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return [(c[0] + ((x - c[0]) * a - (y - c[1]) * b) * skala, c[1] + ((x - c[0]) * b + (y - c[1]) * a) * skala) for x, y in pts]


def prisma(pts, z0, z1, m, pts2=None, atas=True, bawah=False, lepas=True):
    """Prisma poligon (berlawanan jarum jam). pts2 = penampang atas (boleh berputar/mengecil).
    lepas=True: tiap muka terpisah sehingga LOD tidak merusaknya; hitung 2 per sisi + tutup."""
    q, n = pts2 or pts, len(pts)
    polys = [[(*pts[i], z0), (*pts[(i + 1) % n], z0), (*q[(i + 1) % n], z1), (*q[i], z1)] for i in range(n)]
    if atas:
        polys.append([(*p, z1) for p in q])
    if bawah:
        polys.append([(*p, z0) for p in pts][::-1])
    if lepas:
        return bidang2(polys, m)
    vs = [(*p, z0) for p in pts] + [(*p, z1) for p in q]
    fs = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    if atas:
        fs.append(list(range(n, 2 * n)))
    if bawah:
        fs.append(list(range(n))[::-1])
    return jala(vs, fs, m)


# ==================================================================== fasad

def kisi(R, z0, n, fh, m, nx=0, ny=0, ambang=1.1, kolom=0.5, tebal=0.35, latar=GELAP, kaca='kaca_bening', m_kolom=None,
         sisi='dabi', per=1, mulion=0, m_mulion='baja_hitam', kolom_maju=0.0, bawah=True):
    """Fasad bertingkat: inti gelap, kaca, balok ambang tiap lantai, dan kolom tegak nx (depan/belakang) x ny (samping).
    n lantai setinggi fh mulai z0; ambang = tinggi pelat padat di dasar tiap lantai; kaca mengisi sisanya.
    nx/ny = jumlah bentang (0 = pita menerus). per = lantai per bidang kaca. mulion = garis tipis per bentang.
    kolom_maju > 0 = kolom menonjol. Mengembalikan z puncak (belum beratap; pakai atap_datar).
    Segitiga: 10 + 8n/per + 12n + 8(2(nx+1) + 2(ny+1))."""
    top, core = z0 + n * fh, susut(R, tebal)
    massa(core, z0, top, latar)
    for s in sisi:
        L = panjang(core, s)
        for i in range(0, n, per):
            a = z0 + i * fh + (ambang if per == 1 else 0)
            bidang(core, s, 0, L, a, min(top, z0 + (i + per) * fh), 0.1, kaca)
        k = nx if s in 'db' else ny
        if k:
            W = panjang(R, s)
            for j in range(k + 1):
                u = kolom / 2 + (W - kolom) * j / k
                sirip(R, s, u, z0, top, kolom, kolom_maju or 0.05, m_kolom or m, -tebal, kolom_maju > 0)
        if mulion:
            k = max(1, k) * mulion
            for i in range(n):
                a = z0 + i * fh + ambang
                for j in range(1, k):
                    if k > mulion and j % mulion == 0 and (nx if s in 'db' else ny):
                        continue
                    u = L * j / k
                    bidang(core, s, u - 0.06, u + 0.06, a, z0 + (i + 1) * fh, 0.16, m_mulion)
    for i in range(n):
        kotak(*R, z0 + i * fh, z0 + i * fh + ambang, m, bawah=bawah)
    return top


def tirai_kaca(R, z0, z1, latar=GELAP, kaca='kaca_bening', fh=0, sisi='dabi', atas=True):
    """Kotak kaca penuh: inti gelap + kaca; fh > 0 membagi kaca per tinggi fh."""
    core = susut(R, 0.1)
    massa(core, z0, z1, latar, atas)
    k = max(1, round((z1 - z0) / fh)) if fh else 1
    for s in sisi:
        for i in range(k):
            bidang(core, s, 0, panjang(core, s), z0 + (z1 - z0) * i / k, z0 + (z1 - z0) * (i + 1) / k, 0.1, kaca)


def jendela(R, s, u, z, w, h, bingkai='kayu_putih', kaca='kaca_bening', f=0.12, topi=None, kisi_n=0):
    """Jendela di atas dinding: bingkai, latar gelap, kaca (6 segitiga). u = tengah, z = ambang bawah. topi = material tritisan."""
    if bingkai:
        bidang(R, s, u - w / 2 - f, u + w / 2 + f, z - f, z + h + f, 0.04, bingkai)
    bidang(R, s, u - w / 2, u + w / 2, z, z + h, 0.07, GELAP)
    bidang(R, s, u - w / 2, u + w / 2, z, z + h, 0.10, kaca)
    for i in range(1, kisi_n):
        x = u - w / 2 + w * i / kisi_n
        serpih(bidang(R, s, x - 0.04, x + 0.04, z, z + h, 0.13, bingkai or 'baja_hitam'))
    if topi:
        balok(R, s, u - w / 2 - 0.25, u + w / 2 + 0.25, z + h + f, z + h + f + 0.12, 0, 0.7, topi, punggung=False)


def deret_jendela(R, s, n, z0, lantai, fh, w, h, ambang=0.9, bingkai='kayu_putih', tepi=0.8, topi=None, kaca='kaca_bening', lewati=(), kisi_n=0):
    """Kisi jendela n kolom x lantai pada sisi s. tepi = jarak dari ujung sisi. lewati = {(kolom, lantai)}."""
    L = panjang(R, s) - 2 * tepi
    for i in range(lantai):
        for j in range(n):
            if (j, i) not in lewati:
                jendela(R, s, tepi + L * (j + 0.5) / n, z0 + i * fh + ambang, w, h, bingkai, kaca, topi=topi, kisi_n=kisi_n)


def etalase(R, s, u0, u1, z0, z1, n=4, m='baja_hitam', pintu=None, isi=None):
    """Kaca toko: latar gelap, kaca, rangka. pintu = indeks daun yang menjadi pintu. isi = material pajangan rendah di balik kaca."""
    bidang(R, s, u0, u1, z0, z1, 0.03, GELAP)
    if isi:
        bidang(R, s, u0 + 0.2, u1 - 0.2, z0 + 0.15, z0 + (z1 - z0) * 0.42, 0.05, isi)
    bidang(R, s, u0, u1, z0, z1, 0.08, 'kaca_bening')
    halus = serpih if REMAH and REMAH < 0.5 else lambda q: q            # tapak 1x1: rangka hilang di LOD2
    for i in range(n + 1):
        u = u0 + (u1 - u0) * i / n
        halus(bidang(R, s, u - 0.05, u + 0.05, z0, z1, 0.12, m))
    for z in (z0, z1 - 0.12):
        bidang(R, s, u0, u1, z, z + 0.12, 0.13, m)
    if pintu is not None:
        w = (u1 - u0) / n
        u = u0 + w * (pintu + 0.5)
        halus(bidang(R, s, u - w / 2, u + w / 2, z0 + 2.15, z0 + 2.27, 0.14, m))
        for k in (-0.09, 0.09):
            serpih(bidang(R, s, u + k - 0.03, u + k + 0.03, z0 + 0.7, z0 + 1.5, 0.18, 'stainless'))


def pintu(R, s, u, z0, w=1.0, h=2.2, m='kayu_jati', bingkai='kayu_putih', daun=1):
    if bingkai:
        bidang(R, s, u - w / 2 - 0.1, u + w / 2 + 0.1, z0, z0 + h + 0.1, 0.04, bingkai)
    for i in range(daun):
        a = u - w / 2 + w * i / daun
        bidang(R, s, a + 0.02, a + w / daun - 0.02, z0, z0 + h, 0.07, m)


def pintu_gulung(R, s, u, z0, w, h, m='atap_spandek', bingkai='baja_hitam', buka=0.0):
    """Pintu gulung (rolling door). buka 0..1 memperlihatkan isi toko yang gelap."""
    bidang(R, s, u - w / 2 - 0.12, u + w / 2 + 0.12, z0, z0 + h + 0.35, 0.03, bingkai)
    if buka:
        bidang(R, s, u - w / 2, u + w / 2, z0, z0 + h * buka, 0.05, GELAP)
    bidang(R, s, u - w / 2, u + w / 2, z0 + h * buka, z0 + h, 0.06, m)
    k = min(5, max(2, round(h * (1 - buka) / 0.5)))
    for i in range(k):
        z = z0 + h * buka + h * (1 - buka) * i / k
        bidang(R, s, u - w / 2, u + w / 2, z, z + 0.05, 0.09, 'aluminium')


def pelat(R, z, h, keluar, m, bawah=True):
    """Pelat/lis mengelilingi massa, menonjol `keluar` meter (12 segitiga)."""
    return kotak(*susut(R, -keluar), z, z + h, m, bawah=bawah)


def balkon(R, s, u, z, w, d=1.5, m='cat_putih', rel='baja_hitam', tinggi=1.0, tanaman=None, pelat_h=0.2):
    """Balkon: lantai + pagar tiga sisi (10 segitiga; +10 bila bertanaman). z = lantai balkon. rel 'pejal' = pagar material m."""
    o, e, n, _ = rangka(R, s)
    a, c = o + e * (u - w / 2), o + e * (u + w / 2)
    up, z0 = Vector((0, 0, 1)), Vector((0, 0, z - pelat_h))
    rm = m if rel == 'pejal' else rel
    tinggi += pelat_h
    f = [a, a + n * d, c + n * d, c]
    bidang2([[p + Vector((0, 0, z)) for p in f], [p + z0 for p in f[::-1]]], m)
    q = [[a + n * d, c + n * d], [c + n * d, c], [a, a + n * d]]
    bidang2([[p + z0, k + z0, k + z0 + up * tinggi, p + z0 + up * tinggi] for p, k in q], rm)
    if tanaman:
        balok(R, s, u - w / 2 + 0.05, u + w / 2 - 0.05, z + tinggi * 0.4, z + tinggi + 0.25, d - 0.45, d + 0.18, tanaman, punggung=False)


def ac_dinding(R, s, u, z, m='cat_putih'):
    """Unit luar AC pada dinding."""
    balok(R, s, u - 0.34, u + 0.34, z, z + 0.58, 0, 0.36, m, punggung=False)
    o, e, n, _ = rangka(R, s)
    c = o + e * (u - 0.1) + n * 0.37 + Vector((0, 0, z + 0.3))
    bidang2([[c + e * (0.22 * math.cos(t)) + Vector((0, 0, 0.22 * math.sin(t))) for t in [2 * math.pi * i / 8 for i in range(8)]]], GELAP)


# ==================================================================== atap

def atap_datar(R, z, m, h=1.0, t=0.3, lantai='beton_halus', keluar=0.0, topi=None):
    """Dak beton + parapet keliling (26 segitiga; +24 dengan topi). z = permukaan dak. m = material parapet."""
    A, B = susut(R, -keluar), susut(R, t)
    v = lambda Q, zz: [(Q[0], Q[2], zz), (Q[1], Q[2], zz), (Q[1], Q[3], zz), (Q[0], Q[3], zz)]
    bidang2([v(B, z + 0.02)], lantai)

    def cincin(A, B, z0, z1, mm, dalam=True):
        a, b, c, d = v(A, z0), v(A, z1), v(B, z1), v(B, z0)
        p = []
        for i in range(4):
            j = (i + 1) % 4
            p += [[a[i], a[j], b[j], b[i]], [b[i], b[j], c[j], c[i]]] + ([[c[i], c[j], d[j], d[i]]] if dalam else [])
        bidang2(p, mm)
    cincin(A, B, z - (0.3 if keluar else 0), z + h, m)
    if topi:
        cincin(susut(A, -0.1), susut(B, 0.1), z + h, z + h + 0.12, topi)
    return z + 0.02


def tandon(x, y, z, r=0.8, h=1.7, m='plastik_biru', kaki=0.8):
    """Tandon air di atas dudukan."""
    if kaki:
        kotak(x - r * 0.8, x + r * 0.8, y - r * 0.8, y + r * 0.8, z, z + kaki, 'beton_ekspos', bawah=False)
    q, z0 = [2 * math.pi * i / 12 for i in range(12)], z + kaki
    v = [(x + k * math.cos(t), y + k * math.sin(t), zz) for k, zz in ((r, z0), (r, z0 + h), (r * 0.25, z0 + h + r * 0.3)) for t in q]
    jala(v, [[a * 12 + i, a * 12 + (i + 1) % 12, a * 12 + 12 + (i + 1) % 12, a * 12 + 12 + i] for a in (0, 1) for i in range(12)] + [list(range(24, 36))], m)


def ac_atap(x, y, z, w=2.4, d=1.6, h=1.5, kipas=2, m='baja_putih'):
    """Unit pendingin atap dengan kipas."""
    kotak(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + 0.15, z + 0.15 + h, m, bawah=False)
    for i in range(kipas):
        r, cx = min(d, w / kipas) * 0.38, x - w / 2 + w * (i + 0.5) / kipas
        serpih(bidang2([[(cx + r * math.cos(math.pi * k / 6), y + r * math.sin(math.pi * k / 6), z + 0.2 + h) for k in range(12)]], GELAP))


def rumah_tangga(x, y, z, w=3.2, d=3.6, h=2.7, m='cat_putih'):
    """Kepala tangga/lift di atap."""
    R = persegi(x, y, w, d)
    massa(R, z, z + h, m)
    pelat(R, z + h, 0.18, 0.25, 'beton_halus')
    pintu(R, 'd', w / 2, z, 0.95, 2.1, 'baja_hitam')


def antena(x, y, z, h, m='baja_putih', lampu=True, w=None):
    """Tiang antena meruncing dengan lampu peringatan."""
    w = w or max(0.12, h * 0.022)
    silinder(x, y, z, w, h, m, 6, w * 0.3)
    for k in (0.45, 0.7):
        kotak(x - w * 4, x + w * 4, y - w * 0.4, y + w * 0.4, z + h * k, z + h * k + w * 0.8, m)
    if lampu:
        kotak(x - w * 1.2, x + w * 1.2, y - w * 1.2, y + w * 1.2, z + h, z + h + w * 2.4, 'plastik_merah')


def piringan(x, y, z, r=1.6, arah=0.0, naik=40.0, m='baja_putih'):
    """Antena parabola. arah: 0 = menghadap depan, derajat."""
    prof = [(0.0, 0.0), (0.45, 0.06), (0.8, 0.2), (1.0, 0.36)]
    seg, vs, fs = 14, [(0, 0, 0)], []
    for q, h in prof[1:]:
        vs += [(r * q * math.cos(2 * math.pi * i / seg), r * q * math.sin(2 * math.pi * i / seg), r * h) for i in range(seg)]
    for i in range(seg):
        j = (i + 1) % seg
        fs.append([0, 1 + i, 1 + j])
        for k in range(len(prof) - 2):
            a = 1 + k * seg
            fs.append([a + i, a + seg + i, a + seg + j, a + j])
    dalam = jala(vs, fs, m, 80)
    luar = jala([(p[0] * 1.01, p[1] * 1.01, p[2] - 0.05) for p in vs], [f[::-1] for f in fs], m, 80)
    ujung = beam((0, 0, 0), (0, 0, r * 0.75), 0.08, 0.08, 'baja_hitam')
    T = Matrix.Translation((x, y, z + r * 0.95)) @ Matrix.Rotation(math.radians(arah), 4, 'Z') @ Matrix.Rotation(math.radians(90 - naik), 4, 'X')
    for o in (dalam, luar, ujung):
        o.matrix_world = T @ o.matrix_world
    silinder(x, y, z, r * 0.14, r * 0.95, 'beton_halus', 8)


def panel_surya(x, y, z, kolom=4, baris=2, w=1.1, d=1.9, m='kain_biru'):
    """Deret panel surya miring, menghadap depan."""
    for b in range(baris):
        yy = y + (b - (baris - 1) / 2) * (d + 0.7)
        c, s = d * 0.5 * 0.94, d * 0.5 * 0.34
        W = kolom * w / 2
        bidang2([[(x - W, yy - c, z + 0.3), (x + W, yy - c, z + 0.3), (x + W, yy + c, z + 0.3 + 2 * s), (x - W, yy + c, z + 0.3 + 2 * s)]], m)
        bidang2([[(x + W, yy + c, z), (x - W, yy + c, z), (x - W, yy + c, z + 0.29 + 2 * s), (x + W, yy + c, z + 0.29 + 2 * s)]], 'aluminium')
        for i in range(kolom + 1):
            u = x - W + i * w
            serpih(bidang2([[(u - 0.03, yy - c, z + 0.33), (u + 0.03, yy - c, z + 0.33), (u + 0.03, yy + c, z + 0.33 + 2 * s), (u - 0.03, yy + c, z + 0.33 + 2 * s)]], 'aluminium'))


def helipad(x, y, z, r=6.0):
    silinder(x, y, z, r, 0.5, 'beton_halus', 20)
    a = [2 * math.pi * i / 20 for i in range(20)]
    bidang2([[(x + r * k * math.cos(t), y + r * k * math.sin(t), z + 0.54) for k, t in ((0.78, a[i]), (0.9, a[i]), (0.9, a[(i + 1) % 20]), (0.78, a[(i + 1) % 20]))] for i in range(20)], 'bunga_kuning')
    for dx0, dx1, dy0, dy1 in ((-0.32, -0.2, -0.4, 0.4), (0.2, 0.32, -0.4, 0.4), (-0.2, 0.2, -0.06, 0.06)):
        bidang2([[(x + r * p, y + r * q, z + 0.55) for p, q in ((dx0, dy0), (dx1, dy0), (dx1, dy1), (dx0, dy1))]], 'cat_putih')


def pelana(R, z, deg, m='genteng_tanah', sumbu='x', luar=0.8, dinding='cat_putih', lis='kayu_putih', t=0.18):
    """Atap pelana di atas massa R. sumbu = arah bubungan. luar = teritisan. dinding = material segitiga ampig (None = terbuka).
    Mengembalikan z bubungan. 28 + 8 segitiga."""
    x0, x1, y0, y1 = R
    if sumbu == 'y':
        T = Matrix(((0, -1, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))    # (x', y') = (-y, x)
        a = (y0, y1, -x1, -x0)
    else:
        T, a = Matrix.Identity(4), (x0, x1, y0, y1)
    X0, X1, Y0, Y1 = a
    tn, c, run = math.tan(math.radians(deg)), (Y0 + Y1) / 2, (Y1 - Y0) / 2
    top, lo, A, B = z + run * tn, z - luar * tn, X0 - luar, X1 + luar
    obs = []
    for sg in (-1, 1):
        e = c + sg * (run + luar)
        v = [(A, e, lo), (B, e, lo), (B, c, top), (A, c, top), (A, e, lo - t), (B, e, lo - t), (B, c, top - t), (A, c, top - t)]
        f = [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [5, 6, 2, 1], [7, 4, 0, 3]]
        obs.append(jala(v, f if sg < 0 else [q[::-1] for q in f], m))
    obs.append(kotak(A - 0.03, B + 0.03, c - 0.16, c + 0.16, top - 0.06, top + 0.14, m, bawah=False))
    if dinding:
        obs.append(bidang2([[(X0, Y1, z - t), (X0, Y0, z - t), (X0, c, top - t)], [(X1, Y0, z - t), (X1, Y1, z - t), (X1, c, top - t)]], dinding))
    if lis:
        for x, k in ((A - 0.05, 1), (B + 0.05, -1)):
            for sg in (-1, 1):
                e, h = c + sg * (run + luar), t + 0.14
                q = [(x, e, lo - h), (x, c, top - h), (x, c, top + 0.04), (x, e, lo + 0.04)]
                obs.append(bidang2([q if k * sg > 0 else q[::-1]], lis))
    for o in obs:
        o.matrix_world = T @ o.matrix_world
    return top


def limas(R, z, deg, m='genteng_tanah', luar=1.0, lis='kayu_putih', plafon='kayu_putih', potong=None, jurai=True):
    """Atap limas/limasan di atas R dengan teritisan `luar`. potong = tinggi pemenggalan (untuk atap bertumpang).
    Mengembalikan (z puncak, R puncak)."""
    A = susut(R, -luar)
    tn = math.tan(math.radians(deg))
    lo = z - luar * tn * 0.6
    run = min(A[1] - A[0], A[3] - A[2]) / 2
    if potong:
        run = min(run, potong / tn)
    H, B = run * tn, susut(A, run)
    a = [(A[0], A[2], lo), (A[1], A[2], lo), (A[1], A[3], lo), (A[0], A[3], lo)]
    b = [(B[0], B[2], lo + H), (B[1], B[2], lo + H), (B[1], B[3], lo + H), (B[0], B[3], lo + H)]
    polys = []
    for i in range(4):
        j = (i + 1) % 4
        p = [a[i], a[j], b[j], b[i]]
        if (Vector(b[i]) - Vector(b[j])).length < 0.01:
            p = p[:3]
        polys.append(p)
    if potong:
        polys.append(b)
    bidang2(polys, m)
    if plafon:
        bidang2([[(x, y, lo - 0.2) for x, y, _ in a[::-1]]], plafon)
    if lis:
        bidang2([[(*a[i][:2], lo - 0.2), (*a[(i + 1) % 4][:2], lo - 0.2), a[(i + 1) % 4], a[i]] for i in range(4)], lis)
    if jurai:
        up = Vector((0, 0, 0.05))
        for i in range(4):
            beam(Vector(a[i]) + up, Vector(b[i]) + up, 0.3, 0.18, m)
        for i, j in ((0, 1), (1, 2)):
            if (Vector(b[i]) - Vector(b[j])).length > 0.05 and not potong:
                beam(Vector(b[i]) + up, Vector(b[j]) + up, 0.34, 0.24, m)
    return lo + H, B


def tenda(R, s, u0, u1, z, d=1.6, turun=0.7, warna=('kain_terakota', 'kain_putih'), lebar=0.6, lidah=0.3):
    """Kanopi kain bergaris miring pada sisi s."""
    o, e, n, _ = rangka(R, s)
    k = max(1, round((u1 - u0) / lebar))
    up = Vector((0, 0, 1))
    for c, m in enumerate(warna):
        p = []
        for i in range(c, k, len(warna)):
            a, b = u0 + (u1 - u0) * i / k, u0 + (u1 - u0) * (i + 1) / k
            q = [o + e * a + n * d + up * (z - turun), o + e * b + n * d + up * (z - turun), o + e * b + n * 0.05 + up * z, o + e * a + n * 0.05 + up * z]
            p += [q, [q[0] - up * lidah, q[1] - up * lidah, q[1], q[0]]]
        bidang2(p, m)


def kanopi(R, s, u0, u1, z, d=2.0, t=0.25, m='baja_hitam', tiang_m=None, lampu=True):
    """Kanopi datar; tiang_m = material dua tiang depan."""
    balok(R, s, u0, u1, z, z + t, 0, d, m)
    o, e, n, _ = rangka(R, s)
    if tiang_m:
        for u in (u0 + 0.25, u1 - 0.25):
            p = o + e * u + n * (d - 0.25)
            tiang(p.x, p.y, 0, z, 0.22, tiang_m)
    if lampu:
        a, b, c, f = o + e * (u0 + 0.4) + n * 0.4, o + e * (u1 - 0.4) + n * 0.4, o + e * (u1 - 0.4) + n * (d - 0.4), o + e * (u0 + 0.4) + n * (d - 0.4)
        bidang2([[Vector((p.x, p.y, z - 0.02)) for p in (a, b, c, f)]], 'lampu_hangat')


# ==================================================================== tulisan

def tulis(teks, tinggi, loc, m='cat_putih', rz=0.0, tebal=0.02):
    """Teks datar (tanpa sisi), tinggi = tinggi huruf besar, berpusat di loc, menghadap depan lalu diputar rz derajat."""
    cu = bpy.data.curves.new('teks', 'FONT')
    cu.body, cu.size, cu.align_x, cu.align_y = teks, tinggi / 0.7, 'CENTER', 'CENTER'
    cu.resolution_u, cu.offset = 2, tebal * tinggi
    t = bpy.data.objects.new('teks', cu)
    bpy.context.scene.collection.objects.link(t)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(t, do_unlink=True)
    if sum(p.normal.z * p.area for p in me.polygons) < 0:
        me.flip_normals()
    me.materials.clear()
    me.materials.append(g.mat(m))
    for p in me.polygons:
        p.material_index = 0
    g.uv_box(me)
    ys = [v.co.y for v in me.vertices]
    me.transform(Matrix.Translation((0, -(min(ys) + max(ys)) / 2, 0)))
    o = bpy.data.objects.new('teks', me)
    o.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
    bpy.context.scene.collection.objects.link(o)
    return serpih(o)


def lebar_teks(o):
    xs = [v.co.x for v in o.data.vertices]
    return max(xs) - min(xs)


def papan(R, s, u, z, w, h, teks, m='cat_arang', m_teks='cat_putih', d=0.25, isi=0.55, menyala=False):
    """Papan nama pada sisi s: kotak + teks. isi = tinggi huruf terhadap h, otomatis mengecil agar muat.
    menyala=True: lis lampu di bawah papan."""
    balok(R, s, u - w / 2, u + w / 2, z, z + h, 0, d, m, punggung=False)
    o, e, n, _ = rangka(R, s)
    p = o + e * u + n * (d + 0.04) + Vector((0, 0, z + h / 2))
    t = tulis(teks, h * isi, p, m_teks, math.degrees(math.atan2(e.y, e.x)))
    L = lebar_teks(t)
    if L > w * 0.92:
        t.data.transform(Matrix.Scale(w * 0.92 / L, 4))
    if menyala:
        balok(R, s, u - w / 2, u + w / 2, z - 0.1, z, 0, d + 0.05, 'lampu_hangat', punggung=False)
    return t


def totem(x, y, z, h, teks, m='cat_arang', m_teks='cat_putih', w=1.4, d=0.4):
    """Papan nama berdiri; teks tegak tersusun ke bawah, terlihat dari depan."""
    R = persegi(x, y, w, d)
    massa(R, z, z + h, m)
    k = len(teks)
    t = min(w * 0.62, (h - 0.8) / k * 0.78)
    for i, c in enumerate(teks):
        if c != ' ':
            tulis(c, t, (x, y - d / 2 - 0.04, z + h - 0.4 - (h - 0.8) * (i + 0.5) / k), m_teks)
    pelat(R, z + h, 0.12, 0.06, 'lampu_putih')


# ==================================================================== pelataran dan tanaman

def pelataran(w, d, m='paving', tepi='beton_halus', z=LT):
    """Pelat dasar seluas tapak w x d petak. Mengembalikan R tapak."""
    hx, hy = tapak(w, d)
    R = (-hx, hx, -hy, hy)
    kotak(*R, 0, z, tepi or m)
    if tepi:
        lantai(susut(R, 0.35), m, z + 0.02)
    return R


def lantai(R, m, z=LT + 0.03):
    """Bidang mendatar menghadap atas (2 segitiga). Beri selisih z >= 0,02 antarlapis."""
    return bidang2([[(R[0], R[2], z), (R[1], R[2], z), (R[1], R[3], z), (R[0], R[3], z)]], m)


def parkir(x0, x1, y0, y1, n, m='aspal', garis='cat_putih', z=LT + 0.03):
    """Petak parkir berderet sepanjang X, mobil masuk arah Y."""
    if m:
        lantai((x0, x1, y0, y1), m, z)
    for i in range(n + 1):
        x = x0 + 0.08 + (x1 - x0 - 0.16) * i / n
        lantai((x - 0.07, x + 0.07, y0 + 0.2, y1 - 0.2), garis, z + 0.02)


def undakan(R, s, u0, u1, z1, n=3, langkah=0.35, m='beton_halus'):
    """Anak tangga menuju lantai setinggi z1."""
    for i in range(n):
        balok(R, s, u0, u1, 0, z1 * (n - i) / (n + 1), 0, langkah * (i + 1), m, punggung=False)


def gumpal(r, loc, m='daun_hijau', skala=(1, 1, 0.8), rinci=1, acak=0.28, seed=0):
    """Gumpal daun; loc = pusat. rinci 0 = 20 segitiga, 1 = 80, 2 = 320."""
    import bmesh
    rd = random.Random(seed)
    acak = acak * 0.5 if rinci > 1 else acak        # tajuk rinci yang terlalu bergerigi tidak bisa disusutkan lod.py
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=rinci + 1, radius=1)      # Blender: 2 = 80, 3 = 320
    for v in bm.verts:
        k = 1 + acak * (rd.random() - 0.5) * 2 * 0.6
        v.co = Vector((v.co.x * r * skala[0] * k, v.co.y * r * skala[1] * k, v.co.z * r * skala[2] * k))
    me = bpy.data.meshes.new('gumpal')
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(58))
    g.uv_box(me)
    me.materials.append(g.mat(m))
    o = bpy.data.objects.new('gumpal', me)
    o.location = loc
    bpy.context.scene.collection.objects.link(o)
    return o


def pohon(x, y, h=6.0, r=2.0, m='daun_hijau', seed=1, rinci=1, z=0.0, gumpalan=3):
    """Pohon rindang. h = tinggi total, r = jari-jari tajuk. LOD2 kira-kira 8 + 14 x gumpalan."""
    rd = random.Random(seed)
    tk = h * 0.42
    silinder(x, y, z, 0.05 * h * 0.6, tk + r * 0.4, 'kulit_pohon', 6, 0.05 * h * 0.35)
    ch = h - tk
    gumpal(r * 0.86, (x, y, z + tk + ch * 0.5), m, (1, 1, ch * 0.46 / (r * 0.86)), rinci, seed=seed)
    warna = {'daun_hijau': 'daun_muda', 'daun_tua': 'daun_hijau'}.get(m, m)
    for i in range(gumpalan - 1):
        a = rd.uniform(0, 1) + 2 * math.pi * i / max(1, gumpalan - 1)
        q = r * 0.55
        gumpal(q, (x + math.cos(a) * r * 0.42, y + math.sin(a) * r * 0.42, z + tk + ch * rd.uniform(0.3, 0.62)), warna if i % 2 else m, (1, 1, 0.8), rinci, seed=seed + i + 7)


def palem(x, y, h=7.0, r=2.4, seed=1, z=0.0, daun=9, m='daun_hijau'):
    """Palem: batang ramping dan pelepah melengkung. Tajuk satu mesh (12 segitiga per pelepah) sehingga LOD bisa menyusutkannya."""
    rd = random.Random(seed)
    silinder(x, y, z, 0.2, h, 'kulit_pohon', 6, 0.12)
    o = Vector((x, y, z + h - 0.05))
    for warna, mulai in ((m, 0), ('daun_muda', 1)):
        vs, fs = [o], []
        for i in range(daun):
            if (i % 3 == 0) != (mulai == 1):
                continue
            a = 2 * math.pi * i / daun + rd.uniform(-0.2, 0.2)
            d, sd = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
            w, naik, e = r * 0.19, rd.uniform(0.25, 0.5), len(vs)
            for t, k in ((0.4, 1.0), (0.75, 0.8), (1.0, 0.12)):
                c = o + d * (r * t) + Vector((0, 0, r * (naik * math.sin(t * 2.2) - 0.62 * t * t)))
                vs += [c - sd * (w * k) - Vector((0, 0, w * k * 0.5)), c, c + sd * (w * k) - Vector((0, 0, w * k * 0.5))]
            fs += [[0, e, e + 1], [0, e + 1, e + 2]]
            for q in (0, 3):
                fs += [[e + q + j, e + q + 3 + j, e + q + 4 + j, e + q + 1 + j] for j in (0, 1)]
        jala(vs, fs, warna, 80)

def semak(x0, x1, y0, y1, z=LT, h=0.8, m='daun_hijau', pot=None):
    """Pagar hidup/bedeng berbentuk balok. pot = material bak tanam."""
    if pot:
        kotak(x0, x1, y0, y1, 0, z + h * 0.45, pot, bawah=False)
        i = 0.12
        return kotak(x0 + i, x1 - i, y0 + i, y1 - i, z + h * 0.45, z + h, m, bawah=False)
    return kotak(x0, x1, y0, y1, 0 if z < 1 else z, z + h, m, bawah=False)


def perdu(x, y, r=0.6, m='daun_hijau', seed=1, z=LT, pot=None, rinci=1):
    """Perdu bulat, boleh dalam pot."""
    if pot:
        silinder(x, y, z, r * 0.55, r * 0.9, pot, 10, r * 0.72)
        z += r * 0.8
    gumpal(r, (x, y, z + r * 0.6), m, (1, 1, 0.9), rinci, seed=seed)


def rumput_petak(R, m='rumput', z=LT + 0.04, tepi=None):
    if tepi:
        kotak(*R, 0, z + 0.06, tepi, bawah=False)
        return lantai(susut(R, 0.15), m, z + 0.09)
    return lantai(R, m, z)


def pagar(p, q, h=1.2, m='baja_hitam', dasar='cat_putih', hd=0.4, jarak=2.4):
    """Pagar lurus dari p ke q (x, y): tembok rendah, tiang, dan bilah mendatar."""
    p, q = Vector((*p, 0)), Vector((*q, 0))
    d = (q - p)
    beam(p + Vector((0, 0, hd / 2)), q + Vector((0, 0, hd / 2)), 0.2, hd, dasar)
    k = max(1, round(d.length / jarak))
    for i in range(k + 1):
        c = p + d * (i / k)
        tiang(c.x, c.y, hd, h, 0.12, dasar)
    for z in (0.45, 0.72, 1.0):
        zz = hd + (h - hd) * z - 0.06
        beam(p + Vector((0, 0, zz)), q + Vector((0, 0, zz)), 0.05, 0.08, m)


def lampu_taman(x, y, z=LT, h=3.6, m='baja_hitam'):
    silinder(x, y, z, 0.06, h, m, 6)
    kotak(x - 0.2, x + 0.2, y - 0.2, y + 0.2, z + h, z + h + 0.3, 'lampu_hangat')


def bangku(x, y, z=LT, w=1.6, rz=0.0, m='kayu_jati'):
    o = put([kotak(-w / 2, w / 2, -0.22, 0.22, 0.4, 0.48, m), kotak(-w / 2 + 0.1, -w / 2 + 0.22, -0.18, 0.18, 0, 0.4, 'beton_halus'),
             kotak(w / 2 - 0.22, w / 2 - 0.1, -0.18, 0.18, 0, 0.4, 'beton_halus')], (x, y, z), rz)
    return o


def meja_payung(x, y, z=LT, r=1.3, kain='kain_terakota', seg=8):
    """Meja kafe berpayung."""
    serpih(silinder(x, y, z, 0.05, 2.4, 'baja_putih', 4))
    serpih(silinder(x, y, z + 0.7, 0.45, 0.06, 'kayu_oak', 8))
    silinder(x, y, z + 2.15, r, 0.5, kain, seg, 0.04)
    for i in range(4):
        a = math.radians(45 + 90 * i)
        c = (x + 0.85 * math.cos(a), y + 0.85 * math.sin(a))
        k = min(0.2, (REMAH or 1) * 0.48)
        kotak(c[0] - k, c[0] + k, c[1] - k, c[1] + k, z + 0.05, z + 0.05 + 2 * k, 'kayu_oak')


def mobil(x, y, z=LT, rz=0.0, m='cat_putih', besar=False):
    """Mobil hiasan sangat sederhana (4,2 x 1,75 m), moncong ke depan (-Y). Kaca memakai plastik_hitam supaya tidak menyala."""
    L, W, H = (4.8, 1.85, 1.75) if besar else (4.2, 1.7, 1.45)
    o = []
    bd = [(-L / 2, 0.32), (L / 2, 0.32), (L / 2, H * 0.62), (-L * 0.2, H * 0.62), (-L / 2, H * 0.5)]
    vs = [(s * W / 2, yy, zz) for s in (-1, 1) for yy, zz in bd]
    n = len(bd)
    o.append(jala(vs, [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], m))
    a, b, c, d = -L * 0.22, L * (0.47 if besar else 0.4), -L * 0.05, L * (0.42 if besar else 0.22)
    w0, w1, z0, z1 = W * 0.46, W * 0.38, H * 0.62, H * 0.97
    v = [(-w0, a, z0), (w0, a, z0), (w0, b, z0), (-w0, b, z0), (-w1, c, z1), (w1, c, z1), (w1, d, z1), (-w1, d, z1)]
    o.append(jala(v, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], GELAP))
    o.append(lantai((-w1, w1, c, d), m, z1 + 0.01))
    for sx in (-1, 1):
        for sy in (-0.31, 0.31):
            o.append(serpih(bidang2([[(sx * (W / 2 + 0.03), L * sy + sx * 0.32 * math.cos(math.pi * i / 4), 0.33 + 0.32 * math.sin(math.pi * i / 4)) for i in range(8)]], GELAP)))
    o.append(bidang2([[(-W * 0.3, -L / 2 - 0.03, H * 0.24), (W * 0.3, -L / 2 - 0.03, H * 0.24), (W * 0.3, -L / 2 - 0.03, H * 0.33), (-W * 0.3, -L / 2 - 0.03, H * 0.33)]], GELAP))
    return put(o, (x, y, z), rz)


# ==================================================================== pendaftaran dan menara poligon

def aset(id, name, category, W, D, price, styles=('minimalis',), tags=(), el=24, az=32, **k):
    """Dekorator pendaftaran bangunan kota dengan tapak W x D petak dan anggaran sesuai docs/KOTA.md."""
    n = W * D
    daftar = g.asset(id, name, category, placement='ground', price=price, styles=list(styles), tags=[f'tapak:{W}x{D}', *tags], preview=False,
                     tri_budget=5000 if n == 1 else 7000 if n == 2 else 9000 if n <= 4 else 13000, colliders=False, thumb_el=el, thumb_az=az, **k)

    def deco(fn):
        def buat():
            global REMAH
            REMAH = 0.33 * max(W, D)
            try:
                fn()
            finally:
                REMAH = None
            _jangkar_otomatis(W, D)
        buat.__module__, buat.__name__ = fn.__module__, fn.__name__
        daftar(buat)
        return fn
    return deco


REMAH = None        # diisi aset(): ukuran serpihan yang pasti dibuang lod.py di LOD2 (< 2,2% ukuran aset)


def serpih(o, maks=None):
    """Pecah objek datar menjadi segitiga lepas < maks meter. Tampak sama di LOD0/LOD1 lalu hilang utuh di LOD2 (teks, roda, hiasan)."""
    maks = maks or REMAH
    if not maks:
        return o
    bpy.context.view_layer.update()
    me, polys, todo = o.data, [], []
    for p in me.polygons:                               # segi empat dipecah menjadi petak segi empat: separuh jumlah bagian lepas
        q = [me.vertices[i].co.copy() for i in p.vertices]
        if len(q) == 4:
            nu = math.ceil(max((q[1] - q[0]).length, (q[2] - q[3]).length) / (maks * 0.98))
            nv = math.ceil(max((q[3] - q[0]).length, (q[2] - q[1]).length) / (maks * 0.98))
            if nu == 1 or nv == 1 or nu * nv <= 16:
                P = lambda u, v: q[0].lerp(q[1], u).lerp(q[3].lerp(q[2], u), v)
                polys += [[P(i / nu, j / nv), P((i + 1) / nu, j / nv), P((i + 1) / nu, (j + 1) / nv), P(i / nu, (j + 1) / nv)] for i in range(nu) for j in range(nv)]
                continue
        todo += [[q[0], q[i], q[i + 1]] for i in range(1, len(q) - 1)] if len(q) < 5 else []
        if len(q) >= 5:
            c = sum(q, Vector()) / len(q)
            todo += [[c, q[i], q[(i + 1) % len(q)]] for i in range(len(q))]
    while todo:
        t = todo.pop()
        if max(max(p[k] for p in t) - min(p[k] for p in t) for k in range(3)) < maks:
            polys.append(t)
            continue
        i = max(range(3), key=lambda j: (t[j] - t[(j + 1) % 3]).length)
        a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]
        m = (a + b) / 2
        todo += [[a, m, c], [m, b, c]]
    n = bidang2(polys, me.materials[0].name[2:])
    n.matrix_world = o.matrix_world.copy()
    bpy.data.objects.remove(o, do_unlink=True)
    return n


def _jangkar_otomatis(W, D):
    """Luas tersembunyi di dalam pelat pelataran (z 0,01-0,07) untuk material yang hampir seluruhnya berupa benda kecil, supaya lod.py
    boleh membuang benda kecil itu di LOD2 (syaratnya: luas remah < 12% luas materialnya)."""
    bpy.context.view_layer.update()
    lo, hi, info = [1e9] * 3, [-1e9] * 3, []
    for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
        me, M = o.data, o.matrix_world
        co = [M @ v.co for v in me.vertices]
        root = list(range(len(co)))

        def cari(i):
            while root[i] != i:
                root[i] = root[root[i]]
                i = root[i]
            return i
        for e in me.edges:
            a, b = cari(e.vertices[0]), cari(e.vertices[1])
            if a != b:
                root[a] = b
        part = {}
        for p in me.polygons:
            q = part.setdefault((cari(p.vertices[0]), p.material_index), [0.0, 0, [1e9] * 3, [-1e9] * 3])
            q[0] += p.area
            q[1] += len(p.vertices) - 2
            for i in p.vertices:
                for k in range(3):
                    q[2][k], q[3][k] = min(q[2][k], co[i][k]), max(q[3][k], co[i][k])
        for (_, mi), (a, t, l, h) in part.items():
            info.append((me.materials[mi].name[2:], a, t, max(h[k] - l[k] for k in range(3))))
            for k in range(3):
                lo[k], hi[k] = min(lo[k], l[k]), max(hi[k], h[k])
    batas = 0.022 * max(hi[k] - lo[k] for k in range(3))
    total, kecil, tris = {}, {}, {}
    for m, a, t, e in info:
        total[m] = total.get(m, 0) + a
        if e < batas:
            kecil[m], tris[m] = kecil.get(m, 0) + a, tris.get(m, 0) + min(t, 12)
    hx, hy = tapak(W, D)
    i = 0
    for m, a in kecil.items():
        perlu = a / 0.11 - total[m]
        if perlu > 0 and tris[m] > 2:
            for _ in range(min(6, math.ceil(perlu / (4 * hx * hy)))):
                lantai((-hx + 0.1, hx - 0.1, -hy + 0.1, hy - 0.1), m, 0.012 + 0.055 * ((i * 0.618) % 1))
                i += 1


def besar(pts, k):
    """Poligon cembung digeser keluar k meter (sisi sejajar)."""
    n, out = len(pts), []
    for i in range(n):
        p, a, b = Vector(pts[i]), Vector(pts[i - 1]), Vector(pts[(i + 1) % n])
        d1, d2 = (p - a).normalized(), (b - p).normalized()
        n1, n2 = Vector((d1.y, -d1.x)), Vector((d2.y, -d2.x))
        h = n1 + n2
        out.append(tuple(p + h * (k / max(0.35, 1 + n1.dot(n2)))))
    return out


def garis_kisi(quad, nu, nv, w, m, maks=99.0, off=0.06, datar=True, tegak=True):
    """Garis rangka kaca di atas bidang quad (kiri bawah, kanan bawah, kanan atas, kiri atas dari luar).
    nu/nv = jumlah kolom/baris. Ruas dipecah <= maks meter; bila maks < 2,2% ukuran aset, garis hilang di LOD2."""
    a, b, c, d = (Vector(p) for p in quad)
    nrm = (b - a).cross(d - a)
    if nrm.length < 1e-6:
        nrm = (c - a).cross(d - a)
    nrm = nrm.normalized() * off
    P = lambda u, v: (a.lerp(b, u)).lerp(d.lerp(c, u), v) + nrm
    H, W = max((d - a).length, 0.01), max((b - a).length, (c - d).length, 0.01)
    polys = []
    if tegak:
        for i in range(1, nu):
            u, e, k = i / nu, w / W / 2, max(nv, math.ceil(H / maks)) if maks < 99 else 1
            for j in range(k):
                polys.append([P(u - e, j / k), P(u + e, j / k), P(u + e, (j + 1) / k), P(u - e, (j + 1) / k)])
    if datar:
        for j in range(1, nv):
            v, e, k = j / nv, w / H / 2, max(nu, math.ceil(W / maks)) if maks < 99 else 1
            for i in range(k):
                polys.append([P(i / k, v - e), P((i + 1) / k, v - e), P((i + 1) / k, v + e), P(i / k, v + e)])
    return bidang2(polys, m) if polys else None


def sisi_poligon(pts, z0, z1, pts2=None):
    """Daftar quad tiap sisi prisma, untuk garis_kisi()."""
    q, n = pts2 or pts, len(pts)
    return [[(*pts[i], z0), (*pts[(i + 1) % n], z0), (*q[(i + 1) % n], z1), (*q[i], z1)] for i in range(n)]


def menara_kaca(pts, z0, z1, pts2=None, latar='kain_biru', per=1, kaca='kaca_bening', atas=None):
    """Badan kaca poligon: kaca `per` ruas tegak + inti gelap 0,12 m di dalamnya. atas = material atap."""
    q = pts2 or pts
    L = lambda t: [(p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t) for p, r in zip(pts, q)]
    for i in range(per):
        prisma(L(i / per), z0 + (z1 - z0) * i / per, z0 + (z1 - z0) * (i + 1) / per, kaca, L((i + 1) / per), atas=False)
    prisma(besar(pts, -0.12), z0, z1 - 0.02, latar, besar(q, -0.12), atas=not atas)
    if atas:
        prisma(q, z1 - 0.05, z1, atas)


def sabuk(pts, z, h, m, keluar=0.25, atas=True, bawah=False):
    """Pelat/sabuk lantai poligon menonjol `keluar` meter: 2 segitiga per sisi + tutup (n-2) bila atas."""
    return prisma(besar(pts, keluar), z, z + h, m, atas=atas, bawah=bawah)

def jangkar(R, z0, z1, *bahan, n=1):
    """Bidang tersembunyi di DALAM badan pejal untuk tiap material (2n segitiga). lod.py hanya membuang remah bila luasnya
    < 12% luas materialnya; tanpa ini pot, AC, jemuran, dan perdu kecil bertahan di LOD2 dan menghabiskan anggaran."""
    x0, x1, y0, y1 = susut(R, 0.8)
    for i, m in enumerate(bahan):
        for k in range(n):
            y = y0 + (y1 - y0) * (i * n + k + 0.5) / (len(bahan) * n)
            bidang2([[(x0, y, z0 + 0.3), (x1, y, z0 + 0.3), (x1, y, z1 - 0.3), (x0, y, z1 - 0.3)]], m)