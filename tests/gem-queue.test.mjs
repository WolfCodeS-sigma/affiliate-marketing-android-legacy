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

const fallbacks = [...html.match(/var GEM_FALLBACK_MODELS=\[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
const defaultModel = html.match(/var DEF=\{key:'',model:'([^']+)'/)[1];
const goodBody = { candidates: [{ content: { parts: [{ text: 'answer' }] } }] };

function harness(fetchImpl, overrides, waitImpl) {
  const constants = [...html.matchAll(/var GEM_[A-Z_]+=[^;]+;/g)].map(m => m[0]).join('\n');
  const src = [
    'var KEY_ST={};',
    constants,
    grab('keySt'), grab('keyUsable'), grab('keyPick'), grab('keyMark'), grab('keyAny'), grab('keyList'),
    grab('gemRetryable'), grab('abortAfter'), grab('gemModelMissing'), grab('gemFallbackLog'), grab('gemOnce'),
    grab('gemAbortError'), grab('gemBackoffMs'), grab('gemQueue'), grab('gemBackoffWait'), grab('gemFastWait'), grab('gem'),
  ].join('\n');
  const override = Object.entries(overrides || {}).map(([k, v]) => k + '=' + v + ';').join('');
  const factory = new Function('fetch', 'logEvent', 'toast', 'perf', 'store', 'bump', 'allKeysError', 'gemWait', 'DEF', 'GEM_FALLBACK_MODELS',
    src + '\n' + override + '\nreturn {gem:gem,GEM_Q:GEM_Q,gemBackoffMs:gemBackoffMs};');
  const waits = [];
  const api = factory(fetchImpl, () => {}, () => {}, () => {},
    { get: (k, d) => d, set: () => true }, () => {}, () => { throw new Error('no key'); },
    waitImpl || (ms => { waits.push(ms); return Promise.resolve(); }),
    { model: defaultModel }, fallbacks);
  api.waits = waits;
  return api;
}

const ok = () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(goodBody) });
const err429 = (retryAfter) => Promise.resolve({
  ok: false, status: 429,
  headers: { get: h => (String(h).toLowerCase() === 'retry-after' ? (retryAfter || null) : null) },
  json: () => Promise.resolve({ error: { message: 'quota' } }),
});

test('four parallel calls run one after another, never together', async () => {
  let active = 0, maxActive = 0;
  const slow = () => new Promise(resolve => {
    active++; maxActive = Math.max(maxActive, active);
    setTimeout(() => { active--; resolve({ ok: true, status: 200, json: () => Promise.resolve(goodBody) }); }, 10);
  });
  const { gem } = harness(slow, { GEM_MIN_GAP_MS: 0 });
  const out = await Promise.all([1, 2, 3, 4].map(() => gem({ key: 'k', model: defaultModel }, 'hi', null)));
  assert.deepEqual(out, ['answer', 'answer', 'answer', 'answer']);
  assert.equal(maxActive, 1, 'only one Gemini request may be in flight at a time');
});

test('a 429 backs off before each fallback and stops after one try per model', async () => {
  let calls = 0;
  const { gem, waits } = harness(() => { calls++; return err429(); }, { GEM_JITTER_MS: 0 });
  await assert.rejects(gem({ key: 'k', model: defaultModel }, 'hi', null), /quota|429/);
  assert.deepEqual(waits, [2000, 4000], 'one backoff before each of the two fallback models');
  assert.equal(calls, 3, 'one try per model, three models, then stop');
});

test('Retry-After from the response sets the wait instead of the guess', async () => {
  const { gem, waits } = harness(() => err429('3'), { GEM_JITTER_MS: 0 });
  await assert.rejects(gem({ key: 'k', model: defaultModel }, 'hi', null));
  assert.equal(waits[0], 3000, 'the service asked for three seconds');
});

test('the backoff starts at two seconds and is capped at ten', () => {
  const { gemBackoffMs } = harness(ok, { GEM_JITTER_MS: 0 });
  assert.equal(gemBackoffMs(0), 2000);
  assert.equal(gemBackoffMs(1), 4000);
  assert.equal(gemBackoffMs(2), 8000);
  assert.equal(gemBackoffMs(3), 10000);
  assert.equal(gemBackoffMs(9), 10000, 'capped');
  assert.equal(gemBackoffMs(0, 60), 10000, 'Retry-After is capped too');
});

test('a 400 is never retried', async () => {
  let calls = 0;
  const { gem } = harness(() => { calls++; return Promise.resolve({ ok: false, status: 400, json: () => Promise.resolve({ error: { message: 'bad request' } }) }); });
  await assert.rejects(gem({ key: 'k', model: defaultModel }, 'hi', null), /bad request/);
  assert.equal(calls, 1);
});

test('a 429 cools the whole service, not just one key', async () => {
  const started = [];
  let n = 0;
  const fetchImpl = () => {
    n++;
    started.push(Date.now());
    return n === 1 ? err429() : ok();
  };
  const { gem, GEM_Q } = harness(fetchImpl, { GEM_BACKOFF_BASE_MS: 40, GEM_BACKOFF_MAX_MS: 40, GEM_JITTER_MS: 0, GEM_MIN_GAP_MS: 0 },
    ms => new Promise(r => setTimeout(r, ms)));
  const first = gem({ key: 'k1', model: defaultModel }, 'hi', null);
  const second = gem({ key: 'k2', model: defaultModel }, 'hi', null);
  const [a, b] = await Promise.all([first, second]);
  assert.equal(a, 'answer');
  assert.equal(b, 'answer');
  assert.ok(GEM_Q.coolUntil > 0, 'the service-level cooldown is recorded');
  assert.ok(started[1] >= GEM_Q.coolUntil - 5, 'the second request waited for the service cooldown');
});

test('a queued call can be cancelled before it starts', async () => {
  let calls = 0;
  const { gem } = harness(() => { calls++; return ok(); });
  const ctl = new AbortController();
  ctl.abort();
  await assert.rejects(gem({ key: 'k', model: defaultModel }, 'hi', null, { signal: ctl.signal }), e => e.name === 'AbortError');
  assert.equal(calls, 0, 'a cancelled call never reaches the network');
});

test('the queue reports progress while a request waits its turn', async () => {
  const seen = [];
  const { gem } = harness(ok, { GEM_MIN_GAP_MS: 30 }, ms => new Promise(r => setTimeout(r, ms)));
  const a = gem({ key: 'k', model: defaultModel }, 'hi', null);
  const b = gem({ key: 'k', model: defaultModel }, 'hi', null, { onQueue: info => seen.push(info) });
  await Promise.all([a, b]);
  assert.ok(seen.length >= 1, 'onQueue is called');
  assert.ok(seen[0].pending >= 1);
  assert.equal(typeof seen[0].waitMs, 'number');
});
