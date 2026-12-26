"""Pack architecture: pintu, jendela, ventilasi, roster, railing, kolom. Helper di architecture_kit.py.
Periksa pose terbuka: heavy.ps1 blender-script scripts/blender/packs/architecture_cek.py [--render folder] [id ...]"""
from architecture_kit import *


# ---------------------------------------------------------------- pintu

@asset('pintu_utama_ganda', 'Pintu Utama Jati Ganda', 'pintu', placement='opening', price=8500000, styles=['tropis', 'klasik'],
       tags=['pintu', 'utama', 'jati', 'eksterior'], preview=True, effects=dict(beauty=8), thumb_az=24, thumb_el=12)
def pintu_utama_ganda():
    w, h = 1.4, 2.2
    opening(w, h, 0, 0.15)
    k = kusen(w, h, f=0.06, t_daun=0.042)
    ambang(k)
    for sx, nama in ((1, 'daun_kiri'), (-1, 'daun_kanan')):   # daun kiri aktif, kanan pasif
        px, tepi = -sx * k.lx, -sx * 0.002
        x0, x1 = sorted((px + sx * CELAH, tepi))
        z1 = k.atas - CELAH
        p, lub = rangka_daun(x0, x1, k.dasar, z1, k.yd, k.t, 0.095, [(k.dasar, 0.18), (0.70, 0.10), (0.98, 0.09), (z1 - 0.105, 0.105)])
        for i, (cx, z, wi, hi) in enumerate(lub):
            p += lis_panel(wi, hi, cx, z, k.yd, k.t)
            if i < 2:
                p.append(panel_timbul(wi, hi, cx, z, k.yd, lebar=0.05 if i == 0 else 0.03))
            if i == 0:
                p += [piramida(0.19, 0.29, cx, z + hi / 2, k.yd + s * 0.014, s, 0.012, 'kayu_walnut') for s in (-1, 1)]
            if i == 1:
                p += [piramida(0.085, 0.085, cx + dx, z + hi / 2, k.yd + s * 0.014, s, 0.009, 'kayu_walnut') for s in (-1, 1) for dx in (-0.115, 0, 0.115)]
            if i == 2:
                p.append(lembar_kaca(wi, hi, cx, z, k.yd, 'kaca_buram'))
                p += kisi_wajik(wi, hi, cx, z, k.yd, 2, 4, kancing='kuningan')
        luar = k.yd - k.t / 2
        p.append(balok((0.026, 0.012, z1 - k.dasar - 0.03), (tepi - sx * 0.018, luar - 0.004, k.dasar + 0.015), bevel=0.005, grain=2))
        xh = tepi - sx * 0.060
        p += handel_tarik(xh, luar, 0.84, 1.40, -1)
        if sx > 0:
            p.append(balok((0.036, 0.008, z1 - k.dasar - 0.004), (-0.005, D + 0.0045, k.dasar + 0.002), bevel=0.003, grain=2))
            p += handel_tuas(xh, D, 1.02, 1, -1)
            p += [pasak(0.015, 0.005, (xh, luar - 0.0025, 0.775), 'kuningan', 'y', 14), pasak(0.0085, 0.004, (xh, luar - 0.006, 0.775), 'stainless', 'y', 12)]
        else:
            p += gerendel(xh, D, 0.05, 0.22, 1, ujung=-1) + gerendel(xh, D, z1 - 0.26, 0.22, 1, ujung=1)
        p += engsel(px, k, (0.18, 0.74, 1.32, 1.90), sx, 'kuningan', 0.10)
        daun_ayun(nama, p, px, k, sx)
    collider_tiang(w, h, k.f)
    lewat()


@asset('pintu_panel_jati', 'Pintu Panel Jati', 'pintu', placement='opening', price=3200000, styles=['tropis', 'klasik', 'kampung'],
       tags=['pintu', 'kamar', 'jati'], preview=True, effects=dict(beauty=4), thumb_az=24, thumb_el=12)
