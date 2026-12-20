import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor, api as promptApi, html } from './prompt-harness.mjs';
import * as C from '../src/wolf-compare-core.js';

/* البند ١ من دفعة ١٨ ديسمبر ٢٠٢٦: وضع «التوصية المشروطة حسب الاستخدام» (compare_conditional)
   بقى مقارنة حقيقية شاملة — مفيش عرض مختار إجباري، وكل العروض المقروءة بتوصل للبرومبت،
   وجدول المقارنة بيوقف إعلان «الأعلى درجة» وتظليل الفائز، وsplitReason ما بيضيّعش السطر الأول. */

const COND = promptApi.MODE_PROFILES.compare_conditional;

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

/* ---------- ١) التحليل مش بيتجبر على عرض واحد ---------- */

test('وضع التوصية المشروطة بيتعرف من ملف الوضع، والاختيار الإجباري بيتشال', () => {
  assert.equal(COND.reply, 'offers');
  assert.match(html, /var condRun=!!\(analysisMode!=='single'&&profRun&&profRun\.reply==='offers'\);/);
  /* العرض المختار بيبقى null في وضع التوصية المشروطة، والبوابة القديمة مبقتش تمنع التحليل */
  assert.match(html, /var pickedOffer=\(analysisMode==='single'\|\|condRun\)\?null:cmpPickedRow\(\);/);
  assert.match(html, /if\(analysisMode!=='single'&&!condRun&&!pickedOffer\)\{/);
  /* ومفيش اختيار إجباري من جدول المقارنة للتحليل */
  assert.match(html, /if\(condRun&&!\(condInfo&&condInfo\.offers\)\)\{/);
});

test('سطر «العرض المختار» مش بيتحقن في وضع التوصية المشروطة', () => {
  assert.match(html, /var pickedLine=condMode\?'':pickedText\(picked\)/);
  assert.match(html, /var specsLine=condMode\?'':specsText\(picked\);/);
  const p = buildPromptFor('affiliate', { mode: 'compare', profile: COND, cond: { offers: 'العروض المقروءة كلها — المحتوى بيقارن بينها كلها', hasLink: false, specs: [] } });
  assert.doesNotMatch(p, /العرض المختار من المستخدم/);
  assert.match(p, /العروض المقروءة كلها/);
});

test('بيانات كل العروض المقروءة بتوصل للبرومبت (المتجر والعنوان والأرقام والمواصفات والتنبيهات)', () => {
  const rows = [
    {
      index: 0,
      offer: {
        store: 'amazon', storeName: 'أمازون مصر', title: 'منظم أدراج مطبخ', price: 1750, rating: 4.6, reviews: 1200,
        specsCount: 9, specs: [{ name: 'الخامة', value: 'بلاستيك ABS' }, { name: 'عدد الأدراج', value: '3' }],
        shipping: { state: 'store' }, notReturnable: false, seller: null, affLink: 'https://amzn.to/x'
      }
    },
    {
      index: 1,
      offer: {
        store: 'noon', storeName: 'نون', title: 'منظم أدراج بلاستيك', price: 1899, rating: 4.2, reviews: 300,
        specsCount: 5, specs: [{ name: 'الخامة', value: 'بولي بروبيلين' }],
        shipping: { state: 'marketplace' }, notReturnable: false, seller: null, affLink: ''
      }
    }
  ];
  /* نبني الدوال الحقيقية من المصدر مع CMP ومصادر برّه (نفس طريقة باقي التستات) */
  const build = (rowsIn, fresh) => new Function('ROWS', 'FRESH', 'window', [
    grabVar('PLAT'),
    html.match(/var SPEC_VALUE_MAX=[^\n]*\n/)[0],
    html.match(/var CMP_COND_MAX=[^\n]*\n/)[0],
    'var CMP={last:{rows:ROWS},src:"x"};',
    'function cmpFresh(){return FRESH}',
    grab('specValueClip'), grab('cmpReadableRows'), grab('cmpCondRows'), grab('cmpCondOffersText'), grab('cmpCondInfo'), grab('cmpNotReturnable'),
    'return {cmpReadableRows,cmpCondRows,cmpCondOffersText,cmpCondInfo,cmpNotReturnable};'
  ].join('\n'))(rowsIn, fresh, { WOLF_COMPARE: { warningLines: (o) => (o.notReturnable ? ['غير قابل للاسترجاع'] : []) } });

  const a = build(rows, true);
  const text = a.cmpCondOffersText();
  assert.match(text, /1\) أمازون مصر — منظم أدراج مطبخ/);
  assert.match(text, /2\) نون — منظم أدراج بلاستيك/);
  assert.match(text, /السعر: 1750 جنيه/);
  assert.match(text, /التقييم: 4\.6 من 5/);
  assert.match(text, /عدد التقييمات: 1200/);
  assert.match(text, /مواصفات مقروءة: الخامة: بلاستيك ABS \| عدد الأدراج: 3/);
  assert.match(text, /ممنوع تخترع عرض رابع/);
  const info = a.cmpCondInfo();
  assert.equal(info.hasLink, true, 'فيه رابط أفلييت لعرض واحد على الأقل');
  assert.equal(info.specs.length, 3, 'مواصفات كل العروض بتتجمع لسطر الخامة');

  /* أقصى ٤ عروض في أوضاع العروض المتعددة (كروت ٢–٤، ٢٠ ديسمبر ٢٠٢٦) */
  const many = build(rows.concat(rows.map((r, i) => ({ index: i + 2, offer: { ...r.offer, storeName: 'جوميا' } }))), true);
  assert.equal(many.cmpCondRows().length, 4);

  /* نتيجة قديمة (مش مربوطة بنص الخانة) مش بتتغذى للبرومبت */
  const stale = build(rows, false);
  assert.deepEqual(stale.cmpReadableRows(), []);
  assert.equal(stale.cmpCondOffersText(), '');
});

