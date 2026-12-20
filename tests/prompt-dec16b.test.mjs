import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor, api } from './prompt-harness.mjs';

const FURN = buildPromptFor('furniture', { dp: 'own' });
const AFF = buildPromptFor('affiliate', { aff: 'https://www.amazon.eg/dp/B0TEST' });
const CMP = buildPromptFor('affiliate', { mode: 'compare', aff: 'https://www.amazon.eg/dp/B0TEST' });

/* ---------- البند ٣: المفروشات ---------- */

test('المفروشات: المواصفة الموثقة بتترجم لفائدة عملية، وممنوع اختلاق خامة', () => {
  assert.match(FURN, /10\. ترجمة المواصفة لفائدة عملية/);
  assert.match(FURN, /اربط المواصفة بالراحة والعملية في الاستخدام الفعلي وطول العمر الافتراضي/);
  assert.match(FURN, /ممنوع منعاً باتاً اختلاق أي خامة أو مقاس أو مواصفة مش مكتوبة في المدخلات/);
  assert.match(FURN, /ممنوع ربط فايدة بخامة غير موثقة/);
});

test('المفروشات: نبرة استشارية بثقة المحلة الكبرى وتجارة الجملة، بعيداً عن الإعلان المباشر', () => {
  assert.match(FURN, /11\. النبرة استشارية مش إعلانية/);
  assert.match(FURN, /الثقة في صناعة المحلة الكبرى وجودة التقفيل وتنوع التشكيلة/);
  assert.match(FURN, /أصحاب المحلات والموزعين/);
  assert.match(FURN, /من غير مبالغة ولا صيغة إعلان مباشر/);
  /* القيود القديمة ما اتلمستش: أولويات الجمهور وعدد الهاشتاجات ومنع السعر */
  assert.match(FURN, /من غير ما تغيّر ترتيب أولويات الجمهور في البند ٤/);
  assert.match(FURN, /3 هاشتاجات بس/);
  assert.match(FURN, /2\. ثلاثة هاشتاجات بالظبط في كابشن المفروشات/);
});

test('تعديلات المفروشات مش بتتسرب لمسار الأفلييت', () => {
  for (const s of ['10. ترجمة المواصفة لفائدة عملية', '11. النبرة استشارية مش إعلانية', 'صناعة المحلة الكبرى وجودة التقفيل وتنوع التشكيلة']) {
    assert.equal(AFF.includes(s), false, s);
  }
});

/* ---------- البند ٤: الأفلييت والمقارنة ---------- */

test('وضع المقارنة: الفئة الأنسب لكل منتج بالأرقام الموثقة فقط', () => {
  assert.match(CMP, /حدّد «الفئة الأنسب» لكل منتج أو عرض في المدخلات في سطر قصير لكل واحد/);
  assert.match(CMP, /بالأرقام الموثقة فقط \(السعر، التقييم، عدد التقييمات، المواصفات\)/);
  assert.match(CMP, /«الأوفر لميزانية محدودة» و«الأعلى مواصفات للاستخدام الشاق»/);
  assert.match(CMP, /ممنوع أي فئة مش مدعومة برقم موثق/);
  /* الوضع الفردي ما بيطلبش مقارنة أصلاً */
  assert.equal(/حدّد «الفئة الأنسب»/.test(AFF), false);
});

test('حقل reason بيطلب الفئة الأنسب في المقارنة بس', () => {
  assert.match(CMP, /- reason: سبب اختيار العرض المختار في سطر، وبعده سطر قصير لكل منتج أو عرض/);
  assert.match(AFF, /- reason: وصف موجز لقيمة المنتج وسبب ملاءمته للمشكلة المحددة/);
  assert.equal(/سبب اختيار العرض المختار في سطر/.test(AFF), false);
});

test('مسميات المواسم الرسمية على المنصات في الأفلييت والمقارنة', () => {
  for (const p of [AFF, CMP]) {
    assert.match(p, /مسميات المواسم التجارية/);
    assert.match(p, /أمازون «الجمعة البيضاء» ونون «الجمعة الصفراء»/);
    assert.match(p, /ممنوع تسمية موسم أو خصم مش مذكور في المدخلات/);
  }
});

test('مسميات المواسم مش في مسار المفروشات', () => {
  assert.equal(/مسميات المواسم التجارية/.test(FURN), false);
  assert.equal(FURN.includes('الجمعة البيضاء'), false);
});

/* ---------- العزل العام: قواعد كل مسار في مكانها ---------- */

test('كل قاعدة جديدة في مكانها: الحقول المشتركة زي ما هي', () => {
  for (const p of [FURN, AFF, CMP]) {
    assert.match(p, /- scene5: الخاتمة وCTA/);
    assert.match(p, /- fb_caption: كابشن فيسبوك/);
    assert.match(p, /- fb_pinned:/);
  }
  assert.equal(api.HARD_RULES.includes('10. ترجمة المواصفة'), false);
});
