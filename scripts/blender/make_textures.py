"""
Tekstur PBR prosedural Griya (numpy murni, orisinal, tileable).
  heavy.ps1 blender-script scripts/blender/make_textures.py [--only id,id] [--sheet nama] [--no-thumbs] [--thumbs-only]
Keluaran: assets/textures/<id>/{color,normal,orm}.jpg, thumbnail material, lembar kontak 2x2.

Konvensi: baris array 0 = v 0 (bawah gambar), kolom = u. Tinggi (h) dalam METER, sehingga normal benar secara fisik.
Semua derau dibuat di ruang Fourier atau dengan indeks modulo, jadi ulangan tekstur tidak bersambungan.
"""
import bpy, json, math, os, sys, time, zlib
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import griya as g  # noqa: E402

ROOT, MATS = g.ROOT, g.MATERIALS
F = np.float32
GEN = {}


# ------------------------------------------------------------------ alat

def rng(key):
    return np.random.default_rng(zlib.crc32(str(key).encode()))


def grid(n):
    a = (np.arange(n, dtype=F) + 0.5) / n
    return np.meshgrid(a, a)


def noise(n, key, beta=2.0, lo=1.0, hi=None, ax=1.0, ay=1.0):
    """Derau periodik berpita (std 1). beta = kemiringan spektrum; ay > ax memanjangkan pola sepanjang v."""
    hi = hi or n / 2
    w = np.fft.rfft2(rng(key).standard_normal((n, n)).astype(F))
    fx = np.fft.rfftfreq(n, 1 / n)[None, :] * ax
    fy = np.fft.fftfreq(n, 1 / n)[:, None] * ay
    f = np.hypot(fx, fy)
    amp = np.where(f > 0, np.maximum(f, 1e-6) ** (-beta / 2), 0)
    amp = amp * (1 / (1 + (lo / np.maximum(f, 1e-6)) ** 8)) * (1 / (1 + (f / hi) ** 8))
    r = np.fft.irfft2(w * amp, s=(n, n)).astype(F)
    return (r - r.mean()) / (r.std() + 1e-9)


def blur(a, sigma_px):
    n = a.shape[0]
    f2 = np.fft.rfftfreq(n)[None, :] ** 2 + np.fft.fftfreq(n)[:, None] ** 2
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (math.pi * sigma_px) ** 2 * f2), s=a.shape).astype(F)


def sample(a, u, v):
    """Ambil a pada koordinat ubin (u, v) dengan pembungkusan bilinear."""
    n = a.shape[0]
    x, y = u * n - 0.5, v * n - 0.5
    x0, y0 = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
    tx, ty = (x - x0).astype(F), (y - y0).astype(F)
    x0 %= n
    y0 %= n
    x1, y1 = (x0 + 1) % n, (y0 + 1) % n
    if a.ndim == 3:
        tx, ty = tx[..., None], ty[..., None]
    return (a[y0, x0] * (1 - tx) + a[y0, x1] * tx) * (1 - ty) + (a[y1, x0] * (1 - tx) + a[y1, x1] * tx) * ty


def voronoi(n, cx, cy, key, jitter=0.85, du=0, dv=0):
    """Sel Worley periodik. Kembalikan jarak ke pusat, jarak ke tepi sel (satuan ubin), id sel, vektor ke pusat."""
    U, V = grid(n)
    x, y = (U + du) * cx, (V + dv) * cy
    ix, iy = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
    j = (rng(key).random((cy, cx, 2)).astype(F) - 0.5) * jitter + 0.5
    b1 = b2 = None
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            ci, cj = ix + di, iy + dj
            mi, mj = ci % cx, cj % cy
            dx = (ci + j[mj, mi, 0] - x) / cx
            dy = (cj + j[mj, mi, 1] - y) / cy
            d = (dx * dx + dy * dy).astype(F)
            cid = mj * cx + mi
            if b1 is None:
                b1 = [d, dx, dy, cid]
                b2 = [np.full_like(d, 9), np.zeros_like(d), np.zeros_like(d)]
                continue
            near = d < b1[0]
            sec = ~near & (d < b2[0])
            for k, src in enumerate((d, dx, dy)):
                b2[k] = np.where(near, b1[k], np.where(sec, src, b2[k]))
            for k, src in enumerate((d, dx, dy, cid)):
                b1[k] = np.where(near, src, b1[k])
    sep = np.sqrt((b2[1] - b1[1]) ** 2 + (b2[2] - b1[2]) ** 2) + 1e-9
    return np.sqrt(b1[0]).astype(F), ((b2[0] - b1[0]) / (2 * sep)).astype(F), b1[3], (b1[1].astype(F), b1[2].astype(F))


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return (t * t * (3 - 2 * t)).astype(F)


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], F)


def mix(a, b, t):
    a, b = (hexc(q) if isinstance(q, str) else q for q in (a, b))
    return a + (b - a) * np.asarray(t, F)[..., None]


def ramp(stops, t):
    xs = [s[0] for s in stops]
    cs = np.stack([hexc(s[1]) for s in stops])
    return np.stack([np.interp(t, xs, cs[:, k]).astype(F) for k in range(3)], -1)


def pick(ids, key, lo=0.0, hi=1.0):
    """Nilai acak per id sel."""
    r = rng(key).random(int(ids.max()) + 1).astype(F)
    return lo + (hi - lo) * r[ids]


def choose(ids, key, colors, p=None):
    pal = np.stack([hexc(c) for c in colors])
    return pal[rng(key).choice(len(colors), int(ids.max()) + 1, p=p)][ids]


def cells(n, cols, rows, shift=0.0):
    """Kisi persegi (baris ganjil digeser shift sel). Kembalikan id, koordinat lokal 0..1, jarak tepi (satuan ubin)."""
    U, V = grid(n)
    r = np.floor(V * rows).astype(np.int32)
    x = U * cols + shift * (r % 2)
    c = np.floor(x).astype(np.int32)
    fu, fv = x - c, V * rows - r
    ed = np.minimum(np.minimum(fu, 1 - fu) / cols, np.minimum(fv, 1 - fv) / rows)
    return (r % rows) * cols + c % cols, fu.astype(F), fv.astype(F), ed.astype(F)


def ashlar(n, heights, widths, key):
    """Baris tinggi acak berisi balok lebar acak. heights/widths = daftar pilihan (satuan ubin)."""
    rd = rng(key)

    def split(total, opts):
        out = []
        while sum(out) < total - 1e-6:
            out.append(rd.choice(opts))
        out = np.array(out, F)
        return np.concatenate([[0], np.cumsum(out / out.sum())])
    U, V = grid(n)
    ys = split(1, heights)
    row = np.clip(np.searchsorted(ys, V[:, 0], 'right') - 1, 0, len(ys) - 2)
    ids, fu, fv, ed = (np.zeros((n, n), t) for t in (np.int32, F, F, F))
    base = 0
    for r in range(len(ys) - 1):
        xs = split(1, widths)
        off = rd.random()
        u = (U[0] + off) % 1
        c = np.clip(np.searchsorted(xs, u, 'right') - 1, 0, len(xs) - 2)
        rows = np.where(row == r)[0]
        if not len(rows):
            continue
        hy = ys[r + 1] - ys[r]
        lv = (V[rows, 0] - ys[r])[:, None]
        wx = xs[c + 1] - xs[c]
        lu = (u - xs[c])[None, :]
        ids[rows] = base + c
        fu[rows], fv[rows] = lu / wx, lv / hy
        ed[rows] = np.minimum(np.minimum(lu, wx - lu), np.minimum(lv, hy - lv))
        base += len(xs) - 1
    return ids, fu, fv, ed


def win(n, cx, cy, r):
    """Jendela piksel berbungkus di sekitar (cx, cy): indeks dan koordinat lokal (satuan ubin)."""
    ix = np.arange(int(math.floor((cx - r) * n)), int(math.ceil((cx + r) * n)) + 1)
    iy = np.arange(int(math.floor((cy - r) * n)), int(math.ceil((cy + r) * n)) + 1)
    X, Y = np.meshgrid((ix + 0.5) / n - cx, (iy + 0.5) / n - cy)
    return np.ix_(iy % n, ix % n), X.astype(F), Y.astype(F)


def aa(d, n):
    """Cakupan antialias dari jarak bertanda d (satuan ubin; negatif = di dalam)."""
    return np.clip(0.5 - d * n, 0, 1)


# ------------------------------------------------------------------ kayu

WOODS = dict(
    kayu_jati=dict(rings=46, fig=3.6, tones=[(0, '#c08a55'), (0.45, '#96633a'), (0.8, '#6d4325'), (1, '#4a2c18')], pore=0.55, streak=0.5),
    kayu_oak=dict(rings=54, fig=2.6, tones=[(0, '#d9b489'), (0.5, '#c39a6b'), (1, '#8d6540')], pore=0.6, streak=0.3),
    kayu_walnut=dict(rings=36, fig=4.0, tones=[(0, '#82593d'), (0.45, '#5f3f2a'), (1, '#2f1c12')], pore=0.45, streak=0.75),
    kayu_mahoni=dict(rings=30, fig=1.6, tones=[(0, '#8f4a30'), (0.5, '#703522'), (1, '#471d12')], pore=0.5, streak=0.55),
    kayu_pinus=dict(rings=28, fig=2.8, tones=[(0, '#ebcf9f'), (0.5, '#dcb884'), (1, '#b07a42')], pore=0.12, streak=0.25, knots=4),
    kayu_putih=dict(rings=32, fig=2.4, tones=[(0, '#f1efe9'), (1, '#e2ddd2')], pore=0.35, streak=0.2),
    ulin=dict(rings=40, fig=1.4, tones=[(0, '#8a6349'), (0.5, '#6a4933'), (1, '#3f2a1d')], pore=0.7, streak=0.6),
)


def wood(n, sp, key=None):
    """Papan utuh: cincin tumbuh (kontur medan memanjang), serat, pori. Kembalikan warna, tinggi (m), nada gelap."""
    p = WOODS[sp]
    key = key or sp
    U, V = grid(n)
    low = noise(n, key + 'fig', 3.2, 1, 7, ay=2.6)
    fine = noise(n, key + 'wob', 2.2, 6, 60, ay=9)
    ph = p['rings'] * U + p['fig'] * low + 0.10 * fine
    core = np.zeros((n, n), F)
    rd = rng(key + 'knot')
    for _ in range(p.get('knots', 0)):
        cx, cy, s = rd.random(), rd.random(), rd.uniform(0.012, 0.02)
        ix, X, Y = win(n, cx, cy, 0.24)
        r = np.hypot(X, Y * 0.42)
        ph[ix] += 5.0 * np.exp(-(r / (s * 2.2)) ** 2) * (1 - smooth(0.05, 0.1, r))
        core[ix] = np.maximum(core[ix], 1 - smooth(s * 0.55, s * 0.95, np.hypot(X, Y * 0.75)))
    k = np.floor(ph)
    f = ph - k
    ring = (f ** 2.2) * (1 - smooth(0.90, 1.0, f)) * pick((k.astype(np.int32) % p['rings']), key + 'ri', 0.35, 1.0)
    fib = noise(n, key + 'fib', 0.9, 30, n * 0.45, ay=45)
    band = noise(n, key + 'band', 2.0, 1, 14, ay=9)
    pores = smooth(1.2, 2.2, noise(n, key + 'por', 0.0, 90, n * 0.42, ay=22)) * (0.45 + 0.8 * ring)
    t = 0.30 + 0.46 * ring + 0.10 * fib + 0.16 * p['streak'] * band + p['pore'] * 0.55 * pores
    t = np.clip(t + core * 0.6, 0, 1.1)
    col = ramp(p['tones'], np.clip(t, 0, 1))
    if p.get('knots'):
        col = mix(col, '#7a4a24', core * 0.75)
    h = 0.00006 * fib - 0.00022 * pores - 0.00010 * ring
    return col.astype(F), h.astype(F), t.astype(F)


