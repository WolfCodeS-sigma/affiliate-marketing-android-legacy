import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const inline = html.slice(html.indexOf('var IMG_SERVICES=['));

function grab(name) {
  const i = inline.indexOf('function ' + name + '(');
  assert.ok(i > -1, 'missing function ' + name);
  let d = 0, j = inline.indexOf('{', i);
  for (let k = j; k < inline.length; k++) {
    if (inline[k] === '{') d++;
    else if (inline[k] === '}') { d--; if (!d) return inline.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}

test('Puter comes right before the last-resort Pixabay source and needs a token', () => {
  const list = inline.slice(inline.indexOf('var IMG_SERVICES=['), inline.indexOf('var PUTER_MODEL='));
  const ids = [...list.matchAll(/\{id:'([^']+)'/g)].map(m => m[1]);
  /* قرار المستخدم ٩ ديسمبر: Pixabay آخر مصدر، وPuter قبله مباشرة */
  assert.equal(ids[ids.length - 3], 'puter', 'Puter must sit right before Pixabay: ' + ids.join(','));
  assert.equal(ids[ids.length - 2], 'pixabay', 'Pixabay is the last real source: ' + ids.join(','));
  assert.equal(ids[ids.length - 1], 'veida', 'unwired Veida row is parked last: ' + ids.join(','));
  assert.match(list, /id:'puter'[^}]*kind:'puter'[^}]*base:'https:\/\/api\.puter\.com\/drivers\/call'/);
  assert.match(inline, /if\(sv\.kind==='puter'&&!securePuter\)return false;/);
  assert.match(inline, /if\(sv\.kind==='puter'\)return puterSend\(\);/);
});

test('the call uses the documented driver shape and header', () => {
  const body = grab('puterSend');
  assert.match(body, /interface:'puter-image-generation'/);
  assert.match(body, /driver:'ai-image'/);
  assert.match(body, /method:'generate'/);
  assert.match(body, /'Content-Type':'text\/plain;actually=json'/);
  assert.match(body, /auth_token:securePuter/);
  assert.match(inline, /var PUTER_MODEL='gpt-image-2\.6-flare';/);
});

test('a credit error closes the service instead of retrying', () => {
  const body = grab('puterSend');
  assert.match(body, /x\.status===402/);
  assert.match(body, /insufficient_funds/);
  assert.match(body, /imgDown\[sv\.id\]=true/);
});

test('both response shapes are read: data URI and hosted link', () => {
  const puterFind = new Function(grab('puterFind') + '; return puterFind;')();
  const puterBlob = new Function(grab('puterBlob') + '; return puterBlob;')();
  assert.equal(puterFind({ success: true, result: { src: 'data:image/png;base64,AAA' } }), 'data:image/png;base64,AAA');
  assert.equal(puterFind({ result: 'https://files.puter.com/x/a.png' }), 'https://files.puter.com/x/a.png');
  assert.equal(puterFind({ result: { items: [{ url: 'https://cdn.example.com/b.jpg' }] } }), 'https://cdn.example.com/b.jpg');
  assert.equal(puterFind({ success: true, result: null }), '');
  assert.equal(puterFind('not a link'), '');
  const blob = puterBlob('data:image/png;base64,' + Buffer.from('hello').toString('base64'));
  assert.equal(blob.type, 'image/png');
  assert.equal(blob.size, 5);
});

test('imgReady lets the puter kind through (regression: it was missing from the allow-list)', () => {
  const body = grab('imgReady');
  const allow = body.split('\n').find(l => l.includes("sv.kind!=='url'"));
  assert.ok(allow, 'allow-list line not found');
  assert.match(allow, /sv\.kind!=='puter'/, 'puter must be in the allowed kinds: ' + allow);
});
