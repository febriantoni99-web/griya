"""Pack living, gelombang 2: hiasan dinding, gorden, karpet, vas. Semua gambar orisinal."""
from living_alat import *


@asset('jam_bandul', 'Jam Dinding Bandul', 'jam', placement='wall', price=780000, styles=['klasik', 'kampung'], tags=['jam', 'dinding', 'jati', 'pasang:1.25'],
       effects=dict(beauty=8), colliders=False, tri_budget=6000)
def jam_bandul():
    j, w, d, z0, h = 'kayu_jati', 0.3, 0.13, 0.1, 0.58
    yf = -d
    box((w - 0.02, 0.012, h), (0, -0.007, z0), j, bevel=0.002, grain=2)
    for s in S:
        box((0.014, d - 0.03, h), (s * (w / 2 - 0.022), -d / 2 + 0.003, z0), j, bevel=0.002, seg=1)
        lathe([(0, 0), (0.014, 0), (0.014, 0.012), (0.008, 0.02), (0.013, 0.06), (0.009, 0.1), (0.0105, 0.26), (0.009, 0.4), (0.013, 0.45), (0.008, 0.49), (0.014, 0.5), (0.014, h - 0.04), (0, h - 0.04)], (s * (w / 2 - 0.014), yf + 0.016, z0 + 0.02), j, seg=12)
    for z, k in ((z0 - 0.012, 0.012), (z0 + 0.008, 0.0), (z0 + h - 0.022, 0.0), (z0 + h - 0.002, 0.014)):
        box((w + 2 * k, d + k * 0.5, 0.02), (0, -(d + k * 0.5) / 2, z), j, bevel=0.005, grain=0)
    # mahkota berukir dan lidah bawah
    n = 26
    atas = [(-0.15 + 0.3 * i / n, 0.02 + 0.075 * math.cos(math.pi * (i / n - 0.5)) ** 3 + 0.022 * abs(math.cos(3 * math.pi * (i / n - 0.5))) ** 1.5) for i in range(n + 1)]
    prism([(0.15, 0), (-0.15, 0)] + atas, 0.018, (0, yf + 0.02, z0 + h + 0.017), j, bevel=0.003, grain=0)
    yk = yf + 0.0105
    bunga_ukir(0, z0 + h + 0.066, yk, 0.03, j, 8, 0.007)
    for s in S:
        sulur(s * 0.066, z0 + h + 0.044, 0.022, yk, j, arah=-s, a0=90 + 90 * s, tebal=0.0045, n=13)
        sulur(s * 0.112, z0 + h + 0.034, 0.014, yk, j, arah=s, a0=90 + 90 * s, tebal=0.0035, n=12)
        lathe([(0, 0), (0.011, 0), (0.007, 0.008), (0.013, 0.02), (0.008, 0.034), (0.003, 0.044), (0, 0.048)], (s * 0.142, yf + 0.03, z0 + h + 0.017), j, seg=10)
        lathe([(0, 0), (0.004, 0.004), (0.011, 0.018), (0.006, 0.03), (0.011, 0.04), (0, 0.04)], (s * 0.13, yf + 0.03, z0 - 0.05), j, seg=10)
    prism([(-0.13, 0.088), (-0.1, 0.06), (-0.06, 0.052), (-0.03, 0.012), (0, 0), (0.03, 0.012), (0.06, 0.052), (0.1, 0.06), (0.13, 0.088)], d - 0.05, (0, -d / 2 + 0.01, 0.002), j, bevel=0.004, grain=0)
    # muka jam
    zc, R, ym = z0 + 0.42, 0.108, yf + 0.045
    p = [lathe([(0, 0), (R, 0), (R, 0.004), (0, 0.004)], ZERO, 'kertas', seg=40),
         putar_tutup([(R - 0.004, 0), (R + 0.01, 0), (R + 0.01, 0.006), (R + 0.003, 0.012), (R - 0.004, 0.006)], ZERO, 'kuningan', seg=40),
         putar_tutup([(0.052, 0.004), (0.0535, 0.004), (0.0535, 0.0046), (0.052, 0.0046)], ZERO, 'kuningan', seg=32),
         lathe([(0, 0.004), (0.007, 0.004), (0.006, 0.011), (0, 0.012)], ZERO, 'kuningan', seg=12)]
    rom = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    for i, t in enumerate(rom):                 # angka romawi dari bilah, tegak ke arah pusat
        x, g = 0, []
        for c in t:
            if c == 'I':
                g.append(((x + 0.0012, 0), 0)); x += 0.0036
            else:
                g += [((x + 0.0036, 0), 20 if c == 'V' else 24), ((x + 0.0036 + (0.0036 if c == 'V' else 0), 0), -20 if c == 'V' else -24)]; x += 0.0105
        a = -math.radians(30 * i)
        for (gx, _), k in g:
            gx -= x / 2
            o = box((0.0016, 0.019, 0.0008), ZERO, 'plastik_hitam', bevel=0, seg=1)
            r = R - 0.024
            o.matrix_world = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((gx, r, 0.004)) @ Matrix.Rotation(math.radians(k), 4, 'Z')
            p.append(o)
    for i in range(60):
        if i % 5 == 0:
            o = box((0.0018, 0.005, 0.0006), ZERO, 'plastik_hitam', bevel=0, seg=1)
            o.matrix_world = Matrix.Rotation(-math.radians(6 * i), 4, 'Z') @ Matrix.Translation((0, R - 0.008, 0.004))
            p.append(o)
    for l, wd, a, z in ((0.056, 0.011, -305, 0.0065), (0.084, 0.008, -60, 0.0085)):         # pukul 10.10
        pts = [(-0.0018, -0.016), (0.0018, -0.016), (0.002, l * 0.5), (wd / 2, l * 0.66), (0.0012, l * 0.8), (0, l), (-0.0012, l * 0.8), (-wd / 2, l * 0.66), (-0.002, l * 0.5)]
        p.append(prism(pts, 0.0012, (0, 0, z), 'baja_hitam', plane='xy', bevel=0, rot=(0, 0, a)))
    hadap_depan(p, (0, ym, zc))
    # bandul
    zb = z0 + 0.13
    for x in (-0.012, 0, 0.012):
        tongkat((x, -0.055, zb), (x, -0.055, zc - 0.07), 0.0016, None, 'kuningan' if x else 'stainless', 6)
    hadap_depan([lathe([(0, 0), (0.034, 0.001), (0.04, 0.005), (0.036, 0.009), (0.024, 0.008), (0.02, 0.011), (0, 0.012)], ZERO, 'kuningan', seg=28)], (0, -0.056, zb))
    # pintu kaca berbingkai
    for s in S:
        box((0.016, 0.014, h - 0.045), (s * 0.114, yf + 0.018, z0 + 0.026), j, bevel=0.002, seg=1)
    for z in (z0 + 0.026, z0 + 0.25, z0 + h - 0.036):
        box((0.216, 0.012, 0.016), (0, yf + 0.018, z), j, bevel=0.002, seg=1) if z != z0 + 0.25 else None
    box((0.214, 0.003, h - 0.07), (0, yf + 0.02, z0 + 0.038), 'kaca_bening', bevel=0, seg=1)


