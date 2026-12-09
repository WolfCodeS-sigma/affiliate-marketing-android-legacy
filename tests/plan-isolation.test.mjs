import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

/* كل كود خطة الأسبوع: من planGet لحد آخر هاندلر على #plan-out. */
const region = (() => {
  const i = html.indexOf('function planGet(');
  const j = html.indexOf('function postSection(');
  assert.ok(i > -1 && j > i, 'the weekly-plan block is where this test expects it');
  return html.slice(i, j);
})();

test('the weekly plan reads and writes one key only: aff_plan', () => {
  const sets = [...region.matchAll(/store\.set\('([a-zA-Z0-9_]+)'/g)].map((m) => m[1]);
  const gets = [...region.matchAll(/store\.get\('([a-zA-Z0-9_]+)'/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(sets)], ['aff_plan'], 'the plan stores nothing else');
  assert.deepEqual([...new Set(gets)], ['aff_plan'], 'the plan reads nothing else');
});

test('the weekly plan never touches the analysis result, the offers or the history', () => {
  for (const key of ['aff_last', 'aff_settings', 'aff_history', 'aff_log', 'aff_perf_log', 'aff_compare_notice', 'in-offers', 'CMP.last']) {
    assert.ok(!region.includes(key), 'the plan block must not mention ' + key);
  }
});

test('nothing in the plan block starts an analysis', () => {
  assert.ok(!region.includes('analyze('), 'no analyze() call anywhere in the plan block');
  assert.ok(!region.includes('btn-analyze'), 'the analyze button is not driven from the plan');
});

test('the only screen and mode changes are the two the user asked for', () => {
  const modes = [...region.matchAll(/setAnalysisMode\('([a-z]+)'\)/g)].map((m) => m[1]);
  assert.deepEqual(modes, ['single'], 'the day button switches to the individual-product mode, nothing else');
  const tabs = [...region.matchAll(/showTab\('([a-z]+)'\)/g)].map((m) => m[1]);
  assert.deepEqual(tabs.sort(), ['home', 'setup'], 'the analysis page for the day button, and setup when the key is missing');
});

test('the send button fills the field and says the analysis does not start by itself', () => {
  const send = html.slice(html.indexOf('function planSend('), html.indexOf('function planMarkAnalyzed('));
  assert.match(send, /\$\('#in-product'\)/);
  assert.match(send, /التحليل مش بيبدأ لوحده/);
  assert.match(send, /showTab\('home'\)/);
});

test('the plan stays out of the documented reset scope', () => {
  const i = html.indexOf('function resetOperation(');
  let d = 0, j = html.indexOf('{', i), out = '';
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) { out = html.slice(i, k + 1); break; } }
  }
  assert.ok(out.length > 0);
  assert.doesNotMatch(out, /aff_plan/);
});
