import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

test('مفيش هوك منفصل في أول ٣٫٢ ثانية في أي مسار رسم', () => {
  assert.equal((html.match(/t<3\.2/g) || []).length, 0, 'التوقيت 3.2 اتشال من كل مسارات الرسم');
  assert.equal((html.match(/M\.hook\|\|M\.firstLine/g) || []).length, 0, 'مفيش رسم منفصل للهوك');
});

test('نص الفيديو من أول فريم هو جملة المشهد الأول، مش الهوك المنفصل', () => {
  /* تعريف جملة المشهد (ov) اتنقل فوق بلوك الشخصية في بند «وضع الشخصية حسب دور المشهد» (١٦ ديسمبر)،
     وسطر النص بقى بياخد منه بس. الاختبار بيجمع السطرين من مكانهم الجديد. */
  const ovLine = /var ov=\(M\.scenes&&M\.scenes\[sc\]!=null\)\?M\.scenes\[sc\]:\(M\.ov\[sc\]\|\|''\);/.exec(html);
  const sel = /var capText=cueSet\?aText:ov,capLocal=sl;/.exec(html);
  assert.ok(ovLine && sel, 'سطر اختيار النص في renderFrame');
  /* cueSet/aText بيتحسبوا قبل السطر من خطة الصوت (٢١ ديسمبر ٢٠٢٦)، فبيتمرروا هنا كمدخلات:
     من غير خطة صوت (cueSet=null) النص بيرجع لجملة المشهد زي الأول. */
  const cap = new Function('M', 'sc', 'sl', 't', 'cueSet', 'aText', ovLine[0] + '\n' + sel[0] + '\nreturn {capText:capText,capLocal:capLocal};');
  const M = { scenes: ['جملة المشهد الأول', 's2', 's3', 's4', 's5'], ov: ['ملخص1', '', '', '', ''], hook: 'الهوك المنفصل' };
  assert.equal(cap(M, 0, 0.4, 0.4, null, '').capText, 'جملة المشهد الأول', 'أول فريم = جملة المشهد الأول');
  assert.equal(cap(M, 0, 0.4, 0.4, null, '').capLocal, 0.4, 'الأنيميشن بيبدأ من أول الفريم مش بعد ٣٫٢ ثانية');
  assert.equal(cap(M, 2, 1.1, 9, null, '').capText, 's3');
  assert.equal(cap({ ov: ['ملخص قديم'] }, 0, 0.5, 0.5, null, '').capText, 'ملخص قديم', 'حملة قديمة من غير scenes');
  /* ومع خطة صوت، النص هو المشهد الصوتي نفسه مش اللقطة */
  assert.equal(cap(M, 1, 0.2, 4.2, [{ text: 'سطر', start: 4, end: 6 }], 's3').capText, 's3', 'النص من المشهد الصوتي');
});

test('موديل الرسم بياخد جمل المشاهد باسم صريح', () => {
  assert.match(html, /var sceneArr=\[\$\('#o-ov1'\)\.value\.trim\(\),\$\('#o-ov2'\)/);
  assert.match(html, /scenes:sceneArr/);
});

test('قاعدة الكلمة الكبيرة بتقيس على نفس النص الجديد', () => {
  /* القياس والرسم بياخدوا نفس خطة الكلمات، والخطة بتاخد جمل المشاهد نفسها (M.scenes) */
  assert.match(html, /var bwPlan=bigWordPlan\(M\.words,M\.wordAlts,M\.scenes,sc/);
  /* ٣) القياس والرسم الاتنين على حدود المشهد الفعلية من اللقطات (stageSegments) */
  assert.match(html, /var bwPlan=bigWordPlan\(M\.words,M\.wordAlts,M\.scenes,sc,Math\.max\(\.1,seg\.end-seg\.start\)\)/);
  assert.match(html, /var segs=stageSegments\(M\),seg=stageAt\(segs,t\),sc=Math\.min\(seg\.stage/);
});

test('نصوص الواجهة ما بتوعدش بهوك منفصل في أول ٣ ثوانٍ', () => {
  assert.doesNotMatch(html, /يظهر في أول 3 ثوانٍ/);
  assert.doesNotMatch(html, /الهوك المحدد يظهر في أول 3 ثوانٍ/);
  assert.match(html, /المشهد الأول في الفيديو هو الهوك نفسه/);
});
