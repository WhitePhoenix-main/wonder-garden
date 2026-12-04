import { autoSellOffer, evolution, market, speciesIds, speciesInfo } from '../../game/config'
import { profileKey, stockCount, common } from '../../game/genetics'
import { marketQuote } from '../../game/market'
import type { BulkItem, Command, GameState, MarketKind, Species } from '../../game/model'
import { specialOrderLeaves } from '../../game/development'
import { leafIcon } from './development'
import { orderQuote, orderReservations } from '../../game/orders'
import { harvestUnitValue, harvestSaleValue, seedPackSaleValue, seedSaleValue } from '../../game/pricing'
import { seedUnlocked } from '../../game/queries'
import { allSeedPacks, protectedHarvest } from '../../game/stock-policy'
import { marketFruitSalePlan, marketSeedStock, seedPurchaseLimit, seedSaleIssue } from '../../game/trade'
import { uiIcon } from '../art'
import { describe, portrait } from '../specimens'
import { plantName } from '../strings'
import { evolutionPanel } from './evolution'
import { stageButton as button } from './stage03'

export interface MarketView {
  tab:MarketKind|'orders'
  buying:boolean
  item:Species|null
  lot:string|null
  amount:number
  detail:'item'|'demand'|null
  order:number|null
}

export const initialMarketView=():MarketView=>({tab:'fruit',buying:true,item:null,lot:null,amount:1,detail:null,order:null})

const copy={
  ru:{fruit:'Урожай',seed:'Семена',orders:'Заказы',buy:'Купить',sell:'Продать',goods:'Товар',available:'Доступно',owned:'У вас',
    price:'Цена за шт.',demand:'Спрос',noGoods:'В этой вкладке пока нет товаров.',quickSale:'Быстрая продажа',marketOverview:'Обзор рынка',
    shift:'Смена спроса через',ready:'Готово заказов',stall:'Торговая лавка',upgrade:'Улучшить',lot:'Партия',pollinated:'Опылено',
    ordinary:'Без опыления',quantity:'Количество',all:'Все',pay:'К оплате',owe:'К получению',supply:'Влияние поставок',quote:'Котировка',
    goTo:'К товару',notStarted:'Спрос начнёт меняться после первой продажи.',noOrders:'Пока нет заказов',locked:'Недоступно',
    soldItems:'Будет продано',keptItems:'Останется',reserve:'Резерв заказа',breed:'Для селекции',protected:'Защищено',retained:'Сохранено',
    reserveOn:'Резерв заказов включён',reserveOff:'Резерв заказов выключен',noStock:'Нет доступного запаса',reserveAtFour:'Автоматический резерв заказов с IV уровня лавки',
    manualReserve:'Резерв семян',save:'Сохранить',order:'Заказ'},
  en:{fruit:'Harvest',seed:'Seeds',orders:'Orders',buy:'Buy',sell:'Sell',goods:'Item',available:'Available',owned:'In stock',
    price:'Unit price',demand:'Demand',noGoods:'There are no items in this tab yet.',quickSale:'Quick sale',marketOverview:'Market overview',
    shift:'Demand changes in',ready:'Orders ready',stall:'Market stall',upgrade:'Upgrade',lot:'Lot',pollinated:'Pollinated',
    ordinary:'Unpollinated',quantity:'Quantity',all:'All',pay:'To pay',owe:'Proceeds',supply:'Supply effect',quote:'Quote',
    goTo:'View item',notStarted:'Demand starts changing after the first sale.',noOrders:'No orders yet',locked:'Unavailable',
    soldItems:'Will sell',keptItems:'Will remain',reserve:'Order reserve',breed:'For breeding',protected:'Protected',retained:'Retained',
    reserveOn:'Order reserve enabled',reserveOff:'Order reserve disabled',noStock:'No available stock',reserveAtFour:'Automatic order reserves unlock at stall level IV',
    manualReserve:'Seed reserve',save:'Save',order:'Order'}
}

export function formatted(state:Pick<GameState,'lang'>,value:number) {
  return value.toLocaleString(state.lang,{maximumFractionDigits:2})
}
export function coins(state:Pick<GameState,'lang'>,value:number|string) {
  return `<span class="wg04-coins">${typeof value==='number' ? formatted(state,value) : value}${uiIcon('coin')}</span>`
}
export const romanLevel=(level:number)=>['I','II','III','IV','V'][level-1]
export function clockLabel(seconds:number) {
  const remaining=Math.max(0,Math.ceil(seconds))
  return Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
}

