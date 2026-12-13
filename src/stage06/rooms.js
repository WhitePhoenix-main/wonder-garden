// Artwork stays separate from all actions, text and values.
function menuView(){
  const fresh=!S.planted.length&&!S.firstHarvest&&!S.tutorialSkipped&&!S.plots.some(p=>p.plant)
  const subtitle=fresh?'Сумеречный сад':`Грядки ${S.plots.slice(0,WG.plotCount).filter(p=>p.open).length}/${WG.plotCount} · Виды ${S.planted.length}/${WG.speciesIds.length}`
  const enter=`<span>${fresh?'Начать игру':'Продолжить'}<small>${subtitle}</small></span>`
  const link=(key,symbol,label,style='')=>btn(key,spriteM2(symbol,36)+label,style)
  return `<section class="titlePage" aria-label="Главное меню">
   <div class="dusk-scene" aria-hidden="true">
     <span class="fireflies"></span>
   </div>
   <div class="dusk-menu">
    <h1>Wonder Garden</h1>
    <div class="dusk-actions">
     ${link('home','garden',enter,'primary enter-garden')}
     <div class="dusk-pair">
      ${link('achieve','trophy','Достижения')}
      ${link('go/settings','gear','Настройки')}
      ${link('go/help','book','Как играть')}
     </div>
     ${fresh?'':btn('new','Новая игра','restart-bloom')}
    </div>
   </div>
   ${import.meta.env.DEV?btn('series',spriteM2('map',22)+'Выбрать сад','test-garden'):''}
   ${btn('english',S.lang==='en'?'RU':'EN','lang9',false,'aria-label="'+(S.lang==='en'?'Русский':'English')+'"')}
   <small class="edition">Сумеречный сад</small>
  </section>`
}

function moreView(){
  const stops=[
    ['market','c-fruitstand','Урожай, семена и заказы'],
    ['nursery',S.revealed.length?'c-greenhouse':'c-ruin',S.revealed.length?'Автогрядки и хранилище':'Условия открытия'],
    ['helper','b-bear','Уход за грядками'],
    ['decor','c-fountain','Украшения и гармония'],
    ['map','c-map','Поляна и долина'],
    ['medals','b-journal','Задания и достижения'],
    ['dev','c-tree','Дерево улучшений'],
    ['settings','b-gear','Звук, язык и сохранения'],
    ['help','c-guide','Подсказки Листика'],
    ['menu','c-home','Главное меню']
  ]
  return `<section class="crossroads" aria-label="Разделы сада">${stops.map(([id,art,desc])=>{
    const title=id==='menu'?'Главное меню':names[id]
    return `<button type="button" class="shortcut" data-act="go/${id}" aria-label="${title}. ${desc}" title="${desc}">
     <img alt="" draggable="false" src="${A6[art]}"><span>${title}</span>
    </button>`
  }).join('')}</section>`
}

const guideTopics=[
  ['garden','С чего начать','Выберите свободную грядку и семена. Полоска под растением показывает, сколько осталось до созревания. Зелёная галочка означает, что урожай готов к общему сбору. Фиолетовая перчатка отмечает грядки для ручного сбора. Их список открывается кнопкой «По одной».'],
  ['bag','Как получить семена','Откройте «Урожай» и выберите партию. Перед извлечением проверьте, сколько плодов понадобится. Чтобы сохранить ценный запас, включите защиту.'],
  ['genetics','Как вывести гибрид','Откройте рецепт и выберите два живых растения. Для Солнечной клубники нужны клубника и подсолнечник. Проверьте стоимость и шанс успеха, запустите опыт и заберите результат.'],
  ['book','Как пополнить коллекцию','Посадите семя, чтобы записать вид и редкость в Альманах. Здесь можно сравнить признаки разных растений одного вида.'],
  ['nursery','Что умеет питомник','Первый гибрид открывает хранилище живых растений. С уровня II в питомнике доступны автогрядки. В отчёте видно, что выросло за время вашего отсутствия.'],
  ['market','Как продать урожай','Откройте «Урожай» и нажмите на нужный плод. Сравните цену и спрос, укажите количество и проверьте сумму на кнопке продажи. Загляните в «Заказы», чтобы узнать, что ищут покупатели.']
]
function howView(){
  const chapters=guideTopics.map(([id,title,copy])=>`<details name="handbook">
    <summary>${spriteM2(roomSymbols[id]||id,49)}<span>${title}</span>${icon('chev',18)}</summary>
    <div><p>${copy}</p>${navBtn(id,id==='garden'?'В сад':names[id],'primary')}</div>
  </details>`).join('')
  return `<section class="guide-book">
   <div class="mentor">
    <img class="illustration" src="${A6['c-reading']}" alt="Листик листает книгу о растениях">
    <div class="mentor-copy"><h2>Подсказки Листика</h2>
    <p>${S.firstHarvest||S.planted.length?'Я загляну в твой сад и подскажу, что можно сделать дальше.':'Посадим редис и продадим первый урожай вместе. Нужны свободная грядка и одно семя.'}</p>
    ${btn('learn',spriteM2('garden',28)+(S.firstHarvest||S.planted.length?'Совет Листика':'Начать обучение'),'primary')}</div>
   </div>
   <div class="chapters" data-scroll="chapters">${chapters}</div>
  </section>`
}

function settingsView(){
  const toggle=(key,label,on,hint)=>`<button type="button" class="preference" data-act="switch/${key}" aria-pressed="${on}">
    ${spriteM2(({music:'music',sound:'sound',indicators:'garden',reduced:'flower',large:'lens'})[key],52)}
    <span>${label}<small>${hint}</small></span>
    <strong class="switch-cap">${on?'Вкл':'Выкл'}</strong>
  </button>`
  const dev=import.meta.env.DEV?btn('series',spriteM2('map')+'Выбрать сад'):''
  const pages={
    general:()=>`<div class="config-links">
     ${btn('save06',spriteM2('chest',65)+'Сохранения','primary')}
     ${btn('go/help',spriteM2('guide',65)+'Как играть','blue')}
     ${btn('go/menu',spriteM2('home',65)+'Главное меню','gold')}
     ${btn('english',spriteM2('globe',65)+(S.lang==='en'?'Русский':'English'),'purple')}
     ${dev}
    </div>`,
    sound:()=>toggle('music','Музыка',!S.musicMuted,'Мелодия сада')+
              toggle('sound','Звуковые эффекты',!S.muted,'Действия и события'),
    interface:()=>toggle('indicators','Метки на грядках',autoText,'Уровни, время до сбора и цены')+
                  toggle('reduced','Меньше движения',stage.classList.contains('reduced'),'Ограничить анимацию')+
                  toggle('large','Крупный текст',stage.classList.contains('large'),'Увеличить текст подсказок'),
    game:()=>`<p>Прогресс хранится в этом браузере. В «Сохранениях» можно скачать сад или перенести его на другое устройство.</p>
     <div class="config-links">${btn('learn',spriteM2('garden')+'Совет Листика')+btn('save06',spriteM2('quill')+'Сохранения','primary')+dev}</div>`
  }
  return `<section class="config-book">
    <div class="music-box">
     <img class="illustration" src="${A6['c-box']}" alt="Волшебная музыкальная шкатулка">
     <h2>Сумеречный сад</h2>
     <p>В главном меню и на скрытой вкладке активное время в саду останавливается.</p>
    </div>
    <div class="config-body">
     ${tabs([['general','Общие'],['sound','Звук'],['interface','Интерфейс'],['game','Игра']],menuTab,'settings')}
     <div class="config-content ${menuTab}">${pages[menuTab]()}</div>
    </div>
  </section>`
}