def pigura(cx, z, w, h, m, y=-0.004, lis=0.022, tebal=0.024, paspartu=0.0):
    """Bingkai empat sisi bersudut miter + alas gambar. Mengembalikan (bidang y gambar, lebar, tinggi, z bawah gambar)."""
    for k in range(4):
        L = (w if k % 2 == 0 else h) / 2
        o = prism([(-L, 0), (L, 0), (L - lis, lis), (-L + lis, lis)], tebal, ZERO, m, bevel=0.003, grain=0)
        o.matrix_world = Matrix.Translation((cx, y - tebal / 2, z + h / 2)) @ Matrix.Rotation(-math.pi / 2 * k, 4, 'Y') @ Matrix.Translation((0, 0, -(h if k % 2 == 0 else w) / 2))
    iw, ih = w - 2 * lis + 0.004, h - 2 * lis + 0.004
    box((iw, 0.006, ih), (cx, y - 0.004, z + lis - 0.002), 'kertas', bevel=0, seg=1)
    if paspartu:
        for s in S:
            box((paspartu, 0.003, ih), (cx + s * (iw - paspartu) / 2, y - 0.0085, z + lis - 0.002), 'kain_putih', bevel=0, seg=1)
            box((iw - 2 * paspartu, 0.003, paspartu), (cx, y - 0.0085, z + h / 2 + s * (ih - paspartu) / 2 - paspartu / 2), 'kain_putih', bevel=0, seg=1)
    return y - 0.007, iw - 2 * paspartu, ih - 2 * paspartu, z + lis - 0.002 + paspartu


@asset('lukisan_sawah', 'Lukisan Relief Sawah dan Gunung', 'hiasan_dinding', placement='wall', price=1100000, styles=['tropis', 'klasik', 'kampung'],
       tags=['lukisan', 'dinding', 'pasang:1.35'], effects=dict(beauty=12), colliders=False, tri_budget=6500)
