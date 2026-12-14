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

test('لكل مشهد خانتين في الاستوديو: النص على الشاشة والنص المُشكَّل للصوت', () => {
  for (let i = 1; i <= 5; i++) {
    assert.match(html, new RegExp('<textarea class="input" id="o-ov' + i + '" rows="2"></textarea>'));
    assert.match(html, new RegExp('<textarea class="input tts-box" id="o-tts' + i + '" rows="2"></textarea>'));
  }
  assert.match(html, /for="o-ov1">المشهد 1 · النص على الشاشة/);
  assert.match(html, /for="o-tts1">المشهد 1 · النص المُشكَّل للصوت/);
});

test('prefillStudio بيملأ خانة الصوت من الحملة', () => {
  const els = {};
  const $ = (id) => (els[id] || (els[id] = { value: '' }));
  const api = new Function('$', 'vEst', grab('prefillStudio') + '\nreturn prefillStudio;')($, () => {});
  api({ hooks: [], hook: 0, scenes: ['s1', 's2', 's3', 's4', 's5'], tts: ['t1', 't2', 't3', 't4', 't5'], priceShort: '' });
  assert.equal(els['#o-tts1'].value, 't1');
  assert.equal(els['#o-tts5'].value, 't5');
  assert.equal(els['#o-ov1'].value, 's1');
});

test('prefillStudio بيتحمل حملة قديمة من غير tts', () => {
  const els = {};
  const $ = (id) => (els[id] || (els[id] = { value: '' }));
  const api = new Function('$', 'vEst', grab('prefillStudio') + '\nreturn prefillStudio;')($, () => {});
  api({ hooks: [], hook: 0, scenes: ['s1'], ov: ['o1'] });
  assert.equal(els['#o-tts1'].value, '');
  assert.equal(els['#o-ov1'].value, 's1');
});

test('تعديل الخانتين بيتحفظ في الحملة الحالية وبينادي تجهيز الصوت', () => {
  const bind = grab('bindStudioScript');
  assert.match(bind, /r\.scenes=\[1,2,3,4,5\]\.map/);
  assert.match(bind, /r\.script=r\.scenes\.join\('\\n'\)/);
  assert.match(bind, /r\.tts=\[1,2,3,4,5\]\.map/);
  assert.match(bind, /store\.set\('aff_last',r\);syncHistory\(\);scheduleVoice\(1200\)/);
  assert.match(html, /bindStudioScript\(\);/);
});

test('الوظيفة مربوطة فعلاً على الخمس خانات', () => {
  const bind = grab('bindStudioScript');
  assert.match(bind, /var ov=\$\('#o-ov'\+n\);if\(ov\)ov\.addEventListener\('input',keepScenes\)/);
  assert.match(bind, /var tt=\$\('#o-tts'\+n\);if\(tt\)tt\.addEventListener\('input',keepTts\)/);
  assert.match(bind, /\[1,2,3,4,5\]\.forEach/);
});
