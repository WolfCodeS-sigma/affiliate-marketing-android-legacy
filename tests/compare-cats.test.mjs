import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../src/wolf-compare-core.js';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

/* ---------- فصل سطور «الفئة الأنسب» من حقل reason ---------- */

test('splitReason: أول سطر سبب الاختيار، والباقي سطور الفئات زي ما كتبها الموديل', () => {
  const r = C.splitReason('أمازون أرخص بـ 150 جنيه وأعلى تقييم\nأمازون: الأوفر لميزانية محدودة\nنون: الأعلى مواصفات للاستخدام الشاق');
  assert.equal(r.reason, 'أمازون أرخص بـ 150 جنيه وأعلى تقييم');
  assert.deepEqual(r.cats, ['أمازون: الأوفر لميزانية محدودة', 'نون: الأعلى مواصفات للاستخدام الشاق']);
});

test('splitReason: بيشيل النقط والترقيم من أول السطر وما بيسيبش سطور فاضية', () => {
  const r = C.splitReason('سبب الاختيار\n\n- أمازون: الأوفر لميزانية محدودة\n• نون: الأعلى مواصفات\n2) جوميا: أسرع توصيل\n');
  assert.equal(r.reason, 'سبب الاختيار');
  assert.deepEqual(r.cats, ['أمازون: الأوفر لميزانية محدودة', 'نون: الأعلى مواصفات', 'جوميا: أسرع توصيل']);
});

test('splitReason: سطر واحد = سبب بس ومفيش فئات مخترعة', () => {
  const r = C.splitReason('العرض ده أوفر بـ 200 جنيه');
  assert.equal(r.reason, 'العرض ده أوفر بـ 200 جنيه');
  assert.deepEqual(r.cats, []);
});

test('splitReason: فاضي أو null بيرجع سبب فاضي وقايمة فاضية', () => {
  for (const v of ['', '   ', null, undefined]) {
    const r = C.splitReason(v);
    assert.equal(r.reason, '');
    assert.deepEqual(r.cats, []);
  }
});

test('splitReason: أقصى عدد سطور = أقصى عدد عروض بتتقري (٦)', () => {
  const text = ['سبب'].concat([1, 2, 3, 4, 5, 6, 7, 8].map((i) => 'عرض ' + i)).join('\n');
  const r = C.splitReason(text);
  assert.equal(r.cats.length, C.REASON_CATS_MAX);
  assert.equal(r.cats[0], 'عرض 1');
});

/* ---------- ربط السطر بالمتجر في جدول المقارنة ---------- */

test('catForStore: بيلاقي سطر المتجر من اسمه الكامل «أمازون مصر»', () => {
  const cats = ['أمازون: الأوفر لميزانية محدودة', 'نون: الأعلى مواصفات'];
  assert.equal(C.catForStore(cats, 'أمازون مصر'), 'أمازون: الأوفر لميزانية محدودة');
  assert.equal(C.catForStore(cats, 'نون'), 'نون: الأعلى مواصفات');
  assert.equal(C.catForStore(cats, 'جوميا'), '');
});

test('catForStore: مطابقة كلمة كاملة — «نون» ما تطابقش «قانون» ولا «منون»', () => {
  assert.equal(C.catForStore(['قانون الاستخدام'], 'نون'), '');
  assert.equal(C.catForStore(['أفضل قانون عرض'], 'نون'), '');
  assert.equal(C.catForStore(['نون: الأرخص'], 'نون'), 'نون: الأرخص');
});

test('catForStore: التشكيل و«ة/ه» و«أ/ا» ما بيفرقوش في المطابقة', () => {
  assert.equal(C.catForStore(['جُومِيَا: أسرع توصيل'], 'جوميا'), 'جُومِيَا: أسرع توصيل');
  assert.equal(C.catForStore(['أمازون مصر: الأوفر'], 'امازون مصر'), 'أمازون مصر: الأوفر');
});

test('catForStore: اسم متجر فاضي أو غير معروف = مفيش سطر (مفيش نص بديل)', () => {
  assert.equal(C.catForStore(['أمازون: الأوفر'], ''), '');
  assert.equal(C.catForStore(['أمازون: الأوفر'], C.STORE_NAMES.unknown), '');
  assert.equal(C.catForStore([], 'أمازون'), '');
  assert.equal(C.catForStore(null, 'أمازون'), '');
});

/* ---------- الربط في التطبيق نفسه ---------- */

test('التحليل بيحفظ سطور الفئات في reasonCats وفي CMP.cats', () => {
  /* وضع التوصية المشروطة بيمرر {allLines:true} عشان السطر الأول ما يضيعش (قرار المستخدم ١٨ ديسمبر ٢٠٢٦) */
  assert.match(html, /window\.WOLF_COMPARE\.splitReason\(reasonRaw,condRun\?\{allLines:true\}:null\)/);
  assert.match(html, /reasonCats:\(mode==='single'\?\[\]:reasonSplit\.cats\)/);
  assert.match(html, /CMP\.cats=\(mode==='single'\?\[\]:reasonSplit\.cats\.slice\(\)\)/);
});

test('كارت النتيجة بيعرض بلوك «الفئة الأنسب لكل عرض» من reasonCats', () => {
  assert.match(html, /\(\(r\.reasonCats&&r\.reasonCats\.length\)\?'<div class="reason-cats"><b>الفئة الأنسب لكل عرض<\/b><ul>'/);
  assert.match(html, /\.winner \.reason-cats\{/);
});

test('جدول المقارنة بيعرض سطر الفئة جوه صف العرض، والصفوف بتتعاد رسمها بعد التحليل', () => {
  assert.match(html, /function cmpCatRow\(offer\)/);
  assert.match(html, /cmpTypeRow\(row\.index,o\)\+cmpAffRow\(row\.index,o\)\+cmpStoreRow\(o\)\+cmpCatRow\(o\)\+/);
  assert.match(html, /if\(mode!=='single'&&CMP\.last&&CMP\.cats\.length\)cmpRender\(CMP\.last\)/);
});

test('حالة المقارنة بتتصفّر: CMP.cats فاضي في التصفير وفي تعديل خانة العروض', () => {
  assert.match(html, /var CMP=\{last:null,notices:null,busy:false,offers:\[\],src:'',cats:\[\]\}/);
  assert.match(html, /CMP\.src='';CMP\.busy=false;CMP\.cats=\[\]/);
  assert.match(html, /CMP\.src='';cmpPickIdx=null;CMP\.cats=\[\]/);
});
