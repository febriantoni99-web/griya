"""Pack bedroom: rias, belajar, mainan, elektronik kecil, dan kain."""
from bedroom_lib import *


@asset('meja_rias', 'Meja Rias Cermin Lipat Tiga', 'meja_rias', price=2950000, styles=['klasik', 'scandinavian'], tags=['rias', 'cermin', 'laci'], preview=True,
       tri_budget=11000, effects=dict(comfort=3, beauty=9), clearance=dict(front=0.8))
def meja_rias():
    W, B, w, d, zt = 'kayu_putih', 'kuningan', 1.10, 0.45, 0.76
    yf, yb = -d / 2, d / 2
    # kaki lengkung cabriole
    for s in (-1, 1):
        for t in (-1, 1):
            x, y = s * (w / 2 - 0.05), t * (d / 2 - 0.05)
            q = [(0.0, 0.60), (0.012, 0.52), (0.016, 0.42), (0.006, 0.26), (-0.006, 0.12), (0.002, 0.035), (0.016, 0.012), (0.018, 0.0)]
            tube([(x + s * o, y + t * o * 0.8, z) for o, z in q], 0.02, W, seg=10, radii=[0.030, 0.031, 0.027, 0.018, 0.013, 0.013, 0.019, 0.017])
    # badan dengan tiga laci; bukaan lutut melengkung
    zb = 0.585
    for s in (-1, 1):
        box((0.022, d - 0.03, zt - zb), (s * (w / 2 - 0.026), 0, zb), W, bevel=0.002)
        box((0.016, d - 0.05, zt - zb), (s * 0.205, 0, zb), W, bevel=0.001, seg=1)
    box((w - 0.06, 0.014, zt - zb), (0, yb - 0.024, zb), W, bevel=0.001, seg=1)
    box((w - 0.06, d - 0.05, 0.012), (0, 0, zb), W, bevel=0.001, seg=1)
    for z in (zb, zt - 0.014):
        box((w - 0.06, 0.018, 0.014), (0, yf + 0.026, z), W, bevel=0.002, seg=1)
    n = 14
    ap = [(-w / 2 + 0.07 + (w - 0.14) * i / n, zb - 0.055 * abs(2 * i / n - 1) ** 2.2 - 0.006) for i in range(n + 1)]
    prism(ap + [(w / 2 - 0.07, zb + 0.004), (-w / 2 + 0.07, zb + 0.004)], 0.018, (0, yf + 0.026, 0), W, bevel=0.003)
    prism(rounded_rect(w, d, 0.045, 4), 0.022, (0, 0, zt), W, plane='xy', bevel=0.008)
    for i, (x, lw) in enumerate(((-0.366, 0.285), (0.0, 0.385), (0.366, 0.285))):
        stuff = [box((0.10, 0.07, 0.03), (x - 0.03, -0.02, zb + 0.035), 'plastik_merah' if i == 0 else 'kayu_walnut', bevel=0.004), box((0.05, 0.10, 0.02), (x + 0.07, 0, zb + 0.035), 'kertas', bevel=0.003)]
        drawer(f'laci_{i + 1}', lw, 0.140, d - 0.06, (x, yf + 0.014, zb + 0.018), W, travel=0.24, handle='knob', extra=stuff)
    # cermin lipat tiga di atas landasan berlaci kecil
    z0, yc = zt + 0.022, yb - 0.075
    box((0.94, 0.12, 0.050), (0, yc, z0), W, bevel=0.006)
    for x in (-0.31, 0.31):
        box((0.25, 0.006, 0.032), (x, yc - 0.061, z0 + 0.009), W, bevel=0.002, seg=1)
        knob((x, yc - 0.063, z0 + 0.025), B, 0.55)

    def mirror_panel(mw, mh, rise, x):
        def out(i):
            k, ww = 12, mw / 2 - i
            return [(x - ww, i), (x + ww, i)] + [(x + ww * math.cos(math.radians(a)), mh - rise + (rise - i) * math.sin(math.radians(a))) for a in [180 * j / k for j in range(k + 1)]]
        fr = loft([(out(i), t) for i, t in ((0, 0), (0, 0.016), (0.004, 0.021), (0.018, 0.021), (0.024, 0.016), (0.026, 0.010))], ZERO, W, caps=(True, False), rot=(90, 0, 0), smooth=35)
        gl = loft([(out(0.024), 0.0125), (out(0.036), 0.0140)], ZERO, 'cermin', caps=(False, True), rot=(90, 0, 0), smooth=5)
        return [fr, gl]
    zm, ym = z0 + 0.054, yc + 0.030
    shift(mirror_panel(0.46, 0.68, 0.10, 0), (0, ym, zm))
    kawung(0.075, 0.075, 1, 1, (0, ym - 0.0205, zm + 0.672 - 0.012), B, t=0.008)
    for s, nm in ((-1, 'kiri'), (1, 'kanan')):
        x = s * (0.23 + 0.003 + 0.115)
        p = shift(mirror_panel(0.23, 0.56, 0.075, x), (0, ym, zm))
        p += [cyl(0.005, 0.05, (s * 0.2315, ym - 0.018, zm + z), B, seg=8, bevel=0.001) for z in (0.09, 0.42)]
        ob = moving(f'cermin_{nm}', p, (s * 0.2315, ym - 0.018, zm), axis=(0, 0, 1), range=(0, -s * 38))
    # perlengkapan rias
    ztp = zt + 0.022
    lathe([(0.075, 0), (0.080, 0.004), (0.078, 0.010), (0.070, 0.006), (0, 0.005)], (-0.36, -0.06, ztp), B, seg=24)
    for x, y, h, m in ((-0.385, -0.045, 0.10, 'kaca_buram'), (-0.335, -0.075, 0.075, 'bunga_merah'), (-0.345, -0.030, 0.06, 'kaca_buram')):
        lathe([(0.017, 0), (0.019, 0.004), (0.019, h * 0.55), (0.008, h * 0.68), (0.008, h * 0.74), (0, h * 0.74)], (x, y, ztp + 0.006), m, seg=12)
        cyl(0.010, h * 0.26, (x, y, ztp + 0.006 + h * 0.74), B, seg=10, bevel=0.002)
    lathe([(0.026, 0), (0.030, 0.004), (0.031, 0.08), (0.027, 0.08), (0.025, 0.008), (0, 0.007)], (0.36, -0.03, ztp), 'keramik_putih', seg=16)
    for k in range(4):
        a = 1.7 * k
        b = Vector((0.36 + 0.010 * math.cos(a), -0.03 + 0.010 * math.sin(a), ztp + 0.01))
        e = Vector((0.36 + 0.034 * math.cos(a), -0.03 + 0.034 * math.sin(a), ztp + 0.155 + 0.012 * (k % 2)))
        tube([b, e], 0.003, ('kayu_walnut', 'plastik_hitam')[k % 2], seg=5)
        dd = (e - b).normalized()
        tube([e, e + dd * 0.012, e + dd * 0.030], 0.008, 'kulit_coklat', seg=6, radii=[0.005, 0.009, 0.003])
    lathe([(0.028, 0), (0.028, 0.014), (0, 0.016)], (0.25, -0.10, ztp), 'plastik_hitam', seg=16)
    collider((w, d, zt + 0.02))
    interact('berias', ['mirror'], (0, -0.44, 0.45), 180, 'sit', approach=(0, -0.92))
    snap('kursi', 'chair', (0, -0.44, 0))
    snap('belakang', 'wall-back', (0, yb, 0))
    surface(-0.26, yf + 0.02, 0.20, 0.08, ztp)