def wood_gen(sp, rough, polish=0.06):
    def fn(m):
        n = 1024 if 'floor' in m['uses'] else 512
        c, h, t = wood(n, sp)
        return dict(color=c, h=h, rough=rough + polish * (t - 0.45) * 1.6, ao=1 - 0.10 * np.clip(t - 0.6, 0, 1))
    return fn


for _k, _r in (('kayu_jati', .55), ('kayu_oak', .55), ('kayu_walnut', .5), ('kayu_mahoni', .45), ('kayu_pinus', .6), ('kayu_putih', .5)):
    GEN[_k] = wood_gen(_k, _r)


def boards(n, tile, sp, ids, u, v, ed_m, key, tone=0.16, gap=0.0011, bevel=0.0022):
    """Potong papan dari satu lembar kayu. u, v = koordinat dalam papan (satuan ubin), v sepanjang serat."""
    c, h, t = wood(n, sp, key)
    ou, ov = pick(ids, key + 'ou'), pick(ids, key + 'ov')
    uu, vv = u + ou, v + ov
    c, h, t = sample(c, uu, vv), sample(h, uu, vv), sample(t, uu, vv)
    lum = pick(ids, key + 'lum', 1 - tone, 1 + tone)
    warm = pick(ids, key + 'w', -0.025, 0.025)
    c = c * np.stack([lum + warm, lum, lum - warm], -1)
    solid = smooth(gap * 0.35, gap, ed_m)
    c = c * (0.30 + 0.70 * solid)[..., None]
    h = h - 0.0012 * (1 - smooth(gap * 0.3, bevel, ed_m)) + pick(ids, key + 'z', 0, 0.00025)
    return c, h, t, solid


def parket(m):
    n, T = 1024, m['tile']
    cols = 12
    U, V = grid(n)
    c = np.floor(U * cols).astype(np.int32)
    off = np.array([0, .5, .25, .75, .1, .6, .35, .85, .2, .7, .45, .95], F)[c]
    y = V * 2 + off
    r = np.floor(y).astype(np.int32)
    fu, fv = U * cols - c, y - r
    ed = np.minimum(np.minimum(fu, 1 - fu) / cols, np.minimum(fv, 1 - fv) / 2) * T
    ids = c * 2 + r % 2
    col, h, t, s = boards(n, T, 'kayu_jati', ids, fu / cols, fv / 2, ed, 'pj')
    return dict(color=col, h=h, rough=m['roughness'] + 0.08 * (t - 0.45) + 0.3 * (1 - s), ao=0.55 + 0.45 * s)


def herring_cells(a, b, k):
    """Tulang ikan pada kisi satuan lebar papan. Kembalikan pusat balok, koordinat lintang/panjang, mendatar?"""
    x, y = np.floor(a).astype(np.int32), np.floor(b).astype(np.int32)
    d = (x - y) % (2 * k)
    hz = d < k
    along = np.where(hz, d + (a - x), (2 * k - 1 - d) + (b - y))
    across = np.where(hz, b - y, a - x)
    ca = np.where(hz, x - d + k / 2, x + 0.5)
    cb = np.where(hz, y + 0.5, y - (2 * k - 1 - d) + k / 2)
    return ca, cb, across.astype(F), along.astype(F), hz


def lattice_ids(u, v):
    q = 512
    a = np.round((u % 1) * q + 0.137).astype(np.int64) % q
    b = np.round((v % 1) * q + 0.137).astype(np.int64) % q
    un, inv = np.unique(a * q + b, return_inverse=True)
    return inv.reshape(u.shape).astype(np.int32)


def herringbone(m):
    n, T, k, p = 1024, m['tile'], 6, 12
    W = 1 / (math.sqrt(2) * p)  # lebar papan, satuan ubin (7,07 cm)
    U, V = grid(n)
    s2 = math.sqrt(2)
    a, b = (U + V) / s2 / W, (V - U) / s2 / W
    ca, cb, ac, al, hz = herring_cells(a, b, k)
    ids = lattice_ids((ca - cb) * W / s2, (ca + cb) * W / s2)
    ed = np.minimum(np.minimum(ac, 1 - ac), np.minimum(al, k - al)) * W * T
    col, h, t, s = boards(n, T, 'kayu_oak', ids, ac * W, al * W, ed, 'hb', tone=0.12)
    col = col * np.where(hz, 1.04, 0.96)[..., None]
    return dict(color=col, h=h, rough=m['roughness'] + 0.08 * (t - 0.45) + 0.3 * (1 - s), ao=0.55 + 0.45 * s)


def dek(m):
    n, T, cols = 1024, m['tile'], 8
    U, V = grid(n)
    c = np.floor(U * cols).astype(np.int32)
    y = V + np.array([0, .5, .2, .7, .35, .85, .1, .6], F)[c]
    fu, fv = U * cols - c, y % 1
    ed = np.minimum(np.minimum(fu, 1 - fu) / cols, np.minimum(fv, 1 - fv)) * T
    col, h, t, s = boards(n, T, 'ulin', c, fu / cols, fv, ed, 'dk', tone=0.2, gap=0.0045, bevel=0.007)
    rib = 0.5 + 0.5 * np.cos(2 * math.pi * fu * 10)
    inner = smooth(0.012, 0.02, ed)
    h = h * 1.5 - 0.004 * (1 - s) - 0.0009 * smooth(0.55, 0.95, rib) * inner
    col = col * (1 - 0.22 * smooth(0.6, 0.95, rib) * inner)[..., None]
    for cy in (0.02, 0.27, 0.5, 0.73, 0.98):  # sekrup
        for cx in (0.2, 0.8):
            d = np.hypot((fu - cx) / cols, fv - cy) * T
            k = 1 - smooth(0.0032, 0.0044, d)
            col = mix(col, '#8f8a82', k * 0.8)
            h = h + k * 0.0005
    return dict(color=col, h=h, rough=0.7 + 0.1 * (t - 0.45), ao=0.35 + 0.65 * s)


def bambu(m):
    n, cols = 512, 16
    U, V = grid(n)
    c = np.floor(U * cols).astype(np.int32)
    x = (U * cols - c) * 2 - 1
    y = V * 3 + pick(c, 'bn')
    fy = y % 1
    k = np.floor(y).astype(np.int32) % 3 + c * 3
    node = np.exp(-((fy - 0.5) / 0.022) ** 2)
    line = np.exp(-((fy - 0.485) / 0.006) ** 2)
    fib = noise(n, 'bf', 0.8, 30, 250, ay=40)
    t = 0.45 + 0.13 * fib + 0.22 * (pick(k, 'bt') - 0.5) + 0.18 * np.exp(-((fy - 0.5) / 0.10) ** 2)
    col = ramp([(0, '#dcc27c'), (0.5, '#c7a656'), (1, '#8a6a2c')], np.clip(t, 0, 1))
    col = mix(col, '#a3a35a', 0.35 * pick(c, 'bg') * smooth(-1, 1.5, noise(n, 'bg2', 2, 1, 8, ay=4)))
    edge = np.sqrt(np.clip(1 - x * x, 0, 1))
    col = col * (0.42 + 0.58 * smooth(0.05, 0.6, edge))[..., None]
    col = mix(col, '#5d4520', 0.75 * line)
    h = 0.022 * edge + 0.0022 * node * edge - 0.001 * line + 0.0001 * fib
    return dict(color=col, h=h, rough=0.46 + 0.2 * (1 - edge) + 0.05 * fib, ao=0.45 + 0.55 * smooth(0, 0.6, edge))


def rotan(m):
    n, c = 512, 16
    U, V = grid(n)
    fib_v, fib_h = noise(n, 'rf', 0.8, 25, 250, ay=14), noise(n, 'rg', 0.8, 25, 250, ax=14)
    x, y = U * c, V * c
    ix, iy = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
    fx, fy = x - ix, y - iy

    def strand(f):  # sepasang inti rotan bulat berdampingan
        q = (f * 2) % 1 * 2 - 1
        r = np.sqrt(np.clip(1 - q * q * 1.05, 0, 1))
        return r * (np.minimum(f, 1 - f) > 0.035)
    over = (ix + iy) % 2 == 0
    pv, ph = strand(fx), strand(fy)
    arch_v = np.sin(math.pi * fy) * np.where(over, 1, -1)
    arch_h = np.sin(math.pi * fx) * np.where(over, -1, 1)
    hv, hh = np.where(pv > 0, pv + 1.3 * arch_v, -2), np.where(ph > 0, ph + 1.3 * arch_h, -2)
    top_v = hv > hh
    h = np.maximum(np.maximum(hv, hh), -1.4)
    sid = np.where(top_v, (np.floor(x * 2).astype(np.int32) % (2 * c)), 2 * c + np.floor(y * 2).astype(np.int32) % (2 * c))
    t = 0.42 + 0.12 * np.where(top_v, fib_v, fib_h) + 0.3 * (pick(sid, 'rs') - 0.5)
    col = ramp([(0, '#dcb680'), (0.5, '#c0925a'), (1, '#7d5227')], np.clip(t, 0, 1))
    occ = smooth(-1.3, 1.5, h)
    col = col * (0.22 + 0.86 * occ)[..., None]
    return dict(color=col, h=h * 0.0024, rough=0.66 + 0.12 * (1 - occ), ao=0.25 + 0.75 * occ)


GEN.update(parket_jati=parket, parket_herringbone=herringbone, dek_kayu=dek, bambu=bambu, rotan=rotan)


# ------------------------------------------------------------------ keramik

def tiled(n, T, cols, rows, shift=0.0, grout=0.003, bevel=0.0015, depth=0.0012, key='t', cushion=0.0):
    ids, fu, fv, ed = cells(n, cols, rows, shift)
    e = ed * T
    s = smooth(grout * 0.35, grout * 0.65 + bevel * 0.3, e)
    h = depth * smooth(grout * 0.3, grout * 0.5 + bevel, e) + cushion * smooth(0, 0.02, e)
    return ids, fu, fv, e, s, h


def ubin60(light, vein, grout):
    def fn(m):
        n, T, key = 1024, m['tile'], m['id']
        ids, fu, fv, e, s, h = tiled(n, T, 2, 2, grout=0.004, key=key)
        cloud, fine = noise(n, key + 'c', 2.4, 1.5, 40), noise(n, key + 'f', 0.6, 60, 400)
        t = 0.5 + 0.16 * cloud + 0.05 * fine
        col = mix(light, vein, np.clip(t, 0, 1)) * pick(ids, key + 'l', 0.985, 1.015)[..., None]
        g2 = 1 + 0.05 * noise(n, key + 'g', 1.0, 10, 300)
        col = hexc(grout) * g2[..., None] * (1 - s)[..., None] + col * s[..., None]
        wavy = noise(n, key + 'w', 3, 2, 14) * 0.00006
        return dict(color=col, h=h + wavy * s, rough=m['roughness'] + 0.03 * cloud * s + 0.6 * (1 - s), ao=0.75 + 0.25 * s)
    return fn


