import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor, api as promptApi, html } from './prompt-harness.mjs';

/* قرار المستخدم ١٨ ديسمبر ٢٠٢٦ (بعد إصدار release-2026-12-18b): عدد الهاشتاجات بقى لكل مسار لوحده —
   الأفلييت ٧ (٥ أساسية + ٢ للمنتج)، والمنتج العام والخدمة ٥ زي ما كانوا، والمفروشات ٣. */

test('hashTagCount: تلاتة أرقام مختلفة لكل مسار', () => {
  const fn = new Function([
    html.match(/var HASH_TAGS_AFF=[^\n]*\n/)[0],
    /function hashTagCount\(ptp\)\{[^\n]*\n/.exec(html)[0],
    'return hashTagCount;'
  ].join('\n'))();
  assert.equal(fn('affiliate'), 7);
  assert.equal(fn('general'), 5);
  assert.equal(fn('service'), 5);
  assert.equal(fn('furniture'), 3);
  /* أي نوع مش معروف بيرجع لعدد العام (٥) مش للأفلييت */
  assert.equal(fn('nope'), 5);
  assert.match(html, /var HASH_TAGS_AFF=7,HASH_TAGS_GENERAL=5,HASH_TAGS_FURN=3;/);
});

test('البرومبت: الأفلييت ٧ بالظبط ومعه الخمسة الأساسية', () => {
  const p = buildPromptFor('affiliate', { mode: 'compare' });
  assert.match(p, /5 هاشتاجات أساسية ثابتة بنفس النص \(#حلول_ذكية #تنظيم_البيت #أدوات_عملية #تنظيم_المطبخ #أدوات_المطبخ\) \+ هاشتاجين خاصين بالمنتج = 7 بالظبط/);
  assert.match(p, /2\. سبعة هاشتاجات بالظبط/);
  assert.match(p, /اختر 7 هاشتاجات فقط مرة واحدة/);
  assert.match(p, /7 هاشتاجات بالظبط في الآخر/);
});

test('البرومبت: المنتج العام والخدمة ٥ بالظبط ومن غير الخمسة الأساسية', () => {
  for (const ptp of ['general', 'service']) {
    const p = buildPromptFor(ptp, {});
    assert.match(p, /2\. خمسة هاشتاجات بالظبط/, ptp);
    assert.match(p, /اختر 5 هاشتاجات فقط مرة واحدة/, ptp);
    assert.match(p, /5 هاشتاجات بالظبط في الآخر/, ptp);
    /* قائمة الوسوم الأساسية بتاعة صفحة «حلول ذكية» مالهاش لازمة برّه الأفلييت */
    assert.equal(/#حلول_ذكية #تنظيم_البيت/.test(p), false, ptp + ': مفيش وسوم أفلييت');
    assert.match(p, /5 هاشتاجات بالظبط في آخر سطر واحد \(منهم هاشتاجين خاصين بالمنتج\)/, ptp);
  }
});

test('البرومبت: المفروشات ٣ بالظبط زي ما هي', () => {
  const f = buildPromptFor('furniture', {});
  assert.match(f, /2\. ثلاثة هاشتاجات بالظبط في كابشن المفروشات/);
  assert.match(f, /3 هاشتاجات بالظبط في الآخر/);
  assert.equal(/7 هاشتاجات|5 هاشتاجات/.test(f), false, 'مفيش رقم تاني في برومبت المفروشات');
});

test('hardRules: نص البند ٢ بيتبع العدد اللي بيتحسب للمسار', () => {
  const api = promptApi;
  assert.match(api.hardRules(7), /2\. سبعة هاشتاجات بالظبط/);
  assert.match(api.hardRules(5), /2\. خمسة هاشتاجات بالظبط/);
  assert.match(api.hardRules(3), /2\. ثلاثة هاشتاجات بالظبط في كابشن المفروشات/);
  assert.equal(api.hardRules(7), api.HARD_RULES, 'الأفلييت هو النص الأصلي بالحرف');
});

test('حد الهاشتاجات في التلميع والضمان بيمر على hashTagCount في كل مكان', () => {
  assert.equal(/HASH_TAGS_FURN:HASH_TAGS_AFF/.test(html), false, 'مفيش مكان بيختار بين رقمين بس');
  assert.match(html, /var tagCap=hashTagCount\(effPtype\(mode\)\);/);
  assert.match(html, /var tagCap=hashTagCount\(r\.ptp\);/);
  assert.match(html, /var tagN=hashTagCount\(ptp\);/);
  assert.match(html, /var tagN=hashTagCount\(ptp\);/);
  /* ضمان الخمسة الأساسية مقصور على مسار الأفلييت */
  assert.match(html, /if\(isAffReply\)caps=caps\.map\(function\(c\)\{return ensureAffBaseTags\(c,tagCap,tagSeeds\)\}\);/);
});