@asset('bangku_rias', 'Bangku Rias Bulat Berumbai', 'kursi', price=585000, styles=['klasik', 'scandinavian'], tags=['duduk', 'rias'], tri_budget=6000,
       effects=dict(kenyamanan=9, comfort=3, beauty=4))
def bangku_rias():
    T, r = 'kain_terakota', 0.20
    prof = [(0, 0.34), (r - 0.012, 0.34), (r, 0.350), (r + 0.004, 0.375), (r + 0.010, 0.395), (r + 0.004, 0.42), (r - 0.02, 0.442), (r - 0.07, 0.456), (0.05, 0.460), (0.012, 0.452), (0, 0.450)]
    n = 40
    ob = lathe(prof, ZERO, T, seg=n, smooth=75)

    def tuft(x, y, z):                   # lipatan radial dari kancing tengah
        q, a = math.hypot(x, y), math.atan2(y, x)
        return x, y, z - (0.007 * (1 - abs(math.cos(4 * a))) ** 3 * min(1, q / 0.05) if z > 0.43 else 0)
    warp(ob, tuft)
    sphere(0.014, (0, 0, 0.454), T, (1, 1, 0.5), seg=12)
    lathe([(r - 0.004, 0.352), (r + 0.009, 0.352), (r + 0.011, 0.360), (r + 0.007, 0.366)], ZERO, 'kuningan', seg=n)
    for i in range(56):                  # rumbai
        a = 2 * math.pi * i / 56
        c, s = math.cos(a), math.sin(a)
        tube([((r + 0.004) * c, (r + 0.004) * s, 0.353), ((r + 0.007) * c, (r + 0.007) * s, 0.318), ((r + 0.004) * c, (r + 0.004) * s, 0.280)], 0.006, 'kain_krem', seg=4, radii=[0.005, 0.0065, 0.008])
    for i in range(4):
        a = math.radians(45 + 90 * i)
        tapered_leg((0.125 * math.cos(a), 0.125 * math.sin(a), 0), 0.345, 0.019, 0.011, (0.035 * math.cos(a), 0.035 * math.sin(a)), material='kayu_walnut')
    tube([(0.142 * math.cos(q), 0.142 * math.sin(q), 0.14) for q in [2 * math.pi * i / 24 for i in range(24)]], 0.006, 'kuningan', seg=6, closed=True)
    collider((0.40, 0.40, 0.45))
    interact('duduk', 'sit', (0, 0, 0.455), 0, 'sit', approach=(0, -0.50))


@asset('cermin_berdiri', 'Cermin Berdiri Oval', 'cermin', price=1350000, styles=['klasik', 'tropis'], tags=['rias', 'cermin'],
       tri_budget=6000, effects=dict(comfort=1, beauty=7), clearance=dict(front=0.7))
def cermin_berdiri():
    K, zc, a, b = 'kayu_mahoni', 0.93, 0.275, 0.70
    for s in (-1, 1):
        x = s * 0.335
        lathe([(0.018, 0.10), (0.026, 0.14), (0.018, 0.20), (0.016, 0.50), (0.024, 0.56), (0.024, 0.62), (0.015, 0.68), (0.014, 1.18), (0.022, 1.21), (0.022, 1.25), (0.012, 1.27), (0.024, 1.30), (0.022, 1.33), (0, 1.36)], (x, 0, 0), K, seg=14)
        for t in (-1, 1):                # kaki lengkung
            tube(smooth_path([(x, 0, 0.17), (x, t * 0.07, 0.165), (x, t * 0.15, 0.085), (x, t * 0.215, 0.018), (x, t * 0.255, 0.022)], 4), 0.015, K, seg=8)
            sphere(0.019, (x, t * 0.258, 0.019), 'kuningan', seg=10)
    cyl(0.013, 0.67, (0, 0, 0.17), K, seg=12, axis='x')
    lathe([(0.014, -0.10), (0.024, -0.05), (0.014, -0.02), (0.028, 0), (0.014, 0.02), (0.024, 0.05), (0.014, 0.10)], (0, 0, 0.17), K, seg=12, rot=(0, 90, 0))
    e = lambda i: [((a - i) * math.cos(2 * math.pi * k / 44), (b - i) * math.sin(2 * math.pi * k / 44)) for k in range(44)]
    p = [loft([(e(i), t) for i, t in ((0.030, -0.015), (0.004, -0.013), (0.0, -0.002), (0.004, 0.010), (0.014, 0.017), (0.026, 0.015), (0.032, 0.007))], (0, 0, zc), K, caps=(True, False), rot=(90, 0, 0), smooth=45),
         loft([(e(0.030), 0.0085), (e(0.044), 0.0105)], (0, 0, zc), 'cermin', caps=(False, True), rot=(90, 0, 0), smooth=5)]
    p.append(kawung(0.13, 0.13, 1, 1, (0, -0.012, zc + b - 0.055), K, t=0.010))
    p.append(lathe([(0.070, 0), (0.070, 0.018), (0.062, 0.023), (0, 0.021)], (0, 0.008, zc + b + 0.010), K, seg=24, rot=(90, 0, 0)))
    for s in (-1, 1):
        p.append(cyl(0.006, 0.055, (s * (a + 0.022), 0, zc), 'kuningan', seg=10, axis='x'))
        lathe([(0.008, 0), (0.017, 0.006), (0.019, 0.016), (0.010, 0.024), (0, 0.025)], (s * 0.349, 0, zc), 'kuningan', seg=14, rot=(0, s * 90, 0))
    ob = moving('kaca', p, (0, 0, zc), axis=(1, 0, 0), range=(0, -14))
    collider((0.72, 0.50, 1.60))
    interact('bercermin', 'mirror', (0, -0.85, 0), 180, 'stand', approach=(0, -0.85))


