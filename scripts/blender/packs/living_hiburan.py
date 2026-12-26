"""Pack living, gelombang 2: elektronik, musik, permainan, akuarium. Tanpa merek nyata."""
from living_alat import *


@asset('tv_dinding_65', 'TV Dinding 65 Inci dan Soundbar', 'tv', placement='wall', price=11500000, styles=['minimalis', 'industrial'],
       tags=['tv', 'elektronik', 'hiburan', 'dinding', 'pasang:0.85'], utilities=dict(watts=150), effects=dict(hiburan=30, beauty=4), clearance=dict(front=1.5), tri_budget=6000)
def tv_dinding_65():
    w, h, z0, p = 1.45, 0.83, 0.14, 'plastik_hitam'
    yb, b = -0.034, 0.006                       # belakang panel, tebal bezel
    yf = yb - 0.026
    box((w, 0.024, h), (0, yb - 0.012, z0), p, bevel=0.003)
    box((w - 2 * b, 0.003, h - 2 * b - 0.006), (0, yf + 0.0012, z0 + b + 0.006), 'layar', bevel=0)
    for s in S:                                 # rangka aluminium tipis
        box((0.003, 0.028, h + 0.006), (s * (w / 2 + 0.0015), yb - 0.013, z0 - 0.003), 'aluminium', bevel=0.001, seg=1)
        box((w, 0.028, 0.003), (0, yb - 0.013, z0 + (h if s > 0 else -0.003)), 'aluminium', bevel=0.001, seg=1)
    box((0.06, 0.012, 0.008), (0, yf + 0.004, z0 - 0.009), p, bevel=0.002)
    cyl(0.0018, 0.002, (0.018, yf - 0.002, z0 - 0.005), 'lampu_putih', axis='y', seg=8, bevel=0)
    # braket dinding
    box((0.5, 0.004, 0.3), (0, -0.002, z0 + 0.27), 'baja_hitam', bevel=0.001, seg=1)
    for s in S:
        box((0.03, 0.03, 0.42), (s * 0.16, -0.019, z0 + 0.21), 'baja_hitam', bevel=0.002, seg=1)
        box((0.52, 0.012, 0.02), (0, -0.01, z0 + 0.42 + s * 0.11), 'baja_hitam', bevel=0.001, seg=1)
    # soundbar dengan kisi kain, dua corong ujung, dan braketnya
    sw, sy = 1.0, -0.052
    box((sw, 0.08, 0.062), (0, sy, 0), p, bevel=0.012, seg=3)
    box((sw - 0.12, 0.004, 0.046), (0, sy - 0.0405, 0.008), 'cat_arang', bevel=0.001, seg=1)
    for i in range(46):
        box((0.0035, 0.003, 0.042), (-0.4275 + i * 0.019, sy - 0.0435, 0.01), 'karet_hitam', bevel=0, seg=1)
    for s in S:
        hadap_depan([lathe([(0.006, 0.0), (0.02, 0.006), (0.023, 0.006), (0.024, 0.0), (0, 0.0)], ZERO, 'aluminium', seg=20), sphere(0.008, (0, 0, 0.002), 'karet_hitam', scale=(1, 1, 0.6), seg=10)],
                    (s * (sw / 2 - 0.032), sy - 0.039, 0.031))
        box((0.04, 0.016, 0.03), (s * 0.3, -0.007, 0.016), 'baja_hitam', bevel=0.002, seg=1)
    for i in range(4):
        cyl(0.0045, 0.002, (-0.03 + i * 0.02, sy, 0.0615), 'aluminium', seg=10, bevel=0.0005)
    # kabel rapi dalam jalur dinding
    box((0.03, 0.012, 0.1), (0.05, -0.006, 0.055), 'plastik_putih', bevel=0.003, seg=1)
    collider((w, 0.07, h + z0), (0, -0.035, 0))
    interact('tonton', ['watch_tv'], (0, -2.3, 0), 180, 'stand')


@asset('speaker_menara', 'Speaker Menara Walnut', 'elektronik', price=2400000, styles=['minimalis', 'industrial'], tags=['speaker', 'musik', 'elektronik'],
       utilities=dict(watts=60), effects=dict(hiburan=9, beauty=4), clearance=dict(front=0.4), tri_budget=6000)
