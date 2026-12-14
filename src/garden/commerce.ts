import './commerce.css'
import { g, t, btn, img, nav, cmd, bar, row, line, tip, title, tab, toggle, ask, issue, name,
  status, rarity, trait, genome, coin, leaves, time, percent, meter, chooseSeed, openRecipe,
  type View, type GameState, type Species, type Profile, type SeedPack, type Plant } from './ui'
import { bud } from './field'
import { saleStatus, productionStatus as fieldStatus } from '../game/automation'
import type { BulkItem, HarvestBatch, OrderRequirement, ProductionAssignment } from '../game/model'

// The selection, filters and quantities belong to the open garden, never to the save.
function emptyStockView() {
  return { focus:'', page:0, selected:new Set<string>(), amounts:new Map<string, number>(),
    search:'', sort:'', favorites:false, tier:'', rank:'', minimum:0, price:0 }
}
function emptyCommerce() {
  return { bag:emptyStockView(), fruit:emptyStockView(), slot:0, plot:-1 }
}
type StockView = ReturnType<typeof emptyStockView>
const views = new WeakMap<GameState,ReturnType<typeof emptyCommerce>>()
function view(s:GameState) {
  if (!views.has(s)) views.set(s,emptyCommerce())
  return views.get(s)!
}

const intro = (pic:string, heading:string, text:string, actions='') => row(pic,heading,text,actions,'countertop')
const fold = (id:string,label:string,contents:string) =>
  `<details data-fold="shop-${id}"><summary>${label}</summary>${contents}</details>`
const countdown=(id:string,n:number)=>'<span data-clock="'+id+'">'+time(n)+'</span>'
const level = (n:number) => ['','I','II','III','IV','V'][n]
const marketTabs = (v:View) => tab(v,[
  ['market',t('Продать','Sell')],['store',t('Купить','Buy')],['orders',t('Заказы','Orders')]
])
const labLink = (v:View) => btn(t('К рецепту','See recipe'),()=>openRecipe(v,'solar_strawberry'),'action teal','recipe')
const quickNotes = (v:View,species:Species) => btn(t('В альманах','Almanac'),()=>{
  v.focus=species; v.go('notes')
},'plain','inspect')
const demand = (s:GameState,id:Species,kind:g.MarketKind) => {
  const {pricePercent,change}=g.marketQuote(s,id,kind)
  return `<b class="quote ${pricePercent>100?'high':pricePercent<100?'low':''}">${pricePercent}%${change>0?' ↑':change<0?' ↓':''}</b>`
}

function basketUpgrade(v:View) {
  const {s}=v, target=s.basketLevel+1, offer=g.basketLevels[target]
  const count=g.basketCount(s), capacity=g.basketCapacity(s)
  return row('basket',t('Корзина','Basket')+' · '+count+'/'+capacity,meter(count,capacity),
    offer&&s.sold ? cmd(v,{type:'upgradeBasket',target},t('До ','To ')+offer.capacity+coin(offer.upgradeCost),undefined,'action gold') : '')
}

function stall(v:View) {
  const {s}=v, target=s.stallLevel+1
  const perks=[
    '', '', t('Автопродажа плодов','Automatic fruit sales'),
    t('Резервы и переработка на семена','Reserves and seed extraction'),
    t('Цены, резерв для заказов, порог редкости','Pricing, order holds and rarity limits'),
    t('Составные заказы','Combined orders')
  ]
  const offer=target<=5 ? line(perks[target],t('Заказов','Orders')+' ×'+g.evolution.orderSlots[target-1]) : t('Высший уровень','Max level')
  const hire=target===2 && !s.helperLevel
  return row('stall',t('Лавка ','Stall ')+level(s.stallLevel),line(offer,hire&&t('Сначала нужен Листик','Hire Leafy first')),
    hire ? nav(v,'helper',t('К Листику','Meet Leafy')) :
    target<=5 ? cmd(v,{type:'upgradeStall',target},t('Улучшить','Upgrade')+coin(g.evolution.stallCosts[target-1])) : '')
}

function market(v:View) {
  const {s}=v
  const plan=g.marketFruitSalePlan(s)
  const total=plan.reduce((sum,{batch,count})=>sum+g.harvestSaleValue(batch,count,s),0)
  const n=plan.reduce((sum,item)=>sum+item.count,0)
  const crops=g.basketCount(s)
  const sensitive=plan.some(({batch})=>batch.profile&&!g.sameProfile(batch.profile,g.common) ||
    batch.lots.some(l=>l.origin?.mode==='seed'||l.origin?.mode==='support'))
  const sell=()=>{
    const signature=(items:typeof plan)=>items.map(p=>p.batch.id+'×'+p.count).join(',')
    if (signature(plan)!==signature(g.marketFruitSalePlan(s))) {v.go('market');v.notify(issue('itemChanged'));return}
    v.run({type:'sellMarketFruit',expectedValue:total},s.sold?'market':'mail')
  }
  const offer = n ? btn(t('Продать','Sell')+coin(total),()=>sensitive?
    ask(v,t('Здесь есть особый урожай. Продать всю указанную партию?','Special crops included. Sell the whole listed batch?'),sell):sell(),
    'action','sellMarketFruit') : nav(v,crops?'fruit':'field',crops?t('Проверить','Check basket'):t('В сад','Garden'))
  const listing=new Map<Species,number>()
  for (const {batch,count} of plan) listing.set(batch.species,(listing.get(batch.species)??0)+count)
  const summary=n ? [...listing].map(([id,count])=>name(id)+' ×'+count).join(', ') :
    crops?t('Проверь защиту, резервы и семенной запас.','Check locks, reserves and seed supplies.'):
    t('Собери зрелые плоды, чтобы начать торговлю.','Harvest ripe crops to start trading.')
  const stock=g.speciesIds.filter(id=>g.seedUnlocked(s,id)||s.planted.includes(id))
  const desired=stock.filter(id=>g.marketQuote(s,id,'fruit').pricePercent>100)
  const quotes=stock.map(id=>{
    const f=g.marketQuote(s,id,'fruit'), p=g.marketQuote(s,id,'seed')
    return row(id,name(id),line(t('Плоды','Fruit')+' '+demand(s,id,'fruit'),t('Семена','Seeds')+' '+demand(s,id,'seed'))+
      '<br>'+line(t('Спрос ','Demand ')+f.demand+'%',t('Насыщение ','Saturation ')+f.saturation+'% / '+p.saturation+'%'))
  }).join('')
  return marketTabs(v)+intro('stall',n?t('К продаже','For sale')+' ×'+n:t('Ждём урожай','Awaiting crops'),summary,offer)+
    (crops>n?tip(t('Останется в корзине ','Left in basket ')+(crops-n)):'')+
    (!s.sold?tip(t('Первая продажа принесёт письмо с семенами.','Your first sale comes with a letter and seeds.')):'')+
    bar(nav(v,'fruit',t('Разобрать урожай','Sort crops')),nav(v,'bag',t('Продать семена','Sell seeds')))+
    (s.sold ? fold('rates',line(t('Цены обновятся через ','Prices update in ')+countdown('market',s.market.remaining),
      desired.length&&t('В цене — ','Premium crops — ')+desired.map(name).join(', ')),
      tip(t('Крупные поставки снижают цену. Она восстановится, когда товар раскупят.','Large deliveries depress prices until buyers use up stock.'))+quotes)+
      (s.autoSell?bar(nav(v,'helper',t('Настроить продажи','Sale rules'))):'')+stall(v)+basketUpgrade(v):'')
}

