"""Helper pack living (tidak mendaftarkan aset): jok berpiping, bantal, anyaman, lilitan rotan, kaki, buku, dudukan.
Pakai: from living_alat import *   (sudah termasuk seluruh isi griya)
"""
from griya import *
from griya import _finish

S = (-1, 1)


# ------------------------------------------------------------ umum

def halus(ctrl, n=6, closed=False):
    """Catmull-Rom melalui titik kendali; n ruas per pasangan."""
    p = [Vector(c) for c in ctrl]
    m, out = len(p), []
    get = (lambda i: p[i % m]) if closed else (lambda i: p[max(0, min(m - 1, i))])
    for i in range(m if closed else m - 1):
        a, b, c, d = get(i - 1), get(i), get(i + 1), get(i + 2)
        for k in range(n):
            t = k / n
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        out.append(p[-1])
    return out


def kelompok(obs, loc=ZERO, rot=ZERO, name='grup'):
    """Gabung bagian yang dibuat di sekitar origin lalu tempatkan sebagai satu objek."""
    o = join(obs, name)
    o.location, o.rotation_euler = loc, [math.radians(a) for a in rot]
    return o


def super_elips(a, b, th, p=0.6, cy=0.0, z=0.0):
    """Titik superelips; p < 1 makin persegi. th derajat, 90 = belakang (+Y)."""
    c, s = math.cos(math.radians(th)), math.sin(math.radians(th))
    return Vector((a * math.copysign(abs(c) ** p, c), cy + b * math.copysign(abs(s) ** p, s), z))