def lukisan_sawah():
    W, H, L = 1.15, 0.75, 0.05
    y, iw, ih, z0 = pigura(0, 0, W, H, 'kayu_jati', lis=L, tebal=0.034)
    for k in range(4):                          # lis emas dalam
        s = 1 if k < 2 else -1
        if k % 2:
            box((0.006, 0.006, H - 2 * L), (s * (W / 2 - L - 0.002), -0.034, L), 'kuningan', bevel=0.002, seg=1)
        else:
            box((W - 2 * L, 0.006, 0.006), (0, -0.034, H / 2 + s * (H / 2 - L - 0.002) - 0.003), 'kuningan', bevel=0.002, seg=1)
    hw = iw / 2 - 0.002
    box((iw, 0.002, ih), (0, y - 0.0005, z0), 'cat_biru_langit', bevel=0, seg=1)

    def lapis(f, yy, m, t=0.0024, n=30, bawah=0.0):
        pts = [(-hw + 2 * hw * i / n, z0 + max(bawah + 0.004, f(-hw + 2 * hw * i / n))) for i in range(n + 1)]
        prism([(hw, z0 + bawah), (-hw, z0 + bawah)] + pts, t, (0, yy - t / 2, 0), m, bevel=0, grain=0)
    hadap_depan([lathe([(0, 0), (0.058, 0), (0.058, 0.0016), (0, 0.0022)], ZERO, 'bunga_kuning', seg=32)], (0.16, y - 0.001, z0 + 0.5))
    hadap_depan([putar_tutup([(0.064, 0), (0.074, 0), (0.074, 0.001), (0.064, 0.001)], ZERO, 'cat_kuning', seg=32)], (0.16, y - 0.001, z0 + 0.5))
    for cx, cz, k in ((-0.32, 0.56, 1.0), (0.38, 0.58, 0.75), (-0.05, 0.6, 0.55)):          # awan berlapis
        for a, b, r in ((0, 0, 0.036), (0.045, -0.006, 0.028), (-0.046, -0.008, 0.026), (0.085, -0.014, 0.016), (-0.083, -0.015, 0.015)):
            sphere(r * k, (cx + a * k, y - 0.002, z0 + cz + b * k), 'bunga_putih', scale=(1.2, 0.07, 0.72), seg=12)
    lapis(lambda x: 0.2 + 0.27 * math.exp(-abs((x + 0.2) / 0.17) ** 1.25) + 0.012 * noise.noise(Vector((x * 14, 1, 0))), y - 0.0025, 'cat_abu')
    lapis(lambda x: 0.19 + 0.2 * math.exp(-abs((x - 0.34) / 0.15) ** 1.3) + 0.01 * noise.noise(Vector((x * 12, 5, 0))), y - 0.005, 'plastik_biru')
    prism([(-0.232, z0 + 0.41), (-0.2, z0 + 0.462), (-0.168, z0 + 0.41), (-0.185, z0 + 0.42), (-0.2, z0 + 0.406), (-0.213, z0 + 0.421)], 0.0012, (0, y - 0.0055, 0), 'bunga_putih', bevel=0)
    lapis(lambda x: 0.215 + 0.03 * math.sin(x * 7 + 1) + 0.013 * abs(math.sin(x * 38)), y - 0.0075, 'daun_tua', n=60)
    warna = ['daun_muda', 'daun_hijau', 'cat_kuning', 'daun_muda', 'daun_hijau', 'daun_muda']
    for i, m in enumerate(warna):               # petak terasering
        b = 0.19 - i * 0.034
        lapis(lambda x: b + (0.014 + i * 0.003) * math.sin(x * (5.5 - i * 0.35) + i * 1.3), y - 0.010 - i * 0.0027, m, n=36)
        t = [(x, y - 0.0128 - i * 0.0027, z0 + b + (0.014 + i * 0.003) * math.sin(x * (5.5 - i * 0.35) + i * 1.3) - 0.001) for x in [-hw + 0.003 + (2 * hw - 0.006) * k / 24 for k in range(25)]]
        tube([p for p in t if p[2] > z0 + 0.004], 0.0017, 'kayu_walnut', seg=4)
    # gubuk dan pohon kelapa
    gx, gz, gy = -0.3, z0 + 0.125, y - 0.022
    for s in S:
        box((0.005, 0.004, 0.05), (gx + s * 0.03, gy, gz), 'kayu_walnut', bevel=0, seg=1)
    box((0.074, 0.006, 0.026), (gx, gy, gz + 0.022), 'bambu', bevel=0.001, seg=1)
    prism([(-0.058, 0), (0.058, 0), (0.022, 0.036), (-0.022, 0.036)], 0.008, (gx, gy, gz + 0.047), 'genteng_tanah', bevel=0.001, grain=0)
    for px, pz, l, c in ((0.3, 0.1, 0.27, -0.03), (0.4, 0.09, 0.2, 0.022)):
        q = halus([(px, gy - 0.004, z0 + pz), (px + c * 0.3, gy - 0.004, z0 + pz + l * 0.5), (px + c, gy - 0.004, z0 + pz + l)], 4)
        tube(q, 0.0045, 'kulit_pohon', seg=5, radii=[0.0055 - 0.0022 * i / 8 for i in range(9)])
        for a in (-105, -70, -35, 0, 38, 72, 108):
            daun_ukir(px + c, z0 + pz + l, gy - 0.005, 0.075, 0.017, 'daun_hijau', a, 0.003)
    for i in range(3):                          # burung
        bx, bz = 0.02 + i * 0.04, z0 + 0.48 + 0.02 * (i % 2)
        tube([(bx - 0.013, y - 0.004, bz + 0.005), (bx - 0.005, y - 0.004, bz + 0.007), (bx, y - 0.004, bz), (bx + 0.005, y - 0.004, bz + 0.007), (bx + 0.013, y - 0.004, bz + 0.005)], 0.0011, 'plastik_hitam', seg=3)


