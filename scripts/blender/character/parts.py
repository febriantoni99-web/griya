"""Wadah mesh (numpy) dan pembuatan BODY: pulau kepala, lengan, kaki, mata, alis, bibir."""
import bpy
import numpy as np
import sdf
from sdf import Field, axis, cone, chain, ell, ramp, rot, unit, vec
import rig


class Part:
    """V,T,N per vertex; C = vertex color linear; UV per vertex (vertex digandakan di jahitan); W = bobot."""

    def __init__(self, V, T, N, mat, C=None, UV=None, W=None):
        n = len(V)
        self.V, self.T, self.N = np.asarray(V, float), np.asarray(T, int), np.asarray(N, float)
        self.M = np.full(len(T), mat, dtype=object) if isinstance(mat, str) else mat
        self.C = np.ones((n, 3)) if C is None else C
        self.UV = np.zeros((n, 2)) if UV is None else UV
        self.W = W

    def weigh(self, body, mode):
        self.W = rig.weights(body, self.V, mode)
        return self

    def mirrored(self):
        W = None
        if self.W is not None:
            idx = [rig.INDEX[b[0][:-2] + ('_R' if b[0].endswith('_L') else '_L')] if b[0][-2:] in ('_L', '_R') else i for i, b in enumerate(rig.BONES)]
            W = self.W[:, idx]
        return Part(self.V * [-1, 1, 1], self.T[:, ::-1], self.N * [-1, 1, 1], self.M.copy(), self.C, self.UV, W)

    def sub(self, faces):
        used, inv = np.unique(self.T[faces], return_inverse=True)
        return Part(self.V[used], inv.reshape(-1, 3), self.N[used], self.M[faces], self.C[used], self.UV[used], None if self.W is None else self.W[used])


def merge(parts):
    parts = [p for p in parts if p is not None and len(p.T)]
    o = np.cumsum([0] + [len(p.V) for p in parts])
    cat = lambda k: np.concatenate([getattr(p, k) for p in parts])
    return Part(cat('V'), np.concatenate([p.T + i for p, i in zip(parts, o)]), cat('N'), cat('M'), cat('C'), cat('UV'), cat('W'))


def fix_winding(V, T, N):
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    s = (fn * N[T].sum(1)).sum(1)
    return T[:, ::-1] if (s > 0).mean() < 0.5 else T


def geo_normals(V, T):
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    N = np.zeros_like(V)
    for i in range(3):
        np.add.at(N, T[:, i], fn)
    return N / np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]


def carve(field, grid, tris, clips=(), half=True, keep=1, dens=None, project=True):
    """Ekstrak -> proyeksi -> potong -> desimasi. Mengembalikan V, T setengah (belum dicermin)."""
    V, T = sdf.surface(field, *grid)
    if project:
        V = field.project(V, 2) if isinstance(field, Field) else V
        if half:
            V[np.abs(V[:, 0]) < grid[0][1] * 0.35, 0] = 0
    for c in clips:
        V, T = sdf.clip(V, T, c(V))
    V, T = sdf.biggest(V, T, keep)
    V, T = sdf.decimate(V, T, tris, half, None if dens is None else dens(V))
    return V, T


# ------------------------------------------------------------ BODY

def skin_color(body, V, N, field, amt=0.75):
    """Bayangan lekuk hangat + rona pipi, hidung, telinga, buku jari."""
    ao = field.ao(V, N, amt)[:, None]
    shade = 1 - (1 - ao) * np.array([0.62, 0.86, 0.94])
    q = (V - body.E) / body.hs
    q[:, 0] = np.abs(q[:, 0])
    g = lambda c, r: np.exp(-(((q - np.array(c)) / r) ** 2).sum(1))
    blush = 0.55 * g((.040, -.070, -.028), (.020, .03, .015)) + 0.35 * g((0, -.108, -.040), (.018, .012, .010)) + 0.45 * g((.080, .015, -.012), (.012, .03, .035))
    shade *= 1 - blush[:, None] * np.array([0.02, 0.17, 0.15])
    return shade


