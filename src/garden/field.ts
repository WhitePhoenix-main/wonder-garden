import {portfolio} from '../game/folios'
import {g,btn,img,t,coin,leaves,time,bar,row,name,nav,cmd,line,genome,tip,ask,percent,openRecipe,chooseSeed,type View,type Page,type Species,type SeedPack,type Plant} from './ui'

export const bud=(id:Species)=>'bud'+[0,1,2,3,5,4,1,6,4,2,7,8][g.speciesIds.indexOf(id)]
export const stage=(p:Plant)=>!p.lives?'spent':p.readySince!==null?p.species:p.progress<.14?'seed':p.progress<.4?'sprout':
 p.species==='radish'?'young':bud(p.species)
const badge=(n:number|string)=>n?`<i class="badge">${n}</i>`:''
function nextStep(v:View){
 const {s}=v
 const hint=(text:string,page:Page='guide',id='')=>({text,page,id})
 const empty=g.plotIndices(s.activeIsland).find(i=>s.plots[i].open&&!s.plots[i].plant)??-1
 const seed=(id:Species)=>hint(({
  blueberry:t('Посади чернику','Plant blueberries'),radish:t('Посади редис','Plant a radish'),strawberry:t('Посади клубнику','Plant a strawberry'),
  sunflower:t('Посади подсолнух','Plant a sunflower'),solar_strawberry:t('Посади солнечную клубнику','Plant a sunberry')
 } as Partial<Record<Species,string>>)[id]??name(id),'seed','bed-'+empty)
 if(v.target||v.returning||v.move!==undefined)return hint(t('Выбери грядку','Pick a bed'),'field')
 if(s.tutorialSkipped)return hint(t('Чем помочь?','Need a hand?'),'helper')
 if(!s.sold){
   if(s.basket.length)return hint(t('Продай урожай на рынке','Sell crops at the market'),'market','market')
   const ready=s.plots.findIndex(b=>b.plant?.readySince!=null)
   if(ready>=0)return hint(t('Собери урожай!','Harvest your crop!'),'plant','bed-'+ready)
   const first=s.plots.findIndex(b=>b.plant?.lives)
   if(first>=0)return hint(g.sunlightDelay(s)?t('Скоро созреет!','Nearly ripe!'):t('Направь луч на росток','Give your sprout some sun'),'plant','bed-'+first)
   return seed('radish')
 }
 if(!s.revealed.length){
  if(g.letters(s).some(l=>l.ready))return hint(t('Тебе письмо с семенами!','Seeds in the mail!'),'mail','mail')
  if(s.crosses.some(c=>!c.collected))return hint(t('Проверь первый опыт','Check your experiment'),'lab','lab')
  const missing=(['strawberry','sunflower'] as const).find(id=>!g.crossSpecimens(s,g.crossing.guidedRecipe).some(p=>p.species===id&&p.lives))
  const cost=g.evolution.experiments[0].cost
  if(s.coins<cost&&!(missing&&s.seeds[missing])&&!s.crosses.some(c=>!c.collected)){
   if(g.basketCount(s))return hint(t('Продай плоды для опыта','Sell crops to fund the cross'),'market','market')
   if(g.gardenBatchTargets(s,'green','harvest').length)return hint(t('Собери урожай для продажи','Harvest a crop to sell'),'fruit','gather')
   if(empty>=0&&s.seeds.radish)return seed('radish')
  }
  if(missing&&empty>=0)return seed(missing)
  if(missing){
   const spent=s.plots.findIndex(b=>b.plant?.lives===0)
   if(spent>=0)return hint(t('Убери увядший росток','Clear the wilted plant'),'plot','bed-'+spent)
   return hint(t('Освободи грядку','Make room for a seed'),'guide')
  }
  return hint(t('Скрести клубнику с подсолнухом','Cross strawberry and sunflower'),'lab','lab')
 }
 if(s.seeds.solar_strawberry&&!s.planted.includes('solar_strawberry')&&empty<0){
  const spent=s.plots.findIndex(b=>b.plant?.lives===0)
  return spent>=0?hint(t('Освободи место для гибрида','Make space for your hybrid'),'plot','bed-'+spent):hint(t('Перенеси родителя в питомник','Store a parent in the nursery'),'nursery','nursery')
 }
 if(s.seeds.solar_strawberry&&!s.planted.includes('solar_strawberry')&&empty>=0)return seed('solar_strawberry')
 if(portfolio(s).some(x=>x.complete&&!x.paid))return hint(t('Собери страницу гербария','Bind a herbarium page'),'folios','book')
 if(g.letters(s).some(l=>l.ready))return hint(t('Загляни в почту!','Check your mail!'),'mail','mail')
 if(!s.development.purchased.length&&s.development.leaves>=g.developmentUpgrades.soil.cost)return hint(t('Улучши почву за листья','Spend leaves on better soil'),'grow','grow')
 if(s.plots.filter(p=>p.open).length===4&&s.coins>=g.balance.expansionCosts[0])return hint(t('Расширь сад','Expand your garden'),'grow','grow')
 if(s.crosses.some(c=>!c.collected&&c.readyAt<=g.greenhouseTime(s)))return hint(t('Забери семя из башни','Collect your seed'),'lab','lab')
 if(s.greenhouseLevel<2){
  if(!s.planted.includes('blueberry')&&empty>=0&&s.seeds.blueberry)return seed('blueberry')
  if(s.coins>=g.evolution.greenhouseCosts[1])return hint(t('Улучши питомник','Upgrade the nursery'),'nursery','nursery')
  if(s.orders.some(o=>g.orderQuote(s,o).complete))return hint(t('Доставь готовый заказ','Deliver an order'),'orders','market')
  if(g.basketCount(s))return hint(t('Продать урожай или взять семена?','Sell the crop or save seeds?'),'fruit','bag')
  if(!s.revealed.includes('moonberry'))return hint(t('Найди рецепт лунной ягоды','Find the moonberry recipe'),'lab','lab')
  return hint(t('Копим на питомник','Save up for the nursery'),'orders','market')
 }
 if(!s.achievements.includes('foundRare'))return hint(t('Попробуй получить редкий сорт','Find a rare variety'),'study','lab')
 return hint(t('Какой сорт ищем?','What shall we breed?'),'folios','book')
}
export function tapBed(v:View,i:number){
 const {s}=v,b=s.plots[i],p=b.plant
 v.plot=i
 if(!b.open){v.go('plot');return}
 if(v.move!==undefined){
   if(v.run({type:'move',from:v.move,to:i}))v.move=undefined
   return
 }
 if(v.returning!==undefined){
   if(v.run({type:'return',id:v.returning,plot:i}))v.returning=undefined
   return
 }
 if(v.target){
   const {species}=v.target
   const problem=g.stockPlantingIssue(s,i,species,v.target)
   if(!problem&&v.run({type:'plant',plot:i,species,stock:g.canonical(v.target)}))v.target=undefined
   else if(problem){if(!p)v.target=undefined;v.notify(t('Выбери свободную грядку и доступное семя','Choose a free bed and available seed'))}
   return
 }
 if(!p){
  if(!s.planted.length&&s.seeds.radish&&!s.tutorialSkipped)v.run({type:'plant',plot:i,species:'radish',stock:g.common})
  else v.go('seed')
 }else if(!p.lives)v.run({type:'cleanup',plot:i,expectedId:p.id})
 else if(p.readySince!==null&&!s.sold&&!g.isValuablePlant(s,p)&&!g.isBusy(s,p.id)&&b.policy?.mode!=='support')v.run({type:'harvest',plot:i,expectedId:p.id,cycle:p.lives})
 else v.go('plant')
}

export function field(v:View){
 const {s}=v,zone=s.activeIsland,night=zone==='valley',ids=g.plotIndices(zone)
 const open=ids.filter(i=>s.plots[i].open)
 const moving=v.move!==undefined||v.returning!==undefined||!!v.target
 const hint=nextStep(v)
 const focus=(id:string)=>!moving&&hint.id===id?' point':''
 const jobs=s.crosses.filter(c=>!c.collected&&c.readyAt<=g.greenhouseTime(s)).length+s.clones.filter(c=>c.readyAt<=g.greenhouseTime(s)).length
 const tasks=g.letters(s).filter(a=>a.ready).length, stamps=portfolio(s).filter(p=>p.complete&&!p.paid).length
 const harvest=g.gardenBatchTargets(s,zone,'harvest').length,clean=g.gardenBatchTargets(s,zone,'cleanup').length
 const buildings=([['nursery','nursery',t('Питомник','Nursery')],['lab','tower',t('Генетика','Genetics')],['market','stall',t('Рынок','Market')]] as const).map(([id,pic,label])=>
  btn(img(pic)+'<span>'+label+'</span>'+badge(id==='lab'?jobs:id==='market'?s.orders.filter(o=>g.orderQuote(s,o).complete).length:0),()=>v.go(id),'building '+id+focus(id),id)).join('')
 const available=ids.filter(i=>!s.plots[i].open&&g.adjacent(i).some(n=>s.plots[n].open))
 const early=open.length===4&&!night
 const beds=ids.map(i=>{
   const b=s.plots[i],p=b.plant,idx=i%16
   const x=idx%4,y=Math.floor(idx/4)
   const pos=`style="--x:${x};--y:${y}"`
   if(!b.open){
     if(!s.sold||!available.includes(i))return ''
     if(early&&i!==10&&i!==4)return ''
     return btn(img('tools')+'<span>'+g.expansionCost(s,i)+'</span>',()=>tapBed(v,i),'plot expand','bed-'+i,t('Расчистить','Clear')+' '+(i+1),pos)
   }
   const locked=p&&g.isProtectedPlant(s,p)
   const ready=p?.readySince!=null
   const pic=p?stage(p):''
   const caption=p?!p.lives?t('Убрать','Clear'):ready?(s.sold||g.isValuablePlant(s,p)?t('Осмотр','Inspect'):t('Собрать','Harvest')):time(g.secondsLeft(s,i)):''
   const matches=moving&&(!p||(v.move!==undefined&&p.lives))
   return btn(img('bed','soil')+(p?img(pic,'crop '+p.rarity+(ready?' ripe':'')+(pic==='sprout'||pic==='seed'?' small':'')):'<b class="plus">+</b>')+
    (caption&&(!ready||!s.sold)?`<span class="clock ${ready?'ripe':''}" data-left="${i}">${caption}</span>`:'')+
    (locked?img('lock','protect'):'')+(b.level>1||v.labels?`<i class="level">${v.labels?'#'+(i+1)+' · ':''}${['','I','II','III','IV','V'][b.level]}</i>`:''),
    ()=>tapBed(v,i),'plot'+focus('bed-'+i)+(matches?' point':''),'bed-'+i,line(t('Грядка','Bed')+' '+(i+1),p?name(p.species):t('Посадить','Plant'),caption),pos)
 }).join('')
 const deco=g.worlds[zone].decorSlots.map(({id},i)=>{
   const item=g.decorationAt(s,id)
   return item?btn(img(item.type),()=>{v.decorSlot=id;v.go('decor')},'dec d'+i,'decor-'+id,t('Декор','Decor')):''
 }).join('')
 const bottom=(pic:string,label:string,id:Page,mark=0)=>btn(img(pic)+'<span>'+label+'</span>'+badge(mark),()=>v.go(id),'dockBtn'+focus(id),id)
 const active=harvest?'gatherReady':'clearWithered'
 const collect=btn(img('basket')+'<span>'+ (harvest?t('Собрать','Harvest'):clean?t('Убрать','Clear'):t('Урожай','Crops'))+'</span>'+badge(harvest||clean),()=>harvest||clean?v.run({type:active,island:zone}):v.go('fruit'),'dockBtn central','gather')
 const talk=btn(hint.text,()=>{
   if(hint.id.startsWith('bed-'))tapBed(v,+hint.id.slice(4))
   else if(hint.id==='gather')v.run({type:'gatherReady',island:zone})
   else if(hint.page==='lab'&&s.revealed.length&&!s.revealed.includes('moonberry')&&!s.crosses.some(c=>!c.collected))openRecipe(v,'moonberry')
   else if(hint.page==='lab'&&!s.revealed.length)openRecipe(v,'solar_strawberry')
   else v.go(hint.page)
 },'speech','hint')
 const icon=(id:string,label:string,p:Page)=>btn(img(id),()=>v.go(p),'headBtn',p,label)
 return `<div class="land ${night?'night':''} ${early?'early':''} ${s.sold?'sold':''}">
  <div class="meadow" aria-hidden="true">${['meadow_grass','steps','poppies','rock','steps','meadow_grass','poppies','rock','bee','petal','petal'].map((id,i)=>img(id,'wild w'+i)).join('')}</div>
  <div class="buildings">${buildings}</div>
  <div class="field">${beds}</div>${deco}
  <header>${btn(img('book')+s.collection.length+'/60',()=>v.go('book'),'counter journal','album',t('Коллекция','Collection'))}
   ${btn(leaves(s.development.leaves),()=>v.go('grow'),'counter','leaves',t('Листья','Leaves'))}
   <i></i>${btn(coin(s.coins),()=>v.go('market'),'counter','coins',t('Монеты','Coins'))}
   ${icon('gear',t('Настройки','Settings'),'settings')}</header>
  <div class="side">${bottom('mail',t('Письма','Letters'),'mail',tasks)}${bottom(night?'daisies':'moonflower',night?t('Поляна','Glade'):t('Долина','Valley'),'travel')}</div>
  <aside>${btn(img(!s.sold?'leafy1':tasks?'leafy2':jobs?'leafy3':'leafy0'),()=>v.go('helper'),'leafy','helper',t('Листик','Leafy'))}${moving?btn(t('Отмена','Cancel'),()=>{v.move=v.returning=v.target=undefined;v.go('field')},'action gold','cancel'):talk}</aside>
  <footer>${bottom('bag',t('Рюкзак','Bag'),'bag',g.basketCount(s))}${bottom('potion',t('Опыты','Breed'),'lab',jobs)}${collect}${bottom('book',t('Альманах','Almanac'),'book',stamps)}${bottom('tools',t('Развитие','Growth'),'grow')}</footer>
 </div>`
}
export function seedRoom(v:View){
 const {s,plot}=v
 const available=g.allSeedPacks(s).sort((a,b)=>Number(s.planted.includes(a.species))-Number(s.planted.includes(b.species)))
 const options:SeedPack[]=[...available,...g.baseIds.filter(id=>!s.seeds[id]&&g.seedUnlocked(s,id)).map(species=>({species,...g.common,count:0}))]
 const free=g.plotIndices(s.activeIsland).filter(i=>s.plots[i].open&&!s.plots[i].plant&&i!==plot)
 return (g.canRecoverGarden(s)?bar(cmd(v,{type:'emergencyRadish',plot},t('Бесплатный редис','Free radish'),'field')):'')+
 options.map(pack=>{
   const {species,count}=pack, data=g.speciesInfo[species],stock=count?g.canonical(pack):undefined
   const n=stock?g.availableStock(s,species,pack):0
   const cost=count?'×'+count:coin(data.seedPrice!)
   return row(species,line(name(species),cost),line(time(data.cycleSec),t('Сборов ','Harvests ')+data.lives,genome(pack)),
     count&&!n?nav(v,'bag',t('В резерве','Reserved')):
     cmd(v,{type:'plant',plot,species,stock},count?t('Посадить','Plant'):t('Купить и сеять','Buy & plant'),'field','action','sow-'+species)+
     (n>1&&free.length?cmd(v,{type:'bulk',commands:[plot,...free].slice(0,n).map(plot=>({type:'plant',plot,species,stock}))},t('Сразу ×','Sow ×')+Math.min(n,free.length+1),'field','action teal'):''))
 }).join('')+bar(nav(v,'plot',t('Грядка','Bed settings')),nav(v,'nursery',t('Из питомника','From nursery')))
}
export function plantRoom(v:View){
 const {s,plot}=v,p=s.plots[plot].plant
 if(!p)return seedRoom(v)
 const d=g.plantStats(p.species,p),ready=p.readySince!==null
 const harvest={type:'harvest' as const,plot,expectedId:p.id,cycle:p.lives}
 const sun=g.sunlightDelay(s)
 const danger=g.isValuablePlant(s,p)&&p.lives===1
 const rec=g.breedingRecipes.find(r=>[r.primary,...r.neighbors].includes(p.species)&&!s.revealed.includes(r.result))
 const notes=()=>{v.focus=p.species;v.go('notes')}
 const beam=cmd(v,{type:'shine',plot,expectedId:p.id},img('sun')+t('Луч','Sun')+' +'+percent(g.story.sunlight.fraction),'field')
 return row(p.species,name(p.species),genome(p),btn(t('В альманах','Inspect'),notes,'action teal','inspect-plant'))+
 tip(line(t('Сборов осталось','Harvests left')+' '+p.lives+'/'+p.maxLives,t('Плодов ','Fruit ')+d.fruits.join('–'),time(g.cycleSeconds(s,plot))))+
 bar(...(['growth','price','propagation'] as const).map((a,i)=>{const n=g.auraBonus(s,plot,a);return n?([t('Рост','Growth'),t('Цена','Price'),t('Семена','Seeds')][i]+' +'+percent(n)):''}))+
 (!p.lives?bar(cmd(v,{type:'cleanup',plot,expectedId:p.id},t('Убрать','Clear'),'field')):ready?
 (danger?tip(t('Последний сбор. Сохрани родителя для опыта или собери урожай.','Last harvest. Save the parent for breeding or harvest it.')):'')+
 bar(btn(t('Собрать','Harvest'),()=>danger?ask(v,t('После сбора этот родитель исчезнет. Собрать?','This parent will be lost. Harvest?'),()=>v.run(harvest,'field')):v.run(harvest,'field'),'action','pick')):
 bar('<span data-growth="'+plot+'">'+time(g.secondsLeft(s,plot))+'</span>',sun?img('sun')+'<span data-sun>'+time(sun)+'</span>':beam,sun&&v.reward&&(s.story?.adAt??0)<=s.playTime?btn(t('Видео за новый луч','Watch ad to recharge'),v.reward,'action gold','ad'):'')+tip(t('Луч ускоряет рост здесь и на соседних грядках.','Sunlight helps this bed and its neighbours grow.')))+
 bar(rec?btn(t('В лабораторию','Breed'),()=>openRecipe(v,rec.result),'action teal','breed'):'',nav(v,'plot',t('Грядка','Bed settings')))+
 (p.lives?bar(s.revealed.length?cmd(v,{type:'store',plot,expectedId:p.id},t('В питомник','Store'),'field','action gold'):'',
 btn(t('Пересадить','Move'),()=>{v.move=plot;v.go('field')},'action gold','move'),
 cmd(v,{type:'protectPlant',id:p.id,enabled:!s.protectedPlants.includes(p.id)},s.protectedPlants.includes(p.id)?t('Снять защиту','Unprotect'):t('Защитить','Protect'),undefined,'action gold'),
 s.sold?btn(t('Компост','Compost'),()=>ask(v,t('Убрать живое растение навсегда?','Permanently remove this plant?'),()=>v.run({type:'compost',plot,expectedId:p.id},'field')),'plain'):''):'')
}
export function plotRoom(v:View){
 const {s,plot}=v,b=s.plots[plot],cost=g.expansionCost(s,plot)
 if(!b.open)return row('tools',t('Новая грядка','New bed')+' #'+(plot+1),t('Больше места для родителей','More room for parents'),cmd(v,{type:'clear',plot},t('Открыть','Open')+coin(cost!),'field'))
 const next=b.level<5?g.bedLevels[(b.level+1) as 2|3|4|5]:null
 const pol=b.policy??g.defaultPolicy
 return row('bed',t('Уровень ','Level ')+b.level,line(t('Рост','Growth')+' ×'+g.bedLevels[b.level].growthMultiplier,t('Цена','Price')+' ×'+g.bedLevels[b.level].priceMultiplier),
 next?cmd(v,{type:'upgrade',plot},t('Улучшить','Upgrade')+coin(next.upgradeCost)):'')+
 (next?tip(t('Далее','Next')+' · '+t('рост','growth')+' ×'+next.growthMultiplier+' · '+t('цена','price')+' ×'+next.priceMultiplier):'')+
 tip(t('Роль грядки подсказывает Листику, где собирать и что оставить для селекции.','Bed roles guide Leafy’s harvest and protect breeding stock.'))+
 bar(...g.plotModes.map((mode,i)=>cmd(v,{type:'plotTemplate',plots:[plot],mode},[t('Вручную','Manual'),t('На продажу','Trade'),t('Семена','Seeds'),t('Селекция','Breeding'),t('Без сбора','Support')][i],undefined,pol.mode===mode?'action teal':'action gold')))+
 bar(cmd(v,{type:'plotPolicy',plot,policy:{...pol,priority:(pol.priority+1)%4}},t('Приоритет ','Priority ')+pol.priority),cmd(v,{type:'plotPolicy',plot,policy:{...pol,harvest:!pol.harvest}},t('Автосбор ','Auto harvest ')+(pol.harvest?'✓':'–')))+
 bar(...g.plotIndices(s.activeIsland).filter(i=>s.plots[i].open).map(i=>btn('#'+(i+1),()=>{v.plot=i;v.go('plot')},i===plot?'number selected':'number')))+
 (b.plant?bar(nav(v,'plant',name(b.plant.species))):bar(nav(v,'seed',t('Посадить','Plant'))))
}
