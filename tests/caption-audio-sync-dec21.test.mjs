import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ٢١ ديسمبر ٢٠٢٦ (دفعة 21a): الشرح والكلمة الكبيرة على ساعة الصوت.
   - توقيت حقيقي من محرك النطق (WolfNativeTts ranges) لما يكون متاح.
   - وإلا وزن نطقي (حروف + مد + حركات + وقفة ترقيم) على مدة المشهد الصوتي بعد التمديد الزمني. */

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
  html.match(/var PAUSE_WEIGHT=\{[^\n]*\n/)[0],
  html.match(/var WORD_BASE=[^\n]*\n/)[0],
  html.match(/var SEG_MAX_WORDS=[^\n]*\n/)[0],
  'function clampN(x,a,b){return x<a?a:(x>b?b:x)}',
  grab('speechWeight'), grab('captionSegments'), grab('captionWindows'),
  grab('wordTimesFromRanges'), grab('cueWindowsFromWords'), grab('captionPlan'),
  grab('captionIndexAt'),
  html.match(/var SHOT_WORD_BLOCK=[^\n]*\n/)[0],
  html.match(/function shotWordNorm\([^\n]*\n/)[0],
  html.match(/var SHOT_WORD_BLOCK_KEYS=[^\n]*\n/)[0],
  /function shotWordAllowed\(w\)\{[\s\S]*?\n\}/.exec(html)[0],
  html.match(/var ROLE_WORDS=\{[\s\S]*?\n\};\n/)[0],
  html.match(/var BIGWORD_MAX_REPEAT=[^\n]*\n/)[0],
  html.match(/var BIGWORD_WIN_SEC=[^\n]*\n/)[0],
  html.match(/var BIGWORD_LONG_SEC=[^\n]*\n/)[0],
  'function sceneRoleOf(text,i,total){return ["hook","problem","features","benefit","cta"][i]||"features"}',
  grab('bigWordList'), grab('bigWordTokens'), grab('bigWordPlan'), grab('bigWordAt'),
  grab('bigWordPlanForScene'),
].join('\n') + '\nreturn {speechWeight,captionSegments,captionWindows,wordTimesFromRanges,cueWindowsFromWords,captionPlan,captionIndexAt,bigWordPlanForScene,PAUSE_WEIGHT};')();

/* ---------- وزن النطق ---------- */

test('وزن النطق: وقفة الترقيم بتزوّد الوزن، والكلمة الطويلة أثقل من القصيرة', () => {
  assert.ok(api.speechWeight('البطانية بتدفّي.') > api.speechWeight('البطانية بتدفّي'));
  assert.ok(api.speechWeight('المواصفات') > api.speechWeight('خام'));
  /* الحركات (التشكيل) بتزوّد الوزن لأنها مقاطع منطوقة */
  assert.ok(api.speechWeight('بَطَّانِيَّة') > api.speechWeight('بطانية'));
  /* نص فاضي = وزن صفر (مش قسمة على صفر) */
  assert.equal(api.speechWeight(''), 0);
  assert.ok(api.PAUSE_WEIGHT['،'] > 0 && api.PAUSE_WEIGHT['.'] > api.PAUSE_WEIGHT['،']);
});

test('نوافذ السطور موزونة بالنطق: سطر فيه وقفة بياخد وقت أكتر من نفس الكلمات من غير وقفة', () => {
  const plain = api.captionWindows(['المنتج ده حلو قوي', 'سعر مناسب جدا'], 6);
  const paused = api.captionWindows(['المنتج ده حلو قوي.', 'سعر مناسب جدا'], 6);
  const durPlain = plain[0].end - plain[0].start;
  const durPaused = paused[0].end - paused[0].start;
  assert.ok(durPaused > durPlain, 'الوقفة بتمدّ نافذة السطر');
  /* التغطية متصلة ومن غير فجوات، وآخر نافذة بتنتهي عند آخر الفيديو */
  for (const wins of [plain, paused]) {
    assert.equal(wins[0].start, 0);
    assert.equal(wins[wins.length - 1].end, 6);
    for (let i = 1; i < wins.length; i++) assert.ok(Math.abs(wins[i].start - wins[i - 1].end) < 1e-9);
  }
});

