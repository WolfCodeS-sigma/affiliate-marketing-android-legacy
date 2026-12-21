import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd();

/* The app source is a single file: MASTER_APP.html. It used to be patched at build time
   through a 15-edit layer that lived in this script; that layer is now merged into the source,
   so the build only copies. Any change belongs in MASTER_APP.html itself. */
const html=await fs.readFile(path.join(root,'MASTER_APP.html'),'utf8');

/* Fail the build early if a fragment the app depends on is missing, instead of shipping a broken page. */
const required=[
  '<script src="./secure-bridge.js"></script>',
  '<script src="./wolf-photo-character.js"></script>',
  '<script src="./mouth-track.js"></script>',
  '<script src="./runtime-enhancements.js"></script>',
  '<script src="./wolf-bidi.js"></script>',
  '<script src="./wolf-compare.js"></script>',
  'function planShots(',
  'function renderFrame(',
  'function buildSoundtrack(',
  'var SND_LIB=[',
  'function sndMountPicker(',
  'WolfSecureStore'
];
for(const marker of required){
  if(!html.includes(marker))throw new Error('MASTER_APP.html is missing a required fragment: '+marker);
}

await fs.mkdir('www',{recursive:true});
await fs.writeFile('www/index.html',html,'utf8');
await fs.mkdir('www/assets/characters',{recursive:true});
for(const file of ['Avatar_with_Animation.glb']){
  await fs.copyFile(path.join(root,file),path.join(root,'www','assets','characters',file));
}

/* Third character option: the photo character Σ.W.C. One script plus two separately generated image sets
   (left = frontal, right = turned toward the screen centre). Nothing here is mirrored at runtime. */
await fs.copyFile(path.join(root,'src','wolf-photo-character.js'),path.join(root,'www','wolf-photo-character.js'));
await fs.copyFile(path.join(root,'src','mouth-track.js'),path.join(root,'www','mouth-track.js'));
await fs.copyFile(path.join(root,'src','wolf-bidi.js'),path.join(root,'www','wolf-bidi.js'));
for(const setName of ['wolf-photo','wolf-photo-right']){
  const srcDir=path.join(root,'assets','characters',setName);
  const dstDir=path.join(root,'www','assets','characters',setName);
  const files=(await fs.readdir(srcDir)).filter(f=>f.endsWith('.webp')||f==='meta.json').sort();
  if(!files.includes('meta.json'))throw new Error(setName+' is missing meta.json');
  const meta=JSON.parse(await fs.readFile(path.join(srcDir,'meta.json'),'utf8'));
  for(const body of meta.bodies){
    if(!files.includes('body_'+body+'.webp'))throw new Error(setName+' is missing body_'+body+'.webp');
  }
  for(const faceName of meta.faces){
    if(!files.includes('face_'+faceName+'.webp'))throw new Error(setName+' is missing face_'+faceName+'.webp');
  }
  await fs.mkdir(dstDir,{recursive:true});
  for(const file of files){
    await fs.copyFile(path.join(srcDir,file),path.join(dstDir,file));
  }
  console.log('photo character set '+setName+': '+files.length+' files, '+meta.bodies.length+' poses, '+meta.faces.length+' faces');
}

/* بنك صيغ سطر التحذير: ملف نصي منفصل عن الكود، استبداله بيغير الكابشن من غير أي تعديل كود. */
const noticesPath=path.join(root,'assets','compare','notices.json');
const noticesRaw=await fs.readFile(noticesPath,'utf8');
const notices=JSON.parse(noticesRaw);
const noticeGroups=['unboxing','keepBox','defect','returns','tips'];
for(const key of noticeGroups){
  const group=notices.groups&&notices.groups[key];
  if(!group||!Array.isArray(group.lines)||!group.lines.length)throw new Error('assets/compare/notices.json is missing group '+key);
}
await fs.mkdir(path.join(root,'www','assets','compare'),{recursive:true});
await fs.writeFile(path.join(root,'www','assets','compare','notices.json'),noticesRaw,'utf8');
console.log('notices: '+noticeGroups.map(k=>notices.groups[k].lines.length).join('/')+' lines in '+noticeGroups.length+' groups');
if (notices.groups.noreturn) console.log('notices noreturn (مجموعة المستخدم): '+(notices.groups.noreturn.lines||[]).length+' lines');

/* البنوك الموحّدة (دفعة 22a): ملف JSON بيتنسخ لـwww زي ما هو. البناء بيوقف لو ناقص أو تالف،
   والتطبيق نفسه عنده fallback لبنوك الكود لو الملف مش اتقرأ على الجهاز. */
const banksPath=path.join(root,'assets','instructions','banks.json');
const banksRaw=await fs.readFile(banksPath,'utf8');
const banksDoc=JSON.parse(banksRaw);
if(!banksDoc||banksDoc.version!==1||!banksDoc.banks)throw new Error('assets/instructions/banks.json must be version 1 with a banks object');
for(const key of ['ins','hooks','slots','hashtags','deposit']){
  if(!banksDoc.banks[key])throw new Error('assets/instructions/banks.json is missing bank '+key);
}
if(!Array.isArray(banksDoc.banks.deposit)||!banksDoc.banks.deposit.length)throw new Error('assets/instructions/banks.json deposit bank is empty');
await fs.mkdir(path.join(root,'www','assets','instructions'),{recursive:true});
await fs.writeFile(path.join(root,'www','assets','instructions','banks.json'),banksRaw,'utf8');
console.log('banks: '+Object.keys(banksDoc.banks.hooks||{}).map(k=>k+':'+banksDoc.banks.hooks[k].length).join(' '));

/* Product sound library: CC0 files shipped inside the app (see assets/sfx/LICENSES.md). */
await fs.mkdir(path.join(root,'www','assets','fonts'),{recursive:true});
await fs.copyFile(path.join(root,'assets','fonts','wolf-emoji.ttf'),path.join(root,'www','assets','fonts','wolf-emoji.ttf'));
/* الخط العربي الواحد: Cairo متحزّم جوه التطبيق (SIL OFL 1.1). التطبيق ما بيعتمدش على خط الجهاز ولا على الشبكة. */
await fs.mkdir('www/assets/emoji',{recursive:true});
for(const f of await fs.readdir('assets/emoji')){if(/\.(webp|txt)$/.test(f))await fs.copyFile('assets/emoji/'+f,'www/assets/emoji/'+f)}
for(const f of ['cairo-arabic.woff2','cairo-latin.woff2','cairo-latin-ext.woff2','OFL-Cairo.txt','readex-arabic.woff2','readex-latin.woff2','OFL-ReadexPro.txt']){
  await fs.copyFile(path.join(root,'assets','fonts',f),path.join(root,'www','assets','fonts',f));
}
const sfxDir=path.join(root,'assets','sfx');
const sfxFiles=(await fs.readdir(sfxDir)).filter(f=>f.endsWith('.ogg')).sort();
if(sfxFiles.length<50)throw new Error('assets/sfx is missing files: only '+sfxFiles.length+' .ogg files');
await fs.mkdir(path.join(root,'www','assets','sfx'),{recursive:true});
for(const file of sfxFiles){
  await fs.copyFile(path.join(sfxDir,file),path.join(root,'www','assets','sfx',file));
}
const missing=html.match(/f:'assets\/sfx\/([^']+)'/g)||[];
for(const m of missing){
  const name=m.slice("f:'assets/sfx/".length,-1);
  if(!sfxFiles.includes(name))throw new Error('MASTER_APP.html references a sound file that does not exist: '+name);
}
console.log('sfx: '+sfxFiles.length+' files, '+missing.length+' referenced by the app');
