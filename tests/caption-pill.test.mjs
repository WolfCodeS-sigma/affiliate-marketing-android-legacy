import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* البند ٥ من دفعة ١٦ ديسمبر ٢٠٢٦: سطر الشرح في المنطقة الوسطى النظيفة بخلفية كبسولة
   داكنة خفيفة، من غير تقاطع مع الشخصية أو الماسكوت. */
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

const SRC = [
  html.match(/var CAP_MAX_H=[^\n]*\n/)[0],
  html.match(/var CAP_MAX_W_FRAC=[^\n]*\n/)[0],
  html.match(/var TEXT_MOTION=[^\n]*\n/)[0],
  'var FONT_TEXT="Cairo";',
  'function emoSafe(t){return String(t==null?"":t)}',
  grab('clampN'), grab('easeOut'), grab('easeBack'), grab('textMotion'), grab('wordIn'),
  grab('capWrap'), grab('capFit'), grab('roundRectPath'), grab('kinetic'),
  'var CAP_BOX=null;',
  'var CAP_SAFE=null;',
  'var CAP_PILL_ON=null;',
].join('\n');

function makeCtx() {
  const calls = [];
  const ctx = {
    calls,
    fontSize: 0,
    set font(v) { const m = / (\d+)px/.exec(v); if (m) this.fontSize = Number(m[1]); },
    get font() { return '800 ' + this.fontSize + 'px Cairo'; },
    measureText(t) { return { width: String(t).length * this.fontSize * 0.5 }; },
    save() {}, restore() {}, scale() {}, translate() {},
    beginPath() { calls.push(['beginPath']); },
    moveTo() {}, arcTo() {}, closePath() {},
    fill() { calls.push(['fill', ctx.fillStyle]); },
    strokeText(t) { calls.push(['strokeText', String(t)]); },
    fillText(t) { calls.push(['fillText', String(t)]); },
    textBaseline: '', textAlign: '', direction: '', lineJoin: '', lineWidth: 0, strokeStyle: '', fillStyle: '', globalAlpha: 1,
  };
  return ctx;
}

function makeApi() {
  const store = { get: () => 'pop', set: () => true };
  return new Function('store', 'window', SRC + '\nreturn {kinetic:kinetic,capFit:capFit,getBox:function(){return CAP_BOX}};')(store, {});
}

const SCENE = 'عمركم حسيتوا إن غسيل البطاطين في الشتا بياخد أسبوع كامل ومفيش مكان تنشفوا فيه، والبطانية بتفضل ريحتها وحشة لحد ما الشتا تخلص؟';

test('عرض سطر الشرح ٦٢٪ من الكادر — المنطقة الوسطى النظيفة', () => {
  assert.match(html, /var CAP_MAX_W_FRAC=\.62/);
  const api = makeApi();
  const probe = makeCtx();
  const fit = api.capFit(probe, 1080, 1920, SCENE, Math.round(1080 * 0.068), null);
  fit.lines.forEach((ln) => assert.ok(ln.wd <= 1080 * 0.62 + 1e-6, 'سطر أعرض من ٦٢٪: ' + ln.wd));
});

test('خلفية الكبسولة بتترسم قبل النص وبلون داكن شبه شفاف', () => {
  const api = makeApi();
  const ctx = makeCtx();
  api.kinetic(ctx, 1080, 1920, SCENE, 1.2, 1920 * 0.84, Math.round(1080 * 0.068), '#fff', '#000', false);
  const firstFill = ctx.calls.findIndex((c) => c[0] === 'fill');
  const firstText = ctx.calls.findIndex((c) => c[0] === 'strokeText' || c[0] === 'fillText');
  assert.ok(firstFill > -1, 'مفيش خلفية كبسولة');
  assert.ok(firstFill < firstText, 'الكبسولة لازم تترسم قبل النص');
  assert.match(ctx.calls[firstFill][1], /rgba\(8,22,18,0\.42\)/, 'لون الكبسولة: ' + ctx.calls[firstFill][1]);
});

test('البلوك جوه الكادر وما بينزلش تحت الحد السفلي', () => {
  const api = makeApi();
  const ctx = makeCtx();
  api.kinetic(ctx, 1080, 1920, SCENE, 1.2, 1920 * 0.84, Math.round(1080 * 0.068), '#fff', '#000', false);
  const box = api.getBox();
  assert.ok(box && box.y <= 1920 * 0.96, 'آخر سطر: ' + (box && box.y));
});

test('النص ما بيتقاطعش أفقياً مع الماسكوت في آخر اليمين', () => {
  /* الماسكوت بيبدأ عند ١٠٨٠ − ١٥٧ − ٢٤ = ٨٩٩ بكسل */
  const mascotLeft = 1080 - 1080 * 0.145 - 24;
  const captionRight = 1080 / 2 + 1080 * 0.62 / 2;
  assert.ok(captionRight < mascotLeft, 'الكابشن (' + captionRight.toFixed(0) + ') بيتقاطع مع الماسكوت (' + mascotLeft.toFixed(0) + ')');
});

test('renderFrame بيمرّر نفس العرض للمقاس والرسم', () => {
  assert.match(html, /var capMaxW=\(CAP_SAFE\?Math\.min\(W\*CAP_MAX_W_FRAC,CAP_SAFE\.right-CAP_SAFE\.left\):W\*CAP_MAX_W_FRAC\);/);
  assert.match(html, /var maxW=\(CAP_SAFE\?Math\.min\(W\*CAP_MAX_W_FRAC,CAP_SAFE\.right-CAP_SAFE\.left\):W\*CAP_MAX_W_FRAC\),maxH=H\*CAP_MAX_H/);
});
