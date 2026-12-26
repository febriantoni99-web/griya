"""
Animasi prosedural. Setiap klip = fungsi fase u (0..1) yang mengisi Pose; kaki dan tangan diselesaikan dengan IK.
Rotasi disimpan sebagai delta global terhadap pose istirahat (ruang armature), jadi tidak bergantung pada roll tulang.
Tanda: pitch + = condong ke depan, yaw + = menoleh ke kiri karakter (+X), roll + = miring ke kiri.
"""
import bpy
import numpy as np
from mathutils import Matrix
from sdf import vec, unit, rot, ramp
import rig

FPS = 30
SEAT = 0.45
TAU = 2 * np.pi
X, Y, Z = vec(1, 0, 0), vec(0, 1, 0), vec(0, 0, 1)
SG = {'L': 1.0, 'R': -1.0}


def eul(pitch=0, yaw=0, roll=0):
    return rot('z', yaw) @ rot('y', roll) @ rot('x', pitch)


def about(ax, rad):
    x, y, z = unit(ax)
    c, s = np.cos(rad), np.sin(rad)
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K


def frame(d, h):
    """Kerangka ortonormal: d arah utama, h acuan."""
    d = unit(d)
    h = unit(h - d * (h @ d))
    return np.stack([d, h, np.cross(d, h)], 1)


def osc(u, k=1, ph=0.0):
    return np.sin(TAU * (k * u + ph))


def pulse(u, a, b, c, d):
    """Naik a->b, tahan, turun c->d."""
    return ramp(u, a, b) * (1 - ramp(u, c, d))


class Rig:
    def __init__(self, body):
        self.body, self.s = body, body.s
        self.J = rig.joints(body)
        self.P = rig.PARENT
        J = self.J
        self.len = {}
        for s in 'LR':
            for a, b in (('upper_arm', 'forearm'), ('forearm', 'hand'), ('thigh', 'shin'), ('shin', 'foot')):
                self.len[f'{a}_{s}'] = np.linalg.norm(J[f'{b}_{s}'] - J[f'{a}_{s}'])
        m = lambda v, s: v * [SG[s], 1, 1]
        self.f0 = {s: m(body.hf, s) for s in 'LR'}
        self.n0 = {s: m(body.hn, s) for s in 'LR'}
        self.t0 = {s: m(body.ht, s) for s in 'LR'}
        self.stand = J['hips'][2] - (0.004 + 0.02 * body.p['bend']) * self.s
        self.stoop, self.abd = body.p['stoop'], body.p['abd']
        # dudukan 0,45 m sama untuk semua; kaki anak menggantung, tidak menembus lantai atau jok
        self.dangle = max(0.0, SEAT - 0.424 * self.s) if self.s < 0.85 else 0.0


