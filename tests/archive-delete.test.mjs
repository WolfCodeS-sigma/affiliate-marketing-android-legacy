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

function harness(history, last) {
  const writes = [];
  const results = { hidden: false, innerHTML: 'x' };
  const state = { last };
  const fn = new Function('store', 'state', 'document', 'renderHistory', 'toast',
    grab('histDelete') + '\nreturn histDelete;')(
    { get: (k) => (k === 'aff_history' ? history : k === 'aff_last' ? last : null),
      set: (k, v) => writes.push([k, v]) },
    state, { getElementById: () => results }, () => writes.push(['render']), () => {});
  return { fn, writes, state, results };
}

const rec = (id) => ({ id, product: 'منتج ' + id });
const history = () => [rec('c1'), rec('c2'), rec('c3')];

test('deleting a campaign removes it from the archive list', () => {
  const { fn, writes } = harness(history(), rec('c1'));
  fn('c2');
  const stored = writes.filter((w) => w[0] === 'aff_history');
  assert.equal(stored.length, 1);
  assert.deepEqual(stored[0][1].map((r) => r.id), ['c1', 'c3']);
});

test('deleting the campaign that is also the stored last result clears it from storage', () => {
  const { fn, writes, state, results } = harness(history(), rec('c2'));
  fn('c2');
  assert.deepEqual(writes.filter((w) => w[0] === 'aff_last'), [['aff_last', null]], 'the stored result is wiped, not just the list');
  assert.equal(state.last, null, 'the in-memory copy goes too');
  assert.equal(results.hidden, true, 'the deleted campaign is not left on screen');
});

test('deleting another campaign leaves the stored last result alone', () => {
  const { fn, writes, state } = harness(history(), rec('c1'));
  fn('c3');
  assert.deepEqual(writes.filter((w) => w[0] === 'aff_last'), []);
  assert.notEqual(state.last, null);
});

test('the archive delete button goes through histDelete', () => {
  const h = html.slice(html.indexOf("$('#h-list').addEventListener"));
  assert.match(h.slice(0, 900), /else if\(a==='del'\)\{histDelete\(id\)\}/);
});

test('deletion touches nothing but the archive and the last result', () => {
  const { fn, writes } = harness(history(), rec('c1'));
  fn('c1');
  const keys = writes.map((w) => w[0]).filter((k) => k !== 'render');
  assert.deepEqual(keys.sort(), ['aff_history', 'aff_last']);
});
