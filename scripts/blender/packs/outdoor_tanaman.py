"""
Helper tanaman untuk pack outdoor. Tidak mendaftarkan aset.

Rimbun mengumpulkan ribuan helai daun, batang, dan inti tajuk ke SATU mesh dengan normal kustom
(condong ke luar tajuk) supaya pencahayaannya lembut. Koordinat Blender: Z ke atas, depan = -Y.
Pemakaian: rb = Rimbun(); rb.helai(...); rb.batang(...); rb.jadi()
"""
import bpy, math, random
from mathutils import Matrix, Vector, noise
from mathutils.geometry import delaunay_2d_cdt
import griya as g

V = Vector
ATAS = V((0, 0, 1))
HIJAU3 = (('daun_hijau', 0.55), ('daun_tua', 0.3), ('daun_muda', 0.15))


def pilih(rnd, bobot):
    """Pilih id material dari ((id, bobot), ...)."""
    x = rnd.random() * sum(b for _, b in bobot)
    for m, b in bobot:
        x -= b
        if x <= 0:
            return m
    return bobot[-1][0]


def acak_arah(rnd):
    z, a = rnd.uniform(-1, 1), rnd.uniform(0, math.tau)
    r = math.sqrt(1 - z * z)
    return V((r * math.cos(a), r * math.sin(a), z))


def fibonacci(n, zmin=-1.0):
    """n arah merata pada bola, hanya bagian z >= zmin."""
    out = []
    for i in range(n):
        z = 1 - (1 - zmin) * (i + 0.5) / n
        r, a = math.sqrt(max(0, 1 - z * z)), i * 2.399963
        out.append(V((r * math.cos(a), r * math.sin(a), z)))
    return out


def kerangka(d, atas=ATAS):
    """(maju, samping, normal) ortonormal; normal sedekat mungkin dengan `atas`."""
    d = d.normalized()
    s = d.cross(atas)
    s = d.orthogonal() if s.length < 1e-4 else s
    s.normalize()
    return d, s, s.cross(d).normalized()


def lengkung(p, az, e0, e1, panjang, n=8, pangkat=1.0):
    """Titik busur tangkai: arah azimut az, elevasi berubah e0 -> e1 (derajat)."""
    p, pts, a = V(p), [V(p)], math.radians(az)
    for i in range(n):
        e = math.radians(e0 + (e1 - e0) * ((i + 0.5) / n) ** pangkat)
        p = p + V((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) * (panjang / n)
        pts.append(p)
    return pts


def pada(pts, t):
    """Posisi dan arah pada t (0..1) sepanjang polyline berjarak sama."""
    x = max(0.0, min(1.0, t)) * (len(pts) - 1)
    i = min(int(x), len(pts) - 2)
    a = (pts[i] - pts[i - 1]) if i else (pts[1] - pts[0])
    b = pts[i + 1] - pts[i]
    return pts[i].lerp(pts[i + 1], x - i), a.lerp(b, min(1, x - i + 0.5)).normalized()


def dahan(p0, p1, n=5, goyang=0.06, angkat=0.0, rnd=random):
    """Titik cabang berkelok dari p0 ke p1; angkat > 0 melengkung ke atas."""
    p0, p1 = V(p0), V(p1)
    L = (p1 - p0).length
    out = []
    for i in range(n + 1):
        t = i / n
        k = math.sin(math.pi * t)
        j = V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.5, 0.5))) * goyang * L * (k if 0 < i < n else 0)
        out.append(p0.lerp(p1, t) + j + ATAS * (angkat * L * k))
    return out


