// Stage 06. A single scene is shared by all input layouts.
const specie6 = ['radish','strawberry','sunflower','blueberry','moonflower','clover','solar_strawberry','moonberry','honey_clover','golden_flower','crystal_flower','star_orchid']
const aspect6={"active":5.5405,"amber17":0.9697,"apiary":0.8637,"badge":6.0741,"bag":1.027,"basket":0.9737,"bazaar20":1.7778,"bear":0.8193,"bed_0":2.3858,"bed_1":3.1124,"bed_2":3.0057,"bed_3":2.9551,"bed_4":2.9886,"bed_5":3.023,"bench":1.3912,"blueberry":1.3521,"blueberry_b":1.7059,"blueberry_v":1.9008,"book":1.3818,"buyers20":1.5,"cheer":0.8432,"clover":1.1743,"clover_b":1.4146,"clover_v":1.6547,"coin":1.0066,"cream":5.2903,"crest17":1.027,"crystal":0.9342,"crystal_flower":1.2549,"crystal_flower_b":1.5426,"crystal_flower_v":2.1101,"fence":1.7789,"flower_arch":1.0465,"fountain":1.0238,"foxgloves":0.9851,"frame18":1.0,"garden":1.1603,"gate":1.2723,"gear":1.027,"genetics":0.7303,"glade18":1.0,"golden_flower":1.28,"golden_flower_b":1.6477,"golden_flower_v":2.0721,"green17":2.8299,"greenhouse":1.3432,"greenhouse_1":1.3032,"greenhouse_3":1.3221,"greenhouse_4":1.261,"greenhouse_5":1.2885,"grove":0.4626,"hammer":0.8816,"honey_clover":1.28,"honey_clover_b":1.7576,"honey_clover_v":1.8254,"hud17":1.3333,"journal":0.9934,"laboratory":1.3229,"lantern":0.6469,"leaf":0.9013,"leafyStrip":2.5554,"lock":0.8421,"magic_lantern":0.6223,"map":1.1603,"meadow":1.7768,"menu":1.7768,"moonberry":1.4328,"moonberry_b":1.7901,"moonberry_v":1.9828,"moonflower":1.2308,"moonflower_b":1.5676,"moonflower_v":1.9167,"packets19":1.3333,"pantry19":1.7778,"press17":1.0286,"produce19":1.3333,"quest17":3.4717,"radish":1.3151,"radish_b":1.6384,"radish_v":1.811,"ruin":1.2823,"sakura":1.1054,"sapling":1.0708,"seed":1.7576,"seedling":1.0556,"seeds":0.875,"smile":0.8193,"solar_strawberry":1.3017,"solar_strawberry_b":1.6292,"solar_strawberry_v":1.7037,"sprout":1.4968,"stall":1.5012,"stall_1":1.5,"stall_3":1.4139,"stall_4":1.3836,"stall_5":1.4583,"star_orchid":1.2508,"star_orchid_b":1.7683,"star_orchid_v":2.2115,"statue":1.0263,"stones":1.0076,"strawberry":1.338,"strawberry_b":1.5934,"strawberry_v":1.7829,"sunflower":1.1497,"sunflower_b":1.3679,"sunflower_v":1.811,"tab17":2.8299,"thicket_1":2.5405,"thicket_2":2.5405,"thicket_3":2.5405,"tile17":1.0237,"title":5.0617,"tools18":1.3333,"trophy":1.0483,"verge":1.5,"wares20":2.0,"well17":4.0,"withered":1.1317,"nursery21":1.7778,"lab22":1.7765,"linden24":1.5}
const story6=['Собрать первый урожай','Посадить клубнику','Открыть 5 грядок','Посадить подсолнечник','Открыть первый рецепт','Восстановить питомник','Посадить гибрид','Извлечь семена гибрида','Нанять Листика','Включить автопродажу','Купить украшение','Открыть 8 грядок','Открыть ягодный гибрид','Открыть золотой гибрид','Открыть гибрид клевера','Открыть гибрид с кристаллами','Улучшить грядку до III','Открыть гибрид IV тира','Изучить 12 видов','Открыть 16 грядок']
const slots6=['southwest','garden_clearing','southeast','northeast','northwest']
const art6=(k,cl='')=>`<i aria-hidden="true" class="paint6 p6-${k} ${cl}"></i>`
// Stage 06.17: one RGBA sheet, one accessible hit target per action.
const signs17=atlasesM2.hud.flat()
function ink17(k,cl=''){
 if(A6['b-'+k])return art6(artKey6(k),'ink17 bloom-symbol hud-'+k+' '+cl)
 const i=signs17.indexOf(k)
 return i<0?art6(k,cl):`<i class="paint6 ink17 hud-${k} ${cl}" style="--col17:${i%4*100/3}%;--row17:${Math.floor(i/4)*50}%" aria-hidden="true"></i>`
}
function navIcon6(k){
 if(k!=='more')return ink17(k)
 return art6('c-more','choices17')
}
// Compact display only when the full amount no longer fits a phone chip.
// The accessible name, native tooltip and details panel always carry the exact amount.
function counter17(k,n,label){
 const amount=n==null?'<span class="currency-lock">—'+spriteM2('lock',18)+'</span>':fmt(n),compact=n>=1000000?[1000000,'М']:n>=1000?[1000,'к']:null
 const digits=amount.replace(/\D/g,'').length
 const short=compact&&digits>(k==='coin'?5:4)?fmt(Math.floor(n*10/compact[0])/10)+compact[1]:amount
 const text=k==='crystal'?'Кристаллы пока недоступны':label+' '+amount
 return `<button class="gem6" data-act="hold/${k}" aria-label="${text}" title="${text}">${ink17(k)}<b aria-hidden="true"><span class="full17">${amount}</span><span class="brief17">${short}</span></b><i class="info17" aria-hidden="true">i</i></button>`
}
;(()=>{
 const map={helper:'b-bear',nursery:'ruin',nurseryOpen:'greenhouse',market:'stall',lab:'laboratory',overgrown:'bed_0'}
 for (const [k,v] of Object.entries(map))ART[k]=A6[artKey6(v)]
 for (let j=0;j<5;j++)BEDS[j]=A6['b-bed_'+(j+1)]
 for (const s of specie6)FLORA[alias[s]||s]=A6[s]
 const all=document.createElement('style')
 all.innerText=Object.keys(A6).map(k=>'.p6-'+k+'{background-image:var(--art6-'+artKey6(k)+')}').join('')
 document.head.appendChild(all)
 for (const k of Object.keys(A6))document.documentElement.style.setProperty('--art6-'+k,'url("'+A6[k]+'")')
 document.documentElement.style.setProperty('--painting','var(--art6-menu)')
})()
function selectGarden6(){
 if(!import.meta.env.DEV)return;
 const rows=[['start','Новая игра','4 грядки · первые шаги с Листиком','radish'],['first','Первый гибрид','Пара родителей готова к опыту','solar_strawberry'],['mid','Цветущий сад','12 грядок · 8 изученных видов','moonberry'],['late','Полная коллекция','Цветочная долина и 60 открытий','star_orchid']]
 pop('Выбрать сад',rows.map(([m,a,b,img])=>btn('stage6/'+m,pic(img,52)+`<span class="grow"><b>${a}</b><small style="display:block">${b}</small></span>`+icon('chev',18),'choose6')).join('')+btn('save06','Сохранения','flat'))
}
function explain6(k){
 const desc={coin:['Монеты','Покупайте семена, расчищайте участки и улучшайте постройки. На рынке можно продать урожай.','market'],leaf:['Листики','Выращивайте новые виды, проводите опыты и выполняйте заказы. Листики открывают улучшения сада.','dev'],crystal:['Кристаллы','В этой версии кристаллы пока недоступны.']}
 const [t,d,r]=desc[k],value=k==='crystal'?'':fmt(k==='coin'?S.coins:S.development.leaves)
 pop(t,`<div class="center">${ink17(k,'big6')}<strong class="amount17">${value}</strong></div><p>${d}</p>`+(r?navBtn(r,names[r],'primary'):btn('close','Понятно','primary')))
 modal.firstElementChild.classList.add('folio18','dialog19','vellumM1')
}
function openNext6(){mapTab=S.activeIsland==='green'?'valley':'green';go('map')}
const patch6=(node,html)=>{if(node._html!==html){node._html=html;node.innerHTML=ui9(html)}}
let positions6={},cheer6=0
function header6(orient){
 const j=WG.journal(S),ready=j.chapters.flat().filter(Boolean).length,idx=j.chapters.flat().indexOf(false),valley=S.activeIsland==='valley'
 const current=story6[idx]||'Открыть достижения',status=idx<0?'Готово':'Задания'
 const qty=S.planted.length
 return `<div class="hud6">
 <button class="logo6" aria-label="Главное меню" data-act="go/menu"><span>Wonder Garden</span></button>
 <button class="record6" data-act="go/book" aria-label="Виды в Альманахе ${qty} из 12"><i style="width:${qty/12*100}%"></i><em class="crest17" aria-hidden="true">${ink17('garden')}</em><b>Виды  ${qty} / 12</b></button>
 <div class="resources6">${counter17('coin',S.coins,'Монеты')+counter17('crystal',null,'Кристаллы')+counter17('leaf',S.development.leaves,'Листики')}<button class="gear6" data-act="go/settings" aria-label="Настройки">${ink17('gear')}</button></div>
 <button class="task6" data-act="${idx<0?'achieve':'quest6'}" aria-label="${status} ${ready} из 20. ${current}">${ink17(idx<0?'trophy':'journal')}<span><b>${current}</b><small>${status} · ${ready}/20</small></span>${icon('chev',16)}</button>
 </div>`
}
function navigation6(){
 const active=primary.includes(route)?route:'more'
 const exp=[...S.crosses,...S.clones].some(j=>!j.collected&&j.readyAt<=WG.greenhouseTime(S))
 return primary.map(k=>`<button data-act="nav/${k}" class="${k===active?'active':''}" ${k===active?'aria-current="page"':''}>${navIcon6(k)}<span>${names[k]}</span>${k==='genetics'&&exp?'<i class="dot"></i>':''}</button>`).join('')
}
// This is an interface preference only. Exported game saves are unchanged.
function readLabelsM6(){
 try{return !QA&&localStorage.getItem('wg.ui.plotLabels.v1')==='1'}catch{return false}
}
function toggleLabelsM6(){
 const control=document.activeElement,restoreFocus=control?.matches(':focus-visible')
 autoText=!autoText
 try{if(!QA)localStorage.setItem('wg.ui.plotLabels.v1',autoText?'1':'0')}catch{}
 render()
 if(restoreFocus)stage.querySelector('[data-act="switch/indicators"]')?.focus({preventScroll:true})
}
function labelControlM6(){
 const hint=(autoText?'Скрыть':'Показать')+' уровни грядок, время роста и цены'
 return `<button type="button" class="tool6 m6-labels" data-act="switch/indicators" title="${hint}" aria-label="Метки на грядках" aria-pressed="${autoText}"><i class="m6-lens" aria-hidden="true"></i><span>Метки</span></button>`
}

