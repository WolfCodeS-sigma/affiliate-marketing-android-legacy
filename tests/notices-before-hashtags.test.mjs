import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const src = /function noticeSuffix\(lines\)[\s\S]*?\nfunction addAppNotices\(caps,lines\)\{[\s\S]*?\n\}/.exec(html)[0];
const api = new Function(src + '\nreturn {addAppNotices:addAppNotices,split:splitTrailingTags,noticeSuffix:noticeSuffix};')();
const NOTICES = ['⚠️ السعر النهارده على أمازون، شوفه من الرابط.', '📌 التوصيل حسب المتجر.'];

test('سطور التنبيه بتتحط قبل الهاشتاجات والهاشتاجات تفضل آخر سطر', () => {
  const out = api.addAppNotices(['كابشن نصي.\n\n#a #b #c #d #e'], NOTICES)[0];
  const lines = out.split('\n').filter(Boolean);
  assert.equal(lines[lines.length - 1], '#a #b #c #d #e');
  assert.ok(out.indexOf('⚠️') < out.indexOf('#a #b #c #d #e'));
  assert.ok(out.indexOf('كابشن نصي.') < out.indexOf('⚠️'));
});

test('كابشن من غير هاشتاجات: التنبيه بيتضاف في الآخر زي الأول', () => {
  const out = api.addAppNotices(['كابشن من غير هاشتاجات.'], ['⚠️ تنبيه'])[0];
  assert.equal(out, 'كابشن من غير هاشتاجات.\n\n⚠️ تنبيه');
});

test('هاشتاجات على أكتر من سطر وفي آخر النص بتتحفظ كلها بعده', () => {
  const out = api.addAppNotices(['كلام\n#a #b\n#c #d #e\n'], ['⚠️ تنبيه'])[0];
  const lines = out.split('\n').filter(Boolean);
  assert.equal(lines.slice(-2).join('|'), '#a #b|#c #d #e');
});

test('من غير تنبيهات الكابشن ما بيتغيّرش', () => {
  assert.deepEqual(api.addAppNotices(['كابشن\n#a'], []), ['كابشن\n#a']);
});

test('كل كابشن في الدفعة بيتعامل بنفس الطريقة', () => {
  const out = api.addAppNotices(['ك1\n#a', 'ك2\n#b', 'ك3'], ['⚠️']);
  assert.match(out[0], /ك1\n\n⚠️\n\n#a/);
  assert.match(out[1], /ك2\n\n⚠️\n\n#b/);
  assert.match(out[2], /ك3\n\n⚠️$/);
});

test('السطر اللي فيه هاشتاج وكلام عادي مش هاشتاجات، فالتنبيه بيتضاف بعده', () => {
  const out = api.addAppNotices(['كلام\n#a #b تفاصيل زيادة'], ['⚠️'])[0];
  assert.equal(out, 'كلام\n#a #b تفاصيل زيادة\n\n⚠️');
});
