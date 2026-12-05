/* bidi-js 1.1.0 — MIT (c) 2021 Jason Johnston — نسخة مصغّرة زي ما هي من dist/bidi.min.js */
!function(r,e){"object"==typeof exports&&"undefined"!=typeof module?module.exports=e():"function"==typeof define&&define.amd?define(e):(r="undefined"!=typeof globalThis?globalThis:r||self).bidi_js=e()}(this,function(){"use strict";return function(){return function(r){var e={R:"13k,1a,2,3,3,2+1j,ch+16,a+1,5+2,2+n,5,a,4,6+16,4+3,h+1b,4mo,179q,2+9,2+11,2i9+7y,2+68,4,3+4,5+13,4+3,2+4k,3+29,8+cf,1t+7z,w+17,3+3m,1t+3z,16o1+5r,8+30,8+mc,29+1r,29+4v,75+73",EN:"1c+9,3d+1,6,187+9,513,4+5,7+9,sf+j,175h+9,qw+q,161f+1d,4xt+a,25i+9",ES:"17,2,6dp+1,f+1,av,16vr,mx+1,4o,2",ET:"z+2,3h+3,b+1,ym,3e+1,2o,p4+1,8,6u,7c,g6,1wc,1n9+4,30+1b,2n,6d,qhx+1,h0m,a+1,49+2,63+1,4+1,6bb+3,12jj",AN:"16o+5,2j+9,2+1,35,ed,1ff2+9,87+u",CS:"18,2+1,b,2u,12k,55v,l,17v0,2,3,53,2+1,b",B:"a,3,f+2,2v,690",S:"9,2,k",WS:"c,k,4f4,1vk+a,u,1j,335",ON:"x+1,4+4,h+5,r+5,r+3,z,5+3,2+1,2+1,5,2+2,3+4,o,w,ci+1,8+d,3+d,6+8,2+g,39+1,9,6+1,2,33,b8,3+1,3c+1,7+1,5r,b,7h+3,sa+5,2,3i+6,jg+3,ur+9,2v,ij+1,9g+9,7+a,8m,4+1,49+x,14u,2+2,c+2,e+2,e+2,e+1,i+n,e+e,2+p,u+2,e+2,36+1,2+3,2+1,b,2+2,6+5,2,2,2,h+1,5+4,6+3,3+f,16+2,5+3l,3+81,1y+p,2+40,q+a,m+13,2r+ch,2+9e,75+hf,3+v,2+2w,6e+5,f+6,75+2a,1a+p,2+2g,d+5x,r+b,6+3,4+o,g,6+1,6+2,2k+1,4,2j,5h+z,1m+1,1e+f,t+2,1f+e,d+3,4o+3,2s+1,w,535+1r,h3l+1i,93+2,2s,b+1,3l+x,2v,4g+3,21+3,kz+1,g5v+1,5a,j+9,n+v,2,3,2+8,2+1,3+2,2,3,46+1,4+4,h+5,r+5,r+a,3h+2,4+6,b+4,78,1r+24,4+c,4,1hb,ey+6,103+j,16j+c,1ux+7,5+g,fsh,jdq+1t,4,57+2e,p1,1m,1m,1m,1m,4kt+1,7j+17,5+2r,d+e,3+e,2+e,2+10,m+4,w,1n+5,1q,4z+5,4b+rb,9+c,4+c,4+37,d+2g,8+b,l+b,5+1j,9+9,7+13,9+t,3+1,27+3c,2+29,2+3q,d+d,3+4,4+2,6+6,a+o,8+6,a+2,e+6,16+42,2+1i",BN:"0+8,6+d,2s+5,2+p,e,4m9,1kt+2,2b+5,5+5,17q9+v,7k,6p+8,6+1,119d+3,440+7,96s+1,1ekf+1,1ekf+1,1ekf+1,1ekf+1,1ekf+1,1ekf+1,1ekf+1,1ekf+1,1ekf+1,1ekf+1,1ekf+1,1ekf+75,6p+2rz,1ben+1,1ekf+1,1ekf+1",NSM:"lc+33,7o+6,7c+18,2,2+1,2+1,2,21+a,1d+k,h,2u+6,3+5,3+1,2+3,10,v+q,2k+a,1n+8,a,p+3,2+8,2+2,2+4,18+2,3c+e,2+v,1k,2,5+7,5,4+6,b+1,u,1n,5+3,9,l+1,r,3+1,1m,5+1,5+1,3+2,4,v+1,4,c+1,1m,5+4,2+1,5,l+1,n+5,2,1n,3,2+3,9,8+1,c+1,v,1q,d,1f,4,1m+2,6+2,2+3,8+1,c+1,u,1n,g+1,l+1,t+1,1m+1,5+3,9,l+1,u,21,8+2,2,2j,3+6,d+7,2r,3+8,c+5,23+1,s,2,2,1k+d,2+4,2+1,6+a,2+z,a,2v+3,2+5,2+1,3+1,q+1,5+2,h+3,e,3+1,7,g,jk+2,qb+2,u+2,u+1,v+1,1t+1,2+6,9,3+a,a,1a+2,3c+1,z,3b+2,5+1,a,7+2,64+1,3,1n,2+6,2,2,3+7,7+9,3,1d+g,1s+3,1d,2+4,2,6,15+8,d+1,x+3,3+1,2+2,1l,2+1,4,2+2,1n+7,3+1,49+2,2+c,2+6,5,7,4+1,5j+1l,2+4,k1+w,2db+2,3y,2p+v,ff+3,30+1,n9x+3,2+9,x+1,29+1,7l,4,5,q+1,6,48+1,r+h,e,13+7,q+a,1b+2,1d,3+3,3+1,14,1w+5,3+1,3+1,d,9,1c,1g,2+2,3+1,6+1,2,17+1,9,6n,3,5,fn5,ki+f,h+f,r2,6b,46+4,1af+2,2+1,6+3,15+2,5,4m+1,fy+3,as+1,4a+a,4x,1j+e,1l+2,1e+3,3+1,1y+2,11+4,2+7,1r,d+1,1h+8,b+3,3,2o+2,3,2+1,7,4h,4+7,m+1,1m+1,4,12+6,4+4,5g+7,3+2,2,o,2d+5,2,5+1,2+1,6n+3,7+1,2+1,s+1,2e+7,3,2+1,2z,2,3+5,2,2u+2,3+3,2+4,78+8,2+1,75+1,2,5,41+3,3+1,5,x+5,3+1,15+5,3+3,9,a+5,3+2,1b+c,2+1,bb+6,2+5,2d+l,3+6,2+1,2+1,3f+5,4,2+1,2+6,2,21+1,4,2,9o+1,f0c+4,1o+6,t5,1s+3,2a,f5l+1,43t+2,i+7,3+6,v+3,45+2,1j0+1i,5+1d,9,f,n+4,2+e,11t+6,2+g,3+6,2+1,2+4,7a+6,c6+3,15t+6,32+6,gzhy+6n",AL:"16w,3,2,e+1b,z+2,2+2s,g+1,8+1,b+m,2+t,s+2i,c+e,4h+f,1d+1e,1bwe+dp,3+3z,x+c,2+1,35+3y,2rm+z,5+7,b+5,dt+l,c+u,17nl+27,1t+27,4x+6n,3+d",LRO:"6ct",RLO:"6cu",LRE:"6cq",RLE:"6cr",PDF:"6cs",LRI:"6ee",RLI:"6ef",FSI:"6eg",PDI:"6eh"},f={},a={};f.L=1,a[1]="L",Object.keys(e).forEach(function(r,e){f[r]=1<<e+1,a[f[r]]=r}),Object.freeze(f);var n=f.LRI|f.RLI|f.FSI,i=f.L|f.R|f.AL,v=f.B|f.S|f.WS|f.ON|f.FSI|f.LRI|f.RLI|f.PDI,o=f.BN|f.RLE|f.LRE|f.RLO|f.LRO|f.PDF,t=f.S|f.WS|f.B|n|f.PDI|o,u=null;function l(r){return function(){if(!u){u=new Map;var r=0;for(var a in e)if(e.hasOwnProperty(a))for(var n=e[a],i="",v=void 0,o=!1,t=0,l=0;l<=n.length+1;l+=1){var c=n[l];if(","!==c&&l!==n.length)"+"===c?(o=!0,t=r=t+parseInt(i,36),i=""):i+=c;else{o?v=r+parseInt(i,36):(t=r=t+parseInt(i,36),v=r),o=!1,i="",t=v;for(var d=r;d<v+1;d+=1)u.set(d,f[a])}}}}(),u.get(r.codePointAt(0))||f.L}var c,d,s,b="14>1,1e>2,u>2,2wt>1,1>1,1ge>1,1wp>1,1j>1,f>1,hm>1,1>1,u>1,u6>1,1>1,+5,28>1,w>1,1>1,+3,b8>1,1>1,+3,1>3,-1>-1,3>1,1>1,+2,1s>1,1>1,x>1,th>1,1>1,+2,db>1,1>1,+3,3>1,1>1,+2,14qm>1,1>1,+1,4q>1,1e>2,u>2,2>1,+1",h="6f1>-6dx,6dy>-6dx,6ec>-6ed,6ee>-6ed,6ww>2jj,-2ji>2jj,14r4>-1e7l,1e7m>-1e7l,1e7m>-1e5c,1e5d>-1e5b,1e5c>-14qx,14qy>-14qx,14vn>-1ecg,1ech>-1ecg,1edu>-1ecg,1eci>-1ecg,1eda>-1ecg,1eci>-1ecg,1eci>-168q,168r>-168q,168s>-14ye,14yf>-14ye";function k(r,e){var f,a=0,n=new Map,i=e&&new Map;return r.split(",").forEach(function r(v){if(-1!==v.indexOf("+"))for(var o=+v;o--;)r(f);else{f=v;var t=v.split(">"),u=t[0],l=t[1];u=String.fromCodePoint(a+=parseInt(u,36)),l=String.fromCodePoint(a+=parseInt(l,36)),n.set(u,l),e&&i.set(l,u)}}),{map:n,reverseMap:i}}function m(){if(!c){var r=k(b,!0),e=r.map,f=r.reverseMap;c=e,d=f,s=k(h,!1).map}}function j(r){return m(),c.get(r)||null}function p(r){return m(),d.get(r)||null}function g(r){return m(),s.get(r)||null}var q=f.L,w=f.R,y=f.EN,x=f.ES,_=f.ET,M=f.AN,I=f.CS,z=f.B,L=f.S,S=f.ON,R=f.BN,O=f.NSM,E=f.AL,N=f.LRO,T=f.RLO,A=f.LRE,D=f.RLE,P=f.PDF,W=f.LRI,B=f.RLI,F=f.FSI,U=f.PDI;var C;function G(r){return function(){if(!C){var r=k("14>1,j>2,t>2,u>2,1a>g,2v3>1,1>1,1ge>1,1wd>1,b>1,1j>1,f>1,ai>3,-2>3,+1,8>1k0,-1jq>1y7,-1y6>1hf,-1he>1h6,-1h5>1ha,-1h8>1qi,-1pu>1,6>3u,-3s>7,6>1,1>1,f>1,1>1,+2,3>1,1>1,+13,4>1,1>1,6>1eo,-1ee>1,3>1mg,-1me>1mk,-1mj>1mi,-1mg>1mi,-1md>1,1>1,+2,1>10k,-103>1,1>1,4>1,5>1,1>1,+10,3>1,1>8,-7>8,+1,-6>7,+1,a>1,1>1,u>1,u6>1,1>1,+5,26>1,1>1,2>1,2>2,8>1,7>1,4>1,1>1,+5,b8>1,1>1,+3,1>3,-2>1,2>1,1>1,+2,c>1,3>1,1>1,+2,h>1,3>1,a>1,1>1,2>1,3>1,1>1,d>1,f>1,3>1,1a>1,1>1,6>1,7>1,13>1,k>1,1>1,+19,4>1,1>1,+2,2>1,1>1,+18,m>1,a>1,1>1,lk>1,1>1,4>1,2>1,f>1,3>1,1>1,+3,db>1,1>1,+3,3>1,1>1,+2,14qm>1,1>1,+1,6>1,4j>1,j>2,t>2,u>2,2>1,+1",!0),e=r.map;r.reverseMap.forEach(function(r,f){e.set(f,r)}),C=e}}(),C.get(r)||null}function H(r,e,f,a){var n=r.length;f=Math.max(0,null==f?0:+f),a=Math.min(n-1,null==a?n-1:+a);var i=[];return e.paragraphs.forEach(function(n){var v=Math.max(f,n.start),o=Math.min(a,n.end);if(v<o){for(var u=e.levels.slice(v,o+1),c=o;c>=v&&l(r[c])&t;c--)u[c]=n.level;for(var d=n.level,s=1/0,b=0;b<u.length;b++){var h=u[b];h>d&&(d=h),h<s&&(s=1|h)}for(var k=d;k>=s;k--)for(var m=0;m<u.length;m++)if(u[m]>=k){for(var j=m;m+1<u.length&&u[m+1]>=k;)m++;m>j&&i.push([j+v,m+v])}}}),i}function J(r,e,f,a){for(var n=H(r,e,f,a),i=[],v=0;v<r.length;v++)i[v]=v;return n.forEach(function(r){for(var e=r[0],f=r[1],a=i.slice(e,f+1),n=a.length;n--;)i[f-n]=a[n]}),i}return r.closingToOpeningBracket=p,r.getBidiCharType=l,r.getBidiCharTypeName=function(r){return a[l(r)]},r.getCanonicalBracket=g,r.getEmbeddingLevels=function(r,e){for(var f=new Uint32Array(r.length),a=0;a<r.length;a++)f[a]=l(r[a]);var u=new Map;function c(r,e){var a=f[r];f[r]=e,u.set(a,u.get(a)-1),a&v&&u.set(v,u.get(v)-1),u.set(e,(u.get(e)||0)+1),e&v&&u.set(v,(u.get(v)||0)+1)}for(var d=new Uint8Array(r.length),s=new Map,b=[],h=null,k=0;k<r.length;k++)h||b.push(h={start:k,end:r.length-1,level:"rtl"===e?1:"ltr"===e?0:Fe(k,!1)}),f[k]&z&&(h.end=k,h=null);for(var m=D|A|T|N|n|U|P|z,C=function(r){return r+(1&r?1:2)},G=function(r){return r+(1&r?2:1)},H=0;H<b.length;H++){var J=[{i:(h=b[H]).level,v:0,o:0}],K=void 0,Q=0,V=0,X=0;u.clear();for(var Y=h.start;Y<=h.end;Y++){var Z=f[Y];if(K=J[J.length-1],u.set(Z,(u.get(Z)||0)+1),Z&v&&u.set(v,(u.get(v)||0)+1),Z&m)if(Z&(D|A)){d[Y]=K.i;var $=(Z===D?G:C)(K.i);$<=125&&!Q&&!V?J.push({i:$,v:0,o:0}):Q||V++}else if(Z&(T|N)){d[Y]=K.i;var rr=(Z===T?G:C)(K.i);rr<=125&&!Q&&!V?J.push({i:rr,v:Z&T?w:q,o:0}):Q||V++}else if(Z&n){Z&F&&(Z=1===Fe(Y+1,!0)?B:W),d[Y]=K.i,K.v&&c(Y,K.v);var er=(Z===B?G:C)(K.i);er<=125&&0===Q&&0===V?(X++,J.push({i:er,v:0,o:1,t:Y})):Q++}else if(Z&U){if(Q>0)Q--;else if(X>0){for(V=0;!J[J.length-1].o;)J.pop();var fr=J[J.length-1].t;null!=fr&&(s.set(fr,Y),s.set(Y,fr)),J.pop(),X--}K=J[J.length-1],d[Y]=K.i,K.v&&c(Y,K.v)}else Z&P?(0===Q&&(V>0?V--:!K.o&&J.length>1&&(J.pop(),K=J[J.length-1])),d[Y]=K.i):Z&z&&(d[Y]=h.level);else d[Y]=K.i,K.v&&Z!==R&&c(Y,K.v)}for(var ar=[],nr=null,ir=h.start;ir<=h.end;ir++){var vr=f[ir];if(!(vr&o)){var or=d[ir],tr=vr&n,ur=vr===U;nr&&or===nr.i?(nr.u=ir,nr.l=tr):ar.push(nr={h:ir,u:ir,i:or,k:ur,l:tr})}}for(var lr=[],cr=0;cr<ar.length;cr++){var dr=ar[cr];if(!dr.k||dr.k&&!s.has(dr.h)){for(var sr=[nr=dr],br=void 0;nr&&nr.l&&null!=(br=s.get(nr.u));)for(var hr=cr+1;hr<ar.length;hr++)if(ar[hr].h===br){sr.push(nr=ar[hr]);break}for(var kr=[],mr=0;mr<sr.length;mr++)for(var jr=sr[mr],pr=jr.h;pr<=jr.u;pr++)kr.push(pr);for(var gr=d[kr[0]],qr=h.level,wr=kr[0]-1;wr>=0;wr--)if(!(f[wr]&o)){qr=d[wr];break}var yr=kr[kr.length-1],xr=d[yr],_r=h.level;if(!(f[yr]&n))for(var Mr=yr+1;Mr<=h.end;Mr++)if(!(f[Mr]&o)){_r=d[Mr];break}lr.push({m:kr,j:Math.max(qr,gr)%2?w:q,p:Math.max(_r,xr)%2?w:q})}}for(var Ir=0;Ir<lr.length;Ir++){var zr=lr[Ir],Lr=zr.m,Sr=zr.j,Rr=zr.p,Or=1&d[Lr[0]]?w:q;if(u.get(O))for(var Er=0;Er<Lr.length;Er++){var Nr=Lr[Er];if(f[Nr]&O){for(var Tr=Sr,Ar=Er-1;Ar>=0;Ar--)if(!(f[Lr[Ar]]&o)){Tr=f[Lr[Ar]];break}c(Nr,Tr&(n|U)?S:Tr)}}if(u.get(y))for(var Dr=0;Dr<Lr.length;Dr++){var Pr=Lr[Dr];if(f[Pr]&y)for(var Wr=Dr-1;Wr>=-1;Wr--){var Br=-1===Wr?Sr:f[Lr[Wr]];if(Br&i){Br===E&&c(Pr,M);break}}}if(u.get(E))for(var Fr=0;Fr<Lr.length;Fr++){var Ur=Lr[Fr];f[Ur]&E&&c(Ur,w)}if(u.get(x)||u.get(I))for(var Cr=1;Cr<Lr.length-1;Cr++){var Gr=Lr[Cr];if(f[Gr]&(x|I)){for(var Hr=0,Jr=0,Kr=Cr-1;Kr>=0&&(Hr=f[Lr[Kr]])&o;Kr--);for(var Qr=Cr+1;Qr<Lr.length&&(Jr=f[Lr[Qr]])&o;Qr++);Hr===Jr&&(f[Gr]===x?Hr===y:Hr&(y|M))&&c(Gr,Hr)}}if(u.get(y))for(var Vr=0;Vr<Lr.length;Vr++){var Xr=Lr[Vr];if(f[Xr]&y){for(var Yr=Vr-1;Yr>=0&&f[Lr[Yr]]&(_|o);Yr--)c(Lr[Yr],y);for(Vr++;Vr<Lr.length&&f[Lr[Vr]]&(_|o|y);Vr++)f[Lr[Vr]]!==y&&c(Lr[Vr],y)}}if(u.get(_)||u.get(x)||u.get(I))for(var Zr=0;Zr<Lr.length;Zr++){var $r=Lr[Zr];if(f[$r]&(_|x|I)){c($r,S);for(var re=Zr-1;re>=0&&f[Lr[re]]&o;re--)c(Lr[re],S);for(var ee=Zr+1;ee<Lr.length&&f[Lr[ee]]&o;ee++)c(Lr[ee],S)}}if(u.get(y))for(var fe=0,ae=Sr;fe<Lr.length;fe++){var ne=Lr[fe],ie=f[ne];ie&y?ae===q&&c(ne,q):ie&i&&(ae=ie)}if(u.get(v)){for(var ve=w|y|M,oe=ve|q,te=[],ue=[],le=0;le<Lr.length;le++)if(f[Lr[le]]&v){var ce=r[Lr[le]],de=void 0;if(null!==j(ce)){if(!(ue.length<63))break;ue.push({char:ce,seqIndex:le})}else if(null!==(de=p(ce)))for(var se=ue.length-1;se>=0;se--){var be=ue[se].char;if(be===de||be===p(g(ce))||j(g(be))===ce){te.push([ue[se].seqIndex,le]),ue.length=se;break}}}te.sort(function(r,e){return r[0]-e[0]});for(var he=0;he<te.length;he++){for(var ke=te[he],me=ke[0],je=ke[1],pe=!1,ge=0,qe=me+1;qe<je;qe++){var we=Lr[qe];if(f[we]&oe){pe=!0;var ye=f[we]&ve?w:q;if(ye===Or){ge=ye;break}}}if(pe&&!ge){ge=Sr;for(var xe=me-1;xe>=0;xe--){var _e=Lr[xe];if(f[_e]&oe){var Me=f[_e]&ve?w:q;ge=Me!==Or?Me:Or;break}}}if(ge){if(f[Lr[me]]=f[Lr[je]]=ge,ge!==Or)for(var Ie=me+1;Ie<Lr.length;Ie++)if(!(f[Lr[Ie]]&o)){l(r[Lr[Ie]])&O&&(f[Lr[Ie]]=ge);break}if(ge!==Or)for(var ze=je+1;ze<Lr.length;ze++)if(!(f[Lr[ze]]&o)){l(r[Lr[ze]])&O&&(f[Lr[ze]]=ge);break}}}for(var Le=0;Le<Lr.length;Le++)if(f[Lr[Le]]&v){for(var Se=Le,Re=Le,Oe=Sr,Ee=Le-1;Ee>=0;Ee--){if(!(f[Lr[Ee]]&o)){Oe=f[Lr[Ee]]&ve?w:q;break}Se=Ee}for(var Ne=Rr,Te=Le+1;Te<Lr.length;Te++){if(!(f[Lr[Te]]&(v|o))){Ne=f[Lr[Te]]&ve?w:q;break}Re=Te}for(var Ae=Se;Ae<=Re;Ae++)f[Lr[Ae]]=Oe===Ne?Oe:Or;Le=Re}}}for(var De=h.start;De<=h.end;De++){var Pe=d[De],We=f[De];if(1&Pe?We&(q|y|M)&&d[De]++:We&w?d[De]++:We&(M|y)&&(d[De]+=2),We&o&&(d[De]=0===De?h.level:d[De-1]),De===h.end||l(r[De])&(L|z))for(var Be=De;Be>=0&&l(r[Be])&t;Be--)d[Be]=h.level}}return{levels:d,paragraphs:b};function Fe(e,a){for(var i=e;i<r.length;i++){var v=f[i];if(v&(w|E))return 1;if(v&(z|q)||a&&v===U)return 0;if(v&n){var o=Ue(i);i=-1===o?r.length:o}}return 0}function Ue(e){for(var a=1,i=e+1;i<r.length;i++){var v=f[i];if(v&z)break;if(v&U){if(0===--a)return i}else v&n&&a++}return-1}},r.getMirroredCharacter=G,r.getMirroredCharactersMap=function(r,e,f,a){var n=r.length;f=Math.max(0,null==f?0:+f),a=Math.min(n-1,null==a?n-1:+a);for(var i=new Map,v=f;v<=a;v++)if(1&e[v]){var o=G(r[v]);null!==o&&i.set(v,o)}return i},r.getReorderSegments=H,r.getReorderedIndices=J,r.getReorderedString=function(r,e,f,a){var n=J(r,e,f,a),i=[].concat(r);return n.forEach(function(f,a){i[a]=(1&e.levels[f]?G(r[f]):null)||r[f]}),i.join("")},r.openingToClosingBracket=j,Object.defineProperty(r,"q",{value:!0}),r}({})}});

