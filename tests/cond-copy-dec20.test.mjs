import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPromptFor, promptApi, html } from './prompt-harness.mjs';

/* دفعة ٢٠ ديسمبر ٢٠٢٦ — البند ١ و٢:
   (١) التوصية المشروطة: السكريبت الصوتي والكابشن والتعليق الأول بيذكروا كل عرض بالاسم وحالة الاستخدام.
   (٢) خاتمة واحدة في الكابشن: منع تكرار جملة «السعر المحدّث ونسبة الخصم موجودين في التعليقات». */

const COND = {
  key: 'compare_conditional', path: 'compare', reply: 'offers',
  label: 'توصية مشروطة (حسب الاستخدام)', guidance: []
};
const COND_INFO = {
  offers: 'العروض المقروءة كلها — المحتوى بيقارن بينها كلها، ومفيش عرض مختار واحد:\n1) أمازون مصر — خلاط ٧٠٠ واط\n2) جوميا — خلاط ٥٠٠ واط',
  hasLink: false, specs: []
};

function grab(name) {
  const i = html.indexOf('function ' + name + '(');
  assert.ok(i > -1, 'missing function ' + name);
  let d = 0;
  const j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}

/* ---------- التوصية المشروطة ---------- */

test('وضع التوصية المشروطة: البرومبت بيلزم السكريبت والكابشنات والتعليق الأول باسم كل عرض وحالة استخدامه', () => {
  const p = buildPromptFor('affiliate', { mode: 'compare', profile: COND, cond: COND_INFO, dp: 'amazon' });
  assert.match(p, /وضع التوصية المشروطة/);
  assert.match(p, /scene1\.\.scene5/, 'السكريبت الصوتي مذكور صريح');
  assert.match(p, /fb_pinned/, 'التعليق الأول مذكور صريح');
  assert.match(p, /fb\/tt\/ig\/yt/, 'الكابشنات الأربعة مذكورة صريح');
  assert.match(p, /كل عرض بالاسم/);
  assert.match(p, /مين يشتري ده وليه/);
  assert.match(p, /ممنوع الوصف العام/);
  assert.match(p, /ممنوع فائز مطلق/);
});

test('وضع التوصية المشروطة: بيانات العروض نفسها بتوصل للبرومبت بأسمائها', () => {
  const p = buildPromptFor('affiliate', { mode: 'compare', profile: COND, cond: COND_INFO, dp: 'amazon' });
  assert.match(p, /خلاط ٧٠٠ واط/);
  assert.match(p, /خلاط ٥٠٠ واط/);
});

test('وضع المقارنة العادي والمنتج الفردي: مفيش بلوك توصية مشروطة', () => {
  const full = buildPromptFor('affiliate', { mode: 'compare', profile: { key: 'compare_full', path: 'compare', reply: 'picked', guidance: [] }, dp: 'amazon' });
  const single = buildPromptFor('affiliate', { mode: 'single', dp: 'amazon' });
  assert.equal(full.includes('وضع التوصية المشروطة'), false);
  assert.equal(single.includes('وضع التوصية المشروطة'), false);
});

/* ---------- خاتمة واحدة ---------- */

test('قاعدة صارمة رقم ٩: خاتمة واحدة بس وممنوع جملة السعر/الخصم في التعليقات', () => {
  const rule = String(promptApi.HARD_RULES).split('\n').find((x) => x.indexOf('9.') === 0);
  assert.ok(rule, 'قاعدة ٩ موجودة');
  assert.match(rule, /خاتمة واحدة/);
  assert.match(rule, /السعر المحدّث ونسبة الخصم موجودين في التعليقات/);
});

test('قاعدة SEO مبقاش فيها أمر بكتابة جملة السعر والخصم في التعليقات', () => {
  const p = buildPromptFor('affiliate', { mode: 'single', dp: 'amazon' });
  assert.equal(p.includes('بدل الرقم اكتب إن السعر المحدّث ونسبة الخصم موجودين في التعليقات'), false);
  assert.match(p, /خاتمة الكابشن واحدة بس/);
});

test('قاعدة سعر الأفلييت في قالب المنصة اتصلحت هي كمان', () => {
  const rule = promptApi.TPL_PLAT_PRICE.affiliate;
  assert.equal(rule.includes('بدل الرقم اكتب'), false);
  assert.match(rule, /خاتمة الكابشن الوحيدة/);
});

test('الفلتر بيشيل جملة الخاتمة المكررة وبيسيب «التفاصيل في التعليقات»', () => {
  const api = new Function([grab('splitSentences'), grab('isDupClosingSentence'), grab('stripDupClosing')].join('\n') + '\nreturn {stripDupClosing:stripDupClosing};')();
  const text = 'كابشن عن المنتج.\nالسعر المحدّث ونسبة الخصم موجودين في التعليقات.\nالتفاصيل في التعليقات.\n#a #b #c';
  const out = api.stripDupClosing(text);
  assert.equal(out.includes('نسبة الخصم موجودين في التعليقات'), false, 'الجملة المكررة اتشالت');
  assert.match(out, /التفاصيل في التعليقات\./);
  assert.match(out, /#a #b #c$/, 'الهاشتاجات زي ما هي');
});

test('الفلتر بيسيب الكابشن اللي مالوش جملة سعر زي ما هو', () => {
  const api = new Function([grab('splitSentences'), grab('isDupClosingSentence'), grab('stripDupClosing')].join('\n') + '\nreturn {stripDupClosing:stripDupClosing};')();
  const text = 'كابشن نضيف عن المنتج. التفاصيل في التعليقات.';
  assert.equal(api.stripDupClosing(text), text);
});

test('من غير «التفاصيل في التعليقات» الفلتر ما بيلمسش حاجة (مفيش خاتمة بديلة)', () => {
  const api = new Function([grab('splitSentences'), grab('isDupClosingSentence'), grab('stripDupClosing')].join('\n') + '\nreturn {stripDupClosing:stripDupClosing};')();
  const text = 'سعر المنتج موجود في التعليقات.';
  assert.equal(api.stripDupClosing(text), text);
});

test('مسار الكابشنات بيمر على الفلتر (Pcap)', () => {
  assert.match(html, /stripBait\(stripDupClosing\(stripSysCounters\(t\)\)\)/);
});
