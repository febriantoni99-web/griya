"""
Pembangun aset: model -> LOD -> GLB -> .blend -> thumbnail -> metadata.
  blender -b --factory-startup --python scripts/blender/build.py -- <pack> [--only id,id] [--no-render] [--sheet nama]
Modul yang dimuat: scripts/blender/packs/<pack>.py dan packs/<pack>_*.py
"""
import bpy, glob, importlib, json, math, os, sys, time, traceback
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, 'packs')]
import griya as g  # noqa: E402
from lod import make_lods  # noqa: E402

ROOT = g.ROOT
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def flag(name, value=False):
    if name not in argv:
        return None if value else False
    return argv[argv.index(name) + 1] if value else True


def tri_count(me):
    return sum(len(p.vertices) - 2 for p in me.polygons)


def link_to(coll, ob):
    for c in list(ob.users_collection):
        c.objects.unlink(ob)
    coll.objects.link(ob)


def version_for(aid, blend_dir):
    """Master yang sudah disetujui (assets/metadata/approved.json) tidak pernah ditimpa; dibuat revisi baru."""
    p = os.path.join(ROOT, 'assets', 'metadata', 'approved.json')
    ok = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
    v = ok.get(aid, 0) + 1
    return v, os.path.join(blend_dir, f'{aid}.blend' if v == 1 else f'{aid}.v{v:03d}.blend')


def lint(aid, obs, budget):
    warns = []
    for o in obs:
        me = o.data
        if not me.uv_layers:
            warns.append(f'{o.name}: tanpa UV')
        zero = sum(1 for p in me.polygons if p.area < 1e-10)
        if zero > 0.02 * max(1, len(me.polygons)):
            warns.append(f'{o.name}: {zero} muka nol')
    t = sum(tri_count(o.data) for o in obs)
    if t > budget:
        warns.append(f'{t} tris > anggaran {budget}')
    return t, warns


def setup_render(size=256):
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x = s.render.resolution_y = size
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.eevee.taa_render_samples = 24
    if hasattr(s.eevee, 'use_raytracing'):
        s.eevee.use_raytracing = False
    try:
        s.view_settings.view_transform = 'Khronos PBR Neutral'
    except TypeError:
        s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('Studio')
    s.world = w
    if not w.node_tree:
        w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (0.86, 0.9, 1.0, 1)
    bg.inputs[1].default_value = 0.55
    coll = bpy.data.collections.new('STUDIO')
    s.collection.children.link(coll)
    for name, rot, energy, ang in (('Key', (48, 0, 38), 3.2, 12), ('Fill', (62, 0, -60), 1.1, 40), ('Rim', (55, 0, 190), 1.4, 20)):
        li = bpy.data.lights.new(name, 'SUN')
        li.energy, li.angle = energy, math.radians(ang)
        o = bpy.data.objects.new(name, li)
        o.rotation_euler = [math.radians(a) for a in rot]
        coll.objects.link(o)
    cam = bpy.data.objects.new('ThumbCam', bpy.data.cameras.new('ThumbCam'))
    cam.data.lens = 70
    coll.objects.link(cam)
    s.camera = cam
    return cam


