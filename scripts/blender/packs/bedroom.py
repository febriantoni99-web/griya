"""Pack bedroom: enam aset wajib. Helper bersama ada di bedroom_lib.py."""
from bedroom_lib import *


def bedding(w, y0, y1, z, rail_x, rail_y, sheet='kain_putih', blanket='kain_hijau', lining='kain_putih', runner=None,
            blanket_y=0.36, drop=0.30, foot=True, seed=1.0):
    """Sprei + selimut. w = lebar kasur, y0/y1 = kaki/kepala kasur, z = permukaan kasur.
    rail_x / rail_y = sisi luar rangka tempat selimut jatuh (rail_y diabaikan bila foot=False)."""
    drape(w / 2 + 0.004, y0 - 0.004, y1, z + 0.007, 0.15, sheet, r=0.035, amp=0.007, wave=0.16, step=0.11, nd=2, hem=0.004,
          wrinkle=0.005, flare=0.0, seed=seed + 20, name='sprei')
    hx = rail_x + 0.016
    by = rail_y - 0.016 if foot else y0 + 0.012
    kw = dict(r=0.05, amp=0.036, wave=0.27, seed=seed)
    drape(hx, by, blanket_y, z + 0.026, drop, blanket, foot=foot, hem=0.012, wrinkle=0.009, name='selimut', **kw)
    ref = by + (0.05 if foot else 0)
    drape(hx + 0.012, blanket_y - 0.24, blanket_y + 0.02, z + 0.044, drop, lining, foot=False, hem=0.02, wrinkle=0.009, yref=ref, name='lipatan', **kw)
    if runner:
        ry = by + 0.24
        drape(hx + 0.01, ry, ry + 0.42, z + 0.036, drop - 0.03, runner, foot=False, hem=0.01, wrinkle=0.009, yref=ref, name='selendang', **kw)


@asset('ranjang_queen_jati', 'Ranjang Queen Jati Kawung', 'ranjang', price=6850000, styles=['tropis', 'klasik'], tags=['tidur', 'jati', 'queen'],
       preview=True, tri_budget=12000, effects=dict(energi=60, kenyamanan=26, comfort=9, beauty=7), clearance=dict(front=0.6, left=0.6, right=0.6))
