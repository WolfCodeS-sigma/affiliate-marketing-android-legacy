import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor, html } from './prompt-harness.mjs';

const FURN = buildPromptFor('furniture', { dp: 'amazon', noon: 'NOON10', aff: '' });
const AFF = buildPromptFor('affiliate', { dp: 'amazon', noon: 'NOON10', aff: 'https://www.amazon.eg/dp/B0TEST' });

test('المفروشات: بند ٩ (كود الخصم) مش موجود', () => {
  assert.equal(/9\. كود الخصم/.test(FURN), false);
  assert.match(AFF, /9\. كود الخصم/);
});

test('المفروشات: جملة الإفصاح عن العمولة مش موجودة', () => {
  assert.equal(/لو في كشف \(إفصاح\) عن العمولة/.test(FURN), false);
  assert.match(AFF, /لو في كشف \(إفصاح\) عن العمولة/);
});

test('المفروشات: أكواد خصم نون مش بتتبعت، والأفلييت بتتبعت', () => {
  assert.equal(/أكواد خصم نون المتاحة/.test(FURN), false);
  assert.match(AFF, /أكواد خصم نون المتاحة: NOON10/);
});

test('المفروشات: قواعد منصة أمازون/نون مش بتتطبق', () => {
  assert.equal(/المنصة: أمازون/.test(FURN), false);
  assert.match(AFF, /المنصة: أمازون/);
});

test('المفروشات: التوجيه للتواصل عبر الرسائل/الواتساب بدل رابط الأفلييت وكود الخصم', () => {
  assert.match(FURN, /المفروشات بتتباع بالتواصل المباشر/);
  assert.match(FURN, /رسائل الصفحة أو الواتساب المربوط بالصفحة وطلب الكتالوج/);
  assert.equal(/المستخدم لديه رابط أفلييت جاهز/.test(FURN), false);
});

test('المفروشات: مفيش {{LINK}} في التوجيه ولا في أي مخرج مطلوب', () => {
  const linkGuidance = /المفروشات بتتباع بالتواصل المباشر[^']*/.exec(FURN)[0];
  assert.match(linkGuidance, /ممنوع \{\{LINK\}\}/);
});

test('الواجهة: خانة رابط الشراء/الأفلييت بتختفي مع المفروشات', () => {
  assert.match(html, /<div class="field" id="in-aff-field">/);
  assert.match(html, /var affField=\$\('#in-aff-field'\);if\(affField\)affField\.hidden=ptype==='furniture';/);
});

test('الأفلييت زي ما هو: الرابط والأكواد والإفصاح موجودين', () => {
  assert.match(AFF, /المستخدم لديه رابط أفلييت جاهز/);
  assert.match(AFF, /\{\{LINK\}\}/);
});
