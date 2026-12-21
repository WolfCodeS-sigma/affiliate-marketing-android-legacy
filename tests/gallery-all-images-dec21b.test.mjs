import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (21b): زر «حفظ الصور في الهاتف» في الوضع الفردي لازم يحفظ كل صور المنتج
   اللي اتحمّلت في الاستوديو (٦ مثلاً) مش صورة واحدة.
   السبب الجذري اللي اتصلّح: addFiles كانت بتشتغل في الخلفية من غير ما ترجّع نتيجة، والوسم كان
   بيستنى IMGS.length تزيد — فكان بيوسم أول صورة بس ويحل، وعدّاد المعرض كان يقول ١. */

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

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

test('addFiles بترجّع Promise بنتيجة الدفعة (الصور اللي اتضافت فعلاً)', () => {
  const fn = grab('addFiles');
  assert.match(fn, /return \(async function\(\)\{/);
  assert.match(fn, /return \{added:added,dupes:dupes,bad:bad,count:n\};/);
  /* الحالة اللي مفيش فيها ملفات بترجّع نتيجة فاضية بدل undefined */
  assert.match(fn, /return Promise\.resolve\(\{added:\[\],dupes:0,bad:\[\]\}\)/);
  assert.match(fn, /added\.push\(ni\);/);
});

test('offerPullImages بتستنى الدفعة كلها وتوسم كل صورها', () => {
  const i = html.indexOf('function offerPullImages(');
  const body = html.slice(i, html.indexOf('/* المنتج الفردي', i));
  assert.match(body, /return Promise\.resolve\(addFiles\(files\)\)\.then\(function\(res\)\{/);
  assert.match(body, /var items=\(res&&res\.added&&res\.added\.length\)\?res\.added:\(IMGS\.slice\(before\)\);/);
  assert.match(body, /return tagOfferImages\(items,keyList\);/);
  /* مفيش استنظار IMGS.length القديم */
  assert.equal(/setTimeout\(poll,150\)/.test(body), false);
});

test('٦ صور من رابط واحد: كلهم بيتوسموا وعدّاد المعرض بيقول ٦', () => {
  const src = [
    'var IMGS=[];',
    'function scheduleImagePersistence(){return true}',
    grab('tagOfferImages'),
    grab('galleryBasketImages'),
    grab('galleryCountTextOf'),
    grab('gallerySingleImages'),
  ].join('\n');
  const api = new Function(src + '\nreturn {tagOfferImages:tagOfferImages,galleryBasketImages:galleryBasketImages,galleryCountTextOf:galleryCountTextOf,gallerySingleImages:gallerySingleImages,IMGS:IMGS};')();
  const batch = [];
  for (let i = 0; i < 6; i++) { const it = { id: 'img' + i, offer: '' }; batch.push(it); api.IMGS.push(it); }
  const tagged = api.tagOfferImages(batch, ['amazon|https://www.amazon.eg/dp/B0X', 'amazon|https://amazon.eg/dp/B0X']);
  assert.equal(tagged, 6);
  assert.equal(api.galleryBasketImages(['amazon|https://www.amazon.eg/dp/B0X']).length, 6);
  assert.match(api.galleryCountTextOf(api.gallerySingleImages()), /الصور المسحوبة: 6/);
  /* الكارت التاني مابيشوفش صور العرض ده */
  assert.equal(api.galleryBasketImages(['noon|other']).length, 0);
});

test('الوضع الفردي: الزر والعدّاد على كل صور الاستوديو (مصدر واحد للفيديو والكاروسيل)', () => {
  assert.match(html, /function gallerySingleImages\(\)\{\s*return \(IMGS\|\|\[\]\)\.filter\(Boolean\);\s*\}/);
  /* 21c: نص العدّاد بقى «نفس الـN صور اللي في الاستوديو» — نفس رقم عدّاد المعاينة فوق */
  assert.match(html, /if\(single\)single\.textContent=gallerySingleCountText\(gallerySingleImages\(\)\);/);
  assert.match(html, /if\(sg\)sg\.addEventListener\('click',function\(\)\{saveImagesToGallery\(gallerySingleImages\(\),'single'\)\}\);/);
  /* الكارت بيفضل على سلة عرضه */
  assert.match(html, /saveImagesToGallery\(cardGalleryKeys\(\+\+?gl\.getAttribute\('data-card-gallery'\)\)/);
});

test('الحفظ بياخد قائمة الصور زي ما هي (فردي) أو سلة العرض (كارت)', () => {
  const fn = grab('saveImagesToGallery');
  assert.match(fn, /var items=Array\.isArray\(listOrKeys\)\?listOrKeys\.filter\(Boolean\):galleryBasketImages\(listOrKeys\);/);
  assert.match(fn, /toast\('تم حفظ '\+saved\+' صورة في معرض الهاتف بنجاح','ok'\)/);
});

test('عدّاد الوضع الفردي بيتحدّث مع أي تغيير في الاستوديو', () => {
  const imgs = grab('renderImgs');
  assert.match(imgs, /updateGalleryCounts\(\);/);
  assert.match(imgs, /renderSingleImageStatus\(\)/);
});
