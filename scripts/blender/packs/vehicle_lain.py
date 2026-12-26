"""Roda dua dan tiga, rel, udara, air, dan alat berat."""
import math

from mathutils import Vector

import vehicle_kit as k
from environment_kit import raw
from vehicle_kit import (B, CY, DARK, HEAD, LA, PR, SP, SW, TAIL, TU, YELLOW, arches, axle, beam, both, cyc, lamp, lightbar, line, on, pick, plate, rect, stack, tag,
                         text, twin, vehicle, wheel)

WHITE, RED, BLUE, GREEN, ALU, STEEL = 'plastik_putih', 'plastik_merah', 'plastik_biru', 'plastik_hijau', 'aluminium', 'baja_hitam'
RUBBER, SEAT = 'karet_hitam', 'kulit_hitam'


def face(pts, m, d=2):
    """Satu bidang datar."""
    if k.LV > d:
        return None
    return raw(pts, [list(range(len(pts)))], [m], lambda c, _n: (c.x + c.y, c.z))


def fen(y, z, r, w, a0, a1, m, x=0, d=2):
    """Spatbor lengkung; sudut derajat, 0 = belakang (+Y), 90 = atas."""
    if k.LV > d:
        return None
    n, lip = pick(9, 5, 2), pick(.03, 0, 0)
    vs, fs = [], []
    prof = [(-w / 2, -lip), (-w / 2, 0), (w / 2, 0), (w / 2, -lip)] if lip else [(-w / 2, 0), (w / 2, 0)]
    q = len(prof)
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        vs += [(x + px, y + (r + o) * math.cos(a), z + (r + o) * math.sin(a)) for px, o in prof]
    for i in range(n):
        for j in range(q - 1):
            f = [i * q + j, i * q + j + 1, (i + 1) * q + j + 1, (i + 1) * q + j]
            fs.append(f if a1 < a0 else f[::-1])
    return raw(vs, fs, [m], lambda c, _n: (c.x, c.y + c.z), smooth=50)


# ================================================================== roda tiga

@vehicle('bajaj', 'Bajaj', 'umum', 68000000, ['jalan', 'umum'], thumb_az=42)
def bajaj():
    p, c, R = BLUE, 'kulit_hitam', .225
    o = stack([('body', .24, -.98, 1.20, .50, .26, .34, .06), ('-body', .34, -1.10, 1.28, .60, .30, .40, .06), ('body', .58, -1.12, 1.31, .635, .30, .42, .06),
               ('body', .86, -1.02, 1.30, .635, .28, .36, .06), ('glass', .96, -.94, 1.29, .62, .22, .28, .06), ('-glass', 1.26, -.74, 1.26, .60, .20, .22, .06),
               (c, 1.50, -.56, 1.22, .575, .20, .16, .06), ('-' + c, 1.64, -.44, 1.14, .52, .22, .12, .06), (c, 1.71, -.15, .85, .34, .2, .06, .04)],
              p, (0, .16, .20, .58, 1), 'gpxp', (0, .56, 1), 'gp', mats={'body': p}, rear=False)
    arches(o, [(.82, R + .02, R + .05)], .24, .635)
    # kanopi belakang dari terpal hitam, bukaan pintu sampai lantai, bangku di dalam
    twin(o, rect(.52, .98, 1.10, 1.48), 's', c, 1, 2, .010)
    on(o, rect(-.50, .98, .50, 1.50), 'b', c, 3, 2, .010)
    on(o, rect(-.20, 1.10, .20, 1.34), 'b', DARK, 1, 1, .02, 1)
    twin(o, rect(-.32, .34, .44, 1.0), 's', DARK, 1, 2, .012)
    twin(o, rect(.12, .60, .42, .74), 's', 'kulit_coklat', 1, 1, .024, 1)
    twin(o, rect(.28, .74, .42, 1.12), 's', 'kulit_coklat', 1, 2, .024, 1)
    twin(o, rect(-.32, .60, -.10, .92), 's', p, 1, 1, .022, 1)
    wheel(.53, .82, R, .12, spokes=0)
    wheel(-.53, .82, R, .12, spokes=0)
    cyc(-1.08, R, .11, solid=True, rim=ALU)
    fen(-1.08, R, R + .05, .17, 25, 175, p)
    TU([(.07, -1.08, R), (.07, -1.02, .52)], .022, ALU, 6, d=1)
    TU([(-.07, -1.08, R), (-.07, -1.02, .52)], .022, ALU, 6, d=1)
    CY(.085, .07, (0, -1.14, .74), DARK, 14, 1, 'y', bevel=.01)
    if k.LV < 2:
        CY(.07, .03, (0, -1.18, .74), HEAD, 14, 1, 'y')
    else:
        on(o, rect(-.09, .66, .09, .82), 'f', HEAD, off=.03)
    both(lambda s: SP(.035, (s * .40, -.93, .74), YELLOW, 8, d=0))
    TU([(-.02, -.80, 1.0), (.16, -.66, 1.32)], .010, DARK, 4, d=0)
    both(lambda s: B((.13, .03, .10), (s * .70, -.62, 1.06), DARK, .01, d=1))
    twin(o, rect(.42, .60, .54, .74), 'b', TAIL)
    on(o, rect(-.45, .30, .45, .50), 'b', DARK, 2, 1, d=0)
    tag(o, 'BAJAJ', .13, .95, .90, 's', WHITE, d=0)
    plate(1.32, .52, 180, w=.30)


