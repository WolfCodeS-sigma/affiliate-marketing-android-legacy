import test from 'node:test';
import assert from 'node:assert/strict';
import { api } from './prompt-harness.mjs';

const long = Array.from({ length: 90 }, (_, i) => 'كلمة' + i).join(' '); /* ~630 حرف */

test('السقف ٢٠٠ حرف على قيمة المواصفة الواحدة', () => {
  assert.equal(api.SPEC_VALUE_MAX, 200);
  const out = api.specValueClip(long);
  assert.ok(out.length <= 200, 'الطول ' + out.length);
  assert.ok(out.endsWith('…'), 'القص بعلامة واضحة');
});

test('القص عند نهاية كلمة نظيفة (مفيش كلمة مقطوعة)', () => {
  const out = api.specValueClip(long);
  const body = out.slice(0, -1);
  assert.ok(long.startsWith(body), 'الجزء المقصوص من أول النص بالحرف');
  assert.equal(body.endsWith(' '), false, 'مفيش مسافة في الآخر');
  /* آخر كلمة في الناتج كاملة زي ما هي في الأصل */
  const last = body.split(' ').pop();
  assert.ok(long.split(' ').includes(last), 'آخر كلمة كاملة: ' + last);
});

test('القيم القصيرة ما بتتغيرش بالحرف', () => {
  ['قطن 100%', '200×220 سم', 'أزرق', ''].forEach((v) => assert.equal(api.specValueClip(v), v));
  assert.equal(api.specValueClip(null), '');
  assert.equal(api.specValueClip(undefined), '');
});

test('سطر المواصفات في البرومبت بيستخدم القيمة المقصوصة والاسم زي ما هو', () => {
  const name = 'الخامة والتفاصيل الكاملة للمنتج';
  const p = api.buildPrompt('منتج', 'وصف', { key: 'k', noon: '', amz: '', jumia: '', noonTpl: '' }, '', { main_trigger: 'x' }, 'single', 'general', 1, 0,
    { offer: { specs: [{ name, value: long }] } }, 0, 'auto');
  assert.ok(p.includes('- ' + name + ': '), 'الاسم كامل');
  const line = p.split('\n').find((l) => l.startsWith('- ' + name + ': '));
  assert.ok(line.length <= name.length + 2 + 200 + 2, 'طول السطر ' + line.length);
  assert.ok(line.endsWith('…'));
});

test('مفيش سقف لطول الوصف الكلي ولا رجوع لقاعدة ٧ ديسمبر', () => {
  const p = api.buildPrompt('منتج', 'وصف طويل', { key: 'k', noon: '', amz: '', jumia: '', noonTpl: '' }, '', { main_trigger: 'x' }, 'single', 'general', 1, 0,
    { offer: { specs: [{ name: 'أ', value: long }, { name: 'ب', value: long }, { name: 'ج', value: long }] } }, 0, 'auto');
  /* ثلاث قيم طويلة بتدخل كلها (كل واحدة مقصوصة) — مفيش قص للنص الكلي */
  assert.equal((p.match(/…/g) || []).length >= 3, true);
  assert.doesNotMatch(p, /قاعدة الطول/);
});
