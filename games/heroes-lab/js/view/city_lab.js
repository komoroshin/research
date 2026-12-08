(function(root){
'use strict';
const H3=root.H3,NAME='Лаборатория: Вольные мастерские',T=32;
const variant=new URLSearchParams(location.search).get('cityart')==='2'?2:1;
const image=new Image();image.src='assets/towns/factory-city-v'+variant+'.webp';
// Image anchor at the outer end of the entry bridge. The city grows left and behind it.
const W=260,H=W*1024/1536,AX=variant===2?W*1145/1536-Math.SQRT1_2*16:W*1400/1536,AY=variant===2?H*815/1024+.42*16:H*940/1024;
const TX=12,TY=17,VX=14; // artwork origin vs exterior visiting tile
// Approximate ground plan, not the tall sprite silhouette. The standard town footprint is preserved.
const oldFootprint=[[-2,-1],[-1,-1],[0,-1],[1,-1],[-5,0],[-4,0],[-3,0],[-2,0],[-1,0],[0,0],[1,0],[-6,1],[-5,1],[-4,1],[-3,1],[-2,1],[-1,1],[-7,2],[-6,2],[-5,2],[-4,2],[-3,2],[-2,2],[-7,3],[-6,3],[-5,3],[-4,3],[-3,3],[-2,3],[-5,4],[-4,4]];
// Sample the projected moat perimeter in the new drawing, with the original engine's town cells included.
const newFootprint=[];
for(let dy=-9;dy<=5;dy++)for(let dx=-9;dx<=4;dx++){
 const px=(Math.SQRT1_2*(dx*32-dy*32+16)+AX)*1536/W;
 const py=(.42*(dx*32+dy*32-16)+AY)*1024/H;
 if(((px-765)/725)**2+((py-650)/310)**2<=1)newFootprint.push([dx,dy]);
}
for(const p of [[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0]])if(!newFootprint.some(([x,y])=>x===p[0]&&y===p[1]))newFootprint.push(p);
const footprint=variant===2?newFootprint.filter(([x,y])=>!(x===0&&y===1)&&!(x===1&&y===0)):oldFootprint;
// The gate opens along +x (screen southeast). Block the other neighbouring cells.
if(variant===2)for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
 if((x===1&&y===0)||(x===0&&y===1))continue;
 if(!footprint.some(p=>p[0]===x&&p[1]===y))footprint.push([x,y]);
}
const keys=new Set(footprint.map(([dx,dy])=>(TX+dx)+','+(TY+dy)));
const blocked=new Set(keys);
if(variant===2){blocked.add((TX+1)+','+TY);blocked.add(TX+','+(TY+1));blocked.delete(VX+','+TY);}
const plant=(i,x,y,w,c=[],flip=false)=>({i,x,y,w,c,flip});
const layout=[plant(2,4,19,108,[[0,0],[0,-1]],true),plant(1,6,23,82,[[0,0]]),plant(0,10,23,72,[[0,0]],true),plant(0,15,16,72,[[0,0]]),plant(3,14,20,28),plant(4,11,22,26),plant(3,8,22,30),plant(5,16,21,54,[[0,0]],true),plant(4,14,16,26)];
const naturalKeys=new Set(layout.flatMap(o=>o.c.map(([dx,dy])=>(o.x+dx)+','+(o.y+dy))));
function active(st){return st?.settings?.mapData?.name===NAME;}
function claimed(x,y){return blocked.has(x+','+y)||naturalKeys.has(x+','+y);}
function owns(st,o){return active(st)&&o&&o.type==='town'&&!o.z&&(o.x===TX||o.x===VX)&&o.y===TY&&st.towns[o.townId]?.faction==='factory';}
function modern(st){return variant===2&&active(st);}
function exterior(st){return modern(st)&&st.settings.mapData.objects.some(o=>o.type==='town'&&o.faction==='factory'&&o.x===VX&&o.y===TY);}
function outsideTown(st,o){return exterior(st)&&owns(st,o)&&o.x===VX;}
// The gate and the first bridge cell are a narrow corridor. The second
// cell is the outer landing: only there can the traveler turn freely.
function stepAllowed(st,z,fx,fy,tx,ty){
 if(z||!modern(st)||exterior(st))return true;
 const corridor=(x,y)=>y===TY&&(x===TX||x===TX+1);
 if(!corridor(fx,fy)&&!corridor(tx,ty))return true;
 return fy===TY&&ty===TY&&Math.abs(tx-fx)===1&&Math.min(fx,tx)>=TX&&Math.max(fx,tx)<=TX+2;
}
function ready(){return image.complete&&image.naturalWidth>0;}
function makeMap(){
 const d=H3.GroveLab.makeMap(),l=d.levels[0],I=H3.Rules.TERRAIN_INDEX;
 d.name=NAME;d.desc='Вольные мастерские: первый монументальный город. Посетите город, пройдите вдоль стен и доберитесь до фабрики дредноутов.';
 const town=d.objects.find(o=>o.type==='town'&&o.owner===0);town.x=variant===2?VX:TX;town.y=TY;town.name='Вольные мастерские';
 const dwell=d.objects.find(o=>o.type==='dwelling');dwell.x=16;dwell.y=18;
 const res=d.objects.find(o=>o.type==='resource');res.x=14;res.y=19;
 const places=[[19,17],[20,21],[24,18]];d.objects.filter(o=>o.type==='monster').forEach((o,i)=>{[o.x,o.y]=places[i];});
 l.road.fill(0);
 for(const key of blocked){const [x,y]=key.split(',').map(Number);l.obs[y*d.w+x]=2;l.terrain[y*d.w+x]=I.grass;}
 if(variant===2){l.obs[TY*d.w+VX]=0;l.obs[(TY+1)*d.w+VX]=0;}
 for(const o of layout)for(const [dx,dy] of o.c)l.obs[(o.y+dy)*d.w+o.x+dx]=2;
 for(const [x,y] of (variant===2?[[14,17],[15,17],[16,18],[17,18],[18,18],[19,19],[20,19],[21,19],[22,19],[23,19],[24,19]]:[[12,18],[13,18],[14,18],[15,18],[16,18],[17,18],[18,18],[19,19],[20,19],[21,19],[22,19],[23,19],[24,19],[12,19],[12,20],[12,21],[13,22],[14,22],[15,22]]))if(!claimed(x,y))l.road[y*d.w+x]=1;
 return d;
}
function geom(o){const shift=variant===2&&o.x===VX?VX-TX:0;return {x:o.x*T+16,y:o.y*T+32,ax:AX+shift*T*Math.SQRT1_2,ay:AY+shift*T*.42};}
// Depth belongs to the architecture, not the exterior tile used by the game logic.
function depthAnchor(o){return [(variant===2?TX:o.x)*T+16,o.y*T+30];}
// The external dirt apron and its low border rocks belong to the ground
// pass. Keep the bridge, gate, walls and all tall architecture in the sprite.
// Coordinates in the original 1536 x 1024 atlas. Both passes use the same
// polygon, so their geometry cannot drift apart when the camera zooms.
const apron=[[1080,927],[1208,928],[1357,898],[1422,873],[1536,868],[1536,1024],[1080,1024]];
function apronPath(ctx,g){
 for(let i=0;i<apron.length;i++){const [u,v]=apron[i],x=g.x-g.ax+u*W/1536,y=g.y-g.ay+v*H/1024;if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
 ctx.closePath();
}
function hasGround(st,o){return variant===2&&owns(st,o)&&ready();}
function drawGround(ctx,st,o,m){
 if(!hasGround(st,o))return false;
 const g=geom(o);
 ctx.save();H3.ProjectionLab.upright(ctx,m,g.x,g.y);
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.beginPath();apronPath(ctx,g);ctx.clip();
 ctx.drawImage(image,g.x-g.ax,g.y-g.ay,W,H);ctx.restore();return true;
}
let silhouette=null;
function shadow(ctx,o,day,m){
 if(!ready())return;
 const {x,y,ax,ay}=geom(o),sun=H3.Terrain.sun(day);
 ctx.save();H3.ProjectionLab.upright(ctx,m,x,y);
 // A broad, soft contact shadow under the visible city base, not its bounding rectangle.
 ctx.save();ctx.translate(x-AX*.47-(ax-AX),y-(variant===2?32:23)-(ay-AY));ctx.scale(1,variant===2?.52:.38);
 const rad=W*.46,g=ctx.createRadialGradient(0,0,0,0,0,rad);
 g.addColorStop(0,'rgba(49,39,35,.49)');g.addColorStop(.7,'rgba(49,39,35,.23)');g.addColorStop(1,'rgba(49,39,35,0)');
 ctx.fillStyle=g;ctx.fillRect(-rad,-rad,2*rad,2*rad);ctx.restore();
 if(sun){
   if(!silhouette){silhouette=document.createElement('canvas');silhouette.width=768;silhouette.height=512;const c=silhouette.getContext('2d');c.drawImage(image,0,0,768,512);c.globalCompositeOperation='source-in';c.fillStyle='#41343a';c.fillRect(0,0,768,512);}
   ctx.save();ctx.translate(x,y);ctx.transform(1,0,-sun.dx*.32,sun.k*.36,0,0);ctx.globalAlpha=sun.a*.44;ctx.drawImage(silhouette,-ax,-ay,W,H);ctx.restore();
 }
 ctx.restore();
}
function draw(ctx,st,o){
 if(!ready())return false;
 const g=geom(o),{x,y,ax,ay}=g;ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.save();
 if(hasGround(st,o)){ctx.beginPath();ctx.rect(x-ax-1,y-ay-1,W+2,H+2);apronPath(ctx,g);ctx.clip('evenodd');}
 ctx.drawImage(image,x-ax,y-ay,W,H);
 ctx.restore();
 const tw=st.towns[o.townId],color=tw.owner>=0?st.players[tw.owner].color:'#999';
 // A small banner on the gate, rather than a giant old sprite flag on the roof.
 ctx.translate(x-(variant===2?29:36)-(ax-AX),y-(variant===2?38:27)-(ay-AY));ctx.strokeStyle='#67523f';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,8);ctx.lineTo(0,-8);ctx.stroke();ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(8,-6);ctx.lineTo(8,0);ctx.lineTo(0,-2);ctx.closePath();ctx.fill();
 ctx.restore();return true;
}
function target(st,x,y){
 if(!active(st)||!(exterior(st)?blocked:keys).has(x+','+y))return null;
 return [exterior(st)?VX:TX,TY];
}
function focus(){return variant===2?[TX-3,TY]:[TX-3,TY+1];}
H3.CityLab={depthAnchor,hasGround,drawGround,exterior,outsideTown,stepAllowed,modern,active,claimed,owns,ready,makeMap,shadow,draw,target,focus,layout,footprint};
})(window);