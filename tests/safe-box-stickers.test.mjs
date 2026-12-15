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
  html.match(/var SAFE_PLAT=\{[^\n]*\n/)[0],
  html.match(/var SAFE_BOTTOM_PX=[^\n]*\n/)[0],
  'function clampN(x,a,b){return x<a?a:(x>b?b:x)}',
  grab('safeArea'), grab('stkAnchor'),
].join('\n') + '\nreturn {safeArea:safeArea,stkAnchor:stkAnchor};')();

/* نفس نسب المواضع المستخدمة في renderFrame */
const ANCHORS = [
  ['arrow', .5, .14, 40, 40], ['curve', .5, .17, 50, 40], ['stars', .5, .085, 35, 30],
  ['check', .18, .10, 34, 34], ['fast', .27, .29, 60, 40], ['lim', .3, .25, 60, 40],
  ['best', .74, .15 + 70 / 720, 60, 35], ['excl', .7, .15 + 150 / 720, 60, 35], ['price', .80, .15, 90, 34]
];

test('في وضع المنصة كل الستيكرز جوه المربع الآمن 120..780 × 288..1248', () => {
  [[1080, 1920], [720, 1280]].forEach(([W, H]) => {
    const box = api.safeArea(W, H, 'tt');
    assert.equal(box.platform, true);
    ANCHORS.forEach(([name, fx, fy, px, py]) => {
      const u = W / 720;
      const p = api.stkAnchor(W, H, box, fx, fy, px * u, py * u);
      assert.ok(p.x >= box.left - 1e-6 && p.x <= box.right + 1e-6, name + ' x=' + p.x + ' على ' + W + '×' + H);
      assert.ok(p.y >= box.top - 1e-6 && p.y <= box.bottom + 1e-6, name + ' y=' + p.y + ' على ' + W + '×' + H);
    });
  });
});

test('نجوم التقييم والسهم كانوا فوق الحد الآمن قبل الإصلاح — بقوا جواه', () => {
  const W = 1080, H = 1920, box = api.safeArea(W, H, 'yt');
  assert.ok(H * .085 < box.top, 'النجوم كانت فوق ٢٨٨ بكسل قبل القص');
  assert.ok(H * .14 < box.top, 'السهم كان فوق ٢٨٨ بكسل قبل القص');
  assert.equal(api.stkAnchor(W, H, box, .5, .085, 35, 30).y, box.top + 30);
  assert.equal(api.stkAnchor(W, H, box, .5, .14, 40, 40).y, box.top + 40);
});

test('الوضع العادي (تلقائي/عام) ما اتغيرش: نفس النسب القديمة بالحرف', () => {
  const W = 1080, H = 1920, box = api.safeArea(W, H, 'auto');
  assert.equal(box.platform, false);
  ANCHORS.forEach(([name, fx, fy]) => {
    const p = api.stkAnchor(W, H, box, fx, fy, 40, 40);
    assert.equal(p.x, W * fx, name + ' x');
    assert.equal(p.y, H * fy, name + ' y');
  });
});

test('renderFrame بيقص الستيكرز وشارة السعر على المنطقة الآمنة', () => {
  assert.match(html, /var stkBox=safeArea\(W,H,M\.platform\);/);
  ANCHORS.forEach(([name]) => {
    const key = { arrow: 'P_ARROW', curve: 'P_CURVE', stars: 'P_STARS', check: 'P_CHECK', fast: 'P_FAST', lim: 'P_LIM', best: 'P_BEST', excl: 'P_EXCL', price: 'P_PRICE' }[name];
    assert.match(html, new RegExp('(?:var )?' + key + '=stkAnchor\\(W,H,stkBox,'), key);
  });
  /* الرسم نفسه بيستخدم النقطة المقصوصة، وشارة السعر كمان */
  assert.match(html, /drawArrow\(B,P_ARROW\.x,P_ARROW\.y,/);
  assert.match(html, /drawStars\(ctx,P_STARS\.x,P_STARS\.y,/);
  assert.match(html, /pill\(ctx,W,H,M\.price,P_PRICE\.x,yPrice,/);
  assert.match(html, /drawRing\(ctx,rcx,yPrice,/);
  assert.match(html, /var pw,rcx=P_PRICE\.x,rrs=rs;/);
});

test('الحلقة: إعادة كتابة المشهد الخامس بتحدّث الكلمة الكبيرة معاه', () => {
  assert.match(html, /function fixLoopTail\(s,scenes,tts,raw\)\{/);
  assert.match(html, /properties:\{scene5:str\(\),tts5:str\(\),word5:str\(\)\},required:\['scene5','tts5','word5'\]/);
  assert.match(html, /if\(w5&&shotWordAllowed\(w5\)&&sc5\.indexOf\(w5\)<0&&raw\)\{/);
  assert.match(html, /raw\.shot_words\[4\]=w5;/);
  assert.match(html, /var loopP=fixLoopTail\(s,scenes,tts,r\);/);
  assert.match(html, /ورجّع كمان word5:/);
});
