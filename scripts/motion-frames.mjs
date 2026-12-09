#!/usr/bin/env node
/* يرندر فريمات الشخصية ثلاثية الأبعاد من مسار الفيديو الحقيقي (WolfGlbStage.frame اللي
   renderFrame وpv3D بينادوا منها) جوه كروم هيدلس، ويحفظ صورة PNG لكل حركة.
   الاستخدام: npm run build:web && node scripts/motion-frames.mjs [--out DIR]
   بيفشل لو حركة ما اشتغلتش أو الفريمين طلعوا نفس الصورة. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const www = path.join(root, 'www');
const argOut = process.argv.indexOf('--out');
const outDir = argOut > -1 ? path.resolve(process.argv[argOut + 1]) : path.join(root, 'motion-frames');
const chrome = process.env.CHROME || '/usr/bin/google-chrome';
const MIN_DIFF = 200; /* أقل عدد بكسل لازم يختلف بين فريمين عشان نعتبر الحركة اشتغلت */

if (!fs.existsSync(path.join(www, 'runtime-enhancements.js'))) {
  console.error('مفيش بناء في www/. شغّل npm run build:web الأول.');
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });

const PORT = 8711;
const DP = 8712;
const HARNESS = '<!doctype html><html><head><meta charset="utf-8"><title>motion frames</title></head>' +
  '<body><script src="/runtime-enhancements.js"></script></body></html>';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.glb': 'model/gltf-binary', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.webp': 'image/webp', '.jpg': 'image/jpeg' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(String(req.url || '/').split('?')[0]);
  if (url === '/__motion.html') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(HARNESS); return; }
  const f = path.join(www, url);
  if (!f.startsWith(www) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'wolf-motion-'));
const page = `http://127.0.0.1:${PORT}/__motion.html`;
const proc = spawn(chrome, [
  '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,900',
  `--user-data-dir=${profile}`, `--remote-debugging-port=${DP}`, page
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
  const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: 180000 });
  if (r.exceptionDetails) throw new Error('خطأ جوه الصفحة: ' + JSON.stringify(r.exceptionDetails.exception ? r.exceptionDetails.exception.description || r.exceptionDetails.exception.value : r.exceptionDetails).slice(0, 900));
  return r.result.value;
}

await cdp('Runtime.enable');
for (let i = 0; i < 100; i++) {
  const ready = await evaluate('!!(window.WolfGlbStage && window.WolfGlbVideoRenderer && document.readyState==="complete")');
  if (ready) break;
  await new Promise((r) => setTimeout(r, 200));
}

const PAGE_SCRIPT = `(async function(){
  function diff(a,b){var n=0,i;for(i=0;i<a.length;i+=4){if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])+Math.abs(a[i+3]-b[i+3])>16)n++}return n}
  var out={motions:[],mouth:null};
  var r=await window.WolfGlbVideoRenderer.create({width:512,height:768});
  function grab(t,motion,face){
    window.WolfGlbStage.frame(r,{t:t,motion:motion,face:face,gazeX:0,gazeY:0,mirror:false,transform:{size:1,yaw:0,tilt:0}});
    var cv=r.canvas,c=document.createElement('canvas');c.width=cv.width;c.height=cv.height;
    var g=c.getContext('2d');g.drawImage(cv,0,0);
    return {png:c.toDataURL('image/png'),data:g.getImageData(0,0,c.width,c.height).data};
  }
  var FACE={mouth:.2,blink:0,expr:'neutral'};
  var list=['Idle','Shrugging','Looking Around','ShrugThenLook','Walk','Run'];
  /* الزمن بيمشي لقدام زي التصدير بالظبط (الفريمات i/24 بالترتيب). الرجوع لورا بيلغي الـcrossfade
     بتاع three.js، فممنوع نرجّع الزمن هنا. كل حركة بتاخد شريحة زمنية: تلات فريمات لتخطي الانتقال،
     وبعدها تلات فريمات للقياس. */
  var t=0.05;
  for(var i=0;i<list.length;i++){
    var name=list[i],ok=r.setMotion(name);
    grab(t,name,FACE);
    for(var w=0;w<3;w++){t+=.35;grab(t,name,FACE)}
    var shots=[],d=0;
    for(var k=0;k<3;k++){
      t+=.4;
      var g=grab(t,name,FACE);
      if(k)d=Math.max(d,diff(shots[k-1].data,g.data));
      shots.push(g);
    }
    out.motions.push({name:name,set:ok,active:r.motionName?r.motionName():'',diff:d,pngs:shots.map(function(x){return x.png})});
  }
  r.setMotion('Idle');
  t+=.4;
  var m1=grab(t,'Idle',{mouth:.02,blink:0,expr:'neutral'});
  var m2=grab(t,'Idle',{mouth:.9,blink:0,expr:'neutral'});
  out.mouth={diff:diff(m1.data,m2.data),png:m2.png};
  /* الفم وسط تبديل الحركة: نفس الحركة ونفس اللحظة، فم مقفول وفم مفتوح — لازم يختلفوا */
  r.setMotion('Shrugging');
  for(var q2=0;q2<3;q2++){t+=.35;grab(t,'Shrugging',FACE)}
  t+=.4;
  var d1=grab(t,'Shrugging',{mouth:.05,blink:0,expr:'neutral'});
  var d2=grab(t,'Shrugging',{mouth:.95,blink:0,expr:'neutral'});
  out.mouthSwitch={diff:diff(d1.data,d2.data),active:r.motionName?r.motionName():'',png:d2.png};
  /* المشاهد: خريطة الدور → الحركة من البناء المنشور نفسه، والرندر من نفس مسار الفيديو،
     والفريمات لازم تختلف من مشهد لمشهد. */
  var html=await (await fetch('/index.html')).text();
  var mm=html.match(/var ROLE_MOTION=(\{[^}]*\});/);
  if(!mm)throw new Error('ROLE_MOTION مش موجود في البناء');
  var ROLE=JSON.parse(mm[1].replace(/([a-zA-Z_]+):/g,'"$1":').replace(/'/g,'"'));
  var roles=['hook','problem','features','benefit','quality','price','cta'];
  out.scenes=[];
  var prev=null;
  for(var q=0;q<roles.length;q++){
    var role=roles[q],want=ROLE[role];
    r.setMotion(want);
    grab(t,want,FACE);
    for(var w2=0;w2<3;w2++){t+=.35;grab(t,want,FACE)}
    t+=.4;
    var g1=grab(t,want,FACE);
    t+=.4;
    var gg=grab(t,want,FACE);
    out.scenes.push({role:role,want:want,active:r.motionName?r.motionName():'',diff:prev?diff(prev.data,gg.data):diff(g1.data,gg.data),self:diff(g1.data,gg.data),png:gg.png});
    prev=gg;
  }
  r.dispose();
  return JSON.stringify(out);
})()`;

