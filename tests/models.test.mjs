import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

function grab(name) {
  const i = html.indexOf('function ' + name + '(');
  assert.ok(i > -1, 'missing function ' + name);
  let d = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}

const datalist = () => [...html.match(/<datalist id="models">([\s\S]*?)<\/datalist>/)[1].matchAll(/value="([^"]+)"/g)].map(m => m[1]);

test('the model list is the free-tier set, newest first, no duplicates', () => {
  const ids = datalist();
  assert.deepEqual(ids, ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
  assert.equal(new Set(ids).size, ids.length, 'duplicate model id in the list');
  for (const bad of ['gemini-4-carbon', 'gemini-4-neon', 'gemini-4-argon', 'gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash']) {
    assert.ok(!ids.includes(bad), bad + ' is paid-only or shut down and must not be offered');
  }
});

test('GEM_MODELS and the fallback models stay inside the list', () => {
  const arr = html.match(/var GEM_MODELS=\[([^\]]*)\]/)[1];
  const ids = [...arr.matchAll(/'([^']+)'/g)].map(m => m[1]);
  assert.deepEqual(ids, datalist(), 'GEM_MODELS must match the dropdown');
  const fb = html.match(/var GEM_FALLBACK_MODELS=\[([^\]]*)\]/)[1];
  for (const id of [...fb.matchAll(/'([^']+)'/g)].map(m => m[1])) assert.ok(ids.includes(id), 'fallback ' + id + ' is not in the list');
});

test('a saved model choice is never rewritten silently', () => {
  assert.ok(!/MODEL_OLD_DEFAULTS/.test(html), 'the old defaults migration rewrote user choices');
  const body = html.slice(html.indexOf('async function loadSettings('), html.indexOf('function readyHint('));
  assert.match(body, /var savedModel=String\(\(saved&&saved\.model\)\|\|''\)\.trim\(\)/);
  assert.match(body, /GEM_MODELS\.indexOf\(savedModel\)>=0/);
  assert.match(body, /if\(!savedModel\|\|\(!savedModelKnown&&saved\.modelChoiceExplicit!==true\)\)\{saved\.model=DEF\.model/);
});

test('the request leaves room for thinking and sets a level', () => {
  const line = html.match(/var gc=\{temperature[^\n]*/)[0];
  assert.match(line, /thinkingConfig:\{thinkingLevel:'LOW'\}/);
  assert.match(line, /maxOutputTokens:cap/);
  const onceBody = html.slice(html.indexOf('function gemOnce('), html.indexOf('function gemRetryable('));
  assert.match(onceBody, /var cap=Number\(budget\)>0\?Number\(budget\):\(schema\?16384:8192\)/);
  const body = html.slice(html.indexOf('function gemOnce('), html.indexOf('function gemRetryable('));
  assert.match(body, /body:JSON\.stringify\(\{contents:\[\{role:'user',parts:\[\{text:prompt\}\]\}\],generationConfig:gc\}\)/);
});

test('an empty 2xx answer names finishReason, candidate count and is retryable', () => {
  const once = html.slice(html.indexOf('function gemOnce('), html.indexOf('function gemRetryable('));
  assert.match(once, /finishReason: '\+fr\+'/);
  assert.match(once, /candidates: '\+nCand\+/);
  assert.match(once, /filter\(function\(p\)\{return p&&!p\.thought\}\)/, 'thinking parts must be dropped from the answer');
  assert.match(once, /er\.emptyResponse=true/);
  const retry = new Function(grab('gemRetryable') + '\nreturn gemRetryable;')();
  assert.equal(retry({ emptyResponse: true }), true, 'an empty answer must fall through to the other model');
  assert.equal(retry({ status: 400 }), false);
  assert.equal(retry({ status: 429 }), true);
  assert.equal(retry({ name: 'AbortError' }), true);
});

test('the log tips name the real cause', () => {
  const f = html.slice(html.indexOf('function friendly('), html.indexOf('function bump('));
  assert.ok(f.indexOf('/بطء في gemini/i') > -1 && f.indexOf('/بطء في gemini/i') < f.indexOf('/بطء|slow/i'), 'the Gemini wait tip must come before the slow-device tip');
  const friendly = new Function(grab('friendly') + '\nreturn friendly;')();
  assert.match(friendly('بطء في gemini: 45000ms (الحد 30000ms)'), /Gemini/);
  assert.match(friendly('بطء في images: 9000ms (الحد 8000ms)'), /الجهاز بطيء/);
  assert.match(friendly('رد فارغ من النموذج gemini-4-hydrogen (finishReason: MAX_TOKENS · candidates: 1)'), /سقف التوكنز/);
  assert.match(friendly('تعذر قراءة الصورة — IMG_0001.jpg: الملف تالف أو صيغته غير مدعومة'), /HEIC/);
  assert.match(friendly('شيء غريب تماماً'), /خطأ غير متوقع/);
});

test('HEIC is rejected up front and a failed read names the file', () => {
  const src = html.match(/var HEIC_RE=[^\n]*\nfunction isHeicFile\(f\)\{[^\n]*/)[0];
  const isHeicFile = new Function(src + '\nreturn isHeicFile;')();
  assert.equal(isHeicFile({ name: 'IMG_0001.HEIC', type: '' }), true);
  assert.equal(isHeicFile({ name: 'x.heif', type: 'image/heif' }), true);
  assert.equal(isHeicFile({ name: 'x.jpg', type: 'image/jpeg' }), false);
  assert.equal(isHeicFile({ name: 'noext', type: 'image/jpg' }), false);
  const add = grab('addFiles');
  assert.match(add, /var heic=all\.filter\(isHeicFile\)/);
  assert.match(add, /HEIC\/HEIF مش مدعومة/);
  assert.match(add, /ملف فاضي \(0 بايت\)/);
  assert.match(add, /decodeImageToCanvas\(f,\(f\.name\|\|'ملف'\)/);
  assert.match(add, /bad\.push\(/);
});

test('tapping the model field shows the whole list, and a stray tap does not lose the choice', () => {
  const at = html.indexOf("var mi=$('#s-model')");
  assert.ok(at > -1, 'the datalist focus helper is missing');
  const start = html.lastIndexOf('(function(){', at);
  const end = html.indexOf('})();', at) + 5;
  const src = html.slice(start, end);
  const make = () => {
    const h = {};
    return {
      value: 'gemini-4-hydrogen', placeholder: '', dataset: {},
      addEventListener(t, f) { (h[t] = h[t] || []).push(f); },
      fire(t) { (h[t] || []).forEach(f => f.call(this)); },
    };
  };
  const input = make();
  new Function('$', src)(() => input);
  input.fire('focus');
  assert.equal(input.value, '', 'an empty field makes the browser show every model');
  assert.equal(input.placeholder, 'gemini-4-hydrogen', 'the current model must stay visible while picking');
  input.fire('blur');
  assert.equal(input.value, 'gemini-4-hydrogen', 'a tap that picks nothing keeps the saved model');
  input.fire('focus');
  input.value = 'gemini-3.6-flash';
  input.fire('change');
  input.fire('blur');
  assert.equal(input.value, 'gemini-3.6-flash', 'a picked model survives the blur');
});
