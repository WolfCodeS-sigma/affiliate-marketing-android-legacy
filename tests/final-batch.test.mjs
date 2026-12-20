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

/* ---------- 1) وصف المنتج البصري ---------- */
const brief = (ptype, r) => new Function('ptype', 'return ' + grab('imageProductBrief'))(ptype)(r);

test('1: الحقل الجديد موجود في الـ schema وفي البرومبت', () => {
  assert.match(html, /'product_desc','visual_product_desc','post_time'/);
  assert.match(html, /- visual_product_desc: وصف بصري/);
  assert.match(html, /visualProductDesc:String\(r\.visual_product_desc\|\|''\)\.trim\(\)/);
});

test('1: الوصف البصري بيتحول لسطر appearance إنجليزي في البرومبت', () => {
  assert.equal(
    brief('bedding', { product_name: 'طقم مفارش', visualProductDesc: 'mint green cotton with silver lace trim' }),
    'product: طقم مفارش (bedding), appearance: mint green cotton with silver lace trim'
  );
});

test('1: من غير اسم منتج ولا وصف مفيش بريف (مفيش توليد صور)', () => {
  assert.equal(brief('bedding', {}), '');
  assert.equal(brief('bedding', { product_name: '  ', visualProductDesc: '  ' }), '');
});

test('1: الوصف البصري بيتشال منه السطور الجديدة وبيتقص عند حد معقول', () => {
  const out = brief(undefined, { product_name: 'Blanket', visualProductDesc: 'a\n\nb   c' + 'x'.repeat(400) });
  assert.ok(out.startsWith('product: Blanket, appearance: a b c'));
  assert.ok(!/[\r\n]/.test(out));
  assert.ok(out.length < 300);
});

/* ---------- 2) الزوايا الأربعة ---------- */
test('2: خمس أدوار، فيهم use2 بموضع after_use', () => {
  assert.match(html, /\{id:'use2',label:'الاستخدام — زاوية تانية',stage:2,idx:1,pos:'after_use',extra:'.+?'\}/);
  assert.match(html, /LINE_OF_ROLE=\{problem:0,use:2,use2:2,result:3\}/);
  assert.match(html, /var ROLES=\{problem:'المشكلة',use:'الاستخدام',use2:'الاستخدام',result:'النتيجة',cta:'الدعوة'\}/);
  assert.match(html, /id="im-gen-use2"/);
});

test('2: problem2 و use2 بياخدوا مكانهم بعد دورهم الأساسي، مش آخر الكادر', () => {
  assert.match(html, /role\.pos==='after_use'\)\{var ux=-1,q;for\(q=0;q<IMGS\.length;q\+\+\)if\(IMGS\[q\]\.role==='use'\)ux=q;pos=ux>=0\?ux\+1:/);
  assert.match(html, /addCanvas\(c,role\.id==='problem2'\?'problem':\(role\.id==='use2'\?'use':role\.id\),pos\)/);
});

test('2: extra الزاوية التانية مختلف فعلاً عن extra الدور الأساسي', () => {
  const roles = html.slice(html.indexOf('var IMG_ROLES=['), html.indexOf('var IMG_BUSY={}'));
  const extras = [...roles.matchAll(/extra:'([^']*)'/g)].map(m => m[1]);
  assert.equal(extras.length, 5);
  assert.notEqual(extras[0], extras[1]);
  assert.notEqual(extras[2], extras[3]);
});

/* ---------- 3) صور المستخدم في مرحلة المنتج ---------- */
const STAGES = ['المشكلة', 'المنتج', 'الاستخدام', 'النتيجة', 'الدعوة'];
const assign = new Function('STAGES', 'normAr', 'kwScore',
  grab('itemStageOf') + '\nreturn ' + grab('assignStages'))(STAGES, t => String(t || '').toLowerCase(), () => 0);

