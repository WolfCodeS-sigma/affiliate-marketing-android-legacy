import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../src/wolf-compare-core.js';

/* ---------- عد المواصفات ---------- */

test('عد المواصفات: القيمة المحددة بتتحسب، المتكرر مرة واحدة، والكلام المبهم مش مواصفة', () => {
  const rows = [
    { name: 'الوزن', value: '250 جرام' },
    { name: 'Weight', value: '250 g' },
    { name: 'الوزن', value: '0.25 كجم' },
    { name: 'المادة', value: 'ستانلس ستيل' },
    { name: 'اللون', value: 'أسود' },
    { name: 'الجودة', value: 'ممتاز' },
    { name: 'اللون', value: 'جميل جداً' },
    { name: 'سعة البطارية', value: '4000 مللي أمبير' },
    { name: 'اسم العلامة التجارية', value: 'شاومي' }
  ];
  const result = C.countSpecs(rows, 'affiliate');
  assert.equal(result.count, 5);
  assert.deepEqual(result.matched.map((x) => x.name), ['الوزن', 'المادة', 'اللون', 'سعة البطارية', 'اسم العلامة التجارية']);
  assert.ok(result.rejected.some((x) => x.why === 'duplicate'));
  assert.ok(result.rejected.some((x) => x.why === 'vague'));
});

test('عد المواصفات: مفيش سقف — 12 مواصفة بتتعد 12', () => {
  const rows = [
    { name: 'الوزن', value: '250 جرام' },
    { name: 'الأبعاد', value: '10 × 5 × 3 سم' },
    { name: 'الطول', value: '10 سم' },
    { name: 'العرض', value: '5 سم' },
    { name: 'الارتفاع', value: '3 سم' },
    { name: 'الحجم', value: '2 لتر' },
    { name: 'السعة', value: '500 مل' },
    { name: 'سعة البطارية', value: '4000 مللي أمبير' },
    { name: 'القدرة', value: '20 واط' },
    { name: 'مدة التشغيل', value: '36 ساعة' },
    { name: 'زمن الشحن', value: '2 ساعة' },
    { name: 'المادة', value: 'بلاستيك' },
    { name: 'اللون', value: 'أسود' }
  ];
  assert.equal(C.countSpecs(rows, 'affiliate').count, 13);
});

test('عد المواصفات: المفروشات ليها قاموس مختلف', () => {
  const rows = [
    { name: 'المقاس', value: '240 × 260 سم' },
    { name: 'الخامة', value: 'قطن' },
    { name: 'الكثافة', value: '120 جرام' },
    { name: 'الغسيل', value: 'غسيل بالماكينة' }
  ];
  assert.equal(C.countSpecs(rows, 'furniture').count, 4);
  assert.equal(C.countSpecs([{ name: 'الكثافة', value: '120 جرام' }], 'furniture').count, 1);
  assert.equal(C.countSpecs([{ name: 'الكثافة', value: '120 جرام' }], 'affiliate').count, 1);
});

/* ---------- الحسبة بالأرقام المطلوبة ---------- */

const offers = [
  { store: 'amazon', storeName: 'أمازون مصر', price: 214, rating: 3.2, reviews: 895, specsCount: 5 },
  { store: 'jumia', storeName: 'جوميا', price: 325, rating: 3.0, reviews: 2, specsCount: 3 },
  { store: 'noon', storeName: 'نون', price: 324, rating: 3.7, reviews: 110, specsCount: 4 }
];

test('الحسبة: أمازون 214/3.2/895، جوميا 325/3.0/2، نون 324/3.7/110', () => {
  const result = C.scoreOffers(offers);
  const [amazon, jumia, noon] = result.rows;
  assert.equal(result.minPrice, 214);
  assert.equal(result.maxSpecs, 5);

  assert.ok(Math.abs(amazon.points.price - 20) < 1e-9, 'سعر أمازون 20');
  assert.ok(Math.abs(amazon.points.rating - 16) < 1e-9, 'تقييم أمازون = 25 × 3.2 ÷ 5 = 16');
  assert.ok(Math.abs(amazon.points.reviews - 30) < 0.001, 'تقييمات أمازون = 30 (أعلى عدد في المجموعة)');
  assert.ok(Math.abs(amazon.points.specs - 25) < 1e-9, 'مواصفات أمازون 25');
  assert.ok(Math.abs(amazon.total - 91) < 0.001, 'درجة أمازون 91.00');

  assert.ok(Math.abs(jumia.points.price - 13.1692) < 0.001);
  assert.ok(Math.abs(jumia.points.rating - 15) < 1e-9, 'تقييم جوميا = 25 × 3.0 ÷ 5 = 15');
  assert.ok(Math.abs(jumia.points.reviews - 4.8483) < 0.001, 'تقييمات جوميا نسبة لأعلى عدد في المجموعة');
  assert.ok(Math.abs(jumia.points.specs - 15) < 1e-9);
  assert.ok(Math.abs(jumia.total - 48.0175) < 0.001, 'درجة جوميا 48.02');

  assert.ok(Math.abs(noon.points.price - 13.2099) < 0.001);
  assert.ok(Math.abs(noon.points.rating - 18.5) < 1e-9, 'تقييم نون = 25 × 3.7 ÷ 5 = 18.5');
  assert.ok(Math.abs(noon.points.reviews - 20.7836) < 0.001);
  assert.ok(Math.abs(noon.points.specs - 20) < 1e-9);
  assert.ok(Math.abs(noon.total - 72.4935) < 0.001, 'درجة نون 72.49');

  assert.equal(result.winnerIndex, 0);
  assert.equal(result.winner.store, 'amazon');
  assert.equal(result.rows.filter((r) => r.winner).length, 1);
});

