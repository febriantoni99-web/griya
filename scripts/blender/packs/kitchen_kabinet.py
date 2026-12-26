"""Pack dapur gelombang 2: kabinet, rak, hood, oven, grobogan, bar. Helper di kitchen_lib.py."""
from griya import *
from kitchen_lib import *

MOD = ['minimalis', 'scandinavian']
STAND = -0.57
DOOR_TOP = DRAWER_Z - GAP


@asset('kabinet_laci_60', 'Kabinet 3 Laci 60 cm', 'kabinet_dapur', price=2350000, styles=MOD, tags=['dapur', 'modular', 'penyimpanan'],
       effects=dict(comfort=1, beauty=2), clearance=dict(front=0.7))
def kabinet_laci_60():
    w = 0.60
    base_module(w, shelves=())
    drawer(w, DRAWER_Z, 0.812, 'laci_1', inside=lambda x, z: [box((0.02, 0.2, 0.005), (x - 0.12 + i * 0.035, -0.03, z), 'stainless', bevel=0.0015, seg=1) for i in range(7)])
    drawer(w, 0.380, DOOR_TOP, 'laci_2', inside=lambda x, z: [plates(x - 0.12, -0.05, z, 0.1, 6), bowl(x + 0.12, -0.05, z, 0.08, 0.06)])
    drawer(w, KICK + 0.004, 0.377, 'laci_3', inside=lambda x, z: pot(x - 0.10, -0.04, z, 0.10, 0.10) + tub(0.18, 0.14, 0.09, x + 0.14, -0.04, z))
    surface(-w / 2, FRONT + 0.01, w / 2, BACK, TOP)
    collider((w, 0.60, TOP))


@asset('kabinet_sudut_90', 'Kabinet Sudut L 90 cm', 'kabinet_dapur', price=3650000, styles=MOD, tags=['dapur', 'modular', 'sudut', 'penyimpanan'],
       effects=dict(comfort=1, beauty=3), clearance=dict(front=0.5))
def kabinet_sudut_90():
    """Dinding di belakang (+Y) dan kiri (-X). Ujung modul: x = 0,45 dan y = -0,45."""
    s, f, th = 0.45, -0.15, OAK
    zb, r = TOP - TOP_T, 0.007
    lip = [(0.60, zb), (0.60, TOP)] + [(r - r * math.sin(a), TOP - r + r * math.cos(a)) for a in (0, math.pi / 6, math.pi / 3, math.pi / 2)] + [(0, zb + 0.003), (0.003, zb)]
    sweep_l(lip, th['top'])
    rect = lambda a, b, z0, z1: [(a, z0), (b, z0), (b, z1), (a, z1)]
    sweep_l(rect(0.09, 0.60, 0, KICK), th['kick'])
    sweep_l(rect(0.05, 0.60, KICK, KICK + 0.018), th['body'])
    sweep_l(rect(0.09, 0.592, 0.36, 0.376), th['body'])
    sweep_l(rect(0.05, 0.10, zb - 0.018, zb), th['body'])
    sweep_l(rect(0.592, 0.60, KICK, zb), th['body'])
    box((0.018, 0.55, zb - KICK), (s - 0.009, f + 0.325, KICK), th['body'], bevel=0)
    box((0.55, 0.018, zb - KICK), (-f - 0.325, -s + 0.009, KICK), th['body'], bevel=0)
    c = -f - 0.028                                      # bidang muka pintu lengan kiri (x) = 0,122
    box((0.020, 0.020, zb - DRAWER_Z - 0.008), (c - 0.010, -c + 0.010, DRAWER_Z), th['door'], bevel=0.002)
    x0, x1 = c + GAP, s - GAP / 2
    dw, cx = x1 - x0, (x0 + x1) / 2
    z0, h = KICK + 0.004, DOOR_TOP - KICK - 0.004
    shaker(dw, 0.812 - DRAWER_Z, cx, DRAWER_Z, -c, th['door'], 0.034)
    turn(shaker(dw, 0.812 - DRAWER_Z, -cx, DRAWER_Z, -c, th['door'], 0.034))
    hz = DOOR_TOP - 0.045 - 0.08
    # pintu lipat L kaku: dua muka menyatu, engsel di ujung kanan, supaya kedua muka tidak saling menabrak
    daun = shaker(dw, h, cx, z0, -c, th['door']) + turn(shaker(dw, h, -cx, z0, -c, th['door']) + pull(-x1 + 0.030, hz, 0.16, True, -c))
    daun.append(box((0.024, 0.024, h), (x0 - 0.004, -x0 + 0.004, z0), th['door'], bevel=0.002))
    moving('pintu', daun, (x1, -c, z0), axis=(0, 0, 1), range=(0, 95))
    pot(-0.10, 0.12, KICK + 0.018, 0.12, 0.14)
    plates(0.26, 0.18, KICK + 0.018, 0.10, 6)
    tub(0.18, 0.14, 0.09, -0.12, 0.10, 0.376)
    snap('kanan', 'kabinet', (s, 0.15, 0), (1, 0, 0))
    snap('kiri', 'kabinet', (-0.15, -s, 0), (0, -1, 0))
    snap('belakang', 'wall-back', (0, s, 0))
    snap('samping', 'wall-back', (-s, 0, 0), (-1, 0, 0))
    surface(-s, f + 0.01, s, s, TOP)
    surface(-s, -s, -f - 0.01, f, TOP)
    collider((0.90, 0.60, TOP), (0, 0.15, 0))
    collider((0.60, 0.30, TOP), (-0.15, -0.30, 0))


