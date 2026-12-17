import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* البند ٤ (خلفية الكابشن في فواصل الصمت — بند ٢٥٠) والبند ٤ (Ken Burns للصورة الواحدة)
   من دفعة ١٧ ديسمبر ٢٠٢٦. */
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

const silenceSrc = [
  html.match(/var SIL_THR=[^\n]*\n/)[0],
  grab('silenceGapsOf'),
  grab('voiceSilenceWindows'),
  grab('inSilence'),
  'return {silenceGapsOf:silenceGapsOf,voiceSilenceWindows:voiceSilenceWindows,inSilence:inSilence};'
].join('\n');
const silence = new Function(silenceSrc)();

const kbSrc = [html.match(/var KB_ZOOM=[^\n]*\n/)[0], grab('clampN'), grab('kenBurnsAt'), 'return {kenBurnsAt:kenBurnsAt};'].join('\n');
const kb = new Function(kbSrc)();

const SR = 1000;
function tone(seconds, amp) { const a = new Float32Array(Math.round(seconds * SR)); for (let i = 0; i < a.length; i++) a[i] = amp * Math.sin(i / 3); return a; }
function quiet(seconds) { return new Float32Array(Math.round(seconds * SR)); }
function cat(...parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Float32Array(total);
  let at = 0;
  parts.forEach((p) => { out.set(p, at); at += p.length; });
  return out;
}

test('فجوة الصمت بين جملتين بتتلقّط من عيّنات الصوت', () => {
  const ch = cat(quiet(0.5), tone(0.5, 0.3), quiet(0.6), tone(0.4, 0.3));
  const gaps = silence.silenceGapsOf([ch], SR, {});
  assert.equal(gaps.length, 1, JSON.stringify(gaps));
  assert.ok(Math.abs(gaps[0].s - 1.0) < 0.03, 'بداية الفجوة: ' + gaps[0].s);
  assert.ok(Math.abs(gaps[0].e - 1.6) < 0.03, 'نهاية الفجوة: ' + gaps[0].e);
});

test('الصمت قبل الكلام وبعده مش فجوة — الكابشن في الافتتاحية بيفضل بخلفيته', () => {
  const ch = cat(quiet(0.4), tone(0.6, 0.3), quiet(0.5));
  assert.deepEqual(silence.silenceGapsOf([ch], SR, {}), []);
});

test('الفجوة الأقصر من الحد الأدنى (٠٫١ ث) مش بتتحسب', () => {
  const ch = cat(tone(0.3, 0.3), quiet(0.04), tone(0.3, 0.3));
  assert.deepEqual(silence.silenceGapsOf([ch], SR, {}), []);
});

test('الفجوة بتتحوّل لتوقيت الفيديو بمقدمة الصوت، والصمت بيتقرا صح', () => {
  const ch = cat(tone(0.4, 0.3), quiet(0.4), tone(0.4, 0.3));
  const buf = { numberOfChannels: 1, sampleRate: SR, getChannelData: () => ch };
  const wins = silence.voiceSilenceWindows(buf, 0.35);
  assert.equal(wins.length, 1);
  assert.ok(Math.abs(wins[0].s - 0.75) < 0.05, 'البداية: ' + wins[0].s);
  assert.equal(silence.inSilence(wins, 0.9), true);
  assert.equal(silence.inSilence(wins, 0.2), false);
  assert.equal(silence.inSilence(null, 0.9), false);
});

test('الرسم بيخفي مستطيل الكابشن في الصمت وبيسيبه بره الصمت', () => {
  assert.match(html, /CAP_PILL_ON=inSilence\(M&&M\.silences,t\)\?false:null;/);
  assert.match(html, /if\(CAP_PILL_ON===false\)return;/);
  assert.match(html, /var silences=voiceSilenceWindows\(voice&&voice\.buf,m\.lead\)/);
  assert.match(html, /silences:silences,/);
  assert.match(html, /if\(!\(wordIn\(mot,local,0,wOpt\)\.a>\.2\)\)return;/);
});

test('Ken Burns: زوم ١ ← ١٫١٥ في ٣ ثواني وبعدها يرجع، والاتجاه بيتبدل', () => {
  const a = kb.kenBurnsAt(0);
  assert.ok(Math.abs(a.sc - 1) < 1e-9, 'البداية لازم تكون ١: ' + a.sc);
  const mid = kb.kenBurnsAt(1.5);
  assert.ok(mid.sc > 1.03 && mid.sc < 1.12, 'نص الدورة: ' + mid.sc);
  const end = kb.kenBurnsAt(2.999);
  assert.ok(Math.abs(end.sc - 1.15) < 0.005, 'نهاية الدورة: ' + end.sc);
  const next = kb.kenBurnsAt(3.001);
  assert.ok(Math.abs(next.sc - 1.15) < 0.005, 'الدورة اللي بعدها بتبدأ من ١٫١٥: ' + next.sc);
  const back = kb.kenBurnsAt(5.999);
  assert.ok(Math.abs(back.sc - 1) < 0.005, 'الرجوع لـ١: ' + back.sc);
  const dirs = [0, 1, 2, 3].map((c) => kb.kenBurnsAt(c * 3 + 2.9));
  assert.ok(new Set(dirs.map((d) => d.fx.toFixed(2) + '/' + d.fy.toFixed(2))).size >= 3, 'الاتجاه مش بيتبدل');
  dirs.concat([a, mid, end]).forEach((s) => {
    assert.ok(s.fx >= 0 && s.fx <= 1 && s.fy >= 0 && s.fy <= 1, 'انزياح بره الكادر');
    assert.ok(s.sc >= 1 && s.sc <= 1.15 + 1e-9, 'زوم بره النطاق: ' + s.sc);
  });
});

test('الحركة بتتفعّل لصورة واحدة بس وبتتحفظ وضع العرض المختار', () => {
  assert.match(html, /kb:\(IMGS\.length===1\)/);
  assert.match(html, /KB_ON=!!\(M&&M\.kb\);KB_T=t;/);
  assert.match(html, /st=kbApply\(shotState\(sh,t\)\)/);
  assert.match(html, /if\(shape==='immersive'\)\{/);
  assert.match(html, /if\(shape==='split'\|\|shape==='top'\)\{/);
  assert.match(html, /if\(shape==='backdrop'\)\{/);
  assert.match(html, /function drawContain\(ctx,it,st,bw,bh\)\{/);
});
