import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const list = html.slice(html.indexOf('var IMG_SERVICES=['), html.indexOf('var PUTER_MODEL='));
const ids = [...list.matchAll(/\{id:'([^']+)'/g)].map(m => m[1]);

test('ترتيب مصادر الصور بقرار المستخدم ٩ ديسمبر', () => {
  assert.deepEqual(ids, [
    'pollinations_key',
    'pollinations',
    'flux',
    'zimage',
    'ovh_sdxl',
    'horde',
    'puter',
    'pixabay',
  ], 'الترتيب الفعلي: ' + ids.join(' → '));
});

test('Pixabay آخر مصدر في القائمة', () => {
  assert.equal(ids[ids.length - 1], 'pixabay');
});

test('صفوف ميتة اتشالت: Stable Diffusion وVeida', () => {
  assert.ok(!ids.includes('sd'), 'sd still present');
  assert.ok(!ids.includes('veida'), 'veida still present');
  assert.ok(!/id:'sd'/.test(html), "id:'sd' still in the file");
  assert.ok(!/id:'veida'/.test(html), "id:'veida' still in the file");
});

test('كل صف نوعه مسموح في imgReady — مفيش صف مش هيتنفّذ أبدًا', () => {
  const allowed = [...html.match(/if\(sv\.kind!=='url'([^\n]*)\)return false;/)[1].matchAll(/sv\.kind!=='([a-z]+)'/g)].map(m => m[1]);
  allowed.unshift('url');
  assert.deepEqual(allowed.sort(), ['hf', 'horde', 'post', 'puter', 'stock', 'url']);
  const kinds = [...list.matchAll(/kind:'([a-z]+)'/g)].map(m => m[1]);
  for (const k of kinds) assert.ok(allowed.includes(k), 'نوع مش مسموح: ' + k);
});

test('Pollinations بمفتاحه أول واحد، والمجانية بعده', () => {
  assert.equal(ids[0], 'pollinations_key');
  assert.equal(ids[1], 'pollinations');
});

test('مفيش تغيير في الفواصل ولا الحدود اليومية ولا المهلة', () => {
  const row = (id) => list.slice(list.indexOf("{id:'" + id + "'")).split('\n')[0];
  assert.match(row('pollinations_key'), /gap:6000,perDay:0,kind:'url',base:'https:\/\/gen\.pollinations\.ai\/image\/',keyed:true/);
  assert.match(row('pollinations'), /gap:45000,perDay:0,kind:'url',base:''/);
  assert.match(row('ovh_sdxl'), /gap:30000,perDay:0,kind:'post'/);
  assert.match(row('horde'), /gap:10000,perDay:0,kind:'horde'/);
  assert.match(row('puter'), /gap:2000,perDay:0,kind:'puter'/);
  assert.match(row('pixabay'), /gap:1200,perDay:0,kind:'stock'/);
  assert.match(list, /timeoutMs:150000/);
  assert.match(list, /timeoutMs:180000/);
});

test('البرومبت وستايل الصور ما اتغيروش', () => {
  const style = html.match(/var IMG_STYLE='([^']*)';/)[1];
  assert.match(style, /vertical product photo style/);
});

test('نص الإعدادات بقى بيقول إن Pixabay آخر احتياطي مش الأول', () => {
  assert.match(html, /Pixabay آخر مصدر احتياطي في ترتيب توليد الصور/);
  assert.ok(!/صور المخزون بقت من Pixabay الأول/.test(html));
});
