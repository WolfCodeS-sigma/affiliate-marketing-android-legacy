/* بند ٢ (٢٠ ديسمبر ٢٠٢٦): كروت منتجات مستقلة ٢–٤ في وضع المقارنة.
   الكارت هو مصدر البيانات، وبيكتب نفسه في خانة التفاصيل اللي المحرك بيقراها. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { html, grab } from './prompt-harness.mjs';

test('الواجهة فيها كروت مقارنة وزر إضافة وتنبيه الحد الأقصى', () => {
  assert.match(html, /<div class="field" id="cmp-cards-field" hidden>/);
  assert.match(html, /<div id="cmp-cards"><\/div>/);
  assert.match(html, /<button class="btn sm" id="cmp-card-add" type="button">\+ إضافة منتج للمقارنة<\/button>/);
  assert.match(html, /الحد الأقصى للمقارنة ٤ منتجات/);
});

test('الحد الأدنى منتجين والأقصى ٤', () => {
  assert.match(html, /var CMP_CARDS_MIN=2,CMP_CARDS_MAX=4;/);
  assert.match(html, /function cmpCardAdd\(\)\{\s*\n\s*if\(CMP_CARDS\.length>=CMP_CARDS_MAX\)/);
  assert.match(html, /function cmpCardRemove\(i\)\{\s*\n\s*if\(CMP_CARDS\.length<=CMP_CARDS_MIN\)/);
});

test('كل كارت فيه الحقول الأربعة المستقلة + زر الجلب + سلة صوره', () => {
  const body = grab('cmpCardsRender');
  for (const f of ['url', 'name', 'specs', 'aff']) assert.match(body, new RegExp('data-card-field="' + f + '"'), f);
  assert.match(body, /data-card-fetch="'\+i\+'">جلب البيانات والصور/);
  assert.match(body, /رابط الأفلييت المختصر للنشر/);
  assert.match(body, /مستقل تماماً عن رابط التحليل/);
  assert.match(body, /صور المنتج: سلته في الاستوديو/);
  assert.match(body, /data-card-remove/);
});

test('الكروت بتكتب نفسها في خانة التفاصيل اللي المحرك بيقراها', () => {
  const body = grab('cmpCardsSync');
  assert.match(body, /var ta=\$\('#in-offers'\);/);
  assert.match(body, /ta\.value=lines\.join\('\\n'\);/);
  assert.match(body, /ta\.dispatchEvent\(new Event\('input'\)\)/);
  assert.match(body, /cmpCardsSave\(\)/);
});

test('نص الكارت: الاسم + السعر والمواصفات + الرابط، ومن غير فراغات', () => {
  const src = [grab('cmpCardText')].join('\n');
  const fn = new Function(src + '\nreturn cmpCardText;')();
  assert.equal(fn({ name: 'خلاط فيلدا', specs: '1,899 جنيه', url: 'https://amzn.to/3abc' }), 'خلاط فيلدا — 1,899 جنيه — https://amzn.to/3abc');
  assert.equal(fn({ name: '', specs: '', url: 'https://amzn.to/3abc' }), 'https://amzn.to/3abc');
  assert.equal(fn({ name: '  ', specs: ' نص ', url: '' }), 'نص');
});

test('الجلب بيستخدم مسار القراءة اللي بيتبع التحويلات وبيسحب الصور', () => {
  const body = grab('cmpCardFetch');
  assert.match(body, /window\.WOLF_COMPARE\.readProduct\(url,\{\}\)/);
  assert.match(body, /c\.images=Array\.isArray\(r\.images\)/);
  assert.match(body, /if\(!String\(c\.name\|\|''\)\.trim\(\)&&o\.title\)c\.name=String\(o\.title\)\.trim\(\)/);
  assert.match(body, /cmpCardsSync\(\);cmpCardsRender\(\)/);
});

test('الكروت هي واجهة المقارنة، وخانة النص بتبقى المصدر المستتر', () => {
  const body = grab('syncProfileUI');
  assert.match(body, /cards\.hidden=mode==='single'/);
  assert.match(body, /off\.hidden=mode!=='single'/);
  assert.match(body, /cmpCardsRender\(\);cmpCardsSync\(\)/);
});

test('حالة الكروت محفوظة بين الجلسات', () => {
  assert.match(html, /store\.set\('aff_cmp_cards'/);
  assert.match(html, /store\.get\('aff_cmp_cards'/);
  assert.match(html, /while\(list\.length<CMP_CARDS_MIN\)list\.push\(cmpCardNew\(\)\);/);
});
