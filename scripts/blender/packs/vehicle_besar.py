"""Truk layanan, truk niaga, dan bus."""
import math

import vehicle_kit as k
from environment_kit import raw
from vehicle_kit import (B, CY, DARK, HEAD, LA, PR, RIM, SP, SW, TAIL, TU, YELLOW, arches, axle, bays, beam, both, lamp, lightbar, line, mirrors, on, plate, rect,
                         stack, tag, text, twin, vehicle)

WHITE, RED, BLUE, GREEN, ALU = 'plastik_putih', 'plastik_merah', 'plastik_biru', 'plastik_hijau', 'aluminium'


def cab(y0, D, W, z0, H, p, R, yw, pat='pgp', cuts=(0, .10, .66, 1), slope=.20, bumper=DARK, belt=.50):
    """Kabin truk di atas roda depan. Muka depan di y0, belakang rata."""
    w, zb, y1 = W / 2, z0 + (H - z0) * belt, y0 + D
    o = stack([(bumper, z0, y0 + .04, y1, w - .03, .14, .07, .01), ('body', z0 + .26, y0, y1, w, .16, .08, .01), ('body', zb - .10, y0 + .01, y1, w, .16, .08, .01),
               ('glass', zb, y0 + .04, y1, w - .015, .13, .08, .01), ('-glass', (zb + H) / 2 - .1, y0 + .04 + slope * .45, y1, w - .035, .13, .07, .01),
               ('roof', H - .20, y0 + .04 + slope, y1 - .01, w - .07, .13, .06, .01), ('-roof', H - .07, y0 + .15 + slope, y1 - .05, w - .13, .16, .05, .01),
               ('roof', H, y0 + .35 + slope, y1 - .16, w - .30, .16, .03, .01)], p, cuts, pat, (0, .66, 1), 'gp', rear=False)
    arches(o, [(yw, R + .02, R + .09)], .42, w)
    a = z0 + .30
    lamp(o, rect(w * .62, a, w * .93, a + .17), nu=3)
    on(o, rect(-w * .55, a, w * .55, a + .20), 'f', DARK, 4)
    on(o, rect(-w * .55, a + .085, w * .55, a + .115), 'f', 'krom', 4, off=.016, d=0)
    line(o, y0 + .40, z0 + .5, zb)
    line(o, y0 + D * .78, z0 + .45, zb)
    twin(o, rect(y0 + D * .62, zb - .22, y0 + D * .74, zb - .185), 's', DARK, 1, 1, .014, 0)
    mirrors(w + .02, y0 + .12, zb + .12, DARK, 1.5)
    both(lambda s: TU([(s * .10, y0 + .03, zb + .03), (s * .55, y0 + .05, zb + .16)], .012, DARK, 4, d=0))
    plate(y0 - .015, z0 + .05)
    return o


def frame(y0, y1, z, W=.86, h=.22, d=2):
    B((W, y1 - y0, h), (0, (y0 + y1) / 2, z), 'baja_hitam', 0, d=d)


def tails(y, z, x, plat=True):
    if k.LV == 2:
        for s in (1, -1):
            a, b = s * x + .17, s * x - .17
            raw([(a, y + .03, z - .04), (b, y + .03, z - .04), (b, y + .03, z + .16), (a, y + .03, z + .16)], [[0, 1, 2, 3]], [TAIL], lambda c, _n: (c.x, c.z))
        return
    both(lambda s: B((.30, .05, .13), (s * x, y, z), TAIL, .01))
    B((x * 2 + .3, .08, .12), (0, y - .03, z - .16), 'baja_hitam', 0, d=1)
    if plat:
        plate(y + .035, z - .02, 180)


def flaps(y, x, R):
    both(lambda s: B((.5, .03, R * .9), (s * x, y + R + .10, .12), 'karet_hitam', 0, d=1))


def guard(y0, y1, x, z=.42):
    """Pagar samping antara roda depan dan belakang, dengan tangki solar."""
    for zz in (z, z + .22):
        both(lambda s: B((.03, y1 - y0, .06), (s * x, (y0 + y1) / 2, zz), ALU, 0, d=1))
    CY(.24, .85, (x - .32, y0 + .5, z + .15), ALU, 12, 1, 'y', bevel=.02)


# ================================================================== layanan

