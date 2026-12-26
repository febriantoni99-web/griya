"""Helper pack bathroom: penampang keramik, keran, selang, gayung, botol, ubin. Tidak mendaftarkan aset."""
from bedroom_lib import *
from bedroom_lib import _nz


def egg(w, y0, y1, n=32, pf=2.0, pb=2.4, mid=0.52):
    """Penampang bulat telur xy: y0 = ujung depan (-Y), y1 = belakang. pb besar = belakang makin persegi."""
    cy, pts = y0 + (y1 - y0) * mid, []
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        c, s = math.cos(a), math.sin(a)
        p = pb if s > 0 else pf
        x = w / 2 * math.copysign(abs(c) ** (2 / p), c)
        y = cy + ((y1 - cy) if s > 0 else (cy - y0)) * math.copysign(abs(s) ** (2 / p), s)
        pts.append((x, y))
    return pts


def rback(w, d, r, off=0.0, seg=6):
    """Persegi bersudut bulat yang sisi belakangnya menempel pada y = -off (benda dinding)."""
    return rounded_rect(w, d, r, seg, (0, -off - d / 2))


def disc(points, z, material='air', loc=ZERO, name='air'):
    """Bidang datar tunggal menghadap ke atas (permukaan air)."""
    n = len(points)
    cx, cy = sum(p[0] for p in points) / n, sum(p[1] for p in points) / n
    return raw([(cx, cy, z)] + [(x, y, z) for x, y in points], [(0, i + 1, (i + 1) % n + 1) for i in range(n)], material, loc=loc, name=name)


def flange(loc, r=0.026, material='krom', t=0.008):
    """Rosette penutup lubang pipa di dinding (menghadap -Y)."""
    return lathe([(r, 0), (r, t * 0.4), (r * 0.8, t), (0, t)], loc, material, seg=20, rot=(90, 0, 0))


def basin_tap(loc, h=0.14, reach=0.12, material='krom'):
    """Keran wastafel satu tuas. loc = tengah alas di atas permukaan; cerat ke -Y."""
    x, y, z = loc
    obs = [lathe([(0.026, 0), (0.026, 0.005), (0.021, 0.009), (0.019, 0.02), (0.018, h * 0.62), (0.020, h * 0.66), (0.020, h * 0.84), (0.016, h * 0.9), (0, h * 0.9)], loc, material, seg=20)]
    path = smooth_path([(x, y - 0.005, z + h * 0.52), (x, y - reach * 0.45, z + h * 0.68), (x, y - reach * 0.85, z + h * 0.66), (x, y - reach, z + h * 0.52)], 4)
    obs.append(tube(path, 0.011, material, seg=12))
    obs.append(cyl(0.0125, 0.012, (x, y - reach - 0.001, z + h * 0.45), material, seg=14, bevel=0.001))
    obs.append(tube([(x, y, z + h * 0.86), (x, y + 0.004, z + h * 0.98), (x, y - 0.05, z + h * 1.12)], 0.006, material, seg=8, radii=[0.010, 0.008, 0.005]))
    return obs


def wall_tap(loc, material='krom', reach=0.10):
    """Keran tembok putar (bak mandi). loc = titik pada dinding; cerat ke -Y lalu turun."""
    x, y, z = loc
    obs = [flange((x, y, z), 0.024, material), cyl(0.010, 0.05, (x, y - 0.03, z), material, seg=12, axis='y'),
           lathe([(0.013, -0.018), (0.018, -0.012), (0.018, 0.014), (0.011, 0.02), (0.011, 0.034), (0, 0.034)], (x, y - 0.058, z), material, seg=16)]
    obs.append(tube(smooth_path([(x, y - 0.06, z), (x, y - reach * 0.85, z + 0.004), (x, y - reach - 0.012, z - 0.01), (x, y - reach - 0.016, z - 0.04)], 4), 0.009, material, seg=10))
    obs.append(cyl(0.011, 0.012, (x, y - reach - 0.016, z - 0.05), material, seg=12, bevel=0.001))
    for a in (20, 110):
        obs.append(tube([(x - 0.03 * math.cos(math.radians(a)), y - 0.058 - 0.03 * math.sin(math.radians(a)), z + 0.036),
                         (x + 0.03 * math.cos(math.radians(a)), y - 0.058 + 0.03 * math.sin(math.radians(a)), z + 0.036)], 0.0055, material, seg=8))
    return obs


