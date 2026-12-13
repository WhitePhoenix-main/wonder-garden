let mapTab='valley';
// The art contains no labels. The hit targets cover the landmarks and the signs.
function way6(){
 const goal=WG.evolution.bridge, ok=!WG.bridgeIssue(S)
 const row=(name,art,value,need,route,custom='')=>{
   const done=value>=need, amount=custom||fmt(value)+' / '+fmt(need)
   const inner=`${icon(art,26)}<span>${name}</span><b>${amount}</b>${done?icon('check',22):icon('chev',19)}`
   const dest=route==='dev'?'data-dv="study horizons"':'data-act="go/'+route+'"'
   return done ? `<div class="m3-goal met">${inner}</div>` :
    `<button type="button" class="m3-goal" ${dest} aria-label="${name} · ${amount} · ${names[route]}">${inner}</button>`
 }
 const horizon=WG.hasDevelopment(S,'horizons')
 return `<div class="m3-route">
  ${row('Посажено видов','sapling',S.planted.length,goal.species,'garden')}
  ${row('Открыто грядок','trowel',S.plots.filter(p=>p.open).length,goal.plots,'garden')}
  ${row('Гармония','bloom',WG.harmony(S,'green'),goal.harmony,'decor')}
  ${row('Новые горизонты','leaf',+horizon,1,'dev',horizon?'Изучено':'Изучить')}
  ${row('Монеты','coin',S.coins,goal.cost,'market')}
 </div>
 <div class="m3-action">${btn('openWay6','Открыть тропу · '+coin(goal.cost),'primary',!ok)}</div>`
}
function mapView(){
 const v=mapTab==='valley',unlocked=S.plots.length>WG.plotCount,here=S.activeIsland===mapTab, closed=v&&!unlocked
 const places=[['green','Стартовая поляна'],['valley','Цветочная долина']]
 const caption=here?'Вы здесь':closed?(WG.bridgeIssue(S)?'Условия открытия':'Тропа доступна'):'Тропа открыта'
 const signs=places.map(([id,name])=>{
   const current=id===S.activeIsland,blocked=id==='valley'&&!unlocked
   return `<button type="button" class="m3-target ${id}" aria-label="${name}${current?', вы здесь':blocked?', тропа закрыта':''}" aria-pressed="${mapTab===id}" data-act="location/${id}"><span class="wg-button ${mapTab===id?'active':''}">${icon(current?'garden':blocked?'lock':'map',26)}${name}</span></button>`
 }).join('')
 const capacity=WG.plotIndices(mapTab), used=capacity.filter(i=>S.plots[i]?.open).length
 const decor=S.decorations.filter(d=>d.slot&&WG.decorIsland(d.slot)===mapTab).length
 const stats=`<div class="m3-route">
  <div class="m3-goal">${icon('trowel',26)}<span>Открыто грядок</span><b>${used} / ${capacity.length}</b></div>
  <div class="m3-goal">${icon('hammer',26)}<span>Украшения</span><b>${decor} / ${v?WG.valley.decorSlots.length:slots6.length}</b></div>
  <div class="m3-goal">${icon('bloom',26)}<span>Гармония</span><b>${WG.harmony(S,mapTab)}</b></div></div>
  <div class="m3-action">${btn('travel/'+mapTab,here?'Вернуться':v?'Пройти в долину':'На стартовую поляну','primary')}</div>`
 return `<section class="m3-atlas">
  <div class="m3-chart" role="group" aria-label="Выберите поляну">${signs}</div>
  <aside class="m3-notes ${closed?'locked':'free'}" aria-live="polite">
   <div class="m3-view ${mapTab}"></div>
   <div class="m3-heading"><h2>${places[+v][1]}</h2><strong>${caption}</strong></div>
   <p>${v?'У пруда есть место для восьми грядок и шести украшений.':'Рынок, лаборатория и питомник стоят у верхней тропы.'}${closed?' Монеты и семена общие для обеих полян.':''}</p>
   ${closed?way6():stats}
  </aside></section>`
}

function miscView(){
 return ({helper:()=>window.helperView?.(),more:moreView,menu:menuView,settings:settingsView,help:howView,map:mapView})[route]()
}
function askReset(mode,after){confirmIt('Начать заново?',`<div class="save-status">${spriteM2('seed',46)}<b>Новый сад заменит текущий</b></div><p>Чтобы вернуться к прежнему саду, сначала скачайте его в настройках. Восстановить сад можно в разделе «Сохранения».</p>`,()=>{reset(mode);after?.()},'Начать заново','danger')}
function miscActions(k,v){
 if(k==='english'){run({type:'language',lang:S.lang==='en'?'ru':'en'});return}
 if(k==='settings'){menuTab=v;render(true)}
 if(k==='location'){mapTab=v;render(true)}
 if(k==='openWay6'&&!WG.bridgeIssue(S)){
  const cost=WG.evolution.bridge.cost;
  confirmIt('Открыть тропу?',`<p>В Цветочной долине восемь участков. После открытия можно свободно переходить между полянами.</p><div class="between"><b>Останется</b><strong>${coin(S.coins-cost)}</strong></div>`,()=>run({type:'restoreBridge'},'Тропа открыта. Теперь можно пройти в долину.'),'Открыть за '+coin(cost))
 }
 if(k==='travel'){if(run({type:'travel',island:v})){window.editSlot?.(null);window.resetHelper?.();home()}}

 if(import.meta.env.DEV&&k==='firstDemo')askReset('first');
 if(k==='achieve'){window.openGoals('achievements');go('medals')}
 if(k==='switch'){
 if(['music','sound'].includes(v)){let flag=v==='sound'?'muted':'musicMuted';if(!audioSys)audioSys=WG.gardenAudio();soundReady=true;run({type:v,muted:!S[flag]});syncAudio();if(!S.muted)audioSys.play(['Planted'],false)}
 else{if(v==='indicators')return toggleLabelsM6();else toggleDisplaySetting(v)}
 }
 if(k==='learn'){
  if(S.firstHarvest||S.planted.length||!WG.availableStock(S,'radish',WG.common)){showMentor9();return}
  run({type:'restartTutorial'});startGuide()
 }
 if(k==='offline'){tradeTab('nursery','offline');go('nursery')}
 if(k==='new')askReset('start');
 if(k==='reset')askReset(scenario);
 if(k==='skipGuide'){stopGuide();run({type:'skipTutorial'})}
 if(import.meta.env.DEV&&k==='growDemo'&&guide)advance(WG.secondsLeft(S,guide.plot));
 if(k==='toSale'){stopGuide();tradeTab('market','harvest');go('market')}
}
