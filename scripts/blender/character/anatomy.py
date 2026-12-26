"""
Anatomi berparameter: sendi, bidang tubuh, wajah, tangan, kaki.
Seluruh ukuran dasar untuk pria 1,70 m, lalu diskalakan oleh parameter.
Sisi L (kiri karakter) = x positif; sisi R hasil cermin.
"""
import numpy as np
from sdf import Field, vec, unit, ell, cone, chain, loft, smin, smax, sstep, ramp, rot

SOLE = 0.012   # tebal sol sandal: telapak kaki telanjang berada di z = SOLE

FACE = dict(jaw=1.0, chin=1.0, cheek=1.0, nose_w=1.0, nose_l=1.0, lip=1.0, eye=1.0, brow=1.0, ear=1.0, round=0.0,
            low=1.0, smile=1.0, mouth_w=1.0, eye_tilt=1.0, lid=1.0, skull_w=1.0, age=0.0, jowl=0.0, gaunt=0.0, brow_z=0.0, kumis=0.0)
DEFAULT = dict(
    sex='m', height=1.70, shoulder=1.0, hip=1.0, waist=1.0, limb=1.0, hand=1.0, foot=1.0, head=1.0, belly=0.0, bust=0.0, face={},
    scale=None,      # skala rangka; None = tinggi / 1,70 (anak: lebih kecil karena kepalanya relatif besar)
    build=None,      # penampang badan: m, f, atau c (anak)
    hunch=0.0, neck=1.0,
    stoop=0.0, bend=0.0, abd=0.0, walk=1.3, run=2.8, cadence=1.0,      # sikap dan gaya jalan (anim.py)
)


