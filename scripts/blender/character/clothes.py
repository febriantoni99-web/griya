"""Pakaian dan alas kaki modular. Tiap gaya = fungsi(body) -> Part. Permukaan luar + lipatan tepi ke dalam (ketebalan)."""
import bpy
import numpy as np
import sdf
from sdf import Field, axis, cone, chain, ell, loft, ramp, smin, unit, vec
from anatomy import SOLE
from parts import Part, carve, fix_winding, geo_normals, grid_part, merge
import rig

TILE = 0.24      # meter per ubin motif


# ------------------------------------------------------------ alat

def rim(V, T, N, thick=0.0035, depth=0.022):
    """Tepi terbuka dilipat ke dalam sehingga kain tampak tebal. Mengembalikan (V, T, N, asal)."""
    E = sdf.boundary_edges(T)
    if not len(E):
        return V, T, N, np.arange(len(V))
    ids, inv = np.unique(E, return_inverse=True)
    inv = inv.reshape(-1, 2)
    n = len(ids)
    # arah masuk = menjauhi tepi, sejajar permukaan
    tang = np.zeros((n, 3))
    d = V[E[:, 1]] - V[E[:, 0]]
    np.add.at(tang, inv[:, 0], d)
    np.add.at(tang, inv[:, 1], d)
    tang /= np.maximum(np.linalg.norm(tang, axis=1), 1e-9)[:, None]
    into = np.cross(N[ids], tang)
    P0, P1 = V[ids], V[ids] - N[ids] * thick + into * 0.0008
    P2 = P1 + into * depth - N[ids] * 0.0015
    o = len(V)
    a, b = inv[:, 0], inv[:, 1]
    blk = lambda i: o + i * n
    q = lambda i, j: np.concatenate([np.stack([blk(i) + b, blk(i) + a, blk(j) + a], 1), np.stack([blk(i) + b, blk(j) + a, blk(j) + b], 1)])
    V2 = np.vstack([V, P0, P1, P1, P2])
    N2 = np.vstack([N, -into, -into, -N[ids], -N[ids]])
    return V2, np.vstack([T, q(0, 1), q(2, 3)]), N2, np.concatenate([np.arange(o), ids, ids, ids, ids])


