import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* البندان ٦ و٧ من دفعة ١٦ ديسمبر ٢٠٢٦:
   ٦) التعليق الأول والرد على التعليق مربعين مستقلين تماماً، كل واحد بزر نسخ مستقل، والرد مخفي في المفروشات.
   ٧) مفيش رابط صفحة التحليل في التعليق ولا الرد، ومفيش سطر إفصاح عن العمولة لما خانة الرابط فاضية. */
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

const api = new Function([
  grab('dropSentences'),
  html.match(/var DETAILS_CTA_RE=[^\n]*\n/)[0],
  html.match(/var DISCLOSURE_RE=[^\n]*\n/)[0],
  grab('stripPinCTA'), grab('stripDisclosure'), grab('distinctReply'),
].join('\n') + '\nreturn {stripPinCTA:stripPinCTA,stripDisclosure:stripDisclosure,distinctReply:distinctReply};')();

/* ---------- ٦) مربعين مستقلين ---------- */
test('التعليق الأول والرد كروت منفصلة، كل واحد بزر نسخ مستقل', () => {
  const pin = grab('pinCard');
  const reply = grab('replyCard');
  assert.match(pin, /data-box="comment"/);
  assert.match(reply, /data-box="reply"/);
  assert.match(pin, /data-copy-for="'\+id\+'"/);
  assert.match(reply, /data-copy-for="'\+id\+'"/);
  assert.match(pin, /id="'\+id\+'-copy"/);
  assert.match(reply, /id="'\+id\+'-copy"/);
  /* أسماء الأزرار مختلفة، فالمستخدم عارف هو بينسخ إيه */
  assert.match(pin, /نسخ التعليق الأول لوحده/);
  assert.match(reply, /نسخ الرد لوحده/);
});

test('الرد مخفي بالكامل في مسار المفروشات', () => {
  const cards = grab('floatCards');
  assert.match(cards, /if\(k==='fb'&&r\.ptp!=='furniture'\)out\+=replyCard\('fl-reply'/);
  assert.ok(!/if\(k!=='fb'\)[^\n]*replyCard/.test(cards), 'الرد بيتعرض على منصات تانية');
});

test('الرد ما بيبقاش نسخة من نص التعليق', () => {
  const comment = 'طقم سرير ٤ قطع قطن — التفاصيل كلها في الرد';
  assert.equal(api.distinctReply(comment, comment, 'https://amzn.to/x'), 'الرابط في الرد\nhttps://amzn.to/x');
  assert.equal(api.distinctReply(comment, 'اطلبه من هنا', ''), 'اطلبه من هنا');
  assert.equal(api.distinctReply(comment, 'اطلبه من هنا', 'https://amzn.to/x'), 'اطلبه من هنا\nhttps://amzn.to/x');
  /* لو الرد فاضي أصلاً بيتكتب من القالب القصير */
  assert.equal(api.distinctReply(comment, '', ''), 'الرابط في الرد');
});

/* ---------- ٧) مفيش رابط تحليل ومفيش إفصاح ---------- */
test('رابط صفحة التحليل بيتعرض في الكارت بس، مش في نص النشر', () => {
  assert.match(html, /var analysisLink=link;/);
  assert.match(html, /if\(!link&&pickedOffer&&\/\^https\?:\\\/\\\/\/i\.test\(String\(\(pickedOffer\.offer\|\|\{\}\)\.url\|\|''\)\)\)analysisLink=String\(pickedOffer\.offer\.url\);/);
  /* الرابط اللي بيتحفظ في الحملة هو analysisLink، واللي بيتنشر هو link (فاضي لو الخانة فاضية) */
  assert.match(html, /link:analysisLink,notes:bl\.notes\.concat/);
  /* التعليق الأول بلا روابط في مسار الأفلييت (قرار ١٧ ديسمبر ٢٠٢٦) */
  assert.match(html, /if\(link&&!isAffReply&&pin\.fb\.indexOf\(link\)<0\)pin\.fb\+='\\n'\+link;/);
  assert.match(html, /if\(link&&ytDesc\.indexOf\(link\)<0\)ytDesc\+='\\n'\+link;/);
});

test('مفيش سطر إفصاح عن العمولة لما مفيش رابط', () => {
  const t = 'طقم قطن ٤ قطع\nاللينك فيه عمولة والسعر مش بيتغير عليك\nاطلبه من هنا';
  const out = api.stripDisclosure(t);
  assert.ok(!/عمولة/.test(out), 'سطر الإفصاح لسه موجود: ' + out);
  assert.match(out, /طقم قطن ٤ قطع/);
  assert.match(out, /اطلبه من هنا/);
  /* الفلتر بيتطبق بس لما مفيش رابط: الكود بينده على stripDisclosure جوه شرط !link */
  assert.equal(api.stripDisclosure('اللينك فيه عمولة'), '');
  /* الكود بيطبق الفلتر على التعليقات الأربعة والردود لما مفيش رابط */
  assert.match(html, /if\(!link\)\['fb','tt','ig','yt'\]\.forEach\(function\(k\)\{pin\[k\]=stripDisclosure\(pin\[k\]\)\}\);/);
  assert.match(html, /if\(!replyLink\)t=stripDisclosure\(t\);/);
});

test('برومبت التوليد بيمنع الإفصاح والكلام عن اللينك لما الخانة فاضية', () => {
  assert.match(html, /if\(noManualLink&&!isFurn\)promptOut\+='/);
  assert.match(html, /ممنوع سطر الإفصاح عن العمولة/);
});
