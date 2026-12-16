import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* البند ٣ من دفعة ١٦ ديسمبر ٢٠٢٦: منع تراكم الستيكرز — عنصر واحد بالكتير في المشهد،
   و٣ ستيكرز ذكية في الفيديو كله، ومنع التصادم، وقص على المربع الآمن. */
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
  grab('clampN'), grab('safeArea'), grab('stkAnchor'),
  grab('rectOf'), grab('rectHit'), grab('rectsHit'), grab('stickerPlace'),
].join('\n') + '\nreturn {safeArea:safeArea,stkAnchor:stkAnchor,rectOf:rectOf,rectHit:rectHit,rectsHit:rectsHit,stickerPlace:stickerPlace};')();

const STK_PAD = new Function(html.match(/var STK_PAD=\{[^\n]*\n/)[0] + '\nreturn STK_PAD;')();
const W = 1080, H = 1920, u = W / 720;
const box = api.safeArea(W, H, 'tt');

test('منع التصادم: الستيكر ما بيترسمش فوق مستطيل مشغول', () => {
  const pad = STK_PAD.badge;
  /* الشخصية واخدة النص الشمال من الكادر */
  const occupied = [api.rectOf(W * .2, H * .25, W * .3, H * .4)];
  const p = api.stickerPlace(W, H, box, [[.18, .10], [.82, .10], [.18, .26]], pad[0] * u, pad[1] * u, occupied);
  const r = api.rectOf(p.x, p.y, pad[0] * u * 2, pad[1] * u * 2);
  assert.equal(api.rectsHit(r, occupied), false, 'الستيكر اتقعد فوق الشخصية');
  /* والمكان البديل اللي اتاخد هو التاني في القايمة (الناحية التانية) */
  assert.ok(p.x > W / 2, 'انتقل للناحية الفاضية: ' + p.x.toFixed(0));
});

test('لما كل الأماكن مشغولة بيرجع للمكان الافتراضي بدل ما يختفي', () => {
  const pad = STK_PAD.badge;
  const occupied = [api.rectOf(W / 2, H / 2, W * 2, H * 2)];
  const p = api.stickerPlace(W, H, box, [[.18, .10], [.82, .10]], pad[0] * u, pad[1] * u, occupied);
  assert.ok(p && isFinite(p.x) && isFinite(p.y));
});

test('القص على المربع الآمن: x = clamp(x, safeLeft, safeRight − عرض الستيكر)', () => {
  const pad = STK_PAD.badge;
  /* مكان افتراضي بره المربع من الشمال، والقايمة فيها مكان واحد بس */
  const p = api.stickerPlace(W, H, box, [[0, .1]], pad[0] * u, pad[1] * u, []);
  assert.ok(p.x - pad[0] * u >= box.left - 1e-6, 'شمال: ' + (p.x - pad[0] * u) + ' < ' + box.left);
  const q = api.stickerPlace(W, H, box, [[1, .1]], pad[0] * u, pad[1] * u, []);
  assert.ok(q.x + pad[0] * u <= box.right + 1e-6, 'يمين: ' + (q.x + pad[0] * u) + ' > ' + box.right);
});

test('مستطيلان متلاصقان من غير تداخل مش بيتصادموا', () => {
  const a = api.rectOf(0, 0, 10, 10), b = api.rectOf(10, 0, 10, 10);
  assert.equal(api.rectHit(a, b), false);
  const c = api.rectOf(9.9, 0, 10, 10);
  assert.equal(api.rectHit(a, c), true);
});

test('renderFrame بيرسم الستيكر بعد الشخصية والماسكوت وبيسجّل حدودهم في المشغول', () => {
  const rf = grab('renderFrame');
  const mascot = rf.indexOf('(window.drawMascot||drawMascot)(B,p,mx,mY,ms,t,right)');
  const sticker = rf.indexOf('function stkAt(kind,alpha,prog,t0)');
  assert.ok(mascot > -1 && sticker > mascot, 'الستيكر بعد الماسكوت');
  assert.match(rf, /mascotRect=rectOf\(mx,mY\+MASCOT_BOX_H\*ms\/2,Math\.max\(mBodyW,mHalf\*2\),MASCOT_BOX_H\*ms\);/);
  assert.match(rf, /occ\.push\(mascotRect\);/);
  assert.match(rf, /occ\.push\(rectOf\(mx,g3Top\+characterHeight\/2,characterWidth,characterHeight\)\);/);
  assert.match(rf, /occ\.push\(rectOf\(wpX,wpBottom-wpHeight\/2,wpHeight\*\.75,wpHeight\)\);/);
  assert.match(rf, /occ\.push\(rectOf\(P_PRICE\.x,yPrice,STK_PAD\.price\[0\]\*u\*2,STK_PAD\.price\[1\]\*u\*2\)\);/);
  assert.match(rf, /var pt=stickerPlace\(W,H,stkBox,stkSlotsOf\(kind\),padX,padY,occ\);/);
  assert.match(rf, /occ\.push\(rectOf\(pt\.x,pt\.y,padX\*2,padY\*2\)\);/);
});

test('مفيش ستيكر بيترسم في نفس اللحظة مع ستيكر تاني', () => {
  /* الرسم بيستخدم عنصر نشط واحد من stickerAt، والحلقة مش ستيكر مستقل */
  const rf = grab('renderFrame');
  assert.match(rf, /var stkPlan=fixedMode\?null:stickerPlan\(M\),stkCur=fixedMode\?null:stickerAt\(stkPlan,t\);/);
  assert.match(rf, /\}else if\(stkCur\)\{/);
  assert.match(rf, /if\(kind==='ring'\)return;/);
});