class Pose:
    def __init__(self, r):
        self.r, self.D, self.pos = r, {}, {}
        self.stoop = r.stoop                                   # punggung bungkuk, kepala tetap menatap ke depan
        self.curl = {s: (0.12, 0.12, 0.05) for s in 'LR'}      # telunjuk, jari lain, ibu jari
        self.arms, self.legs = {}, {}
        self.hip(vec(0, r.J['hips'][1], r.stand))
        self.trunk()
        self.look()
        self.shrug = {'L': 0.0, 'R': 0.0}

    # ---- masukan
    def hip(self, pos, pitch=0, yaw=0, roll=0, M=None):
        self.pos['hips'] = np.asarray(pos, float)
        self.D['hips'] = eul(pitch, yaw, roll) if M is None else M

    def trunk(self, pitch=0, yaw=0, roll=0):
        self._t = (pitch, yaw, roll)

    def look(self, pitch=0, yaw=0, roll=0):
        self._h = (pitch, yaw, roll)

    def arm(self, s, swing=3, abd=9, elbow=14, inward=8, twist=0):
        """Lengan FK: ayunan maju, buka ke samping, tekuk siku (derajat). Telapak menghadap badan."""
        self.arms[s] = ('fk', swing, abd, elbow, inward, twist)

    def reach(self, s, wrist, f, n, pole=(0.5, 0.6, -0.7)):
        """Tangan IK: posisi pergelangan, arah jari f, arah telapak n; pole ditulis untuk sisi kiri."""
        self.arms[s] = ('ik', np.asarray(wrist, float), np.asarray(f, float), np.asarray(n, float), vec(pole[0] * SG[s], pole[1], pole[2]))

    def foot(self, s, shift=(0, 0, 0), pitch=0.0, yaw=0.0, pole=None):
        """Telapak menapak; pitch + = ujung kaki naik (poros tumit), - = tumit naik (poros bola kaki, jari tetap rata)."""
        J = self.r.J
        an, to = J[f'foot_{s}'], J[f'toe_{s}']
        R = rot('x', -pitch)
        piv = vec(an[0], an[1] + 0.045 * self.r.s, 0) if pitch >= 0 else vec(to[0], to[1], 0)
        A = piv + R @ (an - piv)
        Yw = rot('z', yaw * SG[s])
        A = an * [1, 1, 0] + Yw @ (A - an * [1, 1, 0])
        self.legs[s] = (A + np.asarray(shift, float), Yw @ R, Yw @ (rot('x', -max(pitch, 0) * 0.6)), None if pole is None else vec(pole[0] * SG[s], pole[1], pole[2]))

    def ankle(self, s, pos, R, pole, toe=0):
        self.legs[s] = (np.asarray(pos, float), R, R @ rot('x', toe), vec(pole[0] * SG[s], pole[1], pole[2]))

    # ---- penyelesaian
    def at(self, b):
        p = self.r.P[b]
        self.pos[b] = self.pos[p] + self.D[p] @ (self.r.J[b] - self.r.J[p])
        return self.pos[b]

    def ik(self, a, b, end, target, pole):
        r, J = self.r, self.r.J
        S = self.at(a)
        l1, l2 = r.len[a], r.len[b]
        v = target - S
        dist = np.linalg.norm(v)
        self.miss = max(getattr(self, 'miss', -9), dist - (l1 + l2))
        if a.startswith('thigh'):
            self.legmiss = max(getattr(self, 'legmiss', -9), dist - (l1 + l2))
        L = np.clip(dist, abs(l1 - l2) + 0.01, (l1 + l2) * 0.9995)
        d = v / dist
        q = unit(pole - d * (pole @ d))
        x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
        e = S + d * x + q * np.sqrt(max(l1 * l1 - x * x, 0))
        w = S + d * L
        h = np.cross(q, d)
        q0 = Y if 'arm' in a else -Y
        u0, v0 = J[b] - J[a], J[end] - J[b]
        h0 = np.cross(q0, unit(J[end] - J[a]))
        self.D[a] = frame(e - S, h) @ frame(u0, h0).T
        self.D[b] = frame(w - e, h) @ frame(v0, h0).T
        self.pos[b] = e

    def solve(self):
        r, D, J = self.r, self.D, self.r.J
        p, y, l = self._t
        p += self.stoop
        self.at('spine')
        D['spine'] = D['hips'] @ eul(p * .45, y * .45, l * .5)
        self.at('chest')
        D['chest'] = D['spine'] @ eul(p * .55, y * .55, l * .5)
        p, y, l = self._h
        p -= self.stoop * .8
        self.at('neck')
        D['neck'] = D['chest'] @ eul(p * .4, y * .4, l * .4)
        self.at('head')
        D['head'] = D['neck'] @ eul(p * .6, y * .6, l * .6)
        for s in 'LR':
            sg = SG[s]
            a = self.arms.get(s)
            if a is None:
                self.arm(s)
                a = self.arms[s]
            c = f'clavicle_{s}'
            self.at(c)
            if a[0] == 'fk':
                _, sw, ab, eb, inw, tw = a
                ab += r.abd
                D[c] = D['chest'] @ rot('y', -sg * self.shrug[s])
                C = D['chest']
                S = self.at(f'upper_arm_{s}')
                w, ab_, e = np.radians(sw), np.radians(ab), np.radians(sw + eb)
                u = vec(sg * np.sin(ab_), -np.sin(w) * np.cos(ab_), -np.cos(w) * np.cos(ab_))
                k = np.radians(ab - inw)
                v = vec(sg * np.sin(k), -np.sin(e) * np.cos(k), -np.cos(e) * np.cos(k))
                la, lb = r.len[f'upper_arm_{s}'], r.len[f'forearm_{s}']
                T = S + C @ (u * la + v * lb)
                self.ik(f'upper_arm_{s}', f'forearm_{s}', f'hand_{s}', T, C @ (rot('z', sg * 12) @ Y))
                f = C @ v
                t = C @ rot('z', -sg * (20 + tw)) @ rot('x', 0) @ (vec(0, -np.cos(e), np.sin(e)))
                t = unit(t - f * (t @ f))
                n = np.cross(f, t)
                n = n if n @ (C @ vec(-sg, 0, 0)) > 0 else -n
            else:
                _, T, f, n, pole = a
                # tulang selangka ikut naik/maju bila sasaran tinggi atau jauh
                D[c] = D['chest']
                S = self.at(f'upper_arm_{s}')
                v = D['chest'].T @ (T - S) / (r.len[f'upper_arm_{s}'] + r.len[f'forearm_{s}'])
                up, fw = np.clip(v[2] + 0.25, 0, 1.2) * 22 + self.shrug[s], np.clip(-v[1] - 0.45, 0, 0.6) * 28
                D[c] = D['chest'] @ rot('z', -sg * fw) @ rot('y', -sg * up)
                self.ik(f'upper_arm_{s}', f'forearm_{s}', f'hand_{s}', T, pole)
            # tangan, puntiran dibagi ke lengan bawah
            fa, h = f'forearm_{s}', f'hand_{s}'
            Dh = frame(f, n) @ frame(r.f0[s], r.n0[s]).T
            ax = unit(J[h] - J[fa])
            q = Matrix((D[fa].T @ Dh).tolist()).to_quaternion()
            tw = 2 * np.arctan2(np.dot((q.x, q.y, q.z), ax), q.w)
            tw = (tw + np.pi) % TAU - np.pi
            D[fa] = D[fa] @ about(ax, tw * 0.6)
            D[h] = Dh
            self.at(h)
            ci, cf, ct = self.curl[s]
            cx = np.cross(r.f0[s], r.n0[s])
            for g, c in (('index', ci), ('fingers', cf)):
                D[f'{g}_01_{s}'] = Dh @ about(cx, c * 1.25)
                D[f'{g}_02_{s}'] = Dh @ about(cx, c * 1.25 + c * 1.75)
            td = unit(J[f'thumb_end_{s}'] - J[f'thumb_01_{s}'])
            tx = np.cross(td, r.n0[s] * 0.7 - r.t0[s] * 0.7)
            D[f'thumb_01_{s}'] = Dh @ about(tx, ct * 0.7)
            D[f'thumb_02_{s}'] = Dh @ about(tx, ct * 1.5)
            # tungkai
            if s not in self.legs:
                self.foot(s)
            A, Rf, Rt, pole = self.legs[s]
            if pole is None:
                pole = Rf @ -Y * [1, 1, 0] + D['hips'] @ -Y + vec(sg * 0.06, 0, 0)
            self.ik(f'thigh_{s}', f'shin_{s}', f'foot_{s}', A, pole)
            D[f'foot_{s}'], D[f'toe_{s}'] = Rf, Rt
        return self


