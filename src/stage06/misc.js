let mapTab='valley';
const sectionCopy={market:'Продажа, семена и заказы',nursery:'Автогрядки и хранилище',helper:'Уход за грядками',decor:'Оформление и гармония',medals:'Задания и достижения',dev:'Дерево улучшений',map:'Стартовая поляна и долина',settings:'Звук, вид и обучение',menu:'Продолжить или начать заново',help:'Подсказки Листика'};
function linkList(list){return `<div class="linkList">${list.map(r=>`<button data-act="go/${r}" class="between card"><div class="row">${['market','nursery','helper','map'].includes(r)?`<img width="58" height="58" alt="" src="${ART[({map:'gateOpen',nursery:S.revealed.length?'nurseryOpen':'nursery'})[r]||r]}">`:`<span class="mapMark">${icon(r,27)}</span>`}<div><h3>${names[r]}</h3><small>${sectionCopy[r]}</small></div></div>${icon('chev',18)}</button>`).join('')}</div>`}
function way6(){
 const goal=WG.evolution.bridge, ok=!WG.bridgeIssue(S)
 const row=(name,value,need)=>`<div class="between way6row"><span>${name}</span><strong class="${value>=need?'yes6':''}">${value>=need?'✓ ':''}${fmt(value)} / ${fmt(need)}</strong></div>`
 const horizon=WG.hasDevelopment(S,'horizons')
 return `<div class="way6list">${row('Виды',S.planted.length,goal.species)}${row('Открытые грядки',S.plots.filter(p=>p.open).length,goal.plots)}${row('Гармония',WG.harmony(S,'green'),goal.harmony)}
 <div class="between way6row"><span>«Новые горизонты»</span><strong class="${horizon?'yes6':''}">${horizon?'✓ Открыто':'В развитии'}</strong></div>${row('Монеты',S.coins,goal.cost)}</div>
 ${btn('openWay6','Открыть тропу · '+coin(goal.cost),'primary',!ok)}
 ${ok?'<small>Открытие оплачивается один раз.</small>':`<div class="wrap">${navBtn('dev','Развитие','tiny')}${navBtn('decor','Декор','tiny')}${navBtn('garden','К грядкам','tiny')}</div>`}`
}
function mapView(){
 const v=mapTab==='valley',unlocked=S.plots.length>16,here=S.activeIsland===mapTab;
 const places=[['green','Стартовая поляна'],['valley','Цветочная долина']];
 return `<div class="mapContainer stack">${tabs(places,mapTab,'location')}<div class="mapInfo card"><div class="valleyArt ${v?'':'homeArt'}"></div><div class="stack pad"><div class="kicker">${here?'Вы здесь':v&&!unlocked?'Предпросмотр':'Тропа открыта'}</div><h2>${places[v?1:0][1]}</h2><p>${v?'Среди цветов у пруда есть место для восьми грядок и шести украшений. Семена, монеты и Листик общие для обеих полян.':'Домашний сад с 16 грядками. На верхней тропе вас ждут рынок, лаборатория и питомник.'}</p>
 ${v&&!unlocked?way6():`<b>Открыто грядок · ${WG.plotIndices(mapTab).filter(i=>S.plots[i].open).length} / ${v?8:16}</b>${btn('travel/'+mapTab,here?'Вернуться':v?'Пройти в долину':'На стартовую поляну','primary')}`}</div></div></div>`
}
function moreView(){return `<div class="stack library"><div class="kicker">Хозяйство</div>${linkList(['market','nursery','helper','decor'])}<div class="kicker">Цели и путешествия</div>${linkList(['medals','dev','map'])}<div class="kicker">Игра</div>${linkList(['settings','help','menu'])}</div>`}
function menuView(){
 return `<section class="titlePage"><div class="titleButtons"><h1>Wonder<br>Garden</h1><div class="flourish">❧</div>${btn('home',icon('garden',27)+`<div>Продолжить<small>Грядки ${S.plots.slice(0,16).filter(p=>p.open).length}/16 · Виды ${S.planted.length}/12</small></div>`,'primary')}${btn('new',icon('seed')+'Новая игра')+btn('achieve',icon('medals')+'Достижения')+navBtn('settings')+(import.meta.env.DEV?btn('series',icon('map')+'Выбрать сад'):'')+navBtn('help')}</div><small class="version">06.23 · Сумеречный сад</small></section>`
}
function howView(){return `<div class="helpGrid"><section class="coach stack"><img alt="Листик" src="${ART.helper}"><h2>Подсказки Листика</h2><p>Пройдём путь от семени до первой продажи вместе. Понадобятся свободная грядка и семя редиса.</p>${btn('learn','Начать обучение','primary')+navBtn('genetics','К рецептам')}</section>
 <section class="stack">${[
 ['С чего начать','На свободной грядке выберите семя. Маленькая полоска под грядкой показывает, как скоро созреют плоды. Зелёная галочка означает, что урожай можно собрать вместе с остальными. Фиолетовая звезда отмечает грядки, с которых урожай собирают по одной. Откройте такую грядку и нажмите кнопку сбора.','garden'],
 ['Как получить семена','Выберите партию урожая в инвентаре. Перед извлечением проверьте, сколько плодов придётся использовать. Избранное помогает найти профиль, а защита ограничивает его расход.','bag'],
 ['Как вывести гибрид','В лаборатории выберите рецепт и живых родителей. Сверьте шанс и стоимость, запустите опыт и заберите результат. Для первой солнечной клубники нужны клубника и подсолнечник.','genetics'],
 ['Зачем нужна коллекция','Семя показывает название. Первая посадка добавляет вид и редкость в Альманах. Первое созревание приносит листики для развития.','book'],
 ['Что умеет питомник','После первого гибрида откроется хранилище, а со второго уровня питомника — автогрядки. Загляните в хранилище, чтобы вернуть живой экземпляр в сад. Отчёт за время отсутствия здесь можно проверить на копии сада.','nursery'],
 ['Как продать урожай','Сравните цены, количество на складе и запросы покупателей. Резерв и защита помогают сохранить семена для дальнейшей работы.','market']
 ].map(([t,d,r])=>`<details class="card"><summary>${t}</summary><p>${d}</p>${navBtn(r)}</details>`).join('')}</section></div>`}
