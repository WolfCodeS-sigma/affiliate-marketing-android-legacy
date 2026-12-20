import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* دفعة ٢٠ ديسمبر ٢٠٢٦ — البند ٤:
   (أ) تعيين مرحلة الصورة يدوياً في الاستوديو بيتكتب في stage الفعلي ويتقرا في محرك الفيديو ومولّد صورة النتيجة.
   (ب) مرحلة «المنتج» بتاخد ٦٠٪ على الأقل من زمن الفيديو.
   (ج) مولّد صورة النتيجة: فوق مشكلة، تحت استخدام، والنص منتج حصراً. */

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
function grabVar(name) {
  const head = 'var ' + name + '=';
  const i = html.indexOf(head);
  assert.ok(i > -1, 'missing var ' + name);
  const end = html.indexOf('};', i);
  return html.slice(i, end + 2);
}
const STAGES = ['المشكلة', 'المنتج', 'الاستخدام', 'النتيجة', 'الدعوة'];

function stageApi() {
  return new Function([grabVar('STAGE_ROLE'), grab('itemStageOf')].join('\n') + '\nreturn {itemStageOf:itemStageOf,STAGE_ROLE:STAGE_ROLE};')();
}

/* ---------- (أ) المرحلة ---------- */

test('itemStageOf: الفاضي/غير الرقمي = تلقائي (null)، والأرقام ٠..٤ زي ما هي', () => {
  const api = stageApi();
  assert.equal(api.itemStageOf({ stage: '' }), null);
  assert.equal(api.itemStageOf({ stage: null }), null);
  assert.equal(api.itemStageOf({}), null);
  assert.equal(api.itemStageOf({ stage: 'abc' }), null);
  assert.equal(api.itemStageOf({ stage: 5 }), null);
  for (let n = 0; n <= 4; n++) {
    assert.equal(api.itemStageOf({ stage: n }), n);
    assert.equal(api.itemStageOf({ stage: String(n) }), n, 'نص رقمي كمان');
  }
});

test('setImageStage: بيكتب stage رقمي ويظبط role ويحفظ فوراً (من غير مهلة)', () => {
  const IMGS = [{ role: '', stage: '' }, { role: '', stage: '' }];
  const calls = [];
  const setStage = new Function('IMGS', 'scheduleImagePersistence', 'logEvent',
    [grabVar('STAGE_ROLE'), grab('setImageStage')].join('\n') + '\nreturn setImageStage;')(
    IMGS, (delay) => calls.push(delay), () => {}
  );
  assert.equal(setStage(0, '0'), true);
  assert.equal(IMGS[0].stage, 0);
  assert.equal(IMGS[0].role, 'problem');
  assert.deepEqual(calls, [0], 'الحفظ اتنادى فوراً');
  assert.equal(setStage(1, '2'), true);
  assert.equal(IMGS[1].stage, 2);
  assert.equal(IMGS[1].role, 'use');
  assert.equal(setStage(1, '9'), false, 'مرحلة غلط مرفوضة');
  assert.equal(IMGS[1].stage, 2, 'القيمة القديمة ما اتغيرتش');
  assert.equal(setStage(1, ''), true);
  assert.equal(IMGS[1].stage, '');
  assert.equal(IMGS[1].role, '', 'role اتمسح مع الرجوع لتلقائي');
});

test('الاستوديو بيستخدم setImageStage وبيرسم تاني (مفيش كتابة مباشرة على it.stage)', () => {
  assert.match(html, /if\(!setImageStage\(idx,sel\.value\)\)return;/);
  assert.equal(/it\.stage=sel\.value===''\?'':\+sel\.value/.test(html), false);
  assert.match(html, /function scheduleImagePersistence\(delay\)/);
});

test('محرك الفيديو بيقرا المرحلة عبر itemStageOf في assignStages', () => {
  const body = grab('assignStages');
  assert.match(body, /var chosen=itemStageOf\(it\);/);
  assert.match(body, /st\[chosen\]\.push\(ix\)/);
  assert.equal(/it\.stage>=0&&it\.stage<=4/.test(body), false, 'الفحص القديم اللي كان بيعتمد على المقارنة المباشرة');
});

test('imgHasProblem ما بيعتبرش المرحلة الفاضية مشكلة', () => {
  const IMGS = [{ stage: '' }, {}];
  const fn = new Function('IMGS', grab('itemStageOf') + '\n' + grab('imgHasProblem') + '\nreturn imgHasProblem;')(IMGS);
  assert.equal(fn(), false, 'مفيش صورة مشكلة');
  IMGS.push({ stage: 0 });
  assert.equal(fn(), true);
});

/* ---------- (ج) صورة النتيجة ---------- */

