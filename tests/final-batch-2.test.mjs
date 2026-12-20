import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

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

/* ---------- 1) وصف المنتج من الصورة المرفوعة ---------- */
test('1: الـbuyer بياخد أول صورة مرفوعة مصغّرة 512px JPEG 0.7', () => {
  const fn = grab('visionImage');
  assert.match(fn, /if\(!it\|\|it\.gen\|\|!it\.c\|\|!it\.c\.width\|\|!it\.c\.height\)continue;/);
  assert.match(fn, /var src=it\.c,k=Math\.min\(1,512\/Math\.max\(1,src\.width\)\)/);
  assert.match(fn, /c\.toDataURL\('image\/jpeg',0\.7\)/);
  assert.match(fn, /return \{mime:'image\/jpeg',data:url\.slice\(comma\+1\)\}/);
});

test('1: الطلب بيتبعت بـinlineData والـschema فيه الحقل', () => {
  assert.match(html, /gem\(s,buyerPrompt\(product,offers,pickedOffer\),BUYER_SCHEMA,\{image:visionImage\(\)\}\)/);
  assert.match(html, /parts:imgPart\?\[\{text:prompt\},\{inlineData:\{mimeType:String\(imgPart\.mime\|\|'image\/jpeg'\),data:String\(imgPart\.data\|\|''\)\}\}\]/);
  assert.match(html, /visual_product_desc:str\(\)/);
  assert.match(html, /'claim_guardrails','visual_product_desc'\]/);
});

test('1: وصف الـbuyer بيتنقل للتحليل لو المحتوى ما كتبهوش', () => {
  assert.match(html, /if\(r&&buyer&&buyer\.visual_product_desc&&!String\(r\.visual_product_desc\|\|''\)\.trim\(\)\)r\.visual_product_desc=String\(buyer\.visual_product_desc\|\|''\)\.trim\(\);/);
});

/* ---------- 2) تغطية مرحلة الدعوة ---------- */
const STAGES = ['المشكلة', 'المنتج', 'الاستخدام', 'النتيجة', 'الدعوة'];
const assign = new Function('STAGES', 'normAr', 'kwScore',
  grab('itemStageOf') + '\nreturn ' + grab('assignStages'))(STAGES, t => String(t || '').toLowerCase(), () => 0);

test('2: مرحلة الدعوة بتاخد صورة النتيجة لو فاضية', () => {
  const st = assign([{ stage: 0 }, { stage: 1 }, { stage: 3 }], null, [], null);
  assert.deepEqual(st[3], [2]);
  assert.deepEqual(st[4], [2]);
});

test('2: لو مفيش نتيجة، بتاخد أول صورة منتج', () => {
  const st = assign([{ stage: 0 }, { stage: 1 }, { stage: 1 }], null, [], null);
  assert.deepEqual(st[1], [1, 2]);
  assert.deepEqual(st[4], [1]);
});

test('2: لو فيه صورة دعوة أصلاً ما بتتغيّرش', () => {
  const st = assign([{ stage: 3 }, { stage: 4 }], null, [], null);
  assert.deepEqual(st[4], [1]);
});

/* ---------- 3) قياس الوضوح والإضاءة للصور المولدة ---------- */
test('3: الصورة المولدة بتتقاس بنفس دالة الرفع قبل الحفظ', () => {
  const fn = grab('genRoleImage');
  const i = fn.indexOf('var gi=addCanvas(');
  const j = fn.indexOf('gi.hash=hh;');
  assert.ok(i > -1 && j > i, 'gi must be created before the hash is set');
  const between = fn.slice(i, j);
  assert.match(between, /setQuality\(gi,qualityOf\(c\)\)/);
});

/* ---------- 4) منع نفس الصورة في لقطتين متتاليتين ---------- */
test('4: فيه تمريرة بتمنع تكرار نفس الصورة في لقطتين ورا بعض', () => {
  const fn = grab('planShots');
  assert.match(fn, /if\(S>m&&seq\.length>1\)\{/);
  assert.match(fn, /if\(seq\[k\]!==seq\[k-1\]\)continue;/);
  assert.match(fn, /if\(pool\[pi\]\.ix!==seq\[k-1\]&&pool\[pi\]\.ix!==nextImg\)\{alt=pool\[pi\];break\}/);
  assert.match(fn, /seq\[k\]=alt\.ix;/);
});

/* ---------- 5) نطق الأسماء الإنجليزية ---------- */
test('5: تعليمة منع الحروف الإنجليزية في حقول الصوت', () => {
  assert.match(html, /ممنوع كتابة أي حروف إنجليزية داخل حقول tts1 إلى tts5/);
  assert.match(html, /CELEN تُكتب سِيلِين/);
});

test('5: قاموس الكلمات الشائعة مطبّق على مساري التوليد', () => {
  const dict = new Function('var BUILTIN_PRON=' + html.match(/var BUILTIN_PRON=(\[[^\]]*\]);/)[1] + ';return BUILTIN_PRON;')();
  const want = { ultra: 'ألترا', pro: 'برو', smart: 'سمارت', max: 'ماكس', plus: 'بلس', led: 'ليد', usb: 'يو إس بي' };
  for (const [w, p] of Object.entries(want)) {
    const hit = dict.find(x => x.w === w);
    assert.ok(hit, 'missing ' + w);
    assert.equal(hit.p, p);
  }
  assert.equal((html.match(/\{dict:getDict\(\)\.concat\(BUILTIN_PRON\)\}/g) || []).length, 2);
  assert.doesNotMatch(html, /\{dict:getDict\(\)\}/);
});
