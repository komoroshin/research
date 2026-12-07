(function(root){
'use strict';
const H3=root.H3, NAME='Лаборатория: новая земля', TILE=32;
const sizes=[96,128,192], choice=Number(new URLSearchParams(location.search).get('tex'));
const span=sizes.includes(choice)?choice:128, period=span*2, px=span*2;
const sheet=new Image(), surfaces=Object.create(null);
let loaded=false;
sheet.onload=()=>{
  ['grass','sand','rough','dirt'].forEach((name,i)=>{
    const cv=document.createElement('canvas');cv.width=cv.height=px*2;
    const c=cv.getContext('2d');c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    for(let y=0;y<2;y++)for(let x=0;x<2;x++){
      c.save();c.translate((x+(x%2))*px,(y+(y%2))*px);c.scale(x?-1:1,y?-1:1);
      c.drawImage(sheet,(i%2)*512,Math.floor(i/2)*512,512,512,0,0,px,px);c.restore();
    }
    surfaces[name]=cv;
  });
  loaded=true;
};
sheet.src='assets/terrain/terrain-v2.webp';
function active(state){return state.settings&&state.settings.mapData&&(state.settings.mapData.name===NAME || (H3.ReliefLab && H3.ReliefLab.active(state)) || (H3.GroveLab && H3.GroveLab.active(state)));}
function paint(ctx,map,x0,y0,n,smooth){
  if(!loaded)return false;
  const T=H3.Rules.TERRAINS;
  if(smooth) return paintSmooth(ctx,map,x0,y0,n);
  ctx.save();ctx.imageSmoothingEnabled=true;
  for(let y=y0;y<Math.min(map.h,y0+n);y++)for(let x=x0;x<Math.min(map.w,x0+n);x++){
    const cv=surfaces[T[map.terrain[y*map.w+x]]];if(!cv)continue;
    ctx.drawImage(cv,(x*TILE%period)*2,(y*TILE%period)*2,TILE*2,TILE*2,x*TILE,y*TILE,TILE,TILE);
  }
  ctx.restore();return true;
}
// Feathered, world-anchored material weights, only for the grove experiment.
let pixels=null;
function paintSmooth(ctx,map,x0,y0,n){
 const T=H3.Rules.TERRAINS, W=n*TILE, D=W*2, ox=x0*TILE,oy=y0*TILE;
 if(!pixels){pixels={};for(const k in surfaces){const cv=surfaces[k];pixels[k]=cv.getContext('2d').getImageData(0,0,cv.width,cv.height);}}
 const cv=document.createElement('canvas');cv.width=cv.height=D;const c=cv.getContext('2d'), out=c.createImageData(D,D), a=out.data;
 const at=(x,y)=>T[map.terrain[Math.max(0,Math.min(map.h-1,y))*map.w+Math.max(0,Math.min(map.w-1,x))]];
 const clamp=v=>Math.max(0,Math.min(1,v)), smoothstep=v=>{v=clamp(v);return v*v*(3-2*v)};
 for(let y=0;y<D;y++)for(let x=0;x<D;x++){
   const wx=ox+x/2,wy=oy+y/2;
   const fx=(wx+3*Math.sin(wy*.19)+2*Math.sin((wx+wy)*.31))/TILE-.5,fy=(wy+3*Math.sin(wx*.17)+2*Math.cos((wx-wy)*.27))/TILE-.5;
   const tx=Math.floor(fx),ty=Math.floor(fy),u=smoothstep(fx-tx),v=smoothstep(fy-ty);
   const p0=pixels[at(tx,ty)]||pixels.grass,p1=pixels[at(tx+1,ty)]||pixels.grass,p2=pixels[at(tx,ty+1)]||pixels.grass,p3=pixels[at(tx+1,ty+1)]||pixels.grass;
   const k=((Math.floor(wy*2)%p0.width)*p0.width+(Math.floor(wx*2)%p0.width))*4,i=(y*D+x)*4;
   if(p0===p1&&p0===p2&&p0===p3){a[i]=p0.data[k];a[i+1]=p0.data[k+1];a[i+2]=p0.data[k+2];}
   else for(let j=0;j<3;j++)a[i+j]=(p0.data[k+j]*(1-u)+p1.data[k+j]*u)*(1-v)+(p2.data[k+j]*(1-u)+p3.data[k+j]*u)*v;
   a[i+3]=255;
 }
 c.putImageData(out,0,0);ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(cv,ox,oy,W,W);ctx.restore();return true;
}
function makeMap(){
  const d=H3.DreadnoughtPilot.makeMap(), I=H3.Rules.TERRAIN_INDEX;
  d.name=NAME;d.desc='Четыре экспериментальных рисованных материала. Сравните масштаб, стыки, читаемость и совместимость с объектами.';
  const l=d.levels[0];
  for(let y=0;y<d.h;y++)for(let x=0;x<d.w;x++){
    const edgeX=7+Math.round(Math.sin(y*0.49)*1.3),edgeY=7+Math.round(Math.sin(x*0.43)*1.3);
    const kind=y<edgeY?(x<edgeX?'grass':'sand'):(x<edgeX?'dirt':'rough');
    l.terrain[y*d.w+x]=I[kind];
  }
  return d;
}
H3.TerrainLab={active,paint,makeMap,ready:()=>loaded,span};
})(window);