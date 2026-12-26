"""Pack environment: rumah tetangga, jalan, dan suasana kampung. Depan = -Y (menghadap jalan)."""
import math
import random
from mathutils import Vector
from griya import (apply_mods, asset, box, collider, cut, cyl, interact, join, lathe, leaf, light, mesh, moving, prism, rounded_rect, shift, snap, sphere, tube, arc)
from environment_kit import (b, beam, behind, door, fender, frame, gable, gutter, hip, nok, put, raw, rim, shutter, slope, sweep, text, wall, wheel, window)


def shell(x0, x1, y0, y1, z, H, front=(), right=(), back=(), left=(), m='cat_putih', mf=None):
    cx, cy, t = (x0 + x1) / 2, (y0 + y1) / 2, 0.15
    return [put(wall(x1 - x0, H, front, mf or m), (cx, y0, z)), put(wall(x1 - x0, H, back, m), (cx, y1, z), 180),
            put(wall(y1 - y0 - 2 * t, H, right, m), (x1, cy, z), 90), put(wall(y1 - y0 - 2 * t, H, left, m), (x0, cy, z), -90)]


def pot(x, y, h=0.45, s=1.0, m='genteng_tanah', kind='daun_hijau', seed=1):
    rd = random.Random(seed)
    o = [lathe([(0, 0), (0.13 * s, 0), (0.19 * s, 0.30 * s), (0.205 * s, 0.30 * s), (0.205 * s, 0.35 * s), (0.17 * s, 0.35 * s), (0.165 * s, 0.31 * s), (0, 0.31 * s)], (x, y, 0), m, seg=12)]
    for i in range(9):
        o.append(leaf(h * rd.uniform(0.8, 1.2), h * 0.26, (x, y, 0.3 * s), kind, rot=(rd.uniform(35, 70), 0, 40 * i + rd.uniform(-12, 12)), bend=0.6, seg=4))
    return shift(o, (0, 0, 0))


def low(objs, z):
    return shift(objs, (0, 0, z))


# ==================================================================== rumah A: tropis minimalis

@asset('rumah_tetangga_a', 'Rumah Tetangga Tropis Minimalis', 'rumah_tetangga', placement='ground', price=0, styles=['tropis', 'minimalis'],
       tags=['tetangga', 'rumah'], preview=True, tri_budget=15000, thumb_az=28)
def rumah_a():
    z, H = 0.3, 3.0
    # massa utama beratap pelana dan massa samping beratap datar
    b((6.2, 8.2, z), (-1.4, 2.4, 0), 'batu_alam', 0.01)
    b((3.3, 6.2, z), (2.95, 3.4, 0), 'batu_alam', 0.01)
    shell(-4.4, 1.6, -1.6, 6.4, z, H, m='cat_putih',
          front=[(-1.5, 0.3, 2.9, 2.3, window(2.9, 2.3, 'baja_hitam', 3, top=0.55, sill=None))],
          left=[(1.5, 0.9, 1.4, 1.3, window(1.4, 1.3, 'baja_hitam')), (-2.2, 0.9, 1.4, 1.3, window(1.4, 1.3, 'baja_hitam'))],
          back=[(1.2, 0.9, 1.2, 1.2, window(1.2, 1.2, 'baja_hitam')), (-1.6, 0, 0.9, 2.1, door(0.9, 2.1, 'kayu_oak'))])
    shell(1.6, 4.5, 0.4, 6.4, z, H, m='cat_arang',
          front=[(0.35, 0, 1.15, 2.35, door(1.15, 2.35, 'kayu_jati', 'baja_hitam', handle='stainless'))],
          right=[(0.5, 1.6, 1.6, 0.7, window(1.6, 0.7, 'baja_hitam', curtain=None, sill=None))])
    out, top = gable(-5.0, 2.2, -2.3, 7.0, z + H + 0.02, 32)
    rise = 3.0 * math.tan(math.radians(32))
    for y, sgn in ((-1.6, 1), (6.4, -1)):  # muka segitiga
        prism([(-4.4, z + H), (1.6, z + H), (-1.4, z + H + rise)], 0.15, (0, y + sgn * 0.075, 0), 'cat_putih', bevel=0)
    # kisi kayu pada segitiga depan
    for i in range(15):
        x = -1.4 + (i - 7) * 0.2
        h = rise * (1 - abs(x + 1.4) / 3.0) - 0.42
        if h > 0.15:
            b((0.05, 0.05, h), (x, -1.64, z + H + 0.12), 'kayu_jati', 0)
    b((3.1, 0.03, 0.05), (-1.4, -1.66, z + H + 0.1), 'kayu_jati', 0)
    # pelat beton atap samping + kanopi
    b((3.3, 9.6, 0.16), (3.15, 1.75, z + H), 'beton_halus', 0.012)
    b((3.42, 9.72, 0.1), (3.15, 1.75, z + H + 0.13), 'baja_hitam', 0.008)
    b((3.2, 9.5, 0.03), (3.15, 1.75, z + H + 0.21), 'beton_halus', 0)
    for x in (1.75, 4.6):
        b((0.12, 0.12, 3.3), (x, -2.85, 0), 'baja_hitam', 0.006)
    for i in range(9):  # penyekat kayu carport
        b((0.05, 0.1, 2.5), (4.62, -2.3 + i * 0.28, 0.35), 'kayu_jati', 0)
    # bidang batu alam sebagai aksen
    b((1.15, 0.12, 3.02), (0.95, -1.66, z), 'batu_alam', 0.006)
    cyl(0.045, 0.2, (0.95, -1.78, 2.35), 'baja_hitam', seg=10)
    # teras dek dan anak tangga
    b((4.6, 1.4, 0.24), (-1.9, -2.3, 0), 'dek_kayu', 0.01)
    b((1.8, 0.4, 0.13), (-1.9, -3.2, 0), 'beton_halus', 0.01)
    b((1.6, 1.3, 0.28), (2.35, -0.25, 0), 'beton_halus', 0.01)
    # kursi teras
    for x in (-3.4, -2.6):
        b((0.5, 0.5, 0.05), (x, -2.2, 0.62), 'kayu_jati', 0.006)
        b((0.5, 0.05, 0.42), (x, -1.97, 0.66), 'kayu_jati', 0.006, rot=(-8, 0, 0))
        for sx in (-1, 1):
            for sy in (-1, 1):
                b((0.04, 0.04, 0.38), (x + sx * 0.22, -2.2 + sy * 0.22, 0.24), 'kayu_jati', 0)
    gutter((-5.0, -2.3, z + H - 0.03), (-5.0, 7.0, z + H - 0.03), (-4.46, 6.6, 0.05))
    # AC luar, meter
    b((0.75, 0.28, 0.55), (4.68, 4.6, 2.0), 'plastik_putih', 0.02, seg=2, rot=(0, 0, 90))
    cyl(0.2, 0.02, (4.83, 4.5, 2.28), 'plastik_hitam', axis='x', seg=16)
    # halaman: jalur mobil, setapak, pagar
    b((3.1, 4.3, 0.05), (3.15, -4.25, 0), 'paving', 0)
    for i in range(5):
        b((0.9, 0.42, 0.05), (-1.9, -3.75 - i * 0.55, 0), 'beton_halus', 0.008)
    y = -6.4
    b((6.2, 0.16, 0.55), (-1.9, y, 0), 'batu_alam', 0.008)
    b((6.24, 0.22, 0.05), (-1.9, y, 0.55), 'beton_halus', 0.006)
    for x in (-5.0, -1.9, 1.2):
        b((0.05, 0.05, 1.0), (x, y, 0.6), 'baja_hitam', 0)
    for i in range(7):
        b((6.2, 0.022, 0.08), (-1.9, y, 0.68 + i * 0.13), 'kayu_jati', 0)
    for x in (1.42, 4.92):
        b((0.24, 0.24, 1.75), (x, y, 0), 'cat_arang', 0.01)
    b((3.26, 0.05, 0.06), (3.17, y - 0.02, 0.08), 'baja_hitam', 0)  # gerbang geser
    b((3.26, 0.05, 0.06), (3.17, y - 0.02, 1.5), 'baja_hitam', 0)
    for i in range(22):
        b((0.03, 0.03, 1.4), (1.62 + i * 0.148, y - 0.02, 0.1), 'baja_hitam', 0)
    for x in (-5.0, 5.0):
        b((0.12, 13.4, 1.5), (x, 0.3, 0), 'cat_putih', 0.006)
        b((0.17, 13.4, 0.05), (x, 0.3, 1.5), 'beton_halus', 0)
    for i, x in enumerate((-4.4, -0.2, 0.5)):
        low(pot(x, -2.55 if i else -5.6, 0.6, 1.1, 'beton_halus', 'daun_tua', i), 0.24 if i else 0)
    collider((9.5, 9.0, 3.4), (0, 2.2, 0))
    collider((6.4, 0.24, 1.6), (-1.9, y, 0))
    collider((3.7, 0.24, 1.6), (3.17, y, 0))


# ==================================================================== rumah B: rumah lama limasan berteras

def pillar_old(x, y, z, h):
    b((0.3, 0.3, 0.35), (x, y, z), 'teraso', 0.015)
    cyl(0.085, h - 0.5, (x, y, z + 0.35), 'cat_putih', seg=14, bevel=0)
    b((0.24, 0.24, 0.08), (x, y, z + h - 0.15), 'cat_putih', 0.01)
    b((0.3, 0.3, 0.07), (x, y, z + h - 0.07), 'cat_putih', 0.01)


@asset('rumah_tetangga_b', 'Rumah Tetangga Limasan Lama', 'rumah_tetangga', placement='ground', price=0, styles=['klasik', 'kampung'],
       tags=['tetangga', 'rumah'], preview=True, tri_budget=15000, thumb_az=-30)
