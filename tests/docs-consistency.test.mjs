import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* بند ٢٦٥ (١٨ ديسمبر ٢٠٢٦): التوثيق لازم يطابق الكود، مش يوصف حاجة مش موجودة.
   أي رقم أو قاعدة في ARCHITECTURE/INSTRUCTIONS بتتقارن بالمصدر الحقيقي. */

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const arch = fs.readFileSync(new URL('../docs/ARCHITECTURE.md', import.meta.url), 'utf8');
const instr = fs.readFileSync(new URL('../docs/INSTRUCTIONS.md', import.meta.url), 'utf8');
const roadmap = fs.readFileSync(new URL('../docs/ROADMAP.md', import.meta.url), 'utf8');

const num = (name) => Number(html.match(new RegExp('var ' + name + '=(\\d+)'))[1]);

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

test('ARCHITECTURE بيذكر مهل Gemini بنفس أرقام الكود', () => {
  for (const name of ['GEM_PRIMARY_TIMEOUT_MS', 'GEM_REQUEST_TIMEOUT_MS', 'GEM_FAST_RETRY_MS', 'GEM_CALL_BUDGET_MS', 'GEM_OP_BUDGET_MS', 'GEM_FAST_ATTEMPTS']) {
    const value = num(name);
    assert.match(arch, new RegExp(name + '=' + value), 'ARCHITECTURE must carry the real value of ' + name);
    assert.ok(html.includes('var ' + name + '=' + value), 'the code must carry ' + name);
  }
});

test('ARCHITECTURE بيوصف تصنيف warn للتحويل وطريقة التمرير للمهلة', () => {
  assert.match(arch, /gemini-fallback/);
  assert.match(arch, /warn/);
  assert.match(arch, /gemOnce\(\.\.\.,timeoutMs\)/);
  assert.match(grab('gemOnce'), /function gemOnce\(s,prompt,schema,model,budget,imgPart,timeoutMs\)/);
});

test('ARCHITECTURE بيوصف تقسيم الواجهة زي ما هو في الكود', () => {
  assert.match(arch, /yieldToUi/);
  assert.match(arch, /imgsRenderGen/);
  assert.match(arch, /thumbHTML/);
  assert.ok((grab('addFiles').match(/await yieldToUi\(\)/g) || []).length >= 3);
  assert.match(arch, /prepareImageFile/);
  assert.match(arch, /IMG_MAX_SIDE=1280/);
  assert.match(grab('renderImgs'), /imgsRenderGen/);
});

test('ARCHITECTURE بيوصف مشاركة أندرويد زي ما هي في البلجن', () => {
  const plugin = fs.readFileSync(new URL('../native/android/src/main/java/com/wolfcodes/affiliatemarketing/WolfMediaSaverPlugin.java', import.meta.url), 'utf8');
  assert.match(arch, /WolfMediaSaver/);
  assert.match(arch, /ACTION_SEND/);
  assert.match(plugin, /new Intent\(Intent\.ACTION_SEND\)/);
  assert.match(arch, /window\.shareFile/);
});

test('INSTRUCTIONS فيه قاعدة منع اختلاق البراندات بنصها اللي في الكود', () => {
  const rule = 'ممنوع نهائياً ذكر أو اختلاق اسم أي مصنع أو براند (مثل شما تكس أو غيره) ما لم يُذكر صراحةً في نص إدخال المنتج';
  assert.ok(html.includes(rule), 'the rule must live in INS_FURNITURE');
  assert.ok(instr.includes(rule), 'INSTRUCTIONS must quote the same rule');
});

test('شرائح فقرة الجملة في INSTRUCTIONS بتطابق جدول الكود', () => {
  const segs = JSON.parse(html.match(/var FURN_WHOLESALE_SEGMENTS=(\{[^}]*\});/)[1].replace(/(\w+):/g, '"$1":'));
  const allowed = Object.keys(segs).filter((k) => segs[k]);
  const banned = Object.keys(segs).filter((k) => !segs[k]);
  assert.deepEqual(allowed.sort(), ['furn_balanced', 'furn_wholesale']);
  for (const key of [...allowed, ...banned]) assert.ok(instr.includes(key), 'INSTRUCTIONS must mention ' + key);
  assert.match(instr, /مسموحة في `furn_balanced` و`furn_wholesale` بس/);
  assert.match(instr, /ممنوعة في `furn_brides` و`furn_mothers` و`furn_clearance`/);
});

test('الخريطة فيها بنود دفعة ١٨ ديسمبر ٢٦١–٢٦٥', () => {
  for (const n of [261, 262, 263, 264, 265]) {
    assert.ok(new RegExp('\\n' + n + '\\. \\*\\*').test(roadmap), 'roadmap item ' + n + ' is missing');
  }
  assert.match(arch, /١٨ ديسمبر ٢٠٢٦/);
});

test('الخريطة فيها بنود دفعة ١٨ ديسمبر ٢٦٦–٢٧٠', () => {
  for (const n of [266, 267, 268, 269, 270]) {
    assert.ok(new RegExp('\\n' + n + '\\. \\*\\*').test(roadmap), 'roadmap item ' + n + ' is missing');
  }
});

test('INSTRUCTIONS بتحمل الهاشتاجات الخمسة الأساسية ورقم 7 بنفس الكود', () => {
  const tags = JSON.parse(html.match(/var AFF_BASE_TAGS=(\[[^\]]*\]);/)[1].replace(/'/g, '"'));
  assert.deepEqual(tags, ['#حلول_ذكية', '#تنظيم_البيت', '#أدوات_عملية', '#تنظيم_المطبخ', '#أدوات_المطبخ']);
  for (const t of tags) assert.ok(instr.includes(t), 'INSTRUCTIONS must carry ' + t);
  const aff = Number(html.match(/var HASH_TAGS_AFF=(\d+)/)[1]);
  assert.equal(aff, 7);
  assert.ok(instr.includes('`HASH_TAGS_AFF=7`'), 'INSTRUCTIONS must carry HASH_TAGS_AFF=7');
  assert.ok(arch.includes('`HASH_TAGS_AFF=7`'), 'ARCHITECTURE must carry HASH_TAGS_AFF=7');
});

test('ARCHITECTURE بيوصف مسار التوليد بالدوال اللي في الكود فعلاً', () => {
  assert.match(arch, /condInfo/);
  assert.match(arch, /cmpCondInfo\(\)/);
  assert.match(arch, /CMP_COND_MAX=4/);
  assert.match(arch, /appNoticeLines\(noPrice,notReturnable\)/);
  assert.match(arch, /ensureAffBaseTags\(text, max, seeds\)/);
  assert.match(arch, /splitReason\(text, options\)/);
  assert.match(arch, /TPL_PLAT_PRICE/);
  /* الأسماء دي لازم تكون موجودة في المصدر */
  for (const name of ['cmpCondInfo', 'cmpCondOffersText', 'cmpNotReturnable', 'ensureAffBaseTags', 'seoKeywordGroup']) {
    assert.ok(html.includes('function ' + name + '('), 'missing ' + name);
  }
  assert.ok(html.includes('var CMP_COND_MAX=4;'));
  assert.ok(html.includes('var TPL_PLAT_PRICE='));
});

test('جملة الطول القديمة اتشالت من الكود والوثيقة بتقول إنها اتشالت', () => {
  assert.equal(html.includes('ويلتزم بنطاق 350 إلى 400 كلمة'), false);
  assert.match(instr, /جملة «ويلتزم بنطاق 350 إلى 400 كلمة» اتشالت من `INS_GENERAL`/);
});
