import type { GameState, Species } from '../../game/model'
import { specialOrderLeaves } from '../../game/development'
import { leafIcon } from './development'
import { crossing, evolution, isHybrid, speciesInfo } from '../../game/config'
import { isBusy, orderQuote } from '../../game/evolution'
import { availableTraits, plantStats, traits } from '../../game/genetics'
import { canClone, freeGreenhouseSlots, greenhouseTime } from '../../game/greenhouse'
import { negatives, rarities } from '../../game/model'
import { describe, field, portrait } from '../specimens'
import { plantName } from '../strings'
import { marketWords } from './market'
import { uiIcon } from '../art'
import { mysteryPortrait, plantMetrics, tierBadge } from './stage03'

const words = {
  ru: { title:'Развитие сада', greenhouse:'Селекционная теплица', level:'Уровень', improve:'Улучшить', parents:'Выберите два растения одного вида в питомнике', selected:'Выбрано', cross:'Начать эксперимент', waiting:'Осталось', collect:'Получить семя', island:'Территория', green:'Зелёный остров', valley:'Цветочная долина', bridge:'Восстановить мост', orders:'Заказы', complete:'Выполнить', decline:'Отказаться', empty:'Пока нет заказов', reward:'Награда', nursery:'Питомник', seconds:'с' },
  en: { title:'Garden development', greenhouse:'Breeding greenhouse', level:'Level', improve:'Upgrade', parents:'Choose two plants of the same species in the nursery', selected:'Selected', cross:'Start experiment', waiting:'Remaining', collect:'Collect seed', island:'Territory', green:'Green Island', valley:'Flower Valley', bridge:'Restore bridge', orders:'Orders', complete:'Complete', decline:'Decline', empty:'No orders yet', reward:'Reward', nursery:'Nursery', seconds:'s' }
}
const button = (action:string, label:string, attrs='', disabled=false) =>
  `<button type="button" data-action="${action}" ${attrs} ${disabled?'disabled':''}>${label}</button>`
export const evolutionErrors:Record<GameState['lang'],Record<string,string>>={
  ru:{greenhouseLocked:'Сначала улучшите теплицу.',bridgeProgress:'Условия восстановления моста ещё не выполнены.',
    noLeaves:'Не хватает листиков.',developmentPrerequisite:'Сначала откройте предыдущее улучшение.',
    developmentPurchased:'Улучшение уже открыто.',bridgeDevelopment:'Откройте «Новые горизонты».',
    bridgeRestored:'Мост уже восстановлен.',parentsBusy:'Родитель занят в эксперименте.',invalidParents:'Выберите живые экземпляры, подходящие для опыта.',
    researchUnavailable:'Требования рецепта пока не выполнены.',
    sameParent:'Выберите два разных экземпляра.',crossSlotsFull:'Все селекционные слоты заняты.',crossNotReady:'Эксперимент ещё идёт.',
    orderResources:'Не хватает доступных предметов.',protectedItem:'Предмет защищён.',seedReserved:'Семена входят в резерв.',orderReserved:'Часть партии зарезервирована для заказов.',
    lastProfile:'Сохраните последнее семя этого профиля.',stallLocked:'Сначала улучшите торговую лавку.',invalidPolicy:'Проверьте настройки грядки.',
    invalidProfile:'Этот генетический профиль недоступен.',cloneParent:'Нужен живой экземпляр редкости Rare или выше в питомнике.'},
  en:{greenhouseLocked:'Upgrade the greenhouse first.',bridgeProgress:'The bridge requirements are still incomplete.',
    noLeaves:'Not enough leaves.',developmentPrerequisite:'Unlock the prerequisite upgrade first.',
    developmentPurchased:'The upgrade is already unlocked.',bridgeDevelopment:'Unlock New Horizons.',
    bridgeRestored:'The bridge is already restored.',parentsBusy:'A parent is busy in an experiment.',invalidParents:'Choose living specimens that meet the experiment requirements.',
    researchUnavailable:'The recipe requirements are incomplete.',
    sameParent:'Choose two different plants.',crossSlotsFull:'All breeding slots are in use.',crossNotReady:'The experiment is still running.',
    orderResources:'The available items fall short.',protectedItem:'This item is protected.',seedReserved:'These seeds are reserved.',orderReserved:'Part of this lot is reserved for orders.',
    lastProfile:'Keep the last seed of this profile.',stallLocked:'Upgrade the market stall first.',invalidPolicy:'Check the bed settings.',
    invalidProfile:'This genetic profile is unavailable.',cloneParent:'Choose a living nursery plant of Rare rarity or higher.'}
}

