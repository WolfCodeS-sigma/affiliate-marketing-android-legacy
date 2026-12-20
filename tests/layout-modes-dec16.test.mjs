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
const line = (re) => { const m = html.match(re); assert.ok(m, 'missing ' + re); return m[0]; };
const sel = (id) => { const i = html.indexOf('id="' + id + '"'); const j = html.indexOf('</select>', i); return html.slice(i, j); };
const optVals = (id) => [...sel(id).matchAll(/<option value="([^"]+)"( selected)?/g)].map((m) => [m[1], !!m[2]]);

/* recording canvas: logs each call so geometry can be asserted without a browser */
function mkCtx(log, opts = {}) {
  const st = [];
  const ctx = {
    _f: 'none', canvas: null,
    save() { st.push(this._f); }, restore() { this._f = st.pop(); },
    get filter() { return this._f; }, set filter(v) { if (opts.noFilter) return; this._f = v; },
  };
  for (const m of ['translate', 'scale', 'rotate', 'beginPath', 'moveTo', 'arcTo', 'closePath', 'fill', 'clip', 'rect', 'fillRect', 'drawImage', 'addColorStop']) {
    ctx[m] = (...a) => { log.push([m, ...a, ctx._f, ctx.fillStyle]); };
  }
  ctx.createLinearGradient = (...a) => { log.push(['linear', ...a]); return { addColorStop: (o, c) => log.push(['stop', o, c]) }; };
  ctx.createRadialGradient = (...a) => { log.push(['radial', ...a]); return { addColorStop: (o, c) => log.push(['stop', o, c]) }; };
  return ctx;
}
function mkDoc(canvases, opts) {
  return { createElement() { const log = []; const c = { width: 0, height: 0, log, getContext() { c.ctx = c.ctx || mkCtx(log, opts); return c.ctx; } }; canvases.push(c); return c; } };
}

function build(opts = {}) {
  const canvases = [];
  const src = [
    'function clampN(x,a,b){return x<a?a:(x>b?b:x)}',
    line(/var BIGWORD_CY=[^\n]*\n/), line(/var IMG_BOX_W=[^\n]*\n/), line(/var SPLIT_BOX=[^\n]*\n/), line(/var BACKDROP_BOX=[^\n]*\n/), line(/var TOP_BOX=[^\n]*\n/),
    line(/var IMMERSIVE_SCRIM=[^\n]*\n/), line(/var PRODUCT_BLUR_BG=[^\n]*\n/), line(/var SPLIT_PILL_Y=[^\n]*\n/),
    line(/var IMG_SHAPES=[^\n]*\n/), line(/var BG_KINDS=[^\n]*\n/), line(/var PATH_STYLE=[^\n]*\n/),
    'var BLUR_STORE=(typeof WeakMap!==\'undefined\')?new WeakMap():null;',
    grab('styleForPath'), line(/function rnd\(i\)\{var x=Math\.sin[^\n]*\n/), grab('blurFilterOk'), grab('blurCover'), grab('rrPath'), grab('drawContain'), grab('shotState'),
    line(/var KB_ZOOM=[^\n]*\n/), grab('kenBurnsAt'), 'var KB_ON=false,KB_T=0;', grab('kbApply'),
    grab('drawCardFull'), grab('drawCard'), grab('drawBg'), grab('colorPillY'),
    'return {drawCard,drawBg,colorPillY,styleForPath,blurCover,SPLIT_BOX,BACKDROP_BOX,TOP_BOX,IMMERSIVE_SCRIM,SPLIT_PILL_Y,BIGWORD_CY,IMG_SHAPES,BG_KINDS,PATH_STYLE};',
  ].join('\n');
  const api = new Function('document', src)(mkDoc(canvases, opts));
  return { api, canvases };
}
const W = 1080, H = 1920;
const mkItem = (w = 800, h = 1000) => ({ c: { width: w, height: h }, zoom: 1 });
const SH = { segs: [{ s: 0, e: 2, a: { fx: .5, fy: .5, sc: 1, mir: 0 }, b: { fx: .5, fy: .5, sc: 1, mir: 0 } }] };
const draw = (api, shape, item = mkItem()) => { const log = []; api.drawCard(mkCtx(log), W, H, item, SH, 1, 0, 1, shape, null); return log; };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, a + ' != ' + b);

test('#o-imgshape: six options in the requested order, split selected, old three untouched', () => {
  assert.deepEqual(optVals('o-imgshape'), [['split', true], ['backdrop', false], ['immersive', false], ['card', false], ['center', false], ['top', false], ['rows', false]]);
  assert.match(sel('o-imgshape'), /value="center">في نص الإطار — عرض كامل وصورة كاملة/);
  assert.match(sel('o-imgshape'), /value="top">أعلى الإطار — عرض كامل وصورة كاملة/);
});

