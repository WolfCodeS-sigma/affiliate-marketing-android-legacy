import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (21c، المهمة ٢): دعوة متابعة ناعمة في كابشن المفروشات والأفلييت قبل التنبيهات والهاشتاجات،
   من غير أي كلمة ممنوعة (تم / منشن / اكتب)، وفلتر الاستجداء بيسيبها ويمنع الباقي. */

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
  html.match(/var FOLLOW_LINE=\{[\s\S]*?\n\};\n/)[0],
  html.match(/var BAIT_RE=[^\n]*\n/)[0],
  'function splitTrailingTags(t){var m=String(t||"").match(/\\n\\s*#[^\\n]*$/);if(!m)return {body:String(t||""),tags:""};return {body:String(t||"").slice(0,m.index),tags:m[0].trim()}}',
  'function dropSentences(t,re){return String(t||"").split("\\n").map(function(line){var out=line.replace(/[^.!؟\\n]+[.!؟]?/g,function(sn){return re.test(sn)?"":sn});return out.replace(/[ \\t]{2,}/g," ").trim()}).filter(function(l,i,a){return l||(i>0&&a[i-1])}).join("\\n").replace(/\\n{3,}/g,"\\n\\n").trim()}',
  grab('addFollowLine'),
  grab('stripBait'),
].join('\n') + '\nreturn {FOLLOW_LINE,addFollowLine,stripBait,BAIT_RE};')();

test('سطر المتابعة موجود بالنص المطلوب للفرعين', () => {
  assert.equal(api.FOLLOW_LINE.furniture, 'تابعوا الصفحة عشان يوصلكم كل جديد من تشكيلة مصانع المحلة جملة وقطاعي أول بأول ✨');
  assert.equal(api.FOLLOW_LINE.affiliate, 'تابعوا الصفحة عشان يوصلكم أذكى حلول البيت وعروض أمازون المضمونة يومياً ✨');
  /* مفيش سطر للعام/الخدمة */
  assert.equal(api.FOLLOW_LINE.general, undefined);
  assert.equal(api.FOLLOW_LINE.service, undefined);
});

test('السطر بيتحط قبل الهاشتاجات ومش بيتكرر', () => {
  const cap = 'وجع ضهرك من الوقفة في المطبخ؟ المشكلة مش فيكي، في الأدوات.\n\n#حلول_ذكية #تنظيم_البيت';
  const out = api.addFollowLine(cap, 'affiliate');
  const iFollow = out.indexOf('تابعوا الصفحة');
  const iTags = out.indexOf('#حلول_ذكية');
  assert.ok(iFollow > 0 && iTags > iFollow, 'السطر قبل الهاشتاجات');
  assert.equal(out.split('تابعوا الصفحة').length - 1, 1, 'مرة واحدة بس');
  /* لو الكابشن فيه السطر خلاص مابيتضافش تاني */
  assert.equal(api.addFollowLine(out, 'affiliate'), out);
  /* من غير هاشتاجات: بينضاف في الآخر */
  assert.ok(api.addFollowLine('جملة الكابشن', 'furniture').endsWith(api.FOLLOW_LINE.furniture));
  /* الفرع اللي مفيش له سطر ما بيتغيرش */
  assert.equal(api.addFollowLine('جملة', 'general'), 'جملة');
  assert.equal(api.addFollowLine('', 'affiliate'), '');
});

test('السطر مفيهوش أي كلمة استجداء تفاعل', () => {
  ['furniture', 'affiliate'].forEach((k) => {
    const line = api.FOLLOW_LINE[k];
    assert.equal(/تم\b|منشن|اكتب|شير|لايك|تاج/.test(line), false, k + ': ' + line);
    assert.equal(api.BAIT_RE.test(line), false, 'فلتر الاستجداء مايمسكش السطر: ' + k);
  });
});

test('فلتر الاستجداء لسه بيمنع «تم» و«منشن» و«اكتب رقم»', () => {
  assert.equal(api.BAIT_RE.test('اكتب تم'), true);
  assert.equal(api.BAIT_RE.test('اكتبوا كلمة تم'), true);
  assert.equal(api.BAIT_RE.test('اكتب رقم 5 في التعليقات'), true);
  assert.equal(api.BAIT_RE.test('منشن 3 أصحابك'), true);
  assert.equal(api.BAIT_RE.test('اعمل شير للبوست'), true);
  /* وجملة متابعة ناعمة مابتتمسكش */
  assert.equal(api.BAIT_RE.test('تابعوا الصفحة عشان يوصلكم كل جديد'), false);
});

test('الكود بيضيف السطر في مسار الكابشنات قبل التنبيهات', () => {
  assert.match(html, /var capPtp=effPtype\(mode\);\s*\n\s*caps=caps\.map\(function\(c\)\{return addFollowLine\(c,capPtp\)\}\);/);
  assert.ok(html.indexOf('addFollowLine(c,capPtp)') < html.indexOf('return addAppNotices(caps,nlines)'), 'السطر قبل التنبيهات');
});

test('قاعدة البرومبت بتسمح بدعوة المتابعة وبتمنع الباقي', () => {
  assert.match(html, /الاستثناء الوحيد المسموح هو دعوة المتابعة الناعمة «تابعوا الصفحة»/);
  assert.match(html, /«اكتب تم»، «اعمل شير»، «اعمل لايك»، «منشن 3 أصحابك»/);
});

test('عدّاد الحفظ في الوضع الفردي بقى بنفس رقم عدّاد المعاينة', () => {
  const fn = grab('gallerySingleCountText');
  assert.match(fn, /نفس الـ'\+n\+' صور اللي في الاستوديو/);
  assert.match(html, /if\(single\)single\.textContent=gallerySingleCountText\(gallerySingleImages\(\)\);/);
  /* عدّاد المعاينة فوق بيقول «تم تحميل N صور» من IMGS.length — نفس المصدر */
  assert.match(html, /var count=IMGS\.length;/);
});
