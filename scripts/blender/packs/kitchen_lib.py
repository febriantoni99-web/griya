"""
Helper bersama pack dapur (tanpa @asset). Pakai: from kitchen_lib import *

Modul kabinet bawah (koordinat Blender, depan = -Y): lebar w persis, x = -w/2..w/2 rata tanpa bevel,
y = -0,30 (bibir meja) .. 0,30 (dinding), muka meja z = 0,85. Garis pintu, laci, plinth, dan bibir meja
berasal dari konstanta di bawah, jadi semua modul otomatis sejajar.
"""
from griya import *

TOP, TOP_T = 0.85, 0.03          # muka dan tebal meja
BACK, FRONT = 0.30, -0.30        # bidang dinding, bibir meja
FACE, FACE_T = -0.272, 0.02      # muka luar dan tebal pintu; tarikan menonjol 0,027 -> tetap di dalam 0,60
KICK, KICK_Y = 0.10, -0.21       # plinth: tinggi, bidang depan
DRAWER_Z = 0.655                 # garis bawah laci/panel atas
GAP = 0.003                      # celah antar pintu, juga antar modul
WALL_D, WALL_FACE = 0.35, -0.322  # kabinet atas: dalam total, muka pintu

OAK = dict(door='kayu_oak', body='kayu_putih', top='granit_abu', kick='baja_hitam', pull='baja_hitam')


# ---------------------------------------------------------------- bagian kabinet

def pull(x, z, length, vertical=True, face=FACE, m='baja_hitam'):
    """Tarikan batang pipih, dua tiang. (x, z) = tengah."""
    out, k = [], length / 2 - 0.018
    out.append(box((0.011, 0.009, length) if vertical else (length, 0.009, 0.011),
                   (x, face - 0.0225, z - (length / 2 if vertical else 0.0055)), m, bevel=0.003))
    for s in (-1, 1):
        out.append(cyl(0.0042, 0.021, (x, face - 0.0095, z + s * k) if vertical else (x + s * k, face - 0.0095, z), m, seg=8, bevel=0, axis='y'))
    return out


def shaker(w, h, x, z, face=FACE, m='kayu_oak', frame=0.052, fill=None, t=FACE_T):
    """Muka pintu/laci berbingkai: 2 tiang, 2 ambang, panel cekung. fill = material panel (mis. kaca_buram)."""
    y = face + t / 2
    out = [box((frame, t, h), (x + s * (w - frame) / 2, y, z), m, bevel=0.0025) for s in (-1, 1)]
    out += [box((w - 2 * frame + 0.002, t - 0.001, frame), (x, y, zz), m, bevel=0.0025, grain=0) for zz in (z, z + h - frame)]
    out.append(box((w - 2 * frame + 0.008, 0.009, h - 2 * frame + 0.008), (x, face + 0.0125, z + frame - 0.004), fill or m, bevel=0, grain=2 if h > w * 0.6 else 0))
    return out


def door_pair(w, z0, z1, n=2, face=FACE, th=OAK, pull_at='top', fill=None, prefix='pintu', hinge='kiri', x0=None, extra=None, buka=100):
    """1 atau 2 daun pintu bergerak selebar modul. Engsel di tepi luar depan. extra(i, cx, dw) -> bagian tambahan daun."""
    x0 = -w / 2 if x0 is None else x0
    dw, h = w / n - GAP, z1 - z0
    for i in range(n):
        cx = x0 + w / n * (i + 0.5)
        left = i == 0 if n == 2 else hinge == 'kiri'
        s = 1 if left else -1            # arah dari engsel ke tarikan
        L = min(0.16, h * 0.4)
        hz = z1 - 0.045 - L / 2 if pull_at == 'top' else z0 + 0.045 + L / 2
        parts = shaker(dw, h, cx, z0, face, th['door'], fill=fill) + pull(cx + s * (dw / 2 - 0.026), hz, L, True, face, th['pull'])
        if extra:
            parts += extra(i, cx, dw)
        moving(f'{prefix}_{i + 1}', parts, (cx - s * dw / 2, face, z0), axis=(0, 0, -s), range=(0, buka))


