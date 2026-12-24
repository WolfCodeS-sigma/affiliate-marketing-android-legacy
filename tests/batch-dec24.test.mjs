import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPromptFor } from './prompt-harness.mjs';

/* دفعة ٢٤ ديسمبر ٢٠٢٦ (بند ٢، ٣، ٤، ٥): عزل الحالة، محرك الهوكات، المرجع البصري، وتنظيف الواجهة. */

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

/* ---------- بند ٢: عزل الحالة ---------- */

test('resetCampaignState موجودة وبتصفّر كل اللي المستخدم سمّاه', () => {
  const fn = grab('resetCampaignState');
  assert.match(fn, /state\.last=null/);
  for (const field of ['o-hook', 'o-price']) assert.ok(fn.includes("'" + field + "'"), field);
  assert.match(fn, /\$\('#o-ov'\+i\)/, 'النص على الشاشة لكل مشهد');
  assert.match(fn, /\$\('#o-tts'\+i\)/, 'النص المُشكّل للصوت لكل مشهد');
  assert.match(fn, /res\.hidden=true;res\.innerHTML=''/, 'العنوان والوصف والكابشن والتعليقات');
  assert.match(fn, /IMGS\.forEach\(releaseImgItem\);revokeImgUrls\(\)/, 'الصور');
  assert.match(fn, /store\.set\(STK,\{\}\)/, 'الخانات');
  assert.match(fn, /opts\.images!==false/, 'الصور بتتمسح افتراضياً وبتتسيب لما يتطلب');
});

test('الحملة السابقة بتتصفّر قبل بناء الجديدة لو المنتج اتغيّر', () => {
  const analyze = grab('analyze');
  assert.match(analyze, /resetCampaignState\('new-product',\{images:false\}\)/);
  assert.match(analyze, /prevKey!==nextKey/);
});

test('التبديل بين المفروشات والأفلييت بيصفّر الحملة، والتبديل لغيرهما لأ', () => {
  const fn = grab('isPathSwitch');
  const isPathSwitch = new Function(fn + '\nreturn isPathSwitch;')();
  assert.equal(isPathSwitch('furniture', 'affiliate'), true);
  assert.equal(isPathSwitch('affiliate', 'furniture'), true);
  assert.equal(isPathSwitch('furniture', 'general'), false);
  assert.equal(isPathSwitch('general', 'affiliate'), false);
  assert.equal(isPathSwitch('furniture', 'furniture'), false);
  assert.match(grab('setPtype'), /isPathSwitch\(prev,ptype\)\)\{try\{resetCampaignState\('path-switch'\)\}/);
});

/* ---------- بند ٣: محرك الهوكات ---------- */

function angleApi() {
  const src = [
    html.match(/var HOOK_ANGLES=\[[\s\S]*?\n\];\n/)[0],
    html.match(/var HOOK_ANGLE_KEY=[^\n]*\n/)[0],
    html.match(/var LAST_HOOK_ANGLE=[^\n]*\n/)[0],
    'var store={d:{},get:function(k,x){return this.d[k]==null?x:this.d[k]},set:function(k,v){this.d[k]=v;return true}};',
    grab('hookAngleNext'),
    grab('hookRecentOpenings'),
    grab('cleanOnScreenHook'),
  ].join('\n');
  return new Function(src + '\nreturn {HOOK_ANGLES,hookAngleNext,hookRecentOpenings,cleanOnScreenHook,store};')();
}

test('محرك الهوكات فيه ٨ زوايا بيع، كل واحدة ليها اسم وقاعدة', () => {
  const api = angleApi();
  assert.equal(api.HOOK_ANGLES.length, 8);
  const ids = new Set();
  api.HOOK_ANGLES.forEach((a) => {
    assert.ok(a.id && a.label && a.rule, JSON.stringify(a));
    assert.ok(!ids.has(a.id), 'زاوية مكررة: ' + a.id);
    ids.add(a.id);
  });
});

test('الزاوية بتدور بالتتابع في كل توليد وبترجع لأول واحدة بعد التامنة', () => {
  const api = angleApi();
  const seen = [];
  for (let i = 0; i < 8; i++) seen.push(api.hookAngleNext().id);
  assert.equal(new Set(seen).size, 8, 'كل زاوية اتاخدت مرة قبل التكرار');
  assert.equal(api.hookAngleNext().id, seen[0], 'وبعد التامنة بترجع للأولى');
});

test('النص على الشاشة بيتقص لـ٧ كلمات والإيموجي بيتشال', () => {
  const api = angleApi();
  assert.equal(api.cleanOnScreenHook('الهدوم بتوبر بعد تاني غسلة 😩'), 'الهدوم بتوبر بعد تاني غسلة');
  assert.equal(api.cleanOnScreenHook('واحد اتنين تلاتة أربعة خمسة ستة سبعة تمانية'), 'واحد اتنين تلاتة أربعة خمسة ستة سبعة');
  assert.equal(api.cleanOnScreenHook('  '), '');
});