def tegel_kunci(m):
    n, T = 1024, m['tile']
    ids, fu, fv, e, s, h = tiled(n, T, 4, 4, grout=0.0022, bevel=0.001, depth=0.0008)
    px = 4 * 2 / n * 1.2
    x, y = np.abs(fu * 2 - 1), np.abs(fv * 2 - 1)  # motif simetris empat
    r, th = np.hypot(x, y), np.arctan2(y, x)

    def ins(d):
        return np.clip(0.5 - d / px, 0, 1)
    cream, maroon, slate, must = (hexc(q) for q in ('#eadfc6', '#8c3b2e', '#4c5a57', '#cf9a45'))
    col = np.broadcast_to(cream, (n, n, 3)).astype(F)
    qx, qy = 1 - x, 1 - y
    rc, tc = np.hypot(qx, qy), np.arctan2(qy, qx)
    # medali sudut: empat ubin membentuk satu bunga penuh
    col = mix(col, slate, ins(rc - 0.66))
    col = mix(col, cream, ins(rc - 0.60))
    pet = 0.40 + 0.15 * np.abs(np.cos(4 * tc))
    col = mix(col, maroon, ins(rc - pet))
    col = mix(col, cream, ins(rc - (pet - 0.17)) * ins(np.abs(np.sin(4 * tc)) * rc - 0.055))
    col = mix(col, must, ins(rc - 0.20))
    col = mix(col, slate, ins(rc - 0.12))
    col = mix(col, cream, ins(rc - 0.055))
    # bintang delapan di pusat
    star = np.minimum(x + y - 0.50, np.maximum(x, y) - 0.355)
    col = mix(col, slate, ins(star - 0.045))
    col = mix(col, cream, ins(star))
    col = mix(col, must, ins(star + 0.045))
    kw = np.hypot((x + y) / 1.414 - 0.20, (x - y) / 1.414 * 2.1) - 0.17  # kelopak diagonal
    col = mix(col, maroon, ins(kw))
    col = mix(col, cream, ins(kw + 0.09))
    col = mix(col, slate, ins(r - 0.075))
    # wajik di tengah sisi
    for a, b in ((qx, y), (qy, x)):
        dm = a * 1.0 + b * 1.25 - 0.20
        col = mix(col, slate, ins(dm))
        col = mix(col, must, ins(dm + 0.075))
    worn = 0.5 + 0.22 * noise(n, 'tkw', 1.8, 3, 120) + 0.1 * noise(n, 'tkf', 0.3, 80, 480)
    col = mix(col, '#c9bda6', np.clip(worn - 0.42, 0, 1) * 0.38)
    col = col * pick(ids, 'tkl', 0.95, 1.05)[..., None]
    col = hexc('#8c8375') * (1 - s)[..., None] + col * s[..., None]
    return dict(color=col, h=h + 0.00004 * noise(n, 'tkh', 1.2, 20, 300), rough=0.36 + 0.10 * worn + 0.35 * (1 - s), ao=0.8 + 0.2 * s)


def tegel_merah(m):
    n, T = 1024, m['tile']
    ids, fu, fv, e, s, h = tiled(n, T, 4, 4, grout=0.003, bevel=0.002, depth=0.0012)
    a, b = noise(n, 'tm1', 2.0, 2, 80), noise(n, 'tm2', 0.4, 60, 480)
    t = 0.5 + 0.18 * a + 0.09 * b + 0.35 * (pick(ids, 'tm3') - 0.5)
    col = ramp([(0, '#b4553c'), (0.5, '#8f3c2a'), (1, '#64281d')], np.clip(t, 0, 1))
    pits = smooth(2.0, 2.8, noise(n, 'tm4', 0.6, 40, 300))
    col = mix(col, '#c9a08a', pits * 0.5)
    col = hexc('#6f655b') * (1 - s)[..., None] + col * s[..., None]
    return dict(color=col, h=h + 0.0001 * a * s - 0.0003 * pits, rough=0.42 + 0.06 * a + 0.4 * (1 - s) + 0.2 * pits, ao=0.75 + 0.25 * s)


def metro(m):
    n, T = 1024, m['tile']
    ids, fu, fv, e, s, h = tiled(n, T, 3, 6, 0.5, grout=0.0026, bevel=0.001, depth=0.001)
    h = h + 0.0035 * smooth(0.001, 0.011, e)
    wavy = noise(n, 'mw', 3, 4, 30)
    col = np.broadcast_to(hexc('#f4f3ef'), (n, n, 3)) * pick(ids, 'ml', 0.972, 1.012)[..., None]
    col = hexc('#c9c6be') * (1 - s)[..., None] + col * s[..., None]
    return dict(color=col, h=h + 0.00007 * wavy * s, rough=0.13 + 0.62 * (1 - s), ao=0.72 + 0.28 * s)


def mosaik(m):
    n, T, c = 1024, m['tile'], 24
    ids, fu, fv, e, s, h = tiled(n, T, c, c, grout=0.0026, bevel=0.0012, depth=0.0015)
    col = choose(ids, 'mb', ['#2f6d84', '#3f8197', '#5a9dae', '#28566f', '#78b3bb', '#3a7f83', '#a9d0d0'], [.24, .24, .16, .14, .09, .09, .04])
    col = col * pick(ids, 'mc', 0.9, 1.1)[..., None] * (1 + 0.03 * noise(n, 'md', 1.5, 20, 200))[..., None]
    col = hexc('#d3d6d2') * (1 - s)[..., None] + col * s[..., None]
    tilt = (fu - 0.5) * pick(ids, 'mx', -1, 1) + (fv - 0.5) * pick(ids, 'my', -1, 1)
    return dict(color=col, h=h + 0.0005 * tilt * s, rough=0.16 + 0.10 * pick(ids, 'mr') + 0.6 * (1 - s), ao=0.7 + 0.3 * s)


def teraso(m):
    n = 1024
    base = mix('#d6d0c5', '#c7bfb2', np.clip(0.5 + 0.2 * noise(n, 'ts', 1.6, 2, 200), 0, 1))
    mask_all = np.zeros((n, n), F)
    pal = ['#f2eee6', '#a89a88', '#55524e', '#b0694a', '#c9a469', '#8f9a92', '#e2d3bd']
    for i, (c, keep, thr) in enumerate(((130, 0.26, 0.0009), (62, 0.30, 0.0018), (30, 0.36, 0.0032))):
        w = 0.0035
        du, dv = w * noise(n, f'tw{i}', 1.5, 8, 90), w * noise(n, f'tv{i}', 1.5, 8, 90)
        d, ed, ids, _ = voronoi(n, c, c, f'tz{i}', 0.95, du, dv)
        mk = smooth(thr * 0.75, thr * 1.25, ed * (0.7 + 0.6 * pick(ids, f'tq{i}'))) * (pick(ids, f'tk{i}') < keep)
        cc = choose(ids, f'tc{i}', pal, [.27, .2, .14, .12, .1, .07, .1]) * pick(ids, f'tl{i}', 0.9, 1.08)[..., None]
        base = base * (1 - mk)[..., None] + cc * mk[..., None]
        mask_all = np.maximum(mask_all, mk)
    base = base * (1 + 0.02 * noise(n, 'tn', 0.3, 100, 500))[..., None]
    return dict(color=base, h=0.00004 * mask_all, rough=0.32 - 0.07 * mask_all, ao=None)


GEN.update(ubin_putih_60=ubin60('#efece6', '#dfdbd2', '#bdb8ae'), ubin_abu_60=ubin60('#a9a8a4', '#878682', '#6d6b67'), ubin_tegel_kunci=tegel_kunci,
           ubin_tegel_merah=tegel_merah, ubin_metro=metro, ubin_mosaik_biru=mosaik, teraso=teraso)


# ------------------------------------------------------------------ marmer & batu

def marmer(base, cloud, vein, veins):
    def fn(m):
        n, key = 1024, m['id']
        U, V = grid(n)
        w1, w2 = noise(n, key + 'a', 4.0, 1, 12), noise(n, key + 'b', 3.4, 3, 60)
        c = noise(n, key + 'c', 2.6, 1, 60)
        col = mix(base, cloud, np.clip(0.38 + 0.28 * c, 0, 1))
        for i, (f, wd, amt) in enumerate(veins):
            # urat diagonal: pita integer dalam u dan v, dilengkungkan derau
            p = f * U + (f if i % 2 == 0 else -f - 1) * V + 0.34 * w1 * (1.0 if i < 2 else 1.6) + 0.045 * w2
            q = np.abs((p % 1) - 0.5) / f * 2
            thick = 1.7 * wd * np.exp(0.7 * noise(n, f'{key}t{i}', 2.0, 2, 40))
            on = smooth(-1.1, 0.7, noise(n, f'{key}o{i}', 2.4, 1, 14))
            v = np.exp(-(q / thick) ** 1.15) * on
            halo = np.exp(-(q / (thick * 7))) * on * 0.35
            col = mix(col, vein, np.clip(v + halo, 0, 1) * amt)
        return dict(color=col, h=None, rough=m['roughness'] + 0.025 * c)
    return fn


def granit(m):
    n = 1024
    d, ed, ids, _ = voronoi(n, 230, 230, 'gr', 0.95)
    col = choose(ids, 'gc', ['#8a8886', '#6a6967', '#2c2b2b', '#b9b5b0', '#7d746c', '#4b4a4a'], [.3, .27, .15, .11, .09, .08])
    d2, e2, id2, _ = voronoi(n, 90, 90, 'gs', 0.95, 0.002 * noise(n, 'gw', 1, 20, 200), 0)
    col = mix(col, choose(id2, 'g2', ['#a5a29e', '#58565a', '#2a292a']), 0.55 * (pick(id2, 'g3') < 0.3))
    col = col * (1 + 0.05 * noise(n, 'gl', 2, 2, 30))[..., None]
    return dict(color=col, h=None, rough=0.18 + 0.08 * pick(ids, 'gq'))


def beton(m):
    n, T = 1024, m['tile']
    ids, fu, fv, ed = cells(n, 2, 2)
    e = ed * T
    a, b, c = noise(n, 'b1', 2.4, 1, 60), noise(n, 'b2', 1.2, 30, 500), noise(n, 'b3', 1.8, 2, 60, ay=5)
    t = 0.5 + 0.17 * a + 0.07 * b + 0.09 * c + 0.25 * (pick(ids, 'b4') - 0.5)
    col = mix('#aeaba4', '#7f7c77', np.clip(t, 0, 1))
    d, _, vid, _ = voronoi(n, 60, 60, 'bp', 0.95)
    rad = 0.0042 * pick(vid, 'br') ** 4
    pit = 1 - smooth(rad * 0.6, rad + 1e-5, d)
    seam = 1 - smooth(0.002, 0.005, e)
    tie = np.zeros((n, n), F)
    for cx in (0.2, 0.8):
        for cy in (0.2, 0.8):
            r = np.hypot(fu - cx, fv - cy) * T / 2
            tie = np.maximum(tie, 1 - smooth(0.011, 0.014, r))
            col = mix(col, '#6d6a65', 0.35 * np.exp(-((r - 0.016) / 0.006) ** 2))
    dark = np.clip(pit * 0.5 + seam * 0.45 + tie * 0.6, 0, 1)
    col = col * (1 - dark)[..., None]
    h = 0.0005 * a * 0.4 + 0.00016 * b - 0.0016 * pit - 0.0025 * seam - 0.006 * tie
    return dict(color=col, h=h, rough=0.8 + 0.05 * b - 0.04 * a, ao=1 - 0.7 * dark)