def stop_valve(loc, material='krom', side=1):
    """Stop kran kecil di dinding dengan keluaran ke atas."""
    x, y, z = loc
    return [flange(loc, 0.022, material), cyl(0.008, 0.045, (x, y - 0.026, z), material, seg=10, axis='y'),
            cyl(0.011, 0.034, (x, y - 0.045, z - 0.014), material, seg=12), cyl(0.013, 0.018, (x, y - 0.066, z), material, seg=10, axis='y', bevel=0.003)]


def hose(points, r=0.006, material='stainless', n=6, seg=8):
    return tube(smooth_path(points, n), r, material, seg=seg)


def sprayer(loc, rot=ZERO, head='plastik_putih', metal='krom', kind='jet'):
    """Gagang semprot. Origin = ujung bawah gagang (sambungan selang); kepala menyemprot ke -Y.
    kind 'jet' = jet washer kloset, 'mandi' = hand shower."""
    if kind == 'jet':
        parts = [tube(smooth_path([(0, 0, 0), (0, 0.001, 0.06), (0, -0.004, 0.105), (0, -0.022, 0.13)], 3), 0.011, head, seg=10, radii=None),
                 lathe([(0.012, 0), (0.019, 0.012), (0.019, 0.02), (0, 0.022)], (0, -0.018, 0.128), head, seg=14, rot=(62, 0, 0)),
                 cyl(0.009, 0.012, (0, 0, -0.008), metal, seg=10),
                 tube([(0, 0.012, 0.115), (0, 0.022, 0.09), (0, 0.022, 0.045)], 0.004, metal, seg=6)]
    else:
        parts = [tube(smooth_path([(0, 0, 0), (0, 0.004, 0.09), (0, 0.0, 0.16), (0, -0.018, 0.195)], 3), 0.011, metal, seg=10),
                 lathe([(0.014, 0), (0.044, 0.014), (0.048, 0.022), (0.046, 0.027)], (0, -0.008, 0.196), metal, seg=22, rot=(68, 0, 0)),
                 lathe([(0.046, 0.025), (0.040, 0.028), (0, 0.028)], (0, -0.008, 0.196), head, seg=22, rot=(68, 0, 0)),
                 cyl(0.009, 0.014, (0, 0, -0.010), metal, seg=10)]
    ob = join(parts, 'semprot')
    ob.location, ob.rotation_euler = loc, [math.radians(a) for a in rot]
    return ob


def gayung(loc, rot=ZERO, material='plastik_merah', water=False):
    """Gayung plastik; origin tengah alas mangkuk, gagang ke +X."""
    parts = [lathe([(0, 0), (0.050, 0), (0.056, 0.004), (0.066, 0.098), (0.071, 0.102), (0.071, 0.106), (0.063, 0.106), (0.053, 0.008), (0, 0.006)], ZERO, material, seg=24)]
    parts.append(box((0.135, 0.026, 0.009), (0.130, 0, 0.092), material, bevel=0.004, grain=0))
    for s in (-1, 1):
        parts.append(box((0.125, 0.004, 0.014), (0.128, s * 0.011, 0.080), material, bevel=0.0015, seg=1))
    parts.append(box((0.018, 0.030, 0.011), (0.194, 0, 0.091), material, bevel=0.004))
    if water:
        parts.append(disc([(0.060 * math.cos(2 * math.pi * i / 16), 0.060 * math.sin(2 * math.pi * i / 16)) for i in range(16)], 0.07))
    ob = join(parts, 'gayung')
    ob.location, ob.rotation_euler = loc, [math.radians(a) for a in rot]
    return ob


def bottle(loc, h=0.18, r=0.028, material='plastik_hijau', cap='plastik_putih', pump=False, seg=16):
    x, y, z = loc
    b = h * (0.78 if pump else 0.86)
    obs = [lathe([(0, 0), (r * 0.94, 0), (r, 0.005), (r, b * 0.80), (r * 0.8, b * 0.93), (r * 0.42, b), (0, b)], loc, material, seg=seg),
           lathe([(r * 1.012, b * 0.2), (r * 1.012, b * 0.68)], loc, 'kertas', seg=seg)]
    if pump:
        obs += [cyl(r * 0.5, 0.012, (x, y, z + b - 0.001), cap, seg=12), cyl(0.004, h - b - 0.012, (x, y, z + b + 0.008), cap, seg=8, bevel=0),
                tube([(x, y + 0.006, z + h - 0.006), (x, y - 0.034, z + h - 0.006), (x, y - 0.040, z + h - 0.014)], 0.005, cap, seg=8)]
    else:
        obs.append(lathe([(r * 0.5, b - 0.001), (r * 0.52, h - 0.003), (r * 0.44, h), (0, h)], loc, cap, seg=seg))
    return obs


