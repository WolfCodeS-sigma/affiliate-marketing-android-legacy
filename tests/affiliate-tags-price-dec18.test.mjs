import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor, api as promptApi, html } from './prompt-harness.mjs';

/* البنود ٢ و٣ و٤ من دفعة ١٨ ديسمبر ٢٠٢٦:
   ٢) الهاشتاجات ٥ بالظبط + كلمات Meta SEO مرنة حسب نوع المنتج.
   ٣) تعارض السعر والتعليق المثبت عند غياب الرابط.
   ٤) تفعيل مجموعة «غير قابل للاسترجاع» (noreturn) من notices.json. */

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

const tags = new Function([
  grabVar('AFF_BASE_TAGS'), grabVar('TAG_STOP_WORDS'),
  html.match(/var HASH_TAGS_AFF=[^\n]*\n/)[0],
  grab('ensureAffBaseTags'),
  'return {ensureAffBaseTags,AFF_BASE_TAGS,HASH_TAGS_AFF};'
].join('\n'))();

/* ---------- ٢) الهاشتاجات: ٧ بالظبط (٥ أساسية + ٢ للمنتج)، وآخر سطر بس ---------- */

test('الهاشتاجات الأساسية الخمسة بتغطي المطبخ والبيت الذكي مع بعض', () => {
  assert.deepEqual(tags.AFF_BASE_TAGS, ['#حلول_ذكية', '#تنظيم_البيت', '#أدوات_عملية', '#تنظيم_المطبخ', '#أدوات_المطبخ']);
  assert.equal(tags.HASH_TAGS_AFF, 7);
});

test('الهاشتاجات: سبعة بالظبط، الخمسة الثابتة الأول وبعدهم هاشتاجات المنتج', () => {
  const out = tags.ensureAffBaseTags('كابشن عن المنتج.\n\n#تنظيم #عرض_اليوم #مطبخ', 7);
  const last = out.split('\n').pop().split(' ');
  assert.equal(last.length, 7, out);
  assert.deepEqual(last.slice(0, 5), tags.AFF_BASE_TAGS);
  assert.deepEqual(last.slice(5), ['#تنظيم', '#عرض_اليوم']);
  assert.equal(out.split('\n')[0], 'كابشن عن المنتج.');
});