def garment(body, F, grid, tris, clips, mat, mode, sym=True, amt=0.55, uv=None, context=None, thick=0.0035):
    V, T = carve(F, grid, tris // 2 if sym else tris, clips, half=sym)
    if sym:
        V, T = sdf.mirror(V, T)
    N = F.normal(V)
    T = fix_winding(V, T, N)
    ao = F.ao(V, N, amt)
    V2, T, N, src = rim(V, T, N, thick)
    C = np.repeat(ao[src][:, None], 3, 1)
    C[len(V):] *= 0.72
    W = rig.weights(body, V, mode)[src]
    p = Part(V2, T, N, mat, C, None, W)
    return unwrap(body, p) if uv else p


def on_arm(body, P):
    """Titik milik lengan, bukan sisi perut atau rok yang kebetulan dekat lengan."""
    J, s = body.J, body.s
    Q = np.abs(P) * [1, 0, 0] + P * [0, 1, 1]
    el, wr = J['forearm'], J['hand']
    d = np.minimum(rig.seg_dist(Q, J['upper_arm'], el), rig.seg_dist(Q, el, wr + unit(wr - el) * .1))
    return (d < .115 * s) & (d < body.torso[0](Q) + .020 * s)


def unwrap(body, p):
    """UV meter/TILE: torso silindris, lengan mengikuti sumbu lengan. Vertex digandakan pada jahitan."""
    J, s = body.J, body.s
    cen = p.V[p.T].mean(1)
    a = unit(J['forearm'] - J['upper_arm'])
    arm = (np.abs(cen) - J['upper_arm']) @ a > 0.035 * s
    arm &= (np.abs(cen[:, 0]) > 0.17 * s) & on_arm(body, cen)
    key = np.where(arm, np.where(cen[:, 0] > 0, 1, 2), 0)
    P = p.V[p.T]
    th = np.arctan2(P[..., 0], -(P[..., 1] - 0.01))
    th = np.where((th - th[:, :1]) > np.pi, th - 2 * np.pi, np.where((th - th[:, :1]) < -np.pi, th + 2 * np.pi, th))
    U = np.stack([th * 0.165 * s, P[..., 2]], -1)
    Q = P * np.where(cen[:, 0] > 0, 1, -1)[:, None, None] ** np.array([1, 0, 0])
    out = unit(np.cross(a, vec(0, 1, 0)))
    R = Q - J['upper_arm']
    ph = np.arctan2(R[..., 1], R @ out)
    ph = np.where((ph - ph[:, :1]) > np.pi, ph - 2 * np.pi, np.where((ph - ph[:, :1]) < -np.pi, ph + 2 * np.pi, ph))
    U2 = np.stack([ph * 0.062 * s, -(R @ a)], -1)
    U = np.where(arm[:, None, None], U2, U) / TILE
    corner = np.concatenate([p.T.reshape(-1, 1), np.repeat(key, 3)[:, None], np.round(U.reshape(-1, 2) * 2048).astype(int)], 1)
    uq, first, inv = np.unique(corner, axis=0, return_index=True, return_inverse=True)
    i = uq[:, 0]
    return Part(p.V[i], inv.reshape(-1, 3), p.N[i], p.M, p.C[i], U.reshape(-1, 2)[first], p.W[i])


def folds(body, amp, areas):
    """Kerutan: gelombang miring yang memudar di luar tiap daerah. areas = (pusat, radius, arah, panjang gelombang, bobot)."""
    def fn(P):
        d = np.zeros(len(P))
        for c, r, k, wl, w in areas:
            q = P - np.array(c)
            f = np.exp(-(q ** 2).sum(1) / r ** 2)
            ph = q @ unit(k) / wl * 2 * np.pi + 1.6 * np.sin(q @ vec(9, 17, 13)) + 0.8 * np.sin(q @ vec(-31, 11, 23))
            d += f * w * (np.sin(ph) + 0.35 * np.sin(2.1 * ph + 1))
        return amp * d
    return fn


def grid_for(body, x, z0, z1, h=0.0062, y=0.20, half=True):
    s = body.s
    return (axis((0, x, h), half=True) if half else np.linspace(-x, x, int(2 * x / h)), np.linspace(-y, y, int(2 * y / h)), np.linspace(z0, z1, int((z1 - z0) / h)))


# ------------------------------------------------------------ atasan

def top_field(body, ease=0.0, hem=0.84, sleeve=0.20, flare=0.012, boxy=1.0):
    """Baju: tubuh digembungkan + potongan jatuh lurus dari dada + lengan longgar."""
    s, J, p = body.s, body.J, body.p
    F = Field()
    z = lambda v: SOLE + (v - SOLE) * s
    S = {round((q[0] - SOLE) / s + SOLE, 3): q for q in body._torso_sections()}
    keys = sorted(S)
    rows = []
    chest = S[1.28]
    big = [max(q[i] for q in S.values()) for i in (2, 3)] if p['belly'] > .15 else (0, 0)       # kain jatuh dari perut, tidak menekuk ke bawahnya
    for k in keys:
        if k < hem - 0.08:
            continue
        zz, cy, rx, rf, rb, n = S[k]
        if k < .92:                      # di bawah pinggul baju jatuh lurus
            rx, rf, rb = (max(a, b) for a, b in zip((rx, rf, rb), S[.92][2:5]))
        if k <= 1.05:
            rx, rf = max(rx, big[0] * .99), max(rf, big[1] * .95)
        d = 0.014 + ease + (0.014 if body.male else 0.010) * ramp(k, 1.12, .98)
        if k <= 1.28:
            m = boxy * (1.0 if body.male else 0.965)
            hip = S[0.92][2] + 0.024
            hang = chest[2] * m + 0.006 + (hip - chest[2] * m - 0.006) * ramp(k, 1.28, .92) if body.male else 0
            rx, rf, rb = max(rx + d, chest[2] * m + 0.004, hang), max(rf + d, chest[3] * m + 0.004), max(rb + d, chest[4] * m - 0.004)
        else:
            rx, rf, rb = rx + d, rf + d, rb + d
        rows.append((zz, cy, rx, rf, rb, n))
    low = list(rows[0])
    low[0] = z(hem - 0.10)
    rows = [tuple(low)] + [q for q in rows if q[0] > low[0] + 0.03]
    F.add(loft(rows, 0.01), 0)
    if p['bust']:
        b = p['bust']
        F.add(ell((0.066 * s, -0.070 * s, z(1.262)), ((0.060 * b + .012) * s, (0.054 * b + .013) * s, (0.066 * b + .012) * s)), 0.055)
    # pinggul dan pangkal paha: selalu di luar celana
    hp, kn, lq = J['thigh'], J['shin'], p['limb'] * s
    F.add(cone(hp + vec(-.002, 0, .03 * s), hp + (kn - hp) * .30, .088 * lq + .021, .080 * lq + .022), 0.030)
    F.add(cone(J['neck'] + vec(0.004, 0.018, 0.026 * s), J['upper_arm'] + vec(-0.028, 0.005, -0.013 * s), 0.050 * s, 0.043 * s), 0.040)
    sh, el, wr = J['upper_arm'], J['forearm'], J['hand']
    a, b_ = unit(el - sh), unit(wr - el)
    q = p['limb'] * s * (1.0 if body.male else 0.88)
    end = sleeve * s
    F.add(ell(sh + a * 0.048 * s - vec(.004, 0, 0) * s, np.array([0.048, 0.054, 0.070]) * q), 0.045)
    if sleeve < 0.30:
        F.add(cone(sh + a * .022 * s, sh + a * (end + 0.03), 0.046 * q, (0.054 + flare) * q), 0.045)
    else:
        F.add(chain([sh + a * .022 * s, sh + a * .16 * s, el, el + b_ * .13 * s, wr + b_ * .04], np.array([.049, .054, .055, .052, .044 + flare]) * q, 0.02), 0.040)
    return F


def top_clips(body, hem, sleeve, neck):
    s, J = body.s, body.J
    sh, el, wr = J['upper_arm'], J['forearm'], J['hand']
    a, b = unit(el - sh), unit(wr - el)
    lu = np.linalg.norm(el - sh)
    zh = SOLE + (hem - SOLE) * s
    cx, cy, rx, ry, vz = neck

    def sl(P):
        t = (P - sh) @ a if sleeve * s < lu else (P - el) @ b + lu
        return np.where((P[:, 0] > 0.200 * s) & on_arm(body, P), sleeve * s - t, 1.0)

    def nk(P):
        k = np.sqrt((P[:, 0] / rx) ** 2 + ((P[:, 1] - cy) / ry) ** 2)
        return np.where(P[:, 2] > J['neck'][2] - vz, (k - 1) * min(rx, ry), 1.0)
    return [lambda P: P[:, 2] - zh, sl, nk]


def top(body, hem, sleeve, neck, tris, ease=0.0, flare=0.012, uv=None, boxy=1.0, amp=0.0016, h=0.0062):
    s, J = body.s, body.J
    F = top_field(body, ease, hem, sleeve, flare, boxy)
    sh, el = J['upper_arm'], J['forearm']
    ar = [((0.13 * s, -0.09, 1.02 * s), 0.12, (.35, 0, 1), .060, 1.0), ((0.10 * s, 0.09, 1.04 * s), 0.13, (-.3, 0, 1), .055, 1.2),
          ((0.17 * s, -0.05, 1.27 * s), 0.07, (1, .2, .55), .038, 1.1), (sh + (el - sh) * .55, 0.07, (.8, 0, -.5), .040, 1.0)]
    if sleeve > .3:
        ar += [(el, 0.085, (.55, .1, -.8), .036, 1.8), (el + unit(J['hand'] - el) * .15, .07, (.5, 0, -.8), .040, .9)]
    F.disp(folds(body, amp, ar))
    x = (0.215 + sleeve * 0.62 + 0.05) * s if sleeve > .3 else 0.375 * s
    z = lambda v: SOLE + (v - SOLE) * s
    return F, garment(body, F, grid_for(body, x, z(hem) - .02, z(1.50), h), tris, top_clips(body, hem, sleeve, neck), 'C_top', 'sleeve', uv=uv)


def on_field(F, x, z, y0=-0.24):
    O = np.stack([x, np.full(len(x), y0), z], 1)
    hit = F.ray(O, vec(0, 1, 0), far=0.4)
    return hit, F.normal(hit)


def placket(body, F, z0, z1, w=0.0145, buttons=6, off=0.0016):
    """Lajur kancing depan + kancing."""
    zs = np.linspace(z0, z1, 12)
    xs = np.array([-w - .0004, -w, 0, w, w + .0004])
    P, N = [], []
    for z in zs:
        h, n = on_field(F, xs, np.full(5, z))
        lift = np.array([-.0012, off, off + .0004, off, -.0012])
        P.append(h + n * lift[:, None])
        N.append(n)
    out = [grid_part(np.array(P), None, 'C_top')]
    out[0].C *= 0.93
    c, n = on_field(F, np.zeros(buttons), np.linspace(z0 + .07, z1 - .035, buttons))
    for q, m in zip(c, n):
        t = np.arange(8) / 8 * 2 * np.pi
        s = unit(np.cross(m, vec(0, 0, 1)))
        u = np.cross(s, m)
        r = lambda rad, up: np.array([q + (s * np.cos(k) + u * np.sin(k)) * rad + m * up for k in t])
        b = grid_part(np.stack([r(.0056, off + .0002), r(.0052, off + .0024), r(.0040, off + .0028), r(1e-5, off + .0020)]), None, 'C_top', closed=True)
        b.C *= 0.62
        out.append(b)
    return out


def neck_loop(body, F, neck, a0, a1, n, dr=0.0):
    """Titik garis leher pada permukaan baju, sudut 0 = depan, + ke kiri."""
    cx, cy, rx, ry, _ = neck
    th = np.radians(np.linspace(a0, a1, n))
    x, y = (rx + dr) * np.sin(th), cy - (ry + dr) * np.cos(th)
    hit = F.ray(np.stack([x, y, np.full(n, body.J['neck'][2] + .10)], 1), vec(0, 0, -1), far=0.4)
    return hit, np.stack([np.sin(th), -np.cos(th), 0 * th], 1)


def collar(body, F, neck, gap=7, stand=0.030, fall=0.040, point=0.026):
    """Kerah kemeja: kaki kerah lalu lipatan jatuh, runcing di depan."""
    n = 33
    base, out = neck_loop(body, F, neck, gap, 360 - gap, n)
    t = np.abs(np.linspace(-1, 1, n))                       # 1 di depan
    s = body.s
    st = stand * s * (1 - .30 * t ** 3)
    fl = (fall + point * np.clip((t - .62) / .38, 0, 1) ** 1.5) * s
    up = vec(0, 0, 1)
    lean = -0.10 * st[:, None] * out
    rows = [base - up * .004, base + up * st[:, None] + lean, base + up * (st + .0035)[:, None] + lean + out * .004,
            base + up * (st - .001)[:, None] + lean + out * .0085]
    d = rows[3] + up * -(fl * .55)[:, None] + out * (.0075 + .004 * t[:, None])
    e = rows[3] + up * -fl[:, None] + out * (.0130 + .013 * t[:, None] ** 2)
    side = np.sign(np.linspace(1, -1, n))
    e[:, 0] += side * np.clip((t - .7) / .3, 0, 1) * .010
    rows += [d, e, e - out * .0030, d - out * .0030]
    P = np.array(rows)
    for i in (4, 5):                                        # jangan menembus baju
        v = F(P[i])
        P[i] += F.normal(P[i]) * np.maximum(.0045 - v, 0)[:, None]
    P[6], P[7] = P[5] - F.normal(P[5]) * .0028, P[4] - F.normal(P[4]) * .0022
    p = grid_part(P[:6], None, 'C_top', face=(0, 0, 1))
    m = np.repeat(np.array([.72, .86, 1, 1, 1, .98])[:, None], n, 1)
    p.C = np.repeat(m.reshape(-1)[:, None], 3, 1)
    # normal ke luar pada bagian jatuh
    q = grid_part(P[4:8][[1, 2, 3]], None, 'C_top')
    q.C *= .7
    return [p, q]


def neckband(body, F, neck, w=0.013, thick=0.0028, a=(0, 360), tint=.9):
    n = 36
    base, out = neck_loop(body, F, neck, a[0], a[1], n + 1, dr=0.0)
    outer, _ = neck_loop(body, F, neck, a[0], a[1], n + 1, dr=w)
    N1, N0 = F.normal(outer), F.normal(base)
    P = np.array([base - out * .001 - vec(0, 0, .006), base + N0 * thick, (base + outer) / 2 + N0 * thick * 1.35, outer + N1 * thick * 1.05, outer + N1 * -.001])
    for i in (1, 2, 3):                                      # selalu di atas permukaan baju
        P[i] += F.normal(P[i]) * np.maximum(max(thick, .0042) * (1.0 if i < 3 else .85) - F(P[i]), 0)[:, None]
    p = grid_part(P, None, 'C_top', face=(0, 0, 1))
    p.C *= tint
    return [p]


def dress(body, parts, mode='sleeve'):
    """Pasang bobot pada hiasan (kerah, kancing)."""
    for p in parts:
        p.weigh(body, mode)
    return parts


def m_neck(body, front=0.0, w=1.0):
    s = body.s
    k = 1.0 if body.male else .90
    return (0, body.J['neck'][1] - .008 - front * .5, .073 * s ** .7 * k * w * max(1, body.p['neck']), (.070 * k * s ** -.3 * max(1, body.p['neck']) + front * .5) * s, .16)


def kaos(body):
    nk = m_neck(body, .006)
    F, g = top(body, .860 if body.male else .87, .195 if body.male else .165, nk, 1500 if body.male else 950, boxy=1.0 if body.male else .97)
    return merge([g] + dress(body, neckband(body, F, nk)))


def kemeja_batik(body):
    nk = m_neck(body, -.002, .98)
    F, g = top(body, .835, .215, nk, 1450, ease=.004, flare=.016, uv=True, boxy=1.03, amp=.0012)
    z = lambda v: SOLE + (v - SOLE) * body.s
    front = neck_loop(body, F, nk, 0, 1, 2)[0][0]
    d = placket(body, F, z(.837), front[2] + .004) + collar(body, F, nk)
    return merge([g] + dress(body, d))


def kemeja(body, saku=True):
    """Kemeja polos lengan pendek: kerah, kancing, saku."""
    nk = m_neck(body, -.002, .98)
    F, g = top(body, .845, .205, nk, 1150, ease=.003, flare=.016, boxy=1.02 if body.male else .99, amp=.0012)
    z = lambda v: SOLE + (v - SOLE) * body.s
    front = neck_loop(body, F, nk, 0, 1, 2)[0][0]
    d = placket(body, F, z(.847), front[2] + .004) + collar(body, F, nk)
    if saku:
        d.append(patch(body, F, .072, 1.235, .036, .040))
    return merge([g] + dress(body, d))


def patch(body, F, x, z, w, h, off=.0018, mat='C_top'):
    """Saku/tempelan di dada kiri karakter; w dan h setengah ukuran."""
    s = body.s
    xs, zs = np.array([-1.01, -1, 0, 1, 1.01]) * w * s + x * s, SOLE + (z - SOLE + np.array([1.01, 1, .86, -.75, -1, -1.01]) * h) * s
    P = []
    for i, zz in enumerate(zs):
        hit, n = on_field(F, xs * (1 if i < 4 else 1) + 0 * xs, np.full(5, zz))
        up = np.array([-.001, off, off, off, -.001]) if 0 < i < 5 else np.full(5, -.001)
        P.append(hit + n * up[:, None])
    p = grid_part(np.array(P), None, mat)
    p.C *= .92
    return p


def recolor(p, old, new):
    p.M = np.where(p.M == old, new, p.M)
    return p


def seragam_sd(body):
    """Kemeja putih SD dengan dasi merah; warnanya tetap (material C_seragam dan C_merah)."""
    p = recolor(kemeja(body), 'C_top', 'C_seragam')
    s = body.s
    nk = m_neck(body, -.002, .98)
    F = top_field(body, .003, .845, .205, .016, 1.02 if body.male else .99)
    z0 = neck_loop(body, F, nk, 0, 1, 2)[0][0][2] + .012 * s
    zs = z0 - np.array([0, .012, .030, .036, .090, .150, .178]) * s
    w = np.array([.012, .016, .011, .012, .020, .024, .001]) * s
    P = []
    for zz, ww, up in zip(zs, w, (.012, .017, .013, .0085, .0065, .0065, .0055)):
        hit, n = on_field(F, np.array([-1, 0, 1]) * ww, np.full(3, zz))
        P.append(hit + n * np.array([up - .002, up + .001, up - .002])[:, None])
    t = grid_part(np.array(P), None, 'C_merah')
    return merge([p] + dress(body, [t]))


def kebaya(body):
    """Kebaya sederhana: lengan panjang, garis leher depan rendah, tepi berbordir."""
    nk = m_neck(body, .034, 1.02)
    F, g = top(body, .80, .500, nk, 1250, ease=.001, flare=.010, boxy=.97, amp=.0013)
    z = lambda v: SOLE + (v - SOLE) * body.s
    front = neck_loop(body, F, nk, 0, 1, 2)[0][0]
    d = neckband(body, F, nk, .020, .0066, tint=.80) + placket(body, F, z(.803), front[2] - .012, w=.019, buttons=4)
    return merge([g] + dress(body, d))


def daster(body):
    """Terusan rumah longgar sampai betis; dipasangkan dengan bawahan celana_pendek."""
    s = body.s
    nk = m_neck(body, .018, 1.12)
    F = top_field(body, .004, .84, .180, .030, 1.02)
    S = {round((q[0] - SOLE) / s + SOLE, 3): q for q in body._torso_sections()}[.92]
    z = lambda v: SOLE + (v - SOLE) * s
    rows = [(z(v), S[1], S[2] + a * s, S[3] + b * s, S[4] + b * s, 2.15) for v, a, b in ((.28, .070, .085), (.55, .052, .062), (.78, .036, .040), (.92, .027, .030), (1.02, .012, .018))]
    F.add(loft(rows, .01), .03)
    th = lambda P: np.arctan2(P[:, 0], -P[:, 1])
    F.disp(lambda P: ramp(P[:, 2], .95 * s, .36 * s) * (.0095 * np.sin(th(P) * 7 + 1.3 * np.sin(P[:, 2] * 5)) + .003 * np.sin(th(P) * 13 + 1)))
    F.disp(folds(body, .0013, [((.12 * s, -.09, 1.05 * s), .12, (.35, 0, 1), .06, 1.0), ((.10 * s, .09, 1.06 * s), .13, (-.3, 0, 1), .055, 1.0)]))
    g = garment(body, F, grid_for(body, .385 * s, z(.36) - .02, z(1.50), .0068, .26), 1700, top_clips(body, .36, .180, nk), 'C_top', 'dress', uv=True)
    return merge([g] + dress(body, neckband(body, F, nk, .016, .0042, tint=.75)))


def celemek(body):
    """Kaos dengan celemek pedagang (material C_headwear)."""
    p = kaos(body)
    s = body.s
    F = top_field(body, 0, .56, .195, .012, 1.0)
    z = lambda v: SOLE + (v - SOLE) * s
    zs, w = np.array([1.262, 1.26, 1.20, 1.12, 1.06, .98, .90, .80, .70, .62, .618]), np.array([.078, .080, .084, .105, .140, .152, .156, .158, .160, .160, .160])
    P = []
    for v, ww in zip(zs, w):
        xs = np.linspace(-1, 1, 9) * ww * s
        hit, n = on_field(F, xs, np.full(9, z(v)))
        P.append(hit + n * (.0060 if v not in (zs[0], zs[-1]) else .001))
    ap = grid_part(np.array(P), None, 'C_headwear')
    q = patch(body, F, 0, .90, .085, .050, .0085, 'C_headwear')
    q.C *= .85
    out = [ap, q]
    for sg in (1, -1):                                       # tali leher
        t = np.linspace(0, 1, 6)
        x = sg * (.078 - .010 * t) * s
        zz = z(1.258) + (body.J['neck'][2] + .012 * s - z(1.258)) * t
        a, n = on_field(F, x - .007, zz)
        b, _ = on_field(F, x + .007, zz)
        out.append(grid_part(np.stack([a + n * .005, b + n * .005], 1), None, 'C_headwear'))
    return merge([p] + dress(body, out))


def blus(body):
    nk = m_neck(body, .012, 1.06)
    F, g = top(body, .86, .185, nk, 900, ease=.002, flare=.022, boxy=.99, amp=.0014)
    z = lambda v: SOLE + (v - SOLE) * body.s
    front = neck_loop(body, F, nk, 0, 1, 2)[0][0]
    return merge([g] + dress(body, neckband(body, F, nk, .016, tint=.96) + placket(body, F, z(.865), front[2] - .010, w=.011, buttons=6)))


def tunik(body):
    nk = m_neck(body, .0, .98)
    F, g = top(body, .70, .505, nk, 1150, ease=.004, flare=.006, uv=True, boxy=1.02)
    return merge([g] + dress(body, neckband(body, F, nk)))


# ------------------------------------------------------------ bawahan

def pants_field(body, knee, hem, zh, ease=0.012):
    s, J = body.s, body.J
    F = Field()
    rows = [(a, b, c + .008, d + .008, e + .009, n) for a, b, c, d, e, n in body._torso_sections() if a < 1.12 * s]
    F.add(loft(rows, 0.012), 0)
    hp, kn, an = J['thigh'], J['shin'], J['foot']
    q = body.p['limb'] * s
    end = kn + (an - kn) * (kn[2] - (zh - .05)) / (kn[2] - an[2]) if zh < kn[2] else hp + (kn - hp) * (hp[2] - zh + .05) / (hp[2] - kn[2])
    pts, rr = [hp + vec(-.002, 0, .02), hp + (kn - hp) * .35 + vec(0, -.004, 0)], [.088 * q + ease * .5, .077 * q + ease * .9]
    if zh < kn[2]:
        pts += [kn, end + vec(0, .004, 0)]
        rr += [knee * q, hem * q]
    else:
        pts += [end]
        rr += [hem * q]
    F.add(chain(pts, rr, .03), .030)
    if zh < kn[2]:
        t = body.fs                                          # kaki celana melewati tumit sepatu
        F.add(cone(vec(an[0], an[1] + .026 * t, zh - .03), vec(an[0], an[1] + .014 * t, zh + .075 * t), .0535 * t, .0500 * t), .03)
        F.add(ell(kn + (an - kn) * .30 + vec(.002, .020 * s, 0), (.053 * q, .054 * q, .11 * s)), .03)
        F.disp(folds(body, .0015, [(kn + vec(0, .03, 0), .10, (.25, .3, 1), .045, 1.0), (vec(an[0], 0, zh + .06), .075, (.2, .3, 1), .042, 1.5), (hp + vec(-.03, -.07, -.03), .07, (1, 0, .55), .045, 1.2)]))
    else:
        F.disp(folds(body, .0018, [(hp + vec(-.03, -.07, -.03), .07, (1, 0, .55), .045, 1.2), (end + vec(0, 0, .09), .08, (1, .4, .2), .06, 1.0)]))
    return F


def pants(body, knee, hem, zh, tris, ease=.012):
    s = body.s
    F = pants_field(body, knee, hem, zh, ease)
    zw = SOLE + (.922 - SOLE) * s
    return garment(body, F, grid_for(body, .27 * s, zh - .015, zw + .02, .0066), tris, [lambda P: P[:, 2] - zh, lambda P: zw - P[:, 2]], 'C_bottom', 'cloth')


def celana_panjang(body):
    return pants(body, .064 if body.male else .060, .072 if body.male else .062, .050 * body.s ** .5, 1550)


def celana_pendek(body):
    p = pants(body, .07, .086, (.515) * body.s, 900, ease=.016)
    return merge([p, body.calf, body.calf.mirrored()])


def celana_sd(body):
    """Celana pendek merah seragam SD."""
    return recolor(celana_pendek(body), 'C_bottom', 'C_merah')


def rok_sd(body):
    """Rok lipit merah selutut."""
    w = body.p['hip']

    def d(P):
        s = body.s
        t = np.arctan2(P[:, 0], -P[:, 1]) * 11 / np.pi
        return .0085 * ramp(P[:, 2], .90 * s, .55 * s) * (np.abs((t % 1) - .5) * 4 - 1)
    rows = [(.42, .010, .222 * w, .172, .182, 2.05), (.62, .008, .200 * w, .144, .156, 2.15), (.78, .008, .184 * w, .116, .134, 2.3)]
    p = recolor(skirt(body, rows, .475, 1150, d), 'C_bottom', 'C_merah')
    return merge([p, body.calf, body.calf.mirrored()])


def skirt(body, rows, zh, tris, disp=None, uv=None, sym=True, cinch=.922):
    """Rok/sarung = loft penampang, tungkai kiri-kanan dibaurkan pada bobot."""
    s = body.s
    F = Field(sym=sym)
    top = [(a, b, c + .009, d + .009, e + .010, n) for a, b, c, d, e, n in body._torso_sections() if .84 * s < a < 1.12 * s]
    z = lambda v: SOLE + (v - SOLE) * s
    F.add(loft([(z(a), b, c * s, d * s, e * s, n) for a, b, c, d, e, n in rows] + top, .008), 0)
    if disp:
        F.disp(disp)
    zw, z0 = z(cinch), z(zh)
    return garment(body, F, grid_for(body, .27 * s, z0 - .015, zw + .02, .0066, .24, half=sym), tris, [lambda P: P[:, 2] - z0, lambda P: zw - P[:, 2]],
                   'C_bottom', 'skirt', sym=sym, uv=uv)


def sarung(body):
    w = body.p['hip']

    def d(P):
        s = body.s
        down = ramp(P[:, 2], (.82 if body.male else .70) * s, .56 * s)
        front = ramp(P[:, 1], -.02, -.07)
        x = P[:, 0] - .035
        fold = -.010 * np.exp(-(x / .012) ** 2) + .012 * ramp(x, .004, .016) * (1 - ramp(x, .03, .12))    # lipatan lebar di depan
        th = np.arctan2(P[:, 0], -P[:, 1])
        return -(fold * front) * down + .0035 * down * np.sin(th * 7 + P[:, 2] * 3)
    rows = [(.06, .010, .150 * w, .118, .122, 2.3), (.30, .008, .152 * w, .115, .122, 2.3), (.55, .006, .160 * w, .116, .120, 2.3), (.78, .006, .176 * w, .112, .124, 2.3)]
    return skirt(body, rows, .105, 1300, d, uv=True, sym=False)


def rok(body):
    w = body.p['hip']

    def d(P):
        s = body.s
        down = ramp(P[:, 2], .84 * s, .30 * s)
        th = np.arctan2(P[:, 0], -P[:, 1])
        return .0105 * down * np.sin(th * 8 + 1.2 * np.sin(P[:, 2] * 6)) + .003 * down * np.sin(th * 13 + 1)
    rows = [(.16, .012, .222 * w, .172, .182, 2.05), (.40, .010, .204 * w, .150, .162, 2.1), (.62, .008, .190 * w, .128, .144, 2.2), (.78, .008, .182 * w, .108, .130, 2.3)]
    return skirt(body, rows, .215, 1100, d)


# ------------------------------------------------------------ alas kaki

def foot_outline(body, grow=.004, n=24):
    """Garis luar telapak dari penampang bidang kaki pada z ~ 2 cm."""
    x0, y0, t = body.J['foot'][0], body.J['foot'][1], body.fs
    c = np.array([x0 + .008 * t, y0 - .060 * t])
    th = np.arange(n) / n * 2 * np.pi
    D = np.stack([np.cos(th) * .55, np.sin(th), 0 * th], 1)
    D /= np.linalg.norm(D, axis=1)[:, None]
    r = np.full(n, .01)
    rs = np.linspace(.01, .20, 160)
    for z in (.016, .024):
        for i in range(n):
            P = np.stack([c[0] + D[i, 0] * rs, c[1] + D[i, 1] * rs, np.full(160, z)], 1)
            out = np.flatnonzero(body.leg(P) > 0)          # keluar pertama: jangan menyeberang ke kaki sebelah
            r[i] = max(r[i], rs[max(out[0] - 1, 0)] if len(out) else rs[-1])
    r = np.max([np.roll(r, -1), r, np.roll(r, 1)], 0) * .5 + r * .5
    r += grow
    return np.stack([c[0] + D[:, 0] * r, c[1] + D[:, 1] * r], 1), c


def sole(body, h0, h1, grow, mat='C_shoes', tint=1.0, rise=0.0):
    O, c = foot_outline(body, grow)
    ring = lambda k, z: np.column_stack([c + (O - c) * k, np.full(len(O), z) + rise * ramp(O[:, 1], c[1] - .06, c[1] - .16)])
    P = np.stack([ring(1e-4, h0), ring(.965, h0), ring(1.0, h0 + .0025), ring(1.0, h1 - .0015), ring(.985, h1), ring(1e-4, h1)])
    p = grid_part(P, None, mat, closed=True)
    # normal keluar: dari pusat sol
    m = np.append(c, (h0 + h1) / 2)
    if ((p.V - m) * p.N).sum(1).mean() < 0:
        p.N, p.T = -p.N, p.T[:, ::-1]
    p.C *= tint
    return p


def strap(body, pts, w, t=.0022, n=9):
    """Pita melengkung menempel di punggung kaki."""
    pts = np.array(pts)
    k = np.linspace(0, 1, len(pts))
    C = sdf.pchip(k, pts, np.linspace(0, 1, n))
    for _ in range(4):
        d = body.leg(C)
        C += body.leg.normal(C) * (.0012 - np.minimum(d, .02))[:, None] * (np.abs(d) < .02)[:, None]
    T = np.gradient(C, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    N = body.leg.normal(C)
    S = np.cross(T, N)
    S /= np.linalg.norm(S, axis=1)[:, None]
    ww = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(w)), w)[:, None]
    P = np.stack([C + S * ww - N * .002, C + S * ww + N * t * .6, C + N * t * 1.3, C - S * ww + N * t * .6, C - S * ww - N * .002])
    p = grid_part(P, None, 'C_shoes', face=(0, 0, 1))
    p.C *= .8
    return p


