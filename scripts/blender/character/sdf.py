"""
Pahat implisit (signed distance field) untuk karakter: primitif halus -> permukaan -> desimasi.
Semua fungsi memakai numpy, satuan meter, ruang Blender (Z atas, depan -Y).
Bidang badan simetris: hanya sisi x >= 0 yang diekstrak lalu dicerminkan.
"""
import bpy
import numpy as np

DRAFT = False   # uji: grid dua kali lebih kasar
BIG = 0.25      # nilai jauh; hanya tanda yang berarti
BAND = 0.03     # di dalam jarak ini nilai bidang benar


def vec(*a):
    return np.array(a, dtype=float)


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def sstep(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def ramp(x, a, b):
    """0 di a, 1 di b, halus."""
    return sstep((x - a) / (b - a))


def rot(axis, deg):
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]),
            'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]),
            'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[axis]


# ------------------------------------------------------------ primitif: mengembalikan (fn, lo, hi)

def ell(c, r, R=None):
    c, r = np.asarray(c, float), np.asarray(r, float)

    def fn(P):
        q = P - c
        if R is not None:
            q = q @ R          # R kolom = sumbu lokal
        q = q + 1e-9
        k0 = np.sqrt(((q / r) ** 2).sum(1))
        k1 = np.sqrt(((q / (r * r)) ** 2).sum(1))
        return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    e = r if R is None else np.sqrt(((R * r) ** 2).sum(1))
    return fn, c - e, c + e


def cone(a, b, r1, r2):
    """Kapsul mengerucut."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    ba = b - a
    l2 = max(ba @ ba, 1e-12)
    rr = r1 - r2
    a2 = max(l2 - rr * rr, 1e-12)
    il2 = 1 / l2

    def fn(P):
        pa = P - a
        y = pa @ ba
        z = y - l2
        v = pa * l2 - ba * y[:, None]
        x2 = (v * v).sum(1)
        y2, z2 = y * y * l2, z * z * l2
        k = np.sign(rr) * rr * rr * x2
        out = (np.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1
        out = np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - r1, out)
        return np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - r2, out)
    return fn, np.minimum(a - r1, b - r2), np.maximum(a + r1, b + r2)


def chain(pts, rad, k=0.0):
    segs = [cone(p, q, r, s) for p, q, r, s in zip(pts, pts[1:], rad, rad[1:])]

    def fn(P):
        d = segs[0][0](P)
        for s in segs[1:]:
            d = smin(d, s[0](P), k)
        return d
    return fn, np.min([s[1] for s in segs], 0), np.max([s[2] for s in segs], 0)


def pchip(x, y, xs):
    """Interpolasi kubik monoton per kolom."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    h = np.diff(x)[:, None]
    d = np.diff(y, axis=0) / h
    m = np.zeros_like(y)
    m[0], m[-1] = d[0], d[-1]
    same = d[:-1] * d[1:] > 0
    w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
    with np.errstate(divide='ignore', invalid='ignore'):
        hm = (w1 + w2) / (w1 / d[:-1] + w2 / d[1:])
    m[1:-1] = np.where(same, hm, 0)
    i = np.clip(np.searchsorted(x, xs) - 1, 0, len(x) - 2)
    t = ((xs - x[i]) / (x[i + 1] - x[i]))[:, None]
    hh = (x[i + 1] - x[i])[:, None]
    return ((2 * t ** 3 - 3 * t ** 2 + 1) * y[i] + (t ** 3 - 2 * t ** 2 + t) * hh * m[i]
            + (-2 * t ** 3 + 3 * t ** 2) * y[i + 1] + (t ** 3 - t ** 2) * hh * m[i + 1])


def loft(sec, cap=0.02):
    """Badan dari penampang mendatar: baris = (z, cy, rx, ry_depan, ry_belakang, n superelips)."""
    sec = np.array(sorted(sec), float)
    zs = np.linspace(sec[0, 0], sec[-1, 0], 256)
    tab = pchip(sec[:, 0], sec[:, 1:], zs)

    def fn(P):
        z = P[:, 2]
        cy, rx, rf, rb, n = (np.interp(z, zs, tab[:, i]) for i in range(5))
        x, y = np.abs(P[:, 0]) + 1e-7, P[:, 1] - cy
        ry = np.where(y < 0, rf, rb)
        y = np.abs(y) + 1e-7
        u, v = x / rx, y / ry
        k = (u ** n + v ** n) ** (1 / n)
        gx, gy = (u / k) ** (n - 1) / rx, (v / k) ** (n - 1) / ry
        d = (k - 1) / np.sqrt(gx * gx + gy * gy)
        return smax(smax(d, z - zs[-1], cap), zs[0] - z, cap)
    m = sec[:, 2].max()
    return fn, vec(-m, (sec[:, 1] - sec[:, 3]).min(), zs[0]), vec(m, (sec[:, 1] + sec[:, 4]).max(), zs[-1])


