import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const runtime = fs.readFileSync(new URL('../src/runtime-enhancements.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
/* CHARACTER_001_BODY_POSES بتاعة شخصية 001 القديمة ومالهاش علاقة بالشخصية الـ3D في الفيديو */
const renderer = runtime.slice(runtime.indexOf('window.WolfGlbVideoRenderer='), runtime.indexOf('if(document.readyState'));

test('the code-pose system is gone from the 3D renderer', () => {
  assert.ok(!/POSES/.test(renderer), 'POSES is still in the renderer');
  assert.ok(!/setPose/.test(renderer), 'setPose is still exposed');
  assert.ok(!/poseMode/.test(renderer), 'poseMode is still there');
  assert.ok(!/applyPoseFrame|poseTargets/.test(renderer), 'the pose frame code is still there');
  assert.ok(!/poseNames/.test(renderer), 'the renderer still advertises pose names');
});

test('the poses the user dropped are not wired to anything', () => {
  for (const pose of ['thumbs', 'pointin', 'pointl']) {
    assert.ok(!new RegExp("'" + pose + "'").test(html), `the app still references the ${pose} pose`);
  }
  assert.ok(!/GLB_ROLE_POSE/.test(html), 'GLB_ROLE_POSE is back');
});

test('the renderer keeps what the video path still needs', () => {
  for (const api of ['setFace', 'setMotion', 'setGaze', 'setMirror', 'setTransform', 'renderAt', 'boneWorld', 'resetMixerClock']) {
    assert.ok(new RegExp(api + ':').test(renderer), `the renderer lost ${api}`);
  }
});