function settingsView(){
 const toggle=(type,text,on)=>`<div class="between card"><b>${text}</b>${btn('switch/'+type,on?'Включено':'Выключено',on?'primary':'flat',false,'aria-pressed="'+on+'"')}</div>`;
 let contents=menuTab==='general'?`<div class="note"><strong>Wonder Garden · 06</strong><p>Сад растёт, пока игра открыта. Главное меню и скрытая вкладка приостанавливают активное время.</p></div>${btn('save06','Сохранения','primary')+(import.meta.env.DEV?btn('series','Выбрать сад'):'')+navBtn('help')+navBtn('menu')}`:menuTab==='sound'?toggle('music','Музыка',!S.musicMuted)+toggle('sound','Звуковые эффекты',!S.muted):menuTab==='interface'?toggle('indicators','Уровни грядок',autoText)+toggle('reduced','Уменьшить движение',stage.classList.contains('reduced'))+toggle('large','Крупный текст',stage.classList.contains('large')):`${btn('learn','Пройти обучение заново')}${btn('save06','Сохранения')+(import.meta.env.DEV?btn('series','Выбрать сад'):'')}<p class="muted small">Прогресс хранится в этом браузере. Для переноса на другое устройство скачайте файл сохранения.</p>`;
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
 else{if(v==='indicators')autoText=!autoText;else stage.classList.toggle(v);render()}
 }
 if(k==='learn'){if(!landIDs().some(i=>S.plots[i].open&&!S.plots[i].plant)||!WG.availableStock(S,'radish',WG.common))askReset('start');else{run({type:'restartTutorial'});startGuide()}}
 if(k==='offline'){tradeTab('nursery','offline');go('nursery')}
 if(k==='new')askReset('start');
 if(k==='reset')askReset(scenario);
 if(k==='skipGuide'){stopGuide();run({type:'skipTutorial'})}
 if(import.meta.env.DEV&&k==='growDemo'&&guide)advance(WG.secondsLeft(S,guide.plot));
 if(k==='toSale'){stopGuide();tradeTab('market','harvest');go('market')}
}