test('الحسبة: عدد التقييمات بلا سقف — نسبة لأعلى عدد في المجموعة', () => {
  const capped = C.scoreOffers([
    { store: 'amazon', price: 100, rating: 5, reviews: 1000, specsCount: 1 },
    { store: 'noon', price: 100, rating: 5, reviews: 50000, specsCount: 1 }
  ]);
  assert.ok(Math.abs(capped.rows[0].points.reviews - 30 * Math.log(1001) / Math.log(50001)) < 1e-9);
  assert.ok(Math.abs(capped.rows[1].points.reviews - 30) < 1e-9);
});

test('الحسبة: مواصفات فاضية بتفضل في الحساب وتاخد أرضية ١٠ من ٢٥', () => {
  const result = C.scoreOffers([
    { store: 'amazon', price: 214, rating: 3.2, reviews: 895, specsCount: 0, unread: { specs: true } },
    { store: 'noon', price: 324, rating: 3.7, reviews: 110, specsCount: 4, unread: { specs: false } }
  ]);
  const amazon = result.rows[0];
  assert.equal(amazon.points.specs, 10, 'أرضية ١٠ من ٢٥');
  assert.equal(amazon.weight, 100, 'الوزن يفضل ١٠٠، مفيش شيل من المقام');
  assert.ok(Math.abs(amazon.total - 76) < 1e-9, '20+16+30+10 = 76 من 100');
  assert.equal(result.rows[1].points.specs, 25);
});

test('المواصفات المرفوضة: صفوف موجودة وكلها مرفوضة بتتعلّم غير مقروءة وتاخد الأرضية', () => {
  const html = '<html><head><script type="application/ld+json">{"@type":"Product","name":"x","offers":{"@type":"Offer","price":"100","priceCurrency":"EGP"}}</script></head><body><ul><li><span class="-b">اللون</span>: N/A</li></ul></body></html>';
  const offer = C.readOffer(html, 'https://www.jumia.com.eg/ar/x.html');
  assert.equal(offer.specsCount, 0);
  assert.equal(offer.specRows.length, 1, 'الصف اتقرا فعلًا');
  assert.equal(offer.unread.specs, true, 'مفيش ولا صف مقبول، فالبند يتشال من المقام');
  assert.equal(offer.specsRejected.length, 1, 'الرفض متسجل بسبب');
});

test('المواصفات المرفوضة: العرض المرفوض بياخد ١٠ من ٢٥ والوزن ١٠٠', () => {
  const html = '<html><head><script type="application/ld+json">{"@type":"Product","name":"x","offers":{"@type":"Offer","price":"214","priceCurrency":"EGP"}}</script></head><body><ul>'
    + '<li><span class="-b">SKU</span>: SA024MP2JQBRDNAFAMZ</li>'
    + '<li><span class="-b">نوع المتجر</span>: Jumia Mall</li>'
    + '<li><span class="-b">الخامه الرئيسية</span>: N/A</li>'
    + '</ul></body></html>';
  const jumia = C.readOffer(html, 'https://www.jumia.com.eg/ar/x.html');
  assert.equal(jumia.specRows.length, 3);
  assert.equal(jumia.specsCount, 0);
  assert.equal(jumia.unread.specs, true);
  const result = C.scoreOffers([
    Object.assign({}, jumia, { rating: 3.2, reviews: 895 }),
    { store: 'noon', price: 214, rating: 3.2, reviews: 895, specsCount: 4, unread: { specs: false } }
  ]);
  const a = result.rows[0];
  assert.equal(a.points.specs, 10, 'أرضية ١٠ من ٢٥ بدل صفر');
  assert.equal(a.weight, 100, 'الوزن يفضل ١٠٠');
  assert.equal(result.rows[1].weight, 100);
  assert.equal(result.rows[1].points.specs, 25);
});

test('الحسبة: الحقل غير المقروء مش صفر — بيتشال من المقام', () => {
  const result = C.scoreOffers([
    { store: 'amazon', price: 214, rating: null, reviews: 895, specsCount: 5 },
    { store: 'noon', price: 324, rating: 3.7, reviews: 110, specsCount: 4 }
  ]);
  const amazon = result.rows[0];
  assert.equal(amazon.points.rating, null);
  assert.equal(amazon.weight, 75);
  assert.ok(Math.abs(amazon.total - ((20 + 30 + 25) / 75) * 100) < 0.001);
  assert.equal(amazon.available.rating, false);
});

test('الحسبة: فيه فايز واحد دايمًا حتى مع تعادل كامل', () => {
  const result = C.scoreOffers([
    { store: 'amazon', price: 300, rating: 4, reviews: 50, specsCount: 4 },
    { store: 'noon', price: 300, rating: 4, reviews: 50, specsCount: 4 }
  ]);
  assert.equal(result.rows.filter((r) => r.winner).length, 1);
  assert.equal(result.winnerIndex, 0);
});

/* ---------- قراءة صفحة أمازون حقيقية البنية ---------- */

const AMAZON_HTML = `
<html><head><title>سماعة تجريبية - أمازون مصر</title></head><body>
<span id="title" class="a-size-small">سماعة بلوتوث تجريبية</span>
<span class="a-price"><span class="a-offscreen">‏214.00 جنيه</span></span>
<span class="a-icon-alt">3.2 من 5 نجوم</span>
<table><tr><th class="a-color-secondary a-size-base prodDetSectionEntry"> الوزن </th><td class="a-size-base prodDetAttrValue"> 250 جرام </td></tr>
<tr><th class="a-color-secondary a-size-base prodDetSectionEntry"> المادة </th><td class="a-size-base prodDetAttrValue"> بلاستيك </td></tr>
<tr><th class="a-color-secondary a-size-base prodDetSectionEntry"> اللون </th><td class="a-size-base prodDetAttrValue"> أسود </td></tr>
<tr><th class="a-color-secondary a-size-base prodDetSectionEntry"> اسم العلامة التجارية </th><td class="a-size-base prodDetAttrValue"> شاومي </td></tr></table>
<div id="fulfillerInfoFeature_feature_div"></div>
</body></html>`;