function store(v:View) {
  const {s}=v
  return marketTabs(v)+intro('seed',t('Семена для сада','Garden seeds'),t('Цена покупки постоянная. Гибриды получают в лаборатории.','Purchase prices are fixed. Breed hybrids in the lab.'),nav(v,'bag',t('Мои семена','My seeds')))+
    g.baseIds.map(id=>{
      const data=g.speciesInfo[id], price=data.seedPrice!, open=g.seedUnlocked(s,id)
      const buy=(count:number)=>cmd(v,{type:'buySeeds',species:id,count},
        (count===1?t('Купить','Buy'):'×'+count)+coin(price*count),undefined,count===1?'action':'action gold',
        count===1?'buy-'+id:'buy-five-'+id)
      return row(id,name(id),open?line(t('В рюкзаке ','In bag ')+s.seeds[id],time(data.cycleSec),
        t('Сборов ','Harvests ')+data.lives):status(s,id),open?buy(1)+(g.seedPurchaseLimit(s,id)>=5?buy(5):''):quickNotes(v,id))
    }).join('')
}

function requirement(r:OrderRequirement) {
  return line(r.kind==='seed'?t('Семена','Seeds'):t('Плоды','Fruit'),r.species&&name(r.species),
    r.tier&&t('Тир ','Tier ')+r.tier,r.rarity&&rarity(r.rarity)+(r.kind==='fruit'?'+':''),
    r.trait&&trait(r.trait),r.clean&&t('Без недостатков','No flaws'))
}

function orders(v:View) {
  const {s}=v
  if (!s.sold||!s.revealed.length) return marketTabs(v)+intro('mail',t('Ждём покупателей','Waiting for buyers'),
    t('Продай урожай и получи первый гибрид.','Sell crops and breed your first hybrid.'),s.sold?labLink(v):nav(v,'market',t('На рынок','Market')))
  const buyers={baker:t('Пекарь','Baker'),merchant:t('Купец','Merchant'),florist:t('Флорист','Florist'),
    alchemist:t('Алхимик','Alchemist'),botanist:t('Ботаник','Botanist'),collector:t('Коллекционер','Collector')}
  const held=s.trading.reserveOrders
  const slots=g.evolution.orderSlots[s.stallLevel-1]
  const offers=s.orders.map(order=>({order,...g.orderQuote(s,order)})).sort((a,b)=>Number(b.complete)-Number(a.complete))
  return marketTabs(v)+intro('mail',t('Доставлено ','Delivered ')+s.ordersCompleted,
    line(s.orders.length<slots&&t('Новый заказ через ','Next order in ')+countdown('orders',s.orderRefreshAt-s.playTime),
      held?t('Резерв для заказов включён','Holding stock for orders'):t('Награда фиксирована','Rewards are fixed')),
    s.stallLevel>=4 ? toggle(v,{type:'setTrading',settings:{...s.trading,reserveOrders:!held}},t('Резерв','Hold'),held,'hold') : '')+
    offers.map(({order,complete,lines,marketValue,bonus})=>{
      const extra=g.specialOrderLeaves(s,order)
      const reward=coin(order.reward)+(extra?' + '+leaves(extra):'')
      const needs=lines.map((l,i)=>`<div class="orderLine">${img(order.requirements[i].species??'basket')}<div>${requirement(order.requirements[i])}
        ${l.items.length?'<div class="delivery">'+l.items.map(item=>name(item.species)+' ×'+item.count+(item.profile?' · '+genome(item.profile):'')).join('<br>')+'</div>':''}</div>
        <b>${l.available}/${l.required}</b></div>`).join('')
      const premium=complete?line(t('На рынке','At market')+' '+coin(marketValue),
        bonus>0?t('Выгода ','Bonus ')+coin(bonus):bonus<0?t('Потеря ','Loss ')+coin(-bonus):t('Та же цена','Same price')):''
      const decline=btn(t('Отказаться','Decline'),()=>ask(v,t('Новый заказ через ','Next order in ')+time(g.evolution.orderCooldown)+'?',
        ()=>v.run({type:'declineOrder',id:order.id},'orders')),'plain','declineOrder')
      return '<div class="shipment deliveryNote">'+title(line(buyers[order.buyer],reward))+needs+
        (premium?tip(premium):'')+bar(complete?cmd(v,{type:'fulfillOrder',id:order.id},t('Доставить','Deliver')):
          nav(v,'field',t('В сад','Garden')),decline)+'</div>'
    }).join('')+stall(v)
}

interface Stock {
  key:string
  species:Species
  count:number
  price:number
  profile:Profile|null
  pack?:SeedPack
  batch?:HarvestBatch
}

