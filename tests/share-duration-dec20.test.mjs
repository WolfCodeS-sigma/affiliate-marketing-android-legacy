/* بند ٤ في 20g (٢٠ ديسمبر ٢٠٢٦): «مدة الفيديو الأصلية غير صالحة للتحويل والنشر».
   السبب: عنصر الفيديو لسه ما قراش الميتاداتا (NaN/0) فالمدة كانت بتضيع، والمسار كان بيفشل قبل الحفظ. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rt = fs.readFileSync(new URL('../src/runtime-enhancements.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

test('مدة مش صالحة بقت بتتقاس من الملف نفسه مش بترمي خطأ', () => {
  assert.match(rt, /window\.probeVideoDurationMs=function\(blob\)\{/);
  assert.match(rt, /v\.onloadedmetadata=function\(\)\{fin\(\(isFinite\(v\.duration\)\?v\.duration:0\)\*1000\)\}/);
  assert.match(rt, /setTimeout\(function\(\)\{fin\(\(v&&isFinite\(v\.duration\)\?v\.duration:0\)\*1000\)\},6000\)/);
  assert.match(rt, /var probed=typeof window\.probeVideoDurationMs==='function'\?await window\.probeVideoDurationMs\(blob\):0;/);
  assert.doesNotMatch(rt, /throw new Error\('مدة الفيديو الأصلية غير صالحة للتحويل والنشر'\)/);
});

test('الاحتياطي التاني: مدة التايم لاين المحفوظة مع الفيديو', () => {
  assert.match(rt, /window\.V\.totalMs\|\|window\.V\.timelineMs/);
  assert.match(html, /V\.totalMs=V\.expectedDurationMs;/);
  assert.match(html, /V\.expectedDurationMs=Math\.round\(\(Number\(mdl&&mdl\.total\)\|\|0\)\*1000\);/);
});

test('فرق المدة بعد الحفظ مابيوقفش المشاركة — بيتسجل بس', () => {
  assert.doesNotMatch(rt, /throw new Error\('مدة MP4 النهائية لا تطابق مدة الفيديو الأصلية'\)/);
  assert.match(rt, /window\.logEvent\('warn','فرق مدة بعد الحفظ/);
});

test('المشاركة بتمر على WolfMediaSaver.share بالـURI المحفوظ (FileProvider)', () => {
  assert.match(rt, /return window\.WolfMediaSaver\.share\(\{uri:uri,mimeType:\(saved&&saved\.mimeType\)\|\|'video\/mp4'\}\);/);
  assert.match(rt, /var uri=\(saved&&saved\.uri\)\|\|\(window\.V&&window\.V\.savedUri\);/);
});
