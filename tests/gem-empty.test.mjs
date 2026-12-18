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
/* a model whose default thinking is not minimal, so the wider budget path is exercised too */
const heavyModel = 'gemini-3.8-flash';

function harness(fetchImpl) {
  const constants = [...html.matchAll(/var GEM_[A-Z_]+=[^;]+;/g)].map(m => m[0]).join('\n');
  const src = [
    'var KEY_ST={};',
    constants,
    grab('keySt'), grab('keyUsable'), grab('keyPick'), grab('keyMark'), grab('keyAny'), grab('keyList'),
    grab('gemRetryable'), grab('abortAfter'), grab('gemModelMissing'), grab('gemFallbackLog'), grab('gemOnce'),
    grab('gemAbortError'), grab('gemBackoffMs'), grab('gemQueue'), grab('gemBackoffWait'), grab('gemFastWait'), grab('gem'),
  ].join('\n');
  const factory = new Function('fetch', 'logEvent', 'toast', 'perf', 'store', 'bump', 'allKeysError', 'gemWait', 'DEF', 'GEM_FALLBACK_MODELS',
    src + '\nreturn {gem:gem,gemOnce:gemOnce};');
  const logs = [];
  const api = factory(fetchImpl, (type, msg, ctx) => logs.push({ type, msg, ctx }), () => {}, () => {},
    { get: (k, d) => d, set: () => true }, () => {}, () => { throw new Error('no key'); }, () => Promise.resolve(),
    { model: defaultModel }, fallbacks);
  api.logs = logs;
  return api;
}

function reply(body) {
  return () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
}

test('a reply whose only parts are thoughts counts as empty', async () => {
  const body = { candidates: [{ content: { parts: [{ text: 'داخل التفكير', thought: true }] }, finishReason: 'STOP' }] };
  const { gemOnce } = harness(reply(body));
  await assert.rejects(gemOnce({ key: 'k' }, 'hi', null, defaultModel), /رد فارغ من النموذج/);
});

test('thought parts are dropped but real text in the same reply is kept', async () => {
  const body = { candidates: [{ content: { parts: [{ text: 'تفكير', thought: true }, { text: 'الرد' }] }, finishReason: 'STOP' }] };
  const { gemOnce } = harness(reply(body));
  assert.equal(await gemOnce({ key: 'k' }, 'hi', null, defaultModel), 'الرد');
});

function budgetRun(model, schema) {
  const budgets = [];
  let n = 0;
  const fetchImpl = (url, init) => {
    budgets.push(JSON.parse(init.body).generationConfig.maxOutputTokens);
    n++;
    if (n === 1) return reply({ candidates: [{ content: { parts: [] }, finishReason: 'MAX_TOKENS' }] })();
    return reply({ candidates: [{ content: { parts: [{ text: schema ? '{"a":1}' : 'answer' }] } }] })();
  };
  return { budgets, fetchImpl };
}

/* بالمحاولة الواحدة لكل موديل (GEM_ATTEMPTS_PER_MODEL=1) مفيش مضاعفة سقف على نفس الموديل:
   الرد الفاضي بيمشي على طول للموديل البديل بسقفه الأساسي. */
test('a flash-lite text request: no same-model doubling, the fallback gets the base cap', async () => {
  const { budgets, fetchImpl } = budgetRun(defaultModel, false);
  const { gem } = harness(fetchImpl);
  assert.equal(await gem({ key: 'k', model: defaultModel }, 'hi', null), 'answer');
  assert.deepEqual(budgets, [4096, 4096], 'one try per model, no doubling');
});

test('a heavy text request falls back to the lite cap, no doubling', async () => {
  const { budgets, fetchImpl } = budgetRun(heavyModel, false);
  const { gem } = harness(fetchImpl);
  assert.equal(await gem({ key: 'k', model: heavyModel }, 'hi', null), 'answer');
  assert.deepEqual(budgets, [8192, 4096]);
});

test('a flash-lite schema request: base cap on both tries', async () => {
  const { budgets, fetchImpl } = budgetRun(defaultModel, true);
  const { gem } = harness(fetchImpl);
  assert.deepEqual(await gem({ key: 'k', model: defaultModel }, 'hi', { type: 'object' }), { a: 1 });
  assert.deepEqual(budgets, [8192, 8192]);
});

test('a heavy schema request falls back to the lite schema cap, no doubling', async () => {
  const { budgets, fetchImpl } = budgetRun(heavyModel, true);
  const { gem } = harness(fetchImpl);
  assert.deepEqual(await gem({ key: 'k', model: heavyModel }, 'hi', { type: 'object' }), { a: 1 });
  assert.deepEqual(budgets, [16384, 8192]);
});

test('the empty-response error carries finishReason and the token counts', async () => {
  const body = {
    candidates: [{ content: { parts: [] }, finishReason: 'MAX_TOKENS' }],
    usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 0, thoughtsTokenCount: 8192, totalTokenCount: 8312 },
  };
  const { gemOnce } = harness(reply(body));
  await assert.rejects(gemOnce({ key: 'k' }, 'hi', null, heavyModel), (e) => {
    assert.equal(e.finishReason, 'MAX_TOKENS');
    assert.equal(e.maxOutputTokens, 8192);
    assert.equal(e.usage.thinking, 8192);
    assert.match(e.message, /finishReason: MAX_TOKENS/);
    assert.match(e.message, /thinking 8192/);
    assert.match(e.message, /maxOutputTokens 8192/);
    return true;
  });
});

test('an empty answer costs exactly one try per model', async () => {
  let calls = 0;
  const fetchImpl = () => { calls++; return reply({ candidates: [{ content: { parts: [] }, finishReason: 'MAX_TOKENS' }] })(); };
  const { gem } = harness(fetchImpl);
  await assert.rejects(gem({ key: 'k', model: defaultModel }, 'hi', null), /رد فارغ/);
  assert.equal(calls, 3, 'one try per model, three models in the chain');
});
