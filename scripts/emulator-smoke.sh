#!/usr/bin/env bash
# اختبار دخان على المحاكي: تثبيت الـAPK، فتح التطبيق، والتأكد إنه لسه شغال ومشى من غير كراش.
# بيتشغل من .github/workflows/build-apk.yml جوه جوب emulator-smoke، بعد ما المحاكي يبقى جاهز.
set -euo pipefail

APK="$(find apk -name 'app-debug.apk' | head -n 1)"
if [ -z "$APK" ]; then
  echo "::error::مفيش app-debug.apk في الـartifact"
  exit 1
fi
echo "APK: $APK"

PKG=com.wolfcodes.fullstackmarketer

echo "== حالة الجهاز =="
adb devices

echo "== تثبيت =="
adb install -r "$APK"

echo "== النشاط الرئيسي =="
ACTIVITY="$(adb shell cmd package resolve-activity --brief "$PKG" | tail -n 1 | tr -d '\r')"
echo "launcher activity: $ACTIVITY"
if [ -z "$ACTIVITY" ]; then
  echo "::error::مفيش نشاط رئيسي للباكدج $PKG — التطبيق مش متثبت صح"
  exit 1
fi

echo "== تشغيل =="
adb logcat -c
adb shell am start -W -n "$ACTIVITY"

echo "== استنى 12 ثانية واتأكد إن العملية لسه شغالة =="
sleep 12
PID="$(adb shell pidof "$PKG" | tr -d '\r')"
echo "pid after launch: ${PID:-<none>}"
if [ -z "$PID" ]; then
  echo "::error::التطبيق قفل بعد التشغيل (مفيش عملية للباكدج)"
  adb logcat -d | tail -n 200
  exit 1
fi

echo "== كراش في logcat؟ =="
if adb logcat -d -s AndroidRuntime:E | grep -F "FATAL EXCEPTION"; then
  echo "::error::فيه FATAL EXCEPTION في logcat"
  adb logcat -d | tail -n 200
  exit 1
fi

echo "== سكرين شوت =="
adb exec-out screencap -p > emulator-launch.png
ls -l emulator-launch.png
echo "نجح: نسخة الـdebug اتثبتت وفتحت وفضلت شغالة."

# نسخة الـrelease المصغّرة (R8) موجودة على main بس. بتتثبت لوحدها لأن توقيعها ممكن يختلف.
REL_DIR="${RELEASE_APK_DIR:-apk-release}"
REL="$(find "$REL_DIR" -name 'app-release.apk' 2>/dev/null | head -n 1 || true)"
if [ -z "${REL:-}" ]; then
  echo "مفيش نسخة release في الـartifact — الاختبار خلص على الـdebug."
  exit 0
fi

echo "== نسخة الـrelease المصغّرة =="
echo "RELEASE APK: $REL"
adb uninstall "$PKG" >/dev/null 2>&1 || true
adb install -r "$REL"
adb logcat -c
adb shell am start -W -n "$ACTIVITY"
sleep 12
REL_PID="$(adb shell pidof "$PKG" | tr -d '\r')"
echo "release pid after launch: ${REL_PID:-<none>}"
if [ -z "$REL_PID" ]; then
  echo "::error::نسخة الـrelease المصغّرة قفلت بعد التشغيل (مفيش عملية للباكدج)"
  adb logcat -d | tail -n 200
  exit 1
fi
if adb logcat -d -s AndroidRuntime:E | grep -F "FATAL EXCEPTION"; then
  echo "::error::فيه FATAL EXCEPTION في logcat بعد تشغيل نسخة الـrelease"
  adb logcat -d | tail -n 200
  exit 1
fi
adb exec-out screencap -p > emulator-release-launch.png
ls -l emulator-release-launch.png
echo "الاختبار نجح: نسخة الـdebug ونسخة الـrelease المصغّرة الاتنين اتثبتوا وفتحوا وفضلوا شغالين."
