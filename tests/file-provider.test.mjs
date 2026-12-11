import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const prep = fs.readFileSync(new URL('../scripts/prepare-android.mjs', import.meta.url), 'utf8');

test('4: السكربت بيكتب file_paths.xml بنفسه بدل ما يسيب ملف القالب', () => {
  assert.match(prep, /const filePathsPath=path\.join\(androidDir,'app\/src\/main\/res\/xml\/file_paths\.xml'\);/);
  assert.match(prep, /await fs\.writeFile\(filePathsPath,/);
});

test('4: مفيش أي مسار مفتوح على الجذر (path=".") في التخزين الخارجي ولا الكاش', () => {
  assert.equal(prep.includes('<external-path name="my_images" path="." />'), false);
  assert.equal(prep.includes('<cache-path name="my_cache_images" path="." />'), false);
  assert.equal(/<(external-path|cache-path)[^>]*path="\."/.test(prep), false);
});

test('4: المسارين بيتحصرا في مجلد share/', () => {
  assert.match(prep, /<external-path name="wolf_share" path="share\/" \/>/);
  assert.match(prep, /<cache-path name="wolf_share_cache" path="share\/" \/>/);
});

test('4: التطبيق نفسه مش بيمر من الـFileProvider', () => {
  const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
  const media = fs.readFileSync(new URL('../native/android/src/main/java/com/wolfcodes/affiliatemarketing/WolfMediaSaverPlugin.java', import.meta.url), 'utf8');
  assert.equal(/fileprovider|FileProvider/i.test(html), false);
  assert.equal(/fileprovider|FileProvider/i.test(media), false);
  assert.match(media, /MediaStore\.Video\.Media\.EXTERNAL_CONTENT_URI/);
});
