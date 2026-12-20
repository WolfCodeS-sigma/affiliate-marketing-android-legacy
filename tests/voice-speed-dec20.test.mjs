import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* بند ٣ من دفعة ٢٠ ديسمبر (اختبار الهاتف على 20b):
   الصوت كان بيتقص لمطابقة «المدة المستهدفة» فآخر جملة بتتبتر عند 00:29 والحلقة بتتكسر.
   المطلوب: مفيش قص خالص، والسرعة اليدوية هي الأساس، وضبط مرن ٠٫٨×–١٫٧× مع إشعار للمستخدم،
   والصمت الختامي ٠٫٣ ث. */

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

test('مفيش قص للصوت في أي مكان: لا trimBufferTail ولا بتر في prepVoice', () => {
  assert.equal(/trimBufferTail/.test(html), false);
  assert.equal(/VOICE_TAIL_KEEP/.test(html), false);
  const pv = grab('prepVoice');
  assert.equal(/\.subarray\(|\.slice\(0,|trim/i.test(pv), false, 'prepVoice ما بيبترش الصوت');
});

test('مدة الفيديو = الصوت كامل + ٠٫٣ ث صمت ختامي للحلقة', () => {
  assert.match(html, /var LEAD=\.35,TAIL=\.3,LOOP_TAIL=\.3;/);
  assert.match(html, /lead=LEAD;total=lead\+voice\.dur\+TAIL;/);
});

test('الضبط التلقائي للسرعة في نطاق ٠٫٨–١٫٧ فقط، والسرعة اليدوية هي الأساس', () => {
  const api = new Function('function clampN(x,a,b){return x<a?a:(x>b?b:x)}var SPEED_FIT_MIN=.8,SPEED_FIT_MAX=1.7;'
    + grab('fitRateForTarget') + '\nreturn fitRateForTarget;')();
  assert.equal(api(1, 20, 15), 1.33);
  assert.equal(api(1, 12, 15), 0.8);
  assert.equal(api(1, 60, 15), 1.7);
  assert.equal(api(0.9, 20, 15), 1.2, 'السرعة اليدوية ٠٫٩ هي الأساس');
  assert.equal(api(1, 30, 0), 1, 'مدة تلقائية = مفيش تدخل في السرعة');
  assert.match(html, /var SPEED_FIT_MIN=\.8,SPEED_FIT_MAX=1\.7;/);
});

test('إشعار واضح لما التطبيق يسرّع أو يبطّئ الصوت تلقائياً', () => {
  const toasts = [];
  const el = { hidden: true, textContent: '' };
  const api = new Function('toast', '$', 'speedNoticeKey',
    grab('speedFitNotice') + '\nreturn {speedFitNotice:speedFitNotice,getKey:function(){return speedNoticeKey}};'
  )((m) => toasts.push(m), () => el, '');
  api.speedFitNotice(1, 1.3, 15);
  assert.equal(toasts.length, 1);
  assert.match(toasts[0], /تسريع/);
  assert.match(toasts[0], /1\.3/);
  assert.match(toasts[0], /15/);
  assert.equal(el.hidden, false);
  assert.match(el.textContent, /تسريع/);
  /* نفس الضبط ما بيكررش الإشعار */
  api.speedFitNotice(1, 1.3, 15);
  assert.equal(toasts.length, 1, 'الإشعار اتكرر لنفس الضبط');
  api.speedFitNotice(1, 0.85, 20);
  assert.equal(toasts.length, 2);
  assert.match(toasts[1], /تبطيئ/);
  assert.match(toasts[1], /0\.85/);
});

test('finalVoice بينادي الإشعار بس لما السرعة تتغيّر فعلاً', () => {
  const body = grab('finalVoice');
  assert.match(body, /var want=fitRateForTarget\(rate,timing\.dur,tgt\);/);
  assert.match(body, /if\(Math\.abs\(want-rate\)>\.001\)\{/);
  assert.match(body, /speedFitNotice\(rate,want,tgt\);/);
  assert.match(body, /stretchBuffer\(buffer,timing\.rate\)/, 'التمديد الزمني بيحافظ على الطبقة');
});

test('عنصر الإشعار موجود في الاستوديو جنب سلايدر السرعة', () => {
  assert.match(html, /id="v-speed-fit"/);
  assert.match(html, /id="v-speed" type="range" min="0\.1" max="2"/, 'التحكم اليدوي في السرعة لسه زي ما هو');
});