class Field:
    """Daftar operasi berurutan: '+' gabung, '-' kurangi, '&' iris, '~' geser jarak."""

    def __init__(self, sym=True):
        self.ops, self.sym = [], sym

    def add(self, prim, k=0.01, op='+'):
        fn, lo, hi = prim if isinstance(prim, tuple) else (prim, None, None)
        self.ops.append((op, fn, lo, hi, k))
        return self

    def sub(self, prim, k=0.01):
        return self.add(prim, k, '-')

    def cut(self, fn, k=0.004):
        return self.add(fn, k, '&')

    def disp(self, fn, lo=None, hi=None):
        return self.add((fn, lo, hi), 0, '~')

    def __call__(self, P):
        P = np.asarray(P, float)
        if self.sym:
            P = P.copy()
            P[:, 0] = np.abs(P[:, 0])
        d = np.full(len(P), BIG)
        for op, fn, lo, hi, k in self.ops:
            if lo is None:
                i = slice(None)
            else:
                m = k + BAND
                i = np.flatnonzero(((P > lo - m) & (P < hi + m)).all(1))
                if not len(i):
                    continue
            v, a = fn(P[i]), d[i]
            d[i] = smin(a, v, k) if op == '+' else smax(a, -v, k) if op == '-' else smax(a, v, k) if op == '&' else a + v
        return d

    def grad(self, P, e=4e-4):
        g = np.empty_like(P)
        for i in range(3):
            o = np.zeros(3)
            o[i] = e
            g[:, i] = self(P + o) - self(P - o)
        return g / (2 * e)

    def normal(self, P, e=4e-4):
        g = self.grad(P, e)
        return g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]

    def project(self, P, it=3, step=0.003):
        P = P.copy()
        for _ in range(it):
            g, d = self.grad(P), self(P)
            s = d / np.maximum((g * g).sum(1), 0.05)
            P -= g * np.clip(s, -step, step)[:, None]
        return P

    def ray(self, O, D, far=0.2, n=50):
        """Titik temu pertama dari O ke arah D."""
        O, D = np.broadcast_arrays(np.asarray(O, float), np.asarray(D, float))
        t = np.zeros(len(O))
        for _ in range(n):
            t = np.minimum(t + np.minimum(self(O + D * t[:, None]) * 0.7, 0.012), far)
        return O + D * t[:, None]

    def ao(self, P, N, amt=0.8):
        o = np.zeros(len(P))
        for h, w in ((0.004, 0.35), (0.010, 0.35), (0.024, 0.3)):
            o += w * np.clip((h - self(P + N * h)) / h, 0, 1)
        return 1 - amt * o


# ------------------------------------------------------------ ekstraksi

def axis(*segs, half=False):
    """axis((0,.06,.0014),(.06,.4,.003)) -> koordinat grid. half: sel pertama mengangkang x=0."""
    out = [np.array([-segs[0][2] / 2, segs[0][2] / 2])] if half else [np.array([segs[0][0]])]
    cur = out[0][-1]
    for _, b, h in segs:
        n = max(1, int(round((b - cur) / h)))
        out.append(np.linspace(cur, b, n + 1)[1:])
        cur = b
    return np.concatenate(out)


