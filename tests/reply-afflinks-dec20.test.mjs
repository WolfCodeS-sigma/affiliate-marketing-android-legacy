import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* بند ١ من دفعة ٢٠ ديسمبر (اختبار الهاتف على 20b):
   صندوق «الرد على التعليق» فاضي والردود المقترحة بتاخد روابط التحليل الطويلة بدل روابط الأفلييت المختصرة.
   الإصلاح: روابط الأفلييت لكل عرض بتتحفظ بمفتاح العرض وبتترجع بعد أي مقارنة، والرد بيتولد من مصدر واحد
   (اسم + سعر + رابط مختصر + إفصاح)، والردود المقترحة بتاخد الرابط المختصر. */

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
const line = (re) => { const m = html.match(re); assert.ok(m, 'missing ' + re); return m[0]; };

function linkApi() {
  const storeMap = {};
  const store = { get: (k, d) => (k in storeMap ? storeMap[k] : d), set: (k, v) => { storeMap[k] = v; return true } };
  const src = [
    'var AFF_LINK_STORE="aff_offer_links";',
    'var store=__store;',
    'var PLAT={amazon:"أمازون مصر",noon:"نون",jumia:"جوميا"};',
    'var CMP={last:null};',
    'var CMP_COND_MAX=4;',
    'function cmpFresh(){return !!CMP.last}',
    grab('cmpReadableRows'),
    grab('affLinkKeyOf'), grab('affLinkSaved'), grab('saveOfferAffLink'), grab('restoreOfferAffLinks'),
    grab('cmpReplyOffers'), grab('cmpFirstAffLink'),
    'return {affLinkKeyOf,affLinkSaved,saveOfferAffLink,restoreOfferAffLinks,cmpReplyOffers,cmpFirstAffLink,CMP};'
  ].join('\n');
  const api = new Function('__store', src)(store);
  return { api, storeMap };
}

const ROWS = [
  { offer: { store: 'amazon', storeName: 'أمازون مصر', title: 'خلاط ٧٠٠ واط', price: 1750, url: 'https://www.amazon.eg/dp/B1' } },
  { offer: { store: 'jumia', storeName: 'جوميا', title: 'خلاط ٥٠٠ واط', price: 1500, url: 'https://www.jumia.com.eg/x.html' } },
  { offer: { store: 'noon', storeName: 'نون', title: 'غير مقروء', error: 'HTTP 503', url: 'https://www.noon.com/egypt-ar/x/p/' } }
];

test('مفتاح العرض ثابت من المتجر ورابط الصفحة', () => {
  const { api } = linkApi();
  assert.equal(api.affLinkKeyOf(ROWS[0].offer), 'amazon|https://www.amazon.eg/dp/B1');
  assert.equal(api.affLinkKeyOf({ store: 'amazon', title: 'بدون رابط' }), 'amazon|بدون رابط');
});

test('روابط الأفلييت بتتحفظ بمفتاح العرض وبتترجع بعد إعادة المقارنة', () => {
  const { api, storeMap } = linkApi();
  api.saveOfferAffLink(ROWS[0].offer, 'https://amzn.to/short1');
  assert.equal(storeMap.aff_offer_links['amazon|https://www.amazon.eg/dp/B1'], 'https://amzn.to/short1');
  /* إعادة مقارنة = كائنات عروض جديدة بنفس المتجر والرابط، من غير affLink */
  const fresh = [
    { store: 'amazon', title: 'خلاط ٧٠٠ واط', url: 'https://www.amazon.eg/dp/B1' },
    { store: 'jumia', title: 'خلاط ٥٠٠ واط', url: 'https://www.jumia.com.eg/x.html' }
  ];
  const hit = api.restoreOfferAffLinks(fresh);
  assert.equal(hit, 1);
  assert.equal(fresh[0].affLink, 'https://amzn.to/short1');
  assert.equal(fresh[1].affLink, undefined, 'العرض اللي مالوش رابط محفوظ بيفضل زي ما هو');
});

test('الرابط المحفوظ ما بيكتبش فوق رابط كتبه المستخدم دلوقتي', () => {
  const { api } = linkApi();
  api.saveOfferAffLink(ROWS[0].offer, 'https://amzn.to/old');
  const fresh = [{ store: 'amazon', url: 'https://www.amazon.eg/dp/B1', affLink: 'https://amzn.to/new' }];
  api.restoreOfferAffLinks(fresh);
  assert.equal(fresh[0].affLink, 'https://amzn.to/new');
});

test('cmpReplyOffers: اسم + عنوان + سعر + رابط مختصر لكل عرض مقروء عنده رابط', () => {
  const { api } = linkApi();
  const rows = [
    { offer: { store: 'amazon', storeName: 'أمازون مصر', title: 'خلاط ٧٠٠ واط', price: 1750, affLink: 'https://amzn.to/a' } },
    { offer: { store: 'jumia', storeName: 'جوميا', title: 'خلاط ٥٠٠ واط', price: 1500, affLink: '' } },
    { offer: { store: 'noon', storeName: 'نون', title: 'x', error: 'HTTP 503', affLink: 'https://noon.test/z' } }
  ];
  api.CMP.last = { rows: rows };
  const out = api.cmpReplyOffers();
  assert.equal(out.length, 1, 'العرض اللي بلا رابط والعرض اللي فيه خطأ مش داخلين');
  assert.deepEqual(out[0], { name: 'أمازون مصر', title: 'خلاط ٧٠٠ واط', price: '1750', link: 'https://amzn.to/a' });
  assert.equal(api.cmpFirstAffLink(), 'https://amzn.to/a');
});

test('cmpSetAffLink بيحفظ الرابط في التخزين كمان', () => {
  const { api, storeMap } = linkApi();
  api.CMP.last = { rows: ROWS };
  const cmpSetAffLink = new Function('CMP', 'store', 'affLinkKeyOf', 'AFF_LINK_STORE',
    'var PLAT={};' + grab('affLinkSaved') + grab('saveOfferAffLink') + grab('cmpSetAffLink') + '\nreturn cmpSetAffLink;')(
    api.CMP, { get: (k, d) => (k in storeMap ? storeMap[k] : d), set: (k, v) => { storeMap[k] = v; return true } },
    api.affLinkKeyOf, 'aff_offer_links'
  );
  cmpSetAffLink(0, 'https://amzn.to/saved');
  assert.equal(api.CMP.last.rows[0].offer.affLink, 'https://amzn.to/saved');
  assert.equal(storeMap.aff_offer_links['amazon|https://www.amazon.eg/dp/B1'], 'https://amzn.to/saved');
});

test('analyze بيبني الرد من cmpReplyOffers (أسعار + روابط مختصرة + إفصاح)', () => {
  assert.match(html, /pinReply=affiliateOffersReplyText\(cmpReplyOffers\(\)\);/);
  assert.match(html, /if\(!pinReply\)pinReply=affiliateReplyText\(link\);/);
});

test('الردود المقترحة بتاخد رابط الأفلييت المختصر مش رابط التحليل الطويل', () => {
  assert.match(html, /var replyLink=link\|\|\(condRun\?cmpFirstAffLink\(\):''\);/);
  assert.match(html, /if\(replyLinkIsUrl&&replyLink&&t\.indexOf\(replyLink\)<0\)t\+='\\n'\+replyLink;/);
});

test('إعادة المقارنة بترجع روابط الأفلييت المحفوظة قبل الرسم', () => {
  assert.match(html, /restoreOfferAffLinks\(offers\);\s*\n\s*var score=window\.WOLF_COMPARE\.scoreOffers\(offers\);/);
});