test('3: الصور المرفوعة بتروح كلها لمرحلة المنتج، مش موزعة على المراحل الفاضية', () => {
  const st = assign([{}, {}, {}], null, [], ['أ', 'ب', 'ج', 'د', 'ه']);
  assert.deepEqual(st[1], [0, 1, 2]);
  assert.deepEqual(st[0], []);
  assert.deepEqual(st[2], []);
  assert.deepEqual(st[3], []);
});

test('3: اللي المستخدم اختارله مرحلة بنفسه بيفضل في مرحلته', () => {
  const st = assign([{ stage: 3 }, {}, { role: 'problem' }], null, [], null);
  assert.deepEqual(st[3], [0]);
  assert.deepEqual(st[1], [1]);
  assert.deepEqual(st[0], [2]);
});

/* ---------- 4) توليد الصورة ما يعلّقش الزرار ---------- */
test('4: مهلة التوليد (٦٠ ثانية بعد دفعة ١٧ ديسمبر) وبترجع الزرار لحاله في finally', () => {
  assert.match(html, /IMG_GEN_TIMEOUT_MS=60000/);
  assert.match(html, /return imgGenTimeout\(imgGen\(pr,\{product:brief,/);
  assert.match(html, /IMG_GEN_TIMEOUT_MS\)\.then\(function\(blob\)\{/);
  assert.match(html, /\}\)\.finally\(function\(\)\{IMG_BUSY\[id\]=false;if\(btn\)btn\.disabled=false;\}\);/);
  assert.doesNotMatch(html, /\}\)\.then\(function\(v\)\{IMG_BUSY\[id\]=false;if\(btn\)btn\.disabled=false;return v\}\);/);
  assert.match(html, /imgTimeout\)\?e\.message:imgError\(e\)/);
});

/* ---------- 5) مربع المنتج في صورة النتيجة ---------- */
test('5: مربع المنتج 2.5 ضعف بسقف 72% من العرض', () => {
  assert.match(html, /var ps0=Math\.round\(Math\.min\(W,H\)\*\.30\)/);
  assert.match(html, /var boxW=Math\.min\(Math\.round\(ps0\*2\.5\),Math\.round\(W\*\.72\)\),boxH=Math\.round\(ps0\*2\.5\)/);
  assert.match(html, /g\.drawImage\(real\.c,\(px\+boxW\/2\)-dw\/2,\(py\+boxH\/2\)-dh\/2,dw,dh\)/);
});

/* ---------- 6) مربع السعر ---------- */
const PILL_W = 1080, PILL_X = 1080 * 0.80;
function pillRun(text) {
  /* قماشة وهمية: عرض النص بيتناسب مع مقاس الخط زي الكانفس الحقيقي */
  let size = 34;
  const fake = {
    save() {}, restore() {}, translate() {}, scale() {}, beginPath() {}, moveTo() {},
    arcTo() {}, closePath() {}, fill() {}, stroke() {}, fillText() {},
    set font(v) { const m = /(\d+(?:\.\d+)?)px/.exec(String(v)); if (m) size = +m[1]; },
    get font() { return '800 ' + size + 'px Cairo'; },
    measureText: t => ({ width: String(t).length * size * 0.55 })
  };
  const run = new Function('FONT', 'emoSafe', 'window', 'var PILL_LAST=null;' + grab('pill') +
    ';return {call:pill,get:function(){return PILL_LAST}}')('Cairo', t => t, {});
  run.call(fake, PILL_W, 420, text, PILL_X, 210, 34, '#ffd166', '#2b1b00', 1);
  return run.get();
}

test('6: المربع بيفضل جوه الكادر مهما طال النص', () => {
  const short = pillRun('السعر');
  assert.ok(short.cx + short.w / 2 <= PILL_W * 0.96 + 0.5, 'short: ' + JSON.stringify(short));
  const long = pillRun('تفاصيل الجملة والقطاعي في الرسائل الخاصة جدا جدا جدا');
  assert.ok(long.cx + long.w / 2 <= PILL_W * 0.96 + 0.5, 'long: ' + JSON.stringify(long));
  assert.ok(long.cx - long.w / 2 >= PILL_W * 0.04 - 0.5, 'long left: ' + JSON.stringify(long));
});

