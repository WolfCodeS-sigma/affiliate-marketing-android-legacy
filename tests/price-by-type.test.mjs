import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor, html } from './prompt-harness.mjs';

/* الشرط الحقيقي من analyze: بيقرا effPtype(mode) بس */
const cond = /var pcfg=\{noPrice:([^}]*)\};/.exec(html)[1];
function noPriceFor(ptp) {
  /* mode='single' هو الوضع اللي كان فيه الخلل؛ effPtype في التطبيق بيرجع النوع المختار */
  return new Function('effPtype', 'mode', 'return ' + cond + ';')(() => ptp, 'single');
}

test('منع السعر بيعتمد على نوع المنتج مش على وضع العرض', () => {
  assert.equal(noPriceFor('furniture'), true, 'مفروشات: ممنوع');
  for (const ptp of ['affiliate', 'general', 'service']) {
    assert.equal(noPriceFor(ptp), false, ptp + ': السعر بيظهر');
  }
});

test('الشرط مبقاش فيه أي ذكر للمتجر ولا لمقارنة الوضع', () => {
  assert.equal(/amazon|noon|pickedOffer|store/.test(cond), false);
  assert.equal(/'single'|'compare'/.test(cond), false);
  assert.match(cond, /effPtype\(mode\)==='furniture'/);
});

test('برومبت الأفلييت على أمازون/نون: الكابشن بلا رقم سعر، ومفيش وعد بظهور السعر في الكابشن', () => {
  for (const dp of ['amazon', 'noon']) {
    const p = buildPromptFor('affiliate', { dp, aff: 'https://www.amazon.eg/dp/B0TEST' });
    assert.equal(/سعر المنتج اللي المستخدم كتبه بيظهر زي ما هو/.test(p), false, dp + ': السطر المتعارض اتشال');
    assert.match(p, /قاعدة السعر: ممنوع رقم سعر جامد جوه الكابشن/, dp);
    assert.match(p, /ممنوع تخترع سعر/, dp);
  }
  /* العام لسه بيعرض السعر اللي المستخدم كتبه (منع السعر للمفروشات بس) */
  const g = buildPromptFor('general', { dp: 'amazon' });
  assert.match(g, /قاعدة السعر: السعر اللي المستخدم كتبه بيظهر زي ما هو/);
});

test('برومبت المفروشات لسه بيمنع السعر نهائياً', () => {
  const f = buildPromptFor('furniture');
  assert.match(f, /ممنوع كتابة أي سعر في الكابشن أو الفيديو أو التعليق المثبت نهائياً/);
});

test('فلتر السعر بيشيل السعر في المفروشات ويسيبه في الأفلييت/العام', () => {
  const polish = /function polishText\(t,o\)\{[\s\S]*?\n\}/.exec(html)[0];
  const pre = /var PRICE_RE=[^\n]*\n/.exec(html)[0];
  const drop = /function dropSentences\(t,re\)\{[\s\S]*?\n\}/.exec(html)[0];
  const noT = /var NO_TAMM_RE=[^\n]*\n/.exec(html)[0];
  const hard = /var HARD_PROMISE_RE=[^\n]*\n/.exec(html)[0];
  const api = new Function(pre + noT + hard + drop + polish + '\nreturn polishText;')();
  const cap = 'البطانية قطن ١٠٠%، سعرها 1,750 جنيه، والتوصيل لكل المحافظات.';
  assert.equal(/1,750|جنيه/.test(api(cap, { noPrice: true })), false, 'مفروشات: السعر بيتشال');
  assert.match(api(cap, { noPrice: false }), /1,750 جنيه/, 'أفلييت/عام: السعر بيفضل');
});
