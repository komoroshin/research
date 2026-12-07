(function(root){
'use strict';
const H3=root.H3, NAME='Лаборатория: рельеф', TILE=32;
const rects=[[21,208,261,207],[321,132,360,312],[708,34,252,440],[1004,101,517,363],[10,594,299,317],[339,578,331,308],[695,582,446,339],[1160,584,364,322]];
// x/y is the ground anchor. Footprints are independent from art bounds.
const layout=[
 {i:0,x:3,y:7,w:46,c:[[0,0]]},
 {i:1,x:8,y:4,w:74,c:[[-1,0],[0,0]]},
 {i:2,x:11,y:5,w:53,c:[[0,0]]},
 {i:3,x:12,y:8,w:130,c:[[-1,0],[0,0],[1,0]]},
 {i:4,x:3,y:11,w:76,c:[[0,0],[1,0]]},
 {i:5,x:10,y:12,w:82,c:[[-1,0],[0,0]]},
 {i:6,x:6,y:15,w:110,c:[[-1,0],[1,0]]},
 {i:7,x:14,y:14,w:86,c:[[0,0],[1,0]]}
];
const q=Number(new URLSearchParams(location.search).get('rock'));
const scale=[0.8,1,1.3].includes(q)?q:1;
const sheet=new Image();sheet.src='assets/terrain/relief-v1.webp';
const keys=new Set(layout.flatMap(o=>o.c.map(([dx,dy])=>(o.x+dx)+','+(o.y+dy))));
const claimed=(x,y)=>keys.has(x+','+y);
function active(st){return !!(st.settings&&st.settings.mapData&&st.settings.mapData.name===NAME);}
function makeMap(){
 const d=H3.TerrainLab.makeMap();d.name=NAME;d.desc='Проверка рисованного рельефа: восемь форм, различная высота, отдельные основания и сортировка глубины.';
 const l=d.levels[0];
 for(const o of layout)for(const [dx,dy] of o.c){const x=o.x+dx,y=o.y+dy;l.obs[y*d.w+x]=2;}
 return d;
}
function collect(items,m,vis,x0,y0,x1,y1){
 for(const o of layout){
  if(o.x<x0-4||o.x>x1+4||o.y<y0-1||o.y>y1+6)continue;
  if(!o.c.some(([dx,dy])=>vis[(o.y+dy)*m.w+o.x+dx]))continue;
  items.push({y:o.y+0.005,x:o.x,relief:o});
 }
}
function geom(o){const r=rects[o.i],w=o.w*scale,h=w*r[3]/r[2];return {r,w,h,x:o.x*TILE+16,y:o.y*TILE+30};}
function shadow(ctx,o,day){
 const {w,x,y}=geom(o);ctx.save();ctx.translate(x-0.18*w,y+1);ctx.scale(1,0.27);
 const g=ctx.createRadialGradient(0,0,1,0,0,w*0.52);g.addColorStop(0,'rgba(48,38,53,0.30)');g.addColorStop(1,'rgba(48,38,53,0)');
 ctx.fillStyle=g;ctx.fillRect(-w*0.55,-w*0.55,w*1.1,w*1.1);ctx.restore();
}
function draw(ctx,o){
 if(!sheet.complete||!sheet.naturalWidth)return;
 const {r,w,h,x,y}=geom(o);ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.drawImage(sheet,r[0],r[1],r[2],r[3],x-w/2,y-h,w,h);ctx.restore();
}
H3.ReliefLab={active,claimed,makeMap,collect,draw,shadow,layout};
})(window);