import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptFor, html } from './prompt-harness.mjs';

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

const AFF = buildPromptFor('affiliate', { aff: 'https://www.amazon.eg/dp/B0TEST' });
const FURN = buildPromptFor('furniture', { dp: 'own' });

/* ---------- النص: الخاتمة تكمّل على البداية ---------- */

test('البرومبت بيطلب جملة ربط تكمّل نحوياً أول جملة، وبيمنع أي خاتمة توقف نهائية', () => {
  for (const p of [AFF, FURN]) {
    assert.match(p, /جملة الربط دي لازم تكمّل نحوياً أول جملة في المشهد الأول/);
    assert.match(p, /ممنوع أي خاتمة توقف نهائية \(زي «شكراً للمشاهدة» أو «إلى اللقاء» أو «سلام»\) أو نقطة توقف طويلة في آخر tts5/);
  }
});

test('إعادة كتابة الخاتمة بتمنع الخاتمة الجامدة كمان', () => {
  assert.match(html, /وممنوع أي خاتمة توقف نهائية \(زي «شكراً للمشاهدة» أو «إلى اللقاء» أو «سلام»\) — جملة الربط لازم تكمّل نحوياً أول جملة في الفيديو/);
});

test('كاشف الخاتمة الجامدة: بيمسك الشكر والوداع، وبيسيب جملة الربط العادية', () => {
  const src = [
    html.match(/var LOOP_TAIL_DUP=[^\n]*\n/)[0],
    html.match(/var LOOP_STOP=[^\n]*\n/)[0],
    html.match(/var LOOP_BAD_END=[^\n]*\n/)[0],
    grab('loopNorm'), grab('loopTailBad'), grab('loopTailOf'),
  ].join('\n');
  const api = new Function(src + '\nreturn {loopTailBad:loopTailBad,loopTailOf:loopTailOf};')();
  for (const bad of ['شكراً للمشاهدة!', 'شكرا على المشاهدة', 'إلى اللقاء', 'الى اللقاء', 'سلام', 'مشاهدة ممتعة', 'تابعونا']) {
    assert.equal(api.loopTailBad(api.loopTailOf('الطقم ده هيغيّر شكل أوضتك. ' + bad)), true, bad);
  }
  for (const ok of ['وهنا تبدأ الحكاية من أول وجديد', 'وكل حاجة بتبدأ من سؤالك الأول']) {
    assert.equal(api.loopTailBad(ok), false, ok);
  }
});

/* ---------- الصوت: مفيش قص، وصمت ختامي ٠٫٣ ث للحلقة (قرار المستخدم ٢٠ ديسمبر ٢٠٢٦) ---------- */

test('ثوابت المدة: صمت ختامي ٠٫٣ ث ومفيش قص للصوت', () => {
  assert.match(html, /var LEAD=\.35,TAIL=\.3,LOOP_TAIL=\.3;/);
  assert.equal(/VOICE_TAIL_KEEP/.test(html), false, 'ثابت القص اتشال');
  assert.equal(/function trimBufferTail\(/.test(html), false, 'دالة القص اتشالت');
  assert.equal(/function lastLoudAt\(/.test(html), false, 'دالة آخر عيّنة مسموعة اتشالت مع القص');
});

test('prepVoice ما بيقصش الصوت خالص وبيحسب المدة من الصوت كامل + الصمت الختامي', () => {
  const pv = grab('prepVoice');
  assert.equal(/trimBufferTail|slice\(|subarray\(/.test(pv), false, 'مفيش أي بتر في prepVoice');
  assert.match(html, /lead=LEAD;total=lead\+voice\.dur\+TAIL;/);
});

/* ---------- الصورة: آخر فريم = أول فريم ---------- */

test('مدة انتقال النهاية للحلقة ٠٫٣٥ ث والتلاشي بيقفل على ١ عند آخر فريم', () => {
  const src = [html.match(/var LOOP_XFADE=[^\n]*\n/)[0], grab('loopBlend'), 'function clampN(v,a,b){return v<a?a:(v>b?b:v)}'].join('\n');
  const api = new Function(src + '\nreturn {loopBlend:loopBlend,LOOP_XFADE:LOOP_XFADE};')();
  assert.equal(api.LOOP_XFADE, 0.35);
  const total = 20;
  assert.equal(api.loopBlend(total, total, api.LOOP_XFADE), 1, 'آخر فريم = فريم البداية بالكامل');
  assert.equal(api.loopBlend(total - api.LOOP_XFADE, total, api.LOOP_XFADE), 0, 'الانتقال يبدأ من صفر');
  assert.equal(api.loopBlend(total - 1, total, api.LOOP_XFADE), 0, 'قبل نافذة الانتقال مفيش تأثير');
  const mid = api.loopBlend(total - api.LOOP_XFADE / 2, total, api.LOOP_XFADE);
  assert.ok(mid > 0.4 && mid < 0.6, 'نص النافذة عند ~٠٫٥: ' + mid);
  let prev = -1;
  for (let t = total - api.LOOP_XFADE; t <= total; t += 0.01) {
    const a = api.loopBlend(t, total, api.LOOP_XFADE);
    assert.ok(a >= prev, 'التلاشي تصاعدي');
    prev = a;
  }
});

test('الفريم المحفوظ للحلقة هو الفريم الأول الحقيقي (t=0) مش لقطة بعد ما المشهد استقر', () => {
  assert.match(html, /SEAM_T=LOOP_XFADE,SEAM_AT=0;/);
  /* ٦) اللقطة بقت نسخة من الكانفس بعد رسم الفريم الأول نفسه (مش رندر متداخل بيرسم نسخة مختلفة شوية) */
  assert.match(html, /scv\.getContext\('2d'\)\.drawImage\(ctx\.canvas,0,0,W,H\);M\.seamCv=scv/);
  assert.match(html, /if\(!M\.seamCv&&!M\.seamBusy&&t<\.05&&M\.shots\)\{/);
  assert.equal(/at=Math\.min\(SEAM_AT/.test(html), false, 'مفيش لقطة متأخرة بعد ٠٫٥٥ ث');
});

test('طبقة الانتقال بترسم فوق الكادر كله بنفس دالة التلاشي في مساري التصدير', () => {
  assert.match(html, /if\(M\.seamCv&&M\.total>SEAM_T\*2&&t>M\.total-SEAM_T\)\{var sa=loopBlend\(t,M\.total,SEAM_T\);/);
  assert.match(html, /ctx\.drawImage\(M\.seamCv,0,0,W,H\)/);
  /* نفس renderFrame بيستخدمه WebCodecs وMediaRecorder */
  assert.match(html, /renderFrameTimed\(ctx,W,H,Math\.min\(i\/WC_FPS,total\),mdl,V\.wolfVideoRenderer\)/);
  assert.match(html, /renderFrameTimed\(ctx,W,H,Math\.min\(t,total\),mdl,V\.wolfVideoRenderer\)/);
});
