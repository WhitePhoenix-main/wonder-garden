// Static atlas slots are independent of the sort order in the inventory.
const cropSlots19=['radish','strawberry','sunflower','blueberry','moonflower','clover','solar_strawberry','moonberry','honey_clover','star_orchid','crystal_flower','golden_flower']
function stockArt19(s,pack){
 const i=cropSlots19.indexOf(s)
 return i<0?art6(s):`<i aria-hidden="true" data-species="${s}" class="stock19 ${pack?'packets':'produce'}19" style="background-position:${i%4*100/3}% ${Math.floor(i/4)*50}%"></i>`
}
;(()=>{
'use strict';
const w=WG, star='<svg class="ico" width="17" height="17" viewBox="0 0 24 24"><path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="currentColor"/></svg>',
 B=(act,label,c='',off=false,add='')=>'<button type="button" data-bag="'+act+'" class="btn '+c+'" '+(off?'disabled':'')+' '+add+'>'+label+'</button>',
 itemKey=x=>x.pack?'s'+w.profileKey(x.s,x.p):'b'+x.o.id,
 protectedX=x=>x.pack?w.protectedProfile(S,x.s,x.p):w.protectedHarvest(S,x.o),
 profile=x=>w.profileKey(x.s,x.p),fav=x=>S.favorites.includes(profile(x)),
 tone=x=>'--p:'+palette[R.indexOf(x.p.rarity)],
 sellValue=(x,n)=>x.pack?w.seedPackSaleValue(x.s,x.p,n,S):w.harvestSaleValue(x.o,n,S),
 qty=x=>Math.min(x.n,Math.max(1,bag.amount||1)),
 reserve=x=>S.reserves[profile(x)]||0, available=x=>w.availableStock(S,x.s,x.p),
 items=()=> (bag.tab==='seeds'?allPacks():S.basket).map(o=>{const pack=bag.tab==='seeds',x={o,pack,s:o.species,p:pack?o:o.profile||w.common,n:o.count};x.id=itemKey(x);return x}),
 lookup=()=>items().find(x=>x.id===bag.id),
 msg=t=>'<p class="small muted">'+t+'</p>',
 resetBag=()=>Object.assign(bag,{q:'',fav:false,r:'',trait:'',sort:'',tier:'',amount:1,checked:[],open:false,multi:false,minimum:0,id:''}),
 clear=()=>Object.assign(bag,{multi:false,checked:[],amount:1,open:false}),
 command=(x,n,extract)=>x.pack?{type:'sellSeeds',species:x.s,count:n,profile:w.canonical(x.p)}:{type:extract?'extractSeeds':'sellHarvest',id:x.o.id,count:n},
 reason=(x,n)=>{const c=command(x,n,false);return w.groupedSaleIssue(S,c)||(x.pack?w.seedSaleIssue(S,x.s,x.p,n):w.harvestSaleIssue(S,x.o,n))},
 filtered=()=>items().filter(x=>(!bag.q||(nameOf(x.s)+' '+traitsText(x.p)).toLowerCase().includes(bag.q.trim().toLowerCase()))&&(!bag.fav||fav(x))&&(!bag.r||x.p.rarity===bag.r)&&(!bag.tier||tier(x.s)===bag.tier)&&(!bag.trait||w.traits(x.p).includes(bag.trait)||x.p.minus===bag.trait)&&(!bag.minimum||x.n>=bag.minimum)).sort((a,b)=>bag.sort==='rare'?R.indexOf(b.p.rarity)-R.indexOf(a.p.rarity):bag.sort==='n'?b.n-a.n:bag.sort==='value'?sellValue(b,b.n)-sellValue(a,a.n):w.speciesIds.indexOf(a.s)-w.speciesIds.indexOf(b.s)),
 selected=()=>filtered().filter(x=>bag.checked.includes(x.id));
const art=x=>stockArt19(x.s,x.pack)
const rank=x=>R.indexOf(x.p.rarity),status=x=>!x.pack&&!x.o.profile?'Без профиля':rare(x.p.rarity),
 money=n=>'<span class="coin19">'+ink17('coin')+fmt(n)+'</span>',
 ribbon=x=>`<span class="label19 rank19-${rank(x)}">${plot6Flower(rank(x))}${status(x)}</span>`,
 press=v=>'aria-pressed="'+!!v+'"',
 portrait=(x,mini=false)=>`<div class="top19 ${nameOf(x.s).length>12?"m6-long ":""}${mini?'mini19':''}"><div class="trophy19 ${x.pack?'m5-seeds':'m5-crops'}">${art(x)}${mini?'':lensButtonM6(x)}</div><div><div class="rankline19">${ribbon(x)} <span>Тир ${tier(x.s)}</span></div><h2>${nameOf(x.s)}</h2><p>${x.pack||x.o.profile?traitsText(x.p):'Партия без признаков'}</p></div></div>`
function popup(title,html,extra=''){
 pop(title,`<div class="pop19 ${extra}">${html}</div>`)
 modal.firstElementChild.classList.add('folio18','dialog19')
}
function reason19(code){
 return ({orderReserved:'Партия нужна для заказа',lastHybrid:'Последний запас гибрида',lastProfile:'Последний запас профиля',protectedItem:'Под защитой',seedReserved:'Семена в резерве',noExtraction:'Нет семян'})[code]||issue[code]||'Недоступно'
}
function plan(list,extract=false,bulk=false){
 const draft=structuredClone(S),commands=[],rows=[]
 let total=0
 for(const x of list){
  const n=bulk?x.n:qty(x),cmd=command(x,n,extract),before=draft.coins
  const result=w.execute(draft,{type:'bulk',commands:[cmd]})
  const amount=extract?(result.obtained||[]).reduce((a,k)=>a+k.count,0):draft.coins-before
  if(result.ok){commands.push(cmd);total+=amount}
  rows.push(`<div class="invBill">${art(x)}<div><b>${nameOf(x.s)} × ${fmt(n)}</b><small>${status(x)}</small></div><strong class="${result.ok?'':'skip19'}">${result.ok?extract?glyph18('seed')+fmt(amount):money(amount):'Пропуск · '+reason19(result.reason)}</strong></div>`)
 }
 return {commands,rows,total}
}
function ask(list,extract,bulk){
 const a=plan(list,extract,bulk),count=a.commands.length
 const summary=bulk?`<div class="recap19">Партий к списанию <b>${count} из ${list.length}</b></div>`:''
 const cap=count>256,warning=cap?'Выберите до 256 партий за раз.':extract?'Плоды будут израсходованы. Одно из семян может унаследовать признаки.':'Выручка рассчитана по текущим ценам.'
 popup(extract?'Извлечь семена':'Проверка продажи',summary+'<div class="receipt19">'+a.rows.join('')+'</div>'+msg(warning)+'<div class="buttons">'+B('cancel','Отмена')+B('accept',extract?'Извлечь '+glyph18('seed')+fmt(a.total):'Продать '+money(a.total),'primary',!count||cap)+'</div>','check19')
 bag.commit=()=>{
  const fresh=plan(list,extract,bulk)
  if(JSON.stringify(fresh)!==JSON.stringify(a)){closePop();render();return toast('Проверьте новый состав и цену партий.')}
  closePop();clear();run({type:'bulk',commands:a.commands},extract?'Получено семян · '+a.total:'Продано · +'+fmt(a.total)+' мон.')
 }
}
function compare(){
 const a=selected();if(a.length!==2)return
 const line=(key,f)=>'<div class="invCompare"><span>'+key+'</span>'+a.map(x=>'<b>'+f(x,w.plantStats(x.s,x.p))+'</b>').join('')+'</div>'
 popup('Сравнение профилей',line('Вид',x=>'<span class="m5-specimen">'+art(x)+'</span>'+nameOf(x.s))+line('Редкость',x=>ribbon(x))+line('Признаки',x=>traitsText(x.p))+line('Доступно',x=>available(x)+' / '+x.n)+line('Первый рост',(x,s)=>roundT(s.growthSec))+line('Повторно',(x,s)=>s.regrowSec?roundT(s.regrowSec):'—')+line('Плоды',(x,s)=>range(s.fruits))+line('Сборы',(x,s)=>s.maxLives)+line('Копия',(x,s)=>Math.round(s.copyChance*100)+'%')+B('cancel','Закрыть','primary'),'compare19')
}
function filters(){
 const pick=(id,label,pairs)=>'<label class="invSelect">'+label+'<select id="inv-'+id+'">'+options(pairs,bag[id]||'')+'</select></label>'
 popup('Фильтры и порядок',pick('r','Редкость',[['','Любая'],...R.map(r=>[r,rare(r)])])+pick('trait','Признак',[['','Любой'],...Object.entries(T)])+pick('tier','Тир',[['','Любой'],...rom.slice(0,4).map(r=>[r,r])])+pick('sort','Порядок',[['','По видам'],['rare','Сначала редкие'],['n','По количеству'],['value','По стоимости']])+
 '<label class="invSelect">Минимум, шт.<input id="inv-minimum" type="number" min="0" value="'+(bag.minimum||0)+'"></label><div class="buttons">'+B('clear','Сбросить')+B('apply','Применить','primary')+'</div>')
}
function reserve19(x){
 if(S.stallLevel<3)return popup('Резерв семян',msg('Резерв открывается на уровне III лавки.')+B('stall',glyph18('stall')+'Перейти в лавку','primary'))
 popup('Резерв профиля',portrait(x,true)+`<div class="recap19">В запасе <b>${x.n}</b> · Резерв вида <b>${S.reserves[x.s]||0}</b></div><p>Семена в резерве нельзя продать или посадить. Чтобы снять резерв профиля, укажите 0.</p><label class="invSelect">Оставить семян<input id="inv-res" type="number" inputmode="numeric" min="0" step="1" required value="${reserve(x)}"></label><div class="recap19" id="remaining19" aria-live="polite"></div><div class="buttons">${B('cancel','Отмена')+B('reserve','Сохранить','primary')}</div>`,'reserve19')
 previewReserve(x)
}
function previewReserve(x){
 const input=$('inv-res'),n=input.valueAsNumber,valid=Number.isSafeInteger(n)&&n>=0
 const preview={...S,reserves:{...S.reserves,[profile(x)]:n}}
 $('remaining19').textContent=valid?'Для посадки останется '+w.availableStock(preview,x.s,x.p)+' из '+x.n:'Введите целое число от 0'
 modal.querySelector('[data-bag=reserve]').disabled=!valid
}
function capacity19(){
 const j=w.basketLevels[S.basketLevel+1],c=w.basketCapacity(S),n=w.basketCount(S),after=j&&j.capacity+w.developmentEffect(S,'storage')
 popup('Корзина урожая',`<div class="basketHero19"><i class="m5-pick" aria-hidden="true"></i><div><h3>Занято ${fmt(n)} из ${fmt(c)}</h3>${meter(n,c)}<p>Свободно ${fmt(Math.max(0,c-n))} мест. Семена хранятся отдельно.</p></div></div>`+
 (j?`<div class="recap19">Вместимость <b>${fmt(c)} → ${fmt(after)}</b></div><div class="recap19">Монеты ${money(S.coins)}</div>`+(!S.sold?msg('Сначала продайте урожай.'):j.upgradeCost>S.coins?msg('Не хватает монет · '+fmt(j.upgradeCost-S.coins)):'')+B('upgrade',glyph18('up')+'Улучшить '+money(j.upgradeCost),'primary',!S.sold||S.coins<j.upgradeCost):msg('Открыт последний уровень корзины.')))
}
const meter=(n,c)=>`<span class="fill19 ${n>=c?'full19':''}" aria-hidden="true"><i style="width:${Math.min(100,100*n/Math.max(c,1))}%"></i></span>`
function hintM6(t){return `aria-label="${esc(t)}" title="${esc(t)}"`}
function lensButtonM6(x){
 return `<button type="button" class="m6-inspect" data-bag="loupe" aria-haspopup="dialog" ${hintM6('Рассмотреть · '+nameOf(x.s))}><i class="m6-lens" aria-hidden="true"></i></button>`
}
// Scoped to the same filtered inventory as the grid. Browsing never changes a
// sale quantity or selection. Only a deliberate "К предмету" selects a row.
function inspectM6(source){
 if(!source||bag.multi)return
 const list=filtered()
 let at=list.findIndex(v=>v.id===source.id),phase=0
 if(at<0)return
 const btn6=(a,text,c='',extras='')=>`<button type="button" data-m6="${a}" class="${c}" ${extras}>${text}</button>`
 const scene=(v,i)=>i===0?art(v):art6(v.s+['','_v','_b',''][i])
 const arrow=(a,t)=>list.length>1?btn6(a,icon('chev',23),'round m6-arrow',hintM6(t)):''
 const facts=(k,t,v)=>`<li>${glyph18(k)}<span>${t}</span><b>${v}</b></li>`
 const view=()=>{
  const x=list[at],valid=x.pack||!!x.o.profile,s=w.plantStats(x.s,x.p)
  const labels=[x.pack?'Семена':'Плоды','Всходы','Рост','Зрелость']
  const step=labels.map((t,i)=>btn6('step'+i,scene(x,i)+'<span>'+t+'</span>','btn',press(i===phase))).join('')
  const frame=phase?'moon':x.pack?'pack':'crop'
  const caption=(x.pack?'Семена':'Урожай')+' · '+(at+1)+' из '+list.length
  const n=fmt(x.n),q=x.pack?'В наличии '+n+' · доступно '+fmt(available(x)):'В партии '+n+' шт.'
  const line=valid?traitsText(x.p):'Характеристики базового вида'
  return `<div class="m6-picture">
   <div role="img" aria-label="${nameOf(x.s)} · ${labels[phase]}" class="m6-window m6-${frame}" data-phase="${phase}" data-kind="${x.s}">${scene(x,phase)}</div>
   <div class="m6-steps" role="group" aria-label="Предмет и стадии роста">${step}</div>
  </div>
  <div class="m6-profile">
   <div class="m6-title">${arrow('prev','Предыдущий предмет')}<div aria-live="polite" aria-atomic="true"><small>${caption}</small><h3>${nameOf(x.s)}</h3></div>${arrow('next','Следующий предмет')}</div>
   <div class="m6-traits"><div class="rankline19">${ribbon(x)} <span>Тир ${tier(x.s)}</span>${fav(x)?star:''}${protectedX(x)?glyph18('shield'):''}</div><p>${line}</p></div>
   <ul class="m6-stats">${facts('time','Первый рост',roundT(s.growthSec))}${facts('bloom','Повторный рост',s.maxLives>1?roundT(s.regrowSec):'—')}${facts('heart','Запас сборов',s.maxLives)}${facts('fruit','Плодов за сбор',range(s.fruits))}</ul>
   <div class="m6-done"><span>${q}</span>${btn6('choose',ink17('bag')+'К предмету','btn primary')}</div>
  </div>`
 }
 popup('Лупа садовника',view(),'m6-view')
 const el=modal.querySelector('.m6-view'),dialog=modal.firstElementChild
 dialog.classList.add('m6-folio')
 function handle(a){
  if(a==='choose'){
   const v=list[at]
   if(!filtered().some(x=>x.id===v.id)){closePop();render();return}
   const scroll=main.querySelector('.invList')?.scrollTop||0
   if(v.id!==source.id)bag.amount=1
   if(!stage.classList.contains('phone'))bag.listTop=scroll
   bag.id=v.id;bag.open=stage.classList.contains('phone')
   closePop(false);render()
   main.querySelector('.invItem.invOn')?.scrollIntoView({block:'nearest'})
   main.querySelector('[data-bag=loupe]')?.focus({preventScroll:true})
   return
  }
  if(a.startsWith('step'))phase=Number(a.slice(-1))
  else if(a==='prev'||a==='next')at=(at+(a==='next'?1:-1)+list.length)%list.length
  else return
  el.innerHTML=view()
  el.querySelector(`[data-m6="${a}"]`)?.focus({preventScroll:true})
 }
 el.addEventListener('click',ev=>{
  const action=ev.target.closest('[data-m6]')
  if(action)handle(action.dataset.m6)
 })
 let start=null
 el.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||!e.target.closest('.m6-window'))return
  start=[e.pointerId,e.clientX,e.clientY]
  el.setPointerCapture(e.pointerId)
 })
 el.addEventListener('pointercancel',()=>start=null)
 el.addEventListener('pointerup',e=>{
  if(!start||e.pointerId!==start[0])return
  const dx=e.clientX-start[1],dy=e.clientY-start[2]
  start=null
  if(Math.abs(dx)>Math.max(28,1.35*Math.abs(dy)))handle('step'+((phase+(dx<0?1:3))%4))
 })
 dialog.addEventListener('keydown',ev=>{
  if(ev.altKey||ev.ctrlKey||ev.metaKey||!['ArrowLeft','ArrowRight'].includes(ev.key))return
  ev.preventDefault()
  const right=ev.key==='ArrowRight'
  if(ev.target.closest('.m6-steps'))handle('step'+((phase+(right?1:3))%4))
  else if(list.length>1)handle(right?'next':'prev')
 })
}

