import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

const SRC = [
  html.match(/var SHOT_WORD_BLOCK=[^\n]*\n/)[0],
  html.match(/function shotWordNorm\([^\n]*\n/)[0],
  html.match(/var SHOT_WORD_BLOCK_KEYS=[^\n]*\n/)[0],
  /function shotWordAllowed\(w\)\{[\s\S]*?\n\}/.exec(html)[0],
].join('\n');
const api = new Function(SRC + '\nreturn {shotWordAllowed:shotWordAllowed,shotWordNorm:shotWordNorm};')();

const BLOCKED = ['هوك', 'هوك فيروسي', 'نتيجة', 'النتيجة', 'مشهد', 'CTA', 'cta', 'الخاتمة', 'الحل', 'المشكلة'];

test('كلمات النظام الداخلية مرفوضة ككلمة كبيرة', () => {
  for (const w of BLOCKED) assert.equal(api.shotWordAllowed(w), false, w);
});

test('كلمات المنتج العادية مسموحة', () => {
  for (const w of ['بطانية', 'قطن ٤ قطع', 'غسيل', 'الحلوى', 'منشف', 'طقم سرير', 'مفروشات']) {
    assert.equal(api.shotWordAllowed(w), true, w);
  }
});

test('التشكيل والتطويل وتوحيد الهمزات ما بيهربوش من الحظر', () => {
  assert.equal(api.shotWordAllowed('هُوك'), false);
  assert.equal(api.shotWordAllowed('المشكِلَة'), false);
  assert.equal(api.shotWordAllowed('مشـهد'), false);
  assert.equal(api.shotWordAllowed('نَتيجة'), false);
});

test('كلمة فاضية مرفوضة (مفيش كلمة كبيرة)', () => {
  assert.equal(api.shotWordAllowed(''), false);
  assert.equal(api.shotWordAllowed('   '), false);
  assert.equal(api.shotWordAllowed(null), false);
});

test('البرومبت بيمنع الكلمات دي صريح في shot_words', () => {
  assert.match(html, /ممنوع تكون من كلمات النظام الداخلية دي: هوك، هوك فيروسي، نتيجة، النتيجة، مشهد، CTA، الخاتمة، الحل، المشكلة/);
});

test('الرسم والقياس بيرفضوا الكلمة المحظورة قبل ما يترسموا', () => {
  assert.match(html, /if\(bigWord&&!shotWordAllowed\(bigWord\)\)bigWord='';/);
  assert.match(html, /if\(w&&!shotWordAllowed\(w\)\)w='';/);
});

test('الكلمة المحظورة ما بتتخزنش في الحملة أصلاً', () => {
  assert.match(html, /shotWords:arrN\(r\.shot_words,5\)\.map\(function\(x\)\{var w=String\(x==null\?'':x\)\.trim\(\);return shotWordAllowed\(w\)\?w:''\}\)/);
});