test('أمازون: السعر والتقييم والمواصفات من الصفحة، والشحن غير مقروء', () => {
  const offer = C.readOffer(AMAZON_HTML, 'https://www.amazon.eg/dp/B0DBHRWRKC', { type: 'affiliate' });
  assert.equal(offer.store, 'amazon');
  assert.equal(offer.price, 214);
  assert.equal(offer.rating, 3.2);
  assert.equal(offer.reviews, null);
  assert.equal(offer.unread.reviews, true);
  assert.equal(offer.specsCount, 4);
  assert.equal(offer.shipping.state, 'unread');
  assert.deepEqual(C.warningLines(offer), ['الشحن: غير مقروء']);
});

test('أمازون: مفيش تخمين لعدد التقييمات لو مش موجود', () => {
  const offer = C.readOffer('<html><body><span class="a-offscreen">‏99.00 جنيه</span></body></html>', 'https://www.amazon.eg/dp/X', {});
  assert.equal(offer.price, 99);
  assert.equal(offer.reviews, null);
  assert.equal(offer.rating, null);
});

/* ---------- البيانات المنظمة ---------- */

test('البيانات المنظمة أولًا قبل قاعدة المتجر', () => {
  const html = `<html><head>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"منتج من البيانات المنظمة",
  "offers":{"@type":"Offer","price":"150.00","priceCurrency":"EGP"},
  "aggregateRating":{"@type":"AggregateRating","ratingValue":"4.5","reviewCount":"321"},
  "additionalProperty":[{"@type":"PropertyValue","name":"الوزن","value":"300 جرام"}]}</script>
  </head><body><span class="a-offscreen">‏999.00 جنيه</span></body></html>`;
  const offer = C.readOffer(html, 'https://www.amazon.eg/dp/Y', { type: 'affiliate' });
  assert.equal(offer.price, 150);
  assert.equal(offer.rating, 4.5);
  assert.equal(offer.reviews, 321);
  assert.equal(offer.title, 'منتج من البيانات المنظمة');
  assert.equal(offer.specsCount, 1);
});

test('البيانات المنظمة: الوصف التسويقي مش مواصفات', () => {
  const html = `<script type="application/ld+json">{"@type":"Product","name":"X","description":"وزن خفيف 250 جرام ومادة قطن","offers":{"price":"10"}}</script>`;
  const offer = C.readOffer(html, 'https://www.jumia.com.eg/x.html', { type: 'affiliate' });
  assert.equal(offer.specsCount, 0);
});

/* ---------- جوميا ونون ---------- */

test('جوميا: isShopExpress موجود = متشحن من المتجر، والغياب معناه بائع خارجي', () => {
  const express = C.readOffer('<script>{"isShopExpress":true}</script>', 'https://www.jumia.com.eg/x.html', {});
  assert.equal(express.shipping.state, 'store');
  const missing = C.readOffer('<html></html>', 'https://www.jumia.com.eg/x.html', {});
  assert.equal(missing.shipping.state, 'external');
});

test('نون: الشحن بيتقرا من بلوك تفاصيل التوصيل بس', () => {
  const outside = `<html><body><img alt="noon-express"><h2>منتجات مقترحة</h2></body></html>`;
  assert.equal(C.readOffer(outside, 'https://www.noon.com/egypt-ar/x', {}).shipping.state, 'unread');

  const inside = `<html><body><h2>تفاصيل التوصيل</h2><img alt="noon-express"><p>التوصيل غداً</p></body></html>`;
  assert.equal(C.readOffer(inside, 'https://www.noon.com/egypt-ar/x', {}).shipping.state, 'store');

  const market = `<html><body><h2>تفاصيل التوصيل</h2><img alt="noon-marketplace"></body></html>`;
  assert.equal(C.readOffer(market, 'https://www.noon.com/egypt-ar/x', {}).shipping.state, 'external');
});

test('التحذيرات: بائع خارجي و«غير قابل للاسترجاع» وتقييم البائع', () => {
  const offer = {
    store: 'jumia', storeName: 'جوميا', shipping: { state: 'external' }, notReturnable: true,
    seller: { quality: 80, delivery: 90 }
  };
  assert.deepEqual(C.warningLines(offer), ['الشحن: بائع خارجي', 'غير قابل للاسترجاع', 'جودة البائع 80% · سرعة التوصيل 90%']);
  /* ممنوع أي جملة بتنسب مسؤولية الإرجاع للبائع */
  assert.ok(!/الإرجاع\s+على\s+البائع|مسؤولية\s+البائع/.test(C.warningLines(offer).join(' ')));
  const noon = { store: 'noon', shipping: { state: 'store' }, notReturnable: false, seller: { positive: 95 } };
  assert.deepEqual(C.warningLines(noon), ['الشحن: متشحن من المتجر', 'تقييم البائع الإيجابي 95%']);
});

/* ---------- الكابشن ---------- */

const notices = {
  groups: {
    unboxing: { label: 'تصوير الفتح', lines: ['صوّر الفتح ١', 'صوّر الفتح ٢', 'صوّر الفتح ٣'] },
    keepBox: { label: 'حفظ الكرتونة', lines: ['احفظ الكرتونة ١', 'احفظ الكرتونة ٢', 'احفظ الكرتونة ٣'] },
    defect: { label: 'التبليغ عن العيب', lines: ['بلّغ عن العيب ١', 'بلّغ عن العيب ٢', 'بلّغ عن العيب ٣'] },
    returns: { label: 'جهة الإرجاع', lines: ['الإرجاع للمتجر ١', 'الإرجاع للمتجر ٢', 'الإرجاع للمتجر ٣'] },
    tips: { label: 'نصيحة', lines: ['نصيحة ١', 'نصيحة ٢', 'نصيحة ٣'] }
  }
};

