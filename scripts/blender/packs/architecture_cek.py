"""Uji pose terbuka: daun tidak boleh memotong kusen atau daun lain pada 0..100% bukaan, dan kusen harus tepat seukuran opening.
heavy.ps1 blender-script scripts/blender/packs/architecture_cek.py [id ...] [--render folder] [--buka 0.75] [--dekat x,y,z,jarak,az,el]
Saat diimpor build.py berkas ini tidak melakukan apa pun."""
import math, os, sys


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    sys.path[:0] = [os.path.dirname(here), here]
    import bpy
    import griya as g
    import glob, importlib
    for m in sorted(glob.glob(os.path.join(here, 'architecture*.py'))):
        if 'cek' not in m:
            importlib.import_module(os.path.basename(m)[:-3])
    from mathutils import Matrix, Vector
    from mathutils.bvhtree import BVHTree
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

    def opsi(n, d=None):
        if n not in argv:
            return d
        i = argv.index(n)
        v = argv[i + 1]
        del argv[i:i + 2]
        return v
    folder, buka, dekat = opsi('--render'), float(opsi('--buka', 0.75)), opsi('--dekat')
    pilih = opsi('--only')
    if pilih:
        argv += pilih.split(',')
    ids = argv or [i for i, s in g.REGISTRY.items() if s['module'].startswith('architecture')]
    gagal = 0

    def tree(me, mx, poros=None):
        v = [mx @ q.co for q in me.vertices]
        f = [tuple(p.vertices) for p in me.polygons]
        if poros:   # laras engsel memang sesumbu dengan poros
            o, a = poros
            dekat_ = [((q - o) - a * (q - o).dot(a)).length < 0.010 for q in v]
            f = [p for p in f if not all(dekat_[i] for i in p)]
        return BVHTree.FromPolygons(v, f, epsilon=0.0), v, f

    for aid in ids:
        s = g.reset()
        g.random.seed(aid)
        g.REGISTRY[aid]['fn']()
        c = g.ctx()
        mv = [o for o in s.objects if o.name.startswith('MOVE_')]
        diam = g.join([o for o in s.objects if o.type == 'MESH' and o not in mv], 'diam')
        bpy.context.view_layer.update()
        catatan = []
        if c.opening and 'menjorok' not in g.REGISTRY[aid]['tags']:
            xs, zs = [v.co.x for v in diam.data.vertices], [v.co.z for v in diam.data.vertices]
            e = (min(xs) + c.opening['width'] / 2, max(xs) - c.opening['width'] / 2, min(zs), max(zs) - c.opening['height'])
            if max(abs(q) for q in e) > 0.0015:
                catatan.append(f'kusen != opening {[round(q, 4) for q in e]}')
        part = {p['node']: p for p in c.moving}
        rest = {o.name: o.matrix_world.copy() for o in mv}

        def pose(o, t):
            p = part[o.name]
            a = Vector((p['axis'][0], -p['axis'][2], p['axis'][1]))
            q = p['range'][0] + (p['range'][1] - p['range'][0]) * t
            return rest[o.name] @ (Matrix.Rotation(q, 4, a) if p['type'] == 'hinge' else Matrix.Translation(a * q)), a
        for t in (0, 0.02, 0.05, 0.1, 0.2, 0.35, 0.5, 0.75, 1):
            daun = []
            for o in mv:
                m, a = pose(o, t)
                poros = (m.translation, a) if part[o.name]['type'] == 'hinge' else None
                tr = tree(o.data, m)
                daun.append((o.name, tr[0]))
                td, vd, fd = tree(diam.data, diam.matrix_world, poros)
                hit = td.overlap(tr[0])
                if hit:
                    i, j = hit[0]
                    pi, pj = [vd[k] for k in fd[i]], [tr[1][k] for k in tr[2][j]]
                    ci, cj = sum(pi, Vector()) / len(pi), sum(pj, Vector()) / len(pj)
                    catatan.append(f'{o.name} x diam t={t}: {len(hit)} pasang, mis. {tuple(round(q, 3) for q in ci)} / {tuple(round(q, 3) for q in cj)}')
            for i in range(len(daun)):
                for j in range(i):
                    if part[daun[i][0]]['type'] == 'slide' and 'bilah' in daun[i][0]:
                        continue   # tirai rolling memang bertumpuk
                    hit = daun[i][1].overlap(daun[j][1])
                    if hit:
                        catatan.append(f'{daun[i][0]} x {daun[j][0]} t={t}: {len(hit)} pasang')
        gagal += bool(catatan)
        print(('CEK GAGAL ' if catatan else 'CEK OK ') + aid + ''.join('\n   ' + q for q in catatan[:14]), flush=True)
        if folder:
            g.attach_textures()
            for o in mv:
                o.matrix_world = pose(o, buka)[0]
            bpy.context.view_layer.update()
            pts = [o.matrix_world @ v.co for o in mv + [diam] for v in o.data.vertices]
            lo, hi = (Vector([f(p[i] for p in pts) for i in range(3)]) for f in (min, max))
            s.render.engine = 'BLENDER_EEVEE'
            s.render.resolution_x = s.render.resolution_y = 640
            s.eevee.taa_render_samples = 24
            w = bpy.data.worlds.new('W')
            s.world = w
            if not w.node_tree:
                w.use_nodes = True
            bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
            bg.inputs[0].default_value, bg.inputs[1].default_value = (0.75, 0.82, 0.92, 1), 0.7
            for rot, en in (((48, 0, 38), 3.0), ((60, 0, 200), 1.6)):
                li = bpy.data.lights.new('S', 'SUN')
                li.energy = en
                lo_ = bpy.data.objects.new('S', li)
                lo_.rotation_euler = [math.radians(q) for q in rot]
                s.collection.objects.link(lo_)
            cam = bpy.data.objects.new('K', bpy.data.cameras.new('K'))
            cam.data.lens, cam.data.clip_start = 60, 0.01
            s.collection.objects.link(cam)
            s.camera = cam
            sudut = [('luar', (lo + hi) / 2, (hi - lo).length * 1.75, 28, 18), ('dalam', (lo + hi) / 2, (hi - lo).length * 1.75, 208, 18)]
            if dekat:
                x, y, z, d, az, el = map(float, dekat.split(','))
                sudut = [('dekat', Vector((x, y, z)), d, az, el)]
            for nama, pusat, d, az, el in sudut:
                a, e = math.radians(az), math.radians(el)
                arah = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
                cam.location, cam.rotation_euler = pusat + arah * d, (-arah).to_track_quat('-Z', 'Y').to_euler()
                s.render.filepath = os.path.join(folder, f'{aid}_{nama}.png')
                bpy.ops.render.render(write_still=True)
    print(f'CEK SELESAI: {len(ids) - gagal}/{len(ids)} lolos')
    sys.exit(1 if gagal else 0)


if __name__ == '__main__':
    main()
