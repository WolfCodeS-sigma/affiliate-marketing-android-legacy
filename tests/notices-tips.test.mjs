import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../src/wolf-compare-core.js';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const notices = JSON.parse(fs.readFileSync(new URL('../assets/compare/notices.json', import.meta.url), 'utf8'));
const tips = notices.groups.tips;

/* ---------- البنك ---------- */

test('مجموعة النصائح موجودة في notices.json: سطر واحد قصير لكل منشور', () => {
  assert.ok(tips && Array.isArray(tips.lines), 'مجموعة tips');
  assert.ok(tips.lines.length >= 20, 'بنك كافي للتنويع: ' + tips.lines.length);
  for (const line of tips.lines) {
    assert.ok(String(line).trim(), 'سطر فاضي');
    assert.ok(String(line).length <= 110, 'السطر طويل: ' + line);
    assert.match(String(line), /\p{Extended_Pictographic}/u, 'كل سطر فيه إيموجي: ' + line);
    assert.equal(/[0-9٠-٩]/.test(String(line)), false, 'مفيش أرقام (سعر/عدد): ' + line);
    assert.equal(/البائع/.test(String(line)), false, 'مفيش نسبة مسؤولية للبائع: ' + line);
  }
  /* الأسطر الخمسة اللي المستخدم كتبها بنفسه لازم تكون موجودة بالحرف */
  const asked = [
    'قارن بين السعر والمواصفات قبل الشراء، الأرخص مش دايماً الأنسب لاستخدامك 💡',
    'استغل مواسم العروض الرسمية زي الجمعة البيضاء في أمازون مصر 🏷️',
    'المواصفة الصح بتبان في الاستخدام اليومي، ركّز على الخامة والضمان مش الشكل بس 🔍',
    'لو بتشتري أونلاين لأول مرة، ميزة الدفع عند الاستلام بتديك أمان كامل قبل الدفع 🚚',
  ];
  for (const line of asked) assert.ok(tips.lines.includes(line), line);
});

test('مفيش أي منصة غير أمازون مصر في بنك النصائح (قرار المستخدم ٢٠ ديسمبر ٢٠٢٦)', () => {
  const other = /نون|جوميا|jumia|noon|تيمو|شي إن|علي إكسبريس|aliexpress|shein|temu/i;
  for (const line of tips.lines) {
    assert.equal(other.test(String(line)), false, 'سطر فيه منصة غير أمازون مصر: ' + line);
  }
});

test('الاختيار بيدخل سطر واحد بس من البنك الكامل، ومش بيكرر آخر الجمل', () => {
  /* قرار المستخدم ٢٠ ديسمبر ٢٠٢٦: سطر واحد في كل بوست، عشوائي من البنك كله (نصايح + تحذيرات) */
  assert.deepEqual(C.NOTICE_GROUPS, ['unboxing', 'keepBox', 'defect', 'returns', 'tips']);
  assert.deepEqual(C.NOTICE_GROUPS_WARNINGS, ['unboxing', 'keepBox', 'defect', 'returns']);
  const first = C.pickNotices(notices, {}, {});
  assert.equal(first.lines.length, 1, 'سطر واحد');
  assert.ok(C.NOTICE_GROUPS.includes(first.picked.group), 'المجموعة من البنك: ' + first.picked.group);
  assert.equal(first.lines[0], first.picked.line);
  const second = C.pickNotices(notices, first.state, {});
  assert.notEqual(second.lines[0], first.lines[0], 'ما بيتكررش في المنشور اللي بعده');
});

test('التنويع: ٣٠ بوست ورا بعض بيسحبوا من الخمس مجموعات (نصايح وتحذيرات)', () => {
  const seen = {};
  let state = {};
  for (let i = 0; i < 30; i++) {
    const p = C.pickNotices(notices, state, {});
    state = p.state;
    assert.equal(p.lines.length, 1);
    seen[p.picked.group] = (seen[p.picked.group] || 0) + 1;
  }
  for (const key of C.NOTICE_GROUPS) assert.ok(seen[key] > 0, 'المجموعة ' + key + ' ما اتسحبتش خالص');
  assert.ok(seen.tips >= 3, 'النصايح بتظهر كفاية: ' + seen.tips);
});

