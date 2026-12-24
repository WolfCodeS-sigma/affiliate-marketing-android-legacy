import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (21c، المهمة ٣): بنوك الهوكات — مفروشات ٥٠ (٥ شرائح × ١٠)، أفلييت ٤٠، مقارنة ١٠،
   كل هوك معاه الكلمة الكبيرة بتاعته، والاختيار بيتجنّب آخر ١٠ هوكات مستخدمة. */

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
  'var MODE_PROFILES={furn_balanced:{key:"furn_balanced",path:"furniture"},furn_brides:{key:"furn_brides",path:"furniture"},furn_mothers:{key:"furn_mothers",path:"furniture"},furn_wholesale:{key:"furn_wholesale",path:"furniture"},furn_clearance:{key:"furn_clearance",path:"furniture"}};',
  'var modeProfileFurniture="furn_brides";',
  'var store={data:{},get:function(k,d){return this.data[k]==null?d:this.data[k]},set:function(k,v){this.data[k]=v;return true}};',
  html.match(/var HOOK_RECENT=[^\n]*\n/)[0],
  html.match(/var FURN_HOOKS_SRC=\{[\s\S]*?\n\};\n/)[0],
  html.match(/var FURN_HOOKS=\(function\(\)\{[\s\S]*?\}\)\(\);\n/)[0],
  html.match(/var AFF_HOOKS=hookPairs\('[^\n]*\n/)[0],
  html.match(/var CMP_HOOKS=hookPairs\('[^\n]*\n/)[0],
  'function resLoad(){return {accepted:{}}}',
  grab('resDate'), grab('rsActiveNow'), grab('rsBankOverrides'), grab('withHookOverrides'),
  grab('hookPairs'), grab('hookBankFor'), grab('pickBankHooks'), grab('markHooksUsed'), grab('applyHookBank'),
].join('\n') + '\nreturn {FURN_HOOKS,AFF_HOOKS,CMP_HOOKS,HOOK_RECENT,hookBankFor,pickBankHooks,markHooksUsed,applyHookBank,store};')();

const SEGS = ['furn_balanced', 'furn_brides', 'furn_mothers', 'furn_wholesale', 'furn_clearance'];

test('بنك المفروشات: ٥ شرائح × ١٠ هوكات = ٥٠، كل هوك معاه كلمة كبيرة', () => {
  SEGS.forEach((seg) => {
    const list = api.FURN_HOOKS[seg];
    assert.equal(list.length, 10, seg);
    list.forEach((x) => {
      assert.ok(x.h.length > 10, seg + ': نص الهوك');
      assert.ok(x.w.length >= 2, seg + ': الكلمة الكبيرة');
    });
  });
  const total = SEGS.reduce((n, seg) => n + api.FURN_HOOKS[seg].length, 0);
  assert.equal(total, 50);
});

test('بنك الأفلييت ٤٠ وبنك المقارنة ١٠', () => {
  assert.equal(api.AFF_HOOKS.length, 40);
  assert.equal(api.CMP_HOOKS.length, 10);
});

test('نصوص الهوكات زي ما المستخدم كتبها (عينة من كل شريحة)', () => {
  assert.equal(api.FURN_HOOKS.furn_balanced[0].h, 'الفرق بين شغل المحلة الأصلي والمقلّد بتحسه من أول غسلة.');
  assert.equal(api.FURN_HOOKS.furn_balanced[0].w, 'أصلي');
  assert.equal(api.FURN_HOOKS.furn_brides[2].h, 'جهاز العروسة الذكية بيبدأ من المصنع، مش من أول محل بتقابليه.');
  assert.equal(api.FURN_HOOKS.furn_mothers[1].w, 'اللحاف');
  assert.equal(api.FURN_HOOKS.furn_wholesale[9].h, 'عايز تكبّر محلك؟ ابدأ بتأمين مصدر موثوق من المحلة.');
  assert.equal(api.FURN_HOOKS.furn_clearance[4].w, 'تصفية');
  assert.equal(api.AFF_HOOKS[0].h, 'وجع ضهرك من الوقفة في المطبخ؟ المشكلة مش فيكي، في الأدوات.');
  assert.equal(api.AFF_HOOKS[39].w, 'الحوض');
  assert.equal(api.CMP_HOOKS[3].h, 'الأرخص مش دايماً الأوفر. شوف الحسبة دي قبل ما تقرر.');
});

test('مفيش تكرار جوه أي بنك ومفيش كلمات استجداء', () => {
  [['furn', SEGS.reduce((a, seg) => a.concat(api.FURN_HOOKS[seg]), [])], ['aff', api.AFF_HOOKS], ['cmp', api.CMP_HOOKS]].forEach(([name, list]) => {
    const seen = new Set();
    list.forEach((x) => {
      assert.equal(seen.has(x.h), false, name + ' تكرار: ' + x.h);
      seen.add(x.h);
      assert.equal(/اكتب|منشن|اعمل شير|اعمل لايك/.test(x.h), false, name + ' استجداء: ' + x.h);
    });
  });
});

test('بنك الشريحة الصح بيتختار حسب الفرع والشريحة', () => {
  assert.equal(api.hookBankFor('furniture', 'single').key, 'furn_furn_brides');
  assert.equal(api.hookBankFor('affiliate', 'single').key, 'aff');
  assert.equal(api.hookBankFor('affiliate', 'compare').key, 'compare');
  assert.equal(api.hookBankFor('general', 'single'), null);
  assert.equal(api.hookBankFor('service', 'single'), null);
});

test('الاختيار بيتجنّب آخر ١٠ هوكات مستخدمة (وبيسيب ٣ على الأقل في البنك الصغير)', () => {
  /* بنك كبير (٤٠ هوك): آخر ١٠ مستخدمين ممنوعين تماماً */
  const big = { key: 'big', list: api.AFF_HOOKS };
  const firstTen = api.pickBankHooks(big, 10, () => 0.3);
  api.markHooksUsed(big, firstTen);
  const usedBig = api.store.get('aff_hook_recent', {})['big'];
  assert.equal(usedBig.length, 10);
  const nextBig = api.pickBankHooks(big, 3, () => 0.7);
  nextBig.forEach((x) => assert.equal(usedBig.indexOf(x.h), -1, 'هوك متجنّب: ' + x.h));
  /* البنك الصغير (١٠ هوكات): بنتجنّب آخر ٧ ونسيب ٣ طازة */
  const small = { key: 'small', list: api.CMP_HOOKS };
  const firstThree = api.pickBankHooks(small, 3, () => 0.2);
  api.markHooksUsed(small, firstThree);
  const nextSmall = api.pickBankHooks(small, 3, () => 0.4);
  assert.equal(nextSmall.length, 3);
  nextSmall.forEach((x) => assert.equal(firstThree.some((f) => f.h === x.h), false, 'مستخدم قبل كده: ' + x.h));
  /* والسجل بيتقص عند ١٠ */
  api.markHooksUsed(big, api.pickBankHooks(big, 3, () => 0.1));
  assert.ok(api.store.get('aff_hook_recent', {})['big'].length <= api.HOOK_RECENT);
});

/* ٢٤ ديسمبر ٢٠٢٦ (بند ٣): البنوك مابقتش بتحل مكان هوكات الموديل — بقت أمثلة أسلوبية في البرومبت بس */
test('applyHookBank مابتحقنش جمل البنك في الحملة، وهوكات الموديل بتفضل زي ما هي', () => {
  const modelHooks = ['هوك المنتج الأول', 'هوك المنتج التاني', 'هوك المنتج التالت'];
  const rec = { ptp: 'affiliate', hooks: modelHooks.slice() };
  api.applyHookBank(rec, 'single');
  assert.deepEqual(rec.hooks, modelHooks, 'هوكات الموديل ما اتلمستش');
  assert.equal(rec.hookWords, undefined, 'مفيش كلمات بنك بتتحقن في الحملة');
  assert.equal(rec.hookBank, 'aff', 'بنك الأمثلة الأسلوبية بيتسجل للتوثيق');
  assert.equal(rec.hook, 0);
});

test('النص على الشاشة بقى on_screen_hook من الموديل، والفويس أوفر voiceover_hook', () => {
  const fn = grab('applyHookToStudio');
  assert.match(fn, /var onScreen=String\(r\.onScreenHook\|\|''\)\.trim\(\)/);
  assert.match(fn, /var vh=String\(r\.voiceoverHook\|\|''\)\.trim\(\)/);
  assert.match(fn, /var o1=\$\('#o-ov1'\);if\(o1\)o1\.value=shown/);
  assert.match(fn, /var t1=\$\('#o-tts1'\);if\(t1\)t1\.value=vh/);
  assert.match(fn, /r\.scenes\[0\]=shown;r\.script=r\.scenes\.join\('\\n'\);/);
  assert.equal(/hookWords/.test(fn), false, 'مفيش كلمات بنك بتتحقن في الاستوديو');
  assert.match(html, /if\(String\(r\.onScreenHook\|\|''\)\.trim\(\)\|\|String\(r\.voiceoverHook\|\|''\)\.trim\(\)\)applyHookToStudio\(r,r\.hook\|\|0\)/);
  assert.match(html, /try\{applyHookBank\(rec,mode\)\}catch\(e\)\{\}/);
});