def rumah_b():
    z, H, gr, wd = 0.45, 3.2, 'cat_hijau_sage', 'kayu_jati'
    b((8.8, 7.6, z), (0, 2.6, 0), 'batu_kali', 0.012)
    b((8.8, 2.5, z), (0, -2.45, 0), 'batu_kali', 0.012)
    b((8.7, 2.45, 0.03), (0, -2.45, z), 'ubin_tegel_kunci', 0)

    def jend():
        return window(1.1, 1.5, wd, 2, bars=5, top=0.4, sill='teraso')
    shell(-4.2, 4.2, -1.2, 6.2, z, H, m='cat_krem',
          front=[(0, 0, 1.6, 2.6, door(1.6, 2.6, wd, gr, leaves=2)), (-2.6, 0.85, 1.1, 1.5, jend()), (2.6, 0.85, 1.1, 1.5, jend())],
          right=[(-1.6, 0.9, 1.1, 1.4, window(1.1, 1.4, wd, 2, sill='teraso')), (1.7, 0.9, 1.1, 1.4, window(1.1, 1.4, wd, 2, sill='teraso'))],
          left=[(-1.6, 0.9, 1.1, 1.4, window(1.1, 1.4, wd, 2, sill='teraso')), (1.7, 0.9, 1.1, 1.4, window(1.1, 1.4, wd, 2, sill='teraso'))],
          back=[(-2, 0, 0.9, 2.1, door(0.9, 2.1, wd)), (1.5, 1.0, 1.1, 1.1, window(1.1, 1.1, wd, 2, sill='teraso'))])
    # lis dinding bawah dan daun krepyak terbuka
    for x, w in ((-2.55, 3.4), (2.55, 3.4)):
        b((w, 0.05, 0.7), (x, -1.215, z), 'ubin_tegel_merah', 0.006)
        b((w, 0.07, 0.05), (x, -1.22, z + 0.7), 'cat_putih', 0.006)
    for xc in (-2.6, 2.6):
        for s in (-1, 1):
            o = join(shutter(0.55, 1.5, gr))
            o.location = (xc + s * 0.56, -1.24, z + 0.85)
            o.rotation_euler = (0, 0, math.radians(-12 if s > 0 else 192))
    # atap limas utama
    hip(-5.0, 5.0, -1.95, 7.0, z + H, 33)
    # atap teras lebih rendah, tiga sisi
    zt, c, s = 2.95, math.cos(math.radians(20)), math.sin(math.radians(20))
    run, S = 3.05, 3.05 / math.cos(math.radians(20))
    slope((-4.9, -4.25, zt), (1, 0, 0), (0, c, s), 9.8, S, 0.9, 8.9)
    rv = run * s / c
    for sx in (-1, 1):
        nok((sx * 4.9, -4.25, zt + 0.02), (sx * 4.0, -4.25 + run, zt + rv + 0.02))
        p = [(sx * 4.9, -4.25, zt - 0.05), (sx * 4.9, -1.2, zt - 0.05), (sx * 4.0, -1.2, zt + rv - 0.05)]
        raw(p, [[0, 1, 2] if sx > 0 else [0, 2, 1]], ['genteng_tanah'], lambda q, _n: (q.y, abs(q.x)))
        b((0.03, 3.0, 0.18), (sx * 4.87, -2.73, zt - 0.2), 'kayu_putih', 0.004)
    b((9.8, 0.03, 0.2), (0, -4.22, zt - 0.2), 'kayu_putih', 0.004)
    for i in range(24):  # gigi balang lisplang
        x = -4.7 + i * 9.4 / 23
        mesh([(x - 0.17, -4.235, zt - 0.2), (x + 0.17, -4.235, zt - 0.2), (x, -4.235, zt - 0.36), (x - 0.17, -4.215, zt - 0.2), (x + 0.17, -4.215, zt - 0.2), (x, -4.215, zt - 0.36)],
             [[0, 2, 1], [3, 4, 5], [0, 3, 5, 2], [1, 2, 5, 4]], material='kayu_putih')
    b((9.6, 3.0, 0.02), (0, -2.7, zt - 0.08), 'kayu_putih', 0)
    for x in (-4.1, -1.35, 1.35, 4.1):
        pillar_old(x, -3.5, z, zt - z - 0.08)
    b((8.6, 0.14, 0.16), (0, -3.5, zt - 0.24), wd, 0.008)
    # pagar teras kayu
    for x0, x1 in ((-4.0, -1.45), (1.45, 4.0)):
        for zz in (0.12, 0.72):
            b((x1 - x0, 0.06, 0.06), ((x0 + x1) / 2, -3.5, z + zz), gr, 0.006)
        n = 9
        for i in range(n):
            lathe([(0.02, 0), (0.014, 0.18), (0.03, 0.32), (0.014, 0.46), (0.02, 0.56)], (x0 + (x1 - x0) * (i + 0.5) / n, -3.5, z + 0.17), gr, seg=6)
    for i, d in enumerate((0.35, 0.7)):
        b((2.4, 0.4, z - 0.15 * (i + 1)), (0, -3.7 - d + 0.15, 0), 'ubin_tegel_merah', 0.01)
    # bangku teras dan lampu gantung
    b((1.3, 0.42, 0.04), (-2.7, -1.75, z + 0.42), wd, 0.006)
    b((1.3, 0.04, 0.4), (-2.7, -1.55, z + 0.5), wd, 0.006)
    for x in (-3.28, -2.12):
        for y in (-1.92, -1.56):
            b((0.05, 0.05, 0.42), (x, y, z), wd, 0)
    cyl(0.008, 0.3, (0, -2.6, zt - 0.4), 'kuningan', seg=6, bevel=0)
    lathe([(0, 0), (0.09, 0.03), (0.12, 0.12), (0.05, 0.2), (0, 0.2)], (0, -2.6, zt - 0.58), 'lampu_hangat', seg=12)
    gutter((-4.9, -4.3, zt - 0.03), (4.9, -4.3, zt - 0.03), (4.45, -3.6, 0.05))
    # pagar depan rendah bertiang bata dan besi
    y = -6.4
    for x in (-5, -2.95, -0.95, 0.95, 2.95, 5):
        b((0.32, 0.32, 1.25), (x, y, 0), 'bata_merah', 0.01)
        b((0.4, 0.4, 0.06), (x, y, 1.25), 'beton_halus', 0.012)
    for x0, x1 in ((-5, -2.95), (-2.95, -0.95), (0.95, 2.95), (2.95, 5)):
        w, xc = x1 - x0 - 0.32, (x0 + x1) / 2
        b((w, 0.18, 0.4), (xc, y, 0), 'bata_merah', 0.006)
        for zz in (0.5, 0.95):
            b((w, 0.025, 0.035), (xc, y, zz), 'baja_hitam', 0)
        for i in range(9):
            x = xc - w / 2 + w * (i + 0.5) / 9
            b((0.016, 0.016, 0.68), (x, y, 0.4), 'baja_hitam', 0)
            cyl(0.018, 0.07, (x, y, 1.08), 'baja_hitam', seg=4, bevel=0, r2=0.001)
    for s in (-1, 1):  # gerbang ganda
        for zz in (0.12, 0.6, 1.05):
            b((0.76, 0.03, 0.04), (s * 0.39, y, zz), 'baja_hitam', 0)
        for i in range(6):
            b((0.018, 0.018, 1.0), (s * (0.04 + i * 0.14), y, 0.1), 'baja_hitam', 0)
    for x in (-5, 5):
        b((0.14, 13.2, 1.3), (x, 0.4, 0), 'bata_putih', 0.006)
    b((1.7, 1.75, 0.05), (0, -5.4, 0), 'ubin_tegel_merah', 0)
    low(pot(-3.9, -4.6, 0.7, 1.3, kind='daun_hijau', seed=4), 0)
    low(pot(3.9, -4.6, 0.7, 1.3, kind='daun_muda', seed=5), 0)
    collider((8.9, 9.9, 3.4), (0, 1.3, 0))
    collider((4.3, 0.4, 1.3), (-2.97, y, 0))
    collider((4.3, 0.4, 1.3), (2.97, y, 0))


# ==================================================================== rumah C: ruko dua lantai

@asset('rumah_tetangga_c', 'Ruko Tetangga Dua Lantai', 'rumah_tetangga', placement='ground', price=0, styles=['minimalis', 'kampung'],
       tags=['tetangga', 'ruko'], preview=True, tri_budget=15000, thumb_az=30)
