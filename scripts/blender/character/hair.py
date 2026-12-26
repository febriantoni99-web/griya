"""Rambut dan penutup kepala. Rambut = permukaan kepala yang ditebalkan menurut garis rambut, ditambah helai/gumpalan."""
import numpy as np
import sdf
from sdf import Field, axis, cone, chain, ell, loft, ramp, unit, vec
from parts import Part, carve, fix_winding, grid_part, merge
from clothes import rim, top_field
import rig


def core(body):
    F = Field()
    F.add(body.skull(), 0)
    body.face_field(F)
    return F


def sph(body, P):
    """Azimut (0 depan, 180 belakang, simetris) dan elevasi terhadap pusat tengkorak, derajat."""
    q = (P - body.H(0, .010, .020)) / body.hs
    r = np.linalg.norm(q, axis=1) + 1e-9
    return np.degrees(np.arctan2(np.abs(q[:, 0]), -q[:, 1])), np.degrees(np.arcsin(np.clip(q[:, 2] / r, -1, 1))), q


def cap(body, C, line, thick, soft=5.5, under=.006, rough=.25):
    """Bidang rambut: C - tebal; di luar garis rambut tebalnya negatif sehingga tenggelam di bawah kulit."""
    az, el = np.array(line, float).T

    def fn(P):
        a, e, q = sph(body, P)
        h = e - np.interp(a, az, el)
        t = a * np.sign(q[:, 0] + 1e-9)
        h += rough * (2.0 * np.sin(t * .42) + 1.4 * np.sin(t * .97 + 1) * ramp(a, 0, 12))       # tepi tidak rata seperti helm
        k = ramp(h, -soft * .45, soft * 1.5)
        return C(P) - (thick(a, e, q) * k - under * (1 - k)) * body.hs
    return fn


