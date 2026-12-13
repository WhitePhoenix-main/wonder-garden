// Recommendations are derived on demand. No extra progression flags in the save.
function advicePath9(){
 const guideId=WG.crossing.guidedRecipe
 const recipe=WG.breedingRecipe(guideId)
 const {parents,progress,available}=WG.researchStatus(S,recipe.result,guideId)
 const jobs=[...S.crosses,...S.clones].filter(j=>!j.collected)
 const live=WG.crossSpecimens(S,guideId).filter(p=>p.lives)
 const has=s=>live.some(p=>p.species===s)
 const pack=s=>allPacks().find(p=>p.species===s&&WG.availableStock(S,s,p)>0)
 const open=landIDs().filter(i=>S.plots[i].open)
 const free=open.find(i=>!S.plots[i].plant),old=open.find(i=>S.plots[i].plant?.lives===0)
 const clear=landIDs().find(i=>!S.plots[i].open&&WG.adjacent(i).some(j=>S.plots[j].open))
 const task=(title,desc,action,label,icon='garden',amount='')=>({title,desc,action,label,icon,amount})
 const crop=slot=>S.plots[slot].plant
 const cleared=S.plots.slice(0,WG.plotCount).filter(p=>p.open).length
 const plan=[['Первая продажа',S.sold],['Клубника',S.planted.includes('strawberry')],['Подсолнечник',S.planted.includes('sunflower')],
  ['Виды · '+progress.current.species+' / '+progress.required.species,progress.current.species>=progress.required.species],['Грядки · '+cleared+' / '+progress.required.plots,cleared>=progress.required.plots],
  ['Первый гибрид',!!S.revealed.length],['Посадка гибрида',S.planted.some(s=>WG.isHybrid(s))],['Дерево развития',!!S.development.purchased.length],
  ['Питомник II',S.greenhouseLevel>=2],['Заказ',!!S.ordersCompleted]]
 const saleTotal=WG.marketFruitSalePlan(S).reduce((sum,{batch,count})=>sum+WG.harvestSaleValue(batch,count,S),0)
 const sale=()=>task('На рынок','Выберите плоды или проверьте общую сумму. Деньги поступят после подтверждения.','sell','К прилавку','basket',saleTotal?coin(saleTotal):'')
 const safe=i=>crop(i)?.lives&&(!parents.includes(crop(i).species)||crop(i).lives>1||S.revealed.length)
 const ready=open.find(i=>safe(i)&&crop(i).readySince!=null)
 const household=()=>{
  if(free!==undefined)return null
  if(old!==undefined)return task('Освободите грядку','Уберите увядшее растение. На его место можно посадить семя.','bed/'+old,'К грядке','broom')
  if(clear!==undefined&&S.sold&&WG.expansionCost(S,clear)<=S.coins)return expansion()
  if(S.revealed.length)return task('Нужно место','Перенесите растение с грядки в хранилище питомника.','garden','В сад')
  return task('Нужно место','Собирайте плоды до последнего сбора, затем уберите увядшее растение.','garden','В сад')
 }
 const expansion=()=>task('Расширьте сад','Откройте грядку рядом с уже доступными. Сначала проверьте цену.','bed/'+clear,'Посмотреть грядку','trowel',coin(WG.expansionCost(S,clear)))
 const fund=(cost=0)=>{
  const left=cost>S.coins?'Не хватает '+fmt(cost-S.coins)+' мон. ':''
  if(WG.saleValue(S)>0)return {...sale(),title:'Продайте урожай',desc:left+'Плоды уже в корзине. Проверьте сумму перед продажей.'}
  if(ready!==undefined)return task('Соберите урожай',left+'На грядке созрело растение. Последний сбор расходует его.','bed/'+ready,'К грядке','fruit')
  if(open.some(safe))return task('Урожай растёт',left+'Пока растение растёт, можно посмотреть цены или подготовить ещё одну грядку.','garden','К грядкам','time')
  const room=household()
  if(room)return room
  const p=pack('radish')||allPacks().find(p=>WG.availableStock(S,p.species,p)>0)
  if(p)return task('Посадите семя',left+'Выберите свободную грядку и дождитесь созревания.','sow/'+p.species,'Выбрать грядку','seed',nameOf(p.species))
  if(WG.seedPurchaseLimit(S,'radish')>0)return task('Пополните семена',left+'Начните с редиса. Он быстро созревает.','buy/radish','К семенам','seed',coin(WG.speciesInfo.radish.seedPrice))
  return task('Проверьте грядку','На свободной грядке проверьте доступные семена и помощь при нехватке запасов.','bed/'+free,'К грядке')
 }
 function grow(s){
  const room=household()
  if(room)return room
  if(pack(s))return task('Посадите семя',s===recipe.result?'Новый вид появится в Альманахе после посадки.':!parents.includes(s)?'Вырастите четвёртый вид для лаборатории. Собирать урожай можно сразу после созревания.':'Оставьте растение в саду для первого скрещивания.','sow/'+s,'Выбрать грядку','seed',nameOf(s))
  if(WG.seedPurchaseLimit(S,s)>0)return task('Семена для опыта',!parents.includes(s)?'Купите семя нового вида. Для опыта нужно изучить ещё одно растение.':'Купите одно семя. Для опыта нужны живые растения клубники и подсолнечника.','buy/'+s,'Купить семена','seed',nameOf(s)+' · '+coin(WG.speciesInfo[s].seedPrice))
  return fund(WG.speciesInfo[s].seedPrice)
 }
 function next(){
  if(!S.sold)return fund()
  if(jobs.length){
   const done=jobs.some(j=>j.readyAt<=WG.greenhouseTime(S))
   return task(done?'Заберите результат':'Опыт идёт',done?'Откройте очередь и заберите результат. Удачное скрещивание даст семя.':'Можно вернуться к грядкам. Когда опыт закончится, на вкладке появится отметка.','queue','К опытам','time')
  }
  if(!S.revealed.length){
   for(const s of parents)if(!has(s))return grow(s)
   if(progress.current.species<progress.required.species){
    const missing=['radish','blueberry','moonflower'].find(s=>!S.planted.includes(s)&&WG.seedUnlocked(S,s))
    if(missing)return grow(missing)
   }
   if(progress.current.plots<progress.required.plots&&clear!==undefined){
    const cost=WG.expansionCost(S,clear)
    if(cost!=null)return S.coins<cost?fund(cost):expansion()
   }
   if(!available)return task('Условия опыта','Откройте рецепт и проверьте, какие условия ещё нужно выполнить.','lab','К рецепту','genetics')
   const {cost}=WG.recipeExperiment(recipe)
   if(S.coins<cost)return fund(cost)
   return task('Первый гибрид','Выберите клубнику и подсолнечник. Проверьте прогноз и подтвердите опыт. Оба растения останутся у вас.','lab','Подобрать родителей','genetics',coin(cost))
  }
  if(pack(recipe.result)&&!S.planted.includes(recipe.result))return grow(recipe.result)
  if(!S.development.purchased.length&&!WG.developmentIssue(S,'soil'))return task('Первое улучшение','Первый гибрид открыл питомник. Попробуйте потратить листики на ускорение роста.','tree','К дереву','sapling',spriteM2('leaf')+fmt(WG.developmentUpgrades.soil.cost))
  if(!S.ordersCompleted&&S.orders.some(o=>WG.orderQuote(S,o).complete))return task('Товары собраны','Сравните награду с рыночной ценой и решите, стоит ли передавать товары.','orders','К заказам','mail')
  if(S.greenhouseLevel===1)return task('Питомник открыт','Переносите живые растения в хранилище. На втором уровне появятся автогрядки.','house','В питомник','nursery',coin(WG.evolution.greenhouseCosts[1]))
  if(!S.ordersCompleted)return task('Первое письмо','Откройте заказы жителей. Проверьте требования к товару и награду.','orders','К заказам','mail')
  return task('Ваш журнал','История сада продолжается. Найдите следующую цель в журнале.','journal','В журнал','journal')
 }
 const tip=next()
 return {plan,tip,completed:plan.filter(([,met])=>met).length}
}
function hideMentor9(){ $('ask9')?.remove() }
function updateMentor9(){
 if(guide||pick||!S.firstHarvest||S.tutorialSkipped||S.activeIsland!=='green'||S.ordersCompleted&&S.revealed.length&&S.development.purchased.length&&S.greenhouseLevel>1){hideMentor9();return}
 if($('ask9'))return
 const b=document.createElement('button')
 b.id='ask9';b.className='btn';b.dataset.act='mentor9'
 b.innerHTML=spriteM2('quill',22)+text9('Совет')
 $('commands6').append(b)
}
function showMentor9(){
 const {plan,tip,completed}=advicePath9()
 pop('Совет Листика',`<section class="trail9">
  <div class="trail9-art"><img alt="" src="${A6['leafy-guide']}"><b>${spriteM2('journal',25)}Первые шаги · ${completed} / ${plan.length}</b></div>
  <div class="trail9-copy"><h3>${spriteM2(tip.icon,32)}${tip.title}</h3>
   ${tip.amount?'<strong>'+tip.amount+'</strong>':''}<p>${tip.desc}</p>
   <div class="trail9-controls">${btn('coach/'+tip.action,tip.label,'primary')+btn('close','Позже')}</div>
  </div></section>
  <details class="trail9-plan"><summary>Путь садовода</summary><div>
   ${plan.map(([title,met])=>`<span>${spriteM2(met?'done':'seed',23)}${title}</span>`).join('')}
  </div></details>
  <div class="trail9-links">
   ${btn('coach/tree','Развитие')+btn('coach/house','Питомник')+btn('coach/orders','Заказы')}
  </div>
  ${btn('coach/toggle',S.tutorialSkipped?'Показывать советы в саду':'Скрыть советы в саду','flat trail9-mute')}`,null,true)
 modal.firstElementChild.classList.add('mentor9')
}
function coach9(action,id){
 closePop(false)
 if(action==='toggle'){run({type:S.tutorialSkipped?'restartTutorial':'skipTutorial'});return}
 if(action==='buy'){window.openSeeds9(id);go('market');return}
 if(action==='orders'||action==='sell'){tradeTab('market',action==='orders'?'orders':'harvest');go('market');return}
 if(action==='house'){tradeTab('nursery','upgrade');go('nursery');return}
 if(action==='journal'){openGoals('tasks');go('medals');return}
 if(action==='tree'){go('dev');return}
 if(action==='lab'||action==='queue'){
  if(action==='lab')window.selectRecipe(WG.crossing.guidedRecipe)
  else window.openQueue14()
  go('genetics');return
 }
 go('garden')
 if(action==='bed'&&landIDs().includes(Number(id)))plotBox(Number(id))
 if(action==='sow'){
  const p=allPacks().find(v=>v.species===id&&WG.availableStock(S,id,v)>0)
  if(p)sowPack(p)
  else toast('Проверьте запас семян')
 }
}
