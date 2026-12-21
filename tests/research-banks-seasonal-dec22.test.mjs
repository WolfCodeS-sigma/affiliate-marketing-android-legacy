import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (دفعة 22a، المهمة ٢-٣): البحث بقى يقترح على بنوك الهوكات كمان (furn_hooks/aff_hooks/cmp_hooks)
   بنفس مسار الموافقة، مع صلاحية موسمية (season_name/from_date/to_date) بتتشال لوحدها بعد تاريخ النهاية. */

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

function make(seed) {
  return new Function([
    pick(/var RS_KEY='aff_research'[^\n]*\n/),
    pick(/var RS_LEGACY=\{[^\n]*\n/),
    pick(/var RS_LABEL=\{[^\n]*\n/),
    pick(/var RS_OPS=\{[^\n]*\n/),
    pick(/var RS_MAX_TEXT=\d+[^\n]*\n/),
    pick(/var RS_MAX_SOURCES=\d+,RS_MAX_SRC_PER=\d+;\n/),
    pick(/var INS_GENERAL=\[[\s\S]*?\n\]\.join\('\\n'\);\n/),
    pick(/var INS_AFFILIATE=\[[\s\S]*?\n\]\.join\('\\n'\);\n/),
    pick(/var INS_FURNITURE=\[[\s\S]*?\n\]\.join\('\\n'\);\n/),
    pick(/var HOOK_RECENT=\d+;\n/),
    pick(/function hookPairs\(src\)\{[^\n]*\n/),
    pick(/var FURN_HOOKS_SRC=\{[\s\S]*?\n\};\n/),
    pick(/var FURN_HOOKS=\(function\(\)\{[\s\S]*?\}\)\(\);\n/),
    pick(/var AFF_HOOKS=hookPairs\('[^\n]*\n/),
    pick(/var CMP_HOOKS=hookPairs\('[^\n]*\n/),
    'var store={data:' + JSON.stringify(seed || {}) + ',get:function(k,d){return this.data[k]==null?d:JSON.parse(JSON.stringify(this.data[k]))},set:function(k,v){this.data[k]=JSON.parse(JSON.stringify(v));return true}};',
    grab('rsValidUrl'), grab('rsSourcesNorm'), grab('rsSourceAdd'), grab('resLoad'), grab('resSave'),
    grab('resDate'), grab('rsBankItemCount'), grab('rsActiveNow'), grab('rsBankOverrides'), grab('withHookOverrides'),
    grab('resBaseItems'), grab('resLine'), grab('resOverlay'), grab('resClean'),
    pick(/var RS_LOCKED=\{[\s\S]*?\n\};\n/), pick(/var RS_LOCK_PATTERNS=\[[\s\S]*?\n\];\n/), grab('rsLockedWhy'),
    grab('rsSeasonOf'), grab('rsNormalize'), pick(/var RS_SCHEMA=[\s\S]*?\}\)\(\);\n/),
  ].join('\n') + '\nreturn {RS_SETS,RS_LABEL,RS_SCHEMA,resLoad,resSave,resOverlay,rsBankItemCount,rsActiveNow,rsBankOverrides,withHookOverrides,rsSeasonOf,rsNormalize,store,AFF_HOOKS,CMP_HOOKS,FURN_HOOKS};')();
}

const SRC = [{ title: 'A', url: 'https://a.example/1' }, { title: 'B', url: 'https://b.example/2' }];

test('البنوك الستة بأسمائها الجديدة والتسميات العربية', () => {
  const api = make();
  assert.deepEqual(api.RS_SETS, ['ins_general', 'ins_affiliate', 'ins_furniture', 'furn_hooks', 'aff_hooks', 'cmp_hooks']);
  api.RS_SETS.forEach((k) => assert.ok(api.RS_LABEL[k], k));
  assert.deepEqual(api.RS_SCHEMA.properties.suggestions.items.properties.set.enum, api.RS_SETS);
  assert.ok(api.RS_SCHEMA.properties.suggestions.items.properties.word);
  assert.ok(api.RS_SCHEMA.properties.suggestions.items.properties.season_name);
  assert.ok(api.RS_SCHEMA.properties.suggestions.items.properties.to_date);
});

test('ترحيل أسماء البنوك القديمة: general/affiliate/furniture → ins_*', () => {
  const api = make({ aff_research: { accepted: { general: [{ id: 'x1', set: 'general', op: 'add', item: 0, text: 'بند قديم مقبول' }], affiliate: [], furniture: [] }, pending: [], sources: [] } });
  const r = api.resLoad();
  assert.equal(r.accepted.ins_general.length, 1);
  assert.equal(r.accepted.ins_general[0].set, 'ins_general');
  assert.ok(!r.accepted.general, 'المفتاح القديم اتشال');
});

test('عدد بنود كل بنك: تعليمات ٩/٨/١٢، هوكات أفلييت ٤٠ ومقارنة ١٠، ومفروشات صفر (إضافة بس)', () => {
  const api = make();
  assert.equal(api.rsBankItemCount('ins_general'), 9);
  assert.equal(api.rsBankItemCount('ins_affiliate'), 8);
  assert.equal(api.rsBankItemCount('ins_furniture'), 12);
  assert.equal(api.rsBankItemCount('aff_hooks'), 40);
  assert.equal(api.rsBankItemCount('cmp_hooks'), 10);
  assert.equal(api.rsBankItemCount('furn_hooks'), 0);
});

test('الصلاحية الموسمية: rsSeasonOf بيرفض التواريخ الغلط وrsActiveNow بيقفل بعد النهاية', () => {
  const api = make();
  assert.deepEqual(api.rsSeasonOf({ season_name: 'رمضان', from_date: '2027-02-08', to_date: '2027-03-09' }), { name: 'رمضان', from: '2027-02-08', to: '2027-03-09' });
  assert.deepEqual(api.rsSeasonOf({ season_name: 'رمضان', from_date: '2027-03-09', to_date: '2027-02-08' }), { name: '', from: '', to: '' });
  assert.deepEqual(api.rsSeasonOf({ season_name: 'رمضان', from_date: '٨ فبراير', to_date: 'x' }), { name: '', from: '', to: '' });
  assert.equal(api.rsActiveNow({ to_date: '2027-03-09' }, '2027-03-10'), false);
  assert.equal(api.rsActiveNow({ to_date: '2027-03-09' }, '2027-03-09'), true);
  assert.equal(api.rsActiveNow({ from_date: '2027-02-08' }, '2027-02-01'), false);
  assert.equal(api.rsActiveNow({}, '2027-02-01'), true);
});

test('withHookOverrides: إضافة وتعديل وحذف بالرقم، والموسمي المنتهي بيتشال لوحده', () => {
  const base = [{ h: 'هوك أول', w: 'أول' }, { h: 'هوك تاني', w: 'تاني' }, { h: 'هوك تالت', w: 'تالت' }];
  const seed = { aff_research: { accepted: {
    ins_general: [], ins_affiliate: [], ins_furniture: [],
    furn_hooks: [], cmp_hooks: [],
    aff_hooks: [
      { id: 'a1', set: 'aff_hooks', op: 'add', item: 0, text: 'هوك موسمي جديد عن رمضان', word: 'رمضان', season_name: 'رمضان', from_date: '2027-02-08', to_date: '2027-03-09', at: 1 },
      { id: 'a2', set: 'aff_hooks', op: 'change', item: 2, text: 'هوك تاني بعد التعديل', word: 'تعديل', at: 2 },
      { id: 'a3', set: 'aff_hooks', op: 'remove', item: 3, text: 'هوك مش مفيد خلاص', at: 3 },
      { id: 'a4', set: 'aff_hooks', op: 'add', item: 0, text: 'هوك دائم جديد', word: 'دائم', at: 4 },
    ],
  }, pending: [], sources: [] } };
  const api = make(seed);
  const now = api.withHookOverrides('aff_hooks', base, '2027-02-20');
  assert.equal(now.length, 4, '٣ أساسي - المحذوف + المضافين = ٤');
  assert.equal(now[1].h, 'هوك تاني بعد التعديل');
  assert.equal(now[1].w, 'تعديل');
  assert.ok(now.some((x) => x.h === 'هوك موسمي جديد عن رمضان'));
  const later = api.withHookOverrides('aff_hooks', base, '2027-03-10');
  assert.ok(!later.some((x) => x.h === 'هوك موسمي جديد عن رمضان'), 'الموسمي المنتهي اترجع');
  assert.ok(later.some((x) => x.h === 'هوك دائم جديد'), 'الدائم فضل');
});

test('resOverlay بياخد التعليمات النشطة بس (الموسمي المنتهي ما يدخلش البرومبت)', () => {
  const seed = { aff_research: { accepted: {
    ins_general: [
      { id: 'g1', set: 'ins_general', op: 'add', item: 0, text: 'بند عام دائم مقبول', at: 10 },
      { id: 'g2', set: 'ins_general', op: 'add', item: 0, text: 'بند رمضان اللي خلص', season_name: 'رمضان', from_date: '2026-02-18', to_date: '2026-03-19', at: 11 },
    ],
    ins_affiliate: [], ins_furniture: [], furn_hooks: [], aff_hooks: [], cmp_hooks: [],
  }, pending: [], sources: [] } };
  const api = make(seed);
  const ov = api.resOverlay('general');
  assert.match(ov, /بند عام دائم مقبول/);
  assert.ok(!ov.includes('بند رمضان اللي خلص'), 'الموسمي المنتهي اتشال من البرومبت');
});

test('rsNormalize: هوك من غير كلمة كبيرة بيترفض، وfurn_hooks تعديل مرفوض، والبند المقفول بيترجع locked', () => {
  const api = make();
  const ok = api.rsNormalize({ set: 'aff_hooks', op: 'add', item: 0, text: 'هوك جديد عن تنظيم المطبخ في الشتا', word: 'المطبخ', sources: [1] }, {}, SRC);
  assert.ok(ok && ok.word === 'المطبخ' && ok.src.length === 1);
  assert.equal(api.rsNormalize({ set: 'aff_hooks', op: 'add', item: 0, text: 'هوك جديد عن تنظيم المطبخ في الشتا', word: '', sources: [1] }, {}, SRC), null);
  assert.equal(api.rsNormalize({ set: 'furn_hooks', op: 'change', item: 2, text: 'تعديل هوك مفروشات قديم', word: 'قديم', sources: [1] }, {}, SRC), null);
  assert.equal(api.rsNormalize({ set: 'aff_hooks', op: 'change', item: 99, text: 'تعديل هوك مش موجود', word: 'موجود', sources: [1] }, {}, SRC), null);
  assert.equal(api.rsNormalize({ set: 'ins_furniture', op: 'change', item: 3, text: 'اكتب السعر في الكابشن', sources: [1] }, {}, SRC).locked, true);
  assert.equal(api.rsNormalize({ set: 'aff_hooks', op: 'add', item: 0, text: 'هوك من غير مصدر خالص', word: 'مصدر', sources: [] }, {}, SRC), null);
});

test('الاقتراح الموسمي بيتحفظ بتواريخه، والاقتراح الدائم من غير تواريخ', () => {
  const api = make();
  const s = api.rsNormalize({ set: 'cmp_hooks', op: 'add', item: 0, text: 'هوك مقارنة عن الجمعة البيضاء', word: 'البيضاء', season_name: 'الجمعة البيضاء', from_date: '2026-11-20', to_date: '2026-11-30', sources: [1, 2] }, {}, SRC);
  assert.equal(s.season_name, 'الجمعة البيضاء');
  assert.equal(s.to_date, '2026-11-30');
  assert.equal(s.src.length, 2);
  const d = api.rsNormalize({ set: 'cmp_hooks', op: 'add', item: 0, text: 'هوك مقارنة دائم', word: 'دائم', sources: [1] }, {}, SRC);
  assert.equal(d.season_name, '');
  assert.equal(d.to_date, '');
});

test('الهوكات المقبولة بتوصل لبنك الشريحة في hookBankFor', () => {
  const fn = grab('hookBankFor');
  assert.match(fn, /withHookOverrides\('cmp_hooks',CMP_HOOKS\)/);
  assert.match(fn, /withHookOverrides\('furn_hooks',FURN_HOOKS\[seg\]/);
  assert.match(fn, /withHookOverrides\('aff_hooks',AFF_HOOKS\)/);
});
