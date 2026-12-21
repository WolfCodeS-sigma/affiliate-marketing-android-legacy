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
  html.match(/var SEG_MAX_WORDS=[^\n]*\n/)[0],
  html.match(/var SAFE_PLAT=\{[^\n]*\n/)[0],
  html.match(/var SAFE_BOTTOM_PX=[^\n]*\n/)[0],
  'function clampN(x,a,b){return x<a?a:(x>b?b:x)}',
  html.match(/var PAUSE_WEIGHT=\{[^\n]*\n/)[0],
  html.match(/var WORD_BASE=[^\n]*\n/)[0],
  grab('speechWeight'), grab('wordTimesFromRanges'), grab('cueWindowsFromWords'), grab('captionPlan'), grab('captionFitter'),
  grab('captionSegments'), grab('captionWindows'), grab('captionIndexAt'), grab('captionCues'), grab('safeArea'),
].join('\n') + '\nreturn {captionSegments,captionWindows,captionIndexAt,captionCues,safeArea,SEG_MAX_WORDS,speechWeight,captionPlan};')();

const SCENE = 'عمركم حسيتوا إن غسيل البطاطين بياخد أسبوع كامل ومفيش مكان تنشفوا فيه؟ والبطانية بتفضل ريحتها وحشة لحد ما الشتا تخلص. جرّبوا مرة وهتحسوا بالفرق';

test('النص بيتقسم لجمل، وكل جملة بتتعرض لوحدها', () => {
  const segs = api.captionSegments(SCENE);
  assert.ok(segs.length >= 3, 'الثلاث جمل اتقسمت');
  assert.ok(segs.every((x) => x.trim().length > 0));
});

test('السطر الواحد ما يعديش ٧ كلمات', () => {
  const segs = api.captionSegments(SCENE);
  segs.forEach((x) => assert.ok(x.trim().split(/\s+/).length <= api.SEG_MAX_WORDS, x));
});

test('جزء من كلمة واحدة بيلزق باللي قبله (مفيش سطر يتيم)', () => {
  const segs = api.captionSegments('جميل. جداً. البطانية بتدفّي');
  assert.ok(segs.every((x) => x.trim().split(/\s+/).length >= 2), JSON.stringify(segs));
});

test('نص فاضي = مفيش سطور', () => {
  assert.deepEqual(api.captionSegments(''), []);
  assert.deepEqual(api.captionSegments(null), []);
});

test('نوافذ السطور بتغطي المشهد كله بالترتيب من غير فجوات', () => {
  const segs = api.captionSegments(SCENE);
  const wins = api.captionWindows(segs, 6);
  assert.equal(wins[0].start, 0);
  assert.ok(Math.abs(wins[wins.length - 1].end - 6) < 1e-9);
  for (let i = 1; i < wins.length; i++) assert.ok(Math.abs(wins[i].start - wins[i - 1].end) < 1e-9);
  /* الجملة الأطول بتاخد وقت أكتر */
  const long = api.captionWindows(['كلمة واحدة', 'جملة طويلة فيها كلمات كتير أوي عشان تاخد وقت أكبر'], 4);
  assert.ok(long[1].end - long[1].start > long[0].end - long[0].start);
});

test('captionIndexAt بتختار السطر الصح في أي لحظة', () => {
  const wins = api.captionWindows(['أ', 'ب ب', 'ج ج ج'], 3);
  assert.equal(api.captionIndexAt(wins, 0), 0);
  assert.equal(api.captionIndexAt(wins, 2.99), 2);
  assert.equal(api.captionIndexAt(wins, 99), 2);
  assert.equal(api.captionIndexAt([], 1), 0);
});

test('بدايات السطور بتتحسب على المسار الزمني (لصوت الكتابة)', () => {
  const cues = api.captionCues([2, 4], ['سطر أول. سطر تاني', 'سطر تالت', 'سطر رابع'], 6);
  assert.equal(cues.length, 4);
  assert.equal(cues[0], 0);
  assert.ok(cues[1] > 0 && cues[1] < 2, 'السطر التاني جوه المشهد الأول');
  assert.ok(cues[2] >= 2, 'بداية المشهد التاني');
  cues.forEach((t) => assert.ok(t >= 0 && t < 6));
});

test('المنطقة الآمنة العادية: آخر حبر ما ينزلش عن ٤٠٠ بكسل من تحت على 1080×1920', () => {
  const a = api.safeArea(1080, 1920, 'auto');
  assert.equal(a.platform, false);
  assert.equal(a.bottom, 1920 - 400);
  assert.ok(a.right - a.left >= 1080 * 0.6);
  const b = api.safeArea(720, 1280, null);
  assert.ok(b.bottom <= 1280 - 400 * (1280 / 1920) + 1e-6);
});

test('وضع المنصة: المربع الموحّد x 120..780 و y 288..1248 على 1080×1920', () => {
  ['fb', 'tt', 'ig', 'yt'].forEach((p) => {
    const a = api.safeArea(1080, 1920, p);
    assert.equal(a.platform, true, p);
    assert.equal(a.left, 120);
    assert.equal(a.right, 780);
    assert.equal(a.top, 288);
    assert.equal(a.bottom, 1248);
  });
  const scaled = api.safeArea(720, 1280, 'tt');
  assert.equal(Math.round(scaled.left), 80);
  assert.equal(Math.round(scaled.right), 520);
});