def rumah_c():
    x0, x1, y0, y1, z = -3.0, 3.0, -3.0, 6.0, 0.15
    H1, H2, zl = 3.5, 3.2, 3.8
    b((6.1, 9.1, z), (0, 1.5, 0), 'beton_halus', 0.01)
    # lantai dasar: pintu gulung + pintu kaca
    roll = frame(3.0, 2.8, 0.07, 'baja_hitam', bottom=False)
    n = 24
    vs, fs = [], []
    for i in range(n + 1):
        zz = 2.62 * i / n
        for k, (dy, dz) in enumerate(((0.0, 0), (-0.018, 0.03), (-0.018, 0.075))):
            if i < n:
                vs += [(-1.43, 0.09 + dy, zz + dz), (1.43, 0.09 + dy, zz + dz)]
    for i in range(len(vs) // 2 - 1):
        fs.append([i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2])
    roll.append(raw(vs, fs, ['aluminium'], lambda c, _n: (c.x, c.z), smooth=20))
    roll += [b((2.9, 0.2, 0.26), (0, 0.06, 2.5), 'baja_hitam', 0.01), b((2.86, 0.05, 0.07), (0, 0.07, 0), 'baja_hitam', 0.004), b((0.18, 0.03, 0.03), (0, 0.03, 0.3), 'baja_hitam', 0.004)]
    shell(x0, x1, y0, y1, z, H1, m='cat_putih', mf='cat_biru_langit',
          front=[(-1.1, 0, 3.0, 2.8, roll), (1.95, 0, 1.1, 2.3, door(1.1, 2.3, 'aluminium', glass=True, handle='stainless'))],
          back=[(-1.5, 0, 0.9, 2.1, door(0.9, 2.1, 'kayu_mahoni')), (1.2, 1.2, 1.2, 1.0, window(1.2, 1.0, 'aluminium'))],
          right=[(1.0, 1.9, 1.2, 0.6, window(1.2, 0.6, 'aluminium', curtain=None))])
    b((6.3, 10.3, 0.16), (0, 0.95, zl - 0.16), 'beton_halus', 0.012)
    # lantai atas mundur untuk balkon
    shell(x0, x1, y0, y1, zl, H2, m='cat_putih', mf='cat_putih',
          front=[(-1.3, 0, 2.2, 2.3, door(2.2, 2.3, 'aluminium', glass=True, leaves=2, handle='stainless')), (1.6, 0.8, 1.5, 1.5, window(1.5, 1.5, 'aluminium', 2, top=0.4))],
          back=[(0, 0.9, 1.6, 1.3, window(1.6, 1.3, 'aluminium'))],
          left=[(0, 0.9, 1.4, 1.3, window(1.4, 1.3, 'aluminium')), (2.6, 1.5, 0.7, 0.6, window(0.7, 0.6, 'aluminium', 1, curtain=None))],
          right=[(0, 0.9, 1.4, 1.3, window(1.4, 1.3, 'aluminium'))])
    b((0.35, 0.12, H2), (0.25, y0 - 0.05, zl), 'bata_merah', 0.006)
    b((6.02, 0.06, 0.12), (0, y0 - 0.02, zl + H2 - 0.14), 'cat_arang', 0.004)
    # pagar balkon
    yb = -4.05
    for p, q in (((-3.0, yb), (3.0, yb)), ((-3.0, yb), (-3.0, y0)), ((3.0, yb), (3.0, y0))):
        L = math.dist(p, q)
        beam((*p, zl + 1.0), (*q, zl + 1.0), 0.05, 0.05, 'baja_hitam')
        beam((*p, zl + 0.1), (*q, zl + 0.1), 0.03, 0.03, 'baja_hitam')
        k = int(L / 0.13)
        for i in range(k + 1):
            t = i / k
            b((0.018, 0.018, 0.9), (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, zl + 0.1), 'baja_hitam', 0)
    # papan nama dan awning
    b((5.6, 0.12, 0.75), (0, -4.2, 3.72), 'cat_arang', 0.012)
    b((5.7, 0.09, 0.04), (0, -4.22, 4.47), 'kuningan', 0.004)
    text('PERMAK & JAHIT SARI', 0.36, (0, -4.262, 4.09), 'lampu_hangat', depth=0.012)
    S = 1.55
    al = math.radians(16)
    slope((-3.0, y0 - S * math.cos(al), 3.12), (1, 0, 0), (0, math.cos(al), math.sin(al)), 6.0, S, m='atap_spandek', under='atap_spandek', wave=0.018, thick=0.012)
    for x in (-2.9, 0, 2.9):
        beam((x, y0, 2.75), (x, y0 - 1.4, 3.09), 0.035, 0.035, 'baja_hitam')
    # teras depan, kolom, atap limas
    b((6.1, 2.6, 0.12), (0, -4.35, 0), 'ubin_abu_60', 0.01)
    hip(-3.6, 3.6, -3.7, 6.7, zl + H2, 30)
    gutter((-3.6, -3.76, zl + H2 - 0.03), (3.6, -3.76, zl + H2 - 0.03), (3.1, y0 - 0.06, 0.1))
    # AC, tandon, jemuran, meja jahit di balkon
    b((0.75, 0.28, 0.55), (3.17, 3.6, 4.2), 'plastik_putih', 0.02, seg=2, rot=(0, 0, 90))
    cyl(0.2, 0.02, (3.32, 3.5, 4.48), 'plastik_hitam', axis='x', seg=16)
    for x in (2.7, -2.7):
        low(pot(x, -3.75, 0.45, 0.8, 'plastik_hitam', 'daun_hijau', int(x * 10)), zl)
    for i, (m, w) in enumerate((('kain_biru', .55), ('kain_terakota', .5), ('kain_putih', .6))):
        b((w, 0.02, 0.62), (-0.9 + i * 0.72, -3.55, zl + 0.95), m, 0.006)
    tube([(-1.4, -3.55, zl + 1.58), (1.1, -3.55, zl + 1.58)], 0.008, 'stainless', seg=5)
    for x in (-1.4, 1.1):
        b((0.03, 0.03, 1.6), (x, -3.55, zl), 'stainless', 0)
    # pagar depan rendah pada sisi, tengah terbuka untuk parkir
    for x in (-3.0, 3.0):
        b((0.14, 3.2, 1.0), (x, -4.65, 0), 'cat_biru_langit', 0.008)
        b((0.2, 3.24, 0.05), (x, -4.65, 1.0), 'beton_halus', 0.005)
        b((0.3, 0.3, 1.25), (x, -6.25, 0), 'cat_arang', 0.012)
    b((1.1, 0.14, 1.0), (2.3, -6.25, 0), 'cat_biru_langit', 0.008)
    b((5.9, 0.62, 0.02), (0, -5.95, 0), 'paving', 0)
    b((1.4, 0.38, 0.05), (-0.7, -4.5, 0.55), 'kayu_jati', 0.006)
    for x in (-1.3, -0.1):
        b((0.06, 0.34, 0.43), (x, -4.5, 0.12), 'kayu_jati', 0)
    collider((6.1, 9.1, 7.0), (0, 1.5, 0))
    for x in (-3.0, 3.0):
        collider((0.2, 3.3, 1.0), (x, -4.65, 0))


# ==================================================================== jalan

@asset('tiang_listrik', 'Tiang Listrik Beton', 'jalan', placement='ground', tags=['jalan', 'listrik'], tri_budget=6000, thumb_el=8, thumb_az=40)
def tiang_listrik():
    cyl(0.17, 9.2, (0, 0, 0), 'beton_halus', seg=16, r2=0.095, bevel=0.004)
    cyl(0.26, 0.12, (0, 0, 0), 'beton_ekspos', seg=16, bevel=0.02)
    # lengan tegangan menengah (tegak lurus arah kabel yang berjalan sepanjang X)
    for z in (8.75,):
        b((0.09, 1.9, 0.1), (0.13, 0, z), 'baja_putih', 0.004)
        for s in (-1, 1):
            beam((0.13, s * 0.62, z + 0.02), (0.05, s * 0.06, z - 0.55), 0.035, 0.035, 'baja_putih')
    ins = [(0.012, 0), (0.012, 0.05), (0.05, 0.055), (0.03, 0.085), (0.052, 0.09), (0.03, 0.12), (0.045, 0.125), (0.03, 0.16), (0.022, 0.185), (0, 0.19)]
    for i, y in enumerate((-0.85, 0.32, 0.85)):
        lathe(ins, (0.13, y, 8.85), 'kayu_mahoni', seg=12)
        snap(f'tm{i}', 'kabel', (0.13, y, 9.04), (1, 0, 0))
    # jaringan rendah: empat gelendong
    b((0.05, 0.05, 0.75), (0.17, 0, 6.75), 'baja_putih', 0.003)
    for i in range(3):
        z = 6.85 + i * 0.26
        lathe([(0.03, 0), (0.042, 0.015), (0.026, 0.045), (0.042, 0.075), (0.03, 0.09)], (0.23, 0, z), 'keramik_putih', seg=10)
        snap(f'tr{i}', 'kabel', (0.27, 0, z + 0.045), (1, 0, 0))
    # trafo kecil pada penyangga
    b((0.5, 0.08, 0.1), (0, -0.2, 5.3), 'baja_hitam', 0.004)
    b((0.08, 0.75, 0.1), (0.2, -0.45, 5.3), 'baja_hitam', 0.004)
    b((0.08, 0.75, 0.1), (-0.2, -0.45, 5.3), 'baja_hitam', 0.004)
    cyl(0.27, 0.72, (0, -0.52, 5.4), 'aluminium', seg=20, bevel=0.015)
    cyl(0.285, 0.05, (0, -0.52, 6.12), 'aluminium', seg=20, bevel=0.01)
    for i in range(14):
        a = math.radians(360 / 14 * i)
        if abs(math.sin(a) - 1) > 0.12:
            b((0.012, 0.07, 0.55), (0.3 * math.cos(a), -0.52 + 0.3 * math.sin(a), 5.48), 'aluminium', 0, rot=(0, 0, math.degrees(a) - 90))
    for x in (-0.13, 0, 0.13):
        lathe([(0.03, 0), (0.045, 0.02), (0.025, 0.05), (0.042, 0.06), (0.022, 0.1), (0.01, 0.16), (0, 0.16)], (x, -0.52, 6.17), 'kayu_mahoni', seg=10)
        tube([(x, -0.52, 6.32), (x * 0.9, -0.45, 6.9), (0.13, (-0.85, 0.32, 0.85)[round(x / 0.13) + 1], 8.9)], 0.007, 'karet_hitam', seg=5)
    b((0.3, 0.2, 0.42), (0, -0.24, 2.0), 'baja_putih', 0.01, seg=2)
    b((0.24, 0.01, 0.16), (0, -0.345, 2.2), 'plastik_merah', 0)
    text('AWAS LISTRIK', 0.036, (0, -0.352, 2.28), 'kertas', depth=0.002)
    tube([(0, -0.24, 2.42), (0, -0.2, 2.7), (0, -0.16, 5.3)], 0.022, 'plastik_hitam', seg=8)
    for i in range(9):  # pijakan
        s = 1 if i % 2 else -1
        cyl(0.009, 0.16, (s * 0.2, 0.0, 3.0 + i * 0.4), 'baja_hitam', seg=6, bevel=0, axis='x')
    collider((0.36, 0.36, 9.2))


@asset('lampu_jalan', 'Lampu Jalan', 'jalan', placement='ground', price=2500000, tags=['jalan', 'lampu'], tri_budget=3000, thumb_el=8, thumb_az=60)
def lampu_jalan():
    b((0.45, 0.45, 0.12), (0, 0, 0), 'beton_ekspos', 0.02)
    cyl(0.14, 0.02, (0, 0, 0.12), 'baja_putih', seg=16)
    for a in range(4):
        cyl(0.012, 0.04, (0.11 * math.cos(a * 1.5708 + 0.785), 0.11 * math.sin(a * 1.5708 + 0.785), 0.14), 'baja_hitam', seg=6, bevel=0)
    pts = [(0, 0, 0.14), (0, 0, 3.0), (0, 0, 5.6)] + [(0, -0.9 + 0.9 * math.cos(math.radians(t)), 5.6 + 0.75 * math.sin(math.radians(t))) for t in (15, 30, 45, 60, 75, 90)] + [(0, -1.35, 6.37)]
    tube(pts, 0.06, 'baja_putih', seg=10, radii=[0.075, 0.062, 0.05] + [0.04] * 6 + [0.032])
    cyl(0.08, 0.05, (0, 0, 3.0), 'baja_hitam', seg=12)
    b((0.13, 0.02, 0.32), (0, -0.075, 0.75), 'baja_hitam', 0.004)
    sweep([(-1.25, 6.37, 0.045, 0.035), (-1.36, 6.38, 0.10, 0.045), (-1.6, 6.39, 0.135, 0.05), (-1.85, 6.385, 0.12, 0.035), (-1.92, 6.38, 0.07, 0.015)], 'aluminium', 14)
    b((0.19, 0.42, 0.02), (0, -1.62, 6.325), 'lampu_hangat', 0.006)
    light('spot', '#ffd9a0', 4200, (0, -1.62, 6.3), 16)
    collider((0.3, 0.3, 6.4))


# ==================================================================== pos ronda

@asset('pos_ronda', 'Pos Ronda', 'bangunan_kampung', placement='ground', price=8500000, styles=['kampung', 'tropis'], tags=['jalan', 'duduk'], tri_budget=12000,
       effects=dict(sosial=12))
def pos_ronda():
    w, d, z = 2.6, 2.1, 0.5
    b((w, d, 0.12), (0, 0, 0), 'batu_kali', 0.012)
    for x in (-w / 2 + 0.08, w / 2 - 0.08):
        for y in (-d / 2 + 0.08, d / 2 - 0.08):
            b((0.11, 0.11, 2.35), (x, y, 0.12), 'kayu_jati', 0.008, grain=2)
            b((0.18, 0.18, 0.1), (x, y, 0.1), 'beton_halus', 0.012)
    b((w, 0.06, 0.12), (0, -d / 2 + 0.03, z - 0.14), 'kayu_jati', 0.006)
    for i in range(15):  # balai bilah kayu
        b((w / 15 - 0.008, d, 0.03), (-w / 2 + w / 15 * (i + 0.5), 0, z - 0.03), 'kayu_oak', 0, grain=1)

    def bilik(L, h, loc, rz):
        o = [b((L, 0.02, h), (0, 0, 0), 'rotan', 0, grain=2)]
        n = max(3, round(L / 0.32))
        for i in range(n + 1):
            o.append(cyl(0.022, h + 0.04, (-L / 2 + L * i / n, -0.018, -0.02), 'bambu', seg=7, bevel=0))
        for zz in (0, h):
            o.append(cyl(0.028, L, (0, -0.02, zz), 'bambu', seg=8, bevel=0, axis='x'))
        put(o, loc, rz)
    bilik(w - 0.2, 1.55, (0, d / 2 - 0.05, z), 0)
    for s in (-1, 1):
        bilik(d - 0.2, 0.75, (s * (w / 2 - 0.05), 0, z), -90 * s)
    for y in (-d / 2 + 0.08, d / 2 - 0.08):
        b((w + 0.1, 0.09, 0.12), (0, y, 2.42), 'kayu_jati', 0.006)
    for s in (-1, 1):
        b((0.09, d + 0.1, 0.12), (s * (w / 2 - 0.08), 0, 2.36), 'kayu_jati', 0.006)
    gable(-w / 2 - 0.45, w / 2 + 0.45, -d / 2 - 0.55, d / 2 + 0.35, 2.42, 30, fascia='kayu_jati')
    rise = (w / 2 - 0.1) * math.tan(math.radians(30))
    prism([(-w / 2 + 0.1, 2.52), (w / 2 - 0.1, 2.52), (0, 2.52 + rise)], 0.03, (0, -d / 2 + 0.06, 0), 'kayu_oak', bevel=0, grain=2)
    prism([(-w / 2 + 0.1, 2.52), (w / 2 - 0.1, 2.52), (0, 2.52 + rise)], 0.03, (0, d / 2 - 0.06, 0), 'kayu_oak', bevel=0, grain=2)
    b((1.35, 0.035, 0.3), (0, -d / 2 - 0.02, 2.5), 'plastik_hijau', 0.01, seg=2)
    text('POS RONDA', 0.17, (0, -d / 2 - 0.044, 2.65), 'kertas', depth=0.006, bold=0.002)
    # kentongan: bambu berongga dengan celah
    kx, ky, kz = -w / 2 + 0.42, -d / 2 - 0.12, 1.38
    k = cyl(0.075, 0.72, (kx, ky, kz), 'kayu_jati', seg=18, bevel=0.012)
    cut(k, box((0.03, 0.12, 0.46), (kx, ky - 0.06, kz + 0.13), 'kayu_jati', bevel=0))
    b((0.026, 0.02, 0.45), (kx, ky - 0.012, kz + 0.135), 'plastik_hitam', 0)
    lathe([(0.03, 0), (0.05, 0.03), (0.03, 0.06), (0, 0.065)], (kx, ky, kz + 0.72), 'kayu_jati', seg=12)
    tube([(kx, ky, kz + 0.77), (kx, ky + 0.02, 2.44)], 0.007, 'rotan', seg=5)
    tube([(kx + 0.13, ky, kz + 0.1), (kx + 0.14, ky, kz + 0.42)], 0.013, 'kayu_oak', seg=8)
    tube([(kx + 0.14, ky, kz + 0.42), (kx + 0.05, ky + 0.02, 2.44)], 0.003, 'rotan', seg=4)
    # lampu, tikar, termos, gelas, papan pengumuman, senter
    cyl(0.006, 0.28, (0.35, 0, 2.14), 'karet_hitam', seg=5, bevel=0)
    lathe([(0.16, 0), (0.15, 0.015), (0.03, 0.09), (0.02, 0.12), (0, 0.12)], (0.35, 0, 2.05), 'plastik_hijau', seg=16)
    sphere(0.045, (0.35, 0, 2.05), 'lampu_hangat', seg=12)
    light('point', '#ffd9a0', 700, (0.35, 0, 2.0), 6)
    b((1.7, 1.1, 0.012), (0.2, 0.1, z), 'kain_terakota', 0.004)
    lathe([(0, 0), (0.06, 0), (0.06, 0.2), (0.045, 0.24), (0.04, 0.3), (0, 0.3)], (0.85, 0.55, z + 0.012), 'plastik_merah', seg=14)
    for i, (x, y) in enumerate(((0.6, 0.42), (0.68, 0.3))):
        lathe([(0, 0), (0.028, 0), (0.034, 0.085), (0.03, 0.085), (0.026, 0.012), (0, 0.012)], (x, y, z + 0.012), 'keramik_putih', seg=10)
    b((0.8, 0.02, 0.55), (0.1, d / 2 - 0.1, 1.25), 'kayu_oak', 0.004)
    for i, (x, zz, m) in enumerate(((-0.12, 1.42, 'kertas'), (0.12, 1.35, 'cat_kuning'), (0.34, 1.45, 'kertas'))):
        b((0.18, 0.004, 0.25), (x, d / 2 - 0.113, zz), m, 0, rot=(0, (i - 1) * 4, 0))
    for x in (0.25, 0.85):
        interact(f'duduk{int(x * 100)}', ['sit', 'chat', 'relax'], (x, -d / 2 + 0.22, z), 0, 'sit', approach=(x, -d / 2 - 0.45))
    collider((w, d, z + 0.02))
    collider((w, 0.12, 2.3), (0, d / 2 - 0.06, 0))


# ==================================================================== warung

def botol(x, y, z, m, cap='plastik_merah', h=0.24, r=0.032):
    lathe([(0, 0), (r, 0), (r, h * 0.6), (r * 0.4, h * 0.82), (r * 0.4, h * 0.92)], (x, y, z), m, seg=8)
    cyl(r * 0.46, h * 0.08, (x, y, z + h * 0.92), cap, seg=8, bevel=0)


def toples(x, y, z, isi, r=0.07, h=0.2):
    cyl(r * 0.9, h * 0.72, (x, y, z + 0.006), isi, seg=10, bevel=0)
    cyl(r, h, (x, y, z), 'kaca_bening', seg=12, bevel=0)
    cyl(r * 1.02, 0.03, (x, y, z + h), 'plastik_merah', seg=12, bevel=0.004)


@asset('warung_kelontong', 'Warung Kelontong', 'bangunan_kampung', placement='ground', price=25000000, styles=['kampung'], tags=['jalan', 'warung'], tri_budget=14000,
       effects=dict(sosial=8))
def warung():
    rd = random.Random(7)
    w, d, z = 3.4, 2.5, 0.15
    b((w + 0.2, d + 0.2, z), (0, 0, 0), 'beton_halus', 0.012)
    y0, y1 = -d / 2, d / 2
    for x in (-w / 2 + 0.05, w / 2 - 0.05):
        for y in (y0 + 0.05, y1 - 0.05):
            b((0.1, 0.1, 2.5), (x, y, z), 'kayu_jati', 0.006, grain=2)

    def papan(L, h, loc, rz, m='kayu_putih'):
        n = round(h / 0.2)
        put([b((L, 0.03, h / n - 0.006), (0, 0, h / n * i), m, 0.005, rot=(3, 0, 0)) for i in range(n)], loc, rz)
    papan(w - 0.1, 2.5, (0, y1 - 0.03, z), 0, 'cat_biru_langit')
    for s in (-1, 1):
        papan(d - 0.2, 2.5, (s * (w / 2 - 0.03), 0, z), -90 * s if s < 0 else 90, 'cat_biru_langit')
    # muka: dinding rendah kiri dengan etalase, kanan pintu masuk
    papan(2.4, 0.85, (-0.45, y0 + 0.03, z), 0, 'cat_biru_langit')
    b((2.5, 0.5, 0.05), (-0.45, y0 + 0.1, z + 0.85), 'kayu_jati', 0.008)
    b((w, 0.08, 0.16), (0, y0 + 0.05, z + 2.34), 'kayu_jati', 0.006)
    b((0.08, 0.08, 2.34), (0.78, y0 + 0.05, z), 'kayu_jati', 0.006)
    # etalase kaca di atas meja
    ex, ew, ed, eh, ez, ey = -0.95, 1.4, 0.36, 0.5, z + 0.9, y0 + 0.1
    for sx in (-1, 1):
        for sy in (-1, 1):
            b((0.022, 0.022, eh), (ex + sx * (ew / 2 - 0.011), ey + sy * (ed / 2 - 0.011), ez), 'aluminium', 0)
    for zz in (0, eh / 2, eh - 0.02):
        b((ew, ed, 0.014), (ex, ey, ez + zz), 'aluminium' if zz != eh / 2 else 'kaca_bening', 0)
    b((ew - 0.03, 0.005, eh - 0.03), (ex, ey - ed / 2 + 0.008, ez + 0.01), 'kaca_bening', 0)
    pal = ['plastik_merah', 'plastik_biru', 'plastik_hijau', 'cat_kuning', 'cat_terakota', 'plastik_putih', 'bunga_kuning']
    for lv in (0.016, eh / 2 + 0.014):
        for i in range(9):
            for k in range(2):
                b((0.1, 0.09, rd.uniform(0.1, 0.19)), (ex - 0.6 + i * 0.15, ey - 0.07 + k * 0.13, ez + lv), rd.choice(pal), 0, rot=(0, 0, rd.uniform(-6, 6)))
    for i, m in enumerate(('cat_kuning', 'kayu_oak', 'plastik_merah', 'kertas', 'bunga_kuning')):
        toples(0.0 + (i % 3) * 0.2, ey - 0.08 + (i // 3) * 0.19, ez, m)
    # rak belakang penuh barang
    for x in (-1.55, -0.2, 1.15):
        b((0.04, 0.32, 1.95), (x, y1 - 0.24, z), 'kayu_oak', 0)
    for s in range(5):
        zz = z + 0.1 + s * 0.42
        b((2.74, 0.32, 0.025), (-0.2, y1 - 0.24, zz), 'kayu_oak', 0)
        x = -1.48
        while x < 1.02:
            kind = rd.random()
            if abs(x + 0.2) < 0.07:
                x += 0.1
                continue
            if kind < 0.35 and s:
                botol(x + 0.04, y1 - 0.33, zz + 0.025, rd.choice(['plastik_hijau', 'kaca_bening', 'kayu_mahoni', 'bunga_kuning']), rd.choice(pal), rd.uniform(0.2, 0.3))
                x += 0.085
            elif kind < 0.6:
                cyl(0.04, 0.12, (x + 0.05, y1 - 0.31, zz + 0.025), rd.choice(pal), seg=8, bevel=0)
                cyl(0.0405, 0.04, (x + 0.05, y1 - 0.31, zz + 0.065), 'kertas', seg=8, bevel=0)
                x += 0.1
            else:
                bw = rd.uniform(0.1, 0.2)
                b((bw - 0.01, 0.22, rd.uniform(0.14, 0.3)), (x + bw / 2, y1 - 0.25, zz + 0.025), rd.choice(pal), 0)
                x += bw + 0.01
    # renteng saset menggantung
    for i in range(8):
        x, m = -1.5 + i * 0.3, rd.choice(pal)
        tube([(x, y0 - 0.02, z + 2.34), (x, y0 - 0.02, z + 1.62)], 0.002, 'kertas', seg=3)
        for k in range(7):
            b((0.075, 0.012, 0.085), (x, y0 - 0.02 - 0.004 * (k % 2), z + 1.6 + k * 0.094), m, 0, rot=(rd.uniform(-10, 10), 0, rd.uniform(-14, 14)))
            if k % 2:
                b((0.05, 0.004, 0.03), (x, y0 - 0.031, z + 1.63 + k * 0.094), 'kertas', 0)
    # atap spandek miring + kanopi depan
    al = math.radians(11)
    S = (d + 1.75) / math.cos(al)
    slope((-w / 2 - 0.3, y0 - 1.35, z + 2.38), (1, 0, 0), (0, math.cos(al), math.sin(al)), w + 0.6, S, m='atap_spandek', under='atap_spandek', wave=0.02, thick=0.012)
    for x in (-w / 2 - 0.2, 0, w / 2 + 0.2):
        beam((x, y0 - 1.3, z + 2.33), (x, y1 + 0.3, z + 2.33 + (d + 1.6) * math.tan(al)), 0.05, 0.07, 'kayu_jati')
    for s in (-1, 1):
        b((0.07, 0.07, 2.35), (s * (w / 2 + 0.1), y0 - 1.2, 0.1), 'kayu_jati', 0.005, grain=2)
        q = [(y0, z + 2.5), (y1, z + 2.5), (y1, z + 2.36 + (d + 1.3) * math.tan(al)), (y0, z + 2.36 + 1.3 * math.tan(al))]
        prism(q, 0.03, (s * (w / 2 - 0.05), 0, 0), 'cat_biru_langit', 'yz', bevel=0)
    b((w - 0.1, 0.03, 0.15), (0, y0 + 0.05, z + 2.45), 'cat_biru_langit', 0)
    b((w - 0.1, 0.03, 0.62), (0, y1 - 0.05, z + 2.45), 'cat_biru_langit', 0)
    # papan nama
    b((2.9, 0.05, 0.46), (0, y0 - 1.4, z + 2.34), 'cat_kuning', 0.012, seg=2)
    b((2.98, 0.03, 0.54), (0, y0 - 1.38, z + 2.30), 'plastik_merah', 0.012)
    text('WARUNG BU TINI', 0.25, (0, y0 - 1.43, z + 2.62), 'plastik_merah', depth=0.008, bold=0.003)
    text('sembako - kopi - es - pulsa', 0.1, (0, y0 - 1.43, z + 2.43), 'plastik_hitam', depth=0.004)
    # depan: galon, tabung gas, peti minuman, bangku, lampu
    for i, x in enumerate((1.05, 1.36)):
        gx, gy = x + 0.55, y0 - 0.35 - 0.02 * i
        lathe([(0, 0), (0.13, 0), (0.135, 0.02), (0.135, 0.12), (0.128, 0.14), (0.135, 0.16), (0.135, 0.3), (0.05, 0.38), (0.035, 0.42), (0.035, 0.45), (0, 0.45)], (gx - 0.3, gy, 0), 'plastik_biru', seg=14)
    for i in range(3):
        gx = -1.45 + i * 0.34
        lathe([(0.1, 0), (0.1, 0.03), (0.135, 0.06), (0.14, 0.14), (0.135, 0.22), (0.07, 0.28), (0.03, 0.29), (0.03, 0.33), (0, 0.33)], (gx, y0 - 0.3, 0.0), 'daun_muda', seg=14)
        tube(arc((gx, y0 - 0.3, 0.34), 0.08, 0, 360, 12, 'xy')[:-1], 0.009, 'daun_muda', seg=5, closed=True)
    b((1.3, 0.28, 0.045), (-0.55, y0 - 0.95, 0.43), 'kayu_jati', 0.008)
    for x in (-1.08, -0.02):
        b((0.05, 0.24, 0.43), (x, y0 - 0.95, 0), 'kayu_jati', 0.004)
    sphere(0.05, (-0.45, y0 - 0.35, z + 2.2), 'lampu_putih', seg=10)
    cyl(0.02, 0.2, (-0.45, y0 - 0.35, z + 2.24), 'plastik_hitam', seg=8, bevel=0)
    light('point', '#fff1d8', 900, (-0.45, y0 - 0.35, z + 2.1), 7)
    interact('beli', ['get_food', 'drink', 'chat'], (0.35, y0 - 0.55, 0), 180, 'stand')
    interact('duduk', ['sit', 'chat', 'eat'], (-0.55, y0 - 0.95, 0.475), 0, 'sit', approach=(-0.55, y0 - 1.5))
    snap('penjual', 'karakter', (-0.3, 0.1, z), (0, -1, 0))
    collider((w, d, 2.6))
    collider((1.3, 0.28, 0.48), (-0.55, y0 - 0.95, 0))


# ==================================================================== kendaraan

def putar(name, ob, axle):
    """Roda sebagai bagian bergerak, origin di poros."""
    return moving(name, [ob], axle, axis=(1, 0, 0), range=(0, 360))


@asset('motor_bebek', 'Motor Bebek', 'kendaraan', placement='ground', price=17500000, tags=['jalan', 'kendaraan'], tri_budget=12000, thumb_az=68, thumb_el=14)
def motor():
    R, wb = 0.285, 0.62  # jari-jari roda, setengah jarak sumbu
    body, dark, tr = 'plastik_merah', 'plastik_hitam', 'baja_hitam'
    yf, yr = -wb, wb
    putar('roda_depan', wheel(R, 0.075, (0, yf, R), 0.215, 6, 'aluminium', 'motor'), (0, yf, R))
    putar('roda_belakang', wheel(R, 0.085, (0, yr, R), 0.215, 6, 'aluminium', 'motor'), (0, yr, R))
    fender(R + 0.022, 0.10, 35, 170, (0, yf, R), body, 12)
    fender(R + 0.035, 0.12, -5, 118, (0, yr, R), dark, 12)
    # garpu depan
    st, sb = (0, -0.36, 0.86), (0, yf, R)
    for s in (-1, 1):
        x = s * 0.068
        tube([(x, sb[1], sb[2]), (x, -0.505, 0.55)], 0.021, 'aluminium', seg=10)
        tube([(x, -0.51, 0.54), (x, -0.40, 0.78)], 0.016, 'krom', seg=10)
    cyl(0.055, 0.012, (0.05, yf, R), 'krom', seg=16, axis='x')
    cyl(0.085, 0.006, (0.058, yf, R), 'stainless', seg=20, axis='x')
    # tameng depan (leg shield) dan kepala
    sweep([(-0.415, 0.985, 0.06, 0.05), (-0.47, 0.93, 0.115, 0.075), (-0.475, 0.86, 0.13, 0.085), (-0.445, 0.78, 0.125, 0.07), (-0.415, 0.70, 0.11, 0.05)], body, 16, 2.4)
    sweep([(-0.555, 0.80, 0.03, 0.02), (-0.53, 0.72, 0.075, 0.04), (-0.47, 0.60, 0.10, 0.05), (-0.42, 0.50, 0.085, 0.04), (-0.385, 0.42, 0.05, 0.02)], body, 14, 2.4)
    for s in (-1, 1):  # sayap pelindung kaki
        P = [(0.055, -0.47, 0.80), (0.20, -0.36, 0.82), (0.235, -0.33, 0.66), (0.225, -0.32, 0.46), (0.17, -0.31, 0.32), (0.07, -0.34, 0.33), (0.06, -0.41, 0.55)]
        vs = [(s * x, y, z) for x, y, z in P] + [(s * x * 0.98, y + 0.022, z) for x, y, z in P]
        k = len(P)
        fs = [list(range(k)), list(range(k, 2 * k))[::-1]] + [[i, k + i, k + (i + 1) % k, (i + 1) % k] for i in range(k)]
        o = mesh(vs, fs, material=body, smooth=45)
        m = o.modifiers.new('bv', 'BEVEL')
        m.width, m.segments = 0.008, 2
        apply_mods(o)
        beam((s * 0.105, -0.47, 0.72), (s * 0.19, -0.372, 0.76), 0.012, 0.03, 'bunga_kuning')
    # batok stang, lampu, spidometer
    sweep([(-0.545, 1.01, 0.045, 0.035), (-0.50, 1.015, 0.085, 0.062), (-0.42, 1.03, 0.095, 0.06), (-0.345, 1.045, 0.075, 0.035)], body, 16, 2.4)
    sweep([(-0.572, 1.00, 0.035, 0.026), (-0.555, 1.005, 0.068, 0.046), (-0.515, 1.01, 0.078, 0.052)], 'kaca_buram', 16, 2.2)
    sphere(0.03, (0, -0.555, 1.005), 'lampu_putih', seg=10)
    b((0.10, 0.055, 0.012), (0, -0.355, 1.075), 'layar', 0.004, rot=(-24, 0, 0))
    for s in (-1, 1):
        sweep([(-0.52, 0.80, 0.022, 0.02, s * 0.115), (-0.495, 0.82, 0.03, 0.026, s * 0.125), (-0.46, 0.84, 0.02, 0.016, s * 0.13)], 'bunga_kuning', 10, 2.2)
        tube([(0, -0.40, 1.04), (s * 0.10, -0.40, 1.05), (s * 0.22, -0.355, 1.06), (s * 0.33, -0.30, 1.045)], 0.011, dark, seg=8)
        tube([(s * 0.225, -0.353, 1.06), (s * 0.34, -0.296, 1.044)], 0.017, 'karet_hitam', seg=10)
        tube([(s * 0.20, -0.385, 1.055), (s * 0.24, -0.40, 1.05), (s * 0.33, -0.36, 1.035)], 0.005, 'stainless', seg=6)
        tube([(s * 0.17, -0.375, 1.06), (s * 0.20, -0.375, 1.16), (s * 0.235, -0.38, 1.20)], 0.005, dark, seg=6)
        sweep([(-0.40, 1.225, 0.045, 0.030, s * 0.26), (-0.385, 1.225, 0.058, 0.038, s * 0.26), (-0.372, 1.225, 0.054, 0.035, s * 0.26)], dark, 12, 2.6)
        b((0.09, 0.003, 0.055), (s * 0.26, -0.3705, 1.198), 'cermin', 0)
    # rangka tengah rendah, mesin mendatar, jok, buntut
    sweep([(-0.40, 0.62, 0.05, 0.06), (-0.28, 0.50, 0.062, 0.07), (-0.10, 0.47, 0.07, 0.075), (0.06, 0.55, 0.085, 0.09), (0.16, 0.64, 0.10, 0.10)], body, 14, 2.6)
    sweep([(0.02, 0.58, 0.075, 0.05), (0.10, 0.62, 0.11, 0.095), (0.34, 0.665, 0.125, 0.085), (0.60, 0.71, 0.105, 0.065), (0.82, 0.765, 0.07, 0.042), (0.90, 0.785, 0.04, 0.02)], body, 16, 2.6)
    sweep([(-0.02, 0.715, 0.055, 0.018), (0.06, 0.745, 0.095, 0.035), (0.24, 0.755, 0.125, 0.045), (0.42, 0.785, 0.13, 0.045), (0.64, 0.815, 0.115, 0.042), (0.76, 0.835, 0.07, 0.022)], 'kulit_hitam', 16, 2.8, 70)
    sweep([(0.865, 0.735, 0.055, 0.03), (0.905, 0.745, 0.05, 0.028), (0.93, 0.75, 0.035, 0.018)], 'plastik_merah', 12, 2.4)
    tube([(-0.115, 0.50, 0.78), (-0.115, 0.72, 0.86), (-0.095, 0.86, 0.875), (0.095, 0.86, 0.875), (0.115, 0.72, 0.86), (0.115, 0.50, 0.78)], 0.011, 'krom', seg=8)
    b((0.19, 0.24, 0.17), (0, 0.09, 0.26), 'aluminium', 0.03, seg=2)
    cyl(0.085, 0.27, (0, 0.10, 0.345), 'aluminium', seg=18, axis='x', bevel=0.02)
    cyl(0.06, 0.285, (0, 0.02, 0.32), 'baja_hitam', seg=16, axis='x', bevel=0.01)
    cyl(0.052, 0.16, (0, -0.08, 0.335), 'aluminium', seg=14, axis='y')
    for i in range(5):  # sirip silinder
        b((0.15, 0.007, 0.14), (0, -0.05 - i * 0.022, 0.265), 'aluminium', 0)
    b((0.12, 0.05, 0.10), (0, -0.175, 0.285), 'baja_hitam', 0.015, seg=2)
    # lengan ayun, rantai, peredam
    for s in (-1, 1):
        beam((s * 0.075, 0.20, 0.33), (s * 0.075, yr + 0.02, R), 0.022, 0.035, tr, bevel=0.004)
        tube([(s * 0.095, yr - 0.02, R + 0.03), (s * 0.10, 0.50, 0.63)], 0.012, 'krom', seg=8)
        tube([(s * 0.095 + 0.024 * math.cos(t * 0.9) * 1, yr - 0.035 - 0.085 * t / 22 + 0.024 * math.sin(t * 0.9) * 0.3, R + 0.07 + 0.2 * t / 22 + 0.024 * math.sin(t * 0.9)) for t in range(23)], 0.005, 'plastik_merah', seg=5)
        b((0.10, 0.035, 0.02), (s * 0.19, 0.10, 0.235), 'karet_hitam', 0.006)
        cyl(0.008, 0.18, (s * 0.12, 0.10, 0.245), tr, seg=6, bevel=0, axis='x')
        b((0.07, 0.03, 0.016), (s * 0.16, 0.42, 0.33), 'karet_hitam', 0.005)
        beam((s * 0.09, 0.30, 0.36), (s * 0.13, 0.42, 0.335), 0.014, 0.02, tr)
    prism(rounded_rect(0.56, 0.09, 0.044, 4, (0.37, 0.305)), 0.03, (-0.088, 0, 0), dark, 'yz', bevel=0.006)
    tube([(0.03, -0.19, 0.31), (0.05, -0.22, 0.25), (0.09, -0.10, 0.19), (0.115, 0.15, 0.185), (0.125, 0.32, 0.22)], 0.014, 'krom', seg=8)
    sweep([(0.30, 0.215, 0.018, 0.018, 0.128), (0.36, 0.23, 0.036, 0.04, 0.135), (0.70, 0.32, 0.042, 0.047, 0.14), (0.80, 0.345, 0.034, 0.038, 0.14), (0.81, 0.348, 0.015, 0.016, 0.14)], 'krom', 14, 2.1)
    beam((0.185, 0.40, 0.29), (0.185, 0.68, 0.36), 0.006, 0.045, dark)
    # standar samping, pelat nomor
    tube([(-0.09, 0.06, 0.24), (-0.20, 0.10, 0.012), (-0.215, 0.14, 0.008)], 0.009, tr, seg=6)
    b((0.24, 0.006, 0.085), (0, 0.915, 0.60), 'plastik_putih', 0.002, rot=(-14, 0, 0))
    text('G 1945 YA', 0.05, (0, 0.913, 0.645), 'plastik_hitam', rot=(76, 0, 180), depth=0.004)
    beam((0, 0.80, 0.72), (0, 0.91, 0.62), 0.05, 0.012, dark)
    b((0.2, 0.005, 0.07), (0, -0.578, 0.865), 'plastik_putih', 0.002, rot=(12, 0, 0))
    text('G 1945 YA', 0.042, (0, -0.586, 0.902), 'plastik_hitam', rot=(102, 0, 0), depth=0.003)
    collider((0.62, 1.85, 1.05))


def car_ring(t, z0=0.93, z1=1.62):
    """Penampang rumah kaca mobil pada tinggi t (0 bahu .. 1 atap)."""
    yF, yR = -1.02 + 0.80 * t ** 0.92, 1.93 - 0.30 * t ** 1.4
    hw = 0.80 - 0.13 * t
    z = z0 + (z1 - z0) * t
    pts = [(x, y + 0.10 * (abs(x) / hw) ** 2.2 * (1 if y < 0 else -0.6), z) for x, y in rounded_rect(hw * 2, yR - yF, 0.17 - 0.03 * t, 5, (0, (yF + yR) / 2))]
    return pts


@asset('mobil_keluarga', 'Mobil Keluarga', 'kendaraan', placement='ground', price=215000000, tags=['jalan', 'kendaraan'], preview=True, tri_budget=15000, thumb_az=38, thumb_el=16)
def mobil():
    paint, dark = 'keramik_putih', 'plastik_hitam'
    L2, R, yf, yr, wx = 2.15, 0.31, -1.36, 1.29, 0.735
    # badan bawah: penampang sepanjang y
    st = [(-2.15, .62, .30, .60), (-2.12, .74, .26, .70), (-2.00, .81, .23, .77), (-1.70, .845, .215, .795), (-1.20, .925, .21, .825), (-0.95, .965, .205, .835), (0.0, .975, .20, .85), (1.2, .985, .205, .845),
          (1.80, .985, .22, .82), (2.02, .965, .25, .79), (2.10, .90, .29, .74), (2.13, .70, .33, .66)]
    vs, fs, k = [], [], 0
    for y, zt, zb, w in st:
        h = zt - zb
        ring = [(0, zb), (w * .80, zb), (w * .93, zb + h * .06), (w * .985, zb + h * .22), (w, zb + h * .45), (w * .993, zb + h * .66), (w * .975, zb + h * .78), (w * .955, zb + h * .90), (w * .90, zb + h * .975), (w * .70, zt), (0, zt + 0.012)]
        ring += [(-x, z) for x, z in ring[1:-1]][::-1]
        k = len(ring)
        vs += [(x, y + (0.16 * (abs(x) / w) ** 3 if y < -1.9 else -0.10 * (abs(x) / w) ** 3 if y > 1.9 else 0), z) for x, z in ring]
    for i in range(len(st) - 1):
        for j in range(k):
            q = (j + 1) % k
            fs.append([i * k + j, i * k + q, (i + 1) * k + q, (i + 1) * k + j])
    fs += [list(range(k))[::-1], [(len(st) - 1) * k + j for j in range(k)]]
    hull = mesh(vs, fs, material=paint, smooth=38)
    cut(hull, *[cyl(R + 0.065, 0.5, (s * 0.83, y, R + 0.01), paint, seg=32, bevel=0, axis='x') for y in (yf, yr) for s in (-1, 1)])
    for y in (yf, yr):  # rongga roda gelap
        for s in (-1, 1):
            cyl(R + 0.062, 0.05, (s * 0.60, y, R + 0.01), dark, seg=24, bevel=0, axis='x')
            fender(R + 0.066, 0.03, -4, 184, (s * 0.822, y, R + 0.01), dark, 18, crown=0.004)
            putar('roda_' + ('depan' if y < 0 else 'belakang') + ('_kiri' if s < 0 else '_kanan'), wheel(R, 0.195, (s * wx, y, R), 0.205, 5, 'aluminium', 'mobil', side=s), (s * wx, y, R))
            cyl(0.11, 0.02, (s * (wx + 0.02), y, R), 'baja_hitam', seg=16, axis='x')
    # rumah kaca dan atap
    lv = [0, .10, .86, .95, 1.0]
    rings = [car_ring(t) for t in lv]
    top = car_ring(1.0)
    cy = sum(p[1] for p in top) / len(top)
    for sc, dz in ((0.93, 0.022), (0.72, 0.038), (0.36, 0.045)):
        rings.append([(x * sc, cy + (y - cy) * sc, z + dz) for x, y, z in top])
    n = len(top)
    vs, gl, bd = [p for r in rings for p in r], [], []
    for i in range(len(rings) - 1):
        for j in range(n):
            q = (j + 1) % n
            (gl if i == 1 else bd).append([i * n + j, i * n + q, (i + 1) * n + q, (i + 1) * n + j])
    bd.append([(len(rings) - 1) * n + j for j in range(n)])
    mesh(vs, bd, material=paint, smooth=50)
    mesh(vs, gl, material='layar', smooth=60)  # kaca film gelap mengilap

    def surf(xs, y, t, off):
        """Titik pada sisi rumah kaca."""
        hw = 0.80 - 0.13 * t
        return Vector((xs * (hw + off), y, 0.93 + 0.69 * t))
    for s in (-1, 1):  # pilar samping
        for ya, yb, w, m in ((-0.60, -0.30, 0.05, paint), (0.12, 0.14, 0.085, dark), (0.98, 0.94, 0.085, dark), (1.62, 1.44, 0.10, paint)):
            p = [surf(s, ya - w / 2, .08, .004), surf(s, ya + w / 2, .08, .004), surf(s, yb + w / 2, .88, .004), surf(s, yb - w / 2, .88, .004)]
            raw(p, [[0, 1, 2, 3] if s > 0 else [3, 2, 1, 0]], [m], lambda c, _n: (c.y, c.z))
        # garis pintu, gagang, lis bawah, spion
        for y, za, zb2 in ((-0.80, .30, .93), (0.12, .26, .95), (0.985, .66, .95)):
            b((0.004, 0.009, zb2 - za), (s * 0.8455, y, za), dark, 0)
        b((0.006, 1.80, 0.009), (s * 0.846, 0.09, 0.285), dark, 0)
        for y in (-0.02, 0.86):
            b((0.022, 0.15, 0.028), (s * 0.852, y, 0.80), paint, 0.008, seg=2)
        b((0.03, 1.94, 0.10), (s * 0.828, -0.03, 0.19), dark, 0.012)
        b((0.012, 1.75, 0.03), (s * 0.853, 0.09, 0.45), dark, 0.004)
        sweep([(-0.83, 1.04, 0.075, 0.05, s * 0.955), (-0.78, 1.045, 0.10, 0.072, s * 0.955), (-0.71, 1.045, 0.095, 0.068, s * 0.955)], paint, 12, 2.8)
        b((0.16, 0.004, 0.10), (s * 0.955, -0.707, 0.995), 'cermin', 0)
        b((0.10, 0.05, 0.03), (s * 0.85, -0.74, 0.985), dark, 0.006)
        # lampu depan, sein, lampu belakang
        P = [(0.36, -2.112, .70), (0.44, -2.085, .765), (0.66, -1.965, .80), (0.74, -1.845, .80), (0.755, -1.845, .71), (0.66, -1.995, .665), (0.44, -2.10, .66)]
        q = [(s * x, y - 0.012, z) for x, y, z in P] + [(s * x * 0.97, y + 0.09, z) for x, y, z in P]
        c = len(P)
        mesh(q, [list(range(c)), list(range(c, 2 * c))[::-1]] + [[i, c + i, c + (i + 1) % c, (i + 1) % c] for i in range(c)], material='aluminium', smooth=30)
        cyl(0.045, 0.02, (s * 0.52, -2.068, 0.722), 'lampu_putih', seg=14, axis='y')
        cyl(0.055, 0.03, (s * 0.60, -2.075, 0.40), 'lampu_putih', seg=12, axis='y')
        T = [(0.60, 2.050, .97), (0.765, 1.905, .96), (0.785, 1.885, .74), (0.72, 1.985, .70), (0.62, 2.068, .72)]
        q = [(s * x, y + 0.018, z) for x, y, z in T] + [(s * x * 0.97, y - 0.08, z) for x, y, z in T]
        c = len(T)
        mesh(q, [list(range(c)), list(range(c, 2 * c))[::-1]] + [[i, c + i, c + (i + 1) % c, (i + 1) % c] for i in range(c)], material='plastik_merah', smooth=30)
        b((0.03, 1.55, 0.03), (s * 0.565, 0.72, 1.655), 'aluminium', 0.008)
        for y in (0.0, 0.72, 1.44):
            b((0.03, 0.07, 0.05), (s * 0.565, y, 1.61), dark, 0.004)
    # kisi depan, bumper, pelat, wiper
    b((0.68, 0.06, 0.085), (0, -2.135, 0.655), dark, 0.012, seg=2)
    for z in (0.675, 0.707):
        b((0.66, 0.02, 0.009), (0, -2.168, z), 'krom', 0.002)
    b((1.0, 0.08, 0.13), (0, -2.115, 0.335), dark, 0.02, seg=2)
    b((1.26, 0.10, 0.06), (0, -2.05, 0.235), dark, 0.015)
    b((1.36, 0.08, 0.16), (0, 2.09, 0.30), dark, 0.02, seg=2)
    for y, r in ((-2.163, 0), (2.150, 180)):
        z = 0.47 if r == 0 else 0.62
        b((0.42, 0.012, 0.13), (0, y, z), 'plastik_putih', 0.003)
        text('G 2045 YA', 0.085, (0, y + (-0.008 if r == 0 else 0.008), z + 0.065), 'plastik_hitam', rot=(90, 0, r), depth=0.003)
    b((0.5, 0.03, 0.035), (0, 2.125, 0.80), 'krom', 0.006)
    b((1.22, 0.004, 0.008), (0, 2.118, 0.44), dark, 0)
    for x in (-0.42, 0.18):
        beam((x, -0.985, 0.965), (x + 0.42, -0.78, 1.13), 0.012, 0.012, dark)
    b((0.9, 0.12, 0.025), (0, 1.67, 1.635), paint, 0.01, seg=2)
    b((0.3, 0.012, 0.02), (0, 1.735, 1.64), 'plastik_merah', 0)
    tube([(0.35, 0.9, 1.65), (0.35, 1.1, 1.83)], 0.004, dark, seg=5)
    b((1.36, 3.2, 0.06), (0, 0, 0.17), dark, 0)
    collider((1.72, 4.3, 1.68))


@asset('gerobak_bakso', 'Gerobak Bakso', 'kendaraan', placement='ground', price=6500000, styles=['kampung'], tags=['jalan', 'makanan'], tri_budget=14000, thumb_az=30,
       effects=dict(sosial=5))
def gerobak():
    # depan (-Y) = sisi pembeli; gerobak memanjang sepanjang X, pegangan di +X
    z, L, D = 0.52, 1.35, 0.68
    wd, paint = 'kayu_jati', 'cat_biru_langit'
    b((L, D, 0.05), (0, 0, z), wd, 0.006)
    b((L, D, 0.40), (0, 0, z + 0.05), paint, 0.008, seg=2)
    for s in (-1, 1):
        for x in (-L / 2 + 0.03, L / 2 - 0.03):
            b((0.055, 0.03, 0.44), (x, s * (D / 2 + 0.005), z + 0.02), wd, 0.004, grain=2)
        for zz in (z + 0.03, z + 0.41):
            b((L, 0.03, 0.05), (0, s * (D / 2 + 0.005), zz), wd, 0.004)
    text('BAKSO', 0.21, (0, -D / 2 - 0.004, z + 0.29), 'plastik_merah', depth=0.008, bold=0.004)
    text('Mie Ayam Pak Kumis', 0.05, (0.41, -D / 2 - 0.004, z + 0.13), 'kertas', depth=0.005)
    text('BAKSO', 0.2, (0, D / 2 + 0.004, z + 0.24), 'plastik_merah', rot=(90, 0, 180), depth=0.008, bold=0.004)
    b((L + 0.16, D + 0.16, 0.035), (0, 0, z + 0.45), wd, 0.008)
    zt = z + 0.485
    # etalase kaca kiri
    ex, ew, ed, eh = -0.32, 0.62, 0.56, 0.62
    for sx in (-1, 1):
        for sy in (-1, 1):
            b((0.03, 0.03, eh), (ex + sx * (ew / 2 - 0.015), sy * (ed / 2 - 0.015), zt), wd, 0.003, grain=2)
    b((ew + 0.03, ed + 0.03, 0.03), (ex, 0, zt + eh), wd, 0.006)
    b((ew - 0.03, ed - 0.03, 0.012), (ex, 0, zt + 0.30), 'kaca_bening', 0)
    b((ew - 0.06, 0.005, eh), (ex, -ed / 2 + 0.014, zt), 'kaca_bening', 0)
    for sx in (-1, 1):
        b((0.005, ed - 0.06, eh), (ex + sx * (ew / 2 - 0.014), 0, zt), 'kaca_bening', 0)
    rd = random.Random(3)
    for i in range(4):  # mi kuning bergulung, sayur, bakso di nampan
        lathe([(0, 0.05), (0.03, 0.055), (0.062, 0.03), (0.055, 0), (0, 0)], (ex - 0.2 + i * 0.13, -0.12, zt + 0.312), 'bunga_kuning', seg=10)
    lathe([(0, 0), (0.13, 0), (0.17, 0.035), (0.165, 0.035), (0.125, 0.008), (0, 0.008)], (ex - 0.1, -0.03, zt + 0.004), 'stainless', seg=18)
    for i in range(13):
        a, r = i * 2.4, 0.032 * math.sqrt(i)
        sphere(0.03, (ex - 0.1 + r * math.cos(a), -0.03 + r * math.sin(a), zt + 0.04 + (0.03 if i < 4 else 0)), 'kayu_pinus', seg=8)
    for i in range(7):
        leaf(0.2, 0.07, (ex + 0.2, 0.05 + 0.03 * i - 0.12, zt + 0.02), 'daun_muda', rot=(rd.uniform(20, 60), 0, rd.uniform(-60, 60)), seg=3)
    for i in range(3):  # tumpukan mangkuk
        for k in range(5):
            lathe([(0.03, 0), (0.035, 0.008), (0.075, 0.05), (0.071, 0.05), (0.03, 0.012)], (ex - 0.19 + i * 0.17, 0.14, zt + 0.312 + k * 0.016), 'keramik_putih', seg=12)
    # panci kaldu dan tutup
    px = 0.36
    lathe([(0, 0), (0.185, 0), (0.19, 0.01), (0.19, 0.30), (0.2, 0.305), (0.2, 0.315), (0.18, 0.315), (0.178, 0.26), (0, 0.26)], (px, 0.02, zt), 'stainless', seg=28)
    cyl(0.178, 0.004, (px, 0.02, zt + 0.262), 'kayu_oak', seg=24, bevel=0)
    for i in range(6):
        a = i * 1.05
        sphere(0.032, (px + 0.09 * math.cos(a), 0.02 + 0.09 * math.sin(a), zt + 0.268), 'kayu_pinus', seg=8)
    o = lathe([(0.2, 0), (0.2, 0.01), (0.1, 0.05), (0, 0.062)], (0, 0, 0), 'stainless', seg=24)
    k = sphere(0.022, (0, 0, 0.075), 'plastik_hitam', seg=10)
    put([o, k], (px, 0.17, zt + 0.40)).rotation_euler = (math.radians(-62), 0, 0)
    for s in (-1, 1):
        tube([(px + s * 0.19, -0.03, zt + 0.22), (px + s * 0.235, -0.03, zt + 0.225), (px + s * 0.235, 0.07, zt + 0.225), (px + s * 0.19, 0.07, zt + 0.22)], 0.008, 'stainless', seg=6)
    tube([(px + 0.05, 0.0, zt + 0.25), (px - 0.02, -0.08, zt + 0.55)], 0.007, 'stainless', seg=6)
    # botol kecap, saus, wadah sendok
    for i, (m, c) in enumerate((('kulit_hitam', 'plastik_merah'), ('plastik_merah', 'plastik_hijau'), ('kaca_bening', 'plastik_putih'))):
        botol(0.09 + i * 0.075, -0.30, zt, m, c, 0.2, 0.027)
    cyl(0.04, 0.11, (0.62, -0.28, zt), 'plastik_biru', seg=12)
    for i in range(6):
        a = i * 1.05
        beam((0.62 + 0.015 * math.cos(a), -0.28 + 0.015 * math.sin(a), zt + 0.02), (0.62 + 0.05 * math.cos(a), -0.28 + 0.05 * math.sin(a), zt + 0.2), 0.012, 0.003, 'stainless')
    # tiang dan atap pelana kecil
    H = 1.05
    for sx in (-1, 1):
        for sy in (-1, 1):
            b((0.035, 0.035, H), (sx * (L / 2 + 0.03), sy * (D / 2 + 0.03), zt), wd, 0.004, grain=2)
    zr = zt + H
    for s in (-1, 1):
        al = math.radians(20)
        slope((s * (L / 2 + 0.22), s * (D / 2 + 0.24), zr), (-s, 0, 0), (0, -s * math.cos(al), math.sin(al)), L + 0.44, (D / 2 + 0.24) / math.cos(al), m='atap_spandek', under='kayu_putih', wave=0.01, pitch=0.12, thick=0.014)
        b((L + 0.44, 0.02, 0.17), (0, s * (D / 2 + 0.235), zr - 0.16), 'plastik_merah', 0.004)
        for i in range(11):  # rumbai segitiga
            x = -(L / 2 + 0.2) + (i + 0.5) * (L + 0.4) / 11
            y = s * (D / 2 + 0.235)
            mesh([(x - 0.075, y - 0.004, zr - 0.155), (x + 0.075, y - 0.004, zr - 0.155), (x, y - 0.004, zr - 0.235), (x - 0.075, y + 0.004, zr - 0.155), (x + 0.075, y + 0.004, zr - 0.155), (x, y + 0.004, zr - 0.235)],
                 [[0, 2, 1], [3, 4, 5], [0, 3, 5, 2], [1, 2, 5, 4]], material='plastik_putih' if i % 2 else 'plastik_merah')
    text('BAKSO  &  MIE AYAM', 0.12, (0, -(D / 2 + 0.248), zr - 0.075), 'kertas', depth=0.005, bold=0.002)
    rs = (D / 2 + 0.24) * math.tan(math.radians(20))
    nok((-(L / 2 + 0.22), 0, zr + rs), (L / 2 + 0.22, 0, zr + rs), 'atap_spandek', 0.03, 0.9)
    for s in (-1, 1):
        prism([(-(D / 2 + 0.03), zr), (D / 2 + 0.03, zr), (0, zr + rs * 0.9)], 0.02, (s * (L / 2 + 0.03), 0, 0), paint, 'yz', bevel=0)
    # lampu dan lap
    cyl(0.012, 0.16, (0.2, 0, zr - 0.1), 'plastik_hitam', seg=6, bevel=0)
    sphere(0.045, (0.2, 0, zr - 0.13), 'lampu_hangat', seg=12)
    light('point', '#ffd9a0', 600, (0.2, 0, zr - 0.18), 5)
    b((0.02, 0.24, 0.34), (L / 2 + 0.095, -0.12, zt - 0.32), 'kain_putih', 0.006)
    # roda jari-jari, poros, kaki, pegangan dorong
    for s in (-1, 1):
        o = wheel(0.36, 0.045, (-0.15, s * (D / 2 + 0.085), 0.36), 0.325, 16, 'baja_putih', 'sepeda', seg=32)
        o.rotation_euler = (math.radians(90), 0, 0)
    cyl(0.015, D + 0.24, (-0.15, 0, 0.36), 'baja_hitam', seg=10, axis='y')
    for s in (-1, 1):
        beam((-0.15, s * 0.28, 0.36), (-0.15, s * 0.28, z), 0.05, 0.05, wd)
        b((0.05, 0.05, z), (0.56, s * 0.27, 0), wd, 0.004, grain=2)
        tube([(0.5, s * 0.27, z + 0.02), (0.85, s * 0.27, z + 0.1), (1.12, s * 0.27, z + 0.36)], 0.018, wd, seg=8)
    cyl(0.019, 0.62, (1.12, 0, z + 0.36), wd, seg=10, axis='y')
    # tabung gas dan kompor di bawah panci
    lathe([(0.1, 0), (0.1, 0.03), (0.135, 0.06), (0.14, 0.14), (0.135, 0.22), (0.07, 0.28), (0.03, 0.29), (0.03, 0.33), (0, 0.33)], (0.36, 0, 0.10), 'daun_muda', seg=14)
    b((0.5, 0.5, 0.025), (0.36, 0, 0.075), wd, 0.004)
    for sx in (-1, 1):
        b((0.03, 0.4, z - 0.09), (0.36 + sx * 0.235, 0, 0.09), wd, 0)
    # bangku plastik
    for x, m in ((-0.95, 'plastik_hijau'), (-1.2, 'plastik_biru')):
        y = -0.85 if x > -1 else -0.35
        b((0.29, 0.29, 0.035), (x, y, 0.415), m, 0.014, seg=2)
        for sx in (-1, 1):
            for sy in (-1, 1):
                beam((x + sx * 0.14, y + sy * 0.14, 0), (x + sx * 0.115, y + sy * 0.115, 0.42), 0.035, 0.035, m)
        interact('duduk' + m[-4:], ['sit', 'eat', 'chat'], (x, y, 0.45), 0, 'sit', approach=(x, y - 0.5))
    interact('beli', ['get_food', 'chat'], (0.1, -0.95, 0), 180, 'stand')
    snap('penjual', 'karakter', (0.3, 0.85, 0), (0, -1, 0))
    collider((L + 0.2, D + 0.25, 2.2))
