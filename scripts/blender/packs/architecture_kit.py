"""Kit pertukangan pack architecture: profil, kusen, daun, kaca, perangkat keras. Tidak mendaftarkan aset.

Konvensi (Blender): lebar = X, tinggi = Z, tebal dinding = Y, luar rumah = -Y.
D = setengah tebal kusen (dinding 0,15 + 0,01 tiap sisi). `buka` = +1 daun membuka ke dalam (+Y), -1 ke luar (-Y).
Daun ayun rata dengan muka kusen di sisi bukanya dan poros engsel berada PORO di luar muka itu,
sehingga daun setebal apa pun berputar 0..100 derajat tanpa menyentuh kusen (celah tepi = CELAH).
"""
import math
from types import SimpleNamespace as NS
from griya import *

D, PORO, CELAH, TAKIK = 0.085, 0.006, 0.003, 0.014


# ---------------------------------------------------------------- bentuk dasar

def acak_uv(ob):
    """Geser UV acak (berbenih per aset) agar serat kayu antar-bagian tidak kembar."""
    if ob.data.materials[0].name.startswith('M_kayu'):
        du, dv = random.random(), random.random()
        for q in ob.data.uv_layers.active.data:
            q.uv = (q.uv[0] + du, q.uv[1] + dv)
    return ob


def balok(size, loc=ZERO, material='kayu_jati', bevel=0.002, rot=ZERO, grain=None):
    """box() hemat: tirus satu segmen (44 tris)."""
    return acak_uv(box(size, loc, material, bevel=bevel, seg=1, rot=rot, grain=grain))


def pasak(r, h, loc, material, axis='z', seg=12, bevel=0.001):
    return cyl(r, h, loc, material, seg=seg, bevel=bevel, axis=axis)


