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

/* ---------- 20f: تنزيل الصور فعلياً في سلة الكارت ---------- */

test('زر الجلب بينزّل الصور فعلاً بعد قراءة البيانات', () => {
  const body = grab('cmpCardFetch');
  assert.match(body, /c\.key=offerKeyOf\(\{offer:o\}\);/);
  assert.match(body, /if\(c\.images\.length\)return cmpCardPullImages\(i\);/);
});

test('التنزيل: fetch للصور + addFiles + وسم الجديد بمفتاح السلة', () => {
  const body = grab('cmpCardPullImages');
  assert.match(body, /fetch\(u,\{mode:'cors',credentials:'omit'\}\)/);
  assert.match(body, /files\.push\(new File\(\[b\]/);
  assert.match(body, /addFiles\(files\);/);
  /* مفتاحين: رابط المستخدم + الرابط النهائي بعد التحويل (بند ١ في 20g) */
  assert.match(body, /return cmpCardTagNew\(before,\[key,String\(c\.keyResolved\|\|''\)\]\);/);
  assert.match(body, /\.slice\(0,8\)/);
});

test('الوسم بيشتغل على الصور الجديدة بس وبيرجّع عددها', async () => {
  const src = [
    'var IMGS=[{id:1},{id:2}];',
    'function scheduleImagePersistence(){return true}',
    grab('cmpCardTagNew'),
  ].join('\n');
  const api = new Function(src + '\nreturn {cmpCardTagNew:cmpCardTagNew,IMGS:IMGS};')();
  api.IMGS.push({id:3},{id:4});
  const n = await api.cmpCardTagNew(2, 'amazon|https://amzn.to/3abc');
  assert.equal(n, 2);
  assert.equal(api.IMGS[2].offer, 'amazon|https://amzn.to/3abc');
  assert.equal(api.IMGS[3].offer, 'amazon|https://amzn.to/3abc');
  /* الصور القديمة ما اتلمستش */
  assert.equal(api.IMGS[0].offer, undefined);
});

test('سلة كل كارت بتظهر في الاستوديو حتى قبل تشغيل المقارنة', () => {
  const body = grab('offerBaskets');
  assert.match(body, /\(typeof CMP_CARDS!=='undefined'\?CMP_CARDS:\[\]\)\.forEach/);
  assert.match(body, /var ck=String\(\(c&&c\.key\)\|\|''\)/);
  assert.match(body, /short:'كارت '\+\(ci\+1\)/);
});

test('مفتاح السلة بيتحفظ مع الكارت بين الجلسات', () => {
  assert.match(html, /key:String\(c\.key\|\|''\)/);
});