class Rimbun:
    def __init__(self, nama='daun'):
        self.nama, self.v, self.n, self.f, self.uv, self.m, self.bahan = nama, [], [], [], [], [], []

    def tris(self):
        return sum(len(f) - 2 for f in self.f)

    def tambah(self, verts, normals, faces, uvs, bahan):
        """Tambah potongan. Arah lilitan muka disesuaikan otomatis dengan normal yang diminta."""
        k = len(self.v)
        if bahan not in self.bahan:
            self.bahan.append(bahan)
        mi = self.bahan.index(bahan)
        self.v += verts
        self.n += normals
        self.uv += uvs
        for f in faces:
            geo = (verts[f[1]] - verts[f[0]]).cross(verts[f[2]] - verts[f[0]])
            ref = sum((normals[i] for i in f), V((0, 0, 0)))
            self.f.append(tuple(k + i for i in (f if geo.dot(ref) >= 0 else f[::-1])))
            self.m.append(mi)

    # ---- helai sederhana: 2 tris (baris=1), 4 (2), 6 (3); tengah=True memberi lipatan tulang daun (x2)
    def helai(self, p, arah, panjang, lebar, bahan, atas=ATAS, baris=2, lengkung=0.25, lipat=0.0, tengah=False,
              luar=None, halus=0.65, puncak=0.42):
        """Daun tunggal dari pangkal p ke `arah`. luar = Vector/fungsi(p) arah luar tajuk untuk normal halus.
        puncak = letak bagian terlebar (0..1)."""
        d, s, u = kerangka(arah, atas)
        o = luar(p) if callable(luar) else luar
        if o is not None and u.dot(o) < 0:
            nn = -u
        else:
            nn = u
        verts, nor, uvs, rows = [], [], [], []

        def tulis(q, sisi, x, y):
            m = nn + s * (sisi * (0.25 if tengah else 0.15))
            if o is not None:
                m = m.lerp(o, halus)
            verts.append(q)
            nor.append(m.normalized())
            uvs.append((x, y))
            return len(verts) - 1
        for i in range(baris + 2):
            t = i / (baris + 1)
            if 0 < i <= baris:
                t = puncak if baris == 1 else 0.24 + (0.74 - 0.24) * (i - 1) / (baris - 1)
            c = p + d * (panjang * t * (1 - 0.12 * abs(lengkung) * t)) - u * (panjang * lengkung * t * t)
            if i in (0, baris + 1):
                rows.append([tulis(c, 0, 0, panjang * t)])
                continue
            w = lebar / 2 * (math.sin(math.pi * t ** (math.log(0.5) / math.log(puncak))) ** 0.7 if baris > 1 else 1)
            r = [tulis(c - s * w + u * (w * lipat), -1, -w, panjang * t)]
            if tengah:
                r.append(tulis(c, 0, 0, panjang * t))
            r.append(tulis(c + s * w + u * (w * lipat), 1, w, panjang * t))
            rows.append(r)
        faces = []
        for a, b in zip(rows, rows[1:]):
            if len(a) == 1:
                faces += [(a[0], b[j], b[j + 1]) for j in range(len(b) - 1)]
            elif len(b) == 1:
                faces += [(a[j], b[0], a[j + 1]) for j in range(len(a) - 1)]
            else:
                faces += [(a[j], b[j], b[j + 1], a[j + 1]) for j in range(len(a) - 1)]
        self.tambah(verts, nor, faces, uvs, bahan)

    def batang(self, pts, r0, r1=None, bahan='kulit_pohon', seg=6, radii=None, tutup=True, kasar=0.0):
        """Tabung meruncing murah (batang, dahan, tangkai)."""
        r1 = r0 if r1 is None else r1
        n = len(pts)
        verts, nor, uvs, faces = [], [], [], []
        nrm, L = None, 0.0
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
            nrm = t.orthogonal() if nrm is None else nrm - t * nrm.dot(t)
            nrm.normalize()
            b = t.cross(nrm)
            r = radii[i] if radii else r0 + (r1 - r0) * i / (n - 1)
            L += (p - pts[i - 1]).length if i else 0
            for j in range(seg + 1):
                a = math.tau * j / seg
                o = nrm * math.cos(a) + b * math.sin(a)
                k = 1 + kasar * noise.noise((p + o * r) * 5 + V((3.1, 7.7, 1.3))) if kasar else 1
                verts.append(p + o * (r * k))
                nor.append(o)
                uvs.append((a * max(r0, r1), L))
        for i in range(n - 1):
            for j in range(seg):
                a = i * (seg + 1) + j
                faces.append((a, a + 1, a + seg + 2, a + seg + 1))
        if tutup:
            t = (pts[-1] - pts[-2]).normalized()
            k = len(verts)
            for j in range(seg):
                verts.append(V(verts[(n - 1) * (seg + 1) + j]))
                nor.append(t)
                uvs.append((verts[-1].x, verts[-1].y))
            faces.append(tuple(range(k, k + seg)))
        self.tambah(verts, nor, faces, uvs, bahan)

    def upih(self, pusat, r, z0, z1, az, buka, bahan):
        """Pelepah kering/segar yang membungkus batang semu: pusat(z) dan r(z) fungsi, ujung atas meruncing."""
        verts, nor, uvs, faces = [], [], [], []
        for i in range(4):
            t = i / 3
            z = z0 + (z1 - z0) * t
            for j in range(4):
                a = math.radians(az + buka * (j / 3 - 0.5) * (1 - 0.92 * t * t))
                o = V((math.cos(a), math.sin(a), 0))
                verts.append(pusat(z) + o * (r(z) * 1.05 + 0.003 + 0.01 * t))
                nor.append(o)
                uvs.append((r(z) * a, z))
        for i in range(3):
            for j in range(3):
                k = i * 4 + j
                faces.append((k, k + 1, k + 5, k + 4))
        self.tambah(verts, nor, faces, uvs, bahan)

    def bola(self, c, jari, bahan, seg=8, cincin=6, kasar=0.0, benih=0.0, miring=None, bentuk=None):
        """Elipsoid low-poly: inti tajuk, buah. bentuk(t) = pengali radius sepanjang z (t -1..1)."""
        c = V(c)
        R = miring or Matrix.Identity(3)
        verts, nor, uvs, faces = [], [], [], []
        for i in range(cincin + 1):
            th = math.pi * i / cincin
            for j in range(seg + 1):
                a = math.tau * (j % seg) / seg
                o = V((math.sin(th) * math.cos(a), math.sin(th) * math.sin(a), -math.cos(th)))
                k = (1 + kasar * noise.noise(o * 1.9 + V((benih, 2.3 * benih, 0)))) if kasar else 1
                m = bentuk(o.z) if bentuk else 1
                q = V((o.x * jari[0] * m, o.y * jari[1] * m, o.z * jari[2])) * k
                verts.append(c + R @ q)
                nor.append((R @ V((o.x / jari[0], o.y / jari[1], o.z / jari[2]))).normalized())
                uvs.append((math.tau * j / seg * max(jari), th * jari[2]))
        for i in range(cincin):
            for j in range(seg):
                a = i * (seg + 1) + j
                q = (a, a + 1, a + seg + 2, a + seg + 1)
                faces.append(q[1:] if i == 0 else (q[0], q[1], q[2]) if i == cincin - 1 else q)
        self.tambah(verts, nor, faces, uvs, bahan)

    # ---- daun majemuk / khas
    def gugus(self, p, luar, n, panjang, lebar, rnd, bobot=HIJAU3, buka=1.0, kulai=0.35, baris=2, halus=0.65, normal=None):
        """Karangan daun di ujung ranting: n helai memancar mengelilingi arah `luar`, sedikit terkulai."""
        luar = luar.normalized()
        s = luar.orthogonal().normalized()
        b = luar.cross(s)
        a0 = rnd.uniform(0, math.tau)
        for i in range(n):
            a = a0 + math.tau * i / n + rnd.uniform(-0.25, 0.25)
            k = buka * rnd.uniform(0.7, 1.25)
            d = luar * rnd.uniform(0.35, 0.8) + (s * math.cos(a) + b * math.sin(a)) * k - ATAS * (kulai * rnd.uniform(0.6, 1.4))
            f = rnd.uniform(0.75, 1.15)
            self.helai(p, d, panjang * f, lebar * f, pilih(rnd, bobot), atas=luar, baris=baris,
                       lengkung=rnd.uniform(0.1, 0.35), luar=normal or luar, halus=halus)

    def tajuk(self, gumpal, jarak, rnd, panjang, lebar, per_gugus=7, bobot=HIJAU3, pusat=None, inti=0.8, zmin=-0.75,
              buka=1.0, kulai=0.35, baris=2, bahan_inti='daun_tua', seg_inti=9, cincin_inti=6, normal_pusat=0.4):
        """Tajuk dari beberapa gumpal elipsoid [(pusat, (rx, ry, rz)), ...]. jarak = jarak antar gugus daun (m).
        Gugus yang tertimbun gumpal lain dilewati. Mengembalikan titik ujung gugus (untuk buah/bunga)."""
        gumpal = [(V(c), V(r)) for c, r in gumpal]
        pusat = V(pusat) if pusat is not None else sum((c for c, _ in gumpal), V((0, 0, 0))) / len(gumpal)
        ujung = []
        for k, (c, r) in enumerate(gumpal):
            if inti:
                self.bola(c, r * inti, bahan_inti, seg_inti, cincin_inti, kasar=0.35, benih=k * 1.7 + 0.5)
            luas = 4 * math.pi * ((r.x * r.y) ** 1.6 / 3 + (r.x * r.z) ** 1.6 / 3 + (r.y * r.z) ** 1.6 / 3) ** (1 / 1.6)
            for o in fibonacci(max(4, round(luas * (1 - zmin) / 2 / jarak ** 2)), zmin):
                o = (o + acak_arah(rnd) * 0.18).normalized()
                q = c + V((o.x * r.x, o.y * r.y, o.z * r.z)) * rnd.uniform(0.84, 1.0)
                if any(j != k and sum(((q[i] - c2[i]) / r2[i]) ** 2 for i in range(3)) < 0.72 for j, (c2, r2) in enumerate(gumpal)):
                    continue
                luar = V((o.x / r.x, o.y / r.y, o.z / r.z)).normalized()
                nn = (luar * (1 - normal_pusat) + (q - pusat).normalized() * normal_pusat + ATAS * 0.15).normalized()
                self.gugus(q - luar * panjang * 0.25, luar, per_gugus, panjang, lebar, rnd, bobot, buka, kulai, baris, normal=nn)
                ujung.append((q, luar))
        return ujung

    def pelepah(self, pts, pasang, panjang, lebar, rnd, bobot, tangkai='daun_muda', r=0.012, mulai=0.16, vee=0.35, kulai=0.45, baris=2, maju=0.6):
        """Daun menyirip (palem, pakis): tulang mengikuti pts, `pasang` pasang anak daun."""
        self.batang(pts, r, r * 0.25, tangkai, seg=4, tutup=False)
        for i in range(pasang):
            t = mulai + (0.995 - mulai) * i / (pasang - 1)
            x = (t - mulai) / (1 - mulai)
            p, d = pada(pts, t)
            d, s, u = kerangka(d)
            L = panjang * (0.5 + 0.5 * math.sin(math.pi * min(1, x * 0.8 + 0.18))) * (1 - 0.45 * x ** 3)
            for sisi in (-1, 1):
                a = d * (maju + 0.9 * x * x) + s * sisi + u * (vee + rnd.uniform(-0.12, 0.12))
                n = (u * 0.8 + s * sisi * 0.25 + ATAS * 0.3).normalized()
                self.helai(p, a, L * rnd.uniform(0.9, 1.08), lebar, pilih(rnd, bobot), atas=u, baris=baris,
                           lengkung=kulai * rnd.uniform(0.7, 1.3), luar=n, halus=0.5, puncak=0.35)

    def daun_pisang(self, pts, lebar, rnd, bahan='daun_hijau', potong=13, sobek=0.45, tulang='daun_muda', r=0.022, kulai=35, mulai=0.14, layu=False):
        """Helai lebar pisang dengan sobekan antar tulang; pts = kurva pelepah termasuk tangkai."""
        self.batang(pts, r, r * 0.2, tulang, seg=5, tutup=False)
        for sisi in (-1, 1):
            verts, nor, uvs, faces = [], [], [], []

            def titik(t, k, sudut, geser):
                """k 0..1 dari tulang ke tepi."""
                x = (t - mulai) / (1 - mulai)
                w = lebar / 2 * max(0.02, math.sin(math.pi * min(1, max(0, x)) ** 0.85)) ** 0.5
                p, d = pada(pts, t + (geser + 0.05) * k)
                d, s, u = kerangka(d)
                a1, a2 = math.radians(18), math.radians(18 - sudut)
                m = min(k, 0.5) * w
                q = p + (s * sisi * math.cos(a1) + u * math.sin(a1)) * m + (s * sisi * math.cos(a2) + u * math.sin(a2)) * (max(0, k - 0.5) * w)
                aa = a1 if k < 0.4 else (a1 + a2) / 2 if k < 0.7 else a2
                n = (u * math.cos(aa) - s * sisi * math.sin(aa))
                verts.append(q + u * 0.004)
                nor.append((n + ATAS * 0.25).normalized())
                uvs.append((k * w, t * 2))
                return len(verts) - 1
            sudut, baru = kulai + rnd.uniform(-10, 10), True
            kiri = None
            for i in range(potong):
                t0, t1 = (mulai + (1 - mulai) * (i + e) / potong for e in (0, 1))
                if baru:
                    kiri = [titik(t0, k, sudut, 0.018 * (i > 0)) for k in (0, 0.5, 1)]
                putus = i < potong - 1 and rnd.random() < sobek
                kanan = [titik(t1, k, sudut, -0.018 * putus) for k in (0, 0.5, 1)]
                for a in (0, 1):
                    faces.append((kiri[a], kiri[a + 1], kanan[a + 1], kanan[a]))
                kiri, baru = kanan, putus
                if putus:
                    sudut = kulai + rnd.uniform(-22, 38) * (1.6 if layu else 1)
            self.tambah(verts, nor, faces, uvs, bahan)

    def daun_belah(self, p, arah, atas, panjang, bahan, rnd, belah=4, lubang=3, lengkung=0.25, lipat=0.18, luar=None):
        """Daun monstera: bentuk hati, belahan dalam sampai dekat tulang, dan lubang sungguhan."""
        d, s, u = kerangka(arah, atas)
        kontrol = [(0.012, 0.0), (0.05, -0.11), (0.16, -0.21), (0.31, -0.19), (0.44, -0.06), (0.5, 0.13), (0.48, 0.33), (0.41, 0.53),
                   (0.3, 0.72), (0.15, 0.88), (0.0, 1.0)]

        def garis(x):
            """Catmull-Rom pada titik kontrol, x 0..1."""
            y = x * (len(kontrol) - 1)
            i = min(int(y), len(kontrol) - 2)
            q = [V(kontrol[max(0, min(len(kontrol) - 1, i + j))]) for j in (-1, 0, 1, 2)]
            t = y - i
            return 0.5 * (2 * q[1] + (q[2] - q[0]) * t + (2 * q[0] - 5 * q[1] + 4 * q[2] - q[3]) * t * t + (3 * q[1] - q[0] - 3 * q[2] + q[3]) * t ** 3)

        def bidang(x, y):
            z = lipat * abs(x) - 0.42 * abs(x) ** 2 - lengkung * max(0, y) ** 2 - 0.5 * min(0, y) ** 2
            return p + (d * y + s * x + u * z) * panjang
        for sisi in (-1, 1):
            cuts = [0.40 + 0.46 * (i + rnd.uniform(0.3, 0.6)) / belah for i in range(belah)] if belah else []
            pts, x, dx = [], 0.0, 0.05
            tanda = sorted([(c, 'c') for c in cuts] + [(i * dx, 'o') for i in range(21)])
            for x, jenis in tanda:
                if jenis == 'o':
                    if all(abs(x - c) > 0.026 for c in cuts):
                        pts.append(garis(x))
                    continue
                a, o, b = garis(x - 0.013), garis(x), garis(x + 0.013)
                m = V((0, o.y * 0.72 + 0.02))
                tg = (b - a).normalized()
                dalam = rnd.uniform(0.52, 0.72)
                q = o.lerp(m, dalam)
                pts += [a, q - tg * 0.02, o.lerp(m, dalam + 0.07), q + tg * 0.02, b]
            pts += [V((0, y)) for y in (0.84, 0.68, 0.52, 0.36, 0.2, 0.07)]
            rings = [pts]
            for i in range(lubang):
                y = 0.14 + 0.5 * (i + rnd.uniform(0.25, 0.6)) / max(1, lubang)
                c, e = V((0.105 + rnd.uniform(-0.01, 0.015), y)), rnd.uniform(0.8, 1.15)
                rings.append([c + V((0.045 * e * math.cos(a) * 0.9 + 0.012 * math.sin(a), 0.026 * e * math.sin(a) + 0.02 * math.cos(a)))
                              for a in (math.tau * j / 6 for j in range(6))])
            co, ed = [], []
            for r in rings:
                k = len(co)
                co += r
                ed += [(k + j, k + (j + 1) % len(r)) for j in range(len(r))]
            co += [V((0.24, y)) for y in (0.0, 0.18, 0.36, 0.54)]

            def di_dalam(q, r):
                h = False
                for a, b in zip(r, r[1:] + r[:1]):
                    if (a.y > q.y) != (b.y > q.y) and q.x < (b.x - a.x) * (q.y - a.y) / (b.y - a.y) + a.x:
                        h = not h
                return h
            ov, _, of, *_ = delaunay_2d_cdt(co, ed, [], 0, 1e-6)
            tri = []
            for f in of:
                q = sum((ov[i] for i in f), V((0, 0))) / len(f)
                if di_dalam(q, rings[0]) and not any(di_dalam(q, r) for r in rings[1:]):
                    tri.append(tuple(f))
            pakai = sorted({i for f in tri for i in f})
            peta = {i: j for j, i in enumerate(pakai)}
            verts = [bidang(ov[i].x * sisi, ov[i].y) for i in pakai]
            nor = []
            for i in pakai:
                n = u * 1.0 - s * (sisi * (lipat - 0.84 * ov[i].x)) + d * (2 * lengkung * max(0, ov[i].y))
                nor.append((n.normalized().lerp(luar, 0.3) if luar else n).normalized())
            self.tambah(verts, nor, [tuple(peta[i] for i in f) for f in tri], [(ov[i].x * sisi * panjang, ov[i].y * panjang) for i in pakai], bahan)

    # ---- potongan yang menyatu: titik berimpit disatukan oleh jadi(satu=True), sehingga satu dahan = satu bagian lepas
    #      dan lod.py dapat menyederhanakannya (jatah minimum 12 segitiga per bagian lepas)
    def pita(self, pts, r0, r1, bahan, atas=ATAS):
        """Ranting/tulang daun berpenampang V; garis tengahnya melewati pts persis sebagai titik mesh."""
        n, verts, nor, uvs, faces, L = len(pts), [], [], [], [], 0.0
        for i, p in enumerate(pts):
            d, s, u = kerangka(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)], atas)
            r = r0 + (r1 - r0) * i / (n - 1)
            L += (p - pts[i - 1]).length if i else 0
            verts += [p - s * r - u * r * 1.2, V(p), p + s * r - u * r * 1.2]
            nor += [(u - s).normalized(), u, (u + s).normalized()]
            uvs += [(-r, L), (0, L), (r, L)]
            if i:
                k = 3 * i
                faces += [(k - 3, k - 2, k + 1, k), (k - 2, k - 1, k + 2, k + 1)]
        self.tambah(verts, nor, faces, uvs, bahan)

    def dahan_daun(self, pts, rnd, per_gugus, panjang, lebar, bobot=HIJAU3, mulai=1, r=0.006, bahan='kulit_pohon', luar=ATAS, **kw):
        """Ranting + gugus daun di tiap titik pts[mulai:]; seluruhnya satu bagian lepas."""
        self.pita(pts, r, r * 0.4, bahan)
        for i in range(mulai, len(pts)):
            o = luar(pts[i]) if callable(luar) else luar
            self.gugus(pts[i], o, per_gugus, panjang, lebar, rnd, bobot(i / (len(pts) - 1)) if callable(bobot) else bobot, **kw)

    def sirip(self, pts, panjang, lebar, rnd, bobot, tangkai='daun_muda', r=0.016, mulai=2, vee=0.3, kulai=0.4, baris=2, maju=0.5):
        """Pelepah menyirip yang menyatu: sepasang anak daun di tiap titik pts[mulai:]."""
        self.pita(pts, r, r * 0.25, tangkai)
        n = len(pts)
        for i in range(mulai, n):
            x = (i - mulai) / max(1, n - 1 - mulai)
            d, s, u = kerangka(pts[min(i + 1, n - 1)] - pts[i - 1])
            L = panjang * (0.45 + 0.55 * math.sin(math.pi * min(1, x * 0.75 + 0.2))) * (1 - 0.4 * x ** 3)
            for sisi in (-1, 1):
                a = d * (maju + x * x) + s * sisi + u * (vee + rnd.uniform(-0.12, 0.12))
                self.helai(pts[i], a, L * rnd.uniform(0.9, 1.08), lebar, pilih(rnd, bobot), atas=u, baris=baris, lengkung=kulai * rnd.uniform(0.7, 1.3),
                           luar=(u * 0.8 + s * sisi * 0.25 + ATAS * 0.3).normalized(), halus=0.5, puncak=0.35)

    def bunga(self, p, arah, r, bahan, rnd, n=5, inti='bunga_kuning', buka=1.0, lebar=0.75):
        """Bunga berkelopak n + putik kecil, satu bagian lepas."""
        o = arah.normalized()
        s = o.orthogonal().normalized()
        b, a0 = o.cross(s), rnd.uniform(0, 6)
        for i in range(n):
            a = a0 + math.tau * i / n
            self.helai(p, (s * math.cos(a) + b * math.sin(a)) * buka + o * 0.35, r, r * lebar, bahan, atas=o, baris=1, lengkung=0.15, luar=o, halus=0.7, puncak=0.6)
        if inti:
            for i in range(3):
                a = a0 + math.tau * (i + 0.5) / 3
                self.helai(p + o * r * 0.05, (s * math.cos(a) + b * math.sin(a)) * 0.6 + o * 0.6, r * 0.36, r * 0.3, inti, atas=o, baris=1, lengkung=0, luar=o, halus=0.8, puncak=0.6)

    def pedang(self, p, arah, panjang, lebar, bahan, atas, puntir=0.0, lengkung=0.1, cekung=0.35, baris=6, tepi=None, akhir=0.05, tebal=0.0):
        """Daun tegak tebal (lidah mertua, lidah buaya): dua sisi bermaterial tepi bila `tepi` diisi."""
        d, s, u = kerangka(arah, atas)
        if tebal:   # penampang segitiga berdaging
            pts = [p + d * panjang * i / baris - u * lengkung * panjang * (i / baris) ** 2 for i in range(baris + 1)]
            verts, nor, uvs, faces = [], [], [], []
            for i, q in enumerate(pts):
                t = i / baris
                w = lebar / 2 * (1 - t ** 1.6) + 0.0015
                h = tebal * (1 - t ** 1.4) + 0.001
                for a, k, m in ((-1, 0.35, (-1, 0.5)), (0, 0, (0, 1)), (1, 0.35, (1, 0.5)), (0, -1, (0, -1))):
                    verts.append(q + s * a * w + u * k * h)
                    nor.append((s * m[0] + u * m[1]).normalized())
                    uvs.append((a * w + k * h, panjang * t))
                if i:
                    for j in range(4):
                        a, b = 4 * i + j, 4 * i + (j + 1) % 4
                        faces.append((a - 4, b - 4, b, a))
            self.tambah(verts, nor, faces, uvs, bahan)
            return
        kol = (-1, -0.72, 0, 0.72, 1) if tepi else (-1, 0, 1)
        verts, nor, uvs = [], [], []
        for i in range(baris + 1):
            t = i / baris
            a = puntir * t
            s2, u2 = s * math.cos(a) + u * math.sin(a), u * math.cos(a) - s * math.sin(a)
            w = lebar / 2 * (0.55 + 0.45 * math.sin(math.pi * min(1, t * 0.75 + 0.12))) * (1 if t < 0.72 else max(akhir, 1 - ((t - 0.72) / 0.28) ** 1.8))
            c = p + d * panjang * t - u * lengkung * panjang * t * t
            for k in kol:
                verts.append(c + s2 * k * w + u2 * cekung * w * k * k)
                nor.append((u2 - s2 * k * cekung * 1.4).normalized())
                uvs.append((k * w, panjang * t))
        n = len(kol)
        for b, js in ((bahan, range(1, n - 2) if tepi else range(n - 1)), (tepi, (0, n - 2) if tepi else ())):
            f = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(baris) for j in js]
            if f:
                self.tambah(list(verts), list(nor), f, list(uvs), b)

    def _satukan(self):
        """Peta titik berimpit -> satu titik; buang titik yang tidak terpakai dan muka yang runtuh."""
        ada, peta = {}, []
        for v in self.v:
            peta.append(ada.setdefault((round(v.x, 5), round(v.y, 5), round(v.z, 5)), len(ada)))
        f2, m2, asal, lihat = [], [], [], set()
        for f, m in zip(self.f, self.m):
            q = [peta[i] for i in f]
            kunci = frozenset(q)
            if len(kunci) == len(q) and kunci not in lihat:
                lihat.add(kunci)
                f2.append(q)
                m2.append(m)
                asal.append(f)
        pakai = {k: i for i, k in enumerate(dict.fromkeys(i for f in f2 for i in f))}
        titik = list(ada)
        return [titik[k] for k in pakai], [tuple(pakai[i] for i in f) for f in f2], asal, m2

    def jadi(self, nama=None, satu=False):
        me = bpy.data.meshes.new(nama or self.nama)
        vs, fs, asal, ms = self._satukan() if satu else ([tuple(v) for v in self.v], self.f, self.f, self.m)
        me.from_pydata(vs, [], fs)
        for b in self.bahan:
            me.materials.append(g.mat(b))
        me.polygons.foreach_set('material_index', ms)
        me.polygons.foreach_set('use_smooth', [True] * len(fs))
        idx = [i for f in asal for i in f]
        uv = me.uv_layers.new(name='UVMap')
        uv.data.foreach_set('uv', [c for i in idx for c in self.uv[i]])
        me.normals_split_custom_set([tuple(self.n[i]) for i in idx])
        ob = bpy.data.objects.new(nama or self.nama, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


# ---------------------------------------------------------------- wadah & titik rawat

def pot(r=0.2, h=0.36, bahan='cat_terakota', loc=(0, 0, 0), alas=True, bibir=0.035, seg=28):
    """Pot tanah liat berbibir + tatakan + tanah. Mengembalikan tinggi permukaan tanah."""
    x, y, z = loc
    if alas:
        g.lathe([(0, 0), (r * 0.86, 0), (r * 0.98, 0.03), (r * 0.94, 0.03), (r * 0.84, 0.012), (0, 0.012)], loc, bahan, seg)
        z += 0.012
    b, t = r * 0.7, 0.018
    g.lathe([(0, 0), (b, 0), (b + 0.006, 0.008), (r * 0.93, h - bibir * 1.6), (r * 0.93 + 0.002, h - bibir * 1.55), (r, h - bibir * 1.4),
             (r + 0.004, h - bibir), (r + 0.004, h - 0.008), (r - 0.004, h), (r - t, h), (r - t - 0.006, h - 0.01), (r * 0.9 - t, h - 0.05)],
            (x, y, z), bahan, seg)
    g.lathe([(r * 0.9 - t, h - 0.05), (r * 0.5, h - 0.036), (0, h - 0.03)], (x, y, z), 'tanah', seg)
    return z + h - 0.035


def rawat(jarak, id='rawat', y0=0.0):
    """Titik berkebun di depan tanaman."""
    g.interact(id, ['garden'], (0, y0 - jarak, 0), 180, 'stand')
