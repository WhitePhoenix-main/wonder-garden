import './ui/style.css'
import './ui/shell.css'
import './ui/chapters.css'
import './ui/meadow.css'
import {coinOffer,dock,resources} from './ui/meadow'
import {lobby,howTo,awards,preferences,backup,gameTitle} from './ui/lobby'
import {D,P,type Genome} from './domain/model'
import {validate} from './content'
import {dayChange,execute,newGame,tick,decorations,progress,type Command} from './application'
import {canRescue,costToPlant,remaining,harvestable,protectedPlant} from './domain/garden'
import {quickSale,total,used} from './domain/economy'
import {orderReady} from './domain/orders'
import {productionStatus} from './domain/nursery'
import {connectPlatform} from './platform'
import {createStorage} from './persistence/storage'
import {gardenAudio} from '../runtime/audio'
import {createWorld,type Options} from './world/garden'
import {btn,meter,esc,genome,img,lang,language,name,plant,price,regionName,t,time,type Page,type View} from './ui/kit'
import {issueText} from './ui/messages'
import {bedPage,decorPage,free,journal,knowledge,mapPage,seedsFor} from './ui/pages'
import {research,researchAction,resetResearch} from './ui/research'
import {trade,tradeAction,resetTrade} from './ui/trade'
validate(D)
const ui=document.getElementById('ui')!,dialog=document.getElementById('dialog')!,status=document.getElementById('toast')!
const audio=gardenAudio()
const prefsKey=import.meta.env.DEV?'wg.dev.ui.v2':'wg.ui.v2'
const cfg={music:true,sound:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,low:false,labels:false,tips:true,lang:'',camera:{z:1,x:0,y:0}}
try{
 const prefs=JSON.parse(localStorage.getItem(prefsKey)??'{}')
 for(const k of ['music','sound','reduced','low','labels','tips'] as const)if(typeof prefs[k]==='boolean')cfg[k]=prefs[k]
 if(['ru','en'].includes(prefs.lang))cfg.lang=prefs.lang
 if(['x','y','z'].every(k=>Number.isFinite(prefs.camera?.[k])))cfg.camera=prefs.camera
}catch{}
const savePrefs=()=>{try{localStorage.setItem(prefsKey,JSON.stringify(cfg))}catch{}}
let toastId=0
function toast(message:string){
 status.textContent=message;window.clearTimeout(toastId)
 toastId=window.setTimeout(()=>status.textContent='',3150)
}
let confirmAction:(()=>void)|undefined
function confirm(message:string,yes:()=>void){
 confirmAction=yes
 dialog.innerHTML=`<section class="card center" role="alertdialog" aria-modal="true">${img('journal',64)}<p>${esc(message)}</p><div class="row">${btn('cancel',t('Отмена','Cancel'))}${btn('yes',t('Подтвердить','Confirm'),'','primary')}</div></section>`
 ui.inert=true;document.getElementById('world')!.inert=true
 dialog.querySelector('button')!.focus()
}
const entropy=()=>crypto.getRandomValues(new Uint32Array(1))[0]
const primary:Page[]=['garden','lab','market','book','bag']
function title(page:Page){
 return {guide:t('Как играть','How to play'),awards:t('Достижения','Achievements'),garden:t('Сад','Garden'),lab:t('Селекция','Breeding'),market:t('Рынок','Market'),book:t('Альманах','Almanac'),bag:t('Сумка','Bag'),
 journal:t('Дневник','Journal'),menu:gameTitle(),bed:t('Моя грядка','My garden bed'),map:t('Карта','Map'),decor:t('Обустройство','Decorate'),
 backup:t('Копия сада','Backup'),bonus:t('Монеты','Coins'),settings:t('Настройки','Settings'),helper:t('Листик','Leafy'),nursery:t('Питомник','Nursery'),knowledge:t('Дерево знаний','Knowledge tree'),
 offline:t('С возвращением!','Welcome back!'),discovery:t('Результат опыта','Research result')}[page]
}
let muted=false,paused=false,ready=false,visibility=()=>{},warning=''
async function start(){
 const host=await connectPlatform({pause:v=>{paused=v;visibility()},mute:v=>{muted=v;visibility()},warning:c=>{warning=c;if(ready)toast(issueText(c))}})
 const param=new URLSearchParams(location.search).get('lang')
 language((param||cfg.lang||host.language||'ru')==='en'?'en':'ru')
 const store=createStorage(import.meta.env.DEV,host.storage,host.prefix)
 const loaded=await store.load()
 let s=loaded?.state??newGame(entropy()),saved=!!loaded,playing=false,hidden=false,offlineAt=loaded?.checkpoint??0
 let page:Page='menu',arg='',bed=12,pick:Genome|undefined,move=-1,fromStorage=0,inspect=false,choose=false,discovered:Genome|undefined,first=false
 let beforeBonus:Page='garden'
 let decorFilter=0,step=0,previousInfo:Page='menu',beforeSettings:Page='garden',beforeBackup:Page='menu',report='',lastTime=performance.now(),savedAt=0,lastPaint=0,ad=false
 let offers:{seed:Genome,cost:number}[]=[]
 const options:Options={labels:cfg.labels,reduced:cfg.reduced,low:cfg.low,gesture:false,selected:[],spot:0,camera:cfg.camera}
 let scene:ReturnType<typeof createWorld>|undefined
 const world=()=>scene??=createWorld(()=>s,options,handle)
 const stats:Record<string,number>={}
 let lastInput=s.active,idle=false
 function event(id:string){
  stats[id]=(stats[id]??0)+1
  try{sessionStorage.setItem('wg.metrics.v2',JSON.stringify(stats))}catch{}
 }
 event('start')
 function recordGrowth(previous:number){
  if(s.matured.length===previous)return
  event('mature')
  if(!s.matured.slice(0,previous).some(id=>P[id].generation>1)&&s.matured.some(id=>P[id].generation>1))event('firstHybridGrown')
 }
 const view:View={
  get s(){return s},get page(){return page},get lang(){return lang},get reward(){return host.canReward&&!ad},
  go,run,confirm,toast,sow:g=>{go('garden');pick=g},place:id=>{go('garden');fromStorage=id}
 }
 function save(){
  if(!playing)return
  const issue=store.warning
  if(store.save(s)){saved=true;savedAt=s.active}
  else if(store.warning!==issue)toast(issueText(store.warning??'invalid'))
  savePrefs()
 }
 function sound(){audio.sync(playing&&!hidden&&!muted,!cfg.music,!cfg.sound)}
 function catchUp(){
  const now=Date.now(),elapsed=Math.max(0,(now-offlineAt)/1000)
  dayChange(s,now)
  if(offlineAt&&elapsed>0){
   const initial=s.beds.filter(b=>b.plant?.readyAt!=null).length,fruits=total(s.bufferFruit),seeds=total(s.bufferSeeds)
   const previous=s.matured.length
   tick(s,elapsed,true)
   recordGrowth(previous)
   const mature=s.beds.filter(b=>b.plant?.readyAt!=null).length-initial
   const complete=s.jobs.filter(j=>j.end<=s.time).length
   const df=total(s.bufferFruit)-fruits,ds=total(s.bufferSeeds)-seeds
   const stopped=s.slots.map((_,i)=>productionStatus(s,i)).find(r=>['full','empty','protected'].includes(r))
   if(elapsed>=60&&(complete||mature||df||ds||stopped)){
    report=`<h2>${t('Готовые опыты','Ready experiments')} · ${complete}</h2><p>${time(elapsed)} · ${t('Созрело','Ripened')} ${mature}</p>
    <p>${t('Питомник','Nursery')} · ${img('fruit',28)} +${df} ${img('seed',28)} +${ds}</p>${stopped?'<p>'+({full:t('Буфер заполнен','Buffer full'),empty:issueText('seeds'),protected:issueText('protected')} as Record<string,string>)[stopped]+'</p>':''}
    ${complete?btn('lab',title('lab'),'','primary'):''} ${btn('garden',title('garden'))}`
    go('offline')
   }
   event('return')
  }
  offlineAt=0;lastTime=performance.now();save()
 }
 function advanceTo(now:number){
  if(playing&&!hidden){
   const seconds=(now-lastTime)/1000
   if(seconds>0){
    dayChange(s,Date.now())
    const n=s.matured.length
    tick(s,seconds,seconds>8)
    recordGrowth(n)
    if(!idle&&s.active-lastInput>=60){idle=true;event('idle')}
   }
  }
  lastTime=now
 }
 visibility=()=>{
  const next=paused||document.hidden
  if(next!==hidden){
   advanceTo(performance.now());hidden=next
   if(playing){
    if(hidden){save();offlineAt=Math.max(store.checkpoint,Date.now());void host.flush()}
    else {catchUp();render()}
   }
  }
  sound()
 }
 document.addEventListener('visibilitychange',visibility)
 window.addEventListener('pagehide',e=>{
  if(playing&&!hidden){advanceTo(performance.now());save();offlineAt=Math.max(Date.now(),store.checkpoint);hidden=true}
  if(!e.persisted)store.close()
  void host.flush()
 })
 window.addEventListener('pageshow',visibility)
 function clearPick(){pick=undefined;move=-1;fromStorage=0;inspect=choose=options.gesture=false;options.preview=undefined;options.selected=[]}
 function go(next:Page,value=''){
  if(next==='guide'||next==='awards'){previousInfo=page;step=0}
  if(next==='settings'&&page!=='settings')beforeSettings=page
  if(next!=='decor')decorFilter=0
  if(next!=='bed')clearPick()
  if(next==='menu'&&playing){save();offlineAt=Math.max(Date.now(),store.checkpoint);playing=false;host.gameplay(false);sound()}
  page=next;arg=value
 }
 function rewardEffect(target:string,icon:string,amount=0){
  if(cfg.low||cfg.reduced)return
  const rect=document.querySelector(target)?.getBoundingClientRect()
  if(!rect)return
  const fx=document.createElement('span')
  fx.className='rewardFx';fx.ariaHidden='true'
  fx.style.left=rect.left+rect.width/2+'px'
  fx.style.top=rect.top+rect.height/2+'px'
  fx.innerHTML=img(icon,36)+(amount?' +'+amount.toLocaleString(lang):'')
  document.body.append(fx)
  window.setTimeout(()=>fx.remove(),940)
 }
 function run(command:Command,success?:string){
  const job=command.type==='claim'?s.jobs.find(j=>j.id===command.id):null
  const result=execute(s,command)
  if(!result.ok){
   event('blocked')
   if(result.error==='confirm'&&['harvest','discard','sell','extract'].includes(command.type)){
    confirm(t('Можно потерять последний геном, защищённый предмет или запас для заказа. Продолжить?','You may lose a last genome, a protected item or reserved stock. Continue?'),()=>run({...command,confirm:true} as Command,success))
   }else toast(issueText(result.error))
   return false
  }
  first=!!job&&!s.obtained.includes(job.result.species)
  if(!s.stats.orders&&result.state.stats.orders)event('firstOrder')
  if(!s.stats.sold&&result.state.stats.sold)event('firstSale')
  if(!s.stats.experiments&&result.state.stats.experiments)event('firstExperiment')
  if(!s.recipes.length&&result.state.recipes.length)event('firstHybridClaimed')
  if(s.regions.length<result.state.regions.length)event('opened_'+result.state.region)
  if(page==='garden'||page==='bed'){
   if(command.type==='sellAll')rewardEffect('.batch [data-act="quick"]','coin',result.state.coins-s.coins)
   if(command.type==='plant')for(const i of command.beds)rewardEffect('[data-bed="'+i+'"]','plants/'+command.genome.species+'-seed')
   if(command.type==='harvestAll'||command.type==='harvest')s.beds.forEach(({plant:p,region},i)=>{
    const after=result.state.beds[i].plant
    if(region===s.region&&p&&p.readyAt!==null&&(!after||after.id!==p.id||after.cycle!==p.cycle))
     rewardEffect('[data-bed="'+i+'"]','plants/'+p.species+'-fruit',p.yield)
   })
  }
  s=result.state;save()
  for(const id of result.events)event(id)
  const cue:Record<string,string>={plant:'Planted',sell:'Sold',sellAll:'Sold',order:'OrderFulfilled',harvest:'Harvested',harvestAll:'Harvested',experiment:'CrossStarted',claim:'Discovery',expand:'PlotCleared',upgrade:'BedUpgraded',decorate:'DecorChanged',daily:'Reward',restore:'LegendarySeed'}
  audio.play([cue[command.type]??'Touch'],muted)
  if(success)toast(success)
  if(job){discovered=job.result;go('discovery')}
  return true
 }
 function play(){
  playing=true;go('garden');host.gameplay(true);event('play');catchUp();sound()
 }
 function reset(){
  const state=newGame(entropy())
  if(!store.reset(state)&&store.warning!=='unavailable')return toast(issueText(store.warning??'invalid'))
  resetResearch();resetTrade();s=state;offlineAt=0;saved=true;world().center();play()
 }
 function objective():[string,Page,string?]{
  const plants=s.beds.flatMap(b=>b.plant?[b.plant]:[])
  const has=(id:string)=>plants.some(p=>p.species===id)
  const ready=s.jobs.find(j=>j.end<=s.time)
  if(ready)return [t('Заберите семя','Claim your seed'),'lab']
  if(canRescue(s))return [t('Подарок Листика','Leafy’s gift'),'market']
  if(!s.stats.planted)return [t('Посадите редис','Plant a radish'),'bed','radish']
  if(!s.stats.orders&&s.orders.some(o=>orderReady(s,o)))return [t('Заказ для Листика','Leafy’s first order'),'market','orders']
  if(!s.stats.sold&&quickSale(s))return [t('Продайте урожай','Sell your harvest'),'market','sell']
  if(s.jobs.length)return [t('Опыт','Research')+' · '+time(Math.min(...s.jobs.map(j=>j.end))-s.time),'lab']
  if(!s.recipes.length){
   if(!has('strawberry')&&free(s).length)return [t('Посадите клубнику','Plant strawberries'),'bed','strawberry']
   if(!has('sunflower')&&free(s).length&&s.coins>=P.sunflower.seedBuyPrice!)return [t('Посадите подсолнечник','Plant a sunflower'),'bed','sunflower']
   if(!s.stats.harvested){
    const waiting=s.beds.findIndex(b=>b.plant?.species==='radish'&&b.plant.readyAt===null)
    if(waiting!==-1)return [t('Редис','Radish')+' · '+time(remaining(s,waiting)),'bed','waiting']
    if(!has('radish')&&free(s).length)return [t('Посадите редис','Plant a radish'),'bed','radish']
    return [t('Соберите урожай','Harvest your crops'),'garden']
   }
   if(!s.stats.orders)return [t('Заказ для Листика','Leafy’s first order'),'market','orders']
   if(!s.lab&&s.coins<D.lab.levelCosts[1])return [t('На лабораторию','Lab fund')+' · '+s.coins+'/'+D.lab.levelCosts[1],'market','sell']
   return [s.lab?t('Скрестите родителей','Cross two parents'):t('Откройте лабораторию','Restore the lab'),'lab','guided']
  }
  const seed=s.seeds.find(b=>P[b.species].generation>1&&!s.matured.includes(b.species)&&!has(b.species))
  if(seed)return [t('Посадите гибрид','Plant your hybrid'),'bag','seed']
  if(s.regions.length<3)return [t('Путь в ','Path to ')+t(s.regions.length===1?'долину':'лес',s.regions.length===1?'valley':'forest'),'map']
  return [s.projects.length<3?t('Верните свет','Restore the light'):t('Соберите альманах','Complete the book'),s.projects.length<3?'journal':'book']
 }
 function nav(){return dock(s,page,title)}
 function wallet(){return resources(s)}
 function garden(){
  const [goal]=objective()
  const n=s.beds.filter((_,i)=>harvestable(s,i)).length
  const mode=options.preview?decorations.find(d=>d.id===options.preview)![lang]:choose?t('Грядки','Beds')+' · '+options.selected.length:inspect?t('Осмотреть','Inspect'):options.gesture?t('Проведите по урожаю','Swipe to harvest'):pick?name(pick.species):move>=0||fromStorage?t('Куда переместить?','Choose a bed'):''
  const owned=s.decor.includes(options.preview??'')
  const current=s.placements[s.region+':'+options.spot]
  const placeLabel=current&&current!==options.preview?t('Заменить','Replace'):t('Поставить','Place')
  const cost=decorations.find(d=>d.id===options.preview)?.cost??0
  const badge=img('rc3-bear',56)+'<span title="'+regionName(s.region)+'"><b><span class="long">'+t('Виды ','Species ')+'</span>'+s.matured.length+' / '+D.plants.length+'</b>'+meter(s.matured.length,D.plants.length)+'</span>'
  const plantNow=!n&&!used(s)&&free(s).length>0
  const collect=n?t('Собрать','Harvest')+' '+n:plantNow?t('Посадить','Plant'):t('Корзина','Basket')+' '+used(s)
  const tool=(id:string,icon:string,label:string,state=false)=>btn(id,img('rc3-'+icon,62)+'<span>'+label+'</span>'+(id==='journal'&&s.pending?'<b class="count">!</b>':''),'',state?'primary':'')
  const action='<div class="batch">'+btn(n?'all':plantNow?'startSowing':'bag',img(plantNow?'rc3-spade':'rc3-basket',58)+'<span>'+collect+'</span>','fruit','primary')+
   (quickSale(s)?btn('quick',t('Продать','Sell')+' '+price(quickSale(s)),'','honey'):'')+'</div>'
  const cue=!s.stats.planted?'plants/radish-ripe':!s.stats.orders?'rc3-basket':'rc3-potion'
  return `<header class="hud">${btn('menu',badge,'','profile')}${wallet()}${btn('settings',img('rc3-gear',54),'','round')}</header>
   <div class="goal">${btn('goal',img(cue,48)+'<span>'+goal+'</span>')}${cfg.tips?btn('tips','×','','dismiss'):''}</div>
   <aside class="tools post">${tool('journal','mail',title('journal'))}${tool('decor','palette',t('Декор','Decor'))}</aside>
   <aside class="tools look">${tool('inspect','lens',t('Осмотр','Inspect'),inspect)}${tool('labels','tag',t('Метки','Labels'),options.labels)}</aside>
   <div class="zoom">${btn('zoom','+','1.25')}${btn('center',img('rc3-home',26))}${btn('zoom','−','.8')}</div>
   ${mode?'<div class="mode card row"><span>'+esc(mode)+'</span>'+(options.preview?btn('decorate',placeLabel+(owned?'':' '+price(cost)),'','primary',!owned&&s.coins<cost):choose?btn('chosen',t('Сеять','Sow'),'','primary',!options.selected.length):'')+btn('garden','×')+'</div>':''}${dock(s,page,title,action)}`
 }
 function content(){
  switch(page){
   case 'lab':case 'book':return research(view,arg)
   case 'bag':case 'market':case 'nursery':case 'helper':return trade(view,arg)
   case 'settings':return preferences(s,playing,cfg)
   case 'backup':return backup(store.warning==='damaged'||store.warning==='future')
   case 'bonus':return coinOffer(s,host.canReward,ad)
   case 'awards':return awards(s)
   case 'guide':return howTo(step)
   case 'journal':return journal(s)
   case 'map':return mapPage(s)
   case 'knowledge':return knowledge(s)
   case 'decor':return decorPage(s,decorFilter)
   case 'bed':{
    const seeds=seedsFor(s)
    offers=seeds.map(seed=>({seed,cost:costToPlant(s,seed,options.selected.length||1)}))
    const hint=cfg.tips?objective()[2]:undefined
    return bedPage(s,bed,options.selected,seeds,hint)
   }
   case 'offline':return '<div class="paper welcome center">'+img('rc3-friend0',165)+'<div>'+report+'</div></div>'
   case 'discovery':{
    const g=discovered!
    return `<div class="paper center celebration">${first?'<h2>'+t('Листик нашёл новый вид!','Leafy discovered a new species!')+'</h2>':''}
     <div class="prize">${plant(g.species,'ripe',195,g.rarity)}</div><h2>${name(g.species)}</h2><p>${genome(g)}</p><div class="row">
     ${btn('sow',t('Посадить','Plant'),'','primary')}${btn('garden',t('Позже','Later'))}</div></div>`
   }
   default:return ''
  }
 }
 let lastPage:Page|undefined,prior='',wasWorld=false
 function render(){
  document.documentElement.lang=lang
  if(document.title!==gameTitle())document.title=gameTitle()
  document.body.classList.toggle('reduced',cfg.reduced)
  document.body.classList.toggle('quiet',!cfg.tips)
  document.body.classList.toggle('placing',!!options.preview)
  const visible=page==='garden'||page==='bed'
  if(visible!==wasWorld){world().visible(visible);wasWorld=visible}
  document.getElementById('world')!.inert=page!=='garden'||!!confirmAction
  if(visible)world().refresh()
  const notice=store.warning??warning
  const warn=notice?'<div class="warning">'+issueText(notice)+'</div>':''
  const popup=page==='bonus'||page==='backup'||page==='awards'||page==='guide'||page==='settings'
  const markup=(page==='menu'?lobby(s,saved,!cfg.reduced&&!cfg.low):
   page==='garden'?garden():`<div class="shade ${page}Bg"><section class="panel ${page}${popup?' popup':''}" role="dialog" aria-label="${title(page)}">
    <header><h1>${title(page)}</h1>${playing&&!popup?wallet():''}${btn('close','×','','close')}</header><div class="content">${content()}</div></section></div>${playing?nav():''}`)+warn
  arg=''
  if(markup===prior)return
  const old=ui.querySelector('.content'),pos=page===lastPage?old?.scrollTop??0:0
  const active=document.activeElement as HTMLElement
  const focus=page===lastPage&&ui.contains(active)?active.dataset.act:null
  const savedScroll=Array.from(ui.querySelectorAll<HTMLElement>('.content *')).filter(n=>n.scrollTop||n.scrollLeft).map(n=>[n.className,n.scrollLeft,n.scrollTop] as const)
  ui.innerHTML=markup
  const body=ui.querySelector('.content')
  if(body){body.scrollTop=pos;if(page!==lastPage)body.classList.add('enter')}
  if(page===lastPage)for(const [cls,x,y] of savedScroll){
   const el=Array.from(ui.querySelectorAll<HTMLElement>('.content *')).find(n=>n.className===cls)
   if(el){el.scrollLeft=x;el.scrollTop=y}
  }
  if(focus)Array.from(ui.querySelectorAll<HTMLElement>('[data-act]')).find(el=>el.dataset.act===focus&&el.dataset.arg===active.dataset.arg)?.focus({preventScroll:true})
  const labels:Record<string,string>={settings:title('settings'),map:title('map'),center:t('Центрировать','Center'),close:t('Закрыть','Close'),tips:t('Скрыть','Hide'),knowledge:title('knowledge')}
  ui.querySelectorAll<HTMLElement>('button').forEach(el=>{
   const a=el.dataset.act!
   if(el.hasAttribute('aria-label'))return
   if(el.classList.contains('profile'))el.ariaLabel=t('Главное меню. Изучено видов ','Main menu. Species studied ')+s.matured.length
   else if(el.classList.contains('money'))el.ariaLabel=(a==='bonus'?t('Получить монеты. Баланс ','Get coins. Balance ')+s.coins:t('Листья','Leaves')+' '+s.leaves)
   else if(a==='zoom')el.ariaLabel=Number(el.dataset.arg)>1?t('Приблизить','Zoom in'):t('Отдалить','Zoom out')
   else if(a==='center'||el.textContent==='×')el.ariaLabel=labels[a]??labels.close
   else if(!el.textContent?.trim()&&labels[a])el.ariaLabel=labels[a]
   else if(el.parentElement?.classList.contains('tools'))el.ariaLabel=el.textContent
  })
  lastPage=page;prior=markup
 }
 function nextBed(){
  const beds=free(s)
  return !s.stats.planted&&beds.includes(12)?12:beds.at(-1)
 }
 function openBed(i:number){
  const b=s.beds[i],p=b.plant
  if(options.preview)return
  if(choose){
   if(b.level&&!p)options.selected=options.selected.includes(i)?options.selected.filter(n=>n!==i):[...options.selected,i]
   return
  }
  if(pick){
   if(run({type:'plant',beds:[i],genome:pick})){clearPick()}
   return
  }
  if(move>=0||fromStorage){
   if(run(fromStorage?{type:'place',id:fromStorage,bed:i}:{type:'swap',from:move,to:i}))clearPick()
   return
  }
  if(!inspect&&p&&harvestable(s,i)){run({type:'harvest',bed:i,id:p.id,cycle:p.cycle});return}
  if(options.gesture)return
  clearPick();bed=i;go('bed')
 }
 function handle(a:string,x=''){
  if(confirmAction&&a!=='yes'&&a!=='cancel')return
  advanceTo(performance.now());event('input');lastInput=s.active;idle=false
  const i=Number(x)
  if(playing&&[...primary,'settings','close','knowledge','map','journal','decor','helper','nursery','t-tab','r-section','step','d-filter'].includes(a))audio.play(['Touch'],muted)
  if(a==='cancel'||a==='yes'){
   const f=confirmAction;confirmAction=undefined;dialog.replaceChildren();ui.inert=false
   if(a==='yes')f?.()
  }else if(a.startsWith('r-'))researchAction(view,a,x)
  else if(a.startsWith('t-'))tradeAction(view,a,x)
  else if([...primary,'guide','awards','helper','nursery','settings','menu','map','journal','knowledge','decor'].includes(a as Page))go(a as Page,x)
  else switch(a){
   case 'play':play();break
   case 'bonus':beforeBonus=page;go('bonus');break
   case 'reset':confirm(t('Начать новый сад? Текущий прогресс будет заменён.','Start over? Your current garden will be replaced.'),reset);break
   case 'close':{
    if(page==='bonus'){page=beforeBonus;break}
    if(page==='backup'){page=beforeBackup;break}
    const next=page==='settings'?beforeSettings:page==='guide'||page==='awards'?previousInfo:'garden'
    if(next==='settings')page=next
    else go(next)
    break
   }
   case 'step':step=Math.max(0,Math.min(4,i));break
   case 'startSowing':if(free(s).length)openBed(nextBed()!);break
   case 'goal':{
    const [_,next,value]=objective()
    if(next==='bed'){
     if(value==='waiting')openBed(s.beds.findIndex(b=>b.plant?.species==='radish'&&b.plant.readyAt===null))
     else if(free(s).length)openBed(nextBed()!)
    }
    else if(next==='garden')run({type:'harvestAll'})
    else go(next,value)
    break
   }
   case 'language':{
    language(lang==='ru'?'en':'ru');cfg.lang=lang;savePrefs()
    if(param&&host.mode==='local'&&location.protocol!=='file:'){
     const url=new URL(location.href)
     url.searchParams.set('lang',lang)
     history.replaceState(history.state,'',url)
    }
    break
   }
   case 'tips':cfg.tips=false;savePrefs();break
   case 'labels':case 'toggle':{
    const k=(a==='labels'?'labels':x) as 'labels'|'reduced'|'music'|'sound'|'low'|'tips'
    cfg[k]=!cfg[k];options.labels=cfg.labels;options.reduced=cfg.reduced;options.low=cfg.low
    savePrefs();sound();break
   }
   case 'center':world().center();if(page==='settings')go('garden');break
   case 'zoom':world().zoom(i);break
   case 'bed':openBed(i);break
   case 'inspect':inspect=!inspect;break
   case 'gesture':go('garden');options.gesture=true;break
   case 'swipe':run({type:'harvestAll',beds:x.split(',').map(Number)});break
   case 'choose':go('garden');choose=true;options.selected=[bed];break
   case 'allBeds':options.selected=options.selected.length===free(s).length?[]:free(s);break
   case 'chosen':bed=options.selected[0];choose=false;go('bed');break
   case 'sow':view.sow(discovered!);break
   case 'plant':{
    const offer=offers[i],beds=options.selected.length?options.selected:[bed]
    if(!offer||costToPlant(s,offer.seed,beds.length)>offer.cost)toast(t('Запас семян изменился. Проверьте стоимость.','Seed stock changed. Check the price.'))
    else if(run({type:'plant',genome:offer.seed,beds,buy:offer.cost>0}))go('garden')
    break
   }
   case 'harvest':{
    const p=s.beds[bed].plant
    if(!p||p.id!==i)break
    const action=()=>{if(run({type:'harvest',bed,id:i,cycle:p.cycle,confirm:true}))go('garden')}
    if(protectedPlant(s,p))confirm(t('Растение под защитой. После сбора одноразовый экземпляр исчезнет.','This plant is protected. A single-harvest plant will be lost.'),action)
    else action()
    break
   }
   case 'swap':go('garden');move=i;break
   case 'preserve':case 'store':case 'discard':{
    const action=()=>{if(run({type:a,id:i,confirm:true} as Command))go('garden')}
    if(a==='store')action()
    else confirm(a==='discard'?t('Удалить экземпляр без возврата? Геном может быть потерян.','Discard this plant? Its genome may be lost.'):t('Заменить растение точным семенем без сбора урожая?','Replace the plant with an exact seed instead of harvesting?'),action)
    break
   }
   case 'protect':run({type:'protect',kind:'plant',id:i});break
   case 'repeat':case 'auto':{
    const b=s.beds[i]
    run({type:'bedAuto',bed:i,auto:a==='auto'?!b.auto:b.auto,replant:a==='repeat'?(b.replant?null:b.plant!.species):b.replant});break
   }
   case 'expand':case 'improve':if(run({type:a,bed:i}))go('garden');break
   case 'all':run({type:'harvestAll'});break
   case 'quick':run({type:'sellAll'});break
   case 'travel':if(run({type:'travel',region:x})){go('garden');world().center()}break
   case 'daily':run({type:'daily'});break
   case 'restore':if(run({type:'restore',project:x}))toast(t('Памятник восстановлен! Откройте декор.','Monument restored! Open Decor.'));break
   case 'learn':run({type:'learn',branch:x});break
   case 'preview':go('garden');options.preview=x;options.spot=0;world().center();break
   case 'spot':options.spot=i;break
   case 'decorate':if(options.preview&&run({type:'decorate',id:options.preview,slot:options.spot}))go('garden');break
   case 'd-filter':decorFilter=i;ui.querySelector('.content')?.scrollTo(0,0);break
   case 'takeDown':run({type:'takeDown',id:x});break
   case 'reward':
    if(!ad&&host.canReward&&s.active>=s.adAt&&s.ads<progress.ad.limit){
     const coins=page==='bonus'
     const garden=s
     ad=true;void host.reward().then(ok=>{
      if(ok&&s===garden){
       const won=run({type:'reward',offer:coins?'coins':'seeds'},coins?'+'+progress.ad.coins+t(' монет',' coins'):t('Клубника · +2 семени','Strawberry · +2 seeds'))
       if(won&&coins&&page==='bonus'){
        page=beforeBonus;render();rewardEffect('[data-act=bonus]','rc3-coin',progress.ad.coins)
       }
      }
      else toast(t('Просмотр не завершён','Ad not completed'))
     }).finally(()=>{ad=false;render()})
    }
    break
   case 'export':{
    if(host.mode!=='local'||page!=='backup')return
    const link=document.createElement('a');link.download='Wonder-Garden-2.json'
    link.href=URL.createObjectURL(new Blob([store.exportData(s)],{type:'application/json'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);break
   }
   case 'import':{
    if(host.mode!=='local'||page!=='backup')return
    const input=document.createElement('input');input.type='file';input.accept='.json'
    input.onchange=async()=>{
     const f=input.files?.[0];if(!f)return
     if(f.size>4000000)return toast(issueText('invalid'))
     const raw=await f.text()
     confirm(t('Заменить текущий сад из файла?','Replace the garden with this file?'),()=>{
      const next=store.importData(raw);if(!next)return toast(issueText('invalid'))
      s=next;offlineAt=0;saved=true;resetResearch();resetTrade();play()
     })
    };input.click();break
   }
  }
  render()
 }
 function click(e:Event){
  const el=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]')
  if(el&&!el.disabled)handle(el.dataset.act!,el.dataset.arg)
 }
 ui.addEventListener('click',click);dialog.addEventListener('click',click)
 ui.addEventListener('change',e=>{
   const el=e.target as HTMLInputElement
   const a=el.dataset.trade||el.dataset.act
   if(a)handle(a,el.value)
 })
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
   if(confirmAction)handle('cancel')
   else if(page!=='menu')handle('close')
  }
 })
 document.addEventListener('contextmenu',e=>e.preventDefault())
 function frame(now:number){
  if(!hidden&&playing&&now-lastTime>=100){
   advanceTo(now)
   if(s.active-savedAt>=5)save()
   if(now-lastPaint>500&&!confirmAction&&!document.querySelector('input:focus,select:focus')&&!down){render();lastPaint=now}
  }
  requestAnimationFrame(frame)
 }
 let down=false
 document.addEventListener('pointerdown',()=>down=true)
 window.addEventListener('pointerup',()=>down=false)
 window.addEventListener('pointercancel',()=>down=false)
 // Local file transfer is opt-in. Never expose it in the portal builds.
 function openBackup(){
  if(location.hash!=='#backup'||confirmAction||page==='backup')return
  beforeBackup=page
  go('backup')
  try{history.replaceState(history.state,'',location.href.split('#')[0])}catch{}
  render()
 }
 if(host.mode==='local'){
  window.addEventListener('hashchange',openBackup)
  openBackup()
 }
 visibility();render();requestAnimationFrame(frame)
 await document.fonts.ready
 host.ready();ready=true;event('ready')
}
void start()
