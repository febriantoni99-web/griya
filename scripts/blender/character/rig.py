"""Skeleton griya_humanoid_v1 dan bobot kulit analitik (fungsi posisi, sama untuk kulit dan pakaian)."""
import bpy
import numpy as np
from mathutils import Vector
from sdf import vec, unit, ramp

_SIDE = [('clavicle', 'chest', 'upper_arm'), ('upper_arm', 'clavicle', 'forearm'), ('forearm', 'upper_arm', 'hand'), ('hand', 'forearm', None),
         ('thumb_01', 'hand', 'thumb_02'), ('thumb_02', 'thumb_01', 'thumb_end'), ('index_01', 'hand', 'index_02'), ('index_02', 'index_01', 'index_end'),
         ('fingers_01', 'hand', 'fingers_02'), ('fingers_02', 'fingers_01', 'fingers_end'),
         ('thigh', 'hips', 'shin'), ('shin', 'thigh', 'foot'), ('foot', 'shin', 'toe'), ('toe', 'foot', 'toe_end')]
CENTER = [('hips', None, 'spine'), ('spine', 'hips', 'chest'), ('chest', 'spine', 'neck'), ('neck', 'chest', 'head'), ('head', 'neck', 'head_end')]
PAIRED = {b for b, _, _ in _SIDE}
BONES = CENTER + [(f'{b}_{s}', f'{p}_{s}' if p in PAIRED else p, f'{t}_{s}' if t else None) for s in 'LR' for b, p, t in _SIDE]
INDEX = {b[0]: i for i, b in enumerate(BONES)}
PARENT = {b[0]: b[1] for b in BONES}


def joints(body):
    """Posisi istirahat semua sendi, kedua sisi."""
    out = {}
    for k, v in body.J.items():
        if k in PAIRED or k in ('thumb_end', 'index_end', 'fingers_end', 'toe_end'):
            out[k + '_L'], out[k + '_R'] = v, v * [-1, 1, 1]
        else:
            out[k] = v
    return out


def make_armature(body, name):
    J = joints(body)
    arm = bpy.data.armatures.new('griya_humanoid_v1')
    ob = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    for b, p, t in BONES:
        e = arm.edit_bones.new(b)
        e.head = Vector(J[b])
        e.tail = Vector(J[t]) if t else Vector(J[b] + body.hf * ([1, 1, 1] if b.endswith('L') else [-1, 1, 1]) * 0.08)
        e.align_roll(Vector((0, -1, 0)) if abs((e.tail - e.head).normalized().y) < 0.8 else Vector((0, 0, 1)))
        if p:
            e.parent = arm.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    arm.display_type = 'STICK'
    return ob


def seg_dist(P, a, b):
    ba = b - a
    t = np.clip((P - a) @ ba / (ba @ ba), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * ba, axis=1)