def finish(body, F, tris, C, uvfn, half, x=.10, z=(-.10, .15), mode='skin', y=(-.13, .15), hh=.0030, clips=(), amt=.7, keep=1, mat='C_hair', tint=None):
    h = body.hs
    E = body.E
    xs = axis((0, x * h, hh), half=True) if half else np.arange(-x * h, x * h, hh)
    grid = (xs, np.arange(E[1] + y[0] * h, E[1] + y[1] * h, hh), np.arange(E[2] + z[0] * h, E[2] + z[1] * h, hh))
    under = [lambda P: np.where(np.abs(d := C(P)) < .024, d + .0034, 1.0)] if C else []
    V, T = carve(F, grid, tris // 2 if half else tris, under + list(clips), half=half, keep=keep, dens=(lambda P: np.clip(.08 + .8 * np.exp(-(C(P) / (.0045 * h)) ** 2), 0, .9)) if C else None)
    if half:
        V, T = sdf.mirror(V, T)
    N = F.normal(V, 1.2e-3)
    T = fix_winding(V, T, N)
    col = np.repeat(F.ao(V, N, amt)[:, None], 3, 1)
    if tint is not None:
        col *= tint(V)[:, None]
    p = Part(V, T, N, mat, col).weigh(body, mode)
    return split_uv(p, uvfn) if uvfn else p


def split_uv(p, uvfn):
    """uvfn(P) -> (u, v); u boleh melompat 1 periode (jahitan); vertex digandakan."""
    P = p.V[p.T]
    U = uvfn(P.reshape(-1, 3)).reshape(-1, 3, 2)
    for _ in range(2):
        d = U[..., 0] - U[:, :1, 0]
        U[..., 0] -= np.round(d / PERIOD) * PERIOD * (np.abs(d) > PERIOD * .5)
    key = np.concatenate([p.T.reshape(-1, 1), np.round(U.reshape(-1, 2) * 512).astype(int)], 1)
    uq, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    i = uq[:, 0]
    return Part(p.V[i], inv.reshape(-1, 3), p.N[i], p.M, p.C[i], U.reshape(-1, 2)[first], p.W[i])


PERIOD = 6.0      # satu putaran azimut = 6 ubin tekstur helai


def flow_pole(body, pole, turn=0.0, k=PERIOD):
    """Helai memancar dari sumbu `pole` (ubun-ubun atau sanggul)."""
    w = unit(pole)
    a = unit(np.cross(w, vec(1, 0, 0) if abs(w[0]) < .8 else vec(0, 1, 0)))
    b = np.cross(w, a)
    c = body.H(0, .012, .025)

    def fn(P):
        q = P - c
        q = q / np.linalg.norm(q, axis=1)[:, None]
        pol = np.arccos(np.clip(q @ w, -1, 1))
        return np.stack([np.arctan2(q @ b, q @ a) / (2 * np.pi) * k + turn * pol, pol * .8], 1)
    return fn


def clump(uvfn, amp, freq):
    """Relief gumpalan mengikuti arah helai."""
    def fn(P):
        u, v = uvfn(P).T
        t = u * 2 * np.pi / PERIOD
        w = np.sin(t * freq + .7 * np.sin(t * 3)) + .5 * np.sin(t * (freq * 2 + 1) + 2 * v)
        return -amp * w
    return fn


# ------------------------------------------------------------ helai (pita bervolume)

def ribbons(L, seed=1, mat='C_hair'):
    """L = [(titik (n,3), normal (n,3), lebar)] -> Part. Pita berpenampang atap yang meruncing; memecah siluet rambut."""
    rnd = np.random.RandomState(seed)
    out = []
    for S, N, w in L:
        n = len(S)
        t = np.linspace(0, 1, n)
        T = np.gradient(S, axis=0)
        T /= np.maximum(np.linalg.norm(T, axis=1), 1e-9)[:, None]
        B = np.cross(T, N)
        B /= np.maximum(np.linalg.norm(B, axis=1), 1e-9)[:, None]
        ww = (w * np.interp(t, [0, .25, .55, .8, 1], [.55, .95, 1, .66, .03]))[:, None]
        P = np.stack([S - B * ww - N * ww * .34, S + N * ww * .20, S + B * ww - N * ww * .34], 1)
        idx = np.arange(n * 3).reshape(n, 3)
        a, b, d, e = idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]
        F = np.concatenate([np.stack([a, b, d], -1).reshape(-1, 3), np.stack([a, d, e], -1).reshape(-1, 3)])
        V = P.reshape(-1, 3)
        NN = np.stack([N - B * .55, N, N + B * .55], 1).reshape(-1, 3)
        NN /= np.linalg.norm(NN, axis=1)[:, None]
        u0, k = rnd.uniform(.15, .75), rnd.uniform(.74, 1.0)
        UV = np.stack([np.tile([u0, u0 + .06, u0 + .12], n), np.repeat(.1 + t * .5, 3)], 1)
        C = np.repeat((k * (.84 + .16 * t))[:, None], 3, 1).reshape(-1)
        C = np.repeat(C[:, None], 3, 1) * np.tile([.94, 1, .94], n)[:, None]
        out.append(Part(V, fix_winding(V, F, NN), NN, mat, C, UV, np.zeros((len(V), 1))))
    return merge(out)


def sph_point(body, C, az, el, off):
    """Titik pada permukaan kepala di azimut bertanda (+ = kiri) dan elevasi, digeser keluar `off` (satuan kepala)."""
    a, e = np.radians(az), np.radians(el)
    d = np.stack([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)], 1)
    o = body.H(0, .010, .020)
    S = C.ray(o + d * .19 * body.hs, -d, far=.19 * body.hs)
    N = C.normal(S, 2e-3)
    N = N * .5 + d * .5
    N /= np.linalg.norm(N, axis=1)[:, None]
    return S + N * (np.asarray(off) * body.hs)[:, None], N


def locks(body, C, rows, seed=1, n=6, mode='head'):
    """rows = [(az akar, el akar, az ujung, el ujung, lebar, tebal akar, tebal ujung, angkat, lengkung az)]"""
    t = np.linspace(0, 1, n)
    A, E, O = [], [], []
    for a0, e0, a1, e1, w, o0, o1, up, bow in rows:
        A.append(a0 + (a1 - a0) * t ** 1.15 + bow * np.sin(np.pi * t))
        E.append(e0 + (e1 - e0) * t)
        O.append(o0 + (o1 - o0) * t + up * np.sin(np.pi * t ** .8))
    S, N = sph_point(body, C, np.concatenate(A), np.concatenate(E), np.concatenate(O))
    L = [(S[i * n:i * n + n], N[i * n:i * n + n], r[4] * body.hs) for i, r in enumerate(rows)]
    return ribbons(L, seed).weigh(body, mode)


def edge(line, a):
    q = np.array(line, float).T
    return np.interp(abs(a), q[0], q[1])