def ranjang_queen_jati():
    J, yh = 'kayu_jati', 1.045
    # rangka
    for s in (-1, 1):
        box((0.026, 2.03, 0.17), (s * 0.819, 0, 0.17), J, bevel=0.005, seg=1)
        box((0.08, 0.08, 1.12), (s * 0.84, yh, 0), J, bevel=0.008)
        box((0.092, 0.092, 0.02), (s * 0.84, yh, 1.12), J, bevel=0.006, seg=1)
        finial((s * 0.84, yh, 1.14))
        box((0.075, 0.075, 0.345), (s * 0.785, -0.985, 0), J, bevel=0.008, taper=1.0)
        box((0.055, 0.055, 0.02), (s * 0.785, -0.985, 0), J, bevel=0.003, seg=1)
    box((1.60, 0.026, 0.17), (0, -1.022, 0.17), J, bevel=0.005, seg=1)
    box((1.61, 2.0, 0.025), (0, 0, 0.255), 'kayu_pinus', bevel=0)
    box((0.07, 1.96, 0.08), (0, 0, 0.175), J, bevel=0.004, seg=1)
    cyl(0.03, 0.18, (0, 0, 0), J, r2=0.035, seg=12)
    # kepala ranjang: panel tegak, pita kawung, mahkota
    box((1.61, 0.042, 0.07), (0, yh, 0.30), J, bevel=0.004, seg=1)
    box((1.61, 0.042, 0.055), (0, yh, 0.76), J, bevel=0.005, seg=1)
    box((1.61, 0.042, 0.045), (0, yh, 0.965), J, bevel=0.005, seg=1)
    n, pw = 9, 1.60 / 9
    for i in range(n):
        box((pw - 0.008, 0.022, 0.40), (-0.8 + pw * (i + 0.5), yh, 0.365), J, bevel=0.005, seg=1)
    box((1.61, 0.012, 0.40), (0, yh + 0.002, 0.365), 'kayu_walnut', bevel=0)
    box((1.61, 0.022, 0.16), (0, yh + 0.003, 0.81), 'kayu_walnut', bevel=0)
    kawung(1.60, 0.15, 10, 1, (0, yh - 0.0078, 0.815), J, t=0.011)
    xs = [-0.80 + 1.6 * i / 20 for i in range(21)]
    top = [(x, 1.055 + 0.105 * (0.5 + 0.5 * math.cos(math.pi * x / 0.8)) ** 0.8) for x in xs]
    prism([(-0.80, 1.0), (0.80, 1.0)] + top[::-1], 0.034, (0, yh, 0), J, bevel=0.005)
    kawung(0.13, 0.13, 1, 1, (0, yh - 0.0168, 1.01), J, t=0.010)
    tube([(x, yh - 0.012, z + 0.002) for x, z in top], 0.010, J, seg=6)
    # kasur
    box((1.6, 2.0, 0.215), (0, 0.0, 0.28), 'kain_krem', bevel=0.045, seg=3)
    bedding(1.6, -1.0, 1.0, 0.495, 0.832, -1.036, blanket='kain_hijau', runner='kain_batik', blanket_y=0.40)
    for s in (-1, 1):
        pillow(0.66, 0.44, 0.15, (s * 0.415, 0.745, 0.51), rot=(4, 0, s * -3), seed=s * 3.1, dent=0.12)
    bolster(0.92, 0.095, (0, 0.44, 0.522), 'kain_putih', rz=2, seed=2, band='kain_batik')
    for s, k in ((-1, 'kiri'), (1, 'kanan')):
        interact(f'tidur_{k}', ['sleep', 'nap', 'relax'], (s * 0.42, 0.05, 0.535), 0, 'lie', approach=(s * 1.18, 0.05))
    snap('kepala', 'wall-back', (0, yh + 0.045, 0))


@asset('ranjang_single', 'Ranjang Single Pinus', 'ranjang', price=2400000, styles=['scandinavian', 'minimalis'], tags=['tidur', 'single', 'anak'],
       effects=dict(energi=52, kenyamanan=18, comfort=6, beauty=4), clearance=dict(front=0.6, right=0.5))
def ranjang_single():
    P, hw = 'kayu_pinus', 0.51
    for y, h, rail in ((1.03, 0.98, 0.90), (-1.03, 0.60, 0.53)):
        for s in (-1, 1):
            cyl(0.027, h, (s * hw, y, 0), P, seg=16, bevel=0.006)
            sphere(0.029, (s * hw, y, h - 0.002), P, (1, 1, 0.55), seg=12)
        box((2 * hw, 0.03, 0.055), (0, y, rail), P, bevel=0.01, seg=3)
        box((2 * hw, 0.03, 0.06), (0, y, 0.40 if y < 0 else 0.44), P, bevel=0.006)
        z0 = 0.455 if y < 0 else 0.495
        for i in range(8):
            cyl(0.009, rail - z0 + 0.01, (-0.42 + 0.12 * i, y, z0 - 0.003), P, seg=10, bevel=0)
    for s in (-1, 1):
        box((0.024, 2.03, 0.13), (s * 0.487, 0, 0.20), P, bevel=0.005)
        for y in (-0.96, 0.96):
            cyl(0.008, 0.004, (s * 0.501, y, 0.265), 'stainless', seg=10, axis='x', bevel=0.001)
    for y in (-1.01, 1.01):
        box((0.95, 0.024, 0.13), (0, y, 0.20), P, bevel=0.004)
    for i in range(9):
        box((0.95, 0.08, 0.016), (0, -0.88 + 0.22 * i, 0.264), P, bevel=0.002, seg=1)
    box((0.94, 1.98, 0.20), (0, 0, 0.28), 'kain_krem', bevel=0.04, seg=3)
    bedding(0.94, -0.99, 0.99, 0.48, 0.499, 0, blanket='kain_biru', foot=False, blanket_y=0.36, drop=0.27, seed=6)
    pillow(0.62, 0.42, 0.14, (0.0, 0.74, 0.488), 'kain_krem', rot=(4, 0, 3), seed=5, dent=0.12)
    bolster(0.84, 0.085, (-0.33, 0.02, 0.512), 'kain_krem', rz=-3, seed=7, band='kain_biru')
    # pendekatan dari ujung kaki supaya ranjang boleh merapat ke dinding kiri atau kanan
    interact('tidur', ['sleep', 'nap', 'relax'], (0.06, 0.05, 0.515), 0, 'lie', approach=(0, -1.35))
    snap('kepala', 'wall-back', (0, 1.06, 0))


