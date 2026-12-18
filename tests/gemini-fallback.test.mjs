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

const fallbacks = [...html.match(/var GEM_FALLBACK_MODELS=\[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
const defaultModel = html.match(/var DEF=\{key:'',model:'([^']+)'/)[1];

function harness(fetchImpl) {
  const constants = [...html.matchAll(/var GEM_[A-Z_]+=[^;]+;/g)].map(m => m[0]).join('\n');
  const src = [
    'var KEY_ST={};',
    constants,
    grab('keySt'), grab('keyUsable'), grab('keyPick'), grab('keyMark'), grab('keyAny'), grab('keyList'),
    grab('gemRetryable'), grab('abortAfter'), grab('gemModelMissing'), grab('gemFallbackLog'), grab('gemOnce'),
    grab('gemAbortError'), grab('gemBackoffMs'), grab('gemQueue'), grab('gemBackoffWait'), grab('gemFastWait'), grab('gem'),
  ].join('\n');
  const logs = [], toasts = [];
  const factory = new Function('fetch', 'logEvent', 'toast', 'perf', 'store', 'bump', 'allKeysError', 'gemWait', 'DEF', 'GEM_FALLBACK_MODELS',
    src + '\nreturn {gem:gem,GEM_OP:GEM_OP};');
  const api = factory(fetchImpl, (type, msg, ctx) => logs.push({ type, msg, ctx }), m => toasts.push(m), () => {},
    { get: (k, d) => d, set: () => true }, () => {}, () => { throw new Error('no key'); }, () => Promise.resolve(),
    { model: defaultModel }, fallbacks);
  return { gem: api.gem, logs, toasts, GEM_OP: api.GEM_OP };
}

const emptyBody = { candidates: [{ content: { parts: [] }, finishReason: 'MAX_TOKENS' }] };
const goodBody = { candidates: [{ content: { parts: [{ text: 'answer' }] } }] };
/* أول بديل مختلف فعلاً عن الموديل الأساسي: السلسلة بتتخطى أي اسم مساوي للأساسي */
const altModel = fallbacks.find(m => m !== defaultModel);
const altModel2 = fallbacks.filter(m => m !== defaultModel)[1];
const modelOf = url => decodeURIComponent(url).match(/models\/([^:]+):/)[1];

test('the chosen model is tried once, then one fallback, and the failure is logged', async () => {
  const calls = [];
  const { gem, logs } = harness((url) => {
    const m = modelOf(url);
    calls.push(m);
    const body = m === defaultModel ? emptyBody : goodBody;
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
  });
  const out = await gem({ key: 'k', model: defaultModel }, 'hi', null);
  assert.equal(out, 'answer');
  assert.deepEqual(calls, [defaultModel, altModel], 'one try on the chosen model, then the fallback');
  assert.equal(logs.length, 1, 'the first failure must leave exactly one log line');
  const line = logs[0];
  assert.equal(line.type, 'warn', 'a recovered request is a warning, not an error');
  assert.equal(line.ctx, 'gemini-fallback');
  assert.match(line.msg, new RegExp('رد فارغ من النموذج ' + defaultModel));
  assert.match(line.msg, /finishReason: MAX_TOKENS/);
  assert.match(line.msg, /candidates: 1/);
  assert.match(line.msg, new RegExp('اتحوّل الطلب للنموذج البديل ' + altModel + ' والرد رجع منه'));
});

test('one try per model when every model answers empty, and the chain stops at three', async () => {
  const calls = [];
  const { gem, logs } = harness((url) => {
    calls.push(modelOf(url));
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(emptyBody) });
  });
  await assert.rejects(gem({ key: 'k', model: defaultModel }, 'hi', null), /رد فارغ/);
  assert.equal(calls.length, 3, 'three models x one try');
  assert.deepEqual([...new Set(calls)], [defaultModel, altModel, altModel2], 'two fallback models at most');
  assert.equal(logs.length, 2, 'one line per hop: chosen to first fallback, then to the second');
  assert.deepEqual(logs.map((l) => l.type), ['error', 'error'], 'a chain that failed everywhere is an error');
});

test('a missing model name moves on at once and is logged too', async () => {
  const calls = [];
  const { gem, logs } = harness((url) => {
    const m = modelOf(url);
    calls.push(m);
    if (m === defaultModel) return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({ error: { message: 'not found' } }) });
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(goodBody) });
  });
  const out = await gem({ key: 'k', model: defaultModel }, 'hi', null);
  assert.equal(out, 'answer');
  assert.deepEqual(calls, [defaultModel, altModel], 'no retry on a missing model name');
  assert.equal(logs.length, 1);
  assert.equal(logs[0].type, 'warn', 'the fallback answered, so the hop is a warning');
  assert.match(logs[0].msg, new RegExp('النموذج مش موجود عند Gemini: ' + defaultModel + ' \\(404\\)'));
  assert.match(logs[0].msg, new RegExp('اتحوّل الطلب للنموذج البديل ' + altModel));
});