function crossResult(state:GameState, cross:GameState['crosses'][number]) {
  const ru=state.lang==='ru'
  const {profile,species}=cross
  if (!profile) return `<p>${ru?'Скрещивание не удалось. Шанс следующей попытки учитывает гарантию.':'Cross unsuccessful. The next attempt uses the guarantee progress.'}</p>`
  const label=field[state.lang]
  const inherited=new Set(cross.parentProfiles.flatMap(p=>[...traits(p),p.minus]))
  const features=[...traits(profile),profile.minus].filter(p=>p!==null)
  const fromParents=features.filter(t=>inherited.has(t)).map(t=>label[t])
  const mutations=features.filter(t=>!inherited.has(t)).map(t=>label[t])
  return `<strong>${describe(state.lang,profile)}</strong> · ${ru?'Семян':'Seeds'} ×1
    <p>${ru?'Унаследовано':'Inherited'} · ${fromParents.join(', ')||'—'}</p>
    <p>${ru?'Новые признаки':'New traits'} · ${mutations.join(', ')||'—'}</p>
    ${plantMetrics(state.lang,species,profile,true)}`
}

export function greenhousePanel(state:GameState,parents:readonly (number|null)[]=[]):[string,string] {
  const w=words[state.lang]
  const ru=state.lang==='ru'
  const name=(id:Species)=>plantName(state.lang,id)
  const level=state.greenhouseLevel
  const slots=freeGreenhouseSlots(state)
  const cloneLabel=ru?'Клонирование генома':'Genome cloning'
  let controls=`<h3>${w.greenhouse} · ${w.level} ${level}</h3>`
  if (level<5) {
    const cost=evolution.greenhouseCosts[level]
    controls+=button('greenhouse-upgrade',w.improve+' · '+cost+' ◈',`data-level="${level+1}"`,!state.revealed.length || state.coins<cost)
  }
  const selected=state.nursery.find(p=>p.id===parents.find(id=>id!==null))
  if (selected && canClone(selected)) {
    const clone=evolution.cloning[speciesInfo[selected.species].generation]
    controls+=level>=3 ? button('clone-start',cloneLabel+' · '+clone.cost+' ◈ · '+clone.seconds+' '+w.seconds,
      `data-id="${selected.id}"`,slots<=0 || state.coins<clone.cost || isBusy(state,selected.id)) : `<p>${cloneLabel} · ${w.level} III</p>`
  }
  controls+=button('storage',uiIcon('greenhouse')+(ru?'Хранилище растений':'Stored plants'))
  const time=greenhouseTime(state)
  const progress=(operation:{startsAt:number;readyAt:number})=>
    `<p>${w.waiting} ${Math.ceil(operation.readyAt-time)} ${w.seconds}</p><progress aria-label="${w.waiting}"
      max="${operation.readyAt-operation.startsAt}" value="${Math.max(0,time-operation.startsAt)}"></progress>`
  const card=(cross:GameState['crosses'][number])=>{
    const known=(isHybrid(cross.species) && state.revealed.includes(cross.species)) || state.planted.includes(cross.species) ||
      cross.quote?.recipeId===crossing.guidedRecipe
    const running=cross.readyAt>time
    const snapshots=cross.quote?.parentSpecies??cross.parents.map(()=>cross.species)
    return `<article class="inventory-card wg03-experiment" data-cross-id="${cross.id}" data-cross-status="${cross.collected?'collected':running?'running':'ready'}">
      <header>${known?portrait(cross.species):mysteryPortrait()}<strong>${known?name(cross.species):ru?'Неизвестный вид':'Unknown species'} · #${cross.id}</strong></header>
      ${tierBadge(state.lang,speciesInfo[cross.species].generation)}
      <p>${snapshots.map((species,i)=>name(species)+(cross.parents[i]?' #'+cross.parents[i]:'')+' · '+describe(state.lang,cross.parentProfiles[i])).join(' × ')}</p>
      ${cross.quote?`<p>${ru?'Шанс успеха':'Success chance'} · ${Math.round(cross.quote.chance*100)}% · ${cross.quote.cost} ◈</p>`:''}
      ${cross.collected?crossResult(state,cross):running
        ? `<img class="wg03-cloche" src="/art/cozy-premium/stage03/research-cloche.png" alt="">${progress(cross)}`
        : `<strong>${ru?'Опыт завершён':'Experiment complete'}</strong>${cross.profile && !known ? '' : crossResult(state,cross)}
          ${button('cross-collect',ru?'Получить результат':'Collect result',`data-id="${cross.id}" class="wg03-primary"`)}`}
      </article>`
  }
  const active=state.crosses.filter(c=>!c.collected)
  const history=state.crosses.filter(c=>c.collected).slice(-20).reverse()
  let results=active.length || state.clones.length ? `<h3>${ru?'Текущие опыты':'Active experiments'}</h3>`+active.map(card).join(''):''
  for (const clone of state.clones) {
    results+=`<article class="inventory-card wg03-experiment"><header>${portrait(clone.species)}<strong>${cloneLabel} · ${name(clone.species)}</strong></header>
      ${clone.readyAt>time ? progress(clone) : `<p>${describe(state.lang,clone.profile)}</p>${button('clone-collect',w.collect,`data-id="${clone.id}" class="wg03-primary"`)}`}</article>`
  }
  results+=`<details data-stage-details="lab-history"><summary>${ru?'История опытов':'Experiment history'}</summary>
    ${history.length ? history.map(card).join('') : `<p>${ru?'История пока пуста':'No completed experiments yet'}</p>`}</details>`
  return [controls,results]
}