def pintu_panel_jati():
    w, h = 0.9, 2.1
    opening(w, h, 0, 0.15)
    k = kusen(w, h)
    ambang(k, 'kayu_jati', 0.010)
    x0, x1, z1 = -k.lx + CELAH, k.lx - CELAH, k.atas - CELAH
    p, lub = rangka_daun(x0, x1, k.dasar, z1, k.yd, k.t, 0.105, [(k.dasar, 0.19), (0.78, 0.10), (1.10, 0.10), (z1 - 0.11, 0.11)])
    for i, (cx, z, wi, hi) in enumerate(lub):
        kolom = [(cx, wi)]
        if i != 1:
            p.append(balok((0.09, k.t, hi), (cx, k.yd, z), grain=2))
            kolom = [(cx + s * (wi + 0.09) / 4, (wi - 0.09) / 2) for s in (-1, 1)]
        for c, wk in kolom:
            p += lis_panel(wk, hi, c, z, k.yd, k.t) + [panel_timbul(wk, hi, c, z, k.yd)]
    xh = k.lx - 0.058
    for s in (-1, 1):
        p += handel_tuas(xh, k.yd + s * k.t / 2, 1.02, s, -1)
    p += [box((0.0014, 0.024, 0.16), (x1 + 0.0006, k.yd, 0.92), 'kuningan', bevel=0), box((0.004, 0.012, 0.020), (x1 + 0.0005, k.yd, 1.01), 'kuningan', bevel=0)]
    p += engsel(-k.lx, k, (0.20, 1.00, 1.78), 1, 'kuningan', 0.10)
    daun_ayun('daun', p, -k.lx, k, 1)
    collider_tiang(w, h, k.f)
    lewat()


@asset('pintu_kamar_mandi', 'Pintu Kamar Mandi PVC', 'pintu', placement='opening', price=950000, styles=['minimalis', 'scandinavian'],
       tags=['pintu', 'kamar mandi', 'pvc'], effects=dict(beauty=1), thumb_az=24, thumb_el=12)
def pintu_kamar_mandi():
    w, h = 0.75, 2.05
    opening(w, h, 0, 0.15)
    k = kusen(w, h, f=0.042, t_daun=0.036, material='aluminium', hias=False)
    ambang(k, 'granit_abu', 0.014)
    x0, x1, z1, m = -k.lx + CELAH, k.lx - CELAH, k.atas - CELAH, 'plastik_putih'
    p, lub = rangka_daun(x0, x1, k.dasar, z1, k.yd, k.t, 0.085, [(k.dasar, 0.11), (0.47, 0.075), (1.48, 0.075), (z1 - 0.09, 0.09)], m)
    for i, (cx, z, wi, hi) in enumerate(lub):
        p += lis_panel(wi, hi, cx, z, k.yd, k.t, m, 0.010, 0.004)
        if i == 0:
            p += krepyak(wi - 0.012, z + 0.006, z + hi - 0.006, cx, k.yd, 9, m, 0.034, 0.005, 45)
        elif i == 1:
            p += papan(wi - 0.004, hi - 0.004, cx, z + 0.002, k.yd, 6, 0.016, m, bevel=0.004)
        else:
            p.append(lembar_kaca(wi, hi, cx, z, k.yd, 'kaca_buram', 0.005))
    xh = k.lx - 0.048
    for s in (-1, 1):
        p += knop(xh, k.yd + s * k.t / 2, 0.98, s)
    luar, dalam = k.yd - k.t / 2, k.yd + k.t / 2
    p += [pasak(0.013, 0.005, (xh, luar - 0.0025, 1.08), 'stainless', 'y', 14), balok((0.012, 0.0015, 0.005), (xh, luar - 0.0055, 1.0775), 'plastik_hijau', bevel=0)]
    p += [pasak(0.013, 0.005, (xh, dalam + 0.0025, 1.08), 'stainless', 'y', 14), balok((0.006, 0.014, 0.022), (xh, dalam + 0.011, 1.069), 'stainless', bevel=0.002)]
    p += engsel(-k.lx, k, (0.20, 0.98, 1.74), 1, 'stainless', 0.09)
    daun_ayun('daun', p, -k.lx, k, 1)
    collider_tiang(w, h, k.f)
    lewat()