@vehicle('mobil_damkar', 'Mobil Pemadam Kebakaran', 'layanan', 2450000000, ['jalan', 'darurat'])
def mobil_damkar():
    p, R = RED, .48
    o = cab(-4.05, 2.65, 2.34, .42, 2.75, p, R, -2.95, 'pgpgp', (0, .06, .40, .50, .84, 1), bumper=WHITE)
    axle(-2.95, .98, R, .28, spokes=0, m=ALU, hull=1.17)
    axle(2.05, .88, R, .50, spokes=0, m=ALU, hull=1.17)
    frame(-1.3, 3.9, .50)
    # bodi peralatan
    b0 = stack([('body', .62, -1.34, 4.0, 1.17, .04, 0, 0), ('body', 2.42, -1.34, 4.0, 1.17, .04, 0, 0), ('body', 2.52, -1.30, 3.96, 1.13, .04, 0, 0)], p)
    arches(b0, [(2.05, R + .02, R + .11)], .62, 1.17)
    for y0, y1, z0 in ((-1.20, -.12, .80), (.02, 1.22, .80), (1.36, 2.72, 1.22), (2.86, 3.86, .80)):        # pintu gulung
        twin(b0, rect(y0, z0, y1, 2.16), 's', ALU, 1, 1, .012, 1)
        for i in range(1, 7):
            z = z0 + (2.16 - z0) * i / 7
            twin(b0, rect(y0 + .03, z, y1 - .03, z + .018), 's', DARK, 1, 1, .018, 0)
    twin(b0, rect(-1.20, 1.22, 3.86, 2.16), 's', ALU) if k.LV == 2 else None
    twin(b0, rect(-1.30, 2.22, 3.96, 2.38), 's', WHITE, 1, 1, .014)
    twin(o, rect(-3.75, .98, -1.45, 1.12), 's', WHITE, 3, 1, .010, 1)
    on(b0, rect(-.72, .92, .72, 2.10), 'b', ALU)
    tag(b0, 'PEMADAM', .24, 0, 2.27, 'b', WHITE, d=0)
    tag(o, 'PEMADAM', .30, 0, 1.33, 'f', WHITE, off=.03, d=0)
    tag(o, '113', .34, -1.72, 1.33, 's', WHITE, d=0)
    # tangga di atas, dua tingkat
    for dz, x, m in ((0, .42, ALU), (.20, .33, WHITE)):
        both(lambda s: B((.07, 5.9 - dz * 3, .12), (s * x, .95 + dz, 2.78 + dz), m, 0, d=1))
        for i in range(k.pick(15, 8, 0)):
            B((x * 2, .05, .05), (0, -1.8 + i * k.pick(.40, .75, 1), 2.81 + dz), m, 0)
    B((.86, 5.9, .10), (0, .95, 2.78), ALU, 0) if k.LV == 2 else None
    B((1.0, .16, .28), (0, -.95, 2.50), DARK, 0, d=1)
    B((1.0, .16, .28), (0, 3.10, 2.50), DARK, 0, d=1)
    CY(.10, .40, (.80, .4, 2.52), RED, 10, 1)                                       # meriam air
    TU([(.80, .4, 2.95), (.80, .1, 3.02), (.80, -.7, 3.22)], .07, 'krom', 8, d=1)
    CY(.30, .55, (-.80, 1.0, 2.80), YELLOW, 14, 1, 'x')                              # gulungan selang
    lightbar(-3.35, 2.74, 1.5)
    tails(4.02, .80, .92)
    flaps(2.05, .88, R)


@vehicle('truk_sampah', 'Truk Sampah', 'layanan', 720000000, ['jalan', 'kebersihan'])
def truk_sampah():
    p, R = GREEN, .43
    cab(-3.35, 1.75, 2.05, .40, 2.32, WHITE, R, -2.55)
    axle(-2.55, .86, R, .24, spokes=0, hull=1.025)
    axle(1.15, .80, R, .46, spokes=0)
    frame(-1.6, 2.4, .50)
    # bak pemadat: sisi melengkung ke atas
    prof = [(-1.50, .74), (2.10, .74), (2.10, 2.55), (1.9, 2.66), (-1.25, 2.66), (-1.50, 2.45)]
    PR(prof, 2.10, (0, 0, 0), p, 'yz', bevel=.03)
    for y in (-1.05, -.35, .35, 1.05, 1.75):
        both(lambda s: B((.07, .10, 1.72), (s * 1.06, y, .80), p, 0, d=1))
    both(lambda s: B((.03, 3.5, .20), (s * 1.066, .30, .80), WHITE, 0, d=1))
    # mulut pemuat belakang
    PR([(2.12, .62), (3.05, .52), (3.35, .95), (3.10, 1.45), (2.95, 2.25), (2.55, 2.78), (2.12, 2.78)], 2.04, (0, 0, 0), YELLOW, 'yz', bevel=.03)
    on_face = [(-.84, 3.235, 1.02), (.84, 3.235, 1.02), (.84, 3.03, 1.90), (-.84, 3.03, 1.90)]
    raw([(x, y + .05, z) for x, y, z in on_face], [[1, 0, 3, 2]], [DARK], lambda c, _n: (c.x, c.z))
    both(lambda s: TU([(s * 1.08, 2.25, 2.55), (s * 1.08, 2.75, 1.25)], .05, 'krom', 6, d=1))
    both(lambda s: TU([(s * .92, 3.20, 1.95), (s * .92, 3.36, 1.65), (s * .92, 3.40, 1.15)], .025, DARK, 5, d=0))
    B((1.9, .34, .05), (0, 3.30, .48), 'baja_hitam', 0, d=1)
    # tong sampah terangkat
    B((.52, .50, .75), (.38, 3.62, .60), BLUE, .03, d=1, taper=1.12)
    B((.60, .58, .06), (.38, 3.62, 1.35), BLUE, .01, d=1)
    k.text('JAGA KEBERSIHAN', .28, (1.105, .35, 1.62), WHITE, 'l', 0)
    k.text('JAGA KEBERSIHAN', .28, (-1.105, .35, 1.62), WHITE, 'r', 0)
    SP(.11, (0, 2.35, 2.86), YELLOW, 8, d=1)
    both(lambda s: B((.12, .05, .30), (s * .94, 3.22, .66), TAIL, 0))
    guard(-1.85, .55, .90)
    flaps(1.15, .80, R)


