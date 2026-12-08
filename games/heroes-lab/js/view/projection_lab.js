(function(root){
'use strict';
const H3=root.H3, M={a:[1,0,0,1],b:[1,0,0,.72],c:[Math.SQRT1_2,.42,-Math.SQRT1_2,.42]};
const requested=new URLSearchParams(location.search).get('proj');
const mode=()=>M[requested]?requested:'a';
function matrix(st,layer){return !layer&&H3.CityLab&&H3.CityLab.active(st||{})?M.c:!layer&&H3.GroveLab&&H3.GroveLab.active(st||{})?M[mode()]:M.a;}
function point(m,x,y){return [m[0]*x+m[2]*y,m[1]*x+m[3]*y];}
function inverse(m){const d=m[0]*m[3]-m[1]*m[2];return [m[3]/d,-m[1]/d,-m[2]/d,m[0]/d];}
function corners(m,x,y,w,h){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(p=>point(m,...p));}
function bounds(ps){return [Math.min(...ps.map(p=>p[0])),Math.min(...ps.map(p=>p[1])),Math.max(...ps.map(p=>p[0])),Math.max(...ps.map(p=>p[1]))];}
function upright(ctx,m,x,y){ctx.translate(x,y);ctx.transform(...inverse(m),0,0);ctx.translate(-x,-y);}
H3.ProjectionLab={matrix,point,inverse,corners,bounds,upright,mode};
})(window);