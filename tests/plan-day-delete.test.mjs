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

function harness(plan, opts) {
  const writes = [];
  const el = { textContent: 'حذف اليوم' };
  const fn = new Function('planGet', 'store', 'renderPlan', 'toast', 'clearTimeout', 'setTimeout',
    'var planDelArm=0,planDelTimer=0,planDelDayNo="";\n' + grab('planDelDay') + '\nreturn planDelDay;')(
    () => plan,
    { set: (k, v) => writes.push([k, v]) },
    () => writes.push(['render']),
    () => {},
    () => {},
    (f) => { if (opts && opts.runTimer) f(); });
  return { fn, writes, btn: { querySelector: () => el }, el };
}

const plan = () => ({ start: '2026-12-13', daysArr: [
  { day: 1, items: [{ product_type: 'سماعة' }] },
  { day: 2, items: [{ product_type: 'كابل' }] },
  { day: 3, items: [{ product_type: 'شاحن' }] },
] });

test('every day card has its own delete button next to the send button', () => {
  assert.match(html, /data-plan-del="'\+d\.day\+'"/);
  assert.match(html, /حذف اليوم/);
  assert.match(html, /data-plan-send="'\+d\.day\+'"/);
});

test('the plan card handler routes both day buttons', () => {
  const h = html.slice(html.indexOf("if(planOutEl)planOutEl.addEventListener"));
  assert.match(h.slice(0, 400), /data-plan-send/);
  assert.match(h.slice(0, 400), /data-plan-del/);
  assert.match(h.slice(0, 400), /planDelDay\(d\.getAttribute\('data-plan-del'\),d\)/);
});

test('the first tap only arms the confirm and deletes nothing', () => {
  const p = plan();
  const { fn, writes, btn, el } = harness(p);
  fn('2', btn);
  assert.deepEqual(writes, [], 'nothing is stored on the first tap');
  assert.equal(p.daysArr.length, 3, 'the plan is untouched');
  assert.equal(el.textContent, 'تأكيد الحذف؟');
});

test('the second tap removes that day only and stores the rest', () => {
  const p = plan();
  const { fn, writes, btn } = harness(p);
  fn('2', btn);
  fn('2', btn);
  assert.equal(p.daysArr.length, 2, 'one day is gone');
  assert.deepEqual(p.daysArr.map((d) => d.day), [1, 3], 'the other days keep their numbers');
  const stored = writes.filter((w) => w[0] === 'aff_plan');
  assert.equal(stored.length, 1, 'the plan is stored once');
  assert.deepEqual(stored[0][1].daysArr.map((d) => d.day), [1, 3]);
  assert.deepEqual(writes[writes.length - 1], ['render']);
});

test('deleting the last remaining day clears the stored plan', () => {
  const p = { start: '2026-12-13', daysArr: [{ day: 5, items: [{ product_type: 'شاحن' }] }] };
  const { fn, writes, btn } = harness(p);
  fn('5', btn);
  fn('5', btn);
  assert.deepEqual(writes, [['aff_plan', null], ['render']], 'the key is cleared, not just the UI');
});

test('arming a different day does not confirm the previous one', () => {
  const p = plan();
  const { fn, writes, btn } = harness(p);
  fn('1', btn);
  fn('3', btn);
  assert.deepEqual(writes, [], 'each day needs its own confirmation');
  assert.equal(p.daysArr.length, 3);
});

test('deleting a day still leaves the plan key to planGet alone', () => {
  assert.equal([...html.matchAll(/store\.get\('aff_plan'/g)].length, 1);
  assert.doesNotMatch(grab('resetOperation'), /aff_plan/);
});
