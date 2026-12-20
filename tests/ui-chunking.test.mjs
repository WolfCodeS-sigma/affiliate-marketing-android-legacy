import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* بند ٢٦٣ (١٨ ديسمبر ٢٠٢٦): تقسيم معالجة الصور وبناء القائمة في الواجهة على دفعات صغيرة،
   بعد سجل slow/ui 1064ms و743ms على الهاتف. */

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

test('addFiles بيسيب الواجهة تتنفس بين كل خطوة من خطوات الصورة', () => {
  const add = grab('addFiles');
  const yields = add.match(/await yieldToUi\(\)/g) || [];
  assert.ok(yields.length >= 5, 'each stage needs its own yield, found ' + yields.length);
  assert.match(add, /var r=await decodeImageToCanvas\(f,\(f\.name\|\|'ملف'\)/, 'decode first');
  assert.match(add, /await yieldToUi\(\);\s*\/\* خطوة ١/, 'a yield right after decoding');
  assert.match(add, /var th=thumbOf\(cv\);/, 'the JPEG thumbnail is built in its own step');
  assert.match(add, /var ni=addCanvas\(cv,null,null,th\)/, 'addCanvas receives the ready thumbnail');
  assert.match(add, /if\(\(xi&3\)===3\)await yieldToUi\(\)/, 'the duplicate comparison yields too');
  assert.equal(/return p\.then/.test(add), false, 'the old single-chain reducer is gone');
});

test('addCanvas بياخد مصغّرة جاهزة بدل ما يشفّرها جوه المهمة الطويلة', () => {
  const fn = grab('addCanvas');
  assert.match(fn, /function addCanvas\(c,role,pos,thumb\)/);
  assert.match(fn, /th:thumb\|\|thumbOf\(c\)/);
});

test('قائمة الصور بتتبني على دفعات أربع صور مع حارس جيل', () => {
  const fn = grab('renderImgs');
  assert.match(html, /var imgsRenderGen=0;\nfunction renderImgs\(\)\{/);
  assert.match(fn, /var gen=\+\+imgsRenderGen;/);
  assert.match(fn, /var stop=Math\.min\(i\+4,total\);/);
  assert.match(fn, /yieldToUi\(\)\.then\(paint\)/);
  assert.match(fn, /if\(gen!==imgsRenderGen\)return;/);
  assert.equal(/IMGS\.map\(function\(it,i\)\{/.test(fn), false, 'the whole list is no longer built in one map');
});

test('thumbHTML بيرسم عنصر واحد ويعرف آخر عنصر من العدد الكلي', () => {
  const src = [
    'function esc(s){return String(s==null?"":s)}',
    'function icon(){return "I"}',
    'var ROLES={problem:"المشكلة"};',
    'var STAGES=["أ","ب"];',
    'function sharpWord(){return "واضحة"}',
    'function lightWord(){return "طبيعية"}',
    'function depthCap(){return 1.5}',
    'function thumbZoom(it){return Number(it.zoom)||1}',
    'function basketSelectHTML(){return ""}',
    grab('thumbHTML'),
  ].join('\n');
  const thumbHTML = new Function(src + '\nreturn thumbHTML;')();
  const first = thumbHTML({ th: 'x', cut: false }, 0, 3);
  const last = thumbHTML({ th: 'x', cut: false }, 2, 3);
  assert.match(first, /data-act="l"[^>]*disabled/, 'first item cannot move earlier');
  assert.equal(/data-act="r"[^>]*disabled/.test(first), false, 'first item can move later');
  assert.match(last, /data-act="r"[^>]*disabled/, 'the last item is known from the total, not from IMGS.length');
  assert.match(last, /صورة 3/);
});
