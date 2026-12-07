(function(root){
'use strict';
const H3=root.H3, PL=H3.ProjectionLab, q=new URLSearchParams(location.search);
const sheet=new Image();sheet.src='assets/heroes/rider-turnaround-v1.webp';
const walkSheet=new Image();walkSheet.src='assets/heroes/rider-walk-v1.webp';
const seSheet=new Image();seSheet.src='assets/heroes/rider-walk-se-v1.webp';
const neSheet=new Image();neSheet.src='assets/heroes/rider-walk-ne-v1.webp';
const walkEnabled=()=>q.get('walk')==='1';
// Atlas rectangles and manually estimated ground centres (mean of hoof positions).
const frames=[
 {r:[2,2,154,376],ax:77,ay:333},
 {r:[160,2,304,373],ax:141,ay:330},
 {r:[468,2,508,368],ax:228,ay:332},
 {r:[980,2,278,376],ax:135,ay:325},
 {r:[1262,2,167,373],ax:84,ay:332}
];
const size=Number(q.get('rscale')), k=[.10,.12,.145].includes(size)?size:.12;
const last=new WeakMap(), silhouettes=[];
function enabled(st,layer){return q.get('rider')==='1'&&!layer&&!!(H3.GroveLab&&H3.GroveLab.active(st||{}));}
function ready(){return sheet.complete&&sheet.naturalWidth>0;}
function active(st,layer,h){return enabled(st,layer)&&!h.boat&&ready();}
function direction(m,dx,dy){
 const [x,y]=PL.point(m,dx,dy);
 return ((Math.round(Math.atan2(x,-y)/(Math.PI/4))%8)+8)%8;
}
function remember(h,origin,steps){
 if(!steps.length)return;
 const b=steps[steps.length-1],a=steps.length>1?steps[steps.length-2]:origin;
 if(b[0]!==a[0]||b[1]!==a[1])last.set(h,[b[0]-a[0],b[1]-a[1]]);
}
function facing(h,a,m){
 if(a&&a.hero.id===h.id&&a.steps.length){
 const i=Math.min(a.i,a.steps.length-1),from=i===0?a.origin:a.steps[i-1],to=a.steps[i];
 if(from&&(to[0]!==from[0]||to[1]!==from[1]))return direction(m,to[0]-from[0],to[1]-from[1]);
 }
 const v=last.get(h);return v?direction(m,...v):h.facing==='l'?5:3;
}
// The last drawn pose closely duplicates the first; omit it at the seam.
const walkOrder=[0,1,2,3,4,5,6], headX=[176.5,178,181,181,181,181,177,177];
const seOrder=[0,1,2,3,4,5,6,7];
// Ground anchors: approximate centre of the animal's support polygon, not the lowest swinging hoof.
const seX=[174,174,176,174,168,170,170,172],seY=[328,328,328,328,328,328,328,328];
const neX=[165,165,165,165,165,165,165,165],neY=[411,411,411,411,411,411,411,411];
function walkAtlas(dir){return dir===2||dir===6?walkSheet:dir===3||dir===5?seSheet:dir===1||dir===7?neSheet:null;}
function walkFrame(h,a,m,dir){
 const atlas=walkAtlas(dir);
 if(!walkEnabled()||!atlas||!atlas.complete||!atlas.naturalWidth||!a||a.hero.id!==h.id||!a.steps.length)return null;
 let distance=0;
 const i=Math.min(a.i,a.steps.length-1);
 for(let j=0;j<=i;j++){
   const from=j?a.steps[j-1]:a.origin,to=a.steps[j];if(!from)continue;
   const d=PL.point(m,(to[0]-from[0])*32,(to[1]-from[1])*32);
   distance+=Math.hypot(...d)*(j<i?1:Math.max(0,Math.min(1,a.t/a.dur)));
 }
 const stride=32*(k/.145);
 const order=dir===2||dir===6?walkOrder:seOrder;
 return order[Math.floor(distance/stride*order.length)%order.length];
}
function moveDuration(st,layer,h,speed){
 if(!speed)return 0;
 return enabled(st,layer)&&walkEnabled()&&!h.boat?(speed===2?350:700):(speed===2?45:90);
}
function geom(dir,frame=null){
 if(frame!==null&&(dir===1||dir===7)){
   const sc=k*.86,f={r:[(frame%4)*362,Math.floor(frame/4)*543,362,543]};
   return {i:21+frame,f,flip:dir===7,w:362*sc,h:543*sc,ax:neX[frame]*sc,ay:neY[frame]*sc,walk:true,atlas:neSheet};
 }
 if(frame!==null&&(dir===3||dir===5)){
   const sc=k*1.04,f={r:[(frame%4)*384,Math.floor(frame/4)*384,384,384]};
   return {i:13+frame,f,flip:dir===5,w:384*sc,h:384*sc,ax:seX[frame]*sc,ay:seY[frame]*sc,walk:true,atlas:seSheet};
 }
 if(frame!==null&&(dir===2||dir===6)){
   const sc=k*1.22,f={r:[(frame%4)*384,Math.floor(frame/4)*384,384,384]};
   return {i:5+frame,f,flip:dir===6,w:384*sc,h:384*sc,ax:headX[frame]*sc,ay:312*sc,walk:true};
 }
 const i=dir<=4?dir:8-dir, f=frames[i];return {i,f,flip:dir>4,w:f.r[2]*k,h:f.r[3]*k,ax:f.ax*k,ay:f.ay*k};
}
function sil(g){
 const i=g.i;if(silhouettes[i])return silhouettes[i];
 const f=g.f,c=document.createElement('canvas');c.width=f.r[2];c.height=f.r[3];
 const p=c.getContext('2d');p.drawImage(g.atlas||(g.walk?walkSheet:sheet),...f.r,0,0,c.width,c.height);p.globalCompositeOperation='source-in';p.fillStyle='#41343a';p.fillRect(0,0,c.width,c.height);return silhouettes[i]=c;
}
function shadow(ctx,x,y,dir,day,m,frame=null){
 const g=geom(dir,frame),sun=H3.Terrain.sun(day);
 ctx.save();PL.upright(ctx,m,x,y);
 const rx=Math.max(9,g.w*.32),ry=5;
 ctx.save();ctx.translate(x,y);ctx.scale(1,ry/rx);
 const grad=ctx.createRadialGradient(0,0,0,0,0,rx);grad.addColorStop(0,'rgba(49,39,35,.48)');grad.addColorStop(1,'rgba(49,39,35,0)');
 ctx.fillStyle=grad;ctx.fillRect(-rx,-rx,rx*2,rx*2);ctx.restore();
 if(sun){ctx.save();ctx.translate(x,y);ctx.transform(1,0,-sun.dx*.55,sun.k*.55,0,0);ctx.globalAlpha=sun.a*.9;if(g.flip)ctx.scale(-1,1);ctx.drawImage(sil(g),-g.ax,-g.ay,g.w,g.h);ctx.restore();}
 ctx.restore();
}
function draw(ctx,x,y,dir,color,frame=null){
 const g=geom(dir,frame);ctx.save();ctx.translate(x,y);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 if(g.flip)ctx.scale(-1,1);
 ctx.drawImage(g.atlas||(g.walk?walkSheet:sheet),...g.f.r,-g.ax,-g.ay,g.w,g.h);ctx.restore();
 // Small ownership mark, separate from the character illustration.
 ctx.save();ctx.fillStyle=color;ctx.strokeStyle='#4b3b2b';ctx.lineWidth=.7;ctx.beginPath();ctx.arc(x,y+5,2.1,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();
}
H3.RiderLab={enabled,active,direction,remember,facing,geom,shadow,draw,walkFrame,moveDuration};
})(window);