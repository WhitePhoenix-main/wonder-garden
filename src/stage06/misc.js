let mapTab='valley';
const sectionCopy={market:'Продажа, семена и заказы',nursery:'Автогрядки и хранилище',helper:'Уход за грядками',decor:'Оформление и гармония',medals:'Задания и достижения',dev:'Дерево улучшений',map:'Стартовая поляна и долина',settings:'Звук, вид и обучение',menu:'Продолжить или начать заново',help:'Подсказки Листика'};
function linkList(list){
 const pictures={market:'stall',nursery:S.revealed.length?'greenhouse':'ruin',helper:'bear',map:'map',settings:'gear',help:'book',decor:'fountain',medals:'journal',dev:'sapling',menu:'gate'}
 return `<div class="linkList">${list.map(r=>`<button data-act="go/${r}" class="between card"><div class="row"><img alt="" src="${A6[pictures[r]]}"><div><h3>${names[r]}</h3><small>${sectionCopy[r]}</small></div></div>${icon('chev',18)}</button>`).join('')}</div>`
}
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

function moreView(){return `<div class="stack library"><div class="kicker">Хозяйство</div>${linkList(['market','nursery','helper','decor'])}<div class="kicker">Цели и путешествия</div>${linkList(['medals','dev','map'])}<div class="kicker">Игра</div>${linkList(['settings','help','menu'])}</div>`}
function menuView(){
 return `<section class="titlePage"><div class="titleButtons"><h1>Wonder<br>Garden</h1><div class="flourish">❧</div>${btn('home',icon('garden',27)+`<div>Продолжить<small>Грядки ${S.plots.slice(0,16).filter(p=>p.open).length}/16 · Виды ${S.planted.length}/12</small></div>`,'primary')}${btn('new',icon('seed')+'Новая игра')+btn('achieve',icon('medals')+'Достижения')+navBtn('settings')+(import.meta.env.DEV?btn('series',icon('map')+'Выбрать сад'):'')+navBtn('help')}</div><small class="version">06.23 · Сумеречный сад</small></section>`
}
function howView(){return `<div class="helpGrid"><section class="coach stack"><div class="lf-scene" role="img" aria-label="Листик с урожаем"></div><h2>Подсказки Листика</h2><p>Пройдём путь от семени до первой продажи вместе. Понадобятся свободная грядка и семя редиса.</p>${btn('learn','Начать обучение','primary')+navBtn('genetics','К рецептам')}</section>
 <section class="stack">${[
 ['С чего начать','На свободной грядке выберите семя. Маленькая полоска под грядкой показывает, как скоро созреют плоды. Зелёная галочка означает, что урожай можно собрать вместе с остальными. Ягода со звездой отмечает грядки для ручного сбора. Кнопка «По одной» покажет их список. Откройте такую грядку и нажмите кнопку сбора.','garden'],
 ['Как получить семена','Выберите партию урожая в инвентаре. Перед извлечением проверьте, сколько плодов придётся использовать. Избранное помогает найти профиль, а защита ограничивает его расход.','bag'],
 ['Как вывести гибрид','В лаборатории выберите рецепт и живых родителей. Сверьте шанс и стоимость, запустите опыт и заберите результат. Для первой солнечной клубники нужны клубника и подсолнечник.','genetics'],
 ['Зачем нужна коллекция','Семя показывает название. Первая посадка добавляет вид и редкость в Альманах. Первое созревание приносит листики для развития.','book'],
 ['Что умеет питомник','После первого гибрида откроется хранилище, а со второго уровня питомника — автогрядки. Загляните в хранилище, чтобы вернуть живой экземпляр в сад. Отчёт за время отсутствия здесь можно проверить на копии сада.','nursery'],
 ['Как продать урожай','Сравните цены, количество на складе и запросы покупателей. Резерв и защита помогают сохранить семена для дальнейшей работы.','market']
 ].map(([t,d,r])=>`<details class="card"><summary>${t}</summary><p>${d}</p>${navBtn(r)}</details>`).join('')}</section></div>`}
function settingsView(){
 const toggle=(type,text,on)=>`<div class="between card"><b>${text}</b>${btn('switch/'+type,on?'Включено':'Выключено',on?'primary':'flat',false,'aria-pressed="'+on+'"')}</div>`;
 let contents=menuTab==='general'?`<div class="note"><strong>Wonder Garden · 06</strong><p>Сад растёт, пока игра открыта. Главное меню и скрытая вкладка приостанавливают активное время.</p></div>${btn('save06','Сохранения','primary')+(import.meta.env.DEV?btn('series','Выбрать сад'):'')+navBtn('help')+navBtn('menu')}`:menuTab==='sound'?toggle('music','Музыка',!S.musicMuted)+toggle('sound','Звуковые эффекты',!S.muted):menuTab==='interface'?toggle('indicators','Метки на грядках',autoText)+toggle('reduced','Уменьшить движение',stage.classList.contains('reduced'))+toggle('large','Крупный текст',stage.classList.contains('large')):`${btn('learn','Пройти обучение заново')}${btn('save06','Сохранения')+(import.meta.env.DEV?btn('series','Выбрать сад'):'')}<p class="muted small">Прогресс хранится в этом браузере. Для переноса на другое устройство скачайте файл сохранения.</p>`;
 return `<div class="settingsPanel stack">${tabs([['general','Общие'],['sound','Звук'],['interface','Интерфейс'],['game','Игра']],menuTab,'settings')}${contents}${btn('english','English (classic UI)','flat')}</div>`
}
function miscView(){
 return ({helper:()=>window.helperView?.(),more:moreView,menu:menuView,settings:settingsView,help:howView,map:mapView})[route]()
}
function askReset(mode,after){confirmIt('Сменить сад?','Новый сад заменит текущий в этой версии. Если хотите сохранить прогресс, сначала скачайте его в разделе «Сохранения».',()=>{reset(mode);after?.()},'Сменить сад')}
function miscActions(k,v){
 if(k==='english'){if(run({type:'language',lang:'en'}))location.href=import.meta.env.BASE_URL+'classic.html';return}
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
 else{if(v==='indicators')return toggleLabelsM6();else stage.classList.toggle(v);render()}
 }
 if(k==='learn'){if(!landIDs().some(i=>S.plots[i].open&&!S.plots[i].plant)||!WG.availableStock(S,'radish',WG.common))askReset('start');else{run({type:'restartTutorial'});startGuide()}}
 if(k==='offline'){tradeTab('nursery','offline');go('nursery')}
 if(k==='new')askReset('start');
 if(k==='reset')askReset(scenario);
 if(k==='skipGuide'){stopGuide();run({type:'skipTutorial'})}
 if(import.meta.env.DEV&&k==='growDemo'&&guide)advance(WG.secondsLeft(S,guide.plot));
 if(k==='toSale'){stopGuide();tradeTab('market','harvest');go('market')}
}
