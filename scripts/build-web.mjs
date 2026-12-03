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
  '<script src="./runtime-enhancements.js"></script>',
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

/* Product sound library: CC0 files shipped inside the app (see assets/sfx/LICENSES.md). */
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
