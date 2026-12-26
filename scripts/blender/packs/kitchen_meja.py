"""Pack ruang makan gelombang 2: meja, kursi, bangku, kursi bar. Helper di kitchen_lib.py."""
from griya import *
from kitchen_lib import *


@asset('meja_makan_6', 'Meja Makan Walnut 6 Kursi', 'meja_makan', price=6400000, styles=['industrial', 'minimalis'], tags=['makan'],
       effects=dict(comfort=4, beauty=6), clearance=dict(front=0.6, back=0.6))
def meja_makan_6():
    L, D, H, t = 1.80, 0.90, 0.75, 0.042
    # daun: tiga papan tebal dengan sambungan kupu-kupu
    for i in range(3):
        box((L, D / 3, t), (0, (i - 1) * D / 3, H - t), 'kayu_walnut', bevel=0.004, grain=0)
    kupu = [(-0.030, -0.022), (0, -0.009), (0.030, -0.022), (0.030, 0.022), (0, 0.009), (-0.030, 0.022)]
    for x in (-0.55, 0.05, 0.60):
        for s in (-1, 1):
            prism([(y, a) for a, y in kupu], 0.004, (x + s * 0.06, s * D / 6, H - 0.0032), 'kayu_oak', plane='xy', bevel=0.0008)
    # kaki baja trapesium + balok tarik
    for s in (-1, 1):
        x = s * 0.66
        z1 = H - t - 0.008
        P = [(-0.36, 0.025), (0.36, 0.025), (0.25, z1 - 0.02), (-0.25, z1 - 0.02)]
        box((0.060, 0.78, 0.030), (x, 0, 0.008), 'baja_hitam', bevel=0.004)
        box((0.10, 0.62, 0.008), (x, 0, z1), 'baja_hitam', bevel=0.002)
        for k in (-1, 1):
            prism([(k * 0.375, 0.030), (k * 0.325, 0.030), (k * 0.215, z1 + 0.001), (k * 0.265, z1 + 0.001)], 0.060, (x, 0, 0), 'baja_hitam', plane='yz', bevel=0.004)
            cyl(0.018, 0.008, (x, k * 0.33, 0), 'karet_hitam', 12, 0.001)
            for q in (-0.03, 0.03):
                cyl(0.005, 0.003, (x + q, k * 0.29, z1 - 0.003), 'aluminium', 8, 0)
    box((1.30, 0.040, 0.060), (0, 0, H - t - 0.070), 'baja_hitam', bevel=0.004)
    surface(-L / 2 + 0.02, -D / 2 + 0.02, L / 2 - 0.02, D / 2 - 0.02, H)
    collider((L, D, 0.11), (0, 0, H - 0.11))
    for s in (-1, 1):
        collider((0.07, 0.50, H - 0.11), (s * 0.66, 0, 0))


@asset('meja_makan_bundar', 'Meja Makan Bundar Oak 110 cm', 'meja_makan', price=3850000, styles=['scandinavian', 'klasik'], tags=['makan'],
       effects=dict(comfort=3, beauty=6), clearance=dict(front=0.6, back=0.6))
def meja_makan_bundar():
    H, m = 0.75, 'kayu_oak'
    round_top(0.55, 0.030, H - 0.030, m, 56)
    lathe([(0.40, 0), (0.43, 0.004), (0.43, 0.045), (0.40, 0.045)], (0, 0, H - 0.075), m, 40)
    box((0.80, 0.07, 0.030), (0, 0, H - 0.060), m, bevel=0.003, grain=0)
    box((0.07, 0.80, 0.030), (0, 0, H - 0.060), m, bevel=0.003, grain=1)
    # tiang bubut
    lathe([(0, 0.14), (0.055, 0.14), (0.068, 0.155), (0.070, 0.27), (0.062, 0.285), (0.050, 0.30), (0.062, 0.33), (0.068, 0.38), (0.056, 0.47), (0.044, 0.55), (0.046, 0.58),
           (0.060, 0.60), (0.060, 0.62), (0.085, 0.66), (0.110, 0.690), (0, 0.690)], material=m, seg=32, smooth=50)
    foot = [(0.045, 0.265), (0.045, 0.155), (0.13, 0.135), (0.24, 0.075), (0.31, 0.022), (0.33, 0.0), (0.395, 0.0), (0.405, 0.018), (0.392, 0.040), (0.345, 0.060), (0.27, 0.135), (0.17, 0.215), (0.09, 0.255)]
    for a in (45, 135, 225, 315):
        prism(foot, 0.046, (0, 0, 0), m, bevel=0.007, rot=(0, 0, a), smooth=50, grain=0)
    lathe([(0, 0.110), (0.030, 0.116), (0.050, 0.140), (0, 0.142)], material=m, seg=20)
    surface(-0.38, -0.38, 0.38, 0.38, H)
    collider((0.80, 0.80, 0.08), (0, 0, H - 0.08))
    collider((1.08, 0.44, 0.08), (0, 0, H - 0.08))
    collider((0.44, 1.08, 0.08), (0, 0, H - 0.08))
    collider((0.30, 0.30, H - 0.08))


