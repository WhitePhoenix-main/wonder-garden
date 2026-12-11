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
/* Stage 06.23 snapshot: the original progression remains playable in a compact list. */
const legacyPaths = [
 ['Выращивание',['soil','harvest','seeds','breeder']],
 ['Хозяйство',['trade','storage','nursery']],
 ['Территория',['landscaping','horizons']]
];
function legacyEffect(id){
 const value=WG.developmentUpgrades[id].effect;
 return ({soil:`Рост ускоряется на ${value}%`,harvest:`Средний урожай увеличивается на ${value}%`,seeds:`Выход семян увеличивается на ${value}%`,breeder:`Шанс селекции увеличивается на ${value} п. п.`,trade:`Стоимость продажи повышается на ${value}%`,storage:`Вместимость инвентаря +${value}`,nursery:`Пассивное производство +${value}%`,landscaping:'Открывает место для декора',horizons:'Открывает развитие территории'})[id];
}
function legacyDev(){
 if(!chosen||!WG.developmentUpgrades[chosen])chosen='soil';
 const upgrades=WG.developmentUpgrades,selected=upgrades[chosen],issue=WG.developmentIssue(S,chosen),req=selected.requires;
 const display=legacyPaths.map(([label,ids])=>`<section class="dv-legacy-group"><h3>${label}</h3>${ids.map(id=>{
   const u=upgrades[id],state=WG.developmentIssue(S,id);
   return `<button type="button" class="dv-legacy-row" data-dv="node ${id}" data-state="${state||'ready'}" aria-pressed="${chosen===id}"><b>${names[id][0]}</b><small>${state==='developmentPurchased'?'✓ Изучено':state==='developmentPrerequisite'?'🔒 Требует «'+names[u.requires][0]+'»':state==='noLeaves'?'Не хватает листиков':'Можно изучить'} · ${u.cost} листиков</small></button>`;
 }).join('')}</section>`).join('');
 const owned=issue==='developmentPurchased',locked=issue==='developmentPrerequisite',poor=issue==='noLeaves';
 return `<section class="dv-legacy"><header class="dv-legacy-header"><div><h2>Развитие сада</h2><p>Постоянные улучшения и полезные открытия</p></div><b>${S.development.purchased.length} / ${Object.keys(upgrades).length}</b></header><div class="dv-legacy-main"><div class="dv-legacy-catalog">${display}</div><aside class="dv-legacy-detail" tabindex="-1"><span class="kicker">Улучшение</span><h3>${names[chosen][0]}</h3><p>${legacyEffect(chosen)}</p><p><b>Стоимость: ${selected.cost} листиков</b> · В запасе ${S.development.leaves}</p>${locked?`<p>Сначала откройте «${names[req][0]}».</p>`:''}${btn('buy '+chosen,owned?'Уже изучено':locked?'Недоступно':poor?'Недостаточно листиков':'Изучить улучшение','primary',!!issue)}</aside></div></section>`;
}
function journalView(){
  const tasks=journalTab==='tasks',j=WG.journal(S),groups=tasks?chapters:paths,flags=tasks?j.chapters:groups.map(g=>g.slice(2).map(([id])=>S.achievements.includes(id)))
  const count=arr=>arr.filter(Boolean).length
  const total=flags.flat(),first=flags.findIndex(a=>!a.every(Boolean)),selected=tasks?(chapter??Math.max(0,first)):path
  const group=groups[selected],list=flags[selected],done=count(list)
  const rows=groups.map(([name,k],i)=>{
    const n=count(flags[i])
    return '<button type="button" class="dv-chapter" aria-pressed="'+(i===selected)+'" data-dv="chapter '+i+'">'+(tasks?pic(k,40):'<span class="dv-sigil">'+icon(k,22)+'</span>')+'<span class="dv-text"><b>'+name+'</b>'+progress(n,flags[i].length)+'</span>'+stat(n,flags[i].length)+'</button>'
  }).join('')
  const listHtml=group.slice(2).map((a,i)=>{
    const ok=list[i],target=tasks?a[1]:a[3],bonus=!tasks&&WG.developmentRewards.task[a[0]]
    const title=tasks?a[2]&&S.revealed.includes(a[2])?'Открыть вид «'+nameOf(a[2])+'»':a[0]:a[1]
    return '<div class="dv-objective '+(ok?'dv-complete':'')+'"><span class="dv-seal" aria-label="'+(ok?'Выполнено':'В процессе')+'">'+(ok?icon('check',21):tasks?i+1:icon('medals',19))+'</span><div class="dv-text"><b>'+title+'</b>'+(!tasks?'<small>'+a[2]+'</small>':'')+
     (bonus?'<small>'+(S.development.claimed.includes('task:'+a[0])?'Начислено ':'Награда ')+money('+'+bonus)+'</small>':'')+'</div>'+(ok?'':link(target))+'</div>'
  }).join('')
  const harmony=WG.harmony(S)
  return '<div class="dv-head">'+tabs('journal',[['tasks','Задания'],['achievements','Достижения']],journalTab)+'<div class="dv-count">'+icon('medals',20)+stat(count(total),total.length)+'</div></div>'+
    '<div class="dv-journal"><div class="dv-left"><div class="dv-rank">'+icon('medals',34)+'<div class="dv-text"><small>Ранг садовода</small><h3>'+ranks[j.rank]+'</h3></div></div><div class="dv-nav" data-scroll="chapters">'+rows+'</div></div>'+
    '<section class="card dv-sheet"><div class="dv-title">'+(tasks?'<small>Глава '+(selected+1)+'</small>':'')+'<h2>'+group[0]+'</h2>'+stat(done,list.length)+'</div>'+listHtml+
    '<div class="dv-harmony"><span>Гармония <b>'+harmony+'</b></span><div>'+WG.balance.harmonyMilestones.map(v=>'<span class="'+(v<=harmony?'dv-hit':'')+'">'+(v<=harmony?'✓ ':'')+v+'</span>').join('')+'</div></div></section></div>'
}
// Each illustration is a symbol-sized, self-contained vector for both the board and the garden.
const blooms=(pink=false)=>[[14,27,10],[22,18,11],[31,15,11],[43,20,10],[49,29,9],[34,27,10]].map(([x,y,r],i)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+(pink?['#bb6377','#dc7885','#faafaa','#ef919a','#db8088','#e99692']:['#4a7b57','#65944c','#99ae52','#869d48','#5f873e','#8a9b42'])[i]+'" stroke="none"/><circle cx="'+(x-3)+'" cy="'+(y-3)+'" r="3" fill="'+(pink?'#ffdfbd':'#fff9b2')+'" stroke="none"/>').join('')
const light='<path fill="#714632" d="M29 52h6V32h-6zM24 55h16l-3-6H27z"/><path fill="#ffe998" d="M18 16h28l-5 21H23Z"/><path fill="#975934" d="M14 17l15-9 3-5 3 5 15 9ZM22 36h20v4H22Z"/><path d="M26 18l1 17m11-17-1 17" fill="none"/><path d="M32 20l4 7-4 5-4-5z" fill="#fffce8" stroke="none"/>'
const art={
 bench:'<path fill="#855b3e" d="M12 54v-20h5v20zm35 0v-20h5v20zM12 39V17h5v22zm35 0V17h5v22z"/><path fill="#c68747" d="M8 18h48v9H8zm0 10h48v8H8zM4 46l6-9h44l6 9z"/><path fill="#9e653a" d="M4 45h56v4H4z"/><path d="M10 20h42M9 41h44" stroke="#fbd597"/><path d="M9 42Q7 26 3 42m51 0q5-16 7 0" stroke-width="3.5" fill="none"/>',
 lantern:light,
 magic_lantern:light.replace('#ffe998','#c7c2ff').replace('#975934','#72577a')+'<path fill="#ffe9a7" stroke="#b48455" d="M8 14l2 6 5 2-5 1-2 6-2-6-5-1 5-2zm44 14 2 5 5 2-5 2-2 6-2-6-4-2 4-2zM32 15l1 3 3 1-3 1-1 4-1-4-3-1 3-1z"/>',
 flower_arch:'<path d="M12 54V30a20 20 0 0 1 40 0v24" stroke="#5e482f" stroke-width="8" fill="none"/><path d="M12 54V30a20 20 0 0 1 40 0v24" stroke="#d4a968" stroke-width="4" fill="none"/><g transform="translate(0 -2) scale(1 .8)">'+blooms()+'</g><path fill="#698546" d="M9 56C0 53 4 39 12 42c4-13 13 11 3 14zm40-2c-7-4-2-18 4-11 7-4 10 9 2 12z"/>'+[[8,26],[20,17],[30,8],[46,17],[55,27],[17,44],[52,42]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="4" stroke="#b4536a" fill="#fa99ab"/><circle cx="'+x+'" cy="'+y+'" r="1.4" stroke="none" fill="#ffe9bc"/>').join(''),
 sakura:'<path fill="#99583f" d="M20 53c10-3 10-18-5-27l13 6v-9l5 11 10-12-6 15c-4 4 0 14 7 16Z"/>'+blooms(true)+'<path d="m12 36 3 1m32 5 3-1M8 43l2 2m44-6 2 1" stroke="#ffe1ce" stroke-width="3"/>',
 fountain:'<path fill="#838d98" d="M23 52l6-22h6l6 22zm6-18V14h6v20z"/><path fill="#bbbbb1" d="M6 43q1 15 26 14 23 1 26-14zM17 25q1 11 15 10 14 1 15-10z"/><g fill="#82cbc7"><ellipse cx="32" cy="43" rx="26" ry="5"/><ellipse cx="32" cy="25" rx="15" ry="4"/></g><path d="M15 43q0-16 7-16m27 16q0-16-7-16M24 24C15 6 28 1 32 20 36 1 49 6 40 24" fill="none" stroke="#d3ffef" stroke-width="3"/><path d="M32 27V8" stroke="#99c5e6" stroke-width="3"/><circle cx="32" cy="6" r="4" fill="#ffeeae"/>',
 apiary:'<path fill="#805333" d="M17 53v-10h6v10zm24 0v-10h6v10z"/><path fill="#e5a744" d="M13 44V23l19-14 19 14v21zm-4 0h46v4H9z"/><path d="M14 26h36m-36 7h36m-36 6h36" stroke="#a66234"/><path fill="#bd6340" d="M7 23 32 5l25 18-2 4-23-15-23 15Z"/><path fill="#714532" d="M27 44V34a5 5 0 0 1 10 0v10z"/><path fill="#fff39b" d="m32 17 4 4-4 4-4-4z"/>',
 statue:'<path d="M13 53v-5h5v-5h28v5h5v5Z" fill="#a19286"/><path fill="#d5c4a5" d="M20 42q-10-4-1-17C6 19 17 4 24 13q9-5 16 0c10-8 17 7 6 12q8 11-2 17Z"/><path fill="#f1dfbb" d="M23 34q9-12 18 0 0 9-9 8-9 0-9-8Z"/><path d="M25 26h.1m14 0h.1M31 33h2" stroke-width="4"/><path fill="#88a65f" d="M31 12Q20 14 21 5q10-1 10 7 3-11 13-9-2 12-13 9z"/>'
}
function decoArt(id,size=62){
  return '<svg class="dv-art" xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 64 64" aria-hidden="true" stroke="#684735" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><ellipse cx="32" cy="54" rx="26" ry="6" fill="#465331" opacity=".32" stroke="none"/><path fill="#79924d" stroke="none" d="M7 55q21-11 48 0-10 7-48 0z"/>'+art[id]+'<path stroke="#567840" stroke-width="3" fill="none" d="m9 54-4-5m5 5 1-6m39 7 1-5m1 5 5-5"/><path stroke="#f8df87" stroke-width="4" d="M13 53h.1M46 54h.1"/></svg>'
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
function layout(plan){
  const valley=S.activeIsland==='valley',positions=valley?[[9,19],[91,19],[9,76],[91,76],[36,83],[64,83]]:[[11,22],[11,78],[36,82],[64,82],[89,51]]
  const dots=slots().map((slot,i)=>{
    const item=WG.decorationAt(plan?.copy??S,slot),lock=!permitted(i)
    return '<button class="dv-spot '+(lock?'dv-shut':'')+'" style="left:'+positions[i][0]+'%;top:'+positions[i][1]+'%" type="button" aria-label="'+short(i)+' · '+(lock?'Закрыто':item?title(item.type):'Свободно')+'" aria-pressed="'+(i===where)+'" data-dv="spot '+i+'">'+(item?decoArt(item.type,46):icon(lock?'lock':'plus',22))+'<small>'+short(i)+'</small></button>'
  }).join('')
  const beds=Array.from({length:valley?8:16},(_,j)=>{
    const bed=S.plots[(valley?16:0)+4*((valley?1:3)-Math.floor(j/4))+j%4]
    return '<i class="'+(bed?.open?'':'dv-overgrown')+'">'+(bed?.plant?pic(bed.plant.species,23):'')+'</i>'
  }).join('')
  return '<div class="dv-plan"><div aria-hidden="true" class="dv-plots">'+beds+'</div>'+dots+'</div>'
}
function selection(plan){
  const existing=here(where),label=short(where)
  if(!permitted(where)){
    const needsLand=slots()[where]===WG.developmentDecorSlot
    return '<div class="dv-sub">'+icon('lock',18)+label+' · Закрыто</div><p>'+(needsLand?'Откройте «Благоустройство» в дереве развития.':'Посадите первый гибрид, чтобы украсить это место.')+'</p>'+link(needsLand?'dev':S.revealed.length?'bag':'genetics',null,'primary')
  }
  if(!plan)return '<div class="dv-sub">'+label+' · '+(existing?title(existing.type):'Свободное место')+'</div><p>'+(existing?'Выберите замену или уберите предмет.':'Выберите предмет в лавке или среди своих украшений.')+'</p>'+(existing?btn('item '+existing.id,'Убрать в хранилище'):'')
  const {type,copy,price,store,own}=plan
  const before=WG.harmony(S,S.activeIsland),after=WG.harmony(copy,S.activeIsland)
  const swap=!store&&own?.slot&&existing
  const labelBtn=store?'Убрать':price?'Купить за '+money(price,'coin'):swap?'Обменять':own.slot?'Переместить':'Поставить'
  const duplicate=!store&&!own&&S.decorations.some(d=>d.type===type&&d.slot!==null&&d.slot!==slots()[where]&&WG.decorIsland(d.slot)===S.activeIsland)
  const note=store?'Предмет останется в хранилище. Монеты не возвращаются.':swap?'Предметы поменяются местами бесплатно.':existing?'«'+title(existing.type)+'» отправится в хранилище.':own?'Установка бесплатна.':'После покупки останется '+money(fmt(S.coins-price),'coin')+'.'
  return '<div class="dv-sub">'+label+' · '+title(type)+'</div><p>Гармония <b>'+before+' → '+after+'</b></p><p>'+(price>S.coins?'Не хватает '+money(price-S.coins,'coin'):(duplicate?'Такое украшение уже даёт гармонию. ':'')+note)+'</p><div class="row">'+btn('cancel','Отмена')+btn('confirm',labelBtn,'primary',price>S.coins)+'</div>'
}
function decorView(){
  if(where===null||!slots()[where]){const i=slots().findIndex((_,j)=>permitted(j)&&!here(j));where=i>=0?i:Math.max(0,slots().findIndex((_,j)=>permitted(j)))}
  const plan=draft(),h=WG.harmonySources(S,S.activeIsland)
  const shop=shelf==='shop'
  function tile(id,item){
    const info=WG.decorInfo[id],key=item?item.id:id,pos=item?slots().indexOf(item.slot):-1
    const cost=shop?money(info.cost,'coin'):item.slot===null?'На хранении':pos>=0?short(pos):'Другая поляна'
    return '<button type="button" class="dv-tile" aria-pressed="'+(pick===key)+'" data-dv="'+(shop?'shop ':'item ')+key+'">'+decoArt(id)+'<b>'+info.nameRu+'</b><span>'+cost+'</span></button>'
  }
  const list=shop?WG.decorIds.map(id=>tile(id)).join(''):S.decorations.map(d=>tile(d.type,d)).join('')
  return '<div class="dv-studio"><div class="dv-place"><div class="dv-top"><h3>'+(S.activeIsland==='green'?'Стартовая поляна':'Цветочная долина')+'</h3><b>Гармония '+WG.harmony(S,S.activeIsland)+'</b></div>'+layout(plan)+'<div class="dv-parts">Растения '+h.plants+' · Здания '+h.buildings+' · Декор '+h.decorations+'</div><div class="card dv-preview" tabindex="-1" aria-live="polite">'+selection(plan)+'</div></div>'+
    '<div class="dv-items">'+tabs('shelf',[['shop','Лавка'],['owned','Мой декор · '+S.decorations.length]],shelf)+'<div class="dv-catalog">'+(list||'<p>Здесь появятся купленные украшения.</p>')+'</div><p class="dv-note">Гармонию даёт только первый предмет каждого вида на поляне.</p>'+link('garden','Вернуться в сад')+'</div></div>'
}
window.devView=route=>{
  if(route==='medals')requestAnimationFrame(()=>{
    const a=document.querySelector('.dv-chapter[aria-pressed="true"]')
    if(a&&a.parentElement.scrollWidth>a.parentElement.clientWidth)a.parentElement.scrollLeft=a.offsetLeft-a.parentElement.offsetLeft
  })
  return '<div class="dv">'+(route==='medals'?journalView():route==='decor'?decorView():legacyDev())+'</div>'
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
      run({type:'buyDevelopment',upgrade:arg},'Открыто улучшение «'+names[arg][0]+'»')
      document.querySelector('.dv-legacy-detail')?.focus({preventScroll:true})
      return
    case 'd02':window.editSlot(1);go('decor');return
    case 'journal':journalTab=arg;refresh('.dv-chapter[aria-pressed="true"]');return
    case 'chapter':if(journalTab==='tasks')chapter=Number(arg);else path=Number(arg);refresh('.dv-chapter[aria-pressed="true"]');return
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
