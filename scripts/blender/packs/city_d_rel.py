"""Kota bagian D: stasiun untuk jalur yang benar-benar berjalan. Sama rupa dengan stasiun_kereta dan stasiun_mrt, tetapi tanpa
kereta diam, dan ruang relnya kosong karena rel dan kereta digambar game (src/city/view/rails.ts). Depan = -Y.

Sumbu rel yang dipakai game: kereta y = 2.5 dan 6.3; MRT y = -2.6 dan 4.6 (dek z = 7.4). Ubah keduanya bersama-sama.
"""
import math
import city_c_transportasi as T
from city_kit import (GELAP, LT, aset, bidang, bidang2, jala, jendela, kanopi, kotak, lampu_taman, lantai, limas, massa, palem, papan, pelat, perdu, serpih, silinder, tapak, tiang)

X = 'transportasi'


@aset('stasiun_mrt_jalur', 'Stasiun MRT Berjalur', X, 2, 1, 160_000_000_000, ('minimalis',), ['kereta', 'mrt', 'layang', 'jalur'], el=24, az=30)
def stasiun_mrt_jalur():
    asli = T.gerbong
    T.gerbong = lambda *a, **k: None
    try:
        T.stasiun_mrt()
    finally:
        T.gerbong = asli


@aset('stasiun_kereta_jalur', 'Stasiun Kereta Berjalur', X, 3, 1, 78_000_000_000, ('klasik', 'tropis'), ['kereta', 'stasiun', 'jalur'], el=26, az=30)
def stasiun_kereta_jalur():
    hx, hy = tapak(3, 1)
    kotak(-hx, hx, -hy, 0.8, 0, LT, 'beton_halus'); lantai((-hx + 0.35, hx - 0.35, -hy + 0.35, -0.2), 'paving', LT + 0.02)
    # peron dengan garis aman, lalu atap peron bertiang satu baris
    kotak(-22.6, 22.6, -0.6, 0.8, 0, 1.0, 'beton_halus', bawah=False); lantai((-22.6, 22.6, 0.4, 0.6), 'bunga_kuning', 1.03)
    n = 6
    q = [(-0.95 + 3.35 * i / n, 5.5 + 0.55 * (2 * i / n - 1) ** 2) for i in range(n + 1)]
    v = [(x, y, h) for x in (-22.8, 22.8) for y, h in q]
    jala(v, [[i, n + 1 + i, n + 2 + i, i + 1] for i in range(n)], 'atap_spandek', 80)
    jala([(a, b, c - 0.18) for a, b, c in v], [[i, n + 1 + i, n + 2 + i, i + 1][::-1] for i in range(n)], 'cat_putih', 80)
    kotak(-22.8, 22.8, 2.34, 2.44, q[-1][1] - 0.35, q[-1][1] + 0.04, 'plastik_hijau')
    for i in range(7):
        x = -21.6 + i * 7.2
        tiang(x, 0.0, 1.0, 5.5, 0.26, 'plastik_hijau')
        serpih(kotak(x - 0.08, x + 0.08, 0.0, 2.2, 5.18, 5.34, 'plastik_hijau'))
        if i in (1, 2, 4, 5):                                                # bangku peron
            kotak(x + 1.2, x + 3.4, -0.5, -0.1, 1.4, 1.48, 'kayu_oak'); serpih(kotak(x + 1.3, x + 3.3, -0.42, -0.2, 1.0, 1.4, GELAP))
    # gedung stasiun klasik: badan tengah berjendela lengkung, dua sayap berlimas
    for a, b in ((-20.6, -6.4), (6.4, 20.6)):
        S = (a, b, -4.8, -0.9)
        massa(S, 0, 5.2, 'cat_krem'); limas(S, 5.2, 33, 'genteng_tanah', 0.6)
        for i in range(5):
            jendela(S, 'd', 1.5 + i * 2.8, 1.1, 1.2, 2.5, 'cat_putih', kisi_n=2)
        bidang(S, 'd', 0, 14.2, 0, 0.8, 0.03, 'bata_merah')
    C = (-6.4, 6.4, -5.8, -0.6)
    massa(C, 0, 8.6, 'cat_putih')
    n = 8
    for x, w, h in ((-3.9, 1.05, 3.0), (0.0, 1.5, 3.4), (3.9, 1.05, 3.0)):
        a = [(w * math.cos(math.pi * k / n), h + w * math.sin(math.pi * k / n)) for k in range(n + 1)]
        for off, m, k in ((0.04, 'cat_terakota', 1.22), (0.08, GELAP, 1.0), (0.13, 'kaca_bening', 1.0)):
            bidang2([[(x + p * k, C[2] - off, z) for p, z in [(-w, 0.1), (w, 0.1)]] + [(x + p * k, C[2] - off, h + (z - h) * k) for p, z in a]], m)
        for dx in (-w / 3, w / 3):
            serpih(kotak(x + dx - 0.05, x + dx + 0.05, C[2] - 0.2, C[2] - 0.15, 0.1, h + w * 0.85, 'cat_putih'))
    pelat(C, 6.2, 0.35, 0.3, 'cat_terakota'); papan(C, 'd', 6.4, 6.55, 9.6, 1.05, 'STASIUN KOTA', 'cat_terakota', 'cat_putih', 0.5, 0.66)
    limas(C, 8.6, 38, 'genteng_tanah', 0.8, jurai=False)
    # menara jam
    M = (-1.5, 1.5, -5.0, -2.0)
    massa(M, 9.0, 15.0, 'cat_putih'); pelat(M, 14.6, 0.4, 0.3, 'cat_terakota'); limas(M, 15.0, 52, 'genteng_tanah', 0.5, jurai=False); silinder(0, -3.5, 17.2, 0.08, 1.9, 'kuningan', 5, 0.02)
    for p in (lambda a, b: (a, -5.06, b), lambda a, b: (1.56, -3.5 + a, b), lambda a, b: (-1.56, -3.5 - a, b)):
        bidang2([[p(1.05 * math.cos(math.pi * i / 8), 13.2 + 1.05 * math.sin(math.pi * i / 8)) for i in range(16)]], 'kuningan')
        bidang2([[tuple(c * (1.0 if j == 2 else 1.012) for j, c in enumerate(p(0.88 * math.cos(math.pi * i / 8), 13.2 + 0.88 * math.sin(math.pi * i / 8)))) for i in range(16)]], 'cat_krem')
    serpih(kotak(-0.05, 0.05, -5.2, -5.14, 13.2, 13.9, GELAP)); serpih(kotak(0, 0.5, -5.2, -5.14, 13.15, 13.25, GELAP))
    # serambi dan halaman
    kanopi((-3.6, 3.6, -5.8, 0), 'd', 0, 7.2, 5.4, 1.5, 0.25, 'plastik_hijau', None)
    lantai((-23.2, -7.6, -7.4, -5.6), 'rumput'); lantai((7.6, 23.2, -7.4, -5.6), 'rumput')
    for i, x in enumerate((-21.0, -15.8, -10.6, 10.6, 15.8, 21.0)):
        if i in (1, 4):
            palem(x, -6.5, 7.0, 1.15, i, daun=8)
        else:
            perdu(x, -6.5, 0.42, 'daun_hijau', i, 0.1)
    for x in (-3.0, 3.0):
        lampu_taman(x, -7.2)