@asset('kabinet_tinggi_60', 'Kabinet Tinggi Pantry 60 cm', 'kabinet_dapur', price=4850000, styles=MOD, tags=['dapur', 'modular', 'penyimpanan', 'pantry'],
       effects=dict(comfort=2, beauty=2, lapar=2), clearance=dict(front=0.7))
def kabinet_tinggi_60():
    w, H = 0.60, 2.15
    plinth(w)
    carcass(w, KICK, H, shelves=(0.45, 0.806, 1.12, 1.45, 1.78), top=True)
    door_pair(w, KICK + 0.004, 0.812, prefix='bawah')
    door_pair(w, 0.815, H - 0.002, prefix='atas', pull_at='bottom')
    for x, z, m, c in ((-0.17, 0.822, 'pasir', 'kayu_jati'), (-0.06, 0.822, 'kertas', 'kayu_jati'), (0.05, 0.822, 'tanah', 'kayu_jati')):
        jar(x, 0.0, z, 0.048, 0.17, m, c)
    bottle(0.19, 0.02, 0.822, 0.04, 0.26, 'bunga_kuning', 'plastik_merah')
    for i, m in enumerate(('kain_terakota', 'kertas', 'kain_hijau', 'kertas')):                       # kardus bahan makanan
        box((0.07, 0.15, 0.20 + 0.02 * (i % 2)), (-0.19 + i * 0.085, 0.0, 1.136), m, bevel=0.002, seg=1)
    tub(0.22, 0.17, 0.11, -0.13, 0.02, 1.466)
    tub(0.20, 0.17, 0.09, 0.13, 0.02, 1.466, lid='plastik_hijau')
    pot(0, 0.02, 1.796, 0.12, 0.14)
    cushion((0.24, 0.30, 0.16), (-0.13, 0.0, KICK + 0.018), 'kain_krem', puff=0.5, seg=5)              # karung beras
    bottle(0.12, 0.0, KICK + 0.018, 0.055, 0.28, 'bunga_kuning', 'plastik_hijau')
    for i in range(3):
        bottle(-0.16 + i * 0.10, 0.02, 0.466, 0.034, 0.24, ('plastik_hitam', 'plastik_merah', 'plastik_putih')[i], 'plastik_merah')
    base_snaps(w)
    collider((w, 0.60, H))
    interact('ambil', 'get_food', (0, STAND - 0.05, 0), 180, 'stand')