def weights(body, P, mode='skin'):
    """mode: skin | cloth (celana: tidak ikut telapak) | skirt (tungkai dibaurkan) | head | sleeve"""
    J, s = body.J, body.s
    P = np.asarray(P, float)
    sx = P[:, 0]
    Q = P.copy()
    Q[:, 0] = np.abs(sx)
    x, y, z = Q.T
    n = len(P)
    W = np.zeros((n, len(BONES)))
    right = sx < 0

    def put(name, w):
        if name in PAIRED:
            W[np.arange(n), np.where(right, INDEX[name + '_R'], INDEX[name + '_L'])] += w
        else:
            W[:, INDEX[name]] += w

    def far(name, w):
        W[np.arange(n), np.where(right, INDEX[name + '_L'], INDEX[name + '_R'])] += w

    if mode == 'head':
        put('head', np.ones(n))
        return W
    side = lambda key, nrm, w: ramp((Q - J[key]) @ unit(nrm), -w, w)

    # lengan
    sh, el, wr = J['upper_arm'], J['forearm'], J['hand']
    a, b = unit(el - sh), unit(wr - el)
    d_arm = np.minimum(seg_dist(Q, sh, el), seg_dist(Q, el, wr + body.hf * 0.18 * s))
    tn = np.maximum(body.torso[0](Q), 0)
    arm = side('upper_arm', a + vec(1.0, 0, 0), 0.050 * s) * ramp(tn - np.maximum(d_arm - 0.048 * s, 0), -0.030, 0.022)
    arm = np.where((x > 0.26 * s) & (z > 0.7 * s) & (d_arm < 0.12), 1.0, arm)
    fo = side('forearm', a + b, 0.045 * s)
    ha = side('hand', b + body.hf, 0.024 * s)
    arm = arm * ramp(d_arm, 0.20 * s, 0.13 * s)      # jauh dari lengan (mis. kaki) = bukan lengan
    if mode in ('sleeve', 'dress'):
        ha = ha * 0
    if mode == 'drape':
        arm = arm * 0
    rest = 1 - arm
    put('upper_arm', arm * (1 - fo))
    put('forearm', arm * fo * (1 - ha))
    H = arm * fo * ha
    if H.max() > 0:
        ch = {'thumb': body.fingers['thumb'][0][1:], **{k: body.fingers[k][0] for k in ('index', 'mid', 'ring', 'pinky')}}
        dist = {k: np.min([seg_dist(Q, p, q) for p, q in zip(v, v[1:])], 0) for k, v in ch.items()}
        dd = np.stack(list(dist.values()), 1)
        near = np.argmin(dd, 1)
        used = np.zeros(n)
        for i, k in enumerate(ch):
            g = {'thumb': 'thumb', 'index': 'index'}.get(k, 'fingers')
            p = ch[k]
            w1 = ramp((Q - p[0]) @ unit(p[1] - p[0]), -0.012 * s, 0.010 * s)
            w2 = ramp((Q - p[1]) @ unit(p[2] - p[0]), -0.008 * s, 0.008 * s)
            m = (near == i) * H * w1
            put(g + '_01', m * (1 - w2))
            put(g + '_02', m * w2)
            used += m
        put('hand', H - used)

    # tungkai
    hp, kn, an, to = J['thigh'], J['shin'], J['foot'], J['toe']
    back = ramp(y, 0.0, 0.09 * s)
    leg = ramp((Q - hp) @ unit((0.45, 0, -0.89)) - 0.045 * s * back, -0.075 * s, 0.060 * s) * rest
    shin = ramp((Q - kn) @ unit(vec(0, 0, -1)), -0.055 * s, 0.055 * s)
    zt = an[2] + 0.004 + np.where(y < an[1], 0.45 * (an[1] - y), 0)
    foot = ramp(zt - z, -0.026 * s, 0.022 * s)
    toe = ramp(to[1] - y, -0.016 * s, 0.016 * s)
    if mode in ('cloth', 'skirt', 'dress'):
        foot = foot * 0
    wide = (0.11 if mode in ('skirt', 'dress') else 0.030) * s
    near = ramp(x, -wide, wide)
    for f, k in ((put, near), (far, 1 - near)):
        f('thigh', leg * k * (1 - shin))
        f('shin', leg * k * shin * (1 - foot))
        f('foot', leg * k * shin * foot * (1 - toe))
        f('toe', leg * k * shin * foot * toe)
    rest = rest - leg

    # batang tubuh
    sp = ramp(z, J['spine'][2] - 0.07 * s, J['spine'][2] + 0.07 * s)
    ct = ramp(z, J['chest'][2] - 0.08 * s, J['chest'][2] + 0.08 * s)
    nk = ramp(z - np.abs(x) * 0.5 + (y - J['neck'][1]) * 0.35, J['neck'][2] - 0.028 * s, J['neck'][2] + 0.050 * s) * ramp(x, 0.115 * s, 0.075 * s)
    hj = J['head']
    nk = np.maximum(nk, ramp(z, hj[2] - 0.025 * s, hj[2] + 0.010 * s))      # sisi kepala (lebar pada anak) tidak boleh ikut dada
    hz =hj[2] + np.where(y < hj[1], (y - hj[1]) * 0.95, 0)
    hd = ramp(z - hz, -0.026 * s, 0.024 * s)
    cl = ramp(x, 0.045 * s, 0.150 * s) * ramp(z, sh[2] - 0.17 * s, sh[2] - 0.02 * s) * 0.85
    put('hips', rest * (1 - sp))
    put('spine', rest * sp * (1 - ct))
    c = rest * sp * ct
    put('chest', c * (1 - nk) * (1 - cl))
    put('clavicle', c * (1 - nk) * cl)
    put('neck', c * nk * (1 - hd))
    put('head', c * nk * hd)
    return top4(W)


def top4(W):
    W = np.maximum(W, 0)
    k = np.sort(W, 1)[:, -4][:, None]
    W = np.where((W >= k) & (W > 0.004), W, 0)
    return W / W.sum(1, keepdims=True)
