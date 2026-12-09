import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

test('boot never writes a saved product into the analysis field', () => {
  const start = html.indexOf('async function bootApp(');
  const boot = html.slice(start, html.indexOf('bootApp().catch(', start));
  assert.ok(!/\$\('#in-product'\)\.value\s*=/.test(boot), 'bootApp must not write the analysis field');
  assert.match(boot, /rnote\.id='restored-note'/, 'the restored result must say it is the last saved one');
  assert.match(boot, /آخر عملية محفوظة/);
  assert.match(boot, /التحليل مش بيبدأ غير لما تدوس/);
});

test('the analysis field is only filled by an explicit user path', () => {
  const writes = [...html.matchAll(/\$\('#in-product'\)\.value=/g)].length;
  assert.ok(writes <= 2, 'expected at most the archive open and the plan send, found ' + writes);
  const open = html.slice(html.indexOf("if(a==='open')"));
  assert.match(open.slice(0, 300), /\$\('#in-product'\)\.value=r\.product/, 'opening a saved campaign still fills the field');
});

test('the chosen-product card names the product it belongs to', () => {
  assert.match(html, /المنتج: <b>'\+esc\(r\.product\|\|'غير معروف'\)/);
});
