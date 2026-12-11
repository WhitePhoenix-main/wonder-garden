// Market 06.20. Synchronous checks use only the volatile browser test page.
// Recompute each confirmed operation with the same engine in a private draft.
let n=0
const expect=(v,k)=>{if(!v)throw Error('MARKET20 '+k);n++}
const button=k=>document.querySelector('button[data-tg="'+k+'"]')
const blocked=k=>!button(k)||button(k).disabled
const tap=k=>{
 const b=button(k)
 expect(b&&!b.disabled,'missing action '+k)
 b.click()
}
const snapshot=()=>JSON.stringify(S)
const unchanged=(before,k)=>expect(snapshot()===before,k+' mutated game')
const select=k=>document.querySelector('[data-tg-select="'+k+'"]')
const reserve=()=>document.querySelector('input[data-tg-reserve]')
const quantity=()=>Number(select('quantity')?.value)
const enter=(field,v)=>{
 const el=field()
 expect(!!el,'missing field')
 el.value=String(v)
 el.dispatchEvent(new Event('input',{bubbles:true}))
 if(el.isConnected)el.dispatchEvent(new Event('change',{bubbles:true}))
}
const fresh=(mode='mid')=>{reset(mode);stopGuide();go('market')}
const item=s=>tap('item:'+s)
const seeds=()=>tap('tab:seeds')
const compareCommand=(key,cmd)=>{
 const draft=structuredClone(S)
 const result=WG.execute(draft,cmd)
 expect(result.ok,key+' engine '+result.reason)
 tap(key)
 expect(snapshot()===JSON.stringify(draft),key+' differs from engine')
 expect(Save06.valid(S),key+' invalid save')
}
const trade=cmd=>compareCommand('trade',{type:'bulk',commands:[cmd]})
const maxFor=s=>{item(s);if(blocked('trade'))return 0;if(!blocked('max'))tap('max');return quantity()}

// Constrained early game. Reserve and orders require progress.
fresh('first');seeds();item('radish')
expect(!reserve(),'species reserve before level III')
tap('tab:upgrade')
expect(blocked('upgrade:1'),'invalid first upgrade')
tap('tab:orders')
expect(!document.querySelector('[data-tg^="fulfill:"]'),'orders before hybrid')

// The first click on "sell available" opens a preview; backing out is free.
fresh()
let before=snapshot()
tap('all')
unchanged(before,'batch preview')
tap('back')
unchanged(before,'batch cancellation')
item('strawberry')
const batch=S.basket.find(b=>b.species==='strawberry')
expect(quantity()===1&&blocked('minus'),'minimum sale amount')
tap('plus');expect(quantity()===2,'increment')
tap('minus');expect(quantity()===1,'decrement')
enter(()=>select('quantity'),2)
expect(quantity()===2,'typed amount')
const revenue=WG.harvestSaleValue(batch,2,S)
trade({type:'sellHarvest',id:batch.id,count:2})
expect(WG.sessionStats(S,60).total.fruitRevenue===revenue,'session fruit proceeds')
before=snapshot()
tap('stats');tap('span:60');tap('span:300');tap('back')
unchanged(before,'view statistics')

// A quote displayed before the next market tick must not authorize a new price.
fresh();item('strawberry')
const q=WG.marketQuote(S,'strawberry','fruit')
WG.recordDelivery(S,'strawberry','fruit',120)
WG.settleMarket(S)
expect(q.pricePercent!==WG.marketQuote(S,'strawberry','fruit').pricePercent,'stale quote setup')
before=snapshot()
tap('trade')
unchanged(before,'stale quote')

// Buy only base seeds, up to the player's balance. The seed price is fixed.
fresh();seeds();tap('mode:buy')
expect(!button('item:moonberry'),'hybrid for direct purchase')
const limit=WG.seedPurchaseLimit(S,'radish')
expect(maxFor('radish')===limit&&blocked('plus'),'purchase cap')
enter(()=>select('quantity'),2)
compareCommand('trade',{type:'buySeeds',species:'radish',count:2})
expect(WG.sessionStats(S,300).total.seedCost===2*WG.speciesInfo.radish.seedPrice,'session seed cost')