def acian(m):
    n = 1024
    a, b = noise(n, 'a1', 2.6, 1, 70), noise(n, 'a2', 1.0, 20, 400)
    U, V = grid(n)
    wx, wy = noise(n, 'a3', 3, 2, 10), noise(n, 'a4', 3, 2, 10)
    # Sapuan roskam: dua arah goresan yang berganti per petak. Pembelokan kecil saja, kalau besar goresannya melingkar seperti sidik jari.
    turn = smooth(-0.6, 0.6, noise(n, 'a8', 2.4, 2, 12))
    swirl = turn * noise(n, 'a5', 1.2, 10, 160, ay=5) + (1 - turn) * noise(n, 'a9', 1.2, 10, 160, ax=5)
    swirl = sample(swirl, U + 0.012 * wx, V + 0.012 * wy)
    t = 0.5 + 0.19 * a + 0.05 * b + 0.05 * swirl
    crack = np.exp(-np.abs(noise(n, 'a6', 3.0, 2, 24)) / 0.022) * smooth(0.9, 1.7, noise(n, 'a7', 2.4, 1, 10))
    col = mix('#bdbab2', '#949189', np.clip(t, 0, 1)) * (1 - 0.09 * crack)[..., None]
    return dict(color=col, h=0.00025 * a + 0.00012 * swirl + 0.00005 * b - 0.00015 * crack, rough=0.63 + 0.05 * swirl - 0.04 * a)


def aspal(m):
    n = 1024
    d, ed, ids, _ = voronoi(n, 260, 260, 'as', 0.95)
    a = noise(n, 'as1', 2.0, 1, 30)
    v = pick(ids, 'as2')
    col = mix('#2c2c2e', '#6d6c6b', v ** 3.0) * (1 + 0.07 * a)[..., None]
    dome = smooth(0, 0.0016, ed)
    col = col * (0.6 + 0.4 * dome)[..., None]
    return dict(color=col, h=0.0032 * dome * (0.45 + v * 0.55) + 0.0006 * a, rough=0.93 - 0.1 * v, ao=0.6 + 0.4 * dome)


def paving(m):
    n, T, k = 1024, m['tile'], 2
    W = 1 / 12
    U, V = grid(n)
    ca, cb, ac, al, hz = herring_cells(U / W, V / W, k)
    ids = lattice_ids(ca * W, cb * W)
    e = np.minimum(np.minimum(ac, 1 - ac), np.minimum(al, k - al)) * W * T
    e = e + 0.0006 * noise(n, 'pv0', 1, 30, 300)
    s, top = smooth(0.0012, 0.003, e), smooth(0.002, 0.0085, e)
    a, b = noise(n, 'pv1', 0.7, 60, 500), noise(n, 'pv2', 2.2, 1, 40)
    t = 0.5 + 0.13 * a + 0.12 * b + 0.42 * (pick(ids, 'pv3') - 0.5)
    col = mix('#a8a299', '#726d67', np.clip(t, 0, 1))
    moss = smooth(0.7, 1.9, b + 0.4 * noise(n, 'pv5', 1.4, 10, 200)) * (1 - top)
    j = mix(mix('#8a7c65', '#5b5244', np.clip(0.5 + 0.25 * a, 0, 1)), '#5f6f3c', moss * 0.8)
    col = j * (1 - s)[..., None] + col * (0.84 + 0.16 * top)[..., None] * s[..., None]
    return dict(color=col, h=0.0055 * top + 0.0005 * a * top + 0.0012 * (pick(ids, 'pv4') - 0.5) * s, rough=0.86 + 0.04 * a, ao=0.55 + 0.45 * top)


def bata(paint):
    def fn(m):
        n, T = 1024, m['tile']
        ids, fu, fv, ed = cells(n, 5, 16, 0.5)
        wob = 0.0011 * noise(n, 'bt0', 1.6, 12, 200)
        e = ed * T + wob
        s, rnd = smooth(0.0042, 0.0062, e), smooth(0.0042, 0.012, e)
        a, b, c = noise(n, 'bt1', 0.8, 40, 500), noise(n, 'bt2', 2.0, 4, 80), noise(n, 'bt6', 1.4, 60, 400)
        pit = smooth(1.7, 2.6, noise(n, 'bt3', 1.0, 40, 260))
        h = 0.0075 * rnd + 0.0005 * a * s + 0.0008 * b * s - 0.0022 * pit * s + 0.0022 * (pick(ids, 'bt4') - 0.5) * s + 0.0005 * c * (1 - s)
        if paint:
            t = np.clip(0.4 + 0.12 * b + 0.05 * a + 0.12 * (pick(ids, 'bt5') - 0.5), 0, 1)
            col = mix('#efece4', '#d3cec2', t) * (0.90 + 0.10 * s)[..., None]
            chip = smooth(1.9, 2.3, noise(n, 'bt7', 1.6, 8, 160)) * s
            col = mix(col, '#b98873', chip * 0.55)
            return dict(color=col, h=h * 0.85, rough=0.74 + 0.05 * a, ao=0.65 + 0.35 * rnd)
        tone = pick(ids, 'bt5')
        t = np.clip(0.5 + 0.16 * b + 0.10 * a + 0.75 * (tone - 0.5), 0, 1)
        col = ramp([(0, '#c77a58'), (0.35, '#b25c41'), (0.7, '#94452f'), (1, '#6e3527')], t)
        col = mix(col, '#4c3530', 0.6 * (pick(ids, 'bt8') > 0.93) * smooth(0.1, 0.9, fu))
        col = mix(col, '#d8c0ab', 0.35 * smooth(1.0, 2.4, b + 0.5 * a))
        col = col * (1 - 0.4 * pit)[..., None]
        mort = mix('#c3b9aa', '#9d9385', np.clip(0.5 + 0.2 * c + 0.1 * b, 0, 1))
        col = mort * (1 - s)[..., None] + col * s[..., None]
        return dict(color=col, h=h, rough=0.86 + 0.05 * a, ao=0.55 + 0.45 * rnd)
    return fn


def roster(m):
    n, T, c = 1024, m['tile'], 5
    ids, fu, fv, ed = cells(n, c, c)
    x, y = np.abs(fu * 2 - 1), np.abs(fv * 2 - 1)
    px = 2 * c / n
    # empat lubang kelopak + satu lubang wajik di tengah
    pet = np.maximum(np.hypot(x - 0.0, y - 0.62), 0) - 0.62
    leafv = np.maximum(np.hypot(x + 0.33, y - 0.52), np.hypot(x - 0.33, y - 0.52)) - 0.50
    leafh = np.maximum(np.hypot(y + 0.33, x - 0.52), np.hypot(y - 0.33, x - 0.52)) - 0.50
    corner = (0.30 - np.minimum(1 - x, 1 - y)) + 0.0
    diag = np.maximum(np.maximum(x, y) - 0.80, 0.86 - (x + y) + 0.55 * np.abs(x - y))
    hole = np.minimum(np.minimum(leafv, leafh), diag)
    del pet, corner
    k = 1 - smooth(-0.035, 0.02, hole)
    joint = 1 - smooth(0.0025, 0.0045, ed * T)
    a, b = noise(n, 'ro1', 0.8, 40, 500), noise(n, 'ro2', 2, 2, 60)
    col = mix('#c9c2b6', '#a59d90', np.clip(0.5 + 0.12 * a + 0.16 * b + 0.3 * (pick(ids, 'ro3') - 0.5), 0, 1))
    rim = np.exp(-(np.clip(hole, 0, 1) / 0.05) ** 2)
    col = col * (1 - 0.12 * rim)[..., None]
    inside = 1 - smooth(-0.30, -0.02, hole)
    col = mix(col, mix('#5b554c', '#1d1b18', inside), k)
    col = mix(col, '#8f887c', joint * 0.8)
    h = -0.016 * (1 - smooth(-0.10, 0.03, hole)) + 0.0004 * a - 0.0018 * joint
    return dict(color=col, h=h, rough=0.86 + 0.04 * a, ao=np.clip(1 - 0.75 * k - 0.3 * joint, 0.1, 1))


def batu_alam(m):
    n, T = 1024, m['tile']
    ids, fu, fv, ed = ashlar(n, [0.05 / T, 0.075 / T, 0.1 / T], [0.2 / T, 0.3 / T, 0.4 / T, 0.5 / T], 'ba')
    a, b = noise(n, 'ba1', 1.5, 12, 500), noise(n, 'ba2', 2.2, 1, 40)
    e = ed * T + 0.0009 * a
    s = smooth(0.0004, 0.0032, e)
    t = np.clip(0.5 + 0.13 * a + 0.08 * b + 0.62 * (pick(ids, 'ba3') - 0.5), 0, 1)
    col = ramp([(0, '#83827e'), (0.5, '#5f605f'), (1, '#3e4042')], t)
    col = mix(col, '#7d6c55', 0.4 * (pick(ids, 'ba4') > 0.82))
    speck = smooth(1.6, 2.4, noise(n, 'ba5', 0.2, 100, 500))
    col = mix(col, '#a6a5a0', speck * 0.35) * (0.28 + 0.72 * s)[..., None]
    relief = pick(ids, 'ba6', 0, 0.010)
    h = blur((relief * s).astype(F), 0.9) + 0.0014 * a * s
    return dict(color=col, h=h, rough=0.85 + 0.04 * a, ao=np.clip(0.42 + 0.58 * smooth(0, 0.011, e) + 18 * (relief - 0.005), 0.25, 1))


def candi(m):
    n, T = 1024, m['tile']
    ids, fu, fv, ed = ashlar(n, [0.2, 0.2], [0.26, 0.34, 0.42], 'cd')
    a, b, c = noise(n, 'cd1', 1.5, 8, 500), noise(n, 'cd2', 2.2, 1, 40), noise(n, 'cd6', 2.0, 5, 50)
    e = ed * T + 0.002 * c + 0.0008 * a
    s, dome = smooth(0.0012, 0.0045, e), smooth(0, 0.03, e)
    d, _, vid, _ = voronoi(n, 95, 95, 'cdp', 0.95)
    rad = 0.0040 * pick(vid, 'cdr') ** 2.2
    pit = 1 - smooth(rad * 0.35, rad + 1e-5, d)
    t = np.clip(0.48 + 0.15 * a + 0.13 * b + 0.42 * (pick(ids, 'cd3') - 0.5), 0, 1)
    col = ramp([(0, '#767673'), (0.5, '#545553'), (1, '#343636')], t)
    lichen = smooth(0.8, 1.7, noise(n, 'cd4', 1.7, 5, 160) + 0.3 * b)
    moss = smooth(0.5, 1.7, b + 0.7 * c) * (1 - dome * 0.65)
    col = mix(col, '#9a9c8e', lichen * 0.38)
    col = mix(col, '#4f5b34', moss * 0.6)
    col = col * (1 - 0.42 * pit)[..., None] * (0.24 + 0.76 * s)[..., None]
    h = 0.011 * dome + 0.0015 * a - 0.0032 * pit + 0.004 * (pick(ids, 'cd5') - 0.5) * s
    return dict(color=col, h=h, rough=0.86 + 0.05 * a, ao=np.clip(0.35 + 0.65 * smooth(0, 0.014, e) - 0.35 * pit, 0.15, 1))