export function evolutionPanel(state:GameState, section:'orders'|'stall',selectedOrder?:number) {
  const w=words[state.lang]
  const name=(id:Species)=>plantName(state.lang,id)
  let html=''
  if (section==='stall') {
  html+=`<h3>${marketWords[state.lang].title} · ${w.level} ${state.stallLevel}</h3>`
  if (state.sold) html+=button('helper',state.lang==='ru'?'Листик и автоматизация':'Leafy and automation')
  if(state.stallLevel<5) html+=button('stall-upgrade',w.improve+' · '+evolution.stallCosts[state.stallLevel]+' ◈',`data-level="${state.stallLevel+1}"`)
  return html
  }
  html+=`<h3>${w.orders}</h3>`
  if (state.autoSell && state.orders.length && !state.trading.reserveOrders) {
    const hint=state.lang==='ru'
      ? (state.stallLevel>=4 ? 'В настройках лавки можно сохранять товары для заказов.' : 'Чтобы собрать запас для заказа, приостановите продажу в настройках Листика.')
      : (state.stallLevel>=4 ? 'Reserve order goods in the stall settings.' : 'Pause sales in Leafy’s settings to save goods for an order.')
    html+=`<p class="hint">${hint}</p>`
  }
  if(!state.tutorialSkipped && state.orders.length && !state.ordersCompleted) html+=`<p class="hint">${state.lang==='ru'?'Заказ расходует перечисленные предметы и приносит награду. Защищённые семена сохраняются.':'An order consumes the listed items and pays its reward. Protected seeds stay in your inventory.'}</p>`
  if(!state.orders.length) html+=`<p>${w.empty}</p>`
  const buyers = state.lang==='ru'
    ? {baker:'Кондитер',merchant:'Торговец',florist:'Флорист',alchemist:'Алхимик',botanist:'Ботаник',collector:'Коллекционер'}
    : {baker:'Baker',merchant:'Merchant',florist:'Florist',alchemist:'Alchemist',botanist:'Botanist',collector:'Collector'}
  for(const order of state.orders.filter(item=>selectedOrder===undefined || item.id===selectedOrder)){
    html+=`<article class="inventory-card"><strong>${buyers[order.buyer]}</strong>`
    const quote=orderQuote(state,order)
    for(const [index,req] of order.requirements.entries()){
      const type=req.kind==='fruit' ? (state.lang==='ru'?'Урожай':'Harvest') : (state.lang==='ru'?'Семена':'Seeds')
      const tier=req.tier ? (state.lang==='ru'?'Тир ':'Tier ')+req.tier : ''
      const rarity=req.rarity ? field[state.lang][req.rarity]+(req.kind==='fruit'?(state.lang==='ru'?' или выше':' or higher'):'') : ''
      const trait=req.trait ? field[state.lang][req.trait] : ''
      const clean=req.clean ? (state.lang==='ru'?'Без недостатков':'No flaws') : ''
      html+=`<p>${[type,req.species?name(req.species):'',tier,rarity,trait,clean].filter(Boolean).join(' · ')} · ${quote.lines[index].available}/${req.count}</p>`
      html+=quote.lines[index].items.map(item=>`<p>↳ ${name(item.species)} ${item.profile?describe(state.lang,item.profile):''} ×${item.count}</p>`).join('')
    }
    const comparison=state.lang==='ru'
      ? {market:'Обычная продажа',bonus:'Разница',partial:'Стоимость доступной части заказа'}
      : {market:'Ordinary sale',bonus:'Difference',partial:'Value of available order items'}
    const signed=(value:number)=>(value>0?'+':'')+value
    const leaves=specialOrderLeaves(state,order)
    html+=`<p>${w.reward} · ${order.reward} ◈${leaves?` · <span class="development-order">${leafIcon()} +${leaves}</span>`: ''}</p>`
    if (quote.complete) {
      const rate=quote.marketValue ? ' ('+signed(Math.round(100*quote.bonus/quote.marketValue))+'%)' : ''
      html+=`<p>${comparison.market} · ${quote.marketValue} ◈<br>${comparison.bonus} · ${signed(quote.bonus)} ◈${rate}</p>`
    } else html+=`<p>${comparison.partial} · ${quote.marketValue} ◈</p>`
    html+=`${button('order-complete',w.complete,`data-id="${order.id}"`,!quote.complete)}${button('order-decline',w.decline,`data-id="${order.id}"`)}</article>`
  }
  return html
}
