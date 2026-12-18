import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const HARD = ['1. طول كل كابشن', '2. سبعة هاشتاجات بالظبط', '3. ممنوع ذكر أي سعر في منتجات المفروشات',
  '4. ممنوع اختراع ضمان', '5. الدعوة في كل كابشن بصيغة «التفاصيل في التعليقات»', '6. ممنوع «اكتب تم»',
  '7. خاطب الجمهور بصيغة الجمع', '8. سؤال النقاش بدل استجداء التفاعل'];
const rules = /var HARD_RULES=\[[\s\S]*?\]\.join\('\\n'\);/.exec(html)[0];

test('كل البنود القديمة لسه موجودة وبالترتيب، والبند ٨ الجديد اتضاف بعده', () => {
  let last = -1;
  for (const r of HARD) {
    const i = rules.indexOf(r);
    assert.ok(i > last, r);
    last = i;
  }
});

test('البنود القديمة ما اتغيّرتش في معناها', () => {
  assert.match(rules, /3\. ممنوع ذكر أي سعر في منتجات المفروشات\./);
  assert.match(rules, /5\. الدعوة في كل كابشن بصيغة «التفاصيل في التعليقات»\./);
  assert.match(rules, /4\. ممنوع اختراع ضمان أو دفع عند الاستلام أو خصم أو نتيجة صحية أو نفاد مخزون/);
});

test('بند ٦ بيمنع المنشن والتاج كمان، مش اللايك والشير بس', () => {
  const six = /'6\.[^']*'/.exec(rules)[0];
  for (const w of ['«اكتب تم»', '«اعمل شير»', '«اعمل لايك»', '«منشن 3 أصحابك»', '«علق بكلمة كذا»', 'منشن أو تاج']) {
    assert.ok(six.includes(w), w);
  }
});

test('hardRules(3) بيبدّل بند الهاشتاجات بس ويسيب بند سؤال النقاش زي ما هو', () => {
  const src = rules + '\n' + html.match(/var HASH_TAGS_AFF=[^\n]*\n/)[0] + html.match(/var HASH_RULE_TEXT=\{[\s\S]*?\n\};/)[0] + '\n' + /function hardRules\(tagN\)\{[\s\S]*?\n\}/.exec(html)[0];
  const api = new Function(src + '\nreturn {hardRules:hardRules,HARD_RULES:HARD_RULES};')();
  assert.equal(api.hardRules(7), api.HARD_RULES);
  const three = api.hardRules(3);
  assert.match(three, /2\. ثلاثة هاشتاجات بالظبط في كابشن المفروشات/);
  assert.match(three, /8\. سؤال النقاش بدل استجداء التفاعل/);
  assert.equal(three.includes('«منشن 3 أصحابك»'), true, 'منع المنشن بيفضل في المفروشات');
});