def soap(loc, material='kain_hijau'):
    return box((0.075, 0.048, 0.024), loc, material, bevel=0.010, seg=3)


def tile_strip(p0, p1, n, size, loc_z, depth, material='keramik_putih', gap=0.003, bevel=0.004):
    """Deret ubin tebal (nosing) dari p0 ke p1 (xy tengah), lebar `depth` tegak lurus arah, tinggi `size`."""
    a, b = Vector(p0), Vector(p1)
    d, L = (b - a).normalized(), (b - a).length
    ang, obs = math.degrees(math.atan2(d.y, d.x)), []
    for i in range(n):
        c = a + d * (L * (i + 0.5) / n)
        obs.append(box((L / n - gap, depth, size), (c.x, c.y, loc_z), material, bevel=bevel, seg=2, rot=(0, 0, ang)))
    return obs


def framed_outline(outline, profile, material, loc=ZERO):
    """Bingkai dinding dari outline(inset) -> titik (x, z). profile = [(inset, jarak dari dinding), ...] dari sisi luar ke dalam."""
    return loft([(outline(i), t) for i, t in profile], loc, material, caps=(False, False), rot=(90, 0, 0), smooth=35, name='bingkai')


def arched(w, h, rise, n=16):
    """Outline persegi beratap lengkung; mengembalikan fungsi outline(inset). Alas di z = 0."""
    def f(i):
        ww, base = w / 2 - i, h - rise
        pts = [(-ww, i), (ww, i), (ww, base * 0.5)]
        R = (rise * rise + w * w / 4) / (2 * rise)
        a0 = math.asin(min(1, ww / (R - i)))
        for k in range(n + 1):
            a = a0 - 2 * a0 * k / n
            pts.append(((R - i) * math.sin(a), h - R + (R - i) * math.cos(a)))
        return pts + [(-ww, base * 0.5)]
    return f


# ---------------------------------------------------------------- gelombang katalog

def hung_towel(x, y, z, w, front, back, material, t=0.012, r=0.014, nx=8, amp=0.006, seed=0.0, band=None):
    """Handuk tersampir di batang sejajar X (pusat batang y, z, jari-jari r). front/back = panjang jatuh di sisi -Y/+Y."""
    def path(rr, extra):
        p = [(-rr, -front * k) for k in (1, 0.66, 0.33, 0.08)]
        p += [(-rr * math.cos(math.radians(a)), rr * math.sin(math.radians(a))) for a in (30, 65, 90, 115, 150)]
        return p + [(rr, -back * k) for k in (0.08, 0.33, 0.66, 1)]
    out, inn = path(r + t, 1), path(r + 0.0005, 0)
    loop = out + inn[::-1]
    n, verts, faces = len(loop), [], []
    for i in range(nx + 1):
        u = i / nx
        for a, b in loop:
            k = max(0, -b) / max(front, back)
            verts.append((x + (u - 0.5) * w * (1 - 0.03 * k), y + a + amp * k * math.sin(u * 13 + seed + a * 20) - math.copysign(0.006 * k, a), z + b + 0.004 * _nz(u * 3, seed) * k))
    for i in range(nx):
        for j in range(n):
            q = (j + 1) % n
            faces.append((i * n + j, i * n + q, (i + 1) * n + q, (i + 1) * n + j))
    m = n // 2
    for i in (0, nx):
        for j in range(m - 1):
            faces.append((i * n + j, i * n + j + 1, i * n + n - 2 - j, i * n + n - 1 - j))
    obs = [mesh(verts, faces, material=material, smooth=70, name='handuk')]
    if band:
        obs.append(box((w * 0.975, 0.003, 0.035), (x, y - r - t - 0.007 * 0.8, z - front * 0.86), band, bevel=0.001, seg=1))
    return obs


def gathered(loc, h, w, d, material, folds=5, seed=0.0, n=30, name='gantung'):
    """Kain tergantung dari satu kait: kuncup di atas, melebar dan berlipat ke bawah. loc = titik kait."""
    secs = []
    for k, s in ((0.0, 0.16), (0.03, 0.24), (0.10, 0.36), (0.25, 0.55), (0.5, 0.78), (0.78, 0.94), (0.99, 1.0), (1.0, 0.9)):
        pts = []
        for i in range(n):
            a = 2 * math.pi * i / n
            f = 1 + 0.26 * min(1, 0.3 + k) * math.cos(folds * a + seed + 0.8 * math.sin(2 * a + seed))
            pts.append((w / 2 * s * f * math.cos(a), d / 2 * (0.45 + 0.55 * s) * f * math.sin(a)))
        secs.append((pts, -h * k + (0.012 * math.sin(3 * seed + k) if k > 0.9 else 0)))
    return loft(secs[::-1], (loc[0], loc[1] - d / 2, loc[2]), material, smooth=75, name=name)


