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
    'veida',
  ], 'الترتيب الفعلي: ' + ids.join(' → '));
});

test('Pixabay آخر مصدر حقيقي في القائمة', () => {
  const real = ids.filter(id => id !== 'veida');
  assert.equal(real[real.length - 1], 'pixabay');
});

test('صف Stable Diffusion الميت اتشال', () => {
  assert.ok(!ids.includes('sd'), 'sd still present');
  assert.ok(!/id:'sd'/.test(html), "id:'sd' still in the file");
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
  assert.match(row('veida'), /gap:15000,perDay:7,kind:'api',base:''/);
  assert.match(list, /timeoutMs:150000/);
  assert.match(list, /timeoutMs:180000/);
});

test('البرومبت وستايل الصور ما اتغيروش', () => {
  assert.match(html, /var IMG_STYLE='[^']*';/);
  const style = html.match(/var IMG_STYLE='([^']*)';/)[1];
  assert.match(style, /vertical product photo style/);
});

test('نص الإعدادات بقى بيقول إن Pixabay آخر احتياطي مش الأول', () => {
  assert.match(html, /Pixabay آخر مصدر احتياطي في ترتيب توليد الصور/);
  assert.ok(!/صور المخزون بقت من Pixabay الأول/.test(html));
});