function stockFilters(v:View,d:StockView,seeds:boolean) {
  const clean=d.search.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')
  const field=(id:string,label:string,control:string)=>`<label for="stock-${id}">${label}${control}</label>`
  const select=(id:string,label:string,values:string[],selected:string)=>field(id,label,`<select id="stock-${id}">`+
    values.map((value,i)=>`<option value="${i||''}" ${String(i)===selected?'selected':''}>${value}</option>`).join('')+'</select>')
  const minimum=(id:string,label:string,n:number)=>field(id,label,`<input id="stock-${id}" type="number" inputmode="numeric" min="0" value="${n}">`)
  const all=t('Все','All')
  const apply=()=>{
    const read=(id:string)=>document.querySelector<HTMLInputElement>('#stock-'+id)!.value
    Object.assign(d,{search:read('query').trim(),sort:read('sort'),rank:read('rank'),tier:read('tier'),
      minimum:+read('minimum'),price:+read('price'),favorites:seeds&&document.querySelector<HTMLInputElement>('#stock-fav')!.checked,page:0,focus:''})
    d.selected.clear()
    v.go(v.page)
  }
  const filters=field('query',t('Вид или признак','Species or trait'),`<input id="stock-query" type="search" maxlength="64" value="${clean}">`)+
    select('sort',t('Порядок','Sort by'),[t('Обычный','Default'),t('Вид','Species'),t('Цена','Value'),t('Запас','Quantity'),t('Редкость','Rarity'),t('Тир','Tier')],d.sort)+
    select('rank',t('Редкость','Rarity'),[all,...g.rarities.map(rarity)],d.rank)+
    select('tier',t('Тир','Tier'),[all,'I','II','III','IV'],d.tier)+
    minimum('minimum',t('Запас от','Min quantity'),d.minimum)+minimum('price',t('Цена от','Min unit value'),d.price)+
    (seeds?field('fav',t('Избранное','Favourites'),`<input id="stock-fav" type="checkbox" ${d.favorites?'checked':''}>`):'')
  const reset=btn(t('Сбросить','Reset'),()=>{Object.assign(d,emptyStockView());v.go(v.page)},'plain','reset-filter')
  const active=d.search||d.tier||d.minimum||d.price||d.sort||d.rank||d.favorites
  return '<div class="stockSearch">'+fold('filters',t('Поиск и сортировка','Search and sort')+(active?' ✓':''),
    '<div class="stockQuery">'+filters+'</div>'+bar(btn(t('Применить','Apply'),apply,'action','apply-filter'),reset))+(active?reset:'')+'</div>'
}

function reserve(v:View, species:Species,profile?:Profile) {
  const n=v.s.reserves[profile?g.profileKey(species,profile):species]??0
  const label=profile?t('Сорт','Variety'):t('Вид','Species')
  const set=(count:number,text:string)=>cmd(v,{type:'setReserve',species,profile,count},text,undefined,'number')
  return bar('<b>'+label+' · '+n+'</b>',n?set(n-1,'−'):'',set(n+1,'+'),set(n+5,'+5'),n>1?set(0,'0'):'')
}

function profileToggle(v:View,species:Species,p:Profile) {
  const locked=g.protectedProfile(v.s,species,p)
  return cmd(v,{type:'protectProfile',species,profile:g.canonical(p),enabled:!locked},
    locked?img('lock')+t('Снять защиту сорта','Unlock variety'):t('Защитить сорт','Protect variety'),undefined,'action gold')
}

const amount=(d:StockView,item:Stock)=>Math.min(item.count,d.amounts.get(item.key)??(item.pack?1:item.count))

function bundle(v:View,d:StockView,items:Stock[],bulk=false) {
  const {s}=v
  let value=0, yieldCount=0, sellIssue='', extractIssue=false, special=false
  const sale:BulkItem[]=[], extraction:BulkItem[]=[]
  const reserved=g.orderReservations(s)
  for(const item of items) {
    const {species,pack,batch,key}=item, count=amount(d,item)
    special ||= !!item.profile&&!g.sameProfile(item.profile,g.common)
    if(pack) {
      sellIssue ||= g.seedSaleIssue(s,species,pack,count)??''
      if(count>g.marketSeedStock(s,species,pack,reserved.seed)) sellIssue||='orderReserved'
      sale.push({type:'sellSeeds',species,profile:g.canonical(pack),count})
      value+=g.seedPackSaleValue(species,pack,count,s)
      special ||= s.favorites.includes(key)||pack.count===count
    } else if (batch) {
      sellIssue ||= g.harvestSaleIssue(s,batch,count)??''
      const held=count>batch.count-(reserved.fruit.get(batch.id)??0)
      if (held) sellIssue||='orderReserved'
      const seeds=g.extractionYield(batch,count).seeds
      extractIssue ||= held||g.protectedHarvest(s,batch)||!batch.profile||!seeds
      extraction.push({type:'extractSeeds',id:batch.id,count})
      yieldCount+=seeds
      sale.push({type:'sellHarvest',id:batch.id,count})
      value+=g.harvestSaleValue(batch,count,s)
      special ||= batch.lots.some(l=>l.origin?.mode==='breeding')
    }
  }
  const run=(commands:BulkItem[])=>{
    if (bulk) d.selected.clear()
    for (const {key} of items) d.amounts.delete(key)
    v.run({type:'bulk',commands},items[0].pack?'bag':'fruit')
  }
  const tick=s.market.tick
  const sell=()=>{
    if(tick!==s.market.tick) { v.go(items[0].pack?'bag':'fruit'); v.notify(issue('itemChanged')); return }
    run(sale)
  }
  const message=t('Продать выбранный запас за ','Sell the selection for ')+value+t(' монет?',' coins?')
  const saleButton=sellIssue?'<span class="holdText">'+issue(sellIssue)+'</span>':
    btn(t('Продать','Sell')+coin(value),()=>special||bulk?ask(v,message,sell):sell(),'action gold',bulk?'sellMany':items[0].pack?'sellSeeds':'sellHarvest')
  const extract=extraction.length&&!extractIssue?btn(img('seed')+t('Извлечь ','Extract ')+'×'+yieldCount,
    ()=>run(extraction),'action',bulk?'extractMany':'extractSeeds'):''
  return bar(extract,saleButton)
}

