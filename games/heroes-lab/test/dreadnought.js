const assert=require('assert');const H3=require('./load.js');require('../js/model/dreadnought_pilot.js');
const C=H3.Creatures,S=H3.State,A=H3.Adventure,M=H3.MapEdit;
const c=C.get('dreadnought');assert(c&&c.growth===1&&C.hasAb(c,'large')&&C.noMorale(c));assert(!C.LIST.some(x=>x.id===c.id));assert.equal(C.LIST.filter(x=>x.faction==='factory').length,14);
const map=H3.DreadnoughtPilot.makeMap();assert(!M.validate(map).some(p=>p.bad));const st=S.newGame({mapData:map,difficulty:'normal',seed:42,name:'Pilot'});
const hero=st.heroes[st.players[0].heroes[0]],o=Object.values(st.objects).find(x=>x.type==='dwelling'&&x.cid===c.id);
assert(o&&o.avail===1);const gold=st.players[0].res.gold;A.visit(st,hero,o);const result=A.recruitFromDwelling(st,hero,o,1);assert(result.ok);assert.equal(o.avail,0);assert.equal(st.players[0].res.gold,gold-3200);assert(hero.army.some(x=>x&&x.cid===c.id&&x.n===1));
console.log('Dreadnought pilot registration, map, recruitment passed');
// A dreadnought occupies its head and tail, regardless of facing.
const B=H3.Battle;
for(const side of [0,1]){
  const u={id:0,cid:'dreadnought',side,x:7,y:5,alive:true};
  const b={units:[u],obstacles:[],siege:null};
  const tail=side===0?6:8;
  assert(B.isBig(u));assert.deepStrictEqual(B.hexesOf(u),[[7,5],[tail,5]]);
  assert.strictEqual(B.unitAt(b,7,5),u);assert.strictEqual(B.unitAt(b,tail,5),u);
  assert(B.canStand(b,u,7,5));assert(!B.canStand(b,u,side===0?0:14,5));
  b.obstacles.push({x:tail,y:5});assert(!B.canStand(b,u,7,5));
  b.obstacles=[];b.units.push({id:1,cid:'pikeman',side:1-side,x:tail,y:5,alive:true});
  // Check a separate proposed destination with its tail occupied by another stack.
  b.units[1].x=tail;b.units[1].y=4;assert(!B.canStand(b,u,7,4));
}
console.log('Dreadnought two-hex occupancy passed for both sides');