test('6: الحلقة اللي بترسم السعر بتاخد نفس مقاس المربع المرسوم', () => {
  assert.match(html, /if\(PILL_LAST&&PILL_LAST\.w>0\)\{pw=PILL_LAST\.w;rcx=PILL_LAST\.cx;rrs=PILL_LAST\.size\}/);
  /* نفس المقاس، والوضع الافتراضي (المتناغم) بيرسم نفس الحلقة لما تكون هي الستيكر النشط */
  assert.match(html, /drawRing\(ctx,rcx,yPrice,rrx,rry,rv,ringShape\)/);
  assert.match(html, /var rrx=pw\/2\+15\*u,rry=rrs\*\.9\+11\*u;/);
  assert.match(html, /var ringShape=\(lb\.ring&&lb\.ring!=='none'\)\?lb\.ring:null;/);
  assert.match(html, /عبارة قصيرة جداً من كلمتين إلى ثلاث كلمات بحد أقصى تدعو للسؤال عن السعر/);
});

/* ---------- 7) الكلمة الكبيرة ---------- */
test('7: الكلمة الكبيرة بحد واحد وملء واحد، مفيش 12 نسخة متراكمة', () => {
  const marker = 'var bws=Math.round(W*130/1080)';
  const i0 = html.indexOf(marker);
  const i = html.indexOf(marker, i0 + 10); /* الرسم جوه renderFrame، مش دالة القياس */
  const j = html.indexOf('ctx.restore();', i);
  const block = html.slice(i, j);
  assert.doesNotMatch(block, /for\(var bi=0;bi<12;bi\+\+\)/);
  assert.match(block, /ctx\.lineWidth=bstk\*2/);
  assert.match(block, /strokeText\(bigWord,W\/2,H\/2\)/);
  assert.match(block, /fillStyle='#ffffff';ctx\.fillText\(bigWord,W\/2,H\/2\)/);
});

/* ---------- 8) الكابشن والخط الأصفر ---------- */
test('8: عرض سطر الكابشن 62% من الكادر (المنطقة الوسطى النظيفة)', () => {
  /* كان 78% من الكادر، وبقى 62% في بند «سطر الشرح في المنطقة الوسطى» (١٦ ديسمبر ٢٠٢٦) */
  assert.match(html, /function capWrap\(ctx,text,maxW,bidi\)\{/);
  assert.match(html, /var CAP_MAX_W_FRAC=\.62/);
  assert.match(html, /var maxW=\(CAP_SAFE\?Math\.min\(W\*CAP_MAX_W_FRAC,CAP_SAFE\.right-CAP_SAFE\.left\):W\*CAP_MAX_W_FRAC\),maxH=H\*CAP_MAX_H/);
  assert.match(html, /function kinetic\([^)]*\)\{[\s\S]{0,400}capFit\(ctx,W,H,text,size,bidi\)/);
  assert.ok(!/W\*\.78/.test(html.split('function capFit')[1].split('function kinetic')[0]), 'العرض القديم 78% لسه موجود');
});

test('8: عرض الخط الأصفر من حدود الحبر الفعلية لآخر سطر', () => {
  assert.match(html, /inkW=mt\.actualBoundingBoxLeft\+mt\.actualBoundingBoxRight/);
  assert.match(html, /CAP_BOX=\{y:y0\+\(lines\.length-1\)\*lh\+sz\*\.72,w:inkW,cx:W\/2,rtl:true\}/);
  assert.match(html, /var w=b\.w,left=b\.cx-w\/2;/);
  assert.doesNotMatch(html, /var w=b\.w\*\.92/);
  assert.match(html, /if\(b\.rtl!==false\)\{ctx\.moveTo\(left\+w,b\.y\);ctx\.lineTo\(left\+w-w\*prog,b\.y\)\}/);
});

test('8: الخطوط بتستنى قبل أي رندر', () => {
  assert.match(html, /return \(window\.fontsReady\?fontsReady\(\):Promise\.resolve\(true\)\)\.then\(function\(\)\{return finalVoice\(\)\}\)/);
});