@asset('bangku_ujung_ranjang', 'Bangku Ujung Ranjang Anyam', 'bangku', price=1250000, styles=['scandinavian', 'tropis'], tags=['duduk', 'rotan'],
       tri_budget=8000, effects=dict(kenyamanan=9, comfort=4, beauty=6), clearance=dict(front=0.4))
def bangku_ujung_ranjang():
    J, w, d, h = 'kayu_jati', 1.25, 0.40, 0.43
    for s in (-1, 1):
        for t in (-1, 1):
            tapered_leg((s * (w / 2 - 0.045), t * (d / 2 - 0.04), 0), h - 0.03, 0.022, 0.014, (s * 0.012, t * 0.012))
        box((0.036, d - 0.03, 0.042), (s * (w / 2 - 0.045), 0, h - 0.052), J, bevel=0.012, seg=3)
        cyl(0.011, d - 0.07, (s * (w / 2 - 0.041), 0, 0.16), J, seg=10, axis='y')
    for t in (-1, 1):
        box((w - 0.05, 0.034, 0.042), (0, t * (d / 2 - 0.035), h - 0.052), J, bevel=0.012, seg=3)
    cyl(0.011, w - 0.09, (0, 0, 0.16), J, seg=10, axis='x')
    # anyaman tali: lungsin melintang + pakan memanjang
    n = 30
    for i in range(n):
        x = -(w - 0.16) / 2 + (w - 0.16) * i / (n - 1)
        up = 0.004 if i % 2 else -0.004
        y0 = d / 2 - 0.035
        tube([(x, -y0 - 0.020, h - 0.045), (x, -y0 - 0.016, h - 0.012), (x, -y0 + 0.02, h - 0.002), (x, 0, h - 0.010 + up), (x, y0 - 0.02, h - 0.002), (x, y0 + 0.016, h - 0.012), (x, y0 + 0.020, h - 0.045)], 0.0135, 'kain_krem', seg=5)
    for k in range(5):
        y = -0.10 + 0.05 * k
        pts = [(-(w - 0.12) / 2 + (w - 0.12) * i / 30, y, h - 0.006 + 0.010 * (1 if (i + k) % 2 else -1)) for i in range(31)]
        tube(pts, 0.009, 'kain_terakota' if k == 2 else 'kain_krem', seg=5)
    # selimut tersampir di ujung
    x = 0.42
    prof = [(-d / 2 - 0.030, 0.22), (-d / 2 - 0.032, h - 0.04), (-d / 2 - 0.018, h + 0.012), (-0.08, h + 0.020), (0.08, h + 0.020), (d / 2 + 0.018, h + 0.012), (d / 2 + 0.030, h - 0.04), (d / 2 + 0.028, 0.26)]
    m, vs = 9, []
    for i in range(m):
        u = i / (m - 1)
        for y, z in prof:
            k = max(0, (h - z) / 0.2)
            vs.append((x + (u - 0.5) * (0.30 + 0.02 * k), y + math.copysign(0.010 * k * math.sin(u * 14), y), z + 0.004 * math.sin(u * 9 + y * 8)))
    q = len(prof)
    ob = raw(vs, [(i * q + j, (i + 1) * q + j, (i + 1) * q + j + 1, i * q + j + 1) for i in range(m - 1) for j in range(q - 1)], 'kain_hijau', 75)
    for z0, y in ((0.22, -d / 2 - 0.030), (0.26, d / 2 + 0.028)):
        for i in range(11):
            u = x - 0.15 + 0.03 * i
            tube([(u, y, z0 + 0.004), (u, y, z0 - 0.035)], 0.004, 'kain_hijau', seg=4, radii=[0.003, 0.005])
    collider((w, d, h))
    for s, k in ((-1, 'kiri'), (0.2, 'kanan')):
        interact(f'duduk_{k}', 'sit', (s * 0.34, 0, h), 0, 'sit', approach=(s * 0.34, -0.52))
    snap('ranjang', 'bed-foot', (0, d / 2, 0))


@asset('meja_belajar_anak', 'Meja Belajar Anak & Kursi', 'meja_belajar', price=1650000, styles=['scandinavian', 'minimalis'], tags=['belajar', 'anak', 'kursi'],
       tri_budget=12000, effects=dict(hiburan=6, comfort=3, beauty=5), clearance=dict(front=0.8))
