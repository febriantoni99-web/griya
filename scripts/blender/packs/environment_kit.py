"""Alat bantu pack environment: atap genteng bergelombang, dinding berlubang, jendela, pintu, teks, badan sapuan, roda."""
import math
import bpy
from mathutils import Matrix, Vector
import griya as g
from griya import arc, box, cyl, join, lathe, sphere, tube


def b(size, loc, m, bevel=0.008, seg=1, **k):
    """Balok hemat segitiga."""
    return box(size, loc, m, bevel=bevel, seg=seg, **k)


def raw(verts, faces, mats, uv, idx=None, smooth=50, name='raw'):
    """Mesh dengan arah muka dan UV ditentukan sendiri. uv(co, normal) -> (u, v) meter."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    for m in mats:
        me.materials.append(g.mat(m))
    lay = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        p.use_smooth = True
        if idx:
            p.material_index = idx[p.index]
        for li in p.loop_indices:
            lay.data[li].uv = uv(me.vertices[me.loops[li].vertex_index].co, p.normal)
    me.set_sharp_from_angle(angle=math.radians(smooth))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def beam(p, q, w, h, m, up=(0, 0, 1), bevel=0.0):
    """Balok dari p ke q; w = lebar mendatar, h = tinggi, garis p-q di tengah penampang."""
    p, q = Vector(p), Vector(q)
    d = q - p
    o = box((w, h, d.length), (0, 0, 0), m, bevel=bevel, seg=1, grain=2)
    z = d.normalized()
    y = (Vector(up) - z * z.dot(Vector(up))).normalized()
    x = y.cross(z)
    o.matrix_world = Matrix.Translation(p) @ Matrix((x, y, z)).transposed().to_4x4()
    return o


def text(s, size, loc, m, rot=(90, 0, 0), depth=0.006, bold=0.0):
    """Tulisan timbul (fon bawaan Blender), berpusat di loc, menghadap -Y."""
    cu = bpy.data.curves.new('teks', 'FONT')
    cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y = s, size, depth, 'CENTER', 'CENTER'
    cu.resolution_u, cu.offset = 2, bold
    t = bpy.data.objects.new('teks', cu)
    bpy.context.scene.collection.objects.link(t)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(t, do_unlink=True)
    me.materials.clear()
    me.materials.append(g.mat(m))
    for p in me.polygons:
        p.material_index = 0
    g.uv_box(me)
    o = bpy.data.objects.new('teks', me)
    o.location, o.rotation_euler = loc, [math.radians(a) for a in rot]
    bpy.context.scene.collection.objects.link(o)
    return o


def put(parts, loc=(0, 0, 0), rz=0):
    o = join(parts, 'grup')
    o.location, o.rotation_euler = loc, (0, 0, math.radians(rz))
    return o


# ------------------------------------------------------------------ atap

def slope(o, e, up, L, S, uA=0.0, uB=None, m='genteng_tanah', under='kayu_putih', wave=0.022, pitch=0.2, thick=0.05):
    """Satu bidang atap. o = sudut bibir kiri dilihat dari luar, e = arah bibir, up = arah naik. uA..uB = tepi atas."""
    o, e, up = Vector(o), Vector(e).normalized(), Vector(up).normalized()
    n = e.cross(up)
    uB = L if uB is None else uB
    us = {0.0, L, min(max(uA, 0), L), min(max(uB, 0), L)}
    k = 0
    while k * pitch < L:
        for f in (0, 0.2, 0.42, 0.62):
            if (k + f) * pitch < L:
                us.add(round((k + f) * pitch, 4))
        k += 1
    us = sorted(us)

    def vmax(u):
        a = u / uA if uA > 1e-6 else 1
        c = (L - u) / (L - uB) if L - uB > 1e-6 else 1
        return S * max(0, min(1, a, c))

    def wv(u):
        f = (u / pitch) % 1
        return wave * math.sin(math.pi * f / 0.62) if f < 0.62 else 0
    vs, fs, ix = [], [], []
    for u in us:
        t = o + e * u
        vs += [t + n * wv(u), t + up * vmax(u) + n * wv(u), t - n * thick]
    for i in range(len(us) - 1):
        a, c = i * 3, i * 3 + 3
        top = [a, c, c + 1, a + 1] if vmax(us[i]) > 1e-6 and vmax(us[i + 1]) > 1e-6 else ([a, c, c + 1] if vmax(us[i + 1]) > 1e-6 else [a, c, a + 1])
        fs += [top, [a + 2, c + 2, c, a]]
        ix += [0, 0]
    base = len(vs)
    low = [(0, 0), (L, 0), (uB, S), (uA, S)] if uB - uA > 1e-4 else [(0, 0), (L, 0), (uA, S)]
    vs += [o + e * u + up * v - n * thick for u, v in low]
    fs.append(list(range(base, base + len(low)))[::-1])
    ix.append(1)
    return raw(vs, fs, [m, under], lambda c, _n: ((c - o).dot(e), (c - o).dot(up)), ix, 75, 'atap')


def nok(p, q, m='genteng_tanah', r=0.085, step=0.5):
    """Bubungan: genteng setengah bulat bertumpuk dari p (bawah) ke q (atas)."""
    p, q = Vector(p), Vector(q)
    k = max(2, round((q - p).length / step))
    pts, rad = [], []
    for i in range(k):
        for f, s in ((0.0, 1.14), (0.97, 0.90)):
            pts.append(p.lerp(q, (i + f) / k))
            rad.append(r * s)
    return tube(pts, r, m, seg=6, radii=rad)


def hip(x0, x1, y0, y1, z, deg, m='genteng_tanah', soffit='kayu_putih', fascia='kayu_putih'):
    """Atap limas, bubungan sepanjang X (lebar >= dalam) atau Y."""
    W, D, c, s = x1 - x0, y1 - y0, math.cos(math.radians(deg)), math.sin(math.radians(deg))
    run = min(W, D) / 2
    S, H = run / c, run * s / c
    out = [slope((x0, y0, z), (1, 0, 0), (0, c, s), W, S, run, W - run, m), slope((x1, y1, z), (-1, 0, 0), (0, -c, s), W, S, run, W - run, m),
           slope((x1, y0, z), (0, 1, 0), (-c, 0, s), D, S, run, D - run, m), slope((x0, y1, z), (0, -1, 0), (c, 0, s), D, S, run, D - run, m)]
    if W >= D:
        a, d = (x0 + run, (y0 + y1) / 2, z + H), (x1 - run, (y0 + y1) / 2, z + H)
        pair = ((x0, y0, a), (x0, y1, a), (x1, y0, d), (x1, y1, d))
    else:
        a, d = ((x0 + x1) / 2, y0 + run, z + H), ((x0 + x1) / 2, y1 - run, z + H)
        pair = ((x0, y0, a), (x1, y0, a), (x0, y1, d), (x1, y1, d))
    lift = Vector((0, 0, 0.01))
    out += [nok(Vector((x, y, z)) + lift, Vector(t) + lift, m) for x, y, t in pair]
    if (Vector(a) - Vector(d)).length > 0.05:
        out.append(nok(Vector(a) + lift, Vector(d) + lift, m, 0.1))
    out += [sphere(0.11, Vector(t) + lift, m, seg=8) for t in {a, d}]
    out.append(b((W - 0.08, D - 0.08, 0.03), ((x0 + x1) / 2, (y0 + y1) / 2, z - 0.16), soffit, 0))
    out += rim(x0, x1, y0, y1, z, fascia)
    return out, z + H


def rim(x0, x1, y0, y1, z, m='kayu_putih'):
    """Lisplang keliling."""
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    return [b((x1 - x0, 0.03, 0.18), (cx, y, z - 0.2), m, 0.004) for y in (y0 + 0.03, y1 - 0.03)] + \
           [b((0.03, y1 - y0 - 0.06, 0.18), (x, cy, z - 0.2), m, 0.004) for x in (x0 + 0.03, x1 - 0.03)]


def gable(x0, x1, y0, y1, z, deg, m='genteng_tanah', fascia='kayu_putih'):
    """Atap pelana, bubungan sepanjang Y, muka segitiga menghadap depan."""
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    run, D, cx = (x1 - x0) / 2, y1 - y0, (x0 + x1) / 2
    S, H = run / c, run * s / c
    out = [slope((x1, y0, z), (0, 1, 0), (-c, 0, s), D, S, m=m), slope((x0, y1, z), (0, -1, 0), (c, 0, s), D, S, m=m)]
    out.append(nok((cx, y0 - 0.02, z + H + 0.02), (cx, y1 + 0.02, z + H + 0.02), m, 0.1))
    for y in (y0 + 0.02, y1 - 0.02):
        for sx in (-1, 1):
            out.append(beam((cx + sx * run, y, z - 0.05), (cx, y, z + H - 0.05), 0.04, 0.2, fascia))
    for x in (x0 + 0.02, x1 - 0.02):
        out.append(b((0.03, D, 0.16), (x, (y0 + y1) / 2, z - 0.17), fascia, 0.004))
    return out, z + H


def gutter(p, q, drop=None, m='baja_putih', r=0.055):
    """Talang setengah lingkaran + pipa turun. drop = (x, y, z_bawah)."""
    p, q = Vector(p), Vector(q)
    d = (q - p).normalized()
    side = d.cross(Vector((0, 0, 1)))
    ring = [side * (r * math.cos(a)) + Vector((0, 0, r * math.sin(a))) for a in [math.pi + math.pi * i / 6 for i in range(7)]]
    vs = [p + k for k in ring] + [q + k for k in ring]
    fs = [[i, i + 1, i + 8, i + 7] for i in range(6)] + [[*range(7)][::-1], [*range(7, 14)]]
    out = [raw(vs, fs, [m], lambda c, _n: ((c - p).dot(side), (c - p).dot(d)), name='talang')]
    if drop:
        top = q if (q - Vector(drop)).length < (p - Vector(drop)).length else p
        top = top + (p - q if top == q else q - p).normalized() * 0.08
        out.append(tube([top + Vector((0, 0, -r)), top + Vector((0, 0, -0.16)), (drop[0], drop[1], top.z - 0.42), (drop[0], drop[1], drop[2])], 0.035, m, seg=8))
        out += [b((0.1, 0.1, 0.025), (drop[0], drop[1], zz), m, 0) for zz in (drop[2] + 0.5, (drop[2] + top.z) / 2)]
    return out


# ------------------------------------------------------------------ dinding, jendela, pintu (bingkai lokal: muka luar y = 0, badan ke +Y)

def wall(L, H, ops=(), m='cat_putih', t=0.15):
    """Dinding sepanjang x, alas z = 0, dengan lubang sungguhan. ops = [(x, sill, w, h, [bagian])]."""
    out, x = [], -L / 2
    for xc, sill, w, h, parts in sorted(ops, key=lambda o: o[0]):
        l = xc - w / 2
        if l - x > 0.005:
            out.append(b((l - x, t, H), ((x + l) / 2, t / 2, 0), m, 0, grain=2))
        if sill > 0.01:
            out.append(b((w, t, sill), (xc, t / 2, 0), m, 0, grain=2))
        if H - sill - h > 0.01:
            out.append(b((w, t, H - sill - h), (xc, t / 2, sill + h), m, 0, grain=2))
        x = xc + w / 2
        out += g.shift(parts, (xc, 0, sill))
    if L / 2 - x > 0.005:
        out.append(b((L / 2 - x, t, H), ((x + L / 2) / 2, t / 2, 0), m, 0, grain=2))
    return out


def frame(w, h, f, m, y=0.06, d=0.15, bottom=True):
    out = [b((f, d, h), (s * (w / 2 - f / 2), y, 0), m, 0) for s in (-1, 1)]
    out.append(b((w - 2 * f, d, f), (0, y, h - f), m, 0))
    if bottom:
        out.append(b((w - 2 * f, d, f), (0, y, 0), m, 0))
    return out


def behind(w, h, curtain):
    """Latar gelap dan gorden di balik kaca, supaya rumah tidak tampak kosong."""
    out = [b((w, 0.01, h), (0, 0.2, 0), 'plastik_hitam', 0)]
    if curtain:
        k = w * 0.27
        for s in (-1, 1):
            vs, fs, n = [], [], 9
            for i in range(n):
                x = s * (w / 2 - k * i / (n - 1))
                y = 0.165 + 0.014 * (i % 2)
                vs += [(x, y, 0.02), (x, y, h - 0.02)]
            for i in range(n - 1):
                q = [i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1]
                fs.append(q if s < 0 else q[::-1])
            out.append(raw(vs, fs, [curtain], lambda c, _n: (c.x * 1.3, c.z), smooth=80))
    return out


def window(w, h, m='kayu_jati', n=2, bars=0, curtain='kain_krem', sill='beton_halus', top=0.0, f=0.055):
    out = frame(w, h, f, m) + behind(w, h, curtain)
    out.append(b((w - 2 * f, 0.006, h - 2 * f), (0, 0.075, f), 'kaca_bening', 0))
    for i in range(1, n):
        out.append(b((0.045, 0.07, h - 2 * f), (-w / 2 + w * i / n, 0.07, f), m, 0))
    if top:
        out.append(b((w - 2 * f, 0.07, 0.045), (0, 0.07, h - top), m, 0.004))
    for i in range(bars):
        out.append(b((0.012, 0.012, h - 0.06), (-w / 2 + w * (i + 1) / (bars + 1), 0.015, 0.03), 'baja_hitam', 0))
    if bars:
        out += [b((w - 0.06, 0.016, 0.012), (0, 0.012, h * k), 'baja_hitam', 0) for k in (0.33, 0.67)]
    if sill:
        out.append(b((w + 0.16, 0.16, 0.05), (0, -0.03, -0.05), sill, 0.008))
    return out


def shutter(w, h, m, slats=9):
    """Daun krepyak, engsel di x = 0, membuka ke sisi +x."""
    out = [b((0.055, 0.032, h), (x, 0, 0), m, 0.004) for x in (0.0275, w - 0.0275)]
    out += [b((w - 0.11, 0.032, 0.07), (w / 2, 0, z), m, 0.004) for z in (0, h / 2 - 0.035, h - 0.07)]
    for i in range(slats):
        z = 0.09 + (h - 0.18) * (i + 0.5) / slats
        if abs(z - h / 2) > 0.05:
            out.append(b((w - 0.1, 0.034, 0.008), (w / 2, 0, z - 0.004), m, 0, rot=(38, 0, 0)))
    return out


def door(w, h, m='kayu_jati', fr=None, glass=False, leaves=1, handle='kuningan'):
    f = 0.06
    out = frame(w, h, f, fr or m, bottom=False) + [b((w, 0.01, h), (0, 0.2, 0), 'plastik_hitam', 0)]
    lw = (w - 2 * f) / leaves
    for i in range(leaves):
        x = -w / 2 + f + lw * (i + 0.5)
        if glass:
            out += [b((0.07, 0.04, h - f), (x + s * (lw / 2 - 0.037), 0.08, 0), m, 0.004) for s in (-1, 1)]
            out += [b((lw - 0.14, 0.04, 0.1), (x, 0.08, z), m, 0.004) for z in (0, h - f - 0.1)]
            out.append(b((lw - 0.14, 0.008, h - f - 0.2), (x, 0.08, 0.1), 'kaca_bening', 0))
        else:
            out.append(b((lw - 0.006, 0.035, h - f - 0.005), (x, 0.09, 0), m, 0.003, grain=2))
            for z, k in ((0.12, 0.72), (0.98, h - f - 1.12)):
                out.append(b((lw - 0.22, 0.02, k), (x, 0.07, z), m, 0.012, grain=2))
        side = -1 if leaves == 2 and i == 1 else 1
        hx = x + side * (lw / 2 - 0.05)
        out += [cyl(0.02, 0.012, (hx, 0.058, 1.0), handle, seg=10, bevel=0, axis='y'), b((0.11, 0.015, 0.018), (hx - side * 0.045, 0.035, 0.99), handle, 0.004)]
    return out


# ------------------------------------------------------------------ kendaraan

def sweep(st, m, seg=14, power=2.6, smooth=55, caps=True):
    """Badan dari penampang superelips sepanjang bidang YZ. st = [(y, z, setengah_lebar, setengah_tinggi[, x])]."""
    P = [Vector((s[4] if len(s) > 4 else 0, s[0], s[1])) for s in st]
    vs, fs = [], []
    for i, s in enumerate(st):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)])
        t.x = 0
        t.normalize()
        nrm = Vector((0, -t.z, t.y))
        for j in range(seg):
            a = 2 * math.pi * j / seg
            c, d = math.cos(a), math.sin(a)
            x = math.copysign(abs(c) ** (2 / power), c) * s[2]
            h = math.copysign(abs(d) ** (2 / power), d) * s[3]
            vs.append(P[i] + Vector((x, 0, 0)) + nrm * h)
    for i in range(len(st) - 1):
        for j in range(seg):
            k = (j + 1) % seg
            fs.append([i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j])
    if caps:
        fs += [list(range(seg))[::-1], [(len(st) - 1) * seg + j for j in range(seg)]]
    return g.mesh(vs, fs, material=m, smooth=smooth)


def fender(r, w, a0, a1, c, m, n=10, t=0.006, crown=0.012):
    """Spatbor melengkung di atas roda; c = (x, y, z) sumbu roda. Sudut derajat, 0 = +Y, 90 = atas."""
    prof = [(-w / 2, -0.018), (-w / 2, 0), (-w / 4, crown), (w / 4, crown), (w / 2, 0), (w / 2, -0.018), (w / 4, crown - t), (-w / 4, crown - t)]
    vs, fs, k = [], [], len(prof)
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        for x, d in prof:
            vs.append((c[0] + x, c[1] + (r + d) * math.cos(a), c[2] + (r + d) * math.sin(a)))
    for i in range(n):
        for j in range(k):
            q = (j + 1) % k
            fs.append([i * k + j, i * k + q, (i + 1) * k + q, (i + 1) * k + j])
    fs += [list(range(k)), [n * k + j for j in range(k)][::-1]]
    return g.mesh(vs, fs, material=m, smooth=50)


def wheel(r, w, c, rim_r, spokes=5, rim_m='aluminium', kind='mobil', seg=36, side=1):
    """Roda bulat, sumbu X. side = arah sisi luar."""
    h = w / 2
    tyre = [(rim_r, -h * 0.82), (rim_r + (r - rim_r) * 0.35, -h), (r - 0.018 * (r / 0.3), -h * 0.86), (r, -h * 0.55), (r, h * 0.55),
            (r - 0.018 * (r / 0.3), h * 0.86), (rim_r + (r - rim_r) * 0.35, h), (rim_r, h * 0.82), (rim_r, -h * 0.82)]
    parts = [lathe(tyre, material='karet_hitam', seg=seg, smooth=50)]
    if kind == 'mobil':
        parts.append(lathe([(rim_r - 0.03, -h * 0.7), (rim_r + 0.002, -h * 0.8), (rim_r + 0.004, h * 0.84), (rim_r - 0.016, h * 0.86), (rim_r - 0.028, h * 0.5), (0.0, h * 0.18)], material=rim_m, seg=seg))
        for i in range(spokes):
            a = 360 * i / spokes
            parts.append(box((rim_r * 0.24, rim_r * 0.86, 0.03), (-math.sin(math.radians(a)) * rim_r * 0.5, math.cos(math.radians(a)) * rim_r * 0.5, h * 0.52), rim_m, 0.008, 1, rot=(0, 0, a), taper=0.7))
        parts.append(cyl(rim_r * 0.24, 0.045, (0, 0, h * 0.5), rim_m, seg=14, bevel=0.006))
        for i in range(5):
            a = math.radians(72 * i + 36)
            parts.append(cyl(0.008, 0.012, (0.036 * math.cos(a) * rim_r / 0.19, 0.036 * math.sin(a) * rim_r / 0.19, h * 0.5 + 0.044), 'plastik_hitam', seg=6, bevel=0))
    else:
        parts.append(lathe([(rim_r - 0.014, -h * 0.75), (rim_r + 0.002, -h * 0.85), (rim_r + 0.002, h * 0.85), (rim_r - 0.014, h * 0.75), (rim_r - 0.014, -h * 0.75)], material=rim_m, seg=seg))
        parts.append(cyl(0.03 if kind == 'motor' else 0.022, w * 1.25, (0, 0, -w * 0.625), rim_m, seg=12, bevel=0.003))
        for i in range(spokes):
            a = 2 * math.pi * i / spokes
            if kind == 'motor':  # velg palang
                parts.append(box((0.03, rim_r - 0.03, 0.022), (-math.sin(a) * rim_r * 0.52, math.cos(a) * rim_r * 0.52, -0.011), rim_m, 0.004, 1, rot=(0, 0, math.degrees(a)), taper=0.8))
            else:  # jari-jari sepeda
                z = 0.012 * (1 if i % 2 else -1)
                a2 = a + (0.25 if i % 4 < 2 else -0.25)
                parts.append(tube([(0.018 * math.cos(a2 + 0.6), 0.018 * math.sin(a2 + 0.6), z), (rim_r * 0.99 * math.cos(a), rim_r * 0.99 * math.sin(a), 0)], 0.0022, 'stainless', seg=4))
    o = join(parts, 'roda')
    o.location, o.rotation_euler = c, (0, math.radians(90 * side), 0)
    return o
