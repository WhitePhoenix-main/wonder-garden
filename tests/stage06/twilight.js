// Exercise player actions, with no grants or test-specific logic in the game.
const check=(v,why)=>{if(!v)throw Error('Twilight · '+why)}
const click=(a,t='act',i=0)=>{
 const b=document.querySelectorAll('[data-'+t+'="'+a+'"]:not(:disabled)')[i]
 check(b,'missing '+a+' in '+route)
 b.click()
}
const snapshot=()=>JSON.stringify(S)
const clean=scope=>{
 const words=[scope.innerText,...Array.from(scope.querySelectorAll('[aria-label],[alt],[title],[placeholder]'),
  el=>['aria-label','alt','title','placeholder'].map(k=>el.getAttribute(k)).join(' '))]
 const left=words.join(' ').replaceAll('Русский','').match(/[а-яё]+/ig)
 check(!left,route+' untranslated '+left?.slice(0,8))
}
reset('start')
click('plot/12');advance(6);click('plot/12');click('toSale')
click('item:radish','tg');click('trade','tg');home()
let before=snapshot()
click('mentor9')
check(before===snapshot()&&modal.querySelector('.trail9'),'reading advice must be free')
check(S.basket.length&&advicePath9().tip.action==='sell','offer remaining fruit first')
click('coach/sell')
check(route==='market'&&snapshot()===before,'previewing a sale must be free')
click('item:radish','tg');main.querySelector('[data-tg=max]:enabled')?.click();click('trade','tg');home()
before=snapshot()
click('mentor9');click('coach/buy/strawberry')
check(route==='market'&&snapshot()===before,'previewing a seed must be free')
home();click('mentor9');click('coach/toggle')
check(S.tutorialSkipped&&!$('ask9'),'skip tips')
go('help');click('learn')
check(modal.querySelector('.trail9')&&S.sold,'help does not reset a progressed garden')
click('coach/toggle')
check(!S.tutorialSkipped&&S.sold,'resume tips')
reset('first')
check(advicePath9().tip.action==='lab','ready for guided cross')
S.plots[8].open=false
check(advicePath9().tip.action.startsWith('bed/'),'bed requirement before lab')
S.plots[8].open=true
for(let i=0;i<2;i++){click('pick','lab',i);click('choose','lab')}
click('start','lab');click('pay','lab')
check(advicePath9().tip.action==='queue','running experiment')
advance(60)
const leaves=S.development.leaves
click('collect','lab')
check(S.development.leaves>leaves&&$('message').hidden,'inline reward')
check(main.querySelector('.bloom9-plant .paint6')&&main.querySelector('.bloom9-seed .packets19'),'distinct plant and seed')
check(advicePath9().tip.action==='sow/solar_strawberry','plant new seed')
click('sow','lab');click('plot/8')
check($('message').hidden&&modal.querySelector('.discovery9'),'clear discovery controls')
click('record/solar_strawberry/common')
check(route==='book'&&Save06.valid(S),'hybrid profile')
for(const mode of ['start','first','mid','late']){
 reset(mode);stopGuide();go('menu')
 before=snapshot()
 click('english')
 check(S.lang==='en'&&document.documentElement.lang==='en','locale')
 clean(stage)
 for(const target of ['garden','market','genetics','book','bag','dev','medals','nursery','helper','decor','map','more','help','settings']){
  go(target)
  clean(stage)
 }
 showMentor9();clean(modal);closePop()
 Save06.panel();clean(modal);closePop()
 click('english')
 check(S.lang==='ru'&&snapshot()===before,'languages do not change the garden')
}
check(!motion9(),'QA must not animate')