def speaker_menara():
    w, d, h, z0 = 0.21, 0.29, 0.93, 0.035
    # badan dengan sisi depan membulat
    q = [(-w / 2, d / 2), (-w / 2, -d / 2 + 0.03)] + [(-w / 2 + 0.03 - 0.03 * math.cos(math.radians(a)), -d / 2 + 0.03 - 0.03 * math.sin(math.radians(a))) for a in (30, 60, 90)]
    q += [(-x, y) for x, y in q[::-1]]
    prism(q, h, (0, 0, z0), 'kayu_walnut', plane='xy', bevel=0.004, grain=2)
    f = -d / 2
    box((w - 0.055, 0.006, h - 0.04), (0, f - 0.002, z0 + 0.02), 'plastik_hitam', bevel=0.002, seg=1)

    def corong(z, r, m):                        # konus, surround karet, cincin, tutup debu, baut
        o = [putar_tutup([(r, 0), (r + 0.011, 0), (r + 0.011, 0.005), (r + 0.002, 0.007), (r, 0.004)], ZERO, 'aluminium', seg=28),
             lathe([(0, 0.0005), (r * 0.3, 0.0008), (r * 0.82, 0.003), (r * 0.88, 0.0065), (r * 0.95, 0.0065), (r + 0.001, 0.003), (r + 0.001, 0.0), (0, -0.0005)], ZERO, 'karet_hitam', seg=28),
             lathe([(0, 0.0125), (r * 0.18, 0.0105), (r * 0.3, 0.005), (r * 0.33, 0.0015), (0, 0.001)][::-1], ZERO, m, seg=20)]
        for i in range(6):
            a = math.radians(60 * i + 30)
            o.append(cyl(0.0024, 0.002, ((r + 0.0065) * math.cos(a), (r + 0.0065) * math.sin(a), 0.005), 'baja_hitam', seg=6, bevel=0))
        hadap_depan(o, (0, f - 0.005, z))
    corong(z0 + 0.83, 0.026, 'kuningan')
    corong(z0 + 0.7, 0.062, 'kuningan')
    corong(z0 + 0.53, 0.066, 'aluminium')
    corong(z0 + 0.36, 0.066, 'aluminium')
    hadap_depan([putar_tutup([(0.028, -0.02), (0.031, 0.0), (0.04, 0.006), (0.043, 0.002), (0.043, -0.02)], ZERO, 'plastik_hitam', seg=24),
                 lathe([(0, -0.001), (0.03, -0.001), (0.03, 0.0005), (0, 0.0005)], ZERO, 'karet_hitam', seg=20)], (0, f - 0.005, z0 + 0.19))
    box((0.05, 0.002, 0.008), (0, f - 0.0055, z0 + 0.075), 'kuningan', bevel=0.0005, seg=1)
    # alas dengan paku penyangga; terminal di belakang
    box((w + 0.07, d + 0.05, 0.014), (0, 0, z0 - 0.013), 'baja_hitam', bevel=0.004)
    for sx in S:
        for sy in S:
            lathe([(0, 0), (0.003, 0), (0.011, 0.018), (0.011, 0.023), (0, 0.023)], (sx * (w / 2 + 0.018), sy * (d / 2 + 0.008), 0), 'stainless', seg=12)
            lathe([(0, 0), (0.009, 0), (0.009, 0.007), (0, 0.008)], (sx * (w / 2 + 0.018), sy * (d / 2 + 0.008), 0.036), 'stainless', seg=12)
    box((0.09, 0.005, 0.07), (0, d / 2 + 0.001, z0 + 0.12), 'plastik_hitam', bevel=0.002, seg=1)
    for s in S:
        cyl(0.008, 0.02, (s * 0.02, d / 2 + 0.01, z0 + 0.155), 'plastik_merah' if s < 0 else 'kuningan', axis='y', seg=10, bevel=0.001)
    interact('dengar', ['relax'], (0, -1.0, 0), 180, 'stand')


@asset('konsol_game', 'Konsol Game dan Dua Pengendali', 'elektronik', placement='surface', price=3900000, styles=['minimalis'],
       tags=['konsol', 'game', 'hiburan', 'elektronik'], utilities=dict(watts=95), effects=dict(hiburan=24), tri_budget=4000)
