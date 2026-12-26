"""Pembuat LOD per bagian lepas.

Decimate atas seluruh aset sekaligus mengorbankan papan tipis lebih dulu (rak buku tinggal bukunya). Di sini setiap
bagian lepas disederhanakan sendiri, dan yang permukaannya menyusut diulang dengan jatah segitiga lebih besar.

Mode 'daun' (extra lod='daun' pada spec; tersimpan sebagai properti objek LOD0 sehingga relod.py ikut membacanya):
helai kecil yang banyak dijarangkan, sisanya diperbesar sampai luas tiap material tetap; batang dan pot lewat jalur biasa.
"""
import math

import bpy
from mathutils import Vector

KEEP = 0.8          # luas minimum tiap bagian terhadap aslinya
FLOOR = 12          # jatah awal: kotak tanpa bevel


def tris(me):
    return sum(len(p.vertices) - 2 for p in me.polygons)


def area(me):
    return sum(p.area for p in me.polygons)


def extent(me):
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for v in me.vertices:
        for k in range(3):
            lo[k], hi[k] = min(lo[k], v.co[k]), max(hi[k], v.co[k])
    return hi - lo


def _activate(obs):
    bpy.context.view_layer.update()       # daftar objek basi setelah penghapusan membuat Blender jatuh
    for o in list(bpy.context.view_layer.objects):
        if o:
            o.select_set(False)
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]


def _split(src):
    """Salinan `src` dipecah menjadi objek per bagian lepas."""
    ob = src.copy()
    ob.data, ob.parent = src.data.copy(), None
    ob.modifiers.clear()
    bpy.context.scene.collection.objects.link(ob)
    before = set(bpy.context.scene.objects)
    _activate([ob])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.separate(type='LOOSE')
    bpy.ops.object.mode_set(mode='OBJECT')
    return [ob] + [o for o in bpy.context.scene.objects if o not in before]


def _mat_area(me):
    out = {}
    for p in me.polygons:
        out[p.material_index] = out.get(p.material_index, 0) + p.area
    return out


def simplify(src, name, ratio, crumb, floor_tris=FLOOR, per_material=False):
    """Objek baru `name` dengan kira-kira `ratio` segitiga `src`. crumb = ukuran bagian yang boleh dibuang (m).
    per_material: bagian berwarna ganda (daun bertepi kuning) juga harus mempertahankan tiap warnanya."""
    parts, size = _split(src), max(extent(src.data))
    info = {o: (tris(o.data), area(o.data), extent(o.data)) for o in parts}

    # Remah dibuang hanya bila bukan pembentuk utama materialnya (kerikil dan anyaman tetap ada)
    by_mat, crumbs = {}, {}
    for o, (_, a, e) in info.items():
        k = o.data.polygons[0].material_index if len(o.data.polygons) else -1
        by_mat[k] = by_mat.get(k, 0) + a
        if max(e) < crumb:
            crumbs.setdefault(k, []).append(o)
    for k, obs in crumbs.items():
        if sum(info[o][1] for o in obs) < 0.12 * by_mat[k] and len(obs) < len(info):
            for o in obs:
                parts.remove(o)
                me = o.data
                bpy.data.objects.remove(o)
                bpy.data.meshes.remove(me)

    total = sum(info[o][0] for o in parts)
    floor = {o: min(info[o][0], floor_tris) for o in parts}
    spare = max(0.0, max(ratio * sum(t for t, _, _ in info.values()), 250) - sum(floor.values()))
    k = min(1.0, spare / max(1, total - sum(floor.values())))
    goal = {o: floor[o] + (info[o][0] - floor[o]) * k for o in parts}

    todo = [o for o in parts if goal[o] < info[o][0] * 0.95]
    for o in todo:
        o.modifiers.new('dec', 'DECIMATE')
    done = {}
    for _ in range(6):
        if not todo:
            break
        for o in todo:
            o.modifiers['dec'].ratio = min(1.0, goal[o] / info[o][0])
        bpy.context.view_layer.update()
        dg, again = bpy.context.evaluated_depsgraph_get(), []
        for o in todo:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
            t, a, e = info[o]
            keep, slack = (KEEP, 0.04) if max(e) > size * 0.2 else (0.5, 0.2)  # buku dan gagang boleh lebih kasar
            if per_material:                      # tangkai dan batang beruas: siluet cukup, permukaan boleh menyusut
                keep, slack = 0.62 if max(e) > size * 0.2 else 0.5, max(slack, 0.09)
            whole = area(me) >= keep * a and all(n >= m - max(slack * m, 0.004) for n, m in zip(extent(me), e))
            if whole and per_material:
                now = _mat_area(me)
                whole = all(now.get(k, 0) >= 0.65 * v for k, v in _mat_area(o.data).items())
            if whole or goal[o] >= t:
                done[o] = me
            else:
                bpy.data.meshes.remove(me)
                goal[o] = min(t, goal[o] * 1.6 + 2)
                again.append(o)
        todo = again
    for o in parts:                       # yang tak pernah lolos memakai mesh asli
        o.modifiers.clear()
        if o in done:
            old, o.data = o.data, done[o]
            bpy.data.meshes.remove(old)

    out = parts[0]
    if len(parts) > 1:
        _activate(parts)
        bpy.ops.object.join()
    out.name = out.data.name = name
    out.data.validate(clean_customdata=False)
    out.select_set(False)
    return out


