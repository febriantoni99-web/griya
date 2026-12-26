"""Pack dapur & ruang makan, gelombang 1. Helper ada di kitchen_lib.py."""
from griya import *
from kitchen_lib import *

STAND = -0.57   # titik berdiri di depan meja dapur (bibir -0,30 + radius badan + jarak)


# ================================================================ kabinet modular

@asset('kabinet_bawah_60', 'Kabinet Bawah 60 cm', 'kabinet_dapur', price=1850000, styles=['minimalis', 'scandinavian'],
       tags=['dapur', 'modular', 'penyimpanan'], effects=dict(comfort=1, beauty=2), clearance=dict(front=0.7))
def kabinet_bawah_60():
    w = 0.60
    base_module(w)

    def sendok(x, z):
        out = [box((0.006, 0.36, 0.035), (x + k, -0.03, z), 'kayu_putih', bevel=0) for k in (-0.09, 0.09)]
        for i in range(5):
            out.append(box((0.016, 0.17, 0.004), (x - 0.055 + i * 0.027, -0.04, z), 'stainless', bevel=0.0015, seg=1))
        out.append(box((0.03, 0.24, 0.012), (x + 0.16, -0.03, z), 'kayu_jati', bevel=0.004, seg=1))
        return out
    drawer(w, DRAWER_Z, 0.812, inside=sendok)
    door_pair(w, KICK + 0.004, DRAWER_Z - GAP)
    pot(-0.13, 0.05, KICK + 0.018, 0.105, 0.12)
    plates(0.15, 0.04, KICK + 0.018, 0.105, 7)
    bowl(-0.15, 0.05, 0.376, 0.075, 0.06, 'keramik_putih')
    bowl(-0.15, 0.05, 0.390, 0.075, 0.06, 'keramik_putih')
    tub(0.17, 0.13, 0.08, 0.13, 0.05, 0.376)
    surface(-w / 2, FRONT + 0.01, w / 2, BACK, TOP)
    collider((w, 0.60, TOP))


@asset('kabinet_wastafel_80', 'Kabinet Wastafel Cuci Piring 80 cm', 'bak_cuci', price=3450000, styles=['minimalis', 'scandinavian'],
       tags=['dapur', 'modular', 'cuci_piring'], preview=True, utilities=dict(water=True, drain=True),
       effects=dict(kebersihan=6, comfort=2, beauty=2), clearance=dict(front=0.7))
def kabinet_wastafel_80():
    w, bx, cy = 0.80, -0.13, -0.025
    hole = sink(0, cy, 0.72, 0.44, bx, 0.40, 0.35, ridges=8)
    base_module(w, shelves=(), hole=hole)
    faucet(bx, 0.245)
    p_trap(bx, cy, TOP - 0.19)
    for x, m in ((bx - 0.05, 'plastik_merah'), (bx + 0.05, 'plastik_biru')):     # selang air
        tube([(x, 0.285, 0.46), (x, 0.25, 0.50), (x, 0.245, 0.62), (bx + (x - bx) * 0.3, 0.245, 0.82)], 0.007, 'aluminium', 8)
        cyl(0.012, 0.03, (x, 0.275, 0.46), 'kuningan', 10, axis='y')
        box((0.03, 0.008, 0.01), (x, 0.255, 0.468), m, bevel=0.002, seg=1)
    false_front(w, DRAWER_Z, 0.812)
    door_pair(w, KICK + 0.004, DRAWER_Z - GAP)
    bottle(0.24, 0.05, KICK + 0.018, 0.04, 0.25, 'plastik_hijau', 'plastik_putih')
    bottle(0.14, 0.09, KICK + 0.018, 0.035, 0.22, 'plastik_putih', 'plastik_merah')
    surface(0.10, -0.19, 0.33, 0.14, TOP + 0.0075)
    collider((w, 0.60, TOP))
    collider((0.10, 0.22, 0.34), (bx, 0.165, TOP))
    interact('cuci', ['wash_dishes', 'wash_hands'], (bx, STAND, 0), 180, 'stand')


@asset('kabinet_kompor_80', 'Kabinet Kompor Tanam 2 Tungku 80 cm', 'kompor', price=4250000, styles=['minimalis', 'scandinavian'],
       tags=['dapur', 'modular', 'memasak'], utilities=dict(watts=5), effects=dict(lapar=10, comfort=2, beauty=2), clearance=dict(front=0.7))
