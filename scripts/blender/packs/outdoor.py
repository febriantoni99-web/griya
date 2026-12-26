"""Taman & eksterior: perabot taman, pagar, dan utilitas rumah. Tanaman ada di outdoor_pohon.py."""
import math
from griya import *


# ---------------------------------------------------------------- perabot taman

@asset('bangku_taman', 'Bangku Taman Jati & Besi', 'bangku', placement='ground', price=1450000, styles=['klasik', 'tropis'],
       tags=['duduk', 'taman'], tri_budget=8000, effects=dict(kenyamanan=8, comfort=4, beauty=4), clearance=dict(front=0.6))
def bangku_taman():
    w = 1.5
    for s in (-1, 1):
        x = s * (w / 2 - 0.12)
        # kaki belakang menerus menjadi sandaran, kaki depan menerus menjadi lengan bergulung
        tube([(x, 0.30, 0.012), (x, 0.24, 0.2), (x, 0.205, 0.40), (x, 0.235, 0.62), (x, 0.29, 0.86)], 0.016, seg=8)
        tube([(x, -0.27, 0.012), (x, -0.235, 0.12), (x, -0.225, 0.28), (x, -0.235, 0.40), (x, -0.25, 0.55), (x, -0.235, 0.625), (x, -0.18, 0.65),
              (x, 0.0, 0.645), (x, 0.232, 0.62)], 0.014, seg=8)
        tube([(x, -0.235, 0.396), (x, 0.0, 0.378), (x, 0.205, 0.385)], 0.015, seg=8)
        tube(arc((x, -0.02, 0.245), 0.10, 20, 380, 18, 'yz')[:-1], 0.008, seg=6, closed=True)
        tube([(x, -0.226, 0.25), (x, -0.12, 0.245)], 0.008, seg=6)
        tube([(x, 0.08, 0.245), (x, 0.232, 0.25)], 0.008, seg=6)
        tube(arc((x, -0.02, 0.51), 0.075, 0, 360, 14, 'yz')[:-1], 0.007, seg=6, closed=True)
        tube([(x, -0.02, 0.585), (x, -0.02, 0.64)], 0.007, seg=6)
        for y in (-0.275, 0.305):
            cyl(0.032, 0.012, (x, y, 0), seg=14)
        box((0.07, 0.34, 0.022), (x, -0.045, 0.655), 'kayu_jati', bevel=0.008, rot=(-1, 0, 0))
    tube([(-w / 2 + 0.12, 0.2, 0.25), (w / 2 - 0.12, 0.2, 0.25)], 0.010, seg=8)
    for i in range(5):  # bilah dudukan sedikit cekung
        y = -0.215 + i * 0.096
        z = 0.41 + 0.10 * (y - 0.02) ** 2 - 0.012
        box((w, 0.082, 0.026), (0, y, z), 'kayu_jati', bevel=0.006, rot=((y - 0.02) * 12, 0, 0))
        for s in (-1, 1):
            cyl(0.007, 0.004, (s * (w / 2 - 0.12), y, z + 0.0245), 'stainless', seg=8, bevel=0.001)
    for i in range(4):
        z = 0.50 + i * 0.094
        y = 0.186 + (z - 0.42) * 0.2
        box((w, 0.024, 0.076), (0, y, z), 'kayu_jati', bevel=0.006, rot=(-12, 0, 0))
        for s in (-1, 1):
            cyl(0.007, 0.004, (s * (w / 2 - 0.12), y - 0.02, z + 0.04), 'stainless', seg=8, bevel=0.001, axis='y')
    collider((w, 0.5, 0.45), (0, 0.02, 0))
    for i, x in enumerate((-0.38, 0.38)):
        interact(f'duduk{i + 1}', ['sit', 'relax'], (x, -0.03, 0.436), 0, 'sit', approach=(x, -0.62))


@asset('lampu_taman', 'Lampu Taman Tiang', 'lampu_luar', placement='ground', price=685000, styles=['klasik', 'tropis'],
       tags=['lampu', 'taman'], tri_budget=6000, utilities=dict(watts=12), effects=dict(beauty=4))
