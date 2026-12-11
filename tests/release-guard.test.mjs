import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const wf = fs.readFileSync(new URL('../.github/workflows/build-apk.yml', import.meta.url), 'utf8');

function jobBlock(name) {
  const i = wf.indexOf('  ' + name + ':');
  assert.ok(i > -1, 'missing job ' + name);
  const rest = wf.slice(i);
  const next = rest.slice(1).search(/\n  [a-zA-Z0-9_-]+:\n/);
  return next === -1 ? rest : rest.slice(0, next + 1);
}

const release = jobBlock('build-release-apk');

test('7: جوب التوقيع بيشتغل على main بس', () => {
  assert.match(release, /if: \(github\.event_name == 'push' \|\| github\.event_name == 'workflow_dispatch'\) && github\.ref == 'refs\/heads\/main'/);
  assert.equal(/github\.event_name != 'pull_request'/.test(release), false);
});

test('7: الجوب مربوط بـenvironment محمي اسمه release', () => {
  assert.match(release, /^\s+environment: release$/m);
});

test('7: الـenvironment بيتحقق قبل أي خطوة بتقرا أسرار التوقيع', () => {
  const envAt = release.indexOf('environment: release');
  const secretAt = release.indexOf('KEYSTORE_BASE64_A');
  assert.ok(envAt > -1 && secretAt > -1);
  assert.ok(envAt < secretAt, 'environment لازم يبقى قبل قراءة الأسرار');
});

test('7: خطوة الأسرار لسه بتفشل لو أي سر ناقص (مفيش رجوع لتوقيع Debug)', () => {
  assert.match(release, /WOLF_RELEASE_SIGNING_REQUIRED/);
});

test('7: جوب الـdebug ما اتغيرش — لسه بيشتغل على PR', () => {
  const debug = jobBlock('build-debug-apk');
  assert.equal(/environment:/.test(debug), false);
  assert.equal(/if:/.test(debug), false);
});