def aim(cam, lo, hi, az, el, margin=1.08):
    c, r = (lo + hi) / 2, (hi - lo).length / 2
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    q = (-d).to_track_quat('-Z', 'Y')
    right, up = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
    corners = [Vector((x, y, z)) - c for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    t = math.tan(cam.data.angle / 2)
    dist = max(max(abs(k.dot(right)), abs(k.dot(up))) / t + k.dot(d) for k in corners) * margin
    cam.location = c + d * dist
    cam.rotation_euler = q.to_euler()
    cam.data.clip_start, cam.data.clip_end = 0.01, dist + r * 4 + 10


def render(cam, lo, hi, az, el, path):
    aim(cam, lo, hi, az, el)
    bpy.context.scene.render.filepath = path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.render.render(write_still=True)


def build(spec, pack, do_render=True):
    t0, aid = time.time(), spec['id']
    s = g.reset()
    g.random.seed(aid)
    spec['fn']()
    ctx = g.ctx()
    obs = [o for o in s.objects if o.type == 'MESH']
    if not obs:
        raise RuntimeError('tidak menghasilkan mesh')
    movers = [o for o in obs if o.name.startswith('MOVE_')]
    still = [o for o in obs if o not in movers]
    parts = ([g.join(still, 'LOD0')] if still else [])
    main = parts[0] if parts else None
    tris, warns = lint(aid, parts + movers, spec['tri_budget'])

    root_c = bpy.data.collections.new(aid)
    s.collection.children.link(root_c)
    colls = {}
    for n in ('LOD0', 'LOD1', 'LOD2', 'MOVING', 'COLLIDER', 'POINTS'):
        colls[n] = bpy.data.collections.new(f'{aid}.{n}')
        root_c.children.link(colls[n])
    root = bpy.data.objects.new(aid, None)
    root_c.objects.link(root)
    lods = [dict(level=0, tris=tris)]
    export = [root]
    if main:
        link_to(colls['LOD0'], main)
        main.parent = root
        export.append(main)
        if spec['extra'].get('lod'):
            main['lod'] = spec['extra']['lod']      # dibaca make_lods dan relod.py
        if spec['extra'].get('lods', True):
            for lv, o in make_lods(main):
                o.parent = root
                link_to(colls[f'LOD{lv}'], o)
                export.append(o)
                lods.append(dict(level=lv, tris=tri_count(o.data)))
    for m in movers:
        link_to(colls['MOVING'], m)
        m.parent = root
        export.append(m)
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for o in parts + movers for v in o.data.vertices]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])

    if spec['extra'].get('colliders', True) and not ctx.colliders:
        g.collider((hi.x - lo.x, hi.y - lo.y, hi.z - lo.z), ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))

    glb = os.path.join(ROOT, 'assets', 'game-glb', pack, f'{aid}.glb')
    os.makedirs(os.path.dirname(glb), exist_ok=True)
    for o in s.objects:
        o.select_set(o in export)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_apply=False, export_yup=True,
                              export_animations=False, export_extras=False, export_cameras=False, export_lights=False)

    # pembantu yang bisa diedit di .blend (tidak ikut GLB)
    for i, c in enumerate(ctx.colliders):
        e = bpy.data.objects.new(f'COL_{i}', None)
        e.empty_display_type = 'CUBE'
        cx, cy, cz = c['center']
        e.location, e.scale = (cx, -cz, cy), (c['size'][0] / 2, c['size'][2] / 2, c['size'][1] / 2)
        colls['COLLIDER'].objects.link(e)
    for p in ctx.interactions + ctx.snaps:
        e = bpy.data.objects.new(('INT_' if 'pose' in p else 'SNAP_') + p['id'], None)
        e.empty_display_type, e.empty_display_size = 'ARROWS', 0.15
        e.location = (p['pos'][0], -p['pos'][2], p['pos'][1])
        colls['POINTS'].objects.link(e)
    for n in ('LOD1', 'LOD2', 'COLLIDER', 'POINTS'):
        colls[n].hide_render = True

    g.attach_textures()
    cam = setup_render()
    thumb = os.path.join(ROOT, 'assets', 'thumbnails', pack, f'{aid}.png')
    previews = []
    az = spec['extra'].get('thumb_az', 32)
    if do_render:
        render(cam, lo, hi, az, spec['extra'].get('thumb_el', 22), thumb)
        if spec['preview']:
            bpy.context.scene.render.resolution_x = bpy.context.scene.render.resolution_y = 512
            for tag, a, e in (('depan', 0, 8), ('samping', 90, 8), ('belakang', 205, 25), ('atas', 20, 65)):
                p = os.path.join(ROOT, 'assets', 'previews', pack, f'{aid}_{tag}.png')
                render(cam, lo, hi, a, e, p)
                previews.append('/' + os.path.relpath(p, ROOT).replace('\\', '/'))
            bpy.context.scene.render.resolution_x = bpy.context.scene.render.resolution_y = 256
    aim(cam, lo, hi, az, 22)

    blend_dir = os.path.join(ROOT, 'assets', 'source-blender', pack)
    os.makedirs(blend_dir, exist_ok=True)
    ver, blend = version_for(aid, blend_dir)
    for im in bpy.data.images:
        im.filepath = im.filepath  # tetap menunjuk assets/textures
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True, relative_remap=True)

    a, b = g.b2g((lo.x, hi.y, lo.z)), g.b2g((hi.x, lo.y, hi.z))
    used = []
    for o in parts + movers:
        idx = {p.material_index for p in o.data.polygons}
        used += [m.name[2:] for i, m in enumerate(o.data.materials) if i in idx and m.name[2:] not in used]
    ex = {k: v for k, v in spec['extra'].items() if k in ('utilities', 'effects', 'clearance')}
    meta = dict(id=aid, name=spec['name'], pack=pack, category=spec['category'], placement=spec['placement'],
                dims=[round(b[i] - a[i], 4) for i in range(3)], bbox=dict(min=a, max=b), price=spec['price'],
                styles=spec['styles'], tags=spec['tags'], materials=used, colliders=ctx.colliders, snapPoints=ctx.snaps,
                interactionPoints=ctx.interactions, movingParts=ctx.moving, **ex,
                glb=f'/assets/game-glb/{pack}/{aid}.glb', thumb=f'/assets/thumbnails/{pack}/{aid}.png',
                blend='/' + os.path.relpath(blend, ROOT).replace('\\', '/'), lods=lods, version=ver)
    if previews:
        meta['previews'] = previews
    for k in ('surfaces', 'light', 'opening'):
        if getattr(ctx, k):
            meta[k] = getattr(ctx, k)
    mp = os.path.join(ROOT, 'assets', 'metadata', pack, f'{aid}.json')
    os.makedirs(os.path.dirname(mp), exist_ok=True)
    with open(mp, 'w', encoding='utf-8') as fh:
        json.dump(meta, fh, ensure_ascii=False, indent=1)
    d = meta['dims']
    print(f"OK {aid:32s} {tris:6d} tris  {d[0]:.2f}x{d[1]:.2f}x{d[2]:.2f} m  {os.path.getsize(glb) // 1024} KB  {time.time() - t0:.1f}s" + ('  !! ' + '; '.join(warns) if warns else ''), flush=True)
    return thumb


