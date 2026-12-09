import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

function grab(name) {
  const i = html.indexOf('function ' + name + '(');
  assert.ok(i > -1, 'missing function ' + name);
  let d = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}

const src = [grab('cmpOffersNow'), grab('cmpFresh'), grab('cmpPickedRow')].join('\n');

test('a comparison result is only usable for the offers text it was computed from', () => {
  const field = { value: 'https://a/dp/1 1000\nhttps://b/dp/2 900' };
  const radio = { value: '0' };
  const build = (cmp) => new Function('CMP', '$', 'document', src + '\nreturn {cmpFresh:cmpFresh,cmpPickedRow:cmpPickedRow};')(
    cmp, (sel) => (sel === '#in-offers' ? field : null), { querySelector: () => radio });
  const cmp = { last: { rows: [{ index: 0, offer: { title: 'منتج' } }], winnerIndex: 0 }, src: field.value };
  const api = build(cmp);
  assert.equal(api.cmpFresh(), true);
  assert.equal(api.cmpPickedRow().offer.title, 'منتج', 'a fresh comparison gives the picked row');
  field.value = 'https://c/dp/3 800';
  assert.equal(api.cmpFresh(), false);
  assert.equal(api.cmpPickedRow(), null, 'an old result must not be picked after the field changed');
});

test('a comparison never claims to be current for a field it was not run on', () => {
  const cmp = { last: { rows: [], winnerIndex: 0 }, src: '' };
  const api = new Function('CMP', '$', 'document', src + '\nreturn {cmpFresh:cmpFresh,cmpPickedRow:cmpPickedRow};')(
    cmp, () => ({ value: '' }), { querySelector: () => null });
  assert.equal(api.cmpFresh(), false, 'no src means no valid result');
  assert.equal(api.cmpPickedRow(), null);
});

test('editing the offers field drops the old table instead of showing it', () => {
  const fn = grab('cmpOnOffersEdit');
  assert.match(fn, /CMP\.last=null/);
  assert.match(fn, /CMP\.src=''/);
  assert.ok(html.includes("$('#in-offers').addEventListener('input',function(){try{cmpOnOffersEdit()}"));
});

test('the run binds the result to the text it read', () => {
  const run = html.slice(html.indexOf('async function cmpRun('), html.indexOf('function cmpStoreRow('));
  assert.match(run, /CMP\.src=cmpOffersNow\(\)/);
});
