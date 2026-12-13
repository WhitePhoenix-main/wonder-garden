// 06.18 • Labels and projections use the same stock and time calculations as the garden.
const glyphs18=atlasesM2.tools.flat()
function glyph18(k){
 const n=glyphs18.indexOf(k)
 return n<0?ink17(k):`<i class="glyph18 g18-${k}" aria-hidden="true" style="background-position:${n%4*100/3}% ${Math.floor(n/4)*50}%"></i>`
}
function sowTime18(i,v){
 const plots=S.plots.slice()
 plots[i]={...plots[i],plant:WG.newPlant(S.nextId,v.species,v)}
 return WG.secondsLeft({...S,plots},i)
}
function seed18(i,v,j){
 const n=WG.availableStock(S,v.species,v),why=WG.stockPlantingIssue(S,i,v.species,v),t=WG.traits(v).length||v.minus
 const blocked=why==='protectedItem'?'Под защитой':why==='seedReserved'?'В резерве':issue[why]||'Недоступно'
 const seconds=why?null:sowTime18(i,v),rk=R.indexOf(v.rarity)
 const note=why?blocked:rare(v.rarity)+' · '+seconds+' с'
 const aria=esc((why?blocked:'Посадить')+' · '+nameOf(v.species)+' · '+rare(v.rarity)+' · '+traitsText(v)+' · доступно '+n+(why?'':' · до урожая '+seconds+' с'))
 const portrait=`<span class="seedArt18">${stockArt19(v.species,true)}</span>`
 return btn('seed/'+i+'/'+j,`${portrait}<span class="p6SeedText"><strong>${nameOf(v.species)}</strong><span class="p6sub">${note}</span>${t?'<span class="p6traits">'+traitsText(v)+'</span>':''}</span><b>×${n}</b>`,'p6Seed rank18-'+rk,!!why,'aria-label="'+aria+'"'+(why?'':' data-seconds="'+seconds+'"'))
}
function plotBox(i){
 const b=S.plots[i],p=b.plant,cost=WG.expansionCost(S,i),id='Грядка '+(i+1),title=id+' · '+rom[b.level-1]+' ур.'
 if(pick){
  if(pick.kind==='move'){
   const from=pick.from,source=S.plots[from].plant
   if(!source?.lives||!b.open||p?.lives===0||from===i)return
   plot6Confirm(p?'Поменять местами?':'Перенести растение?',plot6Pair(plot15View(from),plot15View(i),'Грядка '+(from+1),id)+'<p>Рост и признаки сохранятся. Темп роста зависит от новой грядки.</p>',()=>{pick=null;run({type:'move',from,to:i},'Грядки обновлены')},p?'Поменять':'Перенести',false,'move')
   return
  }
  sow(i,pick.pack);return
 }
 if(!b.open){
  const blocked=!S.sold?issue.firstSale:!WG.adjacent(i).some(j=>S.plots[j].open)?issue.notAdjacent:cost==null?'Участок недоступен':cost>S.coins?'Не хватает монет · '+fmt(cost-S.coins):''
  const ids=landIDs(),count=ids.filter(j=>S.plots[j].open).length
  plot6Confirm('Заросший участок',plot6Pair(plot15View(i),plot15View(i,1),id,'Уровень I')+
    `<div class="count18">Открыто грядок <b>${count} → ${count+1} из ${ids.length}</b></div>`+plot6Cost(cost,blocked),()=>run({type:'clear',plot:i},'Грядка открыта'),'Расчистить',!!blocked,'trowel');return
 }
 const upgrades=plot6Up(i)
 if(!p){
  const packs=allPacks(),items=packs.map((v,j)=>seed18(i,v,j)).join('')
  plot6Pop(title,`<div class="p6SeedHead"><div class="p15Choice"><i class="m5-bench" aria-hidden="true"></i><div><h3>Выберите семена</h3><small>Время до первого урожая</small></div></div>${upgrades}</div><div class="p6List">${items||'<p>Запас семян закончился.</p>'}</div><div class="p6Foot">${WG.canRecoverGarden(S)?btn('rescue/'+i,glyph18('seed')+'Посадить редис бесплатно','primary'):''}${btn('buy',glyph18('stall')+'Купить семена')+btn('go/bag',glyph18('bag')+'Инвентарь')}</div>`,null,'p6Empty');return
 }
 const ready=!!p.lives&&p.readySince!==null,stats=WG.plantStats(p.species,p),n=ready?WG.gardenFruitCount(S,p,stats):0
 const lock=S.protectedPlants.includes(p.id),held=WG.protectedProfile(S,p.species,p),left=WG.basketCapacity(S)-WG.basketCount(S),missing=ready&&n>left
 const quality=R.indexOf(p.rarity),rate=WG.growthMultiplier(S,i),eta=WG.secondsLeft(S,i),last=p.lives===1
 const phase=growth6(p),growing=phase==='seed'?'Семя':phase==='sprout'?'Росток':phase.endsWith('_b')?'Созревает':'Растёт'
 const status=!p.lives?'Увяло':ready?(n?'Урожай созрел':'Нет плодов'):(p.mature?'Повторный рост':growing)+' · '+eta+' с'
 const badge=`<span class="p6rar p6r${quality}">${quality===3?glyph18('bloom'):plot6Flower(quality)}${rare(p.rarity)}</span>`
 const toolbar=`<div class="p6Tools">${p.lives?btn('move/'+i,glyph18('move')+'Перенести')+btn('protect/'+i,glyph18('shield')+(lock?'Снять защиту':'Защитить'),lock?'on':'',false,'aria-pressed="'+lock+'"')+(S.revealed.length?btn('bedcmd/'+i+'/store',glyph18('nursery')+'В питомник'):''):''}${upgrades}${btn('look/'+p.species,ink17('book')+'Альманах')+btn('task/'+i,art6('bear')+'Поручения')}</div>`
 const notice=missing?`<span class="p6Warn">В корзине не хватает места. Освободите ещё ${n-left}.</span>`:!p.lives?'<span class="p6Warn">Уберите растение, чтобы освободить грядку.</span>':last?'<span class="p6Warn">После следующего сбора растение увянет.</span>':held?'<span class="p6Warn">Профиль защищён в инвентаре.</span>':lock?'<span class="p6Warn">Растение под защитой. Сбор нужно подтвердить.</span>':ready&&!WG.gardenBatchTargets(S,S.activeIsland,'harvest').includes(i)?'<span class="soloNote13"><i class="m5-jewel" aria-hidden="true"></i>С этой грядки собирают вручную.</span>':''
 const action=!p.lives?btn('bedcmd/'+i+'/cleanup',glyph18('broom')+'Убрать увядшее','primary'):missing?btn('go/bag',ink17('bag')+'В инвентарь','primary'):ready?btn('bedcmd/'+i+'/harvest',ink17('basket')+(n?(last?'Последний сбор':'Собрать урожай'):'Завершить сбор'),'primary'):btn('close',ink17('garden')+'Вернуться в сад','primary')
 const progress=!ready&&p.lives?`<div role="progressbar" aria-label="Рост" aria-valuenow="${Math.floor(100*p.progress)}" class="p6Bar"><i style="width:${100*p.progress}%"></i></div>`:''
 const max=stats.fruits[1],boost=WG.developmentEffect(S,'harvest'),qty=ready?n:range([stats.fruits[0],max+Math.ceil(max*boost/100)])
 const metric=(art,k,v)=>`<div>${glyph18(art)}<span><small>${k}</small><strong>${v}</strong></span></div>`
 const traits=[...WG.traits(p).map(t=>'<span>'+T[t]+'</span>'),p.minus&&'<span class="minus18">− '+T[p.minus]+'</span>'].filter(Boolean).join('')||'Без признаков'
 const state=`<span class="p6State ${ready?'p6Ready':p.lives?'':'dry18'}">${icon(ready?'check':p.lives?'clock':'leaf',18)}${status}</span>`
 const info=`<div class="p6Stats">${metric('heart','Запас сборов',p.lives+' / '+p.maxLives)}${metric('fruit','Плодов',p.lives?qty:'—')}${metric('time','Темп роста',p.lives?'×'+fmt(rate):'—')}</div>`
 plot6Pop(title,`<div class="p6Summary">
  ${plot15View(i)}
  <div class="p6Bio"><div class="m5-rank">${badge}${state}</div>
   <h3>${nameOf(p.species)}</h3><div class="p6traits">${traits}</div>${progress}
  </div>
  ${info}
  <div class="p6Cta">${notice}${action}</div>
 </div>${toolbar}`,null,'p6Plant')
}