test('a failed attempt waits with exponential backoff, not a flat 1.2 seconds', () => {
  const body = grab('gem');
  assert.match(body, /gemBackoffWait\(backoffs\+\+,e\)/);
  assert.doesNotMatch(body, /gemWait\(1200\)/);
});

test('the chain can carry two fallback models, not one', () => {
  const body = grab('gem');
  assert.match(body, /chain\.length<3/, 'the loop must be allowed to add a second fallback');
  assert.doesNotMatch(body, /chain\.length<2/, 'the old one-fallback bound must be gone');
});

test('a 503 gets one fast retry on the chosen model, then the next model, until the chain ends', async () => {
  const calls = [];
  const { gem, logs } = harness((url) => {
    calls.push(modelOf(url));
    return Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve({ error: { message: 'This model is currently experiencing high demand.' } }) });
  });
  await assert.rejects(gem({ key: 'k', model: defaultModel }, 'hi', null), /high demand/);
  assert.deepEqual(calls, [defaultModel, defaultModel, altModel, altModel2], 'one fast retry on the chosen model, then one try per fallback');
  assert.equal(logs.length, 2, 'one line per hop');
  assert.match(logs[0].msg, /خدمة Gemini مشغولة/);
});

test('a 503 that clears on the fast retry never leaves the chosen model', async () => {
  const calls = [];
  const { gem, logs } = harness((url) => {
    calls.push(modelOf(url));
    if (calls.length === 1) return Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve({ error: { message: 'high demand' } }) });
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(goodBody) });
  });
  assert.equal(await gem({ key: 'k', model: defaultModel }, 'hi', null), 'answer');
  assert.deepEqual(calls, [defaultModel, defaultModel], 'the retry happens on the chosen model, no fallback needed');
  assert.equal(logs.length, 0, 'no fallback hop happened, so nothing to log');
});

test('the chosen model gets 18 seconds and the fallbacks keep 90', () => {
  assert.equal(Number(html.match(/var GEM_PRIMARY_TIMEOUT_MS=(\d+)/)[1]), 18000);
  assert.equal(Number(html.match(/var GEM_FAST_RETRY_MS=(\d+)/)[1]), 1500);
  assert.equal(Number(html.match(/var GEM_REQUEST_TIMEOUT_MS=(\d+)/)[1]), 90000);
  const gem = grab('gem');
  assert.match(gem, /var reqLimit=mi===0\?GEM_PRIMARY_TIMEOUT_MS:GEM_REQUEST_TIMEOUT_MS;/);
  assert.match(gem, /gemOnce\(s2,prompt,schema,chain\[mi\],budget,opts\.image,reqLimit\)/);
  assert.match(gem, /if\(kst===503&&mi===0&&ri<GEM_FAST_ATTEMPTS\)return gemFastWait\(ri\)/);
  const once = grab('gemOnce');
  assert.match(once, /var limit=Number\(timeoutMs\)>0\?Number\(timeoutMs\):GEM_REQUEST_TIMEOUT_MS;/);
  assert.match(once, /abortAfter\(ctrl,limit,'Gemini'\)/);
});

test('the recovered fallback line never shows the generic unexpected-error tip', () => {
  const friendly = new Function('return ' + grab('friendly'))();
  const line = 'خدمة Gemini مشغولة (رد 503 من جوجل): ' + defaultModel + ' — اتحوّل الطلب للنموذج البديل ' + altModel + ' والرد رجع منه';
  assert.equal(/غير متوقع/.test(friendly(line)), false, 'a natural recovery must not read as an unexpected error');
  assert.match(friendly(line), /النموذج البديل/);
  const failed = 'النموذج ماردش في المهلة: ' + defaultModel + ' — النموذج البديل ' + altModel + ' فشل كمان';
  assert.equal(/غير متوقع/.test(friendly(failed)), false, 'a known Gemini failure keeps its own tip');
});

test('a timeout on one model still gets the other model one try', async () => {
  const calls = [];
  const { gem } = harness((url) => {
    const m = modelOf(url);
    calls.push(m);
    if (m === defaultModel) return Promise.reject(Object.assign(new Error('انتهت المهلة'), { code: 'gem-timeout', name: 'AbortError' }));
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(goodBody) });
  });
  assert.equal(await gem({ key: 'k', model: defaultModel }, 'hi', null), 'answer');
  assert.deepEqual(calls, [defaultModel, altModel]);
});

test('the operation deadline stops the call before it reaches the network', async () => {
  const calls = [];
  const api = harness((url) => {
    calls.push(modelOf(url));
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(goodBody) });
  });
  api.GEM_OP.deadline = 1;
  await assert.rejects(api.gem({ key: 'k', model: defaultModel }, 'hi', null), (e) => e.code === 'gem-op-budget');
  assert.equal(calls.length, 0, 'no request may start after the operation deadline');
});
