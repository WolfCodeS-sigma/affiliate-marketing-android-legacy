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

test('الأفلييت لسه 5 هاشتاجات زي ما هي', () => {
  assert.match(AFF, /2\. خمسة هاشتاجات بالظبط/);
  assert.match(AFF, /اختر 5 هاشتاجات فقط مرة واحدة/);
  assert.match(AFF, /5 هاشتاجات بالظبط في الآخر/);
});

test('hardRules(5) هو HARD_RULES نفسه بالحرف', () => {
  assert.equal(api.hardRules(5), api.HARD_RULES);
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

test('حد الهاشتاجات في التلميع بيتبع النوع (3 مفروشات / 5 غيرها)', () => {
  assert.match(html, /var tagCap=effPtype\(mode\)==='furniture'\?HASH_TAGS_FURN:HASH_TAGS_AFF;/);
  assert.match(html, /var tagCap=r\.ptp==='furniture'\?HASH_TAGS_FURN:HASH_TAGS_AFF;/);
  assert.match(html, /var HASH_TAGS_AFF=5,HASH_TAGS_FURN=3;/);
});
