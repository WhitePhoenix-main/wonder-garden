;(()=>{
const status={manual:'Ручное управление',protected:'Листик бережёт растение',growing:'Растение растёт',awaitingSale:'Ждёт выгодной продажи',full:'В корзине мало места',busy:'Ожидает Листика',profile:'Выберите профиль пересадки',noSeeds:'Нет семян этого профиля',reserve:'Достигнут резерв семян',cleanup:'Ожидает уборки',helperLevel:'Нужен Листик III уровня'}
const sale={disabled:'Автопродажа выключена',ready:'Есть товары для продажи',price:'Ждём выгодной цены',order:'Товары отложены для заказов',protected:'Урожай защищён',breeding:'Партии оставлены для селекции',reserve:'Семена в резерве',empty:'Нет доступных товаров'}
const modes={manual:'Ручной',commercial:'Продажа',seed:'Семена',breeding:'Селекция',support:'Поддержка'}
const tips={manual:'Только ручной сбор. Профиль пересадки сбрасывается.',commercial:'Автосбор урожая для продажи.',seed:'Автосбор для пополнения запаса семян. Извлечение доступно с лавки III.',breeding:'Сбор для селекции. Извлечение семян включается отдельно.',support:'Без автосбора и пересадки. Сохраните растение ради ауры.'}
const cards=[['enabled','Работа в саду',1,1],['cleanup','Убирать увядшие растения',2,1],['replant','Сажать заново',WG.evolution.helperReplantLevel,1],['extractBreeding','Извлекать семена для селекции',1,3],['sellSeeds','Продавать излишки семян',1,3]]
const roman=['—','I','II','III','IV','V']
let view,selected,group,template,savedState
window.resetHelper=()=>{view='home';selected=[];group=false;template='commercial';savedState=S}
window.setHelperPlot=i=>{window.resetHelper();view='beds';if(S.plots[i]?.open)selected=[i]}
const ids=()=>landIDs()
const opened=()=>ids().filter(i=>S.plots[i]?.open)
const b=(key,label,cls='',off=false,pressed=null)=>'<button type="button" class="btn '+cls+'" data-lf="'+key+'" '+(off?'disabled':'')+(pressed===null?'':' aria-pressed="'+pressed+'"')+'>'+label+'</button>'
const dropdown=(key,label,items,value,disabled=false)=>'<label class="lf-label">'+label+'<select data-lf-field="'+key+'" '+(disabled?'disabled':'')+'>'+items.map(([k,v])=>'<option value="'+k+'" '+(String(k)===String(value)?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'
const cost=(label,price,key)=>{const hint=!S.sold?'Сначала продайте урожай.':S.coins<price?'Не хватает '+fmt(price-S.coins)+' монет.':'';return b(key,label+' · '+coin(price),'primary',!!hint)+(hint?'<small class="muted">'+hint+'</small>':'')}
function lfMeter(value,max){
 return '<span class="lf-meter" role="meter" aria-label="Заполнение корзины" aria-valuenow="'+value+'" aria-valuemin="0" aria-valuemax="'+max+'"><i style="width:'+Math.min(100,100*value/max)+'%"></i></span>'
}
function homeView(){
 const level=S.helperLevel,next=WG.helperLevels[level+1],pace=lv=>WG.evolution.helperThroughput[lv]+' за '+WG.helperLevels[lv].intervalSec+' с'
 if(!level)return invite8(b('upgrade','Нанять '+coin(next.upgradeCost),'primary',!S.sold||S.coins<next.upgradeCost))
 const spent=WG.basketCount(S),max=WG.basketCapacity(S)
 const hint=!level?'Помогу собирать урожай, пока ты занимаешься селекцией.':!S.automation.enabled?'Сбор приостановлен':spent>=max?'Корзина полна':'Следующий цикл через '+Math.ceil(S.harvestRemaining)+' с'
 const hero='<div class="card stack lf-m1"><div class="lf-scene" role="img" aria-label="Листик с корзиной цветов у питомника"></div><div class="row lf-name"><div class="grow"><h2>'+(level?'Листик · '+roman[level]:'Помощник')+'</h2><p>'+hint+'</p></div></div>'+
 (level?'<div class="between lf-tempo">'+spriteM2('basket',30)+'Сбор с грядок <b>'+pace(level)+'</b></div>':'')+(next?'<div class="between lf-tempo">'+spriteM2('star',30)+'Уровень '+roman[level+1]+' <b>'+pace(level+1)+'</b></div>'+cost(level?'Улучшить':'Нанять',next.upgradeCost,'upgrade'):'<b>Высший уровень</b>')+
 '<div class="lf-stock"><div class="between"><h3>'+spriteM2('basket',30)+'Корзина</h3><b>'+spent+' / '+max+'</b></div>'+lfMeter(spent,max)+'</div>'+b('basket',spriteM2('bag',25)+'Инвентарь')+'</div>'
 const rules=cards.map(([key,label,need,stall])=>{
   const lock=level<need?'Листик '+roman[need]:S.stallLevel<stall?'Лавка '+roman[stall]:''
   const yes=!lock&&S.automation[key]
   return '<button class="lf-toggle" type="button" data-lf="toggle '+key+'" aria-pressed="'+!!yes+'" '+(lock?'disabled':'')+'><span>'+spriteM2(({enabled:'garden',cleanup:'broom',replant:'trowel',extractBreeding:'genetics',sellSeeds:'seed'})[key],25)+label+'</span><strong class="'+(lock?'lf-locked':'switch-cap')+'">'+(lock?icon('lock',15)+' '+lock:yes?'Вкл':'Выкл')+'</strong></button>'
 }).join('')
 const work='<div class="card stack lf-jobs"><h3>'+spriteM2('scroll',43)+'Поручения</h3>'+rules+dropdown('preferred','Приоритет режима',[['','По времени'],...Object.entries(modes)],S.automation.preferred||'',!level)+'</div>'
 const trade='<div class="card stack lf-shop"><h3>'+spriteM2('fruitstand',44)+'Автопродажа</h3><p>'+(S.autoSell?sale[WG.saleStatus(S)]:'Откроется на II уровне лавки.')+'</p>'+(S.autoSell?'<div class="between">Проверка товаров <b>'+Math.ceil(S.sellRemaining)+' с</b></div>':'')+
 (S.stallLevel>=4?dropdown('saleRarity','Максимальная редкость',[['','По режиму грядки'],...WG.rarities.map(r=>[r,rare(r)])],S.automation.saleRarity||''):'<small class="muted">Выбор редкости доступен с IV уровня лавки.</small>')+b('stall',spriteM2('gear',23)+'Настроить лавку','blue')+
 '<hr><h3>'+spriteM2('can',39)+'Порядок работы</h3><p>Сначала Листик проверяет приоритет грядки, затем режим и время созревания.</p><p>Защищённые растения и последний сбор редких экземпляров остаются вам.</p>'+b('tab beds',spriteM2('trowel',25)+'Режимы грядок','primary',!level)+'</div>'
 return '<div class="lf-grid lf-overview">'+hero+work+trade+'</div>'
}
function policies(id){
 const plot=S.plots[id],p=plot.policy??WG.defaultPolicy
 const options=new Map()
 const add=(s,pr)=>{const value=WG.profileKey(s,pr);options.set(value,{species:s,profile:WG.canonical(pr)})}
 if(p.replant)add(p.replant.species,p.replant.profile)
 if(plot.plant)add(plot.plant.species,plot.plant)
 for(const pack of WG.allSeedPacks(S))add(pack.species,pack)
 return [...options.values()]
}
function bedsView(){
 const all=opened()
 selected=selected.filter(i=>all.includes(i));if(!group&&selected.length!==1)selected=[all[0]]
 const grid=ids().map(i=>{
   const p=S.plots[i],pol=p.policy??WG.defaultPolicy
   return '<button type="button" class="lf-bed" data-lf="bed '+i+'" aria-pressed="'+selected.includes(i)+'" '+(p.open?'':'disabled')+'><span>№'+(i+1)+'</span>'+(p.open?(p.plant?pic(p.plant.species,42):spriteM2('trowel',31))+'<small>'+(p.policy?modes[pol.mode]:'По умолч.')+'</small>':spriteM2('lock',31))+'</button>'
 }).join('')
 const board='<div class="card stack lf-board"><div class="between"><h3>'+(S.activeIsland==='green'?'Стартовая поляна':'Цветочная долина')+'</h3>'+b('group',group?'По одной':'Выбрать несколько','flat')+'</div><div class="lf-plots">'+grid+'</div>'+(group?'<div class="between">'+b('all',selected.length===all.length?'Снять выбор':'Все открытые')+'<b>Выбрано '+selected.length+'</b></div>':'')+'</div>'
 let info
 if(!S.helperLevel)info='<h3>Поручения пока закрыты</h3><p>Наймите Листика, чтобы назначить режимы.</p>'+b('tab home','К помощнику','primary')
 else if(group)info='<h3>Шаблон для грядок</h3>'+dropdown('template','Режим',Object.entries(modes),template)+'<p>'+tips[template]+'</p><p class="note">Заменит настройки сбора на выбранных грядках. Приоритет и целевой запас сохранятся.</p>'+b('assign','Применить к выбранным · '+selected.length,'primary',!selected.length)
 else {
   const i=selected[0],plot=S.plots[i],p=plot.policy??WG.defaultPolicy
   const choices=[['','Без пересадки'],...policies(i).map(({species,profile},idx)=>[idx,nameOf(species)+' · '+rare(profile.rarity)+' · '+traitsText(profile)+' · ×'+WG.stockCount(S,species,profile)])]
   const idx=p.replant?0:''
   info='<div class="between"><h3>Грядка №'+(i+1)+'</h3><span class="tag">'+status[WG.automationProductionStatus(S,i)]+'</span></div>'+
    dropdown('mode','Режим',[...(!plot.policy?[['','По умолчанию']]:[]),...Object.entries(modes)],plot.policy?p.mode:'')+
    '<small class="muted">'+(plot.policy?tips[p.mode]:'На новой грядке Листик собирает урожай по умолчанию.')+'</small>'+
    '<div class="lf-pair">'+dropdown('priority','Приоритет',[0,1,2,3].map(n=>[n,['0 · обычный','1','2','3 · высокий'][n]]),p.priority)+'<label class="lf-label">Целевой запас<input type="number" min="0" step="1" data-lf-field="target" value="'+p.target+'"></label></div>'+
    b('harvest','Автосбор · '+(p.harvest&&p.mode!=='support'?'Вкл':'Выкл'),p.harvest&&p.mode!=='support'?'on':'',p.mode==='support',p.harvest&&p.mode!=='support')+
    dropdown('profile','Профиль пересадки',choices,idx,p.mode==='support')+
    (!S.automation.replant||S.helperLevel<WG.evolution.helperReplantLevel?'<small class="muted">Автопересадка требует Листика III и включённого поручения.</small>':'')
 }
 return '<div class="lf-grid lf-2">'+board+'<div class="card stack lf-policy">'+info+'</div></div>'
}
window.helperView=()=>{
 if(savedState!==S)window.resetHelper()
 return '<div class="stack lf-wrap"><div class="tabs">'+[['home','Помощник'],['beds','Грядки']].map(([key,label])=>'<button data-lf="tab '+key+'" class="'+(view===key?'active':'')+'" aria-pressed="'+(view===key)+'">'+spriteM2(key==='home'?'bear':'trowel',27)+label+'</button>').join('')+'</div>'+(view==='home'?homeView():bedsView())+'</div>'
}
const automate=obj=>run({type:'setAutomation',settings:{...S.automation,...obj}},'Поручения сохранены')
const policy=obj=>run({type:'plotPolicy',plot:selected[0],policy:{...(S.plots[selected[0]].policy??WG.defaultPolicy),...obj}},'Грядка настроена')
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-lf]')
 if(!el||el.disabled)return
 const [key,n]=el.dataset.lf.split(' ')
 switch(key){
  case 'tab':view=n;render(true);return
  case 'toggle':return automate({[n]:!S.automation[n]})
  case 'upgrade':return run({type:'upgradeHelper',target:S.helperLevel+1},S.helperLevel?'Листик получил новый уровень':'Листик готов помогать')
  case 'basket':go('bag');return
  case 'stall':tradeTab('market','upgrade');go('market');return
  case 'bed':selected=group?(selected.includes(+n)?selected.filter(i=>i!==+n):[...selected,+n]):[+n];render();if(!group)document.querySelector('.lf-policy').scrollIntoView({block:'nearest'});return
  case 'group':group=!group;selected=group?[]:[selected[0]];render();return
  case 'all':selected=selected.length===opened().length?[]:opened();render();return
  case 'harvest':return policy({harvest:!(S.plots[selected[0]].policy??WG.defaultPolicy).harvest})
  case 'assign':{
   const plots=[...selected],mode=template
   return confirmIt('Применить шаблон?', '<p>Режим «'+modes[mode]+'» для грядок № '+plots.map(i=>i+1).join(', ')+'.</p><p>'+tips[mode]+'</p>',()=>run({type:'plotTemplate',plots,mode},'Шаблон применён'),'Применить')
  }
 }
})
document.addEventListener('change',e=>{
 const key=e.target.dataset.lfField
 if(!key)return
 const v=e.target.value
 if(key==='preferred'||key==='saleRarity')return automate({[key]:v||null})
 if(key==='template'){template=v;render();return}
 const i=selected[0]
 if(key==='mode')return policy(WG.plotTemplate(S.plots[i],v))
 if(key==='profile')return policy({replant:v===''?null:policies(i)[+v]})
 if(key==='target'||key==='priority'){
  if(!v||!Number.isSafeInteger(+v)||+v<0){render();toast('Введите целое число от 0');return}
  return policy({[key]:+v})
 }
})
})()