@asset('kursi_makan_modern', 'Kursi Makan Modern', 'kursi_makan', price=585000, styles=['scandinavian', 'minimalis'], tags=['makan', 'duduk'], tri_budget=6000,
       effects=dict(kenyamanan=9, comfort=2, beauty=3))
def kursi_makan_modern():
    path = [(-0.225, 0.428, 0.36, 0.006, -0.018), (-0.205, 0.441, 0.41, 0.010, -0.014), (-0.15, 0.446, 0.44, 0.018, -0.004), (-0.05, 0.441, 0.455, 0.030, 0), (0.05, 0.436, 0.460, 0.046, 0),
            (0.115, 0.440, 0.462, 0.060, 0.012), (0.158, 0.462, 0.462, 0.070, 0.030), (0.182, 0.505, 0.460, 0.066, 0.055), (0.196, 0.565, 0.455, 0.045, 0.072), (0.212, 0.640, 0.445, 0.020, 0.074),
            (0.230, 0.715, 0.425, 0.0, 0.068), (0.244, 0.770, 0.385, -0.014, 0.058), (0.250, 0.796, 0.330, -0.016, 0.044)]
    shell(path, 'plastik_putih', 0.011, 12)
    cushion((0.37, 0.35, 0.030), (0, -0.030, 0.440), 'kain_hijau', puff=0.35, seg=6, edge=0.012)
    # kaki kayu miring + rangka baja
    top, bot = 0.405, 0.0
    for sx in (-1, 1):
        for sy in (-1, 1):
            a, b = Vector((sx * 0.135, sy * 0.115, top)), Vector((sx * 0.205, sy * 0.195, 0.004))
            tube([tuple(b), tuple(b.lerp(a, 0.5)), tuple(a)], 0.014, 'kayu_oak', 12, radii=[0.0105, 0.0145, 0.0165])
            cyl(0.0115, 0.005, (b.x, b.y, 0), 'karet_hitam', 10, 0)
        tube([(sx * 0.135, -0.115, 0.396), (sx * 0.135, 0.115, 0.396)], 0.007, 'baja_hitam', 8)
        tube([(sx * 0.170, -0.155, 0.202), (-sx * 0.170, 0.155, 0.202)], 0.0045, 'baja_hitam', 8)
    for sy in (-1, 1):
        tube([(-0.135, sy * 0.115, 0.396), (0.135, sy * 0.115, 0.396)], 0.007, 'baja_hitam', 8)
    box((0.27, 0.23, 0.012), (0, 0, 0.408), 'baja_hitam', bevel=0.004)
    for sx in (-1, 1):
        cyl(0.012, 0.030, (sx * 0.10, -0.02, 0.412), 'baja_hitam', 10, 0)
    seat_point(0.463, -0.02, back=0.55)
    collider((0.44, 0.44, 0.46))
    collider((0.44, 0.10, 0.34), (0, 0.205, 0.46))


@asset('bangku_makan_120', 'Bangku Makan Jati 120 cm', 'bangku_makan', price=875000, styles=['kampung', 'tropis'], tags=['makan', 'duduk', 'jati'], tri_budget=5000,
       effects=dict(kenyamanan=5, comfort=1, beauty=3))