# ---------------------------------------------------------------- lokomosi

def gait(r, u, v, T, duty, lead, strike, push, lift, hipz, bob, lean, yaw, arm, elbow, sway, run=False):
    """Satu siklus = dua langkah. Titik kontak bergerak mundur tepat v m/s sehingga kaki tidak meluncur."""
    p = Pose(r)
    travel = v * T * duty
    y0 = -travel * lead

    def leg(ph, s):
        """(geser xyz, pitch) kaki pada fase ph; 0 = tumit menyentuh."""
        st = duty
        if ph < st:
            k = ph / st
            pitch = strike * (1 - ramp(k, 0, 0.17)) - push * np.clip((k - 0.50) / 0.50, 0, 1) ** 1.7
            return vec(0, y0 + v * T * ph, 0), pitch
        k = (ph - st) / (1 - st)
        a, b, m = y0 + travel, y0, v * T * (1 - st)
        h = lambda t: ((2 * t**3 - 3 * t**2 + 1) * a + (t**3 - 2 * t**2 + t) * m + (3 * t**2 - 2 * t**3) * b + (t**3 - t**2) * m)
        pitch = -push * (1 - ramp(k, -0.25, 0.62)) + strike * ramp(k, 0.45, 0.98)
        if run:
            pitch -= 34 * np.sin(np.pi * min(k / .75, 1)) ** 2
        return vec(0, h(k), lift * np.sin(np.pi * k ** (.82 if run else 1)) ** 1.5), pitch
    for s, o in (('L', 0.0), ('R', 0.5)):
        sh, pt = leg((u + o) % 1, s)
        sh[0] = -r.J[f'foot_{s}'][0] * (0.55 if run else 0.32)
        p.foot(s, sh, pt)
    ph = TAU * u
    p.hip(vec(-sway * np.sin(ph - 0.3) * -1, r.J['hips'][1], hipz(u) if callable(hipz) else hipz), lean * .4, yaw * np.cos(ph) * -1, 2.6 * np.sin(ph + 0.2) * (0.6 if run else 1))
    p.trunk(lean * .6, yaw * 1.9 * np.cos(ph), -2.4 * np.sin(ph + 0.2))
    p.look(-lean * .8, -yaw * 0.9 * np.cos(ph), 0)
    for s, o in (('L', 1.0), ('R', -1.0)):
        c = -o * np.cos(ph - 0.12)           # berlawanan dengan kaki sisi yang sama
        p.arm(s, arm * c + (4 if run else 2), 13 if run else 8, elbow + (0.35 * arm * c if run else 9 * (c + 1) * .5), 22 if run else 9)
        if run:
            p.curl[s] = (0.55, 0.6, 0.5)
    return p