def drawer(w, z0, z1, name='laci', th=OAK, x=0.0, travel=0.38, inside=None):
    """Laci bergerak dengan kotak sungguhan. inside(x, z) -> isi laci."""
    dw, h = w - GAP, z1 - z0
    y0, y1 = FACE + FACE_T, 0.20
    bw, bh, zb = w - 0.062, h - 0.05, z0 + 0.02
    parts = shaker(dw, h, x, z0, m=th['door'], frame=0.034) + pull(x, z0 + h / 2, min(0.2, w * 0.4), False, m=th['pull'])
    parts += [box((0.012, y1 - y0, bh), (x + s * (bw / 2 - 0.006), (y0 + y1) / 2, zb), th['body'], bevel=0) for s in (-1, 1)]
    parts.append(box((bw - 0.02, 0.012, bh), (x, y1 - 0.006, zb), th['body'], bevel=0))
    parts.append(box((bw - 0.02, y1 - y0, 0.008), (x, (y0 + y1) / 2, zb + 0.004), th['body'], bevel=0))
    if inside:
        parts += inside(x, zb + 0.012)
    moving(name, parts, (x, FACE, z0), 'slide', (0, -1, 0), (0, travel))


def false_front(w, z0, z1, th=OAK, x=0.0):
    """Panel tetap yang meneruskan garis laci (depan wastafel/kompor)."""
    return shaker(w - GAP, z1 - z0, x, z0, m=th['door'], frame=0.034)


def carcass(w, z0, z1, y0=FACE + FACE_T + 0.002, y1=BACK, th=OAK, shelves=(), top=False, t=0.018):
    """Badan kabinet berongga: 2 sisi rata, dasar, punggung, ambang/tutup atas, rak."""
    m, d, yc = th['body'], y1 - y0, (y0 + y1) / 2
    iw = w - 2 * t
    for s in (-1, 1):
        box((t, d, z1 - z0), (s * (w - t) / 2, yc, z0), m, bevel=0)
    box((iw, d, t), (0, yc, z0), m, bevel=0)
    box((iw, 0.008, z1 - z0 - t), (0, y1 - 0.004, z0 + t), m, bevel=0)
    if top:
        box((iw, d - 0.008, t), (0, yc - 0.004, z1 - t), m, bevel=0)
    else:
        box((iw, 0.05, t), (0, y0 + 0.025, z1 - t), m, bevel=0)
    for z in shelves:
        box((iw, d - 0.04, 0.016), (0, yc + 0.014, z), m, bevel=0)


def plinth(w, th=OAK):
    box((w, BACK - KICK_Y, KICK), (0, (BACK + KICK_Y) / 2, 0), th['kick'], bevel=0)


def counter(w, th=OAK, hole=None):
    """Meja dapur: profil bibir membulat diekstrusi, ujung x rata. hole = (cx, cy, lebar, dalam, radius)."""
    zb, r = TOP - TOP_T, 0.007
    prof = [(BACK, zb), (BACK, TOP)]
    prof += [(FRONT + r - r * math.sin(a), TOP - r + r * math.cos(a)) for a in (0, math.pi / 6, math.pi / 3, math.pi / 2)]
    prof += [(FRONT, zb + 0.003), (FRONT + 0.003, zb)]
    ob = prism(prof, w, material=th['top'], plane='yz', bevel=0, grain=0, smooth=50)
    if hole:
        cx, cy, hw, hd, hr = hole
        cut(ob, prism(rounded_rect(hw, hd, hr, 5, (cx, cy)), 0.2, (0, 0, TOP - 0.1), th['top'], plane='xy', bevel=0))
        uv_box(ob.data, 0)
    return ob