def putar_tutup(loop, loc=ZERO, material='kain_krem', seg=32, smooth=40, name='ring'):
    """Benda putar berpenampang tertutup (kap lampu, cincin): loop = [(r, z), ...] tanpa mengulang titik awal."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)] for r, z in loop]
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((a[i], a[j], b[j], b[i]))
    return _finish(bm, name, loc, ZERO, material, smooth=smooth, grain=2)


def slat(size, loc, material='kayu_jati', bevel=0.003, **kw):
    """Bilah/papan hemat segitiga (bevel satu ruas, 44 tris)."""
    return box(size, loc, material, bevel=bevel, seg=1, **kw)


# ------------------------------------------------------------ kain & jok

def _garis_luar(w, d, r, inset, bulge, cs, ns):
    """Keliling persegi bersudut bulat dengan sisi yang sedikit menggembung."""
    w, d = w - 2 * (inset + bulge), d - 2 * (inset + bulge)
    base = rounded_rect(w, d, max(0.004, r - inset), cs)
    k, out = cs + 1, []
    for q in range(4):
        out += base[q * k:(q + 1) * k]
        a, b = Vector(base[q * k + cs]), Vector(base[(q * k + k) % len(base)])
        n = Vector(((0, 1), (-1, 0), (0, -1), (1, 0))[q])
        for i in range(1, ns + 1):
            t = i / (ns + 1)
            out.append(tuple(a.lerp(b, t) + n * bulge * (1 - (2 * t - 1) ** 2)))
    return out


def jok(w, d, h, loc=ZERO, material='kain_abu', rot=ZERO, r=0.045, edge=0.022, crown=0.03, crown_b=0.0, bulge=0.008,
        pipe=0.005, pipe_mat=None, wrinkle=0.004, cs=3, ns=3, caps=(0.86, 0.6, 0.3), seed=0):
    """Jok kotak berjahit: sisi tegak, muka atas menggembung (crown), piping di jahitan atas & bawah.
    Dibuat rebah (w = X, d = Y, h = Z), loc = tengah alas. Sandaran: rot=(90 - condong, 0, 0), muka ke -Y.
    Lengan/sisi: rot=(90, 0, 90), tebal ke +X."""
    z0, z1 = crown_b, h - crown
    off = Vector((seed * 3.7, seed * 1.3, 0))
    prof = [(edge, z1, 0), (edge * 0.3, z1 - edge * 0.3, 0), (0, z1 - edge, 0.4), (0, (z0 + z1) / 2, 1), (0, z0 + edge, 0.4),
            (edge * 0.3, z0 + edge * 0.3, 0), (edge, z0, 0)]
    bm = bmesh.new()

    def ring(pts, z, amp=0.0):
        vs = []
        for x, y in pts:
            n = noise.noise(Vector((x, y, z)) * 7 + off) * amp if amp else 0
            vs.append(bm.verts.new((x, y, z + n)))
        return vs
    lid = _garis_luar(w, d, r, edge, 0, cs, ns)
    lid = [(x * (w - 2 * bulge - 2 * edge) / (w - 2 * edge), y * (d - 2 * bulge - 2 * edge) / (d - 2 * edge)) for x, y in lid]

    def dome(s):
        return 1 - s ** 2.4

    def tutup(s, z, c, amp):
        """Cincin muka gembung; tinggi = hasil kali dua sumbu supaya tidak ada lipatan diagonal ke sudut."""
        vs = ring([(x * s, y * s) for x, y in lid], z, amp)
        for v in vs:
            v.co.z += c * dome(min(1, abs(v.co.x) / (w / 2 - edge - bulge))) * dome(min(1, abs(v.co.y) / (d / 2 - edge - bulge)))
        return vs
    rings = [tutup(s, z1, crown, wrinkle * dome(s) + wrinkle * 0.3) for s in reversed(caps)]
    rings += [ring(_garis_luar(w, d, r, i, bulge * b, cs, ns) if b == 1 else
                   [(x * (w - 2 * bulge * (1 - b)) / w, y * (d - 2 * bulge * (1 - b)) / d) for x, y in _garis_luar(w, d, r, i, bulge * b, cs, ns)], z) for i, z, b in prof]
    if crown_b:
        rings += [tutup(s, z0, -crown_b, wrinkle * dome(s)) for s in caps]
    n = len(lid)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    top = bm.verts.new((0, 0, h))
    for i in range(n):
        bm.faces.new((top, rings[0][i], rings[0][(i + 1) % n]))
    bot = bm.verts.new((0, 0, 0))
    for i in range(n):
        bm.faces.new((bot, rings[-1][(i + 1) % n], rings[-1][i]))
    parts = [_finish(bm, 'jok', ZERO, ZERO, material, smooth=70)]
    if pipe:
        g = [(x * (w - 2 * bulge) / w, y * (d - 2 * bulge) / d) for x, y in _garis_luar(w, d, r, edge * 0.22, 0, cs, ns)]
        for z in (z1 - edge * 0.22, z0 + edge * 0.22):
            parts.append(tube([(x, y, z) for x, y in g], pipe, pipe_mat or material, seg=5, closed=True))
    return kelompok(parts, loc, rot, 'jok')


def bantal(w, h, t, loc=ZERO, material='kain_terakota', rot=ZERO, pipe=0.004, pipe_mat=None, n=9, seed=0):
    """Bantal lempar tepi pisau: sudut meruncing, kerutan ke sudut, piping keliling. Berdiri (w X, t Y, h Z); loc = tengah alas."""
    off = Vector((seed * 5.1, 2.0, seed))

    def at(u, v, s):
        x = w / 2 * u * (1 - 0.07 * (1 - v * v) * abs(u) ** 3)
        z = h / 2 * v * (1 - 0.07 * (1 - u * u) * abs(v) ** 3)
        k = ((1 - abs(u) ** 2.2) * (1 - abs(v) ** 2.2)) ** 0.55
        y = s * t / 2 * k * (1 + 0.16 * noise.noise(Vector((u * 2.2, v * 2.2, s)) + off))
        return (x, y, z + h / 2)
    bm = bmesh.new()
    for s in S:
        g = [[bm.verts.new(at(math.sin(math.pi / 2 * (2 * i / n - 1)), math.sin(math.pi / 2 * (2 * j / n - 1)), s)) for i in range(n + 1)] for j in range(n + 1)]
        for j in range(n):
            for i in range(n):
                bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    parts = [_finish(bm, 'bantal', ZERO, ZERO, material, smooth=120)]
    if pipe:
        q = [math.sin(math.pi / 2 * (2 * i / 6 - 1)) for i in range(6)]
        e = [(u, -1) for u in q] + [(1, v) for v in q] + [(-u, 1) for u in q] + [(-1, -v) for v in q]
        parts.append(tube([at(u, v, 1) for u, v in e], pipe, pipe_mat or material, seg=5, closed=True))
    return kelompok(parts, loc, rot, 'bantal')


def dudukan(xs, y, z, y_depan, aksi=('sit', 'watch_tv', 'read', 'relax', 'chat'), nama='duduk'):
    """Satu titik duduk per kursi; approach 0,35 m di depan tepi depan benda (y_depan negatif)."""
    for i, x in enumerate(xs):
        interact(f'{nama}_{i + 1}', list(aksi), (x, y, z), 0, 'sit', approach=(x, y_depan - 0.35))


# ------------------------------------------------------------ kaki & rangka

def kaki(x, y, h, r1=0.012, r2=0.02, sx=0.0, sy=0.0, z=0.0, material='kayu_oak', seg=14, sepatu=None):
    """Kaki bulat meruncing yang condong keluar, telapaknya tetap rata. (x, y) = posisi di atas; sx/sy = geser telapak."""
    o = cyl(r1, h, ZERO, material, seg=seg, r2=r2, bevel=0.0015)
    obs = [o]
    if sepatu:
        obs.append(cyl(r1 + 0.0015, 0.02, ZERO, sepatu, seg=seg, r2=r1 + 0.0015 + (r2 - r1) * 0.02 / h, bevel=0.001))
    for q in obs:
        for v in q.data.vertices:
            k = 1 - v.co.z / h
            v.co.x += sx * k
            v.co.y += sy * k
        q.location = (x, y, z)
    return obs


def batang(points, r=0.013, material='bambu', seg=8, n=5, closed=False):
    """Batang rotan lengkung halus melalui titik kendali."""
    return tube(halus(points, n, closed), r, material, seg=seg, closed=closed)


def lilit(p, arah, r, panjang=0.04, turns=5, tebal=0.0035, material='rotan', ppt=7):
    """Lilitan pengikat sungguhan (heliks) mengelilingi batang di titik p."""
    d = Vector(arah).normalized()
    a = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))).normalized()
    b, n = d.cross(a), turns * ppt
    pts = []
    for i in range(n + 1):
        t = 2 * math.pi * i / ppt
        pts.append(Vector(p) + d * panjang * (i / n - 0.5) + (a * math.cos(t) + b * math.sin(t)) * (r + tebal * 0.6))
    return tube(pts, tebal, material, seg=3)


def anyam(S_, us, vs, r_pakan=0.0035, amp=0.005, material='rotan', seg=3, lead=0.0):
    """Pakan (weaver) yang benar-benar naik-turun melewati lungsin.
    S_(u, v) -> (titik, normal); us = posisi lungsin; vs = tinggi tiap pakan."""
    out = []
    for j, v in enumerate(vs):
        pts = []
        for i, u in enumerate(us):
            p, n = S_(u, v)
            pts.append(Vector(p) + Vector(n) * amp * (1 if (i + j) % 2 else -1))
        out.append(tube(pts, r_pakan, material, seg=seg))
    return out


def anyam_silang(P, n, K, r=0.003, amp=0.003, material='rotan', seg=3, sub=1):
    """Anyaman silang berlubang pada benda putar. P(t) -> (radius, z), t 0..1. n bilah per arah, K persilangan per bilah."""
    out, tw = [], K * math.pi / n
    for arah in S:
        for i in range(n):
            pts = []
            for k in range(K * (sub + 1) + 1):
                t = k / (K * (sub + 1))
                rr, z = P(t)
                w = math.cos(math.pi * k / (sub + 1)) * amp * arah
                a = 2 * math.pi * i / n + arah * tw * t
                pts.append(((rr + w) * math.cos(a), (rr + w) * math.sin(a), z))
            out.append(tube(pts, r, material, seg=seg))
    return out


# ------------------------------------------------------------ kabinet

def kenop(loc, material='kuningan', r=0.012, l=0.022):
    """Kenop bulat menghadap -Y; loc = titik pada muka pintu/laci."""
    k = lathe([(0, 0), (r * 0.55, 0), (r * 0.42, l * 0.35), (r * 0.5, l * 0.5), (r, l * 0.62), (r, l * 0.86), (r * 0.8, l), (0, l)], ZERO, material, seg=14)
    k.location, k.rotation_euler = loc, (math.pi / 2, 0, 0)
    return k


def laci(nama, w, h, d, loc, material='kayu_oak', dalam='kayu_pinus', pegangan=None, tarik=None, t=0.018, muka=None):
    """Laci nyata (muka + kotak dalam) sebagai MOVE_. loc = tengah alas muka depan (y = bidang muka)."""
    x, y, z = loc
    p = muka(loc) if muka else [box((w, t, h), (x, y + t / 2, z), material, bevel=0.002, grain=0)]
    bw, bh, bd = w - 0.03, h - 0.035, d - t - 0.01
    p += [slat((0.01, bd, bh), (x + s * (bw / 2 - 0.005), y + t + bd / 2, z + 0.012), dalam, bevel=0.001) for s in S]
    p += [slat((bw - 0.02, 0.01, bh), (x, y + t + bd - 0.005, z + 0.012), dalam, bevel=0.001),
          slat((bw - 0.02, bd - 0.01, 0.006), (x, y + t + bd / 2, z + 0.014), dalam, bevel=0)]
    p += pegangan((x, y, z + h / 2)) if pegangan else [kenop((x, y, z + h / 2))]
    return moving(nama, p, (x, y, z), 'slide', (0, -1, 0), (0, tarik or round(bd * 0.75, 3)))


# ------------------------------------------------------------ isi rak

SAMPUL = ['kulit_coklat', 'plastik_biru', 'kain_terakota', 'kain_hijau', 'plastik_merah', 'kain_biru', 'kain_krem', 'kulit_hitam',
          'cat_kuning', 'plastik_hijau', 'cat_arang', 'kain_putih', 'cat_terakota']


def buku(t, h, d, material, pita=None):
    """Buku berdiri: punggung melengkung di y=0 menghadap -Y, x 0..t, z 0..h. Sampul membungkus blok kertas."""
    c, b = 0.0022, min(0.004, t * 0.2)
    pts = [(0, d), (0, b), (t * 0.2, b * 0.3), (t * 0.5, 0), (t * 0.8, b * 0.3), (t, b), (t, d), (t - c, d), (t - c, b + 0.002), (c, b + 0.002), (c, d)]
    p = [prism(pts, h, ZERO, material, plane='xy', bevel=0, grain=2),
         box((t - 2 * c, d - b - 0.006, h - 0.007), (t / 2, (d + b - 0.002) / 2, 0.0035), 'kertas', bevel=0, grain=2)]
    for z, tb, m in pita or ():
        p.append(prism([(-0.0004, b), (t * 0.2, b * 0.3 - 0.0007), (t * 0.5, -0.0008), (t * 0.8, b * 0.3 - 0.0007), (t + 0.0004, b), (t * 0.5, b + 0.001)],
                       tb, (0, 0, h * z), m, plane='xy', bevel=0))
    return join(p, 'buku')


def buku_acak(rnd, hmax, dmax=0.2):
    t, h = rnd.uniform(0.014, 0.038), min(hmax, rnd.choice((0.18, 0.2, 0.21, 0.235, 0.25, 0.27)) * rnd.uniform(0.97, 1.03))
    m = rnd.choice(SAMPUL)
    gelap = m in ('kulit_coklat', 'plastik_biru', 'plastik_merah', 'kain_biru', 'kulit_hitam', 'plastik_hijau', 'cat_arang')
    aks = ('kuningan' if rnd.random() < 0.4 else 'kertas') if gelap else 'cat_arang'
    pita = rnd.choice(([], [(0.72, h * 0.14, aks)], [(0.12, 0.004, aks), (0.84, 0.004, aks)], [(0.62, h * 0.2, aks), (0.1, 0.012, aks)]))
    d = min(dmax, h * rnd.uniform(0.68, 0.78))
    return buku(t, h, d, m, pita), t, h, d


def baris_buku(rnd, x0, x1, z, hmax, y, condong=True, dmax=0.2):
    """Deretan buku dari x0 ke x1, punggung di sekitar y; satu-dua buku terakhir bersandar ke kiri. Mengembalikan x akhir."""
    x, htop = x0, 9.0  # buku pertama bersandar ke sisi rak
    while True:
        o, t, h, d = buku_acak(rnd, hmax, dmax)
        if x + t > x1 - (0.09 if condong else 0):
            break
        o.location = (x, y + rnd.uniform(0, 0.014), z)
        x, htop = x + t + 0.0008, h
    if condong:
        a = math.radians(rnd.uniform(9, 16))
        reach = min(h * math.cos(a), htop) * math.tan(a)  # titik sandar: sudut atas buku atau puncak tetangga
        o.location = (x + reach, y + 0.004, z + 0.0003)
        o.rotation_euler = (0, -a, 0)
        return x + reach + t * math.cos(a)
    bpy.data.objects.remove(o, do_unlink=True)
    return x


def tumpuk_buku(rnd, x, y, z, n=3):
    """Tumpukan buku rebah, punggung menghadap depan; loc = tengah tumpukan. Mengembalikan z puncak."""
    for i in range(n):
        o, t, h, d = buku_acak(rnd, 0.25 - 0.02 * i, 0.18)
        # rebah: tebal -> Z, tinggi -> X
        o.data.transform(Matrix.Translation((0, 0, -h / 2)))
        o.rotation_euler = (0, math.radians(-90), math.radians(rnd.uniform(-5, 5)))
        o.location = (x, y + rnd.uniform(0, 0.01), z)
        z += t
    return z


# ------------------------------------------------------------ gelombang 2: rangka, ukiran, panel

def tongkat(a, b, r1, r2=None, material='kayu_oak', seg=12):
    """Batang lurus meruncing dari titik a ke b (r1 di a, r2 di b)."""
    r2 = r1 if r2 is None else r2
    return tube([a, b], r1, material, seg=seg, radii=[r1, r2])


def balok(a, b, w, t, material='kayu_jati', bevel=0.003):
    """Balok persegi miring dari a ke b; w = lebar mendatar tegak lurus arah, t = tebal arah satunya."""
    a, b = Vector(a), Vector(b)
    d = b - a
    o = box((w, t, d.length), ZERO, material, bevel=bevel, seg=1, grain=2)
    z = d.normalized()
    x = Vector((0, 1, 0)).cross(z) if abs(z.y) < 0.95 else Vector((1, 0, 0))
    x.normalize()
    y = z.cross(x)
    o.matrix_world = Matrix.Translation(a) @ Matrix((x, y, z)).transposed().to_4x4()
    return o


def sulur(cx, cz, R, y, material='kayu_jati', arah=1, a0=0, turns=1.35, tebal=0.007, n=16, ekor=(), seg=5):
    """Ukiran sulur: spiral setengah tertanam pada bidang XZ di y, berujung bulatan. ekor = titik (x, z) sebelum spiral."""
    pts = [(x, y, z) for x, z in ekor]
    for i in range(n + 1):
        t = i / n
        r, a = R * (1 - 0.82 * t), math.radians(a0) + arah * 2 * math.pi * turns * t
        pts.append((cx + r * math.cos(a), y, cz + r * math.sin(a)))
    m = len(pts)
    rad = [tebal * (0.55 + 0.45 * min(1, i / 3)) * (1 - 0.35 * i / m) for i in range(m)]
    e = pts[-1]
    return [tube(pts, tebal, material, seg=seg, radii=rad), sphere(tebal * 1.25, e, material, seg=8)]


def daun_ukir(x, z, y, l, w, material='kayu_jati', sudut=0, tebal=0.008):
    """Helai daun relief bertulang tengah pada bidang XZ; sudut derajat dari +Z searah jarum jam dilihat dari depan."""
    n = 5
    V, F = [], []
    for i in range(n + 1):
        t = i / n
        hw = w / 2 * math.sin(math.pi * min(1, t * 0.93 + 0.07)) ** 0.8 if i < n else 0.0004
        V += [(-hw, 0, l * t), (0, -tebal * (1 - 0.5 * t), l * t), (hw, 0, l * t), (0, tebal * 0.3, l * t)]
    for i in range(n):
        for k in range(4):
            a, b = 4 * i + k, 4 * i + (k + 1) % 4
            F.append((a, b, b + 4, a + 4))
    F += [(3, 2, 1, 0), (4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3)]
    return mesh(V, F, (x, y, z), material, rot=(0, sudut, 0), smooth=50)


def bunga_ukir(x, z, y, r, material='kayu_jati', n=8, tebal=0.008):
    return [daun_ukir(x, z, y, r, r * 0.62, material, 360 * i / n, tebal) for i in range(n)] + \
        [sphere(r * 0.24, (x, y - tebal * 0.5, z), material, scale=(1, 0.7, 1), seg=10)]


def kaki_cabriole(x, y, h, sx, sy, material='kayu_mahoni', k=1.0, seg=10):
    """Kaki lengkung klasik: lutut menonjol, pergelangan ramping, telapak bulat. (x, y) = pusat atas."""
    ctrl = [(0.018, 0.0, 0.016), (0.022, 0.016, 0.021), (0.004, 0.05, 0.0115), (-0.006, h * 0.3, 0.0135), (0.012, h * 0.62, 0.021), (0.02, h * 0.82, 0.028), (0.006, h * 0.95, 0.026), (0, h, 0.024)]
    c = halus([(o * k * 0.8 * sx, o * k * 0.8 * sy, z) for o, z, _ in ctrl], 3)
    rr = halus([(r * k, 0, 0) for _, _, r in ctrl], 3)
    return tube([(x + p.x, y + p.y, max(0, p.z)) for p in c], 0.02, material, seg=seg, radii=[q.x for q in rr])


def pintu_panel(w, h, loc, material='kayu_mahoni', t=0.02, f=0.055):
    """Daun pintu lemari berbingkai dengan panel timbul. loc = (x tengah, y bidang muka, z bawah)."""
    x, y, z = loc
    p = [box((f, t, h), (x + s * (w - f) / 2, y + t / 2, z), material, bevel=0.003, seg=1) for s in S]
    p += [box((w - 2 * f, t, f), (x, y + t / 2, q), material, bevel=0.003, seg=1, grain=0) for q in (z, z + h - f)]
    iw, ih = w - 2 * f, h - 2 * f
    p.append(box((iw, 0.008, ih), (x, y + t * 0.65, z + f), material, bevel=0, grain=2))
    b = 0.022
    V = [(-iw / 2 + 0.006, 0, 0.006), (iw / 2 - 0.006, 0, 0.006), (iw / 2 - 0.006, 0, ih - 0.006), (-iw / 2 + 0.006, 0, ih - 0.006),
         (-iw / 2 + b, -0.008, b), (iw / 2 - b, -0.008, b), (iw / 2 - b, -0.008, ih - b), (-iw / 2 + b, -0.008, ih - b)]
    F = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)]
    p.append(mesh(V, F, (x, y + t * 0.65 - 0.004, z + f), material, smooth=20))
    return p


def panel_anyam(w, d, nu, nv, material='rotan', r=0.004, amp=0.003, z=0.0):
    """Anyaman datar atas-bawah pada bidang XY, berpusat di origin."""
    us = [i / nu for i in range(nu + 1)]
    p = [tube([(-w / 2 + w * u, -d / 2, z), (-w / 2 + w * u, d / 2, z)], r, material, seg=4) for u in us]
    return p + anyam(lambda u, v: ((-w / 2 + w * u, -d / 2 + d * v, z), (0, 0, 1)), us, [(j + 0.5) / nv for j in range(nv)], r, amp, material)


def cincin(r, z, tebal, material='baja_hitam', seg=5, n=32, c=(0, 0)):
    """Gelang mendatar."""
    return tube([(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n), z) for i in range(n)], tebal, material, seg=seg, closed=True)


def hadap_depan(obs, loc):
    """Putar bagian yang dibuat dengan sumbu +Z menjadi menghadap -Y (muka jam, speaker, kipas), pusat di loc."""
    return kelompok(obs, loc, (90, 0, 0))


def seprai_atas(o):
    """Permukaan terbuka: pastikan semua muka menghadap ke atas."""
    for p in o.data.polygons:
        if p.normal.z < 0:
            p.flip()
    return o


def pot_tanaman(x, y, z, r=0.05, h=0.09, pot='keramik_putih', jumlah=12, l=0.12, daun=('daun_hijau', 'daun_muda'), seed=0, lebar=0.3, depan=False):
    """Pot kecil berisi tanaman; depan=True membuat daun hanya condong ke -Y (untuk benda yang menempel dinding)."""
    rnd = random.Random(seed)
    lathe([(0, 0), (r * 0.72, 0), (r, h * 0.92), (r, h), (r * 0.88, h), (r * 0.85, h * 0.9), (0, h * 0.9)], (x, y, z), pot, seg=16)
    for i in range(jumlah):
        q = rnd.uniform(0.75, 1.1)
        leaf(l * q, l * lebar * q, (x, y, z + h * 0.88), daun[i % len(daun)], rot=(rnd.uniform(15, 70), 0, 100 + i * 137.5 % 160 if depan else i * 137.5), bend=0.45, fold=0.25, seg=3)


def geser_semua(d):
    """Geser seluruh mesh aset (memusatkan origin). Panggil sebelum collider/interact/light, yang tidak ikut bergeser."""
    shift([o for o in bpy.context.scene.objects if o.type == 'MESH'], d)