def pair(body, parts):
    for p in parts:
        p.weigh(body, 'skin')
    p = merge(parts)
    return merge([p, p.mirrored()])


def sandal_jepit(body):
    x, y, t = body.J['foot'][0], body.J['foot'][1], body.fs
    at = lambda a, b, c: vec(x + a * t, y - b * t, SOLE + c * t)
    post = at(-.0125, .136, .004)
    top_ = at(-.0118, .122, .030)
    s1 = [post, top_, at(-.034, .085, .044), at(-.046, .045, .018), at(-.031, .034, -.004)]
    s2 = [post, top_, at(.020, .090, .046), at(.044, .052, .022), at(.034, .036, -.004)]
    w = [.0024, .0050, .0065, .0055, .0045]
    return pair(body, [sole(body, 0.0, SOLE + .0008, .005), strap(body, s1, w), strap(body, s2, w)])


def sepatu(body):
    x, y, t, s = body.J['foot'][0], body.J['foot'][1], body.fs, body.s
    at = lambda a, b, c: vec(x + a * t, y - b * t, SOLE + c * t)
    F = Field(sym=False)
    F.add(cone(at(0, -.028, .034), at(0, -.022, .085), .0365 * t, .0400 * t), 0)
    F.add(cone(at(0, -.028, .026), at(.004, .060, .026), .0360 * t, .0350 * t), .02)
    F.add(cone(body.J['foot'] + vec(0, -.004, -.010), at(.004, .100, .026), .0400 * t, .0290 * t), .03)
    F.add(cone(at(-.012, .105, .022), at(.034, .095, .020), .0320 * t, .0270 * t), .03)
    F.add(cone(at(-.012, .110, .020), at(.000, .158, .014), .0310 * t, .0250 * t), .03)
    F.add(cone(at(.030, .095, .018), at(.020, .145, .013), .0260 * t, .0220 * t), .03)
    leg = body.leg
    F.add(lambda P: leg(P) - .0045, .012)
    F.cut(lambda P: .010 - P[:, 2], .003)
    zc = lambda P: .098 * t + SOLE + np.clip(y - P[:, 1], 0, .1) * -.10 + np.clip(P[:, 1] - y, 0, .1) * .15
    grid = (np.arange(x - .085 * t, x + .095 * t, .0042), np.arange(y - .215 * t, y + .10 * t, .0042), np.arange(.004, .135, .0040))
    p = garment(body, F, grid, 250, [lambda P: zc(P) - P[:, 2], lambda P: P[:, 2] - .013], 'C_shoes', 'skin', sym=False, thick=.0035)
    so = sole(body, 0.0, .021, .0100, tint=.45)
    return pair(body, [Part(p.V, p.T, p.N, p.M, p.C, p.UV), so])


