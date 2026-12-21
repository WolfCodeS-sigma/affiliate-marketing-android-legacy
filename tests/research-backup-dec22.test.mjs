import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (دفعة 22a، المهمة ١-٥): نسخة احتياطية للتحديثات المقبولة.
   تصدير JSON واسترجاعه، والاستيراد بيمرّ على نفس فلاتر الاقتراح (تنضيف، حدود، قفل، سقوف). */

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

function make() {
  return new Function([
    'var RS_KEY="aff_research",RS_SETS=["ins_general","ins_affiliate","ins_furniture","furn_hooks","aff_hooks","cmp_hooks"];',
    'var RS_LEGACY={general:"ins_general",affiliate:"ins_affiliate",furniture:"ins_furniture"};',
    'var RS_LABEL={ins_general:"تعليمات عامة",ins_affiliate:"تعليمات الأفلييت",ins_furniture:"تعليمات المفروشات",furn_hooks:"هوكات المفروشات",aff_hooks:"هوكات الأفلييت",cmp_hooks:"هوكات المقارنة"};',
    'var AFF_HOOKS=[{h:"هوك أفلييت",w:"أفلييت"}],CMP_HOOKS=[{h:"هوك مقارنة",w:"مقارنة"}];',
    'var RS_OPS={add:"إضافة",change:"تعديل",remove:"حذف"};',
    'var RS_MAX_TEXT=300,RS_MAX_REASON=200,RS_MAX_PENDING=8,RS_MAX_ACCEPTED=10,RS_MAX_OVERLAY_CHARS=2400;',
    'var RS_BACKUP_VERSION=1;',
    'var store={data:{},get:function(k,d){return this.data[k]==null?d:JSON.parse(JSON.stringify(this.data[k]))},set:function(k,v){this.data[k]=JSON.parse(JSON.stringify(v));return true}};',
    'var INS_GENERAL=["h","1. seo","2. x","3. y","4. z","5. a","6. tags","7. cap","8. voice","9. code"].join("\\n"),INS_AFFILIATE=["h","1. id"].join("\\n"),INS_FURNITURE=["h","1. a","2. b","3. price","4. c"].join("\\n");',
    'function toast(){}',
    'function renderResearch(){}',
    'function resDate(ts){var d=new Date(ts);return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2)}',
    html.match(/var RS_MAX_SOURCES=\d+,RS_MAX_SRC_PER=\d+;\n/)[0],
    html.match(/var RS_LOCKED=\{[\s\S]*?\n\};\n/)[0],
    html.match(/var RS_LOCK_PATTERNS=\[[\s\S]*?\n\];\n/)[0],
    grab('rsValidUrl'), grab('rsSourcesNorm'), grab('rsSourceAdd'), grab('rsLockedWhy'), grab('resClean'), grab('rsBankItemCount'), grab('rsSeasonOf'), grab('rsActiveNow'),
    grab('resBaseItems'), grab('resLoad'), grab('resSave'),
    grab('rsExportJson'), grab('rsImportJson'),
  ].join('\n') + '\nreturn {rsExportJson,rsImportJson,rsSourceAdd,resLoad,resSave,store};')();
}

test('التصدير بيرجّع JSON صالح فيه الهوية والنسخة والمقبول والمصادر', () => {
  const api = make();
  const r = api.resLoad();
  r.accepted.ins_general.push({ id: 'r1', set: 'general', op: 'add', item: 0, text: 'بند جديد عن البحث بالصوت', reason: '', src: [{ url: 'https://a.example/1', title: 'A' }], at: 1 });
  api.rsSourceAdd(r, r.accepted.ins_general[0]);
  api.resSave(r);
  const out = JSON.parse(api.rsExportJson());
  assert.equal(out.app, 'wolf-code-s');
  assert.equal(out.kind, 'aff_research');
  assert.equal(out.version, 1);
  assert.equal(out.accepted.ins_general.length, 1);
  assert.equal(out.sources.length, 1);
  assert.match(out.exported, /^\d{4}-\d{2}-\d{2}$/);
});

