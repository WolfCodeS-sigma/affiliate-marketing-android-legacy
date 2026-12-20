import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as core from '../src/wolf-compare-core.js';

/* البند ١ من دفعة ١٧ ديسمبر ٢٠٢٦: قراءة صفحة المنتج بتتبع تحويلات 301/302/303/307/308
   لحد ٥ تحويلات، عشان روابط الأفلييت المختصرة (link.amazon / amzn.to) تتقرا بدل ما ترجع
   `compare-read 302 link.amazon: HTTP 302`. */
const bridge = fs.readFileSync(new URL('../src/wolf-compare.js', import.meta.url), 'utf8');

function queue(list) {
  const calls = [];
  const get = async function (url) { calls.push(url); const r = list[Math.min(calls.length - 1, list.length - 1)]; return typeof r === 'function' ? r(url) : r; };
  get.calls = calls;
  return get;
}

test('302 من link.amazon بيتتبّع لحد صفحة المنتج', async () => {
  const get = queue([
    { status: 302, headers: { Location: 'https://www.amazon.eg/dp/B0CX95YDYS' }, text: '' },
    { status: 200, text: '<html>product</html>', url: 'https://www.amazon.eg/dp/B0CX95YDYS' }
  ]);
  const r = await core.readFollowingRedirects(get, 'https://link.amazon/abc');
  assert.equal(r.ok, true);
  assert.equal(r.status, 200);
  assert.equal(r.hops, 1);
  assert.equal(r.url, 'https://www.amazon.eg/dp/B0CX95YDYS');
  assert.match(r.text, /product/);
  assert.deepEqual(get.calls, ['https://link.amazon/abc', 'https://www.amazon.eg/dp/B0CX95YDYS']);
});

test('Location نسبي وبروتوكول نسبي بيتحوّلوا لرابط مطلق', () => {
  assert.equal(core.absoluteUrl('https://www.amazon.eg/x/y', '/dp/B01'), 'https://www.amazon.eg/dp/B01');
  assert.equal(core.absoluteUrl('https://link.amazon/x', '//www.amazon.eg/dp/B01'), 'https://www.amazon.eg/dp/B01');
  assert.equal(core.absoluteUrl('https://link.amazon/x', ''), '');
});

test('هيدر Location بيتقرا بأي حالة حروف', () => {
  assert.equal(core.headerValue({ Location: 'https://a.test/1' }, 'location'), 'https://a.test/1');
  assert.equal(core.headerValue({ location: ['https://a.test/2'] }, 'Location'), 'https://a.test/2');
  assert.equal(core.headerValue({ 'LOCATION': 'https://a.test/3' }, 'location'), 'https://a.test/3');
  assert.equal(core.headerValue({}, 'location'), '');
  assert.equal(core.headerValue(null, 'location'), '');
});

test('تمانية تحويلات بتشتغل، والتاسعة بترفض (السقف بقى ٨ في دفعة ٢٠ ديسمبر)', async () => {
  const chain = [];
  for (let i = 0; i < 8; i++) chain.push({ status: 301, headers: { Location: 'https://s.test/hop' + (i + 1) }, text: '' });
  chain.push({ status: 200, text: 'ok', url: 'https://s.test/hop8' });
  const ok = await core.readFollowingRedirects(queue(chain), 'https://s.test/start');
  assert.equal(ok.ok, true);
  assert.equal(ok.hops, 8);
  assert.equal(ok.url, 'https://s.test/hop8');

  const longChain = [];
  for (let i = 0; i < 9; i++) longChain.push({ status: 302, headers: { Location: 'https://s.test/deep' + (i + 1) }, text: '' });
  const bad = await core.readFollowingRedirects(queue(longChain), 'https://s.test/start');
  assert.equal(bad.ok, false);
  assert.equal(bad.hops, 8);
  assert.match(bad.error, /تحويلات/);
});

test('حلقة تحويل بتتوقف من غير ما تلف للأبد', async () => {
  const get = queue([
    { status: 302, headers: { Location: 'https://s.test/b' }, text: '' },
    { status: 302, headers: { Location: 'https://s.test/a' }, text: '' }
  ]);
  const r = await core.readFollowingRedirects(get, 'https://s.test/a');
  assert.equal(r.ok, false);
  assert.match(r.error, /حلقة تحويل/);
});

test('302 من غير وجهة بيقول السبب بدل «غير مقروء» غامض', async () => {
  const r = await core.readFollowingRedirects(queue([{ status: 302, headers: {}, text: '' }]), 'https://s.test/a');
  assert.equal(r.ok, false);
  assert.equal(r.status, 302);
  assert.match(r.error, /302/);
});

test('صفحة 404 أو مهلة شبكة بترجع سببها', async () => {
  const notFound = await core.readFollowingRedirects(queue([{ status: 404, text: 'nope' }]), 'https://s.test/a');
  assert.equal(notFound.ok, false);
  assert.equal(notFound.error, 'HTTP 404');
  const dead = await core.readFollowingRedirects(queue([{ status: 0, text: '', error: 'انتهت المهلة' }]), 'https://s.test/a');
  assert.equal(dead.ok, false);
  assert.equal(dead.error, 'انتهت المهلة');
});

test('الجسر بيستخدم التتبّع المركزي وحد أقصى ٨ تحويلات', () => {
  assert.match(bridge, /core\.readFollowingRedirects\(getOnce, url, \{ max: MAX_REDIRECTS \}\)/);
  assert.match(bridge, /const MAX_REDIRECTS = core\.MAX_REDIRECTS/);
  assert.equal(core.MAX_REDIRECTS, 8);
  assert.doesNotMatch(bridge, /redirect: 'manual'/);
});
