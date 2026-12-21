import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (دفعة 21a، المهمة ٢): زر «حفظ الصور في الهاتف (للكاروسيل)» في الوضع الفردي
   وفي كارت كل عرض في المقارنة، بعدّاد للصور المسحوبة، وبحفظ على MediaStore.Images عبر
   WolfMediaSaver.saveImage — نفس آلية الحفظ الموثوقة اللي بيستخدمها الفيديو. */

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const plugin = fs.readFileSync(new URL('../native/android/src/main/java/com/wolfcodes/affiliatemarketing/WolfMediaSaverPlugin.java', import.meta.url), 'utf8');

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

/* ---------- الواجهة ---------- */

test('زر الحفظ وعدّاد الصور موجودين في الوضع الفردي تحت «جلب البيانات والصور»', () => {
  const single = html.slice(html.indexOf('id="single-fetch-field"'), html.indexOf('id="in-aff-field"'));
  assert.match(single, /id="single-fetch"/);
  assert.match(single, /id="single-gallery-save"[^>]*>حفظ الصور في الهاتف \(للكاروسيل\)</);
  assert.match(single, /id="single-gallery-count"/);
  /* الزر بعد زر الجلب في نفس الخانة */
  assert.ok(single.indexOf('single-gallery-save') > single.indexOf('id="single-fetch"'));
});