def base_module(w, th=OAK, shelves=(0.36,), hole=None, front_y=-0.57):
    """Rangka modul bawah + meja + snap. Pintu/laci ditambah oleh pemanggil."""
    plinth(w, th)
    carcass(w, KICK, TOP - TOP_T, th=th, shelves=shelves)
    counter(w, th, hole)
    base_snaps(w)


def base_snaps(w, kind='kabinet'):
    snap('kiri', kind, (-w / 2, 0, 0), (-1, 0, 0))
    snap('kanan', kind, (w / 2, 0, 0), (1, 0, 0))
    snap('belakang', 'wall-back', (0, BACK, 0))


def wall_module(w, h=0.70, th=OAK, shelves=(0.34,)):
    """Kabinet atas: bidang dinding y = 0."""
    carcass(w, 0, h, WALL_FACE + FACE_T + 0.002, 0, th, shelves, top=True)
    snap('kiri', 'kabinet', (-w / 2, 0, 0), (-1, 0, 0))
    snap('kanan', 'kabinet', (w / 2, 0, 0), (1, 0, 0))
    snap('belakang', 'wall-back', (0, 0, 0))


# ---------------------------------------------------------------- perlengkapan

def sink(cx, cy, pw, pd, bx, bw, bd, depth=0.19, m='stainless', ridges=0):
    """Bak cuci satu lembar baja: pelat berbibir + cekungan nyata. bx = pusat bak. Kembalikan hole untuk counter()."""
    z = TOP
    R = lambda w, d, r, x=bx: rounded_rect(w, d, r, 5, (x, cy))
    loft([(R(bw - 0.05, bd - 0.05, 0.05), z - depth - 0.002), (R(bw - 0.012, bd - 0.012, 0.06), z - depth + 0.03), (R(bw + 0.004, bd + 0.004, 0.06), z - 0.002),
          (R(bw + 0.006, bd + 0.006, 0.06), z + 0.0004), (R(pw, pd, 0.03, cx), z + 0.0004), (R(pw, pd, 0.03, cx), z + 0.004),
          (R(pw - 0.008, pd - 0.008, 0.028, cx), z + 0.0065), (R(pw - 0.022, pd - 0.022, 0.024, cx), z + 0.0045),
          (R(bw + 0.014, bd + 0.014, 0.064), z + 0.004), (R(bw + 0.003, bd + 0.003, 0.06), z + 0.001), (R(bw, bd, 0.058), z - 0.008),
          (R(bw - 0.016, bd - 0.016, 0.055), z - depth + 0.032), (R(bw - 0.03, bd - 0.03, 0.05), z - depth + 0.010), (R(bw - 0.07, bd - 0.07, 0.04), z - depth)],
         material=m, smooth=35, name='bak')
    lathe([(0, 0.0005), (0.036, 0.0005), (0.040, 0.003), (0.033, 0.0035), (0.030, 0.001), (0, 0.001)], (bx, cy, z - depth), 'krom', 20)
    cyl(0.027, 0.0025, (bx, cy, z - depth), 'plastik_hitam', 16, bevel=0)
    x0, x1 = bx + bw / 2 + 0.035, cx + pw / 2 - 0.035
    for i in range(ridges):
        box((0.008, bd - 0.07, 0.004), (x0 + (x1 - x0) * i / max(1, ridges - 1), cy, z + 0.0035), m, bevel=0.0018)
    return (bx, cy, bw + 0.010, bd + 0.010, 0.06)


def faucet(x, y, z=TOP, h=0.24, reach=0.17, m='krom'):
    """Keran leher angsa, tuas di kanan."""
    lathe([(0, 0), (0.027, 0), (0.027, 0.006), (0.019, 0.012), (0.018, 0.055), (0.013, 0.062), (0, 0.062)], (x, y, z), m, 20)
    r = reach / 2
    tube([(x, y, z + 0.05), (x, y, z + h * 0.7)] + arc((x, y - r, z + h), r, 0, 180, 12, 'yz') + [(x, y - reach, z + h - 0.045)], 0.0105, m, 12)
    cyl(0.0135, 0.026, (x, y - reach, z + h - 0.062), m, 14, 0.002)
    cyl(0.010, 0.032, (x + 0.028, y, z + 0.036), m, 14, 0.002, axis='x')
    box((0.010, 0.011, 0.075), (x + 0.043, y, z + 0.034), m, bevel=0.004, rot=(0, 24, 0))