def konsol_game():
    # badan ramping bergelombang: dua cangkang putih mengapit inti hitam menyala
    def badan(w, d, r):
        return rounded_rect(w, d, r, 4)
    loft([(badan(0.27, 0.2, 0.03), 0.004), (badan(0.29, 0.22, 0.035), 0.012), (badan(0.292, 0.222, 0.035), 0.02), (badan(0.28, 0.21, 0.033), 0.026)], (0, 0.03, 0), 'plastik_putih', smooth=45)
    box((0.268, 0.2, 0.012), (0, 0.03, 0.023), 'plastik_hitam', bevel=0.003)
    box((0.23, 0.002, 0.003), (0, -0.0705, 0.0275), 'lampu_putih', bevel=0)
    loft([(badan(0.28, 0.21, 0.033), 0.032), (badan(0.292, 0.222, 0.035), 0.038), (badan(0.288, 0.218, 0.035), 0.05), (badan(0.262, 0.192, 0.03), 0.057)], (0, 0.03, 0), 'plastik_putih', smooth=45)
    box((0.13, 0.003, 0.004), (0.035, -0.0815, 0.042), 'karet_hitam', bevel=0, seg=1)      # celah cakram
    cyl(0.006, 0.003, (-0.105, -0.0815, 0.044), 'aluminium', axis='y', seg=14, bevel=0.0005)
    for i in range(14):
        box((0.004, 0.11, 0.0015), (-0.0975 + i * 0.015, 0.045, 0.0565), 'plastik_hitam', bevel=0, seg=1)
    for s in S:
        for y in (-0.05, 0.11):
            cyl(0.01, 0.005, (s * 0.1, y, 0), 'karet_hitam', seg=10, bevel=0)

    def stik(x, y, rz, m):                      # pengendali: denah bersayap, stik analog, tombol
        ctrl = [(0, 0.028), (0.035, 0.031), (0.062, 0.024), (0.076, -0.005), (0.08, -0.042), (0.066, -0.054), (0.05, -0.036), (0.03, -0.016), (0, -0.014)]
        half = [(p.x, p.y) for p in halus([(a, b, 0) for a, b in ctrl], 2)]
        out = half + [(-a, b) for a, b in half[-2:0:-1]]

        def sk(k):
            return [(a * k, b * k) for a, b in out]
        o = [loft([(sk(0.8), 0), (sk(0.95), 0.006), (sk(1.0), 0.016), (sk(0.95), 0.026), (sk(0.78), 0.0315)], ZERO, m, smooth=60)]
        for sx, yy in ((-0.022, -0.002), (0.022, -0.002)):
            o.append(lathe([(0, 0), (0.006, 0), (0.005, 0.006), (0.009, 0.0085), (0.0088, 0.0108), (0, 0.0098)], (sx, yy, 0.0305), 'karet_hitam', seg=9))
        for a, c in ((0, 'plastik_merah'), (90, 'plastik_hijau'), (180, 'plastik_biru'), (270, 'bunga_kuning')):
            o.append(cyl(0.0036, 0.0035, (0.047 + 0.0078 * math.cos(math.radians(a)), 0.013 + 0.0078 * math.sin(math.radians(a)), 0.0295), c, seg=8, bevel=0))
        for a in ((0.02, 0.0062), (0.0062, 0.02)):
            o.append(box((a[0], a[1], 0.004), (-0.047, 0.013, 0.0295), 'plastik_hitam', bevel=0.001, seg=1))
        for s in S:
            o.append(box((0.03, 0.012, 0.009), (s * 0.046, 0.0285, 0.0135), 'plastik_hitam', bevel=0.003, seg=1))
        kelompok(o, (x, y, 0), (0, 0, rz))
    stik(-0.09, -0.15, 14, 'plastik_hitam')
    stik(0.1, -0.155, -9, 'plastik_putih')
    geser_semua((0, 0.039, 0))
    collider((0.3, 0.34, 0.06), (0, 0, 0))
    interact('main', ['play'], (0, -1.3, 0), 180, 'stand')


@asset('gitar_akustik', 'Gitar Akustik dan Penyangga', 'musik', price=1250000, styles=['scandinavian', 'klasik', 'kampung'], tags=['gitar', 'musik', 'hiburan'],
       effects=dict(hiburan=16, beauty=5), clearance=dict(front=0.5))
