import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const runtime = fs.readFileSync(new URL('../src/runtime-enhancements.js', import.meta.url), 'utf8');

function slice(src, marker) {
  const i = src.indexOf(marker);
  assert.ok(i > -1, 'missing ' + marker);
  let d = 0;
  for (let k = src.indexOf('{', i); k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + marker);
}

const renderFrame = slice(html, 'function renderFrame(ctx,W,H,t,M,characterRenderer)');
const between = (a, b) => { const i = renderFrame.indexOf(a), j = renderFrame.indexOf(b); assert.ok(i > -1 && j > i, a + ' .. ' + b); return renderFrame.slice(i, j); };

test('the sticker is drawn whatever the character is set to', () => {
  const chars = between('var charSides={left:false,right:false};', 'if(lb.mascot){');
  assert.match(chars, /if\(M\.character==='wolfphoto'\)\{/, 'the Σ.W.C branch is gone');
  assert.match(chars, /else if\(M\.character==='wolf3d'\)\{/, 'the 3D branch is gone');
  assert.ok(!/if\(lb\.mascot\)/.test(chars), 'the sticker is still nested inside the character branches');
  /* the sticker block comes after both character branches, not inside them */
  assert.ok(renderFrame.indexOf('if(lb.mascot){') > renderFrame.indexOf("else if(M.character==='wolf3d'){"));
  /* and it draws with the real drawing call */
  assert.match(renderFrame, /\(window\.drawMascot\|\|drawMascot\)\(B,p,mx,mY,ms,t,right\)/);
});

test('the sticker keeps its place when no character takes its side', () => {
  assert.match(renderFrame, /var mscale=bothSides\?\.45:1;/);
  assert.match(renderFrame, /var mY=bothSides\?H\*\.10:H\*\.455;/);
  assert.match(renderFrame, /var ms=H\*\.30\/260\*\(lb\.msize\|\|100\)\/100\*mscale;/);
  assert.match(renderFrame, /mx=mside==='right'\?W\*\.84:W\*\.16;right=mside==='right';/);
});

test('a character on the sticker side moves the sticker to the free side', () => {
  assert.match(renderFrame, /var mside=right\?'right':'left';/);
  assert.match(renderFrame, /if\(charSides\[mside\]&&!charSides\[mside==='left'\?'right':'left'\]\)mside=mside==='left'\?'right':'left';/);
  assert.match(renderFrame, /var bothSides=charSides\.left&&charSides\.right;/);
  assert.match(renderFrame, /charSides\[pos\]=true;/, 'Σ.W.C does not report which side it took');
  assert.match(renderFrame, /charSides\[right\?'right':'left'\]=true;/, 'the 3D character does not report its side');
});

test('the character is prepared from its own setting, not from the sticker', () => {
  const i = html.indexOf("var prepareCharacter=mdl.character==='wolf3d'");
  assert.ok(i > -1, 'prepareCharacter changed shape');
  const j = html.indexOf('return prepareCharacter.then', i);
  const body = html.slice(i, j);
  assert.ok(!/lib\.mascot/.test(body), 'the character renderer is still gated on the sticker checkbox');
  assert.match(body, /mdl\.character==='wolfphoto'/);
});

test('a selected 3D character with no renderer still fails loudly', () => {
  assert.match(renderFrame, /if\(!characterRenderer\)throw new Error\('تعذر تحميل المجسم ثلاثي الأبعاد للشخصية، فالفيديو لم يبدأ\.'\);/);
  assert.ok(renderFrame.indexOf('if(!characterRenderer)throw') < renderFrame.indexOf('if(lb.mascot){'), 'the guard ended up inside the sticker block');
});

test('the sticker settings and the colour field survive a reload', () => {
  const block = slice(html, "(function(){\n  var IDS=['l-mascot'");
  for (const id of ['l-mascot', 'l-msize', 'l-mside', 'l-mshape', 'l-poseauto']) {
    assert.ok(block.includes("'" + id + "'"), id + ' is not persisted');
  }
  assert.match(block, /store\.get\('aff_lib',null\)/);
  assert.match(block, /store\.set\('aff_lib',o\)/);
  assert.match(block, /store\.get\('aff_colors',''\)/);
  assert.match(block, /store\.set\('aff_colors',colors\.value\)/);
  assert.match(block, /e\.checked=saved\[id\]===true/, 'a stale string must not switch the sticker on');
  assert.match(block, /e\.addEventListener\('change',save\);e\.addEventListener\('input',save\)/);
});

test('the sticker is still off by default for a fresh install', () => {
  assert.match(html, /<input type="checkbox" id="l-mascot"> إظهار الشخصية الكرتونية \(ستيكر\)/);
  assert.ok(!/id="l-mascot"[^>]*checked/.test(html), 'the sticker checkbox gained a default');
});

test('the renderFrame wrapper forwards the character renderer', () => {
  assert.match(runtime, /originalRenderFrame\.apply\(this,arguments\)/);
  assert.ok(!/originalRenderFrame\.call\(this,ctx,width,height,time,model\)/.test(runtime), 'the wrapper still drops the sixth argument');
});

test('the colour pill lifts the sticker only on its own side and covers its lower part', () => {
  /* the pill's position comes from one helper, used by the pill and by the sticker lift */
  assert.match(html, /function colorPillY\(W,H,cur,imgShape\)\{/);
  assert.equal((html.match(/colorPillY\(W,H,cur,M\.imgShape\)/g) || []).length, 2, 'the pill and the sticker lift must share one calculation');
  assert.ok(!/var by0=\(M\.imgShape==='top'\)/.test(html), 'the pill still recomputes its own y inline');
  assert.match(renderFrame, /if\(!bothSides&&colNameHere&&mside==='right'\)\{/);
  assert.match(renderFrame, /if\(feetY>pillY\)mY-=Math\.min\(H\*\.09,feetY-pillY\);/);
  assert.match(renderFrame, /var mascotDraw=\(window\.drawMascot!==drawMascot\)\?\.60:1;/);
  /* the pill is drawn after the sticker, so it covers it */
  assert.ok(renderFrame.indexOf('(window.drawMascot||drawMascot)(B,p,mx,mY,ms,t,right)') < renderFrame.indexOf('pill(ctx,W,H,colName,W*.78,by0'));
});

test('the lift never touches the no-character and the two-character layouts', () => {
  /* default y is still the old one, and the both-sides branch still pins its own y */
  assert.match(renderFrame, /var mY=bothSides\?H\*\.10:H\*\.455;/);
  assert.match(renderFrame, /if\(!bothSides&&colNameHere&&mside==='right'\)\{/);
  /* the raise is capped, so a tall pill cannot drag the sticker up the frame */
  assert.match(renderFrame, /Math\.min\(H\*\.09,/);
});
