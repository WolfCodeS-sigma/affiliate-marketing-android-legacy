import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* بند ٢٦٤ (١٨ ديسمبر ٢٠٢٦): زر «مشاركة مباشرة» للفيديو بعد التصدير، بيفتح نافذة مشاركة أندرويد الأصلية. */

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const runtime = fs.readFileSync(new URL('../src/runtime-enhancements.js', import.meta.url), 'utf8');
const plugin = fs.readFileSync(new URL('../native/android/src/main/java/com/wolfcodes/affiliatemarketing/WolfMediaSaverPlugin.java', import.meta.url), 'utf8');

test('زر المشاركة بيظهر على أندرويد مع أول تصدير، مش بعد الحفظ اليدوي', () => {
  const at = html.indexOf("var androidMedia=!!(window.WolfNativePlatform");
  assert.ok(at > -1, 'the android export branch is missing');
  const branch = html.slice(at, html.indexOf('}else{', at));
  assert.match(branch, /var shareButton=\$\('#v-share'\);shareButton\.hidden=false;shareButton\.disabled=false;shareButton\.textContent='مشاركة مباشرة';/);
  assert.equal(/\$\('#v-share'\)\.hidden=true;/.test(branch), false, 'the share button must not be hidden on Android any more');
});

test('زر المشاركة في الماركب بيقول «مشاركة مباشرة»', () => {
  assert.match(html, /<button class="btn" id="v-share" type="button" hidden><span class="ico" data-i="send"><\/span> مشاركة مباشرة<\/button>/);
});

test('الضغط بيمشي على مسار المشاركة الأصلي مع تعطيل الزر وتعطيله بالعكس', () => {
  const at = html.indexOf("$('#v-share').addEventListener('click'");
  assert.ok(at > -1);
  const handler = html.slice(at, html.indexOf('\n});', at) + 4);
  assert.match(handler, /var shareBtn=this,androidShare=isNativeAndroid\(\);/);
  assert.match(handler, /shareBtn\.disabled=true;shareBtn\.textContent='جارٍ تجهيز المشاركة\.\.\.'/);
  assert.match(handler, /\(window\.shareFile\|\|shareFile\)\(f,'فيديو ترويجي'\)/);
  const reenables = handler.match(/shareBtn\.disabled=false;shareBtn\.textContent='مشاركة مباشرة'/g) || [];
  assert.ok(reenables.length >= 2, 'the button must come back after success and after a failure');
});

test('مسار أندرويد بيحفظ MP4 في المعرض الأول ثم بيفتح ACTION_SEND', () => {
  assert.match(runtime, /window\.WolfMediaSaver\.share\(\{uri:uri,mimeType:\(saved&&saved\.mimeType\)\|\|'video\/mp4'\}\)/);
  assert.match(runtime, /window\.saveVideoToPhone\(blob,window\.V&&window\.V\.expectedDurationMs\)/);
  assert.match(runtime, /shareButton\.hidden=false;shareButton\.disabled=false;shareButton\.textContent='مشاركة مباشرة'/);
});

test('البلجن الأصلي فيه share بـACTION_SEND وcreateChooser وإذن قراءة', () => {
  const at = plugin.indexOf('public void share(PluginCall call)');
  assert.ok(at > -1, 'the native share method is missing');
  const method = plugin.slice(at, plugin.indexOf('/* ---------- generic document save', at));
  assert.match(method, /new Intent\(Intent\.ACTION_SEND\)/);
  assert.match(method, /Intent\.createChooser\(send, "مشاركة الفيديو"\)/);
  assert.match(method, /Intent\.FLAG_GRANT_READ_URI_PERMISSION/);
  assert.match(method, /call\.reject\("Could not open the Android share sheet"/);
});