def batu_kali(m):
    n, T = 1024, m['tile']
    du, dv = 0.008 * noise(n, 'bk1', 2.4, 3, 40), 0.008 * noise(n, 'bk2', 2.4, 3, 40)
    d, ed, ids, _ = voronoi(n, 8, 8, 'bk', 0.8, du, dv)
    e = ed * T
    a, b = noise(n, 'bk3', 1.5, 8, 500), noise(n, 'bk4', 2.0, 3, 60)
    mk, dome = smooth(0.0085, 0.0125, e), smooth(0.007, 0.055, e)
    base = choose(ids, 'bk5', ['#6f6c67', '#8a857b', '#5a5a59', '#8d7a66', '#77787a', '#6a6157'])
    st = base * (1 + 0.10 * a + 0.08 * b)[..., None]
    st = mix(st, '#b3aea3', 0.3 * smooth(1.2, 2.2, noise(n, 'bk6', 1.2, 30, 400)))
    mort = mix('#a9a297', '#837c71', np.clip(0.5 + 0.18 * a + 0.12 * b, 0, 1))
    col = mort * (0.75 + 0.25 * smooth(0, 0.008, 0.013 - e))[..., None] * (1 - mk)[..., None] + st * mk[..., None]
    h = 0.024 * np.sqrt(np.clip(dome, 0, 1)) * mk + 0.0013 * a + 0.002 * b * mk + 0.004 * (1 - mk)
    return dict(color=col, h=h, rough=0.87 + 0.04 * a, ao=np.clip(0.55 + 0.45 * dome + 0.2 * (1 - mk), 0, 1))


def koral(m):
    n, T = 1024, m['tile']
    d, ed, ids, (vx, vy) = voronoi(n, 62, 62, 'kr', 0.9)
    size = pick(ids, 'kr1', 0.75, 1.0)
    e = ed * T * size
    s, dome = smooth(0.0006, 0.0018, e), np.sqrt(np.clip(smooth(0, 0.0065, e), 0, 1))
    col = choose(ids, 'kr2', ['#cfc6b4', '#a6967e', '#7c7368', '#b98f6b', '#e3dccd', '#5e5a55', '#94886f'], [.22, .22, .14, .13, .1, .08, .11])
    col = col * pick(ids, 'kr3', 0.9, 1.08)[..., None] * (1 + 0.05 * noise(n, 'kr4', 1, 40, 500))[..., None]
    col = mix('#8d8474', col, s) * (0.72 + 0.28 * dome)[..., None]
    return dict(color=col, h=0.0042 * dome * size, rough=0.86 - 0.14 * dome, ao=0.45 + 0.55 * dome)


GEN.update(marmer_putih=marmer('#f0efec', '#dcdbd9', '#8e8f92', [(2, .0035, .62), (3, .0016, .5), (5, .001, .35)]),
           marmer_hitam=marmer('#1c1c1f', '#2e2e32', '#d9d2c4', [(2, .0022, .75), (3, .0011, .6), (4, .0008, .4)]),
           granit_abu=granit, beton_ekspos=beton, beton_halus=acian, aspal=aspal, paving=paving, bata_merah=bata(False), bata_putih=bata(True),
           roster_beton=roster, batu_alam=batu_alam, batu_candi=candi, batu_kali=batu_kali, koral=koral)


# ------------------------------------------------------------------ logam (halus, tanpa peta warna)

def brushed(amount, base):
    def fn(m):
        n = 512
        f, a = noise(n, m['id'], 0.4, 20, 250, ay=60), noise(n, m['id'] + 'b', 2, 1, 12)
        return dict(h=0.000012 * f * amount, rough=base + 0.045 * f * amount + 0.025 * a)
    return fn


def coated(var):
    def fn(m):
        n = 512
        a, b = noise(n, m['id'], 1.8, 1, 30), noise(n, m['id'] + 'b', 0.4, 60, 250)
        return dict(h=0.00005 * b, rough=m['roughness'] + var * a + 0.03 * b)
    return fn


GEN.update(stainless=brushed(1, 0.25), aluminium=brushed(0.8, 0.38), kuningan=brushed(0.35, 0.28), baja_hitam=coated(0.05))


# ------------------------------------------------------------------ wallpaper & kain

def paper_h(n, key):
    return 0.00006 * noise(n, key + 'ph', 0.5, 80, 500)


def kawung(m):
    n, c = 1024, 6
    U, V = grid(n)
    x, y = (U * c) % 1 - 0.5, (V * c) % 1 - 0.5
    px = c / n * 1.3

    def ins(d):
        return np.clip(0.5 - d / px, 0, 1)
    ax_, ay_ = np.abs(x), np.abs(y)
    p, q = (ax_ + ay_) / 1.41421, (ax_ - ay_) / 1.41421
    p = p - 0.3535
    brown, cream, soga, dark = (hexc(k) for k in ('#8f5f33', '#f0e4c6', '#b98548', '#4b2f1c'))
    ground = mix('#d8c096', '#cdb283', np.clip(0.5 + 0.25 * noise(n, 'kw1', 2, 2, 60), 0, 1))

    def lens(a, b):  # buah kawung: elips agak runcing
        return np.hypot(p / a, q / b) - 1 + 0.10 * (np.abs(p) / a) ** 3
    big = lens(0.300, 0.165) * 0.165
    col = mix(ground, dark, ins(big - 0.018))
    col = mix(col, cream, ins(big))
    inner = lens(0.235, 0.110) * 0.110
    col = mix(col, soga, ins(inner))
    col = mix(col, brown, ins(lens(0.17, 0.066) * 0.066))
    col = mix(col, cream, ins(np.maximum(np.abs(q) - 0.011, np.abs(p) - 0.135)))
    for k in (-0.055, 0.055):  # biji
        col = mix(col, dark, ins(np.hypot(p - k, np.abs(q) - 0.036) - 0.013))
    # silang kecil di pusat dan mata di antara empat buah
    r = np.hypot(x, y)
    col = mix(col, dark, ins(np.minimum(np.maximum(ax_ - 0.013, ay_ - 0.075), np.maximum(ay_ - 0.013, ax_ - 0.075))))
    cx, cy = 0.5 - ax_, 0.5 - ay_
    col = mix(col, dark, ins(cx + cy - 0.10))
    col = mix(col, cream, ins(cx + cy - 0.055))
    for a, b in ((cx, ay_), (cy, ax_)):
        col = mix(col, brown, ins(np.hypot(a, b) - 0.036))
        col = mix(col, cream, ins(np.hypot(a, b) - 0.016))
    del r
    col = col * (1 + 0.015 * noise(n, 'kw2', 0.5, 60, 500))[..., None]
    return dict(color=col, h=paper_h(n, 'kw'), rough=0.85 + 0.02 * noise(n, 'kw3', 1, 20, 300))


def leaf_stamp(n, col, hgt, cx, cy, ang, L, W, c0, c1, rib, z, kind):
    ix, X, Y = win(n, cx, cy, L * 0.62)
    ca, sa = math.cos(ang), math.sin(ang)
    a, b = (X * ca + Y * sa) / L + 0.5, (-X * sa + Y * ca)
    t = np.clip(a, 0, 1)
    half = W * np.clip(np.sin(math.pi * t ** 0.72), 0, 1) ** 0.8
    if kind == 'robek':  # daun lebar bersobek
        half = half * (1 - 0.72 * np.clip(np.sin((a * 1.0 - np.abs(b) / L * 1.1) * 2 * math.pi * 7), 0, 1) ** 6 * smooth(0.25, 0.7, np.abs(b) / (half + 1e-6)))
    if kind == 'palem':
        s = a - np.abs(b) / L * 0.9
        comb = np.abs(((s * 15) % 1) - 0.5) * 2
        half = half * 1.15
        d = np.maximum(np.abs(b) - half, (comb - 0.72) * L / 30)
        d = np.minimum(d, np.maximum(np.abs(b) - 0.0022, np.abs(a - 0.5) * L - L / 2))
    else:
        d = np.abs(b) - half
    d = np.where((a < 0) | (a > 1), 1, d)
    cov = aa(d, n)
    vein = np.exp(-(np.abs(b) / 0.0016) ** 2)
    side = np.exp(-(np.abs(((a - np.abs(b) / L * 1.2) * 11) % 1 - 0.5) / 0.05) ** 2) * (0 if kind == 'palem' else 0.45)
    shade = np.clip(0.5 + 0.55 * np.sign(b) * 0.35 + 0.5 * (t - 0.5), 0, 1)
    c = mix(mix(c0, c1, shade), rib, np.clip(vein * 0.9 + side, 0, 1) * 0.8)
    sh = np.clip(1 - np.clip(d, 0, 1) / 0.008, 0, 1) * 0.28  # bayangan lembut di tepi
    base = col[ix] * (1 - sh * (1 - cov))[..., None]
    col[ix] = base * (1 - cov)[..., None] + c * cov[..., None]


def daun_tropis(m):
    n = 1024
    rd = rng('dt')
    col = np.broadcast_to(hexc('#dfe3cf'), (n, n, 3)).astype(F).copy()
    pal = [('#5d8468', '#87a886', '#cfdcc0'), ('#3f6a55', '#5d8a6d', '#a9c5a6'), ('#8fae86', '#b1c7a0', '#e4ead2'), ('#6f9a86', '#94b8a2', '#d9e6d4')]
    N = 9
    pts = [((i + rd.random() * 0.8) / N, (j + rd.random() * 0.8) / N) for i in range(N) for j in range(N)]
    rd.shuffle(pts)
    for i, (x, y) in enumerate(pts):
        kind = ('utuh', 'palem', 'robek')[int(rd.choice(3, p=[.34, .33, .33]))]
        L = rd.uniform(0.17, 0.25) * (1.25 if kind == 'palem' else 1)
        W = L * {'utuh': 0.17, 'palem': 0.26, 'robek': 0.34}[kind]
        c0, c1, rib = pal[int(rd.integers(4)) if i > 20 else 2]
        leaf_stamp(n, col, None, x, y, rd.uniform(0, 2 * math.pi), L, W, hexc(c0), hexc(c1), hexc(rib), 0, kind)
    col = col * (1 + 0.02 * noise(n, 'dtn', 0.8, 40, 500))[..., None]
    return dict(color=col, h=paper_h(n, 'dt'), rough=0.85)


def garis(m):
    n = 1024
    U, V = grid(n)
    x = (U * 6) % 1
    px = 6 / n * 1.2

    def bar(c, w):
        return np.clip(0.5 - (np.abs(x - c) - w) / px, 0, 1)
    col = np.broadcast_to(hexc('#e4e0d5'), (n, n, 3)).astype(F)
    col = mix(col, '#cbc5b5', bar(0.25, 0.17))
    for c, w in ((0.045, 0.008), (0.455, 0.008), (0.75, 0.012)):
        col = mix(col, '#b1a78f', bar(c, w))
    for c in (0.70, 0.80):
        col = mix(col, '#c9c1ad', bar(c, 0.006))
    lin = noise(n, 'gs', 0.3, 60, 500, ay=20)
    return dict(color=col * (1 + 0.012 * lin)[..., None], h=paper_h(n, 'gs') + 0.00004 * lin, rough=0.85)


