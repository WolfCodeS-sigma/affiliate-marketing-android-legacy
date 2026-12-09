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

function harness() {
  const src = 'var DIAG_MAX={};\n' + grab('diagStart') + '\n' + grab('diagEnd') + '\n' + grab('diagTop') +
    '\nreturn {start:diagStart,end:diagEnd,top:diagTop,max:function(){return DIAG_MAX}};';
  let t = 1000;
  const marks = [], measures = [], cleared = [];
  const perf = {
    now: () => t,
    mark: (n) => marks.push(n),
    measure: (n, s) => measures.push([n, s]),
    clearMarks: (n) => cleared.push(n),
    clearMeasures: (n) => cleared.push(n),
  };
  const api = new Function('window', 'performance', src)({ performance: perf }, perf);
  api.advance = (ms) => { t += ms; };
  api.marks = marks; api.measures = measures; api.cleared = cleared;
  return api;
}

test('a measured span is recorded with a mark and a measure, and the timeline is cleared', () => {
  const h = harness();
  const t0 = h.start('renderFrame');
  h.advance(250);
  h.end('renderFrame', t0);
  assert.deepEqual(h.marks, ['wcs-renderFrame-s']);
  assert.deepEqual(h.measures, [['wcs-renderFrame', 'wcs-renderFrame-s']]);
  assert.ok(h.cleared.includes('wcs-renderFrame-s') && h.cleared.includes('wcs-renderFrame'), 'marks and measures must be cleared');
  assert.deepEqual(h.top(), { name: 'renderFrame', ms: 250 });
});

test('the longest span wins, and a shorter later one does not overwrite it', () => {
  const h = harness();
  let t0 = h.start('planShots'); h.advance(90); h.end('planShots', t0);
  t0 = h.start('addFiles'); h.advance(30); h.end('addFiles', t0);
  assert.deepEqual(h.top(), { name: 'planShots', ms: 90 });
  t0 = h.start('renderFrame'); h.advance(400); h.end('renderFrame', t0);
  assert.deepEqual(h.top(), { name: 'renderFrame', ms: 400 });
});

test('no performance API means no crash and no bogus numbers', () => {
  const src = 'var DIAG_MAX={};\n' + grab('diagStart') + '\n' + grab('diagEnd') + '\n' + grab('diagTop') +
    '\nreturn {start:diagStart,end:diagEnd,top:diagTop};';
  const api = new Function('window', 'performance', src)({}, {});
  const t0 = api.start('x');
  assert.equal(t0, 0);
  assert.doesNotThrow(() => api.end('x', t0));
  assert.equal(api.top(), null);
});

test('the four named operations are the ones measured', () => {
  assert.match(grab('renderFrameTimed'), /diagStart\('renderFrame'\)/);
  assert.match(grab('renderFrameTimed'), /try\{return renderFrame\(ctx,W,H,t,M,characterRenderer\)\}finally\{diagEnd\('renderFrame',d0\)\}/);
  assert.match(html, /try\{renderFrameTimed\(ctx,W,H,Math\.min\(t,total\),mdl,V\.wolfVideoRenderer\)/, 'the export loop must go through the timed wrapper');
  assert.ok(!/try\{renderFrame\(ctx,W,H,Math\.min\(t,total\)/.test(html), 'the export loop must not call the raw renderFrame');
  assert.match(grab('planShots'), /diagStart\('planShots'\)/);
  assert.match(grab('planShots'), /diagEnd\('planShots',_d0\)/);
  assert.match(grab('addFiles'), /diagStart\('addFiles'\)/);
  assert.match(grab('addFiles'), /diagEnd\('addFiles',_d0\)/);
});

test('the long-task log names the longest measured span and then resets', () => {
  const i = html.indexOf('new PerformanceObserver');
  const blk = html.slice(i, i + 800);
  assert.match(blk, /var top=diagTop\(\);/);
  assert.match(blk, /أطول عملية مقاسة: '\+top\.name/);
  assert.match(blk, /DIAG_MAX=\{\};/);
  assert.match(blk, /en\.duration>700/);
});

test('the timing wrapper does not change what renderFrame receives', () => {
  const fn = grab('renderFrameTimed');
  assert.ok(!/=ctx|W=|H=|t=|M=/.test(fn.replace(/var d0=[^;]+;/, '')), 'the wrapper must not touch the arguments');
  assert.match(fn, /characterRenderer\)\}/);
});