def kabinet_kompor_80():
    w = 0.80
    base_module(w, shelves=())
    # kompor tanam: rangka baja tipis, kaca hitam, dua tungku, kenop tengah depan
    prism(rounded_rect(0.70, 0.42, 0.02, 4, (0, -0.005)), 0.004, (0, 0, TOP), 'stainless', plane='xy', bevel=0.001)
    prism(rounded_rect(0.688, 0.408, 0.016, 4, (0, -0.005)), 0.0055, (0, 0, TOP + 0.003), 'marmer_hitam', plane='xy', bevel=0.0018)
    zt = TOP + 0.0085
    for s in (-1, 1):
        burner(s * 0.19, 0.035, zt)
        knob(s * 0.045, -0.155, zt)
        surface(s * 0.19 - 0.10, -0.065, s * 0.19 + 0.10, 0.135, zt + 0.040)
        cyl(0.003, 0.012, (s * 0.19 - 0.055, 0.035, zt + 0.002), 'keramik_putih', 6, bevel=0)      # pemantik
    box((0.64, 0.37, 0.05), (0, -0.005, TOP - TOP_T - 0.05), 'aluminium', bevel=0.004, seg=1)          # kotak bawah kompor
    out = gas_cylinder(-0.18, 0.03, KICK + 0.018)
    tube(flex([out, (out[0] + 0.05, out[1], out[2]), (out[0] + 0.10, out[1] + 0.05, out[2] - 0.04), (out[0] + 0.15, out[1] + 0.09, out[2] + 0.02), (out[0] + 0.15, out[1] + 0.09, 0.78)], 3), 0.0085, 'karet_hitam', 8)
    pot(0.20, -0.02, KICK + 0.018, 0.115, 0.15)
    false_front(w, DRAWER_Z, 0.812)
    door_pair(w, KICK + 0.004, DRAWER_Z - GAP)
    collider((w, 0.60, TOP + 0.05))
    interact('masak', 'cook', (0, STAND, 0), 180, 'stand')


@asset('kabinet_atas_60', 'Kabinet Atas 60 cm', 'kabinet_dapur', placement='wall', price=1250000, styles=['minimalis', 'scandinavian'],
       tags=['dapur', 'modular', 'penyimpanan', 'pasang:1.45'], effects=dict(comfort=1, beauty=2))
