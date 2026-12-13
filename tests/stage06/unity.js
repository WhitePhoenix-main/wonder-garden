// Verify the presentation layer without ticking a real save.
const check=(condition,label)=>{if(!condition)throw Error(label)}
const initial=JSON.stringify(S)
const action=id=>main.querySelector('[data-act="'+id+'"]')
toast('Пока вас не было · Созрело 1')
check($('message').getBoundingClientRect().bottom<=nav.getBoundingClientRect().top,'offline report covers garden navigation')
clearTimeout(toastID)
$('message').hidden=true
go('menu')
check(action('home')&&action('new')&&action('achieve'),'resume and protected new garden')
action('new').click()
check(!modal.hidden&&modal.querySelector('[data-act="confirm"]'),'confirm reset')
modal.querySelector('[data-act="close"]').click()
check(modal.hidden&&route==='menu','cancel reset')
go('more')
const entries=Array.from(main.querySelectorAll('.crossroads button'))
check(entries.length===10,'all destinations')
for(const button of entries){
 const rect=button.getBoundingClientRect()
 check(button.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)),button.dataset.act+' unreachable')
}
for(const page of ['bag','book','genetics','market','nursery','helper','decor','medals','map','dev','help','settings','more']){
 go(page)
 check(hud.querySelector('h1')?.textContent.includes(names[page]),page+' heading')
 check(hud.querySelector('[data-act=back]')&&hud.querySelector('[data-act=home]'),page+' header controls')
 check(nav.querySelectorAll('[aria-current=page]').length===1,page+' active section')
 check(nav.querySelector('[aria-current=page]').dataset.act==='nav/'+(primary.includes(page)?page:'more'),page+' active route')
 check(hud.scrollWidth<=hud.clientWidth+1&&$('page').scrollWidth<=$('page').clientWidth+1,page+' horizontal overflow')
 // Transparent sprite edges can meet the text, but a compressed tray hides digits.
 const counters=Array.from(hud.querySelectorAll('.gem6'))
 check(counters.length===3,page+' currency buttons')
 for(const [i,node] of counters.entries()){
  const label=node.querySelector('b').getBoundingClientRect()
  const icon=node.querySelector('.paint6').getBoundingClientRect()
  const next=counters[i+1]?.querySelector('.paint6').getBoundingClientRect()
  check(label.left>=icon.right-3&&label.right<=(next?.left??node.getBoundingClientRect().right),page+' currency overlap '+i)
 }
}
go('help')
const list=main.querySelectorAll('.chapters summary')
check(list.length===6,'guide entries')
list[0].click()
list[5].click()
check(main.querySelectorAll('.chapters details[open]').length===1,'guide accordion')
go('settings')
action('settings/interface').click()
for(const flag of ['large','reduced']){
 const id='switch/'+flag
 const previous=stage.classList.contains(flag)
 action(id).focus()
 action(id).click()
 check(action(id)===document.activeElement&&action(id).ariaPressed===String(!previous),flag+' state and focus')
 action(id).click()
 check(stage.classList.contains(flag)===previous,flag+' undo')
}
action('settings/general').click()
check(JSON.stringify(S)===initial,'reading, navigating and display choices preserve the garden')
