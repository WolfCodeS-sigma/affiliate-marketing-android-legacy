import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (دفعة 22a، المهمة ٢-٢): استعلامات الباحث بقت ٧ — الخمسة الثابتة + اتنين موسميين
   فيهم الشهر والسنة والموسم المصري (رمضان/العيد/الجمعة البيضاء/الأفراح/الشتا/الصيف). */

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
  html.match(/var RS_QUERIES=\[[\s\S]*?\n\];\n/)[0],
  html.match(/var EG_SEASON_TABLE=\[[\s\S]*?\n\];\n/)[0],
  grab('resDate'), grab('egSeasonNow'), grab('rsQueries'),
].join('\n') + '\nreturn {RS_QUERIES,EG_SEASON_TABLE,egSeasonNow,rsQueries};')();

test('الاستعلامات ٧: الخمسة الأصلية بترتيبها + اتنين موسميين', () => {
  const q = api.rsQueries(new Date('2026-12-21T12:00:00'));
  assert.equal(q.length, 7);
  assert.deepEqual(q.slice(0, 5), api.RS_QUERIES);
  assert.match(q[5], /مفروشات/);
  assert.match(q[6], /أدوات مطبخ/);
});

test('الاستعلام الموسمي فيه الشهر والسنة', () => {
  const q = api.rsQueries(new Date('2026-12-21T12:00:00'));
  assert.match(q[5], /12\/2026/);
  assert.match(q[6], /12\/2026/);
  const q2 = api.rsQueries(new Date('2027-03-15T12:00:00'));
  assert.match(q2[5], /3\/2027/);
});

test('رمضان والعيد من الجدول: التاريخ جوه الفترة بيرجّع الموسم الصح', () => {
  assert.equal(api.egSeasonNow(new Date('2027-02-20T12:00:00')).label, 'رمضان');
  assert.equal(api.egSeasonNow(new Date('2027-03-11T12:00:00')).label, 'عيد الفطر');
  assert.equal(api.egSeasonNow(new Date('2026-05-27T12:00:00')).label, 'عيد الأضحى');
});

test('المواسم الثابتة: جمعة بيضاء، أفراح، شتا، ربيع، خريف', () => {
  assert.equal(api.egSeasonNow(new Date('2026-11-25T12:00:00')).label, 'الجمعة البيضاء');
  assert.equal(api.egSeasonNow(new Date('2026-07-10T12:00:00')).label, 'موسم الأفراح');
  assert.equal(api.egSeasonNow(new Date('2027-01-10T12:00:00')).label, 'الشتا');
  assert.equal(api.egSeasonNow(new Date('2027-04-10T12:00:00')).label, 'الربيع');
  assert.equal(api.egSeasonNow(new Date('2027-10-10T12:00:00')).label, 'الخريف');
});

test('الاستعلام الموسمي بياخد اسم الموسم', () => {
  assert.match(api.rsQueries(new Date('2027-02-20T12:00:00'))[5], /رمضان/);
  assert.match(api.rsQueries(new Date('2026-11-25T12:00:00'))[6], /الجمعة البيضاء/);
});

test('جدول المواسم مغطّي ٢٠٢٦-٢٠٣٠ ومفيش فترات متداخلة', () => {
  const years = new Set(api.EG_SEASON_TABLE.map((x) => x.from.slice(0, 4)));
  ['2026', '2027', '2028', '2029', '2030'].forEach((y) => assert.ok(years.has(y), y));
  const sorted = api.EG_SEASON_TABLE.slice().sort((a, b) => (a.from < b.from ? -1 : 1));
  for (let i = 1; i < sorted.length; i++) {
    assert.ok(sorted[i].from > sorted[i - 1].to, 'overlap at ' + sorted[i].from);
  }
  sorted.forEach((x) => assert.ok(x.to >= x.from, 'bad range ' + x.key));
});

test('resRun بيستخدم rsQueries() مش القايمة الثابتة', () => {
  const run = grab('resRun');
  assert.match(run, /var seen=\{\},srcs=\[\],queries=rsQueries\(\);/);
  assert.match(run, /queries\.length/);
  assert.ok(!/RS_QUERIES\.length/.test(run));
});
