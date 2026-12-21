import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPromptFor, html } from './prompt-harness.mjs';

/* دفعة ١٦ ديسمبر ٢٠٢٦ (ج): الثمانية اللي المستخدم طلعهم من فيديوهين حقيقيين على release-2026-12-16c. */

function grabExpr(prefix) {
  const i = html.indexOf(prefix);
  assert.ok(i > -1, 'missing ' + prefix);
  let d = 0;
  const j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 2); }
  }
  throw new Error('unbalanced ' + prefix);
}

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

/* ---------- ١) المدة المستهدفة ---------- */

test('١: برومبت جيميني بيحسب الكلمات على ٢٫١ كلمة/ثانية — ١٥ ثانية = ٣٠ إلى ٣٢ كلمة', () => {
  assert.match(html, /var WPS_SPEECH=2\.1,DUR_TOL=\.03,SPEED_MIN=\.1,SPEED_MAX=2;/);
  const p = buildPromptFor('affiliate', { secs: 15, rate: 1 });
  assert.match(p, /المطلوب تعليق صوتي من 30 إلى 32 كلمة/);
  const p30 = buildPromptFor('affiliate', { secs: 30, rate: 1 });
  assert.match(p30, /من 61 إلى 65 كلمة/);
  /* سرعة النطق بتتقاس في الحساب كمان: ١٫٢× على ١٥ ثانية = كلام أكتر */
  const fast = buildPromptFor('affiliate', { secs: 15, rate: 1.2 });
  assert.match(fast, /من 36 إلى 38 كلمة/);
});

test('١: ضبط سرعة النطق مرن للمدة المستهدفة في نطاق ٠٫٨–١٫٧ (fitRateForTarget)', () => {
  const api = new Function('function clampN(x,a,b){return x<a?a:(x>b?b:x)}var SPEED_FIT_MIN=.8,SPEED_FIT_MAX=1.7;'
    + grab('fitRateForTarget') + '\nreturn fitRateForTarget;')();
  assert.equal(api(1, 20, 15), 1.33, '٢٠ ث على هدف ١٥ → ١٫٣٣×');
  assert.equal(api(1, 12, 15), 0.8, '١٢ ث على هدف ١٥ → ٠٫٨× (حد التبطيء)');
  assert.equal(api(1, 60, 15), 1.7, 'مش بيعدي سقف ١٫٧×');
  assert.equal(api(1.5, 20, 15), 1.7, 'السرعة اليدوية هي الأساس والنتيجة بتتقص على ١٫٧');
  assert.equal(api(1.2, 15, 15), 1.2, 'الفرق صفر → السرعة زي ما هي');
  assert.equal(api(1, 25, 0), 1, 'مفيش مدة مستهدفة → مفيش تدخل');
});

