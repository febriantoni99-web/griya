"""
Pembangun karakter: anatomi -> mesh -> rig -> klip -> GLB -> .blend -> thumbnail/preview -> metadata.
  heavy.ps1 blender-script scripts/blender/character/build_characters.py --only <id>            bangun + ekspor penuh (satu karakter per proses, ~1,5 menit)
  ... --only <id> --render-only --test wajah,badan,gaya,pose [--clips a,b] [--pakai top=tunik]   lembar periksa dari .blend tersimpan, tanpa membangun ulang
  ... --only <id> --parts HAIR_hijab,TOP_tunik [--draft] --test gaya                             ganti mesh tertentu di .blend tersimpan, hanya untuk uji (tidak disimpan)
Lembar periksa: assets/previews/_sheets/karakter_<id>_<jenis>.png
"""
import json
import os
import sys
import time
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
import griya as g  # noqa: E402
import anatomy, anim, clothes, hair, parts, rig, sdf  # noqa: E402,E401
from people import PEOPLE  # noqa: E402

ROOT = g.ROOT
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = lambda n: argv[argv.index(n) + 1].split(',') if n in argv else None
T0 = time.time()


def log(*a):
    print(f'[{time.time() - T0:6.1f}s]', *a, flush=True)


BUDGET = dict(head=4000, arm=680, leg=430)
sdf.DRAFT = '--draft' in argv


def lin(h):
    return g.hex_linear(h)


def make_materials(d, st):
    parts.MATS.clear()
    skin = np.array(lin(d['skin'])[:3])
    lip = skin * .62 + np.array(lin('#a8404a')[:3]) * .38
    M = parts.material
    M('C_skin', lin(d['skin']), .58)
    M('C_lip', (*lip, 1), .55)
    M('C_white', lin('#f1ece6'), .16)
    M('C_eye', lin(d.get('eye', '#4a2c18')), .10)
    M('C_dark', lin('#120d0b'), .22)
    # tekstur hanya bila gayanya memakai motif; kecil karena dikali jumlah karakter
    M('C_hair', lin(d['hairColor']), .74, clothes.image('helai', hair.strands()), double=True)
    M('C_top', lin(d['topColor']), .86, clothes.image('batik', clothes.motif_batik()) if {'kemeja_batik', 'tunik', 'daster'} & set(st['top']) else None, double=True)
    M('C_bottom', lin(d['bottomColor']), .86, clothes.image('kotak', clothes.motif_kotak()) if 'sarung' in st['bottom'] else None, double=True)
    M('C_seragam', lin('#ece9e2'), .88, double=True)
    M('C_merah', lin('#9c1f27'), .86, double=True)
    M('C_shoes', lin(d.get('shoesColor', '#4a3426')), .62)
    M('C_headwear', lin(d.get('headwear', '#1c1b20')), .80, double=True)


def build(pid):
    p = PEOPLE[pid]
    s = g.reset()
    s.render.fps = anim.FPS
    d = p['defaults']
    body = anatomy.Body(p['body'])
    make_materials(d, p['styles'])
    arm = rig.make_armature(body, pid)
    obs = {'BODY': parts.to_object(parts.body_parts(body, p.get('budget', BUDGET)), 'BODY', arm)}
    log(pid, 'BODY', len(obs['BODY'].data.polygons), 'tris')
    for kind, lib, pre in (('hair', hair.STYLES, 'HAIR'), ('top', clothes.STYLES['top'], 'TOP'), ('bottom', clothes.STYLES['bottom'], 'BOTTOM'), ('shoes', clothes.STYLES['shoes'], 'SHOES')):
        for st in p['styles'][kind]:
            n = f'{pre}_{st}'
            try:
                obs[n] = parts.to_object(lib[st](body), n, arm)
            except Exception:
                if '--no-export' not in argv:
                    raise
                traceback.print_exc()
                continue
            log(pid, n, len(obs[n].data.polygons), 'tris')
    return p, body, arm, obs