const fruitSaleCounts=(state:GameState)=>new Map(marketFruitSalePlan(state).map(({batch,count})=>[batch.id,count]))

function fruitOffer(state:GameState,species:Species,counts=fruitSaleCounts(state)) {
  const w=copy[state.lang]
  return state.basket.filter(batch=>batch.species===species).map(batch=>({
    key:String(batch.id),
    label:batch.pollination?w.pollinated:w.ordinary,
    total:batch.count,
    available:counts.get(batch.id)??0,
    unit:harvestUnitValue(batch,state),
    totalPrice:(count:number)=>harvestSaleValue(batch,count,state),
    command:(count:number):BulkItem=>({type:'sellHarvest',id:batch.id,count})
  }))
}

function seedOffers(state:GameState,species:Species,buying:boolean) {
  if (buying) {
    const unit=speciesInfo[species].seedPrice
    if (unit===null || !seedUnlocked(state,species)) return []
    return [{key:species,label:copy[state.lang].buy,total:stockCount(state,species,common),available:seedPurchaseLimit(state,species),
      unit,totalPrice:(count:number)=>count*unit,command:(count:number):Command=>({type:'buySeeds',species,count})}]
  }
  const reserves=orderReservations(state).seed
  return allSeedPacks(state).filter(pack=>pack.species===species).map(pack=>{
    const limit=marketSeedStock(state,species,pack,reserves)
    const available=limit && seedSaleIssue(state,species,pack,limit)==='lastProfile' ? limit-1 : limit
    const unit=seedSaleValue(species,pack,state)
    return {key:profileKey(species,pack),label:describe(state.lang,pack),total:pack.count,available,unit,
      totalPrice:(count:number)=>seedPackSaleValue(species,pack,count,state),command:(count:number):BulkItem=>({type:'sellSeeds',species,profile:pack,count})}
  })
}

function offers(state:GameState,view:MarketView,species:Species) {
  return view.tab==='fruit' ? fruitOffer(state,species) : seedOffers(state,species,view.buying)
}

export function selectedOffer(state:GameState,view:MarketView) {
  if (!view.item || view.tab==='orders') return null
  const list=offers(state,view,view.item)
  const offer=view.lot ? list.find(item=>item.key===view.lot) : list.find(item=>item.available>0)??list[0]
  if (!offer) return null
  const count=Math.min(view.amount,offer.available)
  return {offer,count,value:offer.totalPrice(count),list}
}

function productCard(state:GameState,view:MarketView) {
  if (!view.item) return ''
  const w=copy[state.lang]
  const selected=selectedOffer(state,view)
  const heading=`<h2 class="wg04-item-title">${productArt(view.item,view.tab==='seed')}${plantName(state.lang,view.item)}</h2>`
  if (!selected) return heading+`<p>${w.noStock}</p>`
  const {offer,count,value,list}=selected
  const buying=view.tab==='seed' && view.buying
  const lots=buying ? '' : `<h3>${w.lot}</h3><div class="wg04-references">${list.map(item=>
    button('stage04-lot',`<span>${item.label}</span><b>${formatted(state,item.available)} / ${formatted(state,item.total)}</b>${coins(state,item.unit)}`,
      `data-lot="${item.key}" aria-pressed="${offer.key===item.key}" class="wg04-lot"`)).join('')}</div>`
  const reserve=view.tab==='seed' && !buying && state.stallLevel>=3 ? `<label class="wg04-stepper">${w.manualReserve}
    <input type="number" min="0" max="${offer.total}" value="${state.reserves[offer.key]??0}" data-stage04-reserve></label>`
    +button('stage04-save-reserve',w.save) : ''
  return heading+lots+`<p class="wg04-line"><span>${w.price}</span><b>${coins(state,offer.unit)}</b></p>
    <div class="wg04-stepper"><span>${w.quantity}</span><div>
    ${button('stage04-amount','−',`data-amount="${count-1}" aria-label="${w.quantity} −"`,count<=1)}
    <input type="number" inputmode="numeric" min="1" max="${offer.available}" value="${count}" aria-label="${w.quantity}" data-stage04-quantity ${offer.available?'':'disabled'}>
    ${button('stage04-amount','+',`data-amount="${count+1}" aria-label="${w.quantity} +"`,count>=offer.available)}
    ${button('stage04-amount',w.all,`data-amount="${offer.available}"`,!offer.available)}
    </div></div>
    <p class="wg04-total"><span>${buying?w.pay:w.owe}</span>${coins(state,value)}</p>
    ${button('stage04-trade',buying?w.buy:w.sell,`class="wg03-primary" data-lot="${offer.key}" data-amount="${count}" data-value="${value}"`,!count)}
    ${reserve}`
}

