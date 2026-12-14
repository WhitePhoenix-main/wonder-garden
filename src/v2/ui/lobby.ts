import {type GameState,D} from '../domain/model'
import {btn,img,meter,lang,plant,price,t} from './kit'
import {achievement} from './pages'

export const gameTitle=()=>t('Сад чудес','Wonder Garden')
export const logo=()=>t('./rc2-logo-ru.webp','./rc2-logo.webp')

export function lobby(s:GameState,saved:boolean,fx:boolean){
 const plots=s.beds.filter(b=>b.level).length
 const state=t('Грядки ','Beds ')+plots+'/'+s.beds.length+' · '+t('Виды ','Species ')+s.matured.length+'/'+D.plants.length
 const play=img('play',50)+'<span>'+(saved?t('Продолжить','Continue')+'<small>'+state+'</small>':t('Новая игра','New game'))+'</span>'
 return '<div class="menu'+(saved?' saved':'')+'">'+
  (fx?Array.from({length:16},(_,i)=>'<i class="mote" style="--mx:'+((i*37+6)%98)+'%;--my:'+((i*63+17)%78+21)+'%;--duration:'+(1.6+i%8*.25)+'s"></i>').join(''):'')+
  '<section><h1 class="brand"><img src="'+logo()+'" alt="'+gameTitle()+'" draggable="false"></h1>'+btn('play',play,'','primary')+
  (saved?btn('reset',img('m5-sow')+t('Новая игра','New game'))+btn('awards',img('trophy')+t('Достижения','Achievements')):'')+
  btn('settings',img('gear')+t('Настройки','Settings'))+btn('guide',img('book')+t('Как играть','How to play'))+'</section></div>'
}

export function preferences(s:GameState,playing:boolean,cfg:Record<'music'|'sound'|'reduced'|'low'|'labels'|'tips',boolean>){
 const choices=[
  ['music','music',t('Музыка','Music')],['sound','bell',t('Звуки','Sounds')],
  ['reduced','flower',t('Меньше движения','Reduce motion')],['low','leaf',t('Экономная графика','Low graphics')],
  ['labels','time',t('Метки грядок','Bed labels')],['tips','journal',t('Подсказки','Hints')]
 ] as const
 const switches=choices.map(([id,art,label])=>
  `<button class="switch" type="button" data-act="toggle" data-arg="${id}" role="switch" aria-checked="${cfg[id]}">${img(art,32)}${label}<i><b>${cfg[id]?img('done',18):'×'}</b></i></button>`).join('')
 return `<div class="paper preferences"><div class="row">${btn('language',t('Язык · English','Language · Русский'),'','plum')}${playing?price(s.coins)+img('leaf',26)+s.leaves.toLocaleString(lang):''}</div>
  <div class="switches">${switches}</div>
  <div class="row">${btn('guide',img('book',26)+t('Как играть','How to play'))}${playing?btn('gesture',img('basket',26)+t('Сбор жестом','Swipe harvest'))+btn('center',t('К центру сада','Center garden'))+btn('menu',t('Главное меню','Main menu'),'','primary'):''}</div>
 </div>`
}
export function backup(protectedSave:boolean){
 return `<div class="paper center">${img('treasure',76)}<div class="row">
  ${btn('export',t('Скачать копию','Download a copy'),'','primary')}
  ${btn('import',t('Восстановить из файла','Restore from file'))}
  ${protectedSave?btn('reset',t('Новая игра','New game'),'','danger'):''}
 </div></div>`
}
export function awards(s:GameState){
 const icons=['genetics','flower','leaf','star','heart','map','lamp','trophy','book','garden','flaskR2','mail']
 return `<section class="paper honours"><div class="row" role="progressbar" aria-label="${t('Получено достижений','Achievements earned')}" aria-valuenow="${s.achievements.length}" aria-valuemin="0" aria-valuemax="${icons.length}">${img('trophy',64)}<strong>${s.achievements.length} / ${icons.length}</strong>${meter(s.achievements.length,icons.length)}</div><div class="honourGrid">${icons.map((icon,i)=>{
  const done=s.achievements.includes('a'+i)
  return `<article class="card ${done?'won':'locked'}"><span class="medal">${img(icon,56)}${img(done?'done':'lock',23)}</span><b>${achievement(i)}</b></article>`
 }).join('')}</div></section>`
}
export function howTo(section:number){
 const pages=[
  [t('Первая грядка','Your first crop'),plant('radish','seed',80)+plant('radish','young',98)+plant('radish','ripe',130),
   t('Коснитесь свободной грядки и посадите редис. Через 15 секунд нажмите на спелый редис или на «Собрать». За один раз можно засеять несколько грядок.','Tap a free bed to sow radishes. In 15 seconds, tap the ripe crop or Harvest. Select several beds to sow them together.')],
  [t('Первый заказ','Your first order'),img('mail',102)+img('basket',138),
   t('Загляните в заказы на рынке. Отдайте Листику урожай и он начнёт помогать в саду. Продайте лишние плоды, чтобы восстановить лабораторию.','Look at orders in the market. Deliver produce to Leafy to unlock his help. Sell extra crops to fund your lab.')],
  [t('Солнечная пара','A sunny pair'),plant('strawberry','ripe',114)+img('genetics',85)+plant('sunflower','ripe',118),
   t('Оставьте взрослые клубнику и подсолнечник в саду и начните первый опыт. Заберите семя, посадите его и вырастите новый вид для альманаха.','Keep a mature strawberry and sunflower in the garden and start your first experiment. Collect the seed, plant it and grow your discovery for the almanac.')],
  [t('Коллекция','Your collection'),img('m6-lens',80)+img('book',150)+img('shield',80),
   t('Включите лупу, чтобы осмотреть грядку. Отметьте растение для селекции, и Листик оставит его на месте. Листья знаний за открытия можно потратить на улучшения.','Use the magnifier to inspect a bed. Mark a plant as a parent so Leafy will leave it in place. Spend knowledge leaves earned from discoveries on upgrades.')],
  [t('За тропой','Beyond the path'),img('map',144)+img('nursery',136),
   t('Откройте карту, чтобы увидеть путь в Долину и Лунный лес. Пока вас нет, урожай созревает один раз. В питомнике уровня II и выше можно настроить отдельное производство.','Open the map to find your way to Flower Valley and Moonwood. Crops ripen once while you are away. A level II nursery can produce more while you are gone.')]
 ]
 const [heading,art,body]=pages[section]
 return `<div class="paper guidePage center"><div class="guideArt">${art}</div><h2>${heading}</h2><p>${body}</p><div class="row">${btn('step',t('Назад','Back'),section-1,'',!section)}<b>${section+1} / ${pages.length}</b>${section===pages.length-1?btn('close',t('Понятно','Got it'),'','primary'):btn('step',t('Далее','Next'),section+1,'primary')}</div></div>`
}