def meja_belajar_anak():
    P, W, w, d, zt = 'kayu_pinus', 'kayu_putih', 0.96, 0.52, 0.60
    dy = 0.20                            # meja digeser ke belakang supaya set berpusat di origin
    Y = lambda y: y + dy
    for s in (-1, 1):                    # rangka A
        for t in (-1, 1):
            tube([(s * (w / 2 - 0.05), Y(t * (d / 2 - 0.02)), 0.0), (s * (w / 2 - 0.05), Y(t * (d / 2 - 0.10)), zt - 0.01)], 0.018, P, seg=10, radii=[0.015, 0.019])
        cyl(0.011, d - 0.10, (s * (w / 2 - 0.05), Y(0), 0.17), P, seg=8, axis='y')
        box((0.030, d - 0.14, 0.05), (s * (w / 2 - 0.05), Y(0), zt - 0.06), P, bevel=0.004)
    prism(rounded_rect(w, d, 0.05, 4), 0.022, (0, Y(0), zt), W, plane='xy', bevel=0.007)
    prism([(-0.40, zt - 0.10), (0.40, zt - 0.10), (0.40, zt), (-0.40, zt)], 0.016, (0, Y(d / 2 - 0.09), 0), P, bevel=0.002)
    drawer('laci', 0.40, 0.085, 0.34, (0.0, Y(-d / 2 + 0.035), zt - 0.088), P, travel=0.20, handle='', extra=[box((0.08, 0.016, 0.018), (0, Y(-d / 2 + 0.028), zt - 0.054), 'plastik_biru', bevel=0.007), box((0.20, 0.15, 0.012), (0, Y(0), zt - 0.070), 'kertas', bevel=0.001, seg=1)])
    for s in (-1, 1):
        box((0.014, 0.34, 0.03), (s * 0.215, Y(-0.05), zt - 0.03), P, bevel=0.001, seg=1)
    # papan pasak dan rak
    zp, yp = zt + 0.022, Y(d / 2 - 0.025)
    for s in (-1, 1):
        box((0.030, 0.030, 0.62), (s * (w / 2 - 0.06), yp, zp), P, bevel=0.005)
    box((w - 0.15, 0.012, 0.36), (0, yp, zp + 0.20), W, bevel=0.002, seg=1)
    for i in range(9):
        for j in range(4):
            cyl(0.007, 0.004, (-0.34 + 0.085 * i, yp - 0.0062, zp + 0.255 + 0.082 * j), 'kayu_walnut', seg=6, axis='y', bevel=0)
    box((w - 0.09, 0.16, 0.016), (0, yp - 0.055, zp + 0.60), P, bevel=0.004)
    box((0.34, 0.10, 0.012), (-0.20, yp - 0.055, zp + 0.275), P, bevel=0.003)
    for k, (x, m) in enumerate(((-0.33, 'bunga_kuning'), (-0.25, 'plastik_biru'), (-0.17, 'plastik_hijau'), (-0.09, 'bunga_merah'))):
        lathe([(0.020, 0), (0.024, 0.05), (0.021, 0.05), (0.018, 0.006), (0, 0.005)], (x, yp - 0.06, zp + 0.287), m, seg=12)
        for q in range(2):
            tube([(x, yp - 0.06, zp + 0.295), (x - 0.012 + 0.024 * q, yp - 0.055, zp + 0.375)], 0.003, ('plastik_merah', 'plastik_hijau', 'bunga_kuning')[(k + q) % 3], seg=5)
    # gambar anak disematkan
    box((0.17, 0.002, 0.125), (0.20, yp - 0.0075, zp + 0.33), 'kertas', bevel=0, rot=(0, 3, 0))
    yy = yp - 0.0095
    prism([(0.145, zp + 0.36), (0.205, zp + 0.36), (0.205, zp + 0.395), (0.145, zp + 0.395)], 0.0016, (0, yy, 0), 'bunga_merah', bevel=0)
    prism([(0.137, zp + 0.395), (0.213, zp + 0.395), (0.175, zp + 0.425)], 0.0016, (0, yy, 0), 'plastik_biru', bevel=0)
    cyl(0.011, 0.0016, (0.248, yy, zp + 0.420), 'bunga_kuning', seg=12, axis='y', bevel=0)
    book_row(0.10, yp - 0.055, zp + 0.616, [(0.15, 0.022, 'plastik_merah'), (0.14, 0.018, 'bunga_kuning'), (0.155, 0.026, 'plastik_biru'), (0.135, 0.02, 'plastik_hijau'), (0.15, 0.024, 'kulit_coklat')], d=0.12)
    globe((-0.25, yp - 0.055, zp + 0.616))
    # buku gambar dan krayon
    box((0.26, 0.19, 0.006), (-0.04, Y(-0.09), zp), 'kertas', bevel=0.001, rot=(0, 0, 6))
    for k in range(4):
        cyl(0.005, 0.075, (0.17 + 0.018 * k, Y(-0.10), zp + 0.005), ('bunga_merah', 'plastik_biru', 'bunga_kuning', 'plastik_hijau')[k], seg=6, axis='y', bevel=0, rot=(0, 0, 12 * k - 20))
    # kursi kecil
    cy, hs = -0.36, 0.34
    for s in (-1, 1):
        tapered_leg((s * 0.13, cy + 0.12, 0), hs, 0.016, 0.011, (s * 0.02, 0.02), material=P, tip='plastik_biru')
        tapered_leg((s * 0.13, cy - 0.12, 0), hs, 0.016, 0.011, (s * 0.02, -0.03), material=P, tip='plastik_biru')
        tube([(s * 0.115, cy - 0.125, hs), (s * 0.112, cy - 0.155, hs + 0.30)], 0.011, P, seg=8)
    prism(rounded_rect(0.33, 0.31, 0.07, 5), 0.024, (0, cy, hs - 0.004), 'plastik_biru', plane='xy', bevel=0.007)
    warp(pad(0.30, 0.15, 0.020, 0.06, 0.008, 0.0, ZERO, W, seg=5), lambda x, y, z: (x, y, z - 1.1 * x * x)).location = (0, 0, 0)
    ob = bpy.context.scene.objects[-1]
    ob.rotation_euler, ob.location = (math.radians(84), 0, math.radians(180)), (0, cy - 0.150, hs + 0.225)
    collider((w, d, zt), (0, dy, 0))
    collider((0.34, 0.32, 0.62), (0, cy, 0))
    interact('belajar', ['read', 'work', 'play'], (0, cy + 0.02, hs + 0.02), 180, 'sit', approach=(0.50, cy))
    snap('belakang', 'wall-back', (0, Y(d / 2), 0))
    surface(-w / 2 + 0.04, Y(-d / 2 + 0.03), w / 2 - 0.04, Y(d / 2 - 0.10), zp)


def globe(loc, r=0.062):
    x, y, z = loc
    lathe([(0.042, 0), (0.042, 0.006), (0.012, 0.014), (0.007, 0.030)], loc, 'kayu_walnut', seg=16)
    c = (x, y, z + 0.034 + r)
    sphere(r, c, 'plastik_biru', seg=18)
    rnd = random.Random(3)
    for k in range(7):                   # benua acak: tempurung tipis
        d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.8, 0.8))).normalized()
        q = d.orthogonal().normalized()
        b = d.cross(q)
        s = rnd.uniform(0.30, 0.55)
        ring = [(d + (q * math.cos(t) * s * rnd.uniform(0.6, 1.1) + b * math.sin(t) * s * rnd.uniform(0.6, 1.1))).normalized() * (r + 0.0012) for t in [2 * math.pi * i / 8 for i in range(8)]]
        raw([tuple(d * (r + 0.0022))] + [tuple(p) for p in ring], [(0, i + 1, (i + 1) % 8 + 1) for i in range(8)], 'daun_muda', 80, loc=c)
    tube([(c[0] + (r + 0.008) * math.cos(math.radians(a)), y, c[2] + (r + 0.008) * math.sin(math.radians(a))) for a in range(-113, 68, 15)], 0.003, 'kuningan', seg=6)


@asset('rak_mainan', 'Rak Mainan Bak Warna', 'rak', price=875000, styles=['scandinavian', 'minimalis'], tags=['anak', 'mainan', 'simpan'],
       tri_budget=12000, effects=dict(hiburan=14, comfort=2, beauty=5), clearance=dict(front=0.6))