function plot6Pop(title,body,fn=null,cls=''){
 pop(title,`<div class="plot6 ${cls}">${body}</div>`,fn)
 modal.firstElementChild.classList.add('folio18',cls==='p6Empty'?'wide18':'base18')
}
function plot6Confirm(title,body,fn,label,disabled=false,art='basket'){
 plot6Pop(title,body+`<div class="p6Btns">${btn('close','Отмена')+btn('confirm',glyph18(art)+label,'primary',disabled)}</div>`,fn,'p6Decision')
}
function plot6Cost(price,blocked){
 return `<div class="p6Cost"><span>Цена <b>${price==null?'—':plot15Coin(price)}</b></span><span>В наличии <b>${plot15Coin(S.coins)}</b></span></div>${blocked?'<span class="p6Warn">'+blocked+'</span>':''}`
}
function plot6Up(i){
 const b=S.plots[i]
 return b.level<5&&S.sold?btn('improve/'+i,glyph18('up')+'Улучшить '+plot15Coin(WG.bedLevels[b.level+1].upgradeCost),'p6Up'):''
}
// 06.15. Reuse the exact field art selectors, including natural regrowth.
// A supplied level previews the next bed without altering the plant or the save.
function plot15View(i,previewLevel){
 const b=S.plots[i],level=previewLevel??b.level,locked=!b.open&&previewLevel==null
 const p=locked?null:b.plant,stageKey=p?growth6(p):'',base=locked?fallow14(i):'bed_'+level
 const phase=!p?'bare':!p.lives?'dried':p.readySince!==null?'ripe':stageKey==='seed'?'seed':stageKey==='sprout'?'sprout':stageKey.endsWith('_v')?'young':'adult'
 const light=phase==='ripe'&&WG.isHybrid(p.species)?tint15(p.species):''
 const bedName=locked?'Заросшая грядка':'Грядка уровня '+rom[level-1]
 const info=p?nameOf(p.species)+' · '+bedName:bedName
 return `<span role="img" aria-label="${esc(info)}" class="p15View" data-bed="${base}" data-stage="${stageKey}" data-phase="${phase}" ${light?'style="--halo:'+light+'8f;--light:'+light+'a0"':''}>
  ${art6(base,'p15Bed')}
  ${locked?art6('lock','p15Lock'):p?'<i aria-hidden="true" class="p15Shade"></i>'+art6(stageKey,'p15Plant'):''}
 </span>`
}
function plot15Coin(value){return `<span class="p15Coin">${art6('coin')}${fmt(value)}</span>`}
function plot6Pair(a,b,al,bl){
 return `<div class="p6Pair"><div>${a}<b>${al}</b></div>${glyph18('up')}<div>${b}<b>${bl}</b></div></div>`
}
function plot6Flower(n){
 return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${['#f1e1c8','#a5c74c','#65b8ed','#d086d8','#f7bc34'][n]}" stroke="currentColor" stroke-width="1.2">${[0,72,144,216,288].map(a=>'<ellipse transform="rotate('+a+' 12 12)" cx="12" cy="6.1" rx="4" ry="4.8"/>').join('')}<circle cx="12" cy="12" r="3.9" fill="#ffdc73"/></svg>`
}
function sow(i,p){
 if(!p||!WG.availableStock(S,p.species,p)){toast(issue.seedReserved);return}
 const first=!S.planted.includes(p.species),species=p.species,prev=S.collection.length;closePop(false);pick=null;
 if(run({type:'plant',plot:i,species,stock:WG.canonical(p)},'Посажено · '+nameOf(species))){
 book.s=species;book.rank=p.rarity;book.filter='';book.q='';book.status='';book.tier='';book.pos=0;book.sub='plant';book.tab='plants';book.show=true;
 if(guide){guide={step:1,plot:i};drawGuide();return}
 if(S.collection.length>prev){$('message').hidden=true;plot6Pop(first?'Новый вид в Альманахе':'Новая редкость',`<div class="c p6New"><div class="discovery9">${art6(species,'discovery18')}</div><h3>${nameOf(species)}</h3><p>${rare(p.rarity)} · ${traitsText(p)}</p><p>Виды ${S.planted.length} / 12 · Редкости ${S.collection.length} / 60</p></div><div class="buttons">${btn('close','К грядкам')+btn('record/'+species+'/'+p.rarity,'В Альманах','primary')}</div>`);
  const art=modal.querySelector('.discovery9 .paint6')
  animate9(art,[{opacity:.15,scale:.7},{opacity:1,scale:1}],{duration:480})
  shower9(art,spriteM2('leaf'),5)
 }
 }
}
function manualM1(){
 const included=new Set(WG.gardenBatchTargets(S,S.activeIsland,'harvest'))
 return landIDs().filter(i=>{
   const b=S.plots[i],p=b?.plant
   return b?.open && p?.lives && p.readySince!=null && !included.has(i)
 })
}
function listM1(){
 const rows=manualM1().map(i=>{
  const b=S.plots[i],p=b.plant
  return `<button class="manualItem" data-act="inspectM1/${i}">${pic(p.species,59)}<span><b>${nameOf(p.species)}</b><small>Грядка ${i+1} · ${rare(p.rarity)}</small></span>${icon('chev',20)}</button>`
 }).join('')
 if(!rows){render();return}
 plot6Pop('Ручной сбор',`<div class="manualLead"><i class="m5-pick" aria-hidden="true"></i><div><h3>${art6('berryM1')}По одной</h3><p>Общий сбор пропускает эти грядки. Выберите растение и проверьте его перед сбором.</p></div></div><div class="manualRows">${rows}</div>`,null,'manualM1')
}

