"""Buka ulang setiap master .blend dan pastikan masih dapat diedit.

  powershell -File scripts/heavy.ps1 blender-script scripts/blender/reopen_check.py [pack ...]

Diperiksa: berkas terbuka, ada mesh, setiap mesh punya UV dan material, skala objek 1,
mode edit dapat dimasuki dan geometri dapat diubah (di memori saja; berkas TIDAK disimpan).
Hasil: assets/metadata/reopen.json
"""
import json
import sys
from datetime import datetime
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets" / "source-blender"
OUT = ROOT / "assets" / "metadata" / "reopen.json"
packs = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def check(path: Path) -> list[str]:
    bad = []
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False)
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and len(o.data.polygons)]
    if not meshes:
        return ["tidak ada mesh"]
    for o in meshes:
        if not o.data.uv_layers:
            bad.append(f"{o.name}: tanpa UV")
        if not any(s.material for s in o.material_slots):
            bad.append(f"{o.name}: tanpa material")
        if any(abs(abs(s) - 1) > 1e-3 for s in o.scale):
            bad.append(f"{o.name}: skala {tuple(round(s, 3) for s in o.scale)}")
    target = next((o for o in meshes if o.name in bpy.context.view_layer.objects), None)
    if target is None:
        return bad + ["mesh tidak ada di view layer"]
    target.hide_set(False)
    target.hide_viewport = False
    target.hide_select = False
    bpy.context.view_layer.objects.active = target
    before = len(target.data.vertices)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.subdivide(number_cuts=1)
    bpy.ops.object.mode_set(mode="OBJECT")
    if len(target.data.vertices) <= before:
        bad.append(f"{target.name}: tidak dapat diedit")
    return bad


result = {}
files = [p for p in sorted(SRC.rglob("*.blend")) if not p.parent.name.startswith("_") and (not packs or p.relative_to(SRC).parts[0] in packs)]
failed = 0
for p in files:
    key = p.relative_to(ROOT).as_posix()
    try:
        bad = check(p)
    except Exception as e:  # satu berkas rusak tidak boleh menghentikan pemeriksaan
        bad = [f"gagal dibuka: {e}"]
    failed += bool(bad)
    result[key] = {"ok": not bad, "masalah": bad, "dicek": datetime.now().isoformat(timespec="seconds")}
    if bad:
        print("GAGAL", key, "; ".join(bad[:4]))
# dibaca saat menulis: paket lain bisa sedang diperiksa bersamaan
result = (json.loads(OUT.read_text("utf8"))["files"] if OUT.exists() else {}) | result
OUT.write_text(json.dumps({"files": result}, ensure_ascii=False, indent=1), "utf8")
print(f"BUKA ULANG: {len(files) - failed}/{len(files)} .blend dapat dibuka dan diedit")
sys.exit(1 if failed else 0)
