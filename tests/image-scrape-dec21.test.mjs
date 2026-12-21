import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../src/wolf-compare-core.js';

/* ٢١ ديسمبر ٢٠٢٦ (دفعة 21a، المهمة ٣): سد فجوة ٢٥٪ في سحب الصور.
   - استخراج أوسع: colorImages / imageGalleryData / altImages / landingImage / og:image / data-src / srcset
     وروابط noon/jumia المباشرة، وروابط //host بتتظبط لـhttps.
   - تنزيل على شبكة أندرويد مع Referer المتجر + تتبّع تحويل الصورة + محاولة تانية على الحالات العابرة.
   - تسجيل سبب الفشل الحقيقي (HTTP أو 0 matches) في سجل التطبيق. */

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const bridge = fs.readFileSync(new URL('../src/wolf-compare.js', import.meta.url), 'utf8');

const PAGE = 'https://www.amazon.eg/dp/B0ABCDEFGH';

test('colorImages: hiRes وlarge وmainUrl بيتسحبوا من بلوك JSON', () => {
  const page = `<html><script>var data = {"colorImages":{"initial":[{"hiRes":"https://m.media-amazon.com/images/I/AAA._SL1500_.jpg","large":"https://m.media-amazon.com/images/I/BBB._SL800_.jpg","mainUrl":"https://m.media-amazon.com/images/I/CCC.jpg"}]}};</script></html>`;
  const out = C.imageUrlsFromHtml(page, PAGE);
  assert.ok(out.some((u) => u.includes('AAA')), JSON.stringify(out));
  assert.ok(out.some((u) => u.includes('BBB')));
  assert.ok(out.some((u) => u.includes('CCC')));
  /* الترقية للنسخة الكبيرة */
  assert.ok(out.every((u) => !/\._[A-Za-z0-9_,]+_\./.test(u)), 'روابط hiRes من غير لاحقة الحجم');
});

test('imageGalleryData وaltImages بيتسحبوا', () => {
  const page = `<script>window.__G = {"imageGalleryData":[{"mainUrl":"https://m.media-amazon.com/images/I/GAL1.jpg"}]};
  "altImages":[{"large":"https://m.media-amazon.com/images/I/ALT1.jpg"}]</script>`;
  const out = C.imageUrlsFromHtml(page, PAGE);
  assert.ok(out.some((u) => u.includes('GAL1')), JSON.stringify(out));
  assert.ok(out.some((u) => u.includes('ALT1')));
});

test('الروابط النسبية // بتتظبط لـhttps', () => {
  const page = `<img id="landingImage" src="//m.media-amazon.com/images/I/PROTO.jpg" data-old-hires="//m.media-amazon.com/images/I/OLDH.jpg">`;
  const out = C.imageUrlsFromHtml(page, PAGE);
  assert.ok(out.includes('https://m.media-amazon.com/images/I/PROTO.jpg'), JSON.stringify(out));
  assert.ok(out.includes('https://m.media-amazon.com/images/I/OLDH.jpg'));
  assert.ok(out.every((u) => u.startsWith('https://')));
});

test('نون وجوميا: data-src وsrcset وروابط CDN المباشرة', () => {
  const noon = `<img data-src="https://f.nooncdn.com/p/pzsku/ABC123/45/_/1700000000/abc.jpg" src="data:image/gif;base64,R0lGOD">`;
  const noonOut = C.imageUrlsFromHtml(noon, 'https://www.noon.com/egypt-ar/p/xyz');
  assert.ok(noonOut.some((u) => u.includes('f.nooncdn.com')), JSON.stringify(noonOut));

  const jumia = `<img srcset="https://eg.jumia.is/unsafe/fit-in/300x300/filters:fill(white)/product/11/223344/1.jpg 300w, https://eg.jumia.is/unsafe/fit-in/680x680/product/11/223344/1.jpg 680w">`;
  const jumiaOut = C.imageUrlsFromHtml(jumia, 'https://www.jumia.com.eg/p/1');
  assert.ok(jumiaOut.some((u) => u.includes('jumia.is')), JSON.stringify(jumiaOut));
});

