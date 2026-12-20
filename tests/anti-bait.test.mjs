import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor, api, html } from './prompt-harness.mjs';

/* فلتر استجداء التفاعل: الأنماط الحقيقية من الملف نفسه، مش نسخة مكتوبة في الاختبار. */
const src = [
  html.match(/var BAIT_RE=[^\n]*\n/)[0],
  html.match(/var DISCUSSION_Q=[^\n]*\n/)[0],
  html.match(/var DETAILS_CTA_RE=[^\n]*\n/)[0],
  html.match(/var NO_TAMM_RE=[^\n]*\n/)[0],
  /function dropSentences\(t,re\)\{[\s\S]*?\n\}/.exec(html)[0],
  /function stripBait\(t\)\{[\s\S]*?\n\}/.exec(html)[0],
  /function hasQuestion\(t\)\{[^\n]*\n/.exec(html)[0],
  /function ensureCaptionQuestion\(t,q\)\{[\s\S]*?\n\}/.exec(html)[0],
].join('\n');
const F = new Function(src + '\nreturn {stripBait:stripBait,ensureCaptionQuestion:ensureCaptionQuestion,hasQuestion:hasQuestion,BAIT_RE:BAIT_RE,DISCUSSION_Q:DISCUSSION_Q};')();

const FURN = buildPromptFor('furniture', { dp: 'own' });
const AFF = buildPromptFor('affiliate', { aff: 'https://www.amazon.eg/dp/B0TEST' });

/* ---------- الفلتر ---------- */

test('كل عبارة استجداء صريحة بتتشال من النص بعد التوليد', () => {
  const bait = [
    'اكتب تم',
    'اكتبوا تم عشان نبعتلكم التفاصيل',
    'اكتب كلمة تم',
    'اعمل شير للبوست',
    'اعملوا لايك',
    'اعمل منشن لصحابك',
    'منشن 3 أصحابك',
    'منشن ٣ أصحابك',
    'علّق بكلمة كذا',
    'علق بكلمة عايز',
    'تاج صاحبك',
    'شير البوست مع أصحابك',
    'لايك وشير',
    'شارك الفيديو',
  ];
  for (const b of bait) {
    assert.equal(F.stripBait('الطقم قطن مصري.\n' + b + '!'), 'الطقم قطن مصري.', b);
  }
});

test('الجمل السليمة بتفضل زي ما هي (مفيش قطع على كلمة في سياق تاني)', () => {
  const keep = [
    'القطن المصري بيمتص العرق وبيريح في النوم.',
    'شارك في معرض المحلة الأسبوع الجاي.',
    'المنتج متاح في الفرع وفي الواتساب.',
    'التفاصيل في التعليقات',
  ];
  for (const k of keep) assert.equal(F.stripBait(k), k, k);
});

test('الكابشن من غير سؤال: سؤال نقاش طبيعي بيتحط قبل الخاتمة والهاشتاجات', () => {
  const out = F.ensureCaptionQuestion('طقم قطن مصري بأربع قطع.\n\nالتفاصيل في التعليقات\n\n#بطانية #قطن #مفروشات');
  const lines = out.split('\n').filter(Boolean);
  assert.equal(lines[lines.length - 1], '#بطانية #قطن #مفروشات', 'الهاشتاجات لسه آخر سطر');
  assert.equal(lines[lines.length - 2], 'التفاصيل في التعليقات', 'الخاتمة قبل الهاشتاجات');
  assert.equal(lines[lines.length - 3], F.DISCUSSION_Q, 'سؤال النقاش قبل الخاتمة');
  assert.ok(F.hasQuestion(out));
});

test('الكابشن اللي فيه سؤال أصلاً ما بيتغيّرش', () => {
  const cap = 'عمركم جربتوا تقفيل الجاكار؟\n\nالتفاصيل في التعليقات';
  assert.equal(F.ensureCaptionQuestion(cap), cap);
});

test('كابشن من غير خاتمة ولا هاشتاجات: السؤال بيتضاف في الآخر', () => {
  const out = F.ensureCaptionQuestion('نص عادي');
  assert.equal(out, 'نص عادي\n' + F.DISCUSSION_Q);
});

/* ---------- البرومبت ---------- */

test('قاعدة منع استجداء التفاعل موجودة في مسار المفروشات وفي مسار الأفلييت', () => {
  for (const p of [FURN, AFF]) {
    assert.match(p, /قاعدة استجداء التفاعل \(كل المسارات\)/);
    for (const w of ['«اكتب تم»', '«اعمل شير»', '«اعمل لايك»', '«منشن 3 أصحابك»', '«علق بكلمة كذا»']) {
      assert.ok(p.includes(w), w);
    }
    assert.match(p, /سؤال نقاش طبيعي مرتبط بالمنتج نفسه جوه الكابشن/);
    assert.match(p, /الدعوة الصريحة للتفاعل \(زي «قولولنا في التعليقات»\) تبقى في التعليق الصوتي tts5 بس/);
  }
});

test('القواعد الصارمة فيها بند سؤال النقاش وبند منع المنشن والتاج', () => {
  assert.match(api.HARD_RULES, /6\. ممنوع «اكتب تم»/);
  assert.match(api.HARD_RULES, /«منشن 3 أصحابك»/);
  assert.match(api.HARD_RULES, /8\. سؤال النقاش بدل استجداء التفاعل/);
  assert.match(api.hardRules(3), /8\. سؤال النقاش بدل استجداء التفاعل/);
});

test('الفلتر متوصل على الكابشنات الأربعة في analyze', () => {
  assert.match(html, /var Pcap=function\(t\)\{return ensureCaptionQuestion\(PcapRaw\(stripSlotLabels\(stripBait\(stripDupClosing\(stripSysCounters\(t\)\)\)\),padE\)\)\};/);
});