def lampu_taman():
    box((0.26, 0.26, 0.05), (0, 0, 0), 'beton_ekspos', bevel=0.012)
    lathe([(0, 0.05), (0.085, 0.05), (0.088, 0.062), (0.08, 0.075), (0.055, 0.10), (0.046, 0.16), (0.05, 0.19), (0.05, 0.205), (0.034, 0.23),
           (0.03, 0.32), (0.026, 1.0), (0.025, 1.62), (0.036, 1.64), (0.038, 1.66), (0.028, 1.685), (0.03, 1.72), (0.075, 1.755), (0.08, 1.77), (0, 1.77)],
          material='baja_hitam', seg=20)
    for a in range(45, 405, 90):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        cyl(0.008, 0.012, (0.069 * c, 0.069 * s, 0.07), 'stainless', seg=6, bevel=0.001)
    z0, h = 1.77, 0.27
    box((0.17, 0.17, 0.018), (0, 0, z0), 'baja_hitam', bevel=0.005)
    for sx in (-1, 1):  # rangka miring melebar ke atas
        for sy in (-1, 1):
            tube([(sx * 0.074, sy * 0.074, z0 + 0.012), (sx * 0.107, sy * 0.107, z0 + h)], 0.0075, seg=6)
    a0, a1, t = 0.07, 0.102, 0.003
    for k in range(4):  # empat bidang kaca
        m = [(-a0, -a0, z0 + 0.018), (a0, -a0, z0 + 0.018), (a1, -a1, z0 + h), (-a1, -a1, z0 + h)]
        m += [(x, y + t, z) for x, y, z in m]
        mesh(m, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], material='kaca_bening', rot=(0, 0, 90 * k))
    box((0.245, 0.245, 0.018), (0, 0, z0 + h - 0.004), 'baja_hitam', bevel=0.005)
    lathe([(0.185, 0), (0.185, 0.012), (0.12, 0.05), (0.055, 0.105), (0.03, 0.115), (0.03, 0.14), (0, 0.14)], (0, 0, z0 + h + 0.014), 'baja_hitam',
          seg=4, rot=(0, 0, 45), smooth=25)
    lathe([(0, 0), (0.185, 0)], (0, 0, z0 + h + 0.014), 'baja_hitam', seg=4, rot=(0, 0, 45))
    sphere(0.017, (0, 0, z0 + h + 0.165), 'baja_hitam', seg=12)
    cyl(0.018, 0.05, (0, 0, z0 + 0.018), 'plastik_putih', seg=12)
    lathe([(0.013, 0), (0.017, 0.015), (0.038, 0.06), (0.04, 0.08), (0.032, 0.105), (0.015, 0.12), (0, 0.123)], (0, 0, z0 + 0.066), 'lampu_hangat', seg=14, smooth=80)
    light('point', '#ffcf8a', 900, (0, 0, z0 + 0.14), 7)
    collider((0.26, 0.26, 2.1))


# ---------------------------------------------------------------- pagar

def _jeruji(xs, z0, z1, tombak=True):
    """Jeruji hollow vertikal dengan ujung tombak."""
    out = []
    for x in xs:
        out.append(box((0.016, 0.016, z1 - z0), (x, 0, z0), 'baja_hitam', bevel=0.002, seg=1))
        if tombak:
            out.append(lathe([(0.011, 0), (0.014, 0.012), (0.009, 0.022), (0.017, 0.045), (0, 0.105)], (x, 0, z1 - 0.002), 'baja_hitam', seg=6))
    return out


def _cincin(x0, x1, n, z, r):
    out = []
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n
        out.append(tube(arc((x, 0, z), r, 0, 360, 12)[:-1], 0.006, seg=5, closed=True))
    return out


@asset('pagar_besi_2m', 'Pagar Besi Minimalis 2 m', 'pagar', placement='ground', price=1350000, styles=['minimalis', 'kampung'],
       tags=['pagar'], tri_budget=9000, effects=dict(beauty=2))
def pagar_besi_2m():
    w = 2.0
    for s in (-1, 1):
        x = s * (w / 2 - 0.025)
        box((0.05, 0.05, 1.5), (x, 0, 0), 'baja_hitam', bevel=0.004)
        box((0.05, 0.064, 0.012), (x, 0, 1.5), 'baja_hitam', bevel=0.004)
        sphere(0.024, (x, 0, 1.532), 'baja_hitam', seg=12)
        box((0.11, 0.11, 0.012), (x - s * 0.03, 0, 0), 'baja_hitam', bevel=0.003)
        snap('kiri' if s < 0 else 'kanan', 'pagar', (s * w / 2, 0, 0), (s, 0, 0))
    for z in (0.10, 1.16, 1.29):
        box((w - 0.1, 0.03, 0.03), (0, 0, z), 'baja_hitam', bevel=0.003)
    n = 15
    xs = [-w / 2 + 0.05 + (w - 0.1) * (i + 1) / (n + 1) for i in range(n)]
    _jeruji(xs[::2], 0.12, 1.42)
    _jeruji(xs[1::2], 0.12, 1.17, tombak=False)
    _cincin(xs[0], xs[-1], (n - 1) // 2, 1.24, 0.044)
    collider((w, 0.08, 1.5))


@asset('gerbang_geser_3m', 'Gerbang Geser Besi 3 m', 'gerbang', placement='ground', price=4850000, styles=['minimalis', 'kampung'],
       tags=['pagar', 'gerbang', 'pintu'], tri_budget=12000, effects=dict(beauty=3), clearance=dict(front=0.6, back=0.4))
def gerbang_geser_3m():
    w = 3.0
    for s in (-1, 1):
        x = s * (w / 2 - 0.05)
        box((0.10, 0.10, 1.62), (x, 0, 0), 'baja_hitam', bevel=0.006)
        box((0.10, 0.125, 0.02), (x, 0, 1.62), 'baja_hitam', bevel=0.006)
        box((0.16, 0.11, 0.014), (x - s * 0.03, 0, 0), 'baja_hitam', bevel=0.004)
        snap('kiri' if s < 0 else 'kanan', 'pagar', (s * w / 2, 0, 0), (s, 0, 0))
        collider((0.10, 0.10, 1.62), (x, 0, 0))
    yb = 0.095  # daun berjalan di belakang garis pagar
    box((w, 0.07, 0.012), (0, yb, 0), 'beton_ekspos', bevel=0.003)
    box((w, 0.014, 0.016), (0, yb, 0.012), 'stainless', bevel=0.005)
    x1 = w / 2 - 0.05                                   # dua rol pemandu di tiang kanan
    box((0.06, 0.16, 0.01), (x1, yb + 0.005, 1.545), 'baja_hitam', bevel=0.002)
    for y in (yb - 0.034, yb + 0.034):
        cyl(0.014, 0.05, (x1, y, 1.497), 'plastik_putih', seg=12)
    lw = w - 0.06
    d = [box((0.045, 0.04, 1.44), (s * (lw / 2 - 0.0225), 0, 0.08), 'baja_hitam', bevel=0.004) for s in (-1, 0, 1)]
    d += [box((lw, 0.04, 0.045), (0, 0, z), 'baja_hitam', bevel=0.004) for z in (0.08, 0.62, 1.36, 1.485)]
    for s in (-1, 1):
        d.append(box((lw / 2 - 0.05, 0.012, 0.50), (s * lw / 4, 0, 0.123), 'baja_hitam', bevel=0.002))
        d += [box((lw / 2 - 0.07, 0.022, 0.05), (s * lw / 4, 0, 0.145 + i * 0.079), 'baja_hitam', bevel=0.006) for i in range(6)]
        n = 11
        xs = [s * (0.0225 + (lw / 2 - 0.07) * (i + 1) / (n + 1)) for i in range(n)]
        d += _jeruji(xs, 0.66, 1.37, tombak=False)
        d += _cincin(s * 0.03, s * (lw / 2 - 0.05), 9, 1.445, 0.038)
        d.append(cyl(0.042, 0.022, (s * (lw / 2 - 0.35), 0, 0.066), 'stainless', seg=18, axis='y'))
        d.append(box((0.12, 0.034, 0.05), (s * (lw / 2 - 0.35), 0, 0.072), 'baja_hitam', bevel=0.003))
    hx = -lw / 2 + 0.16
    d.append(box((0.045, 0.038, 0.70), (hx, 0, 0.66), 'baja_hitam', bevel=0.004))
    d.append(box((0.05, 0.05, 0.13), (hx, 0, 0.9), 'baja_hitam', bevel=0.004))
    d.append(cyl(0.012, 0.004, (hx, -0.026, 0.94), 'kuningan', seg=12, axis='y', bevel=0.001))
    d.append(tube([(hx, -0.02, 1.08), (hx, -0.06, 1.08), (hx, -0.06, 1.28), (hx, -0.02, 1.28)], 0.009, 'stainless', seg=8))
    shift(d, (0, yb, 0))
    moving('daun', d, (0, yb, 0), type='slide', axis=(1, 0, 0), range=(0, 2.6))
    interact('buka', 'open_door', (-w / 2 + 0.4, -0.55, 0), 180, 'stand')


# ---------------------------------------------------------------- utilitas

@asset('tandon_air', 'Tandon Air 550 L & Menara', 'utilitas_air', placement='ground', price=3250000, styles=['kampung', 'minimalis'],
       tags=['sumber:air', 'kapasitas:550'], tri_budget=12000, effects=dict(beauty=-2), clearance=dict(front=0.5))
def tandon_air():
    a, h = 0.47, 1.9
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((0.24, 0.24, 0.10), (sx * a, sy * a, 0), 'beton_ekspos', bevel=0.012, taper=0.85)
            # besi siku: dua pelat
            box((0.05, 0.006, h - 0.1), (sx * (a - 0.0), sy * (a + 0.022), 0.1), 'baja_hitam', bevel=0.0015, seg=1)
            box((0.006, 0.05, h - 0.1), (sx * (a + 0.022), sy * (a - 0.0), 0.1), 'baja_hitam', bevel=0.0015, seg=1)
            box((0.11, 0.11, 0.008), (sx * a, sy * a, 0.1), 'baja_hitam', bevel=0.002)
    for z in (0.62, 1.22, h - 0.05):
        for s in (-1, 1):
            box((2 * a, 0.006, 0.045), (0, s * (a + 0.018), z), 'baja_hitam', bevel=0.0015, seg=1)
            box((0.006, 2 * a, 0.045), (s * (a + 0.018), 0, z), 'baja_hitam', bevel=0.0015, seg=1)
    for s in (-1, 1):  # pengaku silang sisi samping dan belakang
        for k in (-1, 1):
            tube([(s * (a + 0.012), -k * a, 0.64), (s * (a + 0.012), k * a, 1.24)], 0.008, seg=6)
            tube([(-k * a, a + 0.012, 0.64), (k * a, a + 0.012, 1.24)], 0.008, seg=6)
    for i in range(9):  # lantai papan ulin
        box((1.06, 0.105, 0.03), (0, -0.476 + i * 0.119, h), 'dek_kayu', bevel=0.004)
    z = h + 0.03
    R = 0.43
    prof = [(0, 0), (R - 0.03, 0), (R - 0.008, 0.012), (R, 0.04)]
    for i in range(6):  # rusuk badan tandon
        b = 0.09 + i * 0.125
        prof += [(R, b), (R - 0.014, b + 0.014), (R - 0.014, b + 0.032), (R, b + 0.046)]
    prof += [(R, 0.86), (R - 0.02, 0.90), (R - 0.10, 0.965), (0.25, 1.02), (0.235, 1.03), (0.235, 1.06), (0, 1.06)]
    lathe(prof, (0, 0, z), 'plastik_biru', seg=36, smooth=35)
    lathe([(0.255, 0), (0.262, 0.006), (0.262, 0.045), (0.25, 0.06), (0.10, 0.082), (0.09, 0.095), (0, 0.098)], (0, 0, z + 1.045), 'plastik_biru', seg=32)
    for i in range(12):
        t = math.tau * i / 12
        box((0.016, 0.012, 0.04), (0.262 * math.cos(t), 0.262 * math.sin(t), z + 1.05), 'plastik_biru', bevel=0.003, seg=1, rot=(0, 0, math.degrees(t) + 90))
    # pipa isi (naik di belakang) dan pipa keluar berkatup di depan kanan
    x = 0.30
    tube([(x, 0.56, 0), (x, 0.56, z + 0.80), (x, 0.55, z + 0.835), (x, 0.52, z + 0.85), (x, 0.28, z + 0.85)], 0.016, 'plastik_putih', seg=10)
    for zz in (0.64, 1.24, h - 0.03):
        box((0.045, 0.05, 0.02), (x, 0.535, zz), 'stainless', bevel=0.002, seg=1)
    tube([(0.2, -0.36, z + 0.07), (0.2, -0.50, z + 0.07), (0.2, -0.545, z + 0.06), (0.2, -0.56, z + 0.02), (0.2, -0.56, 0.0)], 0.018, 'plastik_putih', seg=10)
    cyl(0.03, 0.03, (0.2, -0.405, z + 0.07), 'plastik_hitam', seg=12, axis='y')
    cyl(0.024, 0.075, (0.2, -0.56, 1.5), 'kuningan', seg=12)
    cyl(0.009, 0.05, (0.2, -0.59, 1.5375), 'kuningan', seg=8, axis='y')
    box((0.10, 0.012, 0.018), (0.2, -0.615, 1.5285), 'plastik_merah', bevel=0.004)
    for zz in (0.64, 1.24):
        box((0.045, 0.08, 0.02), (0.2, -0.525, zz), 'stainless', bevel=0.002, seg=1)
    # tangga besi di sisi kiri
    for s in (-1, 1):
        tube([(-0.60, s * 0.15, 0), (-0.53, s * 0.15, h + 0.28)], 0.011, seg=8)
    for i in range(8):
        zz = 0.22 + i * 0.235
        tube([(-0.60 + 0.07 * zz / 2.2, -0.15, zz), (-0.60 + 0.07 * zz / 2.2, 0.15, zz)], 0.009, seg=6)
    snap('air_keluar', 'air', (0.2, -0.56, 0.3), (0, -1, 0))
    collider((1.24, 1.24, h + 1.1))


@asset('meteran_listrik', 'Meteran Listrik Prabayar 2200 VA', 'utilitas_listrik', placement='wall', price=1650000, styles=['minimalis', 'kampung'],
       tags=['sumber:listrik', 'watt:2200', 'pasang:1.5'], tri_budget=6000)
def meteran_listrik():
    box((0.25, 0.018, 0.46), (0, -0.009, 0.06), 'kayu_jati', bevel=0.005)
    for sx in (-1, 1):
        for z in (0.085, 0.495):
            cyl(0.006, 0.004, (sx * 0.105, -0.0195, z), 'stainless', seg=8, axis='y', bevel=0.001)
    # badan meter
    prism(rounded_rect(0.155, 0.235, 0.022, 5, (0, 0.375)), 0.05, (0, -0.043, 0), 'plastik_putih', bevel=0.006)
    prism(rounded_rect(0.142, 0.135, 0.018, 5, (0, 0.418)), 0.022, (0, -0.077, 0), 'plastik_putih', bevel=0.006)
    box((0.105, 0.004, 0.042), (0, -0.0885, 0.434), 'plastik_hitam', bevel=0.0015)
    box((0.09, 0.003, 0.03), (0, -0.0905, 0.44), 'layar', bevel=0.001)
    for i, x in enumerate((-0.027, -0.011, 0.005, 0.021)):
        box((0.010, 0.0015, 0.016), (x, -0.0924, 0.447), 'lampu_putih', bevel=0)
    for r in range(4):
        for c in range(3):
            box((0.019, 0.005, 0.010), ((c - 1) * 0.026, -0.0895, 0.4155 - r * 0.0155), 'plastik_biru' if (r, c) == (3, 2) else 'plastik_hitam', bevel=0.002, seg=1)
    sphere(0.004, (0.055, -0.089, 0.413), 'plastik_merah', seg=8)
    sphere(0.004, (0.055, -0.089, 0.397), 'plastik_hijau', seg=8)
    box((0.142, 0.018, 0.075), (0, -0.075, 0.268), 'plastik_putih', bevel=0.007)
    for s in (-1, 1):  # sekrup tersegel
        cyl(0.007, 0.004, (s * 0.045, -0.0855, 0.305), 'kuningan', seg=10, axis='y', bevel=0.001)
    tube([(-0.045, -0.088, 0.305), (-0.02, -0.092, 0.292), (0.02, -0.092, 0.292), (0.045, -0.088, 0.305)], 0.0012, 'kuningan', seg=4)
    # kotak pembatas daya
    box((0.12, 0.052, 0.105), (0, -0.044, 0.105), 'plastik_putih', bevel=0.007)
    box((0.052, 0.012, 0.075), (0, -0.0735, 0.12), 'plastik_hitam', bevel=0.002)
    box((0.036, 0.016, 0.06), (0, -0.078, 0.1275), 'plastik_putih', bevel=0.003)
    box((0.022, 0.016, 0.016), (0, -0.09, 0.15), 'plastik_biru', bevel=0.003, rot=(20, 0, 0))
    # pipa kabel dan klem
    for x, z0, z1 in ((-0.045, 0.488, 0.68), (0.045, 0.488, 0.68)):
        cyl(0.0095, z1 - z0, (x, -0.034, z0), 'plastik_putih', seg=12)
        cyl(0.013, 0.02, (x, -0.034, z0), 'plastik_putih', seg=12)
        box((0.027, 0.046, 0.014), (x, -0.023, 0.60), 'stainless', bevel=0.003, seg=1)
    tube([(0, -0.034, 0.108), (0, -0.034, 0.0)], 0.0095, 'plastik_putih', seg=12)
    tube([(0.0, -0.045, 0.205), (0.0, -0.045, 0.27)], 0.012, 'plastik_hitam', seg=8)
    snap('listrik', 'listrik', (0, -0.03, 0), (0, 0, -1))


@asset('ac_split', 'AC Split 1 PK', 'pendingin', placement='wall', price=3950000, styles=['minimalis', 'scandinavian'],
       tags=['elektronik', 'pasang:2.2'], tri_budget=5000, utilities=dict(watts=780, cooling=7), effects=dict(kenyamanan=4, comfort=10))
def ac_split():
    w = 0.86
    badan = [(0, 0.004), (-0.075, 0.004), (-0.168, 0.058), (-0.192, 0.095), (-0.2, 0.15), (-0.2, 0.235), (-0.19, 0.268), (-0.165, 0.286), (0, 0.29)]
    prism(badan, w - 0.03, material='plastik_putih', plane='yz', bevel=0.004)
    for s in (-1, 1):  # tutup samping sedikit lebih besar
        tutup = [(y * 1.02, 0.145 + (z - 0.145) * 1.025) for y, z in badan]
        prism(tutup, 0.022, (s * (w / 2 - 0.011), 0, 0), 'plastik_putih', plane='yz', bevel=0.007)
    # panel depan lengkung terpisah oleh celah
    luar = [(-0.1925, 0.104), (-0.2045, 0.15), (-0.2045, 0.235), (-0.195, 0.268)]
    dalam = [(-0.19, 0.27), (-0.197, 0.235), (-0.197, 0.15), (-0.186, 0.106)]
    prism(luar + dalam, w - 0.052, material='plastik_putih', plane='yz', bevel=0.0015)
    box((w - 0.052, 0.004, 0.004), (0, -0.194, 0.098), 'plastik_hitam', bevel=0, rot=(15, 0, 0))
    # celah hembus + sirip terbuka
    n = 30.1
    box((w - 0.09, 0.088, 0.006), (0, -0.1215, 0.0265), 'plastik_hitam', bevel=0.001, rot=(-n, 0, 0))
    for i in range(13):
        box((0.003, 0.07, 0.012), (-0.36 + i * 0.06, -0.122, 0.0225), 'baja_hitam', bevel=0, rot=(-n, 0, 0))
    box((w - 0.10, 0.075, 0.005), (0, -0.128, 0.006), 'plastik_putih', bevel=0.002, rot=(-8, 0, 0))
    for x in (-0.3, 0, 0.3):
        box((0.006, 0.02, 0.026), (x, -0.122, 0.008), 'plastik_putih', bevel=0.001, seg=1, rot=(-n, 0, 0))
    for i in range(7):  # kisi hisap atas
        box((w - 0.12, 0.007, 0.003), (0, -0.145 + i * 0.018, 0.2875 + 0.0004 * i), 'plastik_hitam', bevel=0)
    box((0.066, 0.002, 0.03), (0.325, -0.2045, 0.178), 'layar', bevel=0)
    for i in range(2):  # penunjuk suhu
        x = 0.30 + i * 0.016
        box((0.010, 0.0012, 0.0022), (x, -0.206, 0.2), 'lampu_putih', bevel=0)
        box((0.010, 0.0012, 0.0022), (x, -0.206, 0.184), 'lampu_putih', bevel=0)
        box((0.0022, 0.0012, 0.017), (x + 0.004, -0.206, 0.1845), 'lampu_putih', bevel=0)
    box((0.004, 0.0012, 0.004), (0.35, -0.206, 0.19), 'plastik_hijau', bevel=0)
    snap('listrik', 'listrik', (w / 2 - 0.05, 0, 0.2), (0, 1, 0))
    collider((w, 0.21, 0.29), (0, -0.105, 0))


@asset('septic_tank', 'Septic Tank Beton', 'utilitas_sanitasi', placement='ground', price=4500000, styles=['kampung', 'minimalis'],
       tags=['sumber:sanitasi'], tri_budget=4000, colliders=False)
def septic_tank():
    box((1.9, 1.15, 0.06), (0, 0, 0), 'beton_ekspos', bevel=0.012)
    box((1.74, 0.99, 0.02), (0, 0, 0.058), 'beton_halus', bevel=0.006)
    for x in (-0.44, 0.40):
        lathe([(0, 0), (0.335, 0), (0.335, 0.022), (0.325, 0.03), (0.302, 0.03), (0.298, 0.018), (0, 0.018)], (x, 0, 0.076), 'beton_ekspos', seg=36)
        lathe([(0, 0), (0.29, 0), (0.29, 0.022), (0.284, 0.028), (0, 0.032)], (x, 0, 0.092), 'beton_halus', seg=36)
        for s in (-1, 1):  # gagang besi tulangan
            y = s * 0.15
            tube([(x - 0.06, y, 0.115), (x - 0.06, y, 0.132), (x - 0.05, y, 0.14), (x + 0.05, y, 0.14), (x + 0.06, y, 0.132), (x + 0.06, y, 0.115)], 0.006, 'baja_hitam', seg=8)
    cyl(0.062, 0.03, (0.83, -0.36, 0.076), 'plastik_putih', seg=22, bevel=0.005)  # lubang periksa
    box((0.05, 0.014, 0.014), (0.83, -0.36, 0.105), 'plastik_putih', bevel=0.003)
    snap('sanitasi', 'sanitasi', (0, 0.575, 0), (0, 1, 0))
