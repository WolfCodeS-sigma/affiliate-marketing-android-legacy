import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* البند ٢ من دفعة ١٦ ديسمبر ٢٠٢٦: الإزاحة الرأسية للشخصية بقت تغطي الكادر كله —
   من y = 0 لأقصى الأسفل (y = ارتفاع الكادر − نص ارتفاع الشخصية). */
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

const api = new Function([
  grab('clampN'),
  html.match(/var CHAR_Y_RANGE=[^\n]*\n/)[0],
  grab('charTopY'), grab('charBottomY'),
].join('\n') + '\nreturn {charTopY:charTopY,charBottomY:charBottomY,CHAR_Y_RANGE:CHAR_Y_RANGE};')();

const H = 1920;

test('المدى كله مفتوح: من أعلى الكادر لآخر الحافة السفلية', () => {
  /* الشخصية ٣د: أعلى حرف للشخصية على y=0 في أقصى فوق */
  assert.equal(api.charTopY(H, .455, -api.CHAR_Y_RANGE, H * .48), 0, 'أقصى فوق = صفر');
  const lowest = api.charTopY(H, .455, api.CHAR_Y_RANGE, H * .48);
  assert.ok(Math.abs(lowest - (H - H * .48 * 0.5)) < 1e-9, 'أقصى تحت = ارتفاع الكادر − نص الارتفاع: ' + lowest);
});

test('نفس المدى على كل أحجام الشخصية', () => {
  [.24, .48, .72].forEach((frac) => {
    const h = H * frac;
    assert.equal(api.charTopY(H, .455, -60, h), 0, 'حجم ' + frac + ' بيوصل لفوق');
    assert.ok(Math.abs(api.charTopY(H, .455, 60, h) - (H - h / 2)) < 1e-9, 'حجم ' + frac + ' بيوصل لتحت');
  });
});

test('الوضع الافتراضي (إزاحة صفر) ما اتغيرش', () => {
  const h = H * .48;
  assert.ok(Math.abs(api.charTopY(H, .455, 0, h) - (H * .455 - h / 2)) < 1e-9, '٣د');
  assert.ok(Math.abs(api.charBottomY(H, .695, 0, h) - H * .695) < 1e-9, 'Σ.W.C');
});

test('Σ.W.C: نفس المدى الكامل بقاعدة الأسفل', () => {
  const h = H * .48;
  assert.equal(api.charBottomY(H, .695, -60, h) - h, 0, 'أعلى نقطة = صفر');
  assert.ok(Math.abs(api.charBottomY(H, .695, 60, h) - h - (H - h / 2)) < 1e-9, 'آخر الحافة السفلية');
});

test('القيم الخارجة عن المدى بتتقص على الحدين مش بتطلع بره الكادر', () => {
  const h = H * .48;
  assert.equal(api.charTopY(H, .455, -999, h), 0);
  assert.equal(api.charTopY(H, .455, 999, h), H - h / 2);
  /* أي إزاحة داخل المدى بتفضل جوه الكادر */
  for (let off = -60; off <= 60; off += 5) {
    const top = api.charTopY(H, .455, off, h);
    assert.ok(top >= 0 && top <= H - h / 2 + 1e-9, 'إزاحة ' + off + ' -> ' + top);
  }
});

test('السلايدر مفتوح على ±٦٠٪ وقراءة الإعدادات بتقبل المدى ده', () => {
  assert.match(html, /<input type="range" id="g3-y" min="-60" max="60"/);
  assert.match(html, /<input type="range" id="wp-ly" min="-60" max="60"/);
  assert.match(html, /<input type="range" id="wp-ry" min="-60" max="60"/);
  assert.match(html, /y:clampN\(Number\(\$\('#g3-y'\)\.value\)\|\|0,-CHAR_Y_RANGE,CHAR_Y_RANGE\)/);
  assert.match(html, /ly:clampN\(Number\(\$\('#wp-ly'\)\.value\)\|\|0,-CHAR_Y_RANGE,CHAR_Y_RANGE\)/);
  assert.match(html, /ry:clampN\(Number\(\$\('#wp-ry'\)\.value\)\|\|0,-CHAR_Y_RANGE,CHAR_Y_RANGE\)/);
  /* المعاينة الحية بتستخدم نفس الدوال */
  assert.match(html, /g\.drawImage\(r\.canvas,mx-cw\/2,charTopY\(H,\.455,gy,ch\),cw,ch\);/);
  assert.match(html, /bottom:\(full\?H\*\.695:charBottomY\(H,\.695,oy,h\)\)/);
});