test('الهاشتاجات: أي هاشتاج جوه متن الكابشن بيتشال من مكانه وينزل آخر سطر', () => {
  const out = tags.ensureAffBaseTags('كابشن #تنظيم وسط الكلام وبعده كلام.\nسطر تاني #عملي.', 7);
  const body = out.split('\n\n')[0];
  assert.equal(/#/.test(body), false, 'مفيش هاشتاج جوه المتن: ' + body);
  assert.match(out, /#تنظيم/);
  assert.equal(out.split('\n').pop().split(' ').length, 7);
});

test('الهاشتاجات: لو الموديل رجّع أقل من سبعة بيتكمّلوا من كلمات اسم المنتج', () => {
  const out = tags.ensureAffBaseTags('كابشن.\n\n#شاحن', 7, ['أدراج المطبخ']);
  const last = out.split('\n').pop().split(' ');
  assert.equal(last.length, 7, out);
  assert.ok(last.includes('#شاحن'));
  assert.ok(last.includes('#أدراج'));
  /* الكلمة اللي بعد السقف مابتتضافش: ٧ بالظبط مش أكتر */
  assert.equal(last.includes('#المطبخ'), false);
  /* الكلمات الوقفية بتتخطى، ومفيش أي وسم زيادة عن السبعة */
  const stop = tags.ensureAffBaseTags('كابشن.\n\n#شاحن', 7, ['قطعة من المنتج']);
  assert.equal(/#قطعة|#من|#المنتج/.test(stop), false, 'الكلمات الوقفية مش هاشتاجات');
  assert.equal(stop.split('\n').pop().split(' ').length, 6);
});

test('الهاشتاجات: مفيش اختراع — من غير اسم منتج ولا هاشتاجات من الموديل يبقى الخمسة الثابتة بس', () => {
  const out = tags.ensureAffBaseTags('كابشن بلا هاشتاجات.', 7, []);
  const last = out.split('\n').pop().split(' ');
  assert.equal(last.length, 5);
  assert.deepEqual(last, tags.AFF_BASE_TAGS);
});

test('البرومبت بيطلب ٧ هاشتاجات في آخر سطر وممنوع هاشتاج جوه المتن', () => {
  const p = buildPromptFor('affiliate', { mode: 'compare' });
  assert.match(p, /\+ هاشتاجين خاصين بالمنتج = 7 بالظبط في آخر سطر واحد، وممنوع أي هاشتاج جوه متن الكابشن/);
  assert.match(p, /#حلول_ذكية #تنظيم_البيت #أدوات_عملية #تنظيم_المطبخ #أدوات_المطبخ/);
  /* المفروشات لسه ٣ */
  const furn = buildPromptFor('furniture', {});
  assert.match(furn, /3 هاشتاجات بالظبط في الآخر/);
});

/* ---------- ٢) كلمات Meta SEO مرنة حسب نوع المنتج ---------- */

test('كلمات SEO: منتج مطبخي بياخد كلمات المطبخ والتنظيم، ومنتج بيتي بياخد التنظيم والحلول الذكية', () => {
  const kitchen = buildPromptFor('affiliate', { mode: 'compare', product: 'منظم أدراج المطبخ', offers: 'منظم بلاستيك 3 أدراج' });
  assert.match(kitchen, /كلمات المطبخ والتنظيم/);
  const home = buildPromptFor('affiliate', { mode: 'compare', product: 'منظم كابلات', offers: 'منظم أسلاك للشاحن' });
  assert.match(home, /كلمات التنظيم والحلول الذكية للبيت/);
  assert.doesNotMatch(home, /كلمات المطبخ والتنظيم/);
  /* القاعدة بتقول صريح: ممنوع حشر «مطبخ» في منتج مش مطبخي */
  assert.match(home, /ممنوع تحشر كلمة «مطبخ» في منتج مش مطبخي/);
});

/* ---------- ٣) تعارض السعر ---------- */

test('سطور المنصات مبقتش توهم الموديل إنه يكتب السعر في الكابشن', () => {
  const plat = promptApi.TPL_PLAT;
  for (const key of ['amazon', 'noon', 'jumia', 'own']) {
    assert.equal(/الكابشن/.test(plat[key]) && /السعر[^.]*بيظهر/.test(plat[key]), false, key + ': مفيش وعد بظهور السعر في الكابشن');
  }
  /* وقاعدة السعر بقت سطر واحد حسب نوع المنتج */
  assert.match(promptApi.TPL_PLAT_PRICE.affiliate, /ممنوع رقم سعر جامد جوه الكابشن/);
  assert.match(promptApi.TPL_PLAT_PRICE.general, /السعر اللي المستخدم كتبه بيظهر زي ما هو/);
});

test('برومبت الأفلييت المفرد على أمازون: قاعدة السعر الممنوعة بتحل محل السطر القديم', () => {
  const p = buildPromptFor('affiliate', { dp: 'amazon', aff: 'https://www.amazon.eg/dp/B0TEST' });
  assert.match(p, /قاعدة السعر: ممنوع رقم سعر جامد جوه الكابشن/);
  assert.doesNotMatch(p, /سعر المنتج اللي المستخدم كتبه بيظهر زي ما هو في الكابشن/);
});

/* ---------- ٣) التعليق المثبت عند غياب الرابط ---------- */

test('من غير رابط: البرومبت بيمنع «افتح الردود» في التعليق الأول', () => {
  const p = buildPromptFor('affiliate', { dp: 'amazon', aff: '', mode: 'single' });
  assert.doesNotMatch(p, /تطلب من القارئ يفتح الردود/);
  assert.match(p, /ممنوع أي إشارة لفتح الردود أو لكلمة «الرابط» أو «الردود»/);
  assert.match(p, /اكتفي بملخص المنتج والنصيحة العملية/);
});

test('مع رابط: سطر «افتح الردود» بيفضل زي ما هو', () => {
  const p = buildPromptFor('affiliate', { dp: 'amazon', aff: 'https://www.amazon.eg/dp/B0TEST' });
  assert.match(p, /جملة قصيرة واحدة تطلب من القارئ يفتح الردود \(Replies\) على التعليق لأن الرابط هناك/);
});

test('وضع التوصية المشروطة: التعليق الأول بيوجّه للردود بس لما يكون فيه رابط لعرض واحد على الأقل', () => {
  const COND = promptApi.MODE_PROFILES.compare_conditional;
  const withLink = buildPromptFor('affiliate', { mode: 'compare', profile: COND, cond: { offers: 'عروض', hasLink: true, specs: [] } });
  assert.match(withLink, /تطلب من القارئ يفتح الردود/);
  const noLink = buildPromptFor('affiliate', { mode: 'compare', profile: COND, cond: { offers: 'عروض', hasLink: false, specs: [] } });
  assert.doesNotMatch(noLink, /تطلب من القارئ يفتح الردود/);
});

/* ---------- ٤) مجموعة «غير قابل للاسترجاع» ---------- */

test('appNoticeLines بتمرر notReturnable لـpickNotices', () => {
  const src = grab('appNoticeLines');
  assert.match(src, /function appNoticeLines\(noPrice,notReturnable\)/);
  assert.match(src, /window\.WOLF_COMPARE\.pickNotices\(notices,prev,\{notReturnable:!!notReturnable\}\)/);
  /* السلوك الحقيقي: الفلاج بيوصل للدالة اللي بتختار السطور */
  const seen = [];
  const fn = new Function('cmpLoadNotices', 'store', 'window', src + '\nreturn appNoticeLines;')(
    () => Promise.resolve({ groups: {} }),
    { get: () => ({}), set: () => true },
    { WOLF_COMPARE: { pickNotices: (notices, prev, opts) => { seen.push(opts); return { lines: [], state: {} }; } } }
  );
  return fn(false, true).then(() => fn(false, false)).then(() => {
    assert.deepEqual(seen[0], { notReturnable: true });
    assert.deepEqual(seen[1], { notReturnable: false });
  });
});

test('noticesForRun بيمرر الحالة من العرض، والمفروشات لسه بترجع فاضي', () => {
  assert.match(html, /function noticesForRun\(mode,noPrice,notReturnable\)\{/);
  assert.match(html, /var noticesP=noticesForRun\(mode,pcfg\.noPrice,cmpNotReturnable\(pickedOffer,condRun\)\);/);
  assert.match(html, /return appNoticeLines\(noPrice,notReturnable\)\.catch/);
});

test('cmpNotReturnable: العرض المختار، وكل العروض في الوضع المشروط', () => {
  /* الدالة الحقيقية من المصدر مع CMP ثابت، ونفس شرط الصلاحية */
  const make = (rows) => new Function('ROWS', [
    html.match(/var CMP_COND_MAX=[^\n]*\n/)[0],
    'var CMP={last:{rows:ROWS},src:""};',
    'function cmpFresh(){return true}',
    grab('cmpReadableRows'), grab('cmpNotReturnable'),
    'return cmpNotReturnable;'
  ].join('\n'))(rows);
  const single = make([{ offer: { notReturnable: true } }]);
  assert.equal(single({ offer: { notReturnable: true } }, false), true, 'العرض المختار غير قابل للاسترجاع');
  assert.equal(single({ offer: { notReturnable: false } }, false), false);
  const all = make([{ offer: { notReturnable: true } }, { offer: { notReturnable: true } }]);
  assert.equal(all(null, true), true, 'كل العروض غير قابلة للاسترجاع');
  const some = make([{ offer: { notReturnable: true } }, { offer: { notReturnable: false } }]);
  assert.equal(some(null, true), false, 'عرض واحد بس غير قابل للاسترجاع: مفيش سطر عام');
  assert.equal(some(null, false), false, 'من غير وضع مشروط ومن غير اختيار: مفيش سطر');
});

/* ---------- ٥) بقايا الطول القديم ---------- */

test('جملة «ويلتزم بنطاق 350 إلى 400 كلمة» اتشالت من التعليمات العامة', () => {
  assert.doesNotMatch(promptApi.INS_GENERAL, /350 إلى 400/);
  assert.match(promptApi.INS_GENERAL, /طوله حسب منصته زي ما هو محدد في قواعد طول الكابشن/);
  const p = buildPromptFor('affiliate', {});
  assert.doesNotMatch(p, /350 إلى 400/);
  assert.match(p, /كابشن فيسبوك من 120 إلى 250 كلمة/);
});