def mega(m):
    n = 1024
    rd = rng('mega3')
    ground = mix('#2d5677', '#386588', np.clip(0.5 + 0.2 * noise(n, 'mg1', 2, 1, 40), 0, 1))
    col = ground.astype(F)
    tones = ['#f3efe2', '#23425f', '#3f7196', '#6397b6', '#8ab4c8', '#a9cad5', '#cbdfe0']
    clouds = [(0.27, 0.13, 1.0, 1), (0.77, 0.30, 1.05, -1), (0.24, 0.47, 1.05, -1), (0.75, 0.65, 1.0, 1), (0.26, 0.81, 0.98, 1), (0.76, 0.98, 1.0, -1),
              (0.52, 0.22, 0.42, 1), (0.02, 0.31, 0.45, -1), (0.51, 0.56, 0.45, 1), (0.00, 0.65, 0.42, 1), (0.52, 0.89, 0.42, -1), (0.02, 0.97, 0.45, 1)]
    for cx, cy, s, f in clouds:
        ix, X, Y = win(n, cx, cy, 0.25 * s + 0.02)
        x, y = X * f / s, Y / s
        # gumpalan bertingkat: puncak bulat, alas mendatar, ekor meruncing
        lobes = [(0.0, 0.035, 0.066), (-0.062, 0.020, 0.054), (0.066, 0.022, 0.052), (-0.117, 0.0, 0.040), (0.120, 0.002, 0.040), (0.030, 0.072, 0.040),
                 (-0.035, 0.066, 0.036), (0.0, -0.022, 0.050), (0.072, -0.022, 0.036), (-0.07, -0.022, 0.036), (0.163, -0.010, 0.026), (-0.158, -0.012, 0.026), (0.195, -0.018, 0.015), (-0.19, -0.02, 0.015)]
        js = 1 + 0.10 * rd.uniform(-1, 1, len(lobes))
        for k, tn in enumerate(tones):  # lapisan bersarang: awan yang sama mengecil ke arah alas
            if s < 0.6 and k in (3, 5):
                continue
            q = 1 - 0.135 * max(0, k - 1)
            d = np.full(X.shape, 9, F)
            for (lx, ly, r), j in zip(lobes, js):
                d = np.minimum(d, np.hypot(x / q - lx, (y + 0.018) / q - 0.018 - ly) - r * j)
            cov = aa(d * s * q - (0.0045 if k == 0 else 0), n)
            col[ix] = col[ix] * (1 - cov)[..., None] + hexc(tn) * cov[..., None]
    col = col * (1 + 0.012 * noise(n, 'mg2', 0.6, 40, 500))[..., None]
    return dict(color=col, h=paper_h(n, 'mg'), rough=0.85)


def weave(n, c, key):
    """Tenun polos: tinggi 0..1, id benang, arah atas."""
    U, V = grid(n)
    wx, wy = noise(n, key + 'wx', 2, 2, 24), noise(n, key + 'wy', 2, 2, 24)
    x, y = U * c + 0.16 * wx, V * c + 0.16 * wy
    ix, iy = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
    fx, fy = x - ix, y - iy
    over = (ix + iy) % 2 == 0
    top = np.where(over, np.sin(math.pi * fx) ** 0.7 * (0.55 + 0.45 * np.sin(math.pi * fy)), np.sin(math.pi * fy) ** 0.7 * (0.55 + 0.45 * np.sin(math.pi * fx)))
    tid = np.where(over, ix % c, c + iy % c)
    return top.astype(F), tid, over


def kain(var, threads=128, slub=0.1):
    def fn(m):
        n, key = 512, m['id']
        top, tid, over = weave(n, threads, key)
        base = hexc(m['color'])
        v = 1 + var * (pick(tid, key + 'v') - 0.5) + slub * 0.4 * np.where(over, noise(n, key + 's', 1.2, 4, 120, ay=8), noise(n, key + 'q', 1.2, 4, 120, ax=8))
        col = base * v[..., None] * (0.72 + 0.34 * top)[..., None]
        return dict(color=col, h=0.00042 * top, rough=0.95 - 0.04 * top, ao=0.7 + 0.3 * top)
    return fn


def parang(m):
    n = 1024
    U, V = grid(n)
    a, b = 4 * (U + V), 8 * (U - V)  # a: lintang pita, b: sepanjang pita
    s, px = a % 1, 4 * 1.414 / n * 1.3
    px2 = 8 * 1.414 / n * 1.3
    dark, soga, cream, blk = (hexc(k) for k in ('#5a3620', '#9a6232', '#ecdcb8', '#2b1a12'))
    col = np.broadcast_to(cream, (n, n, 3)).astype(F)
    x = np.clip((s - 0.13) / 0.74, 0, 1)  # 0..1 di dalam pita parang
    inband = np.clip(0.5 - (np.abs(s - 0.5) - 0.37) / px, 0, 1)
    # bilah melengkung S, kepala membulat di satu ujung lalu ramping di ujung lain
    swing = 0.55 * x + 0.17 * np.sin(2 * math.pi * x)
    t = np.abs(((b + swing) % 1) - 0.5)
    wid = 0.15 + 0.16 * np.exp(-((x - 0.80) / 0.17) ** 2) + 0.05 * np.exp(-((x - 0.12) / 0.14) ** 2)
    ins = np.clip(0.5 - (t - wid) / px2, 0, 1)
    body = mix(blk, dark, ins)
    body = mix(body, cream, np.clip(0.5 - (np.abs(t - wid + 0.055) - 0.020) / px2, 0, 1))
    body = mix(body, soga, np.clip(0.5 - (t - (wid - 0.095)) / px2, 0, 1))
    eye = np.hypot((x - 0.80) * 1.5, t * 0.75)
    body = mix(body, cream, np.clip(0.5 - (eye - 0.085) / px2, 0, 1))
    body = mix(body, blk, np.clip(0.5 - (eye - 0.045) / px2, 0, 1))
    tt = np.abs(((b + swing + 0.5) % 1) - 0.5)
    body = mix(body, cream, np.clip(0.5 - (np.hypot((x - 0.40) * 0.9, tt * 0.9) - 0.055) / px2, 0, 1))
    col = mix(col, body, inband)
    # mlinjon: deret wajik di antara pita
    q = np.minimum(s, 1 - s)
    dm = q * 1.9 + np.abs(((b * 2) % 1) - 0.5) * 0.42 - 0.185
    col = mix(col, blk, np.clip(0.5 - (dm) / px2, 0, 1) * (q < 0.12))
    col = mix(col, soga, np.clip(0.5 - (dm + 0.075) / px2, 0, 1) * (q < 0.12))
    top, tid, over = weave(n, 200, 'pr')
    col = col * (0.88 + 0.14 * top)[..., None] * (1 + 0.04 * noise(n, 'pr2', 1.5, 4, 120))[..., None]
    return dict(color=col, h=0.00016 * top, rough=0.9, ao=None)


def kulit(m):
    n, key = 512, m['id']
    w = 0.004
    d, ed, ids, _ = voronoi(n, 110, 110, key, 0.95, w * noise(n, key + 'a', 1.5, 6, 80), w * noise(n, key + 'b', 1.5, 6, 80))
    dome = smooth(0, 0.0030, ed)
    a, b = noise(n, key + 'c', 2.2, 1, 20), noise(n, key + 'd', 1.6, 6, 120)
    crease = np.exp(-np.abs(noise(n, key + 'e', 2.8, 3, 30)) / 0.05) * smooth(0.3, 1.4, a)
    base = hexc(m['color'])
    v = (1 + 0.10 * a + 0.04 * b) * (0.80 + 0.22 * dome) * (1 - 0.15 * crease)
    return dict(color=base * v[..., None], h=0.00045 * dome + 0.0002 * b - 0.0004 * crease, rough=m['roughness'] + 0.12 * (1 - dome) - 0.05 * a, ao=0.8 + 0.2 * dome)


GEN.update(wallpaper_batik=kawung, wallpaper_daun=daun_tropis, wallpaper_garis=garis, wallpaper_mega=mega, kain_batik=parang, kulit_coklat=kulit, kulit_hitam=kulit,
           kain_abu=kain(.30), kain_krem=kain(.16), kain_putih=kain(.05, 128, .05), kain_biru=kain(.36), kain_hijau=kain(.24), kain_terakota=kain(.24))


# ------------------------------------------------------------------ cat & plafon (warna polos dari JSON; relief rol saja)

def cat(m):
    n = 1024
    a, b = noise(n, 'cat1', 0.8, 90, 420), noise(n, 'cat2', 2.4, 1, 20)
    k = 0.35 if m['id'] == 'plafon_gypsum' else 1.0
    return dict(h=k * (0.00009 * a + 0.0006 * b * 0.6), rough=m['roughness'] + 0.02 * a + 0.015 * b)


for _k, _m in MATS.items():
    if _m['category'] == 'cat':
        GEN[_k] = cat


# ------------------------------------------------------------------ atap

def genteng_tanah(m):
    n, T, C, R = 1024, m['tile'], 6, 4  # 20 x 30 cm tampak; v = arah naik lereng
    U, V = grid(n)
    x = U * C
    c = np.floor(x).astype(np.int32)
    fu = x - c
    hump = np.where(fu < 0.62, np.sin(math.pi * np.clip(fu / 0.62, 0, 1)) ** 0.85, 0)
    trough = np.where(fu >= 0.62, -np.sin(math.pi * (fu - 0.62) / 0.38), 0)
    wave = 0.026 * hump + 0.008 * trough
    y = V * R + 0.055 * np.sin(math.pi * np.clip(fu / 0.62, 0, 1)) - 0.02 + 0.02 * (noise(n, 'gt0', 2.5, 2, 20)) * 0.25
    r = np.floor(y).astype(np.int32)
    fv = y - r
    ids = (r % R) * C + c % C
    a, b, d = noise(n, 'gt1', 0.8, 40, 500), noise(n, 'gt2', 2.0, 2, 60), noise(n, 'gt3', 1.6, 4, 120, ay=3)
    seam = np.exp(-((np.minimum(np.abs(fu - 0.635), 1)) / 0.022) ** 2)
    lip = 1 - smooth(0.0, 0.035, fv)           # bibir bawah genteng
    under = smooth(0.86, 1.0, fv)              # terselip di bawah genteng atasnya
    h = wave + 0.020 * (1 - fv) - 0.004 * lip ** 2 - 0.0035 * seam + 0.0004 * a + 0.0006 * b
    t = np.clip(0.48 + 0.10 * a + 0.13 * b + 0.62 * (pick(ids, 'gt4') - 0.5), 0, 1)
    col = ramp([(0, '#cd7c57'), (0.45, '#ab573a'), (0.8, '#87422e'), (1, '#643426')], t)
    col = mix(col, '#4e4238', 0.45 * smooth(0.3, 1.8, d + 0.6 * smooth(0.5, 1, fv)) * (0.35 + 0.65 * (hump < 0.4)))
    col = mix(col, '#d99a75', 0.35 * lip)
    shade = (1 - 0.72 * under) * (1 - 0.55 * seam) * (0.80 + 0.20 * smooth(-0.008, 0.012, wave))
    return dict(color=col * shade[..., None], h=h, rough=0.86 + 0.04 * a, ao=np.clip((1 - 0.7 * under) * (1 - 0.5 * seam), 0.15, 1))