@asset('galeri_pigura', 'Galeri Lima Pigura Abstrak', 'hiasan_dinding', placement='wall', price=560000, styles=['minimalis', 'scandinavian', 'industrial'],
       tags=['pigura', 'dinding', 'poster', 'pasang:1.15'], effects=dict(beauty=9), colliders=False, tri_budget=6000)
def galeri_pigura():
    def cakram(x, z, y, r, m, a0=0, a1=360, t=0.0016):
        n = max(8, int(abs(a1 - a0) / 12))
        p = [(r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + (0 if a1 - a0 == 360 else 1))]
        prism(p, t, (x, y - t / 2, z), m, bevel=0)
    K = 'kayu_oak'
    # 1: matahari dan lengkung bukit
    y, w, h, z = pigura(-0.44, 0.33, 0.44, 0.58, K, paspartu=0.045)
    cakram(-0.4, z + 0.31, y, 0.062, 'cat_terakota')
    for i, (m, a) in enumerate((('cat_kuning', 0.19), ('cat_hijau_sage', 0.14), ('kain_biru', 0.085))):
        pts = [(-0.44 - w / 2 + w * k / 16, z + a + 0.035 * math.sin(k / 16 * 4 + i * 1.9)) for k in range(17)]
        prism([(-0.44 + w / 2, z), (-0.44 - w / 2, z)] + pts, 0.0016, (0, y - 0.0016 * (i + 1.5), 0), m, bevel=0)
    # 2: lengkung bertingkat
    y, w, h, z = pigura(0.0, 0.0, 0.34, 0.44, 'baja_hitam', lis=0.014, paspartu=0.035)
    for i, (r, m) in enumerate(((0.105, 'cat_terakota'), (0.08, 'kertas'), (0.057, 'cat_kuning'), (0.034, 'cat_arang'))):
        q = [(r * math.cos(math.radians(a)), 0.18 + r * math.sin(math.radians(a))) for a in range(0, 181, 15)]
        prism(q + [(-r, 0.03), (r, 0.03)], 0.0014, (0, y - 0.0014 * (i + 0.5), z), m, bevel=0)
    # 3: daun monstera sederhana -> ranting berdaun
    y, w, h, z = pigura(0.0, 0.47, 0.34, 0.46, K, paspartu=0.04)
    tube(halus([(0.012, y - 0.001, z + 0.02), (-0.006, y - 0.001, z + 0.16), (0.012, y - 0.001, z + 0.34)], 5), 0.0018, 'daun_tua', seg=4)
    for i in range(7):
        t = i / 6
        for s in S:
            daun_ukir(0.004 * math.cos(t * 6), z + 0.075 + 0.225 * t, y - 0.0008, 0.09 - 0.035 * t, 0.032 - 0.01 * t, 'daun_tua' if (i + (s > 0)) % 2 else 'cat_hijau_sage', s * (62 - 22 * t), 0.002)
    # 4: komposisi setengah lingkaran
    y, w, h, z = pigura(0.42, 0.38, 0.42, 0.42, 'baja_hitam', lis=0.014, paspartu=0.03)
    for i in range(3):
        for k in range(3):
            c = ('kain_biru', 'cat_terakota', 'cat_kuning', 'cat_hijau_sage', 'cat_arang')[(i * 2 + k * 3) % 5]
            a = 90 * ((i + 2 * k) % 4)
            q = math.radians(a + 90)
            cakram(0.42 + (i - 1) * 0.106 - 0.024 * math.cos(q), z + h / 2 + (k - 1) * 0.106 - 0.024 * math.sin(q), y, 0.048, c, a, a + 180)
    # 5: garis ombak
    y, w, h, z = pigura(0.38, 0.05, 0.36, 0.28, K, paspartu=0.028)
    for i in range(6):
        tube([(0.38 - w / 2 + 0.012 + (w - 0.024) * k / 20, y - 0.001, z + 0.03 + i * 0.027 + 0.009 * math.sin(k * 0.75 + i * 0.9)) for k in range(21)], 0.0032, ('kain_biru', 'cat_biru_langit')[i % 2], seg=4)


