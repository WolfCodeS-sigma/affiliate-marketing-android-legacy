import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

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

const mapSrc = html.match(/var ROLE_MOTION=(\{[^}]*\});/);
assert.ok(mapSrc, 'ROLE_MOTION is gone');
const ROLE_MOTION = JSON.parse(mapSrc[1].replace(/([a-zA-Z_]+):/g, '"$1":').replace(/'/g, '"'));

test('each scene role maps to the clip the user approved', () => {
  const approved = {
    hook: 'Walk',
    problem: 'Shrugging',
    features: 'Looking Around',
    benefit: 'ShrugThenLook',
    quality: 'Idle',
    price: 'Run',
    cta: 'ShrugThenLook'
  };
  for (const [role, clip] of Object.entries(approved)) {
    assert.equal(ROLE_MOTION[role], clip, `role ${role} does not map to ${clip}`);
  }
});

test('every role the expression table knows has a motion', () => {
  const exprRow = html.match(/var ROLE_EXPR=\{([^}]*)\};/);
  assert.ok(exprRow, 'ROLE_EXPR is gone');
  const roles = [...exprRow[1].matchAll(/([a-zA-Z_]+):/g)].map((m) => m[1]);
  for (const role of roles) assert.ok(ROLE_MOTION[role], `role ${role} has an expression but no motion`);
});

test('the motion changes from scene to scene, so the video is not one motion throughout', () => {
  const sequence = ['hook', 'problem', 'features', 'benefit', 'quality', 'price', 'cta'].map((r) => ROLE_MOTION[r]);
  assert.ok(new Set(sequence).size >= 3, 'the approved mapping gives fewer than three different motions');
});

test('the export and the preview pick the motion from the scene role', () => {
  assert.match(html, /window\.WolfGlbStage\.frame\(characterRenderer,\{t:t,face:gFace,motion:glbMotionAt\(M,t,sc\)/, 'renderFrame does not pass a motion');
  assert.match(html, /window\.WolfGlbStage\.frame\(r,\{t:t,face:\{[^}]*\},motion:glbMotionAt\(M,t,sc\)/, 'pv3D does not pass a motion');
});

test('the role comes from the same sentence bounds as the expression', () => {
  const fn = slice(html, 'function glbMotionAt(mdl,t,sc)');
  assert.match(fn, /sceneRoleOf\(ov\[sc\]/, 'the motion no longer uses sceneRoleOf');
  assert.match(fn, /ROLE_MOTION\[role\]\|\|'Idle'/, 'unknown roles do not fall back to Idle');
});

test('the old code-pose mapping is gone from the character path', () => {
  assert.ok(!/GLB_ROLE_POSE/.test(html), 'GLB_ROLE_POSE is still in the app');
  assert.ok(!/glbPoseAt/.test(html), 'glbPoseAt is still in the app');
  assert.ok(!/'thumbs'/.test(html.slice(html.indexOf('var ROLE_MOTION='), html.indexOf('var ROLE_MOTION=') + 400)), 'the CTA still points at the thumbs pose');
});

/* الاختيار الحقيقي: نفس الدالة اللي التصدير بيندهها (glbMotionAt ← sceneRoleOf) على نص مشاهد حقيقي.
   من غير ده، الاختبار اللي فوق بيتأكد من الخريطة بس، مش إن الجملة بتوصل للحركة الصح. */
import vm from 'node:vm';

/* بناخد الأجزاء اللي محتاجينها بس (الخريطة + الدالتين)، لأن بينهم في الملف كود تاني
   بيعمل حاجات على window ومش لازم يشتغل هنا. */
function block(marker) {
  const i = html.indexOf(marker);
  assert.ok(i > -1, 'missing ' + marker);
  let d = 0, end = -1;
  for (let k = html.indexOf('{', i); k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) { end = k + 1; break; } }
  }
  assert.ok(end > i, 'unbalanced ' + marker);
  return html.slice(i, end);
}
const logic = (() => {
  const src = [block('var ROLE_CUES='), html.match(/var ROLE_MOTION=\{[^}]*\};/)[0],
    block('function sceneRoleOf('), block('function glbMotionAt(')].join('\n');
  const ctx = { out: null };
  vm.createContext(ctx);
  vm.runInContext(src + '\nout={sceneRoleOf:sceneRoleOf,glbMotionAt:glbMotionAt,ROLE_CUES:ROLE_CUES};', ctx);
  return ctx.out;
})();

function pick(sentences) {
  const mdl = { ov: sentences, bounds: sentences.map((_, i) => i), total: sentences.length };
  return sentences.map((_, sc) => logic.glbMotionAt(mdl, 0.5, sc));
}

test('the opening sentence of the video plays Walk', () => {
  const [first] = pick(['جديد في السوق وترند جداً', 'السعر ١٧٥٠ جنيه', 'اطلب من اللينك']);
  assert.equal(logic.sceneRoleOf('جديد في السوق وترند جداً', 0, 3), 'hook', 'the first sentence is not read as a hook');
  assert.equal(first, 'Walk', 'the hook scene does not play Walk');
});

test('the price sentence plays Run', () => {
  const roles = ['جديد في السوق وترند جداً', 'السعر ١٧٥٠ جنيه', 'اطلب من اللينك'];
  assert.equal(logic.sceneRoleOf('السعر ١٧٥٠ جنيه', 1, 3), 'price', 'the price sentence is not read as price');
  assert.deepEqual(pick(roles), ['Walk', 'Run', 'ShrugThenLook'], 'hook/price/cta do not map to Walk/Run/ShrugThenLook');
});

test('Walk and Run are reachable from the role cues, not only from a manual pick', () => {
  const clips = new Set(['hook', 'problem', 'features', 'benefit', 'quality', 'price', 'cta', 'social', 'shipping', 'urgency'].map((r) => ROLE_MOTION[r]));
  assert.ok(clips.has('Walk'), 'no scene role plays Walk');
  assert.ok(clips.has('Run'), 'no scene role plays Run');
});