test('سطر واحد مضمون مهما كان العشوائي (حدود 0 و1)', () => {
  for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
    const p = C.pickNotices(notices, {}, { rng: () => r });
    assert.equal(p.lines.length, 1);
    assert.ok(p.lines[0].trim().length > 0);
  }
});

test('العرض غير القابل للاسترجاع: السطر من مجموعة noreturn (٢٥٦ جملة) وسطر واحد بس', () => {
  const p = C.pickNotices(notices, {}, { notReturnable: true });
  assert.equal(p.lines.length, 1);
  assert.equal(p.picked.group, 'noreturn');
  assert.ok(notices.groups.noreturn.lines.includes(p.lines[0]));
});

test('الكابشن بتاع المقارنة بياخد سطر النصيحة (مسار مقارنة العروض)', () => {
  const offer = { title: 'خلاط', price: 999, store: 'amazon', storeName: 'أمازون', url: 'https://www.amazon.eg/dp/B0TEST' };
  const cap = C.buildCaption({ offer: offer, notices: notices, previous: {}, link: 'https://www.amazon.eg/dp/B0TEST' });
  assert.equal(cap.noticeLines.length, 1, 'سطر واحد (مفيش noreturn)');
  assert.ok(cap.text.includes(cap.noticeLines[0]), 'السطر جوه نص الكابشن');
});

test('سطور النصيحة بتتضاف قبل الهاشتاجات زي باقي التنبيهات', () => {
  const src = /function noticeSuffix\(lines\)[\s\S]*?\nfunction addAppNotices\(caps,lines\)\{[\s\S]*?\n\}/.exec(html)[0];
  const api = new Function(src + '\nreturn {addAppNotices:addAppNotices};')();
  const out = api.addAppNotices(['كابشن\n\n#a #b #c #d #e'], [tips.lines[0]])[0];
  const lines = out.split('\n').filter(Boolean);
  assert.equal(lines[lines.length - 1], '#a #b #c #d #e');
  assert.ok(out.indexOf(tips.lines[0]) < out.indexOf('#a #b #c #d #e'));
});

/* ---------- المفروشات: ممنوعة تماماً ---------- */

test('المفروشات: البوابة الوحيدة لسطور التنبيه بترجع فاضي، فمفيش نصيحة ولا تحذير', async () => {
  const src = /function noticesForRun\(mode,noPrice,notReturnable\)\{[\s\S]*?\n\}/.exec(html)[0];
  let called = 0;
  const fn = new Function('effPtype', 'appNoticeLines', 'logEvent', src + '\nreturn noticesForRun;')(
    () => 'furniture',
    () => { called++; return Promise.resolve(tips.lines.slice(0, 1)); },
    () => {},
  );
  assert.deepEqual(await fn('single', true), []);
  assert.equal(called, 0, 'appNoticeLines ما اتناداتش خالص في المفروشات');
});

test('كل مسار إضافة التنبيه بيمر من noticesForRun (مفيش حقن نصايح من مكان تاني)', () => {
  assert.equal((html.match(/appNoticeLines\(/g) || []).length, 2, 'تعريف + نداء واحد جوه البوابة');
  assert.match(html, /var noticesP=noticesForRun\(mode,pcfg\.noPrice,cmpNotReturnable\(pickedOffer,condRun\)\);/);
  assert.match(html, /return addAppNotices\(caps,nlines\)/);
});

test('build-web بيتحقق من مجموعة النصائح قبل النسخ', () => {
  const bw = fs.readFileSync(new URL('../scripts/build-web.mjs', import.meta.url), 'utf8');
  assert.match(bw, /const noticeGroups=\['unboxing','keepBox','defect','returns','tips'\];/);
});