def gitar_akustik():
    # denah badan (x, z) angka delapan; dibuat tegak menghadap -Y lalu disandarkan pada penyangga
    ctrl = [(0, 0), (0.1, 0.006), (0.172, 0.055), (0.19, 0.13), (0.165, 0.205), (0.126, 0.262), (0.122, 0.31), (0.139, 0.365), (0.128, 0.425), (0.085, 0.462), (0.03, 0.47)]
    r = [(p.x, p.y) for p in halus([(a, b, 0) for a, b in ctrl], 3)]
    out = r + [(-a, b) for a, b in r[::-1][:-1]]
    T, zh = 0.095, 0.318
    g = [prism(out, T - 0.004, ZERO, 'kayu_mahoni', bevel=0, grain=2, smooth=50)]
    muka = cut(prism(out, 0.005, (0, -T / 2, 0), 'kayu_pinus', bevel=0.0015, grain=2), cyl(0.048, 0.05, (0, -T / 2, zh), 'kayu_pinus', axis='y', seg=32, bevel=0))
    g.append(muka)
    g.append(hadap_depan([lathe([(0, 0), (0.05, 0), (0.05, 0.0006), (0, 0.0006)], ZERO, 'karet_hitam', seg=28)], (0, -T / 2 + 0.0022, zh)))
    y0 = -T / 2 - 0.0025
    g.append(hadap_depan([putar_tutup([(a, 0), (a + 0.004, 0), (a + 0.004, 0.0008), (a, 0.0008)], ZERO, m, seg=32) for a, m in ((0.049, 'kayu_walnut'), (0.056, 'kayu_oak'), (0.063, 'kayu_walnut'))], (0, y0, zh)))
    for yy in (-T / 2 - 0.0022, T / 2 - 0.0045):
        g.append(tube([(a, yy, b) for a, b in out], 0.0028, 'kain_krem', seg=3, closed=True))
    # pelindung, jembatan, leher, papan nada, kepala, setem, senar
    g.append(prism([(0.052, 0.335), (0.09, 0.31), (0.098, 0.25), (0.06, 0.232), (0.045, 0.262), (0.058, 0.3)], 0.0012, (0, y0 - 0.0004, 0), 'kayu_walnut', bevel=0))
    g.append(prism([(-0.08, 0), (0.08, 0), (0.07, 0.022), (0.03, 0.028), (-0.03, 0.028), (-0.07, 0.022)], 0.009, (0, y0 - 0.0045, 0.128), 'kayu_walnut', bevel=0.002, grain=0))
    g.append(box((0.074, 0.003, 0.0035), (0, y0 - 0.0095, 0.143), 'kain_putih', bevel=0, seg=1))
    zn = 0.83
    g.append(loft([([(a * 0.029, 0.002 - 0.021 * b) for a, b in ((-1, 0), (1, 0), (0.86, -0.55), (0.45, -0.95), (-0.45, -0.95), (-0.86, -0.55))], 0.45),
                   ([(a * 0.0225, 0.001 - 0.019 * b) for a, b in ((-1, 0), (1, 0), (0.86, -0.55), (0.45, -0.95), (-0.45, -0.95), (-0.86, -0.55))], zn)], (0, y0 - 0.0035, 0), 'kayu_mahoni', smooth=60))
    g.append(prism([(-0.029, 0.372), (0.029, 0.372), (0.0225, zn), (-0.0225, zn)], 0.0055, (0, y0 - 0.003, 0), 'kayu_walnut', bevel=0.001, grain=2))
    yp, L = y0 - 0.006, zn - 0.143
    for i in range(1, 19):
        z = zn - L * (1 - 2 ** (-i / 12))
        g.append(box((0.046 + 0.011 * (zn - z) / (zn - 0.372), 0.0016, 0.0016), (0, yp - 0.0002, z), 'krom', bevel=0, seg=1))
        if i in (3, 5, 7, 9):
            g.append(cyl(0.003, 0.0008, (0, yp + 0.0002, z + 0.013), 'kain_putih', axis='y', seg=8, bevel=0))
    g.append(box((0.046, 0.006, 0.005), (0, yp + 0.001, zn), 'kain_putih', bevel=0.001, seg=1))
    kep = [prism([(-0.0235, 0), (0.0235, 0), (0.036, 0.035), (0.034, 0.155), (0.014, 0.172), (0, 0.166), (-0.014, 0.172), (-0.034, 0.155), (-0.036, 0.035)], 0.015, ZERO, 'kayu_mahoni', bevel=0.002, grain=2)]
    for s in S:
        for i in range(3):
            z = 0.05 + i * 0.043
            kep += [cyl(0.0032, 0.014, (s * 0.019, -0.012, z), 'krom', axis='y', seg=8, bevel=0), cyl(0.0024, 0.022, (s * 0.043, 0.002, z), 'krom', axis='x', seg=6, bevel=0),
                    sphere(0.0085, (s * 0.057, 0.002, z), 'kain_putih', scale=(0.75, 0.5, 1.1), seg=8)]
    g.append(kelompok(kep, (0, y0 + 0.006, zn + 0.004), (-12, 0, 0)))
    for i in range(6):
        t = i - 2.5
        g.append(tube([(t * 0.0108, y0 - 0.0112, 0.145), (t * 0.0072, yp - 0.0022, zn), (math.copysign(0.017, t), yp + 0.002, zn + 0.055)], 0.0007, 'krom' if i > 2 else 'kuningan', seg=3))
    kelompok(g, (0, 0.015, 0.075), (-11, 0, 0))
    # penyangga A dari besi: lengan bawah berbusa, tiang belakang, penjepit leher
    b = 'baja_hitam'
    for s in S:
        batang([(s * 0.03, 0.2, 0.42), (s * 0.12, 0.13, 0.18), (s * 0.17, 0.09, 0.012)], 0.0075, b, seg=8, n=3)
        batang([(s * 0.128, 0.122, 0.16), (s * 0.12, 0.06, 0.085), (s * 0.11, -0.06, 0.06), (s * 0.11, -0.085, 0.072), (s * 0.11, -0.088, 0.1)], 0.0065, b, seg=8, n=3)
        tongkat((s * 0.113, 0.02, 0.0745), (s * 0.11, -0.062, 0.0625), 0.0105, None, 'karet_hitam', 8)
        cyl(0.011, 0.012, (s * 0.17, 0.088, 0), 'karet_hitam', seg=10)
    batang([(0, 0.2, 0.42), (0, 0.27, 0.2), (0, 0.32, 0.012)], 0.0075, b, seg=8, n=3)
    cyl(0.011, 0.012, (0, 0.32, 0), 'karet_hitam', seg=10)
    tongkat((-0.128, 0.122, 0.16), (0.128, 0.122, 0.16), 0.0055, None, b, 6)
    tongkat((0, 0.2, 0.4), (0, 0.225, 0.72), 0.0065, None, b, 8)
    lathe([(0, 0), (0.022, 0), (0.022, 0.03), (0, 0.03)], (0, 0.2, 0.405), b, seg=12)
    batang([(-0.034, 0.1, 0.735), (-0.036, 0.16, 0.725), (-0.02, 0.215, 0.72), (0.02, 0.215, 0.72), (0.036, 0.16, 0.725), (0.034, 0.1, 0.735)], 0.0062, 'karet_hitam', seg=7, n=3)
    geser_semua((0, -0.118, 0))
    collider((0.4, 0.42, 1.0), (0, -0.018, 0))
    interact('main', ['play'], (0, -0.65, 0), 180, 'stand')