@asset('gunungan_dinding', 'Hiasan Gunungan Ukir', 'hiasan_dinding', placement='wall', price=690000, styles=['klasik', 'tropis', 'kampung'],
       tags=['gunungan', 'wayang', 'dinding', 'pasang:1.2'], effects=dict(beauty=13), colliders=False, tri_budget=10000)
def gunungan_dinding():
    e, y = 'kuningan', -0.03
    ctrl = [(0.02, 0.0), (0.15, 0.0), (0.185, 0.03), (0.165, 0.085), (0.18, 0.13), (0.245, 0.22), (0.262, 0.31), (0.225, 0.43), (0.145, 0.555), (0.07, 0.66), (0.028, 0.75), (0.0, 0.84)]
    r = [(p.x, p.y + 0.1) for p in halus([(a, b, 0) for a, b in ctrl], 3)]
    out = r + [(-a, b) for a, b in r[-2::-1]]
    prism(out, 0.008, (0, y + 0.004, 0), 'kulit_coklat', bevel=0.002, grain=2)
    cx, cz = 0, 0.1 + 0.34
    tube([(a, y, b) for a, b in out], 0.0055, e, seg=5, closed=True)
    tube([(cx + (a - cx) * 0.925, y - 0.001, cz + (b - cz) * 0.945) for a, b in out[::2]], 0.0025, e, seg=4, closed=True)
    # tepi bergerigi: manik-manik di antara dua lis
    rim = [(cx + (a - cx) * 0.963, cz + (b - cz) * 0.972) for a, b in out]
    for a, b in rim[4:-4:2]:
        sphere(0.0048, (a, y - 0.002, b), 'kain_terakota', scale=(1, 0.6, 1), seg=6)
    # batang pohon hayat dengan dahan sulur dan daun
    yk = y - 0.001
    tube(halus([(0, yk, 0.3), (0.004, yk, 0.45), (-0.004, yk, 0.62), (0, yk, 0.86)], 5), 0.01, e, seg=6, radii=[0.0125 - 0.0095 * i / 15 for i in range(16)])
    for z, x, R in ((0.41, 0.085, 0.045), (0.4, 0.172, 0.032), (0.51, 0.075, 0.04), (0.5, 0.152, 0.032), (0.61, 0.058, 0.032), (0.6, 0.118, 0.023), (0.7, 0.04, 0.023)):
        for s in S:
            sulur(s * x, z, R, yk, e, arah=s, a0=90 + 90 * s, tebal=0.0042, n=13, ekor=[(s * 0.004, z - R * 0.9), (s * (x - R) * 0.55, z - R * 0.55)] if x < 0.1 else ())
    for z, x, l, a in ((0.46, 0.035, 0.05, 35), (0.565, 0.03, 0.045, 35), (0.655, 0.024, 0.04, 30), (0.45, 0.13, 0.045, 20), (0.545, 0.115, 0.045, 5), (0.36, 0.215, 0.05, 25), (0.355, 0.13, 0.04, 100), (0.735, 0.018, 0.04, 25)):
        for s in S:
            daun_ukir(s * x, z, yk, l, l * 0.42, 'daun_hijau' if x < 0.1 else 'kain_terakota', s * a, 0.004)
    daun_ukir(0, 0.845, yk, 0.055, 0.02, e, 0, 0.005)
    # gapura bertangga di kaki pohon, diapit sayap
    for i in range(3):
        box((0.15 - 0.03 * i, 0.008 - 0.001 * i, 0.012), (0, y - 0.002, 0.125 + 0.012 * i), e, bevel=0.001, seg=1)
    box((0.085, 0.006, 0.075), (0, y - 0.002, 0.161), 'kain_terakota', bevel=0.001, seg=1)
    for s in S:
        box((0.0075, 0.009, 0.08), (s * 0.04, y - 0.003, 0.16), e, bevel=0.001, seg=1)
        box((0.0155, 0.003, 0.055), (s * 0.0085, y - 0.006, 0.161), 'kayu_mahoni', bevel=0.0008, seg=1)
        sulur(s * 0.09, 0.185, 0.034, yk, e, arah=s, a0=90 + 90 * s, tebal=0.0042, n=13)
        sulur(s * 0.12, 0.245, 0.026, yk, e, arah=-s, a0=90 + 90 * s, tebal=0.0038, n=12)
        daun_ukir(s * 0.135, 0.15, yk, 0.045, 0.02, 'daun_hijau', s * 30, 0.004)
    for w, z, h in ((0.12, 0.24, 0.022), (0.085, 0.262, 0.02), (0.05, 0.282, 0.022)):
        prism([(-w / 2, 0), (w / 2, 0), (w * 0.36, h), (-w * 0.36, h)], 0.008, (0, y - 0.003, z), e, bevel=0.001, grain=0)
    # gapit (tangkai) di belakang dan dudukan dinding
    tube([(0, y + 0.011, 0.0), (0, y + 0.011, 0.12), (0, y + 0.0095, 0.7)], 0.0075, 'bambu', seg=8, radii=[0.0035, 0.0085, 0.003])
    for z in (0.3, 0.62):
        cyl(0.012, 0.02, (0, -0.0105, z), 'kayu_jati', axis='y', seg=12, bevel=0.001)


