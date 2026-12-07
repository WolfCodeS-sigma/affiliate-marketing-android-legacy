import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('the in-app browser plugin is a Capacitor 8 dependency', () => {
  assert.ok(pkg.dependencies['@capacitor/browser'], 'missing @capacitor/browser');
  assert.match(pkg.dependencies['@capacitor/browser'], /^\^8\./);
});

test('only Meta Business Suite and ManyChat use the in-app browser', () => {
  const inapp = [...html.matchAll(/<a class="btn primary inapp"[^>]*href="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(inapp.sort(), ['https://business.facebook.com/latest/home', 'https://manychat.com/']);
  assert.equal((html.match(/class="btn primary inapp"/g) || []).length, 2);
});

test('the two sites no longer build an iframe', () => {
  assert.ok(!/<button[^>]*data-embed=/.test(html), 'embed button must be gone');
  assert.ok(!html.includes('id="emb-meta"') && !html.includes('id="emb-mc"'), 'embed boxes must be gone');
});

test('the handler opens the plugin and keeps href as the fallback', () => {
  const i = html.indexOf("closest('a.inapp')");
  assert.ok(i > -1, 'missing inapp click handler');
  const body = html.slice(i, i + 900);
  assert.match(body, /window\.Capacitor\.Plugins\.Browser/);
  assert.match(body, /B\.open\(\{url:a\.getAttribute\('href'\)\}\)/);
  assert.match(body, /if\(!B\|\|typeof B\.open!=='function'\)return;/);
  assert.match(body, /e\.preventDefault\(\)/);
});

test('the other outbound links are untouched', () => {
  const anchors = [...html.matchAll(/<a\s[^>]*>[\s\S]{0,80}?<\/a>/g)].map(m => m[0]);
  for (const url of ['https://aistudio.google.com/apikey', 'https://huggingface.co/settings/tokens', 'https://pixabay.com/api/docs/',
    'https://ttsmaker.com/', 'https://elevenlabs.io/text-to-speech', 'https://clipchamp.com/en/text-to-speech/',
    'https://www.photopea.com/', 'https://www.tavily.com', 'https://www.amazon.eg/', 'https://www.noon.com/egypt-ar/', 'https://www.jumia.com.eg/']) {
    const hits = anchors.filter(a => a.includes('href="' + url + '"'));
    assert.ok(hits.length > 0, `link missing: ${url}`);
    for (const a of hits) {
      assert.match(a, /target="_blank"/, `link lost target=_blank: ${url}`);
      assert.ok(!a.includes('inapp'), `link wrongly routed to the in-app browser: ${url}`);
    }
  }
});

test('the dead embed/popup code is gone', () => {
  assert.ok(!html.includes('data-embed'), 'data-embed handler must be gone');
  assert.ok(!html.includes("closest('a.pop')"), 'a.pop handler must be gone');
  assert.ok(!html.includes('.embed{') && !html.includes('.embed iframe'), '.embed CSS must be gone');
  assert.ok(!html.includes('data-target'), 'data-target lookup must be gone');
});

test('سجل الأخطاء متاح لكود المقارنة على النافذة', () => {
  assert.match(html, /window\.logEvent\s*=\s*logEvent/, 'من غير الربط ده خطأ القراءة بيضيع');
  assert.match(html, /function logEvent\(type,msg,ctx\)/, 'الدالة نفسها موجودة');
});