def hip_curve(r, make, n=32, low=0.0, harm=2):
    """Tinggi pinggul tertinggi yang masih dijangkau kedua kaki, dihaluskan dengan harmonik genap."""
    us = np.arange(n) / n
    out = []
    for u in us:
        lo, hi = 0.6 * r.stand, r.stand - low
        for _ in range(12):
            mid = (lo + hi) / 2
            p = make(u, mid)
            p.solve()
            bad = p.legmiss > -0.0025
            lo, hi = (lo, mid) if bad else (mid, hi)
        out.append(lo)
    out = np.array(out)
    F = np.fft.rfft(out)
    F[1::2] = 0
    F[2 * harm + 1:] = 0
    sm = np.fft.irfft(F, n)
    sm -= np.max(sm - out) * 0.75
    return lambda u: np.interp(u % 1, np.append(us, 1), np.append(sm, sm[0]))


def clips(r):
    """Daftar {nama: (jumlah frame, fungsi u -> Pose)}."""
    s = r.s
    C = {}
    J = r.J
    sh_z = J['upper_arm_L'][2]

    # --- jalan & lari
    bp = r.body.p
    Tw = round(28 * s ** 0.5 * bp['cadence']) / FPS
    k = min(1.0, bp['walk'] * Tw / (1.213 * s))            # panjang langkah relatif terhadap orang dewasa
    kw = dict(v=bp['walk'], T=Tw, duty=0.60, lead=0.46, strike=20 * k, push=50 * k, lift=0.035 * min(1, s + .1), bob=0, lean=3, yaw=5 * k, arm=21 * k, elbow=13, sway=0.018)
    hz = hip_curve(r, lambda u, h: gait(r, u, hipz=h, **kw), low=0.006 + 0.02 * bp['bend'] * s)
    C['walk'] = (round(Tw * FPS), lambda u: gait(r, u, hipz=hz, **kw))
    Tr = round(21 * s ** 0.4) / FPS
    k = min(1.0, bp['run'] * Tr / (1.96 * s))
    kr = dict(v=bp['run'], T=Tr, duty=0.36, lead=0.42, strike=8, push=52 * k, lift=0.23 * s * k, bob=0, lean=9, yaw=7 * k, arm=34 * k, elbow=82, sway=0.008, run=True)
    # fase melayang: pinggul mengikuti parabola halus
    hr = lambda u: r.stand - 0.062 * s + 0.030 * s * np.cos(TAU * 2 * (u - 0.43))
    C['run'] = (round(Tr * FPS), lambda u: gait(r, u, hipz=hr, **kr))

    # --- berdiri
    def stand(u, shift=0.012, sp=0.02, yaw=7, k=1):
        p = Pose(r)
        w = osc(u, k)
        p.hip(vec(shift * w, J['hips'][1], r.stand - 0.0025 * abs(w) + 0.001 * osc(u, 2)), 0, 0, -1.2 * w)
        p.trunk(1 + 0.7 * osc(u, 2, .1), 0, 1.4 * w)
        for q in 'LR':
            p.foot(q, (SG[q] * sp, (-0.02 if q == 'L' else 0.015), 0), 0, yaw)
        return p

    def idle(u):
        p = stand(u)
        p.look(1.5 + 1.5 * osc(u, 1, .3), 9 * osc(u, 1, .15) + 4 * osc(u, 2), 1.5 * osc(u, 1, .4))
        b = osc(u, 2, .1)
        p.shrug = {'L': 0.8 * b, 'R': 0.8 * b}
        p.arm('L', 1 + 1.5 * osc(u, 1, .2), 8.5 + .5 * b, 15 + 2 * osc(u, 1, .3))
        p.arm('R', 3 + 1.5 * osc(u, 1, .6), 8.5 + .5 * b, 18 + 2 * osc(u, 1, .7))
        return p
    C['idle'] = (120, idle)

    def talk(u):
        p = stand(u, 0.014)
        g1, g2 = pulse(u, .04, .16, .40, .54), pulse(u, .50, .62, .84, .97)
        beat = osc(u, 5)
        p.look(2 + 3 * osc(u, 3) * .6, 6 * osc(u, 1, .1), 4 * osc(u, 1, .3))
        p.trunk(2 + 2 * g1, 3 * osc(u, 1), 1.4 * osc(u))
        for q, g in (('R', g1 + .55 * g2), ('L', g2 + .35 * g1)):
            g = min(g, 1)
            sg = SG[q]
            low = vec(sg * 0.215, -0.10, 0.90) * [s, s, s]
            hi = vec(sg * (0.24 + 0.03 * beat), -0.32, 1.10 + 0.03 * beat) * s
            f = (1 - g) * vec(sg * .05, -.35, -1) + g * vec(-sg * .25, -1, .30 + .12 * beat)
            n = (1 - g) * vec(-sg, 0, -.2) + g * vec(-sg * .75, .1, .85)
            p.reach(q, low + (hi - low) * g, f, n, (0.45, 0.8, -0.5))
            p.curl[q] = (.10 + .1 * (1 - g), .20, .08)
        return p
    C['talk'] = (120, talk)

    def cook(u):
        p = stand(u, 0.010)
        a = TAU * u * 3
        p.trunk(8 + osc(u), 3 * osc(u, 1, .2), 0)
        p.look(17 + 2 * osc(u, 1, .3), -4 + 5 * osc(u, 1, .1), 0)
        c = vec(-0.10 * s, -0.375 * s, 1.065)
        p.reach('R', c + vec(0.035 * np.cos(a), 0.030 * np.sin(a), 0.006 * np.sin(a)), (0.25, -.80, -.55), (0.75, -.1, -.5), (0.8, 0.5, -0.5))
        p.curl['R'] = (.62, .72, .60)
        p.reach('L', vec(0.20 * s, -0.315 * s, 0.985 + .004 * np.sin(a)), (-.30, -.95, -.05), (-.35, .0, -.95), (0.7, 0.6, -0.5))
        p.curl['L'] = (.68, .74, .55)
        return p
    C['cook'] = (90, cook)

    def use(u):
        p = stand(u, 0.008)
        a = TAU * u * 2
        p.trunk(6, 3 * osc(u), 0)
        p.look(12 + 2 * osc(u, 2), 5 * osc(u, 1, .2), 0)
        p.reach('R', vec(-0.115 * s + .035 * np.cos(a), -0.37 * s + .012 * np.sin(a), 1.055 + .03 * np.sin(a)), (.15, -1, .10), (.35, 0, -.9), (.6, .5, -.7))
        p.reach('L', vec(0.13 * s + .02 * np.cos(a + 2), -0.36 * s, 1.035 + .018 * np.sin(a + 2)), (-.15, -1, .05), (-.45, 0, -.9), (.6, .5, -.7))
        p.curl['R'] = (.12 + .10 * osc(u, 4), .30, .20)
        p.curl['L'] = (.25, .34, .25)
        return p
    C['use'] = (75, use)

    def shower(u):
        p = stand(u, 0.016)
        a = TAU * u * 4
        k = pulse(u, .48, .58, .88, .98)              # dari keramas ke menggosok badan
        p.look(9 * (1 - k) + 2, 5 * osc(u), 4 * osc(u, 2) * (1 - k))
        p.trunk(3, 4 * osc(u, 2) * k, 0)
        hz_ = r.body.eye_z
        hs = r.body.hs / 1.05
        hair = lambda sg: vec(sg * (0.118 * hs + .010 * np.cos(a)), 0.005 + .022 * np.sin(a + sg), hz_ + 0.030 + .012 * np.cos(a))
        chest = lambda sg: vec(sg * 0.035 * s - 0.02 * sg + .03 * np.cos(a), -0.185 * s, 1.20 * s + .05 * np.sin(a) * sg)
        for q in 'LR':
            sg = SG[q]
            w = hair(sg) * (1 - k) + chest(-sg * 1.0) * k + vec(sg * .10, -.12, 0) * (4 * k * (1 - k))
            f = vec(-sg * .55, .15, .85) * (1 - k) + vec(-sg * .9, -.1, .25) * k
            n = vec(-sg * .8, .1, -.45) * (1 - k) + vec(-sg * .1, 1, .05) * k
            p.reach(q, w, f, n, (.9, -.1 + .3 * k, -.1 - .6 * k))
            p.curl[q] = (.22 + .08 * np.sin(a), .24 + .08 * np.sin(a), .1)
        return p
    C['shower'] = (120, shower)

    def sweep(u):
        p = Pose(r)
        w = osc(u)                                    # -1 kanan .. 1 kiri
        p.hip(vec(.018 * w, J['hips'][1] + .015, r.stand - .016 * s), 5, 7 * w, 0)
        p.trunk(13, 13 * w, 0)
        p.look(12, -7 * w, 0)
        p.foot('L', (.035, -.10 * s, 0), 0, 8)
        p.foot('R', (-.035, .09 * s, 0), 0, 16)
        top, low = vec(.045 + .04 * w, -.27, 1.13) * s, vec(.01 + .11 * w, -.350, .90) * s
        stick = unit(top - low)
        g = lambda sg: vec(-sg * .92, -.35, 0) - stick * (vec(-sg * .92, -.35, 0) @ stick)
        p.reach('L', top - g(1) * .055, g(1), vec(.1, -.95, -.2), (.85, .4, -.5))
        p.reach('R', low - g(-1) * .055, g(-1), vec(-.1, -.95, -.2), (.85, .5, -.5))
        for q in 'LR':
            p.curl[q] = (.80, .82, .70)
        return p
    C['sweep'] = (54, sweep)

    def open_door(u):
        k = pulse(u, .04, .26, .74, .96)              # raih .. lepas
        t = pulse(u, .26, .36, .62, .72)              # putar gagang
        o = pulse(u, .36, .56, .60, .76)              # dorong
        p = Pose(r)
        p.hip(vec(-.012 * k, J['hips'][1] - .035 * o, r.stand - .006 - .012 * o), 2 * o, -4 * k, 0)
        p.trunk(4 * k + 5 * o, -6 * k + 4 * o, 0)
        p.look(9 * k - 4 * o, -8 * k, 0)
        p.foot('L', (.015, -.06, 0), 0, 6)
        p.foot('R', (-.015, .05, 0), -10 * o, 8)
        a = vec(-.205 * s, -.06, .87 * s)
        b = vec(-.215 * s, -.385 * s, 1.035) + vec(.05, -.085, 0) * o * s + vec(0, 0, -.025) * t
        f = vec(0, -.35, -1) * (1 - k) + vec(.45, -.9, -.12 - .3 * t) * k
        n = vec(1, 0, -.1) * (1 - k) + vec(.25, .1, -1) * k
        p.reach('R', a + (b - a) * k + vec(0, 0, .05) * (4 * k * (1 - k)), f, n, (.5, .75, -.6))
        g = pulse(u, .20, .28, .66, .74)
        p.curl['R'] = (.14 + .52 * g, .16 + .56 * g, .08 + .4 * g)
        p.arm('L', 2 - 8 * o, 9, 16 + 8 * k)
        return p
    C['open_door'] = (60, open_door)

    def squat(u):
        p = Pose(r)
        b = osc(u, 2)
        p.stoop = 0
        p.hip(vec(.006 * osc(u), .195 * s, .285 * s + .003 * b), 22, 0, .8 * osc(u))
        p.trunk(27 + b, 2 * osc(u), 0)
        p.look(-22 + 2 * osc(u, 1, .3), 10 * osc(u, 1, .1), 0)
        for q in 'LR':
            sg = SG[q]
            p.foot(q, (sg * .045, .0, 0), 0, 17, pole=(.42, -1, .5))
            p.reach(q, vec(sg * .075 + .004 * osc(u), -.40 * s, .43 * s), (-sg * .75, -.55, -.45), (-sg * .15, .35, -.9), (.9, .2, .1))
            p.curl[q] = (.26, .32, .15)
        return p
    C['squat'] = (120, squat)

    # --- duduk di kursi: pinggul di atas origin, jok 0,45
    def seated(u, recline=0, fwd=0.0, w=1.0):
        p = Pose(r)
        b = osc(u, 2)
        p.hip(vec(.003 * osc(u) * w, .012, SEAT + .133 * s), -6 - recline, 0, .5 * osc(u) * w)
        p.trunk(6 - recline * .3 + .8 * b + fwd, 0, -.4 * osc(u) * w)
        for q in 'LR':
            y = -.455 * s - J['foot_L'][1]
            p.foot(q, (SG[q] * .022, y, r.dangle + (.006 * osc(u, 2, .25 * (q == 'L')) if r.dangle else 0)), -14 if r.dangle else 0, 7, pole=(.10, -1, .35))
        return p

    def lap(p, q, dy=0.0, dx=0.0, dz=0.0):
        sg = SG[q]
        p.reach(q, vec(sg * (.135 + dx) * s, (-.215 + dy) * s, SEAT + (.232 + dz) * s), (-sg * .22, -1, -.10), (-sg * .10, .05, -1), (.75, .65, -.35))
        p.curl[q] = (.10, .14, .05)

    def sit(u):
        p = seated(u)
        p.look(2 + 1.5 * osc(u, 1, .3), 8 * osc(u, 1, .12), 0)
        lap(p, 'L'), lap(p, 'R')
        return p
    C['sit'] = (120, sit)

    def sit_idle(u):
        p = seated(u, 9, 0, 2)
        k = pulse(u, .30, .42, .62, .78)
        p.trunk(6 + .8 * osc(u, 2), 5 * k, -1.2 * osc(u))
        p.look(5 + 3 * osc(u, 1, .3), 16 * k - 5 * osc(u), 3 * k)
        lap(p, 'L', .02), lap(p, 'R', .05, .01)
        if r.dangle:                                            # anak: kaki mengayun bergantian
            for q in 'LR':
                w = osc(u, 3, .5 * (q == 'L'))
                p.foot(q, (SG[q] * .02, (-.47 - .07 * w) * s - J['foot_L'][1], r.dangle + .012 + .012 * w), -14 + 6 * w, 6, pole=(.10, -1, .35))
        else:
            p.foot('R', (-.03, -.52 * s - J['foot_L'][1], 0), 4 * max(0, osc(u, 4)) * pulse(u, .05, .15, .5, .6), 12, pole=(.12, -1, .35))
        return p
    C['sit_idle'] = (180, sit_idle)

    def eat(u):
        p = seated(u, 0, 5)
        k = pulse(u, .16, .40, .56, .82)              # piring -> mulut
        p.look(13 - 9 * k + 1.5 * osc(u, 3) * (1 - k), 2 * osc(u), 0)
        p.trunk(11 + 2 * k, 0, 0)
        plate = vec(-.075 * s + .02 * osc(u, 2) * (1 - k), -.375 * s, .845)
        mz = r.body.eye_z + r.body.mouth_z * r.body.hs - J['hips'][2]
        mouth = vec(-.100 * s, -.265 * s, SEAT + .133 * s + mz - .100 * s)
        p.reach('R', plate + (mouth - plate) * k + vec(-.02, -.05, 0) * (4 * k * (1 - k)), vec(.55, -.70, -.35) * (1 - k) + vec(.74, .20, .42) * k,
                vec(.35, .1, -1) * (1 - k) + vec(.30, .95, -.2) * k, (.75, .3, -.6))
        p.curl['R'] = (.50, .58, .55)
        p.reach('L', vec(.17 * s, -.315 * s, .795), (-.55, -.85, -.06), (-.05, 0, -1), (.7, .5, -.5))
        p.curl['L'] = (.10, .14, .05)
        return p
    C['eat'] = (90, eat)

    def work(u):
        p = seated(u, 0, 3)
        p.trunk(8, 1.5 * osc(u), 0)
        p.look(9 + 3 * pulse(u, .5, .56, .7, .78), 6 * osc(u, 1, .1), 0)
        for q, o in (('L', .0), ('R', .37)):
            sg = SG[q]
            tap = osc(u, 9, o)
            p.reach(q, vec(sg * (.105 + .012 * osc(u, 2, o)) * s, -.365 * s + .008 * osc(u, 3, o), .815 + .003 * tap), (-sg * .10, -1, -.10), (-sg * .08, 0, -1), (.7, .6, -.45))
            p.curl[q] = (.20 + .09 * tap, .24 + .09 * osc(u, 7, o + .2), .12)
        return p
    C['work'] = (90, work)

    # --- duduk bersimpuh, tangan menengadah
    def pray(u):
        p = Pose(r)
        b = osc(u, 2)
        p.stoop *= .5
        p.hip(vec(0, .02, .325 * s), 4, 0, 0)
        p.trunk(4 + .7 * b, 0, .5 * osc(u))
        p.look(17 + 1.5 * osc(u), 0, 0)
        for q in 'LR':
            sg = SG[q]
            p.ankle(q, (sg * .080 * s, .062 * s, .062 * s), rot('z', -sg * 8) @ rot('x', 158), (.16, -1, .15), -12)
            p.reach(q, vec(sg * .085 * s, -.270 * s, .640 * s + .004 * b), (-sg * .22, -.80, .52), (-sg * .20, .50, .82), (.65, .35, -.8))
            p.curl[q] = (.10, .12, .02)
        return p
    C['pray'] = (120, pray)

    # --- telentang, kepala ke +Y Blender (-Z runtime)
    def sleep(u):
        p = Pose(r)
        b = osc(u, 1)
        H = rot('x', -90)
        p.stoop = 0
        p.hip(vec(0, r.body.p['height'] / 2 * -1 + J['hips'][2], .128 * s), M=H @ eul(0, 0, 0))
        p.trunk(1.2 * b, 0, 0)
        p.look(13, 9, 0)
        off = r.body.p['height'] / 2
        for q in 'LR':
            sg = SG[q]
            A = vec(sg * .125 * s, -(off - J['foot_L'][2]) + .012, .080 * s)
            p.ankle(q, A, rot('z', sg * 0) @ H @ rot('z', sg * 24) @ rot('x', 22), (.25, 0, 1), 6)
        p.reach('L', vec(.165 * s, .13 * s, (.245 + .006 * b) * s), (-.93, -.28, .06), (.10, -.12, -1), (1, -.1, -.55))
        p.curl['L'] = (.14, .18, .05)
        p.reach('R', vec(-.285 * s, .050 * s, .060 * s), (-.10, -1, -.04), (.45, 0, -.9), (.9, .3, .25))
        p.curl['R'] = (.24, .30, .12)
        return p
    C['sleep'] = (150, sleep)
    return C


