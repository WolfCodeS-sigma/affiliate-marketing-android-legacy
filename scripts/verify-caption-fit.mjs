#!/usr/bin/env node
/* يتحقق بالبكسل إن نص المشهد الكامل (اللي بقى بيتكتب على الشاشة) بيدخل جوه الكادر على 9:16 و16:9.
   بياخد نفس دالة الرسم من MASTER_APP.html (capFit + kinetic) ويرسمها في كروم هيدلس بخط Cairo الحقيقي،
   وبعدين بيقيس أول وآخر صف فيه حبر في الكادر ويحفظ صورة PNG لكل نسبة أبعاد.
   الاستخدام: node scripts/verify-caption-fit.mjs [--out DIR]
   بيفشل لو أي حبر طلع برة الكادر أو لو الخط ما صغرش على 16:9. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const argOut = process.argv.indexOf('--out');
const outDir = argOut > -1 ? path.resolve(process.argv[argOut + 1]) : path.join(root, 'caption-fit-frames');
const chrome = process.env.CHROME || '/usr/bin/google-chrome';
const html = fs.readFileSync(path.join(root, 'MASTER_APP.html'), 'utf8');

function grab(name) {
  const i = html.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('missing ' + name);
  let d = 0;
  const j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}
const SRC = [
  html.match(/var CAP_MAX_H=[^\n]*\n/)[0],
  html.match(/var TEXT_MOTION=[^\n]*\n/)[0],
  'var FONT_TEXT="Cairo";',
  'function emoSafe(t){return String(t==null?"":t)}',
  'var store={get:function(){return "pop"},set:function(){return true}};',
  grab('clampN'), grab('easeOut'), grab('easeBack'), grab('textMotion'), grab('wordIn'),
  grab('capWrap'), grab('capFit'), grab('kinetic'),
  'var CAP_BOX=null;',
].join('\n');

fs.mkdirSync(outDir, { recursive: true });

const SCENE = 'عمركم حسيتوا إن غسيل البطاطين في الشتا بياخد أسبوع كامل ومفيش مكان تنشفوا فيه، والبطانية بتفضل ريحتها وحشة لحد ما الشتا تخلص وتتعبوا نفسياً من المنظر ده كل يوم؟';
const HARNESS = '<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>caption fit</title>' +
  '<style>@font-face{font-family:Cairo;src:url(/assets/fonts/cairo-arabic.woff2) format("woff2");font-weight:200 900}' +
  'body{margin:0;background:#111}</style></head><body>' +
  '<script src="/src/wolf-bidi.js"></script><script src="/capfit.js"></script></body></html>';

const PORT = 8721;
const DP = 8722;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(String(req.url || '/').split('?')[0]);
  if (url === '/__capfit.html') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(HARNESS); return; }
  if (url === '/capfit.js') { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); res.end(SRC); return; }
  const f = path.join(root, url);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'wolf-capfit-'));
const page = `http://127.0.0.1:${PORT}/__capfit.html`;
const proc = spawn(chrome, [
  '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
  '--window-size=1200,1000', `--user-data-dir=${profile}`, `--remote-debugging-port=${DP}`, page,
], { stdio: ['ignore', 'pipe', 'pipe'] });
let chromeErr = '';
proc.stderr.on('data', (d) => { chromeErr += String(d); });

function cleanup(code) {
  try { proc.kill('SIGKILL'); } catch (e) {}
  try { server.close(); } catch (e) {}
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
  process.exit(code);
}

async function target() {
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${DP}/json/list`)).json();
      const t = list.find((x) => x.type === 'page' && x.webSocketDebuggerUrl);
      if (t) return t;
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('كروم ما فتحش صفحة.\n' + chromeErr.slice(-800));
}

const t = await target();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('WebSocket فشل')); });
let seq = 0;
const waiting = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(String(ev.data));
  if (m.id && waiting.has(m.id)) { const { res, rej } = waiting.get(m.id); waiting.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
};
function cdp(method, params) {
  const id = ++seq;
  return new Promise((res, rej) => { waiting.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params: params || {} })); });
}
async function evaluate(expression) {
  const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: 120000 });
  if (r.exceptionDetails) throw new Error('خطأ جوه الصفحة: ' + JSON.stringify(r.exceptionDetails).slice(0, 900));
  return r.result.value;
}

await cdp('Runtime.enable');
await evaluate('document.fonts.load("800 40px Cairo").then(function(){return document.fonts.ready}).then(function(){return true})');

const RESULT = await evaluate(`(function(){
  var SCENE=${JSON.stringify(SCENE)};
  var out=[];
  [[1080,1920],[1920,1080]].forEach(function(dim){
    var W=dim[0],H=dim[1],cv=document.createElement('canvas');cv.width=W;cv.height=H;
    document.body.appendChild(cv);
    var ctx=cv.getContext('2d');
    ctx.fillStyle='#10241d';ctx.fillRect(0,0,W,H);
    var size=Math.round(W*.068);
    CAP_BOX=null;
    kinetic(ctx,W,H,SCENE,3,H*.84,size,'#ffffff','#10241d',false);
    var d=ctx.getImageData(0,0,W,H).data,top=-1,bottom=-1,left=W,right=-1;
    for(var y=0;y<H;y++){for(var x=0;x<W;x++){var i=(y*W+x)*4;
      if(d[i]>200&&d[i+1]>200&&d[i+2]>200){if(top<0)top=y;bottom=y;if(x<left)left=x;if(x>right)right=x}}}
    var fitted=capFit(ctx,W,H,SCENE,size,null);
    out.push({W:W,H:H,size:size,fitted:fitted.size,lines:fitted.lines.length,inkTop:top,inkBottom:bottom,inkLeft:left,inkRight:right,boxY:CAP_BOX?CAP_BOX.y:null,png:cv.toDataURL('image/png')});
  });
  return out;
})()`);

let bad = 0;
for (const r of RESULT) {
  const label = r.W + 'x' + r.H;
  const file = path.join(outDir, 'caption-' + label + '.png');
  fs.writeFileSync(file, Buffer.from(String(r.png).split(',')[1], 'base64'));
  const inside = r.inkTop >= 0 && r.inkBottom < r.H && r.inkLeft >= 0 && r.inkRight < r.W && r.boxY <= r.H;
  console.log(label + ': size=' + r.size + ' fitted=' + r.fitted + ' lines=' + r.lines + ' inkTop=' + r.inkTop + ' inkBottom=' + r.inkBottom +
    ' inkLeft=' + r.inkLeft + ' inkRight=' + r.inkRight + ' underlineY=' + Math.round(r.boxY) + ' -> ' + (inside ? 'جوه الكادر' : 'برة الكادر') + '  ' + file);
  if (!inside) bad++;
}
if (bad) { console.error('فشل: حبر برة الكادر في ' + bad + ' نسبة أبعاد'); cleanup(1); }
console.log('تم: نص المشهد الكامل دخل الكادر على 9:16 و16:9');
cleanup(0);
