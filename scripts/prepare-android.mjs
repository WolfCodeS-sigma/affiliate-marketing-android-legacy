import fs from 'node:fs/promises';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';

const root=process.cwd();
const androidDir=path.join(root,'android');
const appId='com.wolfcodes.fullstackmarketer';
const appJavaDir=path.join(androidDir,'app/src/main/java',...appId.split('.'));
const pluginSource=path.join(root,'native/android/src/main/java/com/wolfcodes/affiliatemarketing/WolfSecureStorePlugin.java');
const mediaPluginSource=path.join(root,'native/android/src/main/java/com/wolfcodes/affiliatemarketing/WolfMediaSaverPlugin.java');
const ttsPluginSource=path.join(root,'native/android/src/main/java/com/wolfcodes/affiliatemarketing/WolfNativeTtsPlugin.java');
const imageConvertPluginSource=path.join(root,'native/android/src/main/java/com/wolfcodes/affiliatemarketing/WolfImageConvertPlugin.java');
const generatedRes=path.join(root,'assets/generated-android-res');

function run(command,args){
  const executable=process.platform==='win32'&&command==='npx'?'npx.cmd':command;
  const result=spawnSync(executable,args,{cwd:root,stdio:'inherit',shell:false,env:process.env});
  if(result.error)throw result.error;
  if(result.status!==0)throw new Error(command+' '+args.join(' ')+' exited with '+result.status);
}

if(!existsSync(path.join(androidDir,'gradlew'))){
  if(existsSync(androidDir))await fs.rm(androidDir,{recursive:true,force:true});
  run('npx',['cap','add','android']);
}

const varsPath=path.join(androidDir,'variables.gradle');
let vars=await fs.readFile(varsPath,'utf8');
for(const entry of [['minSdkVersion',24],['compileSdkVersion',36],['targetSdkVersion',36]]){
  const re=new RegExp('('+entry[0]+'\\s*=\\s*)\\d+');
  if(!re.test(vars))throw new Error('Could not set '+entry[0]+' in variables.gradle');
  vars=vars.replace(re,'$1'+entry[1]);
}
await fs.writeFile(varsPath,vars);

/* Android version identity: a real, monotonically increasing versionCode so an update installs
   over the previous build, and a matching versionName. Override with ANDROID_VERSION_CODE /
   ANDROID_VERSION_NAME; otherwise the commit count on the checked-out branch is used. */
const buildGradlePath=path.join(androidDir,'app/build.gradle');
let buildGradle=await fs.readFile(buildGradlePath,'utf8');
let androidVersionCode=Number(process.env.ANDROID_VERSION_CODE||'');
if(!Number.isInteger(androidVersionCode)||androidVersionCode<1){
  /* CI checks out a shallow tree, so a commit count there is 1. GITHUB_RUN_NUMBER is monotonic
     per workflow run, which is exactly what versionCode needs. */
  const runNumber=Number(process.env.GITHUB_RUN_NUMBER||'');
  if(Number.isInteger(runNumber)&&runNumber>0)androidVersionCode=runNumber;
}
if(!Number.isInteger(androidVersionCode)||androidVersionCode<1){
  const counted=spawnSync('git',['rev-list','--count','HEAD'],{cwd:root,encoding:'utf8'});
  androidVersionCode=counted.status===0?Number(String(counted.stdout||'').trim()):0;
  if(!Number.isInteger(androidVersionCode)||androidVersionCode<1)androidVersionCode=1;
}
const androidVersionName=process.env.ANDROID_VERSION_NAME||('1.0.'+androidVersionCode);
if(!/versionCode\s+\d+/.test(buildGradle))throw new Error('Could not find versionCode in android/app/build.gradle');
if(!/versionName\s+"[^"]*"/.test(buildGradle))throw new Error('Could not find versionName in android/app/build.gradle');
buildGradle=buildGradle.replace(/versionCode\s+\d+/,'versionCode '+androidVersionCode).replace(/versionName\s+"[^"]*"/,'versionName "'+androidVersionName+'"');
await fs.writeFile(buildGradlePath,buildGradle);
console.log('Android version: versionCode='+androidVersionCode+' versionName='+androidVersionName);