def contact_sheet(paths, out, cell=256, cols=6):
    """Lembar kontak dari thumbnail supaya banyak aset bisa diperiksa dengan satu gambar."""
    import numpy as np
    paths = [p for p in paths if os.path.exists(p)]
    if not paths:
        return
    rows = math.ceil(len(paths) / cols)
    sheet = np.full((rows * cell, cols * cell, 4), (0.80, 0.82, 0.84, 1.0), dtype=np.float32)
    for i, p in enumerate(paths):
        im = bpy.data.images.load(p)
        px = np.empty(cell * cell * 4, dtype=np.float32)
        if tuple(im.size) != (cell, cell):
            im.scale(cell, cell)
        im.pixels.foreach_get(px)
        px = px.reshape(cell, cell, 4)
        r, c = rows - 1 - i // cols, i % cols
        view = sheet[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell]
        view[..., :3] = view[..., :3] * (1 - px[..., 3:]) + px[..., :3] * px[..., 3:]
    im = bpy.data.images.new('sheet', cols * cell, rows * cell, alpha=True)
    im.pixels.foreach_set(sheet.ravel())
    im.filepath_raw, im.file_format = out, 'PNG'
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save()
    print('SHEET', out, [os.path.basename(p)[:-4] for p in paths])


def main():
    if not argv:
        print(__doc__)
        return 2
    pack = argv[0]
    only = flag('--only', True)
    mods = sorted(glob.glob(os.path.join(HERE, 'packs', f'{pack}.py')) + glob.glob(os.path.join(HERE, 'packs', f'{pack}_*.py')))
    for m in mods:
        importlib.import_module(os.path.splitext(os.path.basename(m))[0])
    specs = list(g.REGISTRY.values())
    if only:
        want = only.split(',')
        missing = [w for w in want if w not in g.REGISTRY]
        if missing:
            print('ID tidak terdaftar:', missing)
        specs = [g.REGISTRY[w] for w in want if w in g.REGISTRY]
    failed, thumbs = [], []
    for sp in specs:
        try:
            thumbs.append(build(sp, pack, not flag('--no-render')))
        except Exception:
            failed.append(sp['id'])
            print(f"GAGAL {sp['id']}")
            traceback.print_exc()
    if flag('--sheet', True):
        contact_sheet(thumbs, os.path.join(ROOT, 'assets', 'previews', '_sheets', f"{flag('--sheet', True)}.png"))
    print(f'SELESAI {pack}: {len(specs) - len(failed)}/{len(specs)} berhasil', failed or '')
    return 1 if failed else 0


sys.exit(main())