function selectedStock(v:View,d:StockView,items:Stock[]) {
  if (!items.length) return ''
  const stats=(p:SeedPack)=>{
    const a=g.plantStats(p.species,p)
    return row(p.species,name(p.species)+' · '+genome(p),line(time(a.growthSec),t('Сборов ','Harvests ')+a.maxLives,
      t('Плодов ','Fruit ')+a.fruits.join('–'),t('Цена ×','Price ×')+Number(a.fruitPriceMultiplier.toFixed(2)),
      t('Неурожай ','Crop failure ')+a.cropFailure+'%',t('Копия ','Copy ')+percent(a.copyChance)))
  }
  const compare=items.length===2&&items.every(i=>i.pack)?items.map(i=>stats(i.pack!)).join(''):''
  const summary=items.map(i=>name(i.species)+' ×'+amount(d,i)).join(', ')
  return '<div class="shipment">'+title(t('Выбрано ','Selected ')+items.length)+tip(summary)+compare+
    bundle(v,d,items,true)+bar(btn(t('Снять выбор','Clear selection'),()=>{d.selected.clear();v.go(v.page)},'plain','clear-selection'))+'</div>'
}

function specimen(v:View,d:StockView,item:Stock) {
  const {s}=v,{species,pack,batch,profile,count,key}=item
  const selected=d.selected.has(key), quantity=amount(d,item)
  const select=btn(selected?t('Выбрано ✓','Selected ✓'):t('Выбрать','Select'),()=>{
    if (selected) d.selected.delete(key)
    else if(d.selected.size<256) d.selected.add(key)
    else v.notify(t('Не больше 256 партий','Up to 256 batches'))
    v.go(v.page)
  },'plain','select-item')
  const set=(n:number,text:string)=>btn(text,()=>{d.amounts.set(key,n);v.go(v.page)},'number','quantity-'+n)
  const adjust=count>1?bar(quantity>1?set(1,'1'):'',quantity>1?set(quantity-1,'−'):'',
    '<b>'+quantity+' / '+count+'</b>',quantity<count?set(quantity+1,'+'):'',quantity<count?set(count,t('Все','All')):''):''
  const actions:string[]=[]
  let details=''
  if(pack) {
    const n=g.availableStock(s,species,pack), favorite=s.favorites.includes(key)
    const free=g.plotIndices(s.activeIsland).filter(plot=>s.plots[plot].open&&!s.plots[plot].plant)
    const targets=free.slice(0,n)
    if(n) actions.push(free.length?btn(t('Посадить','Plant'),()=>chooseSeed(v,pack),'action','plant-'+species):nav(v,'field',t('Освободи грядку','Make room')))
    if(targets.length>1) actions.push(cmd(v,{type:'bulk',commands:targets.map(plot=>({type:'plant',plot,species,stock:g.canonical(pack)}))},
      t('Сразу ×','Sow ×')+targets.length,'field','action teal','sow-all'))
    details=bar(profileToggle(v,species,pack),toggle(v,{type:'favoriteProfile',species,profile:g.canonical(pack),enabled:!favorite},
      t('Избранное','Favourite'),favorite,'favoriteProfile'))+
      (s.stallLevel>=3?fold('reserve',t('Резерв семян','Seed reserves')+' · '+t('доступно ','available ')+n,
        tip(t('Отложенные семена нельзя продать или посеять.','Reserved seeds cannot be planted or sold.'))+reserve(v,species,pack)+reserve(v,species)):'')
  } else if(batch&&profile) {
    const ids=[...new Set(batch.lots.flatMap(l=>l.origin&&Number.isSafeInteger(l.origin.specimen)&&
      (l.origin.protected||s.protectedPlants.includes(l.origin.specimen))?[l.origin.specimen]:[]))]
    details=bar(profileToggle(v,species,profile),...ids.map(id=>btn(t('Снять защиту #','Unlock #')+id,()=>
      ask(v,t('Снять защиту с растения и его урожая?','Unlock this plant and its crops?'),()=>v.run({type:'protectPlant',enabled:false,id},'fruit')),'action gold','unlock-'+id)))
  }
  const growth=profile?g.plantStats(species,profile):null
  const stages='<div class="seedStages">'+['seed','sprout',species==='radish'?'young':bud(species),species].map(pic=>img(pic)).join('')+'</div>'
  return '<div class="shipment">'+row(species,name(species)+' ×'+count,line(profile?genome(profile):t('Старый урожай','Legacy crop'),
    demand(s,species,pack?'seed':'fruit'),'<span class="stockPrice">'+coin(Number(item.price.toFixed(2)))+t(' за шт.',' each')+'</span>'),actions.join(''))+
    adjust+bundle(v,d,[item])+bar(select,quickNotes(v,species))+details+
    fold('stages',t('Стадии роста','Growth stages'),stages+(growth?tip(line(time(growth.growthSec),t('Сборов ','Harvests ')+growth.maxLives,
      t('Плодов ','Fruit ')+growth.fruits.join('–'),t('Семян ','Seeds ')+growth.ownSeeds.join('–'))):''))+'</div>'
}

