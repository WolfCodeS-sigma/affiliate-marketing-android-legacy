import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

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

const api = new Function([
  html.match(/var SHOT_WORD_BLOCK=[^\n]*\n/)[0],
  html.match(/function shotWordNorm\([^\n]*\n/)[0],
  html.match(/var SHOT_WORD_BLOCK_KEYS=[^\n]*\n/)[0],
  /function shotWordAllowed\(w\)\{[\s\S]*?\n\}/.exec(html)[0],
  html.match(/var ROLE_WORDS=\{[\s\S]*?\n\};\n/)[0],
  html.match(/var BIGWORD_MAX_REPEAT=[^\n]*\n/)[0],
  html.match(/var BIGWORD_WIN_SEC=[^\n]*\n/)[0],
  html.match(/var BIGWORD_LONG_SEC=[^\n]*\n/)[0],
  'function clampN(x,a,b){return x<a?a:(x>b?b:x)}',
  'function sceneRoleOf(text,i,total){return ["hook","problem","features","benefit","cta"][i]||"features"}',
  grab('bigWordList'), grab('bigWordTokens'), grab('bigWordPlan'), grab('bigWordAt'), grab('bigWordAlpha'),
].join('\n') + '\nreturn {bigWordList,bigWordTokens,bigWordPlan,bigWordAt,bigWordAlpha,BIGWORD_MAX_REPEAT};')();

const SCENES = ['إيه اللي بيتعبك في تنضيف البيت كل يوم؟', 'الوقت بيضيع والمجهود بيروح', 'المكنسة دي بتشيل كل حاجة في دقيقة', 'خامة قوية وبتعيش سنين', 'التفاصيل في التعليقات وابدأ من أول ثانية'];
const WORDS = ['تعب', 'وقت', 'سهولة', 'متانة', 'ابدأ'];
const ALTS = ['إرهاق', 'ضياع', 'دقيقة', 'جودة', 'دلوقتي', 'وجع', 'مجهود', 'فرق', 'أصلية', 'قرّب'];

test('الكلمة الكبيرة بتبدأ من أول الفريم في كل مشهد', () => {
  for (let sc = 0; sc < 5; sc++) {
    const plan = api.bigWordPlan(WORDS, ALTS, SCENES, sc, 6);
    assert.ok(plan.length > 0, 'خطة موجودة للمشهد ' + sc);
    assert.equal(plan[0].start, 0, 'أول نافذة بتبدأ عند صفر');
    assert.ok(api.bigWordAlpha(plan[0], 0.05) > 0, 'الكلمة ظاهرة في أول ٠٫٠٥ ثانية');
  }
});

test('الكلمة الأولى من أول فريم وآخر كلمة بتخلص عند نهاية المشهد', () => {
  [3, 6, 9, 14].forEach((dur) => {
    const plan = api.bigWordPlan(WORDS, ALTS, SCENES, 1, dur);
    assert.ok(Math.abs(plan[0].start) < 1e-9, 'أول نافذة بتبدأ عند صفر');
    assert.ok(Math.abs(plan[plan.length - 1].end - dur) < 1e-9, 'آخر نافذة بتخلص عند نهاية المشهد');
  });
});

test('مفيش كلمتين على الشاشة في نفس اللحظة، وبينهم فجوة بيختفوا فيها', () => {
  [6, 9, 14].forEach((dur) => {
    const plan = api.bigWordPlan(WORDS, ALTS, SCENES, 1, dur);
    assert.equal(plan.length, 2, 'مشهد طويل = كلمتين بس');
    for (let t = 0; t <= dur; t += 0.05) {
      const visible = plan.filter((w) => api.bigWordAlpha(w, t) > 0);
      assert.ok(visible.length <= 1, 'لحظة ' + t.toFixed(2) + ' فيها ' + visible.length + ' كلمة');
    }
    assert.ok(plan[1].start > plan[0].end, 'فجوة بين الكلمتين');
    /* الكلمة الأولى في النصف الأول والتانية في النصف التاني */
    assert.ok(plan[0].end <= dur / 2 + 1e-9, 'الأولى بتخلص عند نص المشهد');
    assert.ok(plan[1].start >= dur / 2, 'التانية بتبدأ بعد نص المشهد');
  });
});

test('الكلمة اللي من كلمتين بتتقسم لكلمتين مفردتين، مش بتتعرض مع بعض', () => {
  const twoWord = ['زحمة كابلات', '', '', '', ''];
  const plan = api.bigWordPlan(twoWord, ['', '', '', '', '', '', '', '', '', ''], SCENES, 0, 5);
  assert.deepEqual(plan.map((w) => w.w), ['زحمة', 'كابلات']);
  /* ومفيش نافذة فيها مسافة (كلمتين مع بعض) */
  plan.forEach((w) => assert.ok(!/\s/.test(w.w), 'كلمة مفردة: ' + w.w));
});

test('مشهد قصير بكلمة من كلمتين بيعرض الكلمة الأولى بس', () => {
  const twoWord = ['زحمة كابلات', '', '', '', ''];
  const plan = api.bigWordPlan(twoWord, [], SCENES, 0, 2.5);
  assert.deepEqual(plan.map((w) => w.w), ['زحمة']);
  assert.equal(plan[0].start, 0);
  assert.equal(plan[0].end, 2.5);
});

test('نفس الكلمة ما بتتكررش أكتر من مرتين في المشهد', () => {
  [2, 4, 8, 16, 30].forEach((dur) => {
    const plan = api.bigWordPlan(WORDS, ALTS, SCENES, 2, dur);
    const count = {};
    plan.forEach((w) => { count[w.w] = (count[w.w] || 0) + 1; });
    Object.keys(count).forEach((w) => assert.ok(count[w] <= api.BIGWORD_MAX_REPEAT, w + ' اتكررت ' + count[w]));
  });
});

test('مشهد طويل بيتغطى بأكتر من كلمة واحدة (مش كلمة واحدة لحد آخر ثانية)', () => {
  const alts = ['', '', '', '', '', '', 'متانة', 'أصلية', '', ''];
  const sceneWords = ['', '', '', 'جودة', ''];
  const plan = api.bigWordPlan(sceneWords, alts, SCENES, 3, 9);
  const picked = plan.map((w) => w.w);
  assert.ok(new Set(picked).size >= 2, 'أكتر من كلمة في المشهد الطويل');
  assert.equal(picked[0], 'جودة', 'الكلمة الأساسية بتبدأ الأول');
});

test('كل مشهد بياخد كلمته المختلفة', () => {
  const first = [0, 1, 2, 3, 4].map((sc) => api.bigWordPlan(WORDS, ALTS, SCENES, sc, 4)[0].w);
  assert.equal(new Set(first).size, 5, 'خمس كلمات مختلفة لخمس مشاهد');
});

test('bigWordAt بترجع النافذة الصح وبتقفل على الآخر', () => {
  const plan = api.bigWordPlan(WORDS, ALTS, SCENES, 0, 4);
  assert.equal(api.bigWordAt(plan, 0).start, 0);
  assert.equal(api.bigWordAt(plan, 3.99).end, 4);
  assert.equal(api.bigWordAt(plan, 99).end, 4);
  assert.equal(api.bigWordAt([], 1), null);
});

test('نهاية الفيديو: كاشف تكرار سؤال البداية', () => {
  const norm = (s) => String(s).replace(/[\u064B-\u0652\u0640]/g, '');
  const grabFns = [grab('loopNorm'), grab('loopTailOf'), grab('loopWords'), grab('loopDupRatio'), html.match(/var LOOP_TAIL_DUP=[^\n]*\n/)[0], html.match(/var LOOP_STOP=[^\n]*\n/)[0]].join('\n');
  const f = new Function(grabFns + '\nreturn {loopDupRatio,loopTailOf,loopNorm};')();
  const hook = 'إيه اللي بيتعبك في تنضيف البيت كل يوم؟';
  assert.ok(f.loopDupRatio(hook, 'إيه اللي بيتعبك في تنضيف البيت كل يوم؟') >= 0.9, 'التكرار الحرفي');
  assert.ok(f.loopDupRatio(hook, 'تنضيف البيت كل يوم بيتعبك ليه؟') >= 0.6, 'إعادة الصياغة بنفس الكلمات');
  assert.ok(f.loopDupRatio(hook, 'ابدأ من أول ثانية وهتحس بالفرق') < 0.3, 'جملة ربط جديدة');
  assert.equal(f.loopTailOf('جملة أولى. جملة تانية!'), 'جملة تانية');
  assert.equal(norm('x'), 'x');
});

test('برومبت الخاتمة بيمنع تكرار سؤال الهوك ويطلب جملة ربط جديدة', () => {
  assert.match(html, /ممنوع إعادة نطق سؤال الهوك أو نسخه أو إعادة صياغته بنفس كلماته/);
  assert.match(html, /جملة الربط تبقى آخر كلام في tts5 بالظبط/);
  assert.match(html, /جملة ربط جديدة من 4 إلى 8 كلمات تكمّل نحوياً على أول ثانية/);
});

test('إصلاح الخاتمة بيتشغّل بس لما التكرار يتعدى الحد', () => {
  assert.match(html, /if\(!loopTailBad\(tail\)&&loopDupRatio\(hook,tail\)<LOOP_TAIL_DUP\)return Promise\.resolve\(false\);/);
  assert.match(html, /scenes\[4\]=sc5;if\(tt5\)tts\[4\]=tt5;/);
});