// A species reserve applies to the total across all profiles. Only 0 clears it.
fresh();seeds();item('radish')
const stock=S.seeds.radish
enter(reserve,2)
compareCommand('save-reserve',{type:'setReserve',species:'radish',count:2})
expect(maxFor('radish')===stock-2,'reserve sale cap')
before=snapshot()
for(const v of ['-1','1.5','']){
 enter(reserve,v)
 if(!blocked('save-reserve'))tap('save-reserve')
 unchanged(before,'invalid reserve '+JSON.stringify(v))
}
enter(reserve,0)
compareCommand('save-reserve',{type:'setReserve',species:'radish',count:0})
expect(maxFor('radish')===stock,'release reserve')
expect(maxFor('honey_clover')===0,'last hybrid seed for sale')

// Protect the rare strawberry profile and the common radish harvest.
fresh()
const berry=WG.allSeedPacks(S).find(p=>p.species==='strawberry'&&p.rarity==='rare')
for(const [species,profile] of [['strawberry',WG.canonical(berry)],['radish',WG.common]]){
 expect(WG.execute(S,{type:'protectProfile',species,profile,enabled:true}).ok,'profile setup '+species)
}
render()
expect(maxFor('radish')===0,'protected harvest')
seeds()
expect(maxFor('strawberry')===S.seeds.strawberry,'two profiles counted separately')
const berryCount=WG.stockCount(S,'strawberry',berry)
trade({type:'sellSeeds',species:'strawberry',profile:WG.common,count:S.seeds.strawberry})
expect(S.seeds.strawberry===0&&WG.stockCount(S,'strawberry',berry)===berryCount,'protected profile changed')

// Confirm or decline an order, check leaves, stock, refresh timer and sale policy.
fresh();tap('tab:orders')
const unavailable=S.orders.find(o=>!WG.orderQuote(S,o).complete)
const available=S.orders.find(o=>WG.orderQuote(S,o).complete)
expect(blocked('fulfill:'+unavailable.id),'incomplete order actionable')
expect(blocked('reserve-orders'),'order reserve before level IV')
before=snapshot()
tap('decline:'+unavailable.id);tap('cancel')
unchanged(before,'decline cancelled')
tap('decline:'+unavailable.id)
compareCommand('refuse:'+unavailable.id,{type:'declineOrder',id:unavailable.id})
compareCommand('fulfill:'+available.id,{type:'fulfillOrder',id:available.id})
expect(WG.sessionStats(S,300).total.orders===available.reward,'session order revenue')
expect(S.orderRefreshAt===S.playTime+WG.evolution.orderCooldown,'order cooldown')
tap('tab:upgrade')
const cash=S.coins
compareCommand('upgrade:3',{type:'upgradeStall',target:4})
expect(S.coins===cash-WG.evolution.stallCosts[3]&&blocked('upgrade:4'),'upgrade price and shortfall')
tap('tab:orders')
compareCommand('reserve-orders',{type:'setTrading',settings:{...S.trading,reserveOrders:true}})
fresh('late');tap('tab:orders')
const special=S.orders.find(o=>WG.specialOrderLeaves(S,o)>0&&WG.orderQuote(S,o).complete)
const leaves=S.development.leaves,bonus=WG.specialOrderLeaves(S,special)
compareCommand('fulfill:'+special.id,{type:'fulfillOrder',id:special.id})
expect(S.development.leaves>=leaves+bonus&&S.development.claimed.includes('order:'+special.buyer)&&WG.specialOrderLeaves(S,special)===0,'special order leaves')
tap('tab:upgrade')
compareCommand('upgrade:4',{type:'upgradeStall',target:5})
expect(!button('upgrade:5'),'upgrade past level V')

// Regression: selling rare surplus must leave *both* the species floor
// and the common seeds needed to fulfill a reserved order.
fresh('late');tap('tab:orders');tap('reserve-orders')
const contract=S.orders.find(o=>o.requirements.some(r=>r.species==='strawberry'&&r.kind==='seed'))
seeds();item('strawberry');enter(reserve,6);tap('save-reserve')
const needed=contract.requirements.find(r=>r.species==='strawberry').count
expect(WG.orderQuote(S,contract).complete,'reserved order setup')
tap('tab:seeds')
before=snapshot()
tap('all')
unchanged(before,'mixed reserve preview')
tap('trade')
const remaining=WG.allSeedPacks(S).filter(p=>p.species==='strawberry').reduce((a,p)=>a+p.count,0)
expect(remaining>=6+needed&&WG.orderQuote(S,contract).complete,'order lost to species reserve')
expect(S.coins>JSON.parse(before).coins&&Save06.valid(S),'batch sale did not complete')
reset('mid');stopGuide();home()
console.info('MARKET20 checks',n)