def p_trap(x, y, z, m='plastik_putih'):
    """Leher angsa pembuangan di bawah wastafel ke dinding belakang."""
    r = 0.045
    cyl(0.034, 0.03, (x, y, z - 0.03), m, 16)
    tube([(x, y, z - 0.02), (x, y, z - 0.14)] + arc((x, y + r, z - 0.16), r, 180, 360, 10, 'yz') + [(x, y + 2 * r, z - 0.12), (x, y + 2 * r + 0.02, z - 0.10), (x, BACK - 0.01, z - 0.10)], 0.019, m, 10)


def burner(x, y, z, r=0.105):
    """Satu tungku: mangkuk baja, kepala kuningan, tutup hitam, grid besi 4 jari. Muka grid = z + 0,040."""
    lathe([(0, 0), (0.078, 0), (0.080, 0.004), (0.070, 0.005), (0.056, 0.002), (0, 0.002)], (x, y, z), 'stainless', 24)
    lathe([(0, 0), (0.040, 0), (0.044, 0.008), (0.047, 0.015), (0.044, 0.018), (0, 0.018)], (x, y, z + 0.002), 'kuningan', 24)
    lathe([(0, 0), (0.036, 0), (0.037, 0.004), (0.030, 0.007), (0, 0.008)], (x, y, z + 0.0195), 'baja_hitam', 20)
    ring = rounded_rect(2 * r, 2 * r, 0.03, 3)
    tube([(x + p[0], y + p[1], z + 0.030) for p in ring], 0.0048, 'baja_hitam', 6, closed=True)
    prof = [(r + 0.004, 0), (r + 0.004, 0.034), (r - 0.004, 0.040), (0.030, 0.040), (0.028, 0.033), (r - 0.012, 0.029), (r - 0.007, 0.022), (r - 0.006, 0)]
    for a in (0, 90, 180, 270):
        prism(prof, 0.009, (x, y, z), 'baja_hitam', bevel=0.0015, rot=(0, 0, a))


def knob(x, y, z, m='plastik_hitam'):
    lathe([(0, 0), (0.023, 0), (0.023, 0.003), (0.0185, 0.005), (0.0165, 0.022), (0.014, 0.024), (0, 0.024)], (x, y, z), m, 20)
    box((0.0035, 0.017, 0.002), (x, y - 0.006, z + 0.0232), 'plastik_putih', bevel=0)


def flex(points, n=4):
    """Haluskan jalur selang (Catmull-Rom), n titik per ruas."""
    P = [Vector(p) for p in points]
    P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
    out = []
    for a, b, c, d in zip(P, P[1:], P[2:], P[3:]):
        for i in range(n):
            t = i / n
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out + [tuple(P[-2])]


def band(r, t, a0, a1, h, loc, m, n=10, **k):
    """Pita melingkar tegak (kerah tabung, pelindung)."""
    A = [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]
    pts = [((r + t) * math.cos(a), (r + t) * math.sin(a)) for a in A] + [(r * math.cos(a), r * math.sin(a)) for a in reversed(A)]
    return prism(pts, h, loc, m, plane='xy', bevel=0.0015, **k)