@asset('vas_bunga', 'Vas Bunga Krisan', 'hiasan', placement='surface', price=165000, styles=['minimalis', 'scandinavian', 'tropis'],
       tags=['vas', 'bunga', 'hiasan'], effects=dict(beauty=6), tri_budget=3000)
def vas_bunga():
    lathe([(0, 0), (0.035, 0), (0.04, 0.005), (0.058, 0.045), (0.062, 0.08), (0.05, 0.125), (0.026, 0.165), (0.021, 0.19), (0.028, 0.215), (0.0245, 0.215), (0.0175, 0.19), (0, 0.175)], ZERO, 'keramik_putih', seg=24)
    for z, q in ((0.069, 0.0608), (0.077, 0.0617), (0.095, 0.058)):
        cincin(q, z, 0.0013, 'plastik_biru', seg=3, n=24)
    rnd = random.Random(3)
    bunga = [(0, 0.2, 'bunga_kuning'), (55, 0.17, 'bunga_putih'), (125, 0.185, 'kain_terakota'), (190, 0.15, 'bunga_putih'), (250, 0.18, 'bunga_kuning'), (315, 0.145, 'kain_terakota')]
    for i, (az, l, m) in enumerate(bunga):
        a, t = math.radians(az), 0.0 if i == 0 else 0.3 + 0.12 * (i % 3)
        ujung = Vector((math.cos(a) * l * t, math.sin(a) * l * t, 0.205 + l))
        tube(halus([(0, 0, 0.17), (ujung.x * 0.25, ujung.y * 0.25, 0.24), ujung], 2), 0.0017, 'daun_tua', seg=3)
        kep = []
        for k in range(2):                      # dua lapis kelopak
            n = 9 - 2 * k
            for q in range(n):
                kep.append(leaf(0.034 - 0.008 * k, 0.0125, (0, 0, 0.002 + 0.003 * k), m, rot=(18 + 26 * k, 0, 360 * q / n + 20 * k), bend=0.25, fold=0.2, seg=2))
        kep.append(sphere(0.0072, (0, 0, 0.006), 'bunga_kuning' if m != 'bunga_kuning' else 'kayu_jati', scale=(1, 1, 0.6), seg=8))
        kelompok(kep, ujung, (math.degrees(-math.sin(a)) * t * 1.1, math.degrees(math.cos(a)) * t * 1.1, 0))
        leaf(0.075, 0.024, (ujung.x * 0.4, ujung.y * 0.4, 0.27), 'daun_hijau', rot=(35, 0, az - 60), bend=0.4, seg=3)
    for i in range(5):                          # ranting pengisi
        a, l = math.radians(72 * i + 30), rnd.uniform(0.13, 0.19)
        u = Vector((math.cos(a) * 0.085, math.sin(a) * 0.085, 0.2 + l))
        tube([(0, 0, 0.18), tuple(u * 0.5 + Vector((0, 0, 0.12))), u], 0.0012, 'daun_tua', seg=3)
        for k in range(5):
            p = Vector((0, 0, 0.18)).lerp(u, 0.45 + 0.135 * k)
            leaf(0.026, 0.017, p + Vector((0, 0, 0.012 * math.sin(k))), 'daun_muda', rot=(rnd.uniform(5, 50), 0, rnd.uniform(0, 360)), bend=0.2, seg=2)
    collider((0.13, 0.13, 0.4))


