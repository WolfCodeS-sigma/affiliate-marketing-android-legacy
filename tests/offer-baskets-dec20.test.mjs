import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPromptFor } from './prompt-harness.mjs';

/* دفعة ٢٠ ديسمبر ٢٠٢٦ — البند ٣:
   سلة صور مستقلة لكل عرض في وضع المقارنة، وربطها بالبرومبت ومحرك الفيديو،
   وعرض الصفوف المتراصة (Rows) في وضع التوصية المشروطة. */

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
const line = (re) => { const m = html.match(re); assert.ok(m, 'missing ' + re); return m[0]; };
const sel = (id) => { const i = html.indexOf('id="' + id + '"'); const j = html.indexOf('</select>', i); return html.slice(i, j); };
const optVals = (id) => [...sel(id).matchAll(/<option value="([^"]+)"( selected)?/g)].map((m) => [m[1], !!m[2]]);

/* ---------- سلال الصور ---------- */

function basketApi(imgs, rows, cats) {
  const src = [
    'var IMGS=__IMGS,PLAT={amazon:"أمازون مصر",noon:"نون",jumia:"جوميا"},CMP={cats:__CATS},CMP_COND_MAX=4,OFFER_NONE="",activeOfferKey="";',
    'function cmpReadableRows(){return __ROWS}',
    'var __persisted=[];function scheduleImagePersistence(d){__persisted.push(d)}',
    grab('offerKeyOf'), grab('offerBaskets'), grab('offerImages'), grab('setImageOffer'),
    'return {offerBaskets:offerBaskets,offerImages:offerImages,setImageOffer:setImageOffer,offerKeyOf:offerKeyOf,persisted:__persisted};'
  ].join('\n');
  return new Function('__IMGS', '__ROWS', '__CATS', src)(imgs, rows, cats || []);
}

const ROWS = [
  { offer: { store: 'amazon', storeName: 'أمازون مصر', title: 'خلاط ٧٠٠ واط', url: 'https://a/1' } },
  { offer: { store: 'jumia', storeName: 'جوميا', title: 'خلاط ٥٠٠ واط', url: 'https://j/2' } }
];

test('offerBaskets: سلة عامة + سلة لكل عرض مقروء، وكل صورة في سلتها', () => {
  const imgs = [
    { offer: '' },
    { offer: 'amazon|https://a/1' },
    { offer: 'amazon|https://a/1' },
    { offer: 'jumia|https://j/2' }
  ];
  const api = basketApi(imgs, ROWS);
  const b = api.offerBaskets();
  assert.equal(b.length, 3, 'عام + عرضين');
  assert.equal(b[0].key, '');
  assert.deepEqual(b[0].items, [0]);
  assert.deepEqual(b[1].items, [1, 2]);
  assert.deepEqual(b[2].items, [3]);
  assert.match(b[1].label, /^1\) أمازون مصر/);
  assert.match(b[2].label, /^2\) جوميا/);
});

test('offerBaskets: صور مفتاحها مش موجود في الجدول الحالي بترجع للسلة العامة (ما بتضيعش)', () => {
  const imgs = [{ offer: 'noon|https://old/9' }];
  const api = basketApi(imgs, ROWS);
  const b = api.offerBaskets();
  assert.deepEqual(b[0].items, [0]);
});

test('offerBaskets: توصية كل عرض بتتقرا من سطور CMP.cats للشارة', () => {
  const api = basketApi([{ offer: '' }], ROWS, ['الأوفر لميزانية محدودة', 'الأعلى مواصفات']);
  const b = api.offerBaskets();
  assert.equal(b[1].rec, 'الأوفر لميزانية محدودة');
  assert.equal(b[2].rec, 'الأعلى مواصفات');
});

test('setImageOffer: بيكتب مفتاح العرض ويحفظ فوراً', () => {
  const imgs = [{ offer: '' }];
  const api = basketApi(imgs, ROWS);
  assert.equal(api.setImageOffer(0, 'jumia|https://j/2'), true);
  assert.equal(imgs[0].offer, 'jumia|https://j/2');
  assert.deepEqual(api.persisted, [0]);
});