@asset('lemari_2pintu', 'Lemari Pakaian Jati 2 Pintu', 'lemari', price=4750000, styles=['tropis', 'klasik'], tags=['pakaian', 'jati', 'simpan'],
       tri_budget=12000, effects=dict(comfort=3, beauty=5), clearance=dict(front=0.75))
def lemari_2pintu():
    J, w, d, z0, h = 'kayu_jati', 1.10, 0.56, 0.12, 1.80
    yf = -d / 2                      # muka depan badan
    top = z0 + h
    for s in (-1, 1):
        box((0.022, d, h), (s * (w / 2 - 0.011), 0, z0), J, bevel=0.002)
        for y in (yf + 0.035, d / 2 - 0.035):
            box((0.055, 0.055, z0), (s * (w / 2 - 0.04), y, 0), J, bevel=0.004, taper=1.0)
    for z in (z0, top - 0.022):
        box((w - 0.044, d, 0.022), (0, 0, z), J, bevel=0.002)
    box((w - 0.044, 0.008, h - 0.044), (0, d / 2 - 0.006, z0 + 0.022), 'kayu_pinus', bevel=0)
    # plin berlekuk dan lis atas
    n = 16
    apron = [(-w / 2 + 0.06 + (w - 0.12) * i / n, 0.045 + 0.035 * math.sin(math.pi * i / n) ** 0.5) for i in range(n + 1)]
    prism(apron + [(w / 2 - 0.06, z0 + 0.004), (-w / 2 + 0.06, z0 + 0.004)], 0.02, (0, yf + 0.02, 0), J, bevel=0.002)
    for k, (o, zz, t) in enumerate(((0.018, top, 0.02), (0.034, top + 0.02, 0.024), (0.022, top + 0.044, 0.014))):
        box((w + 2 * o, d + 0.024 + 2 * o, t), (0, -0.012, zz), J, bevel=0.005, seg=2)
    # isi: kiri gantungan, kanan rak
    xd = 0.08
    box((0.018, d - 0.05, h - 0.044), (xd, 0.005, z0 + 0.022), J, bevel=0.001, seg=1)
    xl0, xl1, xr0, xr1 = -w / 2 + 0.022, xd - 0.009, xd + 0.009, w / 2 - 0.022
    zi = z0 + 0.022
    box((xl1 - xl0, d - 0.06, 0.018), ((xl0 + xl1) / 2, 0.008, top - 0.30), J, bevel=0.001, seg=1)
    zr = top - 0.36
    cyl(0.011, xl1 - xl0, ((xl0 + xl1) / 2, 0.0, zr), 'stainless', seg=12, axis='x', bevel=0)
    clothes = [('kain_batik', 0.74, 0.25), ('kain_putih', 0.72, 0.42), ('kain_biru', 0.70, 0.24), ('kain_terakota', 0.95, 0.10),
               ('kain_abu', 0.76, 0.45), ('kain_batik', 1.02, 0.12), ('kain_krem', 0.72, 0.24)]
    for i, (m, ln, sl) in enumerate(clothes):
        shirt(xl0 + 0.065 + i * (xl1 - xl0 - 0.13) / (len(clothes) - 1), 0.0, zr, m, ln, 0.40, sl, 0.036, lean=(-5, 4, -3, 6, 2, -4, 3)[i])
    folded(0.30, 0.34, 2, ((xl0 + xl1) / 2 - 0.08, -0.01, top - 0.282), ['kain_krem', 'kain_hijau'], 0.06, seed=2)
    box((0.30, 0.26, 0.11), ((xl0 + xl1) / 2 - 0.06, 0.02, zi), 'rotan', bevel=0.012)
    xr = (xr0 + xr1) / 2
    stacks = [['kain_putih', 'kain_biru', 'kain_putih'], ['kain_abu', 'kain_terakota', 'kain_krem', 'kain_abu'], ['kain_batik', 'kain_krem', 'kain_batik'],
              ['kain_hijau', 'kain_putih', 'kain_hijau', 'kain_krem']]
    for i in range(5):
        z = zi + i * 0.345
        if i:
            box((xr1 - xr0, d - 0.06, 0.018), (xr, 0.008, z - 0.018), J, bevel=0.001, seg=1)
        if i < 4:
            folded(0.27, 0.36, len(stacks[i]), (xr + (-0.05 if i % 2 else 0.05), -0.03, z), stacks[i], 0.045, seed=i)
        else:
            box((0.30, 0.30, 0.15), (xr, -0.01, z), 'rotan', bevel=0.012)
    # daun: engsel di tepi luar, membuka ke depan
    dw, dh, t = w / 2 - 0.003, h - 0.006, 0.024
    for s, nm in ((-1, 'kiri'), (1, 'kanan')):
        x, y = s * (dw / 2 + 0.0015), yf - 0.001 - t / 2
        p = framed_panel(dw, dh, t, (x, y, z0 + 0.003), J, stile=0.075, rails=[(0.56, 0.06), (0.80, 0.06)], panel=[J, J, 'rotan'], inset=0.007)
        p.append(box((dw - 0.166, 0.002, 0.174), (x, y - t / 2 + 0.0062, z0 + 0.623), 'kayu_walnut', bevel=0))
        p.append(kawung(dw - 0.17, 0.165, 2, 1, (x, y - t / 2 + 0.0068, z0 + 0.003 + 0.6275), J, t=0.009))
        hx = s * 0.040
        p += pull((hx, y - t / 2, z0 + 1.04), 0.16, 'z')
        p.append(cyl(0.012, 0.003, (hx, y - t / 2 - 0.001, z0 + 0.90), 'kuningan', seg=12, axis='y', bevel=0.001))
        p.append(box((0.004, 0.002, 0.012), (hx, y - t / 2 - 0.003, z0 + 0.894), 'plastik_hitam', bevel=0))
        for hz in (0.18, 0.92, 1.60):
            p.append(cyl(0.006, 0.07, (s * (w / 2 - 0.001), yf - 0.004, z0 + hz), 'kuningan', seg=8, bevel=0.001))
        moving(f'pintu_{nm}', p, (s * (w / 2 - 0.001), yf - 0.004, z0), axis=(0, 0, 1), range=(0, s * 112))
    collider((w, d + 0.03, top + 0.058), (0, -0.012, 0))
    interact('buka', 'open_door', (0, -0.92, 0), 180, 'stand')
    snap('belakang', 'wall-back', (0, d / 2, 0))
    surface(-w / 2, -d / 2, w / 2, d / 2, top + 0.058)


