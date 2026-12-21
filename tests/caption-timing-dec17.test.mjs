import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* ١٧ ديسمبر ٢٠٢٦ (٣): الكابشن ما يختفيش قبل آخر كلمة، وحدود المشاهد موحّدة بين النص واللقطات. */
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

const api = new Function([
  'function clampN(x,a,b){return x<a?a:(x>b?b:x)}',
  'function easeOut(x){x=clampN(x,0,1);return 1-Math.pow(1-x,3)}',
  'function easeBack(x){x=clampN(x,0,1);var c=1.70158,k=x-1;return 1+(c+1)*k*k*k+c*k*k}',
  grab('wordIn'), grab('stageSegments'), grab('stageAt'),
].join('\n') + '\nreturn {wordIn,stageSegments,stageAt};')();

test('٣: كل كلمات الجزء بتكتمل قبل نهاية نافذته (حتى الجزء القصير بكلام كتير)', () => {
  /* نفس معادلة kinetic: stag = min(.11, win*.45/n)، anim = min(.3, max(.08, win*.35)) */
  function lastWordDone(win, n) {
    const stag = Math.min(0.11, (win * 0.45) / Math.max(1, n));
    const anim = Math.min(0.3, Math.max(0.08, win * 0.35));
    return (n - 1) * stag + anim;
  }
  for (const [win, n] of [[1.0, 7], [0.8, 6], [1.4, 4], [0.6, 3], [2.5, 8]]) {
    assert.ok(lastWordDone(win, n) <= win, `نافذة ${win} ث / ${n} كلمة: آخر كلمة خلصت بعد النافذة`);
  }
  /* ولازم كمان تبقى ظاهرة شوية قبل التبديل، مش تخلص في آخر لحظة */
  assert.ok(lastWordDone(1.0, 7) < 0.85);
});

test('٣: wordIn بتحترم التوقيت المحسوب، ومن غير opt بترجع للسلوك القديم', () => {
  const opt = { stag: 0.05, anim: 0.2 };
  assert.ok(api.wordIn('pop', 0, 5, opt).a < 1e-9, 'الكلمة السادسة لسه ما ظهرتش في أول لحظة');
  assert.equal(api.wordIn('pop', 5 * 0.05 + 0.2, 5, opt).a, 1, 'الكلمة السادسة كاملة بعد ٥×٠٫٠٥+٠٫٢');
  /* السلوك القديم (٠٫١١ ث/كلمة و٠٫٣ ث حركة) بيتحفظ لما مفيش opt */
  assert.ok(api.wordIn('pop', 0, 3).a < 1e-9);
  assert.equal(api.wordIn('pop', 3 * 0.11 + 0.3, 3).a, 1);
});

test('٣: حدود المشاهد بتتجمع من اللقطات الفعلية', () => {
  const M = {
    total: 10,
    shots: [
      { stage: 0, start: 0, end: 2 },
      { stage: 1, start: 2, end: 4 },
      { stage: 1, start: 4, end: 6 },
      { stage: 2, start: 6, end: 10 },
    ],
  };
  const segs = api.stageSegments(M);
  assert.deepEqual(segs.map((x) => [x.stage, x.start, x.end]), [[0, 0, 2], [1, 2, 6], [2, 6, 10]]);
  assert.equal(api.stageAt(segs, 0).stage, 0);
  assert.equal(api.stageAt(segs, 1.99).stage, 0);
  assert.equal(api.stageAt(segs, 2).stage, 1, 'التبديل في نفس لحظة تغيّر الصورة');
  assert.equal(api.stageAt(segs, 5.5).stage, 1);
  assert.equal(api.stageAt(segs, 10).stage, 2);
  assert.equal(api.stageAt(segs, 99).stage, 2);
  /* مفيش لقطات: مشهد واحد بيمتد للفيديو كله */
  assert.deepEqual(api.stageSegments({ total: 7, shots: [] }), [{ stage: 0, start: 0, end: 7 }]);
});

test('٣: renderFrame بيمرّر مدة الجزء للرسم وبياخد المشهد من اللقطات', () => {
  const rf = grab('renderFrame');
  assert.match(rf, /var segs=stageSegments\(M\),seg=stageAt\(segs,t\),sc=Math\.min\(seg\.stage,Math\.max\(0,\(M\.ov\|\|\[\]\)\.length-1\)\),sT=seg\.start,sl=t-sT;/);
  assert.match(rf, /var stageEnd=seg\.end,stageDur=Math\.max\(\.1,stageEnd-sT\);/);
  assert.match(rf, /false,capWins\.length\?\(capWins\[capI\]\.end-capWins\[capI\]\.start\):aDur\);/);
  /* ٢١ ديسمبر ٢٠٢٦: النص والكلمة الكبيرة على ساعة الصوت (المشهد الصوتي ومدة المشهد الصوتي)،
     والصورة لسه بتتبع اللقطات */
  assert.match(rf, /var aStops=\[0\]\.concat\(Array\.isArray\(M\.bounds\)\?M\.bounds:\[\]\);/);
  assert.match(rf, /var cueSet=\(M\.cues&&M\.cues\[aSc\]&&M\.cues\[aSc\]\.length\)\?M\.cues\[aSc\]:null;/);
  assert.match(rf, /var bwPlan=bigWordPlanForScene\(M\.words,M\.wordAlts,M\.scenes,aSc,aDur,capWins\);/);
  assert.match(rf, /var bwCur=bigWordAt\(bwPlan,t-aStart\),bigWord=bwCur\?bwCur\.w:'';/);
});