ORDER = ['idle', 'walk', 'run', 'sit', 'sit_idle', 'sleep', 'cook', 'eat', 'shower', 'open_door', 'work', 'use', 'talk', 'sweep', 'pray', 'squat']


def bake(arm, body, log=print):
    """Tulis semua klip sebagai action (kurva quaternion + translasi pinggul)."""
    r = Rig(body)
    C = clips(r)
    names = [b[0] for b in rig.BONES]
    R0 = {b: np.array(arm.data.bones[b].matrix_local.to_3x3()) for b in names}
    arm.animation_data_create()
    dur = {}
    for clip in ORDER:
        n, fn = C[clip]
        Q = np.empty((n + 1, len(names), 4))
        L = np.empty((n + 1, 3))
        miss = -9
        for i in range(n + 1):
            p = fn((i % n) / n)
            p.miss = -9
            p.solve()
            miss = max(miss, p.miss)
            for j, b in enumerate(names):
                q = rig.PARENT[b]
                D = p.D[b] if q is None else p.D[q].T @ p.D[b]
                t = Matrix((R0[b].T @ D @ R0[b]).tolist()).to_quaternion()
                t = np.array(t)
                if i and t @ Q[i - 1, j] < 0:
                    t = -t
                Q[i, j] = t
            L[i] = R0['hips'].T @ (p.pos['hips'] - r.J['hips'])
        act = bpy.data.actions.new(clip)
        act.use_fake_user = True
        slot = act.slots.new(id_type='OBJECT', name=arm.name)
        bag = act.layers.new('L').strips.new(type='KEYFRAME').channelbag(slot, ensure=True)
        fr = np.arange(n + 1, dtype=float)

        def curve(path, i, vals):
            fc = bag.fcurves.new(path, index=i)
            fc.keyframe_points.add(len(vals))
            fc.keyframe_points.foreach_set('co', np.stack([fr, vals], 1).ravel())
            fc.keyframe_points.foreach_set('interpolation', [1] * len(vals))
            fc.update()
        for j, b in enumerate(names):
            for i in range(4):
                curve(f'pose.bones["{b}"].rotation_quaternion', i, Q[:, j, i])
        for i in range(3):
            curve('pose.bones["hips"].location', i, L[:, i])
        dur[clip] = round(n / FPS, 4)
        if miss > 0.002:
            log(f'  !! {clip}: sasaran di luar jangkauan {miss * 100:.1f} cm')
    for b in arm.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return dur


