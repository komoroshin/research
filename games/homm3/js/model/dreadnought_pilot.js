(function(root){
'use strict';
const H3=root.H3;
function makeMap(){
  const M=H3.MapEdit,d=M.blank('S',2);
  d.name='Лаборатория: дредноут'; d.desc='Посетите фабрику рядом со стартовым городом, наймите дредноута и проверьте его в бою.';
  d.players[0].faction='factory';d.players[1].faction='castle';
  const add=(type,x,y,opts)=>d.objects.push(M.makeObj(type,x,y,0,opts));
  add('town',5,5,{faction:'factory',owner:0,name:'Мастерские'});
  add('town',30,29,{faction:'castle',owner:1,name:'Дальний гарнизон'});
  add('dwelling',8,8,{cid:'dreadnought'});
  add('monster',11,9,{cid:'pikeman',n:12,character:'hostile'});
  add('monster',15,11,{cid:'swordsman',n:16,character:'hostile'});
  add('monster',19,14,{cid:'cyclops',n:16,character:'hostile'});
  add('resource',6,8,{res:'gold',amount:5000});
  return d;
}
H3.DreadnoughtPilot={makeMap};
})(typeof window!=='undefined'?window:globalThis);