@asset('nakas_jati', 'Nakas Jati Laci', 'nakas', price=950000, styles=['tropis', 'klasik'], tags=['jati', 'simpan'], tri_budget=6000,
       effects=dict(comfort=1, beauty=3), clearance=dict(front=0.4))
def nakas_jati():
    J, w, d, zb, zt = 'kayu_jati', 0.46, 0.40, 0.15, 0.50
    for s in (-1, 1):
        for y in (-1, 1):
            tapered_leg((s * (w / 2 - 0.045), y * (d / 2 - 0.045), 0), zb + 0.005, 0.021, 0.012, (s * 0.018, y * 0.018))
        box((0.018, d, zt - zb), (s * (w / 2 - 0.009), 0, zb), J, bevel=0.003)
    box((w - 0.034, d, 0.02), (0, 0, zb), J, bevel=0.003)
    box((w - 0.034, d - 0.02, 0.014), (0, 0.01, 0.325), J, bevel=0.002)
    box((w - 0.034, 0.01, zt - zb), (0, d / 2 - 0.008, zb), J, bevel=0.001)
    box((w + 0.03, d + 0.03, 0.022), (0, 0, zt), J, bevel=0.008, seg=3)
    box((w - 0.03, 0.012, 0.012), (0, -d / 2 + 0.012, zt - 0.013), J, bevel=0.002)
    fw, fh, zf = w - 0.042, 0.142, 0.342
    inside = [book(0.15, 0.20, 0.018, (-0.09, 0.0, zf + 0.02), 'plastik_merah', (0, 0, 6)), box((0.10, 0.07, 0.03), (0.10, -0.06, zf + 0.016), 'kayu_walnut', bevel=0.004)]
    inside.append(kawung(fw - 0.03, fh - 0.03, 5, 2, (0, -d / 2 + 0.0035, zf + 0.015), J, t=0.0065))
    drawer('laci', fw, fh, d - 0.04, (0, -d / 2 + 0.003, zf), J, travel=0.24, handle='knob', extra=inside)
    book(0.17, 0.24, 0.026, (-0.07, -0.02, zb + 0.02), 'plastik_biru', (0, 0, 88))
    book(0.15, 0.21, 0.020, (-0.075, -0.02, zb + 0.046), 'kulit_coklat', (0, 0, 96))
    lathe([(0.030, 0), (0.046, 0.012), (0.052, 0.045), (0.044, 0.074), (0.034, 0.084), (0.036, 0.09), (0.030, 0.088), (0.038, 0.07), (0.044, 0.045), (0.036, 0.014), (0, 0.010)],
          (0.125, -0.03, zb + 0.02), 'teraso', seg=20)
    interact('buka', 'read', (0, -0.55, 0), 180, 'stand')
    snap('belakang', 'wall-back', (0, d / 2 + 0.015, 0))
    surface(-w / 2, -d / 2, w / 2, d / 2, zt + 0.022)


