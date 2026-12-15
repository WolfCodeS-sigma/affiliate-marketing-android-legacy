import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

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
    else if (html[k] === close) { d--; if (!d) return html.slice(i, html.indexOf(';', k) + 1); }
  }
  throw new Error('unbalanced var ' + name);
}

const api = new Function(grabVar('CAP_LEN') + '\n' + grab('capLenOf') + '\n' + grab('wordCount') + '\n' + grab('capWcText') + '\n' + grab('capWcLine') + '\nreturn {capWcLine:capWcLine,capWcText:capWcText};')();

function words(n) { return Array.from({ length: n }, (_, i) => 'كلمة' + i).join(' '); }

test('مركز النشر فيه عدّاد كلمات جوه كارت الكابشن', () => {
  assert.match(html, /<span id="fl-wc"><\/span>/);
  const rf = grab('renderFloat');
  assert.match(rf, /fl-wc/);
  assert.match(rf, /capWcLine\(r,capKey\)/);
});

test('العدّاد بيعرض نفس نص عدّاد التحليل', () => {
  const r = { fb: words(200) };
  assert.equal(api.capWcLine(r, 'fb'), api.capWcText(r.fb, 'fb'));
  assert.match(api.capWcLine(r, 'fb'), /عدد الكلمات: 200 \(داخل 120 إلى 250\)/);
});

test('برّه النطاق: نفس الصياغة، والنطاق حسب المنصة', () => {
  const r = { ig: words(300) };
  assert.match(api.capWcLine(r, 'ig'), /عدد الكلمات: 300 \(المطلوب 30 إلى 80\)/);
  const f = { fb: words(60) };
  assert.match(api.capWcLine(f, 'fb'), /عدد الكلمات: 60 \(المطلوب 120 إلى 250\)/);
});

test('يوتيوب بيعدّ الوصف مش العنوان', () => {
  const r = { ytTitle: 'عنوان قصير', ytDesc: words(60) };
  assert.match(api.capWcLine(r, 'yt'), /عدد الكلمات: 60 \(داخل 30 إلى 80\)/);
});

test('مفيش كابشن = عدّاد فاضي', () => {
  assert.equal(api.capWcLine(null, 'fb'), '');
  assert.equal(api.capWcLine({}, 'fb'), '');
});

test('تعديل الكابشن بيحدّث العدّادين مع بعض', () => {
  assert.match(html, /var flw=document\.getElementById\('fl-wc'\);if\(flw\)flw\.textContent=capWcLine\(r,capKey\);/);
});

const rows = new Function(grab('taRows') + '\nreturn taRows;')();

test('ارتفاع خانة كابشن مركز النشر الضعف', () => {
  const short = 'x'.repeat(200); /* ceil(200/48)+1 = 6 */
  assert.equal(rows(short, 48), 6);
  assert.equal(rows(short, 48, 2), 12);
  assert.equal(rows('', 48), 3);
  assert.equal(rows('', 48, 2), 6);
  const long = 'x'.repeat(5000);
  assert.equal(rows(long, 48), 18);
  assert.equal(rows(long, 48, 2), 36);
});

test('الضعف على كارت الكابشن بس، وكارت التحليل زي ما هو', () => {
  const fc = grab('floatCards');
  const cap = fc.split('\n').filter((l) => l.includes("card('fl-cap'"));
  assert.equal(cap.length, 2);
  for (const l of cap) assert.match(l, /,2\);$/);
  assert.match(fc, /card\('fl-cap-t','عنوان الشورتس \(SEO\)','msg',r\.ytTitle\|\|'','','ytTitle'\)/);
  assert.match(grab('card'), /ta\(id,field,val,null,mul\)/);
  assert.match(grab('ta'), /taRows\(v,cls\?36:48,mul\)/);
});