test('الكابشن: الاسم وسبب الاختيار والتحذير، ومن غير سعر ثابت ولا رابط مباشر', () => {
  const offer = {
    title: 'سماعة بلوتوث تجريبية', price: 214, store: 'amazon', storeName: 'أمازون مصر',
    shipping: { state: 'store' }, notReturnable: false, seller: null
  };
  const caption = C.buildCaption({ offer: offer, notices: notices, reason: 'الدرجة 88.3 من 100', link: 'https://example.com/p/1' });
  const lines = caption.text.split('\n');
  assert.equal(lines[0], 'سماعة بلوتوث تجريبية');
  /* قرار المستخدم ١٨ ديسمبر ٢٠٢٦: السعر الثابت والرابط اتشالوا من كابشن المقارنة السريع */
  assert.equal(lines.some((l) => l.indexOf('السعر:') === 0), false, 'مفيش سطر سعر في الكابشن');
  assert.equal(/214|جنيه/.test(caption.text), false, 'مفيش رقم سعر في الكابشن');
  assert.equal(caption.text.includes('https://example.com/p/1'), false, 'مفيش رابط مباشر في الكابشن');
  assert.ok(lines.includes('الدرجة 88.3 من 100'));
  assert.ok(!lines.some((l) => l.indexOf('الشحن:') === 0), 'تحذيرات الشحن مكانها الجدول مش الكابشن');
  assert.equal(caption.noticeLines.length, 1, 'سطر نصيحة واحد (قرار ٢٠ ديسمبر ٢٠٢٦)');
});

test('الكابشن: رقم سعر جوه سبب الاختيار بيتشال زي أي رقم سعر تاني', () => {
  const offer = { title: 'منتج', price: 1750, store: 'amazon', storeName: 'أمازون مصر', shipping: { state: 'unread' }, notReturnable: false, seller: null };
  const caption = C.buildCaption({ offer: offer, notices: notices, reason: 'الدرجة 88.3 من 100 — أمازون مصر: الأرخص (1750 جنيه)، أعلى تقييم (4.6 من 5)' });
  assert.equal(/1750|جنيه/.test(caption.text), false, caption.text);
  assert.match(caption.text, /الأرخص/);
  assert.match(caption.text, /أعلى تقييم \(4\.6 من 5\)/);
});

test('الكابشن: التنبيه موجود مع كل منتج حتى لو السعر غير مقروء', () => {
  const offer = { title: 'منتج', price: null, store: 'noon', storeName: 'نون', shipping: { state: 'unread' }, notReturnable: false, seller: null };
  const caption = C.buildCaption({ offer: offer, notices: notices });
  assert.equal(/السعر/.test(caption.text), false, 'الكابشن بلا أي سطر سعر');
  assert.equal(caption.noticeLines.length, 1, 'سطر نصيحة واحد (قرار ٢٠ ديسمبر ٢٠٢٦)');
});

test('الكابشن: كابشنين ورا بعض مش بنفس الجمل', () => {
  const offer = { title: 'منتج', price: 100, store: 'amazon', storeName: 'أمازون مصر', shipping: { state: 'unread' }, notReturnable: false, seller: null };
  const first = C.buildCaption({ offer: offer, notices: notices });
  const second = C.buildCaption({ offer: offer, notices: notices, previous: first.noticeState });
  const third = C.buildCaption({ offer: offer, notices: notices, previous: second.noticeState });
  assert.notDeepEqual(first.noticeLines, second.noticeLines);
  assert.notDeepEqual(second.noticeLines, third.noticeLines);
  assert.notDeepEqual(first.noticeLines, third.noticeLines);
});

test('الكابشن: ملف الصيغ الفاضي بيمنع الكابشن بدل ما يكتب تنبيه مخترع', () => {
  assert.throws(() => C.buildCaption({ offer: { title: 'x', price: 1, store: 'amazon' }, notices: { groups: {} } }), /صيغ التنبيه/);
});

test('عد المواصفات: أي صف قيمته محددة بيتحسب من غير شرط القاموس', () => {
  const result = C.countSpecs([
    { name: 'اسم غريب خالص', value: '220 V' },
    { name: 'Capacity', value: '6.2 L' },
    { name: 'Installation', value: 'Countertop' }
  ], 'affiliate');
  assert.equal(result.count, 3);
});

test('عد المواصفات: الرفض بالاسم للأكواد بس — مفيش رفض بالطول ولا للأسماء التانية', () => {
  const result = C.countSpecs([
    { name: 'SKU', value: 'BR903EA33G7B3NAFAMZ' },
    { name: 'اللون', value: 'N-A' },
    { name: 'وصف', value: 'يتميز هذا المنتج بنسيج عالي الجودة يوفر تهوية ممتازة وشعور بالبرودة' },
    { name: 'كود', value: 'ABC12345' },
    { name: 'الموديل', value: 'Galaxy A18' },
    { name: "What's in the box", value: 'كابل شاحن' },
    { name: 'نوع المتجر', value: 'Jumia Mall' }
  ], 'affiliate');
  /* قرار المستخدم ٧ ديسمبر ١٢:٤٨ ص: الرفض بالاسم للأكواد بس، وقاعدة الطول اتشالت.
     What's In The Box ونوع المتجر والجملة الطويلة بقوا مواصفات. */
  /* قرار المستخدم ٧ ديسمبر ١:٠٥ ص: الرفض بالاسم للأكواد ونوع المتجر/البائع ومحتويات العبوة */
  assert.equal(result.count, 1);
  assert.deepEqual(result.rejected.map((r) => r.why), ['not-a-spec', 'empty', 'code', 'not-a-spec', 'not-a-spec', 'not-a-spec']);
  assert.deepEqual(result.rejected.map((r) => r.name), ['SKU', 'اللون', 'كود', 'الموديل', "What's in the box", 'نوع المتجر']);
});

