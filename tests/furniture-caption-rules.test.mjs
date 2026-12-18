import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor, api, html } from './prompt-harness.mjs';

const FURN = buildPromptFor('furniture');
const AFF = buildPromptFor('affiliate', { aff: 'https://www.amazon.eg/dp/B0TEST' });

test('المفروشات: 3 هاشتاجات بس — في القواعد الصارمة وفي نص الكابشن وفي وصف يوتيوب', () => {
  assert.match(FURN, /2\. ثلاثة هاشتاجات بالظبط في كابشن المفروشات/);
  assert.match(FURN, /اختر 3 هاشتاجات فقط مرة واحدة/);
  assert.match(FURN, /لا أكثر ولا أقل من 3/);
  assert.match(FURN, /ثم نفس الـ3 هاشتاجات الثابتة بالضبط/);
  assert.match(FURN, /3 هاشتاجات بالظبط في الآخر/);
});

test('الأفلييت بقى 7 هاشتاجات (5 أساسية + 2 للمنتج) والمفروشات 3 زي ما هي', () => {
  assert.match(AFF, /2\. سبعة هاشتاجات بالظبط/);
  assert.match(AFF, /اختر 7 هاشتاجات فقط مرة واحدة/);
  assert.match(AFF, /7 هاشتاجات بالظبط في الآخر/);
  assert.match(FURN, /2\. ثلاثة هاشتاجات بالظبط في كابشن المفروشات/);
});

test('hardRules(7) هو HARD_RULES نفسه بالحرف', () => {
  assert.equal(api.hardRules(7), api.HARD_RULES);
  assert.notEqual(api.hardRules(3), api.HARD_RULES);
});

test('فقرة تجار الجملة قبل الختام موجودة في برومبت المفروشات بس', () => {
  assert.match(FURN, /أضف فقرة واضحة قبل جملة الختام موجهة لتجار الجملة والبياعين/);
  assert.match(FURN, /أسعار الجملة والكتالوج الكامل متاحين عبر الرسائل الخاصة/);
  assert.equal(/لتجار الجملة والبياعين/.test(AFF), false);
});

test('بند السيو مبقاش فيه إشارة للبحث على الإنترنت', () => {
  for (const p of [FURN, AFF]) {
    assert.equal(/لا تدّعِ أنك بحثت على الإنترنت/.test(p), false);
    assert.equal(/بحثت على الإنترنت/.test(p), false);
  }
  assert.match(AFF, /الكلمات المفتاحية حسب نية الباحث/);
});

test('حد الهاشتاجات في التلميع بيتبع المسار (3 مفروشات / 7 أفلييت / 5 عام وخدمة)', () => {
  /* كل مكان بيحسب العدد بيمر على hashTagCount(ptp) — مفيش مكان بيقرا رقم واحد ثابت */
  assert.match(html, /var tagCap=hashTagCount\(effPtype\(mode\)\);/);
  assert.match(html, /var tagCap=hashTagCount\(r\.ptp\);/);
  assert.match(html, /function hashTagCount\(ptp\)\{return ptp==='furniture'\?HASH_TAGS_FURN:\(ptp==='affiliate'\?HASH_TAGS_AFF:HASH_TAGS_GENERAL\)\}/);
  assert.match(html, /var HASH_TAGS_AFF=7,HASH_TAGS_GENERAL=5,HASH_TAGS_FURN=3;/);
  /* المنتج العام والخدمة رجعوا ٥ زي ما كانوا (قرار المستخدم ١٨ ديسمبر ٢٠٢٦) */
  assert.match(buildPromptFor('general', {}), /2\. خمسة هاشتاجات بالظبط/);
  assert.match(buildPromptFor('service', {}), /2\. خمسة هاشتاجات بالظبط/);
});
