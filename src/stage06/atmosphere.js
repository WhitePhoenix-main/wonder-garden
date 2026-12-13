// Visual feedback is downstream of accepted commands and never mutates the garden.
const motion9=()=>!QA&&!document.hidden&&!stage.classList.contains('reduced')&&!matchMedia('(prefers-reduced-motion: reduce)').matches
const animate9=(el,frames,options)=>motion9()&&el?.animate?.(frames,{duration:360,easing:'ease-out',...options})
const center9=el=>{
 if(!el?.isConnected)return null
 const a=el.getBoundingClientRect(),b=stage.getBoundingClientRect()
 return a.width&&a.height?{x:a.left-b.left+a.width/2,y:a.top-b.top+a.height/2}:null
}
let pointer9,plants9=new Map(),enter9=0
document.addEventListener('click',e=>{
 const button=e.target.closest('button')
 pointer9=button?center9(button):null
 queueMicrotask(()=>{pointer9=null})
},true)
function openRoom9(){
 $('effects6').replaceChildren()
 hideMentor9()
 if(!motion9())return
 cancelAnimationFrame(enter9)
 enter9=requestAnimationFrame(()=>{
  const el=main.firstElementChild
  animate9(el,[{opacity:.64,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:225})
 })
}
function particle9(art,start,end,delay,size,gravity=74){
 const dot=document.createElement('span')
 dot.className='flight9'
 dot.style.cssText='left:'+start.x+'px;top:'+start.y+'px;width:'+size+'px'
 dot.innerHTML=art
 const host=$('effects6')
 if(host.childElementCount>55)return
 host.append(dot)
 const dx=end.x-start.x,dy=end.y-start.y
 const points=Array.from({length:21},(_,i)=>{
  const t=i/20
  const x=dx*t,y=dy*t-gravity*4*t*(1-t)
  return {transform:`translate(-50%,-50%) translate(${x}px,${y}px) rotate(${Math.sin(t*5)*15}deg) scale(${.7+.45*Math.sin(t*Math.PI)-.34*t})`,opacity:Math.min(1,t*8,(1-t)*9)}
 })
 const a=animate9(dot,points,{delay,duration:Math.min(830,490+Math.hypot(dx,dy)*.4),fill:'both',easing:'linear'})
 if(a)a.onfinish=a.oncancel=()=>dot.remove()
 else dot.remove()
}
function shower9(el,art,n=5){
 const origin=center9(el)
 if(!origin||!motion9())return
 for(let j=0;j<n;j++){
  const sign=j%2?1:-1
  particle9(art,origin,{x:origin.x+sign*(25+9*j),y:origin.y+28+(j%3)*12},35*j,17+j%3*3,40+j*7)
 }
}
function deliver9(i,s,count){
 if(!motion9())return
 const bed=positions6[i],tray=main.querySelector('.reap6')||nav.querySelector('[data-act="nav/bag"]')
 const end=center9(tray)
 if(!bed||!end)return
 for(let j=0;j<Math.min(3,count);j++)
  particle9(stockArt19(s,false),{x:bed.x+12*(j-1),y:bed.y-bed.h*.62},end,j*86,Math.min(45,bed.w*.47),Math.min(82,bed.h*1.35))
 animate9(tray,[{scale:1},{scale:1.09},{scale:1}],{delay:640,duration:300})
}
function trackGrowth9(existing){
 const previous=plants9
 plants9=new Map()
 for(const i of landIDs()){
  const p=S.plots[i]?.plant
  if(!p)continue
  const key=p.id+'/'+i,phase=growth6(p)
  plants9.set(key,phase)
  if(!existing||guide||!motion9()||!previous.has(key)||previous.get(key)===phase)continue
  const bed=main.querySelector('[data-act="plot/'+i+'"]')
  if(p.readySince!=null){
   shower9(bed,spriteM2('leaf'),4)
   animate9(bed?.querySelector('.ripe6'),[{scale:.25},{scale:1.22},{scale:1}],{duration:510})
  }else if(phase==='sprout')shower9(bed,spriteM2('leaf'),2)
 }
}
function prior9(cmd){
 return {coins:S.coins,leaves:S.development.leaves,rank:S.rank,collection:S.collection.length,orders:S.ordersCompleted,
  species:cmd.type==='plant'?cmd.species:null,first:!S.revealed.length}
}
function respond9(before,cmd,events){
 const gain=S.coins-before.coins,leaves=S.development.leaves-before.leaves
 for(const [k,amount] of [['coin',gain],['leaf',leaves]]){
  if(amount<=0||!motion9())continue
  const counter=hud.querySelector('[data-act="hold/'+k+'"]'),end=center9(counter)
  if(!end)continue
  const origin=pointer9||{x:stage.clientWidth*.53,y:stage.clientHeight*.65}
  for(let i=0;i<Math.min(amount,5);i++)
   particle9(spriteM2(k,32),{x:origin.x+(i-2)*12,y:origin.y+(i%2)*14},end,72*i,32,31+i*5)
  animate9(counter,[{filter:'brightness(1)'},{filter:'brightness(1.7)'},{filter:'brightness(1)'}],{delay:580,duration:440})
 }
 const levels={upgradeGreenhouse:['Питомник','nursery',S.greenhouseLevel],upgradeStall:['Рынок','stall',S.stallLevel],upgradeHelper:['Листик','bear',S.helperLevel]}
 let award
 if(levels[cmd.type]){
  const [name,art,level]=levels[cmd.type]
  award=[art,name+' · '+rom[level-1],'Новый уровень']
  const facade=main.querySelector('img[data-level="'+level+'"]')
  animate9(facade,[{opacity:.3,filter:'brightness(1.8)'},{opacity:1,filter:'brightness(1)'}],{duration:730})
 }else if(cmd.type==='restoreBridge')award=['map','Цветочная долина','Тропа открыта']
 else if(S.ordersCompleted>before.orders)award=['mail','Заказ выполнен','+'+fmt(gain)+' мон.']
 else if(cmd.type==='buyDevelopment')award=['sapling','Улучшение изучено','Дерево развития']
 else if(cmd.type==='plant'&&S.collection.length>before.collection&&S.firstHarvest&&S.planted.length>1){
  const planted=S.plots[cmd.plot]?.plant
  if(planted)award=['book',nameOf(planted.species)+' · '+rare(planted.rarity),'Запись в Альманахе']
 }
 if(S.rank!==before.rank&&typeof S.rank==='number')award=['award','Новый ранг · '+fmt(S.rank),'Достижение']
 if(award&&!guide){
  const [key,title,caption]=award
  // Use one existing live region. Never cover the choices with a modal.
  toast(title)
  const hint=$('message')
  hint.innerHTML=ui9(`<span class="award9">${spriteM2(key,38)}<span><small>${caption}</small>${title}</span></span>`)
  if(!S.muted)audioSys?.play(['Reward'],false)
  animate9(hint,[{opacity:0,translate:'0 10px'},{opacity:1,translate:'0 0'}])
 }
}
function bloom9(s,p,fresh,history,kind,id){
 const quality=WG.rarities.indexOf(p.rarity)
 return `<div class="m4-gift m4-img bloom9" data-bloom="${id}" data-grade="${quality}">
  <div class="bloom9-name">${fresh?'Новый гибрид':kind}</div>
  <div class="bloom9-plant">${art6(s)}</div>
  <div class="bloom9-seed">${stockArt19(s,true)}<strong>${rare(p.rarity)}</strong></div>
 </div>`
}
function reveal9(j,discovery){
 const hero=main.querySelector('[data-bloom="'+j.id+'"] .bloom9-plant')
 if(!hero)return
 const grade=WG.rarities.indexOf(j.profile.rarity)
 animate9(hero,[{opacity:0,scale:.4,translate:'0 18%',filter:'brightness(2)'},{opacity:1,scale:1.07,translate:'0 -3%',offset:.68},{opacity:1,scale:1,translate:'0 0',filter:'brightness(1)'}],{duration:900})
 shower9(hero,spriteM2(grade>2?'crystal':'leaf'),grade>2?11:7)
 if(!S.muted)audioSys?.play([grade>=3?'LegendarySeed':discovery?'Discovery':'RareSeed'],false)
}
function silenceMotion9(){
 if(motion9())return
 $('effects6').replaceChildren()
 for(const fx of stage.getAnimations?.({subtree:true})||[])if(fx instanceof Animation&&!fx.animationName&&!fx.transitionProperty)fx.cancel()
}
document.addEventListener('visibilitychange',silenceMotion9)