def reopen(pid):
    """Muat .blend hasil bangun terakhir; --parts mengganti mesh tertentu saja."""
    p = PEOPLE[pid]
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, 'assets', 'source-blender', 'character', f'{pid}.blend'))
    body = anatomy.Body(p['body'])
    arm = bpy.data.objects[pid]
    obs = {o.name: o for o in arm.children if o.type == 'MESH' and not o.name.endswith('_LOD1')}
    parts.MATS.update({m.name: (m, None) for m in bpy.data.materials if m.name.startswith('C_')})
    for n in opt('--parts') or []:
        bpy.data.objects.remove(obs.pop(n)) if n in obs else None
        kind, st = n.split('_', 1) if n != 'BODY' else (n, None)
        q = parts.body_parts(body, BUDGET) if n == 'BODY' else (hair.STYLES if kind == 'HAIR' else clothes.STYLES[kind.lower()])[st](body)
        obs[n] = parts.to_object(q, n, arm)
        log(pid, n, len(obs[n].data.polygons), 'tris')
    return p, body, arm, obs


def show(obs, sel):
    """Tampilkan satu gaya per jenis."""
    want = {'BODY', f"HAIR_{sel['hair']}", f"TOP_{sel['top']}", f"BOTTOM_{sel['bottom']}", f"SHOES_{sel['shoes']}"}
    for n, o in obs.items():
        o.hide_render = n not in want
    return sum(len(obs[n].data.polygons) for n in want if n in obs)


# ------------------------------------------------------------ render

def studio(size):
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x, s.render.resolution_y = size
    s.render.film_transparent = True
    s.render.image_settings.file_format, s.render.image_settings.color_mode = 'PNG', 'RGBA'
    s.eevee.taa_render_samples = 6 if '--test' in argv else 16
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    if s.camera:
        return s.camera
    w = bpy.data.worlds.new('Studio')
    s.world = w
    if not w.node_tree:
        w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.86, .90, 1, 1), .55
    c = bpy.data.collections.new('STUDIO')
    s.collection.children.link(c)
    for n, r, e, a in (('Key', (50, 0, 36), 3.1, 10), ('Fill', (64, 0, -58), .9, 40), ('Rim', (55, 0, 190), 1.5, 20)):
        li = bpy.data.lights.new(n, 'SUN')
        li.energy, li.angle = e, np.radians(a)
        o = bpy.data.objects.new(n, li)
        o.rotation_euler = [np.radians(q) for q in r]
        c.objects.link(o)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    cam.data.lens = 85
    c.objects.link(cam)
    s.camera = cam
    return cam


def shoot(center, span, az, el, path, size):
    """span = tinggi bingkai dalam meter."""
    cam = studio(size)
    a, e = np.radians(az), np.radians(el)
    d = Vector((np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)))
    cam.data.sensor_fit = 'VERTICAL'
    ang = 2 * np.arctan(cam.data.sensor_height / 2 / cam.data.lens)
    dist = span / 2 / np.tan(ang / 2)
    cam.location = Vector(center) + d * dist
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    cam.data.clip_start, cam.data.clip_end = .01, 50
    bpy.context.scene.render.filepath = path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.render.render(write_still=True)


