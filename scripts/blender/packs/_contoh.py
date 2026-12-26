"""Contoh acuan cara menulis aset. Jalankan: heavy.ps1 blender _contoh --sheet contoh"""
from griya import *


@asset('contoh_sofa', 'Sofa Contoh', 'sofa', price=4500000, styles=['scandinavian'], tags=['duduk'], preview=True,
       effects=dict(kenyamanan=18, comfort=6, beauty=4), clearance=dict(front=0.6))
def sofa():
    w, d = 1.9, 0.85
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(0.016, 0.16, (sx * (w / 2 - 0.1), sy * (d / 2 - 0.1), 0), 'kayu_oak', r2=0.024, seg=16)
    box((w, d, 0.07), (0, 0, 0.16), 'kayu_oak', bevel=0.012)
    for sx in (-1, 1):
        cushion((0.16, d, 0.42), (sx * (w / 2 - 0.08), 0, 0.21), 'kain_abu', puff=0.12, edge=0.05)
        cushion((0.76, 0.62, 0.17), (sx * 0.385, -0.08, 0.23), 'kain_abu', puff=0.3, edge=0.045, wrinkle=0.006)
        cushion((0.74, 0.18, 0.46), (sx * 0.385, 0.25, 0.38), 'kain_abu', puff=0.4, edge=0.05, rot=(-10, 0, 0), wrinkle=0.006)
        interact(f'duduk{sx}', ['sit', 'watch_tv', 'nap'], (sx * 0.385, -0.05, 0.42), 0, 'sit', approach=(sx * 0.385, -0.75))
    box((w - 0.3, 0.12, 0.5), (0, d / 2 - 0.06, 0.2), 'kain_abu', bevel=0.04, seg=4)
    cushion((0.4, 0.13, 0.4), (-0.6, 0.06, 0.4), 'kain_terakota', puff=0.7, rot=(-18, 0, 8), wrinkle=0.008)
    snap('belakang', 'wall-back', (0, d / 2, 0))


@asset('contoh_pintu', 'Pintu Contoh', 'pintu', placement='opening', price=1800000, styles=['tropis'], tags=['pintu'])
def pintu():
    w, h, t, f = 0.9, 2.1, 0.15, 0.06
    opening(w, h, 0, t)
    for sx in (-1, 1):
        box((f, t + 0.02, h), (sx * (w / 2 - f / 2), 0, 0), 'kayu_jati')
    box((w - 2 * f, t + 0.02, f), (0, 0, h - f), 'kayu_jati')
    lw, lh = w - 2 * f - 0.006, h - f - 0.01
    x0 = -lw / 2
    parts = [box((0.1, 0.04, lh), (s * (lw / 2 - 0.05), 0, 0.005), 'kayu_jati') for s in (-1, 1)]
    parts += [box((lw - 0.2, 0.04, 0.12), (0, 0, z), 'kayu_jati') for z in (0.005, 0.95, lh - 0.115)]
    parts += [box((lw - 0.2, 0.022, 0.83), (0, 0, 0.125), 'kayu_jati'), box((lw - 0.2, 0.008, lh - 1.185), (0, 0, 1.07), 'kaca_buram', bevel=0)]
    for s in (-1, 1):
        parts.append(cyl(0.008, 0.05, (lw / 2 - 0.05, s * 0.04, 1.0), 'stainless', axis='y'))
        parts.append(cyl(0.009, 0.12, (lw / 2 - 0.10, s * 0.062, 1.0), 'stainless', axis='x'))
    moving('daun', parts, (x0, 0, 0), axis=(0, 0, 1), range=(0, 95))
    interact('lewat', 'open_door', (0, -0.5, 0), 180, 'stand')
