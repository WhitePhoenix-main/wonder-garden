;(()=>{
'use strict'
const names={
  soil:['Плодородная почва','Скорость роста','garden'],
  harvest:['Богатый урожай','Средний урожай','bag'],
  seeds:['Семенное наследие','Средний выход семян','seed'],
  breeder:['Талант селекционера','Шанс гибридизации','dev'],
  trade:['Искусство торговли','Цена продажи','market'],
  storage:['Большое хранилище','Мест в корзине','bag'],
  nursery:['Развитый питомник','Пассивное производство','nursery'],
  landscaping:['Благоустройство','Место для декора D02','decor'],
  horizons:['Новые горизонты','Шаг к Цветочной долине','book']
}
const ranks=['Начинающий садовод','Ботаник','Селекционер','Опытный садовод','Мастер селекции','Хранитель сада','Великий ботаник','Легендарный селекционер']
const chapters=[
  ['Пробуждение','radish',['Собрать первый урожай','garden'],['Посадить клубнику','garden'],['Открыть 5 грядок','garden'],['Посадить подсолнечник','garden']],
  ['Первые чудеса','strawberry',['Открыть первый рецепт','genetics','solar_strawberry'],['Восстановить питомник','genetics'],['Посадить первый гибрид','bag'],['Извлечь семя из урожая гибрида','bag']],
  ['Живой сад','sunflower',['Нанять Листика','helper'],['Включить автопродажу','market'],['Купить украшение','decor'],['Открыть 8 грядок','garden']],
  ['Тайны лунного света','blueberry',['Открыть ягодный гибрид','genetics','moonberry'],['Открыть гибрид с золотистыми лепестками','genetics','golden_flower'],['Открыть гибрид клевера','genetics','honey_clover'],['Открыть гибрид с кристаллами','genetics','crystal_flower']],
  ['Звезда сада','moonflower',['Улучшить грядку до III уровня','garden'],['Открыть гибрид IV тира','genetics','star_orchid'],['Изучить 12 видов','book'],['Открыть 16 грядок','garden']]
]
const paths=[
 ['Садовод','garden',['allSpecies','Все виды','Посадить все 12 видов','book'],['gardenComplete','Поляна расцвела','Изучить 12 видов и открыть 16 грядок','garden'],['advancedGreenhouse','Развитый питомник','Улучшить питомник до III уровня','nursery'],['valleyComplete','Долина освоена','Открыть 8 грядок в Цветочной долине','map']],
 ['Селекция','dev',['firstCross','Первый опыт','Забрать результат скрещивания','genetics'],['foundRare','Редкая находка','Посадить редкое растение или лучше','garden'],['multiTrait','Несколько признаков','Посадить растение с двумя полезными признаками','genetics'],['cleanRare','Чистая редкая линия','Посадить редкое растение или лучше без недостатков','book'],['foundEpic','Эпическая находка','Посадить эпическое растение или лучше','garden'],['foundLegendary','Легендарная находка','Посадить легендарное растение','garden']],
 ['Коллекция','book',...['обычные','необычные','редкие','эпические','легендарные'].map((name,i)=>['all_'+WG.rarities[i],'Все '+name,'Собрать 12 видов этой редкости','book']),['fullCollection','Полная коллекция','Открыть 60 сочетаний вида и редкости','book']],
 ['Предпринимательство','market',['firstOrder','Первый заказ','Выполнить заказ на рынке','market'],['tenOrders','Десять заказов','Выполнить 10 заказов на рынке','market'],['advancedStall','Развитая лавка','Улучшить лавку до III уровня','market'],['seedReserve','Семенной резерв','Накопить семена до заданного резерва','bag'],['automatedGarden','Автоматизированный сад','Включить автопосадку с Листиком IV уровня','helper']],
 ['Создание сада','decor',['harmony100','Гармония 100','Набрать 100 гармонии на стартовой поляне','decor'],['harmony200','Гармония 200','Набрать 200 гармонии на стартовой поляне','decor'],['bridgeRestored','Путь в долину','Открыть Цветочную долину','map'],['valleyDecor','Декор долины','Установить три украшения в долине','map']]
]
const destinations={map:'Карта',dev:'Развитие',market:'Рынок',nursery:'Питомник',garden:'В сад',book:'Альманах',genetics:'Генетика',bag:'Инвентарь',decor:'Декор',helper:'Листик',medals:'Журнал'}
const tabs=(prefix,choices,active)=>'<div class="tabs dv-tabs">'+choices.map(([key,label])=>'<button type="button" class="'+(key===active?'active':'')+'" aria-pressed="'+(key===active)+'" data-dv="'+prefix+' '+key+'">'+label+'</button>').join('')+'</div>'
const btn=(action,txt,cls='',off=false)=>'<button type="button" class="btn '+cls+'" data-dv="'+action+'" '+(off?'disabled':'')+'>'+txt+'</button>'
const link=(dest,label,cls='')=>btn('to '+dest,label||destinations[dest],cls)
const money=(n,what='leaf')=>'<span class="dv-n">'+icon(what,19)+n+'</span>'
const progress=(done,total)=>'<span class="dv-bar"><i style="width:'+Math.min(100,100*done/total)+'%"></i></span>'
const stat=(done,total)=>'<span class="dv-stat">'+done+' / '+total+'</span>'
let chosen,treeTab,journalTab,chapter,path,where,shelf,pick
window.resetDev=()=>{chosen=null;treeTab='tree';journalTab='tasks';chapter=null;path=0;where=null;shelf='shop';pick=null}
window.openGoals=tab=>{journalTab=tab==='achievements'?tab:'tasks';chapter=null}
window.resetDev()
const fruit=[A6['bud24-1'],A6['bud24-2'],A6['bud24-3'],A6['bud24-4'],A6['bud24-5'],A6['bud24-6'],A6['bud24-7'],A6['bud24-8'],A6['bud24-9']]
const twigs={
 soil:[29,77,0],harvest:[14,61,1],seeds:[23,34,2],breeder:[14,14,3],
 trade:[50,31,4],storage:[37,13,5],nursery:[63,13,6],
 landscaping:[70,76,7],horizons:[82,55,8]
}
function grove24(){
 if(!Object.hasOwn(twigs,chosen))chosen='soil'
 const rules=WG.developmentUpgrades,stock=S.development.leaves
 const state=id=>WG.developmentIssue(S,id), issue=state(chosen)
 const {cost,requires,effect}=rules[chosen], [,,i]=twigs[chosen]
 const done=issue==='developmentPurchased',locked=issue==='developmentPrerequisite'
 const branch=i<4?'Выращивание':i<7?'Хозяйство':'Территория'
 const lines=[],nodes=[]
 for(const [id,[x,y,k]] of Object.entries(twigs)){
   const r=rules[id],prior=r.requires,st=state(id),paid=st==='developmentPurchased',closed=st==='developmentPrerequisite'
   if(prior){
    const [u,v]=twigs[prior]
    const d=`M${u} ${v} C${u} ${v-13} ${x} ${y+13} ${x} ${y}`
    lines.push(`<g data-target="${id===chosen}" data-origin="${prior}" class="${paid?'paid':!closed?'open':''}"><path d="${d}"/><path d="${d}"/><path d="${d}" pathLength="1"/></g>`)
   }
   const name=names[id][0]
   nodes.push(`<button data-focus="${locked&&id===requires?'needed':''}" class="gem24 ${closed?'closed':paid?'paid':''}" style="left:${x}%;top:${y}%" data-dv="node ${id}" title="${name}" aria-label="${name}, ${paid?'изучено':closed?'закрыто':r.cost+' листиков'}" aria-pressed="${id===chosen}"><img alt="" src="${fruit[k]}"><span>${paid?icon('check',18):closed?icon('lock',17):money(r.cost)}</span></button>`)
 }
 const desc=['Скорость роста','Средний урожай','Выход семян','Шанс гибридизации','Цена продажи','Мест в инвентаре','Производство питомника'][i]
 const effectText=desc?desc+' <strong>+'+effect+(i===3?' п. п.':i===5?'':'%')+'</strong>':i===7?'Дополнительное место для декора · D02':'Открывает доступ к тропе в долину'
 const hint=done?'Изучено · действует постоянно':locked?'Сначала «'+names[requires][0]+'»':issue?'Не хватает '+money(cost-stock):'Останется '+money(stock-cost)
 const action=locked?btn('node '+requires,'К условию','primary'):done?(i===8?link('map','К карте'):i===7?btn('d02','К месту D02'):btn('node '+chosen,'Изучено','',true)):btn('buy '+chosen,'Изучить за '+money(cost),'primary',!!issue)
 return `<section class="grove24"><div class="tree24"><svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">${lines.join('')}</svg>${nodes.join('')}<div class="score24">Изучено &nbsp;${S.development.purchased.length} / 9</div></div>
 <aside class="growth-detail" tabindex="-1" aria-live="polite">
 <div class="family24">${spriteM2(i<4?'can':i<7?'fruitstand':'map',36)}${branch}</div>
 <div class="stand24"><img class="art24" alt="" src="${fruit[i]}"></div>
 <h2>${names[chosen][0]}</h2><p class="effect24">${effectText}</p>
 <div class="foot24"><p>${hint}</p>${action}</div></aside></section>`
}
function bloom24(id){
 const node=document.querySelector('.tree24 .gem24[aria-pressed=true]')
 if(!node || matchMedia('(prefers-reduced-motion: reduce)').matches)return
 node.animate([{scale:1},{scale:.92,offset:.12},{scale:1.19,offset:.38,filter:'brightness(1.34) drop-shadow(0 0 12px gold)'},{scale:1}],{duration:790,easing:'ease-out'})
 document.querySelectorAll('.tree24 g[data-origin="'+id+'"] path:last-child').forEach(line=>{
   line.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:800,delay:170,fill:'backwards',easing:'ease-out'})
 })
 for(let i=0;i<12;i++){
   const ray=document.createElement('i'),theta=i*Math.PI/6
   ray.className='pollen24'
   node.append(ray)
   const dx=Math.cos(theta),dy=Math.sin(theta),dist=70+i%3*13
   ray.animate([{left:50+dx*34+'%',top:50+dy*34+'%',opacity:0},{opacity:1,offset:.23},{left:50+dx*dist+'%',top:37+dy*dist+'%',opacity:0,scale:.4}],{duration:780+i%4*70,delay:80,fill:'both'}).finished.then(()=>ray.remove(),()=>ray.remove())
 }
}
const pages25=[[A6['chapter25-1'],A6['chapter25-2'],A6['chapter25-3'],A6['chapter25-4'],A6['chapter25-5']],[A6['path25-1'],A6['path25-2'],A6['path25-3'],A6['path25-4'],A6['path25-5']]]
const seals25=[A6['bud24-1'],A6['bud24-4'],A6['seal25-3'],A6['bud24-5'],A6['bud24-8']]
function journalView(){
 const tasks=journalTab==='tasks',j=WG.journal(S),groups=tasks?chapters:paths
 const flags=tasks?j.chapters:groups.map(g=>g.slice(2).map(([id])=>S.achievements.includes(id)))
 const count=arr=>arr.filter(Boolean).length
 const total=flags.flat(),first=flags.findIndex(a=>!a.every(Boolean)),selected=tasks?(chapter??Math.max(0,first)):path
 const group=groups[selected],list=flags[selected],done=count(list),next=list.findIndex(v=>!v)
 const rows=groups.map(([name,k],i)=>{
  const n=count(flags[i]),len=flags[i].length
  return `<button type="button" class="choice25" aria-pressed="${i===selected}" aria-label="${name}, ${n} из ${len}" title="${name}" data-dv="chapter ${i}">
    ${tasks?pic(k,62):'<img alt="" src="'+seals25[i]+'">'}<span>${name.replace('Предпринимательство','Предпринима&shy;тельство')}${progress(n,len)}</span><b>${n}/${len}</b></button>`
 }).join('')
 const items=group.slice(2).map((a,i)=>{
  const ok=list[i],target=tasks?a[1]:a[3],bonus=!tasks&&WG.developmentRewards.task[a[0]]
  const title=tasks?a[2]&&S.revealed.includes(a[2])?'Открыть вид «'+nameOf(a[2])+'»':a[0]:a[1]
  const urgent=tasks&&i===next,paid=bonus&&S.development.claimed.includes('task:'+a[0])
  const mark=tasks?stampM2(ok?'done':urgent?'quill':'mail'):'<img alt="" src="'+seals25[selected]+'">'+(ok?stampM2('done'):'')
  const info=tasks?'':'<small>'+a[2]+'</small>'
  const prize=bonus?'<small class="prizeM2">'+(paid?'Начислено ':'Награда ')+money('+'+bonus)+'</small>':''
  return `<div class="goal25 ${ok?'met25':''} ${urgent?'urgentM2':''}">
    <span class="markM2" role="img" aria-label="${ok?'Выполнено':'В процессе'}">${mark}</span>
    <div>${urgent?'<small class="leadM2">Ближайшая цель</small>':''}<b>${title}</b>${info}${prize}</div>
    ${ok?'':link(target,undefined,(urgent||!tasks&&i===next)?'primary':'')}
    </div>`
 })
 // The current objective is above the fold even on a short phone.
 if(tasks&&next>0)items.unshift(...items.splice(next,1))
 const harmony=WG.harmony(S)
 const title=tasks?'Глава '+(selected+1):'Достижения'
 return `<section class="journal25 ${tasks?'questM2':'prizeBookM2'}">
 <div class="jIndex">
  <div class="rank25"><img src="${seals25[2]}" alt=""><div><small>Ранг садовода</small>${ranks[j.rank]}</div></div>
  <div class="choices25" role="group" aria-label="${tasks?'Главы':'Группы достижений'}">${rows}</div>
  <div class="jTotal">${tasks?'Выполнено':'Получено'} <b>${count(total)} / ${total.length}</b></div>
 </div>
 <div class="tabs25" role="group" aria-label="Раздел журнала">${['Задания','Достижения'].map((t,i)=>`<button class="btn ${tasks===!i?'primary':''}" aria-pressed="${tasks===!i}" data-dv="journal ${i?'achievements':'tasks'}">${i?stampM2('award'):ink17('journal')}${t}</button>`).join('')}</div>
 <div class="banner25" style="background-image:url('${pages25[tasks?0:1][selected]}')"><small>${title} &nbsp; · &nbsp; ${done} / ${list.length}</small><h2 class="${group[0].length>17?'longM2':''}">${group[0]}</h2></div>
 <div class="goals25" tabindex="0" aria-label="${group[0]}" data-scroll="journal-${journalTab}-${selected}">${items.join('')}</div>
 <div class="harmony25">${spriteM2('flower',30)}<b>Гармония &nbsp;${harmony}</b>${WG.balance.harmonyMilestones.map(v=>`<span class="${v<=harmony?'hit25':''}">${v<=harmony?stampM2('done'):''}${v}</span>`).join('')}</div>
 </section>`
}

function decoArt(id,size=62){
 return '<img class="dv-art" alt="" width="'+size+'" height="'+size+'" src="'+A6[id]+'">'
}
const home=['southwest','garden_clearing','southeast','northeast','northwest']
const slots=()=>S.activeIsland==='valley'?WG.valley.decorSlots.map(d=>d.id):home
const short=i=>(S.activeIsland==='valley'?'V':'D')+'0'+(i+1)
const here=i=>WG.decorationAt(S,slots()[i])
const permitted=i=>WG.decorSlotUnlocked(S,slots()[i])
const title=id=>WG.decorInfo[id].nameRu
window.slotAt=(i,size=64)=>here(i)?decoArt(here(i).type,size):''
window.devBack=()=>{if(pick==null)return false;pick=null;refresh('.dv-preview');return true}
window.editSlot=i=>{where=slots()[i]?i:null; pick=null; shelf='shop'}
function draft(){
  if(pick===null)return null
  const target=slots()[where],occupant=here(where),replaceId=occupant?.id??null
  const own=S.decorations.find(d=>d.id===pick),store=!!own&&own.id===replaceId
  const command=store?{type:'storeDecor',id:own.id}:own?{type:'placeDecor',id:own.id,slot:target,replaceId}:{type:'buyDecor',decor:pick,slot:target,replaceId}
  const type=own?.type||pick
  if(!WG.isDecorType(type))return null
  const price=own?0:WG.decorInfo[type].cost
  const copy={...S,coins:Math.max(S.coins,price),decorations:S.decorations.map(d=>({...d}))}
  if(!WG.decorate(copy,command).ok)return null
  return {copy,command,type,price,store,own}
}
// The studio is a small working copy of the active field. The plan is never saved
// until it is committed using the existing decorate command.
function layout(plan){
 const valley=S.activeIsland==='valley'
 const positions=valley?[[12,38],[12,76],[34,81],[63,81],[89,60],[84,26]]:[[10,40],[14,76],[36,82],[64,82],[88,57]]
 const dots=slots().map((slot,i)=>{
   const item=WG.decorationAt(plan?.copy??S,slot),lock=!permitted(i)
   const status=lock?'Закрыто':item?title(item.type):'Свободно'
   return `<button type="button" class="dv-spot ${lock?'dv-shut':''}" style="left:${positions[i][0]}%;top:${positions[i][1]}%" aria-label="${short(i)} · ${status}" aria-pressed="${i===where}" data-dv="spot ${i}">
    ${item?decoArt(item.type,72):icon(lock?'lock':'plus',24)}<small>${short(i)}</small></button>`
 }).join('')
 const beds=landIDs().map(j=>{
   const bed=S.plots[j],phase=bed.plant?growth6(bed.plant):null
   return `<i style="background-image:url('${A6[artKey6(bed.open?'bed_'+bed.level:fallow14(j))]}')">${phase?'<img alt="" src="'+A6[phase]+'">':''}</i>`
 }).join('')
 const houses=valley?'':`<div class="m3-houses" aria-hidden="true">${['stall','laboratory','greenhouse'].map(f=>'<img alt="" src="'+A6[artKey6(facade14(f,level14(f)))]+'">').join('')}</div>`
 return `<div class="dv-plan ${valley?'valleyM1':''}">${houses}<div aria-hidden="true" class="dv-plots">${beds}</div>${dots}</div>`
}
function selection(plan){
 const existing=here(where),label=short(where)
 let heading,info,buttons='',art=plan?.type||existing?.type
 if(!permitted(where)){
   const study=slots()[where]===WG.developmentDecorSlot
   heading=icon('lock',20)+' Закрыто'
   info=study?'Изучите «Благоустройство».':'Посадите первый гибрид, чтобы украсить это место.'
   buttons=study?btn('study landscaping','К улучшению','primary'):link(S.revealed.length?'bag':'genetics',null,'primary')
 }else if(!plan){
   heading=existing?title(existing.type):'Свободное место'
   info=existing?'Выберите замену или уберите украшение.':shelf==='shop'?'Выберите украшение в лавке и примерьте его на поляне.':'Выберите своё украшение для установки.'
   if(existing)buttons=btn('item '+existing.id,'Убрать в хранилище')
 }else{
   const {type,price,store,own}=plan
   const swap=!store&&own?.slot&&existing
   const duplicate=!store&&!own&&S.decorations.some(d=>d.type===type&&d.slot!==null&&d.slot!==slots()[where]&&WG.decorIsland(d.slot)===S.activeIsland)
   const labelBtn=store?'Убрать':price?'Купить за '+money(price,'coin'):swap?'Обменять':own.slot?'Переместить':'Поставить'
   heading=title(type)
   info=price>S.coins?'Не хватает '+money(price-S.coins,'coin'):
     store?'В хранилище, без возврата монет.':
     swap?'Места поменяются бесплатно.':
     (duplicate?'Повтор без бонуса. ':'')+(existing?'«'+title(existing.type)+'» уйдёт в хранилище.':own?'Установка бесплатна.':'Останется '+money(fmt(S.coins-price),'coin'))
   buttons=btn('cancel','Отмена')+btn('confirm',labelBtn,'primary',price>S.coins)
 }
 const detail=art?decoArt(art,128):icon(permitted(where)?'hammer':'lock',54)
 return `<div class="dv-preview" aria-live="polite" tabindex="-1">
  <div class="m3-cameo" aria-hidden="true">${detail}</div><div class="m3-receipt">
  <div class="dv-sub">${label} · ${heading}</div><p>${info}</p>${buttons?'<div class="m3-commands">'+buttons+'</div>':''}</div></div>`
}
function decorView(){
 if(where===null||!slots()[where]){const i=slots().findIndex((_,j)=>permitted(j)&&!here(j));where=i>=0?i:Math.max(0,slots().findIndex((_,j)=>permitted(j)))}
 const plan=draft(),h=WG.harmonySources(S,S.activeIsland),total=WG.harmony(S,S.activeIsland)
 const shop=shelf==='shop'
 function tile(id,item){
   const info=WG.decorInfo[id],key=item?item.id:id,pos=item?slots().indexOf(item.slot):-1
   const cost=shop?money(info.cost,'coin'):item.slot===null?'На хранении':pos>=0?short(pos):'Другая поляна'
   return `<button type="button" class="dv-tile" aria-pressed="${pick===key}" data-dv="${shop?'shop ':'item '}${key}">
    <span class="m3-sample">${decoArt(id,118)}</span><b>${info.nameRu}</b><span class="m3-value">${cost}</span></button>`
 }
 const list=shop?WG.decorIds.map(id=>tile(id)).join(''):S.decorations.map(d=>tile(d.type,d)).join('')
 return `<div class="dv-studio">
 <section class="dv-place">
   <div class="dv-top"><h3>${S.activeIsland==='green'?'Стартовая поляна':'Цветочная долина'}</h3>
   <b>${spriteM2('flower',30)}Гармония ${total}${plan?' → '+WG.harmony(plan.copy,S.activeIsland):''}</b></div>
   ${layout(plan)}
   <div class="dv-parts">Растения ${h.plants} &nbsp;·&nbsp; ${S.activeIsland==='green'?'Здания':'Поляна'} ${h.buildings} &nbsp;·&nbsp; Декор ${h.decorations}</div>
   ${selection(plan)}
 </section>
 <section class="dv-items">
  ${tabs('shelf',[['shop','Лавка'],['owned','Мой декор · '+S.decorations.length]],shelf)}
  <div class="dv-catalog ${shop?'':'m3-owned'}" data-scroll="decor-${shelf}" aria-label="Украшения">${list||'<p>Здесь появятся купленные украшения.</p>'}</div>
  <div class="m3-shop-foot"><p>Только первое украшение каждого вида на поляне повышает гармонию.</p>${link('garden','Вернуться в сад')}</div>
 </section></div>`
}

window.devView=route=>{
  if(route==='medals')requestAnimationFrame(()=>{
    const a=document.querySelector('.choice25[aria-pressed="true"]')
    if(a&&a.parentElement.scrollWidth>a.parentElement.clientWidth)a.parentElement.scrollLeft=a.offsetLeft-a.parentElement.offsetLeft
  })
  return '<div class="dv">'+(route==='medals'?journalView():route==='decor'?decorView():grove24())+'</div>'
}
function refresh(selector){
  render()
  const node=selector?document.querySelector('.dv '+selector):null
  if(node){
    node.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
    node.focus({preventScroll:true})
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-dv]')
  if(!b||b.disabled)return
  const [op,arg]=b.dataset.dv.split(' ')
  switch(op){
    case 'to':pick=null;chosen=null;go(arg);return
    case 'tree':refresh();return
    case 'branch':refresh();return
    case 'node':chosen=arg;refresh('.growth-detail');return
    case 'buy':
      if(chosen!==arg||WG.developmentIssue(S,arg))return
      if(run({type:'buyDevelopment',upgrade:arg}))bloom24(arg)
      document.querySelector('.growth-detail')?.focus({preventScroll:true})
      return
    case 'study':pick=null;chosen=arg;go('dev');return
    case 'd02':window.editSlot(1);go('decor');return
    case 'journal':journalTab=arg;refresh('.choice25[aria-pressed="true"]');return
    case 'chapter':if(journalTab==='tasks')chapter=Number(arg);else path=Number(arg);refresh('.choice25[aria-pressed="true"]');return
    case 'spot':where=Number(arg);if(!permitted(where)||pick===here(where)?.id)pick=null;refresh('.dv-preview');return
    case 'shelf':shelf=arg;pick=null;break
    case 'shop':case 'item':{
      if(!permitted(where)){refresh('.dv-preview');toast('Сначала выберите доступное место');return}
      const key=op==='shop'?arg:Number(arg)
      pick=pick===key?null:key;refresh('.dv-preview');return
    }
    case 'cancel':pick=null;refresh('.dv-preview');return
    case 'confirm':{
      const plan=draft()
      if(!plan||S.coins<plan.price)return
      pick=null
      run(plan.command,plan.store?'Украшение убрано в хранилище':'Украшение на месте')
      return
    }
  }
  refresh('[data-dv="'+b.dataset.dv+'"]')
})
})()