@asset('meja_kerja', 'Meja Kerja Oak', 'meja_kerja', price=1850000, styles=['scandinavian', 'minimalis', 'industrial'], tags=['kerja', 'belajar'],
       tri_budget=9000, effects=dict(comfort=3, beauty=4), clearance=dict(front=0.9))
def meja_kerja():
    O, S, w, d, zt = 'kayu_oak', 'baja_hitam', 1.25, 0.60, 0.722
    box((w, d, 0.028), (0, 0, zt), O, bevel=0.006, seg=3)
    # kaki kiri: rangka baja
    xl = -w / 2 + 0.05
    for y in (-d / 2 + 0.05, d / 2 - 0.05):
        box((0.03, 0.03, zt - 0.012), (xl, y, 0.012), S, bevel=0.003)
        cyl(0.017, 0.012, (xl, y, 0), 'karet_hitam', seg=12)
    for z in (0.10, zt - 0.03):
        box((0.028, d - 0.12, 0.028), (xl, 0, z), S, bevel=0.003)
    for y in (d / 2 - 0.05, -d / 2 + 0.05):
        box((0.87, 0.025, 0.03), (xl + 0.42, y, zt - 0.03), S, bevel=0.003)
    box((0.80, 0.014, 0.26), (xl + 0.42, d / 2 - 0.05, zt - 0.30), O, bevel=0.003)
    # kabinet laci kanan
    pw, pd, px, zb = 0.37, d - 0.05, w / 2 - 0.205, 0.10
    for s in (-1, 1):
        box((0.016, pd, zt - zb), (px + s * (pw / 2 - 0.008), 0, zb), O, bevel=0.002)
        for y in (-1, 1):
            cyl(0.014, zb, (px + s * (pw / 2 - 0.04), y * (pd / 2 - 0.05), 0), S, seg=12)
    for z in (zb, zt - 0.016):
        box((pw - 0.03, pd - 0.004, 0.016), (px, 0, z), O, bevel=0.001, seg=1)
    box((pw - 0.03, 0.008, zt - zb), (px, pd / 2 - 0.006, zb), O, bevel=0)
    for i, (z, h) in enumerate(((zb + 0.019, 0.262), (zb + 0.285, 0.155), (zb + 0.444, 0.155))):
        fill = [box((0.22, 0.30, 0.012), (px, 0.0, z + 0.022), 'kertas', bevel=0.001, seg=1)] if i else \
               [box((0.27, 0.012, 0.19), (px, -0.16 + 0.05 * k, z + 0.022), ('kertas', 'plastik_biru', 'kertas', 'plastik_hijau')[k % 4], bevel=0.001, seg=1) for k in range(7)]
        drawer(f'laci_{i + 1}', pw - 0.038, h, pd - 0.03, (px, -pd / 2 - 0.001, z), O, travel=0.32, metal=S, extra=fill)
    # rak kecil di belakang permukaan
    ztop = zt + 0.028
    for x in (-w / 2 + 0.02, w / 2 - 0.02, 0.10):
        box((0.014, 0.17, 0.15), (x, d / 2 - 0.095, ztop), O, bevel=0.002)
    box((w - 0.02, 0.18, 0.016), (0, d / 2 - 0.095, ztop + 0.15), O, bevel=0.003)
    book_row(0.125, d / 2 - 0.095, ztop, [(0.135, 0.024, 'plastik_merah'), (0.125, 0.018, 'plastik_biru'), (0.138, 0.03, 'kulit_coklat'), (0.12, 0.016, 'plastik_hijau'), (0.13, 0.022, 'kulit_hitam')], d=0.115)
    lathe([(0.030, 0), (0.034, 0.003), (0.036, 0.09), (0.032, 0.09), (0.031, 0.008), (0, 0.007)], (0.50, d / 2 - 0.12, ztop), 'teraso', seg=18)
    for k, m in enumerate(('plastik_hitam', 'bunga_kuning', 'plastik_biru')):
        a = 2.1 * k
        tube([(0.50 + 0.008 * math.cos(a), d / 2 - 0.12 + 0.008 * math.sin(a), ztop + 0.009), (0.50 + 0.03 * math.cos(a), d / 2 - 0.12 + 0.03 * math.sin(a), ztop + 0.135)], 0.0035, m, seg=6)
    cyl(0.028, 0.003, (-0.45, d / 2 - 0.045, ztop), S, seg=18, bevel=0.001)
    cx = -0.165                      # tengah ruang lutut
    collider((w, d, 0.20), (0, 0, zt - 0.03))
    collider((pw, pd, zt), (px, 0, 0))
    collider((0.05, d - 0.06, zt), (xl, 0, 0))
    interact('kerja', ['work', 'read'], (cx, -0.52, 0.47), 180, 'sit', approach=(cx, -1.12))
    snap('kursi', 'chair', (cx, -0.52, 0))
    snap('belakang', 'wall-back', (0, d / 2, 0))
    surface(-w / 2, -d / 2, w / 2, d / 2 - 0.19, ztop)
    surface(-w / 2 + 0.01, d / 2 - 0.185, w / 2 - 0.01, d / 2 - 0.005, ztop + 0.166)


