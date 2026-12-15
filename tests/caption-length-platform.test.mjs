import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPromptFor, api as promptApi, html } from './prompt-harness.mjs';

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

const fixApi = new Function([
  html.match(/var CAP_MIN=[^\n]*\n/)[0],
  html.match(/var EMO_RE;[^\n]*\n/)[0],
  grab('countEmoji'), grab('capEmoji'), grab('stripEmoji'), grab('wordCount'),
  grab('fixCapLength'),
  'function polishText(t){return String(t||"")}',
].join('\n') + '\nreturn {fixCapLength:fixCapLength};')();

function words(n) { return Array.from({ length: n }, (_, i) => 'كلمة' + i).join(' '); }

test('نطاقات الطول لكل منصة', () => {
  assert.deepEqual(promptApi.CAP_LEN.fb, [120, 250]);
  assert.deepEqual(promptApi.CAP_LEN.tt, [30, 80]);
  assert.deepEqual(promptApi.CAP_LEN.ig, [30, 80]);
  assert.deepEqual(promptApi.CAP_LEN.yt, [30, 80]);
  assert.deepEqual(promptApi.capLenOf('nope'), [120, 250]);
});

test('البرومبت بيقول الطول حسب المنصة مش طول واحد لكل المنصات', () => {
  const p = buildPromptFor('affiliate', {});
  assert.match(p, /كابشن فيسبوك من 120 إلى 250 كلمة/);
  assert.match(p, /تيك توك وإنستغرام ووصف يوتيوب من 30 إلى 80 كلمة/);
  assert.doesNotMatch(p, /من 350 إلى 400 كلمة/);
  assert.match(p, /- fb_caption: كابشن فيسبوك من 120 إلى 250 كلمة/);
  assert.match(p, /- tt_caption: كابشن تيك توك \(من 30 إلى 80 كلمة/);
  assert.match(p, /- ig_caption: كابشن إنستغرام \(من 30 إلى 80 كلمة/);
  assert.match(p, /- yt_description: وصف يوتيوب شورتس قصير ومركّز \(من 30 إلى 80 كلمة\)/);
});

test('الهوك والكلمة المفتاحية في أول 100–125 حرف', () => {
  const p = buildPromptFor('general', {});
  assert.match(p, /الهوك والكلمة المفتاحية لازم يقعوا في أول 100 إلى 125 حرفاً من كل كابشن/);
});

test('قواعد صارمة: البند الأول بقى حسب المنصة', () => {
  assert.match(html, /'1\. طول كل كابشن حسب منصته: كابشن فيسبوك من 120 إلى 250 كلمة/);
});

test('سطور التنبيه بتتخصم من النطاق (الجسم أقل من النطاق النهائي)', () => {
  const p = buildPromptFor('affiliate', { noticeWords: 40 });
  assert.match(p, /كابشن فيسبوك من 80 إلى 210 كلمة/);
  assert.match(p, /تيك توك وإنستغرام ووصف يوتيوب من 15 إلى 40 كلمة/);
});

test('fixCapLength بياخد نطاق المنصة ويبلّغ بالرقم الصح', async () => {
  const notes = [];
  await fixApi.fixCapLength({}, words(200), '', notes, 'كابشن تيك توك', { pad: 0, min: 30, max: 80 });
  assert.equal(notes.length, 1);
  assert.match(notes[0], /المطلوب 30 إلى 80/);
});

test('جوه نطاق المنصة مفيش ملاحظة', async () => {
  const notes = [];
  const t = words(60);
  const out = await fixApi.fixCapLength({}, t, '', notes, 'كابشن إنستغرام', { pad: 0, min: 30, max: 80 });
  assert.equal(out, t);
  assert.deepEqual(notes, []);
});

test('من غير نطاق صريح بيرجع للثوابت العامة (توافق)', async () => {
  const notes = [];
  await fixApi.fixCapLength({}, words(100), '', notes, 'كابشن', { pad: 0 });
  assert.match(notes[0], /المطلوب 280 إلى 430/);
});
