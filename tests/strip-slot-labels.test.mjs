import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const src = /var SLOT_LABELS=[\s\S]*?\nfunction stripSlotLabels\(t\)\{[\s\S]*?\n\}/.exec(html)[0];
const strip = new Function(src + '\nreturn stripSlotLabels;')();

test('عناوين الخانات وأرقام البنود بتتشال والمحتوى بيفضل', () => {
  const out = strip('1) الهوك: عمركم حسيتوا إيه؟\n\nالسعر: مش بنذكر أسعار.\nالمنتج: طقم بطانية قطن\n\n#بطانية #قطن #مفروشات');
  assert.equal(out, 'عمركم حسيتوا إيه؟\n\nمش بنذكر أسعار.\nطقم بطانية قطن\n\n#بطانية #قطن #مفروشات');
});

test('النص السليم ما بيتقطعش', () => {
  const text = 'السعر النهارده على أمازون، شوفه من الرابط.\n١٢٠ جنيه بس\n\n٢) \nنص سليم';
  const out = strip(text);
  assert.match(out, /السعر النهارده على أمازون/);
  assert.match(out, /١٢٠ جنيه بس/);
  assert.match(out, /نص سليم/);
});

test('كل أسماء الخانات اللي في القايمة بتتشال', () => {
  const labels = ['الهوك', 'هوك فيروسي', 'اسم المنتج', 'المنتج', 'الفايدة', 'المواصفات', 'السعر', 'الاعتراضات', 'الإفصاح', 'الأكشن', 'الهاشتاجات', 'الخاتمة', 'المشكلة', 'الحل', 'CTA'];
  for (const l of labels) {
    assert.equal(strip(l + ': كلام حقيقي'), 'كلام حقيقي', l);
    assert.equal(strip('3) ' + l + ': كلام حقيقي'), 'كلام حقيقي', 'مرقّم ' + l);
  }
});

test('الأرقام العربية الهندية والفارسية والشرطة والنقطة والنجمة كلها بتتشال', () => {
  assert.equal(strip('١) الهوك: نص'), 'نص');
  assert.equal(strip('۲- السعر: نص'), 'نص');
  assert.equal(strip('- الفايدة: نص'), 'نص');
  assert.equal(strip('* الخاتمة: نص'), 'نص');
});

test('سطر فيه رقم لوحده بيتشال، والفواصل الزيادة بتتلم', () => {
  assert.equal(strip('نص\n٢)\nنص تاني'), 'نص\nنص تاني');
  assert.equal(strip('نص\n\n\n\nنص'), 'نص\n\nنص');
});

test('هاشتاج في آخر سطر ما بيتلمسش', () => {
  const out = strip('كلام\n#بطانية #قطن #مفروشات');
  assert.match(out, /#بطانية #قطن #مفروشات$/);
});

test('الفلتر متطبق على الكابشنات الأربعة وعلى منشور فيسبوك', () => {
  assert.match(html, /var Pcap=function\(t\)\{return ensureCaptionQuestion\(PcapRaw\(stripSlotLabels\(stripBait\(stripDupClosing\(stripSysCounters\(t\)\)\)\),padE\)\)\};/);
  assert.match(html, /polishText\(stripSlotLabels\(String\(t\|\|''\)\)\.split\('\{\{LINK\}\}'\)\.join\(link\)/);
  for (const k of ['fb_caption', 'tt_caption', 'ig_caption']) assert.ok(html.includes(k), k);
  assert.match(html, /fixCapLength\(s,Pcap\(fill\(r\.fb_caption\)\)/);
});
