import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* توجيه المستخدم ١٧ ديسمبر ٢٠٢٦ (٦:١٦ م): إزالة أو استبدال كل موضع للمعاينة في مسار المفروشات،
   والتحقق باختبارات الوحدة. المعنى المقصود هو «فحص/تجربة المنتج قبل الدفع»، مش كلمة «معاينة»
   اللي بتستخدم في واجهة الاستوديو بمعنى عرض الصورة. */
const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const INSPECT = /معاين/;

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
function grabVar(name) {
  const head = 'var ' + name + '=';
  const i = html.indexOf(head);
  assert.ok(i > -1, 'missing var ' + name);
  let j = i + head.length;
  while (j < html.length && html[j] !== '[' && html[j] !== '{') j++;
  const open = html[j], close = open === '[' ? ']' : '}';
  let d = 0;
  for (let k = j; k < html.length; k++) {
    if (html[k] === open) d++;
    else if (html[k] === close) { d--; if (!d) { const e = html.indexOf(';', k); return html.slice(i, e + 1); } }
  }
  throw new Error('unbalanced var ' + name);
}

test('كتل مسار المفروشات مفيهاش ولا موضع لكلمة «معاينة»', () => {
  const blocks = {
    INS_FURNITURE: grabVar('INS_FURNITURE'),
    TPL_SLOTS: grabVar('TPL_SLOTS'),
    FURN_SEG_NO_INVENT: html.match(/var FURN_SEG_NO_INVENT=[^\n]*\n/)[0],
    MODE_PROFILES: grabVar('MODE_PROFILES'),
    FURNITURE_DEPOSIT_TEMPLATES: grabVar('FURNITURE_DEPOSIT_TEMPLATES')
  };
  for (const [name, src] of Object.entries(blocks)) {
    assert.doesNotMatch(src, INSPECT, name + ' لسه فيه «معاينة»');
  }
});

test('تعليمات المفروشات بتمنع الوعد بالفحص قبل الدفع من غير ما تذكر الكلمة', () => {
  const furn = grabVar('INS_FURNITURE');
  assert.match(furn, /الدفع عند الاستلام متاح/);
  assert.match(furn, /ممنوع أي وعد بفحص المنتج أو تجربته قبل الدفع/);
});

test('فلتر الادعاء بيمسح الجملة ويسيب باقي النص زي ما هو', () => {
  const api = new Function([
    html.match(/var INSPECT_RE=[^\n]*\n/)[0],
    html.match(/function dropSentences\(t,re\)\{[\s\S]*?\n\}/)[0],
    grab('stripInspectionClaims'),
    'return stripInspectionClaims;'
  ].join('\n'))();
  const text = 'الشحن لكل المحافظات والدفع عند الاستلام. متاح معاينة عند الاستلام قبل الدفع. القطن مصري والتقفيل نضيف.';
  const out = api(text);
  assert.doesNotMatch(out, INSPECT);
  assert.match(out, /الشحن لكل المحافظات والدفع عند الاستلام/);
  assert.match(out, /القطن مصري والتقفيل نضيف/);
  assert.equal(api('الدفع عند الاستلام والشحن سريع.'), 'الدفع عند الاستلام والشحن سريع.');
  assert.equal(api(''), '');
  assert.equal(api(null), '');
  /* «تفحص» بتمسك مع «فحص» لأن الجملة نفس الادعاء */
  assert.equal(api('ممكن تفحص المنتج قبل الدفع').trim(), '');
  assert.equal(api('الفحص عند الاستلام متاح').trim(), '');
});

test('الفلتر متوصل على مخرجات المفروشات كلها وبس على مسار المفروشات', () => {
  assert.match(html, /var isFurnPath=effPtype\(mode\)==='furniture';/);
  assert.match(html, /var PcapRaw=function\(t,em\)\{return polishText\(isFurnPath\?stripInspectionClaims\(t\):t,/);
  assert.match(html, /\['fb','tt','ig','yt'\]\.forEach\(function\(k\)\{pin\[k\]=stripPinCTA\(P\(stripSysCounters\(isFurnPath\?stripInspectionClaims\(pin\[k\]\):pin\[k\]\),3\)\)\}\);/);
  assert.match(html, /var deposit=stripInspectionClaims\(rotatePick\(FURNITURE_DEPOSIT_TEMPLATES,'aff_deposit_idx'\)\);/);
  assert.match(html, /replies=replies\.map\(function\(x\)\{return \{question:x\.question,reply:P\(stripSysCounters\(isFurnPath\?stripInspectionClaims\(x\.reply\):x\.reply\),3\)\}\}\);/);
});
