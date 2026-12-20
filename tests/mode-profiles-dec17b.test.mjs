import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor, html } from './prompt-harness.mjs';

/* البندان ٢٥٨ و٢٥٩ من دفعة ١٧ ديسمبر ٢٠٢٦:
   ملفات الأوضاع (MODE_PROFILES) + تبويبات المقارنة + شرائح المفروشات، والقواميس والهوكات وقواعد SEO. */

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

const mods = new Function([
  grabVar('MODE_PROFILES'), grabVar('AFF_BASE_TAGS'), grabVar('DIVERSE_HOOK_PATTERNS'),
  grabVar('FURNITURE_DEPOSIT_TEMPLATES'),
  html.match(/var FURN_SEG_NO_INVENT=[^\n]*\n/)[0],
  'var __mem={};var store={get:function(k,d){return __mem[k]==null?d:__mem[k]},set:function(k,v){__mem[k]=v;return true}};',
  html.match(/var modeProfileCompare=[^\n]*\n/)[0],
  html.match(/var modeProfileFurniture=[^\n]*\n/)[0],
  grab('currentProfile'), grab('profileGuidance'), grab('rotatePick'),
  html.match(/function capTags\(t,max\)\{[\s\S]*?\n\}/)[0],
  grab('splitTrailingTags'), grab('ensureAffBaseTags'),
  html.match(/var HASH_TAGS_AFF=[^\n]*\n/)[0],
  grabVar('TAG_STOP_WORDS'),
  'return {MODE_PROFILES,currentProfile,profileGuidance,rotatePick,ensureAffBaseTags,FURNITURE_DEPOSIT_TEMPLATES,DIVERSE_HOOK_PATTERNS,AFF_BASE_TAGS,FURN_SEG_NO_INVENT,setCompare:function(k){modeProfileCompare=k},setFurn:function(k){modeProfileFurniture=k}};'
].join('\n'))();

test('ملفات الأوضاع: مقارنة (شاملة/مشروطة) ومفروشات (٥ شرائح) والافتراضي بلا قواعد', () => {
  assert.deepEqual(Object.keys(mods.MODE_PROFILES).sort(), [
    'compare_conditional', 'compare_full', 'compare_open', 'furn_balanced', 'furn_brides', 'furn_clearance', 'furn_mothers', 'furn_wholesale'
  ]);
  assert.equal(mods.MODE_PROFILES.compare_full.isDefault, true);
  assert.equal(mods.MODE_PROFILES.furn_balanced.isDefault, true);
  assert.deepEqual(mods.MODE_PROFILES.compare_full.guidance, []);
  assert.deepEqual(mods.MODE_PROFILES.furn_balanced.guidance, []);
  assert.equal(mods.profileGuidance(mods.MODE_PROFILES.compare_full), '');
  assert.equal(mods.profileGuidance(mods.MODE_PROFILES.furn_balanced), '');
  assert.equal(mods.currentProfile('compare', 'affiliate').key, 'compare_full');
  assert.equal(mods.currentProfile('single', 'furniture').key, 'furn_balanced');
  assert.equal(mods.currentProfile('single', 'affiliate'), null);
});

test('التوصية المشروطة: قاعدة «لو استخدامك كذا…» وممنوع فايز مطلق', () => {
  const g = mods.profileGuidance(mods.MODE_PROFILES.compare_conditional);
  assert.match(g, /ممنوع إعلان فائز مطلق/);
  assert.match(g, /لو استخدامك\/ميزانيتك كذا اختار العرض الأول/);
  assert.match(g, /أسماء العروض وروابطها بتتكتب في الرد/);
});

test('شرائح المفروشات: كل شريحة ليها تركيزها + قاعدة عدم اختلاق الخامة والوزن', () => {
  const brides = mods.profileGuidance(mods.MODE_PROFILES.furn_brides);
  assert.match(brides, /عرائس وتجهيز شقق/);
  assert.match(brides, /التطريز/);
  assert.match(brides, /عدد القطع/);
  const mothers = mods.profileGuidance(mods.MODE_PROFILES.furn_mothers);
  assert.match(mothers, /الغسيل المتكرر/);
  assert.match(mothers, /ثبات الألوان/);
  const whole = mods.profileGuidance(mods.MODE_PROFILES.furn_wholesale);
  assert.match(whole, /دوران البضاعة/);
  assert.match(whole, /المحلة/);
  const clear = mods.profileGuidance(mods.MODE_PROFILES.furn_clearance);
  assert.match(clear, /الندرة/);
  [brides, mothers, whole, clear].forEach((g) => {
    assert.match(g, /ممنوع تخمينهما/);
    assert.match(g, /عدد القطع، الألوان\/الرسومات، الاستخدام/);
    assert.match(g, /الشحن والدفع عند الاستلام/);
  });
});

test('البرومبت: الافتراضي زي ما هو، والمشروط والمفروشات بيضيفوا قواعدهم', () => {
  const base = buildPromptFor('affiliate', { mode: 'compare' });
  assert.doesNotMatch(base, /ممنوع إعلان فائز مطلق/);
  const cond = buildPromptFor('affiliate', { mode: 'compare', profile: mods.MODE_PROFILES.compare_conditional });
  assert.match(cond, /ممنوع إعلان فائز مطلق/);
  assert.match(cond, /لو استخدامك\/ميزانيتك كذا اختار/);
  const furnBase = buildPromptFor('furniture');
  assert.doesNotMatch(furnBase, /الشريحة المستهدفة المختارة/);
  const furnBrides = buildPromptFor('furniture', { profile: mods.MODE_PROFILES.furn_brides });
  assert.match(furnBrides, /الشريحة المستهدفة المختارة: عرائس وتجهيز شقق/);
  assert.match(furnBrides, /ممنوع تخمينهما/);
});