def star_base(r=0.30, n=5, z=0.055, material='plastik_hitam', phase=90):
    """Kaki bintang dengan roda ganda untuk kursi putar."""
    lathe([(0.036, z + 0.012), (0.042, z + 0.02), (0.040, z + 0.055), (0.030, z + 0.07), (0, z + 0.07)], ZERO, material, seg=20)
    for i in range(n):
        a = math.radians(phase + 360 * i / n)
        c, s, dg = math.cos(a), math.sin(a), math.degrees(a)
        pts = [(c * q, s * q, z + zz) for q, zz in ((0.02, 0.045), (0.12, 0.038), (0.22, 0.022), (r, 0.012))]
        tube(pts, 0.016, material, seg=8, radii=[0.022, 0.019, 0.015, 0.012])
        cyl(0.006, 0.02, (c * r, s * r, z - 0.012), 'krom', seg=8, bevel=0)
        for k in (-1, 1):
            cyl(0.026, 0.016, (c * r - s * 0.013 * k, s * r + c * 0.013 * k, 0.026), 'karet_hitam', seg=14, axis='y', rot=(0, 0, dg), bevel=0.004)
        box((0.044, 0.012, 0.03), (c * r, s * r, 0.024), material, bevel=0.003, seg=1, rot=(0, 0, dg))


