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

const consts = html.match(/var CAP_EMOJI_MAX=10,PIN_EMOJI_MAX=3;/);
assert.ok(consts, 'missing emoji limits');

const src = [
  consts[0],
  html.match(/var EMO_RE;[^\n]*\n/)[0],
  grab('countEmoji'), grab('capEmoji'), grab('noticeSuffix'), grab('capEmojiBudget'),
].join('\n');
const api = new Function(src + '\nreturn {countEmoji:countEmoji,capEmoji:capEmoji,noticeSuffix:noticeSuffix,capEmojiBudget:capEmojiBudget,CAP_EMOJI_MAX:CAP_EMOJI_MAX,PIN_EMOJI_MAX:PIN_EMOJI_MAX};')();

test('الحد الأقصى 10 إيموجي في الكابشن و3 في التعليق', () => {
  assert.equal(api.CAP_EMOJI_MAX, 10);
  assert.equal(api.PIN_EMOJI_MAX, 3);
});

test('ميزانية الكابشن بتتخصم بإيموجي سطور التنبيه', () => {
  const lines = ['صوّر فتح الشحنة 🎥', 'افتح الكرتونة قدام الكاميرا 📦', 'احتفظ بالعلبة 🧺'];
  assert.equal(api.capEmojiBudget(lines), 7);
  assert.equal(api.capEmojiBudget([]), 10);
});

test('لو سطور التنبيه لوحدها وصلت الحد، ميزانية الكابشن بتبقى صفر مش سالب', () => {
  const lines = ['أ 🎥', 'ب 📦', 'ج 🧺', 'د ✨', 'هـ 🎉', 'و 🚀', 'ز 🎯', 'ح 💡', 'ط 🔥', 'ي ✅', 'ك 📱', 'ل 📹'];
  assert.equal(api.capEmojiBudget(lines), 0);
});

test('النص المنشور (كابشن + تنبيه) ما بيعديش 10 إيموجي', () => {
  const lines = ['صوّر فتح الشحنة 🎥', 'افتح الكرتونة قدام الكاميرا 📦'];
  const budget = api.capEmojiBudget(lines);
  const body = 'كلام الكابشن 😊 هنا ✨ وكمان 🔥 ونص تاني 💡 وسطر أخير 🚀 وأخيراً 🎯';
  const caption = api.capEmoji(body, budget);
  const published = caption + api.noticeSuffix(lines);
  assert.ok(api.countEmoji(published) <= 10, 'النص المنشور عدّى 10 إيموجي');
  assert.equal(api.countEmoji(published), 8);
});

test('شبكة الأمان بتقص النص المنشور لو زاد عن 10', () => {
  const long = '😊 ✨ 🔥 💡 🚀 🎯 🎉 ✅ 📦 🧺 🎥 📹 📱';
  assert.equal(api.countEmoji(api.capEmoji(long, 10)), 10);
});
