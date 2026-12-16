import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* البند ١ من دفعة ١٦ ديسمبر ٢٠٢٦: الماسكوت صغير في آخر اليمين في النصف السفلي.
   الاختبار بياخد هندسة الماسكوت من renderFrame نفسه (مش أرقام مكتوبة في الاختبار). */
const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

function grab(name) {
  const i = html.indexOf('function ' + name + '(');
  assert.ok(i > -1, 'missing function ' + name);
  let d = 0;
  const j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}

const rf = grab('renderFrame');
const start = rf.indexOf('var bothSides=charSides.left&&charSides.right;');
const end = rf.indexOf("right=mside==='right';", start);
assert.ok(start > -1 && end > start, 'هندسة الماسكوت في renderFrame');
const geometry = rf.slice(start, rf.indexOf('\n', end));

const api = new Function([
  grab('clampN'),
  grab('mascotReach'),
  html.match(/var MASCOT_BOX_W=[^\n]*\n/)[0],
  html.match(/var MASCOT_SPLIT_Y=[^\n]*\n/)[0],
  'var POSES=[{a1L:18,a2L:-78,a1R:18,a2R:-78,spark:0}];',
  'function mascotBox(W,H,msize,mside,charSides,stkBottom,imgShape,character){',
  '  var M={imgShape:imgShape||"card",character:character||"none"};',
  '  var mx=0,right=mside==="right",lb={msize:msize},stkBox={bottom:stkBottom};',
  geometry,
  '  return {mx:mx,mY:mY,ms:ms,bodyW:mBodyW,edge:mEdge,top:mY,bottom:mY+260*ms,left:mx-200*ms/2,right:mx+200*ms/2};',
  '}',
].join('\n') + '\nreturn {mascotBox:mascotBox};')();

const NONE = { left: false, right: false };

test('عرض الماسكوت الافتراضي بين ١٤٠ و١٧٠ بكسل على عرض ١٠٨٠', () => {
  const b = api.mascotBox(1080, 1920, 100, 'right', NONE, 1843);
  assert.ok(b.bodyW >= 140 && b.bodyW <= 170, 'العرض: ' + b.bodyW.toFixed(1));
  /* العرض ما يتغيرش مع ارتفاع الكادر: نفس العرض على 720 عرض */
  const small = api.mascotBox(720, 1280, 100, 'right', NONE, 1229);
  assert.ok(Math.abs(small.bodyW / 720 - b.bodyW / 1080) < 1e-9, 'نسبة العرض ثابتة على كل المقاسات');
});

test('الماسكوت في آخر اليمين بهامش ٢٤ بكسل على مرجع ١٠٨٠', () => {
  const b = api.mascotBox(1080, 1920, 100, 'right', NONE, 1843);
  assert.ok(Math.abs((1080 - b.right) - 24) < 0.5, 'الهامش الفعلي: ' + (1080 - b.right).toFixed(2));
  const left = api.mascotBox(1080, 1920, 100, 'left', NONE, 1843);
  assert.ok(Math.abs(left.left - 24) < 0.5, 'الهامش الشمال: ' + left.left.toFixed(2));
});

test('الماسكوت في النصف السفلي وجوه الكادر الآمن', () => {
  const b = api.mascotBox(1080, 1920, 100, 'right', NONE, 1843);
  assert.ok(b.top >= 960, 'بيبدأ في النصف السفلي: ' + b.top.toFixed(1));
  assert.ok(b.bottom <= 1843, 'تحت حد المنطقة الآمنة: ' + b.bottom.toFixed(1));
  assert.ok(b.bottom > 1600, 'قريب من آخر الكادر: ' + b.bottom.toFixed(1));
});

test('خيارات الحجم المختارة من المستخدم بتكبر وتصغّر حول الافتراضي', () => {
  const base = api.mascotBox(1080, 1920, 100, 'right', NONE, 1843).bodyW;
  const s75 = api.mascotBox(1080, 1920, 75, 'right', NONE, 1843).bodyW;
  const s40 = api.mascotBox(1080, 1920, 40, 'right', NONE, 1843).bodyW;
  assert.ok(s75 < base && s40 < s75, 'الترتيب: ' + [base, s75, s40].map((x) => x.toFixed(1)).join(' > '));
  assert.ok(Math.abs(s75 / base - 0.75) < 1e-9);
});

test('ماسكوت الجهتين بيرجع للشريط الفوق بحجم ٤٥٪ (السلوك القديم ما اتغيرش)', () => {
  const both = api.mascotBox(1080, 1920, 100, 'right', { left: true, right: true }, 1843);
  assert.ok(both.top < 300, 'في الشريط الفوق: ' + both.top.toFixed(1));
  const one = api.mascotBox(1080, 1920, 100, 'right', NONE, 1843);
  assert.ok(Math.abs(both.bodyW / one.bodyW - 0.45) < 1e-9, 'حجم ٤٥٪');
});

test('الماسكوت مش بيغطي نص الكادر: المنتج بيفضل فاضي في الوسط', () => {
  const b = api.mascotBox(1080, 1920, 100, 'right', NONE, 1843);
  /* المنطقة الوسطى النظيفة ٦٠٪ من العرض (٢٠٪..٨٠٪) — الماسكوت ما بيدخلش فيها */
  assert.ok(b.left >= 1080 * 0.8, 'بره المنطقة الوسطى: ' + b.left.toFixed(1));
  assert.ok(b.right <= 1080, 'جوه الكادر');
  /* والكلمة الكبيرة في نص الشاشة ما بتتقاطعش معاه أفقياً */
  assert.ok(b.left > 1080 * 0.5 + 1080 * 0.62 / 2, 'بعيد عن الكلمة الكبيرة');
});