test('عد المواصفات: المتكرر بيتحسب مرة واحدة', () => {
  const result = C.countSpecs([
    { name: 'السعة', value: '6.2 L' },
    { name: 'السعة', value: '7 L' }
  ], 'affiliate');
  assert.equal(result.count, 1);
  assert.equal(result.rejected[0].why, 'duplicate');
});

test('جوميا: البائع «جوميا» في كارت بيانات البائع = متجر رسمي حتى من غير صف نوع المتجر', () => {
  const html = '<html><body><section class="card"><div><h2>بيانات البائع</h2></div>'
    + '<p class="-m -pbm">جوميا</p></section>'
    + '<ul><li><span class="-b">اللون</span>: Black</li></ul></body></html>';
  const o = C.readOffer(html, 'https://www.jumia.com.eg/ar/x.html');
  assert.equal(o.storeInfo.official, 'official');
  assert.equal(o.storeInfo.officialBy, 'seller');
  assert.equal(o.storeInfo.seller, 'جوميا');
  assert.equal(o.storeInfo.storeType, null, 'الصف مش موجود، والحكم من البائع');
});

test('جوميا: بائع تالت هيدره لينك متجر = سوق مفتوح، و«Marketplace» جزء من الاسم', () => {
  const html = '<html><body><section class="card"><a href="/ar/smart-power-s/"><h2>بيانات البائع</h2></a>'
    + '<p class="-m -pbm">Smart-power Marketplace</p></section></body></html>';
  const o = C.readOffer(html, 'https://www.jumia.com.eg/ar/x.html');
  assert.equal(o.storeInfo.official, 'marketplace');
  assert.equal(o.storeInfo.seller, 'Smart-power Marketplace');
});

test('جوميا: صف «نوع المتجر = Jumia Mall» دليل إضافي للرسمي، والغياب مش دليل على العكس', () => {
  const withRow = '<html><body><ul><li><span class="-b">نوع المتجر</span>: Jumia Mall</li>'
    + '<li><span class="-b">اللون</span>: Black</li></ul></body></html>';
  const empty = '<html><body><ul><li><span class="-b">اللون</span>: Black</li></ul></body></html>';
  const a = C.readOffer(withRow, 'https://www.jumia.com.eg/ar/x.html');
  const b = C.readOffer(empty, 'https://www.jumia.com.eg/ar/x.html');
  assert.equal(a.storeInfo.official, 'official');
  assert.equal(a.storeInfo.officialBy, 'storeType');
  assert.equal(b.storeInfo.official, 'unknown');
  assert.equal(b.storeInfo.officialBy, null);
  /* صف «نوع المتجر» بيترفض كمواصفة (مش صفة منتج) وبيقرا منه storeType كمان */
  assert.ok(a.specsRejected.some((r) => r.name === 'نوع المتجر' && r.why === 'not-a-spec'));
});

test('نون: شارة الستور الرسمي = لينك /egypt-ar/<brand>-store/', () => {
  const html = '<html><body><h1>Philips Airfryer</h1>'
    + '<div class="_tagsWrapper_hvm43_1"><a class="_catalogTagLink_kr2l9_40" '
    + 'href="/egypt-ar/philips-store/">الستور الرسمي</a></div>'
    + '<div>Sold by <span class="_name_eih03_57">Favilla</span></div></body></html>';
  const o = C.readOffer(html, 'https://www.noon.com/egypt-en/x/p/');
  assert.equal(o.storeInfo.official, 'official');
  assert.equal(o.storeInfo.officialBy, 'badge');
  assert.equal(o.storeInfo.seller, 'Favilla');
});

test('نون: بائع تالت من غير شارة = سوق مفتوح، وبائع نون نفسها = رسمي، ومن غير بائع = غير معروف', () => {
  const third = '<html><body><div>Sold by <span class="_name_eih03_57">Favilla</span></div></body></html>';
  const noon = '<html><body><div>Sold by <span class="_name_eih03_57">نون</span></div></body></html>';
  const none = '<html><body><h1>منتج</h1></body></html>';
  const a = C.readOffer(third, 'https://www.noon.com/egypt-en/x/p/');
  const b = C.readOffer(noon, 'https://www.noon.com/egypt-en/x/p/');
  const c = C.readOffer(none, 'https://www.noon.com/egypt-en/x/p/');
  assert.equal(a.storeInfo.official, 'marketplace');
  assert.equal(a.storeInfo.seller, 'Favilla');
  assert.equal(b.storeInfo.official, 'official');
  assert.equal(b.storeInfo.officialBy, 'seller');
  assert.equal(c.storeInfo.official, 'unknown');
});

test('أمازون: صفحة مقروءة من غير bylineInfo ومن غير بائع = «غير معروف»، مفيش تخمين', () => {
  const o = C.readOffer('<html><body><h1>منتج</h1><span id="productTitle">x</span></body></html>', 'https://www.amazon.eg/dp/B000');
  assert.equal(o.storeInfo.official, 'unknown');
});

/* الحالات الخمسة دي مأخوذة من طلبات HTTP حقيقية على Amazon.eg بـUser-Agent متصفح (٨ ديسمبر):
   B0DXV6JZ41 وB0DQVGJ7Z2 صفحات منتج كاملة، والتلاتة التانية ردّت بصفحة كابتشا ٤٤١١ بايت. */
