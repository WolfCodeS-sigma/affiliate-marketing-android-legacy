/* Σ.W.C — مسار الفم.
   الفم بيتحرك من مدخلين، ومش بيعتمد على واحد منهم لوحده:
   1) مظروف الصوت لما يكون فيه تعليق (نفس أرقام الحساب اللي التطبيق شغال بيها).
   2) الكابشن اللي على الشاشة، من غير أي صوت خالص.
   الاتنين بيتقاسوا لكل فريم، والفم بياخد الأعلى بينهم، فمستحيل يفضل مقفول وفيه كلام مسموع
   أو نص مكتوب على الشاشة. الحالة الوحيدة اللي الصفر فيها مسموح: مفيش صوت ومفيش نص.

   العقد:
     window.WolfMouthTrack.make(mdl)                  -> function(t) -> 0..1   (الكابشن بس)
     window.WolfMouthTrack.audioFromSamples(e,hop,lead) -> function(t) -> 0..1   (الصوت بس)
     window.WolfMouthTrack.combine(audio,text)        -> function(t) -> {mouth,src}
     window.WolfMouthTrack.captions(mdl)              -> [{a,b,text}]            (للفحص)
*/
(function(){
  'use strict';
  var DIAC=/[\u064B-\u065F\u0670\u0640]/g;
  var GAP=/[\s\u00A0.,،؛;:!?؟…\-—()«»"'\/\\|]/;
  var WIDE='اأإآوىيوهـ';            /* حروف ممدودة: بتفتح الفم أكتر */
  var CLOSE_TAIL=0.12;               /* آخر ١٢٪ من الكابشن: الفم بيرجع يقفل بهدوء */
  var SYL_MAX=0.34;                  /* أطول مقطع لفظي بالثواني — أطول من كده يبان بطيء مش كلام */
  var SYL_MIN=0.075;
  var GATE=0.12;
  var FLOOR=0.06;                     /* أقل فتحة ممكنة أثناء الكلام، عشان الفم يبان بيتحرك */

  /* هاش ثابت للنص: نفس النص بيدي نفس الإيقاع في كل رندر، فالفيديو بيتكرر زي ما هو */
  function hash(str,i){
    var h=2166136261,j;
    for(j=0;j<str.length;j++){h^=str.charCodeAt(j);h=(h*16777619)>>>0}
    h=((h+i*2654435761)>>>0);
    return h/4294967295;
  }

  /* الكابشن اللي على الشاشة في كل لحظة — نفس قاعدة الرسم في MASTER_APP.html بالحرف:
     النص هو جملة المشهد الكاملة (mdl.scenes، وmdl.ov احتياطي)، وبيبدأ من أول فريم لأن مفيش
     هوك منفصل قبل المشهد الأول (بند أ٢، قرار المستخدم ١٥ ديسمبر ٢٠٢٦). من غير كده الفم كان
     بيتحرك على هوك مش موجود على الشاشة، وأول ٣٫٢ ثانية من المشهد الأول كانت بتتقري من غير فم. */
  function captions(mdl){
    var out=[],sc=(mdl&&mdl.scenes)||[],ov=(mdl&&mdl.ov)||[],shots=(mdl&&mdl.shots)||[];
    for(var i=0;i<shots.length;i++){
      var sh=shots[i],sx=(sc[i]!=null&&String(sc[i]).trim())?String(sc[i]):(ov[i]?String(ov[i]):'');
      if(!sx.trim())continue;
      var a=Number(sh.start),b=Number(sh.end);
      if(b>a+0.05)out.push({a:a,b:b,text:sx});
    }
    return out;
  }

  /* مقاطع لفظية لمقطع كابشن واحد: كل كلمة بتاخد وقتها بنسبة حروفها، وكل ~حرفين مقطع.
     الحروف الممدودة بتفتح الفم أكتر، والفواصل بتقفله. */
  function syllables(item){
    var text=String(item.text||'').replace(DIAC,'');
    var words=text.split(/\s+/).filter(function(w){return w&&w.replace(GAP,'').length});
    if(!words.length)return [];
    var letters=0,i,j;
    for(i=0;i<words.length;i++)letters+=words[i].replace(GAP,'').length;
    if(!letters)return [];
    var span=Math.max(0.2,(item.b-item.a)*(1-CLOSE_TAIL));
    var out=[],cursor=item.a,seed=item.a+text.length;
    for(i=0;i<words.length;i++){
      var w=words[i].replace(GAP,''),share=span*(w.length/letters);
      var nsyl=Math.max(1,Math.round(w.length/2));
      var dur=Math.min(SYL_MAX,Math.max(SYL_MIN,share/nsyl));
      for(j=0;j<nsyl;j++){
        var ch=w.charAt(Math.min(w.length-1,Math.round((j+0.5)*w.length/nsyl)));
        var wide=WIDE.indexOf(ch)>=0;
        var amp=(wide?0.95:0.72)*(0.78+0.22*hash(text,j+i*7));
        out.push({t:cursor+ (share/nsyl)*j, d:dur, a:Math.max(GATE,Math.min(1,amp))});
      }
      cursor+=share;
    }
    /* لو النص قصير على مدة الكابشن، الإيقاع بيتكرر بدل ما الفم يفضل ساكت — الكلام مش بيتوقف
       طول ما الجملة على الشاشة. */
    var built=out.length?out[out.length-1].t+out[out.length-1].d:0;
    if(out.length&&built<item.a+span){
      var cycle=built-item.a, t0=built, k=0;
      while(t0<item.a+span-0.05&&cycle>0.05&&k<80){
        for(j=0;j<out.length;j++){
          var s=out[j];
          out.push({t:t0+(s.t-item.a),d:s.d,a:Math.min(1,s.a*(0.82+0.18*hash(text,k*13+j)))});
        }
        t0+=cycle;k++;
      }
    }
    return out;
  }

  function shape(p){
    if(p<0.22)return p/0.22;
    if(p<0.62)return 1;
    return Math.max(0,(1-p)/0.38);
  }

  /* مقطع لفظي واحد -> قيمة فم في اللحظة t */
  function sampleSyl(s,t){
    if(t<s.t||t>=s.t+s.d)return 0;
    var p=(t-s.t)/s.d;
    return s.a*shape(p);
  }

  function make(mdl){
    var items=captions(mdl);
    if(!items.length)return null;
    var table=[];
    for(var i=0;i<items.length;i++)table.push({a:items[i].a,b:items[i].b,syl:syllables(items[i])});
    return function(t){
      for(var k=0;k<table.length;k++){
        var it=table[k];
        if(t<it.a||t>=it.b)continue;
        var best=0;
        for(var j=0;j<it.syl.length;j++){
          var v=sampleSyl(it.syl[j],t);
          if(v>best)best=v;
        }
        if(best>0)return best;
        /* النص على الشاشة: الفم مش بيقفل خالص بين المقاطع، بيفضل مفتوح شوية (0.06).
           آخر ١٢٪ من الكابشن بينزل لـ0.03 مع خروج النص، والصفر الحقيقي بعد ما النص يختفي بس. */
        if(t>=it.b)return 0;
        if(t>=it.a+(it.b-it.a)*(1-CLOSE_TAIL))return 0.03;
        return 0.06;
      }
      return 0;
    };
  }

  /* نفس حساب التطبيق بالظبط: ٢٠ ملي/هوب، تطبيع على أعلى قيمة، ثم (raw-0.10)/0.55 */
  function audioFromSamples(e,hopSec,lead){
    if(!e||!e.length||!hopSec)return null;
    return function(t){
      var idx=Math.round((t-(lead||0))/hopSec);
      if(idx<0||idx>=e.length)return 0;
      var raw=e[idx];
      return Math.max(0,Math.min(1,(raw-0.10)/0.55));
    };
  }

  /* الدمج: الأعلى يفوز. الصوت بيفوز طبيعي وقت الكلام العالي، والكابشن بيمسك وقت السكوت
     أو لما مفيش تعليق أصلاً. مفيش حالة بيقفلوا فيها الاتنين وفيه صوت أو نص. */
  function combine(audio,text){
    if(!audio&&!text)return function(){return {mouth:0,src:'none'}};
    return function(t){
      var am=audio?audio(t):0,tm=text?text(t):0;
      if(am>=tm)return {mouth:am,src:am>0?'voice':'none'};
      return {mouth:tm,src:tm>0?'caption':'none'};
    };
  }

  window.WolfMouthTrack={
    make:make,
    captions:captions,
    syllables:syllables,
    audioFromSamples:audioFromSamples,
    combine:combine,
    GATE:GATE
  };
})();