function inventory(v:View,seeds:boolean) {
  const {s}=v,d=seeds?view(s).bag:view(s).fruit
  const packs=g.allSeedPacks(s)
  const stock:Stock[]=seeds?
    packs.map(pack=>({key:g.profileKey(pack.species,pack),pack,species:pack.species,count:pack.count,profile:pack,price:g.seedSaleValue(pack.species,pack,s)})):
    s.basket.map(batch=>({key:'b'+batch.id,batch,species:batch.species,count:batch.count,profile:batch.profile,price:g.harvestUnitValue(batch,s)}))
  const keys=new Set(stock.map(i=>i.key))
  for (const key of d.selected) if(!keys.has(key)) d.selected.delete(key)
  for (const key of d.amounts.keys()) if(!keys.has(key)) d.amounts.delete(key)
  const tier=(i:Stock)=>g.speciesInfo[i.species].generation+1
  const rank=(i:Stock)=>i.profile?g.rarities.indexOf(i.profile.rarity)+1:0
  const items=stock.filter(i=>(!d.favorites||s.favorites.includes(i.key))&&(!d.tier||+d.tier===tier(i))&&
    (!d.rank||+d.rank===rank(i))&&i.count>=d.minimum&&i.price>=d.price&&
    line(name(i.species),i.profile&&rarity(i.profile.rarity),...g.traits(i.profile??g.common).map(trait),i.profile?.minus&&trait(i.profile.minus))
      .toLocaleLowerCase(s.lang).includes(d.search.toLocaleLowerCase(s.lang)))
  if(!d.sort) items.reverse()
  else items.sort((a,b)=>d.sort==='1'?name(a.species).localeCompare(name(b.species),s.lang):
    d.sort==='2'?b.price-a.price:d.sort==='3'?b.count-a.count:d.sort==='4'?rank(b)-rank(a):tier(b)-tier(a))
  const size=8, pages=Math.ceil(items.length/size)
  d.page=Math.max(0,Math.min(pages-1,d.page))
  const jump=(n:number)=>btn(n>d.page?'›':'‹',()=>{d.page=n;d.focus='';v.go(v.page)},'number','stock-page-'+n,t('Страница ','Page ')+(n+1))
  const pager=pages>1?bar(d.page?jump(d.page-1):'',(d.page+1)+' / '+pages,d.page<pages-1?jump(d.page+1):''):''
  const shown=items.slice(d.page*size,(d.page+1)*size)
  const focus=shown.find(i=>i.key===d.focus)??shown[0]
  const grid=shown.length>1?'<div class="stockGrid">'+shown.map(i=>btn(img(i.species)+
    '<span>'+name(i.species)+'</span><b class="'+(i.profile?.rarity??'')+'">'+
    (i.profile?'<span>'+rarity(i.profile.rarity)+' · </span>':'')+'×'+i.count+'</b>'+(d.selected.has(i.key)?'<i>✓</i>':''),
    ()=>{d.focus=i.key;v.go(v.page)},'stockTile'+(focus===i?' picked':''),'stock-'+i.key,
    line(name(i.species),i.profile&&rarity(i.profile.rarity),'×'+i.count),'aria-pressed="'+(focus===i)+'"')).join('')+'</div>':''
  const empty=stock.length?tip(t('Попробуй изменить фильтры.','Try adjusting the filters.')):
    seeds?intro('seed',t('Семян пока нет','No seeds yet'),t('Извлеки их из урожая или купи на рынке.','Extract them from crops or visit the market.'),nav(v,'store',t('Купить','Buy'))):
      intro('basket',t('Корзина пуста','Empty basket'),t('Собери зрелые плоды в саду.','Harvest ripe crops in the garden.'),nav(v,'field',t('В сад','Garden')))
  const ordinary=g.readyFruitSaleValue(s)
  const article=focus?specimen(v,d,focus):empty
  const body=grid||pager?'<div class="stockSplit"><div>'+grid+pager+'</div>'+article+'</div>':article
  return tab(v,[['bag',t('Семена ','Seeds ')+packs.reduce((a,p)=>a+p.count,0)],['fruit',t('Плоды ','Fruit ')+g.basketCount(s)+'/'+g.basketCapacity(s)]])+
    (stock.length?stockFilters(v,d,seeds):'')+body+selectedStock(v,d,stock.filter(i=>d.selected.has(i.key)))+
    bar(!seeds&&ordinary?cmd(v,{type:'sellReadyFruit'},t('Продать обычные','Sell common')+coin(ordinary)):'',
      nav(v,seeds?'store':'market',t('На рынок','Market')),g.decorUnlocked(s)?nav(v,'decor',t('Оформление','Decor')):'')+
      (!seeds&&s.sold?basketUpgrade(v):'')
}

const nurseryTabs=(v:View)=>tab(v,[['nursery',t('Хранилище','Storage')],['production',t('Теплица','Greenhouse')],['study',t('Исследования','Research')]])
const lives=(p:Plant)=>t('Сборов ','Harvests ')+p.lives+'/'+p.maxLives
const modeName=(m:ProductionAssignment['mode'])=>({
  fruit:t('Плоды','Fruit'),seed:t('Семена','Seeds'),wholesale:t('Опт','Wholesale')
})[m]
function greenhouseUpgrade(v:View) {
  const {s}=v, target=s.greenhouseLevel+1
  if(target>5) return ''
  const next=g.nurseryProduction.levels[target-1]
  const perks=['','',t('Опыты с одним видом','Single-species crosses'),t('Клонирование','Cloning'),
    t('Оптовая продажа','Wholesale'),t('Наследование ','Inheritance ')+percent(g.evolution.levelFiveInheritance)]
  return row('nursery',t('Питомник ','Nursery ')+level(target),
    line(perks[target],t('Мест в лаборатории ','Lab slots ')+g.evolution.crossSlots[target-1],
      t('Грядок ','Beds ')+next.beds,t('Офлайн ','Offline ')+next.hours+t(' ч','h')),
    cmd(v,{type:'upgradeGreenhouse',target},t('Улучшить','Upgrade')+coin(g.evolution.greenhouseCosts[target-1])))
}

function protection(v:View,p:Plant) {
  const locked=v.s.protectedPlants.includes(p.id)
  return cmd(v,{type:'protectPlant',id:p.id,enabled:!locked},
    locked?t('Снять защиту','Unlock'):t('Защитить','Protect'),undefined,'action gold')
}