def fringe(line, a0, a1, n, sweep, up, down, w, thick, seed, tip=.0030, lift=.002):
    """Poni/tepi depan: helai dari atas garis rambut turun melewatinya dengan ujung tak rata."""
    r = np.random.RandomState(seed)
    out = []
    for a in np.linspace(a0, a1, n):
        j = r.uniform(-1, 1, 5)
        a = a + j[0] * 2.0
        e = edge(line, a)
        out.append((a - sweep, e + up + 5 * j[1], a + sweep * .5 + 3 * j[2], e - down * (1 + .45 * j[3]), w * (1 + .22 * j[4]), thick, tip, lift, 0))
    return out


def napes(line, seed, w=.0105, thick=.0050, a0=72, a1=180, n=9, up=16, down=5, tip=.0012):
    """Tepi samping dan tengkuk, dua sisi."""
    r = np.random.RandomState(seed)
    out = []
    for s in (1, -1):
        for a in np.linspace(a0, a1 - 4, n):
            j = r.uniform(-1, 1, 4)
            e = edge(line, a)
            out.append((s * (a - 3 + 2 * j[0]), e + up + 3 * j[1], s * (a + 2 + 3 * j[2]), e - down * (1 + .5 * j[3]), w, thick, tip, .0008, 0))
    return out


def crown(seed, n=9, w=.013, base=.0118, tip=.0122, el=78, reach=34, off=(0, 0)):
    """Helai dari ubun-ubun ke segala arah; ujungnya sedikit terangkat."""
    r = np.random.RandomState(seed)
    out = []
    for i in range(n):
        j = r.uniform(-1, 1, 4)
        a = -180 + 360 * (i + .5) / n + 8 * j[0]
        out.append((a - 25, el + 4 * j[1], a + 8, el - reach + 5 * j[2], w * (1 + .2 * j[3]), base, tip, .001, 0))
    return out


def tail(body, pts, rad, seed, tris=360, n=7, w=.0085, band=.0125):
    """Ekor/kuncir: badan dari rantai bola + helai lepas di luarnya + ikat rambut. pts dalam satuan kepala."""
    h = body.hs
    Q = np.array([body.H(*p) for p in pts])
    R = np.array(rad) * h
    F = Field(sym=False)
    F.add(chain(Q, R, .012 * h), 0)
    lo, hi = Q.min(0) - R.max() - .012, Q.max(0) + R.max() + .012
    hh = .0036
    V, T = carve(F, [np.arange(a, b, hh) for a, b in zip(lo, hi)], tris, half=False)
    N = F.normal(V, 1.5e-3)
    T = fix_winding(V, T, N)
    ax = unit(Q[-1] - Q[0])
    th = np.arctan2(N[:, 0], N[:, 1])
    body_ = Part(V, T, N, 'C_hair', np.repeat((.80 + .16 * np.sin(th * 5 + V[:, 2] * 40))[:, None], 3, 1), np.stack([.5 + th / (2 * np.pi) * .8, .1 + (V[:, 2] - lo[2]) * 2.5], 1), np.zeros((len(V), 1)))
    r = np.random.RandomState(seed)
    L = []
    k = np.linspace(0, 1, len(Q))
    t = np.linspace(.12, 1, 7)
    cen, rr = sdf.pchip(k, Q, t), np.interp(t, k, R)
    tan = np.gradient(cen, axis=0)
    tan /= np.linalg.norm(tan, axis=1)[:, None]
    for i in range(n):
        a = 2 * np.pi * (i + r.uniform(-.25, .25)) / n
        s0 = np.cross(tan, vec(np.cos(a), np.sin(a), .13))
        s0 /= np.linalg.norm(s0, axis=1)[:, None]
        flare = np.interp(t, [0, .6, 1], [.96, 1.0, 0]) * rr + .010 * h * np.clip(t - .7, 0, 1) / .3 * r.uniform(.2, 1.3)
        S = cen + s0 * flare[:, None] + tan * (np.clip(t - .75, 0, 1) * .05 * h * r.uniform(.2, 1.4))[:, None]
        L.append((S, s0, w * h))
    # ikat rambut
    m = 10
    c, d = Q[0] + (Q[1] - Q[0]) * .18, unit(Q[1] - Q[0])
    u = unit(np.cross(d, vec(.3, .2, 1)))
    v = np.cross(d, u)
    an = np.arange(m) / m * 2 * np.pi
    ring = np.stack([np.cos(an), np.sin(an)], 1) @ np.stack([u, v])
    b = band * h
    P = np.stack([c - d * .006 * h + ring * b * .8, c - d * .004 * h + ring * b * 1.18, c + d * .004 * h + ring * b * 1.18, c + d * .006 * h + ring * b * .8])
    NN = np.stack([ring - d * .8, ring, ring, ring + d * .8])
    g = grid_part(P, NN / np.linalg.norm(NN, axis=-1, keepdims=True), 'C_headwear', closed=True)
    g.W = np.zeros((len(g.V), 1))
    return merge([body_, ribbons(L, seed), g]).weigh(body, 'head')


