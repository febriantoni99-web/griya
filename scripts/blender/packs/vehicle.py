"""
Pack kendaraan kota. Model ada di vehicle_mobil.py, vehicle_besar.py, vehicle_lain.py; alat bantu di vehicle_kit.py.

- Depan = -Y, kiri kendaraan = +X (pintu penumpang angkutan umum ada di kiri), roda menyentuh z = 0. Tanpa `moving`.
- LOD TIDAK memakai decimate: fungsi aset dijalankan ulang dengan vehicle_kit.LV = 1 dan 2, dan tiap alat bantu
  menghasilkan versi kasarnya sendiri (parameter d = level terakhir tempat bagian itu muncul). LOD2 <= 350 segitiga.
- Karena itu JANGAN menjalankan relod.py pada pack ini; bangun ulang dengan build.py.
- Badan yang boleh berganti warna per kendaraan memakai cat_*; warna khas dinas memakai plastik_*.
"""
