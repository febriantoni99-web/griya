"""
Aksesori tokoh. Origin = titik pasang pada tubuh (bukan alas), ukuran untuk warga_dewasa_pria; karakter lain memakai `scale` di
assets/metadata/wearable-mounts.json (dibuat scripts/blender/wearable-mounts.mjs). Depan = -Y, kiri tokoh = +X.

- kepala : puncak rongga topi. Rongga memuat tengkorak dan rambut pendek: setengah lebar 0,093, setengah dalam 0,113 pada z = -0,085.
- wajah  : tengah kedua mata.                - tangan : titik genggam tangan kanan; gagang memanjang pada sumbu Y (arah kepalan).
- punggung: permukaan punggung setinggi tulang chest; benda ke +Y, tali melingkar ke depan.
- dada   : permukaan dada depan, 0,10 m di atas tulang chest.
"""
import math

from mathutils import Matrix, Vector

import griya as g
from environment_kit import raw
from griya import box, cyl, lathe, mesh, prism, sphere, tube
from vehicle_kit import text

RED, BLUE, GREEN, WHITE, DARK = 'plastik_merah', 'plastik_biru', 'plastik_hijau', 'plastik_putih', 'plastik_hitam'
YELLOW, GOLD, STEEL = 'bunga_kuning', 'kuningan', 'stainless'
SX, RY = .82, .113          # perbandingan lebar kepala, setengah dalam rongga
UV = lambda c, _n: (c.x + c.y, c.z)


def wear(id, name, category, price, **k):
    k.setdefault('thumb_az', 32)
    k.setdefault('thumb_el', 14)
    return g.asset(id, name, category, placement='ground', price=price, tags=['aksesori'], tri_budget=1200, colliders=False, **k)


def oval(prof, m, sx=SX, seg=18, loc=(0, 0, 0), smooth=50):
    """Benda putar lonjong mengikuti kepala; radius profil = arah depan-belakang."""
    o = lathe(prof, loc, m, seg=seg, smooth=smooth)
    o.data.transform(Matrix.Diagonal((sx, 1, 1, 1)))
    return o


def dome(top=.012, r=RY + .004, low=-.085, n=5, skip=0):
    """Profil batok dari bibir ke puncak."""
    return [(r * math.sqrt(max(0, 1 - (i / n) ** 2.3)), low + (top - low) * i / n) for i in range(skip, n)] + [(0, top)]


def peak(m, r=RY + .004, z=-.083, ext=.075, half=62, drop=.018, n=10, sx=SX, back=False, t=.004):
    """Lidah topi di depan (atau tengkuk), dua muka."""
    vs, fs, d = [], [], 1 if back else -1
    for i in range(n + 1):
        a = math.radians(-half + 2 * half * i / n)
        k = max(0, math.cos(a * 90 / half)) ** .55
        x, y = math.sin(a), math.cos(a)
        for e, dz in ((0, 0), (ext * k * .55, -drop * k * .35), (ext * k, -drop * k)):
            vs.append((x * (r * sx + e * .35), d * (y * r + e), z + dz))
    m0 = len(vs)
    vs += [(x, y, zz - t) for x, y, zz in vs]
    for i in range(n):
        for j in range(2):
            q = [i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3]
            fs += [q, [v + m0 for v in q[::-1]]]
        e = [i * 3 + 2, i * 3 + 2 + m0, i * 3 + 5 + m0, i * 3 + 5]
        fs.append(e)
    return mesh(vs, fs, material=m, smooth=50)


def ribbon(pts, w, m, c=(0, .115), closed=False, off=0.0):
    """Pita selebar w mengikuti titik; muka menghadap keluar dari sumbu tubuh c (x, y)."""
    P = [Vector(p) for p in pts]
    n, vs, fs = len(P), [], []
    for i, p in enumerate(P):
        t = (P[(i + 1) % n] if closed or i < n - 1 else p) - (P[i - 1] if closed or i else p)
        nr = Vector((p.x - c[0], p.y - c[1], 0))
        t.normalize()
        if nr.length < 1e-4:
            nr = Vector((0, -1, 0))
        nr = (nr.normalized() + Vector((0, 0, max(0, (p.z - .12) * 14)))).normalized()
        s = t.cross(nr).normalized()
        q = p + s * off
        vs += [q - s * w / 2, q + s * w / 2]
    for i in range(n if closed else n - 1):
        a, b = 2 * i, 2 * ((i + 1) % n)
        fs.append([a, a + 1, b + 1, b])
    return raw(vs, fs, [m], UV, smooth=70)


def plus(x, y, z, s, m, side='f'):
    """Tanda tambah (bukan palang merah)."""
    d = .003
    for a, b in ((s, s * .34), (s * .34, s)):
        box((a, d, b) if side in 'fb' else (d, a, b), (x, y, z - b / 2), m, 0)


# ================================================================== kepala

@wear('helm_proyek', 'Helm Proyek', 'kepala', 95000)
def helm_proyek():
    m = YELLOW
    oval([(.128, -.080), (.128, -.066), (.126, -.030), (.112, .004), (.082, .028), (.040, .038), (0, .040)], m, .85)
    oval([(.140, -.084), (.142, -.078), (.127, -.070)], m, .86)
    peak(m, .134, -.080, .052, 58, .010, sx=.86)
    for x, h in ((0, .012), (.030, .008), (-.030, .008)):
        prism([(-.105, -.02), (-.085, .012), (-.045, .034), (0, .040), (.045, .034), (.085, .012), (.105, -.02), (.09, -.02), (0, .02), (-.09, -.02)], .014, (x, 0, h - .002 - abs(x) * .16), m, 'yz', bevel=0)
    oval([(.116, -.088), (.118, -.070)], 'plastik_putih', .84)