@asset('pintu_geser_kaca', 'Pintu Geser Kaca', 'pintu', placement='opening', price=6500000, styles=['minimalis', 'industrial'],
       tags=['pintu', 'geser', 'kaca', 'teras'], effects=dict(beauty=6), thumb_az=24, thumb_el=12)
def pintu_geser_kaca():
    w, h, m = 1.8, 2.2, 'baja_hitam'
    opening(w, h, 0, 0.15)
    k = kusen_geser(w, h, 0.045, m, bawah=False)
    box((w - 0.088, 2 * D - 0.006, 0.010), ZERO, m, bevel=0.002, seg=1)
    for y in (-REL, REL):
        prism([(y - 0.004, 0.009), (y + 0.004, 0.009), (y + 0.0025, 0.018), (y - 0.0025, 0.018)], w - 0.088, material='stainless', plane='yz', bevel=0)
    for y in (-0.052, 0, 0.052):
        balok((w - 0.088, 0.004, 0.018), (0, y, 0.004), m, bevel=0.001)
    ts, lap = 0.060, 0.060
    ws = (2 * k.lx - 0.004 + lap) / 2
    a, b = k.lx - 0.002, k.lx - 0.002 - ws
    daun_geser(-a, -b, 0.019, k.atas - 0.002, -REL, ts, 0.06, 0.085, m)                       # panel mati (luar)
    p = daun_geser(b, a, 0.021, k.atas - 0.004, REL, ts, 0.06, 0.083, m)                      # panel geser (dalam)
    xh = a - ts / 2 - 0.004
    p += handel_tarik(xh, REL + 0.018, 0.86, 1.26, 1, 'stainless', 0.009, 0.040)
    p += [balok((0.030, 0.003, 0.17), (xh, REL - 0.019, 0.95), 'stainless', bevel=0.001), balok((0.017, 0.0015, 0.13), (xh, REL - 0.0208, 0.97), 'plastik_hitam', bevel=0),
          pasak(0.009, 0.004, (xh, REL + 0.020, 0.78), 'stainless', 'y', 12)]
    p += [pasak(0.010, 0.010, (x, REL, 0.029), 'stainless', 'y', 12) for x in (b + 0.12, a - 0.12)]
    moving('daun', p, (a, REL, 0), type='slide', axis=(-1, 0, 0), range=(0, round(ws - lap - 0.07, 3)))
    collider((a - b, 0.05, h), (-(a + b) / 2, -REL, 0))
    collider((k.f, 2 * D, h), (w / 2 - k.f / 2, 0, 0))
    interact('lewat', 'open_door', (0.42, -0.5, 0), 180, 'stand')
    interact('lewat_dalam', 'open_door', (0.42, 0.5, 0), 0, 'stand')


@asset('pintu_garasi_lipat', 'Pintu Garasi Lipat', 'pintu', placement='opening', price=9800000, styles=['industrial', 'minimalis', 'tropis'],
       tags=['pintu', 'garasi', 'besi'], effects=dict(beauty=4), thumb_az=24, thumb_el=12)