def slip(arm, body, clip, speed):
    """Kecepatan mendatar titik tumit/bola kaki saat menapak dikurangi kecepatan jalan (m/s, rms) dan titik terendah."""
    r = Rig(body)
    n, fn = clips(r)[clip]
    err, low = [], 9
    for s in 'LR':
        an = r.J[f'foot_{s}']
        pts = {'tumit': (f'foot_{s}', vec(an[0], an[1] + .045 * r.s, 0)), 'bola': (f'foot_{s}', vec(r.J[f'toe_{s}'][0], r.J[f'toe_{s}'][1], 0))}
        tr = {k: [] for k in pts}
        for i in range(n * 2 + 1):
            p = fn((i / 2 % n) / n).solve()
            p.at(f'foot_{s}')
            for k, (b, q) in pts.items():
                tr[k].append(p.pos[b] + p.D[b] @ (q - r.J[b]))
        for t in tr.values():
            t = np.array(t)
            low = min(low, t[:, 2].min())
            v = np.diff(t[:, 1]) * FPS * 2
            on = (t[1:, 2] < .0004) & (t[:-1, 2] < .0004)
            err += list(v[on] - speed)
    hz = [fn(i / n).pos['hips'][2] for i in range(n)]
    return float(np.sqrt(np.mean(np.square(err)))), float(low), max(hz) - min(hz), r.J['hips'][2] - max(hz)