/* ---------------------------------------------------------------------------
   WOLF_BIDI — ترتيب بصري للنص المختلط (عربي + أرقام + لاتيني) قبل الرسم على الكانفس.
   الخوارزمية الكاملة (Unicode Bidirectional Algorithm) من bidi-js فوق، والجزء ده
   بيقسّم النص لقطع بترتيب بصري محسوب ويرسم كل قطعة باتجاهها.
   --------------------------------------------------------------------------- */
(function(){
  'use strict';
  var factory=(typeof bidi_js==='function')?bidi_js:null,api=null;
  try{api=factory?factory():null}catch(e){api=null}
  function hi(c){return c>=0xD800&&c<=0xDBFF}
  function lo(c){return c>=0xDC00&&c<=0xDFFF}
  /* قطع النص بترتيب بصري من اليسار لليمين: [{t,rtl}] */
  function isoNums(t){
    var d='[0-9٠-٩۰-۹]', pc='[%٪]';
    var re=new RegExp('('+d+'+[.,:/×xX*+]'+d+'+|'+d+'+'+pc+')','g');
    return String(t).replace(re,function(m){return '\u2066'+m+'\u2069'});
  }
  function isNumChar(c){return (c>=48&&c<=57)||(c>=1632&&c<=1641)||(c>=1776&&c<=1785)}
  function numParts(tok){
    var parts=[],cur='',i,c;
    for(i=0;i<tok.length;i++){
      c=tok.charCodeAt(i);
      if(isNumChar(c)){cur+=tok.charAt(i)}
      else{if(cur){parts.push(cur);cur=''}parts.push(tok.charAt(i))}
    }
    if(cur)parts.push(cur);
    return parts;
  }
  var NUMRE=/[0-9٠-٩۰-۹]+[.,:/×xX*+][0-9٠-٩۰-۹]+/g;
  function numRanges(t){
    var out=[],m;NUMRE.lastIndex=0;
    while((m=NUMRE.exec(t))){out.push({a:m.index,b:m.index+m[0].length-1})}
    return out;
  }
  function split(s,base){
    s=isoNums(String(s==null?'':s));
    if(!api||!s)return [{t:s,rtl:true}];
    var lv,idx;
    try{lv=levels(s,base);if(!lv)return [{t:s,rtl:true}];idx=api.getReorderedIndices(s,lv)}catch(e){return [{t:s,rtl:true}]}
    var out=[],cur=null,i,ci,rtl;
    for(i=0;i<idx.length;i++){
      ci=idx[i];rtl=(lv.levels[ci]%2)===1;
      if(cur&&cur.rtl===rtl&&(rtl?ci===cur.a-1:ci===cur.b+1)){if(ci<cur.a)cur.a=ci;if(ci>cur.b)cur.b=ci}
      else{cur={rtl:rtl,a:ci,b:ci};out.push(cur)}
    }
    var nr=numRanges(s),k,j,q,parts,merged,hit,r0;
    for(k=0;k<nr.length;k++){
      merged=[];hit=false;
      for(j=0;j<out.length;j++){
        r0=out[j];
        if(r0.a>=nr[k].a&&r0.b<=nr[k].b){
          if(!hit){hit=true;parts=numParts(s.slice(nr[k].a,nr[k].b+1));
            for(q=0;q<parts.length;q++)merged.push({rtl:false,a:nr[k].a,b:nr[k].b,t:parts[q]});}
        } else merged.push(r0);
      }
      if(hit)out=merged;
    }
    for(i=0;i<out.length;i++)if(out[i].t==null)out[i].t=s.slice(out[i].a,out[i].b+1);
    for(i=0;i<out.length-1;i++){
      var a=out[i].t.charCodeAt(out[i].t.length-1),b=out[i+1].t.charCodeAt(0);
      if(hi(a)&&lo(b)){out[i].t+=out[i+1].t;out.splice(i+1,1);i--}
    }
    return out;
  }
  function levels(s,base){
    try{return api.getEmbeddingLevels(s,base||'rtl')}catch(e){return null}
  }
  function width(ctx,s){var rs=split(s),w=0,i;for(i=0;i<rs.length;i++){rs[i].w=ctx.measureText(rs[i].t).width;w+=rs[i].w}return w}
  /* رسم نص واحد بترتيب بصري. opt:{align:'center'|'left'|'right',fill,stroke,lineWidth,baseline} */
  function draw(ctx,s,x,y,opt){
    opt=opt||{};
    var rs=split(s),total=0,i,r,start,cur,align=opt.align||'center';
    for(i=0;i<rs.length;i++){rs[i].w=ctx.measureText(rs[i].t).width;total+=rs[i].w}
    start=align==='left'?x:(align==='right'?x-total:x-total/2);
    ctx.save();ctx.textAlign='left';ctx.textBaseline=opt.baseline||'middle';
    if(opt.stroke){
      ctx.lineJoin='round';ctx.strokeStyle=opt.stroke;ctx.lineWidth=opt.lineWidth||Math.max(1,total*.01);
      cur=start;
      for(i=0;i<rs.length;i++){r=rs[i];ctx.direction=r.rtl?'rtl':'ltr';ctx.strokeText(r.t,cur,y);cur+=r.w}
    }
    if(opt.fill)ctx.fillStyle=opt.fill;
    cur=start;
    for(i=0;i<rs.length;i++){r=rs[i];ctx.direction=r.rtl?'rtl':'ltr';ctx.fillText(r.t,cur,y);cur+=r.w}
    ctx.restore();
  }
  /* قطع الكلمة الواحدة باتجاهها الصح: مستويات الحرف بتتحسب للكلمة لوحدها،
     عشان رقم فيه علامة زي % أو × يترسم 50% و120×60 وميتقلبش 60×120. */
  function cleanMarks(x){var o='',i,c;for(i=0;i<x.length;i++){c=x.charCodeAt(i);if(c>=0x2066&&c<=0x2069)continue;o+=x.charAt(i)}return o}
  function wordSegs(ctx,w){
    var lv=null,idx=null,i,c,rtl;
    var nrw=numRanges(w),ps,sg;
    if(nrw.length===1&&nrw[0].a===0&&nrw[0].b===w.length-1){
      ps=numParts(w);sg=[];
      for(i=0;i<ps.length;i++)sg.push({t:ps[i],rtl:false,w:ctx.measureText(ps[i]).width});
      return sg;
    }
    var src=isoNums(w);
    if(api){try{lv=levels(src,'rtl');idx=lv?api.getReorderedIndices(src,lv):null}catch(e){lv=null;idx=null}}
    if(!idx||!idx.length)return [{t:w,rtl:true,w:ctx.measureText(w).width}];
    var out=[],cur=null;
    for(i=0;i<idx.length;i++){
      c=idx[i];rtl=(lv.levels[c]%2)===1;
      if(cur&&cur.rtl===rtl&&(rtl?c===cur.a-1:c===cur.b+1)){if(c<cur.a)cur.a=c;if(c>cur.b)cur.b=c}
      else{cur={rtl:rtl,a:c,b:c};out.push(cur)}
    }
    var segs=[],t;
    for(i=0;i<out.length;i++){
      t=cleanMarks(src.slice(out[i].a,out[i].b+1));
      if(!t)continue;
      segs.push({t:t,rtl:out[i].rtl,w:ctx.measureText(t).width});
    }
    if(!segs.length)segs=[{t:w,rtl:true,w:ctx.measureText(w).width}];
    return segs;
  }
  /* سطر واحد: مواقع بصرية + قطع كل كلمة. words: كلمات بالترتيب المنطقي */
  function lineWords(ctx,words){
    words=words||[];var n=words.length,i,c,p,wi;
    if(!n)return {total:0,items:[]};
    var sp=ctx.measureText(' ').width,line=words.join(' '),ranges=[],off=0;
    for(i=0;i<n;i++){ranges.push({wi:i,a:off,b:off+words[i].length-1});off+=words[i].length+1}
    var lv=null,idx=null;
    if(api){try{lv=levels(line,'rtl');idx=lv?api.getReorderedIndices(line,lv):null}catch(e){lv=null;idx=null}}
    var charWord=new Array(line.length);
    for(i=0;i<n;i++)for(c=ranges[i].a;c<=ranges[i].b;c++)charWord[c]=i;
    var order=[],seen={};
    if(idx)for(p=0;p<idx.length;p++){wi=charWord[idx[p]];if(wi!=null&&!seen[wi]){seen[wi]=1;order.push(wi)}}
    for(i=0;i<n;i++)if(!seen[i])order.push(i);
    var items=[],x=0;
    for(i=0;i<order.length;i++){
      wi=order[i];
      var segs,w=0;
      segs=wordSegs(ctx,words[wi]);
      for(p=0;p<segs.length;p++)w+=segs[p].w;
      items.push({wi:wi,x:x,w:w,segs:segs});
      x+=w+(i<order.length-1?sp:0);
    }
    return {total:x,items:items};
  }
  /* مفتاح إيقاف: WOLF_BIDI.setEnabled(false) بيرجع كل الرسم لسلوك direction القديم، والاختيار محفوظ */
  var off=false;
  try{off=localStorage.getItem('wolf_bidi')==='off'}catch(e){}
  function setEnabled(v){off=!v;try{localStorage.setItem('wolf_bidi',v?'on':'off')}catch(e){}}
  window.WOLF_BIDI={split:split,width:width,draw:draw,lineWords:lineWords,levels:levels,isoNums:isoNums,
    ok:function(){return !!api&&!off},enabled:function(){return !!api&&!off},setEnabled:setEnabled};
})();