test('أمازون B0DXV6JZ41: «Visit the Xiaomi Store» + «Sold by Premium-eg» = سوق مفتوح', () => {
  const html = '<html><body><span id="productTitle">Xiaomi Redmi Note</span>'
    + '<a id="bylineInfo" class="a-link-normal" href="/stores/Xiaomi/page/1">Visit the Xiaomi Store</a>'
    + '<div id="merchant-info">Sold by <a href="/gp/help/seller/at-a-glance.html?seller=Premium-eg">Premium-eg</a></div>'
    + '</body></html>';
  const o = C.readOffer(html, 'https://www.amazon.eg/dp/B0DXV6JZ41');
  assert.equal(o.storeInfo.brandStore, 'Xiaomi', 'اسم متجر الماركة اتقرا من bylineInfo');
  assert.equal(o.storeInfo.seller, 'Premium-eg', 'البائع اتقرا من Sold by');
  assert.equal(o.storeInfo.official, 'marketplace', 'بائع طرف تالت مش متجر رسمي');
});

test('أمازون B0DQVGJ7Z2: «Brand: Muzz» من غير Sold by = سوق مفتوح وبائع null', () => {
  const html = '<html><body><span id="productTitle">Muzz</span>'
    + '<a id="bylineInfo" class="a-link-normal" href="/s?k=muzz">Brand: Muzz</a></body></html>';
  const o = C.readOffer(html, 'https://www.amazon.eg/dp/B0DQVGJ7Z2');
  assert.equal(o.storeInfo.brandStore, null, '«Brand:» معناها مفيش متجر ماركة');
  assert.equal(o.storeInfo.brand, 'Muzz');
  assert.equal(o.storeInfo.seller, null, 'مفيش Sold by في الصفحة');
  assert.equal(o.storeInfo.official, 'marketplace');
});

test('أمازون: متجر ماركة والبائع أمازون نفسه = متجر رسمي', () => {
  const html = '<html><body><span id="productTitle">Xiaomi Redmi</span>'
    + '<a id="bylineInfo" href="/stores/Xiaomi/page/1">Visit the Xiaomi Store</a>'
    + '<div id="merchant-info">Sold by <a href="/gp/seller">Amazon.eg</a></div></body></html>';
  const o = C.readOffer(html, 'https://www.amazon.eg/dp/B0TEST0001');
  assert.equal(o.storeInfo.official, 'official');
  assert.equal(o.storeInfo.officialBy, 'seller-amazon');
});

test('أمازون B0CX95YDYS: صفحة كابتشا ٤٤١١ بايت = «blocked» مش «غير معروف»', () => {
  const captcha = '<!DOCTYPE html><html><head><title>Amazon.eg</title></head><body>'
    + '<div class="a-container"><h4>Enter the characters you see below</h4>'
    + '<p>Sorry, we just need to make sure you\'re not a robot.</p>'
    + '<form method="get" action="/errors/validateCaptcha"><img src="/captcha/abc.jpg" alt=""></form></div>'
    + '<p>To discuss automated access to Amazon data please contact api-services-support@amazon.com</p>'
    + '</body></html>';
  const o = C.readOffer(captcha, 'https://www.amazon.eg/dp/B0CX95YDYS');
  assert.equal(o.storeInfo.official, 'blocked');
});

test('أمازون: الصفحة المحظورة بتكمّل المقارنة بكل البيانات المقروءة، والتحذير في الجدول بس', () => {
  const html = '<html><body><span id="title"><span id="productTitle">Xiaomi Redmi Note 13</span></span>'
    + '<span class="a-offscreen">4,299.00 جنيه</span>'
    + '<span id="acrCustomerReviewText">1,204 تقييم</span>'
    + '<h4>Enter the characters you see below</h4>'
    + '<form action="/errors/validateCaptcha"></form></body></html>';
  const o = C.readOffer(html, 'https://www.amazon.eg/dp/B0CX95YDYS');
  assert.equal(o.storeInfo.official, 'blocked', 'الصفحة محظورة');
  assert.equal(o.title, 'Xiaomi Redmi Note 13', 'العنوان اتقرا رغم الحظر');
  assert.equal(o.price, 4299, 'السعر اتقرا رغم الحظر');
  assert.equal(o.reviews, 1204, 'عدد التقييمات اتقرا رغم الحظر');
  const lines = C.warningLines(o);
  assert.ok(lines.some((x) => /الصفحة محظورة/.test(x)), 'التحذير موجود في تحذيرات الجدول');
  assert.ok(/اتأكد بنفسك من البائع والمتجر/.test(lines.join(' ')), 'التحذير بيطلب التأكد من البائع والمتجر');
  /* ومفيش أي حاجة بتوقف المقارنة: العرض بيرجع عادي ومعاه بياناته */
  assert.equal(o.store, 'amazon');
  assert.ok(o.total == null || typeof o.total === 'number');
});

test('أمازون B0CX96X456 وB0BTJ9WHL9: صفحة صغيرة مفيهاش أي علامة منتج = «blocked»', () => {
  const tiny = '<html><body><h1>حدث خطأ</h1><p>حاول تاني بعد شوية.</p></body></html>';
  const a = C.readOffer(tiny, 'https://www.amazon.eg/dp/B0CX96X456');
  const b = C.readOffer('<html><body></body></html>', 'https://www.amazon.eg/dp/B0BTJ9WHL9');
  assert.equal(a.storeInfo.official, 'blocked');
  assert.equal(b.storeInfo.official, 'blocked');
});

/* ---------- حالة الإرجاع: البادج بس هو اللي بيقول «غير قابل» ---------- */