test('دورة كاملة: تصدير → مسح → استيراد بيرجّع التحديثات', () => {
  const api = make();
  const r = api.resLoad();
  r.accepted.ins_general.push({ id: 'r1', set: 'general', op: 'add', item: 0, text: 'بند جديد عن البحث بالصوت', src: [{ url: 'https://a.example/1', title: 'A' }], at: 111 });
  r.accepted.ins_affiliate.push({ id: 'r2', set: 'affiliate', op: 'change', item: 1, text: 'عدّل نص هوية الصفحة', src: [], at: 222 });
  api.resSave(r);
  const backup = api.rsExportJson();

  const cleared = api.resLoad();
  ['ins_general', 'ins_affiliate', 'ins_furniture'].forEach((k) => { cleared.accepted[k] = []; });
  api.resSave(cleared);
  assert.equal(api.resLoad().accepted.ins_general.length, 0);

  const res = api.rsImportJson(backup);
  assert.equal(res.ok, true);
  assert.equal(res.added, 2);
  const after = api.resLoad();
  assert.equal(after.accepted.ins_general.length, 1);
  assert.equal(after.accepted.ins_affiliate.length, 1);
  assert.equal(after.accepted.ins_affiliate[0].item, 1);
  assert.ok(after.sources.length >= 1, 'المصادر رجعت مع النسخة');
});

test('الاستيراد بيمرّ على القفل: اقتراح على بند مقفول بيتجاهل', () => {
  const api = make();
  const payload = JSON.stringify({ app: 'wolf-code-s', kind: 'aff_research', version: 1, accepted: {
    ins_furniture: [{ set: 'ins_furniture', op: 'change', item: 3, text: 'اكتب السعر في الكابشن', at: 1 }],
    ins_general: [{ set: 'ins_general', op: 'add', item: 0, text: 'خلي الهاشتاجات 9 في كل بوست', at: 1 }],
  }, sources: [] });
  const res = api.rsImportJson(payload);
  assert.equal(res.ok, true);
  assert.equal(res.added, 0);
  assert.equal(res.skipped, 2);
  assert.equal(api.resLoad().accepted.ins_furniture.length, 0);
});

test('الاستيراد بيرفض الملفات الغلط وبيعدّ المكرر', () => {
  const api = make();
  assert.equal(api.rsImportJson('مش JSON').ok, false);
  assert.equal(api.rsImportJson('{"kind":"something"}').ok, false);
  const one = JSON.stringify({ kind: 'aff_research', accepted: { ins_general: [{ set: 'ins_general', op: 'add', item: 0, text: 'بند جديد عن البحث بالصوت', at: 1 }] } });
  assert.equal(api.rsImportJson(one).added, 1);
  const again = api.rsImportJson(one);
  assert.equal(again.added, 0);
  assert.equal(again.skipped, 1);
});

test('الاستيراد بينضّف النص من اللينكات والماركداون', () => {
  const api = make();
  const payload = JSON.stringify({ kind: 'aff_research', accepted: { ins_general: [{ set: 'ins_general', op: 'add', item: 0, text: 'اقرأ https://spam.example/x <b>هنا</b> التفاصيل', at: 1 }] } });
  api.rsImportJson(payload);
  const t = api.resLoad().accepted.ins_general[0].text;
  assert.ok(!t.includes('http'), 'اللينك بيتشال');
  assert.ok(!t.includes('<'), 'الماركداون بيتشال');
});

test('الواجهة فيها زرار التصدير والاستيراد جنب الرجوع للأصل، والاستيراد متوصل', () => {
  assert.match(html, /id="rs-revert"[\s\S]{0,400}id="rs-export"[\s\S]{0,200}id="rs-import"/);
  assert.match(html, /id="rs-io-box"/);
  assert.match(grab('resInit'), /rsImportJson\(iobox\?iobox\.value:''\)/);
});