# ------------------------------------------------------------ pria

LINE_M = [(0, 27), (18, 27), (34, 26), (47, 22), (56, 12), (64, 2), (72, -9), (84, -14), (90, -2), (100, 8), (116, 2), (130, -20), (150, -37), (180, -41)]


def pendek(body):
    C = core(body)

    def thick(a, e, q):
        top = ramp(e, 18, 62)
        return .0036 + .0092 * top + .0034 * ramp(q[:, 1], -.02, -.075) * top + .0030 * ramp(a, 120, 170) * ramp(e, -15, 20)
    uv = flow_pole(body, vec(0.10, .42, .90), .35)
    F = Field(sym=False)
    F.add(cap(body, C, LINE_M, thick))
    k = clump(uv, .0013 * body.hs, 17)
    F.disp(lambda P: k(P) * ramp(sph(body, P)[1], 15, 50))
    L = fringe(LINE_M, -50, 50, 12, 5, 24, 4, .0125, .0085, 3) + napes(LINE_M, 5, n=8) + crown(6, 8)
    return merge([finish(body, F, 760, C, uv, False), locks(body, C, L, 2)])


def belah_samping(body):
    C = core(body)
    px = .030                                    # garis belah di kiri karakter

    def thick(a, e, q):
        top = ramp(e, 15, 58)
        front = ramp(q[:, 1], .02, -.075) * top
        side = ramp(px - q[:, 0], .0, .035)
        t = .0050 + .0085 * top + (.0090 * front) * (.35 + .65 * side)
        part = np.exp(-((q[:, 0] - px - .06 * np.clip(q[:, 1] + .03, 0, 1)) / .0042) ** 2) * ramp(q[:, 1], .055, .01) * ramp(e, 30, 45)
        return t * (1 - .72 * part)
    uv = flow_pole(body, vec(.34, -.02, .94), .10)
    F = Field(sym=False)
    F.add(cap(body, C, LINE_M, thick))
    k = clump(uv, .0014 * body.hs, 19)
    wave = lambda P: k(P) * ramp(sph(body, P)[1], 0, 45)
    F.disp(wave)
    L = fringe(LINE_M, -52, 48, 12, -13, 24, 3, .0130, .0130, 3, tip=.0045, lift=.004) + napes(LINE_M, 5, n=8)
    return merge([finish(body, F, 1000, C, uv, False), locks(body, C, L, 2)])


def peci(body):
    C = core(body)
    F = Field(sym=False)
    F.add(cap(body, C, LINE_M, lambda a, e, q: .0036 + .002 * ramp(e, 0, 30)))
    z0 = body.H(0, 0, .056)[2]
    uv = flow_pole(body, vec(0, .4, .9))
    tilt = lambda P: z0 - (P[:, 1] - body.E[1]) * .16
    hair = finish(body, F, 750, C, uv, False, clips=[lambda P: tilt(P) + .006 - P[:, 2]])
    h, E = body.hs, body.E
    G = Field()
    sec = [(z, .013, a, b, c, 2.15) for z, a, b, c in ((.020, .0835, .100, .101), (.060, .0830, .100, .100), (.105, .0800, .0975, .0965), (.136, .0775, .0950, .0935))]
    G.add(loft([(E[2] + z * h, E[1] + y * h, a * h, b * h, c * h, n) for z, y, a, b, c, n in sec], .004), 0)
    G.disp(lambda P: .0045 * h * np.exp(-(P[:, 0] / (.012 * h)) ** 2) * ramp(P[:, 2], E[2] + .118 * h, E[2] + .134 * h))
    V, T = carve(G, (axis((0, .09 * h, .004), half=True), np.arange(E[1] - .10 * h, E[1] + .125 * h, .004), np.arange(E[2] + .03 * h, E[2] + .15 * h, .004)), 260,
                 [lambda P: P[:, 2] - tilt(P)])
    V, T = sdf.mirror(V, T)
    N = G.normal(V)
    T = fix_winding(V, T, N)
    V2, T, N, src = rim(V, T, N, .003, .015)
    ao = 1 - .25 * np.exp(-((V2[:, 2] - tilt(V2) - .012) / .0022) ** 2)
    hat = Part(V2, T, N, 'C_headwear', np.repeat(ao[:, None], 3, 1)).weigh(body, 'head')
    return merge([hair, hat])


