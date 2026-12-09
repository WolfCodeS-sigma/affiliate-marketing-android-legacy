import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

function slice(src, marker) {
  const i = src.indexOf(marker);
  assert.ok(i > -1, 'missing ' + marker);
  let d = 0;
  for (let k = src.indexOf('{', i); k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + marker);
}

const reset = slice(html, 'function resetOperation(reason)');

test('the reset clears the comparison state itself, not a window copy that does not exist', () => {
  assert.ok(!/window\.CMP/.test(reset), 'the reset still guards on window.CMP, which is never set');
  assert.match(reset, /CMP\.last=null;CMP\.offers=\[\];CMP\.src=''/, 'CMP.last/offers/src survive the reset');
  assert.match(reset, /cmpPickIdx=null/, 'the picked comparison row survives the reset');
  assert.match(reset, /#cmp-status/, 'the comparison status line survives the reset');
});

test('the reset clears the operation audio, not the app settings', () => {
  assert.match(reset, /VOICE\.engine=null;VOICE\.mic=null;VOICE\.external=null;VOICE\.src='engine'/, 'the recorded/generated audio survives the reset');
  assert.match(reset, /updateVoiceUI\(\)/, 'the voice panel is not repainted after the reset');
  assert.ok(!/localStorage\.clear\(\)/.test(reset), 'the reset wipes all of localStorage, which would kill settings and history');
  assert.ok(!/aff_history/.test(reset), 'the reset touches the archive history');
});

test('the stored images are cleared after any save that was already running', () => {
  assert.match(reset, /imagePersistChain=imagePersistChain\.then\(function\(\)\{return clearStoredImages\(\)\}\)/, 'the image store can be rewritten by an in-flight save after the reset');
  assert.match(reset, /imageGen\+\+/, 'pending image saves are not invalidated');
});

test('the reset clears the video result on screen, not only the blob', () => {
  assert.match(reset, /V\.blob=null;V\.url='';V\.ext='webm'/, 'the video blob survives');
  assert.match(reset, /#v-stage/, 'the video stage stays on screen');
  assert.match(reset, /#v-actions/, 'the video action buttons stay on screen');
});