let data;
try {
  data = JSON.parse(await evaluate(PAGE_SCRIPT));
} catch (e) {
  console.error('فشل الرندر:', e.message);
  cleanup(1);
}

const rows = [];
let bad = 0;
for (const m of data.motions) {
  const base = `motion-${m.name.replace(/\s+/g, '-')}`;
  const files = [];
  m.pngs.forEach((png, k) => {
    const file = path.join(outDir, `${base}-${k + 1}.png`);
    fs.writeFileSync(file, Buffer.from(String(png).split(',')[1], 'base64'));
    files.push(path.basename(file));
  });
  const ok = m.set === true && m.active === m.name && m.diff >= MIN_DIFF;
  if (!ok) bad++;
  rows.push({ الحركة: m.name, اشتغلت: m.set, الحالية: m.active, 'بكسل مختلف': m.diff, الحكم: ok ? 'تمام' : 'فشل', الصور: files.join(' ') });
}
fs.writeFileSync(path.join(outDir, 'mouth.png'), Buffer.from(String(data.mouth.png).split(',')[1], 'base64'));
const mouthOk = data.mouth.diff >= MIN_DIFF;
if (!mouthOk) bad++;
const mouthSwitchOk = data.mouthSwitch && data.mouthSwitch.diff >= MIN_DIFF && data.mouthSwitch.active === 'Shrugging';
if (data.mouthSwitch) fs.writeFileSync(path.join(outDir, 'mouth-during-motion.png'), Buffer.from(String(data.mouthSwitch.png).split(',')[1], 'base64'));
if (!mouthSwitchOk) bad++;
console.log(`الفم وسط حركة شغالة (Shrugging): ${data.mouthSwitch ? data.mouthSwitch.diff : 0} بكسل مختلف (${mouthSwitchOk ? 'شغال' : 'مش شغال'}) — mouth-during-motion.png`);
const sceneRows = [];
let scenesBad = 0;
for (const sc of data.scenes || []) {
  const file = path.join(outDir, `scene-${sc.role}.png`);
  fs.writeFileSync(file, Buffer.from(String(sc.png).split(',')[1], 'base64'));
  const ok = sc.active === sc.want && sc.diff >= MIN_DIFF && sc.self >= MIN_DIFF;
  if (!ok) scenesBad++;
  sceneRows.push({ الدور: sc.role, المطلوب: sc.want, الحالية: sc.active, 'بكسل مختلف عن المشهد اللي قبله': sc.diff, 'بكسل مختلف جوّه نفس المشهد (الحركة بتتحرك)': sc.self, الحكم: ok ? 'تمام' : 'فشل' });
}
if (sceneRows.length) { console.table(sceneRows); if (scenesBad) bad++; }
else { console.error('مفيش مشاهد اتجربت'); bad++; }
console.log('مجلد الصور:', outDir);
console.table(rows);
console.log(`الفم مع حركة ثابتة: ${data.mouth.diff} بكسل مختلف (${mouthOk ? 'شغال' : 'مش شغال'}) — mouth.png`);
cleanup(bad ? 1 : 0);
