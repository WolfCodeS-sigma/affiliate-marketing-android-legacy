import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

function grab(name) {
  const i = html.indexOf('function ' + name + '(');
  assert.ok(i > -1, 'missing function ' + name);
  let d = 0;
  const j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}

const api = new Function([
  html.match(/var STICKER_ORDER=[^\n]*\n/)[0],
  html.match(/var STICKER_PRICE=[^\n]*\n/)[0],
  html.match(/var STICKER_ROLE=\{[\s\S]*?\n\};\n/)[0],
  html.match(/var STICKER_LABEL=\{[^\n]*\n/)[0],
  html.match(/var STICKER_MAX_AUTO=[^\n]*\n/)[0],
  html.match(/var STICKER_AUTO_ROLES=[^\n]*\n/)[0],
  'function clampN(x,a,b){return x<a?a:(x>b?b:x)}',
  'var ROLE_SEQ=["hook","problem","features","quality","cta"];',
  'function sceneRoleOf(text,i,total){return /^role:/.test(String(text||""))?String(text).slice(5):(ROLE_SEQ[i]||"features")}',
  grab('stickerAllowed'), grab('stickerPool'), grab('stickerPlan'), grab('stickerAt'),
].join('\n') + '\nreturn {stickerAllowed,stickerPool,stickerPlan,stickerAt,STICKER_ORDER,STICKER_MAX_AUTO};')();

const scenes = ['s1', 's2', 's3', 's4', 's5'];
const base = (over) => Object.assign({ scenes, bounds: [2, 4, 6, 8], total: 10, ptp: 'affiliate', platPace: { sticker: [3, 5], gap: 2.5 }, lib: { auto: true, mode: 'harmony' } }, over || {});

test('الوضع التلقائي افتراضي في الواجهة', () => {
  assert.match(html, /<input type="checkbox" id="l-auto" checked>/);
  assert.match(html, /<option value="harmony" selected>متناغم مع المشهد\/الكلام \(افتراضي\)<\/option>/);
  assert.match(html, /auto:\(\$\('#l-auto'\)\?\$\('#l-auto'\)\.checked:true\),mode:\(\$\('#l-mode'\)\?\$\('#l-mode'\)\.value:'harmony'\)/);
});

test('التلقائي بيختار ٣ ستيكرز بالكتير في الفيديو كله', () => {
  const plan = api.stickerPlan(base());
  assert.ok(plan.length > 0 && plan.length <= 3, 'عدد العناصر: ' + plan.length);
  assert.ok(plan.length <= api.STICKER_MAX_AUTO, 'سقف الثلاثة');
  plan.forEach((x) => assert.ok(x.kind, 'كل عنصر له نوع'));
  /* مفيش مشهدين بياخدوا ستيكر في نفس الوقت */
  assert.equal(new Set(plan.map((x) => x.scene)).size, plan.length);
});

test('التلقائي بيربط كل ستيكر بدور مشهده (ميزة / سعر / CTA)', () => {
  const scenes = ['role:hook', 'role:problem', 'role:features', 'role:price', 'role:cta'];
  const plan = api.stickerPlan(base({ scenes }));
  assert.deepEqual(plan.map((x) => x.role), ['features', 'price', 'cta']);
  const price = plan.find((x) => x.role === 'price');
  assert.ok(['ring', 'excl', 'lim', 'best'].indexOf(price.kind) >= 0, 'نوع السعر: ' + price.kind);
  const feat = plan.find((x) => x.role === 'features');
  assert.ok(['stars', 'check', 'best'].indexOf(feat.kind) >= 0, 'نوع الميزة: ' + feat.kind);
});

test('مفيش عنصرين شغالين في نفس اللحظة (مفيش تكدس)', () => {
  const plan = api.stickerPlan(base());
  for (let t = 0; t < 10; t += 0.05) {
    const active = plan.filter((x) => t >= x.start && t < x.end);
    assert.ok(active.length <= 1, 'لحظة ' + t.toFixed(2) + ' فيها ' + active.length);
  }
});

test('مدة العنصر من ٣ إلى ٥ ثوانٍ تقريباً ومش بتعدي مشهده', () => {
  const plan = api.stickerPlan(base());
  const stops = [0, 2, 4, 6, 8, 10];
  plan.forEach((x) => {
    const d = x.end - x.start;
    assert.ok(d <= 5.0001, 'أقصى مدة ٥ ثواني: ' + d);
    assert.ok(d >= 1.2, 'مدة معقولة: ' + d);
    assert.ok(x.start >= stops[x.scene] - 1e-9, 'بيبدأ جوه مشهده');
    assert.ok(x.end <= stops[x.scene + 1] + 1e-9, 'بيخلص جوه مشهده');
  });
});

test('إيقاع تيك توك أسرع من فيسبوك', () => {
  const tt = api.stickerPlan(base({ platPace: { sticker: [1.5, 3], gap: 1.6 } }));
  const fb = api.stickerPlan(base({ platPace: { sticker: [4, 5], gap: 3.2 } }));
  const avg = (p) => p.reduce((a, x) => a + (x.end - x.start), 0) / Math.max(1, p.length);
  assert.ok(avg(tt) < avg(fb));
});

test('مسار المفروشات معزول: مفيش خصم ولا لفترة محدودة ولا تحديد سعر', () => {
  assert.equal(api.stickerAllowed('excl', 'furniture'), false);
  assert.equal(api.stickerAllowed('lim', 'furniture'), false);
  assert.equal(api.stickerAllowed('ring', 'furniture'), false);
  assert.equal(api.stickerAllowed('best', 'furniture'), true);
  assert.equal(api.stickerAllowed('fast', 'furniture'), true);
  const plan = api.stickerPlan(base({ ptp: 'furniture' }));
  plan.forEach((x) => assert.ok(['excl', 'lim', 'ring'].indexOf(x.kind) < 0, x.kind));
});

test('مسار الأفلييت بيفعّل المميزات والعروض والمقارنات والخصومات', () => {
  assert.equal(api.stickerAllowed('excl', 'affiliate'), true);
  assert.equal(api.stickerAllowed('lim', 'affiliate'), true);
  assert.equal(api.stickerAllowed('ring', 'affiliate'), true);
});

test('الوضع اليدوي بيمشي على اختيارات المستخدم بس', () => {
  const plan = api.stickerPlan(base({ lib: { auto: false, mode: 'harmony', stars: true } }));
  assert.ok(plan.length > 0);
  plan.forEach((x) => assert.equal(x.kind, 'stars'));
  const none = api.stickerPlan(base({ lib: { auto: false, mode: 'harmony' } }));
  assert.deepEqual(none, []);
});

test('الوضع اليدوي في المفروشات بيشيل الخصم حتى لو المستخدم اختاره', () => {
  const plan = api.stickerPlan(base({ ptp: 'furniture', lib: { auto: false, mode: 'harmony', excl: true, fast: true } }));
  plan.forEach((x) => assert.notEqual(x.kind, 'excl'));
});

test('stickerAt بترجع العنصر النشط بس', () => {
  const plan = api.stickerPlan(base());
  assert.equal(api.stickerAt(plan, plan[0].start + 0.1).kind, plan[0].kind);
  assert.equal(api.stickerAt(plan, plan[0].end + 0.01) === null || api.stickerAt(plan, plan[0].end + 0.01).scene === 1, true);
  assert.equal(api.stickerAt([], 1), null);
});

test('الرسم بيستخدم الخطة في الوضع المتناغم والتوقيت القديم في «ثابت محدود»', () => {
  assert.match(html, /var fixedMode=lb\.mode==='fixed';/);
  assert.match(html, /var stkPlan=fixedMode\?null:stickerPlan\(M\),stkCur=fixedMode\?null:stickerAt\(stkPlan,t\);/);
  assert.match(html, /else if\(stkCur\)\{/);
});

test('قسم «مقترح لهذا المنتج والمنصة» فوق المكتبة + قفل خصومات المفروشات', () => {
  assert.match(html, /<span class="small-note" style="font-weight:700;color:var\(--accent\)">مقترح لهذا المنتج والمنصة<\/span>/);
  assert.match(html, /<div id="lib-suggest" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-start"><\/div>/);
  assert.match(html, /function renderStickerSuggest\(\)/);
  assert.match(html, /function stickerFurnitureLock\(ptp\)/);
  assert.match(html, /el\.disabled=furn;if\(furn\)el\.checked=false;/);
  assert.match(html, /ring\.disabled=furn;if\(furn\)ring\.value='none'/);
});

test('الماسكوت: وضع حسب دور المشهد مفتوح افتراضياً (بيتبدل مع المشاهد)', () => {
  assert.match(html, /<input type="checkbox" id="l-poseauto" checked>/);
  assert.match(html, /if\(lb\.poseAuto\)\{var rr=sceneRoleOf\(ov,sc,\(M\.ov\|\|\[\]\)\.length\);f=ROLE_POSE\[rr\]!=null\?ROLE_POSE\[rr\]:1\}/);
});

test('الكلمة الكبيرة بتترسم بعد الشخصية والماسكوت (فوقهم)', () => {
  const drawChar = html.indexOf("if(M.character==='wolfphoto'){");
  const drawMascot = html.indexOf('(window.drawMascot||drawMascot)(B,p,mx,mY,ms,t,right);');
  const bigWord = html.indexOf('var bwPlan=bigWordPlanForScene(M.words,M.wordAlts,M.scenes,aSc', drawMascot);
  assert.ok(drawChar > -1 && drawMascot > -1 && bigWord > -1);
  assert.ok(bigWord > drawChar, 'الكلمة بعد الشخصية');
  assert.ok(bigWord > drawMascot, 'الكلمة بعد الماسكوت');
});

test('ثوابت الستيكرز معرّفة قبل أول نداء من الواجهة وقت الإقلاع (ترتيب التعريف)', () => {
  /* الإقلاع بينادي renderStickerSuggest، وهي بتقرا STICKER_ROLE/STICKER_LABEL.
     التعريف لازم يكون قبل نداء الإقلاع، وإلا التطبيق يقع عند أول تحميل. */
  const declRole = html.indexOf('var STICKER_ROLE={');
  const declLabel = html.indexOf('var STICKER_LABEL={');
  const initCall = html.indexOf('renderStickerSuggest();\n}', html.indexOf('stickerFurnitureLock(ptype);'));
  const bootCall = html.indexOf('stickerFurnitureLock(ptype);\nrenderStickerSuggest();');
  assert.ok(declRole > -1 && declLabel > -1 && bootCall > -1);
  assert.ok(declRole < bootCall, 'STICKER_ROLE قبل نداء الإقلاع');
  assert.ok(declLabel < bootCall, 'STICKER_LABEL قبل نداء الإقلاع');
  assert.ok(initCall > -1, 'في نداء جوه setTplat كمان');
});