def gas_cylinder(x, y, z, m='plastik_hijau'):
    """Tabung gas 3 kg generik (tanpa merek), diameter 0,26, tinggi total 0,41. Kembalikan titik keluar selang."""
    lathe([(0.086, 0), (0.095, 0), (0.095, 0.034), (0.086, 0.034)], (x, y, z), m, 22)
    lathe([(0, 0.022), (0.060, 0.024), (0.098, 0.038), (0.122, 0.066), (0.130, 0.100), (0.130, 0.158), (0.1325, 0.161), (0.1325, 0.169), (0.130, 0.172),
           (0.130, 0.225), (0.122, 0.260), (0.098, 0.290), (0.060, 0.306), (0.024, 0.310), (0.024, 0.318), (0, 0.318)], (x, y, z), m, 24)
    for a in (0, 180):
        band(0.076, 0.0045, a + 28, a + 152, 0.105, (x, y, z + 0.295), m, 8)
    tube([(x + 0.0785 * math.cos(k * math.pi / 11), y + 0.0785 * math.sin(k * math.pi / 11), z + 0.400) for k in range(22)], 0.0065, m, 6, closed=True)
    cyl(0.013, 0.036, (x, y, z + 0.312), 'kuningan', 14)
    # regulator
    cyl(0.026, 0.020, (x, y, z + 0.346), 'aluminium', 18, 0.003)
    cyl(0.017, 0.022, (x, y, z + 0.366), 'plastik_hitam', 14, 0.004)
    cyl(0.008, 0.045, (x + 0.042, y, z + 0.356), 'aluminium', 10, axis='x')
    return (x + 0.064, y, z + 0.356)


# ---------------------------------------------------------------- isi rak (ringan)

def plates(x, y, z, r=0.1, n=5, m='keramik_putih', seg=20):
    p = [(0, 0), (r * 0.55, 0)]
    for i in range(n):
        p += [(r, 0.014 + i * 0.007), (r, 0.017 + i * 0.007), (r * 0.9, 0.0175 + i * 0.007)]
    p += [(r * 0.6, 0.008 + (n - 1) * 0.007), (0, 0.007 + (n - 1) * 0.007)]
    return lathe(p, (x, y, z), m, seg)


def bowl(x, y, z, r=0.07, h=0.055, m='keramik_putih', seg=18):
    return lathe([(0, 0), (r * 0.45, 0), (r * 0.48, 0.006), (r * 0.8, h * 0.45), (r, h), (r * 0.96, h), (r * 0.74, h * 0.45), (r * 0.4, 0.010), (0, 0.009)], (x, y, z), m, seg)


def cup(x, y, z, r=0.034, h=0.09, m='kaca_buram', seg=14):
    return lathe([(0, 0), (r * 0.82, 0), (r, h), (r * 0.92, h), (r * 0.74, 0.007), (0, 0.007)], (x, y, z), m, seg)


def bottle(x, y, z, r=0.033, h=0.24, m='plastik_putih', cap='plastik_biru', seg=14):
    return [lathe([(0, 0), (r * 0.9, 0), (r, 0.006), (r, h * 0.62), (r * 0.8, h * 0.74), (r * 0.42, h * 0.84), (r * 0.42, h * 0.92), (0, h * 0.92)], (x, y, z), m, seg),
            cyl(r * 0.5, h * 0.1, (x, y, z + h * 0.9), cap, 10, 0.001)]


def tub(w, d, h, x, y, z, m='kaca_buram', lid='plastik_biru'):
    """Kotak makan bertutup."""
    return [prism(rounded_rect(w * 0.95, d * 0.95, 0.018, 3), h - 0.008, (x, y, z), m, plane='xy', bevel=0),
            prism(rounded_rect(w, d, 0.02, 3), 0.011, (x, y, z + h - 0.011), lid, plane='xy', bevel=0.002)]