def rolled(loc, r, length, material, axis='y'):
    """Handuk gulung; loc = tengah alas; membujur sepanjang axis."""
    prof = [(0, -length / 2 + 0.010)]
    for k in (0.25, 0.5, 0.75):
        prof += [(r * k, -length / 2 + 0.002), (r * (k + 0.06), -length / 2 + 0.009)]
    half = prof + [(r * 0.96, -length / 2), (r, -length / 2 + 0.008)]
    ob = lathe(half + [(a, -b) for a, b in reversed(half)], ZERO, material, seg=18, smooth=70)
    ob.rotation_euler = (math.radians(90), 0, 0 if axis == 'y' else math.radians(90))
    ob.location = (loc[0], loc[1], loc[2] + r)
    return ob


def dipper_shell(loc, rot=ZERO):
    """Gayung batok kelapa bergagang kayu; origin tengah alas batok, gagang ke +X."""
    prof = [(0, 0), (0.030, 0.003), (0.052, 0.018), (0.062, 0.042), (0.060, 0.066), (0.056, 0.066), (0.057, 0.042), (0.048, 0.022), (0.028, 0.009), (0, 0.007)]
    parts = [lathe(prof, ZERO, 'kayu_walnut', seg=20, smooth=60), tube([(0.045, 0, 0.050), (0.15, 0, 0.074), (0.31, 0, 0.098)], 0.009, 'bambu', seg=8, radii=[0.007, 0.009, 0.008])]
    ob = join(parts, 'batok')
    ob.location, ob.rotation_euler = loc, [math.radians(a) for a in rot]
    return ob


def shell(outer, inner, material, loc=ZERO, smooth=60, rot=ZERO):
    """Wadah berongga: daftar (titik, z) dari alas luar ke bibir, lalu bibir dalam ke dasar."""
    return loft(list(outer) + list(inner), loc, material, smooth=smooth, rot=rot)


def oval(w, d, n=32, p=2.0, c=(0, 0)):
    """Superelips terpusat."""
    out = []
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        x, y = math.cos(a), math.sin(a)
        out.append((c[0] + w / 2 * math.copysign(abs(x) ** (2 / p), x), c[1] + d / 2 * math.copysign(abs(y) ** (2 / p), y)))
    return out


def drain_ring(loc, r=0.03):
    x, y, z = loc
    return [lathe([(r, 0), (r, 0.003), (r * 0.7, 0.004), (r * 0.62, 0.001), (0, 0.001)], loc, 'krom', seg=18),
            lathe([(r * 0.5, 0.003), (r * 0.55, 0.007), (0, 0.010)], loc, 'krom', seg=14)]


def cross_tap(loc, material='krom', mark='plastik_biru'):
    """Keran klasik gagang silang di atas permukaan."""
    x, y, z = loc
    obs = [lathe([(0.024, 0), (0.024, 0.005), (0.015, 0.012), (0.012, 0.035), (0.016, 0.040), (0.016, 0.048), (0, 0.050)], loc, material, seg=16),
           lathe([(0.007, 0), (0.007, 0.002), (0, 0.003)], (x, y, z + 0.056), mark, seg=10), sphere(0.010, (x, y, z + 0.050), material, seg=10)]
    for a in (0, 90):
        c, s = 0.028 * math.cos(math.radians(a + 20)), 0.028 * math.sin(math.radians(a + 20))
        obs.append(tube([(x - c, y - s, z + 0.050), (x, y, z + 0.050), (x + c, y + s, z + 0.050)], 0.0055, material, seg=6, radii=[0.007, 0.0045, 0.007]))
    return obs


def toothbrush(base, top, material):
    a, b = Vector(base), Vector(top)
    d = b - a
    obs = [tube([a, a + d * 0.55, a + d * 0.8, b], 0.0035, material, seg=6, radii=[0.0045, 0.004, 0.0025, 0.0045])]
    n = Vector((-d.z, 0, d.x)).normalized() if abs(d.y) < abs(d.x) else Vector((0, -d.z, d.y)).normalized()
    obs.append(tube([a + d * 0.86 + n * 0.006, a + d * 0.99 + n * 0.006], 0.0052, 'kain_putih', seg=5))
    return obs
