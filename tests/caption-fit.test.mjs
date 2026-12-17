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

/* emoSafe مستبعد من الهارنس لأنه بيعتمد على خط الإيموجي المحمّل في الصفحة، ومالوش علاقة بمقاس النص */
const SRC = [
  html.match(/var CAP_MAX_H=[^\n]*\n/)[0],
  html.match(/var CAP_MAX_W_FRAC=[^\n]*\n/)[0],
  html.match(/var TEXT_MOTION=[^\n]*\n/)[0],
  'var FONT_TEXT="Cairo";',
  'function emoSafe(t){return String(t==null?"":t)}',
  grab('clampN'), grab('easeOut'), grab('easeBack'), grab('textMotion'), grab('wordIn'),
  grab('capWrap'), grab('capFit'), grab('kinetic'), grab('roundRectPath'),
  'var CAP_BOX=null;',
  'var CAP_SAFE=null;',
  'var CAP_PILL_ON=null;',
].join('\n');

function makeCtx() {
  const ctx = {
    lines: [],
    fontSize: 0,
    set font(v) { const m = / (\d+)px/.exec(v); if (m) { this.fontSize = Number(m[1]); } },
    get font() { return '800 ' + this.fontSize + 'px Cairo'; },
    measureText(t) { return { width: String(t).length * this.fontSize * 0.5 }; },
    save() {}, restore() {}, scale() {},
    beginPath() {}, moveTo() {}, arcTo() {}, closePath() {}, fill() {},
    translate(x, y) { this.lines.push(y); },
    strokeText() {}, fillText() {},
    textBaseline: '', textAlign: '', direction: '', lineJoin: '', lineWidth: 0, strokeStyle: '', fillStyle: '', globalAlpha: 1,
  };
  return ctx;
}

function makeApi() {
  const store = { get: () => 'pop', set: () => true };
  return new Function('store', 'window', SRC + '\nreturn {kinetic:kinetic,capFit:capFit,getBox:function(){return CAP_BOX}};')(store, {});
}

/* جملة مشهد حقيقية: ١٧ كلمة، أطول بكتير من الملخص القصير اللي كان بيتكتب على الشاشة */
const SCENE = 'عمركم حسيتوا إن غسيل البطاطين في الشتا بياخد أسبوع كامل ومفيش مكان تنشفوا فيه، والبطانية بتفضل ريحتها وحشة لحد ما الشتا تخلص وتتعبوا نفسياً من المنظر ده كل يوم؟';

test('نص الفيديو بقى جملة المشهد الكاملة من التحليل، مش الملخص ov', () => {
  const els = {};
  const $ = (id) => (els[id] || (els[id] = { value: '' }));
  /* ١) الفلتر الجديد بيتنادى جوه prefillStudio، فبنضم دواله للاختبار */
  const sanit = [grab('latinAllowSet'), grab('hasLatinLetters'), grab('stripForeignWords')].join('\n') + '\nvar LATIN_OK_BASE=["cotton","tex"];';
  const api = new Function('$', 'vEst', sanit + '\n' + grab('prefillStudio') + '\nreturn prefillStudio;')($, () => {});
  api({ hooks: ['هوك'], hook: 0, scenes: ['جملة المشهد الأول الكاملة', 'جملة٢', 'جملة٣', 'جملة٤', 'جملة٥'], ov: ['ملخص1', 'ملخص2', 'ملخص3', 'ملخص4', 'ملخص5'], priceShort: '٢٠٠' });
  assert.equal(els['#o-ov1'].value, 'جملة المشهد الأول الكاملة');
  assert.equal(els['#o-ov2'].value, 'جملة٢');
  assert.equal(els['#o-ov3'].value, 'جملة٣');
});

test('الأرشيف القديم اللي مالوش scenes بيرجع للملخص ov', () => {
  const els = {};
  const $ = (id) => (els[id] || (els[id] = { value: '' }));
  /* ١) الفلتر الجديد بيتنادى جوه prefillStudio، فبنضم دواله للاختبار */
  const sanit = [grab('latinAllowSet'), grab('hasLatinLetters'), grab('stripForeignWords')].join('\n') + '\nvar LATIN_OK_BASE=["cotton","tex"];';
  const api = new Function('$', 'vEst', sanit + '\n' + grab('prefillStudio') + '\nreturn prefillStudio;')($, () => {});
  api({ hooks: [], hook: 0, scenes: ['', '', '', '', ''], ov: ['ملخص1', 'ملخص2', 'ملخص3', 'ملخص4', 'ملخص5'] });
  assert.equal(els['#o-ov1'].value, 'ملخص1');
  assert.equal(els['#o-ov5'].value, 'ملخص5');
});

for (const [label, W, H] of [['9:16', 1080, 1920], ['16:9', 1920, 1080]]) {
  test('الجملة الطويلة بتتصغّر وتفضل جوه الكادر على ' + label, () => {
    const api = makeApi();
    const size = Math.round(W * 0.068);   // نفس CAPTION.size
    const probe = makeCtx();
    const raw = api.capFit(probe, W, H, SCENE, size, null);
    assert.ok(raw.lines.length >= 4, 'الجملة لازم تكون ٤ سطور على الأقل بالمقاس الأصلي: ' + raw.lines.length);

    const ctx = makeCtx();
    api.kinetic(ctx, W, H, SCENE, 1.2, H * 0.84, size, '#fff', '#000', false);
    const box = api.getBox();
    const centers = [...new Set(ctx.lines)];
    /* البلوك كله (أول حبر لآخر خط شد) جوه الكادر، ومفيش سطر خارج الحدود */
    assert.ok(box && box.y <= H * 0.96, 'آخر نقطة في الكابشن جوه الكادر: ' + (box && box.y) + ' / ' + H);
    for (const y of centers) {
      assert.ok(y - ctx.fontSize / 2 >= H * 0.02, 'مركز سطر طالع فوق الكادر: ' + y);
      assert.ok(y + ctx.fontSize / 2 <= H * 0.96, 'مركز سطر طالع تحت الكادر: ' + y);
    }
    /* على 16:9 الكادر أقصر، فالخط لازم يصغر فعلاً؛ على 9:16 ممكن البلوك يدخل بالحجم الأصلي بعد الزحزحة */
    if (H < W) assert.ok(ctx.fontSize < size, 'الخط لازم يصغر على 16:9: ' + ctx.fontSize + ' vs ' + size);
    assert.ok(centers.length >= 4, 'عدد السطور: ' + centers.length);
  });
}

test('النص القصير ما بيتغيّرش حجمه ولا مكانه (الشكل القديم زي ما هو)', () => {
  const api = makeApi();
  const W = 1080, H = 1920, size = Math.round(W * 0.068);
  const ctx = makeCtx();
  api.kinetic(ctx, W, H, 'بطانية قطن ٤ قطع', 1.2, H * 0.84, size, '#fff', '#000', false);
  assert.equal(ctx.fontSize, size, 'الحجم الأصلي بيفضل زي ما هو');
  const centers = [...new Set(ctx.lines)];
  assert.equal(centers.length, 1, 'سطر واحد');
  assert.equal(centers[0], H * 0.84);
});