test('og:image وترقيم المصغّرات زي الأول، والتكرار بيتشال', () => {
  const page = `<meta property="og:image" content="https://m.media-amazon.com/images/I/OG._AC_.jpg">
  <img src="https://m.media-amazon.com/images/I/OG._AC_SX38_.jpg">
  <img src="https://m.media-amazon.com/images/I/TH1._SS40_.jpg">`;
  const out = C.imageUrlsFromHtml(page, PAGE);
  /* og:image والمصغّرة بترقوا لنفس النسخة الكبيرة، فالتكرار بيتشال */
  assert.ok(out.includes('https://m.media-amazon.com/images/I/OG.jpg'), JSON.stringify(out));
  assert.ok(out.includes('https://m.media-amazon.com/images/I/TH1.jpg'));
  assert.equal(new Set(out).size, out.length, 'مفيش تكرار');
  assert.ok(out.length <= 12, 'السقف الافتراضي ١٢');
});

test('صور مش منتجات مابتدخلش (أيقونات وSVG وdata:)', () => {
  const page = `<img src="/gp/ui/icon.png"><img src="data:image/png;base64,AAAA"><img src="https://example.com/logo.svg">`;
  assert.deepEqual(C.imageUrlsFromHtml(page, PAGE), []);
});

test('ريفزر المتجر: أصل صفحة المنتج من غير www', () => {
  assert.equal(C.storeReferer('https://www.amazon.eg/dp/B0ABCDEFGH'), 'https://amazon.eg');
  assert.equal(C.storeReferer('https://www.amazon.co.uk/dp/X'), 'https://amazon.co.uk');
  assert.equal(C.storeReferer('https://www.noon.com/egypt-ar/p/x'), 'https://noon.com');
  assert.equal(C.storeReferer('https://www.jumia.com.eg/p/1'), 'https://jumia.com.eg');
  assert.equal(C.storeReferer(''), '');
  assert.equal(C.storeReferer('intent://x'), '');
});

test('الحالات العابرة: انقطاع و429 و5xx تستاهل محاولة تانية، و403 و404 لأ', () => {
  [0, 408, 429, 500, 502, 503, 504].forEach((s) => assert.equal(C.isTransientImageStatus(s), true, 'transient ' + s));
  [200, 301, 403, 404, 410].forEach((s) => assert.equal(C.isTransientImageStatus(s), false, 'not transient ' + s));
});

/* ---------- التنزيل على شبكة أندرويد ---------- */

/* wolf-compare.js بيكتب على window وقت التحميل (جسر المتصفح)، فبنحضّره قبل الاستيراد */
globalThis.window = globalThis.window || {};
const mod = await import('../src/wolf-compare.js');

test('التنزيل بيمرّر Referer المتجر ويستخدم الشبكة الأصلية', async () => {
  const calls = [];
  const http = async (cfg) => {
    calls.push(cfg);
    return { status: 200, headers: { 'Content-Type': 'image/jpeg' }, data: 'QUJD' };
  };
  const r = await mod.downloadImage('https://m.media-amazon.com/images/I/A.jpg', { http, pageUrl: 'https://www.amazon.eg/dp/B0ABCDEFGH' });
  assert.equal(r.ok, true);
  assert.equal(r.base64, 'QUJD');
  assert.equal(r.mimeType, 'image/jpeg');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers.Referer, 'https://amazon.eg');
  assert.equal(calls[0].responseType, 'blob');
});

test('محاولة تانية واحدة على 503 وبعدها نجاح', async () => {
  let n = 0;
  const http = async () => {
    n++;
    if (n === 1) return { status: 503, headers: {}, data: '' };
    return { status: 200, headers: { 'content-type': 'image/webp' }, data: 'QUJDRA==' };
  };
  const r = await mod.downloadImage('https://f.nooncdn.com/p/x.webp', { http, pageUrl: 'https://www.noon.com/egypt-ar/p/x' });
  assert.equal(r.ok, true);
  assert.equal(r.attempts, 2);
  assert.equal(r.mimeType, 'image/webp');
  assert.equal(n, 2);
});

