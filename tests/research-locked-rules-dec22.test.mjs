import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (دفعة 22a، المهمة ١-٣): القفل بقى في الكود مش في البرومبت.
   أي اقتراح من الباحث يلمس ثابت مقفول (منع السعر في المفروشات، الشحن/العربون، التواصل، النبرة،
   عدد الهاشتاجات، الكلمة الكبيرة 0.50H، حدود السرعة، قالب العربون) بيترفض قبل العرض. */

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
  'var RS_LEGACY={general:"ins_general",affiliate:"ins_affiliate",furniture:"ins_furniture"};',
  html.match(/var RS_LOCKED=\{[\s\S]*?\n\};\n/)[0],
  html.match(/var RS_LOCK_PATTERNS=\[[\s\S]*?\n\];\n/)[0],
  grab('rsLockedWhy'),
].join('\n') + '\nreturn {RS_LOCKED,RS_LOCK_PATTERNS,rsLockedWhy};')();

test('بنود المفروشات المقفولة: ٣ و٦ و٧ و١١', () => {
  assert.deepEqual(Object.keys(api.RS_LOCKED.ins_furniture).map(Number).sort((a, b) => a - b), [3, 6, 7, 11]);
});

test('اقتراح على أي بند مقفول بيترفض بسبب مكتوب', () => {
  [3, 6, 7, 11].forEach((item) => {
    const why = api.rsLockedWhy({ set: 'ins_furniture', op: 'change', item, text: 'أي نص' });
    assert.ok(why.length > 5, 'item ' + item + ' must be rejected');
  });
  assert.match(api.rsLockedWhy({ set: 'ins_general', op: 'change', item: 6, text: 'نص' }), /الهاشتاجات/);
  assert.match(api.rsLockedWhy({ set: 'furniture', op: 'change', item: 3, text: 'نص' }), /سعر/, 'الاسم القديم بيتحوّل للجديد');
});

test('بند مش مقفول في المفروشات بيعدّي (زي البند ٤)', () => {
  assert.equal(api.rsLockedWhy({ set: 'ins_furniture', op: 'change', item: 4, text: 'أضف جملة عن الأمهات اللي بيجهزوا بناتهم.' }), '');
});

test('نص بيلمس الهاشتاجات بعدد أو الكلمة الكبيرة أو السرعة أو العربون بيترفض', () => {
  assert.ok(api.rsLockedWhy({ set: 'ins_affiliate', op: 'add', item: 0, text: 'خلي الهاشتاجات 9 بدل 7.' }).includes('الهاشتاجات'));
  assert.ok(api.rsLockedWhy({ set: 'ins_general', op: 'add', item: 0, text: 'زوّد الكلمة الكبيرة لنص الشاشة.' }).includes('الكلمة الكبيرة'));
  assert.ok(api.rsLockedWhy({ set: 'ins_general', op: 'add', item: 0, text: 'خلّي السرعة التلقائية 2x.' }).includes('السرعة'));
  assert.ok(api.rsLockedWhy({ set: 'ins_furniture', op: 'add', item: 0, text: 'عدّل صياغة قالب العربون.' }).includes('العربون'));
});

test('كلام عن الهاشتاجات من غير رقم مش بيترفض (مش قفل أعمى)', () => {
  assert.equal(api.rsLockedWhy({ set: 'ins_general', op: 'add', item: 0, text: 'ضيف هاشتاج عن تنظيم المطبخ.' }), '');
});

test('القفل بيتطبّق في فلتر الاقتراح قبل العرض، والقبول كمان محمي', () => {
  const norm = grab('rsNormalize');
  assert.match(norm, /if\(rsLockedWhy\(\{set:x\.set,op:x\.op,item:item,text:text\}\)\)return \{locked:true\}/);
  assert.ok(!norm.includes("x.set==='furniture'&&item===3"), 'الحماية القديمة اتحوّلت لقفل عام');
  const run = grab('resRun');
  assert.match(run, /var rec=rsNormalize\(x,have,srcs\);/);
  assert.match(run, /if\(rec\.locked\)\{blockedN\+\+;return\}/);
  const at = html.indexOf("if(a.hasAttribute('data-rs-acc'))");
  assert.ok(at > -1);
  assert.match(html.slice(at, at + 900), /if\(rsLockedWhy\(x\)\)\{toast/);
});

test('الثوابت المقفولة نفسها ما اتلمستش', () => {
  assert.match(html, /var HASH_TAGS_AFF=7,HASH_TAGS_GENERAL=5,HASH_TAGS_FURN=3;/);
  assert.match(html, /var FURNITURE_DEPOSIT_TEMPLATES=\[/);
  assert.match(html, /var CAP_MIN=280,CAP_MAX=430,CAP_RETRIES=0;/);
});
