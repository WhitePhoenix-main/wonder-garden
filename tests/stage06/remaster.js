// M6 interactions run on the runner's volatile mid-game state.
const check=(condition,label)=>{if(!condition)throw Error(label)}
const one=selector=>document.querySelector(selector)
const click=(selector,index=0)=>{
 const b=document.querySelectorAll(selector)[index]
 check(b&&!b.disabled,'unavailable '+selector)
 b.click()
}
const snapshot=()=>JSON.stringify(S)
const initial=snapshot()
const labels='.m6-labels[data-act="switch/indicators"]'
check(!autoText&&one(labels)?.ariaPressed==='false','uncluttered garden')
click(labels)
check(autoText&&one('#field6.m6-info')&&one(labels).ariaPressed==='true','labels on')
for(const bed of document.querySelectorAll('.bed.opened')){
 const i=Number(bed.dataset.act.split('/')[1])
 check(bed.querySelector('.lv6')?.textContent===rom[S.plots[i].level-1],'bed level '+i)
 const time=bed.querySelector('.seconds6')
 if(time)check(time.textContent===WG.secondsLeft(S,i)+' с','growth time '+i)
}
go('settings')
click('[data-act="settings/interface"]')
check(one('[data-act="switch/indicators"]').ariaPressed==='true','shared preference')
click('[data-act="switch/indicators"]')
home()
check(!autoText&&!one('#field6.m6-info')&&snapshot()===initial,'labels are presentation only')

go('bag')
click('[data-bag=item]',2)
click('[data-bag=plus]')
const id=bag.id,amount=bag.amount
click('[data-bag=loupe]')
check(one('.m6-window .packets19')?.dataset.species==='strawberry','selected seed packet')
for(const [i,suffix] of ['_v','_b',''].entries()){
 click('[data-m6=step'+(i+1)+']')
 check(one('.m6-window .p6-strawberry'+suffix)&&one('.m6-window').dataset.phase===String(i+1),'stage '+i)
}
click('[data-m6=next]')
closePop()
check(bag.id===id&&bag.amount===amount,'preview restores quantity and selection')
click('[data-bag=loupe]')
click('[data-m6=next]')
click('[data-m6=choose]')
check(modal.hidden&&bag.id!==id&&bag.amount===1&&snapshot()===initial,'explicit selection without a transaction')

go('dev')
check(one('.gem24[aria-pressed=true] img').src.endsWith('/bud24-1.webp'),'first development node')
click('[data-dv="node harvest"]')
check(one('.growth-detail [data-dv="node soil"]'),'prerequisite link')
click('.growth-detail [data-dv="node soil"]')
check(one('.growth-detail [data-dv="buy soil"]'),'return to prerequisite')
go('medals')
for(const [tab,art] of [['tasks','chapter'],['achievements','path']]){
 click('[data-dv="journal '+tab+'"]')
 for(let i=0;i<5;i++){
  click('[data-dv="chapter '+i+'"]')
  check(one('.banner25').style.backgroundImage.includes(art+'25-'+(i+1)+'.webp'),'journal chapter '+i)
  check(one('.goal25 .markM2'),'goal marker')
 }
}
check(snapshot()===initial,'browsing has no effect on progression')
