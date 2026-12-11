import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

function grab(name) {
  const asyncAt = html.indexOf('async function ' + name + '(');
  const i = asyncAt > -1 ? asyncAt : html.indexOf('function ' + name + '(');
  assert.ok(i > -1, 'missing function ' + name);
  let d = 0;
  const j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}

const migrateImgKey = new Function('return ' + grab('migrateImgKey'))();

function fakeStore(opts) {
  const map = new Map(Object.entries((opts && opts.initial) || {}));
  const calls = [];
  return {
    calls,
    map,
    async get({ key }) { calls.push(['get', key]); return { value: map.get(key) || '' }; },
    async set({ key, value }) {
      calls.push(['set', key, value]);
      if (opts && opts.failSet) throw new Error('keystore locked');
      map.set(key, value);
      if (opts && opts.corruptSet) map.set(key, value.slice(0, 3));
    },
    async remove({ key }) { calls.push(['remove', key]); map.delete(key); }
  };
}

const KEY = 'pk_test_ABCDEF1234567890';

test('1: مفتاح قديم في aff_settings بيتنقل مشفر وبيتمسح من النص المكشوف', async () => {
  const settings = { model: 'm', imgBase: 'b', imgKey: KEY };
  const secure = fakeStore({});
  const r = await migrateImgKey(settings, secure);
  assert.equal(r.moved, true);
  assert.equal(r.kept, false);
  assert.equal(r.value, KEY);
  assert.equal(secure.map.get('pollinations_api_key'), KEY);
  assert.equal('imgKey' in settings, false);
  assert.equal(JSON.stringify(settings).includes(KEY), false);
});

test('1: لو الكتابة فشلت المفتاح القديم بيفضل مكانه ومفيش مسح', async () => {
  const settings = { imgKey: KEY };
  const secure = fakeStore({ failSet: true });
  const r = await migrateImgKey(settings, secure);
  assert.equal(r.moved, false);
  assert.equal(r.kept, true);
  assert.match(r.error, /keystore locked/);
  assert.equal(settings.imgKey, KEY);
  assert.equal(secure.map.has('pollinations_api_key'), false);
});

test('1: لو القراءة بعد الكتابة مش مطابقة، المفتاح القديم بيفضل مكانه', async () => {
  const settings = { imgKey: KEY };
  const secure = fakeStore({ corruptSet: true });
  const r = await migrateImgKey(settings, secure);
  assert.equal(r.moved, false);
  assert.equal(r.kept, true);
  assert.equal(settings.imgKey, KEY);
});

test('1: من غير مفتاح قديم مفيش أي حركة ولا كتابة', async () => {
  const settings = { model: 'm' };
  const secure = fakeStore({});
  const r = await migrateImgKey(settings, secure);
  assert.deepEqual(r, { moved: false, kept: false, value: '', error: '' });
  assert.equal(secure.calls.length, 0);
});

test('1: لو المفتاح متخزن مشفر أصلاً والنص المكشوف لسه موجود، المكشوف بيتشال', async () => {
  const settings = { imgKey: KEY };
  const secure = fakeStore({ initial: { pollinations_api_key: KEY } });
  const r = await migrateImgKey(settings, secure);
  assert.equal(r.moved, true);
  assert.equal(r.value, KEY);
  assert.equal('imgKey' in settings, false);
});

test('1: من غير جسر تخزين آمن مفيش مسح ومفيش ضياع للمفتاح', async () => {
  const settings = { imgKey: KEY };
  const r = await migrateImgKey(settings, null);
  assert.equal(r.moved, false);
  assert.equal(r.kept, true);
  assert.equal(settings.imgKey, KEY);
});

test('1: الحفظ بيروح للتخزين المشفر وaff_settings مش بيشيل المفتاح', () => {
  assert.match(html, /if\(ik\)await window\.WolfSecureStore\.set\(\{key:'pollinations_api_key',value:ik\}\);/);
  assert.match(html, /else await window\.WolfSecureStore\.remove\(\{key:'pollinations_api_key'\}\);/);
  assert.equal(/imgBase:imgBase,imgKey:/.test(html), false);
  assert.match(html, /settings\.imgKey=\$\('#s-imgkey'\)\.value\.trim\(\);/);
});

test('1: الترحيل بيتنادى أول ما التطبيق يفتح وبيحفظ النتيجة', () => {
  assert.match(html, /var mig=await migrateImgKey\(saved,window\.WolfSecureStore\);/);
  assert.match(html, /if\(mig\.moved\)store\.set\('aff_settings',saved\);/);
  assert.match(html, /else if\(mig\.kept\)logEvent\('error'/);
});

test('1: رسالة الحفظ بقت صادقة في الأربع حالات', () => {
  assert.match(html, /مفتاح Gemini ومفتاح Pollinations محفوظين مشفرين/);
  assert.match(html, /مفتاح Pollinations محفوظ مشفراً بـAndroid Keystore، ومفتاح Gemini مش محفوظ/);
  assert.match(html, /لكن تعذر حفظ باقي الإعدادات محلياً/);
  assert.equal(html.includes("toast(ok?'تم حفظ المفتاح مشفراً باستخدام Android Keystore':'تعذر حفظ بقية الإعدادات محلياً','ok');"), false);
});