def sheet(shots, name, cell, cols):
    """shots = [(center, span, az, el, frame-setter)] -> satu gambar."""
    tmp = os.path.join(bpy.app.tempdir, 'k.png')
    w, h = cell
    rows = -(-len(shots) // cols)
    A = np.full((rows * h, cols * w, 4), (.78, .80, .82, 1), np.float32)
    for i, (c, sp, az, el, pre) in enumerate(shots):
        if pre:
            pre()
        shoot(c, sp, az, el, tmp, cell)
        im = bpy.data.images.load(tmp)
        px = np.empty(w * h * 4, np.float32)
        im.pixels.foreach_get(px)
        bpy.data.images.remove(im)
        px = px.reshape(h, w, 4)
        r, k = rows - 1 - i // cols, i % cols
        v = A[r * h:(r + 1) * h, k * w:(k + 1) * w]
        v[..., :3] = v[..., :3] * (1 - px[..., 3:]) + px[..., :3] * px[..., 3:]
        v[-2:, :, :3] = v[:, -2:, :3] = .6
    im = bpy.data.images.new('sheet', cols * w, rows * h)
    im.pixels.foreach_set(A.ravel())
    out = os.path.join(ROOT, 'assets', 'previews', '_sheets', name + '.png')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.filepath_raw, im.file_format = out, 'PNG'
    im.save()
    bpy.data.images.remove(im)
    log('SHEET', out)


def pose(arm, clip, u):
    if clip is None:
        arm.animation_data.action = None
        for b in arm.pose.bones:
            b.matrix_basis.identity()
        return
    act = bpy.data.actions[clip]
    arm.animation_data.action = act
    arm.animation_data.action_slot = act.slots[0]
    bpy.context.scene.frame_set(int(round(act.frame_range[1] * u)))


def tests(kinds, p, body, arm, obs, pid):
    H = p['body'].get('height', 1.7)
    d = p['defaults']
    st = p['styles']
    c, h = body.E, body.hs
    arm.data.pose_position = 'POSE'
    if 'wajah' in kinds:
        show(obs, d)
        pose(arm, None, 0) if arm.animation_data else None
        f = Vector(c) + Vector((0, 0, -.004))
        sheet([(f, .30, az, el, None) for az, el in ((0, 0), (35, 4), (90, 0))] + [(f + Vector((0, -.05, 0)), .13, 12, 0, None), (f, .30, 180, 5, None), (f, .30, 20, -28, None)], f'karakter_{pid}_wajah', (440, 440), 3)
    if 'badan' in kinds:
        def pre(sel, clip='idle'):
            return lambda: (show(obs, sel), pose(arm, clip, 0))
        pick = lambda i: {k: st[k][i % len(st[k])] for k in st}
        L = [(0, 0), (0, 90), (1, 0), (1, 30), (2, 30), (2, 180)]
        sheet([((0, 0, H / 2), H * 1.08, az, 4, pre(pick(i))) for i, az in L], f'karakter_{pid}_badan', (330, 640), 6)
    if 'gaya' in kinds:
        S = []
        for i, hs in enumerate(st['hair']):
            for az in (25, 200):
                S.append((Vector(c) + Vector((0, 0, -.06)), .52, az, 6, (lambda q: lambda: (show(obs, {**d, 'hair': q, 'top': st['top'][st['hair'].index(q) % len(st['top'])]}), pose(arm, 'idle', 0)))(hs)))
        sheet(S, f'karakter_{pid}_gaya', (420, 420), 3)
    if 'pose' in kinds:
        cl = opt('--clips') or anim.ORDER
        low = {'sit': .62, 'sit_idle': .62, 'eat': .66, 'work': .66, 'squat': .48, 'pray': .45, 'sleep': .15}
        show(obs, {**d, **dict(q.split('=') for q in opt('--pakai') or [])})
        for part, group in enumerate([cl[i:i + 8] for i in range(0, len(cl), 8)]):
            S = []
            for n in group:
                z = low.get(n, H / 2)
                sp = 1.62 if n in ('sit', 'sit_idle', 'eat', 'work') else 1.35 if n in ('squat', 'pray') else 1.95 if n != 'sleep' else 1.95
                for u, az in ((0, 90), (.25, 90), (.5, 90), (.5, 20)):
                    el = 6 if n != 'sleep' else (4 if az == 90 else 55)
                    S.append(((0, 0, z), sp, az, el, (lambda n, u: lambda: pose(arm, n, u))(n, u)))
            sheet(S, f'karakter_{pid}_pose{part + 1}', (250, 250), 8)


LOD = {'BODY': 1900, 'HAIR': 520, 'TOP': 950, 'BOTTOM': 850, 'SHOES': 330}


def make_lod(arm, obs):
    """Versi ~4,5k segitiga per kombinasi: desimasi tiap mesh, bobot dan material sama."""
    out = {}
    for n, o in obs.items():
        t = LOD[n.split('_')[0]]
        c = o.copy()
        c.data = o.data.copy()
        bpy.context.scene.collection.objects.link(c)
        c.modifiers.clear()
        # las vertex kembar (jahitan UV) supaya desimasi tidak merobek permukaan
        w = c.modifiers.new('w', 'WELD')
        w.merge_threshold = 1e-5
        m = c.modifiers.new('d', 'DECIMATE')
        m.ratio = min(1, t / len(o.data.polygons))
        me = bpy.data.meshes.new_from_object(c.evaluated_get(bpy.context.evaluated_depsgraph_get()), preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get())
        c.modifiers.clear()
        c.data = me
        c.name = me.name = n + '_LOD1'
        if me.has_custom_normals:
            for a in [a for a in me.attributes if a.name == 'custom_normal']:
                me.attributes.remove(a)
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
        c.parent = arm
        c.modifiers.new('Rig', 'ARMATURE').object = arm
        c.hide_render = True
        out[n] = c
    return out


def export_lod(arm, lod, pid):
    f = os.path.join(ROOT, 'assets', 'game-glb', 'character', f'{pid}_lod1.glb')
    s = bpy.context.scene
    pose(arm, None, 0)
    for o in s.objects:
        o.select_set(o is arm or o in lod.values())
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_animations=False,
                              export_skins=True, export_def_bones=False, export_influence_nb=4, export_morph=False, export_extras=False, export_cameras=False,
                              export_lights=False, export_vertex_color='ACTIVE', export_all_influences=False, export_image_format='AUTO')
    log('LOD1', os.path.getsize(f) // 1024, 'KB', {n: len(o.data.polygons) for n, o in lod.items()})


def export(p, body, arm, obs, pid, dur):
    glb = os.path.join(ROOT, 'assets', 'game-glb', 'character', f'{pid}.glb')
    os.makedirs(os.path.dirname(glb), exist_ok=True)
    s = bpy.context.scene
    pose(arm, None, 0)
    for o in s.objects:
        o.select_set(o is arm or o in obs.values())
        o.hide_render = False
    bpy.context.view_layer.objects.active = arm
    # klip lewat jalur NLA supaya nama klip persis
    ad = arm.animation_data
    ad.action = None
    for n in anim.ORDER:
        a = bpy.data.actions[n]
        t = ad.nla_tracks.new()
        t.name = n
        st = t.strips.new(n, 0, a)
        st.action_slot = a.slots[0]
        t.mute = True
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_animations=True,
                              export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_optimize_animation_size=True, export_anim_slide_to_zero=True,
                              export_skins=True, export_def_bones=False, export_influence_nb=4, export_morph=False, export_extras=False, export_cameras=False,
                              export_lights=False, export_vertex_color='ACTIVE', export_all_influences=False, export_image_format='AUTO')
    return glb


