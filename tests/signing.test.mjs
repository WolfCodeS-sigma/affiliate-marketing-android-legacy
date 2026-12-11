import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const wf = fs.readFileSync(new URL('../.github/workflows/build-apk.yml', import.meta.url), 'utf8');
const prep = fs.readFileSync(new URL('../scripts/prepare-android.mjs', import.meta.url), 'utf8');
const gitignore = fs.readFileSync(new URL('../.gitignore', import.meta.url), 'utf8');

test('the debug APK path is still built, smoke-tested and uploaded the same way', () => {
  assert.match(wf, /assembleDebug/);
  assert.match(wf, /app-debug\.apk/);
  assert.match(wf, /name: affiliate-marketing-debug-apk/);
  assert.match(wf, /emulator-smoke:/);
  assert.match(wf, /needs: \[build-debug-apk, build-release-apk\]/);
});

test('a signed release job exists and runs on main only', () => {
  assert.match(wf, /build-release-apk:/);
  assert.match(wf, /if: \(github\.event_name == 'push' \|\| github\.event_name == 'workflow_dispatch'\) && github\.ref == 'refs\/heads\/main'/);
  assert.match(wf, /^\s+environment: release$/m);
  assert.match(wf, /assembleRelease/);
  assert.match(wf, /name: affiliate-marketing-release-apk/);
});

test('the release job refuses to build without all four signing secrets', () => {
  assert.match(wf, /::error::Release signing secrets are missing or incomplete/);
  assert.match(wf, /WOLF_RELEASE_SIGNING_REQUIRED=true/);
  assert.match(wf, /Refusing to build an unsigned or debug-signed release APK/);
});

test('the release APK must carry the release certificate, not the debug one', () => {
  assert.match(wf, /apksigner" verify --print-certs/);
  assert.match(wf, /certificate SHA-256 digest/);
  assert.match(wf, /Refusing to publish it/);
});

test('the release build keeps the real resource entry names, not aapt2-shortened ones', () => {
  assert.match(prep, /android\.enableResourceOptimizations','false'/);
});

test('no secret value can reach the log', () => {
  assert.ok(!/set -x/.test(wf), 'the workflow must not enable xtrace');
  for (const line of wf.split('\n')) {
    if (/\$\{\{\s*secrets\./.test(line)) {
      assert.ok(!/\becho\b|\bprintf\b/.test(line), 'a secret must never be printed: ' + line.trim());
    }
  }
  /* the only thing printed about a secret is whether it exists */
  assert.match(wf, /yesno\(\)/);
  assert.match(wf, /secret presence \(names only, no values\)/);
});

test('the keystore is temporary, deleted at the end of the job, and can never be committed', () => {
  assert.match(wf, /- name: Delete the temporary keystore\n\s+if: always\(\)/);
  assert.match(wf, /rm -f "\$RUNNER_TEMP\/wolf-release\.jks"/);
  assert.match(wf, /KEYSTORE_PATH="\$RUNNER_TEMP\/wolf-release\.jks"/);
  assert.match(gitignore, /^\*\.jks$/m);
});

test('the gradle injection writes a release signing config and fails loudly when it is required', () => {
  assert.match(prep, /wolfStableRelease \{/);
  assert.match(prep, /signingConfig signingConfigs\.wolfStableRelease/);
  assert.match(prep, /WOLF_RELEASE_SIGNING_REQUIRED/);
  assert.match(prep, /throw new GradleException/);
  /* the debug wiring must stay exactly as it was */
  assert.match(prep, /signingConfig signingConfigs\.wolfStableDebug/);
});
