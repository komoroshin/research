(function(root){
'use strict';
const H3=root.H3, PL=H3.ProjectionLab, q=new URLSearchParams(location.search);
const sheet=new Image();sheet.src='assets/heroes/rider-turnaround-v1.webp';
const walkSheet=new Image();walkSheet.src='assets/heroes/rider-walk-v1.webp';
const seSheet=new Image();seSheet.src='assets/heroes/rider-walk-se-v1.webp';
const neSheet=new Image();neSheet.src='assets/heroes/rider-walk-ne-v1.webp';
const sSheet=new Image();sSheet.src='assets/heroes/rider-walk-s-v1.webp';
const nSheet=new Image();nSheet.src='assets/heroes/rider-walk-n-v1.webp';
const walkEnabled=()=>q.get('walk')==='1'||q.get('city')==='1';
// Atlas rectangles and manually estimated ground centres (mean of hoof positions).
const frames=[
 {r:[2,2,154,376],ax:77,ay:333},
 {r:[160,2,304,373],ax:141,ay:330},
 {r:[468,2,508,368],ax:228,ay:332},
 {r:[980,2,278,376],ax:135,ay:325},
 {r:[1262,2,167,373],ax:84,ay:332}
];
const size=Number(q.get('rscale')), k=[.10,.12,.145].includes(size)?size:q.get('city')==='1'?.145:.12;
const last=new WeakMap(), silhouettes=[];
function enabled(st,layer){return (q.get('rider')==='1'||(H3.CityLab&&H3.CityLab.active(st)))&&!layer&&!!(H3.GroveLab&&H3.GroveLab.active(st||{}));}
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
// Directional clip manifest: atlas, cell dimensions, scale, support anchors, frame order.
const full=[0,1,2,3,4,5,6,7];
const clips={
 0:{atlas:nSheet,cw:384,ch:384,scale:1.08,ax:192,ay:340,base:37,order:[0,1,2,3,4,5,6]},
 1:{atlas:neSheet,cw:362,ch:543,scale:.86,ax:165,ay:411,base:21,order:full},
 2:{atlas:walkSheet,cw:384,ch:384,scale:1.22,ax:[176.5,178,181,181,181,181,177,177],ay:312,base:5,order:[0,1,2,3,4,5,6]},
 3:{atlas:seSheet,cw:384,ch:384,scale:1.04,ax:[174,174,176,174,168,170,170,172],ay:328,base:13,order:full},
 4:{atlas:sSheet,cw:384,ch:384,scale:1.08,ax:192,ay:341,base:29,order:full}
};
function clipOf(dir){return clips[dir<=4?dir:8-dir];}
function walkAtlas(dir){return clipOf(dir)?.atlas||null;}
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
 const order=clipOf(dir).order;
 return order[Math.floor(distance/stride*order.length)%order.length];
}
function moveDuration(st,layer,h,speed){
 if(!speed)return 0;
 return enabled(st,layer)&&walkEnabled()&&!h.boat?(speed===2?350:700):(speed===2?45:90);
}
function geom(dir,frame=null){
 const c=clipOf(dir);
 if(frame!==null&&c){
   const sc=k*c.scale,f={r:[(frame%4)*c.cw,Math.floor(frame/4)*c.ch,c.cw,c.ch]};
   const anchor=v=>Array.isArray(v)?v[frame]:v;
   return {i:c.base+frame,f,flip:dir>4,w:c.cw*sc,h:c.ch*sc,ax:anchor(c.ax)*sc,ay:anchor(c.ay)*sc,walk:true,atlas:c.atlas};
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