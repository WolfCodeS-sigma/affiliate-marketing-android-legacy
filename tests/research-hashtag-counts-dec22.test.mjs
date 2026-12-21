import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (دفعة 22a، المهمة ١-١): نص الباحث الدوري كان بيقول للموديل «الهاشتاجات دائماً ٥ بالضبط»،
   وده كان بيتعارض مع الثابت المقفول (٧ أفلييت / ٥ عام / ٣ مفروشات). الأرقام بقت بتتقرأ من الثوابت نفسها. */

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

function build(aff, general, furn) {
  return new Function([
    'var HASH_TAGS_AFF=' + aff + ',HASH_TAGS_GENERAL=' + general + ',HASH_TAGS_FURN=' + furn + ';',
    'var RS_SETS=["ins_general","ins_affiliate","ins_furniture","furn_hooks","aff_hooks","cmp_hooks"];',
    'var RS_LEGACY={general:"ins_general",affiliate:"ins_affiliate",furniture:"ins_furniture"};',
    'var RS_LABEL={ins_general:"تعليمات عامة",ins_affiliate:"تعليمات الأفلييت",ins_furniture:"تعليمات المفروشات",furn_hooks:"هوكات المفروشات",aff_hooks:"هوكات الأفلييت",cmp_hooks:"هوكات المقارنة"};',
    'var EG_SEASON_TABLE=[{key:"ramadan",label:"رمضان",from:"2027-02-08",to:"2027-03-09"}];',
    grab('resDate'), grab('egSeasonNow'), grab('rsSeasonHint'),
    'var AFF_HOOKS=[{h:"هوك أفلييت",w:"أفلييت"}],CMP_HOOKS=[{h:"هوك مقارنة",w:"مقارنة"}],FURN_HOOKS={furn_balanced:[{h:"هوك مفروشات",w:"مفروشات"}],furn_brides:[],furn_mothers:[],furn_wholesale:[],furn_clearance:[]};',
    'var RS_MAX_PENDING=8,RS_MAX_TEXT=300;',
    'var INS_GENERAL=["h","1. seo"].join("\\n"),INS_AFFILIATE=["h","1. id"].join("\\n"),INS_FURNITURE=["h","1. brand"].join("\\n");',
    grab('resBaseItems'), grab('rsBankItemCount'), grab('rsHookBankItems'),
    grab('resPrompt'),
  ].join('\n') + '\nreturn {resPrompt};')();
}

test('نص الباحث بياخد أعداد الهاشتاجات من الثوابت المقفولة (٧ / ٥ / ٣)', () => {
  const p = build(7, 5, 3).resPrompt([{ title: 't', url: 'https://example.com', content: 'c' }]);
  assert.match(p, /بالعدد المقفول: 7 في الأفلييت/);
  assert.match(p, /و5 في المنتج العام والخدمة/);
  assert.match(p, /و3 في المفروشات/);
});

test('الجملة القديمة «5 بالضبط» اتشالت من البرومبت', () => {
  const p = build(7, 5, 3).resPrompt([]);
  assert.ok(!p.includes('دائماً 5 بالضبط'), 'the stale fixed-5 sentence must be gone');
});

test('الأرقام ديناميكية: تغيير الثابت بيغيّر النص', () => {
  const p = build(9, 4, 2).resPrompt([]);
  assert.match(p, /بالعدد المقفول: 9 في الأفلييت/);
  assert.match(p, /و4 في المنتج العام والخدمة/);
  assert.match(p, /و2 في المفروشات/);
});

test('الثوابت نفسها ما اتلمستش في الكود (٧ / ٥ / ٣)', () => {
  assert.match(html, /var HASH_TAGS_AFF=7,HASH_TAGS_GENERAL=5,HASH_TAGS_FURN=3;/);
});

test('قواعد المستخدم الصريحة لسه في نص الباحث', () => {
  const p = build(7, 5, 3).resPrompt([]);
  assert.match(p, /لا سعر في المفروشات/);
  assert.match(p, /لا روابط في كابشن فيسبوك وتيك توك وإنستغرام/);
  assert.match(p, /<web_data>/);
});
