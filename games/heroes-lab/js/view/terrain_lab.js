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
function active(state){return state.settings&&state.settings.mapData&&(state.settings.mapData.name===NAME || (H3.ReliefLab && H3.ReliefLab.active(state)));}
function paint(ctx,map,x0,y0,n){
  if(!loaded)return false;
  const T=H3.Rules.TERRAINS;
  ctx.save();ctx.imageSmoothingEnabled=true;
  for(let y=y0;y<Math.min(map.h,y0+n);y++)for(let x=x0;x<Math.min(map.w,x0+n);x++){
    const cv=surfaces[T[map.terrain[y*map.w+x]]];if(!cv)continue;
    ctx.drawImage(cv,(x*TILE%period)*2,(y*TILE%period)*2,TILE*2,TILE*2,x*TILE,y*TILE,TILE,TILE);
  }
  ctx.restore();return true;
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