def rak_mainan():
    P, w, d, h = 'kayu_pinus', 0.96, 0.36, 0.78
    side = [(-d / 2, 0), (d / 2, 0), (d / 2, h), (d / 2 - 0.13, h), (-d / 2 + 0.02, 0.36), (-d / 2, 0.30)]
    for s in (-1, 1):
        prism(side, 0.020, (s * (w / 2 - 0.010), 0, 0), P, plane='yz', bevel=0.004)
    box((w - 0.04, 0.008, h - 0.08), (0, d / 2 - 0.010, 0.05), 'kayu_putih', bevel=0)
    for x in (-0.155, 0.155):
        box((0.012, 0.30, 0.22), (x, 0.01, 0.055), P, bevel=0.001, seg=1)
    box((w - 0.04, d - 0.02, 0.016), (0, 0, 0.040), P, bevel=0.002, seg=1)
    box((w - 0.04, d - 0.04, 0.016), (0, 0.005, 0.285), P, bevel=0.002, seg=1)
    box((w - 0.04, 0.20, 0.016), (0, d / 2 - 0.11, 0.530), P, bevel=0.002, seg=1)
    box((w, 0.135, 0.018), (0, d / 2 - 0.068, h - 0.001), P, bevel=0.004)
    # bak plastik miring di tingkat bawah (geser) dan tengah (tetap)
    def bin_(x, y, z, bw, bd, bh, m):
        R = lambda i, dd=0: rounded_rect(bw - 2 * i, bd - 2 * i, 0.02, 3, (x, y))
        return [loft([(R(0.016), z), (R(0.004), z + bh - 0.012), (R(0.0), z + bh - 0.010), (R(0.0), z + bh), (R(0.008), z + bh), (R(0.020), z + 0.006)], ZERO, m, smooth=40)]
    toys = lambda x, y, z, sd: [o for k in range(5) for o in [toy((x + (-0.075 + 0.0375 * k), y + 0.05 * (-1) ** k, z + 0.012 * (k % 2)), k + sd)]]
    for i, (x, m) in enumerate(((-0.310, 'plastik_merah'), (0.0, 'bunga_kuning'), (0.310, 'plastik_biru'))):
        p = bin_(x, -0.015, 0.058, 0.285, 0.30, 0.165, m) + [box((0.09, 0.008, 0.030), (x, -0.170, 0.165), 'plastik_putih', bevel=0.003)] + toys(x, -0.03, 0.135, i)
        moving(f'bak_{i + 1}', p, (x, -0.17, 0.058), 'slide', (0, -1, 0), (0, 0.20))
    for i, (x, m) in enumerate(((-0.235, 'plastik_hijau'), (0.235, 'plastik_putih'))):
        bin_(x, 0.0, 0.302, 0.40, 0.27, 0.115, m)
        toys(x - 0.05, -0.02, 0.365, i + 5)
        toys(x + 0.07, 0.03, 0.360, i + 9)
    # rak atas: menara cincin, mobil kayu, boneka beruang kecil
    z, y = 0.546, d / 2 - 0.11
    cyl(0.045, 0.010, (-0.36, y, z), P, seg=16)
    for k, m in enumerate(('plastik_merah', 'bunga_kuning', 'plastik_hijau', 'plastik_biru')):
        r = 0.040 - 0.006 * k
        lathe([(r * 0.4, 0.002), (r * 0.8, 0), (r, 0.010), (r * 0.8, 0.021), (r * 0.4, 0.019)], (-0.36, y, z + 0.010 + 0.021 * k), m, seg=16, smooth=70)
    sphere(0.013, (-0.36, y, z + 0.105), 'bunga_merah', seg=10)
    toy_car((-0.12, y - 0.01, z), 'kayu_pinus')
    bear((0.12, y + 0.005, z), 1.0)
    for k, m in enumerate(('plastik_biru', 'plastik_merah', 'bunga_kuning')):
        box((0.040, 0.040, 0.040), (0.30 + 0.043 * (k % 2) + 0.02 * (k == 2), y, z + 0.040 * (k == 2)), m, bevel=0.004, seg=1, rot=(0, 0, 9 * k))
    toy_car((0.32, d / 2 - 0.068, h + 0.017), 'plastik_merah')
    collider((w, d, h))
    interact('main', 'play', (0, -0.55, 0), 180, 'squat', approach=(0, -0.58))
    snap('belakang', 'wall-back', (0, d / 2, 0))
    surface(-w / 2, d / 2 - 0.13, 0.20, d / 2, h + 0.017)


def toy(loc, k):
    m = ('plastik_merah', 'plastik_biru', 'bunga_kuning', 'plastik_hijau', 'kayu_pinus')[k % 5]
    if k % 3 == 0:
        return sphere(0.034, (loc[0], loc[1], loc[2] + 0.03), m, seg=10)
    if k % 3 == 1:
        return box((0.05, 0.05, 0.05), loc, m, bevel=0.005, seg=1, rot=(12 * k, 8, 25 * k))
    return cyl(0.026, 0.055, loc, m, seg=10, rot=(30, 10 * k, 0))


def toy_car(loc, m):
    x, y, z = loc
    prism([(-0.070, 0.014), (0.070, 0.014), (0.072, 0.034), (0.040, 0.040), (0.022, 0.062), (-0.030, 0.062), (-0.050, 0.040), (-0.070, 0.036)], 0.050, (x, y, z), m, bevel=0.005)
    for a in (-0.040, 0.042):
        for s in (-1, 1):
            cyl(0.015, 0.010, (x + a, y + s * 0.028, z + 0.015), 'karet_hitam', seg=12, axis='y', bevel=0.002)


def bear(loc, k=1.0, m='kulit_coklat'):
    """Boneka beruang duduk menghadap -Y."""
    x, y, z = loc
    S = lambda r, p, sc=(1, 1, 1), mm=m, seg=12: sphere(r * k, (x + p[0] * k, y + p[1] * k, z + p[2] * k), mm, sc, seg=seg)
    S(0.042, (0, 0, 0.042), (1, 0.9, 1.05)), S(0.033, (0, -0.004, 0.108), (1.1, 1, 1))
    S(0.014, (0, -0.033, 0.102), (1.1, 0.8, 0.9), 'kain_krem', 10), S(0.005, (0, -0.044, 0.107), (1.2, 0.8, 0.8), 'karet_hitam', 8)
    S(0.030, (0, -0.022, 0.044), (0.9, 0.6, 1), 'kain_krem', 10)
    for s in (-1, 1):
        S(0.013, (s * 0.027, 0.0, 0.138), (1, 0.6, 1), m, 10), S(0.004, (s * 0.013, -0.034, 0.117), (1, 1, 1), 'karet_hitam', 6)
        S(0.018, (s * 0.030, -0.042, 0.016), (0.9, 1.5, 0.9), m, 10), S(0.014, (s * 0.044, -0.014, 0.058), (0.8, 1, 1.7), m, 10)