@asset('angklung_gantung', 'Angklung Satu Oktaf', 'musik', price=950000, styles=['tropis', 'kampung', 'klasik'], tags=['angklung', 'musik', 'bambu', 'hiburan'],
       effects=dict(hiburan=17, beauty=9), clearance=dict(front=0.5))
def angklung_gantung():
    b, w = 'bambu', 1.5
    # rangka: dua kaki A bambu, palang atas dan bawah, ikatan rotan
    for s in S:
        x = s * w / 2
        for a in S:
            batang([(x, a * 0.23, 0), (x, a * 0.02, 1.2), (x, -a * 0.012, 1.3)], 0.017, b, seg=8, n=2)
        tongkat((x, -0.17, 0.32), (x, 0.17, 0.32), 0.012, None, b, 8)
        lilit((x, 0, 1.235), (1, 0, 0), 0.03, 0.05, 6, 0.0045, ppt=8)
        lilit((x, 0, 1.2), (0, 0, 1), 0.036, 0.05, 5, 0.0045, ppt=8)
    for z, q, r in ((1.235, 0.09, 0.0195), (0.32, 0.03, 0.014)):
        tongkat((-w / 2 - q, 0, z), (w / 2 + q, 0, z), r, None, b, 10)
        for i in range(5):                      # buku-buku bambu
            lathe([(r * 0.98, -0.006), (r * 1.12, -0.002), (r * 1.12, 0.002), (r * 0.98, 0.006)], (-w / 2 + (i + 0.5) * w / 5, 0, z), b, seg=10, rot=(0, 90, 0))
    x = -w / 2 + 0.05
    for i in range(8):
        k = 1 - i * 0.075                       # makin kecil makin tinggi nadanya
        lb, H, zt = 0.205 * k, 0.72 * k, 1.17
        cx = x + lb / 2
        x += lb + 0.024
        z0 = zt - H
        for q, hh in ((-0.5, H * 0.98), (0.02, H * 0.98), (0.5, H * 0.72)):     # tiang rangka angklung
            tongkat((cx + q * lb, 0, z0), (cx + q * lb, 0, z0 + hh), 0.0048, None, b, 6)
        zd = z0 + 0.03
        tongkat((cx - lb * 0.62, 0, zd), (cx + lb * 0.62, 0, zd), 0.0145 * k + 0.002, None, b, 10)          # tabung dasar
        tongkat((cx - lb * 0.56, 0, z0 + H * 0.9), (cx + lb * 0.1, 0, z0 + H * 0.9), 0.0045, None, b, 6)
        tongkat((cx - lb * 0.56, 0, z0 + H * 0.64), (cx + lb * 0.56, 0, z0 + H * 0.64), 0.0045, None, b, 6)
        for q, tb, r in ((-0.24, H * 0.76, 0.021 * k), (0.27, H * 0.5, 0.0165 * k)):      # tabung suara terpotong miring (lidah)
            n, V, F = 10, [], []
            for zz, kk in ((0, 1), (tb * 0.42, 1), (tb, 1), (tb, 0.8), (tb * 0.42, 0.8)):
                for j in range(n):
                    a = 2 * math.pi * j / n
                    z = zz if zz < tb else tb * (0.5 + 0.5 * min(1, max(0, (math.cos(a) + 0.25) / 0.6)))
                    V.append((r * kk * math.cos(a), r * kk * math.sin(a), z))
            for c in range(4):
                F += [(c * n + j, c * n + (j + 1) % n, (c + 1) * n + (j + 1) % n, (c + 1) * n + j) for j in range(n)]
            F += [tuple(range(n))[::-1], tuple(4 * n + j for j in range(n))]
            mesh(V, F, (cx + q * lb, 0, zd + 0.012 * k), b, smooth=50)
            lathe([(r * 0.99, -0.004), (r * 1.09, 0), (r * 0.99, 0.004)], (cx + q * lb, 0, zd + 0.012 * k + tb * 0.38), b, seg=10)
        # tali gantung dan rumbai warna
        for q in (-0.5, 0.02):
            tongkat((cx + q * lb, 0, z0 + H * 0.96), (cx + q * lb, 0, 1.222), 0.0024, None, 'kain_terakota', 4)
        lathe([(0, 0), (0.009, 0.002), (0.0065, 0.03), (0.008, 0.036), (0.003, 0.045), (0, 0.045)], (cx + lb * 0.62, 0, zd - 0.055), ('kain_terakota', 'bunga_kuning', 'kain_hijau')[i % 3], seg=8)
    collider((w + 0.1, 0.46, 1.27))
    interact('main', ['play'], (0, -0.62, 0), 180, 'stand')