test('#o-bg: two new options first (product-blur selected), old four kept', () => {
  assert.deepEqual(optVals('o-bg'), [['product-blur', true], ['studio-clean', false], ['waves', false], ['bubbles', false], ['rays', false], ['grid', false]]);
});

test('split: product zone is 92% x 41% from 3% to 44%, centred, clear gap above H*0.50', () => {
  const { api } = build();
  const log = draw(api, 'split');
  const tr = log.find((c) => c[0] === 'translate');
  near(tr[1], W / 2); near(tr[2], H * .03 + H * .41 / 2);
  assert.equal(api.SPLIT_BOX.w, .92); assert.equal(api.SPLIT_BOX.h, .41); assert.equal(api.SPLIT_BOX.top, .03);
  const bottom = H * .03 + H * .41; near(bottom, H * .44); assert.ok(H * .5 - bottom >= H * .05, 'visual gap of at least 5% of H above the big word');
  /* rounded rect with r = W*0.03 and a clip */
  const arcs = log.filter((c) => c[0] === 'arcTo'); assert.equal(arcs.length, 4); near(arcs[0][5], W * .03);
  assert.ok(log.some((c) => c[0] === 'clip'));
});

test('split: blurred cover fill (22px, 0.32 dark) first, then the whole image uncropped (contain)', () => {
  const { api, canvases } = build();
  const item = mkItem(1000, 500);
  const log = draw(api, 'split', item);
  const draws = log.filter((c) => c[0] === 'drawImage');
  assert.equal(draws.length, 2);
  const bg = canvases[0];
  assert.equal(bg.width, Math.round(W * .92)); assert.equal(bg.height, Math.round(H * .41));
  assert.ok(bg.log.some((c) => c[0] === 'drawImage' && String(c[c.length - 2]).includes('blur(22px)')), 'blur(22px) used for the fill');
  assert.ok(bg.log.some((c) => c[0] === 'fillRect' && c[c.length - 1] === 'rgba(0,0,0,0.32)'), 'dark layer 0.32');
  const [, img, x, y, w, h] = draws[1];
  assert.equal(img, item.c);
  const bw = W * .92, bh = H * .41, k = Math.min(bw / 1000, bh / 500);
  near(w, 1000 * k); near(h, 500 * k); assert.ok(w <= bw + 1e-6 && h <= bh + 1e-6, 'never cropped');
  near(x, -w / 2); near(y, -h / 2);
});

test('split without ctx.filter support still draws a blurred (downscaled) fill, not an error', () => {
  const { api, canvases } = build({ noFilter: true });
  const log = draw(api, 'split');
  assert.equal(log.filter((c) => c[0] === 'drawImage').length, 2);
  assert.ok(canvases.length >= 2, 'small helper canvas used for the fallback blur');
});

test('blur fill is cached per image and size: second frame makes no new canvas', () => {
  const { api, canvases } = build();
  const item = mkItem();
  draw(api, 'split', item); const n = canvases.length; draw(api, 'split', item); draw(api, 'split', item);
  assert.equal(canvases.length, n);
});

test('backdrop card: 90% x 68% box, centre y = H*0.45, full image with rounded corners', () => {
  const { api } = build();
  const item = mkItem(600, 1200);
  const log = draw(api, 'backdrop', item);
  const tr = log.find((c) => c[0] === 'translate'); near(tr[1], W / 2); near(tr[2], H * .45);
  const k = Math.min(W * .9 / 600, H * .68 / 1200);
  const img = log.find((c) => c[0] === 'drawImage'); near(img[4], 600 * k); near(img[5], 1200 * k);
  assert.ok(img[4] <= W * .9 + 1e-6 && img[5] <= H * .68 + 1e-6);
  near(log.filter((c) => c[0] === 'arcTo')[0][5], W * .03);
  assert.equal(api.BACKDROP_BOX.blur, 28); assert.equal(api.BACKDROP_BOX.dark, .45); assert.equal(api.BACKDROP_BOX.zoom, 1.08);
});

