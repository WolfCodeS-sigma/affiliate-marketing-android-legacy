import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../src/mouth-track.js', import.meta.url), 'utf8');
const window = {};
new Function('window', src)(window);
const MT = window.WolfMouthTrack;

const SHOTS = [{ start: 0, end: 2.4 }, { start: 2.4, end: 4.8 }, { start: 4.8, end: 7.2 }, { start: 7.2, end: 9.6 }, { start: 9.6, end: 12 }];
const SCENES = ['جملة المشهد الأول', 'جملة المشهد التاني', 'جملة المشهد التالت', 'جملة المشهد الرابع', 'جملة المشهد الخامس'];

test('مفيش هوك منفصل في أول ٣٫٢ ثانية في خط الفم', () => {
  const caps = MT.captions({ shots: SHOTS, scenes: SCENES, ov: ['ملخص'], hook: 'هوك منفصل' });
  assert.equal(caps.some((c) => c.text === 'هوك منفصل'), false);
  assert.equal(caps[0].a, 0, 'أول مقطع بيبدأ من صفر');
  assert.equal(caps[0].text, 'جملة المشهد الأول');
});

test('النص هو جملة المشهد الكاملة مش الملخص', () => {
  const caps = MT.captions({ shots: SHOTS, scenes: SCENES, ov: ['ملخص1', 'ملخص2', 'ملخص3', 'ملخص4', 'ملخص5'] });
  assert.deepEqual(caps.map((c) => c.text), SCENES);
});

test('الحملة القديمة اللي مالها scenes بترجع للملخص ov', () => {
  const caps = MT.captions({ shots: SHOTS, ov: ['ملخص1', 'ملخص2'] });
  assert.equal(caps[0].text, 'ملخص1');
});

test('بداية كل مقطع هي بداية لقطته بالظبط (مفيش إزاحة ٣٫٢)', () => {
  const caps = MT.captions({ shots: SHOTS, scenes: SCENES, hook: 'هوك' });
  assert.deepEqual(caps.map((c) => c.a), [0, 2.4, 4.8, 7.2, 9.6]);
  assert.deepEqual(caps.map((c) => c.b), [2.4, 4.8, 7.2, 9.6, 12]);
});

test('الفم بيتحرك من أول فريم على جملة المشهد الأول', () => {
  const mouth = MT.make({ shots: SHOTS, scenes: SCENES, hook: 'هوك منفصل' });
  assert.ok(mouth(0.3) > 0, 'الفم مفتوح على أول جملة من أول فريم');
});