def pot(x, y, z, r=0.1, h=0.11, m='aluminium'):
    """Panci bertutup dengan dua kuping."""
    out = [lathe([(0, 0), (r * 0.94, 0), (r, 0.008), (r, h), (r * 1.04, h + 0.002), (r * 1.04, h + 0.006), (r * 0.7, h + 0.020), (0, h + 0.026)], (x, y, z), m, 22),
           lathe([(0, 0), (0.008, 0), (0.008, 0.010), (0.016, 0.014), (0.013, 0.022), (0, 0.022)], (x, y, z + h + 0.025), 'plastik_hitam', 12)]
    for s in (-1, 1):
        out.append(tube([(x + s * (r - 0.002), y - 0.028, z + h * 0.78), (x + s * (r + 0.024), y - 0.022, z + h * 0.8), (x + s * (r + 0.024), y + 0.022, z + h * 0.8), (x + s * (r - 0.002), y + 0.028, z + h * 0.78)], 0.0045, 'plastik_hitam', 6))
    return out


# ---------------------------------------------------------------- kayu (meja & kursi)

def curved_rail(w, t, h, bow, loc, m, lean=0.0, n=8, bevel=0.004):
    """Bilah mendatar melengkung ke belakang (+Y) sebesar bow, dimiringkan lean derajat."""
    f = lambda x: bow * (1 - (2 * x / w) ** 2)
    X = [-w / 2 + w * i / n for i in range(n + 1)]
    pts = [(x, f(x) - t / 2) for x in X] + [(x, f(x) + t / 2) for x in reversed(X)]
    return prism(pts, h, loc, m, plane='xy', bevel=bevel, rot=(-lean, 0, 0), grain=0)


def scoop_seat(w, d, t, loc, m, dip=0.010, n=10):
    """Papan duduk cekung dengan tepi membulat. loc = tengah alas."""
    e = 0.006
    ax = lambda s: [-s / 2, -s / 2 + e] + [-s / 2 + e + (s - 2 * e) * i / (n - 2) for i in range(1, n - 2)] + [s / 2 - e, s / 2]
    X, Y = ax(w), ax(d)
    N = len(X)
    verts, faces = [], []
    for j, y in enumerate(Y):
        for i, x in enumerate(X):
            u, v = 2 * x / w, 2 * (y - 0.02) / d
            z = t - dip * max(0, 1 - u ** 4) * max(0, 1 - v ** 4)
            if i in (0, N - 1) or j in (0, N - 1):
                z = t - e
            verts.append((x, y, z))
    for j in range(N - 1):
        for i in range(N - 1):
            k = j * N + i
            faces.append((k, k + 1, k + N + 1, k + N))
    rim = [i for i in range(N)] + [j * N + N - 1 for j in range(1, N)] + [(N - 1) * N + i for i in range(N - 2, -1, -1)] + [j * N for j in range(N - 2, 0, -1)]
    b0 = len(verts)
    verts += [(verts[k][0] * 0.985, verts[k][1] * 0.985, 0) for k in rim]
    L = len(rim)
    faces += [(rim[a], rim[(a + 1) % L], b0 + (a + 1) % L, b0 + a) for a in range(L)]
    faces.append(tuple(range(b0, b0 + L)))
    return mesh(verts, faces, loc, m, smooth=50)


def peg(x, y, z, axis='y', r=0.0055, m='kayu_oak'):
    """Pasak kayu yang tampak 1 mm di muka sambungan."""
    return cyl(r, 0.012, (x, y, z), m, 10, 0.001, axis=axis)


# ---------------------------------------------------------------- tambahan gelombang 2

def recenter(d):
    """Geser semua mesh (termasuk MOVE_) sebelum metadata ditulis, untuk benda yang tidak simetris terhadap y = 0."""
    shift([o for o in bpy.context.scene.objects if o.type == 'MESH'], d)


def turn(parts, deg=90):
    """Putar bagian (rot asal 0) mengelilingi sumbu Z dunia; +90 membuat muka depan (-Y) menghadap +X."""
    R = Matrix.Rotation(math.radians(deg), 3, 'Z')
    for o in parts:
        o.location = R @ Vector(o.location)
        o.rotation_euler.z += math.radians(deg)
    return parts