test('backdrop: renderFrame paints the full-frame blurred cover of the current image (blur 28, 1.08x, 0.45 dark)', () => {
  const rf = grab('renderFrame');
  assert.match(rf, /M\.imgShape==='backdrop'&&cur\.c\)\{var bdz=BACKDROP_BOX;ctx\.drawImage\(blurCover\(cur\.c,W,H,bdz\.blur,bdz\.zoom,bdz\.dark\),0,0,W,H\)\}/);
  const { api, canvases } = build();
  const item = mkItem(500, 500);
  api.blurCover(item.c, W, H, 28, 1.08, .45);
  const c = canvases[0];
  assert.equal(c.width, W); assert.equal(c.height, H);
  const d = c.log.find((x) => x[0] === 'drawImage');
  assert.ok(String(d[d.length - 2]).includes('blur(28px)'));
  const k = Math.max(W / 500, H / 500) * 1.08; assert.ok(d[4] >= 500 * k - 1, 'cover at 1.08x');
  assert.ok(c.log.some((x) => x[0] === 'fillRect' && x[x.length - 1] === 'rgba(0,0,0,0.45)'));
});

test('immersive: full-frame cover, no black edges at any shot zoom/pan, two scrim gradients', () => {
  const { api } = build();
  for (const [iw, ih] of [[1000, 1000], [600, 1200], [1600, 900]]) {
    for (const sc of [.9, 1, 1.15]) for (const [fx, fy] of [[0, 0], [.5, .5], [1, 1]]) {
      const sh = { segs: [{ s: 0, e: 2, a: { fx, fy, sc, mir: 0 }, b: { fx, fy, sc, mir: 0 } }] };
      const log = []; api.drawCard(mkCtx(log), W, H, mkItem(iw, ih), sh, 1, 0, 1, 'immersive', null);
      const d = log.find((c) => c[0] === 'drawImage');
      const [, , sx, sy, sw, shh, dx, dy, dw, dh] = d;
      assert.deepEqual([dx, dy, dw, dh], [0, 0, W, H]);
      assert.ok(sx >= -1e-6 && sy >= -1e-6 && sx + sw <= iw + 1e-6 && sy + shh <= ih + 1e-6, 'source rect inside the image');
      near(sw / shh, W / H, 1e-6);
    }
  }
  const log = draw(api, 'immersive');
  const lin = log.filter((c) => c[0] === 'linear');
  assert.equal(lin.length, 2);
  near(lin[0][2], 0); near(lin[0][4], H * .22); near(lin[1][2], H * .62); near(lin[1][4], H);
  const stops = log.filter((c) => c[0] === 'stop').map((c) => c[2]);
  assert.deepEqual(stops, ['rgba(0,0,0,0.42)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.68)']);
});

test('top (old mode) is fixed: top 3%, height 44%, identical for every image and every frame', () => {
  const { api } = build();
  const seen = new Set();
  for (const [iw, ih] of [[1000, 1000], [600, 1200], [1600, 900], [300, 300]]) {
    for (const ht of [null, H * .2, H * .45, H * .6]) {
      const log = []; api.drawCard(mkCtx(log), W, H, mkItem(iw, ih), SH, 1, 0, 1, 'top', ht);
      const tr = log.find((c) => c[0] === 'translate'); seen.add(tr[1] + ',' + tr[2]);
    }
  }
  assert.equal(seen.size, 1, 'card position never changes between shots');
  assert.equal([...seen][0], (W / 2) + ',' + (H * .03 + H * .44 / 2));
  assert.ok(H * .03 + H * .44 < H * .5, 'card ends above the centre word');
});

test('old shapes card and center are unchanged', () => {
  const { api } = build();
  const c = draw(api, 'card', { c: { width: 800, height: 1000 }, zoom: 1, cut: false });
  const ctr = c.find((x) => x[0] === 'translate'); near(ctr[2], H * .45);
  const m = draw(api, 'center', mkItem(1000, 1000));
  const mt = m.find((x) => x[0] === 'translate'); near(mt[2], H * .5);
  const bw = W - W * .06; near(m.find((x) => x[0] === 'drawImage')[4], bw);
});

test('colour pill: split sits at H*0.40, inside the card; every old shape keeps its old position', () => {
  const { api } = build();
  const it = mkItem(1000, 1000);
  near(api.colorPillY(W, H, it, 'split'), H * .40);
  assert.ok(api.colorPillY(W, H, it, 'split') < H * .03 + H * .41 && api.colorPillY(W, H, it, 'split') > H * .03, 'badge is inside the card');
  assert.ok(api.colorPillY(W, H, it, 'split') + H * .03 < H * .46, 'and far from the big word');
  near(api.colorPillY(W, H, it, 'card'), H * .60);
  near(api.colorPillY(W, H, it, 'center'), Math.min(Math.max(H * .5 + Math.min((W - W * .06), H * .8) / 2 + H * .07, H * .6), H * .78));
  near(api.colorPillY(W, H, it, 'immersive'), H * .60);
  near(api.colorPillY(W, H, it, 'backdrop'), H * .60);
  near(api.colorPillY(W, H, it, 'top'), H * .60);
});

