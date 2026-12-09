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

const wc = between('function wcCandidates(){', 'function makeVideo(cfg){');
const make = between('function makeVideo(cfg){', '/* ---- Opening picker (one tap) and 3-variant render ---- */');

test('only mp4-muxer is inlined; no webm muxer ships', () => {
  assert.match(html, /<script>"use strict";var Mp4Muxer=\(\(\)=>/);
  assert.doesNotMatch(html, /WebMMuxer/);
  assert.doesNotMatch(html, /webm-muxer/);
});

test('the offline path encodes frame i at t=i/24 with a fixed timestamp', () => {
  assert.match(html, /var WC_FPS=24,WC_KEYFRAME=48,WC_VBITRATE=2500000,WC_ABITRATE=128000/);
  assert.match(wc, /Math\.round\(total\*WC_FPS\)/);
  assert.match(wc, /renderFrame(?:Timed)?\(ctx,W,H,Math\.min\(i\/WC_FPS,total\),mdl,V\.wolfVideoRenderer\)/);
  assert.match(wc, /new window\.VideoFrame\(cv,\{timestamp:Math\.round\(i\*1e6\/WC_FPS\),duration:Math\.round\(1e6\/WC_FPS\)\}\)/);
  assert.match(wc, /keyFrame:i%WC_KEYFRAME===0/);
  assert.doesNotMatch(wc, /setTimeout\([^)]*frameMs/);
});

test('MP4 with H.264 + AAC is the only format offered', () => {
  assert.match(wc, /return \[\{ext:'mp4',mime:'video\/mp4',kind:'mp4',vcodec:'avc1\.42E01F',acodec:'mp4a\.40\.2'\}\];/);
  assert.doesNotMatch(wc, /vcodec:'vp8'|vp09\.|acodec:'opus'|WebMMuxer|V_VP8|V_VP9|A_OPUS/);
  assert.match(wc, /VideoEncoder\.isConfigSupported/);
  assert.match(wc, /AudioEncoder\.isConfigSupported/);
  assert.match(wc, /video:\{codec:'avc'/);
  assert.match(wc, /audio:\{codec:'aac'/);
});

test('AAC or H.264 unsupported means null, so the old path runs', () => {
  assert.match(wc, /if\(!r\[0\]\|\|!r\[0\]\.supported\|\|!r\[1\]\|\|!r\[1\]\.supported\)return null;/);
  assert.match(wc, /if\(!window\.Mp4Muxer\)return Promise\.resolve\(null\);/);
});

test('audio is sample-exact and trimmed to the video length', () => {
  assert.match(wc, /new window\.AudioData\(\{format:'f32-planar'/);
  assert.match(wc, /Math\.min\(mix\.length,Math\.round\(total\*rate\)\)/);
  assert.match(wc, /timestamp:Math\.round\(as\*1e6\/rate\)/);
});

test('the encoder queue is bounded and every frame is closed and flushed', () => {
  assert.match(wc, /encodeQueueSize<=max/);
  assert.match(wc, /wcDrain\(venc,4\)/);
  assert.match(wc, /vf\.close\(\)/);
  assert.match(wc, /ad\.close\(\)/);
  assert.match(wc, /venc\.flush\(\),aenc\.flush\(\)/);
  assert.match(wc, /venc\.close\(\)/);
  assert.match(wc, /aenc\.close\(\)/);
});

test('the MediaRecorder path is kept untouched as the fallback', () => {
  assert.match(wc, /if\(!window\.VideoEncoder\|\|!window\.AudioEncoder\|\|!window\.VideoFrame\|\|!window\.AudioData\)return Promise\.resolve\(null\)/);
  assert.match(make, /return wcExport\(W,H,mdl,mix\)\.then\(function\(off\)\{/);
  assert.match(make, /if\(off\)\{V\.ext=off\.ext;return off\.blob\}/);
  assert.match(make, /cv\.captureStream\(0\)/);
  assert.match(make, /vtrack\.requestFrame\(\)/);
  assert.match(make, /new MediaRecorder\(stream,/);
  assert.match(make, /pickMime\(\)/);
});

test('cancel still stops the export', () => {
  assert.match(wc, /if\(V\.cancel\)return Promise\.reject\(new Error\('cancel'\)\)/);
  assert.match(make, /if\(V\.cancel\)\{try\{srcNode\.stop\(\)\}/);
});
