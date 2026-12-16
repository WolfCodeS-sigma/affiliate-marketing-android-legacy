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

/* مسافات الستيكرز من حدود المربع — نفس القيم المستخدمة في renderFrame */
const padSrc = html.match(/var STK_PAD=\{[^\n]*\n/)[0];
const STK_PAD = new Function(padSrc + '\nreturn STK_PAD;')();

/* نفس نسب المواضع والمسافات المستخدمة في renderFrame (STK_PAD) */
const ANCHORS = [
  ['arrow', .5, .14, 'arrow'], ['curve', .5, .17, 'curve'], ['stars', .5, .085, 'stars'],
  ['check', .18, .10, 'check'], ['fast', .27, .29, 'badge'], ['lim', .3, .25, 'badge'],
  ['best', .74, .15 + 70 / 720, 'badge'], ['excl', .7, .15 + 150 / 720, 'badge'], ['price', .80, .15, 'price']
];
/* أبعاد الرسم المقيسة فعليًا في المتصفح (بالبكسل على ١٠٨٠×١٩٢٠ مقسومة على u=1.5) حول نقطة الارتكاز */
const EXTENT = {
  arrow: [-31, 36, -63, 37], curve: [-113, 110, -73, 85], stars: [-154, 162, -41, 19],
  check: [-42, 39, -50, 32], best: [-95, 103, -110, -21], fast: [-99, 107, -171, -81],
  lim: [-99, 99, -48, 27], excl: [-99, 107, -171, -81], price: [-78, 86, -41, 20]
};

test('في وضع المنصة كل الستيكرز جوه المربع الآمن 120..780 × 288..1248', () => {
  [[1080, 1920], [720, 1280]].forEach(([W, H]) => {
    const box = api.safeArea(W, H, 'tt');
    assert.equal(box.platform, true);
    ANCHORS.forEach(([name, fx, fy, padKey]) => {
      const u = W / 720;
      const p = api.stkAnchor(W, H, box, fx, fy, STK_PAD[padKey][0] * u, STK_PAD[padKey][1] * u);
      assert.ok(p.x >= box.left - 1e-6 && p.x <= box.right + 1e-6, name + ' x=' + p.x + ' على ' + W + '×' + H);
      assert.ok(p.y >= box.top - 1e-6 && p.y <= box.bottom + 1e-6, name + ' y=' + p.y + ' على ' + W + '×' + H);
    });
  });
});

test('الرسم نفسه (مش نقطة الارتكاز) جوه المربع الآمن على ١٠٨٠×١٩٢٠', () => {
  const W = 1080, H = 1920, u = W / 720, box = api.safeArea(W, H, 'tt');
  ANCHORS.forEach(([name, fx, fy, padKey]) => {
    const p = api.stkAnchor(W, H, box, fx, fy, STK_PAD[padKey][0] * u, STK_PAD[padKey][1] * u);
    const [xl, xr, yt, yb] = EXTENT[name];
    assert.ok(p.x + xl * u >= box.left, name + ' شمال ' + (p.x + xl * u));
    assert.ok(p.x + xr * u <= box.right, name + ' يمين ' + (p.x + xr * u));
    assert.ok(p.y + yt * u >= box.top, name + ' فوق ' + (p.y + yt * u));
    assert.ok(p.y + yb * u <= box.bottom, name + ' تحت ' + (p.y + yb * u));
  });
});

test('شارة السعر والحلقة بيتقصّوا على المربع الآمن في وضع المنصة', () => {
  assert.match(html, /function pill\(ctx,W,H,text,x,y,size,bg,fg,s,box\)\{/);
  assert.match(html, /var pl=box&&box\.platform\?box\.left\+8:W\*\.04, pr=box&&box\.platform\?box\.right-8:W-W\*\.04;/);
  assert.match(html, /pill\(ctx,W,H,M\.price,P_PRICE\.x,yPrice,34\*u\*\.88,pal\[2\],'#2b1b00',ps,stkBox\)/);
  assert.match(html, /rrx=Math\.min\(rrx,Math\.max\(24\*u,stkBox\.right-rcx-m8\),Math\.max\(24\*u,rcx-stkBox\.left-m8\)\);/);
});

test('نجوم التقييم والسهم كانوا فوق الحد الآمن قبل الإصلاح — بقوا جواه', () => {
  const W = 1080, H = 1920, box = api.safeArea(W, H, 'yt');
  assert.ok(H * .085 < box.top, 'النجوم كانت فوق ٢٨٨ بكسل قبل القص');
  assert.ok(H * .14 < box.top, 'السهم كان فوق ٢٨٨ بكسل قبل القص');
  assert.equal(api.stkAnchor(W, H, box, .5, .085, STK_PAD.stars[0], STK_PAD.stars[1]).y, box.top + STK_PAD.stars[1]);
  assert.equal(api.stkAnchor(W, H, box, .5, .14, STK_PAD.arrow[0], STK_PAD.arrow[1]).y, box.top + STK_PAD.arrow[1]);
});

test('الوضع العادي (تلقائي/عام) ما اتغيرش: نفس النسب القديمة بالحرف', () => {
  const W = 1080, H = 1920, box = api.safeArea(W, H, 'auto');
  assert.equal(box.platform, false);
  ANCHORS.forEach(([name, fx, fy]) => {
    const p = api.stkAnchor(W, H, box, fx, fy, 400, 400);
    assert.equal(p.x, W * fx, name + ' x');
    assert.equal(p.y, H * fy, name + ' y');
  });
});

test('renderFrame بيقص الستيكرز وشارة السعر على المنطقة الآمنة', () => {
  assert.match(html, /var stkBox=safeArea\(W,H,M\.platform\);/);
  /* كل ستيكر بياخد مكانه من stickerPlace اللي بتقص على المربع الآمن بحدود الرسم نفسها */
  assert.match(html, /function stickerPlace\(W,H,box,slots,padX,padY,occupied\)\{/);
  assert.match(html, /var pt=stickerPlace\(W,H,stkBox,stkSlotsOf\(kind\),padX,padY,occ\);/);
  assert.match(html, /var pad=STK_PAD\[kind\]\|\|STK_PAD\.badge,padX=pad\[0\]\*u,padY=pad\[1\]\*u;/);
  /* الرسم نفسه بيستخدم النقطة المقصوصة، وشارة السعر كمان */
  assert.match(html, /drawArrow\(B,pt\.x,pt\.y,/);
  assert.match(html, /drawStars\(ctx,pt\.x,pt\.y,/);
  assert.match(html, /pill\(ctx,W,H,M\.price,P_PRICE\.x,yPrice,/);
  assert.match(html, /drawRing\(ctx,rcx,yPrice,/);
  assert.match(html, /var pw,rcx=P_PRICE\.x,rrs=rs;/);
  /* كل نوع له نفس نسبه القديمة كأول مكان مرشح */
  assert.match(html, /if\(kind==='arrow'\)return \[\[\.5,\.14\],\[\.5,\.30\],\[\.5,\.07\]\];/);
  assert.match(html, /if\(kind==='price'\)return \[\[\.80,\.15\],\[\.20,\.15\]\];/);
});

test('الحلقة: إعادة كتابة المشهد الخامس بتحدّث الكلمة الكبيرة معاه', () => {
  assert.match(html, /function fixLoopTail\(s,scenes,tts,raw\)\{/);
  assert.match(html, /properties:\{scene5:str\(\),tts5:str\(\),word5:str\(\)\},required:\['scene5','tts5','word5'\]/);
  assert.match(html, /if\(w5&&shotWordAllowed\(w5\)&&sc5\.indexOf\(w5\)<0&&raw\)\{/);
  assert.match(html, /raw\.shot_words\[4\]=w5;/);
  assert.match(html, /var loopP=fixLoopTail\(s,scenes,tts,r\);/);
  assert.match(html, /ورجّع كمان word5:/);
});