function gardenActions(k,v,w){
 if(k==="singleM1"){listM1();return}
 if(k==="inspectM1"){plotBox(Number(v));return}
 const i=Number(v),b=S.plots[i],p=b?.plant;
 if(k==='plot'){if(guide){teachPlot(i);return}plotBox(i)}
 if(k==='seed')sow(i,allPacks()[Number(w)]);
 if(k==='gather'){
 const some=landIDs().some(j=>{const plant=S.plots[j].plant;return plant?.lives&&plant.readySince!=null&&WG.isValuablePlant(S,plant)});
 run({type:'gatherReady',island:S.activeIsland},some?'Урожай в инвентаре. Ценные растения собирайте по одному.':'Урожай отправлен в инвентарь')
 }
 if(k==='tidy')run({type:'clearWithered',island:S.activeIsland},'Увядшие растения убраны');
 if(k==='improve'&&b?.level<5&&S.sold){
  const lv=b.level,old=WG.bedLevels[lv],now=WG.bedLevels[lv+1],price=now.upgradeCost,low=price>S.coins;
  const step=(name,x,y)=>'<div class="p6Step"><span>'+name+'</span><b>×'+fmt(x)+'</b><span>→</span><b>×'+fmt(y)+'</b></div>';
  plot6Confirm('Улучшение грядки',plot6Pair(plot15View(i),plot15View(i,lv+1),'Уровень '+rom[lv-1],'Уровень '+rom[lv])+
   '<div class="steps18">'+step('Темп роста',old.growthMultiplier,now.growthMultiplier)+step('Цена плодов',old.priceMultiplier,now.priceMultiplier)+'</div>'+
   plot6Cost(price,low?'Не хватает монет · '+fmt(price-S.coins):''),()=>run({type:'upgrade',plot:i},'Грядка улучшена'),'Улучшить',low,'up')
 }
 if(k==='move'){closePop();pick={kind:'move',from:i};render()}
 if(k==='cancelPick'){pick=null;render()}
 if(k==='rescue'){closePop();run({type:'emergencyRadish',plot:i},'Посажен редис')}
 if(k==='protect'&&run({type:'protectPlant',id:p.id,enabled:!S.protectedPlants.includes(p.id)})){
   plotBox(i)
   modal.querySelector('[data-act="protect/'+i+'"]')?.focus({preventScroll:true})
 }
 if(k==='bedcmd'){
 let f=()=>{let old=WG.basketCount(S);if(run({type:w,plot:i,expectedId:p.id,cycle:p.lives})){closePop();toast(w==='harvest'?'Получено плодов · '+(WG.basketCount(S)-old):w==='cleanup'?'Грядка свободна':'Растение в хранилище питомника')}};
 if(w==='harvest'&&(p.lives===1||WG.isProtectedPlant(S,p))){
  const msg=[WG.isProtectedPlant(S,p)?'Вы выбрали защищённый экземпляр.':'',p.lives===1?'После последнего сбора растение увянет.':''].join(' ');
  plot6Confirm(p.lives===1?'Последний сбор':'Подтвердить сбор',plot15View(i)+'<h3>'+nameOf(p.species)+'</h3><p>'+msg+'</p>',f,'Собрать')
 }else f()

 }
 if(k==='spot'){window.editSlot(i);go('decor')}
 if(k==='task'){window.setHelperPlot?.(i);go('helper')}
}
function stopGuide(){guide=null;$('tutor').hidden=true;$('tutor').innerHTML='';main.querySelector('.focusBed')?.classList.remove('focusBed')}
function startGuide(){
 const i=landIDs().find(i=>S.plots[i].open&&!S.plots[i].plant);
 if(i===undefined||!WG.availableStock(S,'radish',WG.common)){toast('Для обучения нужны свободная грядка и семя редиса');return}
 guide={step:0,plot:i};home();drawGuide()
}
function teachPlot(i){
 if(i!==guide.plot){toast('Листик подсказывает, какую грядку выбрать');return}
 if(!guide.step)sow(i,{species:'radish',...WG.common});
 else if(guide.step===1){
  const p=S.plots[i].plant;if(!p?.lives||p.readySince===null)return;
  if(run({type:'harvest',plot:i,expectedId:p.id,cycle:p.lives})){guide.step=2;drawGuide()}
 }
}
function drawGuide(){
 if(!guide)return;const {step,plot}=guide;
 const bed=main.querySelector('[data-act="plot/'+plot+'"]'),help=$('tutor');if(!bed)return;
 const wait=WG.secondsLeft(S,plot);bed.classList.toggle('focusBed',step!==2);
 if(step===1&&!S.plots[plot].plant?.lives)guide.step=2;
 const msg=step===0?'Нажмите на подсвеченную грядку. Посадим редис из запаса.':step===1?(wait?'Осталось '+wait+' с. Дождитесь созревания.':'Редис созрел. Нажмите на него, чтобы собрать урожай.'):'Урожай в инвентаре. На рынке выберите редис и проверьте сумму продажи.';
 help.hidden=false;help.innerHTML=ui9(`<img src="${ART.helper}" alt="Листик"><div class="grow"><b>Листик · ${step+1} из 3</b><p>${msg}</p><div class="wrap">${btn('skipGuide','Пропустить','tiny')}${step===2?btn('toSale','На рынок','primary tiny'):''}</div></div>`);
}