test('الرد لازم يحتوي on_screen_hook و voiceover_hook', () => {
  assert.match(html, /p\.on_screen_hook=str\(\);/);
  assert.match(html, /p\.voiceover_hook=str\(\);/);
  const rec = html.slice(html.indexOf('var rec={'), html.indexOf('/* بنك الهوكات (21c)'));
  assert.match(rec, /onScreenHook:cleanOnScreenHook\(r\.on_screen_hook\)/);
  assert.match(rec, /voiceoverHook:String\(r\.voiceover_hook\|\|''\)\.trim\(\)/);
});

test('البرومبت بيطلب الهوك المزدوج والزاوية الحالية وممنوع النسخ من البنك', () => {
  const p = buildPromptFor('furniture', {});
  assert.match(p, /محرك الهوك \(إلزامي/);
  assert.match(p, /زاوية الهوك المطلوبة في التوليد ده: «/);
  assert.match(p, /on_screen_hook: النص اللي بيتكتب على الشاشة في المشهد الأول، من 4 لـ7 كلمات بالظبط/);
  assert.match(p, /voiceover_hook: نفس الفكرة بالظبط/);
  assert.match(p, /بنسبة 100%/);
  assert.match(p, /ممنوع نسخ أي جملة منها حرفياً/);
  assert.match(p, /ممنوع أي استجداء تفاعل في الهوك/);
});

test('buildPrompt بينادي محرك الزوايا مرة واحدة لكل توليد وبيسجّل الزاوية', () => {
  const src = grab('buildPrompt');
  assert.equal((src.match(/hookAngleNext\(\)/g) || []).length, 1, 'دورة واحدة بس لكل توليد');
  assert.match(src, /var hookAngle=hookAngleNext\(\);/);
  assert.match(src, /var hookBanned=hookRecentOpenings\(HOOK_RECENT_CAMPAIGNS\);/);
  assert.match(src, /markHooksUsed\(hookBank,hookExamples\)/);
  assert.match(html, /hookAngle:\(LAST_HOOK_ANGLE\?LAST_HOOK_ANGLE\.id:''\)/);
});

/* ---------- بند ٤: المرجع البصري ---------- */

test('قيد المرجع البصري بنص المستخدم الحرفي في كل توليد صورة', () => {
  const rule = 'Preserve the exact shape, color, texture, proportions, and design details of the reference product image without altering the product itself; only place it in a realistic Egyptian home usage scenario (or show the daily problem it solves / the clean result after using it).';
  assert.ok(html.includes("var IMG_REFERENCE_RULE='" + rule + "';"), 'النص الحرفي لازم يكون في الكود');
  assert.match(grab('genRoleImage'), /pr=pr\+', '\+IMG_REFERENCE_RULE;/);
});

/* ---------- بند ٥: تنظيف الواجهة ---------- */

test('زر تثبيت التطبيق بيتخفي جوه بيئة أندرويد الأصلية', () => {
  const src = [grab('isNativeApp'), grab('hideInstallOnNative')].join('\n');
  const hidden = {};
  const factory = new Function('window', '$',
    src + '\nreturn {isNativeApp:isNativeApp,hideInstallOnNative:hideInstallOnNative};');
  const el = { hidden: false };
  const $ = () => el;
  const web = factory({ Capacitor: { isNativePlatform: () => false } }, $);
  assert.equal(web.isNativeApp(), false);
  assert.equal(web.hideInstallOnNative(), false);
  assert.equal(el.hidden, false);
  const native = factory({ Capacitor: { isNativePlatform: () => true } }, $);
  assert.equal(native.isNativeApp(), true);
  assert.equal(native.hideInstallOnNative(), true);
  assert.equal(el.hidden, true);
  assert.match(html, /try\{hideInstallOnNative\(\)\}catch\(e\)\{\}/, 'وبتتنادى عند التحميل');
});

test('سطر المنصة المستهدفة بيشرح مصدر المنتج وطريقة الشراء', () => {
  const fn = grab('setDplat');
  assert.match(fn, /الاختيار ده بيحدد مصدر المنتج وطريقة الشراء/);
  assert.match(fn, /منتج من منصة خارجية ولينك أفلييت/);
  assert.match(fn, /بيع مباشر من غير لينك منصة/);
  assert.match(html, /data-dplat="amazon"[\s\S]*?data-dplat="noon"[\s\S]*?data-dplat="jumia"[\s\S]*?data-dplat="own"/, 'الأربع اختيارات زي ما هي');
});

test('واجهة تقسيم الصور مابقتش فيها أرقام ثابتة 5/15/10 ثانية', () => {
  const card = html.slice(html.indexOf('<div class="card" id="c-img">'), html.indexOf('<div class="card" id="c-style">'));
  assert.equal(/5 ث|15 ث|10 ث|أول 5 ثوانٍ|آخر 10 ثوانٍ/.test(card), false, 'الأرقام القديمة اتشالت');
  assert.match(card, /النظام بيزامن الصور مع مشاهد الصوت/);
  assert.match(card, /سلة صور لكل عرض/);
  assert.match(card, /الصفوف بتتقسم ٢ \/ ٣ \/ ٤/);
});