await fs.mkdir(appJavaDir,{recursive:true});
await fs.copyFile(pluginSource,path.join(appJavaDir,'WolfSecureStorePlugin.java'));
await fs.copyFile(mediaPluginSource,path.join(appJavaDir,'WolfMediaSaverPlugin.java'));
await fs.copyFile(ttsPluginSource,path.join(appJavaDir,'WolfNativeTtsPlugin.java'));
await fs.copyFile(imageConvertPluginSource,path.join(appJavaDir,'WolfImageConvertPlugin.java'));
await fs.writeFile(path.join(appJavaDir,'MainActivity.java'),
  'package '+appId+';\n\nimport android.os.Bundle;\nimport com.getcapacitor.BridgeActivity;\n\n'+
  'public class MainActivity extends BridgeActivity {\n'+
  '    @Override\n    public void onCreate(Bundle savedInstanceState) {\n'+
  '        // Capacitor 8 BridgeWebChromeClient handles onPermissionRequest() for microphone.\n'+
  '        registerPlugin(WolfSecureStorePlugin.class);\n        registerPlugin(WolfMediaSaverPlugin.class);\n        registerPlugin(WolfNativeTtsPlugin.class);\n        registerPlugin(WolfImageConvertPlugin.class);\n        super.onCreate(savedInstanceState);\n'+
  '    }\n}\n');

const iconSvg=await fs.readFile(path.join(root,'assets/app-icon.svg'));
const foregroundSvg=await fs.readFile(path.join(root,'assets/icon-foreground.svg'));
await sharp(iconSvg).resize(1024,1024).png({compressionLevel:9,adaptiveFiltering:true}).toFile(path.join(root,'assets/app-icon.png'));
const resDir=path.join(generatedRes);
const legacy={mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192};
const adaptive={mdpi:108,hdpi:162,xhdpi:216,xxhdpi:324,xxxhdpi:432};
for(const [density,size] of Object.entries(legacy)){
  const dir=path.join(resDir,'mipmap-'+density);await fs.mkdir(dir,{recursive:true});
  await sharp(iconSvg).resize(size,size).png({compressionLevel:9}).toFile(path.join(dir,'ic_launcher.png'));
  await sharp(iconSvg).resize(size,size).png({compressionLevel:9}).toFile(path.join(dir,'ic_launcher_round.png'));
}
for(const [density,size] of Object.entries(adaptive)){
  const dir=path.join(resDir,'mipmap-'+density);await fs.mkdir(dir,{recursive:true});
  const fgSize=Math.round(size*0.64);
  const fgBuffer=await sharp(foregroundSvg).resize(fgSize,fgSize).png().toBuffer();
  await sharp({create:{width:size,height:size,channels:4,background:{r:0,g:0,b:0,alpha:0}}})
    .composite([{input:fgBuffer,left:Math.round((size-fgSize)/2),top:Math.round((size-fgSize)/2)}])
    .png({compressionLevel:9}).toFile(path.join(dir,'ic_launcher_foreground.png'));
}
const anydpi=path.join(resDir,'mipmap-anydpi-v26');await fs.mkdir(anydpi,{recursive:true});
const adaptiveXml='<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/ic_launcher_background"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>\n';
await fs.writeFile(path.join(anydpi,'ic_launcher.xml'),adaptiveXml);
await fs.writeFile(path.join(anydpi,'ic_launcher_round.xml'),adaptiveXml);
const genValues=path.join(resDir,'values');await fs.mkdir(genValues,{recursive:true});
await fs.writeFile(path.join(genValues,'ic_launcher_background.xml'),'<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="ic_launcher_background">#064B3F</color></resources>\n');
const valuesDir=path.join(androidDir,'app/src/main/res/values');await fs.mkdir(valuesDir,{recursive:true});
const stringsPath=path.join(valuesDir,'strings.xml');
let strings=existsSync(stringsPath)?await fs.readFile(stringsPath,'utf8'):await fs.readFile(path.join(root,'native/android/src/main/res/values/strings.xml'),'utf8');
if(/<string\s+name="app_name"/.test(strings))strings=strings.replace(/<string\s+name="app_name"[^>]*>[\s\S]*?<\/string>/,'<string name="app_name">مسوّق شامل | Full-Stack Marketer</string>');
else strings=strings.replace('</resources>','    <string name="app_name">مسوّق شامل | Full-Stack Marketer</string>\n</resources>');
await fs.writeFile(stringsPath,strings);