def genteng_beton(m):
    n, T, C, R = 1024, m['tile'], 4, 4
    U, V = grid(n)
    y = V * R
    r = np.floor(y).astype(np.int32)
    fv = y - r
    x = U * C + 0.5 * (r % 2)
    c = np.floor(x).astype(np.int32)
    fu = x - c
    ids = (r % R) * C + c % C
    roll = np.exp(-((np.abs(((fu * 2) % 1) - 0.5)) / 0.16) ** 4)
    a, b = noise(n, 'gb1', 0.7, 50, 500), noise(n, 'gb2', 2, 2, 60)
    gap = 1 - smooth(0.006, 0.016, np.minimum(fu, 1 - fu))
    lip, under = 1 - smooth(0, 0.035, fv), smooth(0.86, 1.0, fv)
    h = 0.016 * roll + 0.020 * (1 - fv) - 0.004 * lip ** 2 - 0.006 * gap + 0.0004 * a
    t = np.clip(0.5 + 0.12 * a + 0.12 * b + 0.42 * (pick(ids, 'gb3') - 0.5), 0, 1)
    col = mix('#737577', '#444648', t)
    col = mix(col, '#7e7f74', 0.3 * smooth(0.8, 1.8, noise(n, 'gb4', 1.7, 5, 150)))
    col = mix(col, '#85878a', 0.3 * lip)
    return dict(color=col * ((1 - 0.72 * under) * (1 - 0.6 * gap))[..., None], h=h, rough=0.86 + 0.04 * a, ao=np.clip((1 - 0.7 * under) * (1 - 0.6 * gap), 0.15, 1))


def spandek(m):
    n, C = 1024, 5
    U, V = grid(n)
    f = np.abs(((U * C) % 1) - 0.5) * 2  # 0 di puncak rusuk
    rib = 1 - smooth(0.16, 0.30, f)
    minor = (1 - smooth(0.035, 0.07, np.abs(f - 0.68)))
    a, b = noise(n, 'sp1', 2, 1, 40), noise(n, 'sp2', 1.0, 20, 300, ay=10)
    foot = np.exp(-((f - 0.31) / 0.05) ** 2)
    col = mix('#8894 9c'.replace(' ', ''), '#727f88', np.clip(0.5 + 0.18 * a + 0.05 * b, 0, 1)) * (1 - 0.22 * foot)[..., None]
    rust = smooth(1.6, 2.6, a + 0.7 * b) * 0.3
    col = mix(col, '#7b6250', rust)
    return dict(color=col, h=0.024 * rib + 0.003 * minor, rough=0.40 + 0.05 * a + 0.03 * b + 0.3 * rust, metal=np.clip(0.7 - rust, 0, 1), ao=1 - 0.35 * foot)


def sirap(m):
    n, C, R = 1024, 10, 8
    U, V = grid(n)
    r = np.floor(V * R).astype(np.int32)
    rd = rng('sr')
    ids, fu, wpx = np.zeros((n, n), np.int32), np.zeros((n, n), F), np.zeros((n, n), F)
    for k in range(R):
        w = rd.uniform(0.7, 1.3, C)
        xs = np.concatenate([[0], np.cumsum(w / w.sum())])
        u = (U[0] + rd.random()) % 1
        c = np.clip(np.searchsorted(xs, u, 'right') - 1, 0, C - 1)
        rows = np.where(r[:, 0] == k)[0]
        ids[rows], fu[rows], wpx[rows] = k * C + c, (u - xs[c]), (xs[c + 1] - xs[c])
    drop = pick(ids, 'sr1', 0, 0.09)
    fv = V * R - r
    e = np.minimum(fu, wpx - fu)
    gap = 1 - smooth(0.0012, 0.0032, e)
    col, h, t, _ = boards(n, 1.0, 'ulin', ids, fu, V, np.full((n, n), 1, F), 'srw', tone=0.24)
    a = noise(n, 'sr2', 1.8, 2, 80, ay=3)
    grey = np.clip(0.35 + 0.2 * a, 0, 1) * (0.3 + 0.7 * (1 - fv))
    col = mix(col, '#8d8478', grey * 0.5)
    butt = 1 - smooth(drop, drop + 0.05, fv)   # ujung bawah tak rata: di bawahnya terlihat lapisan berikut
    under = smooth(0.80, 1.0, fv)
    col = col * ((1 - 0.6 * under) * (1 - 0.75 * gap) * (1 - 0.65 * butt))[..., None]
    h = h * 2.5 + 0.010 * (1 - fv) * (1 - butt) - 0.004 * gap + pick(ids, 'sr3', 0, 0.002)
    return dict(color=col, h=h, rough=0.9, ao=np.clip((1 - 0.6 * under) * (1 - 0.6 * gap) * (1 - 0.5 * butt), 0.15, 1))


GEN.update(genteng_tanah=genteng_tanah, genteng_beton=genteng_beton, atap_spandek=spandek, atap_sirap=sirap)


# ------------------------------------------------------------------ tanah & tanaman

def rumput(m):
    n = 1024
    rd = rng('rumput')
    patch = noise(n, 'rm1', 2.2, 1, 24)
    col = mix('#2f4a1e', '#3d5626', np.clip(0.5 + 0.2 * noise(n, 'rm2', 1, 20, 300), 0, 1)).astype(F)
    hgt = np.zeros((n, n), F)
    pal = np.stack([hexc(c) for c in ('#5c8a38', '#6b9a41', '#4d7a30', '#7ba84c', '#8fb056', '#a5a758')])
    N = 26000
    xs, ys, an = rd.random(N), rd.random(N), rd.uniform(0, 2 * math.pi, N)
    ln, wd = rd.uniform(0.010, 0.021, N), rd.uniform(0.0014, 0.0025, N)
    kc = rd.choice(6, N, p=[.28, .24, .24, .14, .07, .03])
    for i in range(N):
        z = i / N
        ix, X, Y = win(n, xs[i], ys[i], ln[i] * 0.55)
        ca, sa = math.cos(an[i]), math.sin(an[i])
        a = (X * ca + Y * sa) / ln[i] + 0.5
        b = -X * sa + Y * ca + 0.10 * ln[i] * (a - 0.5) ** 2
        half = wd[i] * np.clip(1.15 - a, 0, 1) ** 0.6 * (a > 0)
        cov = np.clip(0.5 - (np.abs(b) - half) * n, 0, 1) * (a < 1.05)
        if cov.max() <= 0:
            continue
        lum = (0.50 + 0.55 * z) * (0.82 + 0.30 * a) * (1 - 0.22 * np.exp(-(b / (wd[i] * 0.3)) ** 2))
        c = pal[kc[i]] * lum[..., None]
        col[ix] = col[ix] * (1 - cov)[..., None] + c * cov[..., None]
        hgt[ix] = np.maximum(hgt[ix] * (1 - 0.5 * cov), cov * (0.25 + 0.75 * z) * (0.6 + 0.4 * a))
    col = col * np.stack([1 + 0.05 * patch, 1 + 0.035 * patch, 1 + 0.01 * patch], -1)
    return dict(color=col, h=0.007 * hgt, rough=0.97 - 0.12 * hgt, ao=0.45 + 0.55 * smooth(0, 0.6, hgt))


def tanah(m):
    n = 1024
    a, b, c = noise(n, 'tn1', 1.8, 6, 500), noise(n, 'tn2', 2.2, 1, 24), noise(n, 'tn3', 0.4, 100, 500)
    d, ed, ids, _ = voronoi(n, 120, 120, 'tn4', 0.95, 0.002 * a, 0.002 * c)
    clod = smooth(0, 0.0035, ed) * (pick(ids, 'tn5') < 0.45) * pick(ids, 'tn6', 0.4, 1)
    d2, e2, id2, _ = voronoi(n, 44, 44, 'tn7', 0.95)
    rad = 0.0075 * pick(id2, 'tn8') ** 3
    stone = 1 - smooth(rad * 0.8, rad + 1e-5, d2)
    t = np.clip(0.5 + 0.15 * a + 0.13 * b + 0.08 * c - 0.18 * clod, 0, 1)
    col = ramp([(0, '#9a7654'), (0.5, '#6d4f38'), (1, '#412d1f')], t)
    col = mix(col, choose(id2, 'tn9', ['#a39a8c', '#857b6e', '#b3a48c']), stone * 0.75)
    straw = smooth(2.1, 2.6, noise(n, 'tn10', 0.6, 40, 260, ay=7)) + smooth(2.2, 2.7, noise(n, 'tn11', 0.6, 40, 260, ax=7))
    col = mix(col, '#a98c5c', np.clip(straw, 0, 1) * 0.5)
    h = 0.0055 * clod + 0.0022 * a + 0.004 * b * 0.6 + 0.006 * np.sqrt(np.clip(1 - (d2 / (rad + 1e-6)) ** 2, 0, 1)) * stone
    return dict(color=col, h=h, rough=0.97 - 0.1 * stone, ao=np.clip(0.8 + 0.12 * a + 0.2 * clod, 0.3, 1))


def pasir(m):
    n = 1024
    U, V = grid(n)
    a, b, c = noise(n, 'ps1', 0.2, 120, 512), noise(n, 'ps2', 2.4, 1, 30), noise(n, 'ps3', 2.6, 1, 10)
    rip = np.sin(2 * math.pi * (14 * V + 3 * U + 0.9 * c)) * 0.5 + 0.5
    col = mix('#dbc69d', '#b99f74', np.clip(0.5 + 0.11 * a + 0.12 * b - 0.10 * (rip - 0.5), 0, 1))
    dark = smooth(2.3, 2.9, a)
    col = mix(col, '#7b6a50', dark * 0.6)
    return dict(color=col, h=0.0004 * a + 0.005 * rip ** 1.4 * (0.6 + 0.25 * b) + 0.003 * b, rough=0.97)


def daun(m):
    """u = 0 tepat di tulang daun (griya.leaf menaruh tulang di x = 0), urat samping simetris."""
    n, key = 512, m['id']
    U, V = grid(n)
    x = np.minimum(U, 1 - U)  # jarak ke tulang, satuan ubin (0,5 m)
    s = V * 14 - x * 13 * (1 - 0.35 * x)
    side = np.exp(-((np.abs((s % 1) - 0.5)) / 0.07) ** 2) * (1 - smooth(0.30, 0.5, x))
    mid = np.exp(-(x / 0.007) ** 2)
    puff = np.sin(math.pi * (s % 1 + 0.5)) ** 2
    a, b = noise(n, 'dn1', 1.8, 2, 60), noise(n, 'dn2', 0.6, 40, 250)
    base = hexc(m['color'])
    v = 1 + 0.09 * a + 0.05 * b - 0.05 * puff
    col = base * v[..., None]
    col = mix(col, np.clip(base * 1.35 + 0.06, 0, 1), np.clip(0.38 * side + 0.75 * mid, 0, 1))
    return dict(color=col, h=0.0010 * (1 - side) * puff * 0.0 - 0.0007 * side - 0.0012 * mid + 0.0001 * b, rough=m['roughness'] + 0.05 * a + 0.08 * side, ao=None)