@vehicle('mobil_tentara', 'Truk Tentara', 'layanan', 1350000000, ['jalan', 'pertahanan'])
def mobil_tentara():
    p, c, R = 'daun_tua', 'kain_hijau', .56
    o = stack([('body', .78, -3.10, -.95, .98, .10, .04, .01), ('body', 1.18, -3.20, -.95, 1.04, .12, .05, .01), ('body', 1.48, -3.10, -.95, 1.02, .16, .05, .01),
               ('body', 1.60, -2.10, -.95, 1.02, .08, .03, .01), ('glass', 1.66, -2.05, -.95, .98, .08, .03, .01), ('roof', 2.24, -1.88, -.96, .95, .08, .03, .01), ('roof', 2.36, -1.72, -1.02, .80, .1, .02, .01)],
              p, (0, .12, .84, 1), 'pgp', (0, .84, 1), 'gp')
    ys = (-2.35, 1.0, 2.35)
    arches(o, [(ys[0], R + .06, R + .14)], .5, 1.04)
    axle(list(ys), .92, R, .34, spokes=0, m=p, hull=1.04, cheap=k.LV == 2)
    frame(-3.0, 3.1, .74)
    B((2.2, .14, .26), (0, -3.32, .66), 'baja_hitam', .02)
    both(lambda s: TU([(s * .62, -3.38, .90), (s * .62, -3.40, 1.42)], .04, 'baja_hitam', 6, d=1))
    TU([(-.62, -3.40, 1.42), (.62, -3.40, 1.42)], .04, 'baja_hitam', 6, d=1)
    both(lambda s: CY(.11, .05, (s * .82, -3.21, 1.22), HEAD, 10, 1, 'y'))
    twin(o, rect(.72, 1.12, .92, 1.32), 'f', HEAD) if k.LV == 2 else None
    for i in range(6):
        on(o, rect(-.45 + i * .16, .92, -.35 + i * .16, 1.38), 'f', DARK, 1, 2, d=0)
    on(o, rect(-.46, .92, .46, 1.38), 'f', DARK, 1) if k.LV else None
    line(o, -1.95, .95, 1.62)
    on(o, rect(-.02, 1.70, .02, 2.2), 'f', p, 1, 1, .02, 1)
    # bak dengan terpal melengkung
    B((2.16, 4.05, .10), (0, 1.18, 1.10), p, 0, d=1)
    both(lambda s: B((.06, 4.05, .62), (s * 1.06, 1.18, 1.12), p, 0))
    B((2.1, .06, .62), (0, 3.18, 1.12), p, 0)
    n = k.pick(10, 6, 3)
    arc = [(-1.05 * math.cos(math.pi * i / n), 1.74 + (.62 + .52 * math.sin(math.pi * i / n)) * (0 if i in (0, n) else 1)) for i in range(n + 1)]
    if k.LV == 2:
        arc = [(-1.05, 1.74), (-1.0, 2.45), (-.5, 2.85), (.5, 2.85), (1.0, 2.45), (1.05, 1.74)]
    PR(arc, 4.02, (0, 1.18, 0), c, 'xz', bevel=0, smooth=50)
    for i in range(6):
        y = -.72 + i * .76
        TU([(x * 1.012, y, z + .012) for x, z in arc], .022, p, 4, d=0)
    raw([(-.86, 3.20, 1.78), (.86, 3.20, 1.78), (.80, 3.20, 2.40), (.42, 3.20, 2.68), (-.42, 3.20, 2.68), (-.80, 3.20, 2.40)], [[0, 1, 2, 3, 4, 5][::-1]], [DARK], lambda q, _n: (q.x, q.z))
    B((.24, .42, .60), (1.02, -.62, .80), 'baja_hitam', .02, d=1)
    both(lambda s: B((.20, .04, .10), (s * .95, 3.22, .92), TAIL, 0))
    twin(o, rect(-1.72, 1.05, -1.18, 1.36), 's', p, 1, 1, .004, 0)
    tag(o, '2045-07', .17, -1.45, 1.22, 's', WHITE, d=0)
    k.text('2045-07', .17, (.55, 3.216, 1.42), WHITE, 'b', 0)
    mirrors(1.04, -1.98, 1.72, DARK, 1.4)
    SP(.09, (-.6, -1.4, 2.40), YELLOW, 8, d=0)


# ================================================================== niaga

@vehicle('truk_boks', 'Truk Boks', 'niaga', 395000000, ['jalan', 'niaga'])
def truk_boks():
    p, R = 'cat_putih', .40
    cab(-3.10, 1.62, 1.95, .38, 2.16, p, R, -2.38)
    axle(-2.38, .83, R, .22, spokes=0, hull=.975)
    axle(1.55, .77, R, .42, spokes=0)
    frame(-1.5, 3.1, .48)
    x, y0, y1, z0, z1 = 1.04, -1.38, 3.12, .82, 2.92
    b0 = stack([('body', z0, y0, y1, x, .02, 0, 0), ('body', z1, y0, y1, x, .02, 0, 0)], p, under='baja_hitam')
    for z in (z0 - .02, z1 - .05):                               # rangka aluminium
        both(lambda s: B((.05, y1 - y0 + .06, .08), (s * (x + .005), (y0 + y1) / 2, z), ALU, 0, d=2 if z > 2 else 1))
        B((2 * x + .06, .05, .08), (0, y1 + .01, z), ALU, 0, d=1)
    for y in (y0, y1):
        both(lambda s: B((.05, .05, z1 - z0), (s * (x + .005), y, z0), ALU, 0, d=1))
    on(b0, rect(-.012, z0 + .1, .012, z1 - .08), 'b', DARK, d=1)
    for q in (-.42, .42):
        TU([(q, y1 + .04, z0 + .08), (q, y1 + .04, z1 - .1)], .018, 'krom', 4, d=0)
    twin(b0, [(y0 + .4, 1.12), (y1 - .4, 1.12), (y1 - .4, 1.30), (y0 + .4, 1.30)], 's', BLUE, d=2)
    tag(b0, 'KURIR NUSA', .52, .87, 2.08, 's', BLUE, d=1, bold=.008)
    tag(b0, 'antar sampai depan pintu', .20, .87, 1.62, 's', DARK, d=0)
    B((1.2, .5, .32), (0, -1.55, 2.32), WHITE, .04, d=1)               # unit pendingin di atas kabin
    tails(3.14, .56, .82)
    guard(-1.75, .95, .86, .40)
    flaps(1.55, .77, R)


