import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (دفعة 22a، المهمة ١-٢): بند ١٢ كان مكتوب قبل بند ١١ في INS_FURNITURE،
   وresBaseItems بيرجّع البنود بالترتيب الموضعي — فاقتراح «البند ١١» كان بيعدّل نص البند ١٢. */

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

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

const block = html.match(/var INS_FURNITURE=\[[\s\S]*?\n\]\.join\('\\n'\);/)[0];

const api = new Function([
  block,
  'var INS_GENERAL=["h","1. g"].join("\\n"),INS_AFFILIATE=["h","1. a"].join("\\n");',
  grab('resBaseItems'),
].join('\n') + '\nreturn {INS_FURNITURE,resBaseItems};')();

const items = api.INS_FURNITURE.split('\n');

test('ترتيب بنود المفروشات ١..١٢ بالترتيب من غير قفزات', () => {
  const nums = items.slice(1).map((x) => Number(x.match(/^(\d+)\./)[1]));
  assert.deepEqual(nums, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('البند ١١ هو النبرة الاستشارية والبند ١٢ هو منع البراندات', () => {
  assert.match(items[11], /^11\. النبرة استشارية/);
  assert.match(items[12], /^12\. ممنوع نهائياً ذكر أو اختلاق اسم أي مصنع أو براند/);
});

test('resBaseItems بيعكس نفس الترتيب: index 10 = البند ١١، index 11 = البند ١٢', () => {
  const base = api.resBaseItems('furniture');
  assert.equal(base.length, 12);
  assert.match(base[10], /^11\. /);
  assert.match(base[11], /^12\. /);
  assert.match(base[2], /^3\. ممنوع كتابة أي سعر/, 'البند ٣ لسه هو قاعدة منع السعر (حماية الباحث)');
});

test('البند ٩ (كود الخصم) بيتشال من التعليمات العامة في المفروشات بس — زي ما هو', () => {
  assert.match(grab('insBlock'), /9\. كود الخصم/);
});
