import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const compare = fs.readFileSync(new URL('../src/wolf-compare.js', import.meta.url), 'utf8');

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

const num = (name) => Number(html.match(new RegExp('var ' + name + '=(\\d+)'))[1]);

test('no abort is raised without a reason anywhere in the app', () => {
  assert.ok(!/\b(?:ctrl|ac|controller)\.abort\(\)/.test(html), 'a reasonless abort is still in MASTER_APP.html');
  assert.ok(!/controller\.abort\(\)/.test(compare), 'a reasonless abort is still in src/wolf-compare.js');
  const controllers = [...html.matchAll(/new AbortController\(\)/g)].length;
  const timed = [...html.matchAll(/abortAfter\(/g)].length;
  assert.ok(timed >= controllers, 'every controller must get a named reason: ' + controllers + ' controllers, ' + timed + ' abortAfter calls');
});

test('abortAfter aborts with a named AbortError and a readable label', async () => {
  const abortAfter = new Function('DOMException', 'return ' + grab('abortAfter'))(DOMException);
  let reason = null;
  abortAfter({ abort: (r) => { reason = r; } }, 0, 'Pixabay');
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(reason, 'no abort happened');
  assert.equal(reason.name, 'AbortError');
  assert.match(reason.message, /Pixabay/);
});

test('a Gemini timeout becomes a named error, not a bare AbortError', () => {
  const fn = grab('gemOnce');
  assert.match(fn, /var limit=Number\(timeoutMs\)>0\?Number\(timeoutMs\):GEM_REQUEST_TIMEOUT_MS;/);
  assert.match(fn, /abortAfter\(ctrl,limit,'Gemini'\)/);
  assert.match(fn, /if\(ctrl\.signal\.aborted\)\{/);
  assert.match(fn, /te\.code='gem-timeout'/);
  assert.match(fn, /انتهت مهلة طلب Gemini/);
});

test('a timeout, a cancel or a spent budget is never retried on the same model', () => {
  const retryable = new Function('return ' + grab('gemRetryable'))();
  assert.equal(retryable({ code: 'gem-timeout', name: 'AbortError' }), false);
  assert.equal(retryable({ code: 'gem-cancelled', name: 'AbortError' }), false);
  assert.equal(retryable({ code: 'gem-budget', name: 'TimeoutError' }), false);
  assert.equal(retryable({ code: 'gem-op-budget', name: 'TimeoutError' }), false);
  assert.equal(retryable({ name: 'AbortError' }), true, 'a plain abort with no code keeps the old behaviour');
  assert.equal(retryable({ status: 429 }), true);
});

test('a whole call has a budget, and it is above one request timeout', () => {
  const req = num('GEM_REQUEST_TIMEOUT_MS');
  const budget = num('GEM_CALL_BUDGET_MS');
  assert.equal(req, 90000, 'the approved request timeout is 90 s');
  assert.equal(budget, 120000, 'the approved call budget is 120 s');
  assert.ok(budget > req, 'the call budget must allow one full request');
  assert.ok(budget <= 120000, 'the budget keeps the queue slot at two minutes at most');
  assert.ok(num('GEM_OP_BUDGET_MS') <= 180000, 'one user operation must not run for minutes');
  const gem = grab('gem');
  assert.match(gem, /performance\.now\(\)-t0>GEM_CALL_BUDGET_MS/);
  assert.match(gem, /be\.code='gem-budget'/);
  assert.ok(!/Date\.now\(\)-t0/.test(gem), 'the elapsed time must be measured on the same clock as t0');
});

test('a 503 gets one fast retry on the chosen model, then the other model', () => {
  const gem = grab('gem');
  assert.match(gem, /if\(kst>=500\)\{/);
  assert.match(gem, /if\(kst===503&&mi===0&&ri<GEM_FAST_ATTEMPTS\)return gemFastWait\(ri\)/);
  assert.match(gem, /if\(e&&e\.code==='gem-timeout'\)\{/);
  const fast = grab('gemFastWait');
  assert.match(fast, /GEM_FAST_RETRY_MS\*Math\.pow\(2,/);
});

test('the analyze operation owns one deadline for every call inside it', () => {
  assert.match(html, /state\.busy=true;GEM_OP\.deadline=performance\.now\(\)\+GEM_OP_BUDGET_MS/);
  assert.match(html, /GEM_OP\.deadline=0;/, 'the deadline is cleared when the operation ends');
  const gem = grab('gem');
  assert.match(gem, /var dl=opts\.deadline\|\|GEM_OP\.deadline;/);
  assert.match(gem, /oe\.code='gem-op-budget'/);
});
