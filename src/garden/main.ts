import './garden.css'
import './adaptive.css'
import './awards.css'
import {gardenAudio} from '../runtime/audio'
import {createPersistence} from '../persistence/storage'
import {parseSave} from '../persistence/migration'
import {connectPlatform,type Platform} from './platform'
import {g,begin,activate,btn,locale,t,issue,time,line,name,type View,type Page,type Command,type GameState} from './ui'
import {field,seedRoom,plantRoom,plotRoom,stage} from './field'
import {home,heading,menuRoom} from './menu'
import {commerceRoom} from './commerce'
import {labRoom} from './lab'
import {progressRoom} from './progress'

const element=(id:string)=>document.getElementById(id)!
const world=element('world'),shade=element('shade'),sheet=element('sheet'),message=element('message')
const upload=element('upload') as HTMLInputElement
const audio=gardenAudio()
let toast=0, platformPaused=false, platformMuted=false, platformWarning='', focused=true
let host:Platform, db:ReturnType<typeof createPersistence>, v:View
let playing=false,active=false,touched=false,hidden=false,last=0,savedAt=0
let visible:Page|undefined,pending=false,forceWorld=false,blink='',animating=false
const trail:Page[]=[]
let lastFocus=''
function notify(text:string){
 clearTimeout(toast)
 message.textContent=text
 toast=window.setTimeout(()=>message.textContent='',2350)
}
function warn(code:string){
 const messages:Record<string,string>={
  cloud:t('Облако недоступно. Проверь сохранение перед выходом.','Cloud unavailable. Check your save before leaving.'),
  sdk:t('Платформа недоступна. Временный локальный режим.','Platform unavailable. Local mode for this session.'),
  otherTab:t('Другой сад открыт в соседней вкладке. Здесь сохранение остановлено.','Garden changed in another tab. Saving here is paused.'),
  future:t('Сохранение новее игры. Оно защищено от перезаписи.','Newer save protected. This session cannot save.'),
  unavailable:t('Нет доступа к хранилищу. Прогресс может потеряться.','Storage unavailable. Progress may be lost.'),
  recovered:t('Восстановлена резервная копия','Backup restored'),
  damaged:t('Сохранение повреждено и защищено от перезаписи.','Damaged save protected. This session cannot save.')
 }
 if(!v)return
 const value=messages[code]??''
 if(value&&value!==v.warning)notify(value)
 v.warning=value
}
function persist(){
 const {s}=v
 s.passive.checkpoint=Math.max(Date.now(),s.passive.checkpoint??0)
 db.save(s)
 savedAt=s.playTime
 warn(db.warning??platformWarning)
}
function resume(){
 const report=db.resume(v.s,Date.now())
 if(report&&report.absent>=15)notify(line(t('Пока тебя не было','While you were away'),
   report.ready&&t('созрело · ','ripe · ')+report.ready,report.experiments&&t('опыты · ','experiments · ')+report.experiments,
   report.coins&&'+'+report.coins,report.fruit&&t('плоды · ','crops · ')+report.fruit,report.seeds&&t('семена · ','seeds · ')+report.seeds))
 warn(db.warning??platformWarning)
}
function sync(){
 if(!v)return
 const live=!hidden&&!document.hidden&&focused&&!platformPaused
 const next=live&&playing&&!['settings','confirm','guide'].includes(v.page)
 if(active!==next){active=next;last=performance.now();host.gameplay(active)}
 audio.sync(active&&touched&&!platformMuted,v.s.musicMuted,v.s.muted)
}
function queue(redraw=false){
 forceWorld ||= redraw
 if(pending)return
 pending=true
 queueMicrotask(()=>{pending=false;render(forceWorld);forceWorld=false})
}
function go(page:Page){
 if(page==='home'||page==='field'){
  playing=page==='field'
  trail.length=0
  if(!playing){v.target=v.returning=v.move=undefined}
 }else if(v.page!==page&&v.page!=='confirm'){
  const seen=trail.indexOf(page)
  if(seen>=0)trail.length=seen
  else trail.push(v.page)
 }
 v.page=page
 sync()
 queue(true)
}
function close(){go(playing?'field':'home')}
function back(){
 const dest=trail.pop()
 if(!dest){close();return}
 v.page=dest
 sync();queue(true)
}
function room(){
 switch(v.page){
  case 'plant':return plantRoom(v)
  case 'plot':return plotRoom(v)
  case 'seed':return seedRoom(v)
  case 'confirm':case 'settings':case 'guide':return menuRoom(v,host.mode==='local',playing)
  default:return labRoom(v)||commerceRoom(v)||progressRoom(v)
 }
}
function drawWorld(){
 const focus=(document.activeElement as HTMLElement)?.dataset?.id
 if(focus&&world.contains(document.activeElement))lastFocus=focus
 const meadow=world.querySelector('.meadow')
 const peek=world.querySelector('.night')!==null
 begin('w')
 world.innerHTML=playing?field(v):home(v)
 if(meadow&&peek===(v.s.activeIsland==='valley'))world.querySelector('.meadow')?.replaceWith(meadow)
 if(!v.quiet&&blink&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const node=world.querySelector('[data-id="'+blink+'"] .crop')??world.querySelector('[data-id="'+blink+'"]')
  node?.animate([{scale:'.82',rotate:'-6deg'},{scale:'1.06',rotate:'3deg'},{scale:'1',rotate:'0deg'}],{duration:380})
 }
 blink=''
}
function render(redraw:boolean){
 dirtyPanel=false
 const {page}=v,was=visible
 const changed=was!==page
 visible=page
 document.documentElement.lang=v.s.lang
 document.body.classList.toggle('quiet',v.quiet)
 const modal=page!=='home'&&page!=='field'
 const oldFocus=document.activeElement as HTMLElement
 const focusId=oldFocus?.dataset?.id
 if(redraw||!was)drawWorld()
 world.inert=modal
 shade.hidden=!modal
 if(!modal){
  if(changed){sheet.innerHTML='';begin('p')}
  const restore=changed?lastFocus:focusId
  if(restore)world.querySelector<HTMLElement>('[data-id="'+CSS.escape(restore)+'"]')?.focus({preventScroll:true})
  return
 }
 const scroller=sheet.querySelector('.sheetBody')
 const scroll=changed?0:scroller?.scrollTop??0
 const open=changed?[]:Array.from(sheet.querySelectorAll<HTMLDetailsElement>('details[open]')).map(d=>d.dataset.fold)
 begin('p')
 const prev=btn('‹',back,'','back',t('Назад','Back'))
 const exit=btn('×',close,'','close',t('Закрыть','Close'))
 sheet.dataset.page=page
 sheet.classList.toggle('enter',changed)
 sheet.innerHTML='<div class="sheetHead">'+prev+'<h2 id="heading">'+heading(page)+'</h2>'+exit+'</div><div class="sheetBody">'+room()+'</div>'
 for(const el of sheet.querySelectorAll<HTMLDetailsElement>('details[data-fold]'))el.open=open.includes(el.dataset.fold)
 sheet.querySelector('.sheetBody')!.scrollTop=scroll
 const target=!changed&&focusId?sheet.querySelector<HTMLElement>('[data-id="'+CSS.escape(focusId)+'"]'):null
 ;(target??sheet.querySelector<HTMLElement>('[data-id=close]'))?.focus({preventScroll:true})
}
function fly(image:string,from:string,to:string){
 if(v.quiet||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const end=world.querySelector('[data-id="'+to+'"]')?.getBoundingClientRect()
 const start=world.querySelector('[data-id="'+from+'"]')?.getBoundingClientRect()
 if(!end||!start)return
 const x=start.left+start.width*.5,y=start.top+start.height*.42
 const dx=end.left+end.width/2-x,dy=end.top+end.height/2-y
 const item=new Image()
 item.src='./'+image+'.webp'
 item.style.cssText='left:'+x+'px;top:'+y+'px;translate:-50% -50%'
 element('fx').append(item)
 item.animate([{transform:'scale(.7)'},{transform:'translate('+dx*.36+'px,'+(dy*.38-47)+'px) scale(1.05)',offset:.44},
  {transform:'translate('+dx+'px,'+dy+'px) scale(.35)',opacity:.23}],{duration:640,easing:'ease-in-out',fill:'both'}).onfinish=()=>item.remove()
}
function run(c:Command,page?:Page){
 const {s}=v,before=s.coins,leaves=s.development.leaves
 const result=g.execute(s,c)
 if(!result.ok){notify(issue(result.reason));return false}
 if(c.type==='language'){locale(s.lang);warn(db.warning??platformWarning)}
 if(c.type==='collectCross'||c.type==='collectClone'){
  v.gift=result.obtained?.[0]
  v.newly=result.breeding?.some(b=>b.kind==='discovery'||b.kind==='variation')
  v.focus=result.breeding?.[0]?.species??v.gift?.species??v.focus
 }
 if(c.type==='plant'||c.type==='return'||c.type==='move')blink='bed-'+(c.type==='move'?c.to:c.plot)
 if(c.type==='travel')v.target=v.returning=v.move=undefined
 const harvest=result.events.filter(e=>e.startsWith('Harvested:'))
 const earned=s.coins-before,green=s.development.leaves-leaves
 if(earned>0&&(!page||page==='field'))fly('coin','gather','coins')
 if(green>0&&(!page||page==='field'))fly('leaf',blink||'lab','leaves')
 for(const e of harvest){const [,i,id]=e.split(':');fly(id,'bed-'+i,'bag')}
 if(c.type==='shine')for(const e of result.events)if(e.startsWith('Sunbeam:'))fly('sun','lab','bed-'+e.split(':')[1])
 const gift=result.obtained?.[0]
 const amount=harvest.reduce((n,h)=>n+Number(h.split(':')[3]),0)
 const feedback=line(earned>0&&'+'+earned+t(' мон.',' coins'),green>0&&'+'+green+t(' лист.',' leaves'),
  harvest.length&& (amount?t('Урожай +','Crops +')+amount:t('Пустоцвет','No yield')),
  gift&&page!=='discovery'&&name(gift.species)+' +'+gift.count,
  c.type==='receiveLetter'&&Object.keys(g.story.letters[c.id].seeds).map(id=>name(id as g.Species)).join(', '),
  c.type==='rewardSun'&&t('Луч восстановлен','Sun recharged'))
 if(feedback&&page!=='discovery')notify(feedback)
 if(c.type==='collectCross'&&v.newly)audio.play(['Discovery'],s.muted)
 else audio.play(result.events,s.muted)
 persist()
 if(page)go(page)
 else{sync();queue(true)}
 return true
}

function preference(id:string){
 try{return host.storage().getItem('garden.view.'+id)==='1'}catch{return false}
}
function replace(s:GameState){
 v.s=s;locale(s.lang)
 v.plot=8;v.recipe=0;v.focus='radish';v.parents=[];v.move=v.returning=v.target=v.gift=undefined;v.study=false
 s.passive.checkpoint=Date.now();savedAt=s.playTime
 db.reset(s);warn(db.warning??platformWarning)
 go('home')
}
function setting(key:string){
 if(key==='screen'){
  const task=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
  void task.catch(()=>notify(t('Недоступно в этом окне','Unavailable in this window')))
 }else if(key==='reset'){
  const s=g.initialState()
  s.lang=v.s.lang;s.muted=v.s.muted;s.musicMuted=v.s.musicMuted;replace(s)
 }else if(key==='save'){
  const url=URL.createObjectURL(new Blob([db.exportData(v.s)],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download='WonderGarden.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
 }else if(key==='load')upload.click()
 else if(key==='quiet'||key==='labels'){
  v[key]=!v[key]
  try{host.storage().setItem('garden.view.'+key,v[key]?'1':'0')}catch{warn('unavailable')}
  queue(true)
 }
}
function updateCounters(s:GameState){
 for(const el of sheet.querySelectorAll<HTMLElement>('[data-clock]')){
  const id=el.dataset.clock!
  const p=s.passive.beds[Number(id)]?.plant
  const n=id==='orders'?s.orderRefreshAt-s.playTime:id==='market'?s.market.remaining:
   id==='sell'?s.sellRemaining:p?g.productionSecondsLeft(s,p):0
  if(p){
   const meter=el.closest('.row')?.querySelector('progress')
   if(meter)meter.value=p.progress
  }
  el.textContent=time(n)
 }
}
let dirtyPanel=false
function tick(){
 if(!active)return
 const now=performance.now(),dt=Math.max(0,Math.min(1,(now-last)/1000))
 last=now
 const {s,page}=v
 const before=s.plots.map(b=>b.plant&&stage(b.plant))
 const sun=g.sunlightDelay(s),green=s.development.leaves
 const sec=Math.floor(s.playTime)
 const events=g.advance(s,dt)
 const changed=s.plots.some((b,i)=>before[i]!== (b.plant&&stage(b.plant)))
 const light=!g.sunlightDelay(s)&&sun>0
 const update=changed||light||events.length>0
 if(green<s.development.leaves&&page==='field')fly('leaf','bed-'+s.plots.findIndex((b,i)=>b.plant&&before[i]!==stage(b.plant)),'leaves')
 if(events.length||green!==s.development.leaves||s.playTime-savedAt>=6)persist()
 if(events.length)audio.play(events,s.muted,true)
 if(page==='field'&&update)queue(true)
 else if(page!=='field'){
  dirtyPanel ||= (page==='plant'&&(changed||light))||
    (events.length>0&&page!=='discovery')||(changed&&['lab','study','parents','helper'].includes(page))
  if(dirtyPanel&&!sheet.querySelector('input:focus,select:focus')&&now>touchUntil)queue()
  if(sec!==Math.floor(s.playTime))updateCounters(s)
 }
 for(const node of sheet.querySelectorAll<HTMLElement>('[data-growth]'))node.textContent=time(g.secondsLeft(s,v.plot))
 for(const node of sheet.querySelectorAll<HTMLElement>('[data-sun]'))node.textContent=time(g.sunlightDelay(s))
 for(const node of world.querySelectorAll<HTMLElement>('[data-left]:not(.ripe)')){
  const index=Number(node.dataset.left),p=s.plots[index]?.plant
  if(p?.lives&&p.readySince===null)node.textContent=time(g.secondsLeft(s,index))
 }
 for(const node of sheet.querySelectorAll<HTMLElement>('[data-until]')){
  const left=Number(node.dataset.until)-g.greenhouseTime(s)
  node.textContent=time(left)
  const progress=node.nextElementSibling
  if(progress instanceof HTMLProgressElement)progress.value=progress.max-Math.max(0,left)
  if(left<=0&&performance.now()>touchUntil)queue()
 }
}
let touchUntil=0
function listen(){
 document.addEventListener('pointerdown',()=>{touched=true;touchUntil=performance.now()+360;sync()})
 document.addEventListener('click',e=>{
  if(platformPaused||animating)return
  const el=e.target as HTMLElement
  if(el===shade){close();return}
  const button=el.closest<HTMLButtonElement>('button[data-act]')
  if(!button||button.disabled||!button.isConnected)return
  message.textContent=''
  touched=true;sync();audio.play(['Touch'],v.s.muted);activate(button)
 })
 document.addEventListener('contextmenu',e=>e.preventDefault())
 document.addEventListener('dragstart',e=>e.preventDefault())
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!platformPaused){
   if(!shade.hidden)back()
   else if(v.target||v.move!==undefined||v.returning!==undefined){v.target=v.move=v.returning=undefined;queue(true)}
   else if(playing)go('settings')
  }
  if(e.key==='Tab'&&!shade.hidden){
   const list=Array.from(sheet.querySelectorAll<HTMLElement>('button:enabled,input,select,summary')).filter(el=>el.offsetWidth)
   if(e.shiftKey&&document.activeElement===list[0]){list.at(-1)?.focus();e.preventDefault()}
   else if(!e.shiftKey&&document.activeElement===list.at(-1)){list[0]?.focus();e.preventDefault()}
  }
 })
 upload.onchange=async()=>{
  const file=upload.files?.[0];upload.value=''
  if(!file)return
  const next=file.size<10_000_000?parseSave(await file.text().catch(()=>'')):null
  if(!next||next==='future'){notify(t('Не удалось открыть сохранение','Cannot read the save'));return}
  v.question=t('Заменить сад и резервную копию? В файле видов · ','Replace the garden and its backup? Species in file · ')+next.planted.length
  v.confirm=()=>replace(next);go('confirm')
 }
 const suspend=()=>{
  if(hidden)return
  hidden=true;sync()
  if(playing||db.hasGarden)persist()
  host.flush()
 }
 const wake=()=>{
  if(!hidden||document.hidden)return
  hidden=false
  if(playing||db.hasGarden)resume()
  sync();queue(true)
 }
 window.addEventListener('pagehide',suspend)
 window.addEventListener('pageshow',wake)
 document.addEventListener('visibilitychange',()=>document.hidden?suspend():wake())
 window.addEventListener('blur',()=>{focused=false;sync();host.flush()})
 window.addEventListener('focus',()=>{focused=true;sync()})
 window.addEventListener('storage',e=>{if(e.key?.endsWith('wonder-garden.save.v1')){db.markExternal(e.newValue??'');warn(db.warning??platformWarning)}})
 window.addEventListener('resize',()=>{const mobile=innerWidth<630||innerHeight<480;if(mobile!==v.mobile){v.mobile=mobile;queue(true)}})
}
async function boot(){
 const pictures=['cover','glade','wood','gear','green','teal','bed','tower','nursery','stall','leafy1']
 if(innerWidth<=innerHeight)pictures.push('tall')
 const assets=pictures.map(id=>{const im=new Image();im.src='./'+id+'.webp';return im.decode()})
 host=await connectPlatform({pause:p=>{platformPaused=p;sync()},mute:m=>{platformMuted=m;sync()},warning:code=>{platformWarning=code;warn(code)}})
 db=createPersistence(host.storage)
 const s=db.load()
 if(!db.hasGarden&&host.language)s.lang=host.language
 locale(s.lang)
 v={s,page:'home',plot:8,parents:[],recipe:0,focus:'radish',study:false,slot:0,detail:false,quiet:preference('quiet'),
  labels:preference('labels'),mobile:innerWidth<630||innerHeight<480,warning:'',go,back,run,notify,setting}
 if(host.canReward)v.reward=async()=>{
  if(animating)return
  animating=true
  try{if(await host.reward())run({type:'rewardSun'});else notify(t('Награда не получена','No reward earned'))}
  finally{animating=false}
 }
 await Promise.allSettled([...assets,document.fonts.load('800 32px Alegreya'),document.fonts.load('900 16px Nunito')])
 if(db.hasGarden)resume()
 warn(db.warning??platformWarning)
 savedAt=s.playTime
 listen();render(true)
 element('loading').remove()
 host.ready()
 window.setInterval(tick,160)
}
window.addEventListener('error',()=>notify(t('Ошибка игры. Перезагрузи страницу.','Game error. Reload the page.')))
void boot().catch(err=>{console.error(err);element('loading').textContent='Ошибка запуска · Reload to retry'})
