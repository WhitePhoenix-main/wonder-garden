import type { GameState } from '../game/model'
import { canReplace, isRecipeActive, recipes, speciesIds, speciesInfo } from '../game'
import { adjacent, evolution, plotCount, plotIndices } from '../game/config'
import { developmentUpgrades } from '../game/development'
import { bridgeIssue } from '../game/evolution'
import { marketQuote } from '../game/market'

import { basketCapacity, basketCount, expansionCost, researchStatus, saleValue } from '../game/queries'
import { extractionYield, marketFruitSalePlan } from '../game/trade'
import { allSeedPacks, availableStock } from '../game/stock-policy'
import { decorUnlocked, harmony } from '../game/decor'
import { productionCount, seedProductionCount } from '../game/nursery'
import { alpha } from './alpha'

export const guideChapters = {
  ru: [
    ['Основы садоводства', 'Выберите пустую грядку и семя. Дождитесь созревания и соберите урожай. Последний сбор расходует запас, после него уберите засохшее растение.'],
    ['Экономика', 'На рынке видно цену плодов. Из части урожая в инвентаре можно извлечь семена для посадки или продажи. Открывайте соседние участки по мере заработка.'],
    ['Первый гибрид', 'Для тира II изучите четыре природных вида и откройте шесть грядок. Посадите клубнику и подсолнечник по общей стороне. Соберите клубнику, извлеките семя и посадите новый вид.'],
    ['Листик', 'После первой продажи наймите Листика. Он собирает урожай, со II уровня убирает остатки, с III пересаживает разрешённые семена. В карточке грядки выберите режим, а в инвентаре задайте резерв и защиту.'],
    ['Генетика', 'Редкость относится к экземпляру, тир — к виду. Признаки меняют свойства растения и могут наследоваться. Поместите два живых растения одного вида в теплицу для платного опыта.'],
    ['Питомник', 'Назначьте изученное семя производственной грядке. Питомник расходует семена и останавливается при исчерпании запаса или заполнении склада. Отчёт покажет результаты после возвращения.'],
    ['Продвинутая селекция', 'Альманах хранит реакции и подсказки. При нескольких направлениях выберите резонанс у матери. В карточке можно выбрать доноров. Неудачи повышают шанс до гарантии для выбранного вида.']
  ],
  en: [
    ['Garden basics', 'Choose an empty bed and a seed. Wait for ripening and harvest. The final harvest uses the remaining capacity, then clear the withered plant.'],
    ['Economy', 'See fruit prices at the market. Extract seeds from part of a harvest in inventory for planting or sale. Open neighboring beds as you earn.'],
    ['First hybrid', 'For Tier II, study four natural species and open six beds. Place strawberry and sunflower across a shared edge. Harvest the strawberry, extract its seed and plant the new species.'],
    ['Leafy', 'Hire Leafy after your first sale. Leafy harvests, clears withered plants from level II, and replants available seeds from level III. Set a bed mode on its card and seed protection and reserves in inventory.'],
    ['Genetics', 'Rarity belongs to a specimen and tier to a species. Traits change plant properties and can be inherited. Store two living plants of one species in the greenhouse for a paid experiment.'],
    ['Nursery', 'Assign a studied seed to a production bed. The nursery consumes seeds and stops when stock or storage runs out. The return report shows the results.'],
    ['Advanced breeding', 'The almanac records reactions and clues. When directions conflict, choose a resonance on the mother plant. Choose donors on its card. Failures raise the chance to a guarantee for the target species.']
  ]
} as const