@asset('meja_island_150', 'Meja Island Dapur 150 cm', 'meja_dapur', price=9800000, styles=['minimalis', 'klasik'], tags=['dapur', 'island', 'penyimpanan'],
       effects=dict(comfort=4, beauty=6), clearance=dict(front=0.7, back=0.6))
def meja_island_150():
    th = dict(door='cat_hijau_sage', body='kayu_putih', top='marmer_putih', kick='baja_hitam', pull='kuningan')
    W, w = 1.44, 0.48
    plinth(W, th)
    carcass(W, KICK, TOP, th=th, shelves=())
    for s in (-1, 1):                                   # sekat dan panel ujung berbingkai
        box((0.018, 0.53, TOP - KICK - 0.02), (s * w / 2, 0.02, KICK + 0.018), th['body'], bevel=0)
        for y in (-0.224, 0.272):
            box((0.012, 0.055, TOP - KICK), (s * (W / 2 + 0.006), y, KICK), th['door'], bevel=0.002)
        for z in (KICK, TOP - 0.06):
            box((0.012, 0.442, 0.06), (s * (W / 2 + 0.006), 0.024, z), th['door'], bevel=0.002)
        box((0.006, 0.45, TOP - KICK - 0.10), (s * (W / 2 + 0.003), 0.024, KICK + 0.05), th['door'], bevel=0)
    for s in (-1, 1):
        for i, (a, b) in enumerate(((KICK + 0.004, 0.377), (0.380, 0.632), (0.635, TOP - 0.006))):
            drawer(w, a, b, f"laci_{'ki' if s < 0 else 'ka'}{i + 1}", th, s * w)
    door_pair(w, KICK + 0.004, TOP - 0.006, th=th, x0=-w / 2, buka=80)
    box((w - 0.02, 0.45, 0.016), (0, 0.05, 0.45), th['body'], bevel=0)
    pot(0, 0.03, KICK + 0.018, 0.12, 0.16)
    plates(-0.08, 0.03, 0.466, 0.09, 6)
    n = 16                                                # panel belakang berlis tegak
    for i in range(n):
        box((W / n - 0.004, 0.014, TOP - KICK), (-W / 2 + W / n * (i + 0.5), 0.307, KICK), th['door'], bevel=0.004, seg=1)
    for s in (-1, 0, 1):                                 # siku penyangga teritis meja
        prism([(0.31, TOP - 0.17), (0.33, TOP - 0.17), (0.55, TOP - 0.03), (0.55, TOP), (0.31, TOP)], 0.030, (s * 0.60, 0, 0), 'kayu_oak', plane='yz', bevel=0.003)
    prism(rounded_rect(1.50, 0.92, 0.012, 3, (0, 0.16)), 0.035, (0, 0, TOP), th['top'], plane='xy', bevel=0.005)
    recenter((0, -0.16, 0))
    H = TOP + 0.035
    surface(-0.73, -0.44, 0.73, 0.44, H)
    collider((1.46, 0.63, TOP), (0, -0.145, 0))
    collider((1.50, 0.92, 0.05), (0, 0, H - 0.05))


@asset('rak_dinding_80', 'Rak Dinding Kayu 80 cm', 'rak_dapur', placement='wall', price=420000, styles=['industrial', 'scandinavian'],
       tags=['dapur', 'rak', 'pasang:1.4'], effects=dict(beauty=3))
