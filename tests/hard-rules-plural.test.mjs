import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const block = /var HARD_RULES=\[[\s\S]*?\]\.join\('\\n'\);/.exec(html);
assert.ok(block, 'HARD_RULES');

const rules = new Function(block[0] + '\nreturn HARD_RULES;')();

test('قاعدة صيغة الجمع موجودة في HARD_RULES', () => {
  assert.match(rules, /خاطب الجمهور بصيغة الجمع/);
  for (const w of ['عمركم حسيتوا', 'بنقدملكم', 'تقدروا', 'لحقوا']) assert.ok(rules.includes(w), w);
  assert.match(rules, /ممنوع خطاب المفرد للجمهور/);
});

test('القاعدة بتتطبق على كل المخرجات وفي الأفلييت والمفروشات', () => {
  /* «الردود» اتشالت من القاعدة بقرار المستخدم ١٥ ديسمبر (وجود الكلمة بيربك الموديل في المفروشات) */
  assert.match(rules, /كل المخرجات \(الكابشنات والمشاهد والتعليق المثبت\)/);
});

test('HARD_RULES بيدخل البرومبت في الوضعين', () => {
  /* البرومبت بينادي hardRules(tagN): نفس HARD_RULES للأفلييت، ونسخة بثلاثة هاشتاجات للمفروشات */
  assert.match(html, /\+hardRules\(tagN\)\+/);
  assert.match(html, /function insBlock\(ptp\)/);
  assert.match(html, /function hardRules\(tagN\)\{/);
});

test('البنود القديمة زي ما هي (مفيش بند اتشال)', () => {
  for (const r of ['1. طول كل كابشن', '2. سبعة هاشتاجات بالظبط', '3. ممنوع ذكر أي سعر في منتجات المفروشات', '4. ممنوع اختراع ضمان', '5. الدعوة في كل كابشن بصيغة «التفاصيل في التعليقات»', '6. ممنوع «اكتب تم»']) {
    assert.ok(rules.includes(r), r);
  }
});
