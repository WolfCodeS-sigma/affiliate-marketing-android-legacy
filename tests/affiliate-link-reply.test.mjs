import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* البندان ٢٥٦ و٢٥٧ من دفعة ١٧ ديسمبر ٢٠٢٦:
   فصل حقل رابط الأفلييت للنشر عن رابط التحليل، وفصل «التعليق الأول» عن «الرد على التعليق». */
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

function makeApi(storeValue) {
  const mem = { idx: storeValue == null ? 0 : storeValue };
  const store = { get: (k, d) => (mem[k] == null ? d : mem[k]), set: (k, v) => { mem[k] = v; return true; } };
  const src = [
    html.match(/var AFFILIATE_LINK_CTAS=\[[\s\S]*?\n\];\n/)[0],
    html.match(/var AFF_DISCLOSURE=[^\n]*\n/)[0],
    grab('rotatePick'), grab('affiliateCtaLine'), grab('affiliateReplyText'), grab('affiliateOffersReplyText'),
    'return {AFFILIATE_LINK_CTAS,AFF_DISCLOSURE,rotatePick,affiliateCtaLine,affiliateReplyText,affiliateOffersReplyText};'
  ].join('\n');
  return new Function('store', src)(store);
}

const api = makeApi();

test('قاموس الرد فيه ٦ جمل سعر/خصم جاهزة', () => {
  assert.equal(api.AFFILIATE_LINK_CTAS.length, 6);
  api.AFFILIATE_LINK_CTAS.forEach((line) => assert.match(line, /👇$/));
  assert.match(api.AFF_DISCLOSURE, /عمولة/);
});

test('الرد = جملة السعر + الرابط + سطر الإفصاح، وبس', () => {
  const out = api.affiliateReplyText('https://amzn.to/abc', 'السعر الحالي داخل الرابط 👇');
  const lines = out.split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0], 'السعر الحالي داخل الرابط 👇');
  assert.equal(lines[1], 'https://amzn.to/abc');
  assert.match(lines[2], /الإفصاح/);
  assert.doesNotMatch(out, /التفاصيل في التعليقات/);
});

test('مفيش رابط نشر = رد فاضي (مفيش رابط بديل ولا رابط تحليل)', () => {
  assert.equal(api.affiliateReplyText(''), '');
  assert.equal(api.affiliateReplyText('   '), '');
});

test('التناوب بيغيّر الجملة من حملة للتانية ويلف على القاموس كله', () => {
  const a = makeApi();
  const first = a.affiliateReplyText('https://x.test/1');
  const second = a.affiliateReplyText('https://x.test/1');
  assert.notEqual(first.split('\n')[0], second.split('\n')[0], 'نفس الجملة اتكررت مرتين ورا بعض');
  const seen = new Set();
  for (let i = 0; i < 6; i++) seen.add(a.affiliateReplyText('https://x.test/1').split('\n')[0]);
  assert.equal(seen.size, 6, 'القاموس مش بيلف على الست جمل');
});

test('وضع التوصية المشروطة: اسم كل عرض + سعره + رابط الأفلييت المختصر + الإفصاح', () => {
  const out = api.affiliateOffersReplyText([
    { name: 'أمازون مصر', title: 'خلاط ٧٠٠ واط', price: '1750', link: 'https://amzn.to/a' },
    { name: 'نون', price: '1900', link: 'https://noon.test/b' },
    { name: 'جوميا', link: '' }
  ], 'شوف السعر من الرابط 👇');
  const lines = out.split('\n');
  assert.equal(lines[0], 'شوف السعر من الرابط 👇');
  assert.equal(lines[1], 'أمازون مصر — خلاط ٧٠٠ واط — 1750 جنيه: https://amzn.to/a');
  assert.equal(lines[2], 'نون — 1900 جنيه: https://noon.test/b');
  assert.match(lines[3], /الإفصاح/);
  assert.equal(lines.length, 4, 'العرض اللي بلا رابط اتحسب');
  assert.equal(api.affiliateOffersReplyText([{ name: 'نون', link: '' }]), '');
  /* الرد المفرد بياخد السعر كسطر إضافي لما يتوفر */
  const one = api.affiliateReplyText('https://amzn.to/z', 'السعر 👇', '1500');
  assert.equal(one.split('\n').length, 4);
  assert.match(one, /1500/);
});

test('خانة رابط النشر منفصلة عن خانة التحليل في الوضعين', () => {
  /* الوضع الفردي: الاسم/الرابط للتحليل في in-product، ورابط النشر في in-aff بس */
  assert.match(html, /id="in-product-label"/);
  assert.match(html, /id="in-product-hint"/);
  assert.match(html, /رابط الأفلييت المختصر للنشر \(اختياري\)/);
  /* المقارنة: حقل رابط أفلييت مستقل جوه كارت كل عرض، بعيد عن رابط صفحة العرض */
  assert.match(html, /function cmpAffRow\(index,offer\)\{/);
  assert.match(html, /data-cmp-aff="/);
  assert.match(html, /رابط صفحة العرض للتحليل: /);
  assert.match(html, /function cmpPickedAffLink\(\)\{/);
  /* المحتوى بياخد رابط النشر من العرض المختار أو الخانة العامة، مش من رابط التحليل */
  assert.match(html, /var affPicked=\(analysisMode==='single'\|\|condRun\)\?'':cmpPickedAffLink\(\);/);
  assert.match(html, /var aff=affPicked\|\|\$\('#in-aff'\)\.value\.trim\(\);/);
  /* كابشن المقارنة السريع بقى من غير رابط خالص (قرار المستخدم ١٨ ديسمبر ٢٠٢٦)، فما بقاش فيه
     متغير link يتاخد من رابط صفحة العرض ولا من غيره */
  assert.match(html, /buildCaption\(\{offer:row\.offer,notices:notices,reason:reason,previous:prev\}\)/);
  assert.equal(/buildCaption\(\{[^}]*link:/.test(html), false, 'مفيش رابط بيتنقل لكابشن المقارنة');
});

test('التعليق الأول بلا روابط والرد بيتبني في الكود', () => {
  assert.match(html, /var isAffReply=\(mode!=='single'\)\|\|effPtype\(mode\)==='affiliate';/);
  assert.match(html, /var pin=\{fb:isAffReply\?fillNo\(r\.fb_pinned\):fill\(r\.fb_pinned\)/);
  assert.match(html, /else if\(isAffReply\)\{/);
  assert.match(html, /else pinReply=affiliateReplyText\(link,null,/);
  assert.match(html, /السعر \+ الرابط \+ الإفصاح/);
});