@wear('topi_polisi', 'Topi Polisi', 'kepala', 185000)
def topi_polisi():
    m = 'kain_biru'
    oval([(.118, -.086), (.119, -.040)], DARK)
    o = oval([(.119, -.040), (.150, .000), (.156, .014), (.146, .024), (.080, .026), (0, .024)], m, .90, smooth=35)
    for v in o.data.vertices:
        v.co.z += max(0, -v.co.y) * .16 * (1 if v.co.z > -.03 else 0)      # mahkota naik ke depan
    peak(DARK, .118, -.074, .058, 60, .030)
    oval([(.1205, -.052), (.1215, -.046), (.1205, -.040)], GOLD)
    pts = [(.030 * math.cos(math.radians(90 + 36 * i)) * (1 if i % 2 == 0 else .55), .030 * math.sin(math.radians(90 + 36 * i)) * (1 if i % 2 == 0 else .55)) for i in range(10)]
    prism(pts, .006, (0, -.142, -.008), GOLD, 'xz', bevel=0, rot=(-22, 0, 0))
    for s in (1, -1):
        sphere(.006, (s * .096, -.045, -.052), GOLD, seg=6)


@wear('baret_tentara', 'Baret Tentara', 'kepala', 145000)
def baret_tentara():
    oval([(.116, -.080), (.1175, -.060)], 'kulit_hitam')
    o = oval([(.1165, -.062), (.136, -.034), (.140, -.012), (.118, .016), (.070, .028), (0, .030)], 'kain_hijau', .92)
    for v in o.data.vertices:                                               # kain jatuh ke sisi kanan tokoh
        if v.co.z > -.055:
            k = max(0, -v.co.x) / .13
            v.co.x -= .022 * k + .008
            v.co.z -= .040 * k * k
    prism([(-.018, .022), (.018, .022), (.018, -.002), (0, -.022), (-.018, -.002)], .007, (.034, -.118, -.032), GOLD, 'xz', bevel=0, rot=(-8, 0, 16))
    prism([(-.010, .014), (.010, .014), (0, -.010)], .010, (.034, -.119, -.032), RED, 'xz', bevel=0, rot=(-8, 0, 16))
    for s in (1, -1):
        box((.010, .004, .040), (s * .012, .114, -.115), 'kulit_hitam', 0, rot=(0, s * 14, 0))


@wear('topi_koki', 'Topi Koki', 'kepala', 65000)
def topi_koki():
    m = 'kain_putih'
    oval([(.117, -.086), (.119, -.040), (.119, .018)], m, seg=20)
    o = oval([(.119, .016), (.146, .046), (.158, .082), (.146, .118), (.100, .140), (0, .146)], m, .88, seg=20)
    for v in o.data.vertices:                                               # lipit
        a = math.atan2(v.co.y, v.co.x)
        k = 1 + .045 * math.cos(a * 10) * (1 if v.co.z > .03 else .3)
        v.co.x *= k
        v.co.y *= k
    oval([(.121, -.084), (.1215, -.062)], 'kain_abu', seg=20)


@wear('topi_caping', 'Caping', 'kepala', 35000)
def topi_caping():
    lathe([(.245, -.100), (.250, -.095), (.170, -.040), (.090, .010), (.030, .042), (0, .050)], (0, 0, 0), 'bambu', seg=20, smooth=60)
    for r, z in ((.249, -.095), (.172, -.038), (.092, .012)):
        tube([(r * math.cos(2 * math.pi * i / 20), r * math.sin(2 * math.pi * i / 20), z) for i in range(20)], .004, 'rotan', seg=4, closed=True)
    for i in range(10):
        a = 2 * math.pi * i / 10
        c, s = math.cos(a), math.sin(a)
        tube([(.245 * c, .245 * s, -.093), (.090 * c, .090 * s, .013), (.01 * c, .01 * s, .051)], .0026, 'rotan', seg=3)
    oval([(.113, -.080), (.116, -.052)], 'rotan', seg=14)
    for s in (1, -1):
        tube([(s * .094, 0, -.07), (s * .088, -.010, -.16), (s * .050, -.030, -.232), (0, -.038, -.250)], .0025, 'kain_putih', seg=3)


def full_helm(m, low_back=-.190, low_face=-.062, r=.140, sx=.86, open_deg=66, top=.034):
    """Batok helm yang terbuka di muka."""
    n, seg, vs, fs = 8, 24, [], []
    prof = [(r * .97, low_back), (r, -.140), (r, -.100), (r, low_face), (r * .97, -.030), (r * .82, .004), (r * .52, .026), (0, top)]
    for q, z in prof[:-1]:
        vs += [(q * sx * math.sin(2 * math.pi * i / seg), -q * math.cos(2 * math.pi * i / seg), z) for i in range(seg)]
    vs.append((0, 0, top))
    for j in range(len(prof) - 1):
        for i in range(seg):
            a = min(i + .5, seg - i - .5) * 360 / seg
            if prof[j + 1][1] <= low_face + 1e-6 and a < open_deg:
                continue
            k = (i + 1) % seg
            fs.append([j * seg + i, j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i] if j < len(prof) - 2 else [j * seg + i, j * seg + k, len(vs) - 1])
    o = mesh(vs, fs, material=m, smooth=60)
    return o