# ------------------------------------------------------------ wanita

LINE_F = [(0, 31), (20, 30), (36, 25), (48, 14), (58, 2), (67, -7), (76, -11), (86, -4), (92, 4), (104, 8), (118, 2), (132, -20), (150, -33), (180, -36)]


def sanggul(body):
    C = core(body)
    bun = vec(0, .118, .004)
    uv = flow_pole(body, vec(0, 1.0, -.05), 0, PERIOD)

    def thick(a, e, q):
        return .0062 + .0060 * ramp(e, 20, 70) + .003 * ramp(a, 60, 120) * ramp(e, -10, 25)
    F = Field(sym=False)
    F.add(cap(body, C, LINE_F, thick, soft=8, rough=.12))
    F.disp(clump(uv, .0011 * body.hs, 19))
    h = body.hs
    G = Field(sym=False)
    c = body.H(*bun)
    G.add(ell(c, (.0400 * h, .0330 * h, .0385 * h)), 0)

    def swirl(P):
        q = (P - c) / h
        r = np.hypot(q[:, 0], q[:, 2])
        return -.0022 * h * np.sin(np.arctan2(q[:, 2], q[:, 0]) * 2 + r * 330) * ramp(r, .002, .012)
    G.disp(swirl)
    F.add(lambda P: np.where(((P - c) ** 2).sum(1) < (.065 * h) ** 2, G(P), sdf.BIG), .004)
    L = [(s * a, 26, s * (a + 9), e, .0060, .0060, .0030, .002, s * b) for s in (1, -1) for a, e, b in ((50, -24, 6), (58, -34, 4))]
    return merge([finish(body, F, 1300, C, uv, False, y=(-.13, .175)), locks(body, C, L, 4)])


def sebahu(body, end0=-.158, poni=False, tris=1300):
    C = core(body)
    h = body.hs
    line = [(0, 37), (8, 35), (18, 30), (30, 22), (42, 11), (54, -2), (64, -8), (74, -8), (84, -2), (96, -6), (120, -10), (180, -30)]
    F = Field(sym=False)
    F.add(cap(body, C, line, lambda a, e, q: (.0075 + .0085 * ramp(e, 5, 60)) * (1 - .62 * np.exp(-(q[:, 0] / .0042) ** 2) * ramp(q[:, 1], .05, .01)), soft=6, rough=.12))
    rnd = np.random.RandomState(7)
    for i, a in enumerate(np.arange(60, 301, 9.6)):
        t = np.radians(a)
        s, c = np.sin(t), -np.cos(t)
        near = ramp(abs(a - 180), 96, 60)
        j = rnd.uniform(-1, 1, 4)
        at = lambda rx, ry, z: body.H(rx * s, .014 + ry * c, z)
        end = end0 + .003 * j[0] + .010 * (1 - near)
        z4, z3 = end + .043, (end + .043 - .005) * .5
        pts = [at(.050, .062, .088), at(.0745, .092, .045), at(.0830, .099, -.005), at(.0860 + .001 * j[1], .100, z3), at(.0880, .099 + .002 * j[2], z4), at(.0790, .088, end)]
        F.add(chain(pts, np.array([.008, .0115, .0130, .0140, .0135, .0050]) * h, .004), .0090)
    uv0 = flow_pole(body, vec(0, .15, 1), 0, PERIOD)

    def uv(P):
        q = (P - body.H(0, .014, 0)) / h
        return np.stack([np.arctan2(q[:, 0], -q[:, 1]) / (2 * np.pi) * PERIOD, q[:, 2] * 8], 1)
    F.disp(clump(uv0, .0008 * h, 21))
    main = finish(body, F, tris, C, uv, False, x=.115, z=(-.18, .15), y=(-.13, .15), hh=.0034)
    # helai bebas: ujung bawah tak rata, juntaian di sisi wajah, belahan/poni
    L = []
    for i, a in enumerate(np.linspace(52, 308, 21)):
        t = np.radians(a)
        q = rnd.uniform(-1, 1, 5)
        o = vec(np.sin(t), -np.cos(t), 0)
        zz = np.linspace(-.035 - .02 * abs(q[0]), end0 - .010 + .012 * q[1], 6)
        rx = np.interp(zz, [end0, end0 + .043, -.03], [.0850, .0985, .0945]) + .0015 * q[2] + .004 * np.linspace(0, 1, 6) ** 3 * q[3]
        S = np.array([body.H(o[0] * r, .014 + o[1] * (r + .011), z) for r, z in zip(rx, zz)])
        L.append((S, np.tile(unit(o + vec(0, 0, .1)), (6, 1)), .0115 * h))
    free = ribbons(L, 8).weigh(body, 'skin')
    if poni:
        rows = [(a * .55, 60, a + 2, 8 + 3 * np.cos(a * 1.7), .0135, .0165, .0055, .006, 0) for a in np.linspace(-50, 50, 13)]
    else:
        rows = [(s * 3, 62, s * a, e, .0110, .0160, .0100, .003, s * b) for s in (1, -1) for a, e, b in ((40, 14, 3), (52, 0, 6), (60, -18, 8))]
    return merge([main, free, locks(body, C, rows, 9)])