@asset('gorden_panjang', 'Gorden Panjang Dua Sisi', 'gorden', placement='wall', price=590000, styles=['klasik', 'minimalis', 'tropis'],
       tags=['gorden', 'tirai', 'jendela', 'pasang:0.05'], effects=dict(comfort=3, beauty=8), colliders=False)
def gorden_panjang():
    zr, L, y, m = 2.36, 2.1, -0.085, 'kain_krem'
    tongkat((-L / 2, y, zr), (L / 2, y, zr), 0.0125, None, 'kuningan', 14)
    for s in S:
        lathe([(0, 0), (0.016, 0), (0.016, 0.008), (0.009, 0.014), (0.024, 0.036), (0.026, 0.05), (0.014, 0.07), (0, 0.078)], (s * L / 2, y, zr), 'kuningan', seg=16, rot=(0, 90 * s, 0))
        kelompok([lathe([(0, 0), (0.028, 0), (0.028, 0.005), (0.011, 0.01), (0.009, 0.07), (0, 0.07)], ZERO, 'kuningan', seg=14)], (s * (L / 2 - 0.07), 0, zr - 0.012), (90, 0, 0))
        w, waves, h, zt = 0.62, 7, 2.27, 0.98
        o = sheet(w, h, (0, 0, 0), m, waves=waves, depth=0.028, thickness=0.003, seg_per_wave=6, rows=18, flare=0.25, seed=5 + s)
        tepi = s * (L / 2 - 0.06)               # sisi luar tetap, sisi dalam ditarik tali pengikat
        for v in o.data.vertices:
            x, yy, z = v.co
            a = math.exp(-((z - zt) / (0.42 if z < zt else 0.75)) ** 2)
            g = 1 - 0.68 * a
            u = (x * s - w / 2) * g             # 0 di luar, negatif ke tengah jendela
            turun = 0.1 * a * (-u / w) if z > zt else 0
            v.co = (tepi + s * u, y + yy * (1 - 0.35 * a) + 0.012 * (1 - z / h), 0.012 + z - turun)
        for i in range(waves + 1):              # cincin gorden
            x = tepi - s * (w * (i + 0.25) / (waves + 0.4))
            tube([(x, y + 0.0185 * math.cos(math.radians(a)), zr - 0.004 + 0.0205 * math.sin(math.radians(a))) for a in range(0, 360, 36)], 0.0022, 'kuningan', seg=4, closed=True)
            box((0.004, 0.006, 0.055), (x, y, zr - 0.074), 'kuningan', bevel=0.001, seg=1)
        # tali pengikat berumbai dan kait dinding
        c, rw = tepi - s * w * 0.16, w * 0.19
        tube([(c + rw * math.cos(math.radians(a)), y + 0.043 * math.sin(math.radians(a)), zt + 0.012 * s * math.cos(math.radians(a))) for a in range(0, 360, 20)], 0.0085, 'kain_terakota', seg=6, closed=True)
        lathe([(0, 0), (0.017, 0.0), (0.013, 0.075), (0.007, 0.085), (0.012, 0.098), (0.007, 0.112), (0, 0.114)], (c - s * rw * 0.45, y - 0.052, zt - 0.125), 'kain_terakota', seg=12)
        batang([(tepi + s * 0.02, 0, zt + 0.02), (tepi + s * 0.025, -0.05, zt + 0.02), (tepi + s * 0.018, -0.075, zt + 0.03), (tepi + s * 0.0, -0.07, zt + 0.045)], 0.005, 'kuningan', seg=6, n=3)


@asset('karpet_bundar', 'Karpet Bundar Kepang Rami', 'karpet', price=720000, styles=['scandinavian', 'tropis'], tags=['karpet', 'bundar', 'rami'],
       colliders=False, effects=dict(comfort=3, beauty=6))
