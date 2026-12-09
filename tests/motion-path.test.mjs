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
const pv3D = slice(html, 'function pv3D(t)');
const setMotion = slice(runtime, 'setMotion:function(name)');

test('the export path drives the body from the GLB clip, not from code poses', () => {
  const threeD = renderFrame.slice(renderFrame.indexOf("else if(M.character==='wolf3d'){"));
  assert.ok(!/setPose/.test(threeD), 'renderFrame still calls setPose: the mixer gets stopped every frame');
  assert.ok(!/glbPoseAt/.test(threeD), 'renderFrame still asks the old pose map for a body pose');
  assert.match(threeD, /window\.WolfGlbStage\.frame\(characterRenderer,/, 'renderFrame does not render through the shared stage');
});

test('the live preview renders through the same stage as the export', () => {
  assert.ok(!/setPose/.test(pv3D), 'pv3D still calls setPose, so preview and export diverge');
  assert.match(pv3D, /window\.WolfGlbStage\.frame\(r,/, 'pv3D does not render through the shared stage');
});

test('the shared stage applies face, motion, gaze, mirror and transform before rendering', () => {
  const stage = slice(runtime, 'frame:function(renderer,o)');
  const order = ['renderer.setFace(', 'renderer.setMotion(', 'renderer.setGaze(', 'renderer.setMirror(', 'renderer.setTransform(', 'renderer.renderAt('].map((k) => stage.indexOf(k));
  assert.ok(order.every((v) => v > -1), 'the stage skips one of the steps: ' + order.join(','));
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'the stage calls the steps out of order');
});

test('switching the body clip never stops the mixer and never touches the face action', () => {
  assert.ok(!/stopAllAction/.test(setMotion), 'setMotion stops every action, which kills the mouth motion');
  assert.match(setMotion, /crossFadeTo\(next,MOTION_FADE,false\)/, 'the body clip is not crossfaded');
  assert.match(setMotion, /if\(faceAction&&!faceAction\.isRunning\(\)\)faceAction\.play\(\)/, 'setMotion does not keep the face clip running');
  assert.match(setMotion, /poseMode=false/, 'setMotion leaves the old pose mode on, so the mixer would never update');
  assert.match(runtime, /var MOTION_FADE = \.7;/, 'the crossfade duration changed without being reported');
});

test('an unknown or unbindable clip is refused instead of freezing the character', () => {
  assert.match(setMotion, /if\(!clip\|\|characterClipBindings\(clip,root\)<=0\)return false;/, 'setMotion accepts a clip that is not bound to the skeleton');
});

test('the face clip is a separate action from the body action', () => {
  assert.match(runtime, /bodyAction=mixer\.clipAction\(pickedVideo\);bodyAction\.play\(\);/, 'the body action is not kept');
  assert.match(runtime, /faceAction=mixer\.clipAction\(faceClipVideo\);faceAction\.play\(\)/, 'the face action is not kept separately');
});