test('403 مابيتعادش (مش حالة عابرة) والفشل بيرجّع السبب', async () => {
  let n = 0;
  const http = async () => { n++; return { status: 403, headers: {}, data: '' }; };
  const r = await mod.downloadImage('https://m.media-amazon.com/images/I/A.jpg', { http, pageUrl: 'https://www.amazon.eg/dp/X' });
  assert.equal(r.ok, false);
  assert.equal(r.status, 403);
  assert.equal(r.attempts, 1);
  assert.equal(r.error, 'HTTP 403');
  assert.equal(n, 1);
});

test('تحويلة الصورة بتتتبع مرة واحدة على Location', async () => {
  const seen = [];
  const http = async (cfg) => {
    seen.push(cfg.url);
    if (seen.length === 1) return { status: 302, headers: { Location: 'https://m.media-amazon.com/images/I/NEW.jpg' }, data: '' };
    return { status: 200, headers: { 'content-type': 'image/jpeg' }, data: 'QUJD' };
  };
  const r = await mod.downloadImage('https://m.media-amazon.com/images/I/OLD.jpg', { http, pageUrl: 'https://www.amazon.eg/dp/X' });
  assert.equal(r.ok, true);
  assert.equal(seen.length, 2);
  assert.ok(seen[1].includes('NEW.jpg'));
});

test('من غير شبكة أندرويد (متصفح) بيرجّع downloader-unavailable', async () => {
  const r = await mod.downloadImage('https://m.media-amazon.com/images/I/A.jpg', { http: null });
  assert.equal(r.ok, false);
  assert.equal(r.error, 'downloader-unavailable');
});

/* ---------- الوصل في التطبيق ---------- */

test('التطبيق بيستخدم downloadImage على أندرويد وبيسجل سبب فشل كل صورة', () => {
  const i = html.indexOf('function offerPullImages(');
  const body = html.slice(i, html.indexOf('/* المنتج الفردي', i));
  assert.match(body, /typeof window\.WOLF_COMPARE\.downloadImage==='function'/);
  assert.match(body, /window\.WOLF_COMPARE\.downloadImage\(u,\{pageUrl:pageUrl\|\|u\}\)/);
  assert.match(body, /logEvent\('error','صورة '\+\(n\+1\)\+' من '\+list\.length\+' مش اتزلت: '/);
  assert.match(body, /'image-scrape '\+imageHostOf\(u\)/);
  /* المسار الاحتياطي في المتصفح زي ما هو */
  assert.match(body, /fetch\(u,\{mode:'cors',credentials:'omit'\}\)/);
});

test('جسر القراءة بيسجل 0 matches في السجل بالسبب', () => {
  assert.match(bridge, /if \(!images\.length\) logImageFailure\(page\.url \|\| url, '0 matches in HTML \(' \+ String\(page\.text \|\| ''\)\.length \+ ' حرف\)', page\.status\);/);
  assert.match(bridge, /window\.logEvent\('error', 'صور المنتج: ' \+ why, 'image-scrape ' \+ \(status \|\| 0\) \+ ' ' \+ host\)/);
  /* الرابط الكامل ما بيتكتبش في السجل */
  assert.match(bridge, /const host = logHostOf\(url\);/);
  assert.equal(/logEvent\('error'[^\n]*\+\s*url\b/.test(bridge), false, 'مفيش رابط كامل في السجل');
});

test('رابط صفحة المنتج بيتمرر للتنزيل (Referer صح) من المسارين', () => {
  assert.match(html, /offerPullImages\(r\.images,keys,\{pageUrl:String\(\(r\.page&&r\.page\.url\)\|\|r\.readUrl\|\|url\)\}\)/);
  assert.match(html, /offerPullImages\(urls,\[key,String\(c\.keyResolved\|\|''\)\],\{pageUrl:String\(c\.url\|\|''\)\}\)/);
});
