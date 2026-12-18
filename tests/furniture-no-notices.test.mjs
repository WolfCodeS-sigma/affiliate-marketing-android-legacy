import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const src = /function noticesForRun\(mode,noPrice,notReturnable\)\{[\s\S]*?\n\}/.exec(html)[0];

function harness(ptp) {
  const calls = [];
  const api = new Function('effPtype', 'appNoticeLines', 'logEvent',
    src + '\nreturn noticesForRun;')(
    () => ptp,
    (noPrice) => { calls.push(noPrice); return Promise.resolve(['⚠️ سطر تنبيه']); },
    () => {},
  );
  return { api, calls };
}

test('المفروشات: مفيش أي نداء لسطور التنبيه', async () => {
  const { api, calls } = harness('furniture');
  const lines = await api('single', true);
  assert.deepEqual(lines, []);
  assert.equal(calls.length, 0, 'appNoticeLines ما اتناداتش خالص');
});

test('الأفلييت والأنواع التانية: سطور التنبيه زي ما هي', async () => {
  for (const ptp of ['affiliate', 'general', 'service']) {
    const { api, calls } = harness(ptp);
    const lines = await api('single', false);
    assert.deepEqual(lines, ['⚠️ سطر تنبيه'], ptp);
    assert.equal(calls.length, 1, ptp);
  }
});

test('وضع المقارنة (مش فردي) ما بيتأثرش باختيار النوع', async () => {
  const { api, calls } = harness('furniture');
  const lines = await api('compare', false);
  assert.deepEqual(lines, ['⚠️ سطر تنبيه']);
  assert.equal(calls.length, 1);
});

test('analyze بيستخدم البوابة الوحيدة', () => {
  assert.match(html, /var noticesP=noticesForRun\(mode,pcfg\.noPrice,cmpNotReturnable\(pickedOffer,condRun\)\);/);
  /* تعريف واحد + نداء واحد جوه البوابة، ومفيش نداء تاني في أي مسار */
  assert.equal((html.match(/function appNoticeLines\(noPrice,notReturnable\)\{/g) || []).length, 1);
  assert.equal((html.match(/appNoticeLines\(/g) || []).length, 2, 'تعريف + نداء واحد بس');
});

test('addAppNotices ما بتضيفش حاجة لما مفيش سطور', () => {
  assert.match(html, /function addAppNotices\(caps,lines\)\{\n  if\(!lines\|\|!lines\.length\)return caps;/);
});
