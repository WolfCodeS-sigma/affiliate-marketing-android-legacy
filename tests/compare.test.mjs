import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/wolf-compare-core.js';

/* ---------- عد المواصفات ---------- */

test('عد المواصفات: من القاموس بس، والمتكرر مرة واحدة، والقيمة المبهمة مش مواصفة', () => {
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
  assert.equal(result.count, 4);
  assert.deepEqual(result.matched.map((x) => x.name), ['الوزن', 'المادة', 'اللون', 'سعة البطارية']);
  assert.ok(result.rejected.some((x) => x.why === 'duplicate'));
  assert.ok(result.rejected.some((x) => x.why === 'not-specific'));
  assert.ok(result.rejected.some((x) => x.why === 'not-in-dictionary'));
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
  assert.equal(C.countSpecs([{ name: 'الكثافة', value: '120 جرام' }], 'affiliate').count, 0);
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
  assert.ok(Math.abs(amazon.points.rating - 13.75) < 1e-9, 'تقييم أمازون 13.75');
  assert.ok(Math.abs(amazon.points.reviews - 29.5188) < 0.001, 'تقييمات أمازون 29.52');
  assert.ok(Math.abs(amazon.points.specs - 25) < 1e-9, 'مواصفات أمازون 25');
  assert.ok(Math.abs(amazon.total - 88.2688) < 0.001, 'درجة أمازون 88.27');

  assert.ok(Math.abs(jumia.points.price - 13.1692) < 0.001);
  assert.ok(Math.abs(jumia.points.rating - 12.5) < 1e-9);
  assert.ok(Math.abs(jumia.points.reviews - 4.7705) < 0.001);
  assert.ok(Math.abs(jumia.points.specs - 15) < 1e-9);
  assert.ok(Math.abs(jumia.total - 45.4398) < 0.001, 'درجة جوميا 45.44');

  assert.ok(Math.abs(noon.points.price - 13.2099) < 0.001);
  assert.ok(Math.abs(noon.points.rating - 16.875) < 1e-9);
  assert.ok(Math.abs(noon.points.reviews - 20.4503) < 0.001);
  assert.ok(Math.abs(noon.points.specs - 20) < 1e-9);
  assert.ok(Math.abs(noon.total - 70.5351) < 0.001, 'درجة نون 70.54');

  assert.equal(result.winnerIndex, 0);
  assert.equal(result.winner.store, 'amazon');
  assert.equal(result.rows.filter((r) => r.winner).length, 1);
});

test('الحسبة: عدد التقييمات سقفه 1000 تقييم', () => {
  const capped = C.scoreOffers([
    { store: 'amazon', price: 100, rating: 5, reviews: 1000, specsCount: 1 },
    { store: 'noon', price: 100, rating: 5, reviews: 50000, specsCount: 1 }
  ]);
  assert.ok(Math.abs(capped.rows[0].points.reviews - 30) < 1e-9);
  assert.ok(Math.abs(capped.rows[1].points.reviews - 30) < 1e-9);
});

test('الحسبة: الحقل غير المقروء مش صفر — بيتشال من المقام', () => {
  const result = C.scoreOffers([
    { store: 'amazon', price: 214, rating: null, reviews: 895, specsCount: 5 },
    { store: 'noon', price: 324, rating: 3.7, reviews: 110, specsCount: 4 }
  ]);
  const amazon = result.rows[0];
  assert.equal(amazon.points.rating, null);
  assert.equal(amazon.weight, 75);
  assert.ok(Math.abs(amazon.total - ((20 + 29.518808946561247 + 25) / 75) * 100) < 0.001);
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
  assert.equal(offer.specsCount, 3);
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
  const noon = { store: 'noon', shipping: { state: 'store' }, notReturnable: false, seller: { positive: 95 } };
  assert.deepEqual(C.warningLines(noon), ['الشحن: متشحن من المتجر', 'تقييم البائع الإيجابي 95%']);
});

/* ---------- الكابشن ---------- */

const notices = {
  groups: {
    unboxing: { label: 'تصوير الفتح', lines: ['صوّر الفتح ١', 'صوّر الفتح ٢', 'صوّر الفتح ٣'] },
    keepBox: { label: 'حفظ الكرتونة', lines: ['احفظ الكرتونة ١', 'احفظ الكرتونة ٢', 'احفظ الكرتونة ٣'] },
    defect: { label: 'التبليغ عن العيب', lines: ['بلّغ عن العيب ١', 'بلّغ عن العيب ٢', 'بلّغ عن العيب ٣'] },
    returns: { label: 'جهة الإرجاع', lines: ['الإرجاع للمتجر ١', 'الإرجاع للمتجر ٢', 'الإرجاع للمتجر ٣'] }
  }
};

test('الكابشن: الاسم والسعر وسبب الاختيار والتحذير واللينك', () => {
  const offer = {
    title: 'سماعة بلوتوث تجريبية', price: 214, store: 'amazon', storeName: 'أمازون مصر',
    shipping: { state: 'store' }, notReturnable: false, seller: null
  };
  const caption = C.buildCaption({ offer: offer, notices: notices, reason: 'الدرجة 88.3 من 100', link: 'https://example.com/p/1' });
  const lines = caption.text.split('\n');
  assert.equal(lines[0], 'سماعة بلوتوث تجريبية');
  assert.ok(lines[1].includes('214 جنيه'));
  assert.ok(lines[1].includes('أمازون مصر'));
  assert.ok(lines.includes('الدرجة 88.3 من 100'));
  assert.ok(!lines.some((l) => l.indexOf('الشحن:') === 0), 'تحذيرات الشحن مكانها الجدول مش الكابشن');
  assert.equal(caption.noticeLines.length, 4);
  assert.equal(lines[lines.length - 1], 'https://example.com/p/1');
});

test('الكابشن: التنبيه موجود مع كل منتج حتى لو السعر غير مقروء', () => {
  const offer = { title: 'منتج', price: null, store: 'noon', storeName: 'نون', shipping: { state: 'unread' }, notReturnable: false, seller: null };
  const caption = C.buildCaption({ offer: offer, notices: notices });
  assert.ok(caption.text.includes('السعر: غير مقروء'));
  assert.equal(caption.noticeLines.length, 4);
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