@vehicle('truk_pasir', 'Truk Pasir', 'niaga', 460000000, ['jalan', 'niaga', 'proyek'])
def truk_pasir():
    p, c, R = 'cat_putih', 'cat_terakota', .45
    cab(-3.20, 1.70, 2.05, .42, 2.32, p, R, -2.42)
    axle(-2.42, .87, R, .25, spokes=0, hull=1.025)
    axle(1.45, .82, R, .48, spokes=0)
    frame(-1.6, 2.9, .54)
    y0, y1, z = -1.38, 3.05, .98
    B((2.12, y1 - y0, .10), (0, (y0 + y1) / 2, z), c, 0, d=1)
    both(lambda s: B((.07, y1 - y0, 1.02), (s * 1.06, (y0 + y1) / 2, z), c, .01))
    B((2.1, .07, 1.32), (0, y0, z), c, .01)
    B((2.1, .07, 1.02), (0, y1, z), c, .01)
    B((2.15, .75, .06), (0, y0 - .32, z + 1.30), c, .01, d=1)              # pelindung atap kabin
    for i in range(6):
        both(lambda s: B((.08, .10, 1.0), (s * 1.12, y0 + .3 + i * .78, z), c, 0, d=1))
    both(lambda s: B((.02, y1 - y0 - .1, .10), (s * 1.105, (y0 + y1) / 2, z + .90), YELLOW, 0, d=0))
    # gundukan pasir
    n, m = k.pick(8, 5, 2), k.pick(5, 3, 2)
    vs = []
    for i in range(n + 1):
        for j in range(m + 1):
            u, v = i / n, j / m
            h = math.sin(math.pi * u) ** .6 * math.sin(math.pi * v) ** .7 if 0 < u < 1 and 0 < v < 1 else 0
            vs.append((-1.02 + 2.04 * v, y0 + .04 + (y1 - y0 - .08) * u, z + .84 + h * (.46 + .07 * math.sin(i * 2.1 + j * 1.7))))
    raw(vs, [[i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j] for i in range(n) for j in range(m)], ['pasir'], lambda q, _n: (q.x, q.y), smooth=80)
    k.text('SABAR MENANTI', .24, (0, y1 + .045, z + .62), YELLOW, 'b', 0, .006)
    k.text('rezeki tak ke mana', .15, (0, y1 + .045, z + .32), WHITE, 'b', 0)
    TU([(0, -1.1, .66), (0, -.95, 1.0)], .09, 'krom', 8, d=0)
    tails(3.0, .62, .86)
    guard(-1.75, .80, .90, .44)
    flaps(1.45, .82, R)


@vehicle('truk_tangki', 'Truk Tangki', 'niaga', 780000000, ['jalan', 'niaga'])
def truk_tangki():
    p, R = 'cat_putih', .48
    cab(-4.15, 1.95, 2.30, .46, 2.62, p, R, -3.20)
    axle(-3.20, .97, R, .28, spokes=0, hull=1.15)
    axle([1.35, 2.50], .90, R, .50, spokes=0, cheap=k.LV == 2)
    frame(-2.2, 3.9, .58)
    z = 1.86
    SW([(-2.02, z, .70, .52), (-1.96, z, 1.08, .86), (-1.80, z, 1.16, .94), (3.62, z, 1.16, .94), (3.78, z, 1.08, .86), (3.84, z, .70, .52)], WHITE, 20, 2.35, keep=(1, 4), s2=8, smooth=40)
    def band(y0, y1, m, d=1):
        SW([(y0, z, 1.17, .95), (y1, z, 1.17, .95)], m, 20, 2.35, d, s2=8, caps=False) if k.LV == 0 else SW([(y0, z, 1.18, .96), (y1, z, 1.18, .96)], m, 20, 2.35, d, s2=8)
    band(-1.45, -1.05, RED, 2)
    band(2.80, 3.20, RED, 2)
    for y in (-.45, .85, 2.10):
        band(y, y + .05, ALU, 0)
        CY(.26, .14, (0, y + .3, 2.76), ALU, 12, 1, bevel=.02)
    B((.55, 4.9, .04), (.0, .9, 2.80), 'baja_hitam', 0, d=1)
    both(lambda s: TU([(s * .42, -1.4, 2.76), (s * .42, -1.4, 3.02), (s * .42, 3.2, 3.02), (s * .42, 3.2, 2.76)], .02, ALU, 5, d=0))
    for sd, x in (('l', 1.19), ('r', -1.19)):
        k.text('BAHAN BAKAR', .42, (x, .88, 1.98), RED, sd, 1, .006)
        k.text('MUDAH TERBAKAR', .20, (x, .88, 1.62), DARK, sd, 0)
    both(lambda s: TU([(s * .22, 3.90, .75), (s * .22, 3.93, 2.2), (s * .22, 3.75, 2.86)], .022, ALU, 5, d=1))
    for i in range(6):
        B((.44, .03, .03), (0, 3.92, .85 + i * .25), ALU, 0, d=0)
    CY(.12, .40, (-.75, 3.78, .82), RED, 10, 1)
    for y in (1.35, 2.50):
        both(lambda s: B((.54, 1.0, .04), (s * .92, y, 1.03), DARK, 0, d=1))
    tails(3.92, .68, .92)
    guard(-2.0, .60, .98, .50)


