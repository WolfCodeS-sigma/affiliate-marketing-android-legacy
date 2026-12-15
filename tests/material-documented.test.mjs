import test from 'node:test';
import assert from 'node:assert/strict';
import { api, buildPromptFor } from './prompt-harness.mjs';

const picked = {
  offer: {
    store: 'amazon', storeName: 'أمازون مصر', title: 'طقم بطانية', price: 899, url: 'https://www.amazon.eg/dp/B0TEST',
    specs: [{ name: 'الخامة', value: 'قطن 100%' }, { name: 'المقاس', value: '200×220 سم' }, { name: 'الوزن', value: '2 كجم' }]
  }
};

test('مواصفات العرض المختار بتوصل للبرومبت كمرجع موثّق', () => {
  const p = buildPromptFor('general', { offers: 'طقم بطانية 4 قطع', picked });
  assert.match(p, /مواصفات مقروءة من صفحة العرض المختار/);
  assert.match(p, /- الخامة: قطن 100%/);
  assert.match(p, /- المقاس: 200×220 سم/);
});

test('الخامة الموثقة في المواصفات بتتكتب بالاسم في سطر إلزامي', () => {
  const p = buildPromptFor('general', { offers: 'طقم بطانية 4 قطع', picked });
  assert.match(p, /الخامة الموثقة في المدخلات: قطن/);
  assert.match(p, /ومن غير أي خامة تانية غير المذكورة هنا/);
});

test('الخامة الموثقة في نص المستخدم لوحدها بتتكشف', () => {
  const p = buildPromptFor('affiliate', { offers: 'كنبة ميكروفايبر 3 مقاعد، توصيل لكل المحافظات' });
  assert.match(p, /الخامة الموثقة في المدخلات: ميكروفايبر/);
});

test('مفيش مواصفات ولا خامة في المدخلات: البرومبت بيقول ممنوع الاختراع', () => {
  const p = buildPromptFor('service', { offers: 'خدمة تصميم شعار' });
  assert.doesNotMatch(p, /مواصفات مقروءة من صفحة العرض المختار/);
  assert.match(p, /الخامة مش مذكورة في المدخلات: ممنوع اختراع خامة/);
});

test('المشهد الرابع بيطلب اسم الخامة لما تكون موثقة', () => {
  const p = buildPromptFor('general', { offers: 'بطانية قطن', picked });
  assert.match(p, /ولو الخامة موثقة اكتبها بالاسم/);
});

test('materialHits بترجع الخامات المذكورة مرة واحدة وبالترتيب', () => {
  const hits = api.materialHits('قماش مخلوط قطن وقطن وبوليستر');
  assert.equal(new Set(hits).size, hits.length, 'مفيش تكرار');
  assert.deepEqual([...hits].sort(), ['بوليستر', 'قطن', 'قماش', 'مخلوط'].sort());
});

test('specsText بترجع فاضي من غير مواصفات أو من عرض فيه خطأ', () => {
  assert.equal(api.specsText(null), '');
  assert.equal(api.specsText({ offer: { specs: [] } }), '');
  assert.equal(api.specsText({ offer: { error: 'x', specs: [{ name: 'الخامة', value: 'قطن' }] } }), '');
});
