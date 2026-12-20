import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as core from '../src/wolf-compare-core.js';

/* البند ٨ من دفعة ١٦ ديسمبر ٢٠٢٦: قراءة روابط الأفلييت المختصرة (amzn.to / eg.amzn.to)
   بتتبّع تحويلات، واستخراج ASIN، وبناء رابط قراءة نظيف — مع الاحتفاظ بالرابط الأصلي للنشر. */
const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const bridge = fs.readFileSync(new URL('../src/wolf-compare.js', import.meta.url), 'utf8');

test('استخراج ASIN من كل أشكال رابط أمازون', () => {
  assert.equal(core.amazonAsin('https://www.amazon.eg/dp/B0CX95YDYS'), 'B0CX95YDYS');
  assert.equal(core.amazonAsin('https://www.amazon.eg/dp/B0CX95YDYS/ref=sr_1_1?keywords=x'), 'B0CX95YDYS');
  assert.equal(core.amazonAsin('https://www.amazon.com/gp/product/B0BTJ9WHL9'), 'B0BTJ9WHL9');
  assert.equal(core.amazonAsin('https://www.amazon.eg/ASIN/B0CX96X456'), 'B0CX96X456');
  assert.equal(core.amazonAsin('https://www.amazon.eg/s?k=bedding&asin=B0CX95YDYS'), 'B0CX95YDYS');
  assert.equal(core.amazonAsin('https://www.amazon.eg/dp/b0cx95ydys'), 'B0CX95YDYS');
  assert.equal(core.amazonAsin('https://www.amazon.eg/s?k=bedding'), null);
  assert.equal(core.amazonAsin(''), null);
});

test('الروابط المختصرة بتتعرف', () => {
  assert.equal(core.isAmazonShortUrl('https://amzn.to/3XYZabc'), true);
  assert.equal(core.isAmazonShortUrl('https://eg.amzn.to/3XYZabc'), true);
  assert.equal(core.isAmazonShortUrl('https://a.co/d/abc123'), true);
  assert.equal(core.isAmazonShortUrl('https://www.amazon.eg/dp/B0CX95YDYS'), false);
  assert.equal(core.isAmazonShortUrl('https://www.noon.com/egypt-ar/p/x'), false);
});

test('رابط القراءة النظيف: نفس الدومين و/dp/ASIN بس', () => {
  assert.equal(core.amazonReadUrl('https://www.amazon.eg/dp/B0CX95YDYS/ref=sr_1_1?keywords=x'), 'https://www.amazon.eg/dp/B0CX95YDYS');
  assert.equal(core.amazonReadUrl('https://amzn.to/3XYZabc', 'B0CX95YDYS'), 'https://www.amazon.eg/dp/B0CX95YDYS');
  assert.equal(core.amazonReadUrl('https://www.amazon.com/dp/B0BTJ9WHL9'), 'https://www.amazon.com/dp/B0BTJ9WHL9');
  assert.equal(core.amazonReadUrl('https://amzn.to/3XYZabc'), null);
});

test('ASIN من الصفحة نفسها: canonical الأول وبعده data-asin', () => {
  const canonical = '<html><head><link rel="canonical" href="https://www.amazon.eg/dp/B0CX95YDYS/ref=x"></head><body></body></html>';
  assert.equal(core.amazonAsinFromHtml(canonical), 'B0CX95YDYS');
  const dp = '<html><body><div id="dp" data-asin="B0BTJ9WHL9"></div></body></html>';
  assert.equal(core.amazonAsinFromHtml(dp), 'B0BTJ9WHL9');
  assert.equal(core.amazonAsinFromHtml('<html><body>no product</body></html>'), null);
});

test('جسر القراءة: يوزر إيجنت متصفح قياسي + تتبّع تحويلات (دفعة ٢٠ ديسمبر ٢٠٢٦)', () => {
  /* القرار الجديد: متصفح سطح مكتب قياسي، لأن صفحات الأفلييت الوسيطة بترد على الموبايل بتحويل مبسّط */
  assert.match(bridge, /const DESKTOP_UA = 'Mozilla\/5\.0 \(Windows NT 10\.0; Win64; x64\) AppleWebKit\/537\.36/);
  assert.match(bridge, /'User-Agent': DESKTOP_UA/);
  assert.match(bridge, /const MAX_REDIRECTS = core\.MAX_REDIRECTS;/);
  assert.match(bridge, /async function resolveShortLink\(url\)/);
  assert.match(bridge, /if \(core\.isAmazonShortUrl\(url\)\)/);
  assert.match(bridge, /const offer = core\.readOffer\(page\.text, url, options \|\| \{\}\);/);
  assert.match(bridge, /if \(offer\) offer\.readUrl = readUrlUsed;/);
});

test('الرابط الأصلي بيفضل هو اللي بيتحفظ وبيتنشر، والقراءة بتروح للنظيف', () => {
  /* العرض بياخد url الأصلي (اللي المستخدم كتبه) — عشان الرد ينشر نفس رابط الأفلييت */
  assert.match(bridge, /return \{ url: url, readUrl: readUrlUsed, ok: true, offer: offer, page: page, images: images, softHops: soft\.hops \};/);
  assert.match(bridge, /resolveShortLink: resolveShortLink,/);
});