test('price badge: split puts it at y = H*0.075, other shapes keep H*0.15', () => {
  const rf = grab('renderFrame');
  assert.match(rf, /var yPrice=\(M\.imgShape==='split'\)\?H\*SPLIT_PRICE_Y:H\*\.15;/);
  assert.match(html, /SPLIT_PRICE_Y=\.075/);
});

test('big word stays at the exact centre H*0.50 in every mode (it never reads imgShape)', () => {
  const { api } = build();
  assert.equal(api.BIGWORD_CY, .5);
  const rf = grab('renderFrame');
  const a = rf.indexOf('if(bigWord){'); const b = rf.indexOf('/* بِيل اسم اللون: عنصر مستقل', a);
  const blk = rf.slice(a, b);
  assert.ok(a > -1 && b > a);
  assert.ok(!/imgShape|SPLIT|BACKDROP|TOP_BOX/.test(blk), 'no shape input in the word block');
  assert.equal((blk.match(/W\/2,H\/2/g) || []).length, 4);
  assert.ok(!/H\/2[+-]/.test(blk.replace(/W\/2,H\/2/g, '')));
  /* every card above the centre line ends before it; full-frame/centred ones are image-only layers */
  for (const s of ['split', 'top']) assert.ok(api[s === 'split' ? 'SPLIT_BOX' : 'TOP_BOX'].top + api[s === 'split' ? 'SPLIT_BOX' : 'TOP_BOX'].h < .5);
});

test('product-blur background: blurred current shot (26px) + palette tint 0.48 using pal[1], then vignette', () => {
  const { api, canvases } = build();
  const log = []; const pal = ['#111', '#222', '#333']; const item = mkItem(640, 480);
  api.drawBg(mkCtx(log), W, H, 0, 'product-blur', pal, item);
  const bgc = canvases[0];
  assert.equal(bgc.width, W);
  assert.ok(bgc.log.some((c) => c[0] === 'drawImage' && String(c[c.length - 2]).includes('blur(26px)')));
  const tintIdx = bgc.log.findIndex((c) => c[0] === 'fillRect' && c[c.length - 1] === '#222');
  assert.ok(tintIdx > -1);
  const d = log.filter((c) => c[0] === 'drawImage'); assert.equal(d.length, 1); assert.equal(d[0][1], bgc);
  assert.ok(log.findIndex((c) => c[0] === 'radial') > log.findIndex((c) => c[0] === 'drawImage'), 'vignette after the image');
  /* follows the shots: a different image gives a different blurred canvas */
  api.drawBg(mkCtx([]), W, H, 0, 'product-blur', pal, mkItem(640, 480));
  assert.equal(canvases.length, 2);
});

test('product-blur with no image falls back to the plain gradient (no crash)', () => {
  const { api } = build(); const log = [];
  api.drawBg(mkCtx(log), W, H, 0, 'product-blur', ['#111', '#222', '#333'], null);
  assert.equal(log.filter((c) => c[0] === 'drawImage').length, 0);
});

test('studio-clean: soft radial glow + calm vertical gradient, static, no bubbles/lines', () => {
  const { api } = build(); const l1 = [], l2 = [];
  api.drawBg(mkCtx(l1), W, H, 0, 'studio-clean', ['#0a6a56', '#052e26', '#f5a524'], null);
  api.drawBg(mkCtx(l2), W, H, 7.3, 'studio-clean', ['#0a6a56', '#052e26', '#f5a524'], null);
  assert.equal(JSON.stringify(l1), JSON.stringify(l2), 'time-independent: loop seam stays pixel-identical');
  assert.ok(l1.some((c) => c[0] === 'radial'));
  assert.equal(l1.filter((c) => c[0] === 'linear').length, 2, 'base gradient + calm vertical gradient');
  assert.ok(!l1.some((c) => c[0] === 'moveTo' || c[0] === 'arcTo'), 'no lines or circles');
});

test('old backgrounds still branch exactly as before', () => {
  const body = grab('drawBg');
  for (const k of ['waves', 'bubbles', 'rays']) assert.match(body, new RegExp("kind==='" + k + "'"));
  assert.match(body, /strokeStyle=pal\[2\];ctx\.globalAlpha=\.22/);/* grid is still the final else */
  const { api } = build();
  for (const k of ['waves', 'bubbles', 'rays', 'grid']) assert.doesNotThrow(() => {
    const ctx = mkCtx([]); ctx.arc = () => {}; ctx.stroke = () => {}; ctx.lineTo = () => {};
    api.drawBg(ctx, W, H, 1, k, ['#111', '#222', '#333'], mkItem());
  });
});