@asset('kursi_kerja', 'Kursi Kerja Putar', 'kursi', price=1250000, styles=['minimalis', 'industrial'], tags=['duduk', 'kerja'], tri_budget=8000,
       effects=dict(kenyamanan=14, comfort=4, beauty=2), clearance=dict(front=0.4))
def kursi_kerja():
    K = 'plastik_hitam'
    star_base()
    cyl(0.026, 0.16, (0, 0, 0.115), K, seg=16)
    cyl(0.014, 0.10, (0, 0, 0.27), 'krom', seg=14, bevel=0)
    box((0.17, 0.20, 0.04), (0, 0.01, 0.355), K, bevel=0.01)
    tube([(0.05, 0.0, 0.372), (0.24, -0.01, 0.366)], 0.006, 'stainless', seg=8)
    box((0.05, 0.022, 0.012), (0.255, -0.01, 0.360), K, bevel=0.005)

    def seat(x, y, z):               # tepi depan melandai, sisi sedikit naik
        return x, y, z - 0.030 * max(0, (-y - 0.10) / 0.14) ** 2 + 0.25 * x * x
    pad(0.47, 0.46, 0.026, 0.09, 0.01, 0.0, (0, -0.01, 0.388), K, shape=seat)
    pad(0.50, 0.49, 0.072, 0.10, 0.026, 0.008, (0, -0.01, 0.408), 'kain_abu', shape=seat, piping=K)

    def back(x, y, z):               # y = tinggi, z = arah depan; memeluk punggung + tonjolan pinggang
        return x * (1 - 0.10 * max(0, y / 0.28) ** 2), y, z + 0.9 * x * x + 0.026 * math.exp(-((y + 0.13) / 0.11) ** 2)
    tilt = (99, 0, 0)
    pad(0.45, 0.56, 0.022, 0.12, 0.009, 0.0, (0, 0.272, 0.875), K, rot=tilt, shape=back)
    pad(0.43, 0.54, 0.046, 0.11, 0.018, 0.006, (0, 0.254, 0.875), 'kain_abu', rot=tilt, shape=back, piping=K)
    box((0.07, 0.02, 0.20), (0, 0.262, 0.66), K, bevel=0.006, rot=(-9, 0, 0))
    tube(smooth_path([(0, 0.08, 0.372), (0, 0.22, 0.378), (0, 0.295, 0.45), (0, 0.292, 0.62), (0, 0.305, 0.80)], 4), 0.017, K, seg=10)
    for s in (-1, 1):
        tube(smooth_path([(s * 0.17, 0.02, 0.385), (s * 0.262, 0.02, 0.40), (s * 0.292, 0.02, 0.47), (s * 0.292, 0.02, 0.645)], 4), 0.013, K, seg=8)
        cushion((0.075, 0.25, 0.032), (s * 0.288, -0.005, 0.64), K, puff=0.15, edge=0.013, seg=4)
    collider((0.56, 0.56, 1.10), (0, 0.02, 0))
    interact('duduk', ['sit', 'work', 'read'], (0, 0.0, 0.47), 0, 'sit', approach=(0.62, 0))
