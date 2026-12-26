#!/usr/bin/env bash
# Pasang APK, putuskan internet, buka game, ketuk lewat layar, tutup, lalu buka lagi. Dipakai .github/workflows/uji-android.yml.
#   bash scripts/qa/android.sh <griya.apk>        (perlu adb dan perangkat atau emulator)
set -u
APK=$1; P=id.griya.game; mkdir -p bukti
foto() { adb exec-out screencap -p > "bukti/$1.png"; }
hidup() { adb shell pidof $P > /dev/null; }
gagal() { echo "GAGAL $1"; foto gagal; adb logcat -d > bukti/logcat.txt; exit 1; }

adb install -r "$APK" || gagal 'memasang APK'
echo 'LULUS APK terpasang'
adb shell svc wifi disable; adb shell svc data disable; adb shell settings put global airplane_mode_on 1; sleep 3
adb shell ping -c 1 -W 2 8.8.8.8 > /dev/null 2>&1 && echo 'CATATAN internet emulator masih tersambung' || echo 'LULUS internet emulator terputus'
adb logcat -c
adb shell am start -W -n $P/.MainActivity || gagal 'membuka aplikasi'
sleep 60; hidup || gagal 'aplikasi tertutup sendiri'
foto 1-menu
read -r W H <<< "$(adb shell wm size | sed -E 's/.*: ([0-9]+)x([0-9]+).*/\1 \2/')"; if [ "$W" -lt "$H" ]; then T=$W; W=$H; H=$T; fi
ketuk() { adb shell input tap $((W * $1 / 1000)) $((H * $2 / 1000)); sleep "$3"; }
# menu utama pada layar mendatar: Rumah demo ada di kolom kiri, sekitar setengah tinggi layar
ketuk 110 540 6; foto 2-pilihan
ketuk 200 420 90; hidup || gagal 'aplikasi tertutup saat memuat rumah'
foto 3-rumah
adb shell input swipe $((W / 2)) $((H / 2)) $((W / 3)) $((H / 2)) 400; sleep 6; foto 4-geser
adb shell dumpsys meminfo $P | grep -E 'TOTAL PSS|Graphics' | tee bukti/memori.txt
adb shell am force-stop $P; sleep 2
adb shell am start -W -n $P/.MainActivity; sleep 45; hidup || gagal 'aplikasi tidak bisa dibuka lagi'
foto 5-buka-lagi
adb logcat -d > bukti/logcat.txt
grep -E "FATAL EXCEPTION|Capacitor/Console.*(Uncaught|Error)" bukti/logcat.txt | head -20 > bukti/galat.txt
if [ -s bukti/galat.txt ]; then echo 'GAGAL ada galat di catatan:'; cat bukti/galat.txt; exit 1; fi
echo 'LULUS terbuka, dimainkan, ditutup, dan dibuka lagi tanpa galat'