/* ---- path auto-switch ---- */
function pathHarness(initialMode, initialPtype) {
  const els = { '#o-imgshape': { value: 'split', dispatchEvent() {} }, '#o-bg': { value: 'product-blur', dispatchEvent() {} } };
  const src = [
    line(/var PATH_STYLE=[^\n]*\n/), grab('styleForPath'),
    'var analysisMode=' + JSON.stringify(initialMode) + ',ptype=' + JSON.stringify(initialPtype) + ';',
    'function effPtype(mode){return mode===\'single\'?ptype:\'affiliate\'}',
    'var lastStylePath=null;', grab('applyPathStyle'),
    'return {applyPathStyle,set:function(m,p){analysisMode=m;ptype=p}};',
  ].join('\n');
  const h = new Function('$', 'Event', src)((s) => els[s], function () {});
  return { h, els };
}

test('furniture path auto-sets immersive + studio-clean (value of the selects)', () => {
  const { h, els } = pathHarness('single', 'general');
  h.applyPathStyle();
  assert.deepEqual([els['#o-imgshape'].value, els['#o-bg'].value], ['split', 'product-blur'], 'general leaves defaults alone');
  h.set('single', 'furniture'); h.applyPathStyle();
  assert.equal(els['#o-imgshape'].value, 'immersive'); assert.equal(els['#o-bg'].value, 'studio-clean');
});

test('affiliate and comparison paths auto-set split + product-blur', () => {
  const { h, els } = pathHarness('single', 'furniture');
  h.applyPathStyle(); assert.equal(els['#o-imgshape'].value, 'immersive');
  h.set('single', 'affiliate'); h.applyPathStyle();
  assert.deepEqual([els['#o-imgshape'].value, els['#o-bg'].value], ['split', 'product-blur']);
  h.set('single', 'furniture'); h.applyPathStyle();
  h.set('compare', 'furniture'); h.applyPathStyle(); /* comparison always counts as affiliate */
  assert.deepEqual([els['#o-imgshape'].value, els['#o-bg'].value], ['split', 'product-blur']);
});

test('manual choice is respected: re-applying the same path never overrides it', () => {
  const { h, els } = pathHarness('single', 'furniture');
  h.applyPathStyle();
  els['#o-imgshape'].value = 'card'; els['#o-bg'].value = 'waves'; /* user picks old ones by hand */
  h.applyPathStyle(); h.applyPathStyle(); h.set('single', 'furniture'); h.applyPathStyle();
  assert.equal(els['#o-imgshape'].value, 'card'); assert.equal(els['#o-bg'].value, 'waves');
  els['#o-imgshape'].value = 'backdrop'; els['#o-bg'].value = 'studio-clean';
  h.applyPathStyle(); assert.equal(els['#o-imgshape'].value, 'backdrop');
});

test('general and service paths leave the user selection alone', () => {
  const { h, els } = pathHarness('single', 'affiliate');
  h.applyPathStyle(); els['#o-imgshape'].value = 'top'; els['#o-bg'].value = 'rays';
  h.set('single', 'general'); h.applyPathStyle(); assert.equal(els['#o-imgshape'].value, 'top');
  h.set('single', 'service'); h.applyPathStyle(); assert.equal(els['#o-bg'].value, 'rays');
});

test('wiring: setPtype calls applyPathStyle and drawBg gets the current item', () => {
  assert.match(grab('setPtype'), /renderStickerSuggest\(\);\n  applyPathStyle\(\);/);
  assert.match(grab('renderFrame'), /drawBg\(ctx,W,H,t,M\.bg,pal,cur\);/);
  assert.match(html, /imgShape:\(\(\$\('#o-imgshape'\)\|\|\{\}\)\.value\)\|\|'card'/);/* fallback when the select is missing is still the old default */
});

test('every shape and background is selectable and handled', () => {
  const { api } = build();
  assert.deepEqual(api.IMG_SHAPES, ['split', 'backdrop', 'immersive', 'card', 'center', 'top', 'rows']);
  assert.deepEqual(api.BG_KINDS, ['product-blur', 'studio-clean', 'waves', 'bubbles', 'rays', 'grid']);
  assert.deepEqual(optVals('o-imgshape').map((x) => x[0]), api.IMG_SHAPES);
  assert.deepEqual(optVals('o-bg').map((x) => x[0]), api.BG_KINDS);
});

