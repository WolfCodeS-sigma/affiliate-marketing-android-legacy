import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
(function(){
'use strict';
/* الكليبات اللي في ملف الشخصية، بالترتيب المطلوب: الشد أولاً ثم النظرة حوالين.
   الاختيار بالاسم مش بالترتيب، عشان أي كليب يتضاف بعد كده ما يغيّرش اللي بيشتغل. */
var CHARACTER_CLIP_ORDER = ['Idle', 'Shrugging', 'Looking Around'];
/* الحركات اللي المستخدم يقدر يختارها من الواجهة. الاختيار اسمه بيتحفظ في localStorage
   وبيتقرأ هنا، فالمعاينة الحية والفيديو بيستخدموا نفس الحركة. */
var CHARACTER_MOTIONS = ['Idle', 'Shrugging', 'Looking Around', 'ShrugThenLook', 'Walk', 'Run'];
function chosenCharacterMotion() {
  try {
    var c = window.WolfMotionChoice || '';
    return CHARACTER_MOTIONS.indexOf(c) >= 0 ? c : '';
  } catch (e) { return ''; }
}
/* بعض الكليبات بتحرّك جذر الشخصية، فبتخرج بره الكادر في المعاينة والفيديو.
   بنطرح إزاحة الجذر كل فريم عشان الشخصية تفضل في نص الكادر. */
function centreSetup(root) {
  if (!root) return;
  var bone = null;
  root.traverse(function (n) { if (!bone && n.isBone && /^Hips$/i.test(n.name)) bone = n; });
  if (!bone) { root.userData.__centre = null; return; }
  var w = new THREE.Vector3(); bone.getWorldPosition(w);
  root.userData.__centre = { bone: bone, rest: w.clone() };
}
function centreApply(root) {
  if (!root || !root.userData || !root.userData.__centre) return;
  var c = root.userData.__centre, w = new THREE.Vector3();
  c.bone.getWorldPosition(w);
  root.position.x -= (w.x - c.rest.x);
  root.position.y -= (w.y - c.rest.y);
  root.position.z -= (w.z - c.rest.z);
}

/* مدة الانتقال بين كليبين جسم: نفس مدة انتقال الوضع القديم (BLEND=.7)،
   عشان الإحساس بالحركة ما يتغيّرش لما الجسم بقى بيتحرك بالكليبات. */
var MOTION_FADE = .7;
/* كليب الوجه (حركة الشفايف والتعبير) منفصل عن كليب الجسم، وبيتشغل دايمًا معاه،
   عشان حركة الوجه ما تبقاش مرتبطة بأنهي حركة جسم شغالة. */
var CHARACTER_FACE_CLIP = 'Face';
function pickCharacterClip(animations) {
  if (!animations || !animations.length) return null;
  var chosen = chosenCharacterMotion();
  if (chosen) {
    for (var k = 0; k < animations.length; k++) {
      if (animations[k] && animations[k].name === chosen) return animations[k];
    }
  }
  for (var i = 0; i < CHARACTER_CLIP_ORDER.length; i++) {
    for (var j = 0; j < animations.length; j++) {
      if (animations[j] && animations[j].name === CHARACTER_CLIP_ORDER[i]) return animations[j];
    }
  }
  return animations[0];
}
function findClipByName(animations, name) {
  if (!animations || !animations.length) return null;
  for (var i = 0; i < animations.length; i++) if (animations[i] && animations[i].name === name) return animations[i];
  return null;
}
/* الكليب بيتعرف على العظام بالاسم. لو ولا مسار اتربط، يبقى الكليب مش بتاع الهيكل ده:
   منشغّلوش، عشان الشخصية ما تتجمدش في وضع غلط من غير ما حد يعرف. */
function characterClipBindings(clip, root) {
  if (!clip || !clip.tracks || !root) return 0;
  var bound = 0;
  for (var i = 0; i < clip.tracks.length; i++) {
    var name = String(clip.tracks[i].name || '');
    var dot = name.lastIndexOf('.');
    var nodeName = (dot > 0 ? name.slice(0, dot) : name).split(':').pop();
    if (root.getObjectByName && root.getObjectByName(nodeName)) bound++;
  }
  return bound;
}


function delay(ms){return new Promise(function(resolve){setTimeout(resolve,ms)})}
function isNativeAndroid(){
  return !!(window.WolfNativePlatform&&window.WolfNativePlatform.isNative&&window.WolfNativePlatform.platform==='android');
}

/* Gemini: three attempts on the selected model, then a supported light fallback. */
var originalGem=window.gem;
function isCapacityError(error){
  var status=Number(error&&error.status)||0;
  var message=String(error&&error.message||'').toLowerCase();
  return status===429||status===500||status===503||
    /high demand|overload|overloaded|resource[_ ]exhausted|capacity|temporarily unavailable|server busy|try again later/.test(message);
}
if(typeof originalGem==='function'){
  window.gem=function(settings,prompt,schema){
    var selected=(settings&&settings.model)||'gemini-3.1-flash-lite';
    var fallback=selected==='gemini-3.1-flash-lite'?'gemini-3.5-flash-lite':'gemini-3.1-flash-lite';
    return (async function(){
      var lastError=null;
      for(var attempt=0;attempt<3;attempt++){
        try{
          return await originalGem.call(this,Object.assign({},settings,{model:selected}),prompt,schema);
        }catch(error){
          lastError=error;
          if(!isCapacityError(error))throw error;
          if(attempt<2)await delay(750*Math.pow(2,attempt));
        }
      }
      if(typeof window.toast==='function')window.toast('النموذج مشغول؛ جارٍ التحويل تلقائياً إلى '+fallback,'');
      for(var retry=0;retry<2;retry++){
        try{
          return await originalGem.call(this,Object.assign({},settings,{model:fallback}),prompt,schema);
        }catch(error){
          lastError=error;
          if(!isCapacityError(error)||retry===1)throw error;
          await delay(1100);
        }
      }
      throw lastError||new Error('Gemini is temporarily unavailable');
    })();
  };
}

/* Egyptian speech dictionary. User entries take precedence over built-ins. */
var BUILTIN_PRONUNCIATION=[
  ['قميص','أميص'],['قطعة','أتعة'],['قطن','أُطن'],['قماش','أُماش'],['قوي','أوي'],['قوية','أوية'],['وقت','وأت'],['سوق','سوء'],['قرب','أرب'],['قريب','أريب'],['قيمة','أيمة'],['قديم','أديم'],['قليل','أليل'],['كبير','كبير'],['قلب','ألب'],['قفل','أفل'],['قاطع','أاطع'],
  ['ثلاثة','تلاتة'],['ثلاث','تلات'],['ثلاجة','تلاجة'],['كثير','كتير'],['ثمن','تمن'],['مثلاً','مسلاً'],['مثلا','مسلا'],['ثواني','سواني'],['ثانية','تانية'],['حديث','حديث'],['أثاث','أَساس'],
  ['ذكي','زكي'],['ذكية','زكية'],['ذهب','دهب'],['هذا','هازا'],['هذه','هازي'],['ذلك','زالك'],['كذاب','كداب'],['مذاق','مَزاق'],
  ['نظارة','نضارة'],['ظبط','ظبّط'],['عظيم','عضيم'],['محفظة','محفضة'],['ظريف','ضريف'],
  ['Tuya','تويا'],['Smart','سمارت'],['Life','لايف'],['WiFi','واي فاي'],['Wifi','واي فاي'],['Sensor','سينسور'],['Hub','هاب'],['Zigbee','زيجبي'],['Switch','سويتش'],['Plug','بلاج'],['IR','آي آر'],['Bluetooth','بلوتوث'],['USB','يو إس بي'],['Type','تايب'],['C','سي'],['Watt','وات'],['Volt','فولت'],
  ['Discount','ديسكاونت'],['Offer','أوفر'],['Affiliate','أفلييت'],['Link','لينك'],['Comment','كومنت'],['Pro','برو'],['Plus','بلس'],
  ['ملاية','مِلاية'],['ملايه','مِلاية'],['لحاف','لِحاف'],['فوطة','فوطة'],['فوطه','فوطة'],['بشكير','بَشكير'],['كوفرتة','كوفِرتة'],['كوفرته','كوفِرتة'],['دفاية','دَفّاية'],['بطانية','بَطّانية'],['بطانيه','بَطّانية'],['مفرش','مَفرش'],['مخدة','مِخَدّة'],['مخده','مِخَدّة'],['خددية','خُدّادية'],['خدادية','خُدّادية'],['كوشن','كوشِن'],['ستارة','سِتارة'],['ستاره','سِتارة'],['سجاد','سِجّاد'],['مشاية','مَشّاية'],['مشايه','مَشّاية'],['فايبر','فايبر'],['مايكروفايبر','مايكروفايبر'],['جاكار','جاكار'],['جوبلان','جوبلان'],['ستان','سَتان'],['مخمل','مَخمَل'],['قطيفة','أَطيفة'],['قطيفه','أَطيفة'],['سوستة','سُوستة'],['سوسته','سُوستة'],['استك','أَستِك'],['مقاس','مَآس'],['كينج','كينج'],['مفرد','مُفرَد'],['مجوز','مِجوِز']
];
/* Product, furnishing, home, tech, unit and Egyptian colloquial words.
   Every pair here was run through the real engine: the plain word is mispronounced and this respelling
   is what the engine turns into the intended pronunciation. Words the engine already says correctly are
   deliberately absent. A word the user saves in the app dictionary still wins over all of this. */
var PRODUCT_PRONUNCIATION=[
['مرتبة','مَرْتَبَة'],['إسفنج','إِسْفَنْج'],['سوستة','سُوسْتَة'],['لباد','لِبَاد'],['ملاية','مِلَايَة'],['لحاف','لِحَاف'],['كوفرتة','كُوفِرْتَة'],['بطانية','بَطَّانِيَة'],
['بشكير','بَشْكِير'],['مخدة','مَخَدَّة'],['خدادية','خُدَّادِيَة'],['كوشن','كُوشِن'],['مفرش','مَفْرَش'],['ستارة','سِتَارَة'],['ستائر','سَتَائِر'],['سجادة','سِجَّادَة'],
['مشاية','مَشَّايَة'],['كليم','كِلِيم'],['مرآة','مِرَايَة'],['برواز','بِرْوَاز'],['تسريحة','تَسْرِيحَة'],['سرير','سِرِير'],['كنبة','كَنْبَة'],['كرسي','كُرْسِي'],
['طاولة','طَاوِلَة'],['بانكة','بَانْكَة'],['شيزلونج','شِيزْلُونْج'],['مكتب','مَكْتَب'],['درج','دُرْج'],['وسادة','وِسَادَة'],['مفروشات','مَفْرُوشَات'],['ألومنيوم','أَلُومِنْيُوم'],
['موسكي','مُوسْكِي'],['أكريليك','أَكْرِيلِيك'],['بامبو','بَامْبُو'],['خيزران','خِزْرَان'],['جوبلان','جُوبْلَان'],['فايبر','فَايْبَر'],['مايكروفايبر','مَايْكْرُوفَايْبَر'],['بوليستر','بُولِيسْتَر'],
['مخمل','مُخْمَل'],['لاتكس','لَاتِكْس'],['غسالة','غَسَّالَة'],['نشافة','نَشَّافَة'],['ثلاجة','تَلَّاجَة'],['ميكروويف','مِيكْرُووِيف'],['شفاط','شَفَّاط'],['خلاط','خَلَّاط'],
['بلندر','بْلِنْدَر'],['توستر','تُوسْتَر'],['مفرمة','مِفْرَمَة'],['عصارة','عَصَّارَة'],['مكنسة','مِكْنَسَة'],['مكواة','مِكْوَة'],['سشوار','سِشْوَار'],['مروحة','مِرْوَحَة'],
['تكييف','تَكْيِيف'],['سخان','سَخَّان'],['حلة','حَلَّة'],['صنية','صِينِيَة'],['صينيه','صِينِيَة'],['طقم','طُقْم'],['شوكة','شَوَكَة'],['سكينة','سِكِّينَة'],
['معلقة','مَعْلَقَة'],['مصفاة','مِصْفَاة'],['مبشرة','مِبْشَرَة'],['برطمان','بِرْطُمَان'],['ترمس','تِرْمُس'],['زمزمية','زَمْزَمِيَة'],['راوتر','رَاوْتَر'],['شاحن','شَاحِن'],
['بطارية','بَطَّارِيَة'],['كابل','كَابْل'],['وصلة','وَصْلَة'],['مشترك','مُشْتَرَك'],['لمبة','لَمْبَة'],['سبوت','سْبُوت'],['سنسور','سِنْسُور'],['سماعة','سَمَّاعَة'],
['هيدفون','هِيدْفُون'],['فلاشة','فْلَاشَة'],['هارد','هَارْد'],['بلوتوث','بْلُوتُوث'],['لتر','لِتْر'],['متر','مِتْر'],['سنتيمتر','سَنْتِيمِتْر'],['مليمتر','مِلِّيمِتْر'],
['فولت','فُولْت'],['أمبير','أَمْبِير'],['كينج','كِينْج'],['كوين','كْوِين'],['سنجل','سِنْجِل'],['دوبل','دُوبِل'],['مكسب','مَكْسَب'],['تقسيط','تَقْسِيط'],
['أوي','أَوِ'],['برضه','بَرْضَ'],['كده','كِدَ'],['دلوقتي','دِلْوَقْتِي'],['بكرة','بُكْرَة'],['امبارح','إِمْبَارِح'],['ازاي','إِزَّاي'],['عايز','عَايِز'],
['عاوز','عَاوِز'],['تحفة','تُحْفَة'],['طبعاً','طَبْعًا'],['استبدال','إِسْتِبْدَال'],['استرجاع','إِسْتِرْجَاع'],['توصيل','تَوَصِيل'],['اتصالات','إِتِّصَالَات'],['أورنج','أُورِنْج'],
['انستاباي','إِنْسْتَابَاي'],['النهاردة','النَّهَارْدَة'],['شامبو','شَامْبُو'],['كريم','كْرِيم'],['مرطب','مُرَطِّب'],['عطر','عِطْر'],['مزيل','مُزِيل'],['معجون','مَعْجُون'],
['فرشاة','فُرْشَاة'],['مشط','مِشْط'],['مكياج','مِكْيَاج'],['كحل','كُحْل'],['ماسكرا','مَاسْكَرَا'],['بودرة','بُودْرَة'],['ماسك','مَاسْك'],['سكراب','سِكْرَاب'],
['لوشن','لُوشِن'],['زيت','زَيْت'],['مسحوق','مَسْحُوق'],['سائل','سَائِل'],['كلور','كْلُور'],['معطر','مُعَطِّر'],['منعم','مُنَعِّم'],['ملمع','مُلَمِّع'],
['إسفنجة','إِسْفَنْجَة'],['ممسحة','مِمْسَحَة'],['مقشة','مِقَشَّة'],['جردل','جِرْدَل'],['سطل','سَطْل'],['كلينكس','كْلِينِكْس'],['فوط','فُوَط'],['مفتاح','مِفْتَاح'],
['مفك','مِفَكّ'],['بنسة','بَنْسَة'],['زرادية','زَرَادِيَة'],['منشار','مِنْشَار'],['شنيور','شِنْيُور'],['دباسة','دَبَّاسَة'],['سلم','سِلَّم'],['بامبرز','بَامْبَرْز'],
['رضاعة','رَضَّاعَة'],['ببرونة','بِبْرُونَة'],['لهاية','لَهَّايَة'],['دبدوب','دُبْدُوب'],['بازل','بَازِل'],['مكعبات','مُكَعَّبَات'],['عربية','عَرَبِيَة'],['تيشيرت','تِيشِيرْت'],
['بنطلون','بَنْطَلُون'],['جينز','جِينْز'],['بلوفر','بْلُوفَر'],['كوتشي','كُوتْشِي'],['جزمة','جَزْمَة'],['شبشب','شِبْشِب'],['شراب','شُرَاب'],['شنطة','شَنْطَة'],
['حزام','حِزَام'],['محفظة','مَحْفَظَة'],['نظارة','نَضَّارَة'],['ملابس','مَلَابِس'],['سكر','سُكَّر'],['ملح','مِلْح'],['أرز','أُرْز'],['قهوة','قَهْوَة'],
['نسكافيه','نِسْكَافِيه'],['جبنة','جِبْنَة'],['زبدة','زِبْدَة'],['مربى','مِرَبَّى'],['بسكويت','بَسْكَوِيت'],['مكسرات','مُكَسَّرَات'],['تمر','تَمْر'],['بطاطس','بَطَاطِس'],
['طماطم','طَمَاطِم'],
];

var originalGetDict=window.getDict;
function speechKey(word){
  return window.TTS&&typeof window.TTS.keyOf==='function'?window.TTS.keyOf(word):String(word).toLowerCase();
}
function mergePronunciationDictionary(userEntries){
  var merged=new Map();
  BUILTIN_PRONUNCIATION.forEach(function(item){merged.set(speechKey(item[0]),{w:item[0],p:item[1]})});
  PRODUCT_PRONUNCIATION.forEach(function(item){merged.set(speechKey(item[0]),{w:item[0],p:item[1]})});
  (userEntries||[]).forEach(function(item){
    if(item&&item.w&&item.p)merged.set(speechKey(item.w),{w:item.w,p:item.p});
  });
  return Array.from(merged.values());
}

/* Egyptian pronunciation dictionary. The built-in entries are the defaults; a word the user saved in the app
   dictionary wins over them because mergePronunciationDictionary applies the user entries last. */
if(window.TTS&&typeof window.TTS.synthScenes==='function'){
  var originalSynthScenes=window.TTS.synthScenes;
  window.TTS.synthScenes=function(texts,options){
    options=Object.assign({},options||{});
    options.dict=mergePronunciationDictionary(options.dict||((typeof originalGetDict==='function'&&originalGetDict())||[]));
    return originalSynthScenes.call(this,texts,options);
  };
}

/* Fade scene edges very briefly to remove clicks at speech joins.
   On by default; set window.WOLF_ENABLE_SCENE_FADE to false to switch it off. */
if(window.WOLF_ENABLE_SCENE_FADE!==false&&window.TTS&&typeof window.TTS.synthScenes==='function'){
  var originalSynthScenesFade=window.TTS.synthScenes;
  window.TTS.synthScenes=function(texts,options){
    var result=originalSynthScenesFade.call(this,texts,options);
    if(result&&result.samples&&result.sr&&Array.isArray(result.scenes)){
      var samples=result.samples,rate=result.sr,edge=Math.max(1,Math.round(rate*0.012));
      result.scenes.forEach(function(scene){
        var start=Math.max(0,Math.round(scene.start*rate));
        var end=Math.min(samples.length,Math.round(scene.end*rate));
        for(var i=0;i<edge&&start+i<end;i++){
          var inGain=Math.sin((i/edge)*Math.PI/2);
          var outGain=Math.cos((i/edge)*Math.PI/2);
          samples[start+i]*=inGain;
          samples[end-1-i]*=outGain;
        }
      });
    }
    return result;
  };
}

/* Second clean-up stage: high-pass, mains-hum notch, low-pass, compression and de-click. */
var originalFxVoice=window.fxVoice;
if(typeof originalFxVoice==='function'&&typeof window.newOAC==='function'&&typeof window.renderOAC==='function'){
  window.fxVoice=function(buffer,mode){
    return originalFxVoice.call(this,buffer,mode).then(function(filtered){
      var sampleRate=44100,frames=Math.max(1,Math.ceil(filtered.duration*sampleRate));
      var context=window.newOAC(1,frames,sampleRate),source=context.createBufferSource();
      source.buffer=filtered;
      var node=source;
      function filter(type,frequency,q){
        var f=context.createBiquadFilter();f.type=type;f.frequency.value=frequency;
        if(q)f.Q.value=q;node.connect(f);node=f;return f;
      }
      filter('highpass',105,0.75);
      filter('notch',60,5);
      filter('lowpass',7600,0.72);
      var fade=context.createGain();node.connect(fade);
      var fadeIn=Math.min(0.02,filtered.duration*0.15);
      var fadeOut=Math.max(fadeIn,filtered.duration-Math.min(0.025,filtered.duration*0.15));
      fade.gain.setValueAtTime(0.0001,0);
      fade.gain.linearRampToValueAtTime(1,fadeIn);
      fade.gain.setValueAtTime(1,fadeOut);
      fade.gain.linearRampToValueAtTime(0.0001,filtered.duration);
      node=fade;
      var compressor=context.createDynamicsCompressor();
      compressor.threshold.value=-24;compressor.knee.value=10;compressor.ratio.value=2.8;
      compressor.attack.value=0.008;compressor.release.value=0.16;
      node.connect(compressor);compressor.connect(context.destination);
      source.start(0);
      return window.renderOAC(context).then(function(clean){
        var peak=window.bufPeak?window.bufPeak(clean):0;
        if(peak>0&&window.bufScale)window.bufScale(clean,Math.min(1,0.88/peak));
        return clean;
      });
    });
  };
}

/* Gentle Ken Burns zoom and compact price / CTA overlays. */
var originalDrawItem=window.drawItem;
if(typeof originalDrawItem==='function'){
  window.drawItem=function(ctx,width,height,item,local,index,time){
    var progress=Math.max(0,Math.min(1,local/9));
    var zoom=1+0.018*progress;
    ctx.save();ctx.translate(width/2,height/2);ctx.scale(zoom,zoom);ctx.translate(-width/2,-height/2);
    originalDrawItem.call(this,ctx,width,height,item,local,index,time);
    ctx.restore();
  };
}
var originalKinetic=window.kinetic;
if(typeof originalKinetic==='function'){
  window.kinetic=function(ctx,width,height,text,local,y,size,fill,stroke,shake){
    return originalKinetic.call(this,ctx,width,height,text,local,y,size*0.82,fill,stroke,shake);
  };
}
var originalDrawMascot=window.drawMascot;
if(typeof originalDrawMascot==='function'){
  window.drawMascot=function(ctx,pose,x,y,scale,time,right){
    return originalDrawMascot.call(this,ctx,pose,x,y,scale*0.60,time,right);
  };
}
var originalRenderFrame=window.renderFrame;
if(typeof originalRenderFrame==='function'&&typeof window.pill==='function'){
  window.renderFrame=function(ctx,width,height,time,model){
    /* Move the original animated price badge to the upper-right safe area, away from CTA text. */
    var savedPill=window.pill,activePrice=String(model&&model.price||'').trim();
    if(typeof savedPill==='function'&&activePrice){
      window.pill=function(c,w,h,label,x,y,size,bg,fg,scale){
        if(String(label)===activePrice&&Math.abs(y-h*0.62)<h*0.04){
          x=w*0.80;y=h*0.15;size*=0.88;
        }
        return savedPill.call(this,c,w,h,label,x,y,size,bg,fg,scale);
      };
    }
    /* arguments بتتبعت كلها: الدالة الأصلية بتاخد characterRenderer كسادس بارامتر، وتمرير الخمسة
       بس كان بيخلي الشخصية ما تترسمش لأي كود بينادي window.renderFrame من بره. */
    try{originalRenderFrame.apply(this,arguments);}
    finally{if(savedPill)window.pill=savedPill;}
    var scale=width/720;
    var remaining=(Number(model&&model.total)||0)-time;
    if(remaining>=0&&remaining<4){
      var alpha=Math.max(0,Math.min(1,(4-remaining)/0.35));
      ctx.save();ctx.globalAlpha=alpha;
      var ctaText=model&&model.ctaMode==='message'?'اكتبي تم في التعليقات':'الرابط في أول تعليق';
      window.pill(ctx,width,height,ctaText,width/2,height*0.66,23*scale,'#0a6a56','#ffffff',1);
      var x=width/2,y=height*0.75+Math.sin(time*5)*2*scale;
      ctx.strokeStyle='#ffc928';ctx.fillStyle='#ffc928';ctx.lineWidth=4*scale;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(x,y-11*scale);ctx.lineTo(x,y+12*scale);ctx.stroke();
      ctx.beginPath();ctx.moveTo(x-10*scale,y+4*scale);ctx.lineTo(x,y+15*scale);ctx.lineTo(x+10*scale,y+4*scale);ctx.closePath();ctx.fill();
      ctx.restore();
    }
  };
}

/* Stream the Blob to native MediaStore in small chunks; do not base64-encode the full video. */
window.saveVideoToPhone=async function(blob,expectedDurationMs){
  if(!isNativeAndroid())return null;
  if(!(blob instanceof Blob)||!blob.size)throw new Error('ملف الفيديو فارغ أو غير صالح');
  expectedDurationMs=Math.round(Number(expectedDurationMs)||Number(window.V&&window.V.expectedDurationMs)||0);
  if(!Number.isFinite(expectedDurationMs)||expectedDurationMs<1000)throw new Error('مدة الفيديو الأصلية غير صالحة للتحويل والنشر');
  if(window.V&&window.V.savedUri&&window.V.savedBlob===blob){
    return {uri:window.V.savedUri,fileName:window.V.savedFileName,relativePath:window.V.savedPath,mimeType:window.V.savedMimeType,bytesWritten:window.V.savedBytesWritten||0,sourceBytesWritten:blob.size,durationMs:window.V.savedDurationMs||expectedDurationMs};
  }
  if(window.V&&window.V.savePromise)return window.V.savePromise;
  var mime=(blob.type||'').toLowerCase().indexOf('video/mp4')===0?'video/mp4':'video/webm';
  var extension=mime==='video/mp4'?'mp4':'webm';
  var stamp=new Date().toISOString().replace(/[:.]/g,'-');
  var session=null;
  var operation=(async function(){
    try{
      if(!window.WolfMediaSaver)throw new Error('إضافة MediaStore الأصلية غير متاحة داخل Android');
      var status=document.getElementById('v-status');
      if(status)status.textContent='جارٍ إنشاء ملف المعرض...';
      var begun=await window.WolfMediaSaver.beginSave({fileName:'wolf-video-'+stamp+'.mp4',mimeType:mime,expectedDurationMs:expectedDurationMs});
      if(!begun||!begun.sessionId)throw new Error('Android لم ينشئ جلسة حفظ صالحة');
      session=begun.sessionId;
      var chunkSize=96*1024,totalChunks=Math.ceil(blob.size/chunkSize),writtenTotal=0;
      for(var offset=0,index=0;offset<blob.size;offset+=chunkSize,index++){
        var bytes=new Uint8Array(await blob.slice(offset,Math.min(blob.size,offset+chunkSize)).arrayBuffer());
        var binary='';
        for(var i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);
        var result=await window.WolfMediaSaver.appendChunk({sessionId:session,base64:btoa(binary)});
        var written=Number(result&&result.bytesWritten)||0;
        if(written!==bytes.length)throw new Error('لم تُكتب كتلة الفيديو كاملة في المعرض');
        writtenTotal+=written;
        if(status)status.textContent='جارٍ حفظ الفيديو في المعرض... '+Math.min(100,Math.round((index+1)*100/totalChunks))+'%';
      }
      if(writtenTotal!==blob.size)throw new Error('حجم الفيديو المكتوب لا يطابق حجم الملف الأصلي');
      var statusAfterUpload=document.getElementById('v-status');
      if(statusAfterUpload)statusAfterUpload.textContent='تم رفع التسجيل. جارٍ تحويله إلى MP4 قياسي وفحص مدة الفيديو...';
      var saved=await window.WolfMediaSaver.finishSave({sessionId:session});
      session=null;
      if(!saved||!saved.uri||saved.mimeType!=='video/mp4')throw new Error('لم يُنتج Android ملف MP4 قياسياً صالحاً للنشر');
      if(Number(saved.sourceBytesWritten)!==blob.size||Number(saved.bytesWritten)<=0||Number(saved.publishedSize)!==Number(saved.bytesWritten))throw new Error('حجم ملف MP4 النهائي لا يطابق البيانات المنشورة في المعرض');
      var durationTolerance=Math.max(2500,expectedDurationMs*0.05);
      if(!Number(saved.durationMs)||Math.abs(Number(saved.durationMs)-expectedDurationMs)>durationTolerance)throw new Error('مدة MP4 النهائية لا تطابق مدة الفيديو الأصلية');
      if(window.V){
        window.V.savedUri=saved.uri;window.V.savedPath=saved.relativePath;
        window.V.savedMimeType='video/mp4';window.V.savedFileName=saved.fileName;
        window.V.savedBlob=blob;window.V.savedBytesWritten=Number(saved.bytesWritten);
        window.V.savedDurationMs=Number(saved.durationMs);
      }
      var shareButton=document.getElementById('v-share');
      if(shareButton){shareButton.hidden=false;shareButton.title='مشاركة الفيديو المحفوظ في المعرض'}
      if(status)status.textContent='تم تحويل الفيديو والتحقق من مدته '+(Number(saved.durationMs)/1000).toFixed(2)+' ثانية، ثم حفظ MP4 القياسي ('+Number(saved.bytesWritten)+' بايت) في '+saved.relativePath;
      return saved;
    }catch(error){
      if(session){try{await window.WolfMediaSaver.abortSave({sessionId:session})}catch(ignore){}}
      if(window.V){window.V.savedUri='';window.V.savedPath='';window.V.savedMimeType='';window.V.savedBlob=null;window.V.savedBytesWritten=0;window.V.savedDurationMs=0}
      if(typeof window.logEvent==='function')window.logEvent('error',error&&error.message||error,'media-store-save');
      throw error;
    }
  })();
  if(window.V)window.V.savePromise=operation;
  try{return await operation}
  finally{if(window.V&&window.V.savePromise===operation)window.V.savePromise=null}
};

/* Save a small document Blob (CSV, JSON, WAV) through the same native plugin, in
   chunks, into the shared Downloads folder. The browser build keeps using the
   anchor download, so this returns null when we are not inside the Android app. */
window.saveFileToPhone=async function(blob,fileName){
  if(!isNativeAndroid())return null;
  if(!(blob instanceof Blob)||!blob.size)throw new Error('الملف فارغ أو غير صالح');
  if(!window.WolfMediaSaver)throw new Error('إضافة MediaStore الأصلية غير متاحة داخل Android');
  var mime=String(blob.type||'').split(';')[0].trim()||'application/octet-stream';
  var name=String(fileName||'document.txt');
  var begun=await window.WolfMediaSaver.beginDocument({fileName:name,mimeType:mime});
  if(!begun||!begun.sessionId)throw new Error('Android لم ينشئ جلسة حفظ صالحة');
  var session=begun.sessionId;
  try{
    var chunkSize=96*1024,writtenTotal=0;
    for(var offset=0;offset<blob.size;offset+=chunkSize){
      var bytes=new Uint8Array(await blob.slice(offset,Math.min(blob.size,offset+chunkSize)).arrayBuffer());
      var binary='';
      for(var i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);
      var result=await window.WolfMediaSaver.appendDocumentChunk({sessionId:session,base64:btoa(binary)});
      var written=Number(result&&result.bytesWritten)||0;
      if(written!==bytes.length)throw new Error('لم تُكتب كتلة الملف كاملة في التنزيلات');
      writtenTotal+=written;
    }
    if(writtenTotal!==blob.size)throw new Error('حجم الملف المكتوب لا يطابق حجم الملف الأصلي');
    var saved=await window.WolfMediaSaver.finishDocument({sessionId:session});
    session=null;
    if(!saved||!saved.uri)throw new Error('Android لم يؤكد حفظ الملف');
    if(Number(saved.publishedSize)!==blob.size)throw new Error('حجم الملف المنشور لا يطابق البيانات المكتوبة');
    return saved;
  }catch(error){
    if(session){try{await window.WolfMediaSaver.abortDocument({sessionId:session})}catch(ignore){}}
    if(typeof window.logEvent==='function')window.logEvent('error',error&&error.message||error,'document-save');
    throw error;
  }
};

var originalCanShareFile=window.canShareFile;
if(typeof originalCanShareFile==='function'){
  window.canShareFile=function(file){
    if(isNativeAndroid())return !!(window.V&&window.V.savedUri);
    return originalCanShareFile.call(this,file);
  };
}
var originalShareFile=window.shareFile;
if(typeof originalShareFile==='function'){
  /* داخل Android مفيش navigator.share، فالمشاركة لازم تعدي على WolfMediaSaver.share (ACTION_SEND + createChooser).
     لو الملف لسه مش محفوظ في المعرض، بنحفظه الأول بنفس مسار الحفظ، وبعدين بنفتح شيت المشاركة. */
  window.shareFile=function(file,title){
    if(isNativeAndroid()&&window.WolfMediaSaver){
      var blob=(window.V&&window.V.blob)||file;
      var ready=(window.V&&window.V.savedUri&&window.V.savedBlob===blob)
        ?Promise.resolve({uri:window.V.savedUri,mimeType:window.V.savedMimeType||'video/mp4'})
        :(typeof window.saveVideoToPhone==='function'
            ?window.saveVideoToPhone(blob,window.V&&window.V.expectedDurationMs)
            :Promise.reject(new Error('مسار الحفظ الأصلي غير متاح داخل Android')));
      return ready.then(function(saved){
        var uri=(saved&&saved.uri)||(window.V&&window.V.savedUri);
        if(!uri)throw new Error('مفيش ملف محفوظ في المعرض للمشاركة');
        return window.WolfMediaSaver.share({uri:uri,mimeType:(saved&&saved.mimeType)||'video/mp4'});
      });
    }
    return originalShareFile.call(this,file,title);
  };
}

/* Character 001 animation foundation.
   This data layer deliberately does not deform the single flat reference image.
   A layered, approved rig must consume these poses before this can be shown as the
   user's character in rendered video. */
var CHARACTER_001_EXPRESSIONS={
  neutral:{brow:0,eye:1,mouth:0,open:0,cheek:0,head:0},
  happy:{brow:0.15,eye:0.92,mouth:0.9,open:0.12,cheek:0.35,head:-2},
  excited:{brow:0.65,eye:1.18,mouth:1,open:0.75,cheek:0.5,head:3},
  laugh:{brow:0.2,eye:0.45,mouth:1,open:0.9,cheek:0.75,head:4},
  sad:{brow:-0.7,eye:0.72,mouth:-0.75,open:0,cheek:0,head:4},
  crying:{brow:-0.85,eye:0.42,mouth:-0.55,open:0.18,cheek:0,head:7},
  angry:{brow:-1,eye:0.78,mouth:-0.35,open:0.08,cheek:0,head:-4},
  furious:{brow:-1.2,eye:0.92,mouth:-0.2,open:0.82,cheek:0,head:-7},
  surprised:{brow:1,eye:1.3,mouth:0.1,open:1,cheek:0,head:-3},
  shocked:{brow:1.15,eye:1.35,mouth:-0.1,open:1,cheek:0,head:5},
  scared:{brow:0.95,eye:1.18,mouth:-0.65,open:0.55,cheek:0,head:8},
  suspicious:{brow:-0.25,eye:0.62,mouth:-0.15,open:0,cheek:0,head:-8},
  confused:{brow:0.45,eye:0.9,mouth:-0.25,open:0.12,cheek:0,head:9},
  thinking:{brow:0.25,eye:0.7,mouth:0,open:0,cheek:0,head:6},
  confident:{brow:0.35,eye:0.88,mouth:0.5,open:0,cheek:0.1,head:-3},
  smug:{brow:-0.1,eye:0.55,mouth:0.7,open:0,cheek:0.2,head:-6},
  disgusted:{brow:-0.55,eye:0.7,mouth:-0.8,open:0.12,cheek:-0.2,head:5},
  worried:{brow:0.75,eye:0.85,mouth:-0.45,open:0,cheek:0,head:3},
  whisper:{brow:0.1,eye:0.8,mouth:0.1,open:0.12,cheek:0,head:2},
  determined:{brow:-0.65,eye:0.92,mouth:-0.05,open:0,cheek:0,head:-5},
  curious:{brow:0.55,eye:1.12,mouth:0.12,open:0.08,cheek:0,head:7},
  proud:{brow:0.3,eye:0.92,mouth:0.62,open:0,cheek:0.22,head:-4},
  embarrassed:{brow:0.25,eye:0.62,mouth:-0.12,open:0,cheek:0.85,head:8},
  playful:{brow:0.35,eye:0.82,mouth:0.78,open:0.08,cheek:0.35,head:-7},
  sleepy:{brow:-0.15,eye:0.22,mouth:0.08,open:0.04,cheek:0,head:5},
  relieved:{brow:-0.12,eye:0.78,mouth:0.68,open:0.02,cheek:0.3,head:2},
  pleading:{brow:0.88,eye:1.05,mouth:-0.38,open:0.14,cheek:0,head:5},
  bored:{brow:-0.18,eye:0.48,mouth:-0.18,open:0,cheek:0,head:3}
};
var ARABIC_VISEME={
  /* Closed lips */
  'ب':'MBP','م':'MBP','و':'MBP',
  /* Teeth on lip */
  'ف':'FV','ڤ':'FV',
  /* Tongue / dental */
  'ث':'TH','ذ':'TH','ظ':'TH',
  /* Tongue tip and alveolar family */
  'ت':'DENTAL','د':'DENTAL','ط':'DENTAL','ض':'DENTAL','ل':'DENTAL','ن':'DENTAL','ر':'DENTAL',
  /* Sibilants */
  'س':'SIBILANT','ز':'SIBILANT','ص':'SIBILANT','ش':'SIBILANT',
  /* Back / open mouth vowels and consonants */
  'ا':'OPEN','أ':'OPEN','إ':'OPEN','آ':'OPEN','ع':'OPEN','ح':'OPEN','ه':'OPEN','خ':'OPEN','غ':'OPEN',
  'ق':'WIDE','ك':'WIDE','ج':'WIDE','ي':'WIDE','ى':'WIDE',
  'ء':'OPEN','ؤ':'MBP','ئ':'WIDE'
};
function character001VisemeForChar(character){
  if(!character||/\s|[\u064B-\u065F\u0670\u0640]/.test(character))return 'REST';
  return ARABIC_VISEME[character]||'OPEN';
}
function character001BuildSpeechTimeline(scene){
  if(!scene||!Array.isArray(scene.ranges))return [];
  var text=String(scene.text||''),rate=Math.max(1,Number(scene.sampleRateHz)||44100);
  var ranges=scene.ranges.slice().sort(function(a,b){return Number(a.frame)-Number(b.frame)});
  return ranges.map(function(range,index){
    var start=Number(range.frame)/rate;
    var next=ranges[index+1],end=next?Number(next.frame)/rate:Number(scene.end)||start+0.09;
    var from=Math.max(0,Math.min(text.length,Number(range.start)||0));
    var to=Math.max(from+1,Math.min(text.length,Number(range.end)||from+1));
    var sample=text.slice(from,to).replace(/\s/g,'');
    var character=sample.charAt(0)||'';
    return {start:start,end:Math.max(start+0.035,end),text:sample,character:character,viseme:character001VisemeForChar(character)};
  }).filter(function(item){return item.end>item.start});
}
function character001Ease(value){
  value=Math.max(0,Math.min(1,value));
  return value*value*(3-2*value);
}
function character001InterpolatePose(name,time,previousName,transitionStart,transitionDuration){
  var target=CHARACTER_001_EXPRESSIONS[name]||CHARACTER_001_EXPRESSIONS.neutral;
  var previous=CHARACTER_001_EXPRESSIONS[previousName]||CHARACTER_001_EXPRESSIONS.neutral;
  var duration=Math.max(0.001,Number(transitionDuration)||0.18);
  var blend=character001Ease((Number(time)-Number(transitionStart||0))/duration);
  var pose={};
  Object.keys(target).forEach(function(key){pose[key]=(Number(previous[key])||0)+((Number(target[key])||0)-(Number(previous[key])||0))*blend});
  pose.expression=name in CHARACTER_001_EXPRESSIONS?name:'neutral';
  return pose;
}
function character001SampleViseme(timeline,time){
  if(!Array.isArray(timeline)||!timeline.length)return 'REST';
  for(var i=0;i<timeline.length;i++){
    var item=timeline[i];
    if(time>=item.start&&time<item.end)return item.viseme;
  }
  return 'REST';
}
var CHARACTER_001_BODY_POSES={
  "neutral": {
    "head": 0,
    "gazeX": 0,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -8,
    "rightArm": 8,
    "leftForearm": 0,
    "rightForearm": 0,
    "leftHand": "relaxed",
    "rightHand": "relaxed"
  },
  "presentLeft": {
    "head": -3,
    "gazeX": -0.35,
    "gazeY": 0,
    "torso": -2,
    "leftArm": -38,
    "rightArm": 8,
    "leftForearm": -22,
    "rightForearm": 0,
    "leftHand": "open",
    "rightHand": "relaxed"
  },
  "presentRight": {
    "head": 3,
    "gazeX": 0.35,
    "gazeY": 0,
    "torso": 2,
    "leftArm": -8,
    "rightArm": 38,
    "leftForearm": 0,
    "rightForearm": 22,
    "leftHand": "relaxed",
    "rightHand": "open"
  },
  "pointLeft": {
    "head": -5,
    "gazeX": -0.5,
    "gazeY": 0,
    "torso": -2,
    "leftArm": -55,
    "rightArm": 6,
    "leftForearm": -12,
    "rightForearm": 0,
    "leftHand": "point",
    "rightHand": "relaxed"
  },
  "pointRight": {
    "head": 5,
    "gazeX": 0.5,
    "gazeY": 0,
    "torso": 2,
    "leftArm": -6,
    "rightArm": 55,
    "leftForearm": 0,
    "rightForearm": 12,
    "leftHand": "relaxed",
    "rightHand": "point"
  },
  "openPalms": {
    "head": 0,
    "gazeX": 0,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -42,
    "rightArm": 42,
    "leftForearm": -18,
    "rightForearm": 18,
    "leftHand": "open",
    "rightHand": "open"
  },
  "explaining": {
    "head": 2,
    "gazeX": 0.1,
    "gazeY": 0,
    "torso": 1,
    "leftArm": -28,
    "rightArm": 24,
    "leftForearm": -35,
    "rightForearm": 28,
    "leftHand": "open",
    "rightHand": "count"
  },
  "counting": {
    "head": 0,
    "gazeX": 0,
    "gazeY": -0.1,
    "torso": 0,
    "leftArm": -8,
    "rightArm": 32,
    "leftForearm": 0,
    "rightForearm": -48,
    "leftHand": "relaxed",
    "rightHand": "count"
  },
  "thumbsUp": {
    "head": -2,
    "gazeX": 0,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -8,
    "rightArm": 28,
    "leftForearm": 0,
    "rightForearm": -35,
    "leftHand": "relaxed",
    "rightHand": "thumbsUp"
  },
  "armsCrossed": {
    "head": -2,
    "gazeX": 0,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -42,
    "rightArm": 42,
    "leftForearm": 72,
    "rightForearm": -72,
    "leftHand": "relaxed",
    "rightHand": "relaxed"
  },
  "thinking": {
    "head": 8,
    "gazeX": -0.18,
    "gazeY": -0.2,
    "torso": 0,
    "leftArm": 4,
    "rightArm": 25,
    "leftForearm": 0,
    "rightForearm": -65,
    "leftHand": "relaxed",
    "rightHand": "chin"
  },
  "wave": {
    "head": 4,
    "gazeX": 0.1,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -8,
    "rightArm": 68,
    "leftForearm": 0,
    "rightForearm": -25,
    "leftHand": "open",
    "rightHand": "open"
  },
  "celebrate": {
    "head": -4,
    "gazeX": 0,
    "gazeY": 0,
    "torso": -2,
    "leftArm": -72,
    "rightArm": 72,
    "leftForearm": -15,
    "rightForearm": 15,
    "leftHand": "fist",
    "rightHand": "fist"
  },
  "shrug": {
    "head": 5,
    "gazeX": 0,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -30,
    "rightArm": 30,
    "leftForearm": -25,
    "rightForearm": 25,
    "leftHand": "open",
    "rightHand": "open"
  },
  "concerned": {
    "head": 4,
    "gazeX": 0,
    "gazeY": 0.12,
    "torso": 2,
    "leftArm": 8,
    "rightArm": 18,
    "leftForearm": -18,
    "rightForearm": -35,
    "leftHand": "open",
    "rightHand": "relaxed"
  },
  "stop": {
    "head": -2,
    "gazeX": 0,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -8,
    "rightArm": 45,
    "leftForearm": 0,
    "rightForearm": -12,
    "leftHand": "relaxed",
    "rightHand": "stop"
  },
  "invite": {
    "head": 2,
    "gazeX": 0.1,
    "gazeY": 0,
    "torso": 1,
    "leftArm": -35,
    "rightArm": 35,
    "leftForearm": -15,
    "rightForearm": 15,
    "leftHand": "open",
    "rightHand": "open"
  },
  "holdProduct": {
    "head": -1,
    "gazeX": 0,
    "gazeY": -0.08,
    "torso": 0,
    "leftArm": -28,
    "rightArm": 28,
    "leftForearm": 35,
    "rightForearm": -35,
    "leftHand": "support",
    "rightHand": "support"
  },
  "holdPhone": {
    "head": 7,
    "gazeX": 0.1,
    "gazeY": -0.22,
    "torso": 1,
    "leftArm": 5,
    "rightArm": 24,
    "leftForearm": 0,
    "rightForearm": -55,
    "leftHand": "relaxed",
    "rightHand": "phone"
  },
  "holdBox": {
    "head": 0,
    "gazeX": 0,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -24,
    "rightArm": 24,
    "leftForearm": 25,
    "rightForearm": -25,
    "leftHand": "support",
    "rightHand": "support"
  },
  "twoHandsEmphasis": {
    "head": 0,
    "gazeX": 0,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -20,
    "rightArm": 20,
    "leftForearm": -30,
    "rightForearm": 30,
    "leftHand": "open",
    "rightHand": "open"
  },
  "leanForward": {
    "head": 3,
    "gazeX": 0,
    "gazeY": 0.08,
    "torso": 5,
    "leftArm": -12,
    "rightArm": 12,
    "leftForearm": 0,
    "rightForearm": 0,
    "leftHand": "relaxed",
    "rightHand": "relaxed"
  },
  "nod": {
    "head": 4,
    "gazeX": 0,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -8,
    "rightArm": 8,
    "leftForearm": 0,
    "rightForearm": 0,
    "leftHand": "relaxed",
    "rightHand": "relaxed"
  },
  "shakeHead": {
    "head": -5,
    "gazeX": 0,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -8,
    "rightArm": 8,
    "leftForearm": 0,
    "rightForearm": 0,
    "leftHand": "relaxed",
    "rightHand": "relaxed"
  },
  "handsOnWaist": {
    "head": -2,
    "gazeX": 0,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -32,
    "rightArm": 32,
    "leftForearm": 65,
    "rightForearm": -65,
    "leftHand": "waist",
    "rightHand": "waist"
  },
  "rest": {
    "head": 0,
    "gazeX": 0,
    "gazeY": 0,
    "torso": 0,
    "leftArm": -5,
    "rightArm": 5,
    "leftForearm": 4,
    "rightForearm": -4,
    "leftHand": "relaxed",
    "rightHand": "relaxed"
  }
};
function character001GetBodyPose(name){return Object.assign({},CHARACTER_001_BODY_POSES[name]||CHARACTER_001_BODY_POSES.neutral)}
/* ربط تعبيرات الشخصية الأولى (28 تعبيراً) بقنوات الوجه في النموذج ثلاثي الأبعاد (ARKit blendshapes).
   ده الربط اللي كان ناقص: البيانات كانت موجودة ومحدش بيستخدمها في الرسم. */
var CHARACTER_001_FACE_MAP={
  neutral:{},happy:{mouthSmile:.55,cheekSquint:.25},excited:{mouthSmile:.7,eyeWide:.3,browInnerUp:.25},
  laugh:{mouthSmile:.8,jawOpen:.35,cheekSquint:.4},sad:{mouthFrown:.5,browInnerUp:.45,eyeSquint:.2},
  crying:{mouthFrown:.65,browInnerUp:.6,eyeSquint:.5,eyesClosed:.35},angry:{browDown:.6,mouthPress:.4,noseSneer:.25},
  furious:{browDown:.8,jawOpen:.25,noseSneer:.45,mouthPress:.5},surprised:{eyeWide:.6,browOuterUp:.55,jawOpen:.3},
  shocked:{eyeWide:.85,browOuterUp:.7,jawOpen:.5},scared:{eyeWide:.6,browInnerUp:.5,mouthStretch:.35},
  suspicious:{eyeSquint:.45,browDown:.25,mouthPress:.3},confused:{browInnerUp:.4,browDownLeft:.2,mouthShrugUpper:.3},
  thinking:{eyeSquint:.3,mouthPress:.25,browDownLeft:.15},confident:{mouthSmile:.3,browDown:.15,cheekSquint:.2},
  smug:{mouthSmileLeft:.45,eyeSquintLeft:.35,browOuterUpLeft:.2},disgusted:{noseSneer:.5,mouthFrown:.35,browDown:.25},
  worried:{browInnerUp:.5,mouthFrown:.25},whisper:{mouthPucker:.35,eyeSquint:.2},
  determined:{browDown:.45,mouthPress:.35,eyeSquint:.15},curious:{browOuterUp:.35,eyeWide:.25,mouthSmile:.2},
  proud:{mouthSmile:.5,cheekSquint:.3,browOuterUp:.2},embarrassed:{mouthSmile:.25,browInnerUp:.3,cheekSquint:.2},
  playful:{mouthSmile:.5,tongueOut:.15,eyeSquint:.2},sleepy:{eyesClosed:.5,eyeSquint:.3,jawOpen:.1},
  relieved:{mouthSmile:.35,eyesClosed:.25,browInnerUp:.2},pleading:{browInnerUp:.55,mouthFrown:.2,eyeWide:.3},
  bored:{eyesClosed:.25,browDown:.2,mouthPress:.2}
};
window.WolfCharacterAnimation={
  version:1,
  faceMap:CHARACTER_001_FACE_MAP,
  characterId:'wolf-code-s-character-001',
  expressions:Object.keys(CHARACTER_001_EXPRESSIONS),
  bodyPoses:Object.keys(CHARACTER_001_BODY_POSES),
  getBodyPose:character001GetBodyPose,
  visemes:['REST','MBP','FV','TH','DENTAL','SIBILANT','OPEN','WIDE'],
  getExpression:function(name){return Object.assign({},CHARACTER_001_EXPRESSIONS[name]||CHARACTER_001_EXPRESSIONS.neutral)},
  buildSpeechTimeline:character001BuildSpeechTimeline,
  sampleViseme:character001SampleViseme,
  interpolatePose:character001InterpolatePose,
  visemeForChar:character001VisemeForChar
};

/* Original WOLF CODE S GLB character viewer, next to the existing cartoon mascot. */
function initWolfGlbCharacter(){
  var canvas=document.getElementById('wolf-3d-viewer');
  var frame=canvas&&canvas.parentElement;
  var status=document.getElementById('wolf-3d-loading');
  var animatedButton=document.getElementById('wolf-model-animated');
  /* The T-pose model was removed from the repo; only the animated model ships. */
  if(!canvas||!frame||!status||!animatedButton)return;
  var renderer,scene,camera,controls,loader,mixer=null,activeRoot=null,clock=new THREE.Clock();
  var currentType='animated',loading=false,raf=0,disposed=false;
  function say(message){status.textContent=message;status.hidden=!message}
  try{
    renderer=new THREE.WebGLRenderer({canvas:canvas,alpha:true,antialias:false,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000,0);
    scene=new THREE.Scene();
    camera=new THREE.PerspectiveCamera(34,1,.1,100);
    camera.position.set(0,1.15,4.4);
    scene.add(new THREE.HemisphereLight(0xe6f2ff,0x25202a,2.0));
    var key=new THREE.DirectionalLight(0xffffff,2.2);key.position.set(3,5,4);scene.add(key);
    var rim=new THREE.DirectionalLight(0xff5548,1.0);rim.position.set(-4,2,-3);scene.add(rim);
    controls=new OrbitControls(camera,renderer.domElement);
    controls.enableDamping=true;controls.dampingFactor=.07;
    controls.target.set(0,1,0);controls.minDistance=2.2;controls.maxDistance=7;
    controls.maxPolarAngle=Math.PI*.88;
    loader=new GLTFLoader();
  }catch(error){say('تعذر تشغيل عارض 3D على هذا الجهاز: '+(error.message||error));return}
  function resize(){
    var w=Math.max(1,frame.clientWidth),h=Math.max(1,frame.clientHeight);
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  function releaseRoot(root){
    if(!root)return;
    root.traverse(function(node){
      if(node.geometry)node.geometry.dispose();
      if(node.material)(Array.isArray(node.material)?node.material:[node.material]).forEach(function(mat){
        Object.keys(mat).forEach(function(k){var v=mat[k];if(v&&v.isTexture)v.dispose()});
        mat.dispose();
      });
    });
    scene.remove(root);
  }
  /* Compiles the 3D shaders and uploads the model once, in idle time after load, so the first visible frame in Studio is cheap. */
  function warmRender(){
    function run(){
      if(disposed)return;
      try{
        if(renderer.compileAsync){renderer.compileAsync(scene,camera).then(function(){if(disposed)return;var w0=frame.clientWidth,h0=frame.clientHeight;if(!w0||!h0){renderer.setSize(300,200,false);camera.aspect=1.5;camera.updateProjectionMatrix()}if(mixer)mixer.update(.016);renderer.render(scene,camera);renderer.render(scene,camera)}).catch(function(){})}
        else{renderer.compile(scene,camera);renderer.render(scene,camera)}
      }catch(e){}
    }
    if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:2500});else setTimeout(run,300);
  }
  function choose(type){
    if(loading||disposed)return;
    currentType=type;
    animatedButton.setAttribute('aria-pressed',type==='animated'?'true':'false');
    animatedButton.classList.toggle('primary',type==='animated');
    loading=true;say('جارٍ تحميل الشخصية المتحركة…');

    if(mixer){mixer.stopAllAction();mixer=null}
    releaseRoot(activeRoot);activeRoot=null;
    var file='Avatar_with_Animation.glb';
    loader.load('./assets/characters/'+file,function(gltf){
      if(disposed||currentType!==type){releaseRoot(gltf.scene);return}
      activeRoot=gltf.scene;
      var box=new THREE.Box3().setFromObject(activeRoot);
      var size=box.getSize(new THREE.Vector3());
      var center=box.getCenter(new THREE.Vector3());
      var maxDim=Math.max(size.x,size.y,size.z)||1;
      var scale=2.65/maxDim;
      activeRoot.scale.setScalar(scale);
      activeRoot.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
      activeRoot.updateMatrixWorld(true);centreSetup(activeRoot);
      scene.add(activeRoot);
      var picked=type==='animated'?pickCharacterClip(gltf.animations):null;
      if(picked&&characterClipBindings(picked,activeRoot)>0){
        mixer=new THREE.AnimationMixer(activeRoot);
        mixer.clipAction(picked).play();
        var faceClip=findClipByName(gltf.animations,CHARACTER_FACE_CLIP);
        if(faceClip&&characterClipBindings(faceClip,activeRoot)>0)mixer.clipAction(faceClip).play();
        say('الشخصية ثلاثية الأبعاد تعمل بحركة '+picked.name);
      }else if(type==='animated'&&gltf.animations&&gltf.animations.length){
        if(typeof window.logEvent==='function')window.logEvent('error','كليب حركة مش متوافق مع هيكل الشخصية: '+(picked&&picked.name),'character-clip');
        say('تم تحميل النموذج؛ مفيش حركة متوافقة مع الهيكل');
      }else{
        say('تم تحميل النموذج؛ لا توجد حركة مرفقة');
      }
      loading=false;resize();warmRender();
    },function(event){
      if(event&&event.total)say('تحميل الشخصية '+Math.round(event.loaded/event.total*100)+'%');
    },function(error){
      loading=false;
      say('تعذر تحميل ملف '+file+'. تحقق من وجوده داخل حزمة التطبيق.');
      console.error('WOLF GLB load error',error);
    });
  }
  animatedButton.addEventListener('click',function(){choose('animated')});
  window.addEventListener('resize',resize);
  if(window.ResizeObserver){new ResizeObserver(resize).observe(frame)}
  function render(){
    if(disposed)return;
    raf=requestAnimationFrame(render);
    var studio=document.getElementById('tab-studio');
    var visible=!document.hidden&&studio&&!studio.hidden&&frame.getClientRects().length>0;
    if(visible){
      var delta=Math.min(clock.getDelta(),.05);
      if(mixer){mixer.update(delta);centreApply(activeRoot);}
      controls.update();renderer.render(scene,camera);
    }else clock.getDelta();
  }
  resize();choose('animated');render();
  window.WolfGlbCharacterViewer={select:choose,dispose:function(){
    disposed=true;cancelAnimationFrame(raf);if(mixer)mixer.stopAllAction();
    releaseRoot(activeRoot);controls.dispose();renderer.dispose();
  }};
}
/* مسار واحد للشخصية الـ3D في الفيديو والمعاينة: الاتنين بيرندروا من هنا، فاللي بيتقاس
   في الاختبار هو اللي بيشتغل في التصدير بالظبط. الترتيب: وش ← حركة ← نظر ← ميرور ← تحويل ← رندر. */
window.WolfGlbStage={
  frame:function(renderer,o){
    o=o||{};
    if(!renderer||typeof renderer.renderAt!=='function')throw new Error('عارض الشخصية ثلاثية الأبعاد غير جاهز');
    if(renderer.setFace)renderer.setFace(o.face||null);
    if(o.motion&&renderer.setMotion)renderer.setMotion(o.motion);
    if(renderer.setGaze)renderer.setGaze(Number(o.gazeX)||0,Number(o.gazeY)||0);
    if(renderer.setMirror)renderer.setMirror(!!o.mirror);
    if(o.transform&&renderer.setTransform)renderer.setTransform(o.transform);
    return renderer.renderAt(Number(o.t)||0);
  }
};

/* Offscreen GLB renderer used by the actual exported-video frame pipeline. */
window.WolfGlbVideoRenderer={
  create:function(options){
    options=options||{};
    var width=Math.max(256,Math.min(768,Number(options.width)||512));
    var height=Math.max(384,Math.min(1024,Number(options.height)||768));
    return new Promise(function(resolve,reject){
      var renderer,scene,camera,root,mixer=null,disposed=false,lastAnimationTime=0;
      /* الحركة الحالية: أكشن واحد للجسم (بيتبدّل بانتقال ناعم) وأكشن منفصل للوجه بيفضل شغال. */
      var bodyAction=null,faceAction=null,bodyName='',actionCache={};
      try{
        renderer=new THREE.WebGLRenderer({
          alpha:true,antialias:false,preserveDrawingBuffer:true,
          powerPreference:'low-power'
        });
        renderer.setPixelRatio(1);
        renderer.setSize(width,height,false);
        renderer.outputColorSpace=THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000,0);
        scene=new THREE.Scene();
        camera=new THREE.PerspectiveCamera(34,width/height,.1,100);
        camera.position.set(0,1.32,5.4);
        camera.lookAt(0,1.25,0);
        scene.add(new THREE.HemisphereLight(0xe6f2ff,0x25202a,2.0));
        var key=new THREE.DirectionalLight(0xffffff,2.2);key.position.set(3,5,4);scene.add(key);
        var rim=new THREE.DirectionalLight(0xff5548,1.0);rim.position.set(-4,2,-3);scene.add(rim);
      }catch(error){if(renderer)renderer.dispose();reject(new Error('تعذر تهيئة عارض الشخصية داخل الفيديو: '+(error.message||error)));return}
      new GLTFLoader().load('./assets/characters/Avatar_with_Animation.glb',function(gltf){
        if(disposed){gltf.scene.traverse(function(node){if(node.geometry)node.geometry.dispose()});return}
        root=gltf.scene;
        var bounds=new THREE.Box3().setFromObject(root);
        var size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
        var maxDim=Math.max(size.x,size.y,size.z)||1,scale=2.5/maxDim;
        root.scale.setScalar(scale);
        root.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
        root.updateMatrixWorld(true);centreSetup(root);
        scene.add(root);
        /* الحجم والدوران والميل: الموديل بيتطبّع على 2.5 وحدة، والنسبة بتضرب في المقاس ده */
        var baseScale=scale,basePos=root.position.clone(),sizeFrac=1,yawRad=0,tiltRad=0;
        var lightBase=[{l:key,p:new THREE.Vector3(3,5,4)},{l:rim,p:new THREE.Vector3(-4,2,-3)}];
        function applyTransform(){
          var sc=baseScale*sizeFrac;
          root.scale.setScalar(sc);
          root.position.set(basePos.x*sizeFrac,basePos.y*sizeFrac,basePos.z*sizeFrac);
          root.rotation.set(0,yawRad,tiltRad);
          var q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yawRad,tiltRad));
          lightBase.forEach(function(it){it.l.position.copy(it.p).applyQuaternion(q);if(mirrorOn)it.l.position.x*=-1});
        }
        /* قنوات الوجه في الملف (ARKit blendshapes): تُجمع مرة واحدة وتُحرَّك مع الصوت والتعبير */
        var faceIndex={};
        root.traverse(function(node){
          if(node.isMesh&&node.morphTargetDictionary&&node.morphTargetInfluences){
            Object.keys(node.morphTargetDictionary).forEach(function(k){
              (faceIndex[k]=faceIndex[k]||[]).push({node:node,i:node.morphTargetDictionary[k]});
            });
          }
        });
        function setMorph(name,value){
          var list=faceIndex[name];if(!list)return;
          var v=Math.max(0,Math.min(1,Number(value)||0));
          for(var i=0;i<list.length;i++)list[i].node.morphTargetInfluences[list[i].i]=v;
        }
        function pair(base,value){setMorph(base+'Left',value);setMorph(base+'Right',value)}
        var FACE_CHANNELS=['mouthSmile','browDown','browInnerUp','browOuterUp','eyeWide','eyeSquint','eyesClosed','noseSneer','cheekSquint','mouthFrown','mouthPress','mouthPucker','mouthStretch','mouthShrugUpper','mouthSmileLeft','eyeSquintLeft','browOuterUpLeft','browDownLeft'];
        var FACE_SINGLE=['tongueOut','jawOpen'];
        /* كل قنوات الوجه بتتصفّر قبل أي تعبير، والتعبير نفسه من جدول EXPR بنفس أسماء Σ.W.C */
        function applyFace(face){
          face=face||{};
          for(var k in faceIndex){var list=faceIndex[k];for(var j=0;j<list.length;j++)list[j].node.morphTargetInfluences[list[j].i]=0}
          var name=face.expr||'neutral';
          var expr0=EXPR[name]||EXPR[{thinking:'think',confused:'think',determined:'angry',whisper:'oo'}[name]]||{},expr={};
          /* الحواجب والعين بتتقوّى 1.45x عشان تبان على مقاس الفيديو الصغير */
          Object.keys(expr0).forEach(function(ch){var v=expr0[ch];expr[ch]=/^(brow|eyeWide|eyeSquint|noseSneer)/.test(ch)?Math.min(1.3,v*1.7):v});
          Object.keys(expr).forEach(function(ch){
            if(/Left$|Right$/.test(ch))setMorph(ch,expr[ch]);else pair(ch,expr[ch]);
          });
          var mouth=Math.max(0,Math.min(1,Number(face.mouth)||0));
          setMorph('jawOpen',Math.min(1,(expr.jawOpen||0)+mouth*.75));
          setMorph('mouthFunnel',Math.min(1,(expr.mouthFunnel||0)+mouth*.18));
          if(mouth>.02){setMorph('mouthSmile',Math.min(1,(expr.mouthSmile||0)+mouth*.06))}
          if(face.blink){
            setMorph('eyeBlinkLeft',Math.max(face.blink,expr.eyeBlinkLeft||0));
            setMorph('eyeBlinkRight',Math.max(face.blink,expr.eyeBlinkRight||0));
          }
          if(gazeX>.01){setMorph('eyeLookOutLeft',Math.min(1,gazeX));setMorph('eyeLookInRight',Math.min(1,gazeX))}
          else if(gazeX<-.01){setMorph('eyeLookInLeft',Math.min(1,-gazeX));setMorph('eyeLookOutRight',Math.min(1,-gazeX))}
          if(gazeY>.01){setMorph('eyeLookUpLeft',Math.min(1,gazeY));setMorph('eyeLookUpRight',Math.min(1,gazeY))}
          else if(gazeY<-.01){setMorph('eyeLookDownLeft',Math.min(1,-gazeY));setMorph('eyeLookDownRight',Math.min(1,-gazeY))}
        }
        var faceState=null;
        /* ===== المرحلة الكاملة: 30 تعبير وش، 10 أوضاع جسم، النظر، الاتجاه والميرور، كلها على هذا الملف نفسه ===== */
        var bones={},restQ={},boneNames=[];
        root.traverse(function(n){if(n.isBone){bones[n.name]=n;restQ[n.name]=n.quaternion.clone();boneNames.push(n.name)}});
        var rootQ=new THREE.Quaternion();
        function dirQuat(dir,roll){
          var y=new THREE.Vector3(dir[0],dir[1],dir[2]).normalize(),ref=new THREE.Vector3(0,0,1);
          if(Math.abs(y.dot(ref))>.95)ref.set(0,1,0);
          var x=new THREE.Vector3().crossVectors(ref,y).normalize(),z=new THREE.Vector3().crossVectors(x,y).normalize();
          var q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
          if(roll)q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),roll*Math.PI/180));
          return q;
        }
        /* العظمة اتجاهها Y على طولها، فتوجيهها في فراغ الشخصية هو اللي بيحرك الطرف */
        function aim(name,dir,roll){
          var b=bones[name];if(!b||!b.parent)return;
          root.getWorldQuaternion(rootQ);
          var target=rootQ.clone().multiply(dirQuat(dir,roll));
          var pq=new THREE.Quaternion();b.parent.getWorldQuaternion(pq);
          b.quaternion.copy(pq.invert().multiply(target));
        }
        function bend(name,axis,deg){
          var b=bones[name];if(!b)return;
          b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(axis[0],axis[1],axis[2]).normalize(),deg*Math.PI/180));
        }
        function fingerCurl(side,which,deg){
          var base=(side==='L'?'LeftHand':'RightHand')+which;
          bend(base+'1',[1,0,0],deg);bend(base+'2',[1,0,0],deg*.85);bend(base+'3',[1,0,0],deg*.7);
        }
        /* keep = الإصبع اللي يفضل مفرود، والباقي بيتقفل */
        function handShape(side,keep,curl){
          curl=curl==null?62:curl;
          ['Index','Middle','Ring','Pinky'].forEach(function(f){fingerCurl(side,f,f===keep?0:curl)});
          fingerCurl(side,'Thumb',keep==='Thumb'?0:(keep?34:18));
          var pre=side==='L'?'LeftHand':'RightHand';
          if(keep==='Thumb')bend(pre+'Thumb1',[0,0,1],side==='L'?-20:20);
          if(keep==='Index')bend(pre+'Index1',[0,0,1],side==='L'?5:-5);
        }
        function relaxHand(side,amt){handShape(side,null,amt==null?24:amt)}
        /* ===== IK للإبهام والصباع (بند 93، تنفيذ بأمر «نفذ») =====
           السلسلة تلات عظمات ومحور كل عظمة Y على طولها. بدل زوايا ثابتة، بنوجّه السلسلة كلها
           ناحية هدف في فراغ الشخصية بحل تكراري (CCD): كل عظمة بتلف عشان طرفها يبص على الهدف،
           من الآخر للبداية، مرتين. النتيجة إن الصباع بيفضل مفرود وبيمشي مع اليد مهما لفّت. */
        var _ikV=new THREE.Vector3(),_ikQ=new THREE.Quaternion(),_ikP=new THREE.Quaternion();
        function rootSpacePoint(b){
          var v=new THREE.Vector3();b.getWorldPosition(v);
          var inv=new THREE.Matrix4().copy(root.matrixWorld).invert();
          return v.applyMatrix4(inv);
        }
        /* مفتاح تشغيل: window.WOLF_FINGER_IK=false بيرجّع الزوايا الثابتة القديمة (للمقارنة بالصور) */
        function fingerIK(side,which,targetRoot,opt){
          if(typeof window!=='undefined'&&window.WOLF_FINGER_IK===false)return false;
          opt=opt||{};
          var pre=(side==='L'?'LeftHand':'RightHand')+which,chain=[],i,k,b;
          for(i=1;i<=3;i++){b=bones[pre+i];if(!b)return false;chain.push(b)}
          if(!targetRoot)return false;
          root.updateWorldMatrix(true,true);
          var tgt=targetRoot.clone().applyMatrix4(root.matrixWorld);
          var passes=opt.passes||2;
          for(k=0;k<passes;k++){
            for(i=chain.length-1;i>=0;i--){
              b=chain[i];
              var bp=new THREE.Vector3();b.getWorldPosition(bp);
              var toT=tgt.clone().sub(bp);
              if(toT.lengthSq()<1e-9)continue;
              var wq=new THREE.Quaternion();b.getWorldQuaternion(wq);
              var cur=new THREE.Vector3(0,1,0).applyQuaternion(wq);
              var want=toT.normalize();
              var delta=new THREE.Quaternion().setFromUnitVectors(cur,want);
              var pq=new THREE.Quaternion();b.parent.getWorldQuaternion(pq);
              b.quaternion.copy(pq.invert().multiply(delta.multiply(wq)));
              b.updateWorldMatrix(true,false);
            }
          }
          /* انحناء بسيط عشان الصباع مايبقاش عصاية مستقيمة بشكل صناعي */
          var c=Number(opt.curl)||0;
          if(c){bend(pre+'1',[1,0,0],c*.5);bend(pre+'2',[1,0,0],c*.8);bend(pre+'3',[1,0,0],c)}
          return true;
        }
        /* هدف = نقطة انطلاق الصباع + اتجاه في فراغ الشخصية × مسافة */
        function fingerTarget(side,which,dir,dist){
          var b=bones[(side==='L'?'LeftHand':'RightHand')+which+'1'];
          if(!b||!b.parent)return null;
          root.updateWorldMatrix(true,true);
          var p=rootSpacePoint(b);
          var d=new THREE.Vector3(dir[0],dir[1],dir[2]);
          if(d.lengthSq()<1e-9)return null;
          return p.add(d.normalize().multiplyScalar(dist||.45));
        }
        function armDown(side){
          var s=side==='L'?1:-1;
          aim(side==='L'?'LeftArm':'RightArm',[s*.17,-1,.02]);
          aim(side==='L'?'LeftForeArm':'RightForeArm',[s*.12,-1,.1]);
          relaxHand(side);
        }
        /* وضعيات Σ.W.C العشرة. inward = ناحية المنتج: +1 لو المنتج على يمين الشاشة (ناحية +X)، -1 لو على شمالها */
        var POSES={
          idle:function(){armDown('L');armDown('R')},
          wave:function(){
            armDown('L');
            aim('RightArm',[-.62,.78,.1]);aim('RightForeArm',[-.12,1,.22]);
            handShape('R',null,0);bend('RightHand',[0,0,1],-8);bend('Head',[0,0,1],-3);
          },
          point:function(inward){
            var s=inward>=0?1:-1,arm=s>0?'LeftArm':'RightArm',fore=s>0?'LeftForeArm':'RightForeArm',h=s>0?'L':'R';
            armDown(s>0?'R':'L');
            aim(arm,[s*.3,-.52,.8]);aim(fore,[s*.18,-.34,.92]);
            handShape(h,'Index',66);
          },
          pointl:function(){
            armDown('L');
            aim('RightArm',[-.8,-.42,.42]);aim('RightForeArm',[-.82,-.1,.56]);
            handShape('R','Index',66);
            /* السبابة بتتوجه بالـIK على امتداد الساعد بدل زاوية ثابتة */
            fingerIK('R','Index',fingerTarget('R','Index',[-.82,-.1,.56],.5),{curl:4});
          },
          pointin:function(inward){
            var s=inward>=0?1:-1,arm=s>0?'LeftArm':'RightArm',fore=s>0?'LeftForeArm':'RightForeArm',h=s>0?'L':'R';
            armDown(s>0?'R':'L');
            aim(arm,[s*.78,-.12,.6]);aim(fore,[s*.6,-.06,.8]);
            handShape(h,'Index',66);
          },
          hip:function(){
            armDown('L');
            aim('RightArm',[-.55,-.82,-.05]);aim('RightForeArm',[.5,-.72,-.1]);
            handShape('R',null,55);
          },
          crossed:function(){
            aim('LeftArm',[.22,-.94,.28]);aim('RightArm',[-.22,-.94,.28]);
            aim('LeftForeArm',[-.95,.2,.5]);aim('RightForeArm',[.95,.36,.6]);
            bend('LeftHand',[0,0,1],40);bend('RightHand',[0,0,1],-40);
            relaxHand('L',30);relaxHand('R',30);
          },
          present:function(){
            aim('LeftArm',[.76,-.62,.3]);aim('RightArm',[-.76,-.62,.3]);
            aim('LeftForeArm',[.58,-.44,.68]);aim('RightForeArm',[-.58,-.44,.68]);
            handShape('L',null,10);handShape('R',null,10);
            bend('LeftHand',[0,0,1],12);bend('RightHand',[0,0,1],-12);
          },
          presentr:function(){
            armDown('L');
            aim('RightArm',[-.8,-.56,.32]);aim('RightForeArm',[-.54,-.4,.74]);
            handShape('R',null,10);bend('RightHand',[0,0,1],-12);
          },
          thumbs:function(){
            armDown('L');
            aim('RightArm',[-.3,-.55,.78]);aim('RightForeArm',[-.02,.62,.8]);bend('RightHand',[0,1,0],-95);
            handShape('R','Thumb',85);
            /* الإبهام بيتوجه بالـIK لفوق بدل الزوايا الثابتة */
            fingerIK('R','Thumb',fingerTarget('R','Thumb',[0,1,.12],.32),{curl:0});
          }
        };
        var POSE_NAMES=Object.keys(POSES);
        /* 30 تعبير وش بنفس أسماء Σ.W.C، كلها من قنوات ARKit الموجودة في الملف */
        var EXPR={
          neutral:{},
          open:{jawOpen:.45,mouthFunnel:.2},
          blink:{eyeBlinkLeft:1,eyeBlinkRight:1},
          oo:{mouthPucker:.85,jawOpen:.12},
          smile:{mouthSmile:.8,cheekSquint:.35,mouthDimple:.3},
          surprised:{eyeWide:.9,browOuterUp:.9,jawOpen:.42},
          sad:{mouthFrown:.8,browInnerUp:.85,eyeSquint:.35,mouthLowerDown:.3},
          angry:{browDown:.95,mouthPress:.6,noseSneer:.45,eyeSquint:.35},
          think:{browDownLeft:1,browOuterUpRight:1,eyeSquintLeft:.8,mouthPress:.6,mouthLeft:.8,mouthShrugUpper:.7,eyeLookUpLeft:.8,eyeLookUpRight:.8,eyeWideRight:.3},
          scared:{eyeWide:.9,browInnerUp:.9,mouthStretch:.6},
          laugh:{mouthSmile:.95,jawOpen:.5,cheekSquint:.6,eyeSquint:.55},
          smug:{mouthSmileLeft:1,mouthSmileRight:.25,eyeSquintLeft:1,browOuterUpLeft:1,browDownRight:.9,mouthLeft:.8,eyeSquintRight:.7,cheekSquintLeft:.8,eyeLookDownLeft:.25,eyeLookDownRight:.25},
          excited:{mouthSmile:.9,eyeWide:.5,browInnerUp:.5,cheekSquint:.4},
          disgusted:{noseSneer:.8,mouthFrown:.55,browDown:.5,mouthUpperUp:.45},
          worried:{browInnerUp:.85,mouthFrown:.5,eyeWide:.3},
          curious:{browOuterUpLeft:1,browInnerUp:.5,browDownRight:.6,eyeWideLeft:1,eyeWideRight:.5,mouthSmileLeft:.6,mouthLeft:.4,jawOpen:.14,eyeLookUpLeft:.2,eyeLookUpRight:.2},
          playful:{mouthSmile:.75,tongueOut:.3,eyeSquint:.35,mouthSmileLeft:.4},
          sleepy:{eyesClosed:.75,eyeSquint:.45,jawOpen:.18,browInnerUp:.3},
          crying:{mouthFrown:.9,browInnerUp:1,eyeSquint:.7,eyesClosed:.5},
          happy:{mouthSmile:.85,cheekSquint:.45,mouthDimple:.35},
          confident:{mouthSmileLeft:1,mouthSmileRight:1,browDown:.7,eyeSquint:.6,mouthShrugLower:.4,eyeLookDownLeft:.4,eyeLookDownRight:.4,cheekSquint:.5,jawForward:.2},
          proud:{mouthSmile:1,cheekSquint:.9,browOuterUp:1,browInnerUp:.2,jawForward:.5,eyeLookDownLeft:.5,eyeLookDownRight:.5,eyeSquint:.45,mouthDimple:.5},
          embarrassed:{mouthSmile:.4,browInnerUp:.5,cheekSquint:.35,mouthDimple:.3,eyeLookDownLeft:.5,eyeLookDownRight:.5},
          pleading:{browInnerUp:.9,mouthFrown:.35,eyeWide:.55},
          bored:{eyesClosed:.8,browDown:.8,mouthPress:.7,mouthFrown:.7,eyeLookDownLeft:.6,eyeLookDownRight:.6,jawOpen:.07,mouthShrugLower:.3},
          relieved:{mouthSmile:.5,eyesClosed:.4,browInnerUp:.35},
          suspicious:{eyeSquint:1,browDown:1,browInnerUp:0,mouthPress:.8,mouthLeft:.6,mouthSmileLeft:.1,noseSneerLeft:.6,noseSneerRight:.2,eyeLookOutLeft:.3,eyeLookOutRight:.3},
          shocked:{eyeWide:1,browOuterUp:.95,jawOpen:.65},
          furious:{browDown:1,jawOpen:.35,noseSneer:.7,mouthPress:.7},
          wink:{eyeBlinkLeft:1,mouthSmile:.6,cheekSquintLeft:.45},
          determined:{browDown:.7,mouthPress:.55,eyeSquint:.3},
          confused:{browInnerUp:.6,browDownLeft:.4,mouthShrugUpper:.45},
          whisper:{mouthPucker:.6,eyeSquint:.3},
          thinking:{eyeSquint:.4,mouthPress:.35,browDownLeft:.5,mouthShrugUpper:.4}
        };
        var EXPR_NAMES=Object.keys(EXPR);
        /* ميل الراس [ميل جانبي، رفع/خفض] بالدرجات: بيوضّح التعبيرات الخفيفة على مقاس الفيديو */
        var HEAD_BY_EXPR={confident:[0,-7],proud:[0,-9],smug:[11,-4],bored:[-10,6],suspicious:[-9,5],think:[12,-3],thinking:[12,-3],confused:[10,-2],curious:[-13,-3]};
        var poseMode=false,poseName='idle',poseInward=1,blendFrom=null,blendStart=null,BLEND=.7;
        var mirrorOn=false,flipCv=null,flipCtx=null,gazeX=0,gazeY=0;
        function poseTargets(){
          var i;for(i=0;i<boneNames.length;i++)bones[boneNames[i]].quaternion.copy(restQ[boneNames[i]]);
          (POSES[poseName]||POSES.idle)(poseInward);
          var out={};for(i=0;i<boneNames.length;i++)out[boneNames[i]]=bones[boneNames[i]].quaternion.clone();
          return out;
        }
        function applyPoseFrame(t){
          var i,target=poseTargets();
          if(blendFrom&&blendStart!=null){
            /* انتقال أنعم: 0.7 ث بدل 0.4، ومنحنى smootherstep اللي سرعته بتوصل صفر عند الطرفين */
            var a=Math.max(0,Math.min(1,(t-blendStart)/BLEND));a=a*a*a*(a*(a*6-15)+10);
            for(i=0;i<boneNames.length;i++){var k=boneNames[i];bones[k].quaternion.copy(blendFrom[k]||target[k]).slerp(target[k],a)}
            if(a>=1)blendFrom=null;
          }else{
            for(i=0;i<boneNames.length;i++)bones[boneNames[i]].quaternion.copy(target[boneNames[i]]);
          }
          bend('Spine1',[1,0,0],Math.sin(t*1.5)*1.1);
          bend('Spine2',[1,0,0],Math.sin(t*1.5+.6)*.7);
          bend('Neck',[1,0,0],-Math.sin(t*1.5+.6)*.6);
          bend('Head',[1,0,0],-gazeY*9);
          bend('Head',[0,1,0],-gazeX*11);
          var ht=HEAD_BY_EXPR[(faceState&&faceState.expr)||'neutral'];
          if(ht){bend('Head',[0,0,1],ht[0]);bend('Head',[1,0,0],ht[1]);bend('Neck',[0,0,1],ht[0]*.4)}
          /* تنفس خفيف على الكتفين بنفس طور العمود الفقري: الدراع مايفضلش متجمد بعد ما الوضع يثبت */
          var armSway=Math.sin(t*1.5)*1.6;
          bend('LeftArm',[1,0,0],armSway);bend('RightArm',[1,0,0],armSway);
        }
        function blit(){
          if(!mirrorOn)return renderer.domElement;
          if(!flipCv){flipCv=document.createElement('canvas');flipCv.width=width;flipCv.height=height;flipCtx=flipCv.getContext('2d')}
          flipCtx.setTransform(1,0,0,1,0,0);flipCtx.clearRect(0,0,width,height);
          flipCtx.setTransform(-1,0,0,1,width,0);flipCtx.drawImage(renderer.domElement,0,0);
          flipCtx.setTransform(1,0,0,1,0,0);
          return flipCv;
        }
        function setMirror(on){
          mirrorOn=!!on;
          /* الإضاءة تتقلب مع الجسم عشان الصورة المقلوبة تفضل بنفس إضاءتها النسبية */
          applyTransform();
        }
        /* حجم ودوران وميل، والإضاءة بتلف مع الشخصية */
        function setTransform(o){
          o=o||{};
          if(o.size!=null)sizeFrac=Math.max(.4,Math.min(1.8,Number(o.size)||1));
          if(o.yaw!=null)yawRad=Math.max(-45,Math.min(45,Number(o.yaw)||0))*Math.PI/180;
          if(o.tilt!=null)tiltRad=Math.max(-12,Math.min(12,Number(o.tilt)||0))*Math.PI/180;
          applyTransform();
        }
        var pickedVideo=pickCharacterClip(gltf.animations);
        if(pickedVideo&&characterClipBindings(pickedVideo,root)>0){
          mixer=new THREE.AnimationMixer(root);
          bodyAction=mixer.clipAction(pickedVideo);bodyAction.play();
          bodyName=pickedVideo.name;actionCache[bodyName]=bodyAction;
          var faceClipVideo=findClipByName(gltf.animations,CHARACTER_FACE_CLIP);
          if(faceClipVideo&&characterClipBindings(faceClipVideo,root)>0){faceAction=mixer.clipAction(faceClipVideo);faceAction.play()}
        }else if(gltf.animations&&gltf.animations.length&&typeof window.logEvent==='function'){
          window.logEvent('error','كليب حركة مش متوافق مع هيكل الشخصية: '+(pickedVideo&&pickedVideo.name),'character-video');
        }
        /* إعادة ضبط ساعة الميكسر مع تثبيت الحركة الحالية على وزن كامل */
        function resetMixerClock(){
          if(!mixer)return;
          mixer.setTime(0);lastAnimationTime=0;
          var k,a;
          for(k in actionCache){
            a=actionCache[k];
            if(!a)continue;
            a.stopFading();
            if(a===bodyAction){a.enabled=true;a.setEffectiveWeight(1);if(!a.isRunning())a.play()}
            else{a.setEffectiveWeight(0);a.stop()}
          }
          if(faceAction){faceAction.stopFading();faceAction.enabled=true;faceAction.setEffectiveWeight(1);if(!faceAction.isRunning())faceAction.play()}
        }
        function dispose(){
          if(disposed)return;disposed=true;
          if(mixer)mixer.stopAllAction();
          if(root){
            root.traverse(function(node){
              if(node.geometry)node.geometry.dispose();
              if(node.material)(Array.isArray(node.material)?node.material:[node.material]).forEach(function(mat){
                Object.keys(mat).forEach(function(k){var value=mat[k];if(value&&value.isTexture)value.dispose()});
                mat.dispose();
              });
            });
            scene.remove(root);
          }
          renderer.dispose();
        }
        var api={
          setFace:function(face){faceState=face||null;applyFace(faceState)},
          faceChannels:Object.keys(faceIndex),
          poseNames:POSE_NAMES,
          expressionNames:EXPR_NAMES,
          /* وضع الجسم: بيتوقف عن اللوب الأصلي ويشتغل على العظام، مع انتقال ناعم 0.4 ث */
          setPose:function(name,inward){
            if(!POSES[name])return false;
            var wantIn=(inward===1||inward===-1)?inward:poseInward;
            poseMode=true;
            if(mixer)mixer.stopAllAction();
            /* الانتقال بيبدأ بس لما الوضع يتغير، مش مع كل فريم */
            if(name!==poseName||wantIn!==poseInward){
              var from={},i;
              for(i=0;i<boneNames.length;i++)from[boneNames[i]]=bones[boneNames[i]].quaternion.clone();
              poseName=name;poseInward=wantIn;
              blendFrom=from;blendStart=null;
            }
            return true;
          },
          /* حركة الجسم من كليب الـGLB. بترجع false لو الكليب مش موجود أو مش متوافق مع الهيكل،
             فالحركة الحالية تفضل شغالة بدل ما الشخصية تتجمد. الوجه (Face) ما بيتلمسش خالص. */
          setMotion:function(name){
            if(!mixer||!name)return false;
            var clip=findClipByName(gltf.animations,name);
            if(!clip||characterClipBindings(clip,root)<=0)return false;
            if(name===bodyName&&bodyAction)return true;
            var next=actionCache[name]||(actionCache[name]=mixer.clipAction(clip));
            next.reset();next.setEffectiveTimeScale(1);next.setEffectiveWeight(1);next.play();
            if(bodyAction&&bodyAction!==next)bodyAction.crossFadeTo(next,MOTION_FADE,false);
            bodyAction=next;bodyName=name;
            /* لو وضع كود قديم كان شغال، بيتقفل: العظام بقت من الكليب */
            poseMode=false;blendFrom=null;
            /* حركة الفم/الوجه مستقلة: لو أي حاجة وقفتها بترجع تشتغل مع تبديل الحركة */
            if(faceAction&&!faceAction.isRunning())faceAction.play();
            return true;
          },
          motionName:function(){return bodyName||''},
          /* الرجوع بالزمن لورا (المعاينة الحية بتلف من الأول كل دورة) بيعيد ضبط ساعة الميكسر،
             وده بيلغي جدول الـcrossfade الجاري. هنا بنقفل الانتقال فوراً على الحركة المطلوبة،
             فالمعاينة ما تفضلش واقفة على الحركة القديمة لحد ما الساعة توصل تاني لنفس اللحظة. */
          resetMixerClock:resetMixerClock,
          setGaze:function(x,y){gazeX=Math.max(-1,Math.min(1,Number(x)||0));gazeY=Math.max(-1,Math.min(1,Number(y)||0))},
          /* للتحقق بالصور فقط: تقريب الكاميرا على نقطة معينة */
          setCameraView:function(o){
            o=o||{};
            if(o.pos)camera.position.set(o.pos[0],o.pos[1],o.pos[2]);
            if(o.target)camera.lookAt(o.target[0],o.target[1],o.target[2]);
            if(o.fov){camera.fov=Number(o.fov)||camera.fov;camera.updateProjectionMatrix()}
            return true;
          },
          boneWorld:function(name){
            var b=bones[name];if(!b)return null;
            var v=new THREE.Vector3();b.getWorldPosition(v);return [v.x,v.y,v.z];
          },
          setMirror:setMirror,
          setTransform:setTransform,
          renderAt:function(seconds){
            if(disposed)throw new Error('تم إغلاق عارض الشخصية');
            var currentTime=Math.max(0,Number(seconds)||0);
            if(poseMode){
              if(blendStart==null)blendStart=currentTime;
              applyPoseFrame(currentTime);
            }else if(mixer){
              var delta=currentTime-lastAnimationTime;
              if(delta<0){resetMixerClock();delta=currentTime}
              mixer.update(delta);lastAnimationTime=currentTime;centreApply(root);
            }
            /* حركة الفم/الوجه بتتطبق بعد الميكسر في كل فريم، فمفيش حاجة (لا تبديل حركة ولا كليب
               وجه) تقدر توقفها: الفم بيفضل شغال مع الصوت أو الكابشن طول الفيديو. */
            applyFace(faceState);
            renderer.render(scene,camera);
            return blit();
          },
          dispose:dispose
        };
        Object.defineProperty(api,'canvas',{get:function(){return mirrorOn&&flipCv?flipCv:renderer.domElement}});
        resolve(api);
      },undefined,function(error){
        renderer.dispose();
        reject(new Error('تعذر تحميل ملف الشخصية ثلاثية الأبعاد للفيديو: '+(error&&error.message||'فشل تحميل GLB')));
      });
    });
  }
};

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initWolfGlbCharacter,{once:true});
else initWolfGlbCharacter();

})();