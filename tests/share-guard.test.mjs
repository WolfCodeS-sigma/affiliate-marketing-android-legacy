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

function harness(nav) {
  const src = [grab('canShareFile'), grab('shareFile')].join('\n');
  const factory = new Function('navigator', src + '\nreturn {shareFile:shareFile,canShareFile:canShareFile};');
  return factory(nav);
}

const file = { name: 'promo.mp4', type: 'video/mp4' };

test('a WebView without navigator.share rejects instead of throwing synchronously', async () => {
  const api = harness({});
  let p;
  assert.doesNotThrow(() => { p = api.shareFile(file, 'x'); });
  assert.ok(p && typeof p.then === 'function', 'shareFile must always return a promise');
  await assert.rejects(p, e => e.code === 'share-unsupported');
});

test('a missing canShare does not block a working navigator.share', async () => {
  const calls = [];
  const api = harness({ share: o => { calls.push(o); return Promise.resolve(); } });
  await api.shareFile(file, 'فيديو');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].files[0], file);
});

test('canShare refusing the file rejects without calling navigator.share', async () => {
  let called = 0;
  const api = harness({ share: () => { called++; return Promise.resolve(); }, canShare: () => false });
  await assert.rejects(api.shareFile(file, 'x'), e => e.code === 'share-rejected');
  assert.equal(called, 0);
});

test('a synchronous throw from navigator.share becomes a rejection', async () => {
  const api = harness({ share: () => { throw new TypeError('nope'); } });
  await assert.rejects(api.shareFile(file, 'x'), e => e.code === 'share-failed');
});

test('an AbortError from the share sheet is treated as success', async () => {
  const api = harness({ share: () => Promise.reject(Object.assign(new Error('abort'), { name: 'AbortError' })) });
  await api.shareFile(file, 'x');
});

test('the click handler wraps the call in try/catch and falls back to saving', () => {
  const handler = html.slice(html.indexOf("$('#v-share').addEventListener"));
  const body = handler.slice(0, handler.indexOf('\n});') + 4);
  assert.ok(body.includes('try{'), 'the share click handler must open a try block');
  assert.ok(body.includes('}catch(e)'), 'the share click handler must catch synchronously');
  assert.ok(body.includes('saveVideoFallback()'), 'the failure path must fall back to saving');
  assert.ok(body.includes('Promise.resolve().then'), 'the call must run inside a promise chain');
});