/* ---- split + wolfphoto/wolf3d: mascot goes to the lower half, 24px edge, top at 0.58H ---- */
function mascotApi() {
  const rf = grab('renderFrame');
  const a = rf.indexOf('var bothSides=charSides.left&&charSides.right;');
  const b = rf.indexOf("right=mside==='right';", a);
  const geometry = rf.slice(a, rf.indexOf('\n', b));
  return new Function([
    'function clampN(x,a,b){return x<a?a:(x>b?b:x)}',
    line(/var MASCOT_BOX_W=[^\n]*\n/), line(/var MASCOT_SPLIT_Y=[^\n]*\n/),
    'function mascotBox(W,H,msize,mside,charSides,stkBottom,imgShape,character){',
    '  var M={imgShape:imgShape,character:character},mx=0,right=mside==="right",lb={msize:msize},stkBox={bottom:stkBottom};',
    geometry,
    '  return {mx:mx,mY:mY,ms:ms,bodyW:mBodyW,edge:mEdge,bottom:mY+MASCOT_BOX_H*ms,right:mx+MASCOT_BOX_W*ms/2};',
    '}', 'return {mascotBox};',
  ].join('\n'))();
}
const NONE = { left: false, right: false };

test('split + wolfphoto/wolf3d: mascot top is at 0.58H, far right with the 24px edge, below the big word and the card', () => {
  const { mascotBox } = mascotApi();
  for (const ch of ['wolfphoto', 'wolf3d']) {
    for (const [w, h] of [[1080, 1920], [720, 1280], [1080, 1080]]) {
      const r = mascotBox(w, h, 100, 'right', NONE, h * .9, 'split', ch);
      near(r.mY, h * .58, 1e-6);
      near(r.right, w - 24 * (w / 1080), 1e-6);
      assert.ok(r.mY > h * .5 + h * .034, 'below the word');
      assert.ok(r.mY > h * .44, 'below the split card');
      assert.ok(r.bottom <= h, 'inside the frame');
    }
  }
});

test('split + character with both sides occupied: mascot no longer goes to the top strip', () => {
  const { mascotBox } = mascotApi();
  const both = { left: true, right: true };
  const r = mascotBox(1080, 1920, 100, 'right', both, 1920 * .9, 'split', 'wolfphoto');
  near(r.mY, 1920 * .58); assert.ok(r.mY > 1920 * .44);
  const old = mascotBox(1080, 1920, 100, 'right', both, 1920 * .9, 'card', 'wolfphoto');
  near(old.mY, 1920 * .10);
});

test('every other shape (and split without a wolf character) keeps the old mascot position', () => {
  const { mascotBox } = mascotApi();
  for (const shape of ['card', 'center', 'top', 'backdrop', 'immersive']) for (const ch of ['wolfphoto', 'wolf3d', 'none']) {
    const r = mascotBox(1080, 1920, 100, 'right', NONE, 1920 * .9, shape, ch);
    near(r.mY, Math.max(1920 * .5, 1920 * .9 - 260 * r.ms - r.edge));
  }
  for (const ch of ['none', 'cartoon']) {
    const r = mascotBox(1080, 1920, 100, 'right', NONE, 1920 * .9, 'split', ch);
    near(r.mY, Math.max(1920 * .5, 1920 * .9 - 260 * r.ms - r.edge));
  }
  const b = mascotBox(1080, 1920, 100, 'right', { left: true, right: true }, 1920 * .9, 'top', 'wolf3d');
  near(b.mY, 1920 * .10);
});

/* ---- loop: last frame (t=duration) equals first frame (t=0), 0 pixels, in real Chrome on the real renderFrame ----
   بيعمل نسخة مؤقتة من MASTER_APP.html بتكشف الدوال الداخلية (الملف الأصلي ما بيتلمسش) ويرندر بنفس مسار التصدير.
   لو مفيش Chrome على الجهاز الاختبار بيتخطى (CI بتاع GitHub فيه google-chrome). */
import { spawnSync } from 'node:child_process';
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));