def rak_dinding_80():
    for z in (0.10, 0.46):
        box((0.80, 0.21, 0.028), (0, -0.109, z), 'kayu_walnut', bevel=0.004, grain=0)
    for s in (-1, 1):
        x = s * 0.29
        box((0.028, 0.005, 0.56), (x, -0.0025, 0), 'baja_hitam', bevel=0.001, seg=1)
        for z in (0.10, 0.46):
            box((0.028, 0.19, 0.005), (x, -0.098, z - 0.005), 'baja_hitam', bevel=0.001, seg=1)
            tube([(x, -0.006, z - 0.085), (x, -0.07, z - 0.045), (x, -0.175, z - 0.006)], 0.005, 'baja_hitam', 8)
        for z in (0.03, 0.30, 0.53):
            cyl(0.005, 0.004, (x, -0.006, z), 'aluminium', 8, 0, axis='y')
    for i, m in enumerate(('pasir', 'tanah', 'kertas', 'bunga_kuning')):
        jar(-0.32 + i * 0.105, -0.11, 0.128, 0.043, 0.13, m, 'kayu_oak')
    bowl(0.16, -0.11, 0.128, 0.07, 0.05, 'keramik_putih')
    bowl(0.16, -0.11, 0.142, 0.07, 0.05, 'keramik_putih')
    lathe([(0, 0), (0.036, 0), (0.046, 0.075), (0.050, 0.075), (0.050, 0.085), (0.043, 0.085), (0.040, 0.070), (0, 0.070)], (0.315, -0.11, 0.128), 'genteng_tanah', 18)
    for i in range(9):
        a = i * 2.4
        leaf(0.11, 0.035, (0.315, -0.11, 0.195), 'daun_muda' if i % 2 else 'daun_hijau', rot=(48 - (i % 3) * 16, 0, math.degrees(a)), seg=3)
    surface(-0.39, -0.205, 0.39, -0.01, 0.488)


@asset('kabinet_wastafel_2bak_120', 'Kabinet Wastafel 2 Bak 120 cm', 'bak_cuci', price=5650000, styles=MOD, tags=['dapur', 'modular', 'cuci_piring'],
       utilities=dict(water=True, drain=True), effects=dict(kebersihan=10, comfort=3, beauty=3), clearance=dict(front=0.7))
def kabinet_wastafel_2bak_120():
    w, cy = 1.20, -0.025
    holes = [sink(s * 0.262, cy, 0.52, 0.45, s * 0.262, 0.44, 0.36, 0.19 + 0.02 * s) for s in (-1, 1)]
    plinth(w)
    carcass(w, KICK, TOP - TOP_T)
    top = counter(w, hole=holes[0])
    cx, cyy, hw, hd, hr = holes[1]
    cut(top, prism(rounded_rect(hw, hd, hr, 5, (cx, cyy)), 0.2, (0, 0, TOP - 0.1), 'granit_abu', plane='xy', bevel=0))
    uv_box(top.data, 0)
    faucet(-0.262, 0.245, h=0.27, reach=0.19)
    faucet(0.262, 0.245, h=0.17, reach=0.14)
    p_trap(-0.262, cy, TOP - 0.17)
    p_trap(0.262, cy, TOP - 0.21)
    for s in (-1, 1):
        shaker(w / 2 - GAP, 0.812 - DRAWER_Z, s * w / 4, DRAWER_Z, frame=0.034)
        door_pair(w / 2, KICK + 0.004, DOOR_TOP, x0=-w / 2 if s < 0 else 0, prefix='kiri' if s < 0 else 'kanan', buka=80)
    box((0.018, 0.53, 0.50), (0, 0.03, KICK + 0.018), 'kayu_putih', bevel=0)
    bottle(-0.42, 0.05, KICK + 0.018, 0.04, 0.25, 'plastik_hijau', 'plastik_putih')
    lathe([(0, 0), (0.10, 0), (0.125, 0.20), (0.132, 0.205), (0.120, 0.205), (0.095, 0.008), (0, 0.008)], (0.32, -0.02, KICK + 0.018), 'plastik_biru', 24)      # ember
    base_snaps(w)
    collider((w, 0.60, TOP))
    collider((0.70, 0.12, 0.38), (0, 0.22, TOP))
    interact('cuci_kiri', ['wash_dishes', 'wash_hands'], (-0.262, STAND, 0), 180, 'stand')
    interact('cuci_kanan', ['wash_dishes', 'wash_hands'], (0.32, STAND, 0), 180, 'stand')


@asset('kabinet_atas_kaca_80', 'Kabinet Atas Pintu Kaca 80 cm', 'kabinet_dapur', placement='wall', price=1950000, styles=MOD + ['klasik'],
       tags=['dapur', 'modular', 'penyimpanan', 'pasang:1.45'], effects=dict(comfort=1, beauty=4))