def bob(body):
    """Rambut sebahu pendek berponi (anak dan remaja)."""
    return sebahu(body, -.104, True, 1050)


def hijab(body):
    C = core(body)
    h, s, J, E = body.hs, body.s, body.J, body.E
    F = Field()
    F.add(lambda P: C(P) - .0085 * h)
    F.add(ell(body.H(0, .020, .030), (.0845 * h, .1010 * h, .0880 * h)), .02)
    z = lambda v: E[2] + v * h
    nk = J['neck']
    F.add(ell(body.H(0, .014, -.014), (.0945 * h, .0800 * h, .0560 * h)), .02)              # menutup telinga
    F.add(loft([(z(-.025), .018, .070 * h, .050 * h, .0920 * h, 2.1), (z(-.075), .000, .068 * h, .072 * h, .090 * h, 2.1), (z(-.118), .006, .072 * h, .074 * h, .085 * h, 2.1), (nk[2] + .025 * s, .016, .086 * s, .076 * s, .086 * s, 2.1),
                (nk[2] - .025 * s, .018, .125 * s, .092 * s, .100 * s, 2.2), (nk[2] - .080 * s, .014, .172 * s, .118 * s, .122 * s, 2.4), (nk[2] - .150 * s, .012, .176 * s, .137 * s, .130 * s, 2.4),
                (nk[2] - .30 * s, .010, .172 * s, .142 * s, .126 * s, 2.4)], .02), .030)
    baju = top_field(body, .004, .70, .505, .006, 1.02)      # selalu di atas tunik
    F.add(lambda P: baju(P) - .0085, .02)

    def d(P):                                                # lipatan melingkar dari dagu ke bahu
        q = P - vec(0, -.02, nk[2] + .06 * s)
        r = np.linalg.norm(q * [.75, 1, 1.0], axis=1)
        w = .8 * ramp(P[:, 2], z(-.070), z(-.125))
        th = np.arctan2(P[:, 0], -P[:, 1])
        return -w * (.0028 * np.sin(r * 185 + 1.5 * np.cos(th * 2)) + .0028 * np.sin(th * 9) * ramp(P[:, 2], nk[2], nk[2] - .12 * s))
    F.disp(d)

    def face(P):
        q = (P - E) / h
        k = np.sqrt((q[:, 0] / .0555) ** 2 + ((q[:, 2] + .0200) / np.where(q[:, 2] > -.02, .0800, .0830)) ** 2)
        return np.where(q[:, 1] < -.010, (k - 1) * .055, 1.0)

    def hem(P):
        q = (P - nk - vec(0, -.01, .02 * s)) / s                 # tepi membulat dari leher, lebih panjang di depan
        r = np.linalg.norm(q * [1.0, .55, 1.0], axis=1)
        th = np.arctan2(np.abs(P[:, 0]), -P[:, 1])
        return np.where(P[:, 2] > nk[2], 1.0, .198 + .040 * ramp(th, 1.1, 0) - r)
    grid = (axis((0, .20 * s, .0050), half=True), np.arange(-.20, .17, .0045), np.arange(nk[2] - .27 * s, z(.142), .0045))
    V, T = carve(F, grid, 680, [face, hem])
    V, T = sdf.mirror(V, T)
    N = F.normal(V)
    T = fix_winding(V, T, N)
    ao = F.ao(V, N, .75)
    V2, T, N, src = rim(V, T, N, .0042, .007)
    col = np.repeat(ao[src][:, None], 3, 1)
    col[len(V):] *= .75
    p = Part(V2, T, N, 'C_headwear', col)
    p.W = rig.weights(body, V, 'sleeve')[src]
    # ciput: pita dalaman di dahi
    G = Field()
    G.add(lambda P: C(P) - .0035 * h)

    def band(P):
        q = (P - E) / h
        k = np.sqrt((q[:, 0] / .0555) ** 2 + ((q[:, 2] + .0200) / .0800) ** 2)
        k2 = np.sqrt((q[:, 0] / .0530) ** 2 + ((q[:, 2] + .0200) / .0735) ** 2)
        return np.where((q[:, 1] < 0) & (q[:, 2] > .015), np.minimum(k2 - 1, 1.14 - k), -1.0)
    V, T = carve(G, (axis((0, .07 * h, .003), half=True), np.arange(E[1] - .11 * h, E[1], .003), np.arange(z(.005), z(.085), .003)), 90, [band])
    V, T = sdf.mirror(V, T)
    N = G.normal(V)
    q = Part(V, fix_winding(V, T, N), N, 'C_headwear', np.full((len(V), 3), .55)).weigh(body, 'head')
    return merge([p, q])