export function recoveryHint(state:GameState) {
  const a=alpha[state.lang], cost=speciesInfo.radish.seedPrice!
  if (state.passive.basket.length || state.passive.seeds.length) return state.lang==='ru'
    ? 'Заберите готовые плоды или семена в теплице.'
    : 'Collect the stored fruit or seeds from the greenhouse.'
  if (state.nursery.length) return a.nursery
  if (state.variants.length || Object.values(state.seeds).some(Boolean)) return a.stock
  if (state.basket.some(b=>extractionYield(b).seeds>0 || extractionYield(b).attempts>0)) return hints[state.lang].inventory
  if (state.coins>=cost) return a.buy
  return state.coins+saleValue(state)>=cost ? a.sell : a.empty
}
const solarRecipe = recipes.find(recipe => recipe.result === 'solar_strawberry')!
const hints = {
  ru: {
    harvest: 'Нажмите на созревший редис, чтобы собрать урожай.',
    inventory: 'Откройте инвентарь и извлеките семена из части урожая.',
    seedPlant: 'Нажмите пустую грядку и посадите полученное семя из запаса.',
    sell: 'Откройте рынок и продайте урожай. Часть плодов можно оставить на семена.',
    cross: 'В инвентаре извлеките семена из опылённого урожая клубники.',
    regrow: 'Клубника растёт снова после сбора, пока у неё остаются сборы.',
    saveFor: (name:string, price:number) => `Собирайте и продавайте урожай. ${name} стоит ${price} ◈.`,
    strawberry: 'Нажмите свободную грядку и выберите клубнику.',
    sunflower: 'Посадите подсолнечник на грядке сбоку от клубники.',
    hybrid: 'Нажмите пустую грядку и выберите семя солнечной клубники.',
    replace: (name:string) => `Освободите грядку и посадите «${name}».`,
    move: 'В карточке растения выберите перемещение и разместите клубнику и подсолнечник на соседних по стороне грядках.',
    breed: 'Соберите клубнику, опылённую подсолнечником.',
    explore: 'Выберите следующий опыт или обустройте уголок сада.',
    expand: 'Все виды изучены. Откройте оставшиеся грядки.',
    complete: 'Зелёный остров освоен. Следующие цели — в журнале.'
  },
  en: {
    harvest: 'Tap a ripe radish to collect its harvest.',
    inventory: 'Open the inventory and extract seeds from some harvest.',
    seedPlant: 'Tap an empty bed and plant a seed from your stock.',
    sell: 'Open the market and sell your harvest. You can keep some fruit for seeds.',
    cross: 'Extract seeds from pollinated strawberries in the inventory.',
    regrow: 'Strawberries regrow after harvest while harvests remain.',
    saveFor: (name:string, price:number) => `Harvest and sell crops. ${name} costs ${price} ◈.`,
    strawberry: 'Tap an empty bed and choose a strawberry seed.',
    sunflower: 'Plant a sunflower beside the strawberry.',
    hybrid: 'Tap an empty bed and choose your sunberry seed.',
    replace: (name:string) => `Clear a bed and plant ${name}.`,
    move: 'Choose Move on a plant card and place the strawberry and sunflower in beds that share a side.',
    breed: 'Harvest a strawberry pollinated by a sunflower.',
    explore: 'Choose another experiment or create a garden corner.',
    expand: 'Every species studied. Open the remaining beds.',
    complete: 'Green Island is complete. Find your next goals in the Journal.'
  }
} as const

