(function(root){
'use strict';
const H3=root.H3,NAME='Лаборатория: роща и фабрика',TILE=32;
const rects=[[79,45,354,422],[584,24,367,463],[1044,12,472,487],[136,667,240,202],[660,627,216,281],[1110,640,340,255]];
const sheet=new Image();sheet.src='assets/terrain/vegetation-v1.webp';
const plant=(i,x,y,w,c=[],flip=false)=>({i,x,y,w,c,flip});
const rock=(i,x,y,w,c)=>({i,x,y,w,c,rock:true});
const layout=[
 rock(3,10,3,118,[[-1,0],[0,0],[1,0]]),rock(1,13,5,85,[[0,0],[1,0]]),
 rock(0,7,3,40,[[0,0]]),rock(7,12,10,72,[[0,0],[1,0]]),
 plant(2,2,5,108,[[0,0],[1,0],[0,-1],[1,-1]]),
 plant(2,2,9,115,[[0,0],[1,0],[0,-1],[1,-1]],true),
 plant(1,3,7,76,[[0,0]]),plant(0,7,5,72,[[0,0]]),
 plant(0,5,11,77,[[0,0]],true),plant(1,3,13,82,[[0,0]]),
 plant(2,5,15,114,[[0,0],[1,0],[0,-1],[1,-1]]),
 plant(5,4,9,58,[[0,0]]),plant(5,8,12,54,[[0,0]],true),
 plant(3,4,4,28),plant(4,4,7,26),plant(3,6,6,24,[],true),
 plant(4,7,9,24),plant(3,10,7,23),plant(4,9,10,25,[],true),
 plant(3,4,12,32),plant(4,6,12,26),plant(3,9,4,26),plant(3,10,11,25),
 plant(0,10,13,69,[[0,0]],true),rock(2,15,7,46,[[0,0]])
];
const q=Number(new URLSearchParams(location.search).get('flora')),scale=[0.8,1,1.25].includes(q)?q:1;
const keys=new Set(layout.flatMap(o=>o.c.map(([dx,dy])=>(o.x+dx)+','+(o.y+dy))));
const claimed=(x,y)=>keys.has(x+','+y);
function active(st){return !!(st.settings&&st.settings.mapData&&st.settings.mapData.name===NAME);}
function makeMap(){
 const d=H3.DreadnoughtPilot.makeMap(),I=H3.Rules.TERRAIN_INDEX;
 d.name=NAME;d.desc='Рисованная долина: роща, скальный проход и фабрика. Исследуйте дорогу и перекрытия объектов.';
 const l=d.levels[0];
 for(let y=0;y<d.h;y++)for(let x=0;x<d.w;x++){
 const forest=4.2+1.6*Math.sin(y*.35)+.5*Math.cos(y*.91);
 const ridge=11+1.9*Math.sin(y*.44);
 const kind=x<forest?'dirt':x>ridge?'rough':x>9+1.4*Math.cos(y*.38)?'sand':'grass';
 l.terrain[y*d.w+x]=I[kind];
 }
 for(const o of layout)for(const [dx,dy] of o.c)l.obs[(o.y+dy)*d.w+o.x+dx]=2;
 for(const [x,y] of [[5,6],[5,7],[6,7],[7,7],[8,7],[8,8],[9,8],[10,8],[11,8],[12,8],[13,8],[14,9],[15,10],[16,10],[17,11]])if(!claimed(x,y))l.road[y*d.w+x]=1;
 return d;
}
function collect(items,m,vis,x0,y0,x1,y1){
 for(const o of layout){
 if(o.x<x0-5||o.x>x1+5||o.y<y0-1||o.y>y1+7)continue;
 if(!vis[o.y*m.w+o.x]&&!o.c.some(([dx,dy])=>vis[(o.y+dy)*m.w+o.x+dx]))continue;
 if(o.rock)items.push({y:o.y+0.005,x:o.x,relief:o});
 else items.push({y:o.y+0.005,x:o.x,grove:o});
 }
}
function geom(o){const r=rects[o.i],w=o.w*scale,h=w*r[3]/r[2];return {r,w,h,x:o.x*TILE+16,y:o.y*TILE+30};}
function shadow(ctx,o){
 const {w,x,y}=geom(o),r=w*(o.i<3?.34:.32);ctx.save();ctx.translate(x-r*.5,y-2);ctx.scale(1,.32);
 const g=ctx.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'rgba(49,39,35,.44)');g.addColorStop(.6,'rgba(49,39,35,.22)');g.addColorStop(1,'rgba(49,39,35,0)');
 ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();
}
function draw(ctx,o){
 if(!sheet.complete||!sheet.naturalWidth)return;const {r,w,h,x,y}=geom(o);
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(x,y);if(o.flip)ctx.scale(-1,1);
 ctx.drawImage(sheet,...r,-w/2,-h,w,h);ctx.restore();
}
H3.GroveLab={active,claimed,makeMap,collect,draw,shadow,layout};
})(window);