def face_density(body):
    """Rapat di mata, hidung, mulut, telinga."""
    def fn(P):
        q = (P - body.E) / body.hs
        g = lambda c, r: np.exp(-(((q - np.array(c)) / r) ** 2).sum(1))
        return np.clip(.05 + .95 * g((.031, -.08, .002), (.020, .03, .013)) + .7 * g((0, -.09, -.052), (.024, .03, .024)) + 1.0 * np.exp(-(body.lip_bounds(P)[0] / .0020) ** 2) * (q[:, 1] < -.06) + .35 * g((.078, .017, -.012), (.014, .025, .035)), 0, .95)
    return fn


def body_parts(body, budget):
    h, s, J = body.hs, body.s, body.J
    out = []
    # kepala + leher
    top, chin = body.eye_z + 0.118 * h, body.eye_z - 0.118 * h * max(1, body.f['low'] * body.f['chin'] * 1.02)
    c0 = vec(0, 0.022, J['neck'][2] + 0.002)
    fine = 0.00165
    grid = (axis((0, .062 * h, fine), (.062 * h, .105, .0021), (.105, .16, .004), half=True),
            axis((-.13 + min(0, body.E[1]), -.045, fine), (-.045, .13, .0030)),
            axis((c0[2] - .14, chin, .0045), (chin, body.eye_z + .034 * h, fine), (body.eye_z + .034 * h, top + .01, .0035)))
    r0 = 0.128 * s
    wide = np.array([.80 * s ** -.3 * max(1, body.p['neck']) ** .5, 1, 1])      # kulit bahu tidak dibuat: selalu di bawah baju
    V, T = carve(body.head, grid, budget['head'] // 2, [lambda P: np.maximum(r0 - np.linalg.norm((P - c0) / wide, axis=1), P[:, 2] - chin + .003)], dens=face_density(body))
    q = (V - body.E) / body.hs
    print('   mata:', int((np.linalg.norm(q[T].mean(1) - [.031, -.08, 0], axis=1) < .022).sum()), 'dari', len(T))
    # bibir = potongan permukaan wajah yang sama, bukan tempelan
    val, _ = body.lip_bounds(V)
    skin, lip = sdf.clip(V, T, -val), sdf.clip(V, T, val)
    mid = body.lip_bounds(lip[0])[1]
    for (V, T), mat in ((skin, 'C_skin'), (sdf.clip(*lip, mid), 'C_lip'), (sdf.clip(*lip, -mid), 'C_lip')):
        V, T = sdf.mirror(V, T)
        N = body.head.normal(V, 4e-4 if mat == 'C_skin' else 1.2e-3)
        T = fix_winding(V, T, N)
        if mat == 'C_skin':
            C = skin_color(body, V, N, body.head, .55)
        else:
            m = body.lip_bounds(V)[1]
            C = 1 - np.exp(-(m / .0011) ** 2)[:, None] * np.array([.42, .55, .55]) - ramp(m, .001, .008)[:, None] * .06
        out.append(Part(V, T, N, mat, C).weigh(body, 'skin'))
    # lengan + tangan
    F = body.arm
    sh, el, wr = J['upper_arm'], J['forearm'], J['hand']
    a = unit(el - sh)
    ends = np.array([p for q in body.fingers.values() for p in q[0]])
    lo, hi = np.minimum(ends.min(0), wr) - .022, np.maximum(ends.max(0), wr) + .022
    grid = (axis((sh[0] - .06, lo[0], .0045), (lo[0], hi[0] + .004, .0017)), axis((min(lo[1], -.09), hi[1], .0020), (hi[1], .09, .0045)),
            axis((lo[2], wr[2] + .02, .0017), (wr[2] + .02, sh[2] + .07, .0050)))
    V, T = carve(F, grid, budget['arm'], [lambda P: (P - sh) @ a - 0.085 * s], half=False,
                 dens=lambda P: .9 - 0.75 * ramp(P[:, 2], wr[2] - .03, wr[2] + .04))
    N = F.normal(V)
    T = fix_winding(V, T, N)
    L = Part(V, T, N, 'C_skin', skin_color(body, V, N, F, 0.8)).weigh(body, 'skin')
    out += [L, L.mirrored()]
    # telapak kaki (betis menjadi bagian celana pendek)
    F = body.leg
    x, y = J['foot'][0], J['foot'][1]
    grid = (axis((x - .10, x - .06, .004), (x - .06, x + .075, .0024), (x + .075, x + .11, .004)), axis((y - .20 * body.fs - .02, y - .09, .0024), (y - .09, y + .12, .0038)),
            axis((0.004, .075, .0024), (.075, .66 * s, .0070)))
    V, T = carve(F, grid, budget['leg'], [lambda P: .62 * s - P[:, 2]], half=False)
    N = F.normal(V)
    T = fix_winding(V, T, N)
    leg = Part(V, T, N, 'C_skin', skin_color(body, V, N, F)).weigh(body, 'skin')
    cen = V[T].mean(1)[:, 2]
    foot, body.calf = leg.sub(cen < .255 * s), leg.sub(cen >= .255 * s)
    out += [foot, foot.mirrored()]
    for q in eyes(body) + brows(body) + kumis(body):
        out.append(q)
    print('   pulau:', [len(q.T) for q in out], flush=True)
    return merge(out)


def grid_part(P, N, mat, C=None, closed=False, face=(0, -1, 0)):
    """P (r, c, 3) -> Part kisi. closed = kolom melingkar."""
    r, c = P.shape[:2]
    idx = np.arange(r * c).reshape(r, c)
    j = np.arange(c if closed else c - 1)
    k = (j + 1) % c
    a, b, d, e = idx[:-1][:, j], idx[:-1][:, k], idx[1:][:, k], idx[1:][:, j]
    T = np.concatenate([np.stack([a, b, d], -1).reshape(-1, 3), np.stack([a, d, e], -1).reshape(-1, 3)])
    V = P.reshape(-1, 3)
    if N is None:
        N = geo_normals(V, T)
        if (N @ np.array(face, float)).mean() < 0:
            N, T = -N, T[:, ::-1]
    else:
        N = N.reshape(-1, 3)
        T = fix_winding(V, T, N)
    area = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
    return Part(V, T[area > 1e-11], N, mat, None if C is None else C.reshape(-1, 3))


def on_head(p, body):
    p.W = rig.weights(body, p.V, 'head')
    return p


def eyes(body):
    out = []
    c, r, h = body.eye_c, body.eye_r, body.hs
    look = unit(vec(0.035, -1, -0.01))
    s = unit(np.cross(look, vec(0, 0, 1)))
    u = np.cross(s, look)
    iris = 0.0061 * h * (0.4 + 0.6 * body.f['eye'])
    pup = iris * 0.46
    n = 16
    th = np.arange(n) / n * 2 * np.pi
    ring = lambda rad, push=0.0: np.array([c + (s * np.cos(t) + u * np.sin(t)) * rad + look * (np.sqrt(max(r * r - rad * rad, 0)) + push) for t in th])
    nrm = lambda P: (P - c) / np.linalg.norm(P - c, axis=-1, keepdims=True)
    gray = lambda *v: np.repeat(np.array(v)[:, None, None], n, 1).repeat(3, 2)
    up_dark = np.array([1 - 0.34 * ramp(np.sin(t), 0.0, 1) for t in th])[None, :, None]
    P = np.stack([ring(1e-5, .0004 * h), ring(pup, .0004 * h)])
    out.append(grid_part(P, nrm(P), 'C_dark', closed=True))
    P = np.stack([ring(pup, .0004 * h), ring(iris * .80, .0002 * h), ring(iris, 0)])
    out.append(grid_part(P, nrm(P), 'C_eye', gray(.75, 1, .38) * up_dark, closed=True))
    P = np.stack([ring(iris, 0), ring(r * .66), ring(r * .85), ring(r * .97), ring(r * 1.0 - 1e-6)])
    q = P - c
    corner = np.clip(np.abs(q[..., 0]) / (r * 1.05), 0, 1) ** 2
    col = np.stack([1 - .10 * corner, 1 - .26 * corner, 1 - .28 * corner], -1) * (1 - .40 * ramp(q[..., 2:3], -.0005, body.eu * 1.1))
    out.append(grid_part(P, nrm(P), 'C_white', col, closed=True))
    # bulu mata atas: pita lancip mengikuti tepi kelopak
    ln = (0.0024 if body.male else 0.0044) * h
    ts = np.linspace(-0.93, 1.05, 15)
    rows = []
    for k, (dr, dz) in enumerate(((.0013, .0006), (.0027, .0001), (.0024 + ln, .0002 + ln * .55))):
        rows.append([body.on_lid(min(t, 1.0) + (0.10 * (t > .6) * (t - .6) * k), body.lid_z(min(t, 1), 1) + dz * (1 if k < 2 else (.35 + .65 * ramp(t, -.9, .5))),
                                 r + dr * (1 if k < 2 else .55 + .45 * ramp(t, -.9, .3))) for t in ts])
    P = np.array(rows)
    out.append(grid_part(P, None, 'C_dark'))
    out = [on_head(p, body) for p in out]
    return out + [p.mirrored() for p in out]


def brows(body):
    h, b = body.hs, body.f['brow']
    n = 13
    ts = np.linspace(0, 1, n)
    if body.male:
        x, z = .0125 + .0385 * ts, .0195 + .0016 * (1 - ts) + .0040 * np.sin(np.pi * np.minimum(ts * 0.80, 1)) - .0045 * ts ** 3 + body.f['brow_z']
        w = .0036 * b * (0.70 + .45 * np.sin(np.pi * np.clip(ts * .9 + .12, 0, 1))) * (1 - .80 * ts ** 4)
        th = .0008
    else:
        x, z = .0130 + .0370 * ts, .0205 + .0010 * (1 - ts) + .0052 * np.sin(np.pi * np.minimum(ts * 0.78, 1)) - .0046 * ts ** 3 + body.f['brow_z']
        w = .0026 * b * (0.75 + .4 * np.sin(np.pi * np.clip(ts * .9 + .1, 0, 1))) * (1 - .86 * ts ** 3)
        th = .0006
    soft = ramp(ts, -.03, .30)
    w = w * (.10 + .90 * soft)
    prof = ((-1.0, -.0006), (-.55, .75), (0.1, 1.0), (.65, .65), (1.0, -.0006))
    P = np.empty((len(prof), n, 3))
    for i, (o, up) in enumerate(prof):
        O = np.stack([x, np.full(n, -.125), z + w * o], 1) * h + body.E
        hit = body.head.ray(O, vec(0, 1, 0))
        g = body.head.normal(hit)
        P[i] = hit + g * ((th * up * (.15 + .85 * soft))[:, None] if up > 0 else -.0004) * h
    p = on_head(grid_part(P, None, 'C_hair'), body)
    return [p, p.mirrored()]


def kumis(body):
    """Kumis: bantalan rambut di atas bibir. f['kumis'] = ketebalan (0 = tanpa)."""
    k = body.f['kumis']
    if not k:
        return []
    h, lw = body.hs, body.f['low']
    n = 21
    t = np.linspace(-1, 1, n)
    a = np.abs(t)
    x = t * body.mouth_w * 1.10
    c = body.lip_curve(x * .9) * .30
    jag = .0007 * np.sin(np.arange(n) * 2.4) + .0005 * np.sin(np.arange(n) * 4.1 + 1)
    up = -.0635 + .0158 - .0016 * np.exp(-(a / .08) ** 2) - .0080 * a ** 2.0 + c
    lo = -.0635 + .0066 * body.f['lip'] - .0062 * a ** 2.4 + c + jag * .7
    lo = np.minimum(lo, up - .0008)
    P = np.empty((5, n, 3))
    for i, (o, th) in enumerate(((0, -.0004), (.22, .75), (.55, 1.0), (.85, .8), (1.0, .25))):
        O = np.stack([x, np.full(n, -.13), (up + (lo - up) * o) * lw], 1) * h + body.E
        O[:, 1] += min(0, body.E[1])
        hit = body.head.ray(O, vec(0, 1, 0))
        for _ in range(3):                                     # ratakan lekuk hidung dan filtrum
            hit[1:-1, 1] = hit[1:-1, 1] * .5 + (hit[:-2, 1] + hit[2:, 1]) * .25
        g = body.head.normal(hit, 4e-3)
        P[i] = hit + g * ((th * .0030 * k * (1 - .75 * a ** 3))[:, None] if th > 0 else -.0004) * h
    p = grid_part(P, None, 'C_hair')
    r = np.random.RandomState(4).uniform(.84, 1.0, n)
    p.C *= np.tile(r, 5)[:, None]
    return [on_head(p, body)]


# ------------------------------------------------------------ ke Blender

MATS = {}


def material(name, color, rough, map_img=None, double=False):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = color
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = 0
    m.use_backface_culling = not double
    MATS[name] = (m, map_img)
    if map_img:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = map_img
        mix = m.node_tree.nodes.new('ShaderNodeMix')
        mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
        mix.inputs[0].default_value = 1
        mix.inputs[7].default_value = color
        m.node_tree.links.new(t.outputs[0], mix.inputs[6])
        m.node_tree.links.new(mix.outputs[2], b.inputs['Base Color'])
    return m


def show_vertex_colors():
    """Setelah ekspor: kalikan vertex color agar render dan .blend sama dengan runtime."""
    for m, img in MATS.values():
        nt = m.node_tree
        b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        a = nt.nodes.new('ShaderNodeVertexColor')
        a.layer_name = 'Col'
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
        mix.inputs[0].default_value = 1
        src = b.inputs['Base Color'].links
        if src:
            nt.links.new(src[0].from_socket, mix.inputs[6])
        else:
            mix.inputs[6].default_value = b.inputs['Base Color'].default_value
        nt.links.new(a.outputs[0], mix.inputs[7])
        nt.links.new(mix.outputs[2], b.inputs['Base Color'])


def to_object(p, name, arm):
    k = sdf.unique_faces(np.column_stack([p.T, np.arange(len(p.T))])[:, :3])
    if len(k) != len(p.T):
        s = np.sort(p.T, 1)
        _, first = np.unique(s, axis=0, return_index=True)
        keep = np.zeros(len(p.T), bool)
        keep[first] = True
        p = p.sub(keep & (s[:, 0] != s[:, 1]) & (s[:, 1] != s[:, 2]))
    me = sdf.to_mesh(p.V, p.T, name)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    names = list(dict.fromkeys(p.M))
    for n in names:
        me.materials.append(MATS[n][0])
    lut = {n: i for i, n in enumerate(names)}
    me.polygons.foreach_set('material_index', np.array([lut[m] for m in p.M], np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(p.T), bool))
    uv = me.uv_layers.new(name='UVMap')
    uv.data.foreach_set('uv', p.UV[p.T.ravel()].astype(np.float32).ravel())
    col = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
    col.data.foreach_set('color', np.hstack([np.clip(p.C, 0, 1), np.ones((len(p.V), 1))]).astype(np.float32).ravel())
    me.color_attributes.active_color = col
    N = p.N / np.maximum(np.linalg.norm(p.N, axis=1), 1e-9)[:, None]
    me.normals_split_custom_set_from_vertices(N.astype(np.float32).tolist())
    q = np.round(p.W * 200).astype(int)
    for i, b in enumerate(rig.BONES):
        idx = np.flatnonzero(q[:, i])
        if not len(idx):
            continue
        g = ob.vertex_groups.new(name=b[0])
        for v in np.unique(q[idx, i]):
            g.add(idx[q[idx, i] == v].tolist(), v / 200, 'REPLACE')
    ob.parent = arm
    m = ob.modifiers.new('Rig', 'ARMATURE')
    m.object = arm
    return ob