def pintu_garasi_lipat():
    w, h, b = 2.6, 2.3, 'baja_hitam'
    opening(w, h, 0, 0.15)
    k = kusen(w, h, f=0.06, t_daun=0.045, buka=-1, material=b, hias=False)
    ambang(k, 'beton_halus', 0.012)
    z1, luar, dalam = k.atas - CELAH, k.muka, k.muka + k.t
    for sx, nama in ((1, 'daun_kiri'), (-1, 'daun_kanan')):
        px, p = -sx * k.lx, []
        lp = (k.lx - 0.003 - CELAH - 0.004) / 2
        for i in (0, 1):   # dua panel per sisi, dihubungkan engsel lipat
            xa = px + sx * (CELAH + i * (lp + 0.004))
            q, lub = rangka_daun(*sorted((xa, xa + sx * lp)), k.dasar, z1, k.yd, k.t, 0.05, [(k.dasar, 0.07), (1.58, 0.05), (z1 - 0.05, 0.05)], b)
            p += q
            cx, z, wi, hi = lub[0]
            p += papan(wi, hi, cx, z, k.yd, 9, 0.024, 'kayu_jati', tegak=False, bevel=0.0075)
            p += [balok((0.030, 0.006, hi), (cx, k.yd + 0.014, z), b, bevel=0.001)]
            cx, z, wi, hi = lub[1]
            p += [balok((0.014, 0.014, hi + 0.004), (cx - wi / 2 + wi / 6 * j, k.yd, z - 0.002), b, bevel=0.001, grain=2) for j in range(1, 6)]
            p += [balok((wi + 0.004, 0.006, 0.030), (cx, k.yd, z + hi / 2 - 0.015), b, bevel=0.001, grain=0)]
        xl = px + sx * (CELAH + lp + 0.002)
        for z in (0.22, 0.86, 1.48, 2.02):
            p += [cyl(0.009, 0.11, (xl, dalam + 0.006, z), b, seg=10, bevel=0.002)]
            p += [balok((0.036, 0.004, 0.08), (xl + d * 0.024, dalam + 0.002, z + 0.015), b, bevel=0.001) for d in (-1, 1)]
        xt = -sx * 0.034
        p += handel_tarik(xt, luar, 0.88, 1.28, -1, 'stainless', 0.010, 0.05)
        p += gerendel(xt, dalam, 0.05, 0.32, 1, 'stainless', -1)
        if sx > 0:
            p += [balok((0.026, 0.010, z1 - k.dasar - 0.01), (0, luar - 0.0055, k.dasar + 0.005), b, bevel=0.002, grain=2)]
            p += gerendel(-0.146, dalam, 1.62, 0.13, 1, 'stainless', 1, melintang=True)
        else:
            p += [balok((0.022, 0.012, 0.03), (0.028, dalam + 0.006, 1.605), 'stainless', bevel=0.002)]
        p += engsel(px, k, (0.20, 0.82, 1.44, 2.00), sx, b, 0.12)
        daun_ayun(nama, p, px, k, sx, 90)
    collider_tiang(w, h, k.f)
    lewat(1.0)


# ---------------------------------------------------------------- jendela

@asset('jendela_jungkit_2', 'Jendela Jungkit Jati Dua Daun', 'jendela', placement='opening', price=1900000, styles=['tropis', 'klasik', 'kampung'],
       tags=['jendela', 'jungkit', 'jati'], effects=dict(beauty=4), thumb_az=24, thumb_el=10)
def jendela_jungkit_2():
    w, h, m, t = 1.2, 1.2, 0.06, 0.034
    opening(w, h, 0.9, 0.15)
    k = kusen(w, h, f=0.052, t_daun=t, buka=-1, bawah=True)
    henti, mt = -(D - t - CELAH), m / 2 - TAKIK
    prism([(-mt, -D), (mt, -D), (mt, henti), (m / 2, henti), (m / 2, D - 0.014), (m / 2 - 0.006, D - 0.008), (m / 2 - 0.012, D), (-m / 2 + 0.012, D), (-m / 2 + 0.006, D - 0.008),
           (-m / 2, D - 0.014), (-m / 2, henti), (-mt, henti)], h - 2 * k.f + 0.03, (0, 0, k.f - 0.015), plane='xy', bevel=0, grain=2)
    ambang_jendela(w)
    dalam = k.muka + t
    for sx, nama in ((-1, 'daun_kiri'), (1, 'daun_kanan')):
        x0, x1 = sorted((sx * (mt + CELAH), sx * (k.lx - CELAH)))
        z0, z1, cx = k.dasar + CELAH, k.atas - CELAH, (x0 + x1) / 2
        p, lub = rangka_daun(x0, x1, z0, z1, k.yd, t, 0.058, [(z0, 0.068), (z1 - 0.058, 0.058)])
        c, z, wi, hi = lub[0]
        p += lis_panel(wi, hi, c, z, k.yd, t, lebar=0.011, dalam=0.003) + [lembar_kaca(wi, hi, c, z, k.yd)]
        p += rambuncis(cx - 0.02, dalam, z0 + 0.040, 1)
        p += hak_angin(x0 + 0.035, x0 + 0.16, dalam, z0 + 0.040, 1)
        p += engsel_atas(k, k.atas, (x0 + 0.09, x1 - 0.09), 'kuningan')
        moving(nama, p, (cx, k.py, k.atas), axis=(1, 0, 0), range=(0, -42))


