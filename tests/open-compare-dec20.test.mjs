/* بند ١ (٢٠ ديسمبر ٢٠٢٦): الوضع الثالث في المقارنة — «مقارنة بصرية مفتوحة».
   نفس بيانات العروض وكل روابطها في الرد، بس بصياغة متوازنة محايدة تسيب القرار للمشاهد. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { html, grab, buildPromptFor, api } from './prompt-harness.mjs';

const OPEN = { key: 'compare_open', path: 'compare', reply: 'offers', label: 'مقارنة بصرية مفتوحة', guidance: [] };

test('الوضع التالت موجود في ملفات الأوضاع وبيرد بكل العروض', () => {
  const p = api.MODE_PROFILES.compare_open;
  assert.ok(p, 'compare_open');
  assert.equal(p.path, 'compare');
  assert.equal(p.reply, 'offers');
  assert.equal(p.label, 'مقارنة بصرية مفتوحة');
});

test('الوضع التالت ظاهر كتبويب تالت في واجهة المقارنة', () => {
  assert.match(html, /<button type="button" data-cmp-profile="compare_open" aria-pressed="false">مقارنة بصرية مفتوحة<\/button>/);
  assert.equal((html.match(/data-cmp-profile=/g) || []).length >= 3, true);
});

test('البرومبت في الوضع المفتوح محايد: كل عرض باسمه، وممنوع فائز أو ترشيح', () => {
  const p = buildPromptFor('affiliate', {
    mode: 'compare', dp: 'amazon', aff: 'https://www.amazon.eg/dp/B0TEST',
    cond: { offers: 'العروض المقروءة كلها:', hasLink: true, specs: [], images: [] },
    profile: OPEN,
  });
  assert.match(p, /وضع المقارنة البصرية المفتوحة/);
  assert.match(p, /لازم يذكروا \*\*كل عرض بالاسم\*\*/);
  assert.match(p, /ممنوع إعلان فائز أو ترشيح/);
  assert.match(p, /القرار للمشاهد/);
  /* صياغة التوصية المشروطة ما بتتسرّبش للوضع المفتوح */
  assert.doesNotMatch(p, /وضع التوصية المشروطة/);
  assert.doesNotMatch(p, /لو استخدامك\/ميزانيتك كذا اختار/);
});

test('الوضع المشروط لسه على صياغته', () => {
  const p = buildPromptFor('affiliate', {
    mode: 'compare', dp: 'amazon', aff: 'https://www.amazon.eg/dp/B0TEST',
    cond: { offers: 'العروض المقروءة كلها:', hasLink: true, specs: [], images: [] },
    profile: { key: 'compare_conditional', path: 'compare', reply: 'offers', guidance: [] },
  });
  assert.match(p, /وضع التوصية المشروطة/);
  assert.doesNotMatch(p, /وضع المقارنة البصرية المفتوحة/);
});

test('اختيار السطر بيتبع الوضع: مفتوح = محايد، مشروط = ترشيح', () => {
  assert.match(html, /var modeRecLine=openMode\?openRecLine:condRecLine;/);
  assert.ok(html.includes("(modeRecLine?('\\n'+modeRecLine):'')"), 'modeRecLine in promptOut');
});

test('الصفوف المتراصة بتتفعل في الوضعين، والتقسيم في المقارنة العادية', () => {
  const body = grab('setCmpProfile');
  assert.match(body, /var offersMode=\(key==='compare_conditional'\|\|key==='compare_open'\);/);
  assert.match(body, /offersMode&&shp\.value==='split'\)\{shp\.value='rows'/);
});

test('سبب كارت النتيجة في الوضع المفتوح ما بيعلنش فائز', () => {
  assert.match(html, /\(prof&&prof\.key==='compare_open'\)\?'مقارنة بصرية مفتوحة — مفيش فائز، الاختيار للمشاهد/);
});

test('الوضع المفتوح بيمشي على نفس مسار الرد بكل العروض والأسعار والروابط', () => {
  assert.match(html, /var condRun=!!\(analysisMode!=='single'&&profRun&&profRun\.reply==='offers'\);/);
  assert.match(html, /if\(prof&&prof\.reply==='offers'\)\{/);
  assert.match(html, /pinReply=affiliateOffersReplyText\(cmpReplyOffers\(\)\);/);
});