test('loop: first frame (t=0) and last frame (t=duration) are identical to the pixel for every new mode and background', { skip: CHROME ? false : 'no Chrome on this machine' }, () => {
  const root = new URL('..', import.meta.url).pathname;
  const appCopy = root + '_loop_app_probe.html', probe = root + '_loop_probe.html';
  const anchor = 'window.renderFrame=renderFrame;window.pill=pill;\n\n})();';
  assert.equal(html.split(anchor).length - 1, 1, 'export anchor present once');
  fs.writeFileSync(appCopy, html.replace(anchor, 'window.renderFrame=renderFrame;window.pill=pill;\nwindow.__dbg={getModel:getModel,vModel:vModel,IMGS:IMGS,renderFrameTimed:renderFrameTimed};\n\n})();'));
  fs.writeFileSync(probe, `<!doctype html><meta charset="utf-8"><pre id="out">pending</pre><iframe id="f" src="_loop_app_probe.html" style="width:480px;height:900px"></iframe>
<script>
var out={errors:[],rows:[]};var f=document.getElementById('f');
f.onload=function(){var w=f.contentWindow;setTimeout(function(){try{
 var D=w.__dbg;if(!D)throw new Error('no dbg');
 function img(a,b){var c=document.createElement('canvas');c.width=600;c.height=800;var g=c.getContext('2d'),gr=g.createLinearGradient(0,0,600,800);gr.addColorStop(0,a);gr.addColorStop(1,b);g.fillStyle=gr;g.fillRect(0,0,600,800);g.fillStyle='rgba(255,255,255,.3)';g.fillRect(80,100,300,300);return c}
 if(!D.IMGS.length){D.IMGS.push({c:img('#c0392b','#e67e22'),gen:false,fit:'product'});D.IMGS.push({c:img('#16a085','#2c3e50'),gen:false,fit:'product'});D.IMGS.push({c:img('#8e44ad','#2980b9'),gen:false,fit:'product'})}
 var W=270,H=480;
 function data(mdl,t){var c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d');D.renderFrameTimed(x,W,H,t,mdl,null);return x.getImageData(0,0,W,H).data}
 function diff(a,b){var n=0;for(var i=0;i<a.length;i+=4){if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])n++}return n}
 var shapes=['split','backdrop','immersive'],bgs=['product-blur','studio-clean'];
 shapes.forEach(function(sh){bgs.forEach(function(bg){
  var m=D.vModel(null),mdl=D.getModel(null,m,{seed:1});mdl.imgShape=sh;mdl.bg=bg;mdl.seamCv=null;
  var f0=data(mdl,0),f0b=data(mdl,0),end=data(mdl,mdl.total),near=data(mdl,mdl.total-.1),mid=data(mdl,mdl.total/2);
  out.rows.push({shape:sh,bg:bg,total:mdl.total,seam:!!mdl.seamCv,startTwice:diff(f0,f0b),endVsStart:diff(end,f0),nearVsStart:diff(near,f0),midVsStart:diff(mid,f0)});
 })});
}catch(e){out.errors.push(String(e&&e.stack||e))}
 document.getElementById('out').textContent=JSON.stringify(out)},2500)};
</script>`);
  try {
    const r = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--allow-file-access-from-files', '--virtual-time-budget=40000', '--dump-dom', 'file://' + probe], { encoding: 'utf8', timeout: 100000, maxBuffer: 64 * 1024 * 1024 });
    const m = /<pre id="out">([\s\S]*?)<\/pre>/.exec(r.stdout || '');
    assert.ok(m, 'probe produced output');
    const out = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
    assert.deepEqual(out.errors, []);
    assert.equal(out.rows.length, 6);
    for (const row of out.rows) {
      const tag = row.shape + '+' + row.bg;
      assert.ok(row.seam, tag + ': seam frame captured');
      assert.equal(row.startTwice, 0, tag + ': rendering t=0 twice is deterministic');
      assert.equal(row.endVsStart, 0, tag + ': last frame differs from first by 0 pixels');
      assert.ok(row.nearVsStart > 0 && row.midVsStart > 0, tag + ': the check is not vacuous (frames before the end differ)');
    }
  } finally {
    for (const f of [appCopy, probe]) try { fs.unlinkSync(f); } catch (e) { /* already gone */ }
  }
});