@asset('jendela_kaca_mati', 'Jendela Kaca Mati Jati', 'jendela', placement='opening', price=1400000, styles=['tropis', 'minimalis'],
       tags=['jendela', 'kaca mati', 'jati'], effects=dict(beauty=3), thumb_az=24, thumb_el=10)
def jendela_kaca_mati():
    w, h, f, zt, tb = 0.8, 1.6, 0.052, 0.42, 0.044
    opening(w, h, 0.5, 0.15)
    a = [(f - 0.014, D), (f - 0.012, D - 0.006), (f - 0.004, D - 0.008), (f, D - 0.016)]
    bingkai(w, h, [(0, -D)] + [(d, -y) for d, y in a] + list(reversed(a)) + [(0, D)])
    ambang_jendela(w)
    wi = w - 2 * f
    prism([(-D + 0.022, 0), (D - 0.022, 0), (D - 0.012, 0.010), (D - 0.012, tb - 0.010), (D - 0.022, tb), (-D + 0.022, tb), (-D + 0.012, tb - 0.010), (-D + 0.012, 0.010)],
          wi + 0.01, (0, 0, zt), plane='yz', bevel=0, grain=0)
    for z, hi in ((f, zt - f), (zt + tb, h - f - zt - tb)):
        lembar_kaca(wi, hi, 0, z, 0, t=0.008)
        for s in (-1, 1):   # lis kaca dua sisi
            q = [(0, 0.004), (0.016, 0.004), (0.016, 0.010), (0.012, 0.012), (0.004, 0.020), (0, 0.020)]
            bingkai(wi, hi, [(d, s * y) for d, y in q], 0, z)


@asset('jendela_bouven', 'Bouven Krepyak Jati', 'ventilasi', placement='opening', price=380000, styles=['tropis', 'kampung', 'klasik'],
       tags=['ventilasi', 'bouven', 'jati'], effects=dict(comfort=2), thumb_az=24, thumb_el=10)
def jendela_bouven():
    w, h, f = 0.6, 0.4, 0.045
    opening(w, h, 1.95, 0.15)
    a = [(f - 0.012, D), (f - 0.010, D - 0.005), (f, D - 0.012)]
    bingkai(w, h, [(0, -D)] + [(d, -y) for d, y in a] + list(reversed(a)) + [(0, D)])
    wi, hi = w - 2 * f, h - 2 * f
    krepyak(wi + 0.008, f + 0.002, h - f - 0.002, 0, 0, 6, bilah=0.078, t=0.009, sudut=42)
    balok((0.034, 0.020, hi + 0.008), (0, -0.046, f - 0.004), grain=2)
    for s, y in ((-1, -0.056),):
        piramida(0.034, 0.075, 0, h / 2, y, s, 0.007)
    for x in (-wi / 4, wi / 4):
        balok((0.012, 0.012, hi + 0.008), (x, 0.048, f - 0.004), grain=2)


@asset('jendela_geser_alu', 'Jendela Geser Aluminium', 'jendela', placement='opening', price=1650000, styles=['minimalis', 'industrial', 'scandinavian'],
       tags=['jendela', 'geser', 'aluminium'], effects=dict(beauty=2), thumb_az=24, thumb_el=10)
