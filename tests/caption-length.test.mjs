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

const consts = html.match(/var CAP_MIN=350,CAP_MAX=400,CAP_RETRIES=\d+;/);
assert.ok(consts, 'missing caption length constants');

function harness(gemImpl) {
  const src = [
    consts[0],
    html.match(/var EMO_RE;[^\n]*\n/)[0],
    grab('countEmoji'), grab('capEmoji'), grab('stripEmoji'), grab('wordCount'),
    html.match(/var PRICE_RE=[^\n]*\n/)[0],
    html.match(/var NO_TAMM_RE=[^\n]*\n/)[0],
    html.match(/var HARD_PROMISE_RE=[^\n]*\n/)[0],
    grab('dropSentences'), grab('capTags'), grab('polishText'), grab('fixCapLength'),
  ].join('\n');
  const factory = new Function('gem', src + '\nreturn {fixCapLength:fixCapLength,wordCount:wordCount,polishText:polishText,capEmoji:capEmoji,countEmoji:countEmoji,CAP_RETRIES:CAP_RETRIES};');
  const calls = [];
  const api = factory((s, prompt) => {
    calls.push(prompt);
    try { return Promise.resolve(gemImpl(calls.length)); }
    catch (e) { return Promise.reject(e); }
  });
  api.calls = calls;
  return api;
}

/* نص عربي بعدد كلمات معيّن بالظبط */
function words(n, tag) {
  const out = [];
  for (let i = 0; i < n; i++) out.push('كلمة' + i + (tag || ''));
  return out.join(' ');
}

test('كابشن داخل 350–400 كلمة بيتقبل من غير أي إعادة صياغة', async () => {
  const api = harness(() => { throw new Error('should not retry'); });
  const notes = [];
  const text = words(372);
  const out = await api.fixCapLength({}, text, 'عرض', notes, 'كابشن فيسبوك', { pad: 0 });
  assert.equal(out, text);
  assert.equal(api.calls.length, 0);
  assert.deepEqual(notes, []);
});

test('الرقم اللي بيتحاسب عليه هو الرقم بعد سطور التنبيه (pad)', async () => {
  const api = harness(() => { throw new Error('should not retry'); });
  const notes = [];
  const body = words(340);
  /* 340 + 40 = 380 داخل النطاق، فمفيش إعادة صياغة */
  const out = await api.fixCapLength({}, body, '', notes, 'كابشن فيسبوك', { pad: 40 });
  assert.equal(out, body);
  assert.equal(api.calls.length, 0);
  assert.deepEqual(notes, []);
});

test('جسم 370 + تنبيه 50 = 420 برّه النطاق، فبيتعمل إعادة صياغة', async () => {
  const api = harness(() => words(330));
  const notes = [];
  const out = await api.fixCapLength({}, words(370), '', notes, 'كابشن فيسبوك', { pad: 50 });
  assert.equal(api.wordCount(out), 330);
  assert.equal(api.calls.length, 1);
  assert.match(api.calls[0], /الطول الحالي 420 كلمة/);
  assert.match(api.calls[0], /زيادة 20 كلمة/);
  assert.match(api.calls[0], /بين 300 و350 كلمة/);
  assert.deepEqual(notes, []);
});

test('ناقص: البرومبت بيقول كام كلمة ناقصة', async () => {
  const api = harness(() => words(360));
  const notes = [];
  await api.fixCapLength({}, words(300), '', notes, 'كابشن تيك توك', { pad: 10 });
  assert.equal(api.calls.length, 1);
  assert.match(api.calls[0], /الطول الحالي 310 كلمة/);
  assert.match(api.calls[0], /ناقص 40 كلمة/);
});

test('القبول للنطاق بالظبط مش للأقرب: نتيجة أقرب بس برّه النطاق مش بتتقبل', async () => {
  const api = harness((n) => (n === 1 ? words(345) : words(372)));
  const notes = [];
  const out = await api.fixCapLength({}, words(300), '', notes, 'كابشن فيسبوك', { pad: 0 });
  /* 345 قريبة من 350 لكن مش داخلة، فلازم محاولة تانية */
  assert.equal(api.calls.length, 2);
  assert.equal(api.wordCount(out), 372);
  assert.deepEqual(notes, []);
});

test('عدد المحاولات محدود، والفشل بيتكتب بالرقم النهائي اللي بيتعرض', async () => {
  const api = harness(() => words(200));
  const notes = [];
  const out = await api.fixCapLength({}, words(300), '', notes, 'وصف يوتيوب', { pad: 0 });
  assert.equal(api.calls.length, api.CAP_RETRIES);
  assert.equal(api.wordCount(out), 200);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /عدد الكلمات 200/);
});

test('فلتر polish بيتشغّل تاني على نتيجة الإعادة: سعر وهاشتاجات زيادة بيتشالوا', async () => {
  const api = harness(() => words(360) + ' السعر 250 جنيه.' + ' #a #b #c #d #e #f #g');
  const notes = [];
  const pol = (t) => api.polishText(t, { noPrice: true, tags: 5, emoji: 5 });
  const out = await api.fixCapLength({}, words(300), '', notes, 'كابشن فيسبوك', { pad: 0, polish: pol });
  assert.ok(!/جنيه/.test(out), 'السعر لازم يتشال من نتيجة الإعادة');
  assert.equal((out.match(/#/g) || []).length, 5);
});

test('فشل الإعادة بيسيب النص الأصلي وبيكتب ملاحظة', async () => {
  const api = harness(() => { throw new Error('boom'); });
  const notes = [];
  const text = words(300);
  const out = await api.fixCapLength({}, text, '', notes, 'كابشن إنستغرام', { pad: 0 });
  assert.equal(out, text);
  /* محاولة واحدة فاشلة بتوقف السلسلة، مش بتلف على الموديل مرتين */
  assert.equal(api.calls.length, 1);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /عدد الكلمات 300/);
});
