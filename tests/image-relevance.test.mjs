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

// the app's own normaliser, so the tag matching is tested with real behaviour
const normAr = new Function('return ' + grab('normAr'))();

const brief = (ptype, r) => new Function('ptype', 'return ' + grab('imageProductBrief'))(ptype)(r);
const stockQuery = (opts, prompt, IMG_STYLE) =>
  new Function('opts', 'prompt', 'IMG_STYLE', 'return ' + grab('stockQuery'))(opts, prompt, IMG_STYLE);
const stockPick = (normArFn) => new Function('normAr', 'PIX_USED', 'return ' + grab('stockPick'))(normArFn, {});

const IMG_STYLE = /var IMG_STYLE\s*=\s*'([^']*)'/.exec(html) ? RegExp.$1 : '';

test('the product brief names the product and its category', () => {
  assert.equal(brief('bedding', { product_name: 'بطانية قطن' }), 'product: بطانية قطن (bedding)');
});

test('the brief drops a category that is not a plain latin word', () => {
  assert.equal(brief('بطاطين', { product_name: 'بطانية قطن' }), 'product: بطانية قطن');
  assert.equal(brief(undefined, { product_name: 'Blanket' }), 'product: Blanket');
});

test('no product name means no brief, and no image generation', () => {
  assert.equal(brief('bedding', {}), '');
  assert.equal(brief('bedding', { product_name: '   ' }), '');
  const fn = grab('genRoleImage');
  assert.match(fn, /var brief=imageProductBrief\(r\);/);
  assert.match(fn, /if\(!brief\)throw new Error\(/);
  assert.match(fn, /if\(Number\(role\.stage\)!==0\)pr=pr\+', '\+brief\+', the product itself must be clearly visible and in focus'/);
  assert.match(fn, /imgGen\(pr,\{product:brief,/);
});

test('the stock query carries the product name and is never the generic word', () => {
  const q = stockQuery({ product: 'product: بطانية قطن (bedding)' }, 'A cozy bedroom scene with warm light', '')();
  assert.ok(q.startsWith('بطانية قطن bedding'), 'query must start with the product: ' + q);
  assert.ok(q.length > 'بطانية قطن bedding'.length, 'query must keep the scene words: ' + q);
  assert.ok(!/\bproduct\b/i.test(q), 'query must not fall back to a generic word: ' + q);
});

test('the stock query refuses to run without a product', () => {
  assert.throws(() => stockQuery({}, 'a cozy bedroom scene', '')(), /اسم المنتج/);
  assert.throws(() => stockQuery(undefined, 'a cozy bedroom scene', '')(), /اسم المنتج/);
  assert.ok(!/\|\|'product'/.test(grab('stockQuery')), 'the old generic fallback must be gone');
});

test('an image whose tags do not match the query is never picked', () => {
  const pick = stockPick(normAr);
  const list = [
    { id: 1, url: 'a.jpg', tags: 'family car travel road trip', width: 1200, height: 2000 },
    { id: 2, url: 'b.jpg', tags: 'butterfly insect leaf nature', width: 1200, height: 2000 },
  ];
  assert.equal(pick(list, 'blanket bedding cozy bedroom'), null);
});

test('a matching image is still picked', () => {
  const pick = stockPick(normAr);
  const list = [
    { id: 1, url: 'a.jpg', tags: 'family car travel road trip', width: 1200, height: 2000 },
    { id: 2, url: 'b.jpg', tags: 'blanket bedding bedroom cozy', width: 900, height: 1500 },
  ];
  assert.equal(pick(list, 'blanket bedding cozy bedroom').id, 2);
});

test('a generated image that duplicates one already in the list is refused and retried', () => {
  const fn = grab('genRoleImage');
  assert.match(fn, /var hh=imgHash\(c\),dup=IMGS\.some\(function\(x\)\{if\(!x\.hash\)x\.hash=imgHash\(x\.orig\|\|x\.c\);return hamm\(x\.hash,hh\)<=4\}\)/);
  assert.match(fn, /if\(dup\)throw new Error\('الصورة اللي رجعت مكررة/);
  assert.match(fn, /gi\.hash=hh;/);
});

test('a stage with no image is marked failed instead of borrowing a neighbour image', () => {
  assert.ok(!/var src=null,j;/.test(html), 'the neighbour-borrowing loop must be gone');
  assert.ok(!/استُخدمت '\+imgName/.test(html), 'no stage may reuse another stage image');
  /* ٢/٣) المرحلة الفاضية بقت بتاخد صورة منتج تلقائياً قبل ما تتعلّم فاشلة، فالكتلة دي بتفضل
     لللي مفيش له صورة منتج خالص (fallback مستحيل). */
  const i = html.indexOf('missing.push(s);');
  assert.ok(i > -1);
  const blk = html.slice(Math.max(0, i - 200), i + 500);
  assert.match(blk, /missing\.push\(s\);/);
  assert.match(blk, /بلا صورة خاصة بيها/);
  assert.match(html, /out\.missingStages=missing;/);
});

test('the problem shot carries no product description', () => {
  const fn = grab('genRoleImage');
  /* الوصف بيتحط في مراحل الاستخدام والنتيجة بس، وصورة المشكلة تترسم من غير المنتج الجديد */
  assert.match(fn, /if\(Number\(role\.stage\)!==0\)pr=pr\+', '\+brief\+', the product itself must be clearly visible and in focus'/);
  assert.doesNotMatch(fn, /\n\s*pr=pr\+', '\+brief\+/);
});