def kulit_pohon(m):
    n = 512
    U, V = grid(n)
    w = noise(n, 'kp0', 2.2, 2, 40)
    f = sample(noise(n, 'kp1', 2.4, 7, 60, ay=8), U + 0.015 * w, V)
    ridge = smooth(0.04, 0.75, np.abs(f))
    a, b = noise(n, 'kp2', 1.2, 20, 250, ay=3), noise(n, 'kp3', 2, 1, 20)
    t = np.clip(0.78 - 0.55 * ridge + 0.10 * a + 0.06 * b, 0, 1)
    col = ramp([(0, '#94795f'), (0.45, '#6d5642'), (1, '#33261c')], t)
    col = mix(col, '#8b8f78', 0.35 * smooth(1.0, 2.0, b + 0.5 * a) * ridge)
    return dict(color=col, h=0.007 * ridge + 0.0008 * a, rough=0.95, ao=0.4 + 0.6 * ridge)


def kelopak(m):
    n, key = 512, m['id']
    U, V = grid(n)
    f, a = noise(n, 'kl1', 0.9, 15, 200, ay=14), noise(n, 'kl2', 2, 2, 20)
    base = hexc(m['color'])
    return dict(color=base * (1 + 0.028 * f + 0.022 * a)[..., None], h=0.00012 * f, rough=0.7 + 0.03 * f)


def air(m):
    n = 512
    a = noise(n, 'air1', 3.2, 2, 40)
    b = noise(n, 'air2', 2.6, 6, 70)
    return dict(h=0.0075 * a + 0.0022 * b, rough=None)


def kertas(m):
    n = 512
    lin, a = noise(n, 'kt1', 0.1, 40, 250, ax=60), noise(n, 'kt2', 1.4, 3, 200)
    return dict(color=mix('#f0e8d6', '#ddd2ba', np.clip(0.5 + 0.2 * lin + 0.08 * a, 0, 1)), h=0.00008 * lin, rough=0.9)


GEN.update(rumput=rumput, tanah=tanah, pasir=pasir, daun_hijau=daun, daun_tua=daun, daun_muda=daun, kulit_pohon=kulit_pohon,
           bunga_merah=kelopak, bunga_kuning=kelopak, bunga_putih=kelopak, air=air, kertas=kertas)


# ------------------------------------------------------------------ simpan & pratinjau

def save_img(arr, path):
    n = arr.shape[0]
    im = bpy.data.images.new('t', n, n, alpha=False)
    px = np.ones((n, n, 4), F)
    px[..., :3] = np.clip(arr, 0, 1)
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw, im.file_format = path, 'JPEG' if path.endswith('jpg') else 'PNG'
    im.save(quality=88)
    bpy.data.images.remove(im)


def to_mean(col, target):
    """Geser rata-rata sRGB ke warna JSON tanpa merusak kontras."""
    col = np.clip(col, 0, 1).astype(F)
    for _ in range(4):
        col = np.clip(col * (target / np.maximum(col.reshape(-1, 3).mean(0), 1e-3)), 0, 1)
    return col


def normal_of(h, tile):
    k = h.shape[0] / (2 * tile)
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    z = 1 / np.sqrt(1 + dx * dx + dy * dy)
    return np.stack([-dx * z, -dy * z, z], -1).astype(F)


def generate(mid):
    m = MATS[mid]
    t0 = time.time()
    r = GEN[mid](m)
    out = os.path.join(ROOT, 'assets', 'textures', mid)
    os.makedirs(out, exist_ok=True)
    h, nrm = r.get('h'), None
    if r.get('color') is not None:
        r['color'] = to_mean(r['color'], hexc(m['color']))
        save_img(r['color'], os.path.join(out, 'color.jpg'))
    if h is not None:
        nrm = normal_of(h, m['tile'])
        save_img(nrm * 0.5 + 0.5, os.path.join(out, 'normal.jpg'))
    if r.get('rough') is not None:
        n = next(a.shape[0] for a in (h, r.get('color'), r['rough']) if a is not None)
        orm = np.ones((n, n, 3), F)
        if r.get('ao') is not None:
            orm[..., 0] = np.clip(r['ao'], 0, 1)
        orm[..., 1] = np.clip(r['rough'], 0.04, 1)
        orm[..., 2] = r.get('metal', m['metallic'])
        save_img(orm, os.path.join(out, 'orm.jpg'))
    kb = sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) // 1024
    print(f'TEX {mid:20s} {kb:5d} KB  {time.time() - t0:.1f}s', flush=True)
    return r, nrm


def lit_cell(mid, r, nrm, size):
    """Potret ubin 2x2 tersinari dari kiri atas, untuk memeriksa sambungan dan arah normal."""
    n = next(a.shape[0] for a in (nrm, r.get('color')) if a is not None)
    col = r['color'] if r.get('color') is not None else np.broadcast_to(hexc(MATS[mid]['color']), (n, n, 3))
    lin = col ** 2.2
    if nrm is not None:
        L = np.array([-0.5, 0.55, 0.67], F)
        lin = lin * (0.25 + 1.12 * np.clip(nrm @ L, 0, 1))[..., None]
    if isinstance(r.get('ao'), np.ndarray):
        lin = lin * (0.5 + 0.5 * r['ao'])[..., None]
    k = n * 2 // size
    two = np.tile(lin, (2, 2, 1))[:size * k, :size * k]
    return np.clip(two.reshape(size, k, size, k, 3).mean((1, 3)), 0, 1) ** (1 / 2.2)


def write_sheet(cells_, name, cols):
    if not cells_:
        return
    s = cells_[0].shape[0]
    rows = math.ceil(len(cells_) / cols)
    sh = np.full((rows * (s + 6), cols * (s + 6), 3), 0.8, F)
    for i, c in enumerate(cells_):
        y, x = (rows - 1 - i // cols) * (s + 6) + 3, (i % cols) * (s + 6) + 3
        sh[y:y + s, x:x + s] = c
    im = bpy.data.images.new('s', sh.shape[1], sh.shape[0], alpha=False)
    px = np.ones((*sh.shape[:2], 4), F)
    px[..., :3] = sh
    im.pixels.foreach_set(px.ravel())
    path = os.path.join(ROOT, 'assets', 'previews', '_sheets', name + '.png')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.filepath_raw, im.file_format = path, 'PNG'
    im.save()
    bpy.data.images.remove(im)
    print('SHEET', path)


def studio():
    s = g.reset()
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x = s.render.resolution_y = 128
    s.render.film_transparent = True
    s.render.image_settings.file_format, s.render.image_settings.color_mode = 'PNG', 'RGBA'
    s.eevee.taa_render_samples = 32
    try:
        s.view_settings.view_transform = 'Khronos PBR Neutral'
    except TypeError:
        s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('W')
    s.world = w
    if not w.node_tree:
        w.use_nodes = True
    nt = w.node_tree
    bg = next(k for k in nt.nodes if k.type == 'BACKGROUND')
    # langit bergradasi supaya logam dan glasir punya pantulan
    tc, sep, rp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], rp.inputs[0])
    nt.links.new(rp.outputs[0], bg.inputs[0])
    e = rp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (0.10, 0.09, 0.08, 1)
    e[1].position, e[1].color = 0.75, (0.62, 0.74, 0.95, 1)
    x = e.new(0.12)
    x.color = (1.0, 0.93, 0.82, 1)
    bg.inputs[1].default_value = 0.75
    for rot, en in (((50, 0, 40), 3.4), ((65, 0, -70), 0.8)):
        li = bpy.data.lights.new('S', 'SUN')
        li.energy, li.angle = en, 0.15
        o = bpy.data.objects.new('S', li)
        o.rotation_euler = [math.radians(a) for a in rot]
        s.collection.objects.link(o)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    cam.data.lens = 85
    s.collection.objects.link(cam)
    s.camera = cam
    return s, cam


def thumbs(ids):
    from mathutils import Vector
    s, cam = studio()
    ball = g.sphere(0.5, (0, 0, 0.5), 'cat_putih', seg=64)
    cube = g.box((0.9, 0.9, 0.9), (0, 0, 0.05), 'cat_putih', bevel=0.03, seg=4, grain=2)
    # bola: UV lintang/bujur; kubus: UV kotak. Diskalakan agar satu ubin terbaca pada tiap material.
    def set_uv(ob, k, polar):
        lay = ob.data.uv_layers.active
        if 'uv0' not in ob:
            ob['uv0'] = 1
            if polar:
                for p in ob.data.polygons:
                    us = []
                    for li in p.loop_indices:
                        c = ob.data.vertices[ob.data.loops[li].vertex_index].co
                        us.append([math.atan2(c.x, -c.y) / (2 * math.pi) * 3, math.asin(max(-1, min(1, c.z / 0.5))) / math.pi * 1.5])
                    if max(u[0] for u in us) - min(u[0] for u in us) > 1.5:
                        for u in us:
                            u[0] += 3 if u[0] < 0 else 0
                    for li, u in zip(p.loop_indices, us):
                        lay.data[li].uv = u
            ob['base'] = [c for d in lay.data for c in d.uv]
        base = np.array(ob['base'], F) * k
        lay.data.foreach_set('uv', base)
    out = []
    for mid in ids:
        m = MATS[mid]
        flat = any(u in m['uses'] for u in ('floor', 'wall', 'roof', 'ground', 'ceiling')) and m['category'] not in ('kaca', 'logam')
        ob, other = (cube, ball) if flat else (ball, cube)
        ob.hide_render, other.hide_render = False, True
        set_uv(ob, m['tile'] * (1.1 if flat else 0.7 if m['category'] == 'kain' else 1.0), not flat)
        ob.data.materials[0] = g.mat(mid)
        g.attach_textures()
        d = Vector((0.55, -1, 0.62) if flat else (0.2, -1, 0.35)).normalized()
        c = Vector((0, 0, 0.5))
        cam.location = c + d * (3.95 if flat else 2.75)
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        p = os.path.join(ROOT, 'assets', 'thumbnails', 'materials', f'{mid}.png')
        os.makedirs(os.path.dirname(p), exist_ok=True)
        s.render.filepath = p
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(p)
        px = np.empty(128 * 128 * 4, F)
        im.pixels.foreach_get(px)
        px = px.reshape(128, 128, 4)
        out.append(px[..., :3] * px[..., 3:] + 0.8 * (1 - px[..., 3:]))
        bpy.data.images.remove(im)
        for img in [i for i in bpy.data.images if i.users and i.type == 'IMAGE']:  # hemat memori
            if img.name not in ('Render Result',):
                img.buffers_free()
    return out


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

    def opt(k):
        return argv[argv.index(k) + 1] if k in argv else None
    ids = opt('--only').split(',') if opt('--only') else list(MATS)
    bad = [i for i in ids if i not in MATS]
    if bad:
        raise SystemExit(f'id material tidak dikenal: {bad}')
    sheet, cell = opt('--sheet') or 'uji', int(opt('--cell') or 256)
    if '--thumbs-only' not in argv:
        cs, order = [], []
        for mid in ids:
            if mid not in GEN:
                print('polos', mid)
                continue
            r, nrm = generate(mid)
            if nrm is not None or r.get('color') is not None:
                cs.append(lit_cell(mid, r, nrm, cell))
                order.append(mid)
        write_sheet(cs, f'materials_{sheet}_2x2', int(opt('--cols') or 4))
        print('URUTAN', order)
    if '--no-thumbs' not in argv:
        write_sheet(thumbs(ids), f'materials_{sheet}', 10)
        print('URUTAN THUMB', ids)


main()
