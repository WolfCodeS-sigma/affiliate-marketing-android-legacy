import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

/* البند ١ في Chrome الحقيقي: جدول المقارنة بيسيب إعلان «الأعلى درجة» وتظليل الفائز في الوضع الشامل،
   وبيوقفهم في وضع التوصية المشروطة — وبيانات العروض اللي بتوصل للبرومبت بتتجمّع صح.
   نفس طريقة tests/layout-modes-dec16: نسخة مؤقتة من الصفحة بتكشف الدوال الداخلية، والملف الأصلي ما بيتلمسش. */

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));

const PROBE = `<!doctype html><meta charset="utf-8"><pre id="out">pending</pre><iframe id="f" src="_cond_app_probe.html" style="width:420px;height:900px"></iframe>
<script>
var out={errors:[]};var f=document.getElementById('f');
f.onload=function(){var w=f.contentWindow,d=w.document;setTimeout(function(){try{
 var D=w.__dbg;if(!D)throw new Error('no dbg');
 /* وحدة المقارنة المبنية (wolf-compare.js) مش موجودة في جذر المستودع — بنديبها نسخة مبسطة هنا
   لأن اللي بنختبره هو رسم الجدول مش قارئ الصفحات. */
 w.WOLF_COMPARE={UNREAD:'غير مقروء',warningLines:function(){return []},catForStore:function(){return ''}};
 d.querySelector('#analysis-mode button[data-analysis-mode="compare"]').click();
 out.btnFull=d.getElementById('btn-analyze-t').textContent;
 d.querySelector('#cmp-profile button[data-cmp-profile="compare_conditional"]').click();
 out.btnCond=d.getElementById('btn-analyze-t').textContent;
 out.profile=D.getProfile();
 var rows=[0,1,2].map(function(i){return {index:i,total:70+i,weight:100,winner:i===1,available:{price:true,rating:true,reviews:true,specs:true},
  offer:{store:'amazon',storeName:'متجر '+i,title:'منتج '+i,price:1000+i*100,rating:4+i/10,reviews:100+i,specsCount:5+i,
  specs:[{name:'الخامة',value:'قطن'},{name:'المقاس',value:'200x220'}],shipping:{state:'store'},notReturnable:false,seller:null,
  url:'https://x/'+i,affLink:i===0?'https://aff/0':''}}});
 /* نص الخانة لازم يكون غير فاضي عشان cmpFresh تقبل النتيجة (نفس شرط التطبيق الحقيقي) */
 d.getElementById('in-offers').value='منتج 1\\nhttps://x/0';
 D.CMP.last={rows:rows,winnerIndex:1,winner:rows[1].offer};D.CMP.src=d.getElementById('in-offers').value;
 D.cmpRender(D.CMP.last);
 var t=d.getElementById('cmp-out');
 out.cond={gold:(t.innerHTML.match(/rgba\\(255,215,0/g)||[]).length,winnerText:/الأعلى درجة/.test(t.textContent),
   noWinnerNote:/مفيش فائز مطلق/.test(t.textContent),checked:d.querySelectorAll('#cmp-out input[name="cmp-pick"]:checked').length};
 var info=D.condInfo();
 out.condInfo={hasLink:info.hasLink,specs:info.specs.length,offers:(info.offers.match(/^[0-9]\\) /gm)||[]).length,firstLine:(info.offers.split('\\n')[0]||'').slice(0,40)};
 d.querySelector('#cmp-profile button[data-cmp-profile="compare_full"]').click();
 D.cmpRender(D.CMP.last);
 out.full={gold:(t.innerHTML.match(/rgba\\(255,215,0/g)||[]).length,winnerText:/الأعلى درجة/.test(t.textContent),
   checked:d.querySelectorAll('#cmp-out input[name="cmp-pick"]:checked').length};
}catch(e){out.errors.push(String(e&&e.stack||e))}
 document.getElementById('out').textContent=JSON.stringify(out)},2500)};
</script>`;

test('real page in Chrome: جدول المقارنة بيسيب الفائز في الوضع الشامل ويوقفه في المشروط', { skip: CHROME ? false : 'no Chrome on this machine' }, () => {
  const root = new URL('..', import.meta.url).pathname;
  const appCopy = root + '_cond_app_probe.html';
  const probe = root + '_cond_probe.html';
  const anchor = 'window.pill=pill;';
  assert.equal(html.split(anchor).length - 1, 1, 'export anchor present once');
  fs.writeFileSync(appCopy, html.replace(anchor, anchor + 'window.__dbg={CMP:CMP,cmpRender:cmpRender,MODE_PROFILES:MODE_PROFILES,getProfile:function(){return modeProfileCompare},condInfo:cmpCondInfo};'));
  fs.writeFileSync(probe, PROBE);
  try {
    const r = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--allow-file-access-from-files', '--virtual-time-budget=30000', '--dump-dom', 'file://' + probe], { encoding: 'utf8', timeout: 100000, maxBuffer: 64 * 1024 * 1024 });
    const m = /<pre id="out">([\s\S]*?)<\/pre>/.exec(r.stdout || '');
    assert.ok(m, 'probe produced output');
    const out = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '&').replace(/&amp;/g, '&'));
    assert.deepEqual(out.errors, []);
    assert.equal(out.profile, 'compare_conditional');
    assert.equal(out.btnFull, 'إنشاء المحتوى للعرض المختار');
    assert.equal(out.btnCond, 'إنشاء محتوى المقارنة (كل العروض)');
    /* الوضع المشروط: مفيش تظليل، مفيش إعلان فائز، مفيش radio متحطوط عليه علامة */
    assert.equal(out.cond.gold, 0, 'مفيش تظليل ذهبي لصف الفائز');
    assert.equal(out.cond.winnerText, false, 'مفيش «الأعلى درجة»');
    assert.equal(out.cond.noWinnerNote, true, 'بيقول مفيش فائز مطلق');
    assert.equal(out.cond.checked, 0, 'مفيش عرض مختار تلقائياً');
    /* الوضع الشامل: زي ما كان بالحرف */
    assert.equal(out.full.gold, 1, 'صف الفائز متظلل');
    assert.equal(out.full.winnerText, true, 'إعلان «الأعلى درجة» موجود');
    assert.equal(out.full.checked, 1, 'الفائز متحطوط عليه علامة');
    /* بيانات العروض اللي بتوصل للبرومبت */
    assert.equal(out.condInfo.offers, 3);
    assert.equal(out.condInfo.hasLink, true);
    assert.ok(out.condInfo.specs >= 6, 'مواصفات العروض التلاتة اتجمعت');
    assert.match(out.condInfo.firstLine, /العروض المقروءة كلها/);
  } finally {
    for (const f of [appCopy, probe]) try { fs.unlinkSync(f); } catch (e) { /* gone */ }
  }
});
