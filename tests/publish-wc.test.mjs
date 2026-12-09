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

const api = new Function(grab('wordCount') + '\n' + grab('capWcText') + '\n' + grab('capWcLine') + '\nreturn {capWcLine:capWcLine,capWcText:capWcText};')();

function words(n) { return Array.from({ length: n }, (_, i) => 'كلمة' + i).join(' '); }

test('مركز النشر فيه عدّاد كلمات جوه كارت الكابشن', () => {
  assert.match(html, /<span id="fl-wc"><\/span>/);
  const rf = grab('renderFloat');
  assert.match(rf, /fl-wc/);
  assert.match(rf, /capWcLine\(r,capKey\)/);
});

test('العدّاد بيعرض نفس نص عدّاد التحليل', () => {
  const r = { fb: words(372) };
  assert.equal(api.capWcLine(r, 'fb'), api.capWcText(r.fb));
  assert.match(api.capWcLine(r, 'fb'), /عدد الكلمات: 372 \(داخل 350 إلى 400\)/);
});

test('برّه النطاق: نفس الصياغة', () => {
  const r = { ig: words(300) };
  assert.match(api.capWcLine(r, 'ig'), /عدد الكلمات: 300 \(المطلوب 350 إلى 400\)/);
});

test('يوتيوب بيعدّ الوصف مش العنوان', () => {
  const r = { ytTitle: 'عنوان قصير', ytDesc: words(380) };
  assert.match(api.capWcLine(r, 'yt'), /عدد الكلمات: 380/);
});

test('مفيش كابشن = عدّاد فاضي', () => {
  assert.equal(api.capWcLine(null, 'fb'), '');
  assert.equal(api.capWcLine({}, 'fb'), '');
});

test('تعديل الكابشن بيحدّث العدّادين مع بعض', () => {
  assert.match(html, /var flw=document\.getElementById\('fl-wc'\);if\(flw\)flw\.textContent=capWcLine\(r,capKey\);/);
});