@asset('congklak_kayu', 'Congklak Kayu Ukir', 'permainan', placement='surface', price=185000, styles=['tropis', 'kampung', 'klasik'],
       tags=['congklak', 'permainan', 'kayu', 'hiburan'], effects=dict(hiburan=14, beauty=5), tri_budget=6500)
def congklak_kayu():
    L, W, H = 0.74, 0.18, 0.062
    n = 36                                      # denah perahu
    den = []
    for i in range(n):
        a = 2 * math.pi * i / n
        p = super_elips(L / 2, W / 2, math.degrees(a), 0.62)
        den.append((p.x, p.y))

    def sk(k, kx=None):
        return [(x * (kx or k), y * k) for x, y in den]
    badan = loft([(sk(0.62, 0.86), 0.012), (sk(0.8, 0.93), 0.02), (sk(0.97, 0.985), 0.045), (sk(1.0), 0.052), (sk(1.0), H - 0.003), (sk(0.98, 0.993), H)], ZERO, 'kayu_mahoni', smooth=35)
    lub = [sphere(0.03, (x, y, H + 0.006), 'kayu_mahoni', scale=(1, 1, 0.95), seg=14) for x in [(-3 + i) * 0.0715 for i in range(7)] for y in (-0.038, 0.038)]
    lub += [sphere(0.052, (s * 0.3, 0, H + 0.01), 'kayu_mahoni', scale=(0.72, 1.12, 0.78), seg=16) for s in S]
    cut(badan, join(lub, 'lubang'))
    for s in S:                                 # kepala naga sederhana (gulungan) di kedua ujung dan kaki
        batang([(s * 0.355, 0, 0.045), (s * 0.4, 0, 0.055), (s * 0.425, 0, 0.09), (s * 0.41, 0, 0.12), (s * 0.385, 0, 0.115), (s * 0.385, 0, 0.098)], 0.011, 'kayu_mahoni', seg=8, n=3)
        for x in (-0.22, 0.22):
            box((0.05, 0.03, 0.016), (x, s * 0.035, 0), 'kayu_mahoni', bevel=0.004, seg=1)
    for k, kx, z in ((1.0, 1.0, 0.0535), (0.965, 0.983, 0.0445), (0.86, 0.945, 0.0285)):     # tali ukir mengikuti lambung
        tube([(x, y, z) for x, y in sk(k, kx)], 0.0024, 'kayu_mahoni', seg=4, closed=True)
    # biji: kerang di lubang
    rnd = random.Random(12)
    for i in range(7):
        for y in (-0.038, 0.038):
            for k in range(rnd.choice((2, 2, 3))):
                a = rnd.uniform(0, 6.28)
                r = 0.0105 if k else 0
                sphere(0.0062, ((-3 + i) * 0.0715 + r * math.cos(a), y + r * math.sin(a), H - 0.0165 + (0.003 if k else 0)), 'kain_putih', scale=(1, 0.72, 0.62), seg=6, rot=(0, 0, rnd.uniform(0, 180)))
    for s in S:
        for k in range(6):
            a = 2 * math.pi * k / 6
            sphere(0.0062, (s * 0.3 + 0.013 * math.cos(a), 0.022 * math.sin(a), H - 0.026), 'kain_putih', scale=(1, 0.72, 0.62), seg=6, rot=(0, 0, 57 * k))
    collider((0.8, 0.18, 0.1))
    interact('main', ['play'], (0, -0.72, 0), 180, 'squat')


