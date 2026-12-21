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
  /* ٢١ ديسمبر ٢٠٢٦: بعد التنزيل بيتحدّث عدّاد صور المعرض كمان */
  assert.match(body, /if\(c\.images\.length\)return cmpCardPullImages\(i\)\.then\(function\(n\)\{updateGalleryCounts\(\);return n\}\);/);
});

test('التنزيل: مسار واحد للصور + addFiles + وسم الجديد بالمفتاحين', () => {
  const card = grab('cmpCardPullImages');
  /* ٢١ ديسمبر ٢٠٢٦: بيمرّر رابط الصفحة كمان (Referer المتجر لتنزيل الصور) */
  assert.match(card, /return offerPullImages\(urls,\[key,String\(c\.keyResolved\|\|''\)\],\{pageUrl:String\(c\.url\|\|''\)\}\)/);
  const shared = grab('offerPullImages');
  assert.match(shared, /fetch\(u,\{mode:'cors',credentials:'omit'\}\)/);
  assert.match(shared, /files\.push\(new File\(\[b\]/);
  assert.match(shared, /addFiles\(files\)\)/);
  /* ٢١ ديسمبر ٢٠٢٦ (21b): الوسم على نتيجة addFiles نفسها بعد ما الدفعة كلها تخلص */
  assert.match(shared, /return Promise\.resolve\(addFiles\(files\)\)\.then\(function\(res\)\{/);
  assert.match(shared, /return tagOfferImages\(items,keyList\);/);
  assert.match(shared, /\.slice\(0,8\)/);
});

test('الوسم بيشتغل على الصور اللي اتضافت فعلاً وبيرجّع عددها', async () => {
  const src = [
    'var IMGS=[{id:1},{id:2}];',
    'function scheduleImagePersistence(){return true}',
    grab('tagOfferImages'),
  ].join('\n');
  const api = new Function(src + '\nreturn {tagOfferImages:tagOfferImages,IMGS:IMGS};')();
  const batch = [{id:3},{id:4}];
  api.IMGS.push.apply(api.IMGS, batch);
  const n = api.tagOfferImages(batch, 'amazon|https://amzn.to/3abc');
  assert.equal(n, 2);
  assert.equal(api.IMGS[2].offer, 'amazon|https://amzn.to/3abc');
  assert.equal(api.IMGS[3].offer, 'amazon|https://amzn.to/3abc');
  /* الصور القديمة ما اتلمستش */
  assert.equal(api.IMGS[0].offer, undefined);
  /* مفتاح بديل (بعد التحويل) بيتوسم كمان */
  const alt = [{id:5}];
  api.tagOfferImages(alt, ['amazon|k1', 'amazon|k2']);
  assert.equal(alt[0].offer, 'amazon|k1');
  assert.equal(alt[0].offerAlt, 'amazon|k2');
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

/* ---------- 20g / Task 2: نفس المسار في المنتج الفردي ---------- */

test('المنتج الفردي بقى فيه خانة رابط وزر جلب بنفس المسار', () => {
  assert.match(html, /<div class="field" id="single-fetch-field" hidden>/);
  assert.match(html, /<input class="input" id="single-link" dir="ltr"/);
  assert.match(html, /<button class="btn sm" id="single-fetch" type="button">جلب البيانات والصور<\/button>/);
  assert.match(html, /if\(sf\)sf\.addEventListener\('click',function\(\)\{singleFetch\(\)\}\);/);
});

test('singleFetch بيقرا ويحمّل بنفس مسار الكارت ويوسم بالمفتاحين', () => {
  const body = grab('singleFetch');
  assert.match(body, /window\.WOLF_COMPARE\.readProduct\(url,\{\}\)/);
  assert.match(body, /var keys=\[offerKeyOf\(\{offer:o\}\),offerKeyOf\(\{offer:\{store:o\.store,url:String\(\(r\.page&&r\.page\.url\)\|\|r\.readUrl\|\|url\)\}\}\)\];/);
  assert.match(body, /return offerPullImages\(r\.images,keys,\{pageUrl:String\(\(r\.page&&r\.page\.url\)\|\|r\.readUrl\|\|url\)\}\)/);
  assert.match(body, /اتنزلت '\+n\+' صورة في سلة العرض/);
});

test('خانة الجلب الفردي بتظهر في وضع المنتج الفردي بس', () => {
  const body = grab('syncProfileUI');
  assert.match(body, /var sff=\$\('#single-fetch-field'\);if\(sff\)sff\.hidden=\(mode!=='single'\);/);
});
