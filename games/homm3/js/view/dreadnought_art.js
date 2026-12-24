(function(root){
'use strict';
const H3=root.H3, Sp=H3.Sprites, An=H3.Anim;
const base='assets/dreadnought/';
const clips={idle:[24,2400,true],walk:[24,1560,true],attack:[24,1200,false],hit:[14,700,false],defend:[20,1200,false],death:[32,2100,false],pulse:[24,1300,false]};
const images=Object.create(null), F=192, ax=91.25,ay=172;
function image(name){
  if(!images[name]){const im=new Image();im.src=base+name+'.webp';images[name]=im;}
  const im=images[name];return im.complete&&im.naturalWidth?im:null;
}
function ready(name){return !!image(name);}
function frame(ctx,name,progress,x,y,w,flip){
  const c=clips[name],im=image(name);if(!c||!im)return false;
  const n=Math.max(0,Math.min(c[0]-1,Math.floor(progress*c[0])));
  ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);
  ctx.imageSmoothingEnabled=true;ctx.drawImage(im,n%4*F,Math.floor(n/4)*F,F,F,-ax*w/F,-ay*w/F,w,w);ctx.restore();return true;
}
function drawBattle(ctx,u,p,x,y,w,ts,flip){
  let name='idle',progress=((ts%2400)+2400)%2400/2400;
  if(p.raster){name=p.raster.name;progress=Math.min(0.99999,Math.max(0,(ts-p.raster.start)/Math.max(1,p.raster.ms)));}
  else if(p.moving){name='walk';progress=(p.walkTime||0)%840/840;}
  else if(u.defended){name='defend';progress=0.99999;}
  if(frame(ctx,name,progress,x,y,w,flip))return true;
  return frame(ctx,'idle',0,x,y,w,flip);
}
function foundry(ctx,x,y){
  const im=image('foundry');if(!im)return false;
  const w=60,h=w*im.naturalHeight/im.naturalWidth;
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(im,x-w/2,y-h*0.93,w,h);ctx.restore();return true;
}
function preload(){for(const n of ['idle','walk','attack','hit','defend','death'])image(n);}
const oldDraw=An.draw,oldHas=Sp.has,oldImg=Sp.img,oldFit=Sp.drawFit;
An.draw=function(ctx,name,x,y,scale,flip,o,tint){
  if(name!=='dreadnought')return oldDraw.apply(this,arguments);
  const ts=o&&o.t||0;
  if(!frame(ctx,'idle',ts%2400/2400,x,y,40*(scale||1),flip))return oldDraw.call(this,ctx,'sentinel_automaton',x,y,scale,flip,o,tint);
};
Sp.has=function(name){return name==='dreadnought'||oldHas.apply(this,arguments);};
let portrait;
Sp.img=function(name,scale,cls){
  if(name!=='dreadnought')return oldImg.apply(this,arguments);
  const im=image('idle');if(!im)return oldImg.call(this,'sentinel_automaton',scale,cls);
  if(!portrait){const cv=document.createElement('canvas');cv.width=cv.height=F;cv.getContext('2d').drawImage(im,0,0,F,F,0,0,F,F);portrait=cv.toDataURL();}
  const w=32*(scale||2);
  return '<img class="vec '+(cls||'')+'" src="'+portrait+'" width="'+w+'" height="'+w+'" alt="Дредноут">';
};
Sp.drawFit=function(ctx,name,x,y,w,h,flip){
  if(name!=='dreadnought')return oldFit.apply(this,arguments);
  const z=Math.min(w,h);
  if(!frame(ctx,'idle',0,x+w/2,y+(h-z)/2+ay*z/F,z,flip))return oldFit.call(this,ctx,'sentinel_automaton',x,y,w,h,flip);
};
H3.DreadnoughtArt={clips,ready,drawBattle,foundry,preload};
})(window);