# ------------------------------------------------------------ gaya tambahan

def cepak(body):
    """Potongan anak: pendek, depan sedikit berantakan."""
    C = core(body)
    line = [(a, e + (3 if a < 60 else 0)) for a, e in LINE_M]
    uv = flow_pole(body, vec(-.12, .40, .90), .35)
    F = Field(sym=False)
    F.add(cap(body, C, line, lambda a, e, q: .0040 + .0075 * ramp(e, 15, 60)))
    F.disp(clump(uv, .0010 * body.hs, 17))
    L = fringe(line, -48, 48, 12, 8, 26, 7, .0125, .0095, 13, tip=.0070, lift=.003) + napes(line, 15, n=8, thick=.0045) + crown(16, 10, tip=.0165)
    return merge([finish(body, F, 720, C, uv, False), locks(body, C, L, 12)])


def poni(body):
    """Remaja: lapisan atas tebal, poni menyamping jatuh ke dahi."""
    C = core(body)
    uv = flow_pole(body, vec(.30, .25, .90), .25)
    F = Field(sym=False)
    F.add(cap(body, C, LINE_M, lambda a, e, q: .0060 + .0120 * ramp(e, 8, 60)))
    F.disp(clump(uv, .0013 * body.hs, 15))
    r = np.random.RandomState(21)
    L = []
    for i, a in enumerate(np.linspace(-58, 44, 13)):
        j = r.uniform(-1, 1, 4)
        L.append((26 + a * .35, 66 + 3 * j[0], a, 11 + 5 * j[1] - 6 * ramp(abs(a + 5), 25, 55), .0150 * (1 + .15 * j[2]), .0170, .0065, .006, -7))
    for s in (1, -1):
        for a, e in ((60, -8), (68, -17), (76, -20), (92, 0), (103, -4)):
            j = r.uniform(-1, 1, 3)
            L.append((s * (a - 8), 34, s * (a + 2 * j[0]), e + 3 * j[1], .0125, .0125, .0060, .002, 0))
    L += napes(LINE_M, 23, n=5, a0=118, thick=.0080, down=9, tip=.0030) + crown(24, 9, w=.015, base=.0165, tip=.0178)
    return merge([finish(body, F, 700, C, uv, False), locks(body, C, L, 22)])


LINE_OLD = [(0, 64), (14, 60), (26, 47), (40, 41), (52, 29), (62, 12), (71, -6), (84, -12), (90, 0), (100, 9), (116, 3), (130, -18), (150, -34), (180, -38)]