function actions6(){
 const active=S.activeIsland,fruit=WG.gardenBatchTargets(S,active,'harvest').length,dead=WG.gardenBatchTargets(S,active,'cleanup').length
 const control=(act,img,title,label='',cls='')=>`<button class="tool6 ${cls}" data-act="${act}" title="${act==='singleM1'?'Выбрать грядку для ручного сбора':act==='gather'?'Собрать урожай с грядок с зелёной галочкой':title}" aria-label="${title} ${label}">${ink17(img)}<span>${title}</span>${label!==''?'<b>'+label+'</b>':''}</button>`
 const singles=manualM1();
 const buttons=control('achieve','trophy','Награды')+control('go/decor','hammer','Декор')+(dead?control('tidy','withered','Убрать',dead):'')+(singles.length&&!guide&&!pick?control('singleM1','b-glove','По одной',singles.length,'oneM1'):'')
 const harvest=fruit?control('gather','basket','Собрать',fruit,'reap6'):control('go/bag','basket','Корзина',WG.basketCount(S),'reap6')
 return `<div class="m6-rack"><div class="side6">${buttons}</div>${pick?`<div class="prompt6"><span>${pick.kind==='move'?'Перенести растение':nameOf(pick.pack.species)} · выберите грядку</span>${btn('cancelPick','Отмена','tiny')}</div>`:harvest}${!pick&&!guide?labelControlM6():''}</div>`
}
function growth6(p){
 if(!p.lives)return 'withered'
 if(p.readySince!==null)return p.species
 if(p.mature)return p.species+'_b'
 if(p.progress<.12)return 'seed'
 if(p.progress<.29)return 'sprout'
 if(p.progress<.64)return p.species+'_v'
 return p.species+'_b'
}
function showWorld6(){
 const gardenBefore=!!$('field6')
 const w=stage.clientWidth,h=stage.clientHeight,port=w/h<1.04,tiny=!port&&h<=540,wide=w/h>2.05
 const valley=S.activeIsland==='valley'
 const mapKey=port?'portrait':'landscape'
 stage.classList.toggle('isValley6',valley)
 if(!main.querySelector('#field6')){
  main.innerHTML=`<div id="field6"><div id="under13" aria-hidden="true"></div><div id="object6"></div><div id="dust6"></div><div id="hits6"></div><div id="commands6"></div></div>`
  $('dust6').innerHTML=Array.from({length:port?7:13},(_,i)=>`<i style="left:${(i*7.17+11)%98}%;top:${11+(i*23.33)%74}%;opacity:${.45+i%4*.14}"></i>`).join('')
 }
 if(!hud.querySelector('.hud6'))hud._html=null
 patch6(hud,header6(mapKey));patch6(nav,navigation6());patch6($('commands6'),actions6())
 const objs=[],hits=[],buildings=[],coords={},SCALE=port?Math.min(w/390,h/740):Math.min(w/1600,h/900)
 const scene=$('field6'),sx=w/1600,sy=h/900
 scene.classList.toggle('m6-info',autoText&&!pick&&!guide)
 scene.classList.toggle('m6-pick',!!pick||!!guide)
 const img=(key,x,bottom,bw,bh=0,props={})=>{
  const height=bh||bw/(aspect6[key]||1)
  const it={src:A6[artKey6(key)],x:x-bw/2,y:bottom-height,w:bw,h:height,...props}
  objs.push(it);return it
 }
 const warm=(it,x,y,size,power=.43,color='#ffb12a')=>({x:it.x+it.w*x,y:it.y+it.h*y,r:it.w*size,power,color})
 const hit=(act,label,cls,x,y,bw,bh,txt='',disabled=false)=>{
   const val=n=>Math.round(n*10)/10
   hits.push(`<button class="hit6 ${cls}" data-act="${act}" title="${label}" aria-label="${label}" style="left:${val(x-bw/2)}px;top:${val(y-bh/2)}px;width:${val(bw)}px;height:${val(bh)}px" ${disabled?'disabled':''}>${txt}</button>`)
 }
 const plantH=port?Math.min(.079*h,w*.163):Math.min(h*.089,w*.062)
 const bedw=port?Math.min(.224*w,.16*h):Math.min(w*178/1600,h*.235)
 const bedh=port?Math.min(.063*h,bedw*.505):Math.min(76*sy,bedw*.515)
 const firstY=port?h*.363:valley?(h<360?h*.396:h*365/900):h*.42
 const yStep=port?h*.092:Math.max(Math.min(44,h*(valley?.1375:.123)),100*sy)
 const houseY=port?h*.293:h*310/900
 if(!valley){
   buildings14({w,h,port,tiny,houseY,img,hit,buildings,warm})
 }else{
   const size=port?Math.min(.4*w,h*.18):.21*w
   hit('travel/green','На стартовую поляну','back6',w*.5,port?.216*h:.225*h,port?Math.min(w*.74,340):Math.max(207,Math.min(w*.27,385)),port?Math.min(69,h*.092):Math.max(44,Math.min(79,h*.107)),'<strong>Цветочная долина</strong><span>‹ На стартовую поляну</span>')
 }
 const bx=port?.173*w:250*sx,by=port?.852*h:658*sy
 const bw=port?Math.min(.30*w,.143*h):Math.min(207*sx,225*sy),bh=bw*1.173
 const bearFrames=[4,596,1188].map(x=>({x,y:4,w:584,h:687}))
 const celebrates=performance.now()<cheer6
 const listik=img('leafyStrip',bx,by,bw,bh,{shadow:{x:bx-bw*.04,y:by-3*SCALE,w:bw*.81,h:bh*.144,alpha:.78},frames:celebrates?[bearFrames[2]]:[bearFrames[0],bearFrames[1],bearFrames[0],bearFrames[2],bearFrames[0],bearFrames[1]],durations:[3370,170,4450,1060,2140,190]})
 listik.glow=warm(listik,.862,.685,.161,.32)
 hit('go/helper','Листик','cub6',bx,by-bh*.49,bw,bh)
 const {ax,ay,aw}=passage16(w,h,port)
 const arch=img('gate',ax,ay,aw,aw*.89,{shadow:{w:aw*.96,h:aw*.109,alpha:.34,y:ay-.009*aw}})
 arch.glow=[warm(arch,.27,.46,.124,.73),warm(arch,.73,.46,.124,.73)]
 const locked=S.plots.length===WG.plotCount,eligible=locked&&!WG.bridgeIssue(S)
 if(locked){
  img('fence',ax,ay-.02*aw,aw*.58,aw*.211,{shadow:.66})
  const lock6=img('lock',ax,ay-.036*aw,aw*.127,aw*.144)
  if(eligible)lock6.glow=warm(lock6,.5,.42,1.57,.86,'#f9ff47')
 }
 hit('go/map',valley?'Карта':eligible?'Открыть тропу':locked?'Новая поляна · условия':'Новая поляна','arch6',ax,ay-arch.h*.49,aw,arch.h,`<span class="${eligible?'open6':''}">${valley?'Карта':eligible?'Открыть<br>тропу':'Новая<br>поляна'}${icon('chev',19)}</span>`)
 const decor=valley?[[.184,.38],[.182,.775],[.34,.752],[.63,.752],[.792,.57],[.78,.26]]:[[290/1600,350/900],[230/1600,720/900],[585/1600,746/900],[1005/1600,746/900],[1265/1600,545/900]]
 const dePos=[[.072,.712],[.258,.712],[.303,.865],[.664,.866],[.93,.72],[.75,.714]]
 decor.forEach((pos,i)=>{
  const actualId=valley?WG.valley.decorSlots[i].id:slots6[i],entry=WG.decorationAt(S,actualId)
  if(!entry)return
  const [cx,cy]=port?dePos[i]:pos,x=cx*w,y=cy*h,small=entry.type.includes('lantern')
  const sw=port?Math.min(w*.099,h*.061):Math.min(w*.059,h*.103)
  const ww=sw*(small?.68:1),hh=Math.min(ww/(aspect6[entry.type]||1),port?h*.058:h*.118)
  const d=img(entry.type,x,y+hh*.3,ww,hh,{shadow:.6})
  if(small)d.glow=warm(d,.31,.46,.37,.58,entry.type==='lantern'?'#ffb53f':'#be70ff')
  hit('spot/'+i,WG.decorInfo[entry.type].nameRu,'deco6',x,y-hh*.2,Math.max(ww,32),Math.max(hh,34))
 })


 const batch13=new Set(WG.gardenBatchTargets(S,S.activeIsland,'harvest'))
 landIDs().forEach((i,n)=>{
   const row=Math.floor(n/4),col=n%4
   const {open,level,plant:p}=S.plots[i],ready=p?.readySince!=null
   const depth=port||valley?1:1+(row-1.3)*.033
   const cx=port?w*(.142+.239*col):sx*(780+220*(col-1.5)*depth)
   const cy=firstY+(row+(valley?.72:0))*yStep
   const ok=pick&&open&&(pick.kind==='move'?i!==pick.from&&p?.lives!==0:!p),muted=pick&&!ok
   const bw=bedw*depth,bh=bedh*depth
   coords[i]={x:cx,y:cy,w:bw,h:bh}
   const a=muted?.62:1
   const b=img(open?'bed_'+level:fallow14(i),cx,cy+bh/2,bw,bh,{alpha:a,shadow:{x:cx,y:cy+bh*.355,w:bw*1.113,h:bh*.454,alpha:.77,color:'#4c270e'}})
   const state=(!open?'Закрыто':!p?'Посадить':!p.lives?'Убрать':ready?'Собрать':WG.secondsLeft(S,i)+' с')
   const manual=ready&&!batch13.has(i)
   const label='Грядка '+(i+1)+(open?' · уровень '+rom[level-1]:S.sold&&WG.adjacent(i).some(j=>S.plots[j].open)?' · '+fmt(WG.expansionCost(S,i))+' монет':'')+(p&&WG.isProtectedPlant(S,p)?' · под защитой':'')+(p?' · '+nameOf(p.species)+' · '+rare(p.rarity):'')+' · '+state+(manual?' вручную':ready?' · входит в общий сбор':'')
   let badge=''
   if(!open){
    const l=Math.min(bh*.61,bw*.285)
    const available=S.sold&&WG.adjacent(i).some(j=>S.plots[j].open)
    img('lock',cx,cy+bh*.2,l,l*1.1,{alpha:.97,shadow:.74})
    if(available)badge=`<span class="value6">${art6('coin')}${fmt(WG.expansionCost(S,i))}</span>`
   }else if(p){
    const phase=growth6(p),live=!!p.lives
    growView15({phase,img,cx,cy,bw,bh,plantH,yStep,row,port,a,warm})
    if(!live)badge='<span class="dried6">Убрать</span>'
    else if(ready)badge=`<span class="ripe6${manual?' solo13':''}">${manual?art6('berryM1'):icon('check',17)}</span>`
    else badge=`<span class="grow6"><i style="width:${p.progress*100}%"></i></span><span class="seconds6">${state}</span>`
    if(WG.isProtectedPlant(S,p))badge+=art6('lock','guard6')
   }else badge=`<span aria-hidden="true" class="empty6">${icon('plus',21)}</span>`
   if(open)badge+=`<span class="lv6">${rom[level-1]}</span>`
   hit('plot/'+i,label,'bed '+(ok?'eligible ':'')+(ready?'isReady ':'')+(open?'opened ':'')+(muted?'dim6':''),cx,cy,bw,Math.min(yStep,Math.max(port?48:44,bh)),badge,!!muted)
 })
 if(!valley){fringe16(img,coords,port,buildings);breeze16(objs,w,h,port)}
 meadow13(w,h,port,coords,buildings,valley)
 positions6=coords
 const dest=$('hits6')
 // Keep pointer and keyboard targets stable across simulation ticks.
 if(dest._count!==hits.length||dest._kind!==mapKey+valley+pick?.kind){
   dest.innerHTML=ui9(hits.join(''));dest._count=hits.length;dest._kind=mapKey+valley+pick?.kind
   ;[...dest.children].forEach((e,i)=>e._text=hits[i])
 }else{
   hits.forEach((markup,i)=>{
    const old=dest.children[i];if(old._text===markup)return
    const tmp=document.createElement('template');tmp.innerHTML=ui9(markup)
    const v=tmp.content.firstElementChild
    for(const k of ['title','style','class','aria-label','data-act'])old.setAttribute(k,v.getAttribute(k))
    old.disabled=v.disabled
    if(old.innerHTML!==v.innerHTML)old.innerHTML=v.innerHTML
    old._text=markup
   })
 }
 render6($('object6'),objs,{width:w,height:h,reduced:stage.classList.contains('reduced')||matchMedia('(prefers-reduced-motion:reduce)').matches})
 trackGrowth9(gardenBefore)
 updateMentor9()
}
function burst6(i,text,what='plant',species){
 const p=positions6[i];if(route!=='garden'||!p)return
 const f=document.createElement('div')
 f.className='burst6 '+what;f.style.left=p.x+'px';f.style.top=p.y+'px'
 f.innerHTML=ui9((species?art6(species):'')+`<b>${text}</b>`)
 for(let j=0;j<9;j++){
  const dot=document.createElement('em'),ang=j*2*Math.PI/9-.5
  dot.style.setProperty('--x',Math.cos(ang)*p.w*.37+'px')
  dot.style.setProperty('--y',Math.sin(ang)*p.h*.74+'px')
  dot.style.animationDelay=j*.018+'s';f.append(dot)
 }
 $('effects6').append(f);setTimeout(()=>f.remove(),1450)
}
function fx6(cmd,events){
 if(route!=='garden')return
 const collected=events.filter(e=>e.startsWith('Harvested:'))
 if(collected.length){cheer6=performance.now()+1310;showWorld6()}
 let flights=0
 for(const x of collected){
   const [,i,s,n]=x.split(':');burst6(+i,Number(n)?'+'+n:'Без плодов','harvest',s)
   if(+n&&flights++<6)deliver9(+i,s,+n)
 }
 if(['plant','clear','upgrade','cleanup','emergencyRadish'].includes(cmd.type)){
  const tag={plant:'Посажено',clear:'Открыто',upgrade:'Уровень '+rom[S.plots[cmd.plot].level-1],cleanup:'Свободно',emergencyRadish:'Посажено'}
  burst6(cmd.plot,tag[cmd.type])
 }
}
