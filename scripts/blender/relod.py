"""Buat ulang LOD1/LOD2 dari master .blend yang sudah ada, tanpa memodelkan atau merender ulang.

  powershell -File scripts/heavy.ps1 blender-script scripts/blender/relod.py pack[/id,id] ... [--daun] [--dry]

LOD0, bagian bergerak, thumbnail, dan metadata lain tidak berubah. Master di approved.json dilewati.
Mode LOD (spec lod='daun') dibaca dari properti objek LOD0; --daun menyetelnya untuk master lama yang belum memilikinya.
--dry: hanya cetak hasil, tidak menyimpan apa pun.
"""
import json
import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from lod import area, make_lods, tris  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
dry = '--dry' in argv
ok_path = os.path.join(ROOT, 'assets', 'metadata', 'approved.json')
approved = json.load(open(ok_path, encoding='utf-8')) if os.path.exists(ok_path) else {}


def relod(pack, aid):
    t0 = time.time()
    mp = os.path.join(ROOT, 'assets', 'metadata', pack, f'{aid}.json')
    meta = json.load(open(mp, encoding='utf-8'))
    if aid in approved:
        return f'LEWAT {aid}: master disetujui'
    if len(meta.get('lods', [])) < 2 or meta.get('rig'):
        return None
    blend = os.path.join(ROOT, meta['blend'].lstrip('/'))
    bpy.ops.wm.open_mainfile(filepath=blend, load_ui=False)
    main, root = bpy.data.objects['LOD0'], bpy.data.objects[aid]
    if '--daun' in argv:
        main['lod'] = 'daun'
    for n in ('LOD1', 'LOD2'):
        o = bpy.data.objects.get(n)
        if o:
            me = o.data
            bpy.data.objects.remove(o)
            bpy.data.meshes.remove(me)
    lods = [meta['lods'][0]]
    base = area(main.data)
    for lv, o in make_lods(main):
        for c in list(o.users_collection):
            c.objects.unlink(o)
        bpy.data.collections[f'{aid}.LOD{lv}'].objects.link(o)
        o.parent = root
        lods.append(dict(level=lv, tris=tris(o.data)))
    line = f"OK {aid:30s} " + ' '.join(f"L{q['level']}={q['tris']}" for q in lods) + ' luas ' + '/'.join(
        f"{area(bpy.data.objects[f'LOD{q['level']}'].data) / base:.2f}" for q in lods[1:]) + f'  {time.time() - t0:.1f}s'
    if dry:
        return line
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True, relative_remap=True)
    # GLB memakai tekstur bersama: lepas simpul gambar hanya di memori, setelah .blend tersimpan
    for m in bpy.data.materials:
        for n in m.node_tree.nodes if m.node_tree else []:
            if n.type == 'BSDF_PRINCIPLED':
                for s in n.inputs:
                    for k in list(s.links):
                        m.node_tree.links.remove(k)
    want = {root, *(o for o in bpy.data.objects if o.name.startswith(('LOD', 'MOVE_')))}
    for o in bpy.context.view_layer.objects:
        o.select_set(o in want)
    bpy.context.view_layer.objects.active = root
    glb = os.path.join(ROOT, meta['glb'].lstrip('/'))
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_apply=False, export_yup=True,
                              export_animations=False, export_extras=False, export_cameras=False, export_lights=False)
    meta['lods'] = lods
    with open(mp, 'w', encoding='utf-8') as fh:
        json.dump(meta, fh, ensure_ascii=False, indent=1)
    return line


bad = 0
for arg in [a for a in argv if not a.startswith('--')]:
    pack, _, ids = arg.partition('/')
    folder = os.path.join(ROOT, 'assets', 'metadata', pack)
    for aid in ids.split(',') if ids else sorted(f[:-5] for f in os.listdir(folder) if f.endswith('.json')):
        try:
            line = relod(pack, aid)
            if line:
                print(line, flush=True)
        except Exception as e:  # satu aset gagal tidak menghentikan yang lain
            bad += 1
            print(f'GAGAL {aid}: {e!r}', flush=True)
print('RELOD selesai,', bad, 'gagal')
sys.exit(1 if bad else 0)
