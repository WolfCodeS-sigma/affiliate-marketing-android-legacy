import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPromptFor, html } from './prompt-harness.mjs';

const PLATS = { auto: 'تلقائي/عام', fb: 'فيسبوك ريلز', tt: 'تيك توك', ig: 'إنستغرام ريلز', yt: 'يوتيوب شورتس' };

test('خانة المنصة المستهدفة موجودة بالخيارات الخمسة قبل توليد الفيديو', () => {
  assert.match(html, /<div class="seg" id="tplat"[^>]*>/);
  for (const v of Object.keys(PLATS)) assert.match(html, new RegExp(`data-tplat="${v}"`), v);
  assert.match(html, /<button type="button" data-tplat="auto" aria-pressed="true">تلقائي \/ عام<\/button>/);
});

test('البرومبت بياخد قواعد المنصة المختارة', () => {
  assert.match(buildPromptFor('affiliate', { platform: 'fb' }), /المنصة المستهدفة: فيسبوك ريلز\. تفاصيل عملية واضحة/);
  assert.match(buildPromptFor('affiliate', { platform: 'tt' }), /المنصة المستهدفة: تيك توك\. إيقاع أسرع/);
  assert.match(buildPromptFor('affiliate', { platform: 'ig' }), /المنصة المستهدفة: إنستغرام ريلز\. تركيز بصري جمالي/);
  assert.match(buildPromptFor('affiliate', { platform: 'yt' }), /المنصة المستهدفة: يوتيوب شورتس\. إبراز القيمة السريعة/);
  assert.match(buildPromptFor('affiliate', { platform: 'auto' }), /المنصة المستهدفة: تلقائي\/عام/);
});

test('منصة غير معروفة بترجع لقواعد تلقائي/عام', () => {
  assert.match(buildPromptFor('general', { platform: 'myspace' }), /المنصة المستهدفة: تلقائي\/عام/);
});

function grabVar(name) {
  const head = 'var ' + name + '=';
  const i = html.indexOf(head);
  assert.ok(i > -1, 'missing var ' + name);
  let j = i + head.length;
  while (j < html.length && html[j] !== '[' && html[j] !== '{') j++;
  const open = html[j], close = open === '[' ? ']' : '}';
  let d = 0;
  for (let k = j; k < html.length; k++) {
    if (html[k] === open) d++;
    else if (html[k] === close) { d--; if (!d) return html.slice(i, html.indexOf(';', k) + 1); }
  }
  throw new Error('unbalanced var ' + name);
}

test('إيقاع الستيكرز لكل منصة مسجّل في PLAT_PACE', () => {
  const pace = JSON.parse(new Function(grabVar('PLAT_PACE') + '\nreturn JSON.stringify(PLAT_PACE);')());
  assert.deepEqual(pace.tt.sticker, [1.5, 3]);
  assert.deepEqual(pace.fb.sticker, [4, 5]);
  assert.deepEqual(pace.auto.sticker, [3, 5]);
  assert.ok(pace.tt.gap < pace.fb.gap);
});

test('الاختيار بيتحفظ وبيوصل لموديل الرسم', () => {
  assert.match(html, /store\.set\('aff_tplat',tplat\)/);
  assert.match(html, /function platformSel\(\)\{return PLAT_LABEL\[tplat\]\?tplat:'auto'\}/);
  assert.match(html, /platform:platformSel\(\),platPace:PLAT_PACE\[platformSel\(\)\]\|\|PLAT_PACE\.auto,/);
  assert.match(html, /buildPrompt\(product,offers,s,aff,buyer,mode,effPtype\(mode\),voiceSpeed\(\),videoTargetSecs\(\),pickedOffer,padW,platformSel\(\),prof,condInfo\)/);
});

test('الخانة ظاهرة في وضعي المقارنة والفردي (مش متخفية مع نوع المنتج)', () => {
  const line = html.split('\n').find((l) => l.includes("$('#ptype').hidden=!single"));
  assert.ok(line, 'سطر إخفاء خانات النوع موجود');
  assert.equal(line.includes('tplat'), false, 'المنصة المستهدفة مش بتتخفي');
});
