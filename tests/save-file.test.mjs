import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const runtime = fs.readFileSync(new URL('../src/runtime-enhancements.js', import.meta.url), 'utf8');

/* Brace-matched slice starting at a marker, like the other tests do. */
function slice(src, marker) {
  const i = src.indexOf(marker);
  assert.ok(i > -1, 'missing ' + marker);
  let d = 0;
  for (let k = src.indexOf('{', i); k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + marker);
}

const saveBlob = slice(html, 'function saveBlob(name,blob)');
const isNative = slice(runtime, 'function isNativeAndroid()');
const saveFileToPhone = slice(runtime, 'window.saveFileToPhone=async function(blob,fileName)') + ';';

/* Load the real bridge function with a fake plugin, so the chunking and the
   error paths are exercised exactly as they ship. */
function loadBridge(plugin, native = true) {
  const window = {
    WolfNativePlatform: { isNative: native, platform: native ? 'android' : 'web' },
    WolfMediaSaver: plugin,
    logEvent: () => {}
  };
  const factory = new Function('window', isNative + '\n' + saveFileToPhone + '\nreturn window.saveFileToPhone;');
  return { call: factory(window), window };
}

function fakePlugin(overrides = {}) {
  const calls = { begin: [], chunk: [], finish: [], abort: [] };
  const bytes = [];
  const plugin = {
    async beginDocument(o) { calls.begin.push(o); return { sessionId: 's1', fileName: o.fileName }; },
    async appendDocumentChunk(o) {
      calls.chunk.push(o);
      const decoded = Buffer.from(o.base64, 'base64');
      bytes.push(...decoded);
      return { bytesWritten: decoded.length, totalBytesWritten: bytes.length };
    },
    async finishDocument(o) {
      calls.finish.push(o);
      return { uri: 'content://downloads/1', fileName: 'timing-report.csv', relativePath: 'Download/timing-report.csv', mimeType: 'text/csv', bytesWritten: bytes.length, publishedSize: bytes.length };
    },
    async abortDocument(o) { calls.abort.push(o); },
    ...overrides
  };
  return { plugin, calls, bytes };
}

test('the browser build keeps the exact blob + anchor download and the Arabic toast', () => {
  assert.match(saveBlob, /URL\.createObjectURL\(blob\)/);
  assert.match(saveBlob, /a\.download=name/);
  assert.match(saveBlob, /a\.click\(\)/);
  assert.match(saveBlob, /URL\.revokeObjectURL\(u\)/);
  assert.match(saveBlob, /toast\('تم تجهيز الملف: '\+name,'ok'\)/);
  /* the native branch must come first and must not touch the anchor path */
  assert.ok(saveBlob.indexOf('isNativeAndroid()') < saveBlob.indexOf('createObjectURL'));
});

test('inside the Android app saveBlob goes native with the same name and no anchor click', () => {
  const { window } = loadBridge({ async beginDocument() { return { sessionId: 's' }; } });
  let seen = null;
  window.saveFileToPhone = (blob, name) => { seen = { size: blob.size, name }; return Promise.resolve({ fileName: name }); };
  const toasts = [];
  const factory = new Function('window', 'isNativeAndroid', 'toast', 'URL', 'document', saveBlob + '\nreturn saveBlob;');
  const fn = factory(window, () => true, (m, t) => toasts.push([m, t]), { createObjectURL: () => { throw new Error('anchor path must not run'); } }, { createElement: () => { throw new Error('anchor path must not run'); } });
  const blob = new Blob(['a,b\n1,2'], { type: 'text/csv;charset=utf-8' });
  fn('timing-report.csv', blob);
  assert.deepEqual(seen, { size: 7, name: 'timing-report.csv' });
  return new Promise((resolve) => setTimeout(resolve, 10)).then(() => {
    assert.deepEqual(toasts, [['تم تجهيز الملف: timing-report.csv', 'ok']]);
  });
});