@vehicle('truk_molen', 'Truk Molen', 'niaga', 1150000000, ['jalan', 'niaga', 'proyek'])
def truk_molen():
    import griya as g
    from mathutils import Matrix, Vector
    p, R = 'cat_putih', .50
    cab(-4.00, 1.90, 2.34, .48, 2.66, p, R, -3.08)
    axle(-3.08, .98, R, .28, spokes=0, hull=1.17)
    axle([1.05, 2.25], .91, R, .50, spokes=0, cheap=k.LV == 2)
    frame(-2.1, 3.4, .60)
    # tong berputar, sumbu miring naik ke belakang
    ang, o = -76, (0, -1.72, 1.72)
    prof = [(0, 0), (.55, 0), (.95, .55), (1.17, 1.45), (1.20, 2.40), (1.02, 3.35), (.66, 4.45), (.60, 4.62)]
    prof2 = [(0, 0), (.62, 0), (1.18, 1.35), (1.20, 2.45), (.60, 4.62)]
    seg = k.pick(20, 12, 7)
    g.lathe(prof if k.LV < 2 else prof2, o, 'cat_abu', seg=seg, rot=(ang, 0, 0), smooth=50)
    M = Matrix.Translation(Vector(o)) @ Matrix.Rotation(math.radians(ang), 4, 'X')

    def rad(h):
        q = prof if k.LV < 2 else prof2
        for (r0, z0), (r1, z1) in zip(q[1:], q[2:]):
            if z0 <= h <= z1:
                return r0 + (r1 - r0) * (h - z0) / (z1 - z0)
        return q[-1][0]
    # pita spiral merah melilit tong
    if k.LV == 2:                                        # dari jauh cukup dua gelang merah
        g.lathe([(1.03, 0), (1.21, .38)], M @ Vector((0, 0, .85)), RED, seg=7, rot=(ang, 0, 0))
        g.lathe([(1.13, 0), (.98, .38)], M @ Vector((0, 0, 2.85)), RED, seg=7, rot=(ang, 0, 0))
    for a0 in (0, math.pi) if k.LV < 2 else ():
        n = k.pick(40, 20, 9)
        vs = []
        for i in range(n + 1):
            t = i / n
            a = a0 + t * math.pi * 3
            for dz in (0, .38):
                h = .55 + t * 3.45 + dz
                r = rad(h) + k.pick(.035, .06, .09)
                vs.append(M @ Vector((r * math.cos(a), r * math.sin(a), h)))
        raw(vs, [[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(n)], [RED], lambda q, _n: (q.x, q.z), smooth=70)
    # penopang, corong, talang tuang
    PR([(-2.05, .80), (-1.35, .80), (-1.62, 2.25), (-2.05, 2.25)], 1.5, (0, 0, 0), 'baja_hitam', 'yz', bevel=0, d=1)
    both(lambda s: beam((s * .85, 2.45, .80), (s * .55, 2.50, 2.35), .14, .14, 'baja_hitam', d=1))
    both(lambda s: beam((s * .85, 3.25, .80), (s * .55, 2.60, 2.35), .14, .14, 'baja_hitam', d=1))
    LA([(.20, 0), (.62, .62)], (0, 3.02, 3.02), YELLOW, 10, d=1)
    PR([(2.95, 2.35), (3.15, 2.45), (3.85, 1.35), (3.70, 1.22)], .52, (0, 0, 0), YELLOW, 'yz', bevel=0, d=1)
    CY(.26, 1.5, (0, -1.90, 2.62), BLUE, 12, 1, 'x', bevel=.02)
    for y in (1.05, 2.25):
        both(lambda s: B((.54, 1.05, .04), (s * .93, y, 1.08), DARK, 0, d=1))
    tails(3.44, .74, .92)
    guard(-1.9, .30, .98, .52)


@vehicle('truk_kontainer', 'Truk Kontainer', 'niaga', 1650000000, ['jalan', 'niaga', 'pelabuhan'])
def truk_kontainer():
    p, c, R = 'cat_putih', 'cat_terakota', .50
    y = -7.45
    o = cab(y, 2.25, 2.46, .48, 3.15, p, R, y + 1.35, slope=.16, belt=.46)
    PR([(y + .95, 3.02), (y + 2.2, 3.02), (y + 2.2, 3.78), (y + 1.75, 3.72)], 1.9, (0, 0, 0), p, 'yz', bevel=.04, d=1)       # penyibak angin
    axle(y + 1.35, 1.05, R, .30, spokes=0, cheap=True, hull=1.23)
    axle([-3.55, -2.35], .97, R, .50, spokes=0, cheap=True)
    frame(y + 2.2, -1.75, .58, .9)
    both(lambda s: CY(.32, 1.15, (s * .86, -4.72, .82), ALU, 12, 1, 'y', bevel=.02))
    both(lambda s: CY(.07, 2.3, (s * .95, y + 2.38, 1.0), 'krom', 8, 1))
    # semitrailer
    frame(-4.0, 7.45, 1.10, 1.1, .26)
    axle([4.55, 5.75], .97, R, .50, spokes=0, cheap=True)
    both(lambda s: B((.12, .12, .95), (s * .75, -.7, .15), 'baja_hitam', 0, d=1))
    x, y0, y1, z0, z1 = 1.20, -4.72, 7.42, 1.38, 3.96
    if k.LV == 2:
        B((2 * x, y1 - y0, z1 - z0), (0, (y0 + y1) / 2, z0), c, 0)
    else:
        B((2 * x - .10, y1 - y0 - .06, z1 - z0 - .04), (0, (y0 + y1) / 2, z0 + .02), c, 0)
        n = k.pick(18, 10, 0)                                      # dinding bergelombang
        step = (y1 - y0 - .3) / n
        for s in (1, -1):
            vs, fs = [], []
            for i in range(n):
                a = y0 + .15 + i * step
                for dy, dx in ((0, 0), (step * .15, .04), (step * .5, .04), (step * .65, 0)):
                    vs += [(s * (x - .045 + dx), a + dy, z0 + .1), (s * (x - .045 + dx), a + dy, z1 - .1)]
            for i in range(len(vs) // 2 - 1):
                q = [2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1]
                fs.append(q if s > 0 else q[::-1])
            raw(vs, fs, [c], lambda q, _n: (q.y, q.z), smooth=20)
        for z in (z0, z1 - .14):
            both(lambda s: B((.10, y1 - y0, .14), (s * (x - .04), (y0 + y1) / 2, z), c, 0))
            for yy in (y0 + .05, y1 - .05):
                B((2 * x, .10, .14), (0, yy, z), c, 0)
        for yy in (y0 + .06, y1 - .06):
            both(lambda s: B((.12, .12, z1 - z0), (s * (x - .05), yy, z0), c, 0))
        for q in (-.75, -.35, .35, .75):
            TU([(q, y1 + .03, z0 + .1), (q, y1 + .03, z1 - .1)], .022, 'krom', 4, d=0)
        B((.03, .02, z1 - z0 - .2), (0, y1 - .01, z0 + .1), DARK, 0)
    for sd, s in (('l', 1), ('r', -1)):
        k.text('SAMUDRA RAYA', .80, (s * (x + .012), 1.3, 2.85), WHITE, sd, 1, .01)
    tails(7.46, 1.12, .95)
    both(lambda s: B((.03, 7.0, .08), (s * 1.10, 1.2, .82), ALU, 0, d=1))


# ================================================================== umum

def seats_door(o, y0, y1, z0, z1, m=ALU):
    """Pintu lipat kaca di sisi kiri: rangka terang, kaca gelap, garis tengah."""
    on(o, rect(y0 - .05, z0, y1 + .05, z1 + .05), 'l', m, 1, 2, .010, 1)
    on(o, rect(y0, z0 + .06, y1, z1), 'l', DARK, 1, 2, .018)
    c = (y0 + y1) / 2
    on(o, rect(c - .03, z0 + .06, c + .03, z1), 'l', m, 1, 2, .026, 1)


def board(o, s, z, w=1.0, h=.24, size=.17, side='f', off=.02):
    """Papan jurusan menyala."""
    on(o, rect(-w, z, w, z + h), side, DARK, 4, 1, off, 1)
    on(o, rect(-w + .06, z + .04, w - .06, z + h - .04), side, 'lampu_hangat', 4, 1, off + .02)
    tag(o, s, size, 0, z + h / 2, side, DARK, off=off + .05, d=0)


@vehicle('angkot', 'Angkot', 'umum', 165000000, ['jalan', 'umum'])
def angkot():
    p, R = GREEN, .30
    o = stack([('dark|body', .24, -1.86, 1.94, .74, .14, .06, .04), ('body', .32, -1.96, 2.00, .79, .16, .08, .04), ('body', .72, -1.97, 2.01, .80, .16, .08, .04),
               (YELLOW, .84, -1.94, 2.01, .80, .16, .08, .04), (WHITE, .92, -1.90, 2.01, .795, .15, .08, .04), ('glass', 1.00, -1.86, 2.00, .785, .13, .08, .04),
               ('-glass', 1.28, -1.66, 1.97, .765, .13, .07, .04), (WHITE, 1.60, -1.40, 1.92, .735, .13, .06, .04), ('-' + WHITE, 1.74, -1.22, 1.84, .66, .16, .05, .04), (WHITE, 1.77, -.95, 1.6, .45, .2, .03, .03)],
              p, (0, .20, .25, .55, .60, .95, 1), 'gpgpgp', (0, .95, 1), 'gp')
    arches(o, [(y, R + .01, R + .05) for y in (-1.22, 1.20)], .30, .80)
    axle([-1.22, 1.20], .69, R, .18, spokes=0, hull=.80)
    # pintu samping terbuka dengan bangku di dalam
    on(o, rect(-.62, .36, .42, 1.62), 'l', DARK, 1, 3, .012)
    B((.10, .95, .06), (.80, -.10, .30), ALU, 0, d=1)
    on(o, rect(-.28, .58, .40, .72), 'l', 'kulit_coklat', 1, 1, .03, 1)
    on(o, rect(.24, .72, .40, 1.15), 'l', 'kulit_coklat', 1, 2, .03, 1)
    TU([(.80, -.55, .75), (.80, -.55, 1.45)], .016, 'krom', 5, d=0)
    lamp(o, rect(.46, .56, .72, .72), nu=3)
    on(o, rect(-.40, .56, .40, .70), 'f', DARK, 3)
    on(o, rect(-.72, .34, .72, .46), 'f', DARK, 4, d=1)
    B((.95, .08, .24), (0, -1.02, 1.78), YELLOW, .01)
    text('01 TERMINAL', .125, (0, -1.066, 1.90), DARK, 'f', 0)
    tag(o, 'TERMINAL - PASAR - ALUN-ALUN', .115, 1.15, .62, 's', WHITE, d=0)
    twin(o, rect(.58, .62, .75, .98), 'b', TAIL, 1, 2)
    mirrors(.79, -1.66, 1.02, DARK, 1.1)
    plate(-1.985, .36, w=.36)
    plate(2.02, .50, 180, w=.36)


def bus(L, W, H, p, bands, n, floor=.32, slope=.18, belt=1.22, top=None, wrap=True, y=0.0, pre=.07, rear=True, r=.22):
    """Badan bus satu volume. bands = [(z, material)] di bawah garis jendela."""
    w, y0, y1 = W / 2, y - L / 2, y + L / 2
    top = top or H - .52
    f = lambda z: y0 + slope * max(0, z - .8) / (H - .8)
    lv = [('dark|body', floor, y0 + .10, y1 - .05, w - .05, r, .12, .05), ('-body', floor + .10, y0 + .02, y1, w, r, .14, .05)]
    lv += [(m, z, f(z), y1, w, r, .14, .05) for z, m in bands]
    lv += [('glass', belt, f(belt), y1, w - .005, r, .14, .05), ('body', top, f(top), y1 - .02, w - .03, r, .12, .05),
           ('-body', H - .16, f(H) + .06, y1 - .07, w - .10, r, .10, .05), ('body', H, f(H) + .30, y1 - .28, w - .38, r, .06, .04)]
    c, q = bays(n, .09, pre, .985)
    return stack(lv, p, c, q, (0, .985, 1), 'gp', wrap=wrap, rear=rear, smooth=40)


def bus_front(o, y0, W, z0, belt, w=.40):
    x = W / 2
    on(o, rect(-x * .80, z0 + .62, x * .80, belt + .06), 'f', DARK, 6, 1, .010)
    lamp(o, rect(x * .55, z0 + .22, x * .86, z0 + .40), nu=3)
    on(o, rect(-x * .8, z0 + .02, x * .8, z0 + .13), 'f', DARK, 5, d=1)
    both(lambda s: TU([(s * .15, y0 + .02, belt), (s * .75, y0 + .10, belt + .35)], .014, DARK, 4, d=0))
    plate(y0 - .02, z0 + .12)


def bus_back(o, y1, W, z0, zt):
    x = W / 2
    twin(o, rect(x * .72, z0 + .35, x * .90, z0 + .95), 'b', TAIL, 1, 1)
    on(o, rect(-x * .55, z0 + .28, x * .55, z0 + .74), 'b', DARK, 2, 1, d=1)
    plate(y1 + .02, z0 + .12, 180)


@vehicle('bus_kota', 'Bus Kota', 'umum', 1750000000, ['jalan', 'umum'])
def bus_kota():
    p, R = 'cat_putih', .48
    o = bus(11.8, 2.5, 3.10, p, [(.92, BLUE), (1.10, p)], 7)
    arches(o, [(y, R + .01, R + .08) for y in (-3.45, 2.75)], .45, 1.25)
    axle([-3.45, 2.75], 1.08, R, .28, spokes=0, hull=1.25)
    bus_front(o, -5.9, 2.5, .32, 1.22)
    bus_back(o, 5.9, 2.5, .32, 2.6)
    board(o, 'KOTA - TERMINAL', 2.60, 1.0, .28, .18, off=.05)
    seats_door(o, -5.15, -4.25, .40, 2.45)
    seats_door(o, -.95, .35, .40, 2.45)
    twin(o, [(3.6, .46), (5.2, .46), (5.75, 1.16), (4.5, 1.16)], 's', BLUE, 2, 2, .012)
    on(o, rect(1.6, 2.68, 3.4, 2.88), 'l', DARK, off=.02, d=1)
    tag(o, 'BUS KOTA', .30, -2.0, .72, 'r', BLUE, d=0)
    for y in (-1.6, 2.4):
        B((1.55, 2.0, .22), (0, y, 3.06), WHITE, .04, d=1)
    B((1.5, 6.0, .20), (0, .4, 3.08), WHITE, 0) if k.LV == 2 else None
    mirrors(1.27, -5.86, 1.95, DARK, 1.9)


@vehicle('bus_gandeng', 'Bus Gandeng', 'umum', 3200000000, ['jalan', 'umum', 'koridor'])
def bus_gandeng():
    p, R = RED, .48
    f = bus(9.0, 2.52, 3.15, p, [(.95, WHITE), (1.08, '-' + p)], 5, y=-4.55, rear=False)
    b0 = bus(8.0, 2.52, 3.15, p, [(.95, WHITE), (1.08, '-' + p)], 5, y=5.05, slope=0.0, pre=.03)
    arches(f, [(y, R + .01, R + .08) for y in (-6.55, -1.35)], .45, 1.26)
    arches(b0, [(6.25, R + .01, R + .08)], .45, 1.26)
    axle([-6.55, -1.35, 6.25], 1.09, R, .28, spokes=0, cheap=True, hull=1.26)
    # sambungan akordeon
    if k.LV == 2:
        B((2.3, 1.2, 2.5), (0, .50, .45), DARK, 0)
    else:
        for i in range(k.pick(6, 3, 0)):
            s = k.pick(.19, .38, 0)
            B((2.42, s * .62, 2.60), (0, -.02 + s * (i + .5), .42), 'kain_abu', .02)
        B((2.24, 1.2, 2.45), (0, .55, .48), DARK, 0)
    bus_front(f, -9.05, 2.52, .32, 1.22)
    bus_back(b0, 9.05, 2.52, .32, 2.6)
    board(f, 'KORIDOR 1', 2.64, 1.0, .28, .18, off=.05)
    for o, y in ((f, -8.0), (f, -4.0), (b0, 2.6)):
        seats_door(o, y - .55, y + .55, .40, 2.45, WHITE)
    tag(f, 'KORIDOR 1', .34, -4.0, .70, 'r', WHITE, d=0)
    twin(b0, [(7.0, .46), (8.0, .46), (8.6, .92), (7.6, .92)], 's', YELLOW, 1, 1, .012, 1)
    for y in (-6.0, -3.0, 4.6):
        B((1.55, 1.8, .22), (0, y, 3.11), WHITE, .04, d=1)
    mirrors(1.28, -9.0, 1.95, DARK, 1.9)


@vehicle('bus_sekolah', 'Bus Sekolah', 'umum', 890000000, ['jalan', 'umum', 'pendidikan'])
def bus_sekolah():
    p, R, L = YELLOW, .44, (4.05,)
    y1 = 4.05
    c, q = bays(7, .14, .12, .98)
    o = stack([('dark|body', .42, -3.95, y1 - .02, 1.08, .16, .12, .04), ('body', .52, -4.08, y1, 1.13, .2, .14, .04), ('body', 1.02, -4.08, y1, 1.15, .22, .16, .04),
               (DARK, 1.20, -4.00, y1, 1.15, .22, .16, .04), ('body', 1.27, -3.92, y1, 1.15, .22, .16, .04), ('body', 1.42, -3.05, y1, 1.15, .16, .12, .04),
               ('glass', 1.50, -2.98, y1, 1.145, .14, .12, .04), ('body', 2.30, -2.74, y1 - .02, 1.12, .14, .10, .04), ('-body', 2.62, -2.58, y1 - .08, 1.02, .2, .08, .04), ('body', 2.72, -2.3, y1 - .3, .70, .2, .05, .04)],
              p, c, q, (0, .98, 1), 'gp')
    ys = (-3.10, 2.35)
    arches(o, [(y, R + .02, R + .08) for y in ys], .45, 1.15)
    axle(list(ys), .99, R, .27, spokes=0, hull=1.15)
    twin(o, rect(-2.2, .74, 1.7, .79), 's', DARK, 1, 1, .008, 1)
    lamp(o, rect(.70, .86, .98, 1.08), nu=3)
    on(o, rect(-.52, .72, .52, 1.12), 'f', DARK, 4, 2)
    for i in range(4):
        on(o, rect(-.50, .78 + i * .09, .50, .80 + i * .09), 'f', 'krom', 4, off=.018, d=0)
    B((2.3, .14, .20), (0, -4.16, .46), DARK, .03, d=1)
    board(o, 'BUS SEKOLAH', 2.36, .78, .26, .18, off=.05)
    tag(o, 'BUS SEKOLAH', .26, -.1, 1.02, 's', DARK, d=1)
    tag(o, 'BUS SEKOLAH', .20, 0, 2.44, 'b', DARK, d=0)
    seats_door(o, -2.62, -1.88, .60, 2.24, DARK)
    # rambu berhenti lipat di sisi kanan
    CY(.24, .03, (-1.19, -2.1, 1.25), RED, 8, 1, 'x')
    k.text('STOP', .15, (-1.215, -2.1, 1.25), WHITE, 'r', 0)
    for s in (1, -1):
        B((.18, .10, .13), (s * .95, -2.66, 2.44), TAIL, .02, d=1)
        B((.18, .06, .13), (s * .85, 4.02, 2.40), TAIL, .02, d=1)
    twin(o, rect(.86, .85, 1.06, 1.12), 'b', TAIL)
    on(o, rect(-.40, .62, .40, 2.20), 'b', DARK, 1, 2, .006, 1)
    on(o, rect(-.34, .68, .34, 1.45), 'b', p, 1, 2, .012, 1)
    B((1.0, 1.3, .16), (0, 1.2, 2.70), WHITE, .03, d=1)
    mirrors(1.14, -3.05, 1.56, DARK, 1.6)
    plate(-4.24, .50)
    plate(4.07, .55, 180)


@vehicle('bus_wisata', 'Bus Wisata', 'umum', 2150000000, ['jalan', 'umum', 'pariwisata'])
def bus_wisata():
    p, R = 'cat_putih', .52
    o = bus(11.9, 2.52, 3.72, p, [(.62, p), (1.18, 'wallpaper_mega'), (1.62, p)], 5, floor=.34, slope=.42, belt=1.78, top=3.12, r=.28)
    ys = (-3.35, 2.70, 3.95)
    arches(o, [(y, R + .01, R + .07) for y in ys], .45, 1.26)
    axle(list(ys), 1.09, R, .29, spokes=6, cheap=k.LV == 2, hull=1.26)
    # kaca depan besar sampai bawah
    on(o, rect(-1.02, 1.10, 1.02, 2.98), 'f', DARK, 6, 3, .014)
    on(o, rect(-.85, 3.10, .85, 3.32), 'f', DARK, 4, 1, .02, 1)
    tag(o, 'PARIWISATA', .19, 0, 3.21, 'f', 'lampu_hangat', off=.06, d=0)
    lamp(o, [(.66, .72), (1.10, .76), (1.12, .94), (.72, .88)], nu=4)
    on(o, rect(-1.0, .42, 1.0, .56), 'f', DARK, 5, d=1)
    seats_door(o, -5.25, -4.45, .46, 2.80, p)
    for y in (-2.35, -1.05, .25, 1.55):                               # pintu bagasi
        line(o, y, .44, 1.14)
    twin(o, rect(-2.35, 1.13, 1.55, 1.145), 's', DARK, 1, 1, .004, 0)
    twin(o, rect(-.75, 1.79, -.55, 3.10), 's', p, 1, 2, .010, 1)
    tag(o, 'NUSANTARA TRANS', .40, -.4, .82, 's', BLUE, d=1, bold=.006)
    twin(o, rect(.94, .92, 1.10, 1.70), 'b', TAIL, 1, 2)
    on(o, rect(-.7, .62, .7, 1.05), 'b', DARK, 2, 1, d=1)
    B((1.7, 2.6, .20), (0, 1.0, 3.66), WHITE, .05, d=2)
    both(lambda s: TU([(s * 1.05, -5.62, 3.10), (s * 1.28, -6.02, 3.02), (s * 1.30, -6.12, 2.62)], .035, DARK, 6, d=1))
    both(lambda s: B((.22, .12, .46), (s * 1.30, -6.12, 2.18), DARK, .03, d=1))
    plate(-5.98, .60)
    plate(5.97, .46, 180)