function details(x){
 const p=x.p,stats=w.plantStats(x.s,p),n=qty(x),locked=protectedX(x),pr=w.protectedProfile(S,x.s,x.p),q=reason(x,n),seeds=x.pack?0:w.extractionYield(x.o,n).seeds
 const head=`<div class="invReturn">${B('list',icon('back',17)+'К списку')}</div>${portrait(x)}`
 const locks='<div class="locks19">'+B('star',star+'<span>'+(fav(x)?'В избранном':'В избранное')+'</span>',fav(x)?'gold':'',false,press(fav(x))+' '+hintM6(fav(x)?'Убрать из избранного':'В избранное'))+B('lock',glyph18('shield')+'<span>'+(pr?'Снять защиту':'Защитить')+'</span>',pr?'on':'',!x.pack&&!x.o.profile,press(pr)+' '+hintM6(pr?'Снять защиту':'Защитить'))+'</div>'
 const metric=(k,t,v)=>`<span>${glyph18(k)}<span><small>${t}</small><b>${v}</b></span></span>`
 const info=`<div class="metrics19">${metric('time','Рост',roundT(stats.growthSec))}${metric('heart','Сборов',stats.maxLives)}${metric('fruit','Плодов',range(stats.fruits))}</div>`
 const stock=x.pack?`<div class="stockline19"><b>Доступно ${fmt(available(x))} из ${fmt(x.n)}</b>${B('res',glyph18('seed')+'Резерв · '+fmt(reserve(x)))}</div>`:
 `<div class="stockline19"><b class="balanceM1">Останется ${fmt(x.n-n)} шт.</b>${B('market',glyph18('stall')+'На рынок')}</div>`
 const adjust=`<div class="invQty">${B('minus','−','small19',n===1,'aria-label="Уменьшить"')}<input type="number" inputmode="numeric" id="invAmount" aria-label="Количество" min="1" max="${x.n}" value="${n}">${B('plus','+','small19',n===x.n,'aria-label="Увеличить"')+B('max','Все','',x.n===n)}</div>`
 const sale=B('sell','<span class="sellLabelM1">Продать '+fmt(n)+' шт.</span> '+money(sellValue(x,n)),'gold',!!q||locked)
 const mainButton=x.pack?B('sow',ink17('garden')+'Посадить на грядку','primary',!available(x)):B('extract',glyph18('seed')+'Извлечь семена · '+seeds,'primary',!seeds||locked)
 const why=locked?(!pr?'Урожай защищён вместе с растением.':'Профиль под защитой.'):q?reason19(q):!x.pack&&!seeds?'Из выбранного количества нельзя извлечь семена.':''
 return `<article class="invDetail" data-scroll="view-${x.id}" style="${tone(x)}">${head}${x.pack?info:`<div class="metrics19 harvestM1">${metric('fruit','В партии',fmt(x.n))}${metric('stall','Рынок',w.marketQuote(S,x.s,'fruit').pricePercent+'%')}${metric('coin','За партию',fmt(sellValue(x,x.n)))}</div>`}${locks}${stock}<div class="trade19">${adjust}${sale}</div><span class="invWhy" role="status" ${!why?'hidden':''}>${why}</span><div class="actions19">${mainButton}${B('book',ink17('book')+'Альманах','','','aria-label="Открыть в Альманахе"')}</div></article>`
}
function listRow(x){
 const selected=bag.multi?bag.checked.includes(x.id):bag.id===x.id&&!stage.classList.contains('phone')
 const icons=(fav(x)?star:'')+(protectedX(x)?art6('lock'):x.pack&&reserve(x)?glyph18('seed'):'')
 const label=[nameOf(x.s),status(x),traitsText(x.p),x.n+' шт.',fav(x)?'В избранном':'',protectedX(x)?'Под защитой':'',x.pack&&reserve(x)?'Резерв '+reserve(x):''].filter(Boolean).join(' · ')
 return `<button data-kind="${x.s}" class="invItem rank19-${rank(x)} ${selected?'invOn':''}" data-bag="item" data-i="${x.id}" aria-pressed="${selected}" aria-label="${esc(label)}" title="${esc(label)}">${art(x)}<span class="qty19">×${fmt(x.n)}</span><span class="marks19">${icons}</span><b>${nameOf(x.s)}</b><small>${status(x)}</small>${bag.multi||selected?'<i class="check19mark">'+(selected?icon('check',17):'')+'</i>':''}</button>`
}
function multiView(a){
 const ar=selected(),seed=bag.tab==='seeds'
 const ribbon=`<i class="m5-still ${seed?'m5-bench':'m5-pick'}" aria-hidden="true"></i>`
 const count=ar.reduce((n,x)=>n+x.n,0)
 const title=`<div class="stockline19"><h3>Выбрано · ${ar.length}</h3>${B('all',ar.length===a.length?'Снять все':'Выбрать все','',!a.length)}</div>`
 const note=ar.length?`<p>В партиях ${fmt(count)} шт. Перед списанием проверьте итог и исключения.</p>`:`<p>${seed?'Отметьте две партии для сравнения признаков. Для продажи можно выбрать больше.':'Отметьте партии для продажи или извлечения семян. Перед списанием можно проверить итог.'}</p>`
 const actions=B('mass','Продать','gold',!ar.length)+(seed?B('compare','Сравнить два','primary',ar.length!==2):B('massExtract','Извлечь семена','primary',!ar.length))
 const picks=ar.map(x=>`<div>${art(x)}<span><b>${nameOf(x.s)} · ${status(x)}</b><small>${protectedX(x)?'Под защитой · ':x.pack&&reserve(x)?'Резерв '+reserve(x)+' · ':''}${traitsText(x.p)}</small></span><strong>×${x.n}</strong></div>`).join('')
 return `<div class="invMulti">${title}${ar.length?'':ribbon}${note}<div class="buttons">${actions}</div><div class="picks19">${picks}</div></div>`
}

window.bagView=()=>{
 if(!bag.checked)bag.checked=[]
 const list=filtered(),seed=bag.tab==='seeds',count=w.basketCount(S),capacity=w.basketCapacity(S)
 const active=list.find(x=>x.id===bag.id)||list[0]
 if(!active||active.id!==bag.id){bag.open=false;bag.amount=1}
 bag.id=active?.id
 hud.innerHTML=`<div class="row"><button class="round" data-act="back" aria-label="Назад">${icon('back')}</button><h1>${ink17('bag')}Инвентарь</h1></div><div class="row resources">${counter17('coin',S.coins,'Монеты')+counter17('crystal',null,'Кристаллы')+counter17('leaf',S.development.leaves,'Листики')}<button class="round tohome" data-act="home" aria-label="Вернуться в сад">${icon('close',22)}</button></div>`
 const filters=[bag.r,bag.tier,bag.trait,bag.minimum,bag.sort].filter(Boolean).length
 const tabs=['seeds','harvest'].map(t=>B(t,t==='seeds'?glyph18('seed')+'Семена':ink17('basket')+'Урожай',bag.tab===t?'primary':'',false,press(bag.tab===t))).join('')
 const basket=B('capacity',`${ink17('basket')}<span><span><span>Корзина урожая</span> <b>${fmt(count)} / ${fmt(capacity)}<small class="spareM1"> · свободно ${fmt(Math.max(0,capacity-count))}</small></b></span>${meter(count,capacity)}</span>${icon('plus',19)}`,'capacity19',false,'aria-label="Корзина урожая. Занято '+count+' из '+capacity+'. Проверить вместимость"')
 const head=`<div class="invHeader"><div class="tabs19">${tabs}</div>${basket}</div>`
 const tools=`<div class="invSearch"><input type="search" id="invSearch" value="${esc(bag.q||'')}" placeholder="Вид или признак" aria-label="Поиск по виду или признаку">${B('fav',star,bag.fav?'gold':'',false,'aria-label="Избранное" '+press(bag.fav))}${B('filters',icon('filter',19)+(filters?' '+filters:''),filters?'on':'',false,'aria-label="Фильтры и сортировка"')}${B('multi',bag.multi?'Отмена':'Выбрать',bag.multi?'on':'')}</div>`
 const blank=items().length?'<h3>Ничего не найдено</h3>'+B('clear','Убрать фильтры'):'<h3>'+(seed?'Семян пока нет':'Корзина пуста')+'</h3>'+B(seed?'buy':'garden',seed?'Купить семена':'Перейти в сад','primary')
 const filler=`<div class="invHelp"><i class="m5-still ${seed?'m5-bench':'m5-pick'}" aria-hidden="true"></i><h3>Инвентарь</h3>${msg('Место в корзине занимают только плоды.')}${B('market',glyph18('stall')+'На рынок')}</div>`
 return `<div class="inventoryUX ${bag.multi?'many19':''}">${head}<div class="invPanes ${bag.open?'invRead':''}"><div class="invFirst">${tools}<div class="invList" data-scroll="ilist-${bag.tab}">${list.length?list.map(listRow).join(''):'<div class="empty19">'+blank+'</div>'}</div></div>${bag.multi?multiView(list):active?details(active):filler}</div></div>`
}

window.bagBack=()=>{
 if(!bag.multi&&!bag.open)return false
 const restore=bag.open&&stage.classList.contains('phone')
 clear();render(true)
 if(restore)main.querySelector('.invList').scrollTop=bag.listTop||0
 return true
};
document.addEventListener('input',e=>{
 if(e.target.id==='inv-res'&&lookup())previewReserve(lookup())
 if(e.target.id==='invSearch'){
  let v=e.target.value,pos=e.target.selectionStart;clear();bag.q=v;render(true);
  const field=$('invSearch');field.focus({preventScroll:true});field.setSelectionRange(pos,pos)
 }
 if(e.target.id==='invAmount'){
  const x=lookup();if(!x)return;bag.amount=Math.trunc(+e.target.value)||1;
  const tpl=document.createElement('template');tpl.innerHTML=details(x);
  const rest=main.querySelector('.balanceM1')
  if(rest)rest.textContent=tpl.content.querySelector('.balanceM1').textContent
  const prev=main.querySelector('.invWhy'),next=tpl.content.querySelector('.invWhy');if(prev&&next)prev.replaceWith(next.cloneNode(true));
  for(const k of ['sell','extract','plus','minus','max']){
   const s='[data-bag="'+k+'"]',a=main.querySelector(s),b=tpl.content.querySelector(s);if(a&&b){a.disabled=b.disabled;a.innerHTML=b.innerHTML}
  }
 }
});
document.addEventListener('change',e=>{if(e.target.id==='invAmount'&&lookup())e.target.value=qty(lookup())});
document.addEventListener('click',e=>{
 if(route==='garden'&&e.target.closest('.reap6[data-act="go/bag"],.p6Cta [data-act="go/bag"]')){resetBag();bag.tab='harvest'}
 const b=e.target.closest('button[data-bag]');if(!b||b.disabled||!b.isConnected)return;
 const a=b.dataset.bag,x=lookup();
 switch(a){
 case 'item':if(bag.multi){const k=b.dataset.i;bag.checked=bag.checked.includes(k)?bag.checked.filter(v=>v!==k):[...bag.checked,k];return render()}bag.listTop=main.querySelector('.invList')?.scrollTop||0;bag.id=b.dataset.i;bag.amount=1;bag.open=stage.classList.contains('phone');break;
 case 'list':return window.bagBack();
 case 'loupe':return inspectM6(x);
 case 'multi':if(a==='multi'&&!bag.multi){clear();bag.multi=true}else clear();break;
 case 'all':bag.checked=selected().length===filtered().length?[]:filtered().map(x=>x.id);return render();
 case 'harvest':case 'seeds':resetBag();bag.tab=a;break;
 case 'cancel':return closePop();
 case 'fav':clear();bag.fav=!bag.fav;break;
 case 'filters':return filters();
 case 'apply':clear();for(const key of ['r','tier','trait','sort'])bag[key]=$('inv-'+key).value;bag.minimum=Math.max(0,Math.trunc(+$('inv-minimum').value));closePop();break;
 case 'clear':closePop();resetBag();break;
 case 'sell':case 'extract':return ask([x],a==='extract',false);
 case 'compare':return compare();
 case 'mass':case 'massExtract':return ask(selected(),a==='massExtract',true);
 case 'accept':return bag.commit?.();
 case 'star':return run({type:'favoriteProfile',species:x.s,profile:w.canonical(x.p),enabled:!fav(x)},fav(x)?'Убрано из избранного':'Профиль в избранном');
 case 'lock':return run({type:'protectProfile',species:x.s,profile:w.canonical(x.p),enabled:!w.protectedProfile(S,x.s,x.p)},'Защита профиля обновлена');
 case 'minus':bag.amount=qty(x)-1;return render();
 case 'plus':bag.amount=qty(x)+1;return render();
 case 'max':bag.amount=x.n;return render();
 case 'book':return openSpecies(x.s,x.p.rarity);
 case 'sow':return sowPack(x.o);
 case 'market':tradeTab('market',bag.tab,x?.s);return go('market');
 case 'garden':return go('garden');
 case 'buy':tradeTab('market','buy');return go('market');
 case 'res':return reserve19(x)
 case 'stall':closePop();tradeTab('market','upgrade');return go('market');
 case 'reserve':{const n=$('inv-res').valueAsNumber;if(!Number.isSafeInteger(n)||n<0)return toast('Введите целое неотрицательное число');closePop();return run({type:'setReserve',species:x.s,profile:w.canonical(x.p),count:n},'Резерв обновлён')}
 case 'capacity':return capacity19()
 case 'upgrade':closePop();return run({type:'upgradeBasket',target:S.basketLevel+1},'Корзина расширена')
 }
 render(true)
});
})();
