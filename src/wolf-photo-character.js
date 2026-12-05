/* WOLF CODE S photo character (2.5D): third character option next to the cartoon mascot and the GLB avatar.
   Same contract as WolfGlbVideoRenderer: create({width,height}) -> Promise<{canvas,setFace,renderAt,dispose}>.
   Two separately generated image sets (no mirroring anywhere):
     side 'left'  = frontal character   (assets/characters/wolf-photo/)
     side 'right' = character turned about 25 degrees toward the left of the screen (assets/characters/wolf-photo-right/)
   Each set can stand on either side of the screen (place 'left' or 'right'). The poses that point or present are
   chosen by the place: a character on the left uses only poses aimed to the right of the screen, a character on the
   right uses only poses aimed to the left of the screen, both toward the screen centre. meta.json has poseDir per pose:
   'N' = neutral (always active), 'L' = aimed to the left of the screen, 'R' = aimed to the right of the screen. */
(function(){
'use strict';
var BASES={left:'./assets/characters/wolf-photo/',right:'./assets/characters/wolf-photo-right/'};
var caches={left:null,right:null};
function loadImage(url){return new Promise(function(res,rej){var im=new Image();im.onload=function(){res(im)};im.onerror=function(){rej(new Error('تعذر تحميل '+url))};im.src=url})}
function loadAssets(side){
  side=side==='right'?'right':'left';
  if(caches[side])return caches[side];
  var BASE=BASES[side];
  var p=fetch(BASE+'meta.json').then(function(r){if(!r.ok)throw new Error('meta.json');return r.json()}).then(function(meta){
    var jobs=[],A={meta:meta,side:side,body:{},face:{}};
    meta.bodies.forEach(function(k){jobs.push(loadImage(BASE+'body_'+k+'.webp').then(function(i){A.body[k]=i}))});
    meta.faces.forEach(function(k){jobs.push(loadImage(BASE+'face_'+k+'.webp').then(function(i){A.face[k]=i}))});
    return Promise.all(jobs).then(function(){return A});
  });
  p.catch(function(){caches[side]=null});
  return caches[side]=p;
}
/* expression name (CHARACTER_001_EXPRESSIONS) -> face patch */
var EXPR_FACE={
  neutral:'neutral',happy:'happy',excited:'excited',laugh:'laugh',confident:'confident',proud:'proud',relieved:'relieved',playful:'playful',smug:'smug',embarrassed:'embarrassed',
  sad:'sad',crying:'crying',worried:'worried',pleading:'pleading',disgusted:'disgusted',
  angry:'angry',furious:'furious',determined:'angry',
  surprised:'surprised',shocked:'shocked',scared:'scared',curious:'curious',
  suspicious:'suspicious',confused:'think',thinking:'think',
  whisper:'oo',sleepy:'sleepy',bored:'bored',wink:'wink'
};
/* faces whose mouth is already open or whose eyes are closed: the speech 'open' mouth must not replace them */
var KEEP_FACE={laugh:1,excited:1,surprised:1,shocked:1,scared:1,furious:1,crying:1,sleepy:1,relieved:1,wink:1,playful:1,sad:1,angry:1,disgusted:1,pleading:1,worried:1};
/* Direction a pose is aimed at, as seen on the screen, that is toward the centre of the screen for a given place. */
function inwardOf(place){return place==='right'?'L':'R'}
/* Which poses may be used for this place, which are disabled, and the time cycle built only from the active ones. */
function resolvePoses(meta,place){
  var dirs=meta.poseDir||{},inward=inwardOf(place),active={},enabled=[],disabled=[];
  meta.bodies.forEach(function(k){
    var d=dirs[k]||'N';
    if(d==='N'||d===inward){active[k]=true;enabled.push(k)}else disabled.push(k);
  });
  function pick(list){for(var i=0;i<list.length;i++){if(active[list[i]])return list[i]}return null}
  var present=pick(['present','presentr']),point=pick(['pointl','pointin']);
  var cycle=['idle',present,point,'point','hip','thumbs','crossed','idle'].filter(function(k){return k&&active[k]});
  if(!cycle.length)cycle=['idle'];
  return {active:active,enabled:enabled,disabled:disabled,cycle:cycle};
}
function poseAtFrom(cycle,t){
  if(t<1.6)return 'wave';
  return cycle[Math.floor((t-1.6)/2.4)%cycle.length];
}
/* Neon glow with alternating pulse: sigma lit (wolf still), then wolf lit (sigma still). Period GLOW_PERIOD seconds. */
var GLOW_PERIOD=2;
/* per-pixel peak colour = orig*[r,g,b] + [r,g,b] offsets; the resting state is the untouched original */
var GLOW_MODES={vivid:[1.25,0.45,0.55,10,0,0],hot:[1.4,0.8,0.9,30,12,14],max:[1.5,1.1,1.2,45,35,38],
  /* final: fixed v5 peak colour (255,75,60) */final:[0,0,0,255,75,60]};
var GLOW_REGIONS_LEFT={sigma:{x:486,y:402,w:34,h:38,min:150},wolf:{x:506,y:298,w:86,h:96,min:600}};var GLOWMASK={};
function glowMask(name,pose,img,mode,R,side){
  var key=side+':'+name+':'+pose+':'+mode;if(GLOWMASK[key]!==undefined)return GLOWMASK[key];
  var out=null;
  try{
    var c=document.createElement('canvas');c.width=R.w;c.height=R.h;var g=c.getContext('2d');
    g.drawImage(img,R.x,R.y,R.w,R.h,0,0,R.w,R.h);
    var d=g.getImageData(0,0,R.w,R.h),a=d.data,n=0;
    for(var i=0;i<a.length;i+=4){var on=a[i]>150&&a[i+1]<120&&a[i+2]<130&&a[i+3]>200;if(on){var M=GLOW_MODES[mode]||GLOW_MODES.vivid;a[i]=Math.min(255,a[i]*M[0]+M[3]);a[i+1]=Math.min(255,a[i+1]*M[1]+M[4]);a[i+2]=Math.min(255,a[i+2]*M[2]+M[5]);a[i+3]=255;n++}else a[i+3]=0}
    g.putImageData(d,0,0);if(n>=R.min){out=c;var dk=document.createElement('canvas');dk.width=R.w;dk.height=R.h;var h=dk.getContext('2d');h.drawImage(c,0,0);h.globalCompositeOperation='source-in';h.fillStyle='#000';h.fillRect(0,0,R.w,R.h);c.dark=dk}
  }catch(e){out=null}
  return GLOWMASK[key]=out;
}
function glowLevel(name,t,first){
  if(first==='wolf')name=(name==='sigma')?'wolf':'sigma';
  var ph=(t%GLOW_PERIOD+GLOW_PERIOD)%GLOW_PERIOD/GLOW_PERIOD; /* 0..1 */
  var u=name==='sigma'?ph*2:(ph-0.5)*2;  /* sigma active first half, wolf second half */
  return (u>=0&&u<=1)?Math.sin(Math.PI*u):0;
}
/* options: side ('left'|'right' = which image set), place ('left'|'right' = where it stands, defaults to the set's own side),
   glowFirst ('sigma'|'wolf'), glowMode, glowExtra, glow (false to disable), poseShift (seconds), width, height */
/* expressions whose own patch already shows an open mouth: the open-mouth patch must not be pasted over them */
var MOUTH_OPEN_FACE={excited:1,furious:1,laugh:1,open:1,playful:1,shocked:1,surprised:1,oo:1,scared:1,curious:1};
/* بيضاوي الفم جوه باتش الوش: المركز ونص القطرين وحواف ناعمة بالبكسل.
   المقاسات متقاسة من باتش face_open نفسه: الفتحة من x45 لـx105 ومن y143 لـy174، فالمركز (75,159). */
var MOUTH_C={x:75,y:159,rx:31,ry:17,f:7};var MOUTH_CACHE={};
/* منطقة الفم من باتش الفم المفتوح، مقصوصة بيضاوي بحواف متلاشية عشان مايبانش خط القص على اللحية أو الشفايف */
function mouthPatch(A){
  if(MOUTH_CACHE[A.side]!==undefined)return MOUTH_CACHE[A.side];
  var o=A.face&&A.face.open;if(!o){MOUTH_CACHE[A.side]=null;return null}
  var f=MOUTH_C.f,R=MOUTH_C.rx+f,w=R*2,h=(MOUTH_C.ry+f)*2;
  var c=document.createElement('canvas');c.width=w;c.height=h;
  var g=c.getContext('2d');
  g.drawImage(o,MOUTH_C.x-R,MOUTH_C.y-h/2,w,h,0,0,w,h);
  /* قناع: معتم في القلب وبيتلاشى في آخر f بكسل، فمفيش حافة حادة */
  g.save();g.translate(w/2,h/2);g.scale(1,(MOUTH_C.ry+f)/R);
  var grd=g.createRadialGradient(0,0,0,0,0,R);
  grd.addColorStop(0,'rgba(0,0,0,1)');
  grd.addColorStop(Math.max(.01,(R-f)/R),'rgba(0,0,0,1)');
  grd.addColorStop(1,'rgba(0,0,0,0)');
  g.globalCompositeOperation='destination-in';g.fillStyle=grd;
  g.beginPath();g.arc(0,0,R,0,6.2832);g.fill();g.restore();
  return MOUTH_CACHE[A.side]=c;
}
function create(options){
  options=options||{};
  var width=Math.max(256,Math.min(768,Number(options.width)||512));
  var height=Math.max(384,Math.min(1024,Number(options.height)||768));
  var side=options.side==='right'?'right':'left';
  var place=options.place==='right'||options.place==='left'?options.place:side;
  return loadAssets(side).then(function(A){
    var canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    var ctx=canvas.getContext('2d');
    var meta=A.meta,sw=meta.sprite.w,sh=meta.sprite.h,fp=meta.facePatch;
    var scale=(height*0.97)/sh,dw=sw*scale,dh=sh*scale;
    var poses=resolvePoses(meta,place);
    var face=null,prevPose='idle',poseSince=0,lastPose='idle',disposed=false,prevKey='neutral',lastKey='neutral',keySince=0;
    function faceKey(){
      if(!face)return 'neutral';
      var key=EXPR_FACE[face.expr]||'neutral';
      if((face.blink||0)>0.5&&!KEEP_FACE[key])return 'blink';
      var mouth=Number(face.mouth)||0;
      if(mouth>0.3&&!KEEP_FACE[key])return 'open';
      return key;
    }
    function drawPose(pose,alpha,key,t,fb){
      var off=(meta.poseHeadOffset&&meta.poseHeadOffset[pose])||[0,0];
      var breath=1+0.006*Math.sin(t*2.2),sway=Math.sin(t*1.3)*width*0.012;
      ctx.save();ctx.globalAlpha=alpha;
      ctx.translate(width/2+sway,height*0.985);ctx.scale(breath,breath);ctx.translate(-dw/2,-dh);
      ctx.drawImage(A.body[pose],0,0,dw,dh);
      if(options.glow!==false){
        ['sigma','wolf'].forEach(function(nm){
          var lv=glowLevel(nm,t,options.glowFirst);
          var R=(A.meta.glow||GLOW_REGIONS_LEFT)[nm];
          var m=glowMask(nm,pose,A.body[pose],options.glowMode||'final',R,A.side);if(!m)return;
          /* brighten the red pixels themselves, same shape, no halo */
          var dx=R.x*scale,dy=R.y*scale,dw2=R.w*scale,dh2=R.h*scale;
          ctx.save();
          var fin=((options.glowMode||'final')==='final');
          if(fin&&m.dark){ctx.globalAlpha=alpha*0.475*(1-lv);ctx.drawImage(m.dark,dx,dy,dw2,dh2)}
          ctx.globalAlpha=alpha*lv;
          ctx.drawImage(m,dx,dy,dw2,dh2);
          if(fin){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha*lv*(options.glowExtra!=null?Number(options.glowExtra):0.45);ctx.drawImage(m,dx,dy,dw2,dh2)}
          ctx.restore();
        });
      }
      /* انتقال ناعم بين التعبيرين على 0.15 ث: القديم بيتلاشى والجديد بيظهر فوقه.
       0.15 مش 0.25 لأن في نص الانتقال (حوالي 60%) باتشين الوش بيبانوا فوق بعض:
       حاجبين اتنين وخط شفتين اتنين، وده بيبان في فريم مكبّر. أقصر من كده بيبقى قطع. */
      if(fb!=null&&fb<1&&prevKey!==key){
        if(prevKey!=='neutral'&&A.face[prevKey]){ctx.save();ctx.globalAlpha=alpha*(1-fb);ctx.drawImage(A.face[prevKey],(fp.x+off[0])*scale,(fp.y+off[1])*scale,fp.w*scale,fp.h*scale);ctx.restore()}
        if(key!=='neutral'&&A.face[key]){ctx.save();ctx.globalAlpha=alpha*fb;ctx.drawImage(A.face[key],(fp.x+off[0])*scale,(fp.y+off[1])*scale,fp.w*scale,fp.h*scale);ctx.restore()}
      }else if(key!=='neutral'&&A.face[key])ctx.drawImage(A.face[key],(fp.x+off[0])*scale,(fp.y+off[1])*scale,fp.w*scale,fp.h*scale);
      /* فتح الفم فوق التعبير: نفس باتش الوش مقصوص على منطقة الفم، فالعينين والحواجب بيفضلوا بتوع التعبير */
      var mo=Number(face&&face.mouth)||0;
      if(mo>0.15&&!MOUTH_OPEN_FACE[key]){
        var mp=mouthPatch(A);
        if(mp){
          var mAl=Math.min(1,(mo-0.15)/0.45),mR=MOUTH_C.rx+MOUTH_C.f,mW=mR*2,mH=(MOUTH_C.ry+MOUTH_C.f)*2;
          ctx.save();ctx.globalAlpha=alpha*mAl;
          ctx.drawImage(mp,(fp.x+off[0]+MOUTH_C.x-mR)*scale,(fp.y+off[1]+MOUTH_C.y-mH/2)*scale,mW*scale,mH*scale);
          ctx.restore();
        }
      }
      ctx.restore();
    }
    return {
      canvas:canvas,
      side:side,
      place:place,
      faceChannels:['expr','mouth','blink','pose'],
      expressions:Object.keys(EXPR_FACE),
      poses:poses.enabled.slice(),
      disabledPoses:poses.disabled.slice(),
      poseCycle:poses.cycle.slice(),
      setFace:function(f){face=f||null},
      renderAt:function(seconds){
        if(disposed)throw new Error('تم إغلاق عارض الشخصية');
        var t=Math.max(0,Number(seconds)||0),
            pose=(face&&face.pose&&poses.active[face.pose]&&A.body[face.pose])?face.pose:poseAtFrom(poses.cycle,t+(Number(options.poseShift)||0)),
            key=faceKey();
        if(pose!==lastPose){prevPose=lastPose;lastPose=pose;poseSince=t}
        else if(t<poseSince){poseSince=t;prevPose=pose}
        /* نفس فكرة انتقال الوضعية، بس للتعبير: 0.15 ث بين باتش التعبير القديم والجديد */
        if(key!==lastKey){prevKey=lastKey;lastKey=key;keySince=t}
        else if(t<keySince){keySince=t;prevKey=key}
        ctx.clearRect(0,0,width,height);
        var blend=Math.max(0,Math.min(1,(t-poseSince)/0.25)),
            fb=Math.max(0,Math.min(1,(t-keySince)/0.15));
        if(blend<1&&prevPose!==pose)drawPose(prevPose,1,key,t,fb);
        drawPose(pose,blend<1&&prevPose!==pose?blend:1,key,t,fb);
        return canvas;
      },
      dispose:function(){disposed=true}
    };
  });
}
/* Draws a renderer canvas into a video frame. x = horizontal centre, bottom = y of the feet line, height = drawn height,
   tilt = in-plane lean in degrees around the feet (positive leans to the right of the screen). */
function drawPlaced(ctx,r,o){
  var h=Number(o.height)||0;if(!r||!r.canvas||h<=0)return;
  var w=h*(r.canvas.width/r.canvas.height),tilt=(Number(o.tilt)||0)*Math.PI/180;
  ctx.save();ctx.globalAlpha=1;
  ctx.translate(Number(o.x)||0,Number(o.bottom)||0);
  if(tilt)ctx.rotate(tilt);
  ctx.drawImage(r.canvas,-w/2,-h,w,h);
  ctx.restore();
}
/* The in-video pair. opts: left (show a character on the left of the screen), right (same on the right),
   swap (the left-of-screen character is the turned set and the right-of-screen one is the frontal set).
   With both shown the glow alternation is crossed: second 1 = left sigma + right wolf, second 2 = left wolf + right sigma.
   Resolves {left,right,setFace,dispose}; a hidden position is null. */
function createSet(opts){
  opts=opts||{};
  var showL=opts.left!==false,showR=!!opts.right,both=showL&&showR,swap=!!opts.swap;
  var width=Number(opts.width)||640,height=Number(opts.height)||768;
  function make(pos,show){
    if(!show)return Promise.resolve(null);
    var set=(pos==='left')?(swap?'right':'left'):(swap?'left':'right');
    return create({width:width,height:height,side:set,place:pos,glowFirst:(pos==='right'&&both)?'wolf':'sigma',poseShift:(pos==='right'&&both)?2.4:0});
  }
  return Promise.all([make('left',showL),make('right',showR)]).then(function(rs){
    var L=rs[0],R=rs[1];
    return {
      left:L,right:R,
      setFace:function(f){if(L)L.setFace(f);if(R)R.setFace(f)},
      renderAt:function(t){if(L)L.renderAt(t);if(R)R.renderAt(t)},
      dispose:function(){if(L)L.dispose();if(R)R.dispose()}
    };
  });
}
/* Static/animated preview used by the studio cards. side = which image set (left = front, right = turned).
   Returns {stop,setActive}: setActive(false) pauses the animation and clears the canvas, setActive(true) resumes. */
function preview(canvas,side){
  if(!canvas)return Promise.resolve(null);
  return create({width:canvas.width||256,height:canvas.height||384,side:side==='right'?'right':'left'}).then(function(r){
    var ctx=canvas.getContext('2d'),start=performance.now(),raf=0,active=true,gone=false;
    r.setFace({expr:'neutral',mouth:0,blink:0});
    function loop(){
      if(!active||gone)return;
      var t=(performance.now()-start)/1000;
      r.setFace({expr:(t%6<3)?'happy':'neutral',mouth:0,blink:(t%3.1)<0.14?1:0});
      r.renderAt(2+(t%9.6));
      ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(r.canvas,0,0);
      raf=requestAnimationFrame(loop);
    }
    loop();
    return {
      stop:function(){gone=true;cancelAnimationFrame(raf);r.dispose()},
      setActive:function(on){on=!!on;if(on===active)return;active=on;if(on)loop();else{cancelAnimationFrame(raf);ctx.clearRect(0,0,canvas.width,canvas.height)}}
    };
  });
}
/* Pre-computes every glow mask (both image sets, all poses) in idle slices after start, so the Studio tab opens without that work. Same cache the live renderer uses. */
function idleRun(fn){if(window.requestIdleCallback)window.requestIdleCallback(fn,{timeout:1500});else setTimeout(fn,60)}
function warmGlow(){
  ['left','right'].forEach(function(side){
    loadAssets(side).then(function(A){
      var jobs=[];
      Object.keys(A.body).forEach(function(pose){['sigma','wolf'].forEach(function(nm){jobs.push([nm,pose])})});
      (function next(){
        if(!jobs.length)return;
        var j=jobs.shift();
        idleRun(function(){
          try{glowMask(j[0],j[1],A.body[j[1]],'final',(A.meta.glow||GLOW_REGIONS_LEFT)[j[0]],A.side)}catch(e){}
          next();
        });
      })();
    }).catch(function(){});
  });
}
window.WolfPhotoCharacter={create:create,createSet:createSet,drawPlaced:drawPlaced,preview:preview,inwardOf:inwardOf,resolvePoses:resolvePoses,exprFace:EXPR_FACE};
window.WolfPhotoVideoRenderer={create:create,createSet:createSet};
document.addEventListener('DOMContentLoaded',function(){
  var canvases=document.querySelectorAll('canvas[data-wp-side]');
  Array.prototype.forEach.call(canvases,function(c){
    if(!window.WolfPhotoCharacter)return;
    preview(c,c.getAttribute('data-wp-side')).then(function(p){
      if(!p)return;
    }).catch(function(e){var s=document.getElementById('wolf-photo-loading');if(s){s.textContent='تعذر تحميل الشخصية: '+(e&&e.message||e);s.hidden=false}});
  });
  setTimeout(warmGlow,1500);
  var s2=document.getElementById('wolf-photo-loading');if(s2)s2.hidden=true;
},{once:true});
})();
