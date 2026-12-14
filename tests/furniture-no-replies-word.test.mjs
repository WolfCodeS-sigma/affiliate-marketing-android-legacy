import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor } from './prompt-harness.mjs';

const FURN = buildPromptFor('furniture', { dp: 'own' });
const FURN_AMZ = buildPromptFor('furniture', { dp: 'amazon' });
const AFF = buildPromptFor('affiliate', { aff: 'https://www.amazon.eg/dp/B0TEST' });

test('كلمة «الردود» و«Replies» مش موجودة خالص في برومبت المفروشات', () => {
  for (const p of [FURN, FURN_AMZ]) {
    assert.equal((p.match(/الردود/g) || []).length, 0, 'الردود');
    /* «(Replies)» هي الصيغة اللي بتظهر في تعليمة الأفلييت؛ حقل المخرجات `replies` (أسئلة وأجوبة) مش جزء من المنع */
    assert.equal((p.match(/\(Replies\)/gi) || []).length, 0, 'Replies');
  }
});

test('قاعدة منع السعر في المفروشات بتذكر الأماكن الفعلية بس', () => {
  assert.match(FURN, /ممنوع كتابة أي سعر في الكابشن أو الفيديو أو التعليق المثبت نهائياً/);
  assert.match(FURN, /في الرسائل الخاصة أو الواتساب، والسعر بيتقال هناك بس/);
});

test('قاعدة صيغة الجمع ما بقتش تذكر الردود', () => {
  assert.match(FURN, /خاطب الجمهور بصيغة الجمع دائماً في كل المخرجات \(الكابشنات والمشاهد والتعليق المثبت\)/);
});

test('الأفلييت زي ما هو: الرد مخرج منفصل والتعليق المثبت بيوجه للردود', () => {
  assert.match(AFF, /fb_reply/);
  assert.match(AFF, /يفتح الردود \(Replies\)/);
});
