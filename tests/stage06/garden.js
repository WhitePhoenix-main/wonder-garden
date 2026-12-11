let n=0
const check=(v,msg)=>{if(!v)throw new Error(msg);n++}
const find=a=>document.querySelector('button[data-act="'+a+'"]:not(:disabled)')
const tap=a=>{const e=find(a);check(!!e,'missing '+a);e.click()}
const touchable=e=>{
 const r=e.getBoundingClientRect(),target=document.elementFromPoint(r.left+r.width*.5,r.top+r.height*.5)?.closest('button')
 check(e===target,e.dataset.act+' covered by '+target?.dataset?.act+' @ '+innerWidth+'×'+innerHeight)
}
for (const mode of ['mid','first','late','start']){
 reset(mode);stopGuide();home()
 const beds=[...document.querySelectorAll('#hits6 .bed')], houses=[...document.querySelectorAll('#hits6 .house6')]
 check(beds.length===16&&houses.length===3,mode+' layout')
 check(Save06.valid(S),mode+' save invalid')
 check(Save06.parse(Save06.encode())?.plots.length===S.plots.length,mode+' roundtrip')
 check(beds.map(e=>e.dataset.act).join(',')===plotIDs.map(i=>'plot/'+i).join(','),'order')
 for (const e of document.querySelectorAll('#nav button,#hits6 button,#hud button,#commands6 button'))touchable(e)
 advance(45,true)
 check(Save06.valid(S),mode+' time')
}
reset('mid');home()
for(const [a,r] of [['go/market','market'],['go/genetics','genetics'],['go/nursery','nursery'],['go/helper','helper'],['go/map','map'],['quest6','medals'],['achieve','medals'],['go/decor','decor'],['nav/bag','bag'],['nav/more','more'],['go/settings','settings'],['go/menu','menu']]){
 tap(a);check(route===r,'failed to go to '+r)
 if(r==='menu') for(let e of document.querySelectorAll('.titlePage button'))touchable(e)
 tap('home')
 check(route==='garden'&&!!document.querySelector('#object6 canvas')&&!!find('nav/garden'),'return '+r)
}
const count=WG.basketCount(S);tap('gather');check(WG.basketCount(S)>count,'batch')
tap('go/settings');tap('series');tap('stage6/start');tap('confirm');check(guide?.step===0,'new garden')
drawGuide();touchable(find('plot/12'));tap('plot/12');advance(6,true);drawGuide();touchable(find('plot/12'));tap('plot/12');check(guide?.step===2,'first harvest')
check(Save06.save()&&Save06.status()==='ok','save after harvest')
reset('mid');home()
console.info('GARDEN OK @ '+innerWidth+' '+n)