test('صورة النتيجة: النص منتج حصراً، فوق مشكلة، تحت استخدام (مش نتيجة)', () => {
  const IMGS = [
    { stage: 0, role: 'problem' },   /* مشكلة */
    { stage: 2, role: 'use' },       /* استخدام */
    { stage: 3, role: 'result' },    /* نتيجة — مش بتاخد مكان الاستخدام */
    { stage: 1, role: '' },          /* منتج */
    { stage: '', role: '' }          /* تلقائي */
  ];
  const api = new Function('IMGS', grab('itemStageOf') + '\n' + grab('pickStageImage') + '\nreturn pickStageImage;')(IMGS);
  assert.equal(api(0), IMGS[0]);
  assert.equal(api(2), IMGS[1]);
  assert.equal(api(3), IMGS[2]);
  assert.equal(api(1), IMGS[3]);
  assert.equal(api(4), null);
  const body = grab('composeResultImage');
  assert.match(body, /real=pickStageImage\(1\)/);
  assert.match(body, /sol=pickStageImage\(2\)/);
  assert.match(body, /prob=pickStageImage\(0\)/);
  assert.equal(/Number\(it\.stage\)===0/.test(body), false, 'فحص Number(stage) القديم اتشال');
});

/* ---------- (ب) نصيب المنتج من الزمن ---------- */

function shareApi() {
  return new Function('SHOT_MIN', 'PRODUCT_BY', html.match(/var PRODUCT_SHARE_MIN=[^\n]*\n/)[0] + grab('ensureProductShare') + '\nreturn ensureProductShare;')(1.0, 5.0);
}

test('المنتج بياخد ٦٠٪ على الأقل من الفيديو لما التوزيع القديم يديه ١٨٪', () => {
  const fn = shareApi();
  const total = 30;
  const edges = [0, total * .16, total * .34, total * .58, total * .82, total];
  const stages = [[0], [1, 2], [3], [4], [5]];
  const out = fn(edges, stages, total);
  assert.equal(out.changed, true);
  assert.ok(out.share >= .60 - 1e-9, 'النصيب ' + out.share);
  assert.equal(out.ok, true);
  assert.equal(out.edges[0], 0);
  assert.ok(Math.abs(out.edges[5] - total) < 1e-6, 'آخر حد = المدة');
  for (let i = 1; i < out.edges.length; i++) assert.ok(out.edges[i] > out.edges[i - 1], 'الحدود متزايدة');
  assert.ok(out.edges[1] <= 5, 'المنتج لسه بيظهر قبل ٥ ثواني');
});

test('فيديو طويل: المنتج لسه بيظهر قبل ٥ ثواني ونصيبه ٦٠٪ أو أكتر', () => {
  const fn = shareApi();
  const total = 120;
  const edges = [0, total * .16, total * .34, total * .58, total * .82, total];
  const out = fn(edges, [[0], [1], [2], [3], [4]], total);
  assert.ok(out.edges[1] <= 5 + 1e-9, 'المنتج ظهر عند ' + out.edges[1]);
  assert.ok(out.share >= .60 - 1e-9);
});

test('التوزيع اللي أصلاً بيدي المنتج ٦٠٪ ما بيتغيّرش', () => {
  const fn = shareApi();
  const total = 20;
  const edges = [0, 3, 15, 17, 18, 20];
  const out = fn(edges, [[0], [1], [2], [3], [4]], total);
  assert.equal(out.changed, false);
  assert.deepEqual(out.edges, edges);
});

test('المراحل التانية بتحافظ على حد أدنى لقطة لكل صورة، ولما الوقت مايكفيش بنحذّر', () => {
  const fn = shareApi();
  const total = 12;
  const edges = [0, 2, 4, 6, 8, 12];
  /* ١٠ صور في المشكلة + ٨ في الاستخدام = ١٨ لقطة × ١ ث > ٤٠٪ من ١٢ ث */
  const stages = [new Array(10).fill(0), [1], new Array(8).fill(2), [3], [4]];
  const out = fn(edges, stages, total);
  assert.equal(out.ok, false, 'مستحيل ياخد ٦٠٪ والمراحل التانية محتاجة وقت');
  assert.ok(out.share < .60);
  assert.ok(out.share > 0, 'وبرضه المنتج ليه نصيب مش صفر');
  assert.ok(Math.abs(out.edges[5] - total) < 1e-6);
});

test('planShots بينادي ensureProductShare بعد توزيع الحدود', () => {
  const body = grab('planShots');
  assert.match(body, /var share=ensureProductShare\(edges,stages,total\);/);
  assert.match(body, /edges=share\.edges;/);
  assert.match(html, /var PRODUCT_SHARE_MIN=\.60;/);
});

/* ---------- الكولاج ---------- */

test('الكولاج ما بيضمش صور ليها مرحلة صريحة (فما بتضيعش مرحلتها)', () => {
  const items = [
    { id: 'a', c: { width: 800 }, stage: 0 },
    { id: 'b', c: { width: 800 } },
    { id: 'c', c: { width: 800 } },
    { id: 'd', c: { width: 800 } }
  ];
  const api = new Function('COLLAGE_MANY', 'COLLAGE_SMALL', 'collageAllowed', 'collageCanvas', 'itemStageOf',
    grab('collageItems') + '\nreturn collageItems;')(8, 1000, () => true, (grp) => ({ width: 100 }), (it) => (it.stage == null || it.stage === '' ? null : Number(it.stage)));
  const out = api(items, 'card');
  assert.equal(out.length, items.length + 1, 'الأربعة زي ما هما + كولاج واحد');
  const collage = out[out.length - 1];
  assert.deepEqual(collage.src, ['b', 'c', 'd'].slice(0, 4).filter(Boolean).slice(0, collage.src.length));
  assert.equal(collage.src.includes('a'), false, 'صورة المشكلة ما دخلتش الكولاج');
});