def sweep_l(prof, m, s=0.45, d=0.60, **k):
    """Profil tertutup [(jarak dari bibir depan, z)] disapu sepanjang L modul sudut dengan sambungan mitre."""
    f = s - d                                   # bibir depan: y = f (lengan belakang), x = -f (lengan kiri)
    n = len(prof)
    v = [(s, f + o, z) for o, z in prof] + [(-f - o, f + o, z) for o, z in prof] + [(-f - o, -s, z) for o, z in prof]
    faces = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in (0, 1) for i in range(n)]
    faces += [tuple(range(n)), tuple(range(2 * n, 3 * n))]
    return mesh(v, faces, (0, 0, 0), m, smooth=50, **k)


def disc(r, h, x, y, z, m, seg=20, e=0.004):
    """Cakram bertepi bulat ringan."""
    return lathe([(0, 0), (r - e, 0), (r, e), (r, h - e), (r - e, h), (0, h)], (x, y, z), m, seg)


def jar(x, y, z, r=0.04, h=0.12, isi='tanah', lid='kayu_jati', seg=14, fill=0.7):
    """Toples kaca berisi."""
    return [cyl(r, h, (x, y, z), 'kaca_bening', seg, 0), cyl(r * 0.92, h * fill, (x, y, z + 0.003), isi, seg, 0),
            cyl(r * 1.06, 0.018, (x, y, z + h), lid, seg, 0.003)]


def wire(points, r=0.003, m='krom', seg=6, closed=False):
    return tube(points, r, m, seg, closed)


def slab_top(L, D, t, z, m, r=0.02, bevel=0.005):
    return prism(rounded_rect(L, D, r, 5), t, (0, 0, z), m, plane='xy', bevel=bevel, grain=0)


def round_top(r, t, z, m, seg=48):
    """Daun meja bundar dari tekstur kayu searah (UV kotak)."""
    ob = lathe([(0, 0), (r - 0.018, 0), (r - 0.004, 0.012), (r, t - 0.006), (r - 0.005, t), (0, t)], (0, 0, z), m, seg)
    uv_box(ob.data, 0)
    return ob


def shell(path, m, t=0.010, nx=8, loc=ZERO):
    """Kulit kursi melengkung. path = [(y, z, lebar, naik_tepi, maju_tepi)] dari depan jok ke puncak sandaran."""
    n = len(path)
    P = []
    for i, (y, z, w, up, fw) in enumerate(path):
        a, b = path[max(0, i - 1)], path[min(n - 1, i + 1)]
        d = Vector((0, b[0] - a[0], b[1] - a[1])).normalized()
        nr = Vector((0, -d.z, d.y))             # ke atas pada jok, ke depan pada sandaran
        row = []
        for j in range(nx + 1):
            u = 2 * j / nx - 1
            q = Vector((u * w / 2, y - fw * u * u, z + up * u * u))
            row.append((q, nr))
        P.append(row)
    V = [tuple(q) for r in P for q, _ in r] + [tuple(q - nr * t) for r in P for q, nr in r]
    N, k = n * (nx + 1), nx + 1
    F = []
    for i in range(n - 1):
        for j in range(nx):
            a = i * k + j
            F += [(a, a + 1, a + k + 1, a + k), (N + a, N + a + k, N + a + k + 1, N + a + 1)]
    rim = [j for j in range(k)] + [i * k + nx for i in range(1, n)] + [(n - 1) * k + j for j in range(nx - 1, -1, -1)] + [i * k for i in range(n - 2, 0, -1)]
    F += [(rim[i], rim[(i + 1) % len(rim)], N + rim[(i + 1) % len(rim)], N + rim[i]) for i in range(len(rim))]
    return mesh(V, F, loc, m, smooth=60)


def seat_point(z, y=0.0, x=0.0, id='duduk', back=0.56, actions=('sit', 'eat')):
    """Titik duduk kursi makan: menghadap meja (-Y), didekati dari belakang."""
    interact(id, list(actions), (x, y, z), 0, 'sit', approach=(x, back))
