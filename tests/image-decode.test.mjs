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

const MAXPX = Number(html.match(/MAXPX=(\d+)/)[1]);

function jpegBytes(w, h) {
  return new Uint8Array([
    0xFF, 0xD8,
    0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    0xFF, 0xC0, 0x00, 0x11, 0x08, (h >> 8) & 255, h & 255, (w >> 8) & 255, w & 255,
    0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  ]);
}

function pngBytes(w, h) {
  const b = new Uint8Array(33);
  b.set([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D, 0x49, 0x48, 0x44, 0x52]);
  b[16] = (w >>> 24) & 255; b[17] = (w >>> 16) & 255; b[18] = (w >>> 8) & 255; b[19] = w & 255;
  b[20] = (h >>> 24) & 255; b[21] = (h >>> 16) & 255; b[22] = (h >>> 8) & 255; b[23] = h & 255;
  return b;
}

const blobOf = bytes => ({ arrayBuffer: () => Promise.resolve(bytes.buffer) });

function harness({ bitmap, imgSize = { w: 1200, h: 800 } } = {}) {
  const canvases = [];
  const document = {
    createElement(tag) {
      if (tag !== 'canvas') throw new Error('unexpected element ' + tag);
      const c = { width: 0, height: 0, getContext: () => ({ drawImage() {} }) };
      canvases.push(c);
      return c;
    },
  };
  const URL = { createObjectURL: () => 'blob:fake', revokeObjectURL: () => {} };
  function Image() {
    const o = { naturalWidth: imgSize.w, naturalHeight: imgSize.h };
    Object.defineProperty(o, 'src', { set() { setTimeout(() => o.onload && o.onload(), 0); } });
    return o;
  }
  const src = ['var MAXPX=' + MAXPX + ';', grab('mkCanvas'), grab('toCanvas'), grab('loadImgEl'),
    grab('imageDimsFromHeader'), grab('decodeImageToCanvas')].join('\n');
  const factory = new Function('document', 'URL', 'Image', 'createImageBitmap', 'Uint8Array',
    src + '\nreturn {imageDimsFromHeader:imageDimsFromHeader,decodeImageToCanvas:decodeImageToCanvas};');
  return factory(document, URL, Image, bitmap, Uint8Array);
}

test('the header reader gets the dimensions without decoding', () => {
  const { imageDimsFromHeader } = harness();
  assert.deepEqual(imageDimsFromHeader(jpegBytes(6000, 4000)), { w: 6000, h: 4000 });
  assert.deepEqual(imageDimsFromHeader(pngBytes(3024, 4032)), { w: 3024, h: 4032 });
  assert.equal(imageDimsFromHeader(new Uint8Array([1, 2, 3])), null);
  assert.equal(imageDimsFromHeader(new Uint8Array(40)), null);
});

test('a 6000x4000 photo is decoded straight to MAXPX with one createImageBitmap call', async () => {
  const calls = [];
  let closed = false;
  const bitmap = (blob, opts) => {
    calls.push(opts || {});
    return Promise.resolve({ width: (opts && opts.resizeWidth) || 6000, height: (opts && opts.resizeHeight) || 4000, close() { closed = true; } });
  };
  const { decodeImageToCanvas } = harness({ bitmap });
  const out = await decodeImageToCanvas(blobOf(jpegBytes(6000, 4000)), 'IMG_1.jpg');
  assert.equal(calls.length, 1, 'exactly one decode');
  assert.deepEqual(calls[0], { resizeWidth: MAXPX, resizeHeight: Math.round(4000 * MAXPX / 6000), resizeQuality: 'high' });
  assert.equal(out.canvas.width, MAXPX);
  assert.equal(out.canvas.height, Math.round(4000 * MAXPX / 6000));
  assert.equal(out.srcW, 6000);
  assert.equal(out.srcH, 4000);
  assert.equal(out.via, 'bitmap-scaled');
  assert.ok(closed, 'the bitmap must be closed');
});

test('an image that already fits is decoded without a resize', async () => {
  const calls = [];
  const bitmap = (blob, opts) => { calls.push(opts); return Promise.resolve({ width: 800, height: 600, close() {} }); };
  const { decodeImageToCanvas } = harness({ bitmap });
  const out = await decodeImageToCanvas(blobOf(jpegBytes(800, 600)), 'small.jpg');
  assert.deepEqual(calls[0], {});
  assert.equal(out.via, 'bitmap');
});

test('without createImageBitmap the old <img> path still works', async () => {
  const { decodeImageToCanvas } = harness({ bitmap: undefined, imgSize: { w: 900, h: 600 } });
  const out = await decodeImageToCanvas(blobOf(jpegBytes(900, 600)), 'x.jpg');
  assert.equal(out.via, 'img');
  assert.equal(out.srcW, 900);
  assert.equal(out.canvas.width, 900);
});

test('a rejected createImageBitmap falls back instead of failing', async () => {
  const { decodeImageToCanvas } = harness({ bitmap: () => Promise.reject(new Error('decoder')), imgSize: { w: 700, h: 500 } });
  const out = await decodeImageToCanvas(blobOf(jpegBytes(700, 500)), 'x.jpg');
  assert.equal(out.via, 'img');
  assert.equal(out.canvas.width, 700);
});
