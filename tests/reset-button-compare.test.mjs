import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

test('the comparison page has its own reset button', () => {
  const compare = html.slice(html.indexOf('id="c-compare"'), html.indexOf('id="results"'));
  assert.match(compare, /id="cmp-reset"/, 'the comparison card has no reset button');
  assert.match(compare, /تصفير العملية الحالية/, 'the button has no label');
});

test('the comparison button opens the same confirmation as the single-product one', () => {
  assert.match(html, /var cb=\$\('#cmp-reset'\);\s*\n\s*if\(cb\)cb\.addEventListener\('click',function\(\)\{openResetConfirm\(\)\}\)/, 'the comparison button is not wired to the confirm dialog');
});