function productArt(species:Species,seed:boolean) {
  return seed ? `<span class="wg04-packet">${portrait(species)}</span>` : portrait(species)
}

function productList(state:GameState,view:MarketView) {
  const w=copy[state.lang]
  const buying=view.tab==='seed' && view.buying
  const counts=view.tab==='fruit'?fruitSaleCounts(state):undefined
  const rows=speciesIds.map(species=>({species,offers:counts?fruitOffer(state,species,counts):offers(state,view,species)})).filter(item=>item.offers.length)
  return `<div class="wg04-table-head"><span>${w.goods}</span><span>${buying?w.owned:w.available}</span><span>${w.price}</span>${view.tab==='fruit'?'<span>'+w.demand+'</span>':''}</div>
    <div class="wg04-rows" ${view.tab==='fruit'?'data-harvest':''}>${rows.map(({species,offers:list})=>{
      const available=list.reduce((sum,item)=>sum+(buying?item.total:item.available),0)
      const prices=list.map(item=>item.unit)
      const low=Math.min(...prices), high=Math.max(...prices)
      const quote=marketQuote(state,species,'fruit').demand
      return button('stage04-product',`<span class="wg04-product-name">${productArt(species,view.tab==='seed')}<b>${plantName(state.lang,species)}</b></span>
        <span>${formatted(state,available)}</span>${coins(state,low===high?low:`${formatted(state,low)}–${formatted(state,high)}`)}
        ${view.tab==='fruit'?`<span class="wg04-demand" data-direction="${Math.sign(quote-100)}">${quote>100?'↑ ':quote<100?'↓ ':''}${quote}%</span>`:''}`,
        `class="wg04-product" data-species="${species}" aria-pressed="${view.detail==='item' && view.item===species}"`)
    }).join('') || `<p>${w.noGoods}</p>`}</div>`
}

const buyerLabels={
  ru:{baker:'Пекарь',merchant:'Торговец',florist:'Флорист',alchemist:'Алхимик',botanist:'Ботаник',collector:'Коллекционер'},
  en:{baker:'Baker',merchant:'Merchant',florist:'Florist',alchemist:'Alchemist',botanist:'Botanist',collector:'Collector'}
}

function orderList(state:GameState,view:MarketView) {
  const w=copy[state.lang]
  return state.orders.map(order=>{
    const quote=orderQuote(state,order)
    const leaves=specialOrderLeaves(state,order)
    return button('stage04-order',`<span><strong>${buyerLabels[state.lang][order.buyer]}</strong>${order.requirements.map((requirement,index)=>
      `<small>${requirement.species?plantName(state.lang,requirement.species):w[requirement.kind]} · ${quote.lines[index].available} / ${requirement.count}</small>`).join('')}</span>
      ${coins(state,order.reward)}${leaves?`<span class="development-order">${leafIcon()} +${leaves}</span>`:''}`,`class="wg04-order" data-id="${order.id}" aria-pressed="${view.order===order.id}"`)
  }).join('')||`<p>${w.noOrders}</p>`
}