test('كل كارت مقارنة فيه زر حفظ وعدّاد صور مسحوبة', () => {
  const render = grab('cmpCardsRender');
  assert.match(render, /data-card-gallery="'\+i\+'">حفظ الصور في الهاتف \(للكاروسيل\)</);
  assert.match(render, /data-card-gallery-count="'\+i\+'">'\+esc\(galleryCountText\(cardGalleryKeys\(i\)\)\)/);
  assert.ok(render.indexOf('data-card-gallery=') > render.indexOf('data-card-fetch='), 'الزر تحت زر الجلب');
});

test('الزر بينادي مسار الحفظ: الوضع الفردي بكل صور الاستوديو، والكارت بسلة عرضه', () => {
  /* ٢١ ديسمبر ٢٠٢٦ (21b): الوضع الفردي بيحفظ كل صور الاستوديو (مصدر واحد للفيديو والكاروسيل) */
  assert.match(html, /if\(sg\)sg\.addEventListener\('click',function\(\)\{saveImagesToGallery\(gallerySingleImages\(\),'single'\)\}\);/);
  assert.match(html, /var gl=e\.target\.closest\('\[data-card-gallery\]'\);/);
  assert.match(html, /if\(gl\)\{saveImagesToGallery\(cardGalleryKeys\(\+\+?gl\.getAttribute\('data-card-gallery'\)\)/);
});

test('العدّاد بيتحدّث بعد الجلب وبعد أي تغيير في الصور', () => {
  const single = grab('singleFetch');
  assert.match(single, /GALLERY_BASKET\.single=\{keys:keys\};/);
  assert.match(single, /updateGalleryCounts\(\);/);
  const card = grab('cmpCardFetch');
  assert.match(card, /GALLERY_BASKET\.cards\[i\]=\{keys:\[c\.key,c\.keyResolved\]\.filter\(Boolean\)\};/);
  const imgs = grab('renderImgs');
  assert.match(imgs, /updateGalleryCounts\(\);/);
});

/* ---------- الحفظ نفسه ---------- */

test('الحفظ على WolfMediaSaver.saveImage بصورة JPEG لكل نداء', () => {
  const fn = grab('saveImagesToGallery');
  assert.match(fn, /window\.WolfMediaSaver&&typeof window\.WolfMediaSaver\.saveImage==='function'/);
  assert.match(fn, /window\.WolfMediaSaver\.saveImage\(\{fileName:'wolf-'\+tag\+'-'\+stamp\+'-'\+i\+'\.jpg',mimeType:'image\/jpeg',base64:data\}\)/);
  assert.match(fn, /it\.c\.toDataURL\('image\/jpeg',\.92\)/);
  /* الرسالة المطلوبة نصاً */
  assert.match(fn, /toast\('تم حفظ '\+saved\+' صورة في معرض الهاتف بنجاح','ok'\)/);
  /* مفيش بلوك للواجهة: بين كل صورة والتانية استنظار */
  assert.match(fn, /\.then\(yieldToUi\)\.then\(step\)/);
  assert.match(fn, /return yieldToUi\(\)\.then\(step\)/);
  /* فشل صورة واحدة ما يوقفش الباقي، وبيتسجل في السجل */
  assert.match(fn, /logEvent\('error',\(e&&e\.message\)\|\|e,'image-gallery'\)/);
});

test('الصور بتتجمّع من سلة العرض بمفتاحها أو مفتاحها بعد التحويل', () => {
  const fn = grab('galleryBasketImages');
  assert.match(fn, /list\.indexOf\(String\(it\.offer\|\|''\)\)>=0\|\|list\.indexOf\(String\(it\.offerAlt\|\|''\)\)>=0/);
  const imgs = [
    { offer: 'amazon|a', offerAlt: 'amazon|b' },
    { offer: 'amazon|b' },
    { offer: 'noon|c' },
    { offer: '' },
  ];
  const api = new Function('IMGS', grab('galleryBasketImages') + '\nreturn galleryBasketImages;')(imgs);
  assert.equal(api(['amazon|a']).length, 1);
  assert.equal(api(['amazon|b']).length, 2);
  assert.equal(api(['noon|c']).length, 1);
  assert.equal(api([]).length, 0);
});

test('عدّاد الصور: نص واضح و«مفيش» لما مفيش صور', () => {
  const imgs = [{ offer: 'k1' }, { offer: 'k1' }, { offer: 'k2' }];
  const api = new Function('IMGS',
    grab('galleryBasketImages') + '\n' + grab('galleryCountTextOf') + '\n' + grab('galleryCountText') + '\nreturn {galleryCountText:galleryCountText,galleryCountTextOf:galleryCountTextOf};')(imgs);
  assert.match(api.galleryCountText(['k1']), /الصور المسحوبة: 2/);
  assert.match(api.galleryCountText(['k9']), /مفيش صور محمّلة/);
  assert.match(api.galleryCountTextOf(imgs), /الصور المسحوبة: 3/);
  assert.match(api.galleryCountTextOf([]), /مفيش صور محمّلة/);
});

test('من غير جسر أندرويد الحفظ بيقول إنه للموبايل بدل ما يفشل بصمت', () => {
  const fn = grab('saveImagesToGallery');
  assert.match(fn, /toast\('حفظ الصور في معرض الهاتف متاح داخل تطبيق أندرويد','err'\)/);
  assert.match(fn, /if\(!items\.length\)\{toast\('مفيش صور محفوظة للعرض ده — اضغط «جلب البيانات والصور» الأول','err'\)/);
});

/* ---------- البلجن ---------- */

test('البلجن فيه saveImage على MediaStore.Images في Pictures/WolfCodeS', () => {
  const body = plugin.slice(plugin.indexOf('public void saveImage(PluginCall call)'));
  assert.ok(body.length > 0, 'saveImage موجود');
  assert.match(body, /@PluginMethod/);
  assert.match(body, /MediaStore\.Images\.Media\.EXTERNAL_CONTENT_URI/);
  assert.match(body, /Environment\.DIRECTORY_PICTURES \+ "\/WolfCodeS"/);
  assert.match(body, /values\.put\(MediaStore\.MediaColumns\.IS_PENDING, 1\);/);
  assert.match(body, /publish\.put\(MediaStore\.MediaColumns\.IS_PENDING, 0\);/);
  assert.match(body, /notifyChange\(itemUri, null\)/);
  /* بيتأكد إن الحجم اللي اتكتب هو نفسه اللي في MediaStore، ولو فشل بيمسح الصورة الناقصة */
  assert.match(body, /publishedSize != bytes\.length/);
  assert.match(body, /deleteQuietly\(itemUri\)/);
  /* حد آمن لحمولة الصورة الواحدة */
  assert.match(plugin, /MAX_IMAGE_BASE64 = 8 \* 1024 \* 1024/);
  assert.match(body, /encoded\.length\(\) > MAX_IMAGE_BASE64/);
  /* الصيغ المسموحة */
  assert.match(body, /"image\/jpeg"\.equals\(mimeType\)/);
  assert.match(body, /"image\/png"\.equals\(mimeType\)/);
  assert.match(body, /"image\/webp"\.equals\(mimeType\)/);
});

test('اسم الملف بيتنضف وميتكررش كمسار', () => {
  const body = plugin.slice(plugin.indexOf('public void saveImage(PluginCall call)'));
  assert.match(body, /replaceAll\("\[\^A-Za-z0-9\._-\]", "_"\)/);
  assert.match(body, /replaceAll\("\\\\\.\(jpg\|jpeg\|png\|webp\)\$", ""\)/);
});
