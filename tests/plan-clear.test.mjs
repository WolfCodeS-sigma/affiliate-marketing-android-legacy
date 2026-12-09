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

test('the plan card has a clear button wired to planClear', () => {
  assert.match(html, /<button class="btn danger" id="plan-clear"/);
  assert.match(html, /مسح الخطة/);
  assert.ok(html.includes("planClearBtn.addEventListener('click',planClear)"));
});

test('clearing the plan wipes the stored plan and redraws the empty tab', () => {
  const writes = [];
  const fn = new Function('store', 'renderPlan', 'toast', 'document', 'clearTimeout', 'setTimeout',
    'var planClearArm=1,planClearTimer=0;\n' + grab('planClear') + '\nreturn planClear;')(
    { set: (k, v) => writes.push([k, v]) }, () => writes.push(['render']), () => {}, { getElementById: () => null },
    () => {}, () => {});
  fn();
  assert.deepEqual(writes, [['aff_plan', null], ['render']], 'the key is cleared and the tab is redrawn');
});

test('the first tap only arms the confirm and changes nothing', () => {
  const writes = [];
  const el = { textContent: '' };
  const fn = new Function('store', 'renderPlan', 'toast', 'document', 'clearTimeout', 'setTimeout',
    'var planClearArm=0,planClearTimer=0;\n' + grab('planClear') + '\nreturn planClear;')(
    { set: (k, v) => writes.push([k, v]) }, () => writes.push(['render']), () => {}, { getElementById: () => el },
    () => {}, () => {});
  fn();
  assert.deepEqual(writes, [], 'nothing is deleted on the first tap');
  assert.equal(el.textContent, 'تأكيد مسح الخطة؟');
});

test('nothing but the plan itself reads the plan key', () => {
  const gets = [...html.matchAll(/store\.get\('aff_plan'/g)].length;
  assert.equal(gets, 1, 'only planGet reads aff_plan');
  const get = html.slice(html.indexOf('function planGet('));
  assert.match(get.slice(0, 200), /store\.get\('aff_plan',null\)/);
  const resets = grab('resetOperation');
  assert.doesNotMatch(resets, /aff_plan/, 'the reset button keeps its documented scope');
});