function summary(state:GameState,view:MarketView) {
  const w=copy[state.lang]
  const ready=state.orders.filter(order=>orderQuote(state,order).complete).length
  const candidates=speciesIds.filter(id=>state.planted.includes(id)||state.basket.some(batch=>batch.species===id))
  const featured=candidates.reduce<Species|undefined>((best,id)=>!best || marketQuote(state,id,'fruit').demand>marketQuote(state,best,'fruit').demand?id:best,undefined)
  const featuredQuote=featured?marketQuote(state,featured,'fruit'):null
  const time=clockLabel(state.market.remaining+(market.demandPeriodTicks-1-state.market.tick%market.demandPeriodTicks)*market.tickSeconds)
  if (view.detail==='demand' && view.item) {
    const quote=marketQuote(state,view.item,'fruit')
    const prices=fruitOffer(state,view.item).map(offer=>offer.unit)
    const price=prices.length ? prices.map(value=>formatted(state,value)).filter((value,i,all)=>all.indexOf(value)===i).join(' / ') : '—'
    return `<h2>${w.demand} · ${plantName(state.lang,view.item)}</h2><p>${w.shift} ${time}</p>
      <dl class="wg04-data"><dt>${w.demand}</dt><dd>${quote.demand}%</dd><dt>${w.supply}</dt><dd>−${quote.pressure} ${state.lang==='ru'?'п. п.':'pp'}</dd>
      <dt>${w.quote}</dt><dd>${quote.pricePercent}%</dd><dt>${w.price}</dt><dd>${coins(state,price)}</dd></dl>
      ${button('stage04-product',w.goTo,`data-species="${view.item}"`)}`
  }
  return `<div class="wg04-summary">${featured&&featuredQuote&&state.sold?
    button('stage04-demand',`<span class="wg04-feature">${portrait(featured)}<span><strong>${w.demand} · ${plantName(state.lang,featured)}</strong><small>${w.shift} ${time}</small></span><b>${featuredQuote.demand}%</b></span>`,
      `class="wg04-summary-button" data-species="${featured}"`):`<p class="wg04-card">${w.notStarted}</p>`}
    ${button('market-product',uiIcon('journal')+`<span>${w.orders} · ${w.ready}: ${ready}</span>`,'class="wg04-summary-button" data-kind="orders"')}
    <div class="wg04-card wg04-stall">${uiIcon('market')}<strong>${w.stall} ${romanLevel(state.stallLevel)}</strong>
    ${button('stage04-stall',w.upgrade)}${state.sold?button('helper',state.lang==='ru'?'Автоматизация':'Automation'):''}</div></div>`
}

export function stage04Market(state:GameState,view:MarketView) {
  const w=copy[state.lang]
  const orderActive=view.tab==='orders' && view.order!==null && state.orders.some(order=>order.id===view.order)
  const detail=orderActive || view.tab!=='orders' && view.detail!==null
  return `<div class="wg04-panes" data-stage-scroll="market-body" ${detail?'data-detail':''}>
    <section class="wg04-panel wg04-master" data-stage-scroll="market-list">
      <div class="wg04-tabs">${(['fruit','seed','orders'] as const).map(tab=>button('market-product',w[tab],
        `data-kind="${tab}" aria-pressed="${view.tab===tab}"`)).join('')}</div>
      ${view.tab==='seed'?`<div class="wg04-tabs wg04-seed-tabs">${button('stage04-seed-mode',w.buy,`data-buy="true" aria-pressed="${view.buying}"`)}
      ${button('stage04-seed-mode',w.sell,`data-buy="false" aria-pressed="${!view.buying}"`)}</div>`:''}
      ${view.tab==='orders'?`<div class="wg04-order-list">${orderList(state,view)}</div>`:productList(state,view)}
      ${view.tab==='fruit'?button('stage04-quick',w.quickSale,'class="wg04-bottom"',!marketFruitSalePlan(state).length):''}
    </section>
    <section class="wg04-panel wg04-side" data-stage-scroll="market-side">
      ${detail?button('stage04-market-back','‹ '+w.marketOverview,'class="wg04-back"'):''}
      ${orderActive?evolutionPanel(state,'orders',view.order!):view.tab!=='orders'&&view.detail==='item'?productCard(state,view):summary(state,view)}
    </section></div>`
}