test('بادج «غير قابل للاسترجاع» موجود: التحذير يطلع وجملة المجموعة الخامسة تدخل الكابشن', () => {
  /* ماركب جوميا الحقيقي: البادج جوه عمود معلومات المنتج وقبل h1، ومش جوه article.prd */
  const html = '<html><body><main><section class="col12"><div class="col10"><div class="-df -j-bet">'
    + '<div class="-plm -prxxl"><div class="-df -i-ctr -ptm"><a class="bdg _sm" href="/ar/all-products/?tag=NORET">غير قابل للاسترجاع</a></div>'
    + '<h1>منتج</h1></div></div></div></section></main>'
    + '<ul><li><span class="-b">اللون</span>: Black</li></ul><div>729 جنيه</div></body></html>';
  const offer = C.readOffer(html, 'https://www.jumia.com.eg/ar/x.html');
  assert.equal(offer.returnBadge, true);
  assert.equal(offer.notReturnable, true);
  assert.equal(offer.returnState, 'non-returnable');
  assert.ok(C.warningLines(offer).includes('غير قابل للاسترجاع'));

  const notices = JSON.parse(fs.readFileSync('assets/compare/notices.json', 'utf8'));
  assert.ok(notices.groups.noreturn.lines.length > 0, 'بنك المجموعة الخامسة مش فاضي');
  const cap = C.buildCaption({ offer: offer, notices: notices, previous: {}, link: 'https://example.com/p' });
  assert.equal(cap.noticeLines.length, 2, 'سطر نصيحة واحد + سطر «غير قابل للاسترجاع»');
  assert.ok(notices.groups.noreturn.lines.includes(cap.noticeLines[1]), 'السطر التاني من بنك المجموعة الخامسة زي ما هو');
});

test('بادج غايب: المنتج مش متوسّم (مش «قابل للاسترجاع»)، مفيش تحذير ولا سطر زيادة', () => {
  const html = '<html><body><h1>منتج</h1><ul><li><span class="-b">اللون</span>: White</li></ul><div>3714 جنيه</div></body></html>';
  const offer = C.readOffer(html, 'https://www.jumia.com.eg/ar/y.html');
  assert.equal(offer.returnBadge, false);
  assert.equal(offer.notReturnable, false);
  assert.equal(offer.returnState, 'untagged');
  assert.ok(!C.warningLines(offer).includes('غير قابل للاسترجاع'));

  const notices = JSON.parse(fs.readFileSync('assets/compare/notices.json', 'utf8'));
  const cap = C.buildCaption({ offer: offer, notices: notices, previous: {}, link: 'https://example.com/p' });
  assert.equal(cap.noticeLines.length, 1, 'المجموعة الخامسة مش بتدخل لما مفيش بادج (سطر نصيحة واحد)');
  assert.ok(!notices.groups.noreturn.lines.some(function (l) { return cap.text.includes(l); }));
});

test('نون: لينك -store/ في قايمة منتجات تانية مش شارة للمنتج ده', () => {
  const html = '<html><body><h1>Storage box</h1><div>Sold by <span class="_name_eih03_57">Favilla</span></div>'
    + '<section><a href="/egypt-en/eva-store/">الستور الرسمي</a></section></body></html>';
  const o = C.readOffer(html, 'https://www.noon.com/egypt-en/x/p/');
  assert.equal(o.storeInfo.official, 'marketplace');
  assert.equal(o.storeInfo.seller, 'Favilla');
});

/* ---------- البادج على الماركب الحقيقي للموقعين ---------- */

test('جوميا: بادج tag=NORET فوق عنوان المنتج = غير قابل للاسترجاع', () => {
  const html = '<html><body><main class="-pvm"><div class="row"><section class="col12"><div class="row card">'
    + '<div class="col10"><div class="-df -j-bet"><div class="-plm -prxxl"><h1>خلاط سيلفركريست</h1>'
    + '<div class="-df -i-ctr -ptm"><a href="/ar/all-products/?tag=NORET" class="bdg _sm">غير قابل للاسترجاع</a></div>'
    + '</div></div></div></div></section></div></main>'
    + '<ul><li><span class="-b">اللون</span>: Black</li></ul></body></html>';
  const o = C.readOffer(html, 'https://www.jumia.com.eg/ar/x.html');
  assert.equal(o.returnBadge, true);
  assert.equal(o.returnState, 'non-returnable');
  assert.ok(C.warningLines(o).includes('غير قابل للاسترجاع'));
});

test('نون: data-qa=buying_info_returns + «لا يمكن استبدال أو إرجاع هذا المنتج» = غير قابل للاسترجاع', () => {
  const html = '<html><body><h1>Philips Airfryer</h1>'
    + '<section class="_card_lv36j_1 _caution_lv36j_232"><div class="_body_lv36j_54"><div class="_rowsGroup_lv36j_114">'
    + '<div class="_rowsCard_lv36j_134"><button class="_row_lv36j_114 _tappable_lv36j_189" data-qa="buying_info_returns">'
    + '<img src="https://f.nooncdn.com/mpcms/EN0001/assets/aftersales/pdp_v2/non_returnable_compact_f.png">'
    + '<span class="_rowText_lv36j_166">لا يمكن استبدال أو إرجاع هذا المنتج</span></button></div></div></div></section>'
    + '</body></html>';
  const o = C.readOffer(html, 'https://www.noon.com/egypt-en/x/p/');
  assert.equal(o.returnBadge, true);
  assert.equal(o.returnState, 'non-returnable');
  assert.ok(C.warningLines(o).includes('غير قابل للاسترجاع'));
});

