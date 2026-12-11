import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const cmp = fs.readFileSync(new URL('../src/wolf-compare.js', import.meta.url), 'utf8');

function grab(src, name) {
  const i = src.indexOf('function ' + name + '(');
  assert.ok(i > -1, 'missing function ' + name);
  let d = 0;
  const j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}

const scrubLogText = new Function('return ' + grab(html, 'scrubLogText'))();
const logHostOf = new Function('return ' + grab(cmp, 'logHostOf'))();

test('3: أي جزء من أي مفتاح اتشال من الرسائل — keyTag مش موجود خالص', () => {
  assert.equal(html.includes('keyTag'), false);
  assert.match(html, /مفتاح '\+\(i\+1\)\+': مرفوض'/);
  assert.match(html, /مفتاح '\+\(i\+1\)\+': تهدئة '/);
});

test('3: الروابط الكاملة وأشكال المفاتيح بتتشال قبل الإرسال', () => {
  assert.equal(scrubLogText('compare-read 403 https://www.amazon.eg/dp/B0C?tag=aff-21'), 'compare-read 403 [رابط]');
  assert.equal(scrubLogText('مفتاح مرفوض sk_live_ABC123456789xyz'), 'مفتاح مرفوض [مفتاح]');
  assert.equal(scrubLogText('AIzaSyD-1234567890abcdef'), '[مفتاح]');
  assert.equal(scrubLogText('Authorization: Bearer abc.def-123'), 'Authorization: Bearer [محجوب]');
  assert.equal(scrubLogText('token a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6'), 'token [محجوب]');
});

test('3: نوع الخطأ وكود الحالة بيفضلوا بعد التنضيف', () => {
  assert.equal(scrubLogText('فشل الطلب: HTTP 429 من https://image.pollinations.ai/prompt/x'), 'فشل الطلب: HTTP 429 من [رابط]');
  assert.equal(scrubLogText('advisor 500 بعد 12000 مللي ثانية'), 'advisor 500 بعد 12000 مللي ثانية');
  assert.equal(scrubLogText('اسم الدومين amazon.eg في السجل'), 'اسم الدومين amazon.eg في السجل');
});

test('3: السجل اللي بيتبعت للمستشار بيعدي على التنضيف في ctx وmsg', () => {
  assert.match(html, /ctx:scrubLogText\(x\.ctx\),msg:scrubLogText\(x\.msg\)/);
});

test('3: سجل فشل قراءة صفحة المنتج بيسجّل الدومين بس مش الرابط', () => {
  assert.equal(cmp.includes('.slice(0, 160)'), false);
  assert.match(cmp, /'compare-read ' \+ \(status \|\| 0\) \+ ' ' \+ logHostOf\(url\)/);
  assert.equal(logHostOf('https://www.amazon.eg/dp/B0C?tag=aff-21'), 'amazon.eg');
  assert.equal(logHostOf('https://www.jumia.com.eg/p/1'), 'jumia.com.eg');
  assert.equal(logHostOf('no-url'), '');
});

test('3: سطر الواجهة بيوصف اللي بيحصل فعلاً', () => {
  assert.match(html, /قبل الإرسال بيتشال أي رابط كامل وأي نص يشبه مفتاح/);
  assert.equal(html.includes('(بدون مفتاحك أو روابطك)'), false);
});