export function quickSalePreview(state:GameState) {
  const plan=marketFruitSalePlan(state)
  const counts=new Map(plan.map(({batch,count})=>[batch.id,count]))
  const reserves=orderReservations(state).fruit
  const w=copy[state.lang]
  const sold=new Map<Species,{count:number;value:number}>()
  const kept=new Map<string,{species:Species;count:number;reason:string}>()
  const keep=(species:Species,count:number,reason:string)=>{
    if (!count) return
    const key=species+':'+reason
    kept.set(key,{species,reason,count:count+(kept.get(key)?.count??0)})
  }
  for (const batch of state.basket) {
    const count=counts.get(batch.id)??0
    if (count) {
      const current=sold.get(batch.species)??{count:0,value:0}
      sold.set(batch.species,{count:current.count+count,value:current.value+harvestSaleValue(batch,count,state)})
    }
    const reserved=Math.min(batch.count-count,reserves.get(batch.id)??0)
    keep(batch.species,reserved,w.reserve)
    keep(batch.species,batch.count-count-reserved,protectedHarvest(state,batch)?w.protected:
      batch.lots.some(lot=>lot.crossPending || lot.origin?.mode==='breeding')?w.breed:w.retained)
  }
  const value=[...sold.values()].reduce((sum,item)=>sum+item.value,0)
  return {sold,kept,value,key:plan.map(({batch,count})=>batch.id+':'+count).join(',')}
}

export function quickSaleDialog(state:GameState) {
  const w=copy[state.lang]
  const {sold,kept,value,key}=quickSalePreview(state)
  const product=(species:Species,count:number)=>`<span>${portrait(species)}${plantName(state.lang,species)}</span><b>×${formatted(state,count)}</b>`
  return {
    title:w.quickSale,
    body:`<div class="wg04-compare"><section class="wg04-card"><h3>${w.soldItems}</h3>
      ${[...sold].map(([species,item])=>`<p class="wg04-line">${product(species,item.count)}${coins(state,item.value)}</p>`).join('')||`<p>${w.noStock}</p>`}</section>
      <section class="wg04-card"><h3>${w.keptItems}</h3>${[...kept.values()].map(item=>
        `<p class="wg04-line">${product(item.species,item.count)}<small>${item.reason}</small></p>`).join('')}
      <p>${state.trading.reserveOrders?w.reserveOn:state.stallLevel>=4?w.reserveOff:w.reserveAtFour}</p>
      ${state.stallLevel>=4?button('trading-toggle',state.trading.reserveOrders?w.reserveOn:w.reserveOff,
        `data-setting="reserveOrders" aria-pressed="${state.trading.reserveOrders}"`):''}</section></div>
      <p class="wg04-total"><b>${w.owe}</b>${coins(state,value)}</p>`,
    actions:button('stage04-quick-confirm',w.sell,`class="wg03-primary" data-value="${value}" data-plan="${key}"`,!sold.size)
  }
}

export function stallUpgrade(state:GameState) {
  const w=copy[state.lang], ru=state.lang==='ru', level=state.stallLevel
  const next=level+1
  const cost=evolution.stallCosts[level]
  const feature=(rank:number)=>rank===2?(ru?'Автопродажа урожая':'Automatic harvest sales'):
    rank===3?(ru?'Резерв семян и переработка урожая':'Seed reserves and harvest processing'):
    rank===4?(ru?'Автоматический резерв заказов и стратегии продаж':'Automatic order reserves and sale strategies'):''
  const card=(rank:number,upcoming:boolean)=>`<section class="wg04-card${upcoming?' wg04-next':''}">${uiIcon('market')}
    <h3>${ru?'Уровень':'Level'} ${romanLevel(rank)}</h3><p>${w.orders} · ${evolution.orderSlots[rank-1]}</p>${feature(rank)?'<p>'+feature(rank)+'</p>':''}</section>`
  const issue=level===5?'':!state.sold?(ru?'Сначала продайте урожай':'Sell some harvest first'):
    next===2 && state.helperLevel<autoSellOffer.minHelperLevel?(ru?'Сначала наймите Листика':'Hire Leafy first'):
    state.coins<cost?(ru?'Недостаточно монет':'Insufficient coins'):''
  return {title:ru?'Улучшение лавки':'Upgrade stall',body:`<div class="wg04-compare">${card(level,false)}${level<5?card(next,true):''}</div>
    ${level<5?`<p class="wg04-total"><b>${ru?'Стоимость':'Cost'}</b>${coins(state,cost)}</p>`:`<p>${ru?'Максимальный уровень':'Maximum level'}</p>`}${issue?`<p>${issue}</p>`:''}`,
    actions:level<5?button('stage04-upgrade',w.upgrade,`data-kind="stall" data-level="${next}" class="wg03-primary"`,
      !!issue):''}
}