def kabinet_atas_kaca_80():
    w = 0.80
    wall_module(w, shelves=(0.24, 0.47))

    def lis(i, cx, dw):                                  # palang kaca
        return [box((dw - 0.10, 0.012, 0.016), (cx, WALL_FACE + 0.012, z), 'kayu_oak', bevel=0.002, seg=1, grain=0) for z in (0.24, 0.47)]
    door_pair(w, 0.0015, 0.6985, face=WALL_FACE, pull_at='bottom', fill='kaca_bening', extra=lis)
    for i in range(3):
        plates(-0.26 + i * 0.26, -0.15, 0.018, 0.105 - i * 0.012, 7 - i)
    for i in range(6):
        cup(-0.30 + i * 0.12, -0.13 - 0.05 * (i % 2), 0.256, 0.034, 0.10)
    for x, m in ((-0.24, 'keramik_putih'), (0.02, 'cat_terakota'), (0.26, 'keramik_putih')):
        bowl(x, -0.15, 0.486, 0.08, 0.06, m)
        bowl(x, -0.15, 0.502, 0.08, 0.06, m)


@asset('cooker_hood_80', 'Penghisap Asap Dapur 80 cm', 'penghisap_asap', placement='wall', price=2750000, styles=['minimalis', 'industrial'],
       tags=['dapur', 'elektronik', 'pasang:1.55'], utilities=dict(watts=120), effects=dict(comfort=2, beauty=2))
def cooker_hood_80():
    m = 'stainless'
    R = lambda w, d, r=0.008: rounded_rect(w, d, r, 2, (0, -d / 2 - 0.0005))
    loft([(R(0.79, 0.485), 0), (R(0.80, 0.49), 0.004), (R(0.80, 0.49), 0.052), (R(0.79, 0.483), 0.058), (R(0.30, 0.255), 0.265), (R(0.27, 0.235), 0.27)], material=m, smooth=25)
    box((0.27, 0.235, 0.53), (0, -0.118, 0.268), m, bevel=0.003)
    box((0.274, 0.239, 0.008), (0, -0.1195, 0.52), m, bevel=0.002, seg=1)
    box((0.72, 0.42, 0.006), (0, -0.245, -0.003), 'baja_hitam', bevel=0)                    # filter di bawah
    for s in (-1, 1):
        for i in range(9):
            box((0.32, 0.018, 0.005), (s * 0.18, -0.085 - i * 0.032, -0.006), 'aluminium', bevel=0)
        cyl(0.028, 0.006, (s * 0.26, -0.415, -0.0065), 'lampu_hangat', 16, 0.001)
    for i in range(5):
        cyl(0.0085, 0.006, (-0.06 + i * 0.03, -0.4915, 0.028), 'plastik_hitam' if i else 'plastik_merah', 12, 0.001, axis='y')
    for o in bpy.context.scene.objects:
        o.location.z += 0.0065
    light('spot', '#ffe2b0', 350, (0, -0.38, 0), 2.5)


@asset('kabinet_oven_60', 'Kabinet Oven Tanam 60 cm', 'oven', price=6900000, styles=['minimalis', 'industrial'], tags=['dapur', 'modular', 'elektronik', 'memasak'],
       utilities=dict(watts=900), effects=dict(lapar=14, comfort=2, beauty=3), clearance=dict(front=0.8))