def check_glb(path):
    import struct
    with open(path, 'rb') as fh:
        fh.read(12)
        n, _ = struct.unpack('<II', fh.read(8))
        j = json.loads(fh.read(n))
    clips = [a['name'] for a in j.get('animations', [])]
    joints = [len(s['joints']) for s in j.get('skins', [])]
    meshes = [n['name'] for n in j['nodes'] if 'mesh' in n]
    prim = j['meshes'][0]['primitives'][0]['attributes']
    log('GLB', os.path.getsize(path) // 1024, 'KB; klip', len(clips), clips, '; skin', joints, '; mesh', meshes, '; atribut', list(prim), '; material', [m['name'] for m in j['materials']])
    assert sorted(clips) == sorted(anim.ORDER), 'nama klip tidak cocok'
    return clips


def main():
    fails = 0
    kinds = opt('--test') or []
    for pid in opt('--only') or list(PEOPLE):
        if '--render-only' in argv or opt('--parts'):
            q = reopen(pid)
            for k in kinds:
                tests([k], *q, pid)
            continue
        p, body, arm, obs = build(pid)
        dur = anim.bake(arm, body, log)
        for c, v in (('walk', body.p['walk']), ('run', body.p['run'])):
            e, lo, am, dn = anim.slip(arm, body, c, v)
            log(f'{c}: selisih kecepatan kaki menapak {e:.3f} m/s, titik terendah {lo * 100:.1f} cm, pinggul naik-turun {am * 100:.1f} cm, puncak {dn * 100:.1f} cm di bawah berdiri')
        tris = show(obs, p['defaults'])
        allt = {k: max(len(obs[f'{pre}_{x}'].data.polygons) for x in p['styles'][k] if f'{pre}_{x}' in obs) for k, pre in (('hair', 'HAIR'), ('top', 'TOP'), ('bottom', 'BOTTOM'), ('shoes', 'SHOES'))}
        worst = len(obs['BODY'].data.polygons) + sum(allt.values())
        log(pid, 'terlihat', tris, 'tris; terberat', worst, '; total GLB', sum(len(o.data.polygons) for o in obs.values()))
        if '--no-export' not in argv:
            glb = export(p, body, arm, obs, pid, dur)
            clips = check_glb(glb)
            lod = make_lod(arm, obs)
            export_lod(arm, lod, pid)
            low = sum(len(lod[f'{pre}_{p["defaults"][k]}'].data.polygons) for k, pre in (('hair', 'HAIR'), ('top', 'TOP'), ('bottom', 'BOTTOM'), ('shoes', 'SHOES'))) + len(lod['BODY'].data.polygons)
        parts.show_vertex_colors()
        for k in kinds:
            try:
                tests([k], p, body, arm, obs, pid)
            except Exception:
                traceback.print_exc()
        if '--no-export' in argv:
            continue
        H = p['body'].get('height', 1.7)
        show(obs, p['defaults'])
        pose(arm, 'idle', 0)
        th = os.path.join(ROOT, 'assets', 'thumbnails', 'character', f'{pid}.png')
        shoot((0, 0, H * .505), H * 1.10, 24, 6, th, (256, 256))
        prev = []
        for tag, az, el, c, sp in (('depan', 0, 5, H / 2, H * 1.1), ('samping', 90, 5, H / 2, H * 1.1), ('belakang', 205, 12, H / 2, H * 1.1), ('wajah', 22, 3, body.eye_z - .02, .36)):
            f = os.path.join(ROOT, 'assets', 'previews', 'character', f'{pid}_{tag}.png')
            shoot((0, 0, c), sp, az, el, f, (512, 512))
            prev.append('/' + os.path.relpath(f, ROOT).replace('\\', '/'))
        dg = bpy.context.evaluated_depsgraph_get()
        P = []
        for o in obs.values():
            if not o.hide_render:
                me = o.evaluated_get(dg).data
                q = np.empty(len(me.vertices) * 3)
                me.vertices.foreach_get('co', q)
                P.append(q.reshape(-1, 3))
        P = np.concatenate(P)
        lo, hi = P.min(0), P.max(0)
        bd = os.path.join(ROOT, 'assets', 'source-blender', 'character')
        os.makedirs(bd, exist_ok=True)
        ap = os.path.join(ROOT, 'assets', 'metadata', 'approved.json')
        ver = (json.load(open(ap, encoding='utf-8')) if os.path.exists(ap) else {}).get(pid, 0) + 1
        blend = os.path.join(bd, f'{pid}.blend' if ver == 1 else f'{pid}.v{ver:03d}.blend')
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
        a, b = g.b2g((lo[0], hi[1], lo[2])), g.b2g((hi[0], lo[1], hi[2]))
        a[1] = max(a[1], 0.0) if a[1] > -.004 else a[1]
        meta = dict(id=pid, name=p['name'], pack='character', category='warga', placement='floor', dims=[round(b[i] - a[i], 4) for i in range(3)], bbox=dict(min=a, max=b),
                    price=0, styles=[], tags=p['tags'], materials=[], colliders=[dict(center=[0, round(H / 2, 4), 0], size=[.44, round(H, 4), .44])], snapPoints=[],
                    interactionPoints=[], movingParts=[], glb=f'/assets/game-glb/character/{pid}.glb', thumb=f'/assets/thumbnails/character/{pid}.png', previews=prev,
                    blend='/' + os.path.relpath(blend, ROOT).replace('\\', '/'), lods=[dict(level=0, tris=int(tris)), dict(level=1, tris=int(low))],
                    rig=dict(skeleton='griya_humanoid_v1', clips=anim.ORDER, speeds=dict(walk=body.p['walk'], run=body.p['run']), durations=dur, lod1=f'/assets/game-glb/character/{pid}_lod1.glb', seatHeight=anim.SEAT, soleHeight=anatomy.SOLE,
                             styles=p['styles'], defaults=p['defaults']), version=ver)
        mp = os.path.join(ROOT, 'assets', 'metadata', 'character', f'{pid}.json')
        os.makedirs(os.path.dirname(mp), exist_ok=True)
        json.dump(meta, open(mp, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        log('OK', pid, meta['dims'])
    return fails


main()
