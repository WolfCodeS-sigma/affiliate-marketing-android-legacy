import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (دفعة 22b): الباحث كان بيرجّع اقتراح تعليمات واحد بس لأن resPrompt مكانش بيطلب
   هوكات موسمية. دلوقتي البرومبت بيفرض توزيع 2-3 تعليمات + 4-5 هوكات على البنوك التلاتة،
   والباحث بياخد تواريخ الموسم النشط من جدول المواسم نفسه. */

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

const pick = (re) => html.match(re)[0];

function make() {
  return new Function([
    pick(/var RS_KEY='aff_research'[^\n]*\n/),
    'var HASH_TAGS_AFF=7,HASH_TAGS_GENERAL=5,HASH_TAGS_FURN=3;',
    pick(/var RS_LEGACY=\{[^\n]*\n/),
    pick(/var RS_LABEL=\{[^\n]*\n/),
    pick(/var RS_OPS=\{[^\n]*\n/),
    pick(/var RS_MAX_TEXT=\d+[^\n]*\n/),
    pick(/var RS_MAX_SOURCES=\d+,RS_MAX_SRC_PER=\d+;\n/),
    pick(/var RS_QUERIES=\[[\s\S]*?\n\];\n/),
    pick(/var EG_SEASON_TABLE=\[[\s\S]*?\n\];\n/),
    pick(/var INS_GENERAL=\[[\s\S]*?\n\]\.join\('\\n'\);\n/),
    pick(/var INS_AFFILIATE=\[[\s\S]*?\n\]\.join\('\\n'\);\n/),
    pick(/var INS_FURNITURE=\[[\s\S]*?\n\]\.join\('\\n'\);\n/),
    pick(/var HOOK_RECENT=\d+;\n/),
    pick(/function hookPairs\(src\)\{[^\n]*\n/),
    pick(/var FURN_HOOKS_SRC=\{[\s\S]*?\n\};\n/),
    pick(/var FURN_HOOKS=\(function\(\)\{[\s\S]*?\}\)\(\);\n/),
    pick(/var AFF_HOOKS=hookPairs\('[^\n]*\n/),
    pick(/var CMP_HOOKS=hookPairs\('[^\n]*\n/),
    'var store={data:{},get:function(k,d){return this.data[k]==null?d:this.data[k]},set:function(k,v){this.data[k]=v;return true}};',
    grab('resDate'), grab('egSeasonNow'), grab('rsSeasonHint'), grab('resBaseItems'), grab('rsBankItemCount'),
    grab('rsHookBankItems'), grab('resPrompt'), grab('resClean'), grab('rsSeasonOf'),
    pick(/var RS_LOCKED=\{[\s\S]*?\n\};\n/), pick(/var RS_LOCK_PATTERNS=\[[\s\S]*?\n\];\n/), grab('rsLockedWhy'), grab('rsNormalize'),
  ].join('\n') + '\nreturn {resPrompt,rsSeasonHint,rsNormalize,rsLockedWhy,rsSeasonOf,EG_SEASON_TABLE};')();
}

const SRC = [{ title: 'A', url: 'https://a.example/1' }, { title: 'B', url: 'https://b.example/2' }];

test('البرومبت بيفرض التوزيع: ٢-٣ تعليمات + ٤-٥ هوكات على البنوك التلاتة', () => {
  const p = make().resPrompt(SRC);
  assert.match(p, /من 2 لـ 3 اقتراحات على بنود التعليمات/);
  assert.match(p, /من 4 لـ 5 اقتراحات هوكات موسمية/);
  assert.match(p, /op = add و item = 0/);
  ['furn_hooks', 'aff_hooks', 'cmp_hooks'].forEach((k) => assert.ok(p.includes(k), k));
  assert.match(p, /واحد على الأقل لكل بنك من التلاتة/);
});

test('البرومبت بيطلب نص هوك نضيف وكلمة كبيرة واحدة', () => {
  const p = make().resPrompt(SRC);
  assert.match(p, /من غير أي لاحقة ولا شرطة ولا كلمة BigWord جواه/);
  assert.match(p, /الكلمة الكبيرة في word: كلمة واحدة بس/);
});

test('rsSeasonHint بيرجّع تواريخ الموسم النشط من الجدول نفسه', () => {
  const api = make();
  const ramadan = api.rsSeasonHint(new Date('2027-02-20T12:00:00'));
  assert.match(ramadan, /رمضان/);
  assert.match(ramadan, /2027-02-08/);
  assert.match(ramadan, /2027-03-09/);
  const winter = api.rsSeasonHint(new Date('2027-01-10T12:00:00'));
  assert.match(winter, /مفيش موسم إسلامي نشط/);
  assert.match(winter, /الشتا/);
  assert.match(winter, /الموسم الجاي: رمضان \(2027-02-08 إلى 2027-03-09\)/);
});

test('البرومبت بيحط تواريخ الموسم النشط جوه النص نفسه', () => {
  const api = make();
  const p = api.resPrompt(SRC, new Date('2027-02-20T12:00:00'));
  assert.ok(p.includes('2027-02-08'), 'تاريخ بداية رمضان لازم يكون في البرومبت');
  assert.match(p, /ممنوع تخترع تواريخ من عندك/);
});

test('rsNormalize بيفصل «نص الهوك | BigWord: كلمة» بدل ما يرفضه', () => {
  const api = make();
  const rec = api.rsNormalize({ set: 'aff_hooks', op: 'add', item: 0, text: 'مطبخك مكركب؟ الحل بسيط | BigWord: مكركب', sources: [1] }, {}, SRC);
  assert.ok(rec, 'الاقتراح لازم يتقبل');
  assert.equal(rec.text, 'مطبخك مكركب؟ الحل بسيط');
  assert.equal(rec.word, 'مكركب');
});

test('الكلمة الكبيرة لو جت في word بتفضل زي ما هي', () => {
  const api = make();
  const rec = api.rsNormalize({ set: 'cmp_hooks', op: 'add', item: 0, text: 'قبل ما تشتري قارن الاتنين دول', word: 'قارن', sources: [1] }, {}, SRC);
  assert.equal(rec.word, 'قارن');
});

test('الأقفال: ممنوع سعر في هوك مفروشات، وممنوع استجداء في أي بنك', () => {
  const api = make();
  const priced = api.rsNormalize({ set: 'furn_hooks', op: 'add', item: 0, text: 'طقم سرير بـ 500 جنيه بس النهاردة', word: 'طقم', sources: [1] }, {}, SRC);
  assert.equal(priced.locked, true);
  const bait = api.rsNormalize({ set: 'aff_hooks', op: 'add', item: 0, text: 'اكتب رقم 1 في التعليقات وخد الخصم', word: 'خصم', sources: [1] }, {}, SRC);
  assert.equal(bait.locked, true);
  const clean = api.rsNormalize({ set: 'aff_hooks', op: 'add', item: 0, text: 'الأدراج مكركبة ومش لاقية حاجة؟ الحل بسيط', word: 'مكركبة', sources: [1] }, {}, SRC);
  assert.ok(clean && !clean.locked);
});

test('الحالة بتوضّح توزيع الاقتراحات (تعليمات + هوكات)', () => {
  const run = grab('resRun');
  assert.match(run, /var hookN=pend\.filter/);
  assert.match(run, /' تعليمات \+ '/);
});

test('الثوابت المقفولة ما اتلمستش', () => {
  assert.match(html, /var HASH_TAGS_AFF=7,HASH_TAGS_GENERAL=5,HASH_TAGS_FURN=3;/);
  assert.match(html, /var FURNITURE_DEPOSIT_TEMPLATES=\[/);
  assert.match(html, /var CAP_MIN=280,CAP_MAX=430,CAP_RETRIES=0;/);
});
