import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor, html } from './prompt-harness.mjs';

const AFF = buildPromptFor('affiliate', { aff: 'https://www.amazon.eg/dp/B0TEST' });
const FURN = buildPromptFor('furniture');
const furnPin = /- fb_pinned: [^\n]*/.exec(FURN)[0];
const affPin = /- fb_pinned: [^\n]*/.exec(AFF)[0];
const affReply = /- fb_reply: [^\n]*/.exec(AFF);

test('الأفلييت: التعليق الأول ملخص بلا روابط ويوجّه لفتح الردود', () => {
  assert.match(affPin, /يفتح الردود \(Replies\)/);
  /* بند ٢٥٧ (١٧ ديسمبر ٢٠٢٦): ممنوع أي رابط في التعليق الأول */
  assert.doesNotMatch(affPin, /\{\{LINK\}\}/);
  assert.match(affPin, /بدون أي رابط نهائياً/);
});

test('الأفلييت: الرد على التعليق بيتبني في الكود من قاموس السعر + الرابط + الإفصاح', () => {
  assert.ok(affReply, 'fb_reply في برومبت الأفلييت');
  /* بند ٢٥٧: الموديل ما بيكتبش الرد خلاص — التطبيق بيبنيه من AFFILIATE_LINK_CTAS */
  assert.match(affReply[0], /نص فارغ/);
  assert.doesNotMatch(affReply[0], /\{\{LINK\}\}/);
  assert.match(html, /var AFFILIATE_LINK_CTAS=\[/);
  assert.match(html, /function affiliateReplyText\(link,cta,price\)\{/);
  assert.match(html, /return \[line,url\]\.concat\(pr\?\[pr\]:\[\]\)\.concat\(\[AFF_DISCLOSURE\]\)\.join\('\\n'\);/);
});

test('المفروشات: مفيش مخرج رد خالص في البرومبت', () => {
  assert.equal(/fb_reply/.test(FURN), false);
});

test('المفروشات: التعليق المثبت ما بيوجهش للردود وبيوجه للرسائل/الواتساب والكتالوج', () => {
  assert.doesNotMatch(furnPin, /يفتح الردود/);
  assert.match(furnPin, /ممنوع فيه أي إشارة لأي مكان تاني غير الرسائل الخاصة أو الواتساب/);
  assert.match(furnPin, /رسائل الصفحة أو الواتساب/);
  assert.match(furnPin, /طلب الكتالوج الكامل والسعر في الخاص/);
  /* العبارة مذكورة جوه المنع نفسه بس (وممنوع «التفاصيل في التعليقات») */
  assert.match(furnPin, /وممنوع «التفاصيل في التعليقات»/);
});

test('المخرج الجديد في السكيما والحملة', () => {
  assert.match(html, /var STR_KEYS=\['price_short','fb_reply',/);
  /* الرد بقى بيتبني بـdistinctReply عشان ما يبقاش نسخة من نص التعليق (١٦ ديسمبر ٢٠٢٦) */
  assert.match(html, /var pinReply='';/);
  assert.match(html, /else if\(isAffReply\)\{/);
  assert.match(html, /else pinReply=affiliateReplyText\(link,null,/);
  assert.match(html, /distinctReply\(pin\.fb,fill\(r\.fb_reply\),link\)/);
  assert.match(html, /pin:pin,pinReply:pinReply,/);
});

test('كارت الرد منفصل عن كارت التعليق المثبت، وأفلييت بس', () => {
  assert.match(html, /function replyCard\(id,val,field,hint\)\{/);
  assert.match(html, /function pinCard\(id,val,field,hint\)\{/);
  /* كارت الرد في تاب النشر (بند ٢٠٧)، ونسخة تاب التحليل اتشالت في بند ٢١١ مع تنظيم التبويبات */
  assert.match(html, /if\(k==='fb'&&r\.ptp!=='furniture'\)out\+=replyCard\('fl-reply',r\.pinReply\|\|'','pinReply'/);
});
