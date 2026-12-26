# Pembatas proses berat. Komputer hanya punya 8 GB RAM, jadi paling banyak 2 Blender + 1 proses ringan sekaligus di seluruh agent.
# Contoh:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/heavy.ps1 blender living --only sofa_modern
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/heavy.ps1 tsc
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/heavy.ps1 vitest tests/nav.test.ts
$what = $args[0]
$rest = @($args | Select-Object -Skip 1)
$root = Split-Path $PSScriptRoot -Parent
$env:Path = "$env:ProgramFiles\nodejs;$env:Path"
$blender = if ($env:BLENDER_EXE) { $env:BLENDER_EXE } else {
  Get-ChildItem 'C:\Program Files\Blender Foundation\*\blender.exe' -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}
# Tes/tipe punya satu jalur ringan sendiri lebih dulu, supaya tidak antre di belakang Blender.
# Uji browser (scripts/qa) hanya boleh memakai Heavy1: satu browser + paling banyak satu Blender, supaya RAM cukup dan FPS terukur wajar.
$names = if ($what -eq 'node' -and "$($rest[0])" -match 'scripts[\\/]qa[\\/]') { , 'Heavy1' }
  elseif ($what -like 'blender*') { 'Heavy0', 'Heavy1' } else { 'Light0', 'Heavy0', 'Heavy1' }
$slots = @($names | ForEach-Object { New-Object System.Threading.Mutex($false, "Local\Griya$_") })
$held = -1
$deadline = (Get-Date).AddMinutes(9)
while ($held -lt 0) {
  for ($i = 0; $i -lt $slots.Count; $i++) {
    try { $ok = $slots[$i].WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $ok = $true }
    if ($ok) { $held = $i; break }
  }
  if ($held -lt 0) {
    if ((Get-Date) -gt $deadline) { Write-Output 'HEAVY: antrean penuh lebih dari 9 menit, coba lagi.'; exit 75 }
    Start-Sleep -Milliseconds 400
  }
}
$code = 1
Push-Location $root
try {
  switch ($what) {
    'blender' {
      if (-not $blender) { throw 'Blender tidak ditemukan. Isi BLENDER_EXE.' }
      & $blender --background --factory-startup --python-exit-code 3 --python scripts/blender/build.py -- @rest |
        Where-Object { $_ -notmatch ' render +\| Saved|^(Info|INFO|Blender \d|Blender quit|\d\d:\d\d:\d\d \| INFO|Fra:|Saved:| Time:|\s*$)' }
      $code = $LASTEXITCODE
    }
    'blender-script' {
      $script = $rest[0]; $sargs = @($rest | Select-Object -Skip 1)
      & $blender --background --factory-startup --python-exit-code 3 --python $script -- @sargs
      $code = $LASTEXITCODE
    }
    'tsc' { & node node_modules/typescript/bin/tsc --noEmit --pretty false; $code = $LASTEXITCODE }
    'vitest' { & node node_modules/vitest/vitest.mjs run @rest; $code = $LASTEXITCODE }
    'node' { & node @rest; $code = $LASTEXITCODE }
    default { Write-Output "Perintah tidak dikenal: $what"; $code = 2 }
  }
} finally {
  Pop-Location
  $slots[$held].ReleaseMutex()
}
exit $code