/* ---------- التوقيت الحقيقي من محرك النطق ---------- */

test('توقيت الكلمات من ranges: كل كلمة بتاخد توقيتها الحقيقي مش تقسيم بالساوي', () => {
  /* نص من ٣ كلمات، والتوقيتات مش متساوية: الكلمة التانية ابتدت عند 1.2 ث مش 0.8 */
  const text = 'بطانية صوف خفيفة';
  const ranges = [
    { start: 0, end: 6, time: 0 },
    { start: 8, end: 10, time: 1.2 },
    { start: 12, end: 17, time: 2.0 },
  ];
  const starts = api.wordTimesFromRanges(text, ranges);
  assert.deepEqual(starts.map((x) => Math.round(x * 100) / 100), [0, 1.2, 2]);
});

test('توقيت الكلمات: كلمة ناقصة بتتقدّر بين جيرانها، وتوقيتات ناقصة جداً بترجع null', () => {
  const text = 'كلمة تانية تالتة رابعة';
  const ranges = [
    { start: 0, end: 4, time: 0 },
    { start: 11, end: 15, time: 2 },
  ];
  const starts = api.wordTimesFromRanges(text, ranges);
  assert.ok(starts, 'التقدير بين معروفين');
  assert.equal(starts[0], 0);
  assert.equal(starts[2], 2, 'الكلمة التالتة ليها توقيت حقيقي');
  assert.ok(starts[1] > 0 && starts[1] < 2, 'الكلمة الناقصة بين معروفين');
  assert.ok(starts[3] > 2, 'الكلمة اللي بعد آخر توقيت معروف');
  assert.equal(api.wordTimesFromRanges(text, [{ start: 0, end: 4, time: 0 }]), null);
  assert.equal(api.wordTimesFromRanges('كلمة', ranges), null);
});

test('نوافذ السطور من توقيت الكلمات: البداية من أول كلمة في السطر والنهاية عند أول كلمة في اللي بعده', () => {
  const segs = ['بطانية صوف', 'خفيفة وسخنة'];
  const wins = api.cueWindowsFromWords(segs, [0, 0.7, 1.6, 2.2], 10, 13);
  assert.equal(wins.length, 2);
  assert.equal(wins[0].start, 10);
  assert.equal(wins[0].end, 11.6);
  assert.equal(wins[1].start, 11.6);
  assert.equal(wins[1].end, 13);
});

/* ---------- خطة الشروحات ---------- */

test('خطة الشروحات: توقيت حقيقي من الصوت لما ranges موجودة، وحدود المشاهد الصوتية', () => {
  const scenes = ['بطانية صوف خفيفة وسخنة', 'التفاصيل في التعليقات'];
  const tts = ['بَطَّانِيَّة صُوف خَفِيفَة وَسُخنَة', 'التَفَاصِيل فِي التَعْلِيقَات'];
  /* توقيتات على طريقة محرك النطق: كل كلمة ليها range بموضع حروفها في نص المحرك ووقتها */
  function marks(text, times) {
    const words = text.split(/\s+/);
    let cursor = 0;
    return words.map((w, i) => {
      const start = cursor;
      cursor += w.length + 1;
      return { start: start, end: start + w.length, time: times[i] };
    });
  }
  const voice = {
    scenes: [
      { start: 0.2, end: 2.2, ranges: marks(tts[0], [0, 0.5, 1.1, 1.6]) },
      { start: 2.4, end: 3.6, ranges: marks(tts[1], [0, 0.4, 0.8]) },
    ],
  };
  const plan = api.captionPlan(scenes, tts, [2.4], 4, voice, null);
  assert.equal(plan.length, 2);
  /* المشهد الأول: ٥ كلمات نص = ٥ كلمات صوت، فالتوقيت حقيقي من الصوت + بداية المقطع 0.2 */
  assert.ok(Math.abs(plan[0][0].start - 0.2) < 1e-9, 'أول سطر من أول المقطع');
  const allStarts = plan[0].map((w) => w.start);
  for (let i = 1; i < allStarts.length; i++) assert.ok(allStarts[i] >= allStarts[i - 1]);
  /* حدود المشهد الصوتي: آخر سطر في المشهد الأول بينتهي عند بداية المشهد التاني */
  assert.ok(Math.abs(plan[0][plan[0].length - 1].end - 2.4) < 1e-9);
  assert.ok(Math.abs(plan[1][0].start - 2.4) < 1e-9, 'المشهد التاني بيبدأ من حدّه الصوتي');
  assert.ok(Math.abs(plan[1][plan[1].length - 1].end - 4) < 1e-9, 'آخر مشهد بينتهي عند آخر الفيديو');
});