def visor(m, r, z0, z1, half, sx=.88, n=8, tilt=0.0):
    vs = []
    for i in range(n + 1):
        a = math.radians(-half + 2 * half * i / n)
        for z, e in ((z0, tilt), (z1, 0)):
            vs.append(((r + e * .5) * sx * math.sin(a), -(r + e) * math.cos(a), z))
    return raw(vs, [[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(n)], [m], UV, smooth=70)


@wear('helm_ojek', 'Helm Ojek', 'kepala', 285000)
def helm_ojek():
    full_helm(GREEN)
    # bantalan dalam, kaca tersingkap di dahi, garis putih, tali dagu
    full_helm('kain_abu', -.186, -.064, .131, .85, 62, .024)
    visor(DARK, .150, -.074, -.012, 62, .90, tilt=.016)
    for s in (1, -1):
        cyl(.016, .012, (s * .130, -.030, -.062), 'cat_abu', seg=10, bevel=0, axis='x')
        tube([(s * .112, -.030, -.180), (s * .070, -.066, -.236), (0, -.082, -.252)], .005, 'kulit_hitam', seg=4)
    text('OJEK', .046, (0, .1415, -.070), WHITE, 'b', 0)


@wear('helm_damkar', 'Helm Pemadam', 'kepala', 420000)
def helm_damkar():
    m = RED
    oval([(.128, -.082), (.130, -.045), (.118, .000), (.086, .028), (.040, .040), (0, .042)], m, .86)
    oval([(.150, -.092), (.152, -.086), (.128, -.078)], m, .88)
    peak(m, .140, -.086, .040, 60, .012, sx=.86)
    peak(m, .140, -.086, .085, 70, .040, sx=.86, back=True)
    prism([(-.120, -.045), (-.105, .012), (-.050, .052), (0, .062), (.060, .052), (.110, .008), (.120, -.045), (.10, -.04), (0, .02), (-.10, -.04)], .016, (0, 0, 0), YELLOW, 'yz', bevel=0)
    prism([(-.030, .030), (.030, .030), (.034, -.010), (0, -.036), (-.034, -.010)], .008, (0, -.134, -.030), GOLD, 'xz', bevel=0, rot=(-10, 0, 0))
    text('113', .026, (0, -.1395, -.028), RED, 'f', 0)
    visor('kaca_buram', .150, -.052, .010, 55, .88, tilt=-.012)
    oval([(.1305, -.072), (.1312, -.056)], YELLOW, .86)
    for s in (1, -1):
        tube([(s * .106, .0, -.09), (s * .086, -.030, -.180), (0, -.068, -.248)], .004, 'kulit_hitam', seg=4)


@wear('topi_wisuda', 'Topi Wisuda', 'kepala', 125000, thumb_el=24)
def topi_wisuda():
    m = 'kulit_hitam'
    oval([(.117, -.088), (.119, -.045), (.112, .004), (.060, .012)], m)
    box((.270, .270, .010), (0, 0, .012), m, .003, 1, rot=(0, 0, 45))
    cyl(.010, .010, (0, 0, .022), YELLOW, seg=10, bevel=0)
    tube([(0, 0, .028), (-.07, -.045, .027), (-.146, -.095, .024), (-.152, -.100, -.020), (-.152, -.100, -.048)], .003, YELLOW, seg=4)
    lathe([(.004, 0), (.011, -.012), (.013, -.060), (0, -.062)][::-1], (-.152, -.100, -.044), YELLOW, seg=8)
    oval([(.1200, -.086), (.1205, -.076)], YELLOW)


@wear('topi_bisbol', 'Topi Bisbol', 'kepala', 75000)
def topi_bisbol():
    m = BLUE
    oval(dome(.016, .117, -.086, 6), m)
    peak(RED, .117, -.082, .078, 56, .020)
    sphere(.008, (0, 0, .017), RED, seg=6, scale=(1, 1, .6))
    for i in range(3):
        a = math.radians(60 * i)
        pts = []
        for r, z in dome(.0175, .1185, -.084, 5)[1:]:
            pts.append((r * SX * math.cos(a), r * math.sin(a), z))
        full = pts + [(-x, -y, z) for x, y, z in pts[-2::-1]]
        tube(full, .0014, 'cat_abu', seg=3)
    prism([(-.026, -.016), (.026, -.016), (.018, .018), (-.018, .018)], .004, (0, -.108, -.040), WHITE, 'xz', bevel=0, rot=(-22, 0, 0))
    box((.05, .006, .012), (0, .116, -.084), 'cat_abu', 0)


@wear('topi_safari', 'Topi Safari', 'kepala', 110000)
def topi_safari():
    m = 'kain_krem'
    o = oval([(.186, -.088), (.150, -.078), (.119, -.076), (.120, -.040), (.108, .002), (.060, .016), (0, .010)], m, .86, seg=22)
    for v in o.data.vertices:                                               # pinggiran melengkung naik di sisi
        r = math.hypot(v.co.x, v.co.y)
        if r > .135:
            v.co.z += .55 * (abs(v.co.x) / r) ** 3 * (r - .125)
            v.co.z -= .10 * (abs(v.co.y) / r) ** 3 * (r - .125)
    oval([(.1212, -.074), (.1222, -.050)], 'kulit_coklat', seg=20)
    box((.012, .010, .030), (.052, -.112, -.077), GOLD, 0, rot=(0, 0, 28))
    for s in (1, -1):
        tube([(s * .098, .0, -.076), (s * .088, -.020, -.170), (s * .030, -.050, -.262), (0, -.050, -.275)], .0028, 'kulit_coklat', seg=4)
    sphere(.009, (0, -.050, -.268), 'kayu_jati', seg=6)


@wear('blangkon', 'Blangkon', 'kepala', 135000, thumb_az=140)
def blangkon():
    m = 'kain_batik'
    oval([(.117, -.086), (.121, -.066), (.120, -.030), (.104, .000), (.060, .014), (0, .014)], m)
    for i in range(3):                                                      # lipatan melingkar bersilang di dahi
        z = -.074 + i * .022
        for s in (1, -1):
            tube([(s * .1235 * SX * math.sin(math.radians(a)), -.1225 * math.cos(math.radians(a)), z + .010 * math.cos(math.radians(a * 1.5)) * s) for a in (-12, 15, 45, 80, 115, 150, 175)], .0055, m, seg=4)
    sphere(.028, (0, .122, -.062), m, scale=(1.05, .8, .95), seg=10)        # mondolan
    for s in (1, -1):
        prism([(0, .012), (s * .060, .040), (s * .072, .020), (0, -.012)], .006, (0, .126, -.030), m, 'xz', bevel=0, rot=(0, s * 12, 0))
    oval([(.1180, -.090), (.1195, -.082)], 'kayu_walnut')


@wear('topi_perawat', 'Topi Perawat', 'kepala', 45000)
def topi_perawat():
    m = 'kain_putih'
    vs, n = [], 10
    for i in range(n + 1):                                                  # lipatan tegak di atas dahi
        a = math.radians(-82 + 164 * i / n)
        c = math.cos(a)
        for r, z in ((.104, -.046), (.112 + .004 * c, .008 + .030 * c), (.106 + .002 * c, .010 + .030 * c), (.096, -.040)):
            vs.append((r * .84 * math.sin(a), -r * c, z))
    fs = []
    for i in range(n):
        for j in range(3):
            fs.append([i * 4 + j, i * 4 + 4 + j, i * 4 + 5 + j, i * 4 + 1 + j])
    raw(vs, fs, [m], UV, smooth=40)
    oval([(.103, -.046), (.090, -.012), (.052, .010), (0, .014)], m)
    visor(BLUE, .1115, -.030, -.020, 74, .845)
    plus(0, -.120, .012, .026, GREEN)


@wear('headset', 'Headset', 'kepala', 350000)
def headset():
    tube([(.098 * math.cos(math.radians(a)), .004, -.132 + .150 * math.sin(math.radians(a))) for a in range(0, 181, 15)], .0075, DARK, seg=6)
    tube([(.091 * math.cos(math.radians(a)), .004, -.132 + .141 * math.sin(math.radians(a))) for a in range(40, 141, 20)], .008, 'kulit_hitam', seg=5)
    for s in (1, -1):
        cyl(.034, .018, (s * .102, .004, -.142), BLUE, seg=16, bevel=.004, axis='x')
        cyl(.032, .018, (s * .088, .004, -.142), 'kulit_hitam', seg=14, bevel=.004, axis='x')
        box((.010, .018, .030), (s * .100, .004, -.128), DARK, 0)
    tube([(.108, -.004, -.150), (.106, -.050, -.180), (.078, -.098, -.198), (.034, -.120, -.202)], .0035, DARK, seg=5)
    sphere(.010, (.030, -.121, -.202), 'karet_hitam', seg=8, scale=(1.4, 1, 1))


# ================================================================== wajah

def frames(w, h, r, m, lens, rim=.0028, y=-.031, cx=.0335, drop=0.0, brow=True):
    for s in (1, -1):
        pts = []
        for px, pz in g.rounded_rect(w, h, r, 3):
            k = drop * max(0, -pz) / h
            pts.append((s * (cx + px - k * .4), y + abs(px + cx) * .10, pz - k * .3 - .002))
        tube(pts, rim, m, seg=4, closed=True)
        raw([(x, yy + .0004, z) for x, yy, z in pts], [list(range(len(pts)))[::s]], [lens], UV)
        x1 = cx + w / 2
        tube([(s * x1, y + .007, .006), (s * .070, y + .012, .007), (s * .0795, .012, .006), (s * .0830, .070, .003), (s * .0815, .094, -.018)], rim * .95, m, seg=4)
        sphere(.004, (s * .009, y + .010, -.010), 'plastik_putih', seg=6, scale=(.6, 1, 1.3))
    q = cx - w / 2
    tube([(-q, y + .001, .005), (0, y - .002, .009), (q, y + .001, .005)], rim, m, seg=4)


@wear('kacamata', 'Kacamata', 'wajah', 165000, thumb_az=24)
def kacamata():
    frames(.047, .034, .013, DARK, 'kaca_bening', .0026)


@wear('kacamata_hitam', 'Kacamata Hitam', 'wajah', 195000, thumb_az=24)
def kacamata_hitam():
    frames(.053, .044, .018, GOLD, DARK, .0020, -.033, .0345, drop=.012)
    tube([(-.030, -.0335, .021), (0, -.036, .020), (.030, -.0335, .021)], .0018, GOLD, seg=4)


@wear('masker_medis', 'Masker Medis', 'wajah', 5000, thumb_az=36)
def masker_medis():
    rows = [(-.014, -.032, .044, -.002), (-.030, -.052, .060, .004), (-.044, -.058, .069, .014), (-.062, -.057, .071, .022), (-.080, -.053, .070, .030), (-.100, -.045, .065, .034), (-.118, -.028, .054, .030)]
    n, vs, fs = 10, [], []
    for z, yc, hw, ye in rows:
        for i in range(n + 1):
            u = -1 + 2 * i / n
            vs.append((hw * u, yc + (ye - yc) * abs(u) ** 2.8, z + .006 * abs(u) ** 2 * (1 if z < -.06 else -1)))
    k = n + 1
    for j in range(len(rows) - 1):
        for i in range(n):
            fs.append([(j + 1) * k + i, (j + 1) * k + i + 1, j * k + i + 1, j * k + i])
    raw(vs, fs, ['cat_biru_langit'], UV, smooth=35)
    for j in (2, 3, 4):                                                     # lipit mendatar
        tube([(x, y - .0008, z) for x, y, z in vs[j * k + 1:j * k + k - 1]], .0012, 'plastik_putih', seg=3)
    tube([(x, y - .001, z) for x, y, z in vs[0:k]], .0018, 'plastik_putih', seg=4)
    for s in (1, -1):
        a, b = rows[1], rows[5]
        tube([(s * a[2], a[3], a[0]), (s * .077, .058, -.004), (s * .083, .088, .002), (s * .083, .100, -.020), (s * .076, .070, -.050), (s * b[2], b[3], b[0])], .0014, 'kain_putih', seg=3)


# ================================================================== tangan (gagang sepanjang Y, benda gantung ke bawah)

@wear('kamera_vlog', 'Kamera Vlog', 'tangan', 4500000, thumb_az=38)
def kamera_vlog():
    cyl(.015, .16, (0, 0, 0), 'karet_hitam', seg=10, bevel=.003, axis='y')
    cyl(.018, .016, (0, .082, 0), DARK, seg=10, bevel=0, axis='y')
    tube([(0, -.08, 0), (0, -.115, .010), (0, -.120, .040)], .009, DARK, seg=6)
    box((.115, .058, .072), (0, -.125, .044), DARK, .007, 1)
    box((.118, .050, .014), (0, -.125, .090), 'cat_abu', .003, 1)
    cyl(.030, .040, (-.012, -.170, .080), DARK, seg=16, bevel=.003, axis='y')
    cyl(.024, .012, (-.012, -.193, .080), 'krom', seg=16, bevel=0, axis='y')
    cyl(.019, .004, (-.012, -.200, .080), 'layar', seg=14, bevel=0, axis='y')
    box((.075, .008, .052), (.096, -.150, .054), DARK, .003, 1)                 # layar lipat menghadap depan
    box((.066, .002, .042), (.096, -.155, .059), 'layar', 0)
    cyl(.012, .055, (0, -.130, .124), 'karet_hitam', seg=8, bevel=.003, axis='y')
    box((.012, .014, .012), (0, -.125, .110), DARK, 0)
    sphere(.004, (.040, -.156, .100), RED, seg=6)


@wear('mikrofon', 'Mikrofon', 'tangan', 850000)
def mikrofon():
    g.join([lathe([(.012, 0), (.014, .01), (.016, .11), (.020, .125), (.020, .135)], (0, 0, 0), DARK, seg=12),
            lathe([(.021, .132), (.028, .145), (.029, .165), (.022, .185), (0, .192)], (0, 0, 0), STEEL, seg=12),
            box((.050, .050, .044), (0, 0, .080), RED, .004, 1), box((.052, .052, .010), (0, 0, .097), WHITE, 0),
            cyl(.0175, .006, (0, 0, .128), 'krom', seg=12, bevel=0)], 'mik')
    import bpy
    o = bpy.context.scene.objects['mik']
    o.data.transform(Matrix.Rotation(math.radians(58), 4, 'X') @ Matrix.Translation((0, 0, -.045)))


@wear('laptop', 'Laptop', 'tangan', 7800000, thumb_az=-50, thumb_el=18)
def laptop():
    # tertutup, dijepit di sisi badan: bidang YZ, jari di tepi bawah
    x = .016
    box((.012, .330, .230), (x + .006, -.005, -.012), 'aluminium', .004, 1)
    box((.007, .328, .228), (x - .0045, -.005, -.011), 'cat_arang', .003, 1)
    cyl(.018, .002, (x - .0085, -.005, .103), 'aluminium', seg=16, bevel=0, axis='x')
    for y in (-.12, .11):
        box((.018, .040, .010), (x + .002, y, .213), DARK, 0)
    for y in (-.13, .12):
        for z in (.015, .180):
            cyl(.008, .003, (x + .013, y, z), 'karet_hitam', seg=8, bevel=0, axis='x')
    box((.004, .10, .004), (x - .002, .02, -.013), 'krom', 0)


@wear('buku', 'Buku', 'tangan', 85000, thumb_az=-50, thumb_el=18)
def buku():
    for x, m, d, h, z in ((.004, RED, .150, .215, -.012), (.032, BLUE, .165, .235, -.012)):
        box((.020, d - .010, h - .010), (x, -.006, z + .005), 'kertas', 0)
        for s in (1, -1):
            box((.003, d, h), (x + s * .0115, -.004, z), m, .001, 1)
        box((.026, .004, h), (x, d / 2 - .004, z), m, .001, 1)
    box((.002, .090, .050), (-.0095, -.004, .115), YELLOW, 0)
    box((.002, .060, .008), (-.0095, -.004, .080), WHITE, 0)
    box((.012, .004, .060), (.004, -.020, -.045), YELLOW, 0)


@wear('tas_kerja', 'Tas Kerja', 'tangan', 450000, thumb_az=-55, thumb_el=16)
def tas_kerja():
    m = 'kulit_coklat'
    tube([(0, .062, -.050), (0, .060, -.012), (0, .040, 0), (0, -.040, 0), (0, -.060, -.012), (0, -.062, -.050)], .010, 'kulit_hitam', seg=6)
    box((.090, .400, .270), (0, 0, -.330), m, .016, 1)
    box((.096, .404, .130), (0, 0, -.190), 'kulit_coklat', .014, 1)
    box((.010, .300, .110), (-.048, 0, -.315), m, .005, 1)
    for y in (-.11, .11):
        box((.104, .028, .150), (0, y, -.205), 'kulit_hitam', .003, 1)
        box((.108, .034, .026), (0, y, -.200), GOLD, .003, 1)
    for y in (-.062, .062):
        box((.030, .022, .014), (0, y, -.062), GOLD, 0)


@wear('tas_belanja', 'Tas Belanja', 'tangan', 25000, thumb_az=-50, thumb_el=22)
def tas_belanja():
    m = 'rotan'
    vs, fs = [], []
    for z, dx, dy in ((-.430, .070, .130), (-.420, .080, .140), (-.300, .092, .165), (-.160, .098, .178)):
        vs += [(x, y, z) for x, y in g.rounded_rect(dx * 2, dy * 2, .05, 2)]
    k = 12
    for j in range(3):
        for i in range(k):
            fs.append([j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i])
    fs.append(list(range(k))[::-1])
    raw(vs, fs, [m], UV, smooth=45)
    for z in (-.36, -.27):
        o = tube([(x * (.098 if z > -.3 else .092) * 2.02, y * (.176 if z > -.3 else .158) * 2.02, z) for x, y in g.rounded_rect(1, 1, .28, 2)], .004, GREEN if z > -.3 else RED, seg=4, closed=True)
    raw([(x * .95, y * .95, -.185) for x, y in g.rounded_rect(.19, .34, .05, 2)], [list(range(12))], ['daun_hijau'], UV)
    for s in (1, -1):
        tube([(s * .092, -.085, -.17), (s * .040, -.050, -.045), (s * .006, -.030, 0), (s * .006, .030, 0), (s * .040, .050, -.045), (s * .092, .085, -.17)], .007, 'kulit_coklat', seg=5)
    for x, y, r, mm in ((.03, -.10, .040, RED), (-.035, -.06, .036, RED), (.035, .02, .044, 'daun_muda'), (-.03, .10, .042, 'cat_terakota')):
        sphere(r, (x, y, -.165), mm, seg=8)
    for i in range(3):
        g.leaf(.17, .05, (-.01 + i * .012, .055 + i * .03, -.19), 'daun_hijau', (68, i * 14 - 14, 20 * i), seg=3)
    cyl(.020, .20, (.045, .115, -.185), 'cat_kuning', seg=8, bevel=0, rot=(-14, 6, 0))


@wear('kunci_inggris', 'Kunci Inggris', 'tangan', 95000, thumb_az=-55, thumb_el=16)
def kunci_inggris():
    prism([(-.120, -.010), (.105, -.013), (.105, .013), (-.120, .010)], .010, (0, 0, 0), STEEL, 'yz', bevel=.002)
    prism([(-.112, -.018), (-.150, -.036), (-.186, -.024), (-.176, -.010), (-.150, -.012), (-.146, .010), (-.172, .022), (-.176, .036), (-.140, .034), (-.112, .016)], .017, (0, 0, 0), STEEL, 'yz', bevel=.003)
    lathe([(.013, -.0075), (.027, -.0075), (.027, .0075), (.013, .0075), (.013, -.0075)], (0, .118, 0), STEEL, seg=14, rot=(0, 90, 0), smooth=30)
    box((.012, .130, .014), (0, .020, -.007), RED, .003, 1)
    cyl(.007, .020, (0, -.130, -.012), 'baja_hitam', seg=8, bevel=0, axis='x')


@wear('palu', 'Palu', 'tangan', 65000, thumb_az=-55, thumb_el=16)
def palu():
    tube([(0, .110, -.002), (0, .040, 0), (0, -.060, 0), (0, -.190, 0)], .013, 'kayu_oak', seg=8, radii=[.015, .014, .011, .010])
    tube([(0, .112, -.002), (0, .010, 0)], .0165, RED, seg=8)
    box((.026, .034, .046), (0, -.186, -.022), 'baja_hitam', .004, 1)
    cyl(.017, .034, (0, -.186, -.060), STEEL, seg=12, bevel=.003)
    cyl(.012, .010, (0, -.186, -.030), 'baja_hitam', seg=10, bevel=0)
    for s in (1, -1):                                                       # cakar pencabut paku
        prism([(-.016, .020), (.014, .020), (.024, .050), (.048, .072), (.040, .078), (.004, .060)], .009, (s * .007, -.186, 0), 'baja_hitam', 'yz', bevel=0)


@wear('spatula', 'Spatula', 'tangan', 35000, thumb_az=-55, thumb_el=16)
def spatula():
    tube([(0, .100, 0), (0, .02, 0), (0, -.045, 0)], .011, 'kayu_jati', seg=8, radii=[.012, .013, .009])
    tube([(0, -.040, 0), (0, -.130, .004), (0, -.175, .016)], .0045, STEEL, seg=6)
    vs = [(-.030, -.170, .014), (.030, -.170, .014), (.040, -.215, .022), (.041, -.268, .028), (-.041, -.268, .028), (-.040, -.215, .022)]
    mesh(vs + [(x, y, z + .0025) for x, y, z in vs], [[0, 1, 2, 5], [5, 2, 3, 4], [6, 11, 8, 7], [11, 10, 9, 8]] + [[i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i] for i in range(6)], material=STEEL)
    for x in (-.016, 0, .016):
        box((.006, .058, .0035), (x, -.225, .0225), DARK, 0, rot=(-7, 0, 0))
    cyl(.004, .026, (0, .090, 0), 'krom', seg=8, bevel=0, axis='x')


@wear('tablet', 'Tablet', 'tangan', 3900000, thumb_az=-50, thumb_el=18)
def tablet():
    x = .010
    box((.009, .175, .250), (x, 0, -.014), DARK, .003, 1)
    box((.002, .158, .226), (x - .005, 0, -.002), 'layar', 0)
    box((.0015, .130, .030), (x - .0066, 0, .180), BLUE, 0)                      # tampilan sederhana: judul, bagan batang
    for i, h in enumerate((.040, .070, .055, .095)):
        box((.0015, .020, h), (x - .0066, -.048 + i * .032, .030), (GREEN, YELLOW, RED, GREEN)[i], 0)
    cyl(.006, .002, (x + .005, .066, .215), 'krom', seg=10, bevel=0, axis='x')
    box((.013, .184, .020), (x, 0, -.018), 'karet_hitam', .003, 1)
    box((.013, .184, .020), (x, 0, .222), 'karet_hitam', .003, 1)


@wear('payung_lipat', 'Payung', 'tangan', 75000, thumb_az=-55, thumb_el=12)
def payung_lipat():
    # digenggam pada gagang, kanopi terlipat menggantung ke bawah
    tube([(0, .050, .010), (0, .046, .040), (0, .024, .058), (0, 0, .046), (0, 0, .010), (0, 0, -.060)], .010, 'kayu_jati', seg=8)
    cyl(.006, .10, (0, 0, -.150), STEEL, seg=8, bevel=0)
    n, vs, fs = 16, [], []
    for r, z in ((.014, -.110), (.034, -.150), (.040, -.250), (.030, -.420), (.010, -.590)):
        for i in range(n):
            a = 2 * math.pi * i / n
            q = r * (1.0 if i % 2 else .66)
            vs.append((q * math.cos(a + z * 1.4), q * math.sin(a + z * 1.4), z))
    for j in range(4):
        for i in range(n):
            fs.append([(j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n, j * n + i])
    raw(vs, fs, [BLUE], UV, smooth=30)
    cyl(.004, .050, (0, 0, -.635), STEEL, seg=6, bevel=0)
    lathe([(.037, -.262), (.0415, -.258), (.0415, -.240), (.037, -.236)], (0, 0, 0), RED, seg=12)
    sphere(.006, (.040, 0, -.249), GOLD, seg=6)


@wear('tas_medis', 'Tas Medis', 'tangan', 520000, thumb_az=-52, thumb_el=16)
def tas_medis():
    tube([(0, .070, -.055), (0, .064, -.010), (0, .040, 0), (0, -.040, 0), (0, -.064, -.010), (0, -.070, -.055)], .010, DARK, seg=6)
    box((.140, .340, .220), (0, 0, -.280), WHITE, .022, 2)
    box((.146, .346, .016), (0, 0, -.150), BLUE, .004, 1)
    for x, sd in ((-.0715, 'r'), (.0715, 'l')):
        plus(x, 0, -.215, .085, BLUE, sd)
    for y in (-.115, .115):
        box((.150, .026, .050), (0, y, -.168), STEEL, .003, 1)
        box((.034, .030, .016), (0, y * .6, -.066), DARK, 0)
    for y in (-.165, .165):
        box((.100, .016, .100), (0, y, -.240), BLUE, .006, 1)


# ================================================================== punggung

def straps(m, x=.088, w=.045):
    for s in (1, -1):
        ribbon([(s * x, .030, .150), (s * x, .012, .205), (s * x, -.045, .246), (s * x, -.110, .246), (s * x, -.178, .205), (s * (x + .002), -.226, .130), (s * (x + .012), -.236, .040),
                (s * (x + .046), -.214, -.045), (s * (x + .084), -.158, -.095), (s * (x + .092), -.080, -.130), (s * (x + .062), .006, -.165)], w, m, c=(0, -.11))


@wear('tas_ransel', 'Tas Ransel', 'punggung', 245000, thumb_az=150, thumb_el=16)
def tas_ransel():
    m = 'kain_biru'
    straps('kulit_hitam')
    box((.300, .130, .400), (0, .078, -.215), m, .040, 2)
    box((.306, .138, .080), (0, .080, .110), 'kulit_coklat', .030, 1)
    box((.225, .060, .170), (0, .158, -.190), m, .022, 1)
    box((.231, .066, .045), (0, .159, -.050), 'kulit_coklat', .014, 1)
    for x in (-.060, .060):
        box((.022, .010, .210), (x, .190, -.150), 'kulit_coklat', .002, 1)
        box((.028, .014, .020), (x, .193, -.075), GOLD, 0)
    tube([(-.035, .060, .180), (-.030, .060, .208), (.030, .060, .208), (.035, .060, .180)], .008, 'kulit_hitam', seg=5)
    cyl(.032, .180, (.172, .085, -.180), STEEL, seg=10, bevel=.006)
    cyl(.022, .025, (.172, .085, .000), DARK, seg=10, bevel=0)
    box((.012, .085, .100), (-.154, .080, -.195), 'kulit_coklat', .004, 1)


@wear('tas_ojek_boks', 'Tas Boks Antar', 'punggung', 320000, thumb_az=150, thumb_el=16)
def tas_ojek_boks():
    straps(DARK)
    box((.400, .340, .400), (0, .186, -.200), GREEN, .016, 1)
    box((.408, .348, .030), (0, .186, .180), DARK, .008, 1)
    box((.408, .348, .030), (0, .186, -.205), DARK, .008, 1)
    box((.404, .344, .028), (0, .186, -.110), 'cat_abu', 0)                      # pita pemantul
    text('ANTAR', .095, (0, .3605, .060), WHITE, 'b', 0, .002)
    for x, sd in ((.2045, 'l'), (-.2045, 'r')):
        text('ANTAR', .080, (x, .186, .060), WHITE, sd, 0)
    tube([(-.055, .186, .205), (-.050, .186, .235), (.050, .186, .235), (.055, .186, .205)], .009, DARK, seg=5)
    for x in (-.14, .14):
        box((.024, .008, .300), (x, .358, -.090), DARK, 0)
        box((.034, .014, .026), (x, .361, .115), 'cat_abu', 0)


# ================================================================== dada

FRONT = [(-.30, -.010), (-.26, -.008), (-.18, .002), (-.10, .002), (0, 0), (.04, .004), (.075, .018), (.10, .036), (.13, .052), (.16, .066)]


def fy(z):
    """Permukaan dada depan (baju) relatif origin."""
    for (a, p), (b, q) in zip(FRONT, FRONT[1:]):
        if z <= b:
            return p + (q - p) * max(0, (z - a)) / (b - a)
    return FRONT[-1][1]


NECK = [(.040, .060, .128), (.066, .110, .152), (.070, .160, .166), (.048, .205, .174), (0, .222, .177)]     # sisi kiri leher ke tengkuk


@wear('stetoskop', 'Stetoskop', 'dada', 380000, thumb_az=24)
def stetoskop():
    L = [(.052, fy(-.105) - .010, -.105), (.060, fy(-.02) - .010, -.02), (.060, fy(.06) - .010, .06), (.056, fy(.105) - .012, .110)]
    path = L + [(x + .004, y - .004, z + .006) for x, y, z in NECK[1:]]
    path += [(-x, y, z) for x, y, z in path[-2:2:-1]] + [(-.060, fy(.06) - .010, .06), (-.056, fy(-.03) - .010, -.03), (-.030, fy(-.09) - .012, -.090), (-.034, fy(-.15) - .012, -.150)]
    tube(path, .0052, 'karet_hitam', seg=6)
    cyl(.023, .012, (-.034, fy(-.17) - .014, -.172), STEEL, seg=16, bevel=.003, axis='y')
    cyl(.018, .003, (-.034, fy(-.17) - .0215, -.172), WHITE, seg=14, bevel=0, axis='y')
    # penyumbat telinga bercabang
    for s in (1, -1):
        tube([(.052, fy(-.10) - .010, -.100), (.052 + s * .022, fy(-.13) - .012, -.130), (.052 + s * .026, fy(-.17) - .012, -.172), (.052 + s * .016, fy(-.185) - .014, -.186)], .0032, STEEL, seg=5)
        sphere(.007, (.052 + s * .014, fy(-.185) - .015, -.188), 'karet_hitam', seg=6)


@wear('selempang_pemimpin', 'Selempang Pemimpin', 'dada', 650000, thumb_az=20)
def selempang_pemimpin():
    # pita merah putih dari bahu kanan ke pinggul kiri, melingkari badan
    pts = [(-.105, .062, .150), (-.082, .024, .100), (-.045, -.008, .040), (.000, -.010, -.030), (.050, -.006, -.105), (.100, .012, -.180), (.142, .058, -.240), (.166, .118, -.268),
           (.142, .185, -.245), (.090, .232, -.185), (.030, .246, -.100), (-.030, .250, -.010), (-.076, .246, .070), (-.108, .218, .135), (-.122, .160, .172), (-.118, .105, .172)]
    ribbon(pts, .046, RED, closed=True, off=.023)
    ribbon(pts, .046, WHITE, closed=True, off=-.023)
    ribbon([(x * 1.004, y - .0015 if y < .1 else y + .0015, z) for x, y, z in pts], .006, GOLD, closed=True, off=.048)
    ribbon([(x * 1.004, y - .0015 if y < .1 else y + .0015, z) for x, y, z in pts], .006, GOLD, closed=True, off=-.048)
    # medali bintang di dada, rumbai di pinggul
    star = [(.034 * math.cos(math.radians(90 + 22.5 * i)) * (1 if i % 2 == 0 else .62), .034 * math.sin(math.radians(90 + 22.5 * i)) * (1 if i % 2 == 0 else .62)) for i in range(16)]
    prism(star, .008, (.024, -.022, -.070), GOLD, 'xz', bevel=0)
    cyl(.013, .012, (.024, -.024, -.070), RED, seg=12, bevel=0, axis='y')
    for i in range(6):
        box((.010, .004, .052), (.126 + i * .009, .034 + i * .011, -.330), GOLD, 0, rot=(0, 0, 48))


@wear('lencana', 'Lencana', 'dada', 95000, thumb_az=20)
def lencana():
    x, z = .048, .030
    y = fy(z) - .003
    prism([(-.019, .022), (0, .027), (.019, .022), (.018, -.004), (0, -.026), (-.018, -.004)], .006, (x, y, z), GOLD, 'xz', bevel=.001)
    prism([(-.014, .016), (0, .020), (.014, .016), (.013, -.003), (0, -.019), (-.013, -.003)], .008, (x, y - .0005, z), RED, 'xz', bevel=0)
    star = [(.0095 * math.cos(math.radians(90 + 36 * i)) * (1 if i % 2 == 0 else .45), .0095 * math.sin(math.radians(90 + 36 * i)) * (1 if i % 2 == 0 else .45)) for i in range(10)]
    prism(star, .010, (x, y - .0012, z + .001), GOLD, 'xz', bevel=0)


@wear('dasi', 'Dasi', 'dada', 85000, thumb_az=18)
def dasi():
    zs = [(.118, .013), (.090, .016), (.040, .021), (-.030, .026), (-.100, .031), (-.170, .036), (-.215, .039), (-.262, .001)]
    vs, fs, ix = [], [], []
    for z, w in zs:
        y = fy(z) - .008
        vs += [(-w, y + .002, z), (0, y - .004, z), (w, y + .002, z)]
    for i in range(len(zs) - 1):
        for j in (0, 1):
            fs.append([(i + 1) * 3 + j, (i + 1) * 3 + j + 1, i * 3 + j + 1, i * 3 + j])
    raw(vs, fs, ['kain_biru'], UV, smooth=60)
    for z0 in (.060, .005, -.055, -.115, -.175):                            # garis miring
        w0 = .019 + (.06 - z0) * .062
        q = [(-w0, z0 - .010), (0, z0 + .004), (w0, z0 + .018), (w0, z0 + .030), (0, z0 + .016), (-w0, z0 + .002)]
        P = [(x, fy(z) - .0088 - (.004 if x == 0 else -.0015), z) for x, z in q]
        raw(P, [[0, 1, 4, 5], [1, 2, 3, 4]], [RED], UV)
    g.loft([(g.rounded_rect(.026, .014, .004, 1), 0), (g.rounded_rect(.040, .020, .005, 1), .030)], (0, fy(.120) - .012, .108), 'kain_biru', rot=(-24, 0, 0))
    box((.046, .006, .006), (0, fy(-.045) - .013, -.048), GOLD, 0)
    for s in (1, -1):                                                       # kerah
        mesh([(s * .004, fy(.13) - .012, .142), (s * .060, fy(.15) + .010, .160), (s * .044, fy(.10) - .010, .098), (s * .004, fy(.13) - .006, .146), (s * .060, fy(.15) + .016, .164), (s * .044, fy(.10) - .004, .101)],
             [[0, 1, 2], [3, 5, 4], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]], material='kain_putih')


@wear('kalung_id', 'Kalung Tanda Pengenal', 'dada', 25000, thumb_az=20)
def kalung_id():
    side = [(.006, fy(-.115) - .006, -.115), (.024, fy(-.05) - .006, -.050), (.043, fy(.03) - .006, .030), (.054, fy(.09) - .008, .090)] + [(x + .003, y - .003, z + .003) for x, y, z in NECK[1:-1]]
    full = side + [(0, NECK[-1][1] - .003, NECK[-1][2] + .003)] + [(-x, y, z) for x, y, z in side[::-1]]
    ribbon(full, .012, BLUE)
    z, y = -.205, fy(-.17) - .010
    box((.014, .006, .022), (0, y, -.134), 'krom', .001, 1)
    box((.066, .005, .092), (0, y, z - .024), WHITE, .003, 1)
    box((.066, .0056, .020), (0, y - .0002, z + .044), BLUE, 0)
    box((.026, .0058, .032), (-.015, y - .0004, z - .000), 'cat_abu', 0)
    sphere(.008, (-.015, y - .003, z + .020), 'kulit_coklat', seg=8, scale=(1, .3, 1.1))
    for i, w in enumerate((.022, .022, .016)):
        box((w, .0058, .004), (.014, y - .0004, z + .024 - i * .010), DARK, 0)
    box((.050, .0058, .006), (0, y - .0004, z - .016), DARK, 0)
