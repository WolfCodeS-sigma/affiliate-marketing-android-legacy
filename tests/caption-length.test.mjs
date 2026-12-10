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

const consts = html.match(/var CAP_MIN=(\d+),CAP_MAX=(\d+),CAP_RETRIES=(\d+);/);
assert.ok(consts, 'missing caption length constants');
const CAP_MIN = Number(consts[1]), CAP_MAX = Number(consts[2]), CAP_RETRIES = Number(consts[3]);
const CONSTS = consts[0];

function harness(gemImpl, retries) {
  const src = [
    CONSTS.replace(/CAP_RETRIES=\d+/, 'CAP_RETRIES=' + (retries == null ? CAP_RETRIES : retries)),
    html.match(/var EMO_RE;[^\n]*\n/)[0],
    grab('countEmoji'), grab('capEmoji'), grab('stripEmoji'), grab('wordCount'),
    html.match(/var PRICE_RE=[^\n]*\n/)[0],
    html.match(/var NO_TAMM_RE=[^\n]*\n/)[0],
    html.match(/var HARD_PROMISE_RE=[^\n]*\n/)[0],
    grab('dropSentences'), grab('capTags'), grab('polishText'), grab('fixCapLength'),
  ].join('\n');
  const factory = new Function('gem', src + '\nreturn {fixCapLength:fixCapLength,wordCount:wordCount,polishText:polishText,capEmoji:capEmoji,countEmoji:countEmoji,CAP_MIN:CAP_MIN,CAP_MAX:CAP_MAX,CAP_RETRIES:CAP_RETRIES};');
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

test('الثوابت المنشورة: 280–430 كلمة وصفر إعادات', () => {
  assert.equal(CAP_MIN, 280);
  assert.equal(CAP_MAX, 430);
  assert.equal(CAP_RETRIES, 0);
});

test('بالقيمة المنشورة CAP_RETRIES=0 مفيش أي نداء إصلاح، وملاحظة بالرقم', async () => {
  const api = harness(() => { throw new Error('should not call'); });
  const notes = [];
  const text = words(CAP_MIN - 60);
  const out = await api.fixCapLength({}, text, '', notes, 'كابشن فيسبوك', { pad: 0 });
  assert.equal(out, text);
  assert.equal(api.calls.length, 0);
  assert.equal(notes.length, 1);
  assert.match(notes[0], new RegExp('المطلوب ' + CAP_MIN + ' إلى ' + CAP_MAX));
});

test('كابشن داخل النطاق بيتقبل من غير أي إعادة صياغة', async () => {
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

test('جسم + تنبيه فوق النطاق: البرومبت بيقول الزيادة ونطاق الجسم', async () => {
  const api = harness(() => words(CAP_MIN), 2);
  const notes = [];
  const out = await api.fixCapLength({}, words(CAP_MAX), '', notes, 'كابشن فيسبوك', { pad: 50 });
  assert.equal(api.wordCount(out), CAP_MIN);
  assert.equal(api.calls.length, 1);
  assert.match(api.calls[0], new RegExp('الطول الحالي ' + (CAP_MAX + 50) + ' كلمة'));
  assert.match(api.calls[0], /زيادة 50 كلمة/);
  assert.match(api.calls[0], new RegExp('بين ' + (CAP_MIN - 50) + ' و' + (CAP_MAX - 50) + ' كلمة'));
  assert.deepEqual(notes, []);
});

test('ناقص: البرومبت بيقول كام كلمة ناقصة', async () => {
  const api = harness(() => words(CAP_MIN), 2);
  const notes = [];
  await api.fixCapLength({}, words(CAP_MIN - 50), '', notes, 'كابشن تيك توك', { pad: 10 });
  assert.equal(api.calls.length, 1);
  assert.match(api.calls[0], new RegExp('الطول الحالي ' + (CAP_MIN - 40) + ' كلمة'));
  assert.match(api.calls[0], /ناقص 40 كلمة/);
});

test('القبول للنطاق بالظبط مش للأقرب: نتيجة أقرب بس برّه النطاق مش بتتقبل', async () => {
  const api = harness((n) => (n === 1 ? words(CAP_MIN - 5) : words(372)), 2);
  const notes = [];
  const out = await api.fixCapLength({}, words(CAP_MIN - 60), '', notes, 'كابشن فيسبوك', { pad: 0 });
  /* أقرب بـ5 كلمات بس برّه النطاق، فلازم محاولة تانية */
  assert.equal(api.calls.length, 2);
  assert.equal(api.wordCount(out), 372);
  assert.deepEqual(notes, []);
});

test('عدد المحاولات محدود، والفشل بيتكتب بالرقم النهائي اللي بيتعرض', async () => {
  const api = harness(() => words(200), 2);
  const notes = [];
  const out = await api.fixCapLength({}, words(CAP_MIN - 60), '', notes, 'وصف يوتيوب', { pad: 0 });
  assert.equal(api.calls.length, 2);
  assert.equal(api.wordCount(out), 200);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /عدد الكلمات 200/);
});

test('فلتر polish بيتشغّل تاني على نتيجة الإعادة: سعر وهاشتاجات زيادة بيتشالوا', async () => {
  const api = harness(() => words(360) + ' السعر 250 جنيه.' + ' #a #b #c #d #e #f #g', 2);
  const notes = [];
  const pol = (t) => api.polishText(t, { noPrice: true, tags: 5, emoji: 5 });
  const out = await api.fixCapLength({}, words(CAP_MIN - 60), '', notes, 'كابشن فيسبوك', { pad: 0, polish: pol });
  assert.ok(!/جنيه/.test(out), 'السعر لازم يتشال من نتيجة الإعادة');
  assert.equal((out.match(/#/g) || []).length, 5);
});

test('فشل الإعادة بيسيب النص الأصلي وبيكتب ملاحظة', async () => {
  const api = harness(() => { throw new Error('boom'); }, 2);
  const notes = [];
  const text = words(CAP_MIN - 60);
  const out = await api.fixCapLength({}, text, '', notes, 'كابشن إنستغرام', { pad: 0 });
  assert.equal(out, text);
  /* محاولة واحدة فاشلة بتوقف السلسلة، مش بتلف على الموديل مرتين */
  assert.equal(api.calls.length, 1);
  assert.equal(notes.length, 1);
  assert.match(notes[0], new RegExp('عدد الكلمات ' + (CAP_MIN - 60)));
});