const manifestPath=path.join(androidDir,'app/src/main/AndroidManifest.xml');
let manifest=await fs.readFile(manifestPath,'utf8');
manifest=manifest.replace(/<application\b([^>]*)>/,(_m,attrs)=>{
  const next=attrs.replace(/\s+android:label="[^"]*"/,'').replace(/\s+android:allowBackup="[^"]*"/,'');
  return '<application'+next+' android:label="@string/app_name" android:allowBackup="false">';
});
const manifestStart=manifest.indexOf('<manifest');
const manifestEnd=manifest.indexOf('>',manifestStart);
const manifestRoot=manifestStart>=0&&manifestEnd>=0?[manifest.slice(manifestStart,manifestEnd+1)]:null;
if(!manifestRoot)throw new Error('AndroidManifest.xml has no <manifest> root');
if(!manifest.includes('<queries>')){
  const applicationStart=manifest.indexOf('<application');
  if(applicationStart<0)throw new Error('AndroidManifest.xml has no <application> root');
  manifest=manifest.slice(0,applicationStart)+'<queries><package android:name="com.google.android.tts" /></queries>\n'+manifest.slice(applicationStart);
}
const requiredPermissions=[
  ['android.permission.INTERNET',null],
  ['android.permission.RECORD_AUDIO',null],
  ['android.permission.MODIFY_AUDIO_SETTINGS',null]
];
for(const [permission,maxSdk] of requiredPermissions){
  const marker='android:name="'+permission+'"';
  const exists=manifest.split('>').some(function(part){return part.includes(marker)&&part.includes('<uses-permission')});
  if(!exists){
    const max=maxSdk===null?'':' android:maxSdkVersion="'+maxSdk+'"';
    manifest=manifest.replace(manifestRoot[0],manifestRoot[0]+'\n    <uses-permission android:name="'+permission+'"'+max+' />');
  }else if(maxSdk!==null){
    const lines=manifest.split('\n');
    for(let i=0;i<lines.length;i++){
      if(lines[i].includes('<uses-permission')&&lines[i].includes(marker)){
        if(lines[i].includes('android:maxSdkVersion='))lines[i]=lines[i].replace(/android:maxSdkVersion="[^"]*"/,'android:maxSdkVersion="'+maxSdk+'"');
        else lines[i]=lines[i].replace('/>','android:maxSdkVersion="'+maxSdk+'" />');
      }
    }
    manifest=lines.join('\n');
  }
}
await fs.writeFile(manifestPath,manifest);

/* FileProvider كان معرّف على جذر التخزين الخارجي وكاش التطبيق كله (path=".")، يعني أي ملف
   فيهم كان ممكن يتشارك لو حصل استدعاء غلط. اتضيّق لمجلد مشاركة واحد بس.
   مفيش حاجة في التطبيق بتمر من الـFileProvider: مشاركة الفيديو بتروح MediaStore URI
   (WolfMediaSaverPlugin.share)، وصور المستخدم بتتقرا من <input type="file"> (SAF). */
const filePathsPath=path.join(androidDir,'app/src/main/res/xml/file_paths.xml');
await fs.mkdir(path.dirname(filePathsPath),{recursive:true});
await fs.writeFile(filePathsPath,
  '<?xml version="1.0" encoding="utf-8"?>\n'+
  '<paths xmlns:android="http://schemas.android.com/apk/res/android">\n'+
  '    <external-path name="wolf_share" path="share/" />\n'+
  '    <cache-path name="wolf_share_cache" path="share/" />\n'+
  '</paths>\n');
await fs.cp(generatedRes,path.join(androidDir,'app/src/main/res'),{recursive:true,force:true});