test('الصور بتحمل مفتاح العرض في الحفظ والاسترجاع', () => {
  assert.match(html, /rows\.push\(\{id:it\.id\|\|\('img-'\+index\),position:index,role:it\.role\|\|'',stage:\(it\.stage==null\?'':it\.stage\),offer:\(it\.offer\|\|''\)/);
  assert.match(html, /var ni=\{id:row\.id,c:c,orig:orig,role:row\.role\|\|'',stage:\(row\.stage==null\?'':row\.stage\),offer:\(row\.offer\|\|''\)/);
  assert.match(html, /ni\.hash=hh;ni\.blob=prep\.blob\|\|null;ni\.offer=activeOfferKey;/);
});

test('اختيار السلة بيظهر في الاستوديو ويتحكم في سلة الصور الجديدة', () => {
  assert.match(html, /<select class="input" id="im-basket"><\/select>/);
  assert.match(html, /function refreshBasketsUI\(\)/);
  assert.match(html, /if\(\$\('#im-basket'\)\)\$\('#im-basket'\)\.addEventListener\('change'/);
  assert.match(html, /data-offer="'\+i\+'"/);
});

/* ---------- البرومبت ---------- */

test('البرومبت بياخد عدد صور كل عرض في وضع التوصية المشروطة', () => {
  const cond = {
    offers: 'العروض المقروءة كلها:\n1) أمازون مصر — خلاط\n2) جوميا — خلاط',
    hasLink: false, specs: [],
    images: [{ index: 1, label: 'خلاط ٧٠٠', count: 4 }, { index: 2, label: 'خلاط ٥٠٠', count: 2 }]
  };
  const p = buildPromptFor('affiliate', {
    mode: 'compare', dp: 'amazon', cond,
    profile: { key: 'compare_conditional', path: 'compare', reply: 'offers', guidance: [] }
  });
  assert.match(p, /سلة صور كل عرض/);
  /* عدّاد الصور اتشال من البرومبت (قرار المستخدم ٢٠ ديسمبر ٢٠٢٦): الترتيب والاسم بس */
  assert.match(p, /العرض 1 \(«خلاط ٧٠٠»\)/);
  assert.match(p, /العرض 2 \(«خلاط ٥٠٠»\)/);
  assert.doesNotMatch(p, /4 صورة|2 صورة/);
  assert.match(p, /ممنوع تحكي عن منتج وتستخدم صور منتج تاني/);
});

/* ---------- عرض الصفوف ---------- */

test('#o-imgshape فيه وضع الصفوف المتراصة، وIMG_SHAPES والكولاج بيعرفوه', () => {
  assert.deepEqual(optVals('o-imgshape').map((x) => x[0]), ['split', 'backdrop', 'immersive', 'card', 'center', 'top', 'rows']);
  assert.match(html, /var IMG_SHAPES=\['split','backdrop','immersive','card','center','top','rows'\];/);
  assert.match(html, /var COLLAGE_BLOCKED_SHAPES=\['immersive','split','backdrop','rows'\];/);
});

test('setCmpProfile بيحوّل الشكل لصفوف في التوصية المشروطة ويرجع للتقسيم في المقارنة العادية', () => {
  const body = grab('setCmpProfile');
  /* أوضاع العروض (مشروطة + بصرية مفتوحة) = صفوف متراصة، والمقارنة العادية = تقسيم */
  assert.match(body, /var offersMode=\(key==='compare_conditional'\|\|key==='compare_open'\);/);
  assert.match(body, /offersMode&&shp\.value==='split'\)\{shp\.value='rows'/);
  assert.match(body, /!offersMode&&shp\.value==='rows'\)\{shp\.value='split'/);
});

test('getModel بيبني صف لكل عرض من سلة صوره (أقصى ٤ صفوف)', () => {
  const body = grab('getModel');
  assert.match(body, /var rowList=offerBaskets\(\)\.filter\(function\(b\)\{return b\.key!==OFFER_NONE&&b\.items\.length\}\)/);
  assert.match(body, /items:b\.items\.map\(function\(ix\)\{return IMGS\[ix\]\}\)/);
  assert.match(body, /\.slice\(0,CMP_COND_MAX\)/);
  assert.match(body, /imgShape:\(\(\$\('#o-imgshape'\)\|\|\{\}\)\.value\)\|\|'card',rows:rowList/);
});

test('rowItemAt بيلف على صور الصف نفسه', () => {
  const fn = new Function(grab('rowItemAt') + '\nreturn rowItemAt;')();
  const row = { items: ['a', 'b', 'c'] };
  assert.equal(fn(row, 0), 'a');
  assert.equal(fn(row, 1), 'b');
  assert.equal(fn(row, 4), 'b');
  assert.equal(fn({ items: [] }, 3), null);
});

function rowsCtx() {
  const log = [];
  const st = [];
  const ctx = {
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', textAlign: '', textBaseline: '', globalAlpha: 1,
    save() { st.push(1); }, restore() { st.pop(); },
    translate() {}, scale() {}, beginPath() {}, moveTo() {}, lineTo() {}, arcTo() {}, closePath() {}, clip() {}, fill() {}, stroke() {}, fillRect() {},
    drawImage(...a) { log.push(['drawImage', ...a]); },
    fillText(t) { log.push(['fillText', String(t)]); },
    measureText(t) { return { width: String(t).length * 10 }; },
    createLinearGradient() { return { addColorStop() {} }; }
  };
  return { ctx, log };
}

function drawRowsWith(rows, shot) {
  const { ctx, log } = rowsCtx();
  const fn = new Function('ROW_MODEL', 'FONT', 'FONT_TEXT', 'W', 'H', 'window',
    [line(/var ROW_MODEL=[^\n]*\n/), grab('clipTextTo'), grab('drawRowBadge'), grab('drawRows')].join('\n') +
    '\nreturn drawRows;'
  );
  /* ROW_MODEL لازم يتغيّر جوه الدالة، فبنبنيها بنسخة بتقرا من window */
  const draw = new Function('window', 'FONT', 'FONT_TEXT',
    [line(/var ROW_MODEL=[^\n]*\n/), line(/var ROW_BADGE_WORDS=\d+;/), line(/var ROW_TAG_RULES=\[[\s\S]*?\];\n/), grab('roundRectPath'), grab('rowItemAt'), grab('clipTextTo'), grab('rowTagOf'), grab('shortBadgeText'), grab('badgeForOffer'), grab('drawRowBadge'), grab('drawRows'), 'return {drawRows:drawRows,setModel:function(m){ROW_MODEL=m}}'].join('\n') +
    '\nreturn {drawRows:drawRows,setModel:function(m){ROW_MODEL=m}};'
  )({}, 'Cairo', 'Readex');
  draw.setModel({ rows, shot });
  draw.drawRows(ctx, 540, 960, 1.0, 0, 1);
  return log;
}

test('drawRows: ٣ صفوف = ٣ صور + خطين فاصلين + ٣ شارات بأسماء العروض', () => {
  const rows = [
    { label: 'أمازون مصر', rec: 'الأوفر لميزانية محدودة', badge: 'فيلدا — للمواصفات والمتانة', items: [{ c: { width: 100, height: 100 } }] },
    { label: 'جوميا', rec: 'الأعلى مواصفات', badge: 'الوطنية — للسعر والسعة', items: [{ c: { width: 100, height: 100 } }] },
    { label: 'نون', rec: '', items: [{ c: { width: 100, height: 100 } }] }
  ];
  const log = drawRowsWith(rows, 0);
  assert.equal(log.filter((x) => x[0] === 'drawImage').length, 3, 'صورة لكل صف');
  const texts = log.filter((x) => x[0] === 'fillText').map((x) => x[1]);
  assert.ok(texts.includes('فيلدا — للمواصفات والمتانة'), 'شارة الصف الأول');
  assert.ok(texts.includes('الوطنية — للسعر والسعة'), 'شارة الصف التاني');
  for (const t of texts) assert.ok(t.trim().split(/\s+/).length <= 4, 'الشارة طويلة: ' + t);
});

test('drawRows: صفين متساويين، والصفوف بتاخد صورها هي مش صورة واحدة للكل', () => {
  const a = { c: { width: 100, height: 100, tag: 'A' } }, b = { c: { width: 100, height: 100, tag: 'B' } };
  const rows = [{ label: 'أ', rec: '', items: [a, a, a] }, { label: 'ب', rec: '', items: [b, b, b] }];
  const log = drawRowsWith(rows, 2);
  const drawn = log.filter((x) => x[0] === 'drawImage').map((x) => x[1].tag);
  assert.deepEqual(drawn, ['A', 'B'], 'كل صف بيرسم صورة سلته');
});

test('drawRows: صف واحد ما بيرسمش خط فاصل', () => {
  const log = drawRowsWith([{ label: 'أ', rec: '', items: [{ c: { width: 100, height: 100 } }] }], 0);
  assert.equal(log.filter((x) => x[0] === 'drawImage').length, 1);
});

test('drawCard بيروح للصفوف لما الشكل rows', () => {
  assert.match(html, /if\(shape==='rows'\)\{/);
  assert.match(html, /if\(ROW_MODEL&&ROW_MODEL\.rows&&ROW_MODEL\.rows\.length\)\{drawRows\(ctx,W,H,t,xoff,alpha\);return\}/);
  assert.match(html, /shape='card';/, 'fallback لكارت عادي لو مفيش صفوف');
  assert.match(grab('renderFrame'), /ROW_MODEL=\{rows:\(M&&M\.rows\)\|\|\[\],shot:si\};/);
});

test('شارة الصف: ٤ كلمات كحد أقصى، مفيش أرقام، وبتقع في الزاوية العلوية اليمين', () => {
  const api = new Function([line(/var ROW_BADGE_WORDS=\d+;/), line(/var ROW_TAG_RULES=\[[\s\S]*?\];\n/),
    grab('rowTagOf'), grab('shortBadgeText'), grab('badgeForOffer'),
    'return {shortBadgeText,rowTagOf,badgeForOffer};'].join('\n'))();
  assert.equal(api.shortBadgeText('فيلدا — للمواصفات والمتانة والسعر كمان'), 'فيلدا — للمواصفات والمتانة');
  assert.equal(api.shortBadgeText('سعر 1750 جنيه للمنتج'), 'سعر جنيه للمنتج');
  assert.equal(api.rowTagOf('الأوفر لميزانية محدودة'), 'للسعر');
  assert.equal(api.rowTagOf('الأعلى مواصفات واستخدام شاق'), 'للمواصفات للاستخدام الشاق');
  assert.equal(api.badgeForOffer({ label: 'أمازون مصر', rec: 'الأعلى مواصفات', badge: '' }), 'أمازون مصر — للمواصفات');
  assert.equal(api.badgeForOffer({ label: 'جوميا', rec: '', badge: 'الوطنية — للسعر والسعة' }), 'الوطنية — للسعر والسعة');
});

test('موضع الشارة: فوق يمين الصف (بعيد عن سنتر الشاشة)', () => {
  const body = grab('drawRowBadge');
  assert.match(body, /var bx=W-mg-fs\*\.5-bw,by=y\+fs\*\.5;/, 'x من اليمين وy من فوق');
  assert.equal(/by=y\+rh/.test(body), false, 'مفيش شارة في أسفل الصف');
});

test('البرومبت بيطلب offer_badges والسكيما بتستقبلها', () => {
  const cond = { offers: 'العروض:\n1) أمازون — خلاط', hasLink: false, specs: [], images: [] };
  const p = buildPromptFor('affiliate', {
    mode: 'compare', dp: 'amazon', cond,
    profile: { key: 'compare_conditional', path: 'compare', reply: 'offers', guidance: [] }
  });
  assert.match(p, /offer_badges: شارة قصيرة جداً لكل عرض/);
  assert.match(p, /«فيلدا — للمواصفات والمتانة»/);
  assert.match(html, /'image_prompts','offer_badges'/);
  assert.match(html, /offerBadges:arrN\(r\.offer_badges,3\)/);
  assert.match(html, /badge:String\(\(\(\(state\.last&&state\.last\.offerBadges\)\|\|\[\]\)\[\(b\.pos\|\|1\)-1\]\)\|\|''\)/);
});