def bangku_makan_120():
    L, D, H, m = 1.20, 0.34, 0.45, 'kayu_jati'
    for s in (-1, 1):
        box((L, D / 2 - 0.003, 0.032), (0, s * (D / 4 + 0.0015), H - 0.032), m, bevel=0.006, seg=3, grain=0)
        x = s * (L / 2 - 0.15)
        # kaki papan bertakik lengkung
        kaki = [(-0.145, 0), (-0.070, 0)] + [(0.070 * -math.cos(math.radians(a)), 0.055 * math.sin(math.radians(a))) for a in (30, 60, 90, 120, 150)] + [(0.070, 0), (0.145, 0), (0.125, 0.10), (0.118, H - 0.031), (-0.118, H - 0.031), (-0.125, 0.10)]
        prism(kaki, 0.034, (x, 0, 0), m, plane='yz', bevel=0.004, grain=2)
        box((0.030, 0.26, 0.035), (x + s * 0.028, 0, H - 0.066), m, bevel=0.004, grain=1)
        # palang tembus dengan pasak
        box((0.10, 0.026, 0.070), (s * (L / 2 - 0.105), 0, 0.190), m, bevel=0.004, grain=0)
        box((0.014, 0.062, 0.022), (s * (L / 2 - 0.112), 0, 0.214), 'kayu_walnut', bevel=0.003)
        for y in (-0.08, 0.08):
            for q in (-0.006,):
                cyl(0.007, 0.003, (x, y, H - 0.0022), 'kayu_walnut', 10, 0.0006)
    box((L - 0.28, 0.026, 0.090), (0, 0, 0.180), m, bevel=0.004, grain=0)
    for i, x in enumerate((-0.30, 0.30)):
        seat_point(H, 0.0, x, f'duduk_{i + 1}', 0.48)
    collider((L, D, H))


@asset('kursi_bar', 'Kursi Bar Putar', 'kursi_bar', price=790000, styles=['industrial', 'minimalis'], tags=['bar', 'duduk'], tri_budget=6000,
       effects=dict(kenyamanan=6, comfort=2, beauty=3))
def kursi_bar():
    H = 0.72
    # empat kaki pipa melebar, cincin pijakan
    for a in (45, 135, 225, 315):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        tube([(0.232 * c, 0.232 * s, 0.006), (0.200 * c, 0.200 * s, 0.22), (0.120 * c, 0.120 * s, 0.61), (0.085 * c, 0.085 * s, 0.645), (0.030 * c, 0.030 * s, 0.650)], 0.0105, 'baja_hitam', 10)
        cyl(0.014, 0.012, (0.233 * c, 0.233 * s, 0), 'karet_hitam', 10, 0.002)
    tube([(0.205 * math.cos(i * math.pi / 16), 0.205 * math.sin(i * math.pi / 16), 0.225) for i in range(32)], 0.009, 'kuningan', 8, closed=True)
    cyl(0.032, 0.050, (0, 0, 0.632), 'baja_hitam', 18, 0.003)
    cyl(0.110, 0.010, (0, 0, 0.670), 'baja_hitam', 24, 0.002)
    # jok bundar berlapis kulit dengan pinggiran kayu
    lathe([(0, 0), (0.160, 0), (0.178, 0.006), (0.180, 0.020), (0.172, 0.026), (0, 0.026)], (0, 0, 0.679), 'kayu_walnut', 36)
    lathe([(0.168, 0), (0.176, 0.010), (0.174, 0.028), (0.155, 0.040), (0.10, 0.045), (0, 0.043)], (0, 0, 0.703), 'kulit_coklat', 36, smooth=60)
    tube([(0.1745 * math.cos(i * math.pi / 18), 0.1745 * math.sin(i * math.pi / 18), 0.7125) for i in range(36)], 0.003, 'kulit_coklat', 5, closed=True)
    cyl(0.011, 0.005, (0, 0, 0.7445), 'kulit_coklat', 12, 0.002)
    # sandaran rendah
    for s in (-1, 1):
        tube([(s * 0.085, 0.09, 0.676), (s * 0.090, 0.172, 0.682), (s * 0.095, 0.197, 0.715), (s * 0.095, 0.205, 0.86)], 0.0075, 'baja_hitam', 8)
    curved_rail(0.32, 0.030, 0.085, 0.045, (0, 0.166, 0.830), 'kulit_coklat', 4, 12, 0.010)
    interact('duduk', ['sit', 'drink', 'eat'], (0, -0.01, 0.747), 0, 'sit', approach=(0, 0.52))
    collider((0.36, 0.36, 0.75))
    collider((0.32, 0.07, 0.17), (0, 0.205, 0.75))