function nursery(v:View) {
  const {s}=v
  const stored=s.nursery.map(p=>{
    const busy=g.isBusy(s,p.id)
    const free=g.plotIndices(s.activeIsland).some(id=>s.plots[id].open&&!s.plots[id].plant)
    const home=btn(t('В сад','Plant'),()=>{
      if (!free) {v.notify(t('Освободи грядку в текущем саду.','Free a bed in your current garden.'));return}
      v.move=v.target=undefined;v.returning=p.id;v.go('field')
    },'action','return-'+p.id)
    const study=btn(t('Изучить','Research'),()=>{v.study=true;v.parents=[p.id];v.go('study')},'action teal','study-'+p.id)
    const cloning=g.canClone(p)&&s.greenhouseLevel>=3
    const offer=g.evolution.cloning[g.speciesInfo[p.species].generation]
    const clone=cloning&&!busy?cmd(v,{type:'startClone',id:p.id},
      t('Копия · ','Clone · ')+time(offer.seconds)+coin(offer.cost),'lab'):''
    return row(p.species,name(p.species)+' #'+p.id,line(genome(p),lives(p),percent(p.progress),
      busy&&t('В лаборатории','In the lab')),
      (busy?nav(v,'lab',t('К опыту','To lab')):home+(s.greenhouseLevel>=2?study:''))+clone+protection(v,p)+
      (g.protectedProfile(s,p.species,p)?profileToggle(v,p.species,p):''))
  }).join('')
  const outside=s.plots.flatMap(({plant:p},plot)=>{
    if(!p?.lives) return []
    const busy=g.isBusy(s,p.id)
    return [row(p.species,name(p.species)+' · '+t('Грядка ','Bed ')+(plot+1),line(genome(p),lives(p)),
      busy?nav(v,'lab',t('Идёт опыт','In the lab')):cmd(v,{type:'store',plot,expectedId:p.id},t('Сохранить','Store')))]
  }).join('')
  return nurseryTabs(v)+intro('nursery',line(t('Питомник ','Nursery ')+level(s.greenhouseLevel),
    t('Образцов ','Specimens ')+s.nursery.length),
    t('Здесь рост останавливается. Береги живых родителей для опытов.','Growth pauses here. Save live parents for future crosses.'),
    nav(v,'lab',t('К опытам','Breed')))+greenhouseUpgrade(v)+
    (stored?title(t('На хранении','In storage'))+stored:'')+
    (outside?title(t('Перенести из сада','Bring in from the garden'))+outside:
      bar(nav(v,'field',t('Посадить в саду','Plant in the garden'))))
}

function production(v:View) {
  const {s}=v, p=g.productionLevel(s)
  if(!p.beds) return nurseryTabs(v)+intro('nursery',t('Теплица откроется на уровне II','Unlock the greenhouse at level II'),
    t('Теплица растит выбранные сорта даже в твоё отсутствие.','Grow chosen varieties while you’re away.'))+greenhouseUpgrade(v)
  const data=g.productionCollectionPlan(s), seeds=g.seedProductionCount(s), fruit=g.productionCount(s)
  const collect=data.fruit||seeds ? cmd(v,{type:'collectProduction'},line(t('Забрать','Collect'),data.fruit&&img('basket')+data.fruit,seeds&&img('seed')+seeds)):
    fruit?nav(v,'fruit',t('Освободить корзину','Clear basket')):''
  const totals=g.productionSession(s)
  const stock=s.passive.basket.length||s.passive.seeds.length?fold('goods',t('Запасы теплицы','Greenhouse stock'),
    [...new Set([...s.passive.basket,...s.passive.seeds].map(item=>item.species))].map(id=>{
      const fruits=s.passive.basket.reduce((n,b)=>n+(b.species===id?b.count:0),0)
      const seeds=s.passive.seeds.filter(pack=>pack.species===id).map(pack=>genome(pack)+' ×'+pack.count)
      return row(id,name(id),line(fruits&&t('Плоды ×','Fruit ×')+fruits,seeds.length>0&&t('Семена · ','Seeds · ')+seeds.join(', ')))
    }).join('')):''
  const beds=s.passive.beds.map(({plant,assignment:a},slot)=>{
    const {available,reason}=g.productionStatus(s,slot)
    const current={
      idle:plant?t('Пауза','Paused'):t('Свободна','Empty'),protected:t('Под защитой','Protected'),
      full:t('Забери урожай','Collect stock'), growing:plant?countdown(String(slot),g.productionSecondsLeft(s,plant)):'',
      reserve:t('Семена в резерве','Seeds reserved'), empty:t('Нужны семена','Needs seeds'), ready:t('Начинаем посев','Starting')
    }[reason]
    const id=plant?.species??a?.species
    return row(id??'bed',line('#'+(slot+1),id&&name(id),a&&modeName(a.mode)),
      line(current,plant&&lives(plant),a&&t('Запас ','Stock ')+available)+(plant?meter(plant.progress,1):''),
      btn(id?t('Настроить','Manage'):t('Назначить','Assign'),()=>{view(s).slot=slot;v.go('assign')},id?'action teal':'action','assign-'+slot))
  })
  return nurseryTabs(v)+intro('basket',line(t('Плоды ','Fruit ')+fruit+'/'+p.capacity,
    s.greenhouseLevel>=g.nurseryProduction.seedModeLevel&&t('Семена ','Seeds ')+seeds+'/'+g.seedProductionCapacity(s)),
    line(t('Офлайн до ','Offline up to ')+p.hours+t(' ч','h'),t('За сеанс потрачено семян ','Seeds used this session ')+totals.spent,
      totals.coins&&t('Опт ','Wholesale ')+coin(totals.coins)),collect)+
    (data.retained.length?tip(t('Часть партий не помещается в корзину и останется в теплице.','Batches too large for the basket stay in the greenhouse.')):'')+
    stock+beds.join('')+greenhouseUpgrade(v)
}

