"""Helper pack bedroom & bathroom: kain, ukiran, laci, daun lemari, pakaian. Tidak mendaftarkan aset."""
import griya as g
from griya import *


# ---------------------------------------------------------------- umum

def raw(verts, faces, material, smooth=60, loc=ZERO, rot=ZERO, grain=None, name='raw'):
    """Mesh dengan arah muka persis seperti ditulis (tanpa recalc), untuk permukaan terbuka."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    for p in me.polygons:
        p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(smooth))
    me.update()
    uv_box(me, grain)
    me.materials.append(mat(material))
    ob = bpy.data.objects.new(name, me)
    ob.location, ob.rotation_euler = loc, [math.radians(a) for a in rot]
    bpy.context.scene.collection.objects.link(ob)
    return ob


def warp(ob, fn):
    """Ubah bentuk vertex lokal: fn(x, y, z) -> (x, y, z)."""
    for v in ob.data.vertices:
        v.co = fn(*v.co)
    ob.data.update()
    return ob


def uv_shift(ob, seed):
    """Geser UV acak supaya serat bilah yang berulang tidak kembar."""
    r = random.Random(seed)
    u, v = r.random(), r.random()
    for d in ob.data.uv_layers.active.data:
        d.uv = (d.uv[0] + u, d.uv[1] + v)
    return ob


def smooth_path(points, n=6):
    """Catmull-Rom lewat semua titik; untuk selang dan kabel."""
    p = [Vector(q) for q in points]
    p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-2]]


def interact_wall(id, actions, y, mount, facing=180, x=0.0):
    """Titik berdiri di lantai untuk benda dinding yang originnya `mount` meter di atas lantai."""
    interact(id, actions, (x, y, -mount), facing, 'stand')
    g.ctx().interactions[-1]['approach'][1] = round(-mount, 4)


def _nz(x, y, z=0.0):
    return noise.noise(Vector((x, y, z)))


# ---------------------------------------------------------------- kain

def drape(hx, y0, y1, z, drop, material, r=0.045, amp=0.022, wave=0.27, foot=True, step=0.055, nd=4,
          hem=0.012, wrinkle=0.004, flare=0.012, seed=0.0, yref=None, name='kain'):
    """Kain yang terhampar di atas kasur lalu jatuh berlipat di kiri/kanan (dan kaki, y0, bila foot).
    hx = setengah lebar luar sisi gantung; permukaan atas di z; drop = panjang jatuh dari z."""
    xi, yi = hx - r, y0 + (r if foot else 0)
    arcl = r * math.pi / 2
    # stasiun gantung: (jarak sepanjang kain, tarikan ke dalam, naik) ; dua terakhir = kelim
    ds = [(arcl * i / 3, 0, 0) for i in (1, 2, 3)] + [(arcl + (drop - r) * i / nd, 0, 0) for i in range(1, nd + 1)]
    ds += [(ds[-1][0], hem, 0), (ds[-1][0], hem, 0.03)]
    nx, ny = max(4, round(2 * xi / step)), max(3, round((y1 - yi) / step))
    us = [(-xi, -1, d) for d in reversed(ds)] + [(-xi + 2 * xi * i / nx, 0, None) for i in range(nx + 1)] + [(xi, 1, d) for d in ds]
    vs = [(y1, 'hem')] + [(y1 + (yi - y1) * i / ny, None) for i in range(ny + 1)] + ([(yi, d) for d in ds] if foot else [(yi, 'hem')])
    yref = yi if yref is None else yref  # samakan fase lipatan dengan kain di bawahnya
    ls, ck = -yref, 0.3
    total = drop - r + arcl

    def point(u, v):
        (xb, sx, du), (yb, dv) = u, v
        low = hem if dv == 'hem' else 0
        dv = None if dv == 'hem' else dv
        if not du and not dv:
            edge = min(1, (xi - abs(xb)) / 0.25)
            return (xb, yb, z - low + wrinkle * (1.6 * _nz(xb * 3.1, yb * 4.3, seed) + _nz(xb * 9, yb * 5, seed + 4) * (1.2 - 0.6 * edge)))
        a, b = du[0] if du else 0, dv[0] if dv else 0
        d, inset, up = du if a >= b else dv
        th = math.pi / 4 * (b / a) if a >= b else math.pi / 2 - math.pi / 4 * (a / b)
        if sx == 0:
            th = math.pi / 2
        if sx > 0:
            s = -yb + th * ck
        elif sx == 0:
            s = ls + math.pi / 2 * ck + (xi - xb)
        else:
            s = ls + math.pi * ck + 2 * xi - th * ck + (yb - yref)
        if d <= arcl:
            o, zz = r * math.sin(d / r), z - r * (1 - math.cos(d / r))
        else:
            o, zz = r, z - r - (d - arcl)
        k = d / total
        k = k * k * (3 - 2 * k)
        corner = math.sin(2 * th) if a and b else 0
        f = 0.5 + 0.5 * math.sin(2 * math.pi * s / wave + 2.4 * _nz(s * 1.7, seed))
        o += k * (amp * (1 + 0.7 * corner) * f + flare) - inset
        zz += up - low + 0.01 * k * _nz(s * 2.3, seed + 9)
        return (xb + (sx or 0) * math.cos(th) * o, yb - math.sin(th) * o, zz)
    verts = [point(u, v) for v in vs for u in us]
    n = len(us)
    faces = [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(len(vs) - 1) for i in range(n - 1)]
    return raw(verts, faces, material, 75, name=name)


def pillow(w, d, h, loc=ZERO, material='kain_putih', rot=ZERO, n=10, seed=0.0, dent=0.0, name='bantal'):
    """Bantal tidur: jahitan tepi, sudut runcing, tengah menggembung. loc = tengah alas."""
    verts, faces, idx = [], [], {}
    for side in (1, -1):
        for j in range(n + 1):
            for i in range(n + 1):
                rim = i in (0, n) or j in (0, n)
                if side < 0 and rim:
                    idx[side, i, j] = idx[1, i, j]
                    continue
                u, v = math.sin(math.pi / 2 * (2 * i / n - 1)), math.sin(math.pi / 2 * (2 * j / n - 1))
                x = w / 2 * u * (1 - 0.07 * (1 - v * v) * u * u)
                y = d / 2 * v * (1 - 0.09 * (1 - u * u) * v * v)
                t = max(0, (1 - u ** 4) * (1 - v ** 4)) ** 0.6
                f = 1 + 0.16 * _nz(x * 7, y * 7, seed) - (dent * math.exp(-(u * u * 5 + v * v * 4)) if side > 0 else 0)
                z = h * (0.36 + (0.64 * t * f if side > 0 else -0.36 * t ** 0.7))
                idx[side, i, j] = len(verts)
                verts.append((x, y, z))
        for j in range(n):
            for i in range(n):
                q = (idx[side, i, j], idx[side, i + 1, j], idx[side, i + 1, j + 1], idx[side, i, j + 1])
                faces.append(q if side > 0 else q[::-1])
    return raw(verts, faces, material, 80, loc, rot, name=name)


def pad(w, d, h, r=0.08, edge=0.02, dome=0.012, loc=ZERO, material='kain_abu', rot=ZERO, seg=5, shape=None, piping=None, name='jok'):
    """Jok pipih bersudut bulat sejati (radius r dalam meter), tepi atas/bawah membulat, tengah menggembung `dome`.
    shape = fungsi warp lokal (x, y, z). Untuk sandaran: rot=(90+miring, 0, 0) sehingga sisi empuk menghadap -Y."""
    rr = lambda i: rounded_rect(w - 2 * i, d - 2 * i, max(0.004, r - i), seg)
    hh, e = h - dome, min(edge, (h - dome) / 2)
    secs = [([(x * 0.5, y * 0.5) for x, y in rr(e)], 0), (rr(e), 0), (rr(e * 0.3), e * 0.3), (rr(0), e), (rr(0), hh - e), (rr(e * 0.3), hh - e * 0.3), (rr(e), hh)]
    for k, q in ((0.8, 0.45), (0.5, 0.85), (0.2, 1.0)):
        secs.append(([(x * k, y * k) for x, y in rr(e)], hh + dome * q))
    ob = loft(secs, ZERO, material, smooth=75, name=name)
    obs = [ob]
    if piping:
        obs.append(tube([(x, y, hh - e * 0.5) for x, y in rr(-0.001)], 0.004, piping, seg=6, closed=True))
        ob = join(obs, name)
    if shape:
        warp(ob, shape)
    ob.location, ob.rotation_euler = loc, [math.radians(a) for a in rot]
    return ob


def bolster(length, r, loc=ZERO, material='kain_putih', rz=0, seed=0.0, band=None, name='guling'):
    """Guling: silinder empuk dengan ujung berkerut. loc = tengah alas; membujur sepanjang Y sebelum diputar rz."""
    e = length / 2
    half = [(0.0, e - 0.012), (0.012, e - 0.004), (0.03, e - 0.012), (r * 0.62, e), (r * 0.9, e - 0.022), (r * 0.99, e - 0.06), (r, e * 0.6), (r * 0.985, e * 0.2)]
    prof = [(a, -b) for a, b in half] + [(a, b) for a, b in reversed(half)]
    ob = lathe(prof, ZERO, material, seg=18, smooth=80, name=name)

    def f(x, y, z):
        a, q = math.atan2(y, x), math.hypot(x, y)
        if q < 1e-5:
            return x, y, z
        fold = 0.006 * math.cos(11 * a) if abs(z) > e - 0.03 else 0
        k = 1 + 0.05 * _nz(x * 9, y * 9 + seed, z * 7) * (q / r)
        return x * k, y * k, z - math.copysign(fold, z)
    warp(ob, f)
    obs = [ob]
    for s in (-1, 1):
        obs.append(sphere(0.014, (0, 0, s * (e - 0.006)), band or material, (1, 1, 0.5), seg=8))
        if band:
            obs.append(lathe([(r * 0.995, -0.012), (r * 1.03, -0.008), (r * 1.03, 0.008), (r * 0.995, 0.012)], (0, 0, s * (e - 0.09)), band, seg=18))
    ob = join(obs, name)
    ob.rotation_euler, ob.location = (math.radians(90), 0, math.radians(rz)), (loc[0], loc[1], loc[2] + r)
    return ob


def folded(w, d, n, loc, mats, t=0.034, seed=0):
    """Tumpukan kain terlipat (baju, handuk) di rak."""
    rnd, obs, z = random.Random(seed), [], loc[2]
    for i in range(n):
        h = t * rnd.uniform(0.85, 1.15)
        k = rnd.uniform(0.94, 1)
        o = box((w * k, d * k, h * 1.04), (loc[0] + rnd.uniform(-1, 1) * 0.006, loc[1] + rnd.uniform(-1, 1) * 0.006, z), mats[i % len(mats)],
                bevel=h * 0.42, seg=2, rot=(0, 0, rnd.uniform(-2, 2)))
        # garis lipatan di sisi depan
        obs += [o, box((w * k * 0.97, 0.004, 0.003), (o.location.x, loc[1] - d * k / 2 + 0.001, z + h * 0.5), mats[i % len(mats)], bevel=0)]
        z += h
    return obs


def shirt(x, y, ztop, material, length=0.7, width=0.42, sleeve=0.24, t=0.035, lean=0.0):
    """Baju pada gantungan, bidang YZ (tegak lurus bukaan lemari). ztop = tinggi batang gantungan."""
    w, zs = width / 2, ztop - 0.075
    half = [(0.05, zs), (w * 0.86, zs - 0.045), (w * 1.08, zs - sleeve), (w * 0.78, zs - sleeve - 0.015), (w * 0.72, zs - 0.15), (w * 0.8, zs - length)]
    pts = [(y + a, b) for a, b in half] + [(y - a, b) for a, b in reversed(half)]
    ob = prism(pts, t, (x, 0, 0), material, plane='yz', bevel=0.012, smooth=70, rot=(0, 0, lean))
    if lean:  # putar pada sumbu tegak lewat gantungan
        a = math.radians(lean)
        ob.location = (x + y * math.sin(a), y - y * math.cos(a), 0)
    hook = tube([(x, y, zs - 0.004), (x, y, ztop - 0.02)] + arc((x, y, ztop), 0.018, 0, 170, 5, 'yz'), 0.0018, 'krom', seg=5)
    bar = tube([(x, y - w * 0.8, zs - 0.03), (x, y, zs + 0.012), (x, y + w * 0.8, zs - 0.03)], 0.006, 'kayu_pinus', seg=6)
    return [ob, hook, bar]


# ---------------------------------------------------------------- ukiran & kayu

def kawung(w, h, nx, nz, loc=ZERO, material='kayu_jati', t=0.007, rot=ZERO, m=8, name='kawung'):
    """Relief motif kawung pada bidang XZ menghadap -Y; loc = tengah alas bidang."""
    a, b = w / nx, h / nz
    verts, faces = [], []

    def petal(cx, cz, ang, lng, wid):
        i0 = len(verts)
        ca, sa = math.cos(ang), math.sin(ang)
        for k, y in ((1.0, 0.0), (0.62, -t)):
            for j in range(m):
                q = 2 * math.pi * j / m
                p, s = math.cos(q) * lng / 2 * k, math.sin(q) * wid / 2 * k * (1 - 0.25 * abs(math.cos(q)))
                verts.append((cx + p * ca - s * sa, y, cz + p * sa + s * ca))
        verts.append((cx, -t * 0.55, cz))
        for j in range(m):
            n = (j + 1) % m
            faces.append((i0 + j, i0 + n, i0 + m + n, i0 + m + j))
            faces.append((i0 + m + j, i0 + m + n, i0 + 2 * m))
    for i in range(nx):
        for k in range(nz):
            cx, cz = -w / 2 + a * (i + 0.5), b * (k + 0.5)
            dl, an = math.hypot(a, b) / 2, math.atan2(b, a)
            for q in (an, math.pi - an, math.pi + an, -an):
                petal(cx + math.cos(q) * dl * 0.53, cz + math.sin(q) * dl * 0.53, q, dl * 0.84, min(a, b) * 0.36)
            petal(cx, cz, 0, min(a, b) * 0.13, min(a, b) * 0.13)
    return raw(verts, faces, material, 50, loc, rot, name=name)


def finial(loc, material='kayu_jati', s=1.0):
    return lathe([(0.024 * s, 0), (0.026 * s, 0.008 * s), (0.013 * s, 0.018 * s), (0.026 * s, 0.036 * s), (0.028 * s, 0.05 * s), (0.017 * s, 0.07 * s), (0.006 * s, 0.082 * s), (0, 0.085 * s)],
                 loc, material, seg=14)


def framed_panel(w, h, t, loc, material='kayu_jati', stile=0.07, rails=(), panel='kayu_jati', inset=0.008, bead=True, seg=2):
    """Rangka-dan-panel (daun lemari, sisi kabinet) pada bidang XZ; loc = tengah alas, tebal t berpusat di loc.y.
    rails = daftar (z_bawah, tinggi) palang tambahan; panel = material atau daftar material dari bawah ke atas."""
    x, y, z = loc
    obs = [box((stile, t, h), (x + s * (w / 2 - stile / 2), y, z), material, bevel=0.003, seg=seg) for s in (-1, 1)]
    bars = [(0, stile * 1.15)] + sorted(rails) + [(h - stile, stile)]
    iw = w - 2 * stile
    for b0, bh in bars:
        obs.append(box((iw + 0.002, t - 0.001, bh), (x, y, z + b0), material, bevel=0.002, seg=seg))
    pm = panel if isinstance(panel, (list, tuple)) else [panel] * (len(bars) - 1)
    for i, ((a0, ah), (b0, _)) in enumerate(zip(bars, bars[1:])):
        z0, ph = z + a0 + ah, b0 - a0 - ah
        obs.append(box((iw + 0.004, max(0.004, t - 2 * inset), ph + 0.004), (x, y, z0 - 0.002), pm[i], bevel=0))
        if bead:  # lis kecil keliling panel, hanya sisi depan
            for s in (-1, 1):
                obs.append(box((0.008, 0.007, ph), (x + s * (iw / 2 - 0.004), y - t / 2 + inset - 0.003, z0), material, bevel=0.002, seg=1))
                obs.append(box((iw - 0.016, 0.007, 0.008), (x, y - t / 2 + inset - 0.003, z0 if s < 0 else z0 + ph - 0.008), material, bevel=0.002, seg=1))
    return obs


def pull(loc, length=0.11, axis='x', material='kuningan', r=0.0045, out=0.028):
    """Gagang batang; loc = titik tengah pada muka panel (badan ke -Y)."""
    x, y, z = loc
    a, k = length / 2, 0.012
    path = [(-a, 0), (-a, -out + k), (-a + k * 0.3, -out + k * 0.3), (-a + k, -out), (a - k, -out), (a - k * 0.3, -out + k * 0.3), (a, -out + k), (a, 0)]
    pts = [(x + p, y + q, z) if axis == 'x' else (x, y + q, z + p) for p, q in path]
    obs = [tube(pts, r, material, seg=8)]
    for s in (-a, a):
        obs.append(cyl(r * 1.9, 0.004, (x + s, y - 0.002, z) if axis == 'x' else (x, y - 0.002, z + s), material, seg=12, bevel=0.001, axis='y'))
    return obs


def knob(loc, material='kuningan', s=1.0):
    return lathe([(0.011 * s, 0), (0.011 * s, 0.003 * s), (0.005 * s, 0.006 * s), (0.006 * s, 0.014 * s), (0.014 * s, 0.021 * s), (0.013 * s, 0.027 * s), (0, 0.030 * s)],
                 loc, material, seg=14, rot=(90, 0, 0))


def drawer(name, w, h, d, loc, material='kayu_jati', inner='kayu_pinus', travel=0.26, handle='pull', extra=(), front_t=0.018, overlay=0.0, metal='kuningan'):
    """Laci lengkap. loc = (x, y muka depan panel, z alas panel). w x h = ukuran panel muka; d = kedalaman total."""
    x, y, z = loc
    bw, bh, t = w - 2 * overlay - 0.02, h - 2 * overlay - 0.03, 0.01
    z0, yb = z + overlay + 0.008, y + front_t
    p = [box((w, front_t, h), (x, y + front_t / 2, z), material, bevel=0.003, grain=0)]
    p += [box((t, d - front_t, bh), (x + s * (bw / 2 - t / 2), yb + (d - front_t) / 2, z0), inner, bevel=0.001, seg=1) for s in (-1, 1)]
    p.append(box((bw - 2 * t, t, bh), (x, y + d - t / 2, z0), inner, bevel=0.001, seg=1))
    p.append(box((bw - 2 * t, d - front_t - t, 0.006), (x, yb + (d - front_t - t) / 2, z0 + 0.006), inner, bevel=0))
    if handle == 'pull':
        p += pull((x, y, z + h * 0.55), min(0.13, w * 0.35), 'x', metal)
    elif handle == 'knob':
        p.append(knob((x, y, z + h / 2), metal))
    p += list(extra)
    return moving(name, p, (x, y, z), 'slide', (0, -1, 0), (0, travel))


def book(w, d, t, loc, cover, rot=ZERO, upright=False):
    """Buku: sampul + isi kertas. Rebah: loc tengah alas. upright: berdiri, punggung ke -Y, tebal sepanjang X."""
    c = 0.0025
    if upright:
        parts = [box((c, d, w), (s * (t / 2 - c / 2), 0, 0), cover, bevel=0) for s in (-1, 1)]
        parts += [box((t, c, w), (0, -d / 2, 0), cover, bevel=0.001, seg=1), box((t - 2 * c, d - 0.008, w - 0.008), (0, -0.002, 0.004), 'kertas', bevel=0)]
    else:
        parts = [box((w, d, c), (0, 0, z), cover, bevel=0) for z in (0, t - c)]
        parts += [box((c, d, t), (-w / 2, 0, 0), cover, bevel=0.001, seg=1), box((w - 0.008, d - 0.008, t - 2 * c), (-0.002, 0, c), 'kertas', bevel=0)]
    ob = join(parts, 'buku')
    ob.location, ob.rotation_euler = loc, [math.radians(a) for a in rot]
    return ob


def book_row(x0, y, z, specs, d=0.15):
    """Deret buku berdiri dari x0 ke kanan. specs = [(tinggi, tebal, material), ...]."""
    obs = []
    for h, t, m in specs:
        obs.append(book(h, d, t, (x0 + t / 2, y, z), m, upright=True))
        x0 += t + 0.001
    return obs


def tapered_leg(loc, h, r=0.02, r2=0.012, splay=(0, 0), material='kayu_jati', tip='kuningan'):
    """Kaki bulat meruncing ke bawah; splay = geseran xy ujung bawah."""
    x, y, z = loc
    bx, by = x + splay[0], y + splay[1]
    k = 0.16
    mid = [bx + (x - bx) * k, by + (y - by) * k, z + h * k]
    obs = [tube([mid, (x, y, z + h)], r, material, seg=14, radii=[r2 + (r - r2) * k, r])]
    obs.append(tube([(bx, by, z), mid], r2, tip or material, seg=14, radii=[r2, r2 + (r - r2) * k + 0.0008]))
    return obs