test('١: الصوت بيتولّد تاني بسرعة مصحّحة والفرق المسموح ثانية واحدة', () => {
  assert.match(html, /var VOICE_TARGET_TOL=1;/);
  assert.match(html, /function targetSecsRequested\(\)\{/);
  assert.match(html, /nativeTtsScenes\(texts,fix\)/);
  assert.match(html, /var fix=Math\.max\(\.6,Math\.min\(1\.6,Math\.round\(o\.dur\/tgt\*100\)\/100\)\)/);
  assert.match(html, /if\(tgt>0&&timing\.dur>0&&Math\.abs\(timing\.dur-tgt\)>VOICE_TARGET_TOL\)\{/);
  assert.match(html, /var want=fitRateForTarget\(rate,timing\.dur,tgt\);/);
});

test('١: سرعة النطق بتوصل لمحرك Android نفسه (speakingRate)', () => {
  assert.match(html, /synthesizeScenes\(\{texts:texts,locale:locale,gender:voiceGenderSel\(\),rate:rr\}\)/);
  const java = fs.readFileSync(new URL('../native/android/src/main/java/com/wolfcodes/affiliatemarketing/WolfNativeTtsPlugin.java', import.meta.url), 'utf8');
  assert.match(java, /call\.getDouble\("rate"\)/);
  assert.match(java, /engine\.setSpeechRate\(0\.98f \* rate\)/);
  assert.match(java, /Math\.max\(0\.6, Math\.min\(1\.6, rateValue\)\)/);
});

/* ---------- ٢ و٣) صور المشكلة/الاستخدام والمراحل الفاضية ---------- */

const STAGES = ['المشكلة', 'المنتج', 'الاستخدام', 'النتيجة', 'الدعوة'];
function stageApi() {
  return new Function('STAGES', [
    grab('itemStageOf'), grab('isHookImage'), grab('isProductPhoto'), grab('hookOnlyStages'), grab('fillEmptyStages'),
  ].join('\n') + '\nreturn {isHookImage,isProductPhoto,hookOnlyStages,fillEmptyStages};')(STAGES);
}

test('٢: المرحلة اللي مالهاش صورة بتاخد صورة منتج تلقائي — مفيش إطار بدون صورة', () => {
  const api = stageApi();
  const items = [{ role: 'problem', stage: 0 }, { id: 'p1' }, { id: 'p2' }];
  const stages = [[0], [1], [], [2], []];
  const products = api.hookOnlyStages(stages, items, []).products;
  api.fillEmptyStages(stages, products, []);
  stages.forEach((l, s) => assert.ok(l.length > 0, 'مرحلة ' + s + ' لسه فاضية'));
  /* المشهد الأول (0.0 ث) فيه صورة، فمفيش خلفية فاضية في أول الفيديو */
  assert.ok(stages[0].length > 0);
  assert.deepEqual(products, [1, 2], 'صور المنتج بس هي الـfallback');
});

test('٢: من غير صور منتج خالص، الخطة بتستخدم أي صورة متاحة بدل إطار فاضي', () => {
  const fn = grab('planShots');
  assert.match(fn, /if\(!prodPool\.length\)prodPool=\(items\|\|\[\]\)\.map\(function\(_x,ix\)\{return ix\}\);/);
});

test('٢: لو مفيش أي صور أصلاً، المراحل بتفضل فاضية وبتتعلّم فاشلة (مفيش استعارة بين المراحل)', () => {
  const api = stageApi();
  const items = [{ role: 'problem', stage: 0 }];
  const stages = [[0], [], [], [], []];
  const products = api.hookOnlyStages(stages, items, []).products;
  api.fillEmptyStages(stages, products, []);
  assert.deepEqual(products, []);
  assert.deepEqual(stages[1], []);
  assert.match(html, /missing\.push\(s\);/);
});

test('٣: صور المشكلة/الاستخدام بتتحصر في المشهد الافتتاحي بس', () => {
  const api = stageApi();
  const items = [{ role: 'problem', stage: 0 }, { id: 'p1' }, { role: 'use', stage: 2 }, { role: 'result', stage: 3 }];
  const stages = [[0], [1], [2], [3], []];
  api.hookOnlyStages(stages, items, []);
  assert.deepEqual(stages[0], [0, 2], 'المشكلة والاستخدام في الافتتاحية');
  assert.deepEqual(stages[2], [], 'مرحلة الاستخدام اتفرّغت من صورة الاستخدام');
  assert.deepEqual(stages[3], [3], 'صورة النتيجة (من صورة المنتج الحقيقية) بتفضل مكانها');
  assert.equal(api.isHookImage({ role: 'result', stage: 3 }), false);
  assert.equal(api.isHookImage({ role: 'use', stage: 2 }), true);
  assert.equal(api.isHookImage({}), false);
  /* صور المستخدم المرفوعة مرحلتها فاضية ('' أو null) — مش مرحلة مشكلة */
  assert.equal(api.isHookImage({ stage: '' }), false);
  assert.equal(api.isHookImage({ stage: null }), false);
  assert.equal(api.isHookImage({ stage: 0 }), true);
  assert.equal(api.isHookImage({ stage: 3 }), false);
});

test('٣: حتى في الافتتاحية، صورة المشكلة في أول ٣ ثواني بس وبعدها صورة منتج', () => {
  const fn = grab('planShots');
  assert.match(html, /var HOOK_IMG_MAX=3\.0;/);
  assert.match(fn, /if\(s===0&&isHookImage\(it\)&&prodPool\.length&&ed\[k\]>=HOOK_IMG_MAX-1e-6\)\{/);
});

/* ---------- ٤) الشرح التوضيحي ---------- */

test('٤: نوافذ الشرح بتتحسب على مدة المشهد الصوتي مش اللقطة (مفيش إعادة من الأول كل لقطة)', () => {
  const api = new Function('var SEG_MAX_WORDS=7;function clampN(x,a,b){return x<a?a:(x>b?b:x)}'
    + html.match(/var PAUSE_WEIGHT=\{[^\n]*\n/)[0] + html.match(/var WORD_BASE=[^\n]*\n/)[0]
    + grab('speechWeight') + grab('captionSegments') + grab('captionWindows') + grab('captionIndexAt')
    + '\nreturn {captionSegments,captionWindows,captionIndexAt};')();
  const segs = api.captionSegments('الفوطة بتنشف بسرعة. لامتصاص عالي. كرتونة كاملة');
  const stage = api.captionWindows(segs, 6);
  /* الفهرس بيعتمد على زمن المشهد بس: نفس اللحظة بتدي نفس السطر مهما كانت اللقطة */
  const a = stage[api.captionIndexAt(stage, 1.0)].text;
  const b = stage[api.captionIndexAt(stage, 1.9)].text;
  assert.equal(a, b);
  /* مفيش سطر بيتجمد على كلمة واحدة لآخر المشهد: كل سطر ليه نافذة */
  const last = stage[stage.length - 1];
  assert.ok(last.end - last.start > 0);
  /* ومفيش فجوة بين النوافذ (الصوت مستمر والنص مستمر) */
  for (let i = 1; i < stage.length; i++) assert.ok(Math.abs(stage[i].start - stage[i - 1].end) < 1e-9);
  assert.match(html, /var stageEnd=seg\.end,stageDur=Math\.max\(\.1,stageEnd-sT\);/);
  assert.match(html, /var capWins=cueSet\|\|captionWindows\(capSegs,aDur\);/);
});

test('٤ب: خلفية الكبسولة ما بتترسمش والنص فاضي أو لسه ما ظهرش', () => {
  const k = grab('kinetic');
  assert.match(k, /if\(!String\(text\|\|''\)\.trim\(\)\)return;/);
  assert.match(k, /if\(!\(wordIn\(mot,local,0,wOpt\)\.a>\.2\)\)return;/);
  /* والمستطيل بيتقفل لما مفيش عرض */
  assert.match(k, /if\(rw<=0\|\|rh<=0\)return;/);
});

/* ---------- ٥) الكلمة الكبيرة ---------- */

test('٥: الكلمة الكبيرة من 0.0 وبتتبدل على حدود المشهد الصوتي', () => {
  const api = new Function('function clampN(x,a,b){return x<a?a:(x>b?b:x)}'
    + 'var BIGWORD_LONG_SEC=4,BIGWORD_GAP=.15;'
    + 'function bigWordTokens(){return ["كلمة1","كلمة2"]}'
    + grab('bigWordPlan') + grab('bigWordAt') + grab('bigWordAlpha')
    + '\nreturn {bigWordPlan,bigWordAt,bigWordAlpha};')();
  const plan = api.bigWordPlan(null, null, null, 0, 6);
  assert.equal(plan[0].start, 0, 'الكلمة الأولى من 0.0');
  assert.equal(plan[0].w, 'كلمة1');
  assert.equal(api.bigWordAt(plan, 0).w, 'كلمة1');
  assert.equal(api.bigWordAt(plan, 2.9).w, 'كلمة1');
  assert.equal(api.bigWordAt(plan, 3.2).w, 'كلمة2', 'التبديل جوه المشهد مش مع اللقطة');
  assert.equal(api.bigWordAlpha(plan[0], 0), 1, 'أول فريم فيه الكلمة كاملة');
  assert.match(html, /var bwPlan=bigWordPlanForScene\(M\.words,M\.wordAlts,M\.scenes,aSc,aDur,capWins\);/);
  assert.match(html, /var bwCur=bigWordAt\(bwPlan,t-aStart\),bigWord=bwCur\?bwCur\.w:'';/);
});

/* ---------- ٦) نهاية الفيديو والحلقة ---------- */

test('٦: أول فريم فيه الصورة كاملة (مفيش تلاشي من صفر يكشف الخلفية)', () => {
  assert.match(html, /\(si===0\?1:clampN\(sloc\/\.06,0,1\)\),M\.imgShape,htTop\);/);
  /* لقطة الحلقة بتتصوّر من نفس أول فريم، والتلاشي في الآخر بيرجع ليه */
  assert.match(html, /if\(!M\.seamCv&&!M\.seamBusy&&t<\.05&&M\.shots\)\{/);
  assert.match(html, /if\(M\.seamCv&&M\.total>SEAM_T\*2&&t>M\.total-SEAM_T\)\{var sa=loopBlend\(t,M\.total,SEAM_T\);/);
  assert.match(html, /var LOOP_XFADE=\.35;/);
});

/* ---------- ٧) الحلقة الصوتية ---------- */

test('٧: البرومبت بيطلب جملة ختامية تكمّل أول جملة بمثال صريح', () => {
  const p = buildPromptFor('affiliate', { secs: 15 });
  assert.match(p, /مثال إلزامي للشكل المطلوب/);
  assert.match(p, /وعشان كده بنسألكم/);
  assert.match(p, /تنتهي بتعبير مفتوح محتاج تكملة/);
  assert.match(html, /وتنتهي بتعبير مفتوح محتاج تكملة \(زي «…وعشان كده بنسألكم»\)/);
});

test('٧: الصمت النهائي ٠٫٣ ثانية بالظبط (مفيش قص للصوت)', () => {
  assert.match(html, /var LEAD=\.35,TAIL=\.3,LOOP_TAIL=\.3;/);
});

/* ---------- ٨) مؤثر ظهور السطر ---------- */

test('٨: المؤثر بقى بوب ناعم مسموع (مدة أطول وقمة على قمة التعليق)', () => {
  const src = ['function noiseBuf(o,sec){return {dur:sec}}',
    'function tone(){}',
    'function env(){}',
    html.match(/var SFX=\{[\s\S]*?\n\};/)[0],
    grabExpr('SFX.type=function('),
  ].join('\n');
  const SFX = new Function(src + '\nreturn SFX;')();
  const events = [];
  const ctx = {
    sampleRate: 44100,
    createBuffer: () => ({}),
    createOscillator() { return { type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start(t) { events.push(['osc-start', t]); }, stop(t) { events.push(['osc-stop', t]); } }; },
    createBufferSource() { return { buffer: null, connect() {}, start(t) { events.push(['src-start', t]); }, stop(t) { events.push(['src-stop', t]); } }; },
    createBiquadFilter() { return { type: '', Q: { value: 0 }, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; },
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime(v, t) { events.push(['gain', v, t]); } }, connect() {} }; },
  };
  SFX.type(ctx, {}, 1, 0.25);
  const starts = events.filter((e) => e[0] === 'osc-start');
  const stops = events.filter((e) => e[0] === 'osc-stop');
  assert.ok(starts.length && stops.length, 'مفيش نغمة');
  const dur = stops[0][1] - starts[0][1];
  assert.ok(dur >= 0.07, 'المؤثر أطول من ٧٠ مللي (كان ٣٥): ' + dur);
  const peak = Math.max(...events.filter((e) => e[0] === 'gain').map((e) => e[1]));
  assert.ok(Math.abs(peak - 0.25) < 0.05, 'قمة الصوت = المستوى المطلوب: ' + peak);
  /* طقة النويز كمان بتدخل معاه */
  assert.ok(events.some((e) => e[0] === 'src-start'));
});

test('٨: مستوى المؤثر محسوب من قمة التعليق الصوتي', () => {
  assert.match(html, /var tlvl=refPeak\?Math\.min\(\.6,refPeak\*tv\*1\.15\):\.05/);
  assert.match(html, /SFX\.type\(o,tb,tm,tlvl\);/);
});
