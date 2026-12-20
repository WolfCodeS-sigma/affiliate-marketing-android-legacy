/* بند ٣ في 20g (٢٠ ديسمبر ٢٠٢٦): كل لينك خارجي يفتح جوه التطبيق (Custom Tab)،
   والاستثناء الوحيد لينك معلّم data-external="1" أو اختيار المستخدم من قائمة المتصفح. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

test('دالة واحدة لكل لينك خارجي، وبترجع false لو البلجن مش موجود', () => {
  const i = html.indexOf('function openExternalInApp(');
  assert.ok(i > -1);
  const body = html.slice(i, i + 900);
  assert.match(body, /if\(!\/\^https\?:\\\/\\\/\/i\.test\(url\)\)return false;/);
  assert.match(body, /var B=inAppBrowserPlugin\(\);\s*\n\s*if\(!B\)return false;/);
  assert.match(body, /B\.open\(\{url:url,presentationStyle:'popover',toolbarColor:'#0b3b2e'\}\)/);
});

test('الكليك بيمسك كل a[href] خارجي مش كلاس inapp', () => {
  const i = html.indexOf("closest('a[href]')");
  assert.ok(i > -1);
  const body = html.slice(i, i + 600);
  assert.match(body, /if\(!\/\^https\?:\\\/\\\/\/i\.test\(href\)\)return;/);
  assert.match(body, /if\(a\.getAttribute\('data-external'\)==='1'\)return;/);
  assert.match(body, /if\(openExternalInApp\(href\)\)e\.preventDefault\(\);/);
});

test('window.open لرابط خارجي بيمشي على نفس المسار من غير استدعاء متبادل', () => {
  assert.match(html, /var __rawWindowOpen=window\.open\?window\.open\.bind\(window\):null;/);
  assert.match(html, /if\(\/\^https\?:\\\/\\\/\/i\.test\(String\(url==null\?'':url\)\)&&openExternalInApp\(url\)\)return null;/);
  assert.match(html, /return __rawWindowOpen\.apply\(null,arguments\);/);
  /* الاحتياطي جوه openExternalInApp بيستخدم الدالة الأصلية المحفوظة، مش window.open الملفوفة */
  assert.match(html, /if\(__rawWindowOpen\)__rawWindowOpen\(url,'_blank','noopener'\)/);
});

test('أخطاء فتح المتصفح بتتسجل في لوج التطبيق', () => {
  assert.match(html, /logEvent\('error',\(x&&x\.message\)\|\|x,'inapp-open'\)/);
});
