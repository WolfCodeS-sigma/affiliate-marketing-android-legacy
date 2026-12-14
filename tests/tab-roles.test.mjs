import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
function grab(name) {
  const i = html.indexOf('function ' + name + '(');
  assert.ok(i > -1, 'missing ' + name);
  let d = 0; const j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); } }
  throw new Error('unbalanced ' + name);
}
const renderResult = grab('renderResult');
const renderFloat = grab('renderFloat');

test('تاب التحليل: مفيش سكريبت ولا قسم نشر ولا ردود تلقائية ولا منشور', () => {
  assert.equal(/سكريبت الإلقاء/.test(renderResult), false);
  assert.equal(/النشر حسب المنصة/.test(renderResult), false);
  assert.equal(/ردود تلقائية/.test(renderResult), false);
  assert.equal(/postSection\(r\)/.test(renderResult), false);
  assert.equal(/plat-panel/.test(html), false);
});

test('تاب التحليل لسه فيه تحليل المنتج والكلمات والهوكات', () => {
  assert.match(renderResult, /تحليل سيكولوجية الشراء لهذا المنتج/);
  assert.match(renderResult, /أقوى 5 كلمات بحثية \(SEO\)/);
  assert.match(renderResult, /3 هوكات فيرال مبنية على دافع الشراء/);
  assert.match(renderResult, /metaCards\(r\)/);
});

test('تاب الفيديو والصوت فيه السكربت الكامل والنسخة المُشكَّلة', () => {
  for (let i = 1; i <= 5; i++) {
    assert.match(html, new RegExp('id="o-ov' + i + '"'));
    assert.match(html, new RegExp('id="o-tts' + i + '"'));
  }
});

test('تاب النشر فيه الكابشن والمثبت والرد والمنشور والردود', () => {
  assert.match(html, /<div id="pub-extra" class="stack"><\/div>/);
  assert.match(renderFloat, /extra\.innerHTML=r\?\(postSection\(r\)\+repliesCard\(r\)\):''/);
  assert.match(grab('floatCards'), /pinCard\('fl-pin'/);
  assert.match(grab('floatCards'), /replyCard\('fl-reply'/);
  assert.match(grab('floatCards'), /card\('fl-cap'/);
});

test('مفيش كود ميت متبقّي من قسم النشر القديم', () => {
  assert.equal(/function platPanel/.test(html), false);
  assert.equal(/function renderPlat/.test(html), false);
  assert.equal(/data-ptab/.test(html), false);
});

test('الردود التلقائية كارت واحد بيتعاد بناؤه بتوقيع، مش مع كل حرف', () => {
  assert.match(renderFloat, /if\(extra\.getAttribute\('data-sig'\)!==xsig\)/);
  assert.match(grab('repliesCard'), /data-copy-for="pub-rp/);
});