# ---------------------------------------------------------------- mode daun

LEAF_TRIS, LEAF_MANY = 8, 24       # helai: lembar terbuka <= 8 segitiga, minimal 24 buah per material
LEAF_GOAL = ((0.45, 700, 4000), (0.17, 450, 1450))      # (rasio, minimum, maksimum) segitiga LOD1 dan LOD2


def _sheets(me):
    """Kelompok muka yang bersambung lewat rusuk: [(muka, terbuka)]. Daun yang hanya berbagi titik pangkal terpisah."""
    root = list(range(len(me.polygons)))

    def find(i):
        while root[i] != i:
            root[i] = root[root[i]]
            i = root[i]
        return i
    first, uses = {}, {}
    for p in me.polygons:
        for k in p.edge_keys:
            uses[k] = uses.get(k, 0) + 1
            if k in first:
                root[find(p.index)] = find(first[k])
            else:
                first[k] = p.index
    groups = {}
    for p in me.polygons:
        groups.setdefault(find(p.index), []).append(p.index)
    return [(f, any(uses[k] == 1 for i in f for k in me.polygons[i].edge_keys)) for f in groups.values()]


def _faces_only(src, keep, name):
    """Salinan src berisi muka `keep` saja (atribut dan normal kustom dipertahankan)."""
    import bmesh
    ob = src.copy()
    ob.data, ob.parent, ob.name = src.data.copy(), None, name
    bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in keep], context='FACES')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)     # sambungan UV tabung menghalangi decimate
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def _thin(src, leaves, budget, name):
    """Helai terpilih merata, tiap helai menjadi belah ketupat 2 segitiga bila perlu, diperbesar agar luas tetap."""
    me = src.data
    total = sum(len(me.polygons[i].vertices) - 2 for f in leaves for i in f)
    kite = total * 0.62 > budget                        # tanpa penyederhanaan, terlalu banyak helai harus hilang
    by_mat = {}
    for f in leaves:
        by_mat.setdefault(me.polygons[f[0]].material_index, []).append(f)
    part = min(1.0, budget / (2 * len(leaves) if kite else total))
    nrm, uvl = me.corner_normals, me.uv_layers.active.data
    vs, fs, uvs, ns, ms = [], [], [], [], []
    for m, group in by_mat.items():
        n = max(1, round(len(group) * part))
        picked = [group[int((i + 0.5) * len(group) / n)] for i in range(n)]
        want, items, got = sum(me.polygons[i].area for f in group for i in f), [], 0.0
        for f in picked:
            corner = {}                                 # titik -> (uv, normal) dari sudut pertama
            for i in f:
                for li in me.polygons[i].loop_indices:
                    corner.setdefault(me.loops[li].vertex_index, (uvl[li].uv.copy(), nrm[li].vector.copy()))
            ids = sorted(corner)
            base = me.vertices[ids[0]].co               # helai dibangun dari pangkalnya
            tip = max(ids, key=lambda i: (me.vertices[i].co - base).length_squared)
            axis = (me.vertices[tip].co - base).normalized()
            faces = [tuple(me.polygons[i].vertices) for i in f]
            if kite and len(ids) > 4:
                face_n = sum((me.polygons[i].normal * me.polygons[i].area for i in f), Vector())
                side = axis.cross(face_n)               # arah lebar helai, bukan arah lengkungnya
                mid = sorted((i for i in ids if i not in (ids[0], tip)), key=lambda i: (me.vertices[i].co - base).dot(side))
                a, b = mid[-1], mid[0]
                faces = []                              # dua segitiga berdiagonal a-b supaya mengikuti lengkung helai
                for q in ((ids[0], a, b), (a, tip, b)):
                    c0, c1, c2 = (me.vertices[i].co for i in q)
                    ref = sum((corner[i][1] for i in q), Vector())
                    faces.append(q if (c1 - c0).cross(c2 - c0).dot(ref) >= 0 else q[::-1])
            co = {i: me.vertices[i].co for face in faces for i in face}
            for face in faces:
                p = [co[i] for i in face]
                got += sum((p[j] - p[0]).cross(p[j + 1] - p[0]).length / 2 for j in range(1, len(p) - 1))
            items.append((base, axis, faces, corner))
        s = min(2.6, math.sqrt(want / max(got, 1e-9)))
        along, across = s ** 0.7, s ** 1.3              # melebar lebih banyak daripada memanjang: siluet tidak membengkak
        for base, axis, faces, corner in items:
            new = {}
            for face in faces:
                for i in face:
                    if i not in new:
                        d = me.vertices[i].co - base
                        k = d.dot(axis)
                        new[i] = len(vs)
                        vs.append(base + axis * (k * along) + (d - axis * k) * across)
                fs.append([new[i] for i in face])
                uvs += [corner[i][0] for i in face]
                ns += [corner[i][1] for i in face]
                ms.append(m)
    out = bpy.data.meshes.new(name)
    out.from_pydata(vs, [], fs)
    for m in me.materials:
        out.materials.append(m)
    out.polygons.foreach_set('material_index', ms)
    out.polygons.foreach_set('use_smooth', [True] * len(fs))
    layer = out.uv_layers.new(name=me.uv_layers.active.name)
    layer.data.foreach_set('uv', [c for uv in uvs for c in uv])
    out.normals_split_custom_set([tuple(n) for n in ns])
    ob = bpy.data.objects.new(name, out)
    ob.matrix_world = src.matrix_world
    bpy.context.scene.collection.objects.link(ob)
    return ob