@vehicle('becak', 'Becak', 'umum', 6500000, ['jalan', 'umum', 'tradisional'], thumb_az=48)
def becak():
    p, c, t = RED, BLUE, 'krom'
    R = .33
    for x in (.56, -.56):
        cyc(-.52, R, .05, x=x, solid=False, spokes=14)
        fen(-.52, R, R + .04, .10, 10, 175, YELLOW, x)
    cyc(1.02, R, .05, solid=False, spokes=14)
    fen(1.02, R, R + .04, .09, -10, 150, YELLOW)
    CY(.016, 1.16, (0, -.52, R), STEEL, 6, 1, 'x')
    # bak penumpang: lantai, dudukan, sandaran, sisi melengkung berlukis
    B((.92, .95, .04), (0, -.62, .34), 'kayu_jati', .008)
    B((.92, .46, .20), (0, -.30, .38), p, .01, d=1)
    B((.90, .50, .10), (0, -.32, .57), 'kulit_coklat', .03)
    B((.90, .09, .50), (0, -.07, .64), 'kulit_coklat', .03, rot=(-8, 0, 0))
    side = [(-1.08, .34), (-.02, .34), (.04, 1.12), (-.12, 1.12), (-.30, .82), (-.78, .74), (-1.12, .56)]
    both(lambda s: PR(side, .035, (s * .475, 0, 0), p, 'yz', bevel=.006))
    both(lambda s: face([(s * .497, -.92, .42), (s * .497, -.12, .42), (s * .497, -.10, .68), (s * .497, -.80, .62)], WHITE, 1))
    both(lambda s: face([(s * .501, -.62, .44), (s * .501, -.50, .52), (s * .501, -.62, .60), (s * .501, -.74, .52)], GREEN, 0))
    B((.94, .04, .10), (0, -1.08, .34), YELLOW, .01, d=1)
    B((.92, .30, .03), (0, -1.16, .28), 'kayu_jati', .006, d=1)
    # tudung lipat
    n = pick(7, 4, 2)
    arc = [(.10 - .95 * i / n, 1.10 + .50 * math.sin(math.radians(25 + 120 * i / n))) for i in range(n + 1)]
    vs, fs = [], []
    for y, z in [(.06, 1.02)] + arc:
        vs += [(-.50, y, z), (.50, y, z)]
    for i in range(len(vs) // 2 - 1):
        fs.append([2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2])
    raw(vs, fs, [c], lambda q, _n: (q.x, q.y), smooth=70)
    both(lambda s: raw([(s * .50, .06, 1.02)] + [(s * .50, y, z) for y, z in arc], [list(range(len(arc) + 1))], [c], lambda q, _n: (q.y, q.z)))
    both(lambda s: TU([(s * .49, .0, 1.05), (s * .49, arc[-1][0], arc[-1][1])], .012, t, 5, d=1))
    for i in range(9):
        B((.05, .012, .10), (-.40 + i * .10, arc[-1][0], arc[-1][1] - .10), YELLOW if i % 2 else WHITE, 0, d=0)
    # rangka belakang, setang, sadel, pedal, lampu
    TU([(0, -.05, .42), (0, .52, .40), (0, 1.02, R)], .024, GREEN, 6)
    TU([(0, .02, .95), (0, .50, .55), (0, .52, .40)], .022, GREEN, 6, d=1)
    TU([(0, .52, .40), (0, .66, .92)], .024, GREEN, 6)
    TU([(0, .64, .80), (0, 1.02, R)], .018, GREEN, 6, d=1)
    B((.17, .28, .07), (0, .68, .92), SEAT, .03)
    TU([(-.40, .20, 1.06), (-.40, .06, 1.02), (.40, .06, 1.02), (.40, .20, 1.06)], .018, t, 6, d=1)
    CY(.09, .03, (.04, .52, .40), STEEL, 10, 1, 'x')
    TU([(.05, .52, .40), (.10, .42, .27), (.20, .42, .27)], .014, t, 5, d=1)
    TU([(-.05, .52, .40), (-.10, .62, .53), (-.20, .62, .53)], .014, t, 5, d=1)
    both(lambda s: CY(.06, .06, (s * .40, -1.12, .52), HEAD, 10, 1, 'y'))


# ================================================================== roda dua

def bars(y, z, w=.34, back=.10, rise=.02, mir=True, m=DARK):
    """Setang, pegangan, kaca spion."""
    if k.LV == 2:
        return B((w * 2, .04, .04), (0, y + back * .5, z), m, 0)
    TU([(-w, y + back, z), (-w * .5, y, z + rise), (w * .5, y, z + rise), (w, y + back, z)], .013, m, 6)
    both(lambda s: TU([(s * w * .68, y + back * .66, z + .004), (s * w, y + back, z)], .020, RUBBER, 8))
    if mir:
        both(lambda s: TU([(s * w * .55, y, z + rise), (s * w * .72, y - .02, z + .18)], .006, m, 4, d=0))
        both(lambda s: B((.11, .025, .07), (s * w * .76, y - .02, z + .16), m, .01))


def plat_motor(y, z, tilt=-14):
    if k.LV == 0:
        B((.24, .008, .09), (0, y, z), WHITE, 0, rot=(tilt, 0, 0))
        text('G 45 YA', .05, (0, y + .012, z + .045), DARK, 'b', 0)


@vehicle('motor_sport', 'Motor Sport', 'roda_dua', 42000000, ['jalan'], thumb_az=62, thumb_el=14)
def motor_sport():
    p, R = 'cat_putih', .30
    yf, yr = -.70, .70
    cyc(yf, R, .12, solid=True, rim=ALU, spokes=5, ratio=.70)
    cyc(yr, R, .17, solid=True, rim=ALU, spokes=5, ratio=.68)
    fen(yf, R, R + .03, .13, 40, 165, p)
    both(lambda s: TU([(s * .085, yf, R), (s * .085, -.47, .88)], .024, YELLOW, 6, d=1))
    # selubung depan meruncing, kaca depan, lampu sipit
    f = SW([(-.80, .84, .05, .05), (-.70, .84, .13, .12), (-.52, .76, .19, .22), (-.24, .60, .20, .24), (.02, .50, .16, .18), (.16, .44, .08, .08)], p, 12, 2.3, keep=(0, 2, 5))
    SW([(-.66, .98, .07, .02), (-.52, 1.08, .11, .02), (-.44, 1.14, .08, .015)], DARK, 8, 2.2, d=1)
    twin(f, [(.03, .82), (.12, .86), (.13, .90), (.04, .87)], 'f', HEAD, 2, 1, .010, 1) if k.LV < 2 else on(f, rect(-.09, .80, .09, .92), 'f', HEAD, off=.03)
    twin(f, [(-.50, .52), (-.12, .44), (-.02, .56), (-.42, .72)], 's', RED, 3, 2, .006, 1)
    SW([(-.34, .88, .10, .06), (-.20, .94, .155, .10), (.02, .93, .15, .10), (.20, .84, .09, .06)], p, 12, 2.3, keep=(0, 1, 3))
    SW([(.12, .82, .09, .025), (.28, .81, .14, .035), (.44, .84, .13, .035)], SEAT, 10, 2.6, d=1)
    SW([(.22, .72, .10, .07), (.50, .82, .13, .08), (.80, .96, .08, .045), (.96, 1.02, .03, .015)], p, 10, 2.4, keep=(0, 1, 3))
    SW([(.44, .92, .09, .02), (.62, .97, .10, .025), (.78, 1.02, .06, .015)], SEAT, 10, 2.6, d=1)
    B((.12, .03, .035), (0, .945, .965), TAIL, .008)
    # mesin, rangka, lengan ayun, knalpot
    B((.26, .40, .34), (0, .02, .24), STEEL, .05)
    both(lambda s: beam((s * .15, -.36, .80), (s * .13, .26, .46), .035, .10, ALU, d=1))
    both(lambda s: beam((s * .12, .22, .40), (s * .12, yr, R), .04, .07, ALU, d=1))
    TU([(.06, -.20, .30), (.09, .10, .17), (.15, .34, .28)], .026, 'krom', 6, d=1)
    SW([(.32, .28, .03, .03, .19), (.40, .32, .055, .06, .20), (.74, .50, .055, .06, .20), (.78, .52, .03, .035, .20)], 'krom', 10, 2, d=1)
    both(lambda s: CY(.135, .008, (s * .068, yf, R), 'stainless', 14, 0, 'x'))
    bars(-.46, .93, .32, .06, 0)
    both(lambda s: B((.09, .04, .02), (s * .20, .30, .36), RUBBER, 0, d=0))
    TU([(-.08, .10, .26), (-.20, .16, .01)], .010, STEEL, 5, d=0)
    beam((0, .82, .93), (0, .925, .74), .05, .012, DARK, d=0)
    plat_motor(.93, .70, -24)


@vehicle('skuter', 'Skuter Matik', 'roda_dua', 21000000, ['jalan'], thumb_az=62, thumb_el=14)
def skuter():
    p, R = 'cat_putih', .245
    yf, yr = -.63, .62
    cyc(yf, R, .10, solid=True, rim=ALU, spokes=5, ratio=.66)
    cyc(yr, R, .12, solid=True, rim=ALU, spokes=5, ratio=.66)
    fen(yf, R, R + .035, .14, 20, 175, p)
    fen(yr, R, R + .04, .13, -10, 100, DARK, d=1)
    both(lambda s: TU([(s * .07, yf, R), (s * .06, -.50, .62)], .02, ALU, 6, d=1))
    # tameng depan lebar, batok setang, lantai datar, badan belakang membulat
    f = SW([(-.44, 1.00, .07, .05), (-.52, .92, .14, .07), (-.53, .74, .19, .085), (-.46, .52, .20, .065), (-.38, .34, .17, .04)], p, 12, 2.5, keep=(0, 2, 4))
    face([(-.18, -.43, .90), (.18, -.43, .90), (.17, -.34, .36), (-.17, -.34, .36)], 'cat_abu', 1)
    SW([(-.57, 1.02, .05, .04), (-.50, 1.04, .13, .07), (-.40, 1.06, .11, .05), (-.36, 1.07, .05, .02)], p, 10, 2.4, keep=(0, 1, 3))
    if k.LV < 2:
        twin(f, [(.02, .76), (.13, .80), (.15, .92), (.04, .88)], 'f', HEAD, 2, 1, .010, 1)
    else:
        on(f, rect(-.12, .74, .12, .90), 'f', HEAD, off=.03)
    B((.36, .46, .07), (0, -.14, .29), DARK, .02)
    SW([(.02, .42, .12, .10), (.12, .52, .17, .17), (.40, .60, .175, .15), (.72, .70, .13, .09), (.92, .76, .06, .035)], p, 12, 2.6, keep=(0, 2, 4))
    SW([(-.02, .74, .09, .025), (.10, .765, .145, .045), (.45, .785, .15, .045), (.74, .83, .10, .03)], SEAT, 12, 2.8, keep=(0, 2, 3))
    TU([(-.12, .56, .82), (-.11, .86, .90), (.11, .86, .90), (.12, .56, .82)], .012, 'krom', 6, d=1)
    B((.18, .04, .06), (0, .915, .735), TAIL, .015)
    both(lambda s: SW([(.10, .52, .02, .07, s * .165), (.30, .56, .02, .08, s * .178), (.55, .62, .015, .05, s * .165)], 'cat_abu', 8, 2.2, d=0))
    B((.14, .30, .20), (0, .30, .22), STEEL, .03, d=1)
    B((.10, .52, .13), (-.12, .42, .20), DARK, .03, d=1)
    SW([(.24, .24, .03, .03, .15), (.34, .27, .055, .055, .155), (.70, .36, .05, .055, .16), (.74, .37, .03, .03, .16)], STEEL, 10, 2, d=1)
    bars(-.44, 1.06, .33, .09, .01)
    TU([(-.08, .16, .24), (-.20, .22, .01)], .010, STEEL, 5, d=0)
    beam((0, .82, .70), (0, .895, .56), .05, .012, DARK, d=0)
    plat_motor(.90, .52)


@vehicle('motor_ojek', 'Motor Ojek', 'roda_dua', 19500000, ['jalan', 'umum'], thumb_az=62, thumb_el=14)
def motor_ojek():
    p, R = GREEN, .285
    yf, yr = -.62, .60
    cyc(yf, R, .085, solid=False, rim='krom', spokes=16, ratio=.80)
    cyc(yr, R, .095, solid=False, rim='krom', spokes=16, ratio=.80)
    fen(yf, R, R + .025, .11, 30, 170, p)
    fen(yr, R, R + .035, .12, -10, 118, DARK, d=1)
    both(lambda s: TU([(s * .07, yf, R), (s * .07, -.42, .84)], .021, ALU, 6, d=1))
    # tameng ramping, sayap kaki, rangka tengah, jok panjang
    f = SW([(-.40, .98, .06, .05), (-.48, .90, .12, .08), (-.46, .76, .13, .08), (-.40, .60, .09, .05), (-.36, .46, .05, .03)], p, 10, 2.4, keep=(0, 1, 4))
    both(lambda s: face([(s * .06, -.45, .80), (s * .22, -.34, .80), (s * .23, -.30, .46), (s * .16, -.29, .30), (s * .06, -.35, .36)], p, 1))
    both(lambda s: face([(s * .10, -.445, .74), (s * .19, -.375, .76), (s * .20, -.36, .60)], YELLOW, 0))
    SW([(-.55, 1.0, .05, .04), (-.49, 1.01, .09, .06), (-.38, 1.03, .08, .045)], p, 10, 2.4, d=1)
    CY(.055, .03, (0, -.56, 1.0), HEAD, 10, 1, 'y') if k.LV < 2 else on(f, rect(-.08, .84, .08, .98), 'f', HEAD, off=.04)
    SW([(-.38, .58, .05, .06), (-.10, .48, .07, .075), (.14, .60, .10, .10)], p, 10, 2.5)
    SW([(.02, .56, .08, .06), (.30, .66, .125, .09), (.66, .72, .10, .06), (.90, .78, .04, .02)], p, 10, 2.6, keep=(0, 1, 3))
    SW([(-.04, .72, .07, .02), (.10, .76, .125, .045), (.55, .80, .13, .045), (.72, .83, .08, .025)], SEAT, 10, 2.8, keep=(0, 1, 3))
    # boks antaran di belakang
    TU([(-.12, .56, .80), (-.12, .92, .83), (.12, .92, .83), (.12, .56, .80)], .012, 'krom', 6, d=1)
    B((.44, .42, .40), (0, .86, .86), p, .04)
    B((.45, .43, .045), (0, .86, 1.10), WHITE, .01, d=1)
    text('OJEK', .13, (0, 1.074, .99), WHITE, 'b', 1)
    for s, sd in ((1, 'l'), (-1, 'r')):
        text('OJEK', .13, (s * .224, .86, .99), WHITE, sd, 0)
    B((.15, .03, .05), (0, .925, .73), TAIL, .01)
    # helm penumpang tergantung di jok
    LA([(.115, 0), (.125, .07), (.10, .16), (.0, .20)], (.23, .30, .50), p, 10, d=1)
    face([(.33, .24, .56), (.34, .36, .56), (.33, .36, .63), (.32, .24, .63)], DARK, 0)
    B((.18, .28, .20), (0, .06, .24), ALU, .04)
    CY(.075, .26, (0, .10, .33), ALU, 12, 1, 'x', bevel=.015)
    TU([(.04, -.12, .30), (.10, .10, .19), (.13, .34, .24)], .016, 'krom', 6, d=1)
    SW([(.32, .22, .02, .02, .135), (.40, .24, .04, .045, .14), (.76, .33, .042, .047, .14), (.80, .34, .02, .02, .14)], 'krom', 10, 2, d=1)
    both(lambda s: beam((s * .08, .18, .34), (s * .08, yr, R), .022, .04, STEEL, d=1))
    both(lambda s: TU([(s * .10, yr, R), (s * .10, .50, .64)], .018, RED, 6, d=0))
    bars(-.40, 1.03, .33, .10)
    B((.09, .02, .15), (.02, -.42, 1.08), DARK, .01, d=0)              # ponsel penunjuk jalan
    face([(-.015, -.408, 1.09), (.055, -.408, 1.09), (.055, -.408, 1.22), (-.015, -.408, 1.22)], 'lampu_putih', 0)
    TU([(-.08, .06, .24), (-.20, .12, .01)], .009, STEEL, 5, d=0)
    beam((0, .84, .74), (0, .925, .60), .05, .012, DARK, d=0)
    plat_motor(.93, .56)


@vehicle('sepeda', 'Sepeda Kota', 'roda_dua', 2400000, ['jalan', 'olahraga'], thumb_az=66, thumb_el=12)
def sepeda():
    p, R, yf, yr = 'cat_hijau_sage', .335, -.54, .52
    cyc(yf, R, .038, solid=False, spokes=18, ratio=.92)
    cyc(yr, R, .038, solid=False, spokes=18, ratio=.92)
    fen(yf, R, R + .03, .055, 30, 170, p, d=1)
    fen(yr, R, R + .03, .055, -10, 150, p, d=1)
    bb, head, seat = (0, .08, .29), (0, -.35, .80), (0, .22, .84)
    TU([head, (0, -.20, .52), bb], .021, p, 7)                          # rangka melengkung rendah
    TU([(0, -.37, .72), (0, -.12, .40), (0, .11, .42)], .016, p, 6, d=1)
    TU([bb, seat], .018, p, 7)
    both(lambda s: TU([bb, (s * .05, yr, R)], .010, p, 5, d=1))
    both(lambda s: TU([(0, .17, .66), (s * .05, yr, R)], .010, p, 5, d=1))
    TU([(0, .17, .62), (0, yr, R)], .016, p, 4) if k.LV == 2 else None
    TU([(0, -.34, .84), (0, yf + .06, .64)], .020, p, 7)
    both(lambda s: TU([(s * .02, yf + .08, .68), (s * .045, yf + .05, .60), (s * .045, yf, R)], .011, p, 5, d=1))
    TU([(0, yf + .06, .64), (0, yf, R)], .02, p, 4) if k.LV == 2 else None
    TU([(0, -.34, .80), (0, -.31, 1.0)], .012, 'krom', 6)
    if k.LV < 2:
        TU([(-.27, -.12, 1.03), (-.24, -.24, 1.05), (-.10, -.31, 1.0), (.10, -.31, 1.0), (.24, -.24, 1.05), (.27, -.12, 1.03)], .011, 'krom', 6)
        both(lambda s: TU([(s * .275, -.11, 1.03), (s * .25, -.21, 1.045)], .017, 'kulit_coklat', 6))
    else:
        B((.54, .05, .04), (0, -.22, 1.01), 'krom', 0)
    SW([(.08, .88, .025, .015), (.18, .89, .05, .028), (.30, .90, .095, .035), (.35, .90, .07, .02)], 'kulit_coklat', 10, 2.4, keep=(0, 2, 3))
    # keranjang depan dan boncengan
    B((.32, .24, .20), (0, -.54, .76), 'rotan', .02, taper=1.12)
    B((.30, .22, .01), (0, -.54, .955), 'kayu_walnut', 0, d=0)
    B((.12, .36, .018), (0, .55, .72), STEEL, .004, d=1)
    both(lambda s: TU([(s * .055, .66, .72), (s * .055, yr, R)], .007, STEEL, 4, d=0))
    CY(.085, .010, (.035, .08, .29), 'krom', 14, 1, 'x')
    B((.012, .44, .055), (.050, .30, .30), DARK, .004, d=1)
    TU([(.04, .08, .29), (.09, .0, .16), (.16, .0, .16)], .010, STEEL, 5, d=1)
    TU([(-.03, .08, .29), (-.09, .16, .42), (-.16, .16, .42)], .010, STEEL, 5, d=1)
    both(lambda s: B((.08, .07, .02), (s * .15, .08 - s * .08, .29 - s * .13 - .01), RUBBER, 0, d=1))
    CY(.03, .05, (0, -.70, .74), HEAD, 8, 1, 'y')
    B((.05, .02, .04), (0, .74, .69), TAIL, 0)
    TU([(-.03, .12, .28), (-.14, .22, .01)], .008, STEEL, 4, d=0)


@vehicle('sepeda_listrik', 'Sepeda Listrik', 'roda_dua', 5200000, ['jalan', 'listrik'], thumb_az=62, thumb_el=14)
def sepeda_listrik():
    p, R = 'cat_biru_langit', .215
    yf, yr = -.55, .52
    cyc(yf, R, .065, solid=True, rim=ALU, spokes=6, ratio=.74)
    cyc(yr, R, .065, solid=True, rim=ALU, spokes=6, ratio=.74)
    fen(yf, R, R + .03, .09, 20, 170, p)
    fen(yr, R, R + .03, .09, -5, 150, p)
    f = SW([(-.40, .86, .05, .04), (-.44, .72, .10, .045), (-.40, .52, .11, .035), (-.33, .32, .10, .025)], p, 10, 2.5, keep=(0, 1, 3))
    both(lambda s: TU([(s * .05, yf, R), (s * .045, -.43, .60)], .015, ALU, 5, d=1))
    B((.24, .56, .06), (0, -.08, .235), p, .02)
    B((.22, .50, .012), (0, -.08, .296), DARK, 0, d=1)
    SW([(.14, .34, .08, .09), (.24, .42, .11, .13), (.52, .50, .08, .07), (.68, .56, .03, .02)], p, 10, 2.5, keep=(0, 1, 3))
    B((.14, .16, .20), (0, .24, .22), DARK, .02, d=1)                                    # baterai
    TU([(0, .22, .50), (0, .20, .72)], .022, ALU, 7)
    SW([(.06, .74, .05, .02), (.16, .755, .10, .035), (.30, .765, .11, .035)], SEAT, 10, 2.6)
    SW([(.42, .62, .08, .02), (.52, .625, .11, .03), (.72, .635, .10, .025)], SEAT, 10, 2.6, d=1)
    TU([(-.09, .66, .60), (-.09, .76, .84), (.09, .76, .84), (.09, .66, .60)], .010, 'krom', 6, d=1)
    B((.18, .035, .11), (0, .755, .74), SEAT, .012)
    TU([(0, -.38, .82), (0, -.34, 1.0)], .016, ALU, 6)
    bars(-.33, 1.0, .29, .08, .01, mir=True)
    B((.30, .22, .19), (0, -.58, .68), 'plastik_hitam', .015, taper=1.12)                 # keranjang
    B((.28, .20, .01), (0, -.58, .865), 'cat_abu', 0, d=0)
    on(f, rect(-.05, .56, .05, .64), 'f', HEAD, 1, 1, .02)
    B((.08, .02, .04), (0, .70, .52), TAIL, 0)
    CY(.05, .012, (.085, .06, .25), 'krom', 10, 0, 'x')
    both(lambda s: B((.07, .05, .02), (s * .16, .06 + s * .06, .22), RUBBER, 0, d=0))
    tag(f, 'e', .10, 0, .74, 'f', WHITE, off=.012, d=0)


@vehicle('gerobak_sayur', 'Gerobak Sayur', 'roda_dua', 4800000, ['jalan', 'makanan', 'tradisional'], thumb_az=52, thumb_el=22)
def gerobak_sayur():
    p, w = BLUE, 'kayu_jati'
    for x in (.50, -.50):
        cyc(-.10, .34, .05, x=x, solid=False, spokes=12)
    CY(.016, 1.0, (0, -.10, .34), STEEL, 6, 1, 'x')
    B((.84, 1.60, .34), (0, -.10, .42), p, .012)
    both(lambda s: B((.012, 1.40, .16), (s * .424, -.10, .51), YELLOW, 0, d=1))
    for sd, x in (('l', .434), ('r', -.434)):
        text('SAYUR SEGAR', .15, (x, -.10, .59), RED, sd, 0, .003)
    B((.94, 1.70, .05), (0, -.10, .76), w, .008)
    for y in (-.92, .72):
        B((.92, .03, .12), (0, y, .80), w, .004, d=1)
    both(lambda s: B((.03, 1.64, .12), (s * .455, -.10, .80), w, .004, d=1))
    # sayur dan buah dalam petak-petak: baris bulat di dekat, gundukan warna di jauh
    rows = [('daun_muda', .085), (RED, .05), ('daun_hijau', .09), ('cat_terakota', .05), (YELLOW, .055), ('plastik_putih', .055)]
    for i, (m, r) in enumerate(rows):
        y = -.80 + i * .275
        if k.LV:
            B((.84, .24, r * 1.7 + .03), (0, y, .80), m, 0, taper=.8)
            continue
        B((.84, .25, .07), (0, y, .80), m, 0)
        n = int(.80 / (r * 2))
        for j in range(n):
            q = -.40 + .80 * (j + .5) / n
            for t in ((-.055, .055) if r < .07 else (0,)):
                LA([(0, -r), (r * .87, -r * .5), (r * .87, r * .5), (0, r)], (q, y + t, .86 + r * .4), m, 6, smooth=80)
    # atap terpal dan ikatan sayur menggantung
    for y in (-.86, .66):
        both(lambda s: B((.035, .035, .98), (s * .43, y, .80), w, 0, d=2 if y < 0 or s > 0 else 1))
    vs = [(-.62, -1.05, 1.70), (-.62, .86, 1.70), (0, -1.05, 1.96), (0, .86, 1.96), (.62, -1.05, 1.70), (.62, .86, 1.70)]
    raw(vs, [[0, 2, 3, 1], [2, 4, 5, 3]], [YELLOW], lambda c, _n: (c.x, c.y))
    raw([(x, y, z - .10) for x, y, z in (vs[0], vs[1], vs[4], vs[5])] + [vs[0], vs[1], vs[4], vs[5]], [[0, 1, 5, 4][::-1], [2, 3, 7, 6]], [RED], lambda c, _n: (c.y, c.z))
    for i in range(6):
        m = ('daun_hijau', RED, 'daun_muda', YELLOW, 'daun_tua', 'cat_terakota')[i]
        for s in (1, -1):
            LA([(.0, 0), (.055, .06), (.045, .16), (.0, .24)], (s * .47, -.75 + i * .26, 1.32), m, 6, d=1)
            TU([(s * .47, -.75 + i * .26, 1.55), (s * .47, -.75 + i * .26, 1.70)], .004, 'kertas', 3, d=0)
    # gagang dorong dan kaki
    both(lambda s: beam((s * .38, .62, .70), (s * .38, 1.22, .88), .04, .04, w, d=1))
    CY(.022, .84, (0, 1.22, .90), w, 8, 2, 'x')
    both(lambda s: B((.04, .04, .42), (s * .36, .60, 0), w, 0, d=1))
    B((.24, .02, .16), (0, -.985, 1.45), 'kertas', 0, d=1)
    B((.18, .16, .14), (.20, .92, .74), 'stainless', .01, d=0)


# ================================================================== rel

def bogie(y, z=.0, r=.42, wb=1.05):
    axle([y - wb, y + wb], .72, r, .13, spokes=0, m=ALU, cheap=True, rim=.78)
    B((1.9, wb * 2 + .5, .26), (0, y, .42), STEEL, .02, d=1)
    both(lambda s: CY(.14, .34, (s * .98, y, .50), YELLOW, 8, 0))


def frac(ys, L, r=.17):
    a = L / 2 - r
    return tuple((y + a) / (2 * a) for y in ys)


def door(o, y, w, z0, z1, m, g0):
    """Pintu geser dua daun dengan kaca."""
    twin(o, rect(y - w / 2, z0, y + w / 2, z1), 's', m, 1, 1, .014)
    for s in (-1, 1):
        twin(o, rect(y + s * w * .25 - w * .17, g0, y + s * w * .25 + w * .17, z1 - .16), 's', DARK, 1, 1, .024, 1)
    twin(o, rect(y - .012, z0, y + .012, z1), 's', DARK, 1, 1, .022, 0)


@vehicle('kereta_komuter', 'Gerbong Kereta Komuter', 'rel', 14500000000, ['rel', 'umum'], thumb_az=50, thumb_el=16)
def kereta_komuter():
    p, L = WHITE, 20.0
    ys = [-9.83, -9.45, -7.25, -5.75, -3.55, -3.15, -.95, .95, 3.15, 3.55, 5.75, 7.25, 9.45, 9.83]
    cuts = (0, *frac(ys[1:-1], L), 1)
    o = stack([('dark', .86, -9.7, 9.7, 1.30, .10, .02, .02), ('body', 1.02, -10, 10, 1.46, .16, .06, .06), (RED, 1.42, -10, 10, 1.475, .16, .06, .06), ('-' + YELLOW, 1.66, -10, 10, 1.475, .16, .06, .06),
               ('body', 1.76, -10, 10, 1.475, .16, .06, .06), ('glass', 1.98, -10, 10, 1.475, .16, .06, .06), ('body', 2.78, -9.98, 9.98, 1.455, .16, .06, .06),
               ('-' + ALU, 3.18, -9.94, 9.94, 1.38, .18, .06, .06), (ALU, 3.42, -9.86, 9.86, 1.12, .2, .05, .05), (ALU, 3.56, -9.7, 9.7, .55, .2, .02, .02)],
              p, cuts, 'pgpgpgpgpgpgp', (0, .03, .97, 1), 'pgp', front=False, rear=False)
    for y in (-6.5, 0, 6.5):
        door(o, y, 1.36, 1.05, 2.98, ALU, 1.96)
    for sd in 'fb':
        on(o, rect(-1.30, 1.95, 1.30, 2.86), sd, DARK, 4, 1, .012)
        on(o, rect(-.40, 1.05, .40, 2.98), sd, ALU, 1, 1, .030, 1)
        on(o, rect(-.26, 1.95, .26, 2.72), sd, DARK, 1, 1, .040, 1)
        on(o, rect(-1.36, 1.24, 1.36, 1.44), sd, YELLOW, 4, 1, .014, 1)
        B((.34, .5, .24), (0, -9.95 if sd == 'f' else 9.95, .62), STEEL, 0, d=1)
    lamp(o, rect(.86, 1.52, 1.22, 1.74), nu=2, nv=1)
    twin(o, rect(.90, 1.52, 1.20, 1.72), 'b', TAIL)
    on(o, rect(-.62, 3.02, .62, 3.24), 'f', 'lampu_hangat', 2, 1, .02, 1)
    tag(o, 'KOMUTER', .20, 0, 3.13, 'f', DARK, off=.05, d=0)
    for y in (-3.2, 3.2):
        tag(o, 'KERETA KOMUTER', .26, y, 1.20, 's', RED, d=0)
    for y in (-6.9, 6.9):
        bogie(y)
    for y, w in ((-2.6, 2.2), (.4, 1.6), (3.0, 1.8)):
        both(lambda s: B((.55, w, .46), (s * .95, y, .44), STEEL, .01, d=1))
    for y in (-4.6, 3.4):
        B((1.5, 2.6, .20), (0, y, 3.50), ALU, .04, d=1)
    # pantograf
    y = 7.2
    if k.LV < 2:
        B((1.2, 1.5, .06), (0, y, 3.56), STEEL, 0)
        both(lambda s: TU([(s * .45, y + .6, 3.62), (s * .35, y - .55, 4.05), (s * .30, y + .30, 4.55)], .03, RED, 5))
        both(lambda s: B((1.5, .05, .04), (0, y + .30 + s * .14, 4.55), STEEL, 0))
    else:
        B((1.2, 1.4, .10), (0, y, 3.55), STEEL, 0)


@vehicle('kereta_mrt', 'Gerbong MRT', 'rel', 18500000000, ['rel', 'umum'], thumb_az=50, thumb_el=16)
def kereta_mrt():
    p, L = ALU, 18.0
    dy = (-6.3, -2.1, 2.1, 6.3)
    ys = []
    for a, b in zip(dy, dy[1:]):
        ys += [a + 1.0, b - 1.0]
    cuts = (0, *frac(ys, L), 1)
    o = stack([('dark', .80, -8.5, 8.5, 1.25, .2, .10, .10), ('body', .98, -8.80, 8.80, 1.42, .34, .16, .16), (BLUE, 1.36, -8.98, 8.98, 1.45, .36, .18, .18), ('body', 1.62, -9.0, 9.0, 1.45, .36, .18, .18),
               ('glass', 1.86, -8.98, 8.98, 1.45, .34, .18, .18), (BLUE, 2.74, -8.72, 8.72, 1.43, .32, .16, .16), (WHITE, 2.92, -8.62, 8.62, 1.40, .32, .16, .16),
               ('-' + WHITE, 3.26, -8.36, 8.36, 1.22, .34, .14, .14), (WHITE, 3.46, -8.0, 8.0, .80, .3, .08, .08)],
              p, cuts, 'pgpgpgp', (0, .10, .90, 1), 'pgp', wrap=True)
    for y in dy:
        door(o, y, 1.50, 1.0, 2.86, WHITE, 1.84)
    for sd in 'fb':
        on(o, rect(-1.18, 1.52, 1.18, 2.86), sd, DARK, 6, 3, .014, 1)               # topeng hitam
        on(o, rect(-1.10, 1.16, 1.10, 1.32), sd, DARK, 4, 1, .014, 1)
    twin(o, [(.62, 1.56), (1.16, 1.62), (1.18, 1.72), (.62, 1.64)], 'f', HEAD, 3, 1, .036)
    twin(o, [(.62, 1.56), (1.16, 1.62), (1.18, 1.72), (.62, 1.64)], 'b', TAIL, 3, 1, .036)
    on(o, rect(-.50, 2.56, .50, 2.76), 'f', 'lampu_hangat', 2, 1, .05, 1)
    tag(o, 'MRT KOTA', .15, 0, 2.66, 'f', DARK, off=.09, d=0)
    for y in (-4.2, 4.2):
        tag(o, 'MRT KOTA', .28, y, 1.16, 's', BLUE, d=0)
    for y in (-6.0, 6.0):
        bogie(y, r=.40)
    both(lambda s: B((.5, 5.6, .40), (s * .92, 0, .40), STEEL, .01, d=1))
    for y in (-5.2, 0, 5.2):
        B((1.35, 2.4, .16), (0, y, 3.42), WHITE, .05, d=1)


# ================================================================== udara dan air

@vehicle('helikopter', 'Helikopter', 'udara_air', 38000000000, ['udara'], thumb_az=52, thumb_el=16)
def helikopter():
    p = 'cat_putih'
    o = SW([(-.95, 1.62, .98, .92), (-.2, 1.74, 1.0, .90), (.75, 1.90, .80, .70), (1.55, 2.12, .40, .38), (2.2, 2.22, .24, .24), (5.6, 2.62, .13, .13)], p, 16, 2.4, keep=(0, 2, 3, 5), s2=8)
    n = SW([(-3.02, 1.24, .14, .12), (-2.86, 1.30, .42, .34), (-2.40, 1.42, .74, .62), (-1.65, 1.55, .93, .84), (-.95, 1.62, .98, .92)], DARK, 16, 2.4, keep=(0, 2, 4), s2=8)
    on(n, rect(-.03, 1.2, .03, 2.2), 'f', p, 1, 5, .012, 1)
    twin(n, [(-2.55, .98), (-.96, .80), (-.96, 1.40), (-2.75, 1.28)], 's', p, 5, 3, .014)
    twin(o, rect(-.80, 1.32, .30, 2.16), 's', DARK, 2, 3, .012)
    line(o, -.28, 1.0, 2.3, .05, 1)
    twin(o, rect(-.92, 1.06, 1.35, 1.22), 's', RED, 5, 1, .016)
    tag(o, 'PATROLI', .26, 3.35, 2.33, 's', RED, d=0)
    # rumah mesin, poros, baling-baling
    SW([(-.75, 2.62, .30, .10), (-.35, 2.70, .46, .22), (.55, 2.66, .42, .22), (1.25, 2.50, .22, .12)], p, 12, 2.6, keep=(0, 1, 3))
    both(lambda s: CY(.13, .4, (s * .28, 1.10, 2.62), STEEL, 10, 1, 'y'))
    CY(.10, .52, (0, -.05, 2.86), STEEL, 10, 1)
    CY(.24, .12, (0, -.05, 3.30), STEEL, 12, 1, bevel=.02)
    for i in range(4):
        a = math.radians(45 + 90 * i)
        c, s = math.cos(a), math.sin(a)
        q = lambda r, w, z: (r * c - w * s, -.05 + r * s + w * c, z)
        zz = (3.40, 3.40, 3.32, 3.32)
        face([q(.15, .10, zz[0]), q(.15, -.10, zz[1]), q(5.1, -.16, zz[2]), q(5.1, .16, zz[3])][::-1], DARK)
        face([q(4.7, .165, 3.335), q(4.7, -.165, 3.335), q(5.1, -.165, 3.33), q(5.1, .165, 3.33)][::-1], YELLOW, 1)
    # ekor
    PR([(4.85, 2.45), (5.35, 2.45), (6.05, 3.75), (5.65, 3.75)], .09, (0, 0, 0), RED, 'yz', bevel=.02)
    B((2.0, .36, .05), (0, 4.5, 2.52), p, .015)
    CY(.09, .22, (.14, 5.72, 3.05), STEEL, 8, 1, 'x')
    for i in range(2):
        a = math.radians(35 + 90 * i)
        c, s = math.cos(a) * .82, math.sin(a) * .82
        face([(.24, 5.72 - c - s * .08, 3.05 - s + c * .08), (.24, 5.72 + c - s * .08, 3.05 + s + c * .08), (.24, 5.72 + c + s * .08, 3.05 + s - c * .08), (.24, 5.72 - c + s * .08, 3.05 - s - c * .08)], DARK)
    # kaki luncur
    both(lambda s: TU([(s * 1.12, -2.35, .22), (s * 1.12, -2.1, .06), (s * 1.12, 1.35, .06)], .055, STEEL, 8, keep=(1, 2)) if k.LV < 2 else beam((s * 1.12, -2.2, .06), (s * 1.12, 1.35, .06), .10, .12, STEEL))
    for y in (-1.25, .55):
        both(lambda s: TU([(s * .45, y, .92), (s * .95, y, .62), (s * 1.12, y, .08)], .045, STEEL, 6, d=1))
        both(lambda s: beam((s * .55, y, 1.0), (s * 1.12, y, .08), .08, .08, STEEL)) if k.LV == 2 else None
    SP(.10, (0, -2.45, .84), HEAD, 8, d=1)


@vehicle('pesawat_penumpang', 'Pesawat Penumpang', 'udara_air', 640000000000, ['udara', 'umum'], thumb_az=52, thumb_el=22)
def pesawat_penumpang():
    p, z = 'cat_putih', 3.55
    st = [(-18.0, 3.20, .15, .15), (-17.5, 3.22, .75, .70), (-16.4, 3.34, 1.38, 1.36), (-14.8, 3.48, 1.82, 1.84), (-13.0, z, 1.95, 1.98), (8.0, z, 1.95, 1.98), (12.0, 3.95, 1.55, 1.55), (15.5, 4.40, .85, .90), (17.6, 4.72, .25, .28)]
    o = SW(st, p, 20, 2.0, keep=(0, 2, 4, 5, 8), s2=8, smooth=60)
    # jendela kokpit, kabin, pintu, garis warna
    twin(o, [(.06, 3.86), (.62, 3.84), (.92, 4.12), (.10, 4.28)], 'f', DARK, 3, 2, .02)
    twin(o, [(-16.1, 3.90), (-15.35, 3.95), (-15.3, 4.35), (-15.75, 4.30)], 's', DARK, 2, 2, .02, 1)
    if k.LV == 0:
        for i in range(38):
            y = -12.2 + i * .60
            if abs(y - 1.0) > .4:
                twin(o, rect(y - .13, 3.92, y + .13, 4.28), 's', DARK, 1, 1, .015)
    else:
        twin(o, rect(-12.4, 3.96, 10.2, 4.22), 's', DARK, 1, 1, .015)
    twin(o, rect(-14.0, 3.22, 10.5, 3.50), 's', BLUE, 6, 1, .015)
    twin(o, rect(-14.0, 3.04, 9.5, 3.15), 's', RED, 6, 1, .015, 1)
    for y in (-13.6, 9.6):
        twin(o, rect(y - .46, 3.10, y + .46, 4.95), 's', DARK, 1, 3, .012, 0)
        twin(o, rect(y - .42, 3.14, y + .42, 4.91), 's', p, 1, 3, .020, 0)
    for s, sd in ((1, 'l'), (-1, 'r')):                                # tulisan direbahkan mengikuti lengkung badan
        t = text('NUSANTARA AIR', .95, (s * 1.66, -7.2, z + 1.19), BLUE, sd, 1)
        if t:
            t.rotation_euler.x = math.radians(90 - 36)

    def wing(s, pts, th, m):
        """pts = [(x, y_depan, y_belakang, z)] dari pangkal ke ujung."""
        vs, fs = [], []
        for i, (x, a, b, zz) in enumerate(pts):
            t = th * (1 - .75 * i / (len(pts) - 1))
            c = a + (b - a) * .35
            vs += [(s * x, a, zz), (s * x, c, zz + t * .6), (s * x, b, zz), (s * x, c, zz - t * .4)]
        for i in range(len(pts) - 1):
            for j in range(4):
                q = [i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j]
                fs.append(q[::-1] if s > 0 else q)
        e = (len(pts) - 1) * 4
        fs.append([e, e + 1, e + 2, e + 3][::1 if s < 0 else -1])
        return raw(vs, fs, [m], lambda c, _n: (c.x, c.y), smooth=50)
    both(lambda s: wing(s, [(1.5, -3.6, 3.6, 2.55), (6.0, -.4, 3.8, 3.05), (17.2, 4.9, 6.3, 4.10)], .75, 'cat_abu'))
    both(lambda s: face([(s * 17.2, 4.95, 4.10), (s * 17.2, 6.3, 4.10), (s * 17.55, 7.0, 5.7), (s * 17.55, 6.3, 5.7)], BLUE))
    both(lambda s: wing(s, [(.4, 13.4, 16.4, 4.65), (6.2, 16.2, 17.6, 5.05)], .30, 'cat_abu'))
    PR([(11.2, 5.35), (13.6, 5.7), (16.0, 10.9), (18.0, 10.9), (17.2, 5.0)], .26, (0, 0, 0), BLUE, 'yz', bevel=.04)
    PR([(14.6, 8.0), (17.62, 8.0), (17.78, 9.3), (15.2, 9.3)], .32, (0, 0, 0), RED, 'yz', bevel=0)
    # mesin
    both(lambda s: SW([(-4.3, 1.62, 1.02, 1.02, s * 5.6), (-3.6, 1.62, 1.16, 1.14, s * 5.6), (-1.6, 1.68, 1.02, 1.02, s * 5.6), (-.3, 1.80, .55, .55, s * 5.6)], p, 16, 2, keep=(0, 2), s2=6))
    both(lambda s: CY(.90, .06, (s * 5.6, -4.31, 1.62), DARK, 16, 1, 'y'))
    both(lambda s: CY(.28, .30, (s * 5.6, -4.36, 1.62), ALU, 10, 0, 'y'))
    both(lambda s: B((.30, 2.4, .9), (s * 5.6, -.9, 2.3), p, .05, d=1))
    # roda pendarat
    B((.18, .18, 1.4), (0, -14.0, .6), ALU, 0, d=1)
    wheel(.24, -14.0, .42, .26, side=1, spokes=0, cheap=True)
    wheel(-.24, -14.0, .42, .26, side=-1, spokes=0, cheap=True)
    both(lambda s: B((.26, .26, 1.9), (s * 2.9, 1.9, .6), ALU, 0, d=1))
    for x in (2.55, 3.25):
        both(lambda s: wheel(s * x, 1.9, .56, .40, spokes=0, cheap=True) if k.LV < 2 or x > 3 else None)
    both(lambda s: SP(.10, (s * 17.3, 5.3, 4.1), RED if s > 0 else GREEN, 6, d=0))


def lambung(st, m, inner, rim=None, off=.05):
    """Lambung perahu terbuka. st = [(y, setengah_lebar, z_bibir, z_lunas)]."""
    st = st if k.LV < 2 else [st[0], st[1], st[len(st) // 2], st[-2], st[-1]]
    prof = [(1, 1), (.94, .55), (.62, .12), (0, 0)] if k.LV < 2 else [(1, 1), (.7, .2), (0, 0)]
    P = prof + [(-a, b) for a, b in prof[-2::-1]]
    n, vs, fs, ix = len(P), [], [], []
    for y, w, zg, zk in st:
        vs += [(w * a, y, zk + (zg - zk) * b) for a, b in P]
    for i in range(len(st) - 1):
        for j in range(n - 1):
            fs.append([i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j][::-1])
            ix.append(1 if j in (0, n - 2) and k.LV < 2 else 0)
    raw(vs, fs, [m, rim or m], lambda c, _n: (c.y, c.z), ix, 50)
    # geladak dalam
    vs, fs = [], []
    for y, w, zg, zk in st:
        zz = zk + (zg - zk) * .62
        vs += [(-w * .93, y, zz), (w * .93, y, zz)]
    for i in range(len(st) - 1):
        fs.append([2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2])
    raw(vs, fs, [inner], lambda c, _n: (c.x, c.y))


@vehicle('perahu_nelayan', 'Perahu Nelayan', 'udara_air', 48000000, ['air', 'niaga', 'tradisional'], thumb_az=48, thumb_el=24)
def perahu_nelayan():
    """z = 0 adalah garis air; lunas berada di bawahnya."""
    st = [(-4.6, .04, 1.45, .75), (-4.0, .34, 1.12, -.05), (-3.0, .66, .86, -.28), (-1.2, .86, .70, -.36), (1.0, .88, .68, -.36), (2.9, .72, .80, -.28), (3.9, .42, 1.02, -.05), (4.5, .06, 1.35, .60)]
    lambung(st, BLUE, 'kayu_jati', WHITE)
    for s in (1, -1):                                                   # lis bibir merah dan kuning
        TU([(s * w, y, z + .02) for y, w, z, _ in st], .045, RED, 5, keep=(0, 2, 5, 7))
        TU([(s * w * .985, y, z - .16) for y, w, z, _ in st[1:-1]], .022, YELLOW, 4, d=0)
    for y in (-2.6, -.9, 2.6):
        w = .74 if abs(y) > 2 else .84
        B((w * 2, .16, .05), (0, y, .66), 'kayu_oak', .008, d=1)
    # cadik bambu
    for y in (-1.7, 1.5):
        TU([(-2.45, y, .12), (-1.5, y, .82), (0, y, .92), (1.5, y, .82), (2.45, y, .12)], .05, 'bambu', 6, keep=(0, 2, 4))
    both(lambda s: TU([(s * 2.45, -3.0, .20), (s * 2.45, -2.4, .06), (s * 2.45, 2.6, .06)], .085, 'bambu', 8, keep=(0, 2)))
    # tenda, tiang, bendera
    both(lambda s: [B((.05, .05, 1.35), (s * .66, y, .66), 'kayu_jati', 0, d=1 if y > 1 else 2) for y in (.3, 2.1)])
    raw([(-.85, .05, 1.92), (0, .05, 2.20), (.85, .05, 1.92), (-.85, 2.35, 1.92), (0, 2.35, 2.20), (.85, 2.35, 1.92)], [[0, 1, 4, 3], [1, 2, 5, 4]], ['cat_terakota'], lambda c, _n: (c.x, c.y))
    CY(.045, 2.9, (0, -1.9, .60), 'kayu_jati', 8, 2, r2=.03)
    face([(0, -1.88, 3.45), (0, -1.22, 3.42), (0, -1.22, 3.22), (0, -1.88, 3.24)], RED)
    face([(0, -1.88, 3.24), (0, -1.22, 3.22), (0, -1.22, 3.02), (0, -1.88, 3.03)], WHITE)
    # jaring, peti ikan, lampu petromaks, mesin tempel
    LA([(.42, 0), (.40, .14), (.22, .26), (0, .30)], (0, -.25, .46), 'kain_hijau', 10)
    for i in range(6):
        SP(.05, (.34 * math.cos(i * 1.05), -.25 + .34 * math.sin(i * 1.05), .66), YELLOW, 6, d=0)
    B((.56, .42, .30), (-.28, 1.15, .50), 'plastik_putih', .02, d=1)
    B((.50, .42, .30), (.34, 1.25, .50), GREEN, .02, d=1)
    CY(.09, .20, (.55, .3, 1.62), HEAD, 8, 1)
    beam((.34, 3.4, .95), (.75, 5.0, -.15), .06, .06, STEEL, d=1)
    B((.26, .42, .30), (.30, 3.35, .82), RED, .04, d=1)
    TU([(-.7, -3.2, .92), (-.5, -4.9, 1.75)], .02, 'bambu', 4, d=1)
    text('SUMBER REJEKI', .20, (.93, .1, .46), WHITE, 'l', 0)
    text('SUMBER REJEKI', .20, (-.93, .1, .46), WHITE, 'r', 0)


@vehicle('kapal_feri', 'Kapal Feri', 'udara_air', 86000000000, ['air', 'umum'], thumb_az=48, thumb_el=20)
def kapal_feri():
    """z = 0 adalah garis air; lunas berada di bawahnya."""
    p = 'cat_putih'

    def haluan(v):                                                    # haluan meruncing, buritan sedikit menyempit
        if v.y < -7:
            t = min(1, (-7 - v.y) / 9)
            v = Vector((v.x * (1 - .72 * t ** 1.8), v.y, v.z + (.9 * t ** 2 if v.z > 1 else 0)))
        return v
    cu = (0, .08, .17, .28, 1)
    o = stack([(DARK, -1.5, -13.2, 14.6, 3.4, .6, .2, .1), (RED, -.45, -14.9, 15.6, 4.2, .6, .2, .1), (BLUE, .30, -15.4, 15.8, 4.4, .5, .2, .1), ('-' + WHITE, 1.65, -15.8, 15.9, 4.5, .5, .2, .1), (p, 1.95 if k.LV < 2 else 1.65, -15.9, 15.9, 4.5, .5, .2, .1), ('kain_hijau', 2.95, -16.0, 15.9, 4.5, .5, .2, .1)],
              p, cu, 'pppp', (0, .14, .28, 1), 'ppp', warp=haluan, smooth=50)
    # geladak kendaraan: pintu ramp di haluan dan buritan
    on(o, rect(-1.0, .55, 1.0, 2.7), 'f', ALU, 1, 1, .05)
    on(o, rect(-2.6, .50, 2.6, 2.85), 'b', DARK, 1, 1, .02)
    PR([(15.9, .55), (18.2, .30), (18.2, .18), (15.9, .30)], 4.6, (0, 0, 0), ALU, 'yz', bevel=0, d=1)
    for i in range(7):
        twin(o, rect(-5 + i * 2.6, 2.15, -3.9 + i * 2.6, 2.65), 's', DARK, 1, 1, .02, 1)
    tag(o, 'NUSA BAHARI', 1.0, 4.5, 1.02, 's', WHITE, off=.03, d=1)
    # bangunan atas dua dek dan anjungan
    c, q = k.bays(12, .22, .02, .98)
    a = stack([('body', 2.95, -8.6, 13.4, 4.1, .5, .3, .1), ('glass', 3.75, -8.5, 13.4, 4.1, .5, .3, .1), ('body', 4.75, -8.4, 13.4, 4.1, .5, .3, .1), ('body', 5.25, -8.4, 13.4, 4.1, .5, .3, .1)], p, c, q, (0, 1), 'g')
    b0 = stack([(BLUE, 5.25, -7.3, 10.0, 3.6, .5, .3, .1), ('body', 5.50, -7.3, 10.0, 3.6, .5, .3, .1), ('glass', 6.05, -7.2, 10.0, 3.6, .5, .3, .1), ('body', 7.0, -7.0, 10.0, 3.6, .5, .3, .1), ('body', 7.4, -7.0, 10.0, 3.6, .5, .3, .1)], p, c, q, (0, 1), 'g')
    stack([('body', 7.4, -6.4, -2.2, 3.1, .5, .3, .05), ('glass', 8.05, -6.5, -2.2, 3.15, .5, .3, .05), ('body', 8.95, -6.0, -2.2, 3.0, .5, .3, .05), ('body', 9.3, -6.0, -2.3, 2.9, .5, .3, .05)], p, (0, .30, .36, .64, .70, 1), 'gpgpg', (0, 1), 'g', wrap=True, rear=False)
    # cerobong, tiang radar, sekoci, pelampung, pagar
    PR([(4.6, 7.4), (7.2, 7.4), (7.6, 10.6), (5.6, 10.6)], 1.7, (0, 0, 0), BLUE, 'yz', bevel=.12)
    PR([(5.16, 9.0), (7.40, 9.0), (7.50, 9.8), (5.38, 9.8)], 1.76, (0, 0, 0), YELLOW, 'yz', bevel=0)
    CY(.12, 3.0, (0, -3.6, 9.3), WHITE, 8, 1)
    B((.22, .22, 3.0), (0, -3.6, 9.3), WHITE, 0) if k.LV == 2 else None
    B((2.0, .12, .12), (0, -3.6, 10.8), WHITE, 0, d=1)
    B((1.3, .22, .22), (0, -3.6, 11.5), RED, .03, d=1)
    for y in (0.4, 8.0):
        both(lambda s: SW([(y - 1.6, 6.30, .10, .10, s * 4.0), (y - 1.0, 6.18, .46, .46, s * 4.0), (y + 1.0, 6.18, .46, .46, s * 4.0), (y + 1.6, 6.30, .10, .10, s * 4.0)], RED, 8, 2.2, d=1))
        both(lambda s: TU([(s * 3.6, y, 7.3), (s * 4.0, y, 7.2), (s * 4.0, y, 6.6)], .05, WHITE, 5, d=1))
    for z, y0, y1, x in ((5.25, -8.2, 13.3, 4.05), (7.4, -2.0, 9.9, 3.55)):
        for h in (.5, .95):
            both(lambda s: B((.04, y1 - y0, .04), (s * x, (y0 + y1) / 2, z + h), WHITE, 0, d=0))
        B((2 * x, .04, .04), (0, y1, z + .95), WHITE, 0, d=0)
        n = int((y1 - y0) / 2.4)
        for i in range(n + 1):
            both(lambda s: B((.04, .04, .95), (s * x, y0 + (y1 - y0) * i / n, z), WHITE, 0, d=0))
    CY(.05, 1.6, (0, 15.4, 2.95), WHITE, 6, 1)
    face([(0, 15.45, 4.5), (0, 16.35, 4.5), (0, 16.35, 4.2), (0, 15.45, 4.2)], RED, 1)
    face([(0, 15.45, 4.2), (0, 16.35, 4.2), (0, 16.35, 3.9), (0, 15.45, 3.9)], WHITE, 1)


# ================================================================== alat berat

def track(x, y0, y1, r, w, m=RUBBER, z=0.0):
    """Roda rantai: lonjong gelap, telapak, rol, roda gigi kuning."""
    n = pick(6, 4, 2)
    pts = [(y1 - r + r * math.sin(math.pi * i / n), z + r - r * math.cos(math.pi * i / n)) for i in range(n + 1)]
    pts += [(y0 + r - r * math.sin(math.pi * i / n), z + r + r * math.cos(math.pi * i / n)) for i in range(n + 1)]
    PR(pts, w, (x, 0, 0), m, 'yz', bevel=0, smooth=50)
    side = 1 if x > 0 else -1
    if k.LV == 0:
        c = int((y1 - y0 - 2 * r) / .24)
        for i in range(c + 1):
            for zz in (z - .0, z + 2 * r - .02):
                B((w * 1.04, .09, .035), (x, y0 + r + (y1 - y0 - 2 * r) * i / c, zz), STEEL, 0)
    for y in (y0 + r, y1 - r):
        CY(r * .62, .06, (x + side * w / 2, y, z + r), YELLOW, 12, 1, 'x')
    B((.05, y1 - y0 - 2.6 * r, r * .7), (x + side * w / 2, (y0 + y1) / 2, z + r * .65), YELLOW, 0)


def cabin(x, y0, y1, w, z0, z1, m=YELLOW, belt=.42):
    """Kabin kaca alat berat."""
    h = z1 - z0
    o = stack([('body', z0, y0, y1, w / 2, .07, .02, .01), ('glass', z0 + h * belt, y0 - .02, y1, w / 2, .07, .02, .01), ('body', z1 - .12, y0 + .10, y1, w / 2 - .03, .07, .02, .01), ('body', z1, y0 + .12, y1 - .04, w / 2 - .06, .07, .02, .01)],
              m, (0, .55, .62, 1), 'gpg', (0, 1), 'g')
    o.location.x = x
    return o


@vehicle('ekskavator', 'Ekskavator', 'alat_berat', 1450000000, ['proyek'], thumb_az=58, thumb_el=16)
def ekskavator():
    p, s0 = YELLOW, 1.25                                    # s0: geser supaya origin di tengah tapak
    both(lambda s: track(s * 1.05, s0 - 1.75, s0 + 1.75, .42, .52))
    B((1.6, 1.5, .36), (0, s0, .42), STEEL, .03, d=1)
    CY(.62, .22, (0, s0, .80), STEEL, 16, 1)
    # rumah atas
    B((2.5, 2.7, .30), (0, s0 + .45, .98), STEEL, .03)
    PR([(s0 - .15, 1.25), (s0 + 1.95, 1.25), (s0 + 2.05, 1.65), (s0 + 1.85, 2.15), (s0 - .15, 2.15)], 2.5, (0, 0, 0), p, 'yz', bevel=.05)
    B((2.52, .36, .75), (0, s0 + 1.95, 1.05), DARK, .08, d=1)
    for i in range(5):
        both(lambda s: B((.02, .9, .05), (s * 1.255, s0 + .95, 1.42 + i * .12), DARK, 0, d=0))
    CY(.07, .55, (-.75, s0 + 1.1, 2.12), STEEL, 8, 1)
    cabin(.76, s0 - 1.05, s0 + .50, .96, 1.27, 2.95)
    B((1.0, 1.1, .45), (-.72, s0 - .45, 1.27), p, .04)
    TU([(-1.2, s0 - .1, 2.15), (-1.2, s0 - .1, 2.55), (-1.2, s0 + 1.5, 2.55), (-1.2, s0 + 1.5, 2.15)], .022, STEEL, 5, d=0)
    # lengan: bum bengkok, lengan ayun, ember
    x = -.02
    PR([(s0 - .55, 1.35), (s0 - .85, 1.60), (s0 - 1.75, 3.15), (s0 - 2.35, 3.72), (s0 - 4.05, 3.40), (s0 - 4.15, 3.12), (s0 - 2.45, 3.22), (s0 - 2.05, 2.85), (s0 - .85, 1.25)], .36, (x, 0, 0), p, 'yz', bevel=.02)
    PR([(s0 - 3.55, 3.95), (s0 - 3.85, 4.02), (s0 - 4.25, 3.45), (s0 - 5.05, 1.45), (s0 - 4.85, 1.38), (s0 - 3.95, 3.05)], .30, (x, 0, 0), p, 'yz', bevel=.02)
    PR([(s0 - 5.05, 1.50), (s0 - 4.70, 1.42), (s0 - 4.35, 1.10), (s0 - 4.15, .62), (s0 - 4.45, .30), (s0 - 4.95, .34), (s0 - 4.60, .72), (s0 - 4.95, 1.12)], .86, (x, 0, 0), STEEL, 'yz', bevel=.015)
    for i in range(5):
        B((.08, .20, .05), (x - .36 + i * .18, s0 - 5.02, .32), ALU, 0, d=0)
    # silinder hidrolik
    both(lambda s: beam((x + s * .26, s0 - .95, 1.30), (x + s * .26, s0 - 1.62, 2.30), .13, .13, STEEL, d=1))
    both(lambda s: beam((x + s * .26, s0 - 1.60, 2.28), (x + s * .26, s0 - 2.02, 2.98), .08, .08, 'krom', d=1))
    beam((x, s0 - 2.2, 3.80), (x, s0 - 3.1, 4.02), .13, .13, STEEL, d=1)
    beam((x, s0 - 3.05, 4.01), (x, s0 - 3.70, 3.98), .08, .08, 'krom', d=1)
    beam((x, s0 - 4.0, 3.60), (x, s0 - 4.70, 2.35), .11, .11, STEEL, d=1)
    beam((x, s0 - 4.68, 2.38), (x, s0 - 5.02, 1.62), .07, .07, 'krom', d=1)
    both(lambda s: B((.14, .08, .10), (.76 + s * .32, s0 - 1.02, 2.90), HEAD, 0, d=1))
    B((.30, .08, .12), (.76, s0 - 1.02, 2.93), HEAD, 0) if k.LV == 2 else None
    both(lambda s: B((.16, .04, .12), (s * 1.0, s0 + 2.14, 1.68), TAIL, 0, d=1))
    text('KARYA 20', .26, (-1.257, s0 + .95, 1.98), DARK, 'r', 0)
    text('KARYA 20', .26, (1.257, s0 + 1.25, 1.98), DARK, 'l', 0)


@vehicle('buldoser', 'Buldoser', 'alat_berat', 1850000000, ['proyek'], thumb_az=48, thumb_el=18)
def buldoser():
    p, s0 = YELLOW, .30
    both(lambda s: track(s * 1.02, s0 - 1.70, s0 + 1.55, .50, .56))
    B((1.5, 3.0, .55), (0, s0, .50), STEEL, .03, d=1)
    PR([(s0 - 2.0, .85), (s0 + .05, .85), (s0 + .05, 1.90), (s0 - 1.85, 1.72), (s0 - 2.0, 1.55)], 1.10, (0, 0, 0), p, 'yz', bevel=.04)
    face([(-.44, s0 - 2.01, .98), (.44, s0 - 2.01, .98), (.44, s0 - 2.01, 1.52), (-.44, s0 - 2.01, 1.52)], DARK)
    for i in range(4):
        both(lambda s: B((.02, .24, .42), (s * .555, s0 - 1.55 + i * .36, 1.05), DARK, 0, d=0))
    CY(.065, .70, (.28, s0 - 1.0, 1.76), STEEL, 10, 2)
    CY(.12, .28, (-.28, s0 - .9, 1.78), STEEL, 10, 1)
    B((1.7, 1.55, .55), (0, s0 + .80, .95), p, .05)
    cabin(0, s0 + .02, s0 + 1.35, 1.34, 1.50, 2.95, belt=.22)
    B((1.62, 1.75, .08), (0, s0 + .70, 2.95), p, .02)
    both(lambda s: B((.30, 1.5, .10), (s * 1.02, s0 + .75, 1.10), p, .02, d=1))
    # bilah melengkung dengan lengan dorong
    prof = [(-2.55, .04), (-2.44, .30), (-2.40, .62), (-2.46, .96), (-2.62, 1.25), (-2.52, 1.27), (-2.32, .98), (-2.24, .62), (-2.28, .30), (-2.42, .04)]
    if k.LV == 2:
        prof = [(-2.55, .04), (-2.42, .62), (-2.62, 1.25), (-2.50, 1.25), (-2.26, .62), (-2.42, .04)]
    PR([(y + s0 - .30, z) for y, z in prof], 3.30, (0, 0, 0), p, 'yz', bevel=0, smooth=50)
    B((3.32, .06, .16), (0, s0 - 2.84, .02), ALU, 0, rot=(12, 0, 0), d=1)
    both(lambda s: PR([(s0 - 2.86, .05), (s0 - 2.45, .05), (s0 - 2.45, 1.30), (s0 - 2.95, 1.30)], .05, (s * 1.65, 0, 0), p, 'yz', bevel=0, d=1))
    both(lambda s: beam((s * 1.42, s0 - 2.60, .45), (s * 1.42, s0 + .10, .48), .13, .20, STEEL))
    both(lambda s: beam((s * .62, s0 - 2.55, 1.10), (s * .62, s0 - 1.40, 1.45), .09, .09, 'krom', d=1))
    # penggaruk belakang
    B((1.8, .22, .26), (0, s0 + 1.95, .85), STEEL, .02, d=1)
    for q in (-.7, 0, .7):
        PR([(s0 + 1.85, 1.05), (s0 + 2.10, 1.05), (s0 + 2.30, .40), (s0 + 2.05, .12), (s0 + 2.05, .45)], .12, (q, 0, 0), STEEL, 'yz', bevel=0, d=1)
    both(lambda s: beam((s * .4, s0 + 1.5, 1.35), (s * .4, s0 + 1.98, 1.05), .09, .09, 'krom', d=0))
    both(lambda s: CY(.09, .06, (s * .42, s0 - 2.0, 1.78), HEAD, 10, 1, 'y'))
    both(lambda s: B((.18, .08, .12), (s * .58, s0 - .18, 2.82), HEAD, 0, d=2))
    both(lambda s: B((.14, .04, .12), (s * .70, s0 + 1.59, 1.28), TAIL, 0, d=1))
    text('KARYA D7', .22, (.557, s0 - .62, 1.62), DARK, 'l', 0)
    text('KARYA D7', .22, (-.557, s0 - .62, 1.62), DARK, 'r', 0)