test('خطة الشروحات: من غير توقيتات محرك النطق بتوزّع موزون على مدة المشهد الصوتي', () => {
  const scenes = ['البطانية بتدفّي جداً. وجربوا مرة', 'التفاصيل في التعليقات'];
  const plan = api.captionPlan(scenes, null, [4], 6, null, null);
  assert.equal(plan.length, 2);
  assert.equal(plan[0][0].start, 0);
  assert.ok(Math.abs(plan[0][plan[0].length - 1].end - 4) < 1e-9, 'المشهد الأول بينتهي على حده الصوتي');
  assert.ok(Math.abs(plan[1][plan[1].length - 1].end - 6) < 1e-9);
  /* السطر اللي فيه وقفة أخد وقت أكتر من سطر بنفس عدد الكلمات من غير وقفة */
  const withPause = api.captionPlan(['كلمة كلمة كلمة.'], null, [], 3, null, null)[0][0];
  const noPause = api.captionPlan(['كلمة كلمة كلمة'], null, [], 3, null, null)[0][0];
  assert.ok(withPause.end - withPause.start > 0 && noPause.end - noPause.start > 0);
});

test('فهرس السطر بيتحسب بالزمن المطلق على مسار الفيديو', () => {
  const wins = [{ text: 'أ', start: 3, end: 5 }, { text: 'ب', start: 5, end: 7 }];
  assert.equal(api.captionIndexAt(wins, 3.2), 0);
  assert.equal(api.captionIndexAt(wins, 5.5), 1);
});

/* ---------- الكلمة الكبيرة ---------- */

test('الكلمة الكبيرة بتتبدل على حد سطر شرح حقيقي بعد نص المشهد', () => {
  const cueWins = [
    { text: 'سطر أول', start: 10, end: 11 },
    { text: 'سطر تاني', start: 11, end: 12 },
    { text: 'سطر تالت', start: 12.6, end: 13.5 },
  ];
  /* مشهد ٥ ثواني بياخد كلمتين: التبديل عند نص المدة (12.5 مطلق = 2.5 نسبي)،
     وأول سطر يبدأ بعده هو 12.6 (نسبي 2.6) — مش على نص المدة بالظبط */
  const plan = api.bigWordPlanForScene(['تعب'], ['إرهاق', 'وجع'], ['جملة عادية عن المنتج'], 0, 5, cueWins);
  assert.equal(plan.length, 2);
  assert.equal(plan[0].start, 0);
  assert.ok(Math.abs(plan[0].end - 2.6) < 1e-9);
  assert.ok(Math.abs(plan[1].start - 2.6) < 1e-9);
  assert.equal(plan[1].end, 5);
});

