import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* البند ٢ و٣ من دفعة ١٧ ديسمبر ٢٠٢٦: صور avif الحديثة (خطأ السجل `69689.avif: تعذر قراءة الصورة`)
   ومهلة توليد صورة المشكلة ٦٠ ثانية (خطأ السجل `خدمة الصور ما ردتش خلال 30 ثانية`). */
const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const bridge = fs.readFileSync(new URL('../src/secure-bridge.js', import.meta.url), 'utf8');
const prepare = fs.readFileSync(new URL('../scripts/prepare-android.mjs', import.meta.url), 'utf8');
const pluginPath = new URL('../native/android/src/main/java/com/wolfcodes/affiliatemarketing/WolfImageConvertPlugin.java', import.meta.url);
const plugin = fs.readFileSync(pluginPath, 'utf8');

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

const api = new Function(grab('imageDimsFromHeader') + '\nreturn imageDimsFromHeader;')();

function box(type, payload) {
  const out = Buffer.alloc(8 + payload.length);
  out.writeUInt32BE(out.length, 0);
  out.write(type, 4, 'ascii');
  payload.copy(out, 8);
  return out;
}

test('أبعاد AVIF بتتقرا من بوكس ispe', () => {
  const ftyp = box('ftyp', Buffer.concat([Buffer.from('avif', 'ascii'), Buffer.from([0, 0, 0, 0])]));
  const ispeBody = Buffer.alloc(12);
  ispeBody.writeUInt32BE(0, 0);
  ispeBody.writeUInt32BE(1024, 4);
  ispeBody.writeUInt32BE(768, 8);
  const ispe = box('ispe', ispeBody);
  const buf = new Uint8Array(Buffer.concat([ftyp, box('free', Buffer.alloc(4)), ispe]));
  assert.deepEqual(api(buf), { w: 1024, h: 768 });
});

test('AVIF من غير ispe بيرجع null بدل أبعاد غلط', () => {
  const ftyp = box('ftyp', Buffer.from('avif', 'ascii'));
  const buf = new Uint8Array(Buffer.concat([ftyp, Buffer.alloc(8)]));
  assert.equal(api(buf), null);
});

test('قراءة أبعاد JPEG وPNG لسه شغالة زي ما هي', () => {
  const jpeg = new Uint8Array(40);
  jpeg[0] = 0xff; jpeg[1] = 0xd8;
  jpeg[2] = 0xff; jpeg[3] = 0xc0; jpeg[4] = 0x00; jpeg[5] = 0x11;
  jpeg[6] = 0x08; jpeg[7] = 0x02; jpeg[8] = 0x58;
  jpeg[9] = 0x03; jpeg[10] = 0x20;
  assert.deepEqual(api(jpeg), { w: 800, h: 600 });
  const png = new Uint8Array(30);
  png[0] = 0x89; png[1] = 0x50; png[2] = 0x4e; png[3] = 0x47;
  png[16] = 0; png[17] = 0; png[18] = 0x02; png[19] = 0x00;
  png[20] = 0; png[21] = 0; png[22] = 0x01; png[23] = 0x00;
  assert.deepEqual(api(png), { w: 512, h: 256 });
});

test('مسار فك الترميز بيرجع للمحوّل الأصلي لما الويب فيو يفشل', () => {
  const decode = grab('decodeImageToCanvas');
  assert.match(decode, /nativeDecodeCanvas\(blob,label\)/);
  assert.match(grab('nativeDecodeCanvas'), /WolfImageConvert/);
  assert.match(html, /function isAvifFile\(f\)/);
  assert.match(html, /var AVIF_RE=\/\\\.avif\$\/i;/);
});

test('المحوّل الأصلي مسجّل في الجسر ومتنسخ في مشروع أندرويد', () => {
  assert.match(bridge, /registerPlugin\('WolfImageConvert'\)/);
  assert.match(bridge, /window\.WolfImageConvert = WolfImageConvert/);
  assert.match(prepare, /WolfImageConvertPlugin\.java/);
  assert.match(prepare, /registerPlugin\(WolfImageConvertPlugin\.class\)/);
  assert.match(plugin, /@CapacitorPlugin\(name = "WolfImageConvert"\)/);
  assert.match(plugin, /public void toPng\(PluginCall call\)/);
  assert.match(plugin, /ImageDecoder\.createSource/);
  assert.match(plugin, /BitmapFactory\.decodeByteArray/);
});

test('مهلة توليد صورة المشكلة ٦٠ ثانية ومربوطة بالرسالة', () => {
  assert.match(html, /IMG_GEN_TIMEOUT_MS=60000/);
  assert.match(html, /imgGenTimeout\(imgGen\(pr,\{product:brief/);
  assert.match(html, /خدمة الصور ما ردتش خلال '\+Math\.round\(ms\/1000\)\+' ثانية/);
});