STYLES = {
    'top': {'kaos': kaos, 'kemeja_batik': kemeja_batik, 'blus': blus, 'tunik': tunik, 'kemeja': kemeja, 'seragam_sd': seragam_sd, 'kebaya': kebaya, 'daster': daster, 'celemek': celemek},
    'bottom': {'celana_panjang': celana_panjang, 'celana_pendek': celana_pendek, 'sarung': sarung, 'rok': rok, 'celana_sd': celana_sd, 'rok_sd': rok_sd},
    'shoes': {'sandal_jepit': sandal_jepit, 'sepatu': sepatu},
}


# ------------------------------------------------------------ motif (abu-abu, dikalikan warna baju)

def image(name, A):
    n = A.shape[0]
    im = bpy.data.images.new(name, n, n, alpha=False)
    px = np.ones((n, n, 4), np.float32)
    px[..., :3] = A[..., None]
    im.pixels.foreach_set(px.ravel())
    im.pack()
    return im


def motif_batik(n=256):
    """Kawung orisinal: empat kelopak + isen titik. Piksel (0,0) dan sekitarnya putih untuk kain polos."""
    g = (np.arange(n) + .5) / n
    X, Y = np.meshgrid(g, g)
    A = np.full((n, n), 1.0)
    k = 4                                              # petak per ubin
    x, y = (X * k) % 1 - .5, (Y * k) % 1 - .5
    u, v = (x + y) / np.sqrt(2), (x - y) / np.sqrt(2)
    aa = lambda d: np.clip(.5 - d * n / k, 0, 1)
    for a, b in ((u, v), (v, u)):
        e = np.sqrt(((np.abs(a) - .345) / .255) ** 2 + (b / .135) ** 2)
        A = np.minimum(A, 1 - .62 * aa((e - 1) * .13))
        A = np.maximum(A, .92 * aa((np.sqrt(((np.abs(a) - .345) / .19) ** 2 + (b / .078) ** 2) - 1) * .08))
        A = np.minimum(A, 1 - .62 * aa((np.sqrt(((np.abs(a) - .345) / .11) ** 2 + (b / .020) ** 2) - 1) * .02))
    A = np.minimum(A, 1 - .62 * aa(np.maximum(np.abs(x), np.abs(y)) - .050))
    for cx, cy in ((.0, .5), (.5, .0)):
        dx, dy = (np.abs(x) - cx), (np.abs(y) - cy)
        r = np.hypot(dx, dy)
        A = np.minimum(A, 1 - .5 * aa(np.abs(r - .075) - .014))
        A = np.minimum(A, 1 - .62 * aa(r - .026))
    return A


def motif_kotak(n=128):
    """Kotak sarung: pita lebar dan garis tipis bersilang."""
    g = (np.arange(n) + .5) / n

    def band(t):
        a = np.ones(n)
        w = lambda c, h: np.abs((t - c + .5) % 1 - .5) < h
        a[w(.5, .17)] = .58
        for c in (.27, .73):
            a[w(c, .012)] = .42
        a[w(.5, .015)] = .95
        a[w(.0, .006)] = .7
        return a
    b = band((g + .06) % 1)
    A = np.minimum.outer(b, b) * .6 + np.multiply.outer(b, b) * .4
    return A