def tipis(body):
    """Lansia: garis rambut mundur, helai tipis tersisir ke belakang."""
    C = core(body)
    uv = flow_pole(body, vec(0, -.2, .95), .1)
    F = Field(sym=False)
    F.add(cap(body, C, LINE_OLD, lambda a, e, q: .0042 + .0010 * ramp(e, 50, 20), soft=9))
    F.disp(clump(uv, .0005 * body.hs, 23))
    r = np.random.RandomState(31)
    L = napes(LINE_OLD, 33, n=9, a0=58, w=.0095, thick=.0048)
    for a in np.linspace(-46, 46, 9):                      # sisiran jarang di atas dahi
        j = r.uniform(-1, 1, 2)
        L.append((a, edge(LINE_OLD, a) - 4 + 2 * j[0], a * 1.5, 80, .0070, .0012, .0058, .001, 0))
    return merge([finish(body, F, 800, C, uv, False), locks(body, C, L, 32)])


def slick(body, pole, tris, thick=.0062):
    """Dasar rambut tersisir licin ke satu ikatan."""
    C = core(body)
    uv = flow_pole(body, pole, 0, PERIOD)
    F = Field(sym=False)
    F.add(cap(body, C, LINE_F, lambda a, e, q: thick + .0050 * ramp(e, 20, 70), soft=7, rough=.12))
    F.disp(clump(uv, .0010 * body.hs, 19))
    return C, finish(body, F, tris, C, uv, False)


def ekor_kuda(body):
    C, base = slick(body, vec(0, .92, .38), 780)
    t = tail(body, [(0, .098, .052), (0, .126, .060), (0, .148, .030), (0, .150, -.025), (0, .140, -.080), (0, .126, -.128)], [.0125, .0195, .0250, .0240, .0170, .0035], 41, tris=340, n=8, w=.0100)
    L = [(s * 12, 56, s * a, e, .0100, .0120, .0060, .005, s * b) for s in (1, -1) for a, e, b in ((34, 13, 4), (47, 2, 7), (57, -16, 8), (62, -30, 7))]
    return merge([base, t, locks(body, C, L, 42)])


def kuncir_dua(body):
    C, base = slick(body, vec(.0, .25, .95), 760)
    P = [(.070, .040, .030), (.092, .046, .034), (.106, .046, .005), (.106, .040, -.038), (.098, .032, -.078)]
    t = tail(body, P, [.0110, .0175, .0215, .0180, .0035], 51, tris=230, n=6, w=.0095, band=.0120)
    rows = [(a * .55, 60, a + 1.5, 10 + 3 * np.cos(a * 1.9), .0130, .0135, .0050, .005, 0) for a in np.linspace(-46, 46, 12)]
    rows += [(s * 44, 30, s * (57 + 3 * i), -12 - 10 * i, .0065, .0070, .0035, .002, s * 3) for s in (1, -1) for i in (0, 1)]
    return merge([base, t, t.mirrored(), locks(body, C, rows, 52)])


STYLES = {'cepak': cepak, 'poni': poni, 'tipis': tipis, 'ekor_kuda': ekor_kuda, 'kuncir_dua': kuncir_dua, 'bob': bob, 'pendek': pendek, 'belah_samping': belah_samping, 'peci': peci, 'sebahu': sebahu, 'sanggul': sanggul, 'hijab': hijab}


def strands(n=128):
    """Tekstur helai abu-abu; pojok (0,0) putih untuk alis."""
    rnd = np.random.RandomState(3)
    A = np.zeros((n, n))
    y = np.arange(n) / n
    for f, w in ((5, .5), (11, .8), (23, 1.0), (41, .9)):
        a, p, q = rnd.uniform(.5, 1, 3), rnd.uniform(0, 6.28, 3), rnd.uniform(.05, .35, 3)
        for i in range(3):
            k = f + i * 2
            A += w * a[i] * np.sin(2 * np.pi * k * y[None, :] + p[i] + q[i] * np.sin(2 * np.pi * (y[:, None] + p[i])) * 2)
    A = (A - A.min()) / (A.max() - A.min())
    A = .34 + .66 * A ** 1.3
    A[:2, :2] = A[-2:, :2] = A[:2, -2:] = A[-2:, -2:] = .66      # alis dan kumis
    return A