def kabinet_atas_60():
    w = 0.60
    wall_module(w)
    door_pair(w, 0.0015, 0.6985, face=WALL_FACE, pull_at='bottom')
    plates(-0.14, -0.15, 0.018, 0.10, 6)
    bowl(0.03, -0.15, 0.018, 0.06, 0.05)
    for i in range(3):
        cup(0.13 + (i % 2) * 0.085, -0.11 - (i // 2) * 0.09, 0.018)
    for i, m in enumerate(('kayu_jati', 'keramik_putih', 'kuningan')):          # toples bumbu
        x = -0.19 + i * 0.11
        cyl(0.042, 0.11, (x, -0.14, 0.356), 'kaca_buram', 16, 0.004)
        cyl(0.036, 0.075, (x, -0.14, 0.361), ('kopi', 'kertas')[1] if i == 1 else 'tanah' if i == 0 else 'pasir', 12, 0)
        cyl(0.044, 0.016, (x, -0.14, 0.466), m, 16, 0.003)


# ================================================================ kulkas

@asset('kulkas_2pintu', 'Kulkas 2 Pintu', 'kulkas', price=4650000, styles=['minimalis', 'industrial'], tags=['dapur', 'elektronik', 'makanan'],
       preview=True, utilities=dict(watts=120), effects=dict(lapar=8, comfort=2, beauty=1), clearance=dict(front=0.75))
def kulkas_2pintu():
    w, yb, yf, face = 0.62, 0.33, -0.25, -0.315        # punggung, muka badan, muka pintu
    zf0, zf1, zz0, zz1 = 0.10, 1.10, 1.165, 1.655     # rongga kulkas, rongga freezer
    cw, cy1 = 0.53, 0.27
    shell = box((w, yb - yf, 1.655), (0, (yb + yf) / 2, 0.045), 'aluminium', bevel=0.010, seg=2)
    cut(shell, *[box((cw, cy1 - yf + 0.05, b - a), (0, (cy1 + yf - 0.05) / 2, a), bevel=0) for a, b in ((zf0, zf1), (zz0, zz1))])
    uv_box(shell.data)
    t = 0.006
    for a, b in ((zf0, zf1), (zz0, zz1)):              # pelapis dalam putih
        d, yc = cy1 - yf - 0.002, (cy1 + yf) / 2 + 0.001
        for s in (-1, 1):
            box((t, d, b - a), (s * (cw - t) / 2, yc, a), 'plastik_putih', bevel=0)
        for z in (a, b - t):
            box((cw - 2 * t, d, t), (0, yc, z), 'plastik_putih', bevel=0)
        box((cw - 2 * t, t, b - a - 2 * t), (0, cy1 - t / 2, a + t), 'plastik_putih', bevel=0)
        for s in (-1, 1):                               # karet
            box((0.012, 0.008, b - a + 0.03), (s * (cw / 2 + 0.010), yf - 0.002, a - 0.015), 'karet_hitam', bevel=0)
        for z in (a - 0.016, b + 0.004):
            box((cw + 0.032, 0.008, 0.012), (0, yf - 0.002, z), 'karet_hitam', bevel=0)
    box((w - 0.03, 0.52, 0.05), (0, 0.05, 0.012), 'plastik_hitam', bevel=0.004)
    for sx in (-1, 1):
        for y in (-0.17, 0.27):
            cyl(0.018, 0.014, (sx * 0.25, y, 0), 'karet_hitam', 12)
    box((0.50, 0.012, 1.1), (0, yb - 0.003, 0.30), 'plastik_hitam', bevel=0.003, seg=1)     # kondensor belakang
    for i in range(9):
        box((0.44, 0.006, 0.012), (0, yb + 0.002, 0.40 + i * 0.105), 'baja_hitam', bevel=0)
    ys0, ys1 = yf + 0.125, cy1 - 0.01
    yc, iw = (ys0 + ys1) / 2, cw - 0.016
    for z in (0.36, 0.60, 0.85, 1.40):                  # rak kaca berbingkai
        box((iw, ys1 - ys0, 0.006), (0, yc, z), 'kaca_bening', bevel=0)
        box((iw, 0.012, 0.014), (0, ys0, z - 0.004), 'plastik_putih', bevel=0.003, seg=1)
    # laci sayur
    box((iw - 0.02, ys1 - ys0 - 0.02, 0.19), (0, yc + 0.01, zf0 + 0.010), 'kaca_buram', bevel=0.010)
    box((iw - 0.02, 0.014, 0.05), (0, ys0 + 0.012, zf0 + 0.155), 'plastik_putih', bevel=0.004)
    for i, (x, m) in enumerate(((-0.16, 'daun_hijau'), (-0.05, 'daun_muda'), (0.07, 'plastik_merah'), (0.17, 'daun_hijau'))):
        sphere(0.055, (x, ys0 + 0.10 + 0.05 * (i % 2), zf0 + 0.075), m, (1, 1.1, 0.85), 10)
    # isi rak
    pot(-0.13, 0.06, 0.366, 0.095, 0.10)
    sphere(0.085, (0.12, 0.06, 0.366 + 0.080), 'daun_tua', (1.15, 1, 0.95), 16)               # semangka
    tub(0.18, 0.14, 0.07, -0.14, 0.03, 0.606, lid='plastik_hijau')
    tub(0.18, 0.14, 0.07, -0.14, 0.03, 0.677, lid='plastik_merah')
    bowl(0.10, 0.04, 0.606, 0.085, 0.065, 'keramik_putih')
    for i in range(5):
        a = i * 1.257
        sphere(0.030, (0.10 + 0.036 * math.cos(a), 0.04 + 0.036 * math.sin(a), 0.606 + 0.055), 'bunga_kuning', (1, 1, 1.05), 8)
    bottle(-0.19, 0.08, 0.856, 0.032, 0.21, 'plastik_merah', 'plastik_putih')
    bottle(-0.11, 0.09, 0.856, 0.032, 0.21, 'daun_hijau', 'plastik_putih')
    tub(0.20, 0.15, 0.09, 0.10, 0.05, 0.856)
    tub(0.17, 0.15, 0.06, -0.13, 0.04, zz0 + 0.006, 'kaca_buram', 'plastik_biru')
    tub(0.20, 0.17, 0.10, 0.12, 0.04, zz0 + 0.006, 'plastik_putih', 'plastik_merah')
    tub(0.24, 0.17, 0.08, -0.08, 0.05, 1.406, 'kaca_buram', 'plastik_putih')

    def daun(name, z0, z1, bins, hz, hl):
        dh, yi = z1 - z0, yf - 0.006
        parts = [box((w - 0.002, yi - face, dh), (0, (yi + face) / 2, z0), 'aluminium', bevel=0.012, seg=3, grain=2)]
        parts.append(box((cw - 0.03, 0.016, dh - 0.10), (0, yi + 0.006, z0 + 0.05), 'plastik_putih', bevel=0.005, seg=1))
        for z, items in bins:                            # rak pintu, sisanya di depan rak dalam
            parts.append(box((cw - 0.05, 0.088, 0.008), (0, yi + 0.056, z), 'plastik_putih', bevel=0))
            parts.append(box((cw - 0.05, 0.005, 0.065), (0, yi + 0.098, z), 'kaca_buram', bevel=0))
            parts += [box((0.005, 0.088, 0.065), (s * (cw / 2 - 0.0275), yi + 0.056, z), 'kaca_buram', bevel=0) for s in (-1, 1)]
            for x, r, h, m, c in items:
                parts += bottle(x, yi + 0.055, z + 0.008, r, h, m, c, 10)
        # tarikan vertikal pipih
        x = -w / 2 + 0.045
        parts.append(box((0.020, 0.012, hl), (x, face - 0.029, hz), 'krom', bevel=0.005, grain=2))
        for z in (hz + 0.02, hz + hl - 0.04):
            parts.append(box((0.016, 0.026, 0.022), (x, face - 0.012, z), 'krom', bevel=0.003, seg=1))
        if name == 'pintu_bawah':                       # catatan belanja + magnet
            parts.append(box((0.085, 0.0012, 0.115), (0.10, face - 0.0006, 0.80), 'kertas', bevel=0, rot=(0, 3, 0)))
            parts.append(cyl(0.011, 0.007, (0.106, face - 0.004, 0.905), 'plastik_merah', 12, axis='y'))
            parts += [box((0.055 - 0.012 * (i % 2), 0.0006, 0.003), (0.095 + 0.0045, face - 0.0015, 0.88 - i * 0.016), 'plastik_hitam', bevel=0, rot=(0, 3, 0)) for i in range(4)]
        moving(name, parts, (w / 2 - 0.004, face, z0), axis=(0, 0, 1), range=(0, 110))
    daun('pintu_bawah', 0.072, 1.128, ((0.17, ((-0.16, 0.036, 0.27, 'plastik_putih', 'plastik_biru'), (-0.07, 0.036, 0.27, 'air', 'plastik_biru'), (0.05, 0.034, 0.24, 'plastik_merah', 'plastik_hitam'))),
                                      (0.55, ((-0.15, 0.028, 0.17, 'kayu_mahoni', 'plastik_merah'), (-0.07, 0.028, 0.16, 'bunga_kuning', 'plastik_hijau'), (0.10, 0.030, 0.12, 'kaca_buram', 'kuningan'))),
                                      (0.84, ((-0.10, 0.026, 0.11, 'kaca_buram', 'plastik_merah'), (0.0, 0.026, 0.11, 'bunga_kuning', 'kuningan')))), 0.66, 0.42)
    daun('pintu_atas', 1.136, 1.698, ((1.22, ()), (1.43, ())), 1.17, 0.26)
    collider((w, yb - face, 1.70), (0, (yb + face) / 2, 0))
    interact('ambil', 'get_food', (0, -0.72, 0), 180, 'stand')
    snap('belakang', 'wall-back', (0, 0.34, 0))


# ================================================================ meja & kursi makan

@asset('meja_makan_4', 'Meja Makan Jati 4 Kursi', 'meja_makan', price=3200000, styles=['tropis', 'klasik'], tags=['makan', 'jati'],
       effects=dict(comfort=3, beauty=4), clearance=dict(front=0.6, back=0.6))
def meja_makan_4():
    L, D, H, t = 1.30, 0.80, 0.75, 0.032
    m, eb = 'kayu_jati', 0.085                           # eb = lebar papan ujung
    n, pw = 5, D / 5
    for i in range(n):
        box((L - 2 * eb, pw, t), (0, -D / 2 + pw * (i + 0.5), H - t), m, bevel=0.0022, grain=0)
    for s in (-1, 1):
        box((eb, D, t), (s * (L - eb) / 2, 0, H - t), m, bevel=0.005, seg=3, grain=1)
        for i in range(n):                                 # pasak papan ujung
            cyl(0.006, 0.004, (s * (L - eb * 1.0) / 2, -D / 2 + pw * (i + 0.5), H - 0.0032), 'kayu_walnut', 10, 0.0008)
    lx, ly, lt, zl = L / 2 - 0.085, D / 2 - 0.075, 0.072, H - t
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((lt * 0.62, lt * 0.62, zl - 0.12), (sx * lx, sy * ly, 0), m, bevel=0.005, seg=3, taper=1 / 0.62, grain=2)
            box((lt, lt, 0.12), (sx * lx, sy * ly, zl - 0.12), m, bevel=0.005, seg=2, grain=2)
            for z in (zl - 0.085, zl - 0.035):           # pasak purus
                peg(sx * lx, sy * (ly + lt / 2 - 0.005), z, 'y', m='kayu_walnut')
                peg(sx * (lx + lt / 2 - 0.005), sy * ly, z, 'x', m='kayu_walnut')
            box((0.10, 0.018, 0.05), (sx * (lx - 0.055), sy * (ly - 0.055), zl - 0.07), m, bevel=0.003, rot=(0, 0, -45 * sx * sy), grain=0)   # siku penguat
    for s in (-1, 1):
        box((2 * lx - lt + 0.004, 0.024, 0.085), (0, s * (ly + 0.012), zl - 0.10 + 0.015), m, bevel=0.004, grain=0)
        box((0.024, 2 * ly - lt + 0.004, 0.085), (s * (lx + 0.012), 0, zl - 0.10 + 0.015), m, bevel=0.004, grain=1)
    for x in (-0.24, 0.24):
        box((0.06, 2 * ly, 0.028), (x, 0, zl - 0.028), m, bevel=0.003, grain=1)
    surface(-L / 2 + 0.02, -D / 2 + 0.02, L / 2 - 0.02, D / 2 - 0.02, H)
    # hanya daun meja dan kaki yang menabrak, supaya kursi bisa masuk ke kolong
    collider((L, D, 0.11), (0, 0, H - 0.11))
    for sx in (-1, 1):
        for sy in (-1, 1):
            collider((lt, lt, H - 0.11), (sx * lx, sy * ly, 0))


@asset('kursi_makan_jati', 'Kursi Makan Jati', 'kursi_makan', price=725000, styles=['tropis', 'klasik'], tags=['makan', 'duduk', 'jati'],
       tri_budget=6000, effects=dict(kenyamanan=8, comfort=2, beauty=2))
def kursi_makan_jati():
    m, hx, lean = 'kayu_jati', 0.188, 11
    # kaki belakang menerus menjadi tiang sandaran
    side = [(0.000, 0.238, 0.026), (0.20, 0.208, 0.034), (0.40, 0.193, 0.040), (0.50, 0.194, 0.040), (0.62, 0.212, 0.034), (0.76, 0.238, 0.028), (0.885, 0.264, 0.022)]
    prof = [(y - t / 2, z) for z, y, t in side] + [(y + t / 2, z) for z, y, t in reversed(side)]
    for s in (-1, 1):
        prism(prof, 0.032, (s * hx, 0, 0), m, plane='yz', bevel=0.005, grain=2, smooth=50)
        box((0.026, 0.026, 0.425), (s * hx, -0.195, 0), m, bevel=0.004, seg=2, taper=1.42, grain=2)
        box((0.020, 0.37, 0.055), (s * hx, -0.001, 0.368), m, bevel=0.003, grain=1)          # ambang samping
        box((0.016, 0.375, 0.026), (s * hx, 0.004, 0.17), m, bevel=0.004, grain=1)           # palang samping
        for z in (0.383, 0.408):
            peg(s * (hx + 0.0135), -0.195, z, 'x', 0.004, 'kayu_walnut')
            peg(s * (hx + 0.0115), 0.193, z, 'x', 0.004, 'kayu_walnut')
    box((2 * hx - 0.03, 0.020, 0.055), (0, -0.195, 0.368), m, bevel=0.003, grain=0)
    box((2 * hx - 0.03, 0.020, 0.055), (0, 0.193, 0.368), m, bevel=0.003, grain=0)
    box((2 * hx - 0.01, 0.016, 0.026), (0, 0.004, 0.17), m, bevel=0.004, grain=0)
    scoop_seat(0.44, 0.425, 0.026, (0, -0.026, 0.424), m, 0.009)
    # sandaran: dua bilah lengkung + lima jeruji
    curved_rail(2 * hx - 0.022, 0.018, 0.045, 0.022, (0, 0.200, 0.545), m, lean)
    curved_rail(2 * hx + 0.030, 0.022, 0.085, 0.024, (0, 0.243, 0.795), m, lean, n=10, bevel=0.006)
    for i in range(5):
        x = (i - 2) * 0.062
        y = 0.022 * (1 - (x / (hx - 0.011)) ** 2)
        box((0.024, 0.010, 0.225), (x, 0.207 + y, 0.582), m, bevel=0.003, rot=(-lean, 0, 0), grain=2)
    interact('duduk', ['sit', 'eat'], (0, -0.02, 0.442), 0, 'sit', approach=(0, 0.56))
    collider((0.44, 0.46, 0.45), (0, -0.005, 0))
    collider((0.42, 0.09, 0.44), (0, 0.235, 0.45))


# ================================================================ dispenser galon

@asset('dispenser_galon', 'Dispenser Galon', 'dispenser', price=895000, styles=['kampung', 'minimalis'], tags=['dapur', 'elektronik', 'minum'],
       utilities=dict(watts=350), effects=dict(lapar=2, kenyamanan=2, comfort=1), clearance=dict(front=0.6))
def dispenser_galon():
    w, d, h = 0.31, 0.33, 0.93
    f = -d / 2
    body = prism(rounded_rect(w, d, 0.035, 5), h - 0.03, (0, 0, 0.03), 'plastik_putih', plane='xy', bevel=0.010, grain=2)
    cut(body, prism(rounded_rect(0.24, 0.23, 0.02, 4), 0.20, (0, f, 0.695), plane='xz', bevel=0, material='plastik_putih'),
        box((0.236, 0.26, 0.42), (0, f + 0.03, 0.085), 'plastik_putih', bevel=0))
    uv_box(body.data, 2)
    box((w - 0.03, d - 0.03, 0.032), (0, 0, 0.008), 'plastik_hitam', bevel=0.004)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(0.014, 0.010, (sx * 0.11, sy * 0.12, 0), 'karet_hitam', 10)
    # ceruk keran
    box((0.236, 0.004, 0.226), (0, f + 0.098, 0.582), 'plastik_hitam', bevel=0)
    for x, c in ((-0.055, 'plastik_merah'), (0.055, 'plastik_biru')):
        cyl(0.013, 0.045, (x, f + 0.076, 0.745), 'plastik_putih', 14, axis='y')
        lathe([(0, 0), (0.010, 0), (0.011, 0.018), (0.017, 0.024), (0.017, 0.050), (0.012, 0.056), (0, 0.056)], (x, f + 0.050, 0.712), 'plastik_putih', 16)
        box((0.022, 0.034, 0.010), (x, f + 0.036, 0.764), c, bevel=0.004, rot=(-14, 0, 0))
        cyl(0.004, 0.004, (x, f + 0.0005, 0.845), 'lampu_hangat' if x < 0 else 'plastik_hijau', 10, 0, axis='y')
    box((0.10, 0.003, 0.018), (0, f - 0.0005, 0.872), 'plastik_biru', bevel=0.001, seg=1)
    # baki tetes berkisi
    box((0.225, 0.115, 0.016), (0, f + 0.044, 0.581), 'plastik_putih', bevel=0.005)
    box((0.195, 0.090, 0.003), (0, f + 0.042, 0.5955), 'plastik_hitam', bevel=0)
    for i in range(9):
        box((0.006, 0.088, 0.003), (-0.088 + i * 0.022, f + 0.042, 0.598), 'aluminium', bevel=0)
    # lemari bawah berisi gelas
    box((0.235, 0.10, 0.004), (0, f + 0.09, 0.30), 'plastik_putih', bevel=0)
    for i in range(3):
        cup(-0.075 + i * 0.075, f + 0.09, 0.304)
    dz0, dz1 = 0.080, 0.510
    parts = [box((0.262, 0.016, dz1 - dz0), (0, f - 0.009, dz0), 'plastik_putih', bevel=0.006, seg=2, grain=2),
             box((0.200, 0.004, 0.30), (0, f - 0.0175, dz0 + 0.035), 'plastik_putih', bevel=0.0018, seg=1),
             box((0.070, 0.010, 0.016), (-0.075, f - 0.019, dz1 - 0.055), 'plastik_biru', bevel=0.004)]
    moving('pintu', parts, (0.131, f - 0.017, dz0), axis=(0, 0, 1), range=(0, 105))
    # galon terbalik
    lathe([(0.075, 0), (0.098, 0), (0.102, 0.006), (0.094, 0.020), (0.060, 0.026), (0.048, 0.020), (0.046, 0.004)], (0, 0, h - 0.002), 'plastik_biru', 28)
    g = [(0, 0.004), (0.030, 0.004), (0.031, 0.030), (0.050, 0.044), (0.098, 0.064), (0.124, 0.084), (0.134, 0.108)]
    for z in (0.132, 0.180, 0.228, 0.276):
        g += [(0.134, z), (0.128, z + 0.008), (0.128, z + 0.016), (0.134, z + 0.024)]
    g += [(0.134, 0.340), (0.128, 0.358), (0.112, 0.368), (0.090, 0.370), (0.082, 0.362), (0, 0.358)]
    lathe(g, (0, 0, h), 'air', 32, smooth=50, name='galon')
    collider((w, d, 1.30))
    interact('minum', 'drink', (0, -0.56, 0), 180, 'stand')
    snap('belakang', 'wall-back', (0, d / 2, 0))


# ================================================================ benda meja & lantai

@asset('rice_cooker', 'Rice Cooker', 'alat_masak', placement='surface', price=385000, styles=['kampung', 'minimalis'], tags=['dapur', 'elektronik', 'memasak'],
       tri_budget=3000, utilities=dict(watts=350), effects=dict(lapar=4, comfort=1))
def rice_cooker():
    P = 'plastik_putih'
    lathe([(0, 0), (0.098, 0), (0.104, 0.006), (0.106, 0.018)], (0, 0, 0), 'plastik_hitam', 24)
    lathe([(0.100, 0.014), (0.112, 0.016), (0.124, 0.030), (0.130, 0.060), (0.131, 0.130), (0.128, 0.160), (0.124, 0.170), (0.112, 0.170), (0.110, 0.164)], (0, 0, 0), P, 28)
    lathe([(0.1290, 0.143), (0.1340, 0.145), (0.1330, 0.161), (0.1260, 0.163)], (0, 0, 0), 'krom', 28)
    lathe([(0.114, 0.166), (0.114, 0.1705), (0.108, 0.1705), (0.105, 0.130), (0.092, 0.128), (0.05, 0.138), (0, 0.142)], (0, 0, 0), 'aluminium', 24)     # panci dalam
    lathe([(0.105, 0.129), (0.088, 0.137), (0.045, 0.146), (0, 0.149)], (0, 0, 0), 'bunga_putih', 18)                                                    # nasi
    # panel depan: tuas + lampu
    box((0.084, 0.020, 0.076), (0, -0.126, 0.040), 'plastik_hitam', bevel=0.007, seg=3)
    box((0.030, 0.014, 0.012), (0, -0.140, 0.052), 'plastik_merah', bevel=0.004)
    for x, m in ((-0.018, 'lampu_hangat'), (0.018, 'plastik_hijau')):
        cyl(0.0045, 0.004, (x, -0.1365, 0.094), m, 10, 0, axis='y')
    for s in (-1, 1):
        box((0.026, 0.060, 0.016), (s * 0.140, 0, 0.128), 'plastik_hitam', bevel=0.006)
    box((0.07, 0.022, 0.026), (0, 0.133, 0.1405), P, bevel=0.005)                                       # dudukan engsel
    parts = [lathe([(0, 0.172), (0.118, 0.172), (0.1275, 0.174), (0.1285, 0.182), (0.120, 0.196), (0.090, 0.212), (0.045, 0.221), (0, 0.223)], (0, 0, 0), P, 28),
             lathe([(0, 0.219), (0.021, 0.219), (0.019, 0.229), (0.012, 0.230), (0.010, 0.226), (0, 0.226)], (0, 0.045, 0), 'plastik_hitam', 14),
             tube([(-0.052, -0.045, 0.214), (-0.052, -0.050, 0.236), (-0.040, -0.052, 0.244), (0.040, -0.052, 0.244), (0.052, -0.050, 0.236), (0.052, -0.045, 0.214)], 0.0065, 'plastik_hitam', 8),
             cyl(0.0065, 0.056, (0, 0.1345, 0.1735), 'plastik_hitam', 12, axis='x'),
             box((0.034, 0.018, 0.012), (0, -0.124, 0.176), 'plastik_hitam', bevel=0.004)]
    moving('tutup', parts, (0, 0.1345, 0.1735), axis=(-1, 0, 0), range=(0, 80))
    collider((0.27, 0.27, 0.24))


@asset('wajan_spatula', 'Wajan dan Spatula', 'alat_masak', placement='surface', price=165000, styles=['kampung', 'tropis'], tags=['dapur', 'memasak'],
       tri_budget=3000, effects=dict(beauty=1))
def wajan_spatula():
    R, H = 0.165, 0.078
    out = [(0, 0.0), (0.045, 0.0)] + [(R * math.sin(a), 0.002 + H * (1 - math.cos(a)) / (1 - math.cos(1.25)) * 1.0) for a in (0.40, 0.60, 0.80, 0.95, 1.10, 1.25)]
    R1 = out[-1][0]
    inner = [(max(0, r - 0.004), z + 0.0035) for r, z in reversed(out[1:-1])]
    lathe(out + [(R1 + 0.006, out[-1][1] + 0.001), (R1 + 0.006, out[-1][1] + 0.004), (R1 - 0.003, out[-1][1] + 0.004)] + inner + [(0, 0.0035)], (0, 0, 0), 'baja_hitam', 36, smooth=55)
    zt = out[-1][1]
    for s in (-1, 1):
        tube([(s * (R1 - 0.004), -0.036, zt - 0.008), (s * (R1 + 0.022), -0.034, zt + 0.010), (s * (R1 + 0.036), -0.018, zt + 0.018), (s * (R1 + 0.036), 0.018, zt + 0.018),
              (s * (R1 + 0.022), 0.034, zt + 0.010), (s * (R1 - 0.004), 0.036, zt - 0.008)], 0.0045, 'baja_hitam', 8)
        for y in (-0.036, 0.036):
            sphere(0.0055, (s * (R1 - 0.008), y, zt - 0.010), 'aluminium', seg=8)
    # sodet bersandar di bibir wajan
    e = 24
    p0 = Vector((-0.045, -0.030, 0.012))
    dv = Vector((math.cos(math.radians(e)), 0.35, math.sin(math.radians(e)))).normalized()
    P = lambda k: tuple(p0 + dv * k)
    az = math.degrees(math.atan2(dv.y, dv.x))
    el = math.degrees(math.asin(dv.z))
    blade = prism([(-0.022, -0.034), (0.050, -0.030), (0.066, -0.010), (0.066, 0.010), (0.050, 0.030), (-0.022, 0.034), (-0.030, 0.0)], 0.0022, P(0), 'stainless', plane='xy', bevel=0.0006, rot=(0, -el, az))
    blade.name = 'sodet'
    tube([P(0.055), P(0.10), P(0.20)], 0.0042, 'stainless', 8)
    tube([P(0.19), P(0.20), P(0.25), P(0.305), P(0.318)], 0.009, 'kayu_jati', 10, radii=[0.0065, 0.0085, 0.0105, 0.0090, 0.0055])
    collider((0.36, 0.33, 0.09))


@asset('tabung_gas_kompor', 'Tabung Gas 3 kg dan Regulator', 'alat_masak', price=245000, styles=['kampung'], tags=['dapur', 'memasak'],
       tri_budget=4500, effects=dict(beauty=-1))
def tabung_gas_kompor():
    x, y, z = gas_cylinder(0, 0, 0)
    # selang turun ke lantai, satu lilitan, ujung berklem kuningan
    r, zf = 0.165, 0.0095
    pts = flex([(x, y, z), (x + 0.045, y, z - 0.004), (x + 0.092, y + 0.006, z - 0.070), (0.172, 0.012, 0.16), (0.172, 0.030, 0.060), (0.160, 0.072, 0.016)]
               + [(r * math.cos(a), r * math.sin(a), zf) for a in map(math.radians, (48, 85, 122, 159, 190))], 3)
    tube(pts, 0.0085, 'karet_hitam', 8)
    ex, ey = pts[-1][0], pts[-1][1]
    cyl(0.0065, 0.030, (ex + 0.003, ey - 0.018, zf), 'kuningan', 10, axis='y')
    cyl(0.0105, 0.010, (ex + 0.0005, ey + 0.004, zf), 'aluminium', 10, axis='y')
    collider((0.27, 0.27, 0.41))
