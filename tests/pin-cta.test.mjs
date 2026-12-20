import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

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

const src = [
  html.match(/var DETAILS_CTA_RE=[^\n]*\n/)[0],
  grab('dropSentences'), grab('stripPinCTA'), grab('polishText'), grab('capTags'),
  grab('capEmoji'), grab('countEmoji'), html.match(/var EMO_RE;[^\n]*\n/)[0],
  html.match(/var PRICE_RE=[^\n]*\n/)[0],
  html.match(/var NO_TAMM_RE=[^\n]*\n/)[0],
  html.match(/var HARD_PROMISE_RE=[^\n]*\n/)[0],
].join('\n');
const api = new Function(src + '\nreturn {stripPinCTA:stripPinCTA,polishText:polishText};')();

test('التعليق المثبت: الجملة اللي فيها «التفاصيل في التعليقات» بتتشال والباقي بيفضل', () => {
  const pin = 'الرف ستانلس بمستويين، وزنه ٣ كيلو، والتوصيل لكل المحافظات.\nكل التفاصيل في التعليقات.\nhttps://example.com/p/1';
  const out = api.stripPinCTA(pin);
  assert.ok(!/التفاصيل في التعليقات/.test(out));
  assert.match(out, /الرف ستانلس بمستويين/);
  assert.match(out, /https:\/\/example\.com\/p\/1/);
});

test('لو التعليق كله هو العبارة، بيتشال كله', () => {
  assert.equal(api.stripPinCTA('التفاصيل في التعليقات'), '');
  assert.equal(api.stripPinCTA('التفاصيل في التعليقات 👇'), '');
});

test('«التفاصيل في الردود» مسموحة، مش بتتشال', () => {
  const pin = 'افتح الردود (Replies) على التعليق وهتلاقي التفاصيل والرابط.';
  assert.equal(api.stripPinCTA(pin), pin);
});

test('الكابشن بيفضل فيه «التفاصيل في التعليقات» (الفلتر للتعليق بس)', () => {
  const caption = 'كلام الكابشن عن المنتج وفايدته.\nالتفاصيل في التعليقات.\n#a #b #c #d #e';
  const out = api.polishText(caption, { noPrice: true, tags: 5, emoji: 10 });
  assert.match(out, /التفاصيل في التعليقات/);
});

test('البرومبت بيمنع العبارة في التعليق المثبت ويوجّه لفتح الردود', () => {
  assert.match(html, /قاعدة التعليق المثبت: ممنوع فيه عبارة «التفاصيل في التعليقات»/);
  assert.match(html, /بدلها جملة قصيرة واحدة تطلب من القارئ يفتح الردود \(Replies\) على التعليق/);
  /* بند ٢٥٧ (١٧ ديسمبر ٢٠٢٦): التعليق الأول بقى بلا أي رابط نهائياً، والرابط في الرد */
  assert.match(html, /و\*\*بدون أي رابط نهائياً\*\*/);
});

test('الفلتر متطبق على التعليقات الأربعة وتعليق المنشور', () => {
  /* توجيه ١٧ ديسمبر ٢٠٢٦: فلتر الادعاء بالفحص بيتطبق على تعليقات المفروشات بس */
  assert.match(html, /\['fb','tt','ig','yt'\]\.forEach\(function\(k\)\{pin\[k\]=stripPinCTA\(P\(stripSysCounters\(isFurnPath\?stripInspectionClaims\(pin\[k\]\):pin\[k\]\),3\)\)\}\);/);
  assert.match(html, /pinned:stripPinCTA\(P\(o\.post_pinned,3\)\)/);
});