test('قاموس العربون والشحن: ٥ قوالب بقيمة ٥٠٠ جنيه وشروط شركة الشحن، والتناوب بيلف عليهم', () => {
  assert.equal(mods.FURNITURE_DEPOSIT_TEMPLATES.length, 5);
  mods.FURNITURE_DEPOSIT_TEMPLATES.forEach((t) => {
    assert.match(t, /500 جنيه/);
    assert.match(t, /الاستلام/);
  });
  const a = mods.rotatePick(mods.FURNITURE_DEPOSIT_TEMPLATES, 'k');
  const b = mods.rotatePick(mods.FURNITURE_DEPOSIT_TEMPLATES, 'k');
  assert.notEqual(a, b);
  const seen = new Set();
  for (let i = 0; i < 5; i++) seen.add(mods.rotatePick(mods.FURNITURE_DEPOSIT_TEMPLATES, 'k'));
  assert.equal(seen.size, 5);
});

test('مكتبة الهوكات فيها ١٥ قالب، والبرومبت بيطلب التنويع', () => {
  assert.equal(mods.DIVERSE_HOOK_PATTERNS.length, 15);
  const p = buildPromptFor('affiliate', { mode: 'compare' });
  assert.match(p, /تنويع الهوك/);
  assert.match(p, /سؤال القرار الذكي/);
  /* المفروشات ليها قواعد افتتاحية خاصة، فالمكتبة مش بتتحط في برومبتها */
  assert.doesNotMatch(buildPromptFor('furniture'), /تنويع الهوك/);
});

test('قواعد SEO: كلمات أول سطرين مرنة حسب المنتج + ٣ هاشتاجات أساسية + ممنوع سعر جامد في كابشن الأفلييت', () => {
  const p = buildPromptFor('affiliate', { mode: 'compare' });
  /* قرار المستخدم ١٨ ديسمبر ٢٠٢٦: كلمات SEO بقت مرنة حسب نوع المنتج، مش مطبخ إجبارياً */
  assert.match(p, /كلمات التنظيم والحلول الذكية للبيت/);
  assert.match(p, /ممنوع تحشر كلمة «مطبخ» في منتج مش مطبخي/);
  assert.match(p, /#حلول_ذكية #تنظيم_البيت #أدوات_عملية/);
  assert.match(p, /ممنوع تثبيت رقم سعر جامد/);
  /* منتج مطبخي بياخد كلمات المطبخ */
  const kitchen = buildPromptFor('affiliate', { mode: 'compare', product: 'منظم أدراج المطبخ', offers: 'منظم بلاستيك ٣ أدراج' });
  assert.match(kitchen, /كلمات المطبخ والتنظيم/);
  assert.doesNotMatch(buildPromptFor('furniture'), /ممنوع تثبيت رقم سعر جامد/);
});

test('الكود بيضمن الهاشتاجات الأساسية الخمسة في كابشن الأفلييت (٧ بالظبط)', () => {
  const out = mods.ensureAffBaseTags('نص الكابشن عن المنتج.\n\n#تنظيم #عرض_اليوم', 7);
  const tags = out.split('\n').pop().split(' ');
  assert.equal(tags.length, 7, out);
  assert.deepEqual(tags.slice(0, 5), mods.AFF_BASE_TAGS);
  assert.ok(tags.includes('#تنظيم'));
  assert.ok(tags.includes('#عرض_اليوم'));
  /* مفيش تكرار لو بعض الوسوم الأساسية موجودة أصلاً في كابشن الموديل */
  const again = mods.ensureAffBaseTags('نص.\n\n#حلول_ذكية #تنظيم_المطبخ #أدوات_المطبخ #شاحن #كابل', 7);
  const t2 = again.split('\n').pop().split(' ');
  assert.equal(t2.length, 7);
  assert.equal(new Set(t2).size, 7);
});

test('الواجهة: تبويب المقارنة الداخلي وشرائح المفروشات متوصلين', () => {
  assert.match(html, /id="cmp-profile"/);
  assert.match(html, /data-cmp-profile="compare_full"/);
  assert.match(html, /data-cmp-profile="compare_conditional"/);
  assert.match(html, /id="furn-seg"/);
  assert.match(html, /data-furn-seg="furn_brides"/);
  assert.match(html, /function setCmpProfile\(key\)\{/);
  assert.match(html, /function setFurnSeg\(key\)\{/);
  assert.match(html, /function syncProfileUI\(mode,ptp\)\{/);
  assert.match(html, /var prof=currentProfile\(mode,effPtype\(mode\)\);/);
  /* قالب العربون بيتضاف في آخر التعليق الأول للمفروشات */
  assert.match(html, /if\(effPtype\(mode\)==='furniture'\)\{[\s\S]{0,220}rotatePick\(FURNITURE_DEPOSIT_TEMPLATES,'aff_deposit_idx'\)/);
});
