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

/* ---------- الصوت: صمت آخر الفيديو ≤ ٠٫١٥ ث ---------- */

test('ثوابت الصمت: القص + المدة التكميلية ما يعدّيوش ٠٫١٥ ثانية', () => {
  const m = /var LEAD=([\d.]+),TAIL=([\d.]+),VOICE_TAIL_KEEP=([\d.]+),TAIL_MAX=([\d.]+);/.exec(html);
  assert.ok(m, 'ثوابت الصمت موجودة');
  const [, , tail, keep, max] = m.map(Number);
  assert.ok(max <= 0.15, 'سقف الصمت ' + max);
  assert.ok(keep + tail <= max + 1e-9, 'قص ' + keep + ' + مدة ' + tail + ' ≤ ' + max);
});

test('lastLoudAt بيحدد آخر عيّنة مسموعة، وtrimBufferTail بيقص عليها', () => {
  const src = [
    html.match(/var LEAD=[^\n]*\n/)[0],
    grab('lastLoudAt'), grab('trimBufferTail'),
  ].join('\n');
  const SR = 1000;
  function fakeBuf(seconds, loudUntil) {
    const n = seconds * SR;
    const d = new Float32Array(n);
    for (let i = 0; i < n; i++) d[i] = (i / SR) < loudUntil ? 0.4 : 0;
    return { sampleRate: SR, length: n, duration: seconds, numberOfChannels: 1, getChannelData: () => d };
  }
  const make = (buf, n) => ({ sampleRate: SR, length: n, duration: n / SR, numberOfChannels: 1, getChannelData: () => new Float32Array(n) });
  const api = new Function('getAC', src + '\nreturn {lastLoudAt:lastLoudAt,trimBufferTail:trimBufferTail};')(() => ({ createBuffer: (c, n) => make(null, n) }));

  const b = fakeBuf(3, 2); /* كلام لحد ٢ ث، وبعده ثانية صمت */
  assert.equal(api.lastLoudAt(b), 2);
  const cut = api.trimBufferTail(b, 0.05);
  assert.equal(cut.duration, 2.05, 'القص على آخر صوت + ٠٫٠٥');
  assert.equal(api.trimBufferTail(fakeBuf(2, 1.99), 0.05).duration, 2, 'بافر مفيهوش صمت ما بيتقصش');
});

test('prepVoice بيقص صمت آخر الملف ويحدّث المدة قبل حساب طول الفيديو', () => {
  const pv = grab('prepVoice');
  assert.match(pv, /trimBufferTail\(v\.buf,VOICE_TAIL_KEEP\)/);
  assert.match(pv, /v\.dur=cutTail\.duration/);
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
