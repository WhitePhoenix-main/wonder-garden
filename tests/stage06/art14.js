// 06.14. Always go through the live controls, including the first hybrid.
let checked=0
const ok=(cond,label)=>{if(!cond)throw Error(label);checked++}
const one=sel=>document.querySelector(sel)
const tap=(key,index=0)=>{
 const b=document.querySelectorAll(key+':not(:disabled)')[index]
 ok(b,'missing '+key+' @ '+index)
 b.click()
}
const lab=(v,i)=>tap('[data-lab="'+v+'"]',i)
const act=v=>tap('[data-act="'+v+'"]')
const garden=m=>{reset(m);stopGuide();home()}
for(const f of ['stall','greenhouse']){
 const keys=new Set()
 for(let n=1;n<6;n++){
  const k=facade14(f,n);keys.add(k);ok(A6[k]&&aspect6[k],k+' missing')
 }
 ok(keys.size===5,'distinct '+f)
}
ok(new Set(Array.from({length:16},(_,i)=>fallow14(i))).size===3,'thickets')
garden('start')
ok(one('.facade-stall_1')&&one('.facade-ruin')&&!one('.offer14'),'new garden')
ok(one('.lab-idle'),'idle')
garden('first');go('genetics')
for(let i=0;i<2;i++){lab('pick',i);lab('choose')}
lab('start');lab('pay');home()
ok(one('.lab-busy')&&one('.facade-ruin'),'countdown')
act('go/genetics');ok(one('.al-queue [data-lab=collect]:disabled'),'active queue');home()
advance(20);home()
ok(one('.lab-ready')&&one('.facade-ruin'),'ready does not reveal')
act('go/genetics');ok(one('.al-queue [data-lab=collect]:enabled'),'ready queue')
lab('collect');home()
ok(one('.lab-idle')&&one('.facade-greenhouse_1'),'restored after claim')
garden('mid')
ok(one('.facade-stall_3')&&one('.facade-greenhouse_3'),'III')
ok(!one('[data-act="offer14/nursery"]'),'unaffordable arrow')
tradeTab('nursery','upgrade');go('nursery')
ok(one('[data-tg="upgrade:3"]')?.disabled,'unaffordable purchase')
home()
function upgrade(routeName,field,family,n,cost){
 const sel='offer14/'+routeName, b=one('[data-act="'+sel+'"]')
 ok(b,'upgrade arrow '+routeName)
 const r=b.getBoundingClientRect()
 ok(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b,'arrow occluded '+routeName)
 const coins=S.coins
 act(sel)
 ok(S.coins===coins&&S[field]===n,'preview charges')
 const duo=Array.from(document.querySelectorAll('.tgDuo14 img'))
 ok(duo.length===2&&duo.every((img,j)=>img.src===new URL(A6[artKey6(facade14(family,n+j))],location.href).href),'preview art')
 tap('[data-tg="upgrade:'+n+'"]')
 ok(S.coins===coins-cost&&S[field]===n+1,'cost '+routeName)
 home();ok(one('.facade-'+facade14(family,n+1)),'purchased facade')
}
upgrade('market','stallLevel','stall',3,WG.evolution.stallCosts[3])
garden('late')
upgrade('market','stallLevel','stall',4,WG.evolution.stallCosts[4])
upgrade('nursery','greenhouseLevel','greenhouse',4,WG.evolution.greenhouseCosts[4])
ok(!one('.offer14')&&one('.facade-greenhouse_5')&&one('.facade-stall_5'),'max level')
ok(Save06.valid(S),'save')
console.info('ART14 checks',checked)