def kabinet_oven_60():
    w, z0, z1 = 0.60, 0.215, 0.700
    base_module(w, shelves=())
    shaker(w - GAP, z0 - GAP - KICK - 0.004, 0, KICK + 0.004, frame=0.030)
    # panel kendali
    box((w - GAP, FACE_T, 0.812 - z1 - GAP), (0, FACE + FACE_T / 2, z1 + GAP), 'stainless', bevel=0.003)
    box((0.16, 0.003, 0.050), (0, FACE - 0.0005, 0.733), 'layar', bevel=0.001, seg=1)
    for i, x in enumerate((-0.022, 0.0, 0.026, 0.048)):
        box((0.012, 0.001, 0.022), (x, FACE - 0.0025, 0.747), 'lampu_hangat', bevel=0)
    for s in (-1, 1):
        for x in (0.14, 0.225):
            cyl(0.020, 0.022, (s * x, FACE - 0.011, 0.757), 'baja_hitam', 18, 0.003, axis='y')
            box((0.003, 0.002, 0.016), (s * x, FACE - 0.0225, 0.760), 'plastik_putih', bevel=0)
    # rongga oven
    yb = 0.20
    y0 = FACE + FACE_T + 0.004
    yc, d = (y0 + yb) / 2, yb - y0
    for s in (-1, 1):
        box((0.05, d, z1 - z0), (s * 0.255, yc, z0), 'baja_hitam', bevel=0)
        for z in (0.33, 0.47):
            box((0.010, d - 0.03, 0.006), (s * 0.225, yc, z), 'aluminium', bevel=0)
    for z in (z0, z1 - 0.03):
        box((0.46, d, 0.03), (0, yc, z), 'baja_hitam', bevel=0)
    box((0.46, 0.01, z1 - z0), (0, yb, z0), 'baja_hitam', bevel=0)
    for i in range(12):
        cyl(0.0025, d - 0.05, (-0.20 + i * 0.0364, yc, 0.480), 'krom', 6, 0, axis='y')
    for y in (y0 + 0.03, yb - 0.04):
        cyl(0.003, 0.44, (0, y, 0.480), 'krom', 6, 0, axis='x')
    prism(rounded_rect(0.40, 0.34, 0.02, 3, (0, yc)), 0.018, (0, 0, 0.337), 'baja_hitam', plane='xy', bevel=0.003)
    for i in range(6):                                    # roti
        sphere(0.045, (-0.12 + (i % 3) * 0.12, yc - 0.07 + (i // 3) * 0.14, 0.366), 'kayu_oak', (1, 1, 0.62), 10)
    h = z1 - z0
    parts = [box((0.075, FACE_T, h), (s * (w - GAP - 0.075) / 2, FACE + FACE_T / 2, z0), 'stainless', bevel=0.003) for s in (-1, 1)]
    parts += [box((w - GAP - 0.148, FACE_T, b), (0, FACE + FACE_T / 2, z), 'stainless', bevel=0.002) for z, b in ((z0, 0.07), (z1 - 0.095, 0.095))]
    parts.append(box((0.456, 0.008, h - 0.155), (0, FACE + 0.010, z0 + 0.065), 'kaca_bening', bevel=0))
    parts.append(cyl(0.007, 0.44, (0, FACE - 0.0195, z1 - 0.045), 'krom', 12, axis='x'))
    parts += [cyl(0.006, 0.020, (s * 0.19, FACE - 0.010, z1 - 0.045), 'krom', 10, 0, axis='y') for s in (-1, 1)]
    moving('pintu_oven', parts, (0, FACE, z0), axis=(1, 0, 0), range=(0, 88))
    surface(-w / 2, FRONT + 0.01, w / 2, BACK, TOP)
    collider((w, 0.60, TOP))
    interact('panggang', 'cook', (0, -0.62, 0), 180, 'stand')


@asset('grobogan_jati', 'Lemari Makan Jati (Grobogan)', 'lemari_makan', price=4350000, styles=['kampung', 'klasik', 'tropis'], tags=['dapur', 'makanan', 'penyimpanan', 'jati'],
       effects=dict(lapar=4, comfort=2, beauty=5), clearance=dict(front=0.7))
def grobogan_jati():
    m, W, D, H = 'kayu_jati', 0.96, 0.44, 1.70
    yf, yb, p = -D / 2, D / 2, 0.055
    for sx in (-1, 1):
        for y in (yf + p / 2, yb - p / 2):
            box((p, p, H - 0.05), (sx * (W - p) / 2, y, 0), m, bevel=0.005, grain=2)
        for z, h in ((0.14, 0.60), (0.88, 0.70)):
            box((0.014, D - 2 * p + 0.004, h), (sx * (W / 2 - 0.028), 0, z), m, bevel=0, grain=2)
        for z in (0.09, 0.74, 1.575):
            box((0.030, D - 2 * p + 0.004, 0.07), (sx * (W / 2 - 0.022), 0, z), m, bevel=0.003, grain=1)
    for z, h in ((0.09, 0.07), (0.74, 0.14), (1.575, 0.074)):
        box((W - 2 * p + 0.004, 0.032, h), (0, yf + 0.024, z), m, bevel=0.003, grain=0)
    box((W - 0.06, 0.010, 1.50), (0, yb - 0.022, 0.12), m, bevel=0, grain=2)
    for z in (0.145, 0.44, 0.866, 1.20):
        box((W - 0.07, D - 0.075, 0.016), (0, 0.012, z), m, bevel=0, grain=0)
    # mahkota profil + ukiran sederhana
    box((W + 0.03, D + 0.015, 0.022), (0, -0.0075, H - 0.052), m, bevel=0.006, grain=0)
    box((W + 0.07, D + 0.035, 0.030), (0, -0.0175, H - 0.030), m, bevel=0.010, seg=3, grain=0)
    crest = [(-0.40, 0), (0.40, 0), (0.36, 0.022), (0.24, 0.030), (0.14, 0.055), (0.05, 0.080), (0, 0.095), (-0.05, 0.080), (-0.14, 0.055), (-0.24, 0.030), (-0.36, 0.022)]
    prism(crest, 0.022, (0, yf + 0.01, H), m, bevel=0.004, grain=0)
    cyl(0.026, 0.028, (0, yf + 0.008, H + 0.043), 'kayu_mahoni', 20, 0.006, axis='y')
    # laci ganda di tengah (muka saja tetap) dan pintu
    for s in (-1, 1):
        box((0.385, 0.012, 0.095), (s * 0.205, yf + 0.004, 0.762), m, bevel=0.004, grain=0)
        sphere(0.012, (s * 0.205, yf - 0.012, 0.81), 'kuningan', seg=10)
    dw = (W - 2 * p) / 2 - GAP
    for i, s in enumerate((-1, 1)):
        cx = s * (W - 2 * p) / 4
        for name, z0, h, ram in (('bawah', 0.163, 0.574, False), ('atas', 0.883, 0.689, True)):
            face = yf + 0.006
            parts = shaker(dw, h, cx, z0, face, m, 0.050, t=0.022)
            if ram:                                        # ganti panel dengan kisi kawat
                bpy.data.objects.remove(parts.pop(), do_unlink=True)
                iw, ih = dw - 0.09, h - 0.09
                parts += [box((0.0022, 0.0022, ih), (cx - iw / 2 + iw * (k + 0.5) / 12, face + 0.012, z0 + 0.045), 'aluminium', bevel=0) for k in range(12)]
                parts += [box((iw, 0.0022, 0.0022), (cx, face + 0.0142, z0 + 0.045 + ih * (k + 0.5) / 20), 'aluminium', bevel=0) for k in range(20)]
                parts.append(box((dw - 0.098, 0.014, 0.030), (cx, face + 0.012, z0 + h / 2 - 0.015), m, bevel=0.003, grain=0))
            kx = cx - s * (dw / 2 - 0.025)
            parts += [cyl(0.006, 0.014, (kx, face - 0.007, z0 + h * 0.5), 'kuningan', 10, 0, axis='y'), sphere(0.012, (kx, face - 0.018, z0 + h * 0.5), 'kuningan', seg=10)]
            moving(f'{name}_{i + 1}', parts, (cx + s * dw / 2, face, z0), axis=(0, 0, s), range=(0, 100))
    plates(-0.22, 0.02, 0.882, 0.12, 4)
    bowl(0.20, 0.02, 0.882, 0.10, 0.07, 'keramik_putih')
    for i in range(5):
        sphere(0.028, (0.20 + 0.045 * math.cos(i * 1.257), 0.02 + 0.045 * math.sin(i * 1.257), 0.945), 'kayu_oak', (1, 1, 0.8), 8)
    pot(-0.18, 0.02, 1.216, 0.11, 0.12)
    jar(0.12, 0.02, 1.216, 0.05, 0.15, 'kertas', 'plastik_merah')
    jar(0.26, 0.02, 1.216, 0.05, 0.15, 'tanah', 'plastik_merah')
    pot(0.2, 0.02, 0.161, 0.12, 0.15)
    plates(-0.2, 0.02, 0.161, 0.12, 8)
    snap('belakang', 'wall-back', (0, yb, 0))
    collider((W, D, H))
    interact('ambil', 'get_food', (0, -0.60, 0), 180, 'stand')


@asset('mini_bar_120', 'Mini Bar 120 cm', 'meja_bar', price=5200000, styles=['industrial', 'minimalis'], tags=['bar', 'minum', 'penyimpanan'],
       effects=dict(hiburan=6, comfort=3, beauty=6), clearance=dict(front=0.7, back=0.6))
def mini_bar_120():
    W, H, wd = 1.20, 1.05, 'kayu_walnut'
    for s in (-1, 1):
        box((0.028, 0.42, H - 0.10), (s * (W / 2 - 0.044), 0.03, 0.06), wd, bevel=0.003, grain=2)
    box((W - 0.06, 0.40, 0.06), (0, 0.03, 0), 'baja_hitam', bevel=0.003)
    n = 22                                                 # bilah tegak depan
    for i in range(n):
        box(((W - 0.06) / n - 0.010, 0.020, H - 0.10), (-(W - 0.06) / 2 + (W - 0.06) / n * (i + 0.5), -0.192, 0.06), wd, bevel=0.004, seg=1, grain=2)
    box((W - 0.08, 0.010, H - 0.10), (0, -0.178, 0.06), 'baja_hitam', bevel=0)
    for z in (0.06, 0.36, 0.68):
        box((W - 0.116, 0.40, 0.020), (0, 0.032, z), wd, bevel=0.002, grain=0)
    box((0.020, 0.40, 0.60), (0.12, 0.032, 0.08), wd, bevel=0, grain=2)
    slab_top(W + 0.04, 0.52, 0.040, H - 0.04, 'marmer_hitam', 0.012)
    # rel kaki kuningan
    cyl(0.014, W - 0.10, (0, -0.300, 0.20), 'kuningan', 14, 0.002, axis='x')
    for x in (-0.48, 0, 0.48):
        cyl(0.009, 0.10, (x, -0.250, 0.20), 'kuningan', 10, 0, axis='y')
        cyl(0.020, 0.006, (x, -0.204, 0.20), 'kuningan', 14, 0.001, axis='y')
        sphere(0.018, (x, -0.300, 0.20), 'kuningan', seg=10)
    for i, (m, c) in enumerate((('daun_tua', 'kuningan'), ('kayu_mahoni', 'plastik_hitam'), ('kaca_buram', 'plastik_biru'), ('daun_hijau', 'kuningan'), ('plastik_merah', 'plastik_hitam'))):
        bottle(-0.46 + i * 0.11, 0.08, 0.38, 0.034, 0.27, m, c)
    for i in range(8):
        cup(-0.47 + (i % 4) * 0.10, 0.06 + (i // 4) * 0.09, 0.70, 0.033, 0.10)
    tub(0.24, 0.20, 0.14, 0.32, 0.08, 0.38, 'kayu_oak', 'kayu_oak')
    plates(0.32, 0.08, 0.70, 0.10, 5)
    pot(0.32, 0.06, 0.08, 0.12, 0.15)
    surface(-0.58, -0.24, 0.58, 0.24, H)
    collider((W, 0.42, H - 0.05), (0, 0.0, 0))
    collider((W + 0.04, 0.52, 0.05), (0, 0, H - 0.05))
    interact('minum', ['drink', 'relax'], (0.0, 0.52, 0), 0, 'stand')
