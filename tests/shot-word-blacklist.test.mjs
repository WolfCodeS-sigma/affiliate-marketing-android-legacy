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

/* الفلترة بقت في bigWordList (خطة كلمات المشهد): الأساسية والبدائل كلهم بيمروا على shotWordAllowed،
   والكلمة المذكورة حرفياً في جملة المشهد بتتشال. */
const planApi = new Function([
  html.match(/var SHOT_WORD_BLOCK=[^\n]*\n/)[0],
  html.match(/function shotWordNorm\([^\n]*\n/)[0],
  html.match(/var SHOT_WORD_BLOCK_KEYS=[^\n]*\n/)[0],
  /function shotWordAllowed\(w\)\{[\s\S]*?\n\}/.exec(html)[0],
  html.match(/var ROLE_WORDS=\{[\s\S]*?\n\};\n/)[0],
  grab('bigWordList'), grab('bigWordPlan'), grab('bigWordAt'),
  'function sceneRoleOf(){return "features"}',
].join('\n') + '\nreturn {bigWordList:bigWordList,bigWordPlan:bigWordPlan,bigWordAt:bigWordAt};')();

test('الرسم والقياس بيرفضوا الكلمة المحظورة قبل ما تترسموا', () => {
  assert.equal(planApi.bigWordList(['هوك', 'المشكلة', 'قطن'], ['', '', '', '', '', '', '', '', '', ''], ['', '', '', '', ''], 0).includes('هوك'), false);
  assert.equal(planApi.bigWordList(['هوك', 'المشكلة', 'قطن'], ['', '', '', '', '', '', '', '', '', ''], ['', '', '', '', ''], 0).includes('المشكلة'), false);
  const list = planApi.bigWordList(['قطن'], ['متانة', 'هوك', '', '', '', '', '', '', '', ''], ['', '', '', '', ''], 0);
  assert.deepEqual(list, ['قطن', 'متانة']);
  /* الكلمة المذكورة حرفياً في جملة المشهد ما بتترسمش كبيرة */
  const inScene = planApi.bigWordList(['قطن'], ['', '', '', '', '', '', '', '', '', ''], ['ده قطن أصلي', '', '', '', ''], 0);
  assert.equal(inScene.includes('قطن'), false);
  assert.ok(inScene.length > 0, 'الاحتياطي بيكمّل من كلمات دور المشهد');
});

test('الكلمة المحظورة ما بتتخزنش في الحملة أصلاً', () => {
  assert.match(html, /shotWords:arrN\(r\.shot_words,5\)\.map\(function\(x\)\{var w=String\(x==null\?'':x\)\.trim\(\);return shotWordAllowed\(w\)\?w:''\}\)/);
});
