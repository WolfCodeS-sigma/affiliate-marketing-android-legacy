/* بند ١ في 20g (٢٠ ديسمبر ٢٠٢٦): «unknown protocol: intent».
   أمازون على أندرويد بترجّع تحويلة intent://…؛ لازم تتحوّل لرابط http(s) قبل أي طلب. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../src/wolf-compare-core.js';

const bridge = fs.readFileSync(new URL('../src/wolf-compare.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

const INTENT = 'intent://www.amazon.eg/dp/B0ABCDEFGH#Intent;scheme=https;package=com.amazon.mShop.android.shopping;S.browser_fallback_url=https%3A%2F%2Fwww.amazon.eg%2Fdp%2FB0ABCDEFGH%3Ftag%3Dx;end';

test('intent:// بيتحوّل للبديل المفكوك (S.browser_fallback_url)', () => {
  assert.equal(C.intentFallbackTarget(INTENT), 'https://www.amazon.eg/dp/B0ABCDEFGH?tag=x');
});

test('من غير بديل: scheme + host + path، والافتراضي https', () => {
  assert.equal(C.intentFallbackTarget('intent://www.amazon.eg/dp/B0ABCDEFGH#Intent;scheme=https;end'), 'https://www.amazon.eg/dp/B0ABCDEFGH');
  assert.equal(C.intentFallbackTarget('intent://www.amazon.eg/dp/B0ABCDEFGH#Intent;package=x;end'), 'https://www.amazon.eg/dp/B0ABCDEFGH');
  /* بروتوكول غير http(s) في scheme مابيتستخدمش */
  assert.equal(C.intentFallbackTarget('intent://x/y#Intent;scheme=market;end'), 'https://x/y');
});

test('httpTarget: http(s) بس، وintent لبديله، وأي بروتوكول تاني بيترفض', () => {
  assert.equal(C.httpTarget(INTENT), 'https://www.amazon.eg/dp/B0ABCDEFGH?tag=x');
  assert.equal(C.httpTarget('https://amzn.to/3abc'), 'https://amzn.to/3abc');
  assert.equal(C.httpTarget('market://details?id=x'), '');
  assert.equal(C.httpTarget('javascript:alert(1)'), '');
  assert.equal(C.httpTarget(''), '');
});

test('تتبّع التحويلات بيتعامل مع Location بـintent ويكمّل للبديل', async () => {
  const queue = [
    { status: 302, headers: { Location: INTENT }, text: '' },
    { status: 200, text: '<html>منتج</html>', url: 'https://www.amazon.eg/dp/B0ABCDEFGH?tag=x' },
  ];
  let i = 0;
  const getOnce = async () => queue[Math.min(i++, queue.length - 1)];
  const r = await C.readFollowingRedirects(getOnce, 'https://link.amazon.eg/x');
  assert.equal(r.ok, true);
  assert.equal(r.url, 'https://www.amazon.eg/dp/B0ABCDEFGH?tag=x');
  assert.equal(r.hops, 1);
});

test('Location ببروتوكول غير مدعوم بترجع سببها بدل ما تكسر', async () => {
  const getOnce = async () => ({ status: 302, headers: { Location: 'market://details?id=x' }, text: '' });
  const r = await C.readFollowingRedirects(getOnce, 'https://link.amazon.eg/x');
  assert.equal(r.ok, false);
  assert.match(r.error, /بروتوكول غير مدعوم/);
});

test('رابط intent من البداية بيتطلب ببديله', async () => {
  let asked = '';
  const getOnce = async (u) => { asked = u; return { status: 200, text: 'ok', url: u }; };
  const r = await C.readFollowingRedirects(getOnce, INTENT);
  assert.equal(r.ok, true);
  assert.equal(asked, 'https://www.amazon.eg/dp/B0ABCDEFGH?tag=x');
});

test('الجسر: التحويلات الناعمة وfetchPage بيمروا على httpTarget', () => {
  assert.match(bridge, /const next = core\.httpTarget\(core\.redirectTargetFromHtml\(cur\.text, cur\.url\)\);/);
  assert.match(bridge, /if \(!\/\^https\?:\\\/\\\/\/i\.test\(String\(url \|\| ''\)\.trim\(\)\)\) \{/);
});

test('مفتاح السلة بيستخدم الرابط النهائي كمان، والصور بتتحفظ بالمفتاحين', () => {
  assert.match(html, /c\.keyResolved=offerKeyOf\(\{offer:\{store:o\.store,url:String\(\(r\.page&&r\.page\.url\)\|\|r\.readUrl\|\|url\)\}\}\);/);
  assert.match(html, /return offerPullImages\(urls,\[key,String\(c\.keyResolved\|\|''\)\],\{pageUrl:String\(c\.url\|\|''\)\}\)/);
  assert.match(html, /function offerPullImages\(urls,keys,opts\)\{/);
  assert.match(html, /if\(out\[i\]\.key===k\|\|\(ka&&out\[i\]\.key===ka\)\)\{slot=out\[i\];break\}/);
});