function assign(v:View) {
  const {s}=v, slot=view(s).slot
  const bed=s.passive.beds[slot]
  if(!bed) return production(v)
  const {assignment:a,plant}=bed
  const modes=g.productionModesFor(s)
  const choose=(species:Species,p:Profile)=>modes.map(mode=>
    cmd(v,{type:'assignProduction',slot,assignment:{species,profile:g.canonical(p),mode}},
      modeName(mode),'production',a?.mode===mode&&a.species===species&&g.sameProfile(a.profile,p)?'action teal':'action','assign-'+mode+'-'+species)).join('')
  const current=plant??a
  const stop=a?cmd(v,{type:'assignProduction',slot,assignment:null},plant?t('Пауза','Pause'):t('Отменить','Clear'),'production','action gold'):''
  const transfer=plant?cmd(v,{type:'moveProduction',slot,direction:'out',id:plant.id},t('На хранение','Store'),'production','action teal'):''
  const active=current?row(current.species,name(current.species),genome((plant??a?.profile)!),
    choose(current.species,(plant??a?.profile)!))+bar(stop,transfer,plant?protection(v,plant):'',
      plant&&g.protectedProfile(s,plant.species,plant)?profileToggle(v,plant.species,plant):''):''
  const warning=tip(t('Грядка расходует семена выбранного сорта из рюкзака после каждого увядания. Защити ценные сорта перед запуском.',
    'Each time a plant expires, the bed uses another matching seed from the bag. Protect valuable varieties first.'))
  const rules=tip(line(t('Рост медленнее в ','Growth time ×')+g.nurseryProduction.cycleMultiplier+t(' раз',''),
    modes.includes('seed')?t('Семена остаются в теплице','Seeds stay in the greenhouse'):t('Семена с уровня III','Seeds from level III'),
    modes.includes('wholesale')?t('Опт от базовой цены ','Wholesale share of base price ')+percent(g.nurseryProduction.wholesaleRate):t('Опт с уровня IV','Wholesale from level IV')))
  const seeds=g.allSeedPacks(s).filter(p=>s.planted.includes(p.species)&&(!a||p.species!==a.species||!g.sameProfile(a.profile,p)))
    .map(p=>row(p.species,name(p.species)+' ×'+g.availableStock(s,p.species,p),genome(p),choose(p.species,p))).join('')
  const stored=s.nursery.filter(p=>!g.isBusy(s,p.id)&&(!a||p.species===a.species&&g.sameProfile(a.profile,p)))
    .map(p=>row(p.species,name(p.species)+' #'+p.id,line(genome(p),lives(p)),
      cmd(v,{type:'moveProduction',slot,direction:'in',id:p.id},t('Перенести','Transfer')+' · '+modeName(a?.mode??'fruit'),'production'))).join('')
  return title(t('Грядка теплицы #','Greenhouse bed #')+(slot+1))+warning+active+
    (plant?'':(stored?title(t('Из хранилища','From storage'))+stored:'')+
    (seeds?title(t('Из рюкзака','From the bag'))+seeds:tip(t('Для посева нужны семена уже выращенного вида.','Choose seeds of a species you’ve grown before.')))+
    bar(nav(v,'store',t('Купить семена','Buy seeds')),nav(v,'bag',t('Рюкзак','Bag'))))+rules+
    bar(nav(v,'production',t('Теплица','Greenhouse')))
}

function auto(v:View,key:'enabled'|'replant'|'cleanup'|'extractBreeding'|'sellFruit'|'sellSeeds',label:string) {
  const a=v.s.automation
  return toggle(v,{type:'setAutomation',settings:{...a,[key]:!a[key]}},label,a[key],key)
}

function selling(v:View) {
  const {s}=v
  if(!s.autoSell) return stall(v)
  const policy=s.trading, a=s.automation
  const reason={
    disabled:t('Продажи выключены','Sales off'), ready:t('Продажа через ','Selling in ')+countdown('sell',s.sellRemaining),
    reserve:t('Семена отложены','Holding seeds'), price:t('Жду лучшую цену','Waiting for a better price'),
    order:t('Жду отправки заказа','Awaiting delivery'),protected:t('Запас под защитой','Protected stock'),
    breeding:t('Урожай для селекции','Saved for breeding'),empty:t('Жду урожай','Awaiting crops')
  }[saleStatus(s)]
  const strategies=(['quick','balanced','profit','custom'] as const).map((strategy,i)=>{
    const settings={...policy,strategy}
    return cmd(v,{type:'setTrading',settings},[t('Сразу','Quick'),t('Баланс','Balanced'),t('Выгода','Profit'),t('Своя','Custom')][i]+
      ' · '+g.saleMinimum(settings)+'%',undefined,strategy===policy.strategy?'action teal':'action gold','strategy-'+strategy)
  })
  const {minimum}=policy
  const set=(n:number,label:string)=>cmd(v,{type:'setTrading',settings:{...policy,minimum:n}},label,undefined,'number')
  const custom=policy.strategy==='custom'?bar(minimum>g.market.minimumPricePercent?set(minimum-1,'−'):'',
    minimum+'%',minimum<g.market.maximumPricePercent?set(minimum+1,'+'):'',
    toggle(v,{type:'setTrading',settings:{...policy,overflow:!policy.overflow}},t('Освобождать корзину','Clear full basket'),policy.overflow,'overflow')):''
  const rank=[null,...g.rarities].map(r=>cmd(v,{type:'setAutomation',settings:{...a,saleRarity:r}},
    r?rarity(r):t('По роли','By role'),undefined,r===a.saleRarity?'action teal':'action gold','cap-'+r))
  return title(line(t('Лавка','Stall'),reason))+
    bar(auto(v,'sellFruit',t('Продавать плоды','Sell fruit')),s.stallLevel>=3?auto(v,'sellSeeds',t('Излишки семян','Surplus seeds')):'')+
    (s.stallLevel>=4 ? fold('sale',t('Правила продажи','Sale rules')+' · '+g.saleMinimum(policy)+'%',
      bar(...strategies)+custom+
      (g.allowsOverflow(policy)?tip(t('Продам плоды по любой цене при заполнении от ','Sell fruit at any price when the basket reaches ')+g.market.strategy.overflowPercent+'%'):'')+
      bar(toggle(v,{type:'setTrading',settings:{...policy,reserveOrders:!policy.reserveOrders}},
        t('Оставлять для заказов','Keep for orders'),policy.reserveOrders,'reserveOrders'))+
      title(t('Продавать плоды не выше редкости','Maximum fruit rarity to sell'))+bar(...rank)):
      tip(t('Лавка III открывает резервы, IV — правила продажи.','Stall III unlocks reserves. Stall IV adds pricing rules.')))+
    stall(v)
}