export function gardenHint(state:GameState):string {
  const text = hints[state.lang]
  if (!state.sold && state.basket.length) return text.sell
  if (!state.firstExtraction && state.basket.some(b=>b.profile && extractionYield(b).seeds>0)) return text.inventory
  if (!state.firstSeedPlanting && (Object.values(state.seeds).some(Boolean) || state.variants.length)) return text.seedPlant
  if (!state.sold) return text.harvest
  if (state.planted.includes('solar_strawberry')) {
    const ru=state.lang==='ru'
    if (state.planted.length < speciesIds.length) return text.explore
    if (state.plots.length===plotCount && state.plots.every(p=>p.open)) return ru?'Нажмите на мост, чтобы узнать условия восстановления.':'Tap the bridge to see its restoration requirements.'
    return state.plots.slice(0,plotCount).every(plot => plot.open) ? text.complete : text.expand
  }
  const revealed = state.revealed.includes('solar_strawberry')
  if (!revealed && state.basket.some(b=>b.pollination?.result==='solar_strawberry' && extractionYield(b).attempts>0)) return text.cross
  if (!revealed) {
    const progress=researchStatus(state,'solar_strawberry').progress
    if (!progress.unlocked) return state.lang==='ru'
      ? `Для первого гибрида изучите ${progress.current.species}/${progress.required.species} природных видов и откройте ${progress.current.plots}/${progress.required.plots} грядок. Подробности в «Генетика → Рецепты».`
      : `For the first hybrid, study ${progress.current.species}/${progress.required.species} natural species and open ${progress.current.plots}/${progress.required.plots} beds. See Genetics → Recipes for details.`
  }
  const has=(species:string)=>state.plots.some(p=>p.plant?.lives && p.plant.species===species)
  const seed = revealed ? 'solar_strawberry' : !has('strawberry') ? 'strawberry' :
    !has('sunflower') ? 'sunflower' : null
  if (!seed) {
    return state.plots.some((_,plot) => isRecipeActive(state,plot,solarRecipe))
      ? text.breed : text.move
  }
  const info = speciesInfo[seed]
  const name = state.lang === 'ru' ? info.nameRu : info.nameEn
  if (state.nursery.some(p=>p.species===seed)) return name+' · '+alpha[state.lang].nursery
  if (!state.seeds[seed] && info.seedPrice !== null && state.coins < info.seedPrice) return text.saveFor(name,info.seedPrice)+' (−'+(info.seedPrice-state.coins)+' ◈)'
  if (!state.plots.some(plot => plot.open && !plot.plant)) {
    if (state.plots.some(plot=>plot.plant?.lives===0)) return state.lang==='ru'?'Нажмите на погибшее растение, чтобы очистить грядку.':'Tap a withered plant to clear its bed.'
    if (canReplace(state)) return text.replace(name)
    return alpha[state.lang].occupied
  }
  if (seed === 'strawberry') return text.strawberry
  return seed === 'sunflower' ? text.sunflower+' '+text.regrow : text.hybrid
}

export interface TutorialStep {
  id:string
  text:string
  target:'market'|'inventory'|'research-batch'|'open-genetics-recipes'|'open-genetics-experiments'|'evolution'|'helper'|'islands'|'decor'|'none'
  action:boolean
  plot?:number
  donor?:number
  selector?:string
  batch?:number
}

