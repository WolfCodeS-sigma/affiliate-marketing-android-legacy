import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../src/wolf-compare-core.js';

/* البند ٩ من دفعة ١٦ ديسمبر ٢٠٢٦: عدد التقييمات من مكانه المضمون جوه صفحة المنتج بس،
   مع استبعاد أعداد المنتجات التانية (sp_detail / similarities_feature_div) والاحتياطي النصي. */

function page(inner) {
  return '<html><body><div id="dp-container">' + inner + '</div></body></html>';
}

test('عدد التقييمات من #acrCustomerReviewText جوه #dp-container', () => {
  const html = page('<span id="acrCustomerReviewText">1,204 تقييم</span>');
  assert.equal(core.amazonReviewsCount(html), 1204);
  assert.equal(core.readOffer(html, 'https://www.amazon.eg/dp/B0CX95YDYS').reviews, 1204);
});

test('عدد التقييمات من [data-hook="total-review-count"] جوه #centerCol', () => {
  const html = '<html><body><div id="centerCol"><span data-hook="total-review-count">٣٤٥٦</span></div></body></html>';
  assert.equal(core.amazonReviewsCount(html), 3456);
});

test('بلوكات المنتجات التانية مستبعدة (sp_detail و similarities_feature_div)', () => {
  const html = '<html><body><div id="centerCol"><span id="acrCustomerReviewText">42 تقييم</span></div>'
    + '<div id="sp_detail"><span id="acrCustomerReviewText">9,999 تقييم</span></div>'
    + '<div id="similarities_feature_div"><span data-hook="total-review-count">8,888</span></div></body></html>';
  assert.equal(core.amazonReviewsCount(html), 42);
});

test('لو العدد الحقيقي مش موجود، أعداد المنتجات التانية مش بتاخد مكانه', () => {
  const html = '<html><body><div id="centerCol"><span>منتج بدون تقييمات</span></div>'
    + '<div id="sp_detail"><span id="acrCustomerReviewText">9,999 تقييم</span></div></body></html>';
  assert.equal(core.amazonReviewsCount(html), null);
});

test('الاحتياطي النصي: «من 5 نجوم (عدد)» و«out of 5 stars (عدد)»', () => {
  const ar = page('<span>٤٫٥ من 5 نجوم (1,204)</span>');
  assert.equal(core.amazonReviewsCount(ar), 1204);
  const ar2 = page('<span>4.5 من 5 نجوم 1٬204 تقييم</span>');
  assert.equal(core.amazonReviewsCount(ar2), 1204);
  const en = page('<span>4.5 out of 5 stars (2,345 ratings)</span>');
  assert.equal(core.amazonReviewsCount(en), 2345);
});

test('مفيش أي رقم = غير مقروء، مش صفر', () => {
  const html = page('<span>لا توجد تقييمات بعد</span>');
  assert.equal(core.amazonReviewsCount(html), null);
  const o = core.readOffer(html, 'https://www.amazon.eg/dp/B0CX95YDYS');
  assert.equal(o.reviews, null);
  assert.equal(o.unread.reviews, true);
});

test('الأرقام العربية والفاصلة العربية بيتقروا صح', () => {
  assert.equal(core.amazonReviewsCount(page('<span id="acrCustomerReviewText">١٢٠٤ تقييم</span>')), 1204);
  assert.equal(core.amazonReviewsCount(page('<span id="acrCustomerReviewText">1،204</span>')), 1204);
});