def simplify_foliage(src, name, level):
    me, size = src.data, max(extent(src.data))
    thin = 0.006 if size > 2 else 0.0035      # tebal ranting terkecil yang dipertahankan LOD2, relatif ukuran
    ratio, low, high = LEAF_GOAL[level - 1]
    goal = max(low, min(high, ratio * tris(me)))
    small, rest = {}, set()
    for faces, is_open in _sheets(me):
        t = sum(len(me.polygons[i].vertices) - 2 for i in faces)
        if is_open and t <= LEAF_TRIS and len({me.polygons[i].material_index for i in faces}) == 1:
            small.setdefault(me.polygons[faces[0]].material_index, []).append(faces)
            continue
        if is_open and level == 2:                      # ranting pita setipis garis tidak terbaca dari jauh
            co = [me.vertices[v].co for i in faces for v in me.polygons[i].vertices]
            span = max(max(c[k] for c in co) - min(c[k] for c in co) for k in range(3))
            key = {v: tuple(round(c, 5) for c in me.vertices[v].co) for i in faces for v in me.polygons[i].vertices}
            nv, ne = len(set(key.values())), len({frozenset((key[a], key[b])) for i in faces for a, b in me.polygons[i].edge_keys})
            wrap = math.pi if nv - ne + len(faces) == 0 else 1.0        # tabung: keliling -> garis tengah
            if sum(me.polygons[i].area for i in faces) / wrap < thin * size * span:
                continue
        rest.update(faces)
    leaves = []
    for group in small.values():
        if len(group) >= LEAF_MANY:
            leaves += group
        else:
            rest.update(i for f in group for i in f)
    leaf_tris = sum(len(me.polygons[i].vertices) - 2 for f in leaves for i in f)
    body = None
    if rest:
        tmp = _faces_only(src, rest, name + '_badan')
        n = tris(tmp.data)
        share = max(goal * (0.5 if leaves else 1), goal - leaf_tris)
        body = simplify(tmp, name + '_b', min(1.0, share / n), (0.008, 0.022)[level - 1] * size, 6, True)
        old = tmp.data
        bpy.data.objects.remove(tmp)
        bpy.data.meshes.remove(old)
    parts = [body] if body else []
    if leaves:
        parts.append(_thin(src, leaves, max(goal * 0.35, goal - (tris(body.data) if body else 0)), name + '_d'))
    if len(parts) > 1:
        _activate(parts)
        bpy.ops.object.join()
    out = parts[0]
    out.name = out.data.name = name
    out.data.validate(clean_customdata=False)
    out.select_set(False)
    return out


def make_lods(main):
    """[(level, objek)] untuk LOD1 dan LOD2; level yang tidak cukup lebih ringan dilewati."""
    base, prev, out = tris(main.data), tris(main.data), []
    if base <= 1200:
        return out
    size = max(extent(main.data))
    for lv, ratio, crumb in ((1, 0.45, 0.008), (2, 0.16, 0.022)):
        o = simplify_foliage(main, f'LOD{lv}', lv) if main.get('lod') == 'daun' else simplify(main, f'LOD{lv}', ratio, crumb * size)
        n = tris(o.data)
        if n > prev * 0.85:
            me = o.data
            bpy.data.objects.remove(o)
            bpy.data.meshes.remove(me)
            continue
        out.append((len(out) + 1, o))
        o.name = o.data.name = f'LOD{len(out)}'
        prev = n
    return out
