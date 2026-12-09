import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* الكليب المدموج بيتفحص من ملف الشخصية نفسه: أول جزئين ثانية لازم يكونوا نفس حركة الشد بالحرف،
   وبعد كده حركة تانية (النظرة حوالين). كده «شد + لوك في مقطع واحد» متحقق من الأصل مش من الكود. */
function readGlb(file) {
  const buf = fs.readFileSync(file);
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let off = 12, json = null, bin = null;
  while (off < buf.length) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    const body = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(body));
    if (type === 0x004E4942) bin = body;
    off += 8 + len + ((4 - (len % 4)) % 4);
  }
  const binStart = bin.byteOffset - buf.byteOffset;
  const accessor = (i) => {
    const a = json.accessors[i], bv = json.bufferViews[a.bufferView];
    const start = binStart + (bv.byteOffset || 0) + (a.byteOffset || 0);
    const comps = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
    const out = [];
    for (let k = 0; k < a.count; k++) {
      const row = [];
      for (let c = 0; c < comps; c++) row.push(dv.getFloat32(start + (k * comps + c) * 4, true));
      out.push(row);
    }
    return out;
  };
  const nodes = json.nodes.map((n) => n.name);
  const tracks = (name) => {
    const an = json.animations.find((a) => a.name === name);
    assert.ok(an, `clip ${name} is missing from the GLB`);
    const map = {};
    for (const ch of an.channels) {
      map[nodes[ch.target.node] + '.' + ch.target.path] = {
        t: accessor(an.samplers[ch.sampler].input).map((r) => r[0]),
        v: accessor(an.samplers[ch.sampler].output)
      };
    }
    return { channels: an.channels.length, map };
  };
  return { tracks, nodes };
}

const glb = readGlb(new URL('../Avatar_with_Animation.glb', import.meta.url));
const shrug = glb.tracks('Shrugging');
const combined = glb.tracks('ShrugThenLook');

function sampleAt(track, t) {
  let i = 0;
  while (i < track.t.length - 1 && track.t[i + 1] <= t) i++;
  return track.v[i];
}

test('the combined clip is one continuous clip, not two separate choices', () => {
  assert.equal(combined.channels, 53, 'ShrugThenLook does not drive all 53 body channels');
  assert.ok(Math.abs(combined.map['Hips.translation'].t.at(-1) - 8.3333) < 0.01, 'ShrugThenLook is not 8.333s');
  assert.ok(Math.abs(shrug.map['Hips.translation'].t.at(-1) - 2.0) < 0.01, 'Shrugging is not 2.0s');
});

test('the first two seconds of the combined clip are the shrug motion itself', () => {
  let compared = 0, different = [];
  for (const key of Object.keys(shrug.map)) {
    const a = shrug.map[key], b = combined.map[key];
    if (!b) continue;
    for (const t of [0.25, 0.5, 1.0, 1.5, 1.9]) {
      const x = sampleAt(a, t), y = sampleAt(b, t);
      compared++;
      if (!(x.length === y.length && x.every((v, i) => Math.abs(v - y[i]) < 1e-3))) different.push(key + '@' + t);
    }
  }
  assert.ok(compared > 200, 'too few tracks compared: ' + compared);
  assert.deepEqual(different, [], 'the combined clip does not start with the exact shrug motion');
});

test('after the shrug the combined clip keeps going into the look around', () => {
  let moved = 0;
  for (const key of Object.keys(shrug.map)) {
    const a = shrug.map[key], b = combined.map[key];
    if (!b) continue;
    /* الشد خلص عند 2 ث، فالمقارنة بعد كده لازم تطلع حركة تانية */
    const y2 = sampleAt(b, 2.0), y5 = sampleAt(b, 5.0);
    if (y2.some((v, i) => Math.abs(v - y5[i]) > 1e-3)) moved++;
  }
  assert.ok(moved >= 20, 'the combined clip does not continue after the shrug: only ' + moved + ' tracks moved');
});

test('benefit and cta both play the combined clip', () => {
  const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
  const map = JSON.parse(html.match(/var ROLE_MOTION=(\{[^}]*\});/)[1].replace(/([a-zA-Z_]+):/g, '"$1":').replace(/'/g, '"'));
  assert.equal(map.benefit, 'ShrugThenLook');
  assert.equal(map.cta, 'ShrugThenLook');
});