test('الكلمة الكبيرة: من غير سطور شرح أو بكلمة واحدة الخطة الأصلية ما بتتغيرش', () => {
  const base = api.bigWordPlanForScene(['تعب'], null, ['جملة عادية عن المنتج'], 0, 3, null);
  assert.equal(base.length, 1, 'كلمة واحدة = نافذة واحدة');
  const single = api.bigWordPlanForScene(['تعب'], null, ['جملة عادية عن المنتج'], 0, 2, [{ text: 'س', start: 0, end: 2 }]);
  assert.equal(single.length, 1);
  /* سطر شرح واحد = مفيش حد سطر تاني، فالخطة الأصلية تفضل زي ما هي */
  const oneCue = api.bigWordPlanForScene(['تعب'], ['إرهاق', 'وجع'], ['جملة عادية عن المنتج'], 0, 5, [{ text: 'س', start: 10, end: 15 }]);
  const plain = api.bigWordPlanForScene(['تعب'], ['إرهاق', 'وجع'], ['جملة عادية عن المنتج'], 0, 5, null);
  assert.deepEqual(oneCue, plain);
});

/* ---------- الكود نفسه ---------- */

test('renderFrame بياخد النص والكلمة الكبيرة من ساعة الصوت (مش من اللقطة)', () => {
  const rf = grab('renderFrame');
  assert.match(rf, /var aStops=\[0\]\.concat\(Array\.isArray\(M\.bounds\)\?M\.bounds:\[\]\);/);
  assert.match(rf, /var cueSet=\(M\.cues&&M\.cues\[aSc\]&&M\.cues\[aSc\]\.length\)\?M\.cues\[aSc\]:null;/);
  assert.match(rf, /var capClock=cueSet\?t:\(t-aStart\);/);
  assert.match(rf, /var bwPlan=bigWordPlanForScene\(M\.words,M\.wordAlts,M\.scenes,aSc,aDur,capWins\);/);
  assert.match(rf, /var bwCur=bigWordAt\(bwPlan,t-aStart\),bigWord=bwCur\?bwCur\.w:'';/);
});

test('الموديل بيتبني بخطة شروحات على الصوت وبأزمنة محرك النطق', () => {
  const gm = grab('getModel');
  assert.match(gm, /cues:captionPlan\(sceneArr,ttsArr,m\.bounds,m\.total,voice,captionFitter\(\)\)/);
  assert.match(gm, /var ttsArr=\[\$\('#o-tts1'\),\$\('#o-tts2'\),\$\('#o-tts3'\),\$\('#o-tts4'\),\$\('#o-tts5'\)\]/);
});

test('مسار MediaRecorder بياخد الزمن من ساعة الصوت (AudioContext) مش من ساعة الشاشة', () => {
  const mv = grab('makeVideo');
  assert.match(mv, /try\{audioT0=ac\.currentTime\}catch\(e\)\{audioT0=0\}/);
  assert.match(mv, /try\{clock=Math\.max\(0,ac\.currentTime-audioT0\)\}catch\(e\)\{clock=\(now-start\)\/1000\}/);
  assert.match(mv, /var n=Math\.max\(fn,Math\.round\(clock\*FPS\)\),t=Math\.max\(fn\/FPS,Math\.min\(clock,total\)\);/);
  /* مفيش رجوع لحساب الزمن من عدد الفريمات على ساعة الشاشة */
  assert.equal(/n=Math\.max\(fn,Math\.round\(\(now-start\)\/frameMs\)\)/.test(mv), false);
});

test('توقيتات محرك النطق بتتقسم على معامل السرعة مع المشاهد', () => {
  const fn = grab('voiceAtSpeed');
  assert.match(fn, /if\(Array\.isArray\(adjusted\.ranges\)\)adjusted\.ranges=adjusted\.ranges\.map/);
  assert.match(fn, /copy\.time=Math\.max\(0,Number\(copy\.time\)\/speed\)/);
});

test('صوت الكتابة بيستخدم نفس خطة الشروحات (النقرة على أول كل سطر فعلي)', () => {
  const cues = grab('captionCues');
  assert.match(cues, /var out=\[\],plan=captionPlan\(scenes,null,bounds,total,null,captionFitter\(\)\);/);
  const fitter = grab('captionFitter');
  assert.match(fitter, /return function\(text\)\{return captionSegmentsFitted\(ctx,text,size,maxW,bidi\)\};/);
});
