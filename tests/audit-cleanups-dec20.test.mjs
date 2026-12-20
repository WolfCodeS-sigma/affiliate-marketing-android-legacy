/* تنظيفات تقرير التدقيق (٢٠ ديسمبر ٢٠٢٦، تكميلي): كل بند هنا ليه دليل من الكود نفسه. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { html, grab } from './prompt-harness.mjs';

const core = fs.readFileSync(new URL('../src/wolf-compare-core.js', import.meta.url), 'utf8');

test('السكريبت الصوتي وكلمات الشاشة والردود بيمروا على فلتر العدّادات', () => {
  const scenes = html.match(/var scenes=stripForeignList\([^\n]*\n/)[0];
  assert.match(scenes, /\.map\(stripSysCounters\)/);
  const tts = html.match(/tts=arrN\(\[r\.tts1[^\n]*\n/)[0];
  assert.match(tts, /\.map\(stripSysCounters\)/);
  assert.match(html, /var ovAll=stripForeignList\([^\n]*\.map\(stripSysCounters\)/);
  assert.match(html, /reply:P\(stripSysCounters\(isFurnPath\?stripInspectionClaims\(x\.reply\):x\.reply\),3\)/);
});

test('قالب خانات المفروشات مابقاش فيه «الوزن» — القاعدة بتمنع تخمينه', () => {
  const slots = html.match(/furniture:\[[^\]]*\]/)[0];
  assert.doesNotMatch(slots, /الوزن/);
  assert.match(slots, /الخامة \(قطن ولا ميكروفايبر، بيتكمش ولا لأ\)/);
});

test('كل قوالب العربون بتقول «قطاعي وجملة» + الدفع عند الاستلام + عربون ٥٠٠', () => {
  const block = html.match(/var FURNITURE_DEPOSIT_TEMPLATES=\[[\s\S]*?\n\];/)[0];
  const lines = block.split('\n').filter((l) => /^\s*'/.test(l));
  assert.ok(lines.length >= 4, 'قوالب العربون: ' + lines.length);
  lines.forEach((line) => {
    assert.match(line, /قطاعي وجملة/, line.slice(0, 60));
    assert.match(line, /الدفع عند الاستلام/);
    assert.match(line, /500/);
  });
});

test('NOTICE_GROUPS_WARNINGS غير المستخدم اتشال من وحدة المقارنة', () => {
  assert.doesNotMatch(core, /NOTICE_GROUPS_WARNINGS/);
  assert.match(core, /export const NOTICE_GROUPS = \['unboxing', 'keepBox', 'defect', 'returns', 'tips'\];/);
});

test('ملفات الفحص البصري المؤقتة مش في مجلد البناء', () => {
  for (const f of ['__badgecheck.html', '__rowcheck.html']) {
    assert.equal(fs.existsSync(new URL('../www/' + f, import.meta.url)), false, f);
  }
});

test('ثوابت المستخدم ما اتلمستش: 0.50H والهاشتاجات ونطاقي السرعة', () => {
  assert.match(html, /WOLF_BIDI\.draw\(ctx,bigWord,W\/2,H\/2,\{align:'center',fill:'#ffffff'\}\)/);
  assert.match(html, /var HASH_TAGS_AFF=7,HASH_TAGS_GENERAL=5,HASH_TAGS_FURN=3;/);
  assert.match(html, /var SPEED_FIT_MIN=\.8,SPEED_FIT_MAX=1\.7;/);
  assert.match(grab('voiceSpeed'), /Math\.max\(\.1,Math\.min\(2,/);
});
