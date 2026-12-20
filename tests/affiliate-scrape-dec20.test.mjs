/* بند ٣ (٢٠ ديسمبر ٢٠٢٦): الحل الجذري لسحب بيانات وصور روابط الأفلييت.
   الاختبارات على الوحدات النقية (wolf-compare-core) + التوصيل في الجسر (wolf-compare). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../src/wolf-compare-core.js';

const bridge = fs.readFileSync(new URL('../src/wolf-compare.js', import.meta.url), 'utf8');

/* ---------- هوستات التحويل ---------- */

test('روابط الأفلييت الوسيطة بتتعرف: link.amazon و amzn.to و a.co', () => {
  for (const u of [
    'https://link.amazon.eg/abc123',
    'https://link.amazon.com/abc123',
    'https://www.link.amazon.eg/x',
    'https://amzn.to/3xyz',
    'https://eg.amzn.to/3xyz',
    'https://amzn.eu/d/1abc',
    'https://a.co/d/9abc',
  ]) assert.equal(C.isAmazonShortUrl(u), true, u);
});

test('رابط المنتج العادي مش رابط مختصر', () => {
  for (const u of [
    'https://www.amazon.eg/dp/B0ABCDEFGH',
    'https://www.amazon.eg/gp/product/B0ABCDEFGH?tag=x',
    'https://www.jumia.com.eg/x-123.html',
    'https://www.noon.com/egypt-ar/p/x',
  ]) assert.equal(C.isAmazonShortUrl(u), false, u);
});

/* ---------- التحويلات الناعمة ---------- */

test('meta refresh: الوجهة بتتقرا من الاتنين ترتيب للأتريبيوت', () => {
  const a = C.redirectTargetFromHtml('<meta http-equiv="refresh" content="0;url=https://www.amazon.eg/dp/B0ABCDEFGH?tag=x">', 'https://link.amazon.eg/a');
  assert.equal(a, 'https://www.amazon.eg/dp/B0ABCDEFGH?tag=x');
  const b = C.redirectTargetFromHtml('<meta content="0; URL=https://www.amazon.eg/dp/B0ABCDEFGH" http-equiv="refresh">', 'https://link.amazon.eg/a');
  assert.equal(b, 'https://www.amazon.eg/dp/B0ABCDEFGH');
});

test('تحويل JS: location.href / replace / assign + رابط نسبي + &amp;', () => {
  const base = 'https://link.amazon.eg/a';
  assert.equal(C.redirectTargetFromHtml('<script>window.location.href="https://www.amazon.eg/dp/B0ABCDEFGH"</script>', base), 'https://www.amazon.eg/dp/B0ABCDEFGH');
  assert.equal(C.redirectTargetFromHtml('<script>location.replace("https://www.amazon.eg/dp/B0ABCDEFGH?tag=a&amp;ref=b")</script>', base), 'https://www.amazon.eg/dp/B0ABCDEFGH?tag=a&ref=b');
  assert.equal(C.redirectTargetFromHtml('<script>location.assign("/dp/B0ABCDEFGH")</script>', base), 'https://link.amazon.eg/dp/B0ABCDEFGH');
  assert.equal(C.redirectTargetFromHtml('<html>مفيش تحويل</html>', base), '');
});

test('ASIN من og:url ومن وجهة التحويل الناعمة', () => {
  assert.equal(C.amazonAsinFromHtml('<meta property="og:url" content="https://www.amazon.eg/dp/B0ABCDEFGH">'), 'B0ABCDEFGH');
  assert.equal(C.amazonAsinFromHtml('<meta http-equiv="refresh" content="0;url=https://www.amazon.eg/dp/B0ZZZZZZZZ">'), 'B0ZZZZZZZZ');
  assert.equal(C.amazonAsinFromHtml('<html>لا شيء</html>'), null);
});

/* ---------- الصور ---------- */

test('الصور بتتسحب من data-a-dynamic-image و colorImages/hiRes', () => {
  const html = '<div data-a-dynamic-image="{&quot;https://m.media-amazon.com/images/I/aaa._AC_SX300_.jpg&quot;:[300,300]}"></div>' +
    '<script>var colorImages={"initial":[{"hiRes":"https://m.media-amazon.com/images/I/bbb._AC_SL1500_.jpg"}]}</script>';
  const out = C.imageUrlsFromHtml(html, 'https://www.amazon.eg/dp/B0ABCDEFGH');
  assert.deepEqual(out, [
    'https://m.media-amazon.com/images/I/aaa.jpg',
    'https://m.media-amazon.com/images/I/bbb.jpg',
  ]);
});

test('الصور بتتسحب من landingImage/data-old-hires و og:image، والمصغّرات بتترقى', () => {
  const html = '<img id="landingImage" src="https://m.media-amazon.com/images/I/ccc._AC_US40_.jpg" data-old-hires="https://m.media-amazon.com/images/I/ccc._AC_SL1500_.jpg">' +
    '<meta property="og:image" content="https://m.media-amazon.com/images/I/ddd._AC_SL1200_.jpg">' +
    '<img src="https://m.media-amazon.com/images/I/ccc._AC_US40_.jpg">';
  const out = C.imageUrlsFromHtml(html, 'https://www.amazon.eg/dp/B0ABCDEFGH');
  assert.deepEqual(out, [
    'https://m.media-amazon.com/images/I/ccc.jpg',
    'https://m.media-amazon.com/images/I/ddd.jpg',
  ]);
});

test('مفيش تكرار، ومفيش روابط مش http، والحد الأقصى بيتحترم', () => {
  const many = Array.from({ length: 20 }, (_, i) => '<img src="https://m.media-amazon.com/images/I/x' + i + '.jpg">').join('') + '<img src="data:image/png;base64,AAA">';
  const out = C.imageUrlsFromHtml(many, 'https://www.amazon.eg/dp/B0ABCDEFGH', 5);
  assert.equal(out.length, 5);
  assert.equal(new Set(out).size, 5);
  assert.ok(out.every((u) => u.startsWith('https://')));
});

/* ---------- الجسر ---------- */

test('الجسر بيتبع التحويلات الناعمة وبيرجّع الصور مع القراءة', () => {
  assert.match(bridge, /async function followSoftRedirects\(page, options\)/);
  assert.match(bridge, /const soft = await followSoftRedirects\(page, options\);/);
  assert.match(bridge, /const images = core\.imageUrlsFromHtml\(page\.text, page\.url,/);
  assert.match(bridge, /readProduct: readUrl,/);
});

test('يوزر إيجنت متصفح قياسي في طلبات القراءة', () => {
  assert.match(bridge, /const DESKTOP_UA = 'Mozilla\/5\.0 \(Windows NT 10\.0; Win64; x64\)/);
  assert.match(bridge, /'User-Agent': DESKTOP_UA/);
});

test('سقف التحويلات بقى ٨ بدل ٥', () => {
  assert.equal(C.MAX_REDIRECTS, 8);
});