def bingkai(w, h, profil, cx=0.0, z0=0.0, y=0.0, material='kayu_jati', sisi='LRTB'):
    """Profil disapu mengelilingi persegi w x h dengan sambungan gerung (miter).
    profil = poligon tertutup [(d, y)], d = jarak ke dalam dari tepi luar. Sisi yang tidak disebut dibiarkan terbuka."""
    out, n = [], len(profil)
    for s in sisi:
        ring = []
        for e in (0, 1):
            for d, py in profil:
                if s in 'LR':
                    z = (d if 'B' in sisi else 0) if e == 0 else h - (d if 'T' in sisi else 0)
                    ring.append(((-1 if s == 'L' else 1) * (w / 2 - d), py, z))
                else:
                    x = -w / 2 + (d if 'L' in sisi else 0) if e == 0 else w / 2 - (d if 'R' in sisi else 0)
                    ring.append((x, py, h - d if s == 'T' else d))
        faces = [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        out.append(acak_uv(mesh(ring, faces, (cx, y, z0), material)))
    return out


def persegi_berundak(w, h, undak, cx=0.0, z0=0.0, y=0.0, material='kayu_jati'):
    """Papan persegi berundak. undak = [(sisip, y)] dari muka depan ke muka belakang; ujung ditutup rata."""
    v, f = [], []
    for d, py in undak:
        a, b = w / 2 - d, h / 2 - d
        v += [(-a, py, h / 2 - b), (a, py, h / 2 - b), (a, py, h / 2 + b), (-a, py, h / 2 + b)]
    for k in range(len(undak) - 1):
        f += [(4 * k + i, 4 * k + (i + 1) % 4, 4 * k + 4 + (i + 1) % 4, 4 * k + 4 + i) for i in range(4)]
    f += [(0, 1, 2, 3), tuple(range(4 * len(undak) - 4, 4 * len(undak)))]
    return acak_uv(mesh(v, f, (cx, y, z0), material))


def panel_timbul(w, h, cx, z0, y=0.0, t=0.036, material='kayu_jati', lebar=0.045):
    """Panel berundak dua muka: lidah tipis, lereng, bidang timbul."""
    tepi, muka = 0.006, t / 2 - 0.004
    k = min(lebar, w * 0.28, h * 0.28)
    sisi = [(0, tepi), (0.016, tepi), (0.018, tepi + 0.003), (k, muka - 0.002), (k + 0.003, muka)]
    return persegi_berundak(w, h, [(d, -q) for d, q in reversed(sisi)] + sisi, cx, z0, y, material)


def lis_panel(w, h, cx, z0, y=0.0, t=0.036, material='kayu_jati', lebar=0.014, dalam=0.006):
    """Lis profil dua muka di tepi dalam rangka daun; menjepit panel atau kaca (setengah tebal `dalam`)."""
    a = t / 2 - 0.001
    m = [(0, a), (0.003, a), (0.005, a - 0.003), (lebar * 0.75, a - 0.005), (lebar, dalam + 0.002), (lebar, dalam)]
    return bingkai(w, h, [(d, -q) for d, q in m] + list(reversed(m)), cx, z0, y, material)


def lembar_kaca(w, h, cx, z0, y=0.0, material='kaca_bening', t=0.006):
    """Kaca bertebal; masuk 6 mm ke alur di setiap sisi."""
    return box((w + 0.012, t, h + 0.012), (cx, y, z0 - 0.006), material, bevel=0)


# ---------------------------------------------------------------- kusen dan daun

def kusen(w, h, f=0.055, t_daun=0.04, buka=1, material='kayu_jati', bawah=False, hias=True):
    """Kusen bertakik tepat w x h. Mengembalikan ukuran untuk daun:
    lx = setengah lebar takik, atas/dasar = batas z takik, yd = sumbu tebal daun, py = poros engsel, muka = bidang muka daun sisi buka."""
    henti = D - t_daun - CELAH
    depan = [(f - 0.014, -D), (f - 0.012, -D + 0.006), (f - 0.004, -D + 0.008), (f, -D + 0.016)] if hias else [(f - 0.003, -D), (f, -D + 0.003)]
    p = [(0, -D)] + depan + [(f, henti), (f - TAKIK, henti), (f - TAKIK, D - 0.002), (f - TAKIK - 0.002, D), (0, D)]
    bingkai(w, h, [(d, q * buka) for d, q in p], material=material, sisi='LRTB' if bawah else 'LRT')
    return NS(w=w, h=h, f=f, t=t_daun, buka=buka, lx=w / 2 - f + TAKIK, atas=h - f + TAKIK, dasar=f - TAKIK if bawah else 0.018,
              yd=buka * (D - t_daun / 2), py=buka * (D + PORO), muka=buka * D)


def ambang(k, material='granit_abu', t=0.012):
    """Ambang lantai di antara tiang kusen."""
    return prism([(-D + 0.004, 0), (D - 0.004, 0), (D - 0.004, t - 0.006), (D - 0.016, t), (-D + 0.016, t), (-D + 0.004, t - 0.006)],
                 k.w - 2 * k.f + 0.01, material=material, plane='yz', bevel=0)


def ambang_jendela(w, material='kayu_jati', maju=0.035, t=0.028):
    """Ambang luar miring dengan alur tetes air; menjorok ke -Y."""
    return prism([(-D + 0.01, 0.004), (-D - maju + 0.012, 0.004), (-D - maju + 0.012, 0.008), (-D - maju + 0.007, 0.008), (-D - maju + 0.007, 0),
                  (-D - maju, 0), (-D - maju, t - 0.010), (-D - maju + 0.003, t - 0.007), (-D + 0.01, t)], w, material=material, plane='yz', bevel=0)


def rangka_daun(x0, x1, z0, z1, y, t, tiang, palang, material='kayu_jati'):
    """Tiang menerus + palang [(z, tinggi)] dari bawah ke atas. Mengembalikan (parts, bukaan[(cx, z, w, h)])."""
    cx, wi = (x0 + x1) / 2, x1 - x0 - 2 * tiang
    p = [balok((tiang, t, z1 - z0), (x, y, z0), material, grain=2) for x in (x0 + tiang / 2, x1 - tiang / 2)]
    p += [balok((wi, t, a), (cx, y, z), material, grain=0) for z, a in palang]
    lub = [(cx, a[0] + a[1], wi, b[0] - a[0] - a[1]) for a, b in zip(palang, palang[1:])]
    return p, lub


def daun_ayun(nama, parts, px, k, sx, sudut=95):
    """Daun berporos tegak di x = px. sx = +1 bila daun memanjang ke +X dari engsel."""
    return moving(nama, parts, (px, k.py, 0), axis=(0, 0, 1), range=(0, sudut * sx * k.buka))


def engsel(px, k, zs, sx, material='stainless', tinggi=0.09):
    """Engsel kupu: laras pada poros (diam), pelat kusen (diam); mengembalikan pelat daun untuk ikut bergerak."""
    r, h, g = 0.0065, tinggi, 0.0006
    prof = [(0, -0.003), (0.004, -0.002), (0.005, 0), (r, 0.001)]
    for i in (1, 2):
        prof += [(r, h * i / 3 - g), (r - 0.0015, h * i / 3 - g), (r - 0.0015, h * i / 3 + g), (r, h * i / 3 + g)]
    prof += [(r, h - 0.001), (0.005, h), (0.004, h + 0.002), (0, h + 0.003)]
    out = []
    for z in zs:
        lathe(prof, (px, k.py, z), material, seg=8)
        b = min(0.034, k.t - 0.004)
        y = k.buka * (D - 0.001 - b / 2)
        box((0.0012, b, h), (px + sx * 0.0006, y, z), material, bevel=0)
        out.append(box((0.0012, b, h), (px + sx * (CELAH - 0.0005), y, z), material, bevel=0))
    return out


def engsel_atas(k, z, xs, material='stainless', lebar=0.07):
    """Engsel jendela jungkit: poros mendatar di atas daun."""
    out = []
    for x in xs:
        cyl(0.0055, lebar, (x, k.py, z), material, seg=10, bevel=0.001, axis='x')
        for dx in (-1, 1):
            pasak(0.0068, 0.004, (x + dx * lebar / 2, k.py, z), material, 'x', 10)
        y = k.buka * (D - 0.013)
        box((lebar, 0.024, 0.0012), (x, y, z - 0.0013), material, bevel=0)
        out.append(box((lebar, 0.024, 0.0012), (x, y, z - CELAH - 0.0003), material, bevel=0))
    return out


# ---------------------------------------------------------------- perangkat keras (s = arah normal muka, +1/-1 pada Y)

def handel_tuas(x, y, z, s, dx, material='kuningan', pelat=(0.042, 0.2), kunci=True):
    """Tuas dengan pelat panjang. y = bidang muka daun, dx = arah tuas."""
    p = [balok((pelat[0], 0.005, pelat[1]), (x, y + s * 0.0025, z - pelat[1] * 0.62), material, bevel=0.0018),
         pasak(0.014, 0.010, (x, y + s * 0.009, z), material, 'y', 14),
         pasak(0.0085, 0.036, (x, y + s * 0.028, z), material, 'y', 12)]
    yy = y + s * 0.046
    p.append(tube([(x - dx * 0.010, yy, z), (x, yy, z), (x + dx * 0.03, yy, z + 0.001), (x + dx * 0.07, yy, z + 0.002), (x + dx * 0.105, yy - s * 0.002, z - 0.001),
                   (x + dx * 0.118, yy - s * 0.009, z - 0.004)], 0.008, material, seg=8, radii=[0.007, 0.0095, 0.0085, 0.0075, 0.007, 0.0055]))
    if kunci:
        zk = z - 0.078
        p += [pasak(0.0085, 0.004, (x, y + s * 0.0065, zk), 'stainless', 'y', 12), balok((0.002, 0.002, 0.009), (x, y + s * 0.0083, zk - 0.0045), 'baja_hitam', bevel=0)]
    return p


def handel_tarik(x, y, z0, z1, s, material='kuningan', r=0.011, jarak=0.055):
    """Handel tarik panjang dengan dua dudukan dan cincin."""
    yy = y + s * jarak
    p = [cyl(r, z1 - z0, (x, yy, z0), material, seg=12, bevel=0.004)]
    for z in (z0 + 0.07, z1 - 0.07):
        p += [pasak(0.008, jarak, (x, y + s * jarak / 2, z), material, 'y', 10), pasak(0.017, 0.006, (x, y + s * 0.003, z), material, 'y', 14),
              pasak(r + 0.003, 0.020, (x, yy, z - 0.010), material, 'z', 12)]
    return p


def knop(x, y, z, s, material='stainless'):
    """Knop bulat dengan roset."""
    prof = [(0, 0), (0.031, 0), (0.031, 0.003), (0.026, 0.008), (0.012, 0.011), (0.0105, 0.026), (0.018, 0.031), (0.0255, 0.040), (0.0265, 0.050), (0.022, 0.058), (0.012, 0.061), (0, 0.061)]
    return [lathe(prof, (x, y, z), material, seg=16, rot=(-90 * s, 0, 0), smooth=50)]


def gerendel(x, y, z0, panjang, s, material='kuningan', ujung=1, melintang=False):
    """Gerendel geser. Batang tegak (atau sepanjang X bila melintang) keluar 12 mm di `ujung` (+1/-1)."""
    out = [balok((0.026, 0.003, panjang), (0, s * 0.0015, 0), material, bevel=0.001), pasak(0.0048, panjang, (0, s * 0.009, ujung * 0.012), material, 'z', 8)]
    out += [balok((0.020, 0.012, 0.010), (0, s * 0.009, z), material, bevel=0.002) for z in (0.008, panjang * 0.5, panjang - 0.018)]
    out += [pasak(0.004, 0.016, (0, s * 0.020, panjang * 0.3), material, 'y', 8), pasak(0.007, 0.006, (0, s * 0.029, panjang * 0.3), material, 'y', 10)]
    for o in out:
        if melintang:
            o.rotation_euler, o.location = (0, math.radians(90), 0), (o.location.z, o.location.y, 0)
        shift(o, (x, y, z0))
    return out


def rambuncis(x, y, z, s, material='kuningan'):
    """Pengunci jendela: dudukan, poros, dan lidah melengkung."""
    return [balok((0.052, 0.003, 0.022), (x, y + s * 0.0015, z - 0.011), material, bevel=0.001), pasak(0.008, 0.014, (x, y + s * 0.009, z), material, 'y', 10),
            tube([(x - 0.012, y + s * 0.016, z - 0.004), (x, y + s * 0.017, z), (x + 0.03, y + s * 0.018, z + 0.006), (x + 0.062, y + s * 0.022, z + 0.004), (x + 0.078, y + s * 0.026, z - 0.002)],
                 0.0045, material, seg=6, radii=[0.004, 0.0065, 0.005, 0.005, 0.006])]


def hak_angin(x0, x1, y, z, s, material='kuningan'):
    """Hak angin (penahan jendela) terlipat mendatar pada palang bawah daun."""
    return [pasak(0.006, 0.012, (x0, y + s * 0.006, z), material, 'y', 8),
            tube([(x0, y + s * 0.011, z), (x1 - 0.012, y + s * 0.011, z), (x1, y + s * 0.011, z - 0.006), (x1, y + s * 0.011, z - 0.016)], 0.0028, material, seg=6)]


# ---------------------------------------------------------------- pengisi daun

def krepyak(w, z0, z1, cx, y, n, material='kayu_jati', bilah=0.05, t=0.008, sudut=40):
    """Jalusi: n bilah miring, sisi luar (-Y) lebih rendah agar air tidak masuk."""
    p = (z1 - z0) / n
    c, s = math.cos(math.radians(sudut)), math.sin(math.radians(sudut))
    return [balok((w, bilah, t), (cx, y + s * t / 2, z0 + p * (i + 0.5) - c * t / 2), material, bevel=0.0015, rot=(sudut, 0, 0), grain=0) for i in range(n)]


def kisi_wajik(w, h, cx, z0, y, nx, nz, material='kayu_jati', lebar=0.016, t=0.022, kancing=None):
    """Kisi belah ketupat (wajik) nx x nz memenuhi persegi; ujung bilah masuk ke lis. Garis: z/b = arah * x/a + c."""
    a, b, out = w / nx, h / nz, []
    ang = math.degrees(math.atan2(b, a))
    for arah in (1, -1):
        for c in range(-nx, nz + nx + 1):
            q = {(round(x, 5), round((arah * x / a + c) * b, 5)) for x in (0, w)}
            q |= {(round((z / b - c) * a * arah, 5), round(z, 5)) for z in (0, h)}
            q = sorted(p for p in q if -1e-4 <= p[0] <= w + 1e-4 and -1e-4 <= p[1] <= h + 1e-4)
            if len(q) < 2 or math.dist(q[0], q[-1]) < 0.03:
                continue
            (xa, za), (xb, zb) = q[0], q[-1]
            m = balok((math.dist(q[0], q[-1]), t if arah > 0 else t - 0.003, lebar), ZERO, material, bevel=0.0025, grain=0)
            m.data.transform(Matrix.Rotation(math.radians(-ang * arah), 4, 'Y') @ Matrix.Translation((0, 0, -lebar / 2)))
            m.location = (cx - w / 2 + (xa + xb) / 2, y, z0 + (za + zb) / 2)
            out.append(m)
    if kancing:
        for i in range(1, 2 * nx):
            for j in range(1, 2 * nz):
                if (i + j) % 2 == 0:
                    out += [lathe([(0.012, 0), (0.009, 0.005), (0, 0.007)], (cx - w / 2 + i * a / 2, y + s * t / 2, z0 + j * b / 2), kancing, seg=6,
                                  rot=(-90 * s, 0, 0)) for s in (-1, 1)]
    return out

def piramida(w, h, cx, z, y, s, tinggi=0.008, material='kayu_jati'):
    """Ukiran belah ketupat timbul berundak, menghadap s."""
    a, b, k = w / 2, h / 2, 0.72
    v = [(a, 0, 0), (0, 0, b), (-a, 0, 0), (0, 0, -b)]
    v += [(x * 1, s * tinggi * 0.45, q * 1) for x, _, q in [(p[0] * 0.94, 0, p[2] * 0.94) for p in v]]
    v += [(p[0] * k, s * tinggi * 0.45, p[2] * k) for p in v[:4]] + [(0, s * tinggi, 0)]
    f = [(3, 2, 1, 0)] + [(o + i, o + (i + 1) % 4, o + 4 + (i + 1) % 4, o + 4 + i) for o in (0, 4) for i in range(4)] + [(8 + i, 8 + (i + 1) % 4, 12) for i in range(4)]
    return mesh(v, f, (cx, y, z), material, smooth=5)


def papan(w, h, cx, z0, y, n, t, material, tegak=True, bevel=0.003):
    """Bidang papan berjajar dengan alur V. tegak=False: papan mendatar."""
    if tegak:
        return [balok((w / n, t, h), (cx - w / 2 + w / n * (i + 0.5), y, z0), material, bevel=bevel, grain=2) for i in range(n)]
    return [balok((w, t, h / n), (cx, y, z0 + h / n * i), material, bevel=bevel, grain=0) for i in range(n)]


# ---------------------------------------------------------------- aluminium geser

REL = 0.026  # jarak sumbu rel ke tengah kusen


def kusen_geser(w, h, f, material, bawah=True):
    """Kusen aluminium dua alur. sisi depan rel = -REL, belakang = +REL; kedalaman alur 14 mm."""
    g, a, m = f - TAKIK, 0.005, 0.047
    p = [(0, -D), (f - 0.003, -D), (f, -D + 0.003), (f, -m), (g, -m), (g, -a), (f, -a), (f, a), (g, a), (g, m), (f, m), (f, D - 0.003), (f - 0.003, D), (0, D)]
    bingkai(w, h, p, material=material, sisi='LRTB' if bawah else 'LRT')
    return NS(w=w, h=h, f=f, lx=w / 2 - g, atas=h - g, dasar=g)


def daun_geser(x0, x1, z0, z1, y, tiang, atas, bawah, material, kaca='kaca_bening', t=0.036):
    """Daun rangka aluminium: rangka berprofil gerung, karet kaca, kaca."""
    cx, w, h = (x0 + x1) / 2, x1 - x0, z1 - z0
    p, _ = rangka_daun(x0, x1, z0, z1, y, t, tiang, [(z0, bawah), (z1 - atas, atas)], material)
    wi, hi, zi = w - 2 * tiang, h - atas - bawah, z0 + bawah
    q = t / 2 - 0.006
    p += bingkai(wi, hi, [(0, -q), (0.004, -q), (0.009, -0.007), (0.009, 0.007), (0.004, q), (0, q)], cx, zi, y, material)
    p += bingkai(wi - 0.018, hi - 0.018, [(-0.001, -0.006), (0.004, -0.004), (0.004, 0.004), (-0.001, 0.006)], cx, zi + 0.009, y, 'karet_hitam')
    p.append(lembar_kaca(wi - 0.018, hi - 0.018, cx, zi + 0.009, y, kaca))
    return p


def lewat(jarak=0.6):
    """Titik melintas di kedua sisi pintu."""
    interact('lewat', 'open_door', (0, -jarak, 0), 180, 'stand')
    interact('lewat_dalam', 'open_door', (0, jarak, 0), 0, 'stand')

def collider_tiang(w, h, f):
    """Collider pintu hanya pada tiang kusen, lubangnya bebas dilewati."""
    for s in (-1, 1):
        collider((f, 2 * D, h), (s * (w / 2 - f / 2), 0, 0))