/* ---- the real page: boots without a script error and the path buttons drive the two selects ---- */
test('real page in Chrome: no uncaught error at boot, defaults, path auto-switch and manual choice respected', { skip: CHROME ? false : 'no Chrome on this machine' }, () => {
  const root = new URL('..', import.meta.url).pathname;
  const probe = root + '_boot_probe.html';
  fs.writeFileSync(probe, `<!doctype html><meta charset="utf-8"><pre id="out">pending</pre><iframe id="f" src="MASTER_APP.html" style="width:480px;height:900px"></iframe>
<script>
var out={errors:[]};var f=document.getElementById('f');
f.onload=function(){var w=f.contentWindow,d=w.document;setTimeout(function(){try{
 function v(id){return d.getElementById(id).value}
 function click(sel){d.querySelector(sel).click()}
 function set(id,val){var e=d.getElementById(id);e.value=val;e.dispatchEvent(new w.Event('input',{bubbles:true}));e.dispatchEvent(new w.Event('change',{bubbles:true}))}
 out.booted=typeof w.renderFrame==='function';
 out.start=[v('o-imgshape'),v('o-bg')];
 click('#analysis-mode button[data-analysis-mode="single"]');
 click('#ptype button[data-ptype="furniture"]');out.furniture=[v('o-imgshape'),v('o-bg')];
 click('#ptype button[data-ptype="affiliate"]');out.affiliate=[v('o-imgshape'),v('o-bg')];
 set('o-imgshape','card');set('o-bg','waves');click('#ptype button[data-ptype="affiliate"]');out.manualKept=[v('o-imgshape'),v('o-bg')];
 click('#ptype button[data-ptype="general"]');out.general=[v('o-imgshape'),v('o-bg')];
 click('#ptype button[data-ptype="furniture"]');out.furniture2=[v('o-imgshape'),v('o-bg')];
 set('o-imgshape','backdrop');click('#analysis-mode button[data-analysis-mode="compare"]');out.compare=[v('o-imgshape'),v('o-bg')];
}catch(e){out.errors.push(String(e&&e.stack||e))}
 document.getElementById('out').textContent=JSON.stringify(out)},2500)};
</script>`);
  try {
    const r = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--allow-file-access-from-files', '--virtual-time-budget=30000', '--enable-logging=stderr', '--v=0', '--dump-dom', 'file://' + probe], { encoding: 'utf8', timeout: 100000, maxBuffer: 64 * 1024 * 1024 });
    const uncaught = (r.stderr || '').split('\n').filter((l) => /CONSOLE.*Uncaught/.test(l));
    assert.deepEqual(uncaught, [], 'no uncaught script error while the page boots');
    const m = /<pre id="out">([\s\S]*?)<\/pre>/.exec(r.stdout || '');
    assert.ok(m, 'probe produced output');
    const out = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
    assert.deepEqual(out.errors, []);
    assert.equal(out.booted, true);
    assert.deepEqual(out.start, ['split', 'product-blur']);
    assert.deepEqual(out.furniture, ['immersive', 'studio-clean']);
    assert.deepEqual(out.affiliate, ['split', 'product-blur']);
    assert.deepEqual(out.manualKept, ['card', 'waves'], 're-clicking the same path never overrides the manual choice');
    assert.deepEqual(out.general, ['card', 'waves'], 'general path leaves the selects alone');
    assert.deepEqual(out.furniture2, ['immersive', 'studio-clean']);
    assert.deepEqual(out.compare, ['split', 'product-blur'], 'comparison counts as affiliate');
  } finally { try { fs.unlinkSync(probe); } catch (e) { /* gone */ } }
});

/* ٤) الكولاج ممنوع في وضع العرض اللي بيغطي الكادر (immersive) — ١٧ ديسمبر ٢٠٢٦ */
test('الكولاج ممنوع في immersive ومتاح في باقي الأوضاع', () => {
  const api = new Function([
    'var COLLAGE_BLOCKED_SHAPES=["immersive","split","backdrop"];',
    grab('collageAllowed'),
    'function collageItemsStub(items,shape){if(!collageAllowed(shape))return "blocked";return "collage"}',
    'return {collageAllowed,collageItemsStub};',
  ].join('\n'))();
  /* ١٧ ديسمبر: الكولاج ممنوع في immersive وsplit وbackdrop (قرار المستخدم: الكارت المائل كان كولاج صورتين) */
  ['immersive', 'split', 'backdrop'].forEach((s) => assert.equal(api.collageAllowed(s), false, s));
  ['card', 'center', 'top'].forEach((s) => assert.equal(api.collageAllowed(s), true, s));
  assert.equal(api.collageAllowed(undefined), true);
  /* الدالة الحقيقية بترجع الصور زي ما هي بدون كولاج في immersive */
  const items = [{ id: 'a', c: { width: 800, height: 1000 } }, { id: 'b', c: { width: 800, height: 1000 } }];
  const real = new Function('var COLLAGE_BLOCKED_SHAPES=["immersive","split","backdrop"];' + grab('collageAllowed') + grab('collageItems')
    + '\nreturn collageItems;')();
  ['immersive', 'split', 'backdrop'].forEach((sh) => assert.equal(real(items, sh).length, 2, 'مفيش صورة كولاج مضافة في ' + sh));
  assert.match(html, /var vItems=collageItems\(IMGS,\(\(\$\('#o-imgshape'\)\|\|\{\}\)\.value\)\|\|'card'\);/);
  assert.match(html, /function collageItems\(items,shape\)\{/);
});