def jendela_geser_alu():
    w, h, m, ts, lap = 1.6, 1.1, 'aluminium', 0.045, 0.045
    opening(w, h, 0.9, 0.15)
    k = kusen_geser(w, h, 0.042, m)
    ambang_jendela(w, m, 0.030, 0.022)
    ws = (2 * k.lx - 0.004 + lap) / 2
    a, b = k.lx - 0.002, k.lx - 0.002 - ws
    z0, z1 = k.dasar + 0.003, k.atas - 0.003
    for y in (-REL, REL):   # rel dan lubang tetes
        balok((2 * k.lx - 0.002, 0.005, 0.003), (0, y, k.dasar - 0.001), 'stainless', bevel=0)
    for x in (-0.5, 0.5):
        balok((0.035, 0.002, 0.006), (x, -D - 0.0002, 0.030), 'plastik_hitam', bevel=0)
    daun_geser(-a, -b, z0, z1, -REL, ts, 0.045, 0.055, m)
    p = daun_geser(b, a, z0, z1, REL, ts, 0.045, 0.055, m)
    muka, xk = REL + 0.018, b + ts / 2
    p += [balok((0.020, 0.012, 0.062), (xk, muka + 0.006, 0.50), 'plastik_hitam', bevel=0.003), pasak(0.011, 0.008, (xk, muka + 0.015, 0.53), 'stainless', 'y', 12),
          tube([(xk, muka + 0.019, 0.53), (xk + 0.004, muka + 0.021, 0.552), (xk + 0.006, muka + 0.026, 0.575)], 0.005, 'stainless', seg=6, radii=[0.006, 0.005, 0.0055])]
    p += [balok((0.018, 0.012, 0.13), (a - ts / 2, muka + 0.006, 0.48), m, bevel=0.004)]
    moving('daun', p, (a, REL, 0), type='slide', axis=(-1, 0, 0), range=(0, round(ws - lap - 0.03, 3)))


@asset('jendela_nako', 'Jendela Nako', 'jendela', placement='opening', price=620000, styles=['kampung', 'tropis'],
       tags=['jendela', 'nako', 'ventilasi'], effects=dict(comfort=2, beauty=1), thumb_az=24, thumb_el=10)
def jendela_nako():
    w, h, f, n, yp = 0.6, 1.1, 0.045, 8, -0.020
    opening(w, h, 0.9, 0.15)
    a = [(f - 0.010, D), (f - 0.008, D - 0.005), (f, D - 0.012)]
    bingkai(w, h, [(0, -D)] + [(d, -y) for d, y in a] + list(reversed(a)) + [(0, D)])
    ambang_jendela(w)
    wi, hi = w - 2 * f, h - 2 * f
    tepi, miring = 0.075, 7   # tepi = jarak poros bilah ujung ke kusen
    jarak = (hi - 2 * tepi) / (n - 1)
    poros = [f + tepi + jarak * i for i in range(n)]
    for s in (-1, 1):   # rel mekanik aluminium pada kedua tiang
        x = s * (wi / 2 - 0.004)
        balok((0.008, 0.032, hi), (x, yp, f), 'aluminium', bevel=0.001, grain=2)
        for i in range(n):
            pasak(0.009, 0.004, (x - s * 0.006, yp, poros[i]), 'aluminium', 'x', 10)
    # tuas penggerak di sisi dalam
    x, z = wi / 2 - 0.004, f + 0.40
    balok((0.006, 0.030, 0.05), (x, yp + 0.030, z - 0.025), 'aluminium', bevel=0.002)
    tube([(x, yp + 0.044, z), (x - 0.002, yp + 0.062, z + 0.02), (x - 0.004, yp + 0.070, z + 0.09)], 0.004, 'aluminium', seg=6, radii=[0.005, 0.004, 0.005])
    # teralis besi di sisi dalam
    for i in range(1, 5):
        cyl(0.005, hi + 0.01, (-wi / 2 + wi / 5 * i, 0.066, f - 0.005), 'baja_hitam', seg=8, bevel=0)
    for z in (f + hi * 0.25, f + hi * 0.75):
        balok((wi + 0.01, 0.004, 0.018), (0, 0.0725, z), 'baja_hitam', bevel=0)
    lk = wi - 0.024
    for i in range(n):
        zc, r = poros[i], math.radians(miring)
        tinggi = jarak + 0.016
        p = [box((lk - 0.004, 0.005, tinggi), (0, 0, -tinggi / 2), 'kaca_bening', bevel=0.001, seg=1)]
        for s in (-1, 1):
            p += [balok((0.012, 0.0095, 0.070), (s * (lk / 2 - 0.004), 0, -0.035), 'aluminium', bevel=0.001)]
        for o in p:
            o.data.transform(Matrix.Translation((0, yp, zc)) @ Matrix.Rotation(-r, 4, 'X') @ Matrix.Translation(o.location))
            o.location = ZERO
        moving(f'bilah_{i + 1}', p, (0, yp, zc), axis=(1, 0, 0), range=(0, -68))


