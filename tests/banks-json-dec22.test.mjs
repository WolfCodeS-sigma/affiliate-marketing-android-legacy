import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (دفعة 22a، المهمة ٢-١): banks.json مرآة للبنوك الثابتة + لودر آمن.
   التطابق بيتفرض باختبار (مش بالنية)، واللودر بيرمي أي ملف ناقص قاعدة مقفولة ويرجع للكود. */

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const banksPath = new URL('../assets/instructions/banks.json', import.meta.url);
const doc = JSON.parse(fs.readFileSync(banksPath, 'utf8'));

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
const codeApi = new Function([
  pick(/var INS_GENERAL=\[[\s\S]*?\n\]\.join\('\\n'\);\n/),
  pick(/var INS_AFFILIATE=\[[\s\S]*?\n\]\.join\('\\n'\);\n/),
  pick(/var INS_FURNITURE=\[[\s\S]*?\n\]\.join\('\\n'\);\n/),
  pick(/var TPL_SLOTS=\{[\s\S]*?\n\};\n/),
  pick(/var HASH_TAGS_AFF=\d+,HASH_TAGS_GENERAL=\d+,HASH_TAGS_FURN=\d+;\n/),
  pick(/var AFF_BASE_TAGS=\[[^\n]*\n/),
  pick(/var FURNITURE_DEPOSIT_TEMPLATES=\[[\s\S]*?\n\];\n/),
  pick(/var HOOK_RECENT=\d+;\n/),
  pick(/function hookPairs\(src\)\{[^\n]*\n/),
  pick(/var FURN_HOOKS_SRC=\{[\s\S]*?\n\};\n/),
  pick(/var FURN_HOOKS=\(function\(\)\{[\s\S]*?\}\)\(\);\n/),
  pick(/var AFF_HOOKS=hookPairs\('[^\n]*\n/),
  pick(/var CMP_HOOKS=hookPairs\('[^\n]*\n/),
].join('\n') + '\nreturn {INS_GENERAL,INS_AFFILIATE,INS_FURNITURE,TPL_SLOTS,HASH_TAGS_AFF,AFF_BASE_TAGS,FURNITURE_DEPOSIT_TEMPLATES,FURN_HOOKS,AFF_HOOKS,CMP_HOOKS};')();

function loader(banks) {
  return new Function([
    'var BANKS_VERSION=1,BANKS=null,BANKS_STATUS="code";',
    'var HASH_TAGS_AFF=7,HASH_TAGS_GENERAL=5,HASH_TAGS_FURN=3;',
    pick(/var INS_GENERAL=\[[\s\S]*?\n\]\.join\('\\n'\);\n/),
    pick(/var INS_AFFILIATE=\[[\s\S]*?\n\]\.join\('\\n'\);\n/),
    pick(/var INS_FURNITURE=\[[\s\S]*?\n\]\.join\('\\n'\);\n/),
    pick(/var TPL_SLOTS=\{[\s\S]*?\n\};\n/),
    pick(/var AFF_BASE_TAGS=\[[^\n]*\n/),
    pick(/var FURNITURE_DEPOSIT_TEMPLATES=\[[\s\S]*?\n\];\n/),
    pick(/var HOOK_RECENT=\d+;\n/),
    pick(/function hookPairs\(src\)\{[^\n]*\n/),
    pick(/var FURN_HOOKS_SRC=\{[\s\S]*?\n\};\n/),
    pick(/var FURN_HOOKS=\(function\(\)\{[\s\S]*?\}\)\(\);\n/),
    pick(/var AFF_HOOKS=hookPairs\('[^\n]*\n/),
    pick(/var CMP_HOOKS=hookPairs\('[^\n]*\n/),
    grab('banksHas'), grab('bankGet'), grab('banksValid'), grab('banksApply'),
  ].join('\n') + '\nBANKS=' + JSON.stringify(banks) + ';\n' +
    'var applied=' + (banks ? 'banksApply(BANKS)' : 'false') + ';\n' +
    'return {bankGet,banksValid,banksApply,applied,INS_GENERAL,INS_FURNITURE,AFF_BASE_TAGS,FURN_HOOKS,CMP_HOOKS,TPL_SLOTS,FURNITURE_DEPOSIT_TEMPLATES};')();
}

test('banks.json: نسخة ١ وكل البنوك موجودة', () => {
  assert.equal(doc.version, 1);
  ['ins', 'hooks', 'slots', 'hashtags', 'deposit'].forEach((k) => assert.ok(doc.banks[k], 'bank ' + k));
  assert.deepEqual(Object.keys(doc.banks.hooks).sort(), ['aff', 'cmp', 'furn_balanced', 'furn_brides', 'furn_clearance', 'furn_mothers', 'furn_wholesale']);
});

test('تطابق تام مع الكود: التعليمات والهوكات والخانات وقالب العربون والهاشتاجات', () => {
  assert.deepEqual(doc.banks.ins.general, codeApi.INS_GENERAL.split('\n').slice(1));
  assert.deepEqual(doc.banks.ins.affiliate, codeApi.INS_AFFILIATE.split('\n').slice(1));
  assert.deepEqual(doc.banks.ins.furniture, codeApi.INS_FURNITURE.split('\n').slice(1));
  assert.deepEqual(doc.banks.hooks.aff, codeApi.AFF_HOOKS);
  assert.deepEqual(doc.banks.hooks.cmp, codeApi.CMP_HOOKS);
  ['furn_balanced', 'furn_brides', 'furn_mothers', 'furn_wholesale', 'furn_clearance'].forEach((seg) => {
    assert.deepEqual(doc.banks.hooks[seg], codeApi.FURN_HOOKS[seg], seg);
  });
  assert.deepEqual(doc.banks.slots, codeApi.TPL_SLOTS);
  assert.deepEqual(doc.banks.deposit, codeApi.FURNITURE_DEPOSIT_TEMPLATES);
  assert.deepEqual(doc.banks.hashtags.aff.fixed, codeApi.AFF_BASE_TAGS);
  assert.equal(doc.banks.hashtags.aff.count, codeApi.HASH_TAGS_AFF);
  assert.equal(doc.banks.hashtags.general.count, 5);
  assert.equal(doc.banks.hashtags.furn.count, 3);
});

test('الملف اللي بنشحنه بيعدّي الفاليديشن', () => {
  const api = loader(doc);
  assert.equal(api.banksValid(doc), '');
  assert.ok(api.bankGet('ins'));
  assert.ok(api.bankGet('hooks'));
});

test('ملف تالف أو ناقص قاعدة مقفولة بيترفض ويرجع للكود', () => {
  const clone = () => JSON.parse(JSON.stringify(doc));
  const cases = [];
  let d = clone(); d.version = 2; cases.push([d, 'version']);
  d = clone(); d.banks.ins.furniture[2] = '3. اكتب السعر في الكابشن.'; cases.push([d, 'furniture-no-price']);
  d = clone(); d.banks.ins.furniture[5] = '6. الشحن سريع.'; cases.push([d, 'furniture-deposit']);
  d = clone(); d.banks.ins.general[5] = '6. الكلمات المفتاحية.'; cases.push([d, 'general-hashtags']);
  d = clone(); d.banks.deposit[0] = '📦 شحن لكل المحافظات.'; cases.push([d, 'deposit-locked']);
  d = clone(); d.banks.hooks.aff = d.banks.hooks.aff.map((x) => ({ h: x.h, w: '' })); cases.push([d, 'hooks-bad-aff']);
  d = clone(); d.banks.hashtags.aff.fixed = ['#واحد', '#اتنين']; cases.push([d, 'tags-count']);
  cases.forEach(([bad, why]) => assert.equal(loader(bad).banksValid(bad), why));
});

test('من غير الملف: bankGet بيرجّع null والبنوك زي ما هي في الكود', () => {
  const api = loader(null);
  assert.equal(api.bankGet('ins'), null);
  assert.equal(api.applied, false);
  assert.deepEqual(api.INS_FURNITURE.split('\n').slice(1), codeApi.INS_FURNITURE.split('\n').slice(1));
  assert.deepEqual(api.AFF_BASE_TAGS, codeApi.AFF_BASE_TAGS);
});

test('بالملف: banksApply بيطبّق على نفس الثوابت اللي الكود بيقرأ منها', () => {
  const d = JSON.parse(JSON.stringify(doc));
  d.banks.ins.general[0] = '1. السيو: بند معدّل في الملف.';
  d.banks.hashtags.aff.fixed = ['#أ', '#ب', '#ج', '#د', '#ه', '#و', '#ز'];
  d.banks.deposit = d.banks.deposit.slice(0, 1);
  const api = loader(d);
  assert.equal(api.applied, true);
  assert.equal(api.INS_GENERAL.split('\n')[1], '1. السيو: بند معدّل في الملف.');
  assert.equal(api.INS_GENERAL.split('\n')[0], codeApi.INS_GENERAL.split('\n')[0], 'سطر العنوان ما اتغيّرش');
  assert.deepEqual(api.AFF_BASE_TAGS, ['#أ', '#ب', '#ج', '#د', '#ه', '#و', '#ز']);
  assert.equal(api.FURNITURE_DEPOSIT_TEMPLATES.length, 1);
  assert.equal(api.FURN_HOOKS.furn_brides.length, 10);
});

test('الكود بيقرأ البنوك من الثوابت دي فعلاً، والتحميل قبل التشغيل', () => {
  assert.match(grab('resBaseItems'), /INS_FURNITURE/);
  assert.match(grab('hookBankFor'), /FURN_HOOKS\[seg\]/);
  assert.match(grab('tplBlock'), /TPL_SLOTS\[ptp\]/);
  assert.match(grab('ensureAffBaseTags'), /AFF_BASE_TAGS\.forEach/);
  assert.match(html, /rotatePick\(FURNITURE_DEPOSIT_TEMPLATES/);
  assert.match(grab('banksLoad'), /fetch\('assets\/instructions\/banks\.json'/);
  assert.match(grab('banksLoad'), /banksApply\(d\)/);
  assert.match(html, /await loadSettings\(\);await banksLoad\(\);resInit\(\);/);
});

test('البناء بينسخ banks.json لـwww وبيوقف لو ناقص', () => {
  const build = fs.readFileSync(new URL('../scripts/build-web.mjs', import.meta.url), 'utf8');
  assert.match(build, /assets','instructions','banks\.json'/);
  assert.match(build, /must be version 1 with a banks object/);
  assert.match(build, /www','assets','instructions','banks\.json'/);
});