const appGradlePath=path.join(androidDir,'app/build.gradle');
let appGradle=await fs.readFile(appGradlePath,'utf8');
if(!appGradle.includes('androidx.media3:media3-transformer')){
  const dependenciesMarker='dependencies {';
  const dependenciesAt=appGradle.indexOf(dependenciesMarker);
  if(dependenciesAt<0)throw new Error('Could not locate dependencies block for AndroidX Media3 Transformer');
  appGradle=appGradle.slice(0,dependenciesAt)+
    dependenciesMarker+'\n    implementation "androidx.media3:media3-transformer:1.11.1"'+
    appGradle.slice(dependenciesAt+dependenciesMarker.length);
}
const stableSigningBlock=[
  "// WOLF_STABLE_DEBUG_SIGNING",
  "def wolfStableStoreFile = System.getenv('WOLF_SIGNING_STORE_FILE')",
  "def wolfStableStorePassword = System.getenv('WOLF_SIGNING_STORE_PASSWORD')",
  "def wolfStableKeyAlias = System.getenv('WOLF_SIGNING_KEY_ALIAS')",
  "def wolfStableKeyPassword = System.getenv('WOLF_SIGNING_KEY_PASSWORD')",
  "def wolfStableSigningReady = wolfStableStoreFile && wolfStableStorePassword && wolfStableKeyAlias && wolfStableKeyPassword",
  ""
].join('\n');
if(!appGradle.includes('// WOLF_STABLE_DEBUG_SIGNING')){
  if(!appGradle.includes('android {'))throw new Error('Could not locate android block in app/build.gradle');
  appGradle=appGradle.replace('android {',stableSigningBlock+'\nandroid {');
}
/* Release signing uses the same keystore as the stable debug signing: one key, so a release APK
   installs over the debug builds already on the phone. Gradle refuses to build a release when the
   four values are missing and WOLF_RELEASE_SIGNING_REQUIRED=true — a silently debug-signed release
   is the one outcome that must never happen. The debug path is unchanged: without the env values it
   keeps building exactly as before. */
const releaseSigningGuard=[
  "def wolfReleaseSigningRequired = System.getenv('WOLF_RELEASE_SIGNING_REQUIRED') == 'true'",
  "if (wolfReleaseSigningRequired && !wolfStableSigningReady) {",
  "    throw new GradleException('Release signing was requested (WOLF_RELEASE_SIGNING_REQUIRED=true) but WOLF_SIGNING_STORE_FILE / WOLF_SIGNING_STORE_PASSWORD / WOLF_SIGNING_KEY_ALIAS / WOLF_SIGNING_KEY_PASSWORD are incomplete. Refusing to produce an unsigned or debug-signed release APK.')",
  "}",
  ""
].join('\n');
if(!appGradle.includes('wolfReleaseSigningRequired')){
  if(!appGradle.includes('android {'))throw new Error('Could not locate android block for the release signing guard');
  appGradle=appGradle.replace('android {',releaseSigningGuard+'\nandroid {');
}
if(!appGradle.includes('wolfStableRelease {')){
  const releaseConfig=[
    "            wolfStableRelease {",
    "                storeFile file(wolfStableStoreFile)",
    "                storePassword wolfStableStorePassword",
    "                keyAlias wolfStableKeyAlias",
    "                keyPassword wolfStableKeyPassword",
    "            }"
  ].join('\n');
  if(appGradle.includes('wolfStableDebug {')){
    /* an android/ tree generated before release signing existed: add the release config beside the debug one */
    const debugConfigEnd=[
      "                keyPassword wolfStableKeyPassword",
      "            }",
      "        }",
      "    }"
    ].join('\n');
    if(!appGradle.includes(debugConfigEnd))throw new Error('Could not locate the existing signingConfigs block in app/build.gradle');
    appGradle=appGradle.replace(debugConfigEnd,[
      "                keyPassword wolfStableKeyPassword",
      "            }",
      releaseConfig,
      "        }",
      "    }"
    ].join('\n'));
  }else{
    const signingConfigs=[
      "    signingConfigs {",
      "        if (wolfStableSigningReady) {",
      "            wolfStableDebug {",
      "                storeFile file(wolfStableStoreFile)",
      "                storePassword wolfStableStorePassword",
      "                keyAlias wolfStableKeyAlias",
      "                keyPassword wolfStableKeyPassword",
      "            }",
      releaseConfig,
      "        }",
      "    }",
      ""
    ].join('\n');
    const buildTypesStart='    buildTypes {';
    if(!appGradle.includes(buildTypesStart))throw new Error('Could not locate buildTypes in app/build.gradle');
    const debugBlock=[
      "    buildTypes {",
      "        debug {",
      "            if (wolfStableSigningReady) {",
      "                signingConfig signingConfigs.wolfStableDebug",
      "            }",
      "        }"
    ].join('\n');
    appGradle=appGradle.replace(buildTypesStart,signingConfigs+debugBlock);
  }
}
if(!appGradle.includes('signingConfig signingConfigs.wolfStableRelease')){
  const releaseStart="        release {\n";
  if(!appGradle.includes(releaseStart))throw new Error('Could not locate the release build type in app/build.gradle');
  appGradle=appGradle.replace(releaseStart,
    "        release {\n"+
    "            if (wolfStableSigningReady) {\n"+
    "                signingConfig signingConfigs.wolfStableRelease\n"+
    "            }\n");
}
/* R8 في نسخة الـrelease بس: تصغير الكود والموارد. القواعد في app/proguard-rules.pro لأن جسر
   Capacitor بيحمّل الـplugins بالاسم من assets/capacitor.plugins.json عبر Class.forName —
   أي قص للأسماء دي بيكسر الجسر من غير أي خطأ في البناء. */