# ---------------------------------------------------------------- roster, railing, kolom

@asset('roster_kawung', 'Roster Kawung', 'roster', placement='opening', price=28000, styles=['tropis', 'industrial', 'minimalis'],
       tags=['roster', 'ventilasi', 'modul'], effects=dict(comfort=1, beauty=1), tri_budget=3000)
def roster_kawung():
    """Empat kelopak tembus bertemu pada kuncup tengah; empat kelopak antar-modul menyambung menjadi kawung."""
    s, t = 0.2, 0.1
    opening(s, s, 1.2, t)
    badan = box((s, t, s), ZERO, 'beton_halus', bevel=0.0012, seg=1)

    def kelopak(p0, p1, lebar, tebal, y=0.0, n=7):
        (xa, za), (xb, zb) = p0, p1
        L, ux, uz = math.dist(p0, p1), (xb - xa) / math.dist(p0, p1), (zb - za) / math.dist(p0, p1)
        q = [(i / n * L, lebar / 2 * math.sin(math.pi * i / n) ** 0.72 if 0 < i < n else 0.0) for i in range(n + 1)]
        pts = q + [(a, -b) for a, b in reversed(q[1:-1])]
        return prism([(xa + a * ux - b * uz, za + a * uz + b * ux) for a, b in pts], tebal, (0, y, 0), 'beton_halus', bevel=0)
    alat = []
    for dx in (-1, 1):
        for dz in (-1, 1):
            def tt(r):
                return dx * r, s / 2 + dz * r
            alat.append(kelopak(tt(0.0165), tt(0.0885), 0.057, t + 0.02))
            alat += [kelopak(tt(0.0115), tt(0.0935), 0.069, 0.016, q * t / 2) for q in (-1, 1)]
    cut(badan, *alat)
    for q in (-1, 1):   # kuncup tengah
        lathe([(0.010, -0.001), (0.0095, 0.002), (0.005, 0.0045), (0, 0.005)], (0, q * t / 2, s / 2), 'beton_halus', seg=12, rot=(-90 * q, 0, 0))


@asset('railing_besi_1m', 'Railing Besi Kawung 1 m', 'railing', price=650000, styles=['tropis', 'industrial', 'klasik'],
       tags=['railing', 'besi', 'modul'], effects=dict(beauty=2), tri_budget=4500)
def railing_besi_1m():
    """Modul 1 m menyambung mulus: tiang di +-0,25, jeruji tiap 0,1."""
    m, y = 'baja_hitam', 0.0
    prism(rounded_rect(0.056, 0.030, 0.012, 3), 1.0, (0, 0, 0), 'kayu_jati', plane='yz', bevel=0).location.z = 0.985
    balok((1.0, 0.030, 0.008), (0, y, 0.963), m, bevel=0, grain=0)
    for z in (0.10, 0.765):
        balok((1.0, 0.020, 0.012), (0, y, z), m, bevel=0, grain=0)
    for x in (-0.25, 0.25):
        balok((0.036, 0.036, 0.957), (x, y, 0.008), m, bevel=0.003, grain=2)
        balok((0.090, 0.090, 0.008), (x, y, 0), m, bevel=0.002)
        for dx in (-1, 1):
            for dy in (-1, 1):
                cyl(0.0055, 0.006, (x + dx * 0.032, y + dy * 0.032, 0.007), 'stainless', seg=6, bevel=0)
    for i in range(10):
        x = -0.45 + 0.1 * i
        if abs(abs(x) - 0.25) > 0.01:
            balok((0.012, 0.012, 0.655), (x, y, 0.111), m, bevel=0.001, grain=2)
            balok((0.022, 0.022, 0.030), (x, y, 0.42), m, bevel=0.006)
    # pita kawung: kelopak lonjong miring berselang
    z0, z1 = 0.777, 0.963
    c = (z1 - z0) / 4
    for i in range(10):
        for j in (0, 1):
            x, z, a = -0.45 + 0.1 * i, z0 + c + 2 * c * j, math.radians(43 * (1 if (i + j) % 2 else -1))
            if abs(abs(x) - 0.25) < 0.01:
                continue
            pts = []
            for q in range(12):
                u, v = 0.062 * math.cos(2 * math.pi * q / 12), 0.024 * math.sin(2 * math.pi * q / 12)
                pts.append((x + u * math.cos(a) - v * math.sin(a), y, z + u * math.sin(a) + v * math.cos(a)))
            tube(pts, 0.0045, m, seg=5, closed=True)
    collider((1.0, 0.08, 1.0))
    for s in (-1, 1):
        snap('ujung_kanan' if s > 0 else 'ujung_kiri', 'railing', (s * 0.5, 0, 0), (s, 0, 0))


