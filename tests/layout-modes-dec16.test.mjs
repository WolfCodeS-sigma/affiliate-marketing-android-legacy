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
  assert.deepEqual(optVals('o-imgshape'), [['split', true], ['backdrop', false], ['immersive', false], ['card', false], ['center', false], ['top', false]]);
  assert.match(sel('o-imgshape'), /value="center">في نص الإطار — عرض كامل وصورة كاملة/);
  assert.match(sel('o-imgshape'), /value="top">أعلى الإطار — عرض كامل وصورة كاملة/);
});

test('#o-bg: two new options first (product-blur selected), old four kept', () => {
  assert.deepEqual(optVals('o-bg'), [['product-blur', true], ['studio-clean', false], ['waves', false], ['bubbles', false], ['rays', false], ['grid', false]]);
});

test('split: product zone is 92% x 44% from 3% to 47%, centred, ending above H*0.50', () => {
  const { api } = build();
  const log = draw(api, 'split');
  const tr = log.find((c) => c[0] === 'translate');
  near(tr[1], W / 2); near(tr[2], H * .03 + H * .44 / 2);
  assert.equal(api.SPLIT_BOX.w, .92); assert.equal(api.SPLIT_BOX.h, .44); assert.equal(api.SPLIT_BOX.top, .03);
  const bottom = H * .03 + H * .44; assert.ok(bottom < H * .5); near(bottom, H * .47);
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
  assert.equal(bg.width, Math.round(W * .92)); assert.equal(bg.height, Math.round(H * .44));
  assert.ok(bg.log.some((c) => c[0] === 'drawImage' && String(c[c.length - 2]).includes('blur(22px)')), 'blur(22px) used for the fill');
  assert.ok(bg.log.some((c) => c[0] === 'fillRect' && c[c.length - 1] === 'rgba(0,0,0,0.32)'), 'dark layer 0.32');
  const [, img, x, y, w, h] = draws[1];
  assert.equal(img, item.c);
  const bw = W * .92, bh = H * .44, k = Math.min(bw / 1000, bh / 500);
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

test('colour pill: split sits at H*0.445; every old shape keeps its old position', () => {
  const { api } = build();
  const it = mkItem(1000, 1000);
  near(api.colorPillY(W, H, it, 'split'), H * .445);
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
  assert.deepEqual(api.IMG_SHAPES, ['split', 'backdrop', 'immersive', 'card', 'center', 'top']);
  assert.deepEqual(api.BG_KINDS, ['product-blur', 'studio-clean', 'waves', 'bubbles', 'rays', 'grid']);
  assert.deepEqual(optVals('o-imgshape').map((x) => x[0]), api.IMG_SHAPES);
  assert.deepEqual(optVals('o-bg').map((x) => x[0]), api.BG_KINDS);
});
