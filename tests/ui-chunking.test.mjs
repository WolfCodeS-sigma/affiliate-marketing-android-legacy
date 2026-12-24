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
  assert.ok(yields.length >= 3, 'each stage needs its own yield, found ' + yields.length);
  assert.match(add, /var prep=await prepareImageFile\(f,\(f\.name\|\|'ملف'\)/, 'the compressed copy comes first');
  assert.match(add, /await yieldToUi\(\);\s*\/\* خطوة ١/, 'a yield right after the image is prepared');
  assert.match(add, /var ni=addCanvas\(cv,null,null,prep\.thumb\)/, 'addCanvas receives the ready thumbnail');
  assert.match(add, /if\(\(xi&3\)===3\)await yieldToUi\(\)/, 'the duplicate comparison yields too');
  assert.equal(/return p\.then/.test(add), false, 'the old single-chain reducer is gone');
});

/* ٢٤ ديسمبر ٢٠٢٦ (بند ١): الفك والتصغير والضغط برّه الخيط الرئيسي في worker بـOffscreenCanvas */
test('الصور بتتفك وتتصغّر وتتضغط في worker قبل ما تدخل الـState', () => {
  const prep = grab('prepareImageFile');
  assert.match(prep, /var w=imgWorkerGet\(\)/);
  assert.match(prep, /w\.postMessage\(\{id:id,blob:f,tw:sz\.tw,th:sz\.th,alpha:sz\.alpha\}\)/);
  assert.match(prep, /return fallback\(\)/, 'the chunked main-thread path stays as a fallback');
  const wk = grab('wolfImageWorker');
  assert.match(wk, /new OffscreenCanvas\(W,H\)/);
  assert.match(wk, /\{type:type,quality:Q\}/, 'JPEG at the requested quality');
  assert.match(wk, /var Q=0\.82/, 'the worker compresses at 0.82');
  assert.match(wk, /self\.postMessage\(\{id:id,bitmap:bmp/, 'the bitmap is transferred back, not re-decoded');
  assert.match(html, /var IMG_MAX_SIDE=1280,IMG_JPEG_Q=0\.82/, 'the resize cap and the quality are the ones he asked for');
  assert.match(html, /var IMGS=\[\],MAXPX=1280/, 'the stored canvas cap matches the 1280 limit');
});

test('object URLs بتتفك عند حذف صورة أو بدء حملة جديدة', () => {
  assert.match(html, /var IMG_OBJ_URLS=\[\]/);
  assert.match(grab('revokeImgUrls'), /URL\.revokeObjectURL/);
  assert.match(html, /else if\(a==='del'\)\{releaseImgItem\(it\);IMGS\.splice\(i,1\)\}/);
  assert.match(grab('resetOperation'), /IMGS\.forEach\(releaseImgItem\);revokeImgUrls\(\)/);
  assert.match(grab('releaseImgItem'), /if\(it\.srcUrl\)revokeImgUrl\(it\.srcUrl\)/);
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
