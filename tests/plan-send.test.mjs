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

test('every day card carries a send-to-analysis button', () => {
  const rp = grab('renderPlan');
  assert.match(rp, /data-plan-send="'\+d\.day\+'"/);
  assert.match(rp, /ابعث منتج اليوم للتحليل/);
  assert.ok(html.includes("planOutEl.addEventListener('click'"), 'the day buttons need a handler');
});

test('the day button only fills the field and never starts the analysis', () => {
  const send = grab('planSend');
  assert.match(send, /\$\('#in-product'\)/);
  assert.match(send, /el\.value=name/);
  assert.match(send, /setAnalysisMode\('single'\)/);
  assert.match(send, /showTab\('home'\)/);
  assert.doesNotMatch(send, /analyze\(/, 'sending a product must not start the analysis');
  assert.match(send, /التحليل مش بيبدأ لوحده/);
});

test('the day product is the first named entry of that day, or nothing', () => {
  const dayProduct = new Function('return ' + grab('planDayProduct'))();
  const plan = { daysArr: [{ day: 0, items: [{ product_type: '' }, { product_type: ' منظم مطبخ ' }] }, { day: 1, items: [{ product_type: '  ' }] }] };
  assert.equal(dayProduct(plan, 0), 'منظم مطبخ');
  assert.equal(dayProduct(plan, 1), '');
  assert.equal(dayProduct(plan, 9), '');
  assert.equal(dayProduct(null, 0), '');
});

test('the analysis starts from exactly one place: the user button', () => {
  const calls = [...html.matchAll(/analyze\(\)/g)].length;
  assert.equal(calls, 1, 'analyze() is called once, from the button');
  assert.match(html, /\$\('#btn-analyze'\)\.addEventListener\('click',analyze\)/);
  for (const fn of ['renderPlan', 'genPlan', 'planSend', 'planGet']) {
    assert.doesNotMatch(grab(fn), /analyze\(/, fn + ' must never start the analysis');
  }
});
