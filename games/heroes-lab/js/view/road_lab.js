/* Procedural dirt roads: geometry follows the existing road graph; all noise
   is world-anchored. Render only into the cached terrain chunk, below objects. */
(function(root){
'use strict';
const H3=root.H3,T=32;
const mode=new URLSearchParams(location.search).get('roadart');
const active=(st,z)=>!z&&mode!=='old'&&!!H3.GroveLab?.active(st);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function hash(x,y,s){let h=(Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,144665))|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
function noise(x,y,s){const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);return (hash(i,j,s)*(1-u)+hash(i+1,j,s)*u)*(1-v)+(hash(i,j+1,s)*(1-u)+hash(i+1,j+1,s)*u)*v;}
const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
function segments(map,ox,oy,w,h){
 const at=(x,y)=>x>=0&&y>=0&&x<map.w&&y<map.h&&!!map.road[y*map.w+x];
 const out=[];
 const line=(a,b,j)=>out.push([a[0],a[1],b[0],b[1],j]);
 for(let y=Math.max(0,Math.floor(oy/T)-2);y<=Math.min(map.h-1,Math.ceil((oy+h)/T)+2);y++)
 for(let x=Math.max(0,Math.floor(ox/T)-2);x<=Math.min(map.w-1,Math.ceil((ox+w)/T)+2);x++){
  if(!at(x,y))continue;
  const c=[x*T+16,y*T+16],ns=dirs.filter(([dx,dy])=>at(x+dx,y+dy)&&!(dx&&dy&&(at(x+dx,y)||at(x,y+dy))));
  const ends=ns.map(([dx,dy])=>[c[0]+dx*T/2,c[1]+dy*T/2]);
  if(ends.length===2){
   const [a,b]=ends;let prev=a;
   // Quadratic between edge midpoints, tangent-continuous with neighbours.
   // Preserve the straight section longer, rounding only the corner.
   const ctrl=c;
   for(let i=1;i<=16;i++){const t=i/16,u=1-t,p=[u*u*a[0]+2*u*t*ctrl[0]+t*t*b[0],u*u*a[1]+2*u*t*ctrl[1]+t*t*b[1]];line(prev,p,0);prev=p;}
  }else if(ends.length){for(const p of ends)line(c,p,ends.length>2?1:0);}
  else line(c,c,1);
 }
 return out;
}
function raster(map,ox,oy,w,h,rs,seed,season,tAt){
 const seg=segments(map,ox,oy,w,h);if(!seg.length)return null;
 const W=w*rs,H=h*rs,dist=new Float32Array(W*H).fill(10000),junction=new Uint8Array(W*H);
 for(const [ax,ay,bx,by,j] of seg){
  const x0=clamp(Math.floor((Math.min(ax,bx)-12-ox)*rs),0,W-1),x1=clamp(Math.ceil((Math.max(ax,bx)+12-ox)*rs),0,W-1);
  const y0=clamp(Math.floor((Math.min(ay,by)-12-oy)*rs),0,H-1),y1=clamp(Math.ceil((Math.max(ay,by)+12-oy)*rs),0,H-1);
  const dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const px=ox+(x+.5)/rs-ax,py=oy+(y+.5)/rs-ay,t=len?clamp((px*dx+py*dy)/len,0,1):0;
   const d=(px-t*dx)**2+(py-t*dy)**2,k=y*W+x;
   if(d<dist[k]){dist[k]=d;junction[k]=j;}
  }
 }
 const out=new Uint8ClampedArray(W*H*4);
 // Warm, worn soil; small variations from the terrain underneath.
 const colors={grass:[194,158,112],dirt:[177,139,105],sand:[216,169,123],rough:[189,150,133],snow:[185,169,151],swamp:[161,138,101],lava:[154,112,89],subter:[163,136,127]};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=y*W+x;if(dist[k]>121)continue;
  const wx=ox+(x+.5)/rs,wy=oy+(y+.5)/rs,d=Math.sqrt(dist[k]);
  const broad=noise(wx/21,wy/21,seed+31),edge=noise(wx/3.6,wy/3.6,seed+32),fine=noise(wx/1.1,wy/1.1,seed+33);
  const radius=6.4+(broad-.5)*2.1+(edge-.5)*1.6;
  const cover=(1-smooth(radius-2.1,radius+2.5,d));if(cover<=0)continue;
  const coarse=noise(wx/7,wy/7,seed+34),grain=hash(Math.floor(wx*2),Math.floor(wy*2),seed+35);
  const rut=junction[k]?0:Math.exp(-((d-2.65)**2)/.72)*(0.58+coarse*.42);
  const pebble=noise(wx/.95,wy/.95,seed+36);
  const stone=pebble>.82?(pebble-.82)*130:pebble<.15?-12:0;
  let tone=(coarse-.5)*20+(fine-.5)*17+(grain-.5)*9+stone-12*rut;
  const base=colors[tAt(Math.floor(wx/T),Math.floor(wy/T))]||colors.dirt;
  const snow=season.snow||0,wet=season.wet||0,packed=snow*.44*(1-rut*.6);
  const i=k*4;
  for(let c=0;c<3;c++)out[i+c]=(base[c]+tone-14*wet)*(1-packed)+[234,235,229][c]*packed;
  out[i+3]=255*cover*(.84+(fine-.5)*.16);
 }
 return {data:out,width:W,height:H};
}
function paint(ctx,map,cx,cy,chunk,rs,seed,season,tAt){
 const ox=cx*chunk*T,oy=cy*chunk*T,w=chunk*T;
 const p=raster(map,ox,oy,w,w,rs,seed,season,tAt);if(!p)return;
 const cv=document.createElement('canvas');cv.width=p.width;cv.height=p.height;const c=cv.getContext('2d'),im=c.createImageData(p.width,p.height);im.data.set(p.data);c.putImageData(im,0,0);
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(cv,ox,oy,w,w);ctx.restore();
}
H3.RoadLab={active,segments,raster,paint};
})(window);