@asset('lampu_tidur_batik', 'Lampu Tidur Kap Batik', 'lampu', placement='surface', price=265000, styles=['tropis', 'klasik'], tags=['lampu', 'batik'],
       tri_budget=3500, utilities=dict(watts=7), effects=dict(comfort=3, beauty=5), colliders=False)
def lampu_tidur_batik():
    lathe([(0, 0), (0.062, 0), (0.066, 0.006), (0.060, 0.016), (0.030, 0.024), (0.024, 0.036), (0.046, 0.070), (0.056, 0.105), (0.048, 0.145), (0.022, 0.172), (0.016, 0.180), (0.022, 0.186), (0.012, 0.194), (0.012, 0.230), (0, 0.230)], ZERO, 'kayu_jati', seg=24, smooth=50)
    zs, h, n = 0.205, 0.17, 28
    shade = [(0.118, zs), (0.080, zs + h), (0.078, zs + h), (0.116, zs)]
    lathe(shade, ZERO, 'kain_batik', seg=n, smooth=60)
    for r, z in ((0.118, zs), (0.080, zs + h)):
        tube([(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)], 0.0035, 'kuningan', seg=5, closed=True)
    sphere(0.030, (0, 0, zs + 0.070), 'lampu_hangat', (1, 1, 1.2), seg=12)
    for i in range(3):
        a = math.radians(120 * i + 30)
        tube([(0, 0, zs + h - 0.012), (0.079 * math.cos(a), 0.079 * math.sin(a), zs + h - 0.004)], 0.002, 'kuningan', seg=5)
    lathe([(0.008, 0), (0.010, 0.006), (0.004, 0.012), (0.009, 0.020), (0, 0.028)], (0, 0, zs + h - 0.014), 'kuningan', seg=10)
    tube([(0.045, -0.035, zs + 0.03), (0.045, -0.035, zs - 0.045)], 0.0013, 'kuningan', seg=4)
    sphere(0.005, (0.045, -0.035, zs - 0.048), 'kuningan', seg=8)
    hose_pts = [(0, 0.058, 0.008), (0.01, 0.085, 0.004), (0.045, 0.10, 0.004)]
    tube(smooth_path(hose_pts, 4), 0.003, 'plastik_hitam', seg=5)
    light('point', '#ffcf8a', 420, (0, 0, zs + 0.075), 3.5)


@asset('komputer_meja', 'Komputer Meja Lengkap', 'elektronik', placement='surface', price=6850000, styles=['minimalis', 'industrial'], tags=['kerja', 'game', 'listrik'],
       tri_budget=6000, utilities=dict(watts=280), effects=dict(hiburan=22, comfort=2, beauty=2), colliders=False)
def komputer_meja():
    K, S = 'plastik_hitam', 'aluminium'
    # monitor tipis dengan kaki
    my = 0.10
    box((0.56, 0.018, 0.335), (-0.09, my, 0.125), K, bevel=0.005)
    box((0.546, 0.002, 0.310), (-0.09, my - 0.0096, 0.143), 'layar', bevel=0)
    box((0.30, 0.030, 0.17), (-0.09, my + 0.020, 0.20), K, bevel=0.012, seg=3)
    # tampilan layar: jendela sederhana orisinal
    yy = my - 0.0112
    for x, z, w, h, m in ((-0.21, 0.27, 0.22, 0.13, 'kertas'), (0.05, 0.31, 0.16, 0.09, 'plastik_biru'), (0.05, 0.19, 0.16, 0.09, 'daun_muda'), (-0.21, 0.20, 0.22, 0.05, 'kain_terakota')):
        box((w, 0.0012, h), (x, yy, z), m, bevel=0)
    for k in range(4):
        box((0.15 - 0.03 * (k % 2), 0.001, 0.006), (-0.225, yy - 0.001, 0.375 - 0.022 * k), 'baja_hitam', bevel=0)
    box((0.06, 0.014, 0.21), (-0.09, my + 0.040, 0.008), S, bevel=0.004)
    prism(rounded_rect(0.23, 0.17, 0.025, 4, (-0.09, my + 0.005)), 0.009, ZERO, S, plane='xy', bevel=0.003)
    # papan ketik: tuts terpisah
    kx, ky = -0.09, -0.12
    ob = prism([(-0.065, 0.0), (0.065, 0.0), (0.065, 0.020), (-0.065, 0.010)], 0.42, (kx, ky, 0), K, plane='yz', bevel=0.003)
    for r in range(5):
        y = ky - 0.047 + 0.0235 * r
        z = 0.0115 + 0.0018 * r
        x = -0.198
        ws = [0.026] * 14 if r else [0.030, 0.026, 0.026, 0.145, 0.026, 0.026, 0.026, 0.030]
        k = 0.396 / (sum(ws) + 0.0028 * (len(ws) - 1))
        for w in ws:
            box((w * k, 0.0195, 0.0085), (kx + x + w * k / 2, y, z), 'plastik_putih' if not (r == 4 and x < -0.17) else 'bunga_merah', bevel=0.0016, seg=1)
            x += (w + 0.0028) * k
    # tetikus dan alas
    prism(rounded_rect(0.20, 0.17, 0.012, 3, (0.235, -0.12)), 0.003, ZERO, 'karet_hitam', plane='xy', bevel=0.001)
    loft([(oval_pts(0.058, 0.102), 0.003), (oval_pts(0.062, 0.106), 0.010), (oval_pts(0.056, 0.094), 0.026), (oval_pts(0.030, 0.050), 0.036)], (0.235, -0.12, 0), 'plastik_putih', smooth=70)
    cyl(0.007, 0.006, (0.235, -0.152, 0.030), K, seg=10, axis='x', bevel=0.001)
    # menara CPU
    x = 0.335
    box((0.155, 0.32, 0.345), (x, 0.045, 0.006), K, bevel=0.006)
    for s in (-1, 1):
        for t in (-1, 1):
            cyl(0.012, 0.007, (x + s * 0.055, 0.045 + t * 0.12, 0), 'karet_hitam', seg=10, bevel=0)
    for z in (0.10, 0.225):
        lathe([(0.056, 0), (0.056, 0.004), (0.050, 0.004), (0.050, 0.001), (0, 0.001)], (x, -0.115, z), S, seg=24, rot=(90, 0, 0))
        lathe([(0.049, 0.002), (0.046, 0.002)], (x, -0.115, z), 'lampu_putih', seg=24, rot=(90, 0, 0))
        for i in range(7):
            a = 2 * math.pi * i / 7
            c, s = math.cos(a), math.sin(a)
            raw([(x + 0.010 * c, -0.1172, z + 0.010 * s), (x + 0.045 * math.cos(a + 0.25), -0.1185, z + 0.045 * math.sin(a + 0.25)), (x + 0.045 * math.cos(a + 0.85), -0.1165, z + 0.045 * math.sin(a + 0.85)), (x + 0.012 * math.cos(a + 0.8), -0.1168, z + 0.012 * math.sin(a + 0.8))], [(0, 1, 2, 3)], 'karet_hitam', 80)
        cyl(0.012, 0.005, (x, -0.119, z), S, seg=12, axis='y', bevel=0.001)
    cyl(0.007, 0.003, (x + 0.05, -0.116, 0.322), 'lampu_putih', seg=12, axis='y', bevel=0)
    for k in range(2):
        box((0.014, 0.003, 0.007), (x - 0.05 + 0.022 * k, -0.116, 0.319), S, bevel=0.001, seg=1)


def oval_pts(w, d, n=20):
    return [(w / 2 * math.cos(2 * math.pi * i / n), d / 2 * math.sin(2 * math.pi * i / n)) for i in range(n)]


@asset('laptop_tipis', 'Laptop Tipis', 'elektronik', placement='surface', price=8250000, styles=['minimalis'], tags=['kerja', 'listrik', 'portabel'],
       tri_budget=4000, utilities=dict(watts=45), effects=dict(hiburan=16, comfort=1, beauty=1), colliders=False)
def laptop_tipis():
    S, w, d = 'aluminium', 0.33, 0.23
    loft([(rounded_rect(w - 0.012, d - 0.012, 0.012, 4), 0.002), (rounded_rect(w, d, 0.014, 4), 0.006), (rounded_rect(w, d, 0.014, 4), 0.0125), (rounded_rect(w - 0.002, d - 0.002, 0.013, 4), 0.0135)], ZERO, S, smooth=35)
    for s in (-1, 1):
        for t in (-1, 1):
            cyl(0.008, 0.003, (s * 0.13, t * 0.085, 0), 'karet_hitam', seg=8, bevel=0)
    box((0.284, 0.105, 0.0008), (0, 0.035, 0.0133), 'plastik_hitam', bevel=0)
    for r in range(5):
        y, x = -0.007 + 0.0205 * r, -0.139
        ws = [0.0175] * 14 if r else [0.022, 0.0175, 0.0175, 0.092, 0.0175, 0.0175, 0.022, 0.0175]
        k = 0.278 / (sum(ws) + 0.0024 * (len(ws) - 1))
        for kw_ in ws:
            box((kw_ * k, 0.0175, 0.0018), (x + kw_ * k / 2, y, 0.0137), 'plastik_hitam', bevel=0.0006, seg=1)
            x += (kw_ + 0.0024) * k
    box((0.105, 0.065, 0.0006), (0, -0.065, 0.0133), 'baja_putih', bevel=0)
    # layar: posisi dasar terbuka 105 derajat, dapat menutup
    hy, hz, th = d / 2 - 0.006, 0.0145, 15
    p = [loft([(rounded_rect(w, 0.218, 0.013, 4, (0, 0.112)), 0.0), (rounded_rect(w, 0.218, 0.013, 4, (0, 0.112)), 0.0055)], ZERO, S, smooth=35),
         prism(rounded_rect(w - 0.008, 0.208, 0.009, 4, (0, 0.113)), 0.0006, (0, 0, 0.0055), 'plastik_hitam', plane='xy', bevel=0),
         box((w - 0.022, 0.186, 0.0004), (0, 0.117, 0.0062), 'layar', bevel=0)]
    for x, y, ww, hh, m in ((-0.055, 0.135, 0.17, 0.12, 'kertas'), (0.095, 0.155, 0.08, 0.075, 'daun_muda'), (0.095, 0.082, 0.08, 0.050, 'kain_biru'), (-0.055, 0.052, 0.17, 0.028, 'kain_terakota')):
        p.append(box((ww, hh, 0.0003), (x, y, 0.0066), m, bevel=0))
    for k in range(5):
        p.append(box((0.13 - 0.025 * (k % 3), 0.005, 0.0003), (-0.065, 0.180 - 0.020 * k, 0.0070), 'baja_hitam', bevel=0))
    p.append(cyl(0.0022, 0.0004, (0, 0.2155, 0.0062), 'kaca_buram', seg=8, bevel=0))
    ob = join(p)
    ob.rotation_euler, ob.location = (math.radians(90 - th), 0, 0), (0, hy, hz)
    hinge = cyl(0.0055, 0.21, (0, hy, hz - 0.002), 'plastik_hitam', seg=10, axis='x', bevel=0.001)
    moving('layar', [ob, hinge], (0, hy, hz - 0.001), axis=(1, 0, 0), range=(0, 103))


@asset('jam_weker', 'Jam Weker Dua Lonceng', 'jam', placement='surface', price=95000, styles=['klasik', 'kampung'], tags=['jam'],
       tri_budget=3500, effects=dict(comfort=1, beauty=2), colliders=False)
def jam_weker():
    R, r, zc = 'plastik_merah', 0.052, 0.076
    lathe([(0, -0.024), (r - 0.008, -0.024), (r, -0.016), (r, 0.014), (r + 0.003, 0.018), (r + 0.003, 0.024), (r - 0.004, 0.026), (r - 0.007, 0.020)], (0, 0, zc), R, seg=32, rot=(90, 0, 0))
    cyl(r - 0.005, 0.002, (0, -0.0195, zc), 'kertas', seg=32, axis='y', bevel=0)
    lathe([(r - 0.004, 0), (r * 0.6, 0.004), (0, 0.006)], (0, -0.0235, zc), 'kaca_bening', seg=24, rot=(90, 0, 0), smooth=70)
    for i in range(12):
        a = math.radians(30 * i)
        box((0.0024 if i % 3 else 0.004, 0.001, 0.007 if i % 3 else 0.010), (0.039 * math.sin(a), -0.021, zc + 0.039 * math.cos(a) - 0.004), 'plastik_hitam', bevel=0, rot=(0, 0, 0)) if i % 3 == 0 else \
            cyl(0.0018, 0.001, (0.040 * math.sin(a), -0.021, zc + 0.040 * math.cos(a)), 'plastik_hitam', seg=6, axis='y', bevel=0)
    for a, L, t in ((305, 0.024, 0.0032), (62, 0.034, 0.0022)):
        box((t, 0.001, L), (0, -0.0225, zc), 'plastik_hitam', bevel=0, rot=(0, a, 0))
    box((0.0012, 0.001, 0.026), (0, -0.0232, zc), 'plastik_merah', bevel=0, rot=(0, 190, 0))
    cyl(0.004, 0.003, (0, -0.0225, zc), 'kuningan', seg=10, axis='y', bevel=0)
    for s in (-1, 1):
        tube([(s * 0.026, 0, zc - 0.044), (s * 0.040, 0, 0.004)], 0.004, 'krom', seg=8)
        sphere(0.0055, (s * 0.040, 0, 0.0055), 'krom', seg=8)
        q = math.radians(s * 32)
        dx, dz = math.sin(q), math.cos(q)
        tube([(dx * r, 0, zc + dz * r), (dx * (r + 0.014), 0, zc + dz * (r + 0.014))], 0.0025, 'krom', seg=6)
        lathe([(0.021, 0), (0.0205, 0.006), (0.014, 0.015), (0.004, 0.018), (0.004, 0.021), (0, 0.022)], (dx * (r + 0.007), 0, zc + dz * (r + 0.007)), 'krom', seg=20, rot=(0, s * 32, 0), smooth=70)
    tube([(0, 0, zc + r), (0, 0, zc + r + 0.016)], 0.002, 'krom', seg=6)
    cyl(0.005, 0.014, (0, 0, zc + r + 0.018), 'krom', seg=10, axis='x', bevel=0.001)
    tube(smooth_path([(-0.028, 0, zc + 0.064), (-0.020, 0, zc + 0.088), (0, 0, zc + 0.096), (0.020, 0, zc + 0.088), (0.028, 0, zc + 0.064)], 3), 0.0025, 'krom', seg=6)
    for x, z in ((-0.018, 0.012), (0.018, 0.012), (0, -0.018)):
        cyl(0.007, 0.010, (x, 0.028, zc + z), 'krom', seg=10, axis='y', bevel=0.001)


@asset('bantal_guling_set', 'Set Bantal & Guling Batik', 'bantal', placement='surface', price=325000, styles=['tropis', 'kampung', 'klasik'], tags=['tidur', 'kain', 'batik'],
       tri_budget=4500, effects=dict(kenyamanan=5, comfort=3, beauty=3), colliders=False)
def bantal_guling_set():
    pillow(0.64, 0.42, 0.15, (0, 0.03, -0.0), 'kain_putih', rot=(0, 0, 2), seed=1, dent=0.02)
    pillow(0.62, 0.41, 0.15, (0.02, 0.035, 0.108), 'kain_batik', rot=(1, 0, -5), seed=4, dent=0.05)
    bolster(0.78, 0.085, (-0.01, -0.245, 0.0), 'kain_batik', rz=91, seed=3, band='kain_krem')
    pillow(0.36, 0.36, 0.13, (0.05, 0.02, 0.232), 'kain_terakota', rot=(3, 2, 18), seed=7, n=8)


@asset('selimut_lipat', 'Selimut Rajut Lipat', 'selimut', placement='surface', price=285000, styles=['scandinavian', 'kampung'], tags=['tidur', 'kain', 'rajut'],
       tri_budget=6000, effects=dict(kenyamanan=4, comfort=2, beauty=3), colliders=False)
def selimut_lipat():
    # lipatan berbentuk S: satu pita kain menerus diputar tiga kali
    w, d, t, n = 0.46, 0.34, 0.026, 4
    path, z = [], t / 2
    for k in range(n):
        s = 1 if k % 2 == 0 else -1
        e = d / 2 - t
        path += [(-s * e * (1 - 2 * q), z + 0.0035 * math.sin(q * 9 + k)) for q in (0, 0.25, 0.5, 0.75, 1)]
        if k < n - 1:
            r = (t + 0.006) / 2
            path += [(s * (e + r * math.sin(math.radians(a))), z + r - r * math.cos(math.radians(a))) for a in (45, 90, 135)]
            z += t + 0.006
    up, dn = [], []
    for i, (y, zz) in enumerate(path):
        a, b = Vector(path[max(0, i - 1)]), Vector(path[min(len(path) - 1, i + 1)])
        v = (b - a).normalized()
        nn = Vector((-v.y, v.x)) * (t / 2)
        up.append((y + nn.x, zz + nn.y)), dn.append((y - nn.x, zz - nn.y))
    loop = up + dn[::-1]
    m, seg, vs, fs = len(loop), 34, [], []
    for i in range(seg + 1):             # rusuk rajut sepanjang lebar
        u = i / seg
        ed = min(1, min(u, 1 - u) * 14)
        k = (0.55 + 0.45 * ed) * (1.0 if i % 2 else 0.80)
        for (ly, lz), (cy, cz) in zip(loop, path + path[::-1]):
            vs.append(((u - 0.5) * w, cy + (ly - cy) * k, cz + (lz - cz) * k))
    for i in range(seg):
        for j in range(m):
            q = (j + 1) % m
            fs.append((i * m + j, i * m + q, (i + 1) * m + q, (i + 1) * m + j))
    h = m // 2
    for i in (0, seg):
        for j in range(h - 1):
            fs.append((i * m + j, i * m + j + 1, i * m + m - 2 - j, i * m + m - 1 - j))
    ob = mesh(vs, fs, material='kain_krem', smooth=80)
    lo = min(v.co.z for v in ob.data.vertices)
    ob.location.z = -lo
    top = max(v.co.z for v in ob.data.vertices) - lo
    # pita kulit pengikat dan rumbai di tepi depan
    for x in (-0.11, 0.11):
        loop2 = rounded_rect(d + 0.010, top + 0.006, 0.014, 3)
        tube([(x, y, max(0.002, top / 2 + zz)) for y, zz in loop2], 0.0032, 'kulit_coklat', seg=6, closed=True)
        box((0.030, 0.007, 0.024), (x, -d / 2 - 0.007, top * 0.55), 'kuningan', bevel=0.002, seg=1)
    for i in range(16):
        x = -w / 2 + 0.03 + (w - 0.06) * i / 15
        tube([(x, -d / 2 + 0.030, top - 0.004), (x, -d / 2 - 0.004, top - 0.006), (x + 0.003, -d / 2 - 0.009, top - 0.045)], 0.004, 'kain_krem', seg=4, radii=[0.003, 0.004, 0.0055])