const proguardRulesPath=path.join(androidDir,'app/proguard-rules.pro');
await fs.writeFile(proguardRulesPath,[
  '# WOLF_CODE_S_R8_RULES',
  '# Capacitor bridge: الـplugins بتتحمّل بالاسم عبر Class.forName من capacitor.plugins.json.',
  '-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,MethodParameters',
  '-keep class com.getcapacitor.** { *; }',
  '-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }',
  '-keep public class * extends com.getcapacitor.Plugin { *; }',
  '-keepclassmembers class * {',
  '    @com.getcapacitor.PluginMethod public <methods>;',
  '}',
  '-keepclassmembers class * {',
  '    @android.webkit.JavascriptInterface <methods>;',
  '}',
  '# إضافاتنا الأصلية (SecureStore / MediaSaver / TTS) — الباكدج الحقيقي هو applicationId.',
  '-keep class com.wolfcodes.fullstackmarketer.** { *; }',
  '# media3 بتستخدم reflection في Transformer: منسيبها زي ما هي عشان حفظ الفيديو مايتكسرش.',
  '-keep class androidx.media3.** { *; }',
  '-dontwarn androidx.media3.**',
  ''
].join('\n'));

if(!appGradle.includes('minifyEnabled true')){
  /* قالب Capacitor بيحط minifyEnabled false وproguard-android.txt في بلوك الـrelease؛ بنستبدلهم
     بدل ما نضيف سطور جديدة، لأن آخر سطر هو اللي بيحكم في Gradle. */
  const templateRelease=[
    "            minifyEnabled false",
    "            proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'"
  ].join('\n');
  const r8Release=[
    "            minifyEnabled true",
    "            shrinkResources true",
    "            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'"
  ].join('\n');
  if(appGradle.includes(templateRelease)){
    appGradle=appGradle.replace(templateRelease,r8Release);
  }else{
    const releaseStart="        release {\n";
    if(!appGradle.includes(releaseStart))throw new Error('Could not locate the release build type for R8');
    appGradle=appGradle.replace(releaseStart,"        release {\n"+r8Release+"\n");
  }
}
await fs.writeFile(appGradlePath,appGradle);

const gradleProps=path.join(androidDir,'gradle.properties');
let gp=await fs.readFile(gradleProps,'utf8');
function setProp(text,key,value){const re=new RegExp('^'+key+'=.*$','m');return re.test(text)?text.replace(re,key+'='+value):text.trimEnd()+'\n'+key+'='+value+'\n'}
gp=setProp(gp,'org.gradle.jvmargs','-Xmx4096m -XX:MaxMetaspaceSize=1024m -Dfile.encoding=UTF-8');
gp=setProp(gp,'android.useAndroidX','true');
gp=setProp(gp,'org.gradle.caching','true');
// Keep the release APK's resource entries at their real names. AGP runs aapt2 optimize
// (OptimizeResourcesTask) on release builds only, which shortens resource paths and
// collapses names, so the release APK would ship res/0K.xml instead of
// res/anim/abc_fade_in.xml. Turning it off keeps release identical to debug.
gp=setProp(gp,'android.enableResourceOptimizations','false');
await fs.writeFile(gradleProps,gp);
console.log('Android project ready: minSdk 24, compileSdk/targetSdk 36, Arabic app label, adaptive icons, Android Keystore storage.');