@asset('akuarium', 'Akuarium dan Lemari Penyangga', 'akuarium', price=2850000, styles=['minimalis', 'tropis'], tags=['akuarium', 'ikan', 'hiburan'],
       utilities=dict(watts=35), effects=dict(hiburan=8, comfort=2, beauty=13), clearance=dict(front=0.45))
def akuarium():
    w, d, hk = 1.0, 0.42, 0.7
    k = 'kayu_walnut'
    box((w - 0.06, d - 0.05, 0.05), (0, 0.01, 0), 'plastik_hitam', bevel=0.002, seg=1)
    for s in S:
        box((0.02, d, hk - 0.07), (s * (w / 2 - 0.01), 0, 0.05), k, bevel=0.002, seg=1)
    box((w, d, 0.02), (0, 0, hk - 0.02), k, bevel=0.003, grain=0)
    box((w - 0.04, d - 0.004, 0.02), (0, 0, 0.05), k, bevel=0.001, seg=1, grain=0)
    box((w - 0.04, 0.008, hk - 0.09), (0, d / 2 - 0.006, 0.07), k, bevel=0, grain=0)
    dw, dh = (w - 0.04) / 2 - 0.004, hk - 0.097
    for s, nm in ((-1, 'pintu_kiri'), (1, 'pintu_kanan')):
        cx = s * (dw / 2 + 0.002)
        p = [box((dw, 0.018, dh), (cx, -d / 2 + 0.009, 0.0735), k, bevel=0.002, seg=1, grain=2),
             box((0.01, 0.014, 0.16), (cx - s * (dw / 2 - 0.03), -d / 2 - 0.009, 0.36), 'kuningan', bevel=0.003, seg=1)]
        moving(nm, p, (cx + s * dw / 2, -d / 2, 0.0735), axis=(0, 0, 1), range=(0, s * 100))
    # bak kaca
    z0, H, g = hk + 0.008, 0.46, 0.008
    W, D = w - 0.02, d - 0.03
    box((W, D, 0.008), (0, 0, hk), 'karet_hitam', bevel=0, seg=1)
    box((W, D, g), (0, 0, z0), 'kaca_bening', bevel=0, seg=1)
    for s in S:
        box((W, g, H), (0, s * (D - g) / 2, z0), 'kaca_bening', bevel=0, seg=1)
        box((g, D - 2 * g, H), (s * (W - g) / 2, 0, z0), 'kaca_bening', bevel=0, seg=1)
        for a in S:                             # lem silikon sudut
            box((0.006, 0.006, H), (s * (W / 2 - g - 0.002), a * (D / 2 - g - 0.002), z0), 'karet_hitam', bevel=0, seg=1)
    iw, idp = W - 2 * g - 0.002, D - 2 * g - 0.002
    # pasir bergelombang
    nx, ny, V = 18, 7, []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = -iw / 2 + iw * i / nx, -idp / 2 + idp * j / ny
            V.append((x, y, z0 + 0.04 + 0.03 * j / ny + 0.016 * noise.noise(Vector((x * 5, y * 5, 2)))))
    q = len(V)
    V += [(x, y, z0 + g) for x, y, _ in V]
    F = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    F += [(i, i + 1, q + i + 1, q + i) for i in range(nx)]
    seprai_atas(mesh(V[:q], F[:nx * ny], ZERO, 'pasir', smooth=80))
    mesh([V[i] for i in range(nx + 1)] + [V[q + i] for i in range(nx + 1)], [(i, i + 1, nx + 2 + i, nx + 1 + i) for i in range(nx)], ZERO, 'pasir')
    for s, i0 in ((-1, 0), (1, nx)):
        c = [j * (nx + 1) + i0 for j in range(ny + 1)]
        mesh([V[a] for a in c] + [V[q + a] for a in c], [(i, i + 1, ny + 2 + i, ny + 1 + i) for i in range(ny)], ZERO, 'pasir')
    # batu, kayu apung, tanaman air
    for i, (x, y, a) in enumerate(((-0.3, 0.05, 0.13), (-0.2, 0.09, 0.09), (-0.37, -0.05, 0.07), (0.27, 0.06, 0.1), (0.35, -0.03, 0.06), (0.02, -0.08, 0.045))):
        rock((a * 1.25, a, a * 1.15), (x, y, z0 + 0.04), 'batu_kali', seed=i + 2, detail=2)
    batang([(-0.12, 0.05, z0 + 0.05), (-0.02, 0.07, z0 + 0.15), (0.1, 0.04, z0 + 0.19), (0.2, 0.07, z0 + 0.28)], 0.016, 'kulit_pohon', seg=6, n=3)
    batang([(-0.0, 0.065, z0 + 0.15), (0.03, 0.0, z0 + 0.24), (0.0, -0.03, z0 + 0.3)], 0.009, 'kulit_pohon', seg=5, n=3)
    rnd = random.Random(7)
    for cx, cy, n, l, m in ((-0.42, 0.1, 9, 0.3, 'daun_hijau'), (0.4, 0.1, 10, 0.32, 'daun_muda'), (0.14, 0.11, 7, 0.24, 'daun_tua'), (-0.08, -0.05, 6, 0.09, 'daun_muda'), (0.3, -0.08, 6, 0.08, 'daun_hijau'), (-0.24, -0.04, 6, 0.1, 'daun_tua')):
        for i in range(n):
            q2 = l * rnd.uniform(0.75, 1.1)
            leaf(q2, 0.02 if l > 0.2 else 0.024, (cx + rnd.uniform(-0.025, 0.025), cy + rnd.uniform(-0.02, 0.02), z0 + 0.05), m, rot=(rnd.uniform(72, 86) if l > 0.2 else rnd.uniform(35, 65), 0, rnd.uniform(0, 360)), bend=0.15, fold=0.2, seg=4)

    def ikan(x, y, z, l, rz, m1, m2):           # badan pipih, ekor bercabang, sirip, mata
        n, Vv = 8, []
        pr = [(-0.5, 0.05), (-0.36, 0.12), (-0.12, 0.23), (0.1, 0.25), (0.3, 0.19), (0.44, 0.1), (0.5, 0.02)]
        for px, r in pr:
            Vv += [(px * l, r * l * 0.42 * math.cos(2 * math.pi * i / n), r * l * math.sin(2 * math.pi * i / n)) for i in range(n)]
        Ff = [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i) for a in range(len(pr) - 1) for i in range(n)] + [tuple(range(n))[::-1], tuple((len(pr) - 1) * n + i for i in range(n))]
        o = [mesh(Vv, Ff, ZERO, m1, smooth=80)]
        for pts in ([(-0.46, 0), (-0.78, 0.24), (-0.68, 0), (-0.78, -0.24)], [(-0.2, 0.2), (0.12, 0.24), (-0.05, 0.4), (-0.24, 0.36)], [(-0.18, -0.2), (0.08, -0.23), (-0.08, -0.37), (-0.24, -0.32)]):
            o.append(prism([(a * l, b * l) for a, b in pts], 0.0016, ZERO, m2, bevel=0))
        for s in S:
            o.append(sphere(0.035 * l, (0.36 * l, s * 0.062 * l, 0.04 * l), 'karet_hitam', seg=6))
        kelompok(o, (x, y, z), (0, rnd.uniform(-8, 8), rz))
    for x, y, z, l, rz, a, b in ((-0.25, -0.05, 0.3, 0.085, 10, 'bunga_kuning', 'bunga_putih'), (0.1, -0.07, 0.24, 0.08, 185, 'plastik_merah', 'bunga_putih'), (0.3, -0.02, 0.33, 0.07, 170, 'kain_terakota', 'bunga_kuning'),
                                 (-0.05, 0.0, 0.36, 0.06, 20, 'plastik_biru', 'bunga_kuning'), (-0.12, -0.02, 0.385, 0.06, 8, 'plastik_biru', 'bunga_kuning'), (-0.36, 0.0, 0.2, 0.06, -15, 'plastik_merah', 'bunga_putih'), (0.24, -0.09, 0.14, 0.065, 200, 'bunga_kuning', 'kain_terakota')):
        ikan(x, y, z0 + z, l, rz, a, b)
    # permukaan air dan tudung lampu
    box((iw, idp, 0.003), (0, 0, z0 + H - 0.045), 'air', bevel=0, seg=1)
    zt = z0 + H
    box((w - 0.01, 0.2, 0.045), (0, 0.085, zt), 'plastik_hitam', bevel=0.008)
    box((w - 0.03, 0.2, 0.008), (0, -0.102, zt), 'plastik_hitam', bevel=0.002, seg=1)
    box((w - 0.1, 0.05, 0.006), (0, 0.04, zt - 0.007), 'lampu_putih', bevel=0, seg=1)
    box((0.07, 0.016, 0.012), (0, -0.19, zt + 0.007), 'plastik_hitam', bevel=0.003, seg=1)
    for i in range(3):
        cyl(0.006, 0.003, (0.38 + i * 0.02, 0.085, zt + 0.0445), 'plastik_merah' if i == 0 else 'aluminium', seg=10, bevel=0.0006)
    box((0.05, 0.04, 0.16), (0.44, 0.14, z0 + 0.24), 'plastik_hitam', bevel=0.004, seg=1)     # saringan
    collider((w, d, zt + 0.045))
    interact('lihat', ['relax'], (0, -d / 2 - 0.42, 0), 180, 'stand')
    snap('belakang', 'wall-back', (0, d / 2, 0))