@asset('kolom_beton_dekor', 'Kolom Beton Umpak', 'kolom', price=1450000, styles=['klasik', 'tropis'],
       tags=['kolom', 'beton', 'teras'], effects=dict(beauty=4), tri_budget=6000, thumb_az=24, thumb_el=8)
def kolom_beton_dekor():
    """Tinggi 3,0 m: umpak batu, badan beralur 16, leher berkelopak, kepala bertingkat."""
    b, n = 'beton_halus', 16

    def segi8(r):
        return [(r / math.cos(math.pi / 8) * math.cos(math.pi / 4 * i + math.pi / 8), r / math.cos(math.pi / 8) * math.sin(math.pi / 4 * i + math.pi / 8)) for i in range(8)]

    def alur(r, dalam):
        q = []
        for i in range(n):
            for u, d in ((0.0, 0), (0.16, 0), (0.32, 0.72), (0.58, 1.0), (0.84, 0.72)):
                a = 2 * math.pi * (i + u) / n
                q.append(((r - dalam * d) * math.cos(a), (r - dalam * d) * math.sin(a)))
        return q
    box((0.38, 0.38, 0.09), ZERO, 'granit_abu', bevel=0.006)
    loft([(segi8(0.172), 0.088), (segi8(0.172), 0.125), (segi8(0.160), 0.140), (segi8(0.128), 0.335), (segi8(0.128), 0.350), (segi8(0.140), 0.358), (segi8(0.140), 0.385), (segi8(0.130), 0.394)],
         material='granit_abu', smooth=25)
    lathe([(0.100, 0.39), (0.136, 0.392), (0.143, 0.402), (0.143, 0.412), (0.136, 0.424), (0.122, 0.430), (0.120, 0.450), (0.100, 0.455)], material=b, seg=32)
    loft([(alur(0.115, 0), 0.445), (alur(0.115, 0), 0.50), (alur(0.115, 0.011), 0.54), (alur(0.112, 0.011), 1.50), (alur(0.104, 0.010), 2.50), (alur(0.104, 0), 2.54), (alur(0.104, 0), 2.60)],
         material=b, smooth=30)
    lathe([(0.09, 2.585), (0.112, 2.588), (0.119, 2.597), (0.119, 2.607), (0.112, 2.616), (0.106, 2.622), (0.108, 2.66), (0.118, 2.71), (0.138, 2.755), (0.150, 2.775), (0.150, 2.79), (0.10, 2.792)],
          material=b, seg=32)
    for i in range(8):   # kelopak leher
        a = 45 * i
        q = [(-0.026, 0), (0.026, 0), (0.036, 0.045), (0.030, 0.085), (0, 0.118), (-0.030, 0.085), (-0.036, 0.045)]
        o = prism(q, 0.016, ZERO, b, bevel=0.005)
        o.data.transform(Matrix.Translation((0, -0.112, 2.632)) @ Matrix.Rotation(math.radians(19), 4, 'X'))
        o.rotation_euler = (0, 0, math.radians(a))
    box((0.31, 0.31, 0.045), (0, 0, 2.785), b, bevel=0.005)
    box((0.35, 0.35, 0.05), (0, 0, 2.828), b, bevel=0.012, seg=3)
    box((0.38, 0.38, 0.124), (0, 0, 2.876), b, bevel=0.006)
    collider((0.34, 0.34, 3.0))
