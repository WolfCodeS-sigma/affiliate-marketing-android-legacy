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

test('the muxers are inlined so the app needs no network at runtime', () => {
  assert.match(html, /<script>"use strict";var Mp4Muxer=\(\(\)=>/);
  assert.match(html, /<script>"use strict";var WebMMuxer=\(\(\)=>/);
  assert.doesNotMatch(html, /<script[^>]+src="[^"]*mp4-muxer/);
  assert.doesNotMatch(html, /<script[^>]+src="[^"]*webm-muxer/);
});

test('the offline path encodes frame i at t=i/24 with a fixed timestamp', () => {
  assert.match(html, /var WC_FPS=24,WC_KEYFRAME=48,WC_VBITRATE=2500000,WC_ABITRATE=128000/);
  assert.match(wc, /Math\.round\(total\*WC_FPS\)/);
  assert.match(wc, /renderFrame\(ctx,W,H,Math\.min\(i\/WC_FPS,total\),mdl,V\.wolfVideoRenderer\)/);
  assert.match(wc, /new window\.VideoFrame\(cv,\{timestamp:Math\.round\(i\*1e6\/WC_FPS\),duration:Math\.round\(1e6\/WC_FPS\)\}\)/);
  assert.match(wc, /keyFrame:i%WC_KEYFRAME===0/);
  assert.doesNotMatch(wc, /setTimeout\([^)]*frameMs/);
});

test('H.264 + AAC in MP4 first, VP9/VP8 + Opus in WebM as the fallback', () => {
  assert.match(wc, /avc1\.42E01F/);
  assert.match(wc, /mp4a\.40\.2/);
  assert.match(wc, /vp09\.00\.10\.08/);
  assert.match(wc, /vcodec:'vp8'/);
  assert.match(wc, /acodec:'opus'/);
  assert.match(wc, /VideoEncoder\.isConfigSupported/);
  assert.match(wc, /AudioEncoder\.isConfigSupported/);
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
