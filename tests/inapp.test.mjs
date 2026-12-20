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

test('كل اللينكات الخارجية بتفتح جوه التطبيق، والاستثناء صريح', () => {
  /* قرار ٢٠ ديسمبر ٢٠٢٦: المتصفح الجوه لكل لينك خارجي، والاستثناء لينك معلّم data-external="1" */
  const i = html.indexOf('function inAppBrowserPlugin(');
  assert.ok(i > -1, 'missing inAppBrowserPlugin');
  const body = html.slice(i, i + 1800);
  assert.match(body, /window\.Capacitor\.Plugins\.Browser/);
  assert.match(body, /B\.open\(\{url:url,presentationStyle:'popover'/);
  assert.match(body, /if\(!\/\^https\?:\\\/\\\/\/i\.test\(url\)\)return false;/);
  const handler = html.slice(html.indexOf("closest('a[href]')"), html.indexOf("closest('a[href]')") + 500);
  assert.match(handler, /if\(a\.getAttribute\('data-external'\)==='1'\)return;/);
  assert.match(handler, /if\(openExternalInApp\(href\)\)e\.preventDefault\(\);/);
  assert.match(html, /window\.open=function\(url\)\{/);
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
      /* التوجيه بقى عام على مستوى الكليك مش كلاس على اللينك */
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

function bedFreqsFromHtml() {
  const at = html.indexOf('function bedFreqs(shots,total){');
  assert.ok(at > 0, 'bedFreqs لازم تكون في MASTER_APP.html');
  let i = html.indexOf('{', at), depth = 0, end = -1;
  for (let k = i; k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}') { depth--; if (depth === 0) { end = k + 1; break; } }
  }
  const src = html.slice(at, end);
  return new Function(src + '; return bedFreqs;')();
}

test('ترددات الأرضية: عدد التغييرات = عدد اللقطات، والتردد بيتوزع على طول الفيديو', () => {
  const bedFreqs = bedFreqsFromHtml();
  for (const shots of [1, 3, 5, 7]) {
    const out = bedFreqs(shots, 20);
    assert.equal(out.length, shots, 'لقطة لكل تغيير عند ' + shots + ' لقطات');
    for (const f of out) assert.ok(f >= 60 && f <= 200, 'التردد في النطاق الواطي: ' + f);
  }
  assert.deepEqual(bedFreqs(5, 20), [110, 98, 131, 87, 110], 'الجدول المعتمد عند ٥ لقطات');
  assert.equal(bedFreqs(5, 20)[0], 110, 'الافتتاحية');
  assert.equal(bedFreqs(5, 20)[4], 110, 'الختام بيرجع لنغمة الافتتاحية');
  assert.equal(bedFreqs(1, 20).length, 1);
  assert.equal(bedFreqs(3, 20)[0], 110);
  assert.equal(bedFreqs(3, 20)[2], 110);
  assert.ok(bedFreqs(3, 20)[1] > 60);
});

test('شكل النغمة: أوسيلاتورين بفرق هرتزين + توافقي ٢× بـ-18dB + lowpass 400', () => {
  assert.match(html, /bedO\.frequency\.setValueAtTime\(f0-1,0\)/, 'الأوسيلاتور الأول -1 هرتز');
  assert.match(html, /bedO2\.frequency\.setValueAtTime\(f0\+1,0\)/, 'الأوسيلاتور التاني +1 هرتز');
  assert.match(html, /Math\.pow\(10,-18\/20\)/, 'التوافقي التاني -18dB');
  assert.match(html, /bedH\.frequency\.setValueAtTime\(f0\*2,0\)/, 'التوافقي على 2×');
  assert.match(html, /bedLP\.frequency\.setValueAtTime\(400,0\)/, 'lowpass 400 هرتز');
  assert.match(html, /Math\.pow\(10,-20\/20\)/, 'المستوى -20dB تحت الكلام');
  assert.ok(!/Math\.pow\(10,-15\/20\)/.test(html), 'مفيش -15dB قديمة');
});

test('سجل الأخطاء متاح لكود المقارنة على النافذة', () => {
  assert.match(html, /window\.logEvent\s*=\s*logEvent/, 'من غير الربط ده خطأ القراءة بيضيع');
  assert.match(html, /function logEvent\(type,msg,ctx\)/, 'الدالة نفسها موجودة');
});

test('toast متاحة لكود enhancement على النافذة', () => {
  assert.match(html, /window\.toast\s*=\s*toast/, 'من غير الربط ده تنبيه «النموذج مشغول» بيختفي');
});

test('اختيار كليب الشخصية بالاسم مع حماية من كليب مش متوافق', () => {
  const src = fs.readFileSync(new URL('../src/runtime-enhancements.js', import.meta.url), 'utf8');
  assert.match(src, /CHARACTER_CLIP_ORDER\s*=\s*\['Idle',\s*'Shrugging',\s*'Looking Around'\]/, 'ترتيب الكليبات المطلوب');
  assert.match(src, /CHARACTER_FACE_CLIP\s*=\s*'Face'/, 'كليب الوجه منفصل');
  assert.match(src, /findClipByName\(gltf\.animations,\s*CHARACTER_FACE_CLIP\)/, 'تشغيل كليب الوجه مع الاستوديو');
  assert.match(src, /findClipByName\(gltf\.animations,\s*CHARACTER_FACE_CLIP\)[\s\S]{0,200}?faceClipVideo/, 'تشغيل كليب الوجه مع الفيديو');
  assert.match(src, /function pickCharacterClip\(/, 'اختيار بالاسم');
  assert.match(src, /function characterClipBindings\(/, 'فحص الربط قبل التشغيل');
  assert.ok(!/clipAction\(gltf\.animations\[0\]\)/.test(src), 'مفيش تشغيل بالترتيب بدل الاسم');
  assert.match(src, /characterClipBindings\(picked,activeRoot\)>0/, 'فحص الربط في معاينة الاستوديو');
  assert.match(src, /characterClipBindings\(pickedVideo,root\)>0/, 'فحص الربط في عارض الفيديو');
});