def karpet_bundar():
    R, n, ring = 0.86, 48, 22
    dr = R / ring
    warna = ['kain_krem'] * ring
    for i, m in ((4, 'kain_terakota'), (5, 'kain_terakota'), (9, 'kain_biru'), (12, 'kain_hijau'), (13, 'kain_hijau'), (17, 'kain_biru'), (19, 'kain_terakota')):
        warna[i] = m
    lathe([(0, 0), (R - 0.004, 0), (R - 0.004, 0.005), (0, 0.005)], ZERO, 'kain_krem', seg=n)
    for i in range(ring):                       # tiap lajur = kepang menonjol, bergelombang sepanjang keliling
        r0, r1 = i * dr, (i + 1) * dr
        k = n if i > 6 else 24
        if i == 0:
            seprai_atas(lathe([(r1, 0.0055), (r1 * 0.55, 0.011), (0, 0.012)], ZERO, warna[0], seg=24, smooth=80))
            continue
        V, F = [], []
        for r, z in ((r0, 0.0055), ((r0 + r1) / 2, 0.0118), (r1, 0.0055)):
            for j in range(k):
                a = 2 * math.pi * (j + 0.5 * (i % 2)) / k
                g = 0.0016 * (1 if j % 2 else -1) if z > 0.01 else 0
                V.append((r * math.cos(a), r * math.sin(a), z + g))
        for q in range(2):
            F += [(q * k + j, q * k + (j + 1) % k, (q + 1) * k + (j + 1) % k, (q + 1) * k + j) for j in range(k)]
        seprai_atas(mesh(V, F, ZERO, warna[i], smooth=80))
    m = 40                                      # tepi renda berlubang
    for j in range(m):
        a = 2 * math.pi * j / m
        c, s = math.cos(a), math.sin(a)
        pts = []
        for q in range(6):
            t = math.pi * q / 5
            u, v = 0.052 * math.sin(t), 0.062 * math.cos(t)
            pts.append(((R - 0.004 + u) * c - v * s, (R - 0.004 + u) * s + v * c, 0.0055))
        tube(pts, 0.005, 'kain_krem', seg=4)


@asset('tikar_pandan', 'Tikar Pandan Anyam', 'tikar', price=145000, styles=['kampung', 'tropis'], tags=['tikar', 'pandan', 'anyaman', 'lesehan'],
       colliders=False, effects=dict(kenyamanan=5, comfort=1, beauty=4))
def tikar_pandan():
    w, d, nx, ny = 1.95, 1.2, 39, 24
    cx, cy = w / nx, d / ny
    box((w, d, 0.003), ZERO, 'bambu', bevel=0, seg=1)

    def warna(i, j):
        e = min(j, ny - 1 - j)
        f = min(i, nx - 1 - i)
        if e == 2 or f == 2:
            return 'daun_tua'
        k = abs((i - 6) % 9 - 4) + abs(j - (ny - 1) / 2) * 0.8
        if e > 3 and f > 3 and 3.2 < k < 4.4:
            return 'kain_terakota'
        if e > 3 and f > 3 and k < 1.3:
            return 'daun_tua'
        return 'bambu'
    per = {}
    for j in range(ny):                         # tiap petak = bilah pandan yang sedang berada di atas, punggungnya menonjol
        for i in range(nx):
            V, F = per.setdefault(warna(i, j), ([], []))
            x0, y0, q, lo, hi = -w / 2 + i * cx, -d / 2 + j * cy, len(V), 0.0032, 0.0062
            if (i + j) % 2:
                V += [(x0, y0, lo), (x0 + cx, y0, lo), (x0, y0 + cy / 2, hi), (x0 + cx, y0 + cy / 2, hi), (x0, y0 + cy, lo), (x0 + cx, y0 + cy, lo)]
            else:
                V += [(x0 + cx, y0, lo), (x0 + cx, y0 + cy, lo), (x0 + cx / 2, y0, hi), (x0 + cx / 2, y0 + cy, hi), (x0, y0, lo), (x0, y0 + cy, lo)]
            F += [(q, q + 1, q + 3, q + 2), (q + 2, q + 3, q + 5, q + 4)]
    for m, (V, F) in per.items():
        seprai_atas(mesh(V, F, ZERO, m, smooth=60))
    for s in S:                                 # pelipit kain
        box((w + 0.03, 0.035, 0.0075), (0, s * d / 2, 0), 'kain_terakota', bevel=0.002, seg=1)
        box((0.035, d + 0.03, 0.008), (s * w / 2, 0, 0), 'kain_terakota', bevel=0.002, seg=1)
    interact('rebah', ['relax', 'nap'], (0, 0, 0.01), 90, 'lie', approach=(0, -0.95))
