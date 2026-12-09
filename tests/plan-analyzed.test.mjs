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

function run(pending, plan, product) {
  const writes = [];
  const fn = new Function('planPending', 'planGet', 'store', 'renderPlan', 'document', 'Date',
    'var planPending=' + JSON.stringify(pending) + ';\n' + grab('planMarkAnalyzed') +
    '\nreturn planMarkAnalyzed;')(
    null, () => plan, { set: (k, v) => writes.push([k, v]) }, () => writes.push(['render']),
    { getElementById: () => ({ hidden: false }) }, { now: () => 1700000000000 });
  fn(product);
  return writes;
}

const planOf = () => ({ start: '2026-12-13', daysArr: [
  { day: 1, items: [{ product_type: 'سماعة' }] },
  { day: 2, items: [{ product_type: 'كابل' }] },
] });

test('the day card shows the analysed marker only for a day that has it', () => {
  assert.match(html, /d\.analyzedAt\?'<span class="chip" style="color:#1b7f3b">تم التحليل<\/span>'/);
});

test('sending a day to the analysis remembers which day and which product', () => {
  const send = grab('planSend');
  assert.match(send, /planPending=\{day:String\(dayIdx\),product:name\}/);
  assert.ok(send.indexOf('planPending=') < send.indexOf("$('#in-product')"), 'the day is recorded before the field is filled');
});

test('a successful analysis marks that day as analysed and stores the plan', () => {
  const writes = run({ day: '2', product: 'كابل' }, planOf(), 'كابل');
  const stored = writes.filter((w) => w[0] === 'aff_plan');
  assert.equal(stored.length, 1, 'the plan is stored once');
  const marked = stored[0][1].daysArr.filter((d) => d.analyzedAt);
  assert.deepEqual(marked.map((d) => d.day), [2], 'only the day that was sent gets the marker');
  assert.deepEqual(writes[writes.length - 1], ['render']);
});

test('an analysis of a different product does not mark the day', () => {
  const writes = run({ day: '2', product: 'كابل' }, planOf(), 'شاحن');
  assert.deepEqual(writes, [], 'nothing is written and nothing is marked');
});

test('with nothing sent from the plan nothing is marked', () => {
  assert.deepEqual(run(null, planOf(), 'كابل'), []);
});

test('the analysis success path calls the marker, and a failure clears the armed day', () => {
  const afterLast = html.slice(html.indexOf("state.last=rec;store.set('aff_last',rec);"));
  assert.match(afterLast.slice(0, 200), /planMarkAnalyzed\(rec&&rec\.product\)/);
  const catchBlock = html.slice(html.indexOf("}).catch(function(e){planPending=null;"));
  assert.ok(catchBlock.length > 0, 'the failure path clears the armed day');
});

test('the marker writes nothing but the plan key', () => {
  const fn = grab('planMarkAnalyzed');
  assert.doesNotMatch(fn, /aff_last|aff_settings|aff_history|in-product/);
  assert.equal([...html.matchAll(/store\.get\('aff_plan'/g)].length, 1);
});
