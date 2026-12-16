import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPromptFor, html } from './prompt-harness.mjs';

/* ١٧ ديسمبر ٢٠٢٦ (١): منع تسرب أي كلمة أجنبية في النص اللي بيظهر على الشاشة. */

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

const api = new Function([
  'var LATIN_OK_BASE=' + html.match(/var LATIN_OK_BASE=(\[[^\]]*\]);/)[1] + ';',
  grab('latinAllowSet'), grab('hasLatinLetters'), grab('stripForeignWords'), grab('stripForeignList'),
].join('\n') + '\nreturn {latinAllowSet,hasLatinLetters,stripForeignWords,stripForeignList};')();

test('١: الكلمة الألمانية اللي سربت بتتشال من النص', () => {
  const out = api.stripForeignWords('عمركم حسيتوا إن الفوطة بتنشف überraso وبعدين تتفاجئوا', api.latinAllowSet());
  assert.equal(out, 'عمركم حسيتوا إن الفوطة بتنشف وبعدين تتفاجئوا');
  assert.doesNotMatch(out, /[A-Za-z]/);
});

test('١: اسم البراند اللي المستخدم كتبه بيفضل، وأي كلمة لاتينية تانية بتتشال', () => {
  const allow = api.latinAllowSet(['فوط نص بشكير G TEX قطن']);
  const out = api.stripForeignWords('فوط G TEX بتعيش سنين wow كتير', allow);
  assert.equal(out, 'فوط G TEX بتعيش سنين كتير');
  /* من غير ما المستخدم يكتب البراند، الكلمة اللاتينية بتتشال */
  /* من غير ما المستخدم يكتب البراند: الكلمة اللاتينية الغريبة بتتشال */
  assert.equal(api.stripForeignWords('فوط ACME جديدة', api.latinAllowSet()), 'فوط جديدة');
});

test('١: الأرقام والرموز العربية ما بتتأثرش', () => {
  assert.equal(api.stripForeignWords('قطن 100% ومقاس 200×220', api.latinAllowSet()), 'قطن 100% ومقاس 200×220');
  assert.equal(api.stripForeignWords('', api.latinAllowSet()), '');
  assert.equal(api.stripForeignWords(null, api.latinAllowSet()), '');
  assert.deepEqual(api.stripForeignList(['سطر überraso', 'سطر تاني'], api.latinAllowSet()), ['سطر', 'سطر تاني']);
});

test('١: البرومبت بيمنع اللاتيني في حقول المشاهد (مش الصوت بس)', () => {
  const p = buildPromptFor('affiliate', {});
  assert.match(p, /ممنوع أي حروف لاتينية أو كلمة أجنبية داخل حقول المشاهد scene1 إلى scene5/);
  assert.match(p, /عربي فقط، إلا اسم براند كتبه المستخدم بنفسه/);
  assert.match(p, /ممنوع كتابة أي حروف إنجليزية داخل حقول tts1 إلى tts5/);
});

test('١: الفلتر بيتنادى على مسارات الموديل التلاتة (التحليل، الملخص، إعادة كتابة الخاتمة)', () => {
  assert.match(html, /var scenes=stripForeignList\(arrN\(\[r\.scene1,r\.scene2,r\.scene3,r\.scene4,r\.scene5\],5\),latinAllow\)/);
  assert.match(html, /var ovAll=stripForeignList\(arrN\(\[r\.ov1,r\.ov2,r\.ov3,r\.ov4,r\.ov5\],5\),latinAllow\)/);
  const fl = grab('fixLoopTail');
  assert.match(fl, /var sc5=stripForeignWords\(String\(\(res&&res\.scene5\)\|\|''\)\.trim\(\),allow5\)/);
  assert.match(fl, /w5=stripForeignWords\(String\(\(res&&res\.word5\)\|\|''\)\.trim\(\),allow5\)/);
  /* والحملات المحفوظة قبل الفلتر */
  assert.match(grab('prefillStudio'), /stripForeignWords\(\(r\.scenes&&r\.scenes\[i\]\)\|\|\(r\.ov&&r\.ov\[i\]\)\|\|''/);
});