test('نون: صفحة قابلة للإرجاع (data-qa موجود + «إرجاع سهل خلال 14 يومًا») = مش متوسّم', () => {
  /* data-qa="buying_info_returns" موجود في الحالتين، فوجوده لوحده مش دليل — القرار من النص/الأيقونة جواه */
  const html = '<html><body><h1>Philips Airfryer</h1>'
    + '<section class="_card_lv36j_1"><div class="_rowsGroup_lv36j_114"><div class="_rowsCard_lv36j_134">'
    + '<button class="_row_lv36j_114 _tappable_lv36j_189" data-qa="buying_info_returns">'
    + '<img src="https://f.nooncdn.com/mpcms/EN0001/assets/aftersales/pdp_v2/always_returnable_compact_f.png">'
    + '<span class="_rowText_lv36j_166">إرجاع سهل خلال 14 يومًا</span></button></div></div></div></section>'
    + '<section><h3>سياسة الإرجاع</h3><p>لا يمكن استبدال أو إرجاع هذا المنتج بعد الاستلام في حالات معينة.</p></section>'
    + '</body></html>';
  const o = C.readOffer(html, 'https://www.noon.com/egypt-en/x/p/');
  assert.equal(o.returnBadge, false, 'الوجود لوحده مش دليل، والنص جوه العنصر بيقول قابل للإرجاع');
  assert.equal(o.returnState, 'untagged');
  assert.ok(!C.warningLines(o).includes('غير قابل للاسترجاع'));

  /* العنصر موجود من غير نص ولا أيقونة معروفة: مش متوسّم، مفيش تخمين */
  const bare = '<html><body><h1>منتج</h1><button data-qa="buying_info_returns"><span>اعرف قبل ما تشتري</span></button></body></html>';
  const b = C.readOffer(bare, 'https://www.noon.com/egypt-en/y/p/');
  assert.equal(b.returnState, 'untagged');
});

test('جوميا: NORET في data-ga4-tags + بادج خصم + منتجات مشابهة = مش متوسّم', () => {
  /* صفحة جوميا حقيقية: كلمة NORET موجودة في data-ga4-tags/data-gtm على كروت تانية (51 مرة)،
     كروت «منتجات ذات صلة» جوه article.prd فيها span.bdg.camp._xxs بالنص ده، وبادج الخصم div.bdg._dsct،
     وبوكس «سياسة الإرجاع» فيه نص عام عن ١٤ يوم. مفيش بادج في عمود معلومات المنتج ← مش متوسّم. */
  const html = '<html><body><main><section class="col12"><div class="col10"><div class="-df -j-bet">'
    + '<div class="-plm -prxxl"><h1>خلاط سيلفركريست ٤٠٠ وات</h1>'
    + '<div class="-df -i-ctr -ptm"><div class="bdg _dsct _sm">-٢٥٪</div></div></div></div></div></section>'
    + '<article class="prd _fb col c-prd" data-ga4-tags="{&quot;dimension90&quot;:&quot;tag=NORET&quot;}" data-gtm="tag=NORET">'
    + '<a class="core" href="/ar/x.html"><div class="info"><h3 class="name">منتج تاني</h3>'
    + '<div class="bdg _dsct">-١٠٪</div><span class="bdg camp _xxs">غير قابل للاسترجاع</span></div></a></article>'
    + '<article class="prd"><a href="/ar/y.html" data-ga4-tags="tag=NORET"><span class="bdg camp _xxs">غير قابل للاسترجاع</span></a></article>'
    + '</main><section><h2>سياسة الإرجاع</h2><p>يمكن إرجاع المنتج خلال 14 يومًا من الاستلام، والمنتجات غير القابلة للاسترجاع مستثناة.</p></section>'
    + '</body></html>';
  const o = C.readOffer(html, 'https://www.jumia.com.eg/ar/x.html');
  assert.equal(o.returnBadge, false, 'مفيش بادج إرجاع في عمود معلومات المنتج');
  assert.equal(o.returnState, 'untagged');
  assert.ok(!C.warningLines(o).includes('غير قابل للاسترجاع'));
});

test('مفيش أي سطر في الكابشن بيقول إن المنتج قابل للاسترجاع لما البادج غايب', () => {
  const offer = C.readOffer('<html><body><h1>منتج</h1></body></html>', 'https://www.jumia.com.eg/ar/z.html');
  const notices = JSON.parse(fs.readFileSync('assets/compare/notices.json', 'utf8'));
  const cap = C.buildCaption({ offer: offer, notices: notices, previous: {}, link: 'https://example.com/p' });
  assert.equal(offer.returnState, 'untagged');
  assert.ok(!/قابل\s+للاسترجاع|قابل\s+للارجاع/.test(cap.text), 'مفيش جملة بتقول قابل للاسترجاع');
  assert.ok(!cap.text.includes('غير قابل للاسترجاع'));
});

test('نص سياسة إرجاع عام من غير بادج = المنتج مش متوسّم (جوميا ونون)', () => {
  const jumia = '<html><body><h1>منتج</h1><ul><li><span class="-b">اللون</span>: Black</li></ul>'
    + '<section><h2>سياسة الإرجاع</h2><p>يمكن إرجاع المنتج خلال 14 يومًا من الاستلام، والمنتجات غير القابلة للاسترجاع مستثناة.</p>'
    + '<p>غير قابل للاسترجاع بعد فتح العلبة في بعض الحالات.</p></section></body></html>';
  const noon = '<html><body><h1>منتج</h1><div>Sold by <span class="_name_eih03_57">Favilla</span></div>'
    + '<section><h3>سياسة الإرجاع</h3><p>لا يمكن استبدال أو إرجاع هذا المنتج بعد الاستلام في حالات معينة حسب النوع.</p></section></body></html>';
  const a = C.readOffer(jumia, 'https://www.jumia.com.eg/ar/x.html');
  const b = C.readOffer(noon, 'https://www.noon.com/egypt-en/x/p/');
  assert.equal(a.returnBadge, false, 'جوميا: نص السياسة مش بادج');
  assert.equal(a.returnState, 'untagged');
  assert.equal(b.returnBadge, false, 'نون: نص السياسة مش بادج');
  assert.equal(b.returnState, 'untagged');
});

test('بنك التنبيهات: مفيش جملة بتنسب المسؤولية للبائع في أي مجموعة', () => {
  const notices = JSON.parse(fs.readFileSync('assets/compare/notices.json', 'utf8'));
  const bad = [];
  for (const key of Object.keys(notices.groups)) {
    for (const line of notices.groups[key].lines || []) {
      if (/البائع/.test(line)) bad.push(key + ': ' + line);
    }
  }
  assert.deepEqual(bad, [], 'جمل بتنسب المسؤولية للبائع');
});
