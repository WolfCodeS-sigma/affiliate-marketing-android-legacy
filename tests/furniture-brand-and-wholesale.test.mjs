import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor, api } from './prompt-harness.mjs';

/* بند ٢٦٢ (١٨ ديسمبر ٢٠٢٦): منع اختلاق أسماء المصانع والبراندات، وعزل فقرة الجملة عن شرائح العرائس والأمهات. */

const WHOLESALE_PARAGRAPH = 'أضف فقرة واضحة قبل جملة الختام موجهة لتجار الجملة والبياعين';
const WHOLESALE_BAN = 'ممنوع نهائياً أي فقرة أو سطر أو جملة موجهة لتجار الجملة أو البياعين أو المحلات';

test('قاعدة منع اختلاق أسماء المصانع والبراندات موجودة بنصها في تعليمات المفروشات', () => {
  assert.match(api.INS_FURNITURE, /ممنوع نهائياً ذكر أو اختلاق اسم أي مصنع أو براند \(مثل شما تكس أو غيره\) ما لم يُذكر صراحةً في نص إدخال المنتج/);
  for (const profile of ['furn_balanced', 'furn_brides', 'furn_mothers', 'furn_wholesale', 'furn_clearance']) {
    const prompt = buildPromptFor('furniture', { profile: api.MODE_PROFILES[profile] });
    assert.match(prompt, /ممنوع نهائياً ذكر أو اختلاق اسم أي مصنع أو براند/, 'القاعدة لازم تبان في كل شرائح المفروشات: ' + profile);
    assert.match(prompt, /من غير أي اسم براند أو مصنع/);
  }
});

test('القاعدة مش بتتسرب لمسارات الأفلييت والعام', () => {
  assert.equal(/اختلاق اسم أي مصنع أو براند/.test(api.INS_AFFILIATE), false);
  const aff = buildPromptFor('affiliate', { aff: 'https://www.amazon.eg/dp/B0TEST' });
  assert.equal(/اختلاق اسم أي مصنع أو براند/.test(aff), false);
});

test('فقرة تجار الجملة في الشرائح المسموح بها بس (المتوازن والجملة)', () => {
  const balanced = buildPromptFor('furniture', { profile: api.MODE_PROFILES.furn_balanced });
  const wholesale = buildPromptFor('furniture', { profile: api.MODE_PROFILES.furn_wholesale });
  assert.match(balanced, new RegExp(WHOLESALE_PARAGRAPH));
  assert.match(wholesale, new RegExp(WHOLESALE_PARAGRAPH));
  assert.equal(new RegExp(WHOLESALE_BAN).test(balanced), false, 'الشريحة المتوازنة مسموح لها بالفقرة، فممنوع فيها نص المنع');
  assert.equal(new RegExp(WHOLESALE_BAN).test(wholesale), false);
});

test('شرائح العرائس والأمهات ممنوعة فيها فقرة الجملة وموجود فيها نص المنع', () => {
  for (const key of ['furn_brides', 'furn_mothers']) {
    const prompt = buildPromptFor('furniture', { profile: api.MODE_PROFILES[key] });
    assert.equal(new RegExp(WHOLESALE_PARAGRAPH).test(prompt), false, 'ممنوع طلب فقرة الجملة في ' + key);
    assert.match(prompt, new RegExp(WHOLESALE_BAN), 'لازم يبان نص المنع في ' + key);
    assert.match(prompt, /رسائل الجملة محصورة في شريحتي «تجار جملة ومحلات» و«عام \/ متوازن» بس/);
  }
});

test('التصفية ممنوعة فيها فقرة الجملة زي العرائس والأمهات', () => {
  const prompt = buildPromptFor('furniture', { profile: api.MODE_PROFILES.furn_clearance });
  assert.equal(new RegExp(WHOLESALE_PARAGRAPH).test(prompt), false);
  assert.match(prompt, new RegExp(WHOLESALE_BAN));
});

test('من غير بروفايل (الافتراضي) الفقرة لسه موجودة زي السلوك القديم', () => {
  const prompt = buildPromptFor('furniture');
  assert.match(prompt, new RegExp(WHOLESALE_PARAGRAPH));
  assert.equal(new RegExp(WHOLESALE_BAN).test(prompt), false);
});

test('جدول الشرائح في الكود بيطابق القاعدة', () => {
  assert.deepEqual(api.FURN_WHOLESALE_SEGMENTS, {
    furn_balanced: true, furn_wholesale: true, furn_brides: false, furn_mothers: false, furn_clearance: false,
  });
});