const role=(mode:g.PlotMode)=>({
  manual:t('Вручную','Manual'),commercial:t('На продажу','Trade'),seed:t('Семена','Seeds'),
  breeding:t('Селекция','Breeding'), support:t('Без сбора','Support')
})[mode]

function plotWork(v:View) {
  const {s}=v, a=s.automation, d=view(s)
  const ids=g.plotIndices(s.activeIsland).filter(i=>s.plots[i].open)
  if(!ids.includes(d.plot)) d.plot=ids[0]
  const plot=d.plot, bed=s.plots[plot]
  if(!bed) return ''
  const pol=bed.policy??g.defaultPolicy
  const {replant,target}=pol
  const status={
    manual:t('Вручную','Manual'),protected:t('Под защитой','Protected'),cleanup:t('Уборка','Clearing'),
    growing:t('Растёт','Growing'),awaitingSale:t('Ждём продажи','Waiting for sale'),
    full:t('Корзина полна','Basket full'),busy:t('В очереди','Queued'),profile:t('Выбери сорт','Choose a variety'),
    helperLevel:t('Повысь уровень Листика','Upgrade Leafy'),noSeeds:t('Нужны семена','Needs seeds'),reserve:t('В резерве','Reserved')
  }[fieldStatus(s,plot)]
  const choices=g.allSeedPacks(s).map(pack=>row(pack.species,name(pack.species)+' ×'+g.availableStock(s,pack.species,pack),genome(pack),
    cmd(v,{type:'plotPolicy',plot,policy:{...pol,replant:{species:pack.species,profile:g.canonical(pack)}}},t('Выбрать','Choose')))).join('')
  const adjust=(n:number,label:string)=>cmd(v,{type:'plotPolicy',plot,policy:{...pol,target:n}},label,undefined,'number')
  const pick=(mode:g.PlotMode|null)=>cmd(v,{type:'setAutomation',settings:{...a,preferred:mode}},
    mode?role(mode):t('Все','All'),undefined,a.preferred===mode?'action teal':'action gold','prefer-'+mode)
  const go=btn(t('Роль грядки','Bed role'),()=>{v.plot=plot;v.go('plot')},'action teal','plot')
  return fold('plots',t('Работа на грядках','Bed assignments'),
    tip(t('Сначала грядки с высоким приоритетом. При равном приоритете выбери любимую роль.','Higher priority beds come first. Pick a role to break ties.'))+
    bar(pick(null),...g.plotModes.map(pick))+
    bar(...ids.map(i=>btn('#'+(i+1),()=>{d.plot=i;v.go('helper')},i===plot?'number selected':'number','work-'+i)))+
    row(bed.plant?.species??'bed',line('#'+(plot+1),role(pol.mode),status),
      replant?line(t('Сеять','Sow'),name(replant.species),genome(replant.profile)):t('Без повторного посева','No replanting'),go)+
    bar(t('Цель по семенам','Seed target'),target?adjust(target-1,'−'):'',String(target),adjust(target+1,'+'))+
    (replant?bar(cmd(v,{type:'plotPolicy',plot,policy:{...pol,replant:null}},t('Отключить посев','Stop replanting'),undefined,'action gold')):'')+
    (choices?fold('sow',t('Выбрать сорт для посева','Choose a variety to replant'),choices):nav(v,'store',t('Купить семена','Buy seeds'))))
}

function helper(v:View) {
  const {s}=v, n=s.helperLevel, target=(n+1) as g.BedLevel
  const introText=t('Помогу найти семена, сохранить родителей и собрать урожай.','I can help you find seeds, save parents and pick crops.')
  const links=bar(nav(v,'guide',t('Как играть','How to play')),nav(v,'mail',t('Письма','Letters')))
  if(!s.sold) return intro('leafy1',t('Привет, я Листик!','Hi, I’m Leafy!'),introText,nav(v,'field',t('В сад','Garden')))+
    tip(t('После первой продажи меня можно нанять для сбора урожая.','After your first sale, hire me to harvest crops.'))+links
  const rate=(i:number)=>line(t('За раз ','Per visit ')+g.evolution.helperThroughput[i],t('Интервал ','Interval ')+time(g.helperLevels[i].intervalSec!))
  const next=n<5?row('tools',t('Листик ','Leafy ')+level(target),
    line(rate(target),target===2&&t('Уборка','Clearing'),target===g.evolution.helperReplantLevel&&t('Посев','Replanting')),
    cmd(v,{type:'upgradeHelper',target},(n?t('Обучить','Train'):t('Нанять','Hire'))+coin(g.helperLevels[target].upgradeCost))):''
  return intro('leafy0',n?t('Листик ','Leafy ')+level(n):t('Нужна помощь?','Need a hand?'),n?rate(n):introText,
    n?auto(v,'enabled',t('Работа в саду','Garden work')):'')+next+
    (n?bar(n>=2?auto(v,'cleanup',t('Уборка','Clearing')):'',n>=g.evolution.helperReplantLevel?auto(v,'replant',t('Посев','Replanting')):'',
      s.stallLevel>=3?auto(v,'extractBreeding',t('Семена из селекционных плодов','Extract breeding seeds')):'')+
      plotWork(v)+selling(v):tip(t('Найми меня, чтобы улучшить лавку и включить автоматическую продажу.','Hire me to unlock the stall upgrade and automatic sales.')))+links
}

export function commerceRoom(v:View):string {
  const pages={market,store,orders,bag:(x:View)=>inventory(x,true),fruit:(x:View)=>inventory(x,false),
    nursery,production,assign,helper}
  const locked=!v.s.revealed.length&&['nursery','production','assign'].includes(v.page)
  const contents=locked?intro('nursery',t('Открой питомник','Open the nursery'),
    t('Получи первый гибрид. Здесь можно хранить родителей и выращивать растения вдали от сада.',
      'Breed your first hybrid to store parents and grow crops while you’re away.'),labLink(v)):
    pages[v.page as keyof typeof pages]?.(v)??''
  return contents?'<div class="commerce">'+contents+'</div>':''
}