test('السكريبت والكابشنات الأربعة مقارنة بين كل العروض، وممنوع رقم سعر جامد فيهم', () => {
  const p = buildPromptFor('affiliate', { mode: 'compare', profile: COND, cond: { offers: 'العروض المقروءة كلها', hasLink: true, specs: [] } });
  assert.match(p, /المشاهد الخمسة \(scene1-5\) والكابشنات الأربعة كلها مقارنة عملية بين كل العروض المقروءة، مش عرض واحد/);
  assert.match(p, /ممنوع رقم سعر جامد في الكابشنات الأربعة/);
  assert.match(p, /ممنوع تفضيل عرض واحد في العنوان أو الهوك أو الخاتمة/);
  /* حقل reason بيطلب سطر لكل عرض، ومن غير فائز */
  assert.match(p, /لكل عرض سطر واحد بالشكل «لو استخدامك\/ميزانيتك كذا اختار/);
  /* والوضع الشامل (compare_full) ما اتغيرش: مفيش قواعد التوصية المشروطة */
  const full = buildPromptFor('affiliate', { mode: 'compare', profile: promptApi.MODE_PROFILES.compare_full });
  assert.doesNotMatch(full, /ممنوع رقم سعر جامد في الكابشنات الأربعة/);
});

/* ---------- ٢) جدول المقارنة بيوقف إعلان الفائز ---------- */