def surface(field, xs, ys, zs):
    """Surface nets jarang pada grid lurus tak seragam -> (verts, tris)."""
    ax = [np.asarray(a, float) for a in (xs, ys, zs)]
    if DRAFT:
        ax = [np.concatenate([a[:1], a[1::2]]) for a in ax]
    S = 4
    ci = [np.unique(np.append(np.arange(0, len(a), S), len(a) - 1)) for a in ax]
    cg = np.stack(np.meshgrid(*[a[i] for a, i in zip(ax, ci)], indexing='ij'), -1)
    cs = cg.shape[:3]
    cd = field(cg.reshape(-1, 3)).reshape(cs)
    near = [np.minimum(np.searchsorted(c, np.arange(len(a)), side='right') - 1, len(c) - 2) for a, c in zip(ax, ci)]
    size = np.sqrt(sum(np.square(d).reshape([-1 if j == i else 1 for j in range(3)])
                       for i, d in enumerate(np.diff(a[c]) for a, c in zip(ax, ci))))
    lo = np.full([n - 1 for n in cs], np.inf)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                lo = np.minimum(lo, np.abs(cd[dx:cs[0] - 1 + dx, dy:cs[1] - 1 + dy, dz:cs[2] - 1 + dz]))
    act = lo < size * 1.6 + 0.002
    neg = np.zeros(act.shape, np.uint8)
    for c in np.ndindex(2, 2, 2):
        neg += cd[c[0]:cs[0] - 1 + c[0], c[1]:cs[1] - 1 + c[1], c[2]:cs[2] - 1 + c[2]] < 0
    act |= (neg > 0) & (neg < 8)
    for i in range(3):                       # lebarkan satu blok supaya tidak ada celah
        B = np.moveaxis(act, i, 0)
        a0 = B.copy()
        B[1:] |= a0[:-1]
        B[:-1] |= a0[1:]
    ix = np.ix_(*near)
    D = cd[ix].astype(np.float32)
    A = act[ix].copy()
    # titik di sisi atas blok juga dimiliki blok sebelumnya
    for i in range(3):
        B = np.moveaxis(A, i, 0)
        B[1:] |= B[:-1].copy()
    idx = np.nonzero(A)
    pts = np.stack([a[i] for a, i in zip(ax, idx)], 1)
    val = np.empty(len(pts))
    for s in range(0, len(pts), 400000):
        val[s:s + 400000] = field(pts[s:s + 400000])
    D[idx] = val
    del A, pts, val
    I = D < 0
    n = np.array(D.shape)
    cnt = np.zeros(n - 1, np.uint8)
    for c in np.ndindex(2, 2, 2):
        cnt += I[c[0]:n[0] - 1 + c[0], c[1]:n[1] - 1 + c[1], c[2]:n[2] - 1 + c[2]]
    cells = np.stack(np.nonzero((cnt > 0) & (cnt < 8)), 1)
    m = n - 1
    flat = cells[:, 0] * m[1] * m[2] + cells[:, 1] * m[2] + cells[:, 2]
    corner = np.array(list(np.ndindex(2, 2, 2)))
    cv = np.stack([D[tuple((cells + c).T)] for c in corner], 1).astype(float)
    cp = np.stack([np.stack([ax[i][cells[:, i] + c[i]] for i in range(3)], 1) for c in corner], 1)
    acc, w = np.zeros((len(cells), 3)), np.zeros(len(cells))
    for a in range(8):
        for b in range(a + 1, 8):
            if np.abs(corner[a] - corner[b]).sum() != 1:
                continue
            x = (cv[:, a] < 0) != (cv[:, b] < 0)
            t = cv[x, a] / (cv[x, a] - cv[x, b])
            acc[x] += cp[x, a] + (cp[x, b] - cp[x, a]) * t[:, None]
            w[x] += 1
    V = acc / w[:, None]
    T = []
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3
        s0, s1 = [slice(None)] * 3, [slice(None)] * 3
        s0[i], s1[i] = slice(0, -1), slice(1, None)
        a, b = I[tuple(s0)], I[tuple(s1)]
        e = np.stack(np.nonzero(a != b), 1)
        e = e[(e[:, j] > 0) & (e[:, k] > 0) & (e[:, j] < m[j]) & (e[:, k] < m[k])]
        ins = a[tuple(e.T)]
        q = []
        for dj, dk in ((1, 1), (0, 1), (0, 0), (1, 0)):
            c = e.copy()
            c[:, j] -= dj
            c[:, k] -= dk
            q.append(np.searchsorted(flat, c[:, 0] * m[1] * m[2] + c[:, 1] * m[2] + c[:, 2]))
        q = np.stack(q, 1)
        q[~ins] = q[~ins][:, ::-1]
        T += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    return V, np.concatenate(T)


def compact(V, T, *extra):
    used, inv = np.unique(T, return_inverse=True)
    return (V[used], inv.reshape(T.shape)) + tuple(e[used] for e in extra)


def clip(V, T, val):
    """Potong mesh sepanjang val = 0, simpan sisi val > 0."""
    val = np.where(np.abs(val) < 1e-7, 1e-7, val)
    s = val[T] > 0
    c = s.sum(1)
    out = [T[c == 3]]
    nv = len(V)
    pend, nP = [], []

    def cross(a, b):
        a, b = np.minimum(a, b), np.maximum(a, b)
        pend.append(np.stack([a, b], 1))
        return pend[-1]
    one, two = T[c == 1], T[c == 2]
    r1 = np.argmax(s[c == 1], 1)
    o = np.arange(len(one))
    a, b, d = one[o, r1], one[o, (r1 + 1) % 3], one[o, (r1 + 2) % 3]
    e1, e2 = cross(a, b), cross(a, d)
    r2 = np.argmin(s[c == 2], 1)
    o = np.arange(len(two))
    g, h, i = two[o, r2], two[o, (r2 + 1) % 3], two[o, (r2 + 2) % 3]
    e3, e4 = cross(g, h), cross(g, i)
    E = np.concatenate([e1, e2, e3, e4])
    if not len(E):
        return compact(V, out[0])
    U, inv = np.unique(E, axis=0, return_inverse=True)
    inv = inv.reshape(-1) + nv
    t = val[U[:, 0]] / (val[U[:, 0]] - val[U[:, 1]])
    nP = V[U[:, 0]] + (V[U[:, 1]] - V[U[:, 0]]) * t[:, None]
    k = np.cumsum([0, len(e1), len(e2), len(e3), len(e4)])
    x1, x2, x3, x4 = (inv[k[j]:k[j + 1]] for j in range(4))
    out += [np.stack([a, x1, x2], 1), np.stack([x3, h, i], 1), np.stack([x3, i, x4], 1)]
    return compact(np.vstack([V, nP]), np.concatenate(out))