test('the call sites keep the existing file names', () => {
  assert.match(html, /saveBlob\('timing-report\.csv',new Blob\(\[timingReportCsv\(V\.reports\)\]/);
  assert.match(html, /saveBlob\('campaigns-'\+stamp\(\)\+'\.csv',new Blob\(\[toCSV\(h\)\]/);
  assert.match(html, /saveBlob\('campaigns-'\+stamp\(\)\+'\.json'/);
  assert.match(html, /saveBlob\('voiceover\.wav'/);
  assert.match(html, /saveBlob\('promo-video\.'\+V\.ext,V\.blob\)/);
});

test('the bridge sends the mime type without the charset and streams the whole blob', async () => {
  const { plugin, calls, bytes } = fakePlugin();
  const { call } = loadBridge(plugin);
  const payload = Buffer.alloc(250 * 1024, 7);
  const blob = new Blob([payload], { type: 'text/csv;charset=utf-8' });
  const saved = await call(blob, 'timing-report.csv');
  assert.deepEqual(calls.begin, [{ fileName: 'timing-report.csv', mimeType: 'text/csv' }]);
  assert.ok(calls.chunk.length >= 3, 'a 250 KB file must be streamed in more than one chunk');
  for (const chunk of calls.chunk) assert.ok(chunk.base64.length <= 512 * 1024, 'chunk exceeds the native cap');
  assert.equal(bytes.length, payload.length);
  assert.equal(saved.publishedSize, payload.length);
  assert.equal(calls.finish.length, 1);
  assert.equal(calls.abort.length, 0);
});

test('the bridge is a no-op in the browser', async () => {
  const { plugin, calls } = fakePlugin();
  const { call } = loadBridge(plugin, false);
  const saved = await call(new Blob(['x'], { type: 'text/csv' }), 'a.csv');
  assert.equal(saved, null);
  assert.equal(calls.begin.length + calls.chunk.length + calls.finish.length, 0);
});

test('a short write aborts the session and surfaces the error', async () => {
  const { plugin, calls } = fakePlugin({
    async appendDocumentChunk() { return { bytesWritten: 1 }; }
  });
  const { call } = loadBridge(plugin);
  await assert.rejects(() => call(new Blob(['abcdefgh'], { type: 'text/csv' }), 'a.csv'), /كتلة/);
  assert.equal(calls.abort.length, 1);
  assert.equal(calls.finish.length, 0);
});

test('a size mismatch after publishing is treated as a failure', async () => {
  const { plugin } = fakePlugin({
    async finishDocument() { return { uri: 'content://d/1', fileName: 'a.csv', publishedSize: 3 }; }
  });
  const { call } = loadBridge(plugin);
  await assert.rejects(() => call(new Blob(['abcdefgh'], { type: 'text/csv' }), 'a.csv'), /المنشور/);
});

test('an empty blob is refused before touching the plugin', async () => {
  const { plugin, calls } = fakePlugin();
  const { call } = loadBridge(plugin);
  await assert.rejects(() => call(new Blob([], { type: 'text/csv' }), 'a.csv'), /فارغ/);
  assert.equal(calls.begin.length, 0);
});

test('the plugin exposes the document methods next to the video ones', () => {
  const java = fs.readFileSync(new URL('../native/android/src/main/java/com/wolfcodes/affiliatemarketing/WolfMediaSaverPlugin.java', import.meta.url), 'utf8');
  for (const name of ['beginDocument', 'appendDocumentChunk', 'finishDocument', 'abortDocument']) {
    assert.match(java, new RegExp('@PluginMethod\\s+public void ' + name + '\\(PluginCall call\\)'), name + ' is not a plugin method');
  }
  assert.match(java, /MediaStore\.Downloads\.EXTERNAL_CONTENT_URI/);
  assert.match(java, /Environment\.DIRECTORY_DOWNLOADS/);
  /* the video pipeline stays untouched */
  assert.match(java, /Environment\.DIRECTORY_MOVIES \+ "\/AffiliateMarketing"/);
  assert.match(java, /Only MP4 and WebM source recordings can be normalized/);
});
