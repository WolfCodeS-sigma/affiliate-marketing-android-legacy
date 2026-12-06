import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

function between(start, end) {
  const i = html.indexOf(start);
  assert.ok(i > -1, `missing marker: ${start}`);
  const j = html.indexOf(end, i);
  assert.ok(j > i, `missing end marker after ${start}: ${end}`);
  return html.slice(i, j);
}

const resetBody = between('function resetOperation(reason){', 'function initReset(){');

test('reset clears the whole product operation', () => {
  assert.match(resetBody, /state\.last=null/);
  assert.match(resetBody, /localStorage\.removeItem\('aff_last'\)/);
  assert.match(resetBody, /store\.set\(STK,\{\}\)/);
  assert.match(resetBody, /IMGS\.length=0/);
  assert.match(resetBody, /clearStoredImages\(\)/);
  assert.match(resetBody, /cmpPickIdx=null/);
  assert.match(resetBody, /'in-product','in-offers','in-aff'/);
  assert.match(resetBody, /'o-hook','o-price'/);
  assert.match(resetBody, /#results/);
});

test('reset keeps app settings, history, logs and the API key', () => {
  for (const key of ['aff_settings', 'aff_history', 'aff_log', 'aff_perf_log', 'aff_compare_notice', 'WolfSecureStore']) {
    assert.ok(!resetBody.includes(key), `reset must not touch ${key}`);
  }
});

test('a pending image write cannot bring deleted images back', () => {
  assert.match(resetBody, /imageGen\+\+;clearTimeout\(imagePersistTimer\)/);
  assert.match(html, /if\(gen!==imageGen\)return;return persistImageSnapshot/);
});

test('cold start resets before anything is restored', () => {
  const boot = between('async function bootApp(){', 'bootApp().catch');
  assert.match(boot, /if\(isColdStart\(\)\)resetOperation\('silent'\)/);
  assert.ok(boot.indexOf('resetOperation') < boot.indexOf('loadSettings()'), 'reset must run before settings/state load');
  assert.match(boot, /if\(!resetJustRan\)\{try\{await restoreImages\(\)/);
  assert.ok(boot.indexOf('if(!resetJustRan)') < boot.indexOf('if(state.last&&state.last.product)'), 'image restore guard must precede the aff_last restore block');
});

test('aff_last is never restored after a reset', () => {
  assert.match(html, /state\.last=null;state\.busy=false;/);
  const boot = between('async function bootApp(){', 'bootApp().catch');
  assert.match(boot, /if\(state\.last&&state\.last\.product\)/);
  assert.match(resetBody, /localStorage\.removeItem\('aff_last'\)/);
});

test('the reset button opens a two-button confirmation message', () => {
  assert.match(html, /id="btn-reset"/);
  assert.ok(!html.includes('تأكيد التصفير؟'), 'no double-tap confirmation on the same button');
  const init = between('function initReset(){', 'function isColdStart(){');
  assert.match(init, /b\.addEventListener\('click',function\(\)\{openResetConfirm\(\)\}\)/);
  assert.match(init, /'#reset-confirm-yes'\);if\(yes\)yes\.addEventListener\('click',function\(\)\{closeResetConfirm\(\);resetOperation\(\)\}\)/);
  assert.match(init, /'#reset-confirm-no'\);if\(no\)no\.addEventListener\('click',function\(\)\{closeResetConfirm\(\)\}\)/);
  const box = between('<div class="modal" id="reset-confirm"', '</div>\n          </div>');
  assert.match(box, /id="reset-confirm-yes"[^>]*>تصفير دلوقتي</);
  assert.match(box, /id="reset-confirm-no"[^>]*>إلغاء</);
  assert.match(resetBody, /closeResetConfirm\(\);/);
  assert.match(resetBody, /if\(reason!=='silent'\)toast\('اتصفّرت العملية الحالية','ok'\)/);
});

test('saving the video offers the reset, and "remind me later" waits exactly five minutes', () => {
  assert.match(html, /RESET_DELAY_MS=5\*60\*1000/);
  assert.match(html, /تم حفظ الفيديو في المعرض بنجاح','ok'\);\s*showResetPrompt\(\);/);
  const later = between('function armResetPromptLater(){', 'function checkPendingReset(){');
  assert.match(later, /store\.set\(RESET_PENDING_KEY,Date\.now\(\)\+RESET_DELAY_MS\)/);
  assert.match(later, /setTimeout\(function\(\)\{resetTimer=0;showResetPrompt\(\)\},RESET_DELAY_MS\)/);
  assert.match(html, /id="v-reset-now"/);
  assert.match(html, /id="v-reset-later"/);
  assert.match(html, /فكرني بعدين/);
});

test('a deferred reset prompt survives a reload', () => {
  const chk = between('function checkPendingReset(){', 'function resetOperation(reason){');
  assert.match(chk, /store\.get\(RESET_PENDING_KEY,0\)/);
  assert.match(chk, /showResetPrompt\(\)/);
});
