import {ask,bar,btn,cmd,img,line,nav,row,t,tip,title,type Page,type View} from './ui'

export function heading(p:Page) {
 return ({
  field:'',home:'',seed:t('Выбери семя','Choose a seed'),plant:t('Растение','Your plant'),plot:t('Грядка','Garden bed'),
  lab:t('Лаборатория','Laboratory'),parents:t('Выбор родителя','Choose a parent'),history:t('Дневник опытов','Breeding log'),
  study:t('Селекция','Breeding'),discovery:t('Итог опыта','Lab result'),bag:t('Рюкзак','Backpack'),
  fruit:t('Урожай','Harvest'),market:t('Рынок','Market'),orders:t('Заказы','Orders'),store:t('Лавка семян','Seed shop'),
  nursery:t('Питомник','Nursery'),assign:t('Посадки','Planting'),production:t('Теплица','Greenhouse'),
  book:t('Альманах','Almanac'),notes:t('Ботаника','Botany'),folios:t('Гербарий','Herbarium'),
  mail:t('Журнал','Journal'),medals:t('Награды','Awards'),grow:t('Развитие','Growth'),decor:t('Украшения','Decor'),
  travel:t('Карта сада','Garden map'),helper:t('Листик','Leafy'),settings:t('Настройки','Settings'),
  confirm:t('Подтвердить?','Confirm?'),guide:t('Секреты сада','Garden tips'),reward:t('Подарок','Gift')
 })[p]
}
export function home(v:View) {
 const returning=v.s.planted.length>0
 return '<div class="cover"><section><h1><span>Wonder</span>Garden</h1>'+
 nav(v,'field',returning?t('Продолжить','Continue'):t('Войти в сад','Play'),'action')+
 bar(cmd(v,{type:'language',lang:v.s.lang==='ru'?'en':'ru'},t('English','Русский'),undefined,'action teal'),
 btn(img('gear'),()=>v.go('settings'),'headBtn','settings',heading('settings')))+
 '</section></div>'
}

export function menuRoom(v:View,local:boolean,inGame:boolean) {
 const {s}=v
 const toggle=(label:string,on:boolean,act:()=>void,key:string)=>btn(label+' · '+(on?t('Да','On'):t('Нет','Off')),act,on?'action teal':'action gold',key)
 if(v.page==='confirm')return title(v.question??'')+bar(btn(t('Отмена','Cancel'),v.back,'action teal','cancel'),btn(t('Да','Yes'),()=>v.confirm?.(),'action','yes'))
 if(v.page==='guide')return row('leafy1',t('Привет, я Листик!','Hi, I’m Leafy!'),t('Коснись моей подсказки в саду, и мы сразу перейдём к делу.','Tap my hint in the garden to jump straight to the next task.'))+
 row('radish',t('Сначала редис','Radishes first'),t('Нажми на грядку. Луч ускорит рост. Когда появится «Собрать», коснись редиса и продай плоды на рынке.','Tap a bed. Use sunlight to help it grow. When you see Harvest, tap the radish and sell the crops at the market.'))+
 row('mail',t('Два письма','Two letters'),t('Забери семена из писем. Посади клубнику, затем подсолнечник. Оставь их на грядках для опыта. Увядшие растения можно убрать касанием.','Claim mailed seeds. Plant a strawberry and then a sunflower. Keep them alive for breeding. Tap wilted crops to clear them.'))+
 row('solar_strawberry',t('Солнечная клубника','Sunberry'),t('В башне выбери пару. Первый опыт с этими родителями удастся наверняка. Забери семя, посади его и открой гербарий.','Choose the pair in the tower. Your first cross with these parents is guaranteed. Collect the seed, sow it and check the herbarium.'))+
 row('potion',t('Редкие сорта','Rare varieties'),t('Сохраняй родителей одного вида в питомнике. На уровне II их можно скрещивать. Подбирай общие признаки и проверяй прогноз.','Store two plants of the same species in the nursery. At level II, cross them to breed new traits. Compare the forecasts.'))+
 row('leaf',t('Новые участки','More beds'),t('За новые виды и задания ты получишь листья. Потрать их на улучшения. Монеты нужны для расширения сада.','Earn leaves for growing species and finishing quests. Spend them on upgrades and use coins to clear new beds.'))+
 bar(inGame?nav(v,'helper',heading('helper')):'',cmd(v,{type:'restartTutorial'},t('Включить подсказки','Show hints'),'field'))
 return (v.warning?tip(v.warning):'')+bar(
  toggle(t('Музыка','Music'),!s.musicMuted,()=>v.run({type:'music',muted:!s.musicMuted}),'music'),
  toggle(t('Звуки','Effects'),!s.muted,()=>v.run({type:'sound',muted:!s.muted}),'sound'),
  cmd(v,{type:'language',lang:s.lang==='en'?'ru':'en'},t('English','Русский'),undefined,'action teal'))+
 bar(toggle(t('Анимации','Motion'),!v.quiet,()=>v.setting('quiet'),'quiet'),
  toggle(t('Номера грядок','Bed numbers'),v.labels,()=>v.setting('labels'),'labels'),
  toggle(t('Подсказки','Hints'),!s.tutorialSkipped,()=>v.run({type:s.tutorialSkipped?'restartTutorial':'skipTutorial'}),'hints'))+
 row('leafy0',t('Путеводитель','Handbook'),line(t('Сохранение','Save')+' v'+s.schemaVersion,s.planted.length+'/12',s.collection.length+'/60'),nav(v,'guide',heading('guide')))+
 bar(local&&document.fullscreenEnabled?btn(t('Полный экран','Fullscreen'),()=>v.setting('screen'),'action gold','screen'):'',
  inGame?nav(v,'home',t('В меню','Main menu'),'action gold'):'',nav(v,'field',t('В сад','Play'),'action'))+
 (local?bar(btn(t('Скачать сад','Export save'),()=>v.setting('save'),'plain','export'),btn(t('Загрузить','Import save'),()=>v.setting('load'),'plain','import')):'')+
 bar(btn(t('Начать заново','Start over'),()=>ask(v,t('Текущий сад и резервная копия будут заменены новым садом. Продолжить?','Replace your current garden and its backup with a new one?'),()=>v.setting('reset')),'plain bad','reset'))
}