def boundary_edges(T):
    """Tepi terbuka berarah (a->b mengikuti segitiga)."""
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    key = np.sort(e, 1)
    _, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    return e[cnt[inv.reshape(-1)] == 1]


def biggest(V, T, keep=1):
    """Buang pulau kecil sisa ekstraksi."""
    lab = np.arange(len(V))
    while True:
        m = lab[T].min(1)
        new = lab.copy()
        np.minimum.at(new, T.reshape(-1), np.repeat(m, 3))
        new = new[new]
        if (new == lab).all():
            break
        lab = new
    ids, cnt = np.unique(lab[T[:, 0]], return_counts=True)
    ok = ids[np.argsort(-cnt)[:keep]]
    return compact(V, T[np.isin(lab[T[:, 0]], ok)])


def unique_faces(T):
    """Buang muka kembar dan muka yang melipat (vertex berulang)."""
    k = np.sort(T, 1)
    ok = (k[:, 0] != k[:, 1]) & (k[:, 1] != k[:, 2])
    _, first = np.unique(k, axis=0, return_index=True)
    m = np.zeros(len(T), bool)
    m[first] = True
    return T[m & ok]


def to_mesh(V, T, name='tmp'):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', np.asarray(V, np.float32).ravel())
    me.loops.add(len(T) * 3)
    me.loops.foreach_set('vertex_index', np.asarray(T, np.int32).ravel())
    me.polygons.add(len(T))
    me.polygons.foreach_set('loop_start', np.arange(0, len(T) * 3, 3, dtype=np.int32))
    me.update(calc_edges=True)
    return me


def from_mesh(me):
    me.calc_loop_triangles()
    V, T = np.empty(len(me.vertices) * 3), np.empty(len(me.loop_triangles) * 3, np.int32)
    me.vertices.foreach_get('co', V)
    me.loop_triangles.foreach_get('vertices', T)
    return V.reshape(-1, 3), T.reshape(-1, 3).astype(int)


def decimate(V, T, target, half=True, dens=None):
    """Sederhanakan ke `target` segitiga. dens (0..1 per vertex) = daerah yang dipertahankan lebih rapat."""
    if len(T) <= target:
        return V, T
    me = to_mesh(V, T)
    ob = bpy.data.objects.new('tmp', me)
    bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new('d', 'DECIMATE')
    m.ratio = target / len(T)
    if dens is not None:
        g = ob.vertex_groups.new(name='d')
        q = np.round(np.clip(dens, 0, 1) * 10).astype(int)
        for lv in range(11):
            idx = np.flatnonzero(q == lv)
            if len(idx):
                g.add(idx.tolist(), lv / 10, 'REPLACE')
        m.vertex_group, m.vertex_group_factor, m.invert_vertex_group = 'd', 3e-4, True
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    V2, T2 = from_mesh(ev.to_mesh())
    ev.to_mesh_clear()
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.meshes.remove(me)
    if half:
        b = np.unique(boundary_edges(T2))
        b = b[np.abs(V2[b, 0]) < 0.004]
        V2[b, 0] = 0
    area = np.linalg.norm(np.cross(V2[T2[:, 1]] - V2[T2[:, 0]], V2[T2[:, 2]] - V2[T2[:, 0]]), axis=1)
    return compact(V2, unique_faces(T2[area > 1e-10]))


def mirror(V, T):
    """Gabungkan dengan cerminannya; vertex x = 0 dilas."""
    n = len(V)
    mid = np.abs(V[:, 0]) < 1e-7
    new = np.cumsum(~mid) - 1 + n
    remap = np.where(mid, np.arange(n), new)
    return np.vstack([V, V[~mid] * [-1, 1, 1]]), np.vstack([T, remap[T][:, ::-1]])
