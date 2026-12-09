import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const runtime = fs.readFileSync(new URL('../src/runtime-enhancements.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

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

const renderAt = slice(runtime, 'renderAt:function(seconds)');
const setMotion = slice(runtime, 'setMotion:function(name)');

test('the mouth is applied after the mixer on every frame, so no motion can stop it', () => {
  const mixerAt = renderAt.indexOf('mixer.update(delta)');
  const faceAt = renderAt.indexOf('applyFace(faceState)');
  assert.ok(mixerAt > -1, 'renderAt does not update the mixer');
  assert.ok(faceAt > mixerAt, 'applyFace runs before the mixer, so the face clip would overwrite the mouth');
  assert.equal(renderAt.indexOf('applyFace(faceState)'), renderAt.lastIndexOf('applyFace(faceState)'), 'applyFace is called more than once');
  assert.match(renderAt, /if\(poseMode\)\{[^]*?\}else if\(mixer\)\{[^]*?\}\s*\/\*[^]*?\*\/\s*applyFace\(faceState\);/, 'applyFace is not unconditional after both branches');
});

test('the face clip is its own action and switching the body clip re-arms it', () => {
  assert.match(setMotion, /if\(faceAction&&!faceAction\.isRunning\(\)\)faceAction\.play\(\)/, 'setMotion does not re-arm the face clip');
  assert.ok(!/faceAction[^;]*stop\(/.test(setMotion), 'setMotion stops the face action');
});

test('every rendered frame passes a face state to the stage', () => {
  assert.match(html, /window\.WolfGlbStage\.frame\(characterRenderer,\{t:t,face:gFace,/, 'renderFrame does not pass the face');
  assert.match(html, /window\.WolfGlbStage\.frame\(r,\{t:t,face:\{mouth:f\.mouth,/, 'pv3D does not pass the face');
  const stage = slice(runtime, 'frame:function(renderer,o)');
  assert.match(stage, /renderer\.setFace\(o\.face\|\|null\)/, 'the stage skips the face');
});

test('the mouth comes from the voice/caption track, not from the motion', () => {
  assert.match(html, /var gFace=M\.faceAt\?M\.faceAt\(t\):null;/, 'renderFrame no longer reads the face timeline');
  assert.ok(!/motion[^;]*faceAt/.test(html), 'the face timeline is being tied to the motion');
});
