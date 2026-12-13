// Shared by every destination. Field HUD positions and shortcuts stay in scene6.
const roomSymbols = {
  genetics:'genetics', book:'book', bag:'bag', market:'fruitstand', nursery:'greenhouse',
  helper:'bear', decor:'fountain', medals:'journal', dev:'tree', map:'map',
  settings:'gear', help:'guide'
}

function roomHeader(){
  const level = route==='market' ? S.stallLevel : route==='nursery'&&S.revealed.length ? S.greenhouseLevel : 0
  const emblem = route==='more' ? navIcon6('more') : spriteM2(roomSymbols[route],40)
  const rank = level ? `<small aria-label="Уровень ${level}"><span>Ур. </span>${rom[level-1]}</small>` : ''
  return `<div class="row room-name">
    <button class="round" data-act="back" aria-label="Назад">${icon('back')}</button>
    <h1>${emblem}${names[route]}${rank}</h1>
   </div>
   <div class="row resources">
    ${counter17('coin',S.coins,'Монеты')}
    ${counter17('crystal',null,'Кристаллы')}
    ${counter17('leaf',S.development.leaves,'Листики')}
    <button class="round tohome" data-act="home" aria-label="Вернуться в сад">${icon('close',22)}</button>
   </div>`
}

// Setting visual preferences never mutates the garden or its save format.
const displayKeys = ['large','reduced']
function readDisplaySettings(){
  for(const key of displayKeys){
    let value
    try{ if(!QA)value=localStorage.getItem('wg.ui.'+key+'.v1') }catch{}
    const fallback=key==='reduced'&&matchMedia('(prefers-reduced-motion: reduce)').matches
    stage.classList.toggle(key,value==null ? fallback : value==='1')
  }
}
function toggleDisplaySetting(key){
  if(!displayKeys.includes(key))return
  const enabled=stage.classList.toggle(key)
  try{ if(!QA)localStorage.setItem('wg.ui.'+key+'.v1',enabled?'1':'0') }catch{}
  render()
}

// Keep keyboard navigation stable when a live counter triggers a refresh.
function focusedControl(){
  const el=document.activeElement
  if(!main.contains(el))return null
  const selector=['data-act','data-bag','data-tg','data-lab','data-lf','data-dv','data-m6']
    .find(key=>el.hasAttribute(key))
  if(selector){
    const query='['+selector+'="'+CSS.escape(el.getAttribute(selector))+'"]'
    return [query,Array.from(main.querySelectorAll(query)).indexOf(el)]
  }
  if(el.tagName==='SUMMARY')return ['summary',Array.from(main.querySelectorAll('summary')).indexOf(el)]
  return null
}
