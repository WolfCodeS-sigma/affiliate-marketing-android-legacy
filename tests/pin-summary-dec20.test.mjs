/* تكميلي 20c (قرار المستخدم ٢٠ ديسمبر ٢٠٢٦): التعليق الأول في وضع المقارنة بيكتب ملخص المقارنة
   الفعلي في نقاط مرقمة (اسم كل عرض + حالة الاستخدام الأنسب له)، من غير روابط، ومختوم بدعوة
   لفتح الردود عشان الأسعار وروابط الشراء — بدل القالب العام المبهم. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { html, grab, buildPromptFor } from './prompt-harness.mjs';

const src = [
  html.match(/var PIN_BLURB_RE=[^\n]*\n/)[0],
  html.match(/var PIN_NUM_RE=[^\n]*\n/)[0],
  grab('dropSentences'),
  grab('cmpPinOffers'),
  grab('cmpPinSummary'),
].join('\n');
const api = new Function(src + '\nreturn {cmpPinSummary:cmpPinSummary,cmpPinOffers:cmpPinOffers};')();

const CTA = 'الأسعار وروابط الشراء في الردود تحت.';
const ROWS = [
  { offer: { title: 'فيلدا ٧٠٠', storeName: 'أمازون مصر' } },
  { offer: { title: 'الوطنية ٥٠٠', storeName: 'جوميا' } },
];
const BADGES = ['فيلدا — للمواصفات والمتانة', 'الوطنية — للسعر والسعة'];

/* ---------- البرومبت ---------- */

const CMP = buildPromptFor('affiliate', {
  mode: 'compare', dp: 'amazon', aff: 'https://www.amazon.eg/dp/B0TEST',
  profile: { key: 'compare_conditional', path: 'compare', reply: 'offers', guidance: [] },
});
const pinLine = /- fb_pinned: [^\n]*/.exec(CMP)[0];

test('وضع المقارنة: التعليق الأول مطلوب فيه نقاط مرقمة، سطر لكل عرض', () => {
  assert.match(pinLine, /نقاط مرقمة قصيرة/);
  assert.match(pinLine, /سطر واحد لكل عرض/);
  assert.match(pinLine, /اسم العرض زي ما هو مكتوب — حالة الاستخدام اللي يناسبه/);
  assert.match(pinLine, /عرضين = نقطتين/);
});

test('وضع المقارنة: القالب المبهم ممنوع صريح، ومفيش أي رابط', () => {
  assert.match(pinLine, /ممنوع القالب المبهم/);
  assert.match(pinLine, /ملخص المقارنة متاح هنا/);
  assert.match(pinLine, /ممنوع رابط/);
  assert.doesNotMatch(pinLine, /https?:/);
});

test('وضع المقارنة: التعليق الأول مختوم بدعوة لفتح الردود للأسعار وروابط الشراء', () => {
  assert.match(pinLine, /فتح الردود بالأسفل/);
  assert.match(pinLine, /الأسعار وروابط الشراء/);
});

test('مفيش رابط: مفيش دعوة لفتح الردود أصلاً (عشان ما نوعدش بحاجة مش موجودة)', () => {
  const noLink = buildPromptFor('affiliate', {
    mode: 'compare', dp: 'amazon',
    profile: { key: 'compare_conditional', path: 'compare', reply: 'offers', guidance: [] },
  });
  const line = /- fb_pinned: [^\n]*/.exec(noLink)[0];
  assert.match(line, /نقاط مرقمة قصيرة/);
  assert.match(line, /ومن غير أي إشارة للردود/);
  assert.doesNotMatch(line, /فتح الردود بالأسفل/);
});

test('الوضع الفردي لسه على القالب القديم (ملخص قيمة المنتج)', () => {
  const single = buildPromptFor('affiliate', { mode: 'single', dp: 'amazon' });
  assert.match(/- fb_pinned: [^\n]*/.exec(single)[0], /ملخص سريع لقيمة المنتج/);
});

test('المفروشات مابتاخدش قاعدة المقارنة', () => {
  const furn = buildPromptFor('furniture', { mode: 'compare' });
  assert.doesNotMatch(/- fb_pinned: [^\n]*/.exec(furn)[0], /نقاط مرقمة قصيرة/);
});

/* ---------- الفلتر ---------- */

test('القالب المبهم بيتشال والنقاط المرقمة بتتبني من العروض والشارات', () => {
  const out = api.cmpPinSummary('ملخص المقارنة بين المنتجين متاح هنا لتعرفوا تختاروا الأنسب.', ROWS, BADGES, CTA);
  assert.doesNotMatch(out, /متاح هنا/);
  assert.doesNotMatch(out, /تختاروا الأنسب/);
  assert.match(out, /^1\) فيلدا ٧٠٠ — للمواصفات والمتانة$/m);
  assert.match(out, /^2\) الوطنية ٥٠٠ — للسعر والسعة$/m);
  assert.equal(out.split('\n').pop(), CTA);
});

test('نقاط الموديل بتتحفظ وبتترقّم من جديد لو النص جاي بترقيم مقلوب', () => {
  const out = api.cmpPinSummary('2) الوطنية ٥٠٠ — للسعر\n1) فيلدا ٧٠٠ — للمواصفات', ROWS, BADGES, CTA);
  const lines = out.split('\n');
  assert.match(lines[0], /^1\) /);
  assert.match(lines[0], /فيلدا ٧٠٠/);
  assert.match(lines[1], /^2\) /);
  assert.match(lines[1], /الوطنية ٥٠٠/);
  assert.equal(lines[2], CTA);
});

test('لو الموديل كتب الدعوة بنفسه بتتحفظ وبتتقفل في آخر النص', () => {
  const out = api.cmpPinSummary('1) فيلدا ٧٠٠ — للمواصفات\nالأسعار واللينكات في الردود تحت 👇\n2) الوطنية ٥٠٠ — للسعر', ROWS, BADGES, CTA);
  const lines = out.split('\n');
  assert.match(lines[0], /^1\) فيلدا/);
  assert.match(lines[1], /^2\) الوطنية/);
  assert.match(lines[2], /في الردود تحت/);
  assert.equal(lines.length, 3);
});

test('مفيش عروض مقروءة: النص بيفضل زي ما هو بعد شيل القالب', () => {
  const out = api.cmpPinSummary('ملخص المقارنة متاح هنا.\nكلام تاني مفيد.', [], [], CTA);
  assert.doesNotMatch(out, /ملخص المقارنة/);
  assert.match(out, /كلام تاني مفيد/);
});

test('نص سليم فيه نقاط وCTA مابيتغيرش', () => {
  const t = '1) فيلدا ٧٠٠ — للمواصفات\n2) الوطنية ٥٠٠ — للسعر\n' + CTA;
  assert.equal(api.cmpPinSummary(t, ROWS, BADGES, CTA), t);
});

test('الفلتر متوصل على التعليق الأول في مسار المقارنة بس', () => {
  assert.match(html, /if\(mode!=='single'&&!isFurnPath\)\{/);
  assert.match(html, /pin\.fb=cmpPinSummary\(pin\.fb,cmpCondRows\(\),arrN\(r\.offer_badges,3\),pinCta\);/);
  assert.match(html, /var pinCta=\(link\|\|\(condRun&&cmpFirstAffLink\(\)\)\)\?/);
});