test('جدول المقارنة: إعلان «الأعلى درجة» وتظليل الفائز بيتوقفوا في وضع التوصية المشروطة', () => {
  const src = grab('cmpRender');
  assert.match(src, /var condCmp=!!\(MODE_PROFILES\[modeProfileCompare\]&&MODE_PROFILES\[modeProfileCompare\]\.reply==='offers'\);/);
  assert.match(src, /var winStyle=\(!condCmp&&row\.winner\)\?' style="background:rgba\(255,215,0,\.10\)"':'';/);
  assert.match(src, /var winnerText=condCmp\?'وضع التوصية المشروطة: مفيش فائز مطلق/);
  /* الـradio مش متحطوط عليه علامة تلقائياً على الفائز في الوضع المشروط */
  assert.match(src, /\(keep!=null\?Number\(row\.index\)===keep:\(!condCmp&&!!row\.winner\)\)/);
  /* الوضع الشامل لسه بيعلن الفائز ويظلل صفه */
  assert.match(src, /score\.winner\?\('الأعلى درجة: '/);
});

/* ---------- ٣) splitReason ما بيضيّعش السطر الأول ---------- */

test('splitReason: وضع التوصية المشروطة بيحفظ كل السطور في cats من غير ما يضيع السطر الأول', () => {
  const text = 'لو استخدامك مطبخ صغير اختار أمازون لأنه الأرخص\nلو ميزانيتك أعلى اختار نون لأنه أكتر تقييمات\nلو عايز أكتر مواصفات اختار جوميا';
  const r = C.splitReason(text, { allLines: true });
  assert.equal(r.reason, '');
  assert.equal(r.cats.length, 3, 'التلات سطور كلهم اتحفظوا');
  assert.match(r.cats[0], /مطبخ صغير اختار أمازون/);
  /* الافتراضي (compare_full) زي ما هو: أول سطر سبب، والباقي فئات */
  const d = C.splitReason(text);
  assert.match(d.reason, /مطبخ صغير اختار أمازون/);
  assert.equal(d.cats.length, 2);
  /* الحد الأقصى للسطور محفوظ */
  const long = Array.from({ length: 9 }, (_, i) => 'سطر ' + i).join('\n');
  assert.equal(C.splitReason(long, { allLines: true }).cats.length, C.REASON_CATS_MAX);
});

test('التحليل بيستخدم allLines في وضع التوصية المشروطة بس، وكارت النتيجة ما بيقولش «الصفقة الأفضل»', () => {
  assert.match(html, /splitReason\(reasonRaw,condRun\?\{allLines:true\}:null\)/);
  /* المقارنة البصرية المفتوحة (٢٠ ديسمبر ٢٠٢٦) بقت وضع تالت: نفس المسار بس بنص سبب مختلف */
  assert.match(html, /reason:mode==='single'\?String\(r\.reason\|\|''\)\.trim\(\):\(condRun\?\(\(prof&&prof\.key==='compare_open'\)\?'مقارنة بصرية مفتوحة/);
  assert.match(html, /'توصية مشروطة حسب الاستخدام — مفيش فائز مطلق، وكل عرض ليه استخدام بيناسبه/);
  assert.match(html, /\(r\.cond\?'المقارنة \(توصية مشروطة\)':'الصفقة الأفضل'\)/);
  assert.match(html, /cond:condRun,platform:plat/);
});

/* ---------- ٤) الرد على التعليق بياخد روابط كل العروض ---------- */

test('وضع التوصية المشروطة: الرد على التعليق بيتبني من روابط كل عرض، والتعليق الأول بلا رابط', () => {
  const src = grab('analyze');
  assert.match(src, /if\(prof&&prof\.reply==='offers'\)\{/);
  assert.match(src, /pinReply=affiliateOffersReplyText\(cmpReplyOffers\(\)\);/);
  /* مفيش رابط نشر مفرد في الوضع المشروط: الرد بيجمع روابط العروض */
  assert.match(src, /var affPicked=\(analysisMode==='single'\|\|condRun\)\?'':cmpPickedAffLink\(\);/);
});

/* ---------- ٥) واجهة الوضع ---------- */

test('الواجهة: نص زر التحليل وتلميح الوضع بيتبعوا الوضع المختار', () => {
  const btn = grab('analyzeBtnText');
  assert.match(btn, /return \(p&&p\.reply==='offers'\)\?'إنشاء محتوى المقارنة \(كل العروض\)':'إنشاء المحتوى للعرض المختار';/);
  const hint = grab('analysisModeHint');
  assert.match(hint, /مفيش عرض مختار إجباري/);
  assert.match(html, /id="cmp-profile-hint"/);
  assert.match(html, /data-cmp-profile="compare_conditional"/);
});