class Body:
    def __init__(self, p):
        self.p = p = {**DEFAULT, **p}
        self.f = {**FACE, **p['face']}
        self.s = s = p['scale'] or p['height'] / 1.70
        self.male = p['sex'] == 'm'
        self.build = p['build'] or p['sex']
        self.hs = p['head'] * (p['height'] / 1.70) ** 0.55     # kepala orang pendek relatif lebih besar
        self._joints()
        self.torso = loft(self._torso_sections())
        self.head = self._head_field()
        self.arm = self._arm_field()
        self.leg = self._leg_field()

    # -------------------------------------------------------- sendi
    def _joints(self):
        p, s = self.p, self.s
        hw, sw = p['hip'] * s, p['shoulder'] * s
        z = lambda v: SOLE + (v - SOLE) * s
        J = self.J = {}
        J['hips'] = vec(0, 0.004, z(0.935))
        J['spine'] = vec(0, 0.004, z(1.03))
        hu = p['hunch'] * s
        J['chest'] = vec(0, 0.012 + 0.012 * hu, z(1.165))
        J['neck'] = vec(0, 0.028 + 0.008 * hu, z(1.408))
        # kepala: puncak tengkorak = tinggi badan
        self.eye_z = p['height'] - 0.114 * self.hs
        self.E = vec(0, 0.002 - 0.024 * hu, self.eye_z)
        J['head'] = self.H(0, 0.014, -0.045)
        J['head_end'] = self.H(0, 0.014, 0.114)
        J['clavicle'] = vec(0.022 * s, -0.004, z(1.378))
        sh = J['upper_arm'] = vec(0.156 * sw, 0.018 - 0.008 * hu, z(1.330))
        a = unit(vec(0.56, 0.02, -0.83))
        el = J['forearm'] = sh + a * 0.282 * s
        b = unit(vec(0.525, -0.13, -0.84))
        wr = J['hand'] = el + b * 0.243 * s
        J['thigh'] = vec(0.090 * hw, 0.006, z(0.900))
        J['shin'] = vec(0.094 * (hw + s) / 2, 0.000, z(0.487))
        J['foot'] = vec(0.096 * (hw + s) / 2, 0.026 * s, z(0.092))
        ft = self.fs = p['foot'] * s
        J['toe'] = vec(J['foot'][0] + 0.010 * ft, J['foot'][1] - 0.133 * ft, SOLE + 0.020 * ft)
        J['toe_end'] = J['toe'] + vec(0.004, -0.062 * ft, -0.008 * ft)
        # kerangka tangan: f = arah jari, n = arah telapak (medial), t = arah ibu jari (depan)
        f = unit(vec(0.50, -0.10, -0.86))
        t = vec(0, -1, 0) - f * -f[1]
        t = unit(t)
        n = np.cross(f, t)
        n = n if n[0] < 0 else -n
        self.hf, self.ht, self.hn = f, t, n
        h = self.hh = p['hand'] * s
        at = self.at = lambda t_, f_, n_: wr + (t * t_ + f * f_ + n * n_) * h
        self.fingers = {}
        for name, kt, kf, ln, r, sp in (('index', 0.0285, 0.091, 0.070, 0.0092, 5), ('mid', 0.0085, 0.095, 0.078, 0.0094, 1),
                                        ('ring', -0.0110, 0.089, 0.072, 0.0089, -4), ('pinky', -0.0290, 0.078, 0.057, 0.0080, -10)):
            c = vec(kt, kf, -0.002)
            pts, ang = [at(*c)], 8
            for frac, dc in ((0.45, 0), (0.30, 16), (0.25, 12)):
                ang += dc
                ca, sa = np.cos(np.radians(ang)), np.sin(np.radians(ang))
                st = np.tan(np.radians(sp))
                c = c + vec(st * ca, ca, sa) * ln * frac
                pts.append(at(*c))
            self.fingers[name] = (pts, [r * h, r * 0.95 * h, r * 0.86 * h, r * 0.72 * h])
        self.fingers['thumb'] = ([at(0.018, 0.018, 0.008), at(0.046, 0.052, 0.020), at(0.0590, 0.083, 0.025), at(0.0640, 0.108, 0.024)],
                                 [0.0150 * h, 0.0122 * h, 0.0108 * h, 0.0085 * h])
        F = self.fingers
        J['thumb_01'], J['thumb_02'], J['thumb_end'] = F['thumb'][0][1], F['thumb'][0][2], F['thumb'][0][3]
        J['index_01'], J['index_02'], J['index_end'] = F['index'][0][0], F['index'][0][1], F['index'][0][3]
        for i, k in ((0, 'fingers_01'), (1, 'fingers_02'), (3, 'fingers_end')):
            J[k] = (F['mid'][0][i] + F['ring'][0][i] + F['pinky'][0][i]) / 3

    def H(self, x, y, z):
        """Koordinat lokal kepala (origin di garis mata) -> dunia."""
        return self.E + vec(x, y, z) * self.hs

    # -------------------------------------------------------- badan
    def _torso_sections(self):
        s, p = self.s, self.p
        z = lambda v: SOLE + (v - SOLE) * s
        if self.build == 'c':
            t = [(0.79, .010, .118, .070, .086, 2.2), (0.85, .008, .150, .086, .108, 2.3), (0.92, .006, .155, .094, .110, 2.4), (1.00, .006, .149, .099, .094, 2.4),
                 (1.08, .008, .143, .100, .084, 2.4), (1.18, .010, .145, .098, .084, 2.4), (1.28, .014, .146, .098, .092, 2.4),
                 (1.335, .018, .134, .084, .092, 2.2), (1.385, .022, .086, .054, .074, 2.1), (1.435, .026, .049, .042, .050, 2.0)]
        elif self.build == 'm':
            t = [(0.79, .010, .120, .070, .085, 2.2), (0.85, .008, .160, .086, .106, 2.3), (0.92, .006, .168, .094, .112, 2.4), (1.00, .006, .156, .096, .096, 2.4),
                 (1.08, .008, .145, .096, .084, 2.4), (1.18, .010, .154, .103, .088, 2.5), (1.28, .014, .160, .108, .100, 2.5),
                 (1.335, .018, .146, .092, .100, 2.3), (1.385, .022, .096, .060, .082, 2.1), (1.435, .026, .056, .046, .056, 2.0)]
        else:
            t = [(0.79, .010, .125, .070, .090, 2.2), (0.85, .010, .168, .088, .116, 2.3), (0.92, .008, .170, .094, .116, 2.3), (1.00, .006, .154, .094, .094, 2.3),
                 (1.09, .008, .130, .086, .078, 2.2), (1.18, .010, .138, .090, .082, 2.3), (1.28, .014, .146, .094, .092, 2.4),
                 (1.335, .018, .134, .080, .090, 2.2), (1.385, .022, .088, .052, .074, 2.1), (1.435, .026, .050, .042, .050, 2.0)]
        out = []
        for zz, cy, rx, rf, rb, n in t:
            w = ramp(zz, 1.30, 0.95)                      # 0 atas .. 1 bawah
            waist = np.exp(-((zz - 1.08) / 0.09) ** 2)
            mx = (p['shoulder'] * (1 - w) + p['hip'] * w) * (1 + (p['waist'] - 1) * waist)
            bl = p['belly'] * np.exp(-((zz - 1.05) / (0.14 if zz > 1.05 else 0.12)) ** 2)      # perut maju ke depan, bukan ke samping
            cy = cy + 0.022 * p['hunch'] * s * np.exp(-((zz - 1.29) / 0.10) ** 2)
            out.append((z(zz), cy, rx * s * mx * (1 + bl * 0.10), rf * s * (1 + bl), rb * s, n))
        return out

    def torso_field(self, F, k=0.02):
        s, J = self.s, self.J
        F.add(self.torso, 0.0)
        if self.p['bust']:
            b = self.p['bust']
            z = SOLE + (1.265 - SOLE) * s
            F.add(ell((0.070 * s, -0.070 * s, z), (0.056 * b * s, 0.054 * b * s, 0.058 * b * s)), 0.035)
        sh, nk = J['upper_arm'], J['neck']
        # trapesius, selangka
        F.add(cone(nk + vec(0.008, 0.018, 0.034 * s), sh + vec(-0.028, 0.006, -0.012 * s), 0.036 * s, 0.032 * s), 0.035)
        return F

    def neck_field(self, F):
        m, s, hs = self.male, self.s, self.hs
        r = {'m': 0.0535, 'f': 0.0450, 'c': 0.0430}[self.build] * s ** 0.5 * self.p['neck']
        a, b = self.J['neck'], self.H(0, 0.018, -0.052)
        F.add(cone(a + vec(0, 0.002, -0.03), b, r * 1.08, r * 0.98), 0.030)
        F.add(cone(self.H(0.044, 0.022, -0.055), a + vec(0.016, -0.036 * s, -0.012), 0.011 * hs, 0.009 * s), 0.022)   # otot leher
        if self.build == 'm':
            F.add(ell(self.H(0, 0.0205 - r, -0.122), (0.009, 0.009, 0.014)), 0.016)       # jakun
        return F

    def _head_field(self):
        F = Field()
        F.add(self.skull(), 0)
        self.face_field(F)
        self.neck_field(F)
        self.torso_field(F)
        self.eye_openings(F)
        self.ear(F)
        return F

    # -------------------------------------------------------- kepala
    def skull(self):
        h = self.hs
        return ell(self.H(0, 0.014, 0.034), (0.0745 * h * self.f['skull_w'], 0.0930 * h, 0.0800 * h))

    def face_field(self, F):
        h, f, m = self.hs, self.f, self.male
        lw = f['low']
        H = lambda x, y, z: self.H(x, y, z * lw if z < 0 else z)            # panjang wajah bawah
        e = lambda c, r, R=None: ell(H(*c), np.array(r) * h, R)
        c = lambda a, b, r1, r2: cone(H(*a), H(*b), r1 * h, r2 * h)
        jw, ch, rd = f['jaw'], f['chin'], f['round']
        F.add(e((0, -0.028, 0.036), (0.0640, 0.0580, 0.0560)), 0.03)                       # dahi
        F.add(e((0, -0.030, -0.028), (0.0572 * (.45 + .55 * jw) + rd * .001, 0.0530, 0.0640)), 0.03)          # wajah tengah
        F.add(e((0.040 * f['cheek'], -0.0470, -0.0240), (0.0235, 0.0290, 0.0200)), 0.030)  # tulang pipi
        F.add(e((0.032, -0.0480, -0.0500), (0.0240 + rd * .003, 0.0300 + rd * .003, 0.0260)), 0.026)   # pipi
        ja = (0.0440 * jw, 0.002, -0.0620)
        F.add(c(ja, (0.0130 * jw, -0.0690, -0.0970 * ch), 0.0125, 0.0130), 0.030)          # rahang
        F.add(c((0.0545, 0.004, -0.020), ja, 0.0135, 0.0120), 0.030)
        F.add(e((0, -0.030, -0.076), (0.0350 * jw, 0.0480, 0.0290)), 0.030)
        F.add(e((0, -0.0750, -0.0970 * ch), (0.0190 * jw, 0.0145, 0.0135)), 0.022)         # dagu
        b = f['brow'] * (1.0 if m else 0.62)
        F.add(c((0.012, -0.0800, 0.0170), (0.044, -0.0670, 0.0205), 0.0075 * b, 0.0070 * b), 0.020)    # tulang alis
        F.sub(e((0.0325, -0.0960, -0.0005), (0.0210, 0.0165, 0.0135)), 0.020)               # rongga mata
        # hidung
        nl, nw = f['nose_l'], f['nose_w']
        tip = -0.0345 * nl
        F.add(c((0, -0.0800, 0.0080), (0, -0.0985, tip + 0.006), 0.0060, 0.0082 * nw), 0.014)
        F.add(e((0, -0.1000, tip), (0.0096 * nw, 0.0100, 0.0086)), 0.008)
        F.add(e((0.0120 * nw, -0.0890, tip - 0.0022), (0.0062 * nw, 0.0105, 0.0066)), 0.0095)
        F.sub(e((0.0066 * nw, -0.0940, tip - 0.0082), (0.0036 * nw, 0.0056, 0.0036)), 0.0030)
        # mulut
        F.add(e((0, -0.0650, -0.0625), (0.0280, 0.0245, 0.0240)), 0.022)
        l = f['lip']
        my = -0.0635
        self.mouth_z = my * lw
        mw = self.mouth_w = 0.0245 * f['mouth_w']
        zc = self.lip_curve
        self.lip_up = [(0, -0.0905, my + .0046 * l), (mw * .27, -0.0902, my + .0052 * l), (mw * .61, -0.0862, my + .0024 * l + zc(mw * .61)), (mw, -0.0785, my + zc(mw))]
        self.lip_lo = [(0, -0.0890, my - .0056 * l), (mw * .33, -0.0880, my - .0054 * l + zc(mw * .33)), (mw * .65, -0.0842, my - .0040 * l + zc(mw * .65)), (mw * .98, -0.0785, my - .0006 + zc(mw * .98))]
        u = chain([H(*q) for q in self.lip_up], np.array([.0042, .0046, .0036, .0016]) * l * h, 0.002)
        w = chain([H(*q) for q in self.lip_lo], np.array([.0055, .0053, .0040, .0016]) * l * h, 0.002)
        F.add(u, 0.0045)
        F.add(w, 0.0016)
        F.sub(chain([H(q, y, my + zc(q)) for q, y in ((0, -.0955), (mw * .4, -.0945), (mw * .7, -.0885), (mw * .9, -.0830), (mw * 1.06, -.0795))],
                    np.array([.0011, .0011, .0011, .0011, .0011]) * h), 0.0022)
        F.sub(e((0, -0.0945, -0.0800), (0.0140, 0.0060, 0.0035)), 0.012)                    # lekuk bawah bibir
        F.sub(c((0, -0.0945, -0.0440), (0, -0.0950, -0.0535), 0.0016, 0.0020), 0.006)       # filtrum
        if rd > 1.5:
            F.add(e((0, -0.0420, -0.1080), (0.0085 * rd, 0.0300, 0.0145)), 0.024)            # lipatan bawah dagu
        if f['gaunt']:
            F.sub(e((0.0665, -0.0560, -0.0480), (0.0100, 0.0200, 0.0220)), 0.034 * f['gaunt'])
        if f['jowl']:
            F.add(e((0.0345 * jw, -0.0500, -0.0850), np.array((0.0150, 0.0200, 0.0150)) * (.6 + .4 * f['jowl'])), 0.022)
        if f['age']:
            a = f['age']
            q = np.array([H(x, -.135, z) for x, z in ((.0185 * nw, tip + .0040), (.0240, -.0455), (.0285, -.0545), (.0312, -.0620))])
            q = F.ray(q, vec(0, 1, 0), far=.12) - vec(0, .0005, 0)
            F.sub(chain(q, np.array([.0004, .0009, .0008, .0002]) * h * a), 0.0050)    # garis senyum, persis di permukaan
            F.add(e((0.0320, -0.0730, -0.0150), (0.0135, 0.0070, 0.0042)), 0.008 * a)         # kantung mata
        return F

    def lip_curve(self, x):
        """Garis bibir: sudut mulut naik (senyum tipis). x dalam satuan kepala."""
        return 0.0056 * self.f['smile'] * np.minimum(np.abs(x) / self.mouth_w, 1.08) ** 2.5

    def lip_bounds(self, P):
        """(val, garis tengah - z): val > 0 di dalam bibir. Dipakai memotong permukaan wajah, jadi bibir dan kulit satu permukaan."""
        q = (np.asarray(P) - self.E) / self.hs
        z = q[:, 2] / np.where(q[:, 2] < 0, self.f['low'], 1.0)
        a, l, my = np.minimum(np.abs(q[:, 0]) / self.mouth_w, 1.0), self.f['lip'], -0.0635
        c = self.lip_curve(q[:, 0])
        up = my + c + .0002 + (.0082 - .0014 * np.exp(-(a / .10) ** 2) + .0006 * np.exp(-((a - .22) / .12) ** 2)) * l * (1 - a ** 1.9)
        lo = my + c - .0004 - .0100 * l * (1 - a ** 2.4) ** .9
        v = np.minimum(np.minimum(up - z, z - lo), (1.0 - np.abs(q[:, 0]) / self.mouth_w) * .02)
        return np.where(q[:, 1] < -.055, v, -.02), z - (my + c)

    def eye_openings(self, F):
        """Kelopak = bola sedikit lebih besar dari bola mata, dilubangi bentuk almon."""
        h, k = self.hs, self.f['eye']
        self.eye_c = self.H(0.0316, -0.0664, 0.0)
        self.eye_r = 0.0128 * h * (0.5 + 0.5 * k)
        c, r = self.eye_c, self.eye_r
        self.ew, self.eu, self.el = 0.0150 * h * k, 0.0049 * h * k * self.f['lid'], 0.0042 * h * k
        F.add(ell(c, (r + 0.0020 * h,) * 3), 0.0100)
        # lipatan kelopak atas
        ts = np.linspace(-0.70, 0.78, 7)
        crease = [self.on_lid(t, self.lid_z(t, 1) + 0.0038 * h, r + 0.0032 * h) for t in ts]
        F.sub(chain(crease, [0.0003 * h] * 7), 0.0055)
        lo, hi = c + vec(-0.018 * h, -0.05 * h, -0.012 * h), c + vec(0.018 * h, -0.002 * h, 0.012 * h)

        def almond(P):
            t = (P[:, 0] - c[0]) / self.ew
            z = P[:, 2] - c[2]
            up, dn = self.lid_z(t, 1), self.lid_z(t, -1)
            d = np.maximum(z - up, dn - z) * 0.82
            d = np.where(np.abs(t) > 1, np.maximum(d, (np.abs(t) - 1) * self.ew * 0.7), d)
            return smax(d, P[:, 1] - (c[1] - 0.0035 * h), 0.001)
        F.sub((almond, lo, hi), 0.0012)

    def lid_z(self, t, side):
        """Tinggi tepi kelopak relatif pusat mata pada t = -1 (dalam) .. 1 (luar)."""
        t = np.asarray(t, float)
        tilt = 0.0012 * self.hs * t * self.f['eye_tilt']
        a = np.clip(1 - np.abs(t) ** 2.3, 0, 1) if side > 0 else -np.clip(1 - np.abs(t) ** 2.0, 0, 1)
        return tilt + a * (self.eu * (1 + 0.08 * t) if side > 0 else self.el * (1 + 0.10 * t))

    def on_lid(self, t, z, r):
        x = t * self.ew
        y = -np.sqrt(np.maximum(r * r - x * x - z * z, 1e-8))
        return self.eye_c + vec(x, y, z)

    def ear(self, F):
        H, h, k = self.H, self.hs, self.f['ear']
        c = H(0.0755 * self.f['skull_w'], 0.0170, -0.0120)
        R = rot('z', 28) @ rot('x', -10) @ rot('y', 6)     # bidang telinga: lokal y = depan-belakang, z = atas
        at = lambda y, z, x=0.0: c + R @ (vec(x, y, z) * h * k)
        F.add(ell(at(0, 0, -0.002), np.array([0.0045, 0.0145, 0.0260]) * h * k, R), 0.006)
        F.sub(ell(at(-0.0010, 0.001, 0.0060), np.array([0.0055, 0.0095, 0.0180]) * h * k, R), 0.004)
        a = np.radians(np.linspace(-150, 112, 12))         # heliks
        pts = [at(0.0155 * np.cos(q) * (1.0 if q > 0 else 0.86), 0.0270 * np.sin(q) + (0.002 if q > 0 else 0), 0.0030) for q in a[::1]]
        F.add(chain(pts, np.array([.0030] + [.0029] * 10 + [.0016]) * h * k), 0.0030)
        F.add(chain([at(0.004, 0.014, 0.0015), at(0.0068, 0.002, 0.003), at(0.003, -0.012, 0.002)], np.array([.0020, .0024, .0022]) * h * k), 0.004)
        F.add(ell(at(-0.0040, -0.0235, 0.0010), np.array([0.0036, 0.0072, 0.0072]) * h * k, R), 0.004)      # cuping
        F.add(ell(at(-0.0120, -0.003, 0.0030), np.array([0.0030, 0.0036, 0.0060]) * h * k, R), 0.003)       # tragus

    # -------------------------------------------------------- lengan & tangan
    def _arm_field(self):
        F, J, s = Field(), self.J, self.s
        q = self.p['limb'] * s * (1.0 if self.male else 0.86)
        sh, el, wr = J['upper_arm'], J['forearm'], J['hand']
        a, b = unit(el - sh), unit(wr - el)
        out = unit(np.cross(a, vec(0, 1, 0)))
        out = out if out[0] > 0 else -out
        lu, lf = np.linalg.norm(el - sh), np.linalg.norm(wr - el)
        F.add(chain([sh, sh + a * lu * .5, el], [0.0430 * q, 0.0400 * q, 0.0345 * q], 0.01), 0)
        F.add(ell(sh + a * 0.045 * s + out * 0.004, (0.043 * q, 0.047 * q, 0.066 * q), np.stack([out, vec(0, 1, 0), a], 1)), 0.03)    # deltoid
        F.add(ell(sh + a * lu * .60 + vec(0, -0.010, 0), (0.030 * q, 0.034 * q, 0.075 * s), np.stack([out, vec(0, 1, 0), a], 1)), 0.03)
        F.add(chain([el, el + b * lf * .28, el + b * lf * .72, wr], [0.0345 * q, 0.0385 * q, 0.0275 * q, 0.0235 * q], 0.01), 0.02)
        h, at, n = self.hh, self.at, self.hn
        hq = h * (1.0 if self.male else 0.90)
        # pergelangan pipih, telapak
        F.add(cone(at(0.008, -0.012, 0), at(0.012, 0.022, 0), 0.0185 * hq, 0.0165 * hq), 0.012)
        F.add(cone(at(-0.008, -0.012, 0), at(-0.012, 0.022, 0), 0.0180 * hq, 0.0160 * hq), 0.012)
        for name, wt in (('index', 0.013), ('mid', 0.005), ('ring', -0.005), ('pinky', -0.013)):
            pts, r = self.fingers[name]
            F.add(cone(at(wt, 0.022, 0), pts[0], 0.0140 * hq, 0.0112 * hq), 0.010)
        F.add(ell(at(0.026, 0.040, 0.011), np.array([0.0145, 0.028, 0.0125]) * hq, np.stack([self.ht, self.hf, n], 1)), 0.012)    # pangkal ibu jari
        F.add(ell(at(-0.021, 0.042, 0.008), np.array([0.0110, 0.030, 0.0105]) * hq, np.stack([self.ht, self.hf, n], 1)), 0.010)
        k = 1.0 if self.male else 0.86
        G = Field()
        for name in ('index', 'mid', 'ring', 'pinky'):
            pts, r = self.fingers[name]
            G.add(chain(pts, np.array(r) * k, 0.001), 0.0008)
            G.add(ell(pts[1] - n * 0.001 * h, (r[1] * k * 1.05,) * 3), 0.004)
        lo = np.min([o[2] for o in G.ops], 0)
        hi = np.max([o[3] for o in G.ops], 0)
        F.add((G, lo, hi), 0.0065)
        pts, r = self.fingers['thumb']
        F.add(chain(pts, np.array(r) * k, 0.002), 0.0075)
        return F

    # -------------------------------------------------------- tungkai & kaki
    def _leg_field(self):
        F, J, s = Field(), self.J, self.s
        q = self.p['limb'] * s * (1.0 if self.male else 0.98)
        hp, kn, an = J['thigh'], J['shin'], J['foot']
        v = kn - hp
        F.add(chain([hp + vec(-.002, 0, .02), hp + v * .35 + vec(0, -.006, 0), hp + v * .75, kn], [0.0880 * q, 0.0740 * q, 0.0560 * q, 0.0500 * q], 0.02), 0)
        w = an - kn
        F.add(chain([kn, kn + w * .5 + vec(0, 0.004, 0), an + vec(0, 0.002, 0.03)], [0.0480 * q, 0.0420 * q, 0.0320 * q], 0.02), 0.03)
        F.add(ell(kn + w * .30 + vec(0.002, 0.020 * s, 0), (0.045 * q, 0.044 * q, 0.105 * s)), 0.03)        # betis
        F.add(ell(kn + vec(0, -0.022 * s, 0.004), (0.030 * q, 0.030 * q, 0.036 * q)), 0.02)                 # tempurung
        t = self.fs
        x, y = an[0], an[1]
        z = SOLE
        at = lambda a, b, c: vec(x + a * t, y - b * t, z + c * t)
        F.add(cone(an + vec(0, 0.002, 0.03), at(0, -0.030, 0.034), 0.0310 * q, 0.0270 * t), 0.020)          # tumit
        F.add(ell(at(0, -0.030, 0.026), np.array([0.0300, 0.0340, 0.0300]) * t), 0.015)
        F.add(cone(an + vec(0, -0.004, -0.018), at(0.006, 0.090, 0.022), 0.0330 * t, 0.0230 * t), 0.030)    # punggung kaki
        F.add(cone(at(0.018, -0.010, 0.020), at(0.030, 0.105, 0.016), 0.0220 * t, 0.0165 * t), 0.022)
        F.add(cone(at(-0.022, 0.120, 0.018), at(0.036, 0.100, 0.015), 0.0200 * t, 0.0150 * t), 0.022)       # bola kaki
        F.add(ell(at(0.022, 0.0, 0.066), np.array([0.013, 0.013, 0.013]) * t), 0.012)                       # mata kaki
        F.add(ell(at(-0.024, 0.002, 0.074), np.array([0.013, 0.013, 0.013]) * t), 0.012)
        self.toes = []
        for i, (a, b, ln, r) in enumerate(((-0.0230, 0.128, 0.050, .0125), (-0.0030, 0.132, 0.047, .0090), (0.0120, 0.127, 0.042, .0085), (0.0260, 0.119, 0.037, .0080), (0.0390, 0.108, 0.033, .0078))):
            o = (0.03, 0.02, 0.03, 0.05, 0.09)[i]
            p0, p1, p2 = at(a, b, 0.016), at(a + o * ln, b + ln * .55, 0.016 if i else 0.014), at(a + o * ln, b + ln, 0.0095 if i else 0.0115)
            self.toes.append(p2)
            F.add(chain([p0, p1, p2], [r * t, r * t * .95, r * t * .88], 0.002), 0.004 if i else 0.006)
        F.cut(lambda P: SOLE - P[:, 2], 0.006)
        return F

    def limbs_offset(self, d):
        """Bidang torso + lengan + tungkai digembungkan d (untuk pakaian)."""
        F = Field()
        self.torso_field(F)
        A, L = self.arm, self.leg
        return lambda P: smin(smin(F(P), A(P), 0.03), L(P), 0.03) - d
