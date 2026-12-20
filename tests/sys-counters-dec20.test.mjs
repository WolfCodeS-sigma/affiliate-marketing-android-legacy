/* بنود ٢٠ ديسمبر التانية (تكميلي 20c): عدّادات النظام الداخلية ممنوعة في نص الكابشن.
   العداد كان بيتغذى للموديل كنص خام، فطلع في كابشن منشور «بتوفرلكم 18 مواصفات مقروءة».
   الحل: العداد اتشال من السياق النصي، وفلتر بعد التوليد بيمسح أي جملة فيها العداد. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { html, grab, buildPromptFor } from './prompt-harness.mjs';

const src = [
  html.match(/var SYS_COUNTER_RE=[^\n]*\n/)[0],
  grab('dropSentences'),
  grab('stripSysCounters'),
].join('\n');
const api = new Function(src + '\nreturn {stripSysCounters:stripSysCounters,SYS_COUNTER_RE:SYS_COUNTER_RE};')();

/* ---------- البرومبت ---------- */

test('عداد المواصفات المقروءة اتشال من نص العروض اللي بيتغذى للموديل', () => {
  const body = grab('cmpCondOffersText');
  assert.doesNotMatch(body, /عدد المواصفات المقروءة/);
  assert.doesNotMatch(body, /specsCount/);
  /* المواصفات نفسها لسه بتتغذى للموديل — اللي اتشال العداد مش المحتوى */
  assert.match(body, /مواصفات مقروءة: /);
  assert.match(body, /عدد التقييمات/);
});

test('عدّاد صور كل عرض اتشال من البرومبت، وربط الصور بالعروض لسه موجود', () => {
  const cond = {
    offers: 'العروض المقروءة كلها:',
    hasLink: false,
    specs: [],
    images: [{ index: 1, label: 'خلاط ٧٠٠', count: 4 }, { index: 2, label: 'خلاط ٥٠٠', count: 0 }],
  };
  const p = buildPromptFor('affiliate', {
    mode: 'compare', dp: 'amazon', cond,
    profile: { key: 'compare_conditional', path: 'compare', reply: 'offers', guidance: [] },
  });
  assert.match(p, /سلة صور كل عرض/);
  assert.match(p, /العرض 1 \(«خلاط ٧٠٠»\)/);
  assert.doesNotMatch(p, /\d+ صورة/);
  assert.match(p, /ممنوع تحكي عن منتج وتستخدم صور منتج تاني/);
  /* العرض اللي مفيش له صور مايتذكرش في سطر السلة */
  assert.doesNotMatch(p, /خلاط ٥٠٠/);
});

test('قواعد المقارنة بقت بتشير للمواصفات من غير عدّاد', () => {
  const p = buildPromptFor('affiliate', { mode: 'compare', dp: 'amazon' });
  /* «عدد المواصفات المقروءة» هو العداد اللي اتشال؛ «عند تعدد المواصفات» قاعدة طول كابشن ومكانها */
  assert.doesNotMatch(p, /عدد المواصفات المقروءة/);
  assert.match(p, /بالأرقام الموثقة فقط \(السعر، التقييم، عدد التقييمات، المواصفات\)/);
});

/* ---------- الفلتر ---------- */

test('الجملة اللي فيها العداد بتتشال بالكامل من الكابشن', () => {
  const t = 'خلاط قوي وسريع في المطبخ.\nوبيوفرلكم 18 مواصفات مقروءة عشان تختاروا صح.\nالسعر في التعليقات.';
  const out = api.stripSysCounters(t);
  assert.doesNotMatch(out, /مواصفات مقروءة/);
  assert.doesNotMatch(out, /بيوفرلكم/);
  assert.match(out, /خلاط قوي وسريع في المطبخ/);
  assert.match(out, /السعر في التعليقات/);
});

test('الفلتر بيمسك الأرقام العربية والإنجليزية وصيغة المفرد', () => {
  assert.equal(api.stripSysCounters('فيه ١٨ مواصفة مقروءة.'), '');
  assert.equal(api.stripSysCounters('فيه 4 مواصفات مقروءة.'), '');
  assert.equal(api.stripSysCounters('وكمان 18 مواصفات مقروءة من الصفحة!'), '');
});

test('الكابشن اللي مفيهوش عداد مابيتلمسش', () => {
  const t = 'المواصفات: قطن ١٠٠٪، 4 قطع.\nمقاس 200×220 ووزن خفيف.';
  assert.equal(api.stripSysCounters(t), t);
});

test('الفلتر متوصل على الكابشنات الأربعة وعلى التعليقات الأربعة', () => {
  assert.match(html, /stripDupClosing\(stripSysCounters\(t\)\)/);
  assert.match(html, /stripPinCTA\(P\(stripSysCounters\(isFurnPath\?stripInspectionClaims\(pin\[k\]\):pin\[k\]\),3\)\)/);
});
