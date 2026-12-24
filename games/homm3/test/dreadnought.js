const assert=require('assert');const H3=require('./load.js');require('../js/model/dreadnought_pilot.js');
const C=H3.Creatures,S=H3.State,A=H3.Adventure,M=H3.MapEdit;
const c=C.get('dreadnought');assert(c&&c.growth===1&&C.hasAb(c,'large')&&C.noMorale(c));assert(!C.LIST.some(x=>x.id===c.id));assert.equal(C.LIST.filter(x=>x.faction==='factory').length,14);
const map=H3.DreadnoughtPilot.makeMap();assert(!M.validate(map).some(p=>p.bad));const st=S.newGame({mapData:map,difficulty:'normal',seed:42,name:'Pilot'});
const hero=st.heroes[st.players[0].heroes[0]],o=Object.values(st.objects).find(x=>x.type==='dwelling'&&x.cid===c.id);
assert(o&&o.avail===1);const gold=st.players[0].res.gold;A.visit(st,hero,o);const result=A.recruitFromDwelling(st,hero,o,1);assert(result.ok);assert.equal(o.avail,0);assert.equal(st.players[0].res.gold,gold-3200);assert(hero.army.some(x=>x&&x.cid===c.id&&x.n===1));
console.log('Dreadnought pilot registration, map, recruitment passed');