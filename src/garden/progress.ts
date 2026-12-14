import {g,btn,img,t,coin,leaves,bar,row,name,nav,cmd,line,tip,title,tab,letterName,meter,rarity,type View,type Page,type Species} from './ui'

function letters(v:View) {
 const entries=g.letters(v.s)
 const order=(x:typeof entries[number])=>x.claimed?2:x.ready?0:1
 const first=entries.find(x=>x.ready)??entries.find(x=>!x.claimed)
 return row(first?.ready?'leafy2':'leafy0',first?.ready?t('Посылка для тебя!','A parcel for you!'):t('Почта Листика','Mail from Leafy'),
 first?.id==='parcel'?t('Выращивай клубнику и подсолнух рядом. Я покажу, как вывести солнечную ягоду!','Grow a strawberry and a sunflower. I’ll show you how to breed a sunberry!'):
 first?.id==='sunrise'?t('Сохрани оба растения живыми. Загляни в башню с синей крышей.','Keep both plants alive. Visit the blue-roofed tower.'):
 t('У каждой посылки своя цель. Выполняй их в любом порядке.','Each parcel has its own goal. Work on them in any order.'))+
 entries.sort((a,b)=>order(a)-order(b)).map(({id,ready,claimed,count,reward})=>{
  const seeds=Object.entries(reward.seeds) as [Species,number][]
  const detail=line(reward.coins&&coin(reward.coins),...seeds.map(([id,n])=>name(id)+' ×'+n),id==='crown'&&t('Венец коллекции','Collector’s crown'))
  return row(seeds[0]?.[0]??(id==='crown'?'seal7':'mail'),letterName(id),
    detail+(reward.goal>1?meter(count,reward.goal):''),
    ready?cmd(v,{type:'receiveLetter',id},t('Открыть','Open'),'field','action','letter-'+id):claimed?t('Получено','Claimed'):count+'/'+reward.goal,claimed?'paid':'')
 }).join('')
}

function medals(v:View){
 const {s}=v
 const goals:Record<string,string>={
  firstCross:t('Завершить первый опыт','Finish an experiment'),firstOrder:t('Выполнить заказ','Deliver an order'),
  foundRare:t('Посадить редкий сорт','Plant a rare variety'),foundEpic:t('Посадить эпическое растение','Plant an epic crop'),foundLegendary:t('Вырастить легенду','Grow a legend'),
  multiTrait:t('Два признака у одного растения','Two traits in one plant'),cleanRare:t('Редкий сорт без изъянов','Flawless rare plant'),
  seedReserve:t('Создать запас семян','Reserve seeds'),advancedStall:t('Рынок III','Market III'),advancedGreenhouse:t('Питомник III','Nursery III'),
  tenOrders:t('Выполнить 10 заказов','Deliver 10 orders'),automatedGarden:t('Листик IV и автопосев','Leafy IV and replanting'),
  harmony100:t('100 гармонии на поляне','100 glade harmony'),harmony200:t('200 гармонии на поляне','200 glade harmony'),
  allSpecies:t('Посадить 12 видов','Plant 12 species'),gardenComplete:t('12 видов и 16 грядок','12 species and 16 beds'),
  bridgeRestored:t('Открыть Лунную долину','Discover Moon Valley'),valleyComplete:t('Все грядки долины','Open all valley beds'),
  valleyDecor:t('Три украшения в долине','Decorate the valley 3 times'),fullCollection:t('Собрать 60 отметок','Collect 60 stamps')
 }
 for(const r of g.rarities)goals['all_'+r]=t('Все 12 видов','All 12 species')+' · '+rarity(r)
 const complete=(id:string)=>s.achievements.includes(id)
 const n=Object.keys(goals).filter(complete).length
 const chapter=g.journal(s)
 const next=g.evolution.rankRequirements[s.rank+1]
 const state:Record<string,[string,number]>={
  species:[t('виды','species'),s.planted.length],plots:[t('грядки','beds'),chapter.cleared],
  bridge:[t('долина','valley'),Number(s.plots.length>g.plotCount)],collection:[t('отметки','stamps'),s.collection.length],
  orders:[t('заказы','orders'),s.ordersCompleted]
 }
 const goal=next?Object.entries(next).map(([k,n])=>state[k][0]+' '+Math.min(Number(n),state[k][1])+'/'+Number(n)).join(' · '):''
 const labels=[
  t('Первый урожай|Клубника|Пятая грядка|Подсолнечник','First harvest|Strawberry|Fifth bed|Sunflower'),
  t('Солнечная клубника|Питомник открыт|Посев гибрида|Семена из гибрида','Sunberry|Nursery unlocked|Plant a hybrid|Extract hybrid seeds'),
  t('Нанять Листика|Автопродажа|Украшение|Восемь грядок','Hire Leafy|Auto-sale|Decoration|Eight beds'),
  t('Лунная ягода|Золотой цветок|Медовый клевер|Кристальный цветок','Moonberry|Golden flower|Honey clover|Crystal flower'),
  t('Грядка III|Звёздная орхидея|Все виды|Вся поляна','Bed III|Star orchid|All species|Full glade')
 ]
 return row('seal8',t('Достижения','Achievements')+' · '+n+'/'+Object.keys(goals).length,
  t('Ранг сада ','Garden rank ')+(s.rank+1)+' · '+s.collection.length+'/60'+meter(n,Object.keys(goals).length))+
  (goal?tip(t('Следующий ранг · ','Next rank · ')+goal):'')+
  '<details><summary>'+t('Главы журнала','Garden chapters')+'</summary>'+
  chapter.chapters.map((goals,i)=>row(['radish','solar_strawberry','leafy1','moonberry','star_orchid'][i],
   t('Глава ','Chapter ')+(i+1),labels[i].split('|').map((l,j)=>(goals[j]?'✓ ':'')+l).join(' · '))).join('')+'</details>'+
  '<div class="trophies">'+Object.entries(goals).map(([id,label],i)=>{
    const reward=(g.developmentRewards.task as Record<string,number>)[id]
    return '<div class="'+(complete(id)?'won':'todo')+'">'+img('seal'+(i%8+1))+'<span>'+(complete(id)?'✓ ':'')+label+(reward?' +'+leaves(reward):'')+'</span></div>'
  }).join('')+'</div>'
}

function growth(v:View){
 const {s}=v,zone=s.activeIsland
 const labels:Record<g.DevelopmentUpgrade,[string,string,string]>={
  soil:['sprout',t('Плодородная почва','Rich soil'),t('Скорость роста','Growth rate')],
  harvest:['basket',t('Щедрый урожай','Bounty'),t('Средний урожай','Average yield')],
  seeds:['seed',t('Свои семена','Seed saving'),t('Выход семян','Seed yield')],
  breeder:['potion',t('Селекционер','Breeder'),t('Шанс гибрида','Hybrid chance')],
  trade:['stall',t('Ярмарка','Fair'),t('Выручка','Sales')],
  nursery:['nursery',t('Тёплое стекло','Warm glass'),t('Скорость производства','Production speed')],
  storage:['bag',t('Вместительная корзина','Deep basket'),t('Мест для плодов','Fruit capacity')],
  landscaping:['sakura',t('Ландшафт','Landscaping'),t('Место для декора','Extra decor space')],
  horizons:['moonflower',t('Горизонты','Horizons'),t('Открывает путь в долину','Unlocks the valley trail')]
 }
 const ids=g.plotIndices(zone),open=ids.filter(i=>s.plots[i].open)
 const free=ids.find(i=>!s.plots[i].open&&g.adjacent(i).some(n=>s.plots[n].open))
 return row('bed',t('Грядки','Beds')+' · '+open.length+'/'+ids.length,line(coin(s.coins),leaves(s.development.leaves)),
  btn(t('Улучшить','Upgrade'),()=>{v.plot=open[0];v.go('plot')},'action teal','beds')+
  (free===undefined?'':btn(t('Расширить','Expand')+coin(g.expansionCost(s,free)!),()=>{v.plot=free;v.go('plot')},'action','expand')))+
  tip(t('Листья дают за первый урожай каждого вида, открытия и особые заказы.','Earn leaves for growing each species, discoveries and special orders.'))+
  (Object.keys(labels) as g.DevelopmentUpgrade[]).map(id=>{
    const [image,label,desc]=labels[id],{requires,effect,cost}=g.developmentUpgrades[id]
    const needs=g.isDevelopmentUpgrade(requires)&&!g.hasDevelopment(s,requires)?labels[requires][1]:''
    const done=g.hasDevelopment(s,id)
    return row(image,label,line(desc+(id==='horizons'||id==='landscaping'?'':' +'+effect+(id==='storage'?'':'%')),
      needs&&t('Нужно · ','Needs · ')+needs),done?'✓':cmd(v,{type:'buyDevelopment',upgrade:id},leaves(cost),undefined,needs||s.development.leaves<cost?'action gold':'action','grow-'+id))
  }).join('')
}

function decorations(v:View){
 const {s}=v
 const slots=g.worlds[s.activeIsland].decorSlots.filter(slot=>g.decorSlotUnlocked(s,slot.id))
 const slot=slots.find(x=>x.id===v.decorSlot)?.id??slots[0]?.id
 const current=g.decorationAt(s,slot),replaceId=current?.id??null
 const label=(id:g.DecorType)=>t(g.decorInfo[id].nameRu,g.decorInfo[id].nameEn)
 const harmony=g.harmonySources(s,s.activeIsland)
 return row('flower_arch',t('Гармония','Harmony')+' · '+g.harmony(s,s.activeIsland),line(
  t('Растения ','Plants ')+harmony.plants,t('Украшения ','Decor ')+harmony.decorations,t('Здания ','Buildings ')+harmony.buildings),
  coin(s.coins))+
  tip(slots.length?t('Разные виды и украшения дают гармонию. С уровня II питомника она ускоряет рост.','Distinct species and decorations add harmony. From nursery II this speeds up growth.'):
   t('Посади гибрид или открой «Ландшафт» на поляне.','Plant a hybrid or unlock Landscaping in the glade.'))+
  bar(...slots.map(({id})=>{const d=g.decorationAt(s,id);return btn(d?img(d.type):'+',()=>{v.decorSlot=id;v.go('decor')},slot===id?'action teal':'action gold','slot-'+id,t('Место ','Spot ')+(slots.findIndex(x=>x.id===id)+1))}))+
  (current?row(current.type,label(current.type),t('При замене вернётся в запас.','Replacing it returns it to storage.'),cmd(v,{type:'storeDecor',id:current.id},t('Убрать','Store'))):'')+
  (slot?s.decorations.filter(d=>d.slot===null).map(d=>row(d.type,label(d.type),t('В запасе','Stored'),cmd(v,{type:'placeDecor',slot,id:d.id,replaceId},t('Установить','Place'),'field'))).join(''):'')+
  '<div class="decorShop">'+g.decorIds.map(decor=>{
    const {cost,harmony}=g.decorInfo[decor]
    return '<div>'+img(decor,'sample')+title(label(decor))+'+'+harmony+' '+t('гармонии','harmony')+
    bar(slot?cmd(v,{type:'buyDecor',decor,slot,replaceId},coin(cost),'field','action','decor-'+decor):coin(cost))+'</div>'
  }).join('')+'</div>'
}

function travel(v:View){
 const {s}=v,b=g.evolution.bridge,zone=s.activeIsland
 const open=s.plots.length>g.plotCount
 const measure=(label:string,n:number,max:number)=>'<div>'+label+' · '+n+'/'+max+meter(n,max)+'</div>'
 return '<div class="landscape '+(zone==='valley'?'day':'')+'"></div>'+
 title(zone==='green'?t('Лунная долина','Moon Valley'):t('Яблочная поляна','Apple Glade'))+
 (open?bar(cmd(v,{type:'travel',island:zone==='green'?'valley':'green'},t('В путь','Travel'),'field')):
 tip(t('В долине восемь новых грядок. Проложи тропу от поляны.','There are eight beds across the stream. Complete the trail to reach them.'))+
 measure(t('Виды','Species'),s.planted.length,b.species)+measure(t('Грядки поляны','Glade beds'),g.journal(s).cleared,b.plots)+
 measure(t('Гармония поляны','Glade harmony'),g.harmony(s,'green'),b.harmony)+
 bar(g.hasDevelopment(s,'horizons')?t('Горизонты ✓','Horizons ✓'):nav(v,'grow',t('Открыть «Горизонты»','Unlock Horizons')),
 cmd(v,{type:'restoreBridge'},t('Проложить тропу','Build trail')+coin(b.cost))))
}

export function progressRoom(v:View){
 const pages:[Page,string][]=[['mail',t('Письма','Letters')],['medals',t('Достижения','Medals')],['folios',t('Гербарий','Herbarium')]]
 const grow:[Page,string][]=[['grow',t('Улучшения','Upgrades')],['decor',t('Декор','Decor')],['travel',t('Долина','Valley')]]
 switch(v.page){
  case 'mail':return tab(v,pages)+letters(v)
  case 'medals':return tab(v,pages)+medals(v)
  case 'grow':return tab(v,grow)+growth(v)
  case 'decor':return tab(v,grow)+decorations(v)
  case 'travel':return tab(v,grow)+travel(v)
  default:return ''
 }
}
