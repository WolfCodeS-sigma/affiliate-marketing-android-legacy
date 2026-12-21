import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (دفعة 22a، المهمة ١-٤): الحقل r.sources كان بيتقرأ ويتصلّح في resLoad ومحدش بيكتب فيه.
   دلوقتي كل تحديث مقبول بيسجّل مصادره (https بس، ٣ لكل تحديث، ٦٠ في السجل)، والنسخة الاحتياطية بتطلع كاملة. */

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
  'var RS_KEY="aff_research",RS_SETS=["ins_general","ins_affiliate","ins_furniture","furn_hooks","aff_hooks","cmp_hooks"];',
  'var RS_LEGACY={general:"ins_general",affiliate:"ins_affiliate",furniture:"ins_furniture"};',
  'var store={data:{},get:function(k,d){return this.data[k]==null?d:JSON.parse(JSON.stringify(this.data[k]))},set:function(k,v){this.data[k]=JSON.parse(JSON.stringify(v));return true}};',
  html.match(/var RS_MAX_SOURCES=\d+,RS_MAX_SRC_PER=\d+;\n/)[0],
  grab('rsValidUrl'), grab('rsSourcesNorm'), grab('rsSourceAdd'), grab('resLoad'),
].join('\n') + '\nreturn {rsValidUrl,rsSourcesNorm,rsSourceAdd,resLoad,store};')();

test('https بس: الروابط غير الآمنة أو الفاضية بتترفض', () => {
  assert.equal(api.rsValidUrl('https://example.com/a'), 'https://example.com/a');
  assert.equal(api.rsValidUrl('http://example.com/a'), '');
  assert.equal(api.rsValidUrl(''), '');
  assert.equal(api.rsValidUrl('javascript:alert(1)'), '');
});

test('القبول بيسجّل المصادر: ٣ كحد أقصى لكل تحديث، والمكرر بيتشال', () => {
  const r = api.resLoad();
  const x = { set: 'ins_general', src: [
    { url: 'https://a.example/1', title: 'A' },
    { url: 'https://b.example/2', title: 'B' },
    { url: 'https://a.example/1', title: 'A dup' },
    { url: 'http://insecure.example/3', title: 'bad' },
    { url: 'https://c.example/4', title: 'C' },
  ] };
  assert.equal(api.rsSourceAdd(r, x), 2, 'اتنين https جداد بس (a وb) قبل حد الثلاثة');
  assert.deepEqual(r.sources.map((s) => s.url), ['https://a.example/1', 'https://b.example/2']);
  assert.equal(r.sources[0].set, 'ins_general');
  assert.ok(r.sources[0].at > 0, 'كل مصدر معاه وقت التسجيل');
});

test('نفس المصدر مش بيتسجل مرتين لو اتقبل تحديثين منه', () => {
  const r = api.resLoad();
  api.rsSourceAdd(r, { set: 'ins_affiliate', src: [{ url: 'https://same.example/x' }] });
  api.rsSourceAdd(r, { set: 'ins_affiliate', src: [{ url: 'https://same.example/x' }] });
  assert.equal(r.sources.length, 1);
});

test('السجل بيتقصّر على ٦٠ مصدر (الأحدث بيفضل)', () => {
  const r = api.resLoad();
  for (let i = 0; i < 70; i++) api.rsSourceAdd(r, { set: 'ins_general', src: [{ url: 'https://s.example/' + i }] });
  assert.equal(r.sources.length, 60);
  assert.equal(r.sources[59].url, 'https://s.example/69');
});

test('resLoad بينضّف السجل المحفوظ وبيحفظه صح (round-trip)', () => {
  api.store.data.aff_research = { accepted: { ins_general: [], ins_affiliate: [], ins_furniture: [] }, pending: [], sources: [{ url: 'http://bad.example' }, { url: 'https://ok.example/z', title: 'Z' }] };
  const r = api.resLoad();
  assert.deepEqual(r.sources.map((s) => s.url), ['https://ok.example/z']);
  api.store.set('aff_research', r);
  assert.equal(api.store.data.aff_research.sources.length, 1);
});

test('معالج القبول بيكتب في السجل قبل الحفظ', () => {
  const at = html.indexOf("if(a.hasAttribute('data-rs-acc'))");
  const seg = html.slice(at, at + 900);
  assert.match(seg, /rsSourceAdd\(r,x\);resSave\(r\);/);
});