export function tutorialStep(state:GameState,surface='garden',selected:number|null=null):TutorialStep|null {
  if (state.tutorialSkipped) return null
  const ru=state.lang==='ru'
  const say=(id:string,textRu:string,textEn:string,options:Partial<Pick<TutorialStep,'target'|'action'|'plot'|'donor'|'selector'|'batch'>>={}):TutorialStep =>
    ({id,text:ru?textRu:textEn,target:'none',action:true,...options})
  const unseen=(...options:(TutorialStep|false|undefined)[]) => options.find(step=>step && !state.tutorialSeen.includes(step.id)) || null
  const indices=plotIndices(state.activeIsland)
  const find=(condition:(plot:GameState['plots'][number])=>boolean)=>indices.find(i=>state.plots[i] && condition(state.plots[i]))
  const empty=find(plot=>plot.open&&!plot.plant)
  const dead=find(plot=>plot.plant?.lives===0)
  const active=find(plot=>!!plot.plant?.lives)
  const ready=find(plot=>!!plot.plant?.lives && plot.plant.readySince!==null)
  const selectedPlot=selected===null?null:state.plots[selected]
  const solar=researchStatus(state,'solar_strawberry')
  const studied=state.planted.includes('solar_strawberry')
  const firstSale=!state.sold && marketFruitSalePlan(state).length>0
  const extraction=state.basket.find(batch=>!batch.pollination && extractionYield(batch).seeds>0)
  const stock=allSeedPacks(state).find(pack=>availableStock(state,pack.species,pack)>0)
  const hasRadish=state.seeds.radish>0 || state.variants.some(pack=>pack.species==='radish')
  const closed=indices.find(index=>!state.plots[index]?.open && adjacent(index).some(i=>state.plots[i]?.open))
  const cost=expansionCost(state)
  const replant=state.firstExtraction && !studied && !state.tutorialSeen.includes('planted-extracted-stock') && !!stock
  const seedSelector='[data-action="seed"][data-profile]'
  const canShowHybrid=state.activeIsland==='green' && !studied
  const firstPlant=!state.firstHarvest && !state.planted.length && active===undefined && hasRadish
  const nextPlant=state.sold && !state.firstExtraction && !extraction && active===undefined && hasRadish
  const stage=(phase:string)=>solar.stage===phase && canShowHybrid

  if (surface==='plant') return unseen(
    stage('seed') && say('hybrid-seed','Посадите семя Солнечной клубники.','Plant your Sunberry seed.',{selector:seedSelector+'[data-seed="solar_strawberry"]'}),
    (firstPlant||nextPlant) && say(firstPlant?'first-plant':'second-plant','Выберите редис из запаса.','Choose a radish seed from your stock.',{selector:seedSelector+'[data-seed="radish"]'}),
    replant && say('plant-stock','Посадите семя из пополненного запаса.','Plant a seed from your replenished stock.',{selector:seedSelector}))
  if (surface==='market') return unseen(
    firstSale && say('first-sale','Выберите партию и продайте часть урожая. Остальное пригодится для семян.','Choose a batch and sell part of your harvest. Keep the rest for seeds.',
      {selector:'[data-action="stage04-product"]'}),
    state.sold && state.basket.some(batch=>Math.abs(marketQuote(state,batch.species,'fruit').pricePercent-100)>=8) &&
      say('low-price','Котировка изменилась. Сравните цену продажи с наградой за заказ.','The quote changed. Compare the sale value with the order reward.',{selector:'[data-action="stage04-demand"]'}))
  if (surface==='orders') return unseen(state.orders.length>0 && !state.ordersCompleted &&
    say('order','Сравните выплату по заказу и обычную продажу.','Compare the order reward with an ordinary sale.',{selector:'[data-action="stage04-order"]'}))
  if (surface==='inventory') return unseen(
    stage('fruit') && say('pollinated-fruit','Извлеките семена из опылённой клубники.','Extract seeds from the pollinated strawberries.',
      {selector:`[data-action="inventory-extract"][data-id="${solar.batchId}"],[data-action="inventory-detail"][data-key="h${solar.batchId}"]`}),
    state.sold && !state.firstExtraction && !!extraction && say('extract','Из оставшегося урожая можно получить семена.','Extract seeds from the remaining harvest.',
      {selector:`[data-action="inventory-extract"][data-id="${extraction.id}"],[data-action="inventory-detail"][data-key="h${extraction.id}"]`}))
  if (surface==='build') return unseen(
    selected!==null && !!selectedPlot && !selectedPlot.open && adjacent(selected).some(index=>state.plots[index]?.open) && state.sold && say('expansion','Проверьте цену расчистки и освободите место для новых посадок.','Check the clearing cost and make room for more plants.',{selector:'[data-action="clear"]'}),
    !!selectedPlot?.open && selectedPlot.level===1 && state.sold && say('bed-upgraded','Улучшенная грядка ускоряет рост и помогает выполнить требования рецептов.','Upgrading a bed speeds up growth and helps meet recipe requirements.',{selector:'[data-action="upgrade"]'}))
  if (surface==='plot') return unseen(
    selectedPlot?.plant?.lives===0 && !state.sold && say('cleanup','Уберите засохшее растение, чтобы освободить грядку.','Clear the withered plant to free the bed.',{selector:'[data-action="cleanup"]'}),
    state.helperLevel>0 && !state.plots.some(plot=>plot.policy && plot.policy.mode!=='manual') &&
      say('assignment','Откройте настройки автоматизации и назначьте грядку Листику.','Open the automation settings and assign the bed to Leafy.',{selector:'[data-plot-details] summary'}))
  if (surface==='recipes') return unseen(
    stage('tier') && say('recipe-requirements',
      `Тир II: изученные природные виды ${solar.progress.current.species}/${solar.progress.required.species}, открытые грядки ${solar.progress.current.plots}/${solar.progress.required.plots}.`,
      `Tier II: studied natural species ${solar.progress.current.species}/${solar.progress.required.species}, open beds ${solar.progress.current.plots}/${solar.progress.required.plots}.`),
    stage('layout') && say('recipe-layout','Клубника — мать, подсолнечник — донор. Посадите их на грядках с общей стороной.','Place strawberry as the mother and sunflower as the donor in beds that share an edge.'),
    stage('fruit') && say('pollinated-fruit','Откройте опылённую партию и извлеките семена.','Open the pollinated batch and extract its seeds.',{selector:'[data-action="research-batch"]'}))
  if (surface==='experiments') return unseen(state.greenhouseLevel>=2 && !state.crosses.length &&
    say('greenhouse','Выберите два живых экземпляра одного вида. Тир относится к виду, редкость — к экземпляру.','Choose two living specimens of one species. Tier belongs to the species and rarity to the specimen.'))
  if (surface==='evolution') return unseen(
    state.passive.beds.length>0 && !state.passive.beds.some(bed=>bed.assignment) &&
      say('afk','Выберите производственную грядку и назначьте семена из запаса.','Choose a nursery bed and assign seeds from stock.',{selector:'[data-action="stage04-nursery-configure"]'}),
    productionCount(state)+seedProductionCount(state)>0 &&
      say('nursery-storage','Заберите продукцию питомника из хранилища.','Collect nursery produce from storage.',{selector:'[data-action="stage04-collect"]'}))
  if (surface==='helper') return unseen(
    state.helperLevel>=evolution.helperReplantLevel && say('replant','Пересадка использует заданный профиль и учитывает защиту и резерв семян.','Replanting uses the selected profile and respects seed protection and reserves.',{selector:'[data-setting="replant"]'}),
    state.helperLevel===2 && say('helper-cleanup','Теперь Листик может убирать засохшие растения.','Leafy can now clear withered plants.',{selector:'[data-setting="cleanup"]'}),
    state.sold && state.helperLevel===0 && say('hire-helper','Листик собирает созревший урожай с назначенных грядок.','Leafy harvests ripe crops from assigned beds.',{selector:'[data-action="upgrade-helper"]'}))
  if (surface==='islands') return unseen(
    bridgeIssue(state)===null && say('bridge','Все условия выполнены. Откройте сведения о мосте и восстановите его.','All requirements are met. Open the bridge details and restore it.'),
    state.activeIsland==='green' && state.development.leaves>=developmentUpgrades.soil.cost && !state.development.purchased.length &&
      say('island-development','Листики можно потратить на постоянные улучшения. Откройте дерево развития.','Spend leaves on permanent upgrades in the development tree.',{selector:'[data-page="development"]'}),
    state.activeIsland==='green' && state.plots.length===plotCount && decorUnlocked(state) && harmony(state,'green')<evolution.bridge.harmony &&
      say('island-decor','Живые виды, декор и сооружения повышают гармонию. Откройте её разбивку.','Living species, decorations and structures add harmony. Open the breakdown.',{selector:'[data-page="harmony"]'}),
    state.sold && state.activeIsland==='green' && state.plots.length===plotCount && say('island-goal','В обзоре показана ближайшая цель сада.','The overview shows your next garden goal.',{action:false}))
  if (surface!=='garden' || state.activeIsland!=='green') return null

  const mother=solar.activePlots.find(index=>state.plots[index]?.plant?.readySince!=null) ?? solar.activePlots[0]
  const donor=mother===undefined?undefined:adjacent(mother).find(i=>state.plots[i]?.plant?.species==='sunflower' && !!state.plots[i].plant?.lives)
  const strawberry=find(plot=>plot.plant?.species==='strawberry' && !!plot.plant.lives)
  const sunflower=find(plot=>plot.plant?.species==='sunflower' && !!plot.plant.lives)
  const harvestOptions=ready!==undefined && basketCount(state)>=basketCapacity(state)
    ? say('first-harvest','Корзина заполнена. Освободите место для урожая.','The basket is full. Make room for your harvest.',{target:'inventory'})
    : say('first-harvest',ready===undefined?'Редис растёт. Когда он созреет, соберём урожай.':'Соберите созревший урожай.',
      ready===undefined?'The radish is growing. Harvest it when it ripens.':'Harvest the ripe crop.',{plot:ready})
  return unseen(
    firstPlant && say('first-plant','Посадим редис. Выберите пустую грядку.','Let’s plant a radish. Choose an empty bed.',{plot:empty}),
    active!==undefined && !state.firstHarvest && harvestOptions,
    dead!==undefined && state.firstHarvest && !state.sold &&
      say('cleanup','После последнего сбора растение засохло. Нажмите на него, чтобы освободить грядку.','The plant withered after its last harvest. Tap it to clear the bed.',{plot:dead}),
    firstSale && say('first-sale','Откройте рынок и продайте часть урожая.','Open the market and sell part of your harvest.',{target:'market'}),
    stage('fruit') && say('pollinated-fruit','Извлеките семена из опылённой партии клубники.','Extract seeds from the pollinated strawberry batch.',{target:'research-batch',batch:solar.batchId}),
    stage('seed') && say('hybrid-seed','Посадите семя Солнечной клубники на свободной грядке.','Plant your Sunberry seed in an empty bed.',{plot:empty}),
    stage('active') && say('pollination','Соберите клубнику, когда она созреет. Её опылит подсолнечник.','Harvest the strawberry when it ripens. The sunflower pollinates it.',{plot:mother,donor}),
    stage('layout') && strawberry!==undefined && sunflower!==undefined &&
      say('neighbor-layout','Переместите растения на грядки с общей стороной. Диагональ не подходит.','Move the plants to beds with a shared edge. A diagonal does not count.',{plot:strawberry,donor:sunflower}),
    state.sold && !state.firstExtraction && !!extraction && say('extract','Получите семена из оставшегося урожая.','Extract seeds from the remaining harvest.',{target:'inventory'}),
    nextPlant && say('second-plant','Посадите оставшееся семя редиса. Из нового урожая можно получить семена.','Plant your remaining radish seed. The next harvest can provide seeds.',{plot:empty}),
    state.sold && !state.firstExtraction && !extraction && active!==undefined &&
      say('second-harvest','Соберите урожай, когда он созреет, и извлеките семена.','Harvest the crop when ripe and extract its seeds.',{plot:ready}),
    replant && empty!==undefined && say('plant-stock','Посадите семена из пополненного запаса.','Plant seeds from your replenished stock.',{plot:empty}),
    state.sold && !state.firstExtraction && active===undefined && !extraction && !hasRadish && !studied &&
      say('recover-garden',recoveryHint(state),recoveryHint(state),{action:false}),
    canShowHybrid && state.sold && closed!==undefined && cost!==null && state.coins>=cost && solar.stage==='tier' &&
      say('expansion','Нажмите соседний закрытый участок, чтобы расчистить его.','Tap an adjacent closed plot to clear it.',{plot:closed}),
    state.sold && canShowHybrid && say('research','Откройте рецепт Солнечной клубники и проверьте условия.','Open the Sunberry recipe and check its requirements.',{target:'open-genetics-recipes'}),
    bridgeIssue(state)===null && say('bridge','Мост готов к восстановлению. Откройте вкладку «Остров».','The bridge is ready to repair. Open the Island tab.',{target:'islands'}))
}
