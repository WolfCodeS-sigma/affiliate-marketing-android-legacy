import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const prep = fs.readFileSync(new URL('../scripts/prepare-android.mjs', import.meta.url), 'utf8');

test('5: نسخة الـrelease بتتصغر كود وموارد', () => {
  assert.match(prep, /"            minifyEnabled true"/);
  assert.match(prep, /"            shrinkResources true"/);
  assert.match(prep, /proguardFiles getDefaultProguardFile\('proguard-android-optimize\.txt'\), 'proguard-rules\.pro'/);
});

test('5: السكربت بيستبدل سطر القالب (minifyEnabled false) بدل ما يضيف سطر تاني', () => {
  assert.match(prep, /minifyEnabled false/); // القالب بيتقرا
  assert.match(prep, /appGradle=appGradle\.replace\(templateRelease,r8Release\)/);
});

test('5: proguard-rules.pro بيتكتب فيه قواعد جسر Capacitor', () => {
  assert.match(prep, /const proguardRulesPath=path\.join\(androidDir,'app\/proguard-rules\.pro'\)/);
  assert.match(prep, /'-keep class com\.getcapacitor\.\*\* \{ \*; \}'/);
  assert.match(prep, /'-keep @com\.getcapacitor\.annotation\.CapacitorPlugin class \* \{ \*; \}'/);
  assert.match(prep, /'-keep public class \* extends com\.getcapacitor\.Plugin \{ \*; \}'/);
  assert.match(prep, /@com\.getcapacitor\.PluginMethod public <methods>;/);
  assert.match(prep, /@android\.webkit\.JavascriptInterface <methods>;/);
  assert.match(prep, /-keepattributes \*Annotation\*,Signature,InnerClasses,EnclosingMethod,MethodParameters/);
});

test('5: إضافاتنا وmedia3 محميين من الـR8', () => {
  assert.match(prep, /'-keep class com\.wolfcodes\.fullstackmarketer\.\*\* \{ \*; \}'/);
  assert.equal(prep.includes("com.wolfcodes.affiliatemarketing.** { *; }"), false);
  assert.match(prep, /'-keep class androidx\.media3\.\*\* \{ \*; \}'/);
});

test('5: الـdebug ما اتلمسش — مفيش تصغير فيه', () => {
  assert.equal(/debug \{[\s\S]{0,200}minifyEnabled/.test(prep), false);
});

test('5: المحاكي بيثبت نسخة الـrelease المصغّرة كمان لما تكون موجودة', () => {
  const wf = fs.readFileSync(new URL('../.github/workflows/build-apk.yml', import.meta.url), 'utf8');
  const smoke = fs.readFileSync(new URL('../scripts/emulator-smoke.sh', import.meta.url), 'utf8');
  assert.match(wf, /if: needs\.build-release-apk\.result == .success./);
  assert.match(wf, /RELEASE_APK_DIR: apk-release/);
  assert.match(smoke, /app-release\.apk/);
  assert.match(smoke, /emulator-release-launch\.png/);
});