test('الرسم بيرسم سطر واحد بس في المرة الواحدة', () => {
  /* التقسيم بقى بيراعي عرض السطر الحقيقي: كل جزء لازم يتقاس سطر واحد على مقاس النص */
  assert.match(html, /var capSegs=cueSet\?null:\(function\(\)\{ctx\.save\(\);ctx\.font='800 '\+Math\.round\(capSize\)\+'px '\+FONT_TEXT;var r=captionSegmentsFitted\(ctx,capText,capSize,capMaxW,capBidi\);ctx\.restore\(\);return r\}\)\(\);/);
  /* ٤) النوافذ على مدة المشهد الصوتي كله، والفهرس على الزمن جوه المشهد (مش اللقطة) */
  /* ٣) حدود المشهد من اللقطات الفعلية (stageSegments)، مش من توقيت الصوت */
  assert.match(html, /var segs=stageSegments\(M\),seg=stageAt\(segs,t\),sc=Math\.min\(seg\.stage,Math\.max\(0,\(M\.ov\|\|\[\]\)\.length-1\)\),sT=seg\.start,sl=t-sT;/);
  assert.match(html, /var stageEnd=seg\.end,stageDur=Math\.max\(\.1,stageEnd-sT\);/);
  /* ٢١ ديسمبر ٢٠٢٦: النوافذ من خطة الصوت (cueSet) وإلا توزيع موزون على مدة المشهد الصوتي،
     والفهرس بالزمن المطلق على ساعة الصوت */
  assert.match(html, /var capWins=cueSet\|\|captionWindows\(capSegs,aDur\);/);
  assert.match(html, /var capI=captionIndexAt\(capWins,capClock\),capSeg=capWins\.length\?capWins\[capI\]\.text:capText;/);
  assert.match(html, /\(window\.kinetic\|\|kinetic\)\(ctx,W,H,capSeg,capSegLocal,H\*CAPTION\.y,capSize,CAPTION\.fill,CAPTION\.stroke,false,capWins\.length\?\(capWins\[capI\]\.end-capWins\[capI\]\.start\):aDur\);/);
  /* النص بيتظبط على المنطقة الآمنة قبل الرسم وبيرجع زي ما كان بعده */
  assert.match(html, /CAP_SAFE=safeArea\(W,H,M\.platform\);/);
  assert.match(html, /CAP_SAFE=null;/);
});

test('كل سطر معروض بيتقاس سطر واحد على مقاس النص', () => {
  /* capWrap الحقيقي من الملف + تقسيم بالعرض: أي جزء لازم يرجع سطر واحد */
  const capWrap = grab('capWrap');
  const fit = grab('captionSegmentsFitted');
  const api2 = new Function('var SEG_FIT_CACHE={};' + capWrap + '\n' + fit + '\nreturn captionSegmentsFitted;')();
  const ctx = {
    fontSize: 49,
    set font(v) { const m = / (\d+)px/.exec(v); if (m) this.fontSize = Number(m[1]); },
    get font() { return '800 ' + this.fontSize + 'px Cairo'; },
    measureText(t) { return { width: String(t).length * this.fontSize * 0.5 }; },
  };
  const text = 'عمركم حسيتوا إن غسيل البطاطين في الشتا بياخد أسبوع كامل ومفيش مكان تنشفوا فيه؟';
  const wrap = new Function(capWrap + '\nreturn capWrap;')();
  const segs = api2(ctx, text, 49, 560, null);
  assert.ok(segs.length > 1, 'النص الطويل اتقسم');
  segs.forEach((seg) => {
    const lines = wrap(ctx, seg, 560, null).lines;
    assert.equal(lines.length, 1, 'السطر «' + seg + '» بيتقسم ' + lines.length + ' سطر');
  });
});

test('صوت الكتابة: إعداد بسقف ٣٥٪ ونسبة افتراضية ٢٥٪', () => {
  assert.match(html, /<input type="range" id="o-keysnd" min="0" max="35" step="5" value="25">/);
  assert.match(html, /function keyVolFrac\(\)\{[\s\S]*?return clampN\(n,0,35\)\/100;/);
  assert.match(html, /store\.set\('aff_keysnd',n\)/);
});

test('صوت الكتابة بيتظبط على نسبة من مستوى التعليق وبسقف ٣٥٪', () => {
  assert.match(html, /var tv=clampN\(Number\(typeVol\)\|\|0,0,\.35\);/);
  /* ٨) المستوى على قمة التعليق الصوتي مش متوسطه، عشان المؤثر يبقى مسموع */
  assert.match(html, /var tlvl=refPeak\?Math\.min\(\.6,refPeak\*tv\*1\.15\):\.05/);
  assert.match(html, /SFX\.type=function\(o,dst,t,v\)\{/);
  /* النقرة على بدايات السطور، مش على كل حرف */
  assert.match(html, /typeCues\.forEach\(function\(tm\)\{/);
  assert.match(html, /keyVolFrac\(\),mdl\.captionCues\);/);
});
