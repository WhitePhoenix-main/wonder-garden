import {it,expect} from 'vitest'
import {mkdirSync,writeFileSync} from 'node:fs'
import {advance,canRecoverGarden,execute,initialState} from '../src/game'
import {adjacent,bedLevels,balance,evolution,market,recipes,speciesIds,speciesInfo} from '../src/game/config'
import {baseIds,rarities,type Command,type Profile,type Species} from '../src/game/model'
import {common,traits} from '../src/game/genetics'
import {portfolio} from '../src/game/folios'
import {experimentQuote,greenhouseTime} from '../src/game/greenhouse'
import {letters} from '../src/game/story'
import {marketFruitSalePlan,extractionYield} from '../src/game/trade'
import {harvestSaleValue,seedPackSaleValue} from '../src/game/pricing'
import {parseSave} from '../src/persistence/migration'
import {commit,plantAt,reject} from './helpers'

// A reproducible route from the actual first garden. No currency grants, edits to
// the RNG, test recipes or injected specimens. Bed 8 is the breeding bench.
it('funds all five rarities of all species and all seven folios through public commands',()=>{
  const s=initialState(2026), bed=8
  const run=(c:Command)=>commit(s,c)
  function sell() {
    const plan=marketFruitSalePlan(s)
    if (!plan.length) throw Error('No saleable crops')
    run({type:'sellMarketFruit',expectedValue:plan.reduce((sum,{batch,count})=>sum+harvestSaleValue(batch,count,s),0)})
  }
  function claim() {
    for(const letter of letters(s)) if(letter.ready) run({type:'receiveLetter',id:letter.id})
    for(const page of portfolio(s)) if(page.complete&&!page.paid) run({type:'bindFolio',id:page.id})
  }
  // Blueberries regrow. Replant at the fixed shop price, keeping working
  // capital for a replacement plant even after a disappointing crop.
  function fund(cost:number) {
    if (!s.revealed.length) return
    const price=speciesInfo.blueberry.seedPrice!
    for(let i=0;s.coins<cost+price;i++) {
      if(i>200)throw Error('Cash flow stalled at '+cost)
      for(const [plot,b] of s.plots.entries()) {
        if(!b.open||plot===bed||b.plant)continue
        if(s.seeds.blueberry||s.coins>=price)
          run({type:'plant',plot,species:'blueberry',stock:s.seeds.blueberry?common:undefined})
      }
      advance(s,speciesInfo.blueberry.cycleSec)
      run({type:'gatherReady',island:'green'})
      sell()
      if(s.plots.some(b=>b.plant?.lives===0))run({type:'clearWithered',island:'green'})
    }
  }
  function plant(species:Species,stock?:Profile) {
    if(!stock)fund(speciesInfo[species].seedPrice!)
    run({type:'plant',plot:bed,species,stock})
    return plantAt(s,bed)
  }
  function store(species:Species,stock?:Profile) {
    const p=plant(species,stock)
    run({type:'store',plot:bed,expectedId:p.id})
    return p.id
  }
  function cross(parents:number[],recipeId?:string) {
    const {quote}=experimentQuote(s,parents,recipeId)
    if (!quote)throw Error('Invalid experiment')
    fund(quote.cost)
    run({type:'startCross',parents,recipeId})
    const trial=s.crosses.at(-1)!
    advance(s,trial.readyAt-greenhouseTime(s))
    const result=execute(s,{type:'collectCross',id:trial.id})
    if(!result.ok)throw Error(result.reason)
    return result.obtained?.[0]
  }
  // Grow and sell the opening crop, then use both letters for the first recipe.
  plant('radish',common)
  advance(s,7)
  commit(s,{type:'harvest',plot:bed})
  run({type:'cleanup',plot:bed,expectedId:plantAt(s,bed).id})
  sell()
  claim()
  const a=plant('strawberry',common)
  claim()
  run({type:'plant',plot:9,species:'sunflower',stock:common})
  const b=plantAt(s,9)
  const first=cross([a.id,b.id],'solar_strawberry:main')
  expect(first).toMatchObject({species:'solar_strawberry',rarity:'common'})
  run({type:'store',plot:bed,expectedId:a.id})
  run({type:'store',plot:9,expectedId:b.id})
  store('solar_strawberry',first!)
  claim()
  for (const [i,cost] of evolution.greenhouseCosts.entries()) if(i) {
    fund(cost)
    run({type:'upgradeGreenhouse',target:i+1})
  }
  for(const cost of balance.expansionCosts) {
    fund(cost)
    const plot=s.plots.findIndex((b,i)=>!b.open&&adjacent(i).some(n=>s.plots[n].open))
    run({type:'clear',plot})
  }
  for(const target of [2,3] as const) {
    fund(bedLevels[target].upgradeCost)
    run({type:'upgrade',plot:bed})
  }
  for(const species of baseIds) {
    store(species)
    store(species)
  }
  for(const recipe of recipes) {
    const species=recipe.result
    const parents=[recipe.primary,...recipe.neighbors].map(id=>s.nursery.find(p=>p.species===id)!.id)
    // Keep an ordinary pair by extracting a seed crop of each new hybrid.
    for(let i=0;s.seeds[species]<2;i++) {
      if(i>40)throw Error('Could not establish '+species)
      const seed=s.seeds[species]?common:cross(parents,species+':main')
      if(!seed)continue
      const p=plant(species,seed)
      do {
        advance(s,speciesInfo[species].cycleSec*2)
        commit(s,{type:'harvest',plot:bed})
        const batch=s.basket.find(b=>b.species===species)
        if(batch) run({type:'extractSeeds',id:batch.id,count:batch.count})
      }while(p.lives&&s.seeds[species]<2)
      run({type:p.lives?'store':'cleanup',plot:bed,expectedId:p.id})
    }
    store(species,common)
    store(species,common)
  }
  claim()
  for (const species of speciesIds) {
    const pair=(rank:number)=>s.nursery.filter(p=>p.species===species&&p.rarity===rarities[rank])
      .sort((a,b)=>Number(!!a.minus)-Number(!!b.minus)).slice(0,2).map(p=>p.id)
    for(let rank=1;rank<rarities.length;rank++) {
      for(let attempts=0;pair(rank).length<(rank===4?1:2);attempts++) {
        if(attempts>90)throw Error(species+'/'+rarities[rank])
        const seed=cross(pair(rank-1))!
        if(seed.rarity===rarities[rank])store(species,seed)
      }
    }
    claim()
  }
  // A collection of every rarity need not have every particular trait pair.
  // Continue selecting exceptional offspring if any journal requests are open.
  for(let i=0;portfolio(s).some(p=>!p.paid)&&i<240;i++) {
    const page=portfolio(s).find(p=>!p.paid)!
    const species=page.pool.find(id=>!page.found.includes(id))!
    const candidates=s.nursery.filter(p=>p.species===species&&['legendary','epic'].includes(p.rarity))
    const score=(p:Profile)=>Number(!p.minus)+traits(p).filter(t=>page.wanted.includes(t)).length*2
    const best=candidates.sort((a,b)=>score(b)-score(a)).slice(0,2)
    const seed=cross(best.map(p=>p.id))!
    if(score(seed)>0)store(species,seed)
    claim()
  }
  expect(s.collection).toHaveLength(60)
  expect(s.achievements).toContain('fullCollection')
  expect(s.story?.received).toContain('crown')
  expect(s.story?.folios).toHaveLength(7)
  expect(portfolio(s).filter(p=>!p.complete||!p.paid)).toEqual([])
  const restored=parseSave(JSON.stringify(s))
  if (!restored||restored==='future')throw Error('Mature garden did not reload')
  expect(restored).toEqual(s)
  // Optional input to tools/qa-portals.mjs, never a production save.
  if (process.env.WG_PORTAL_FIXTURE === '1') {
    mkdirSync('.cache',{recursive:true})
    writeFileSync('.cache/qa-portals.json',JSON.stringify(restored))
  }
  reject(restored,{type:'receiveLetter',id:'crown'},'letterLocked')
  reject(restored,{type:'bindFolio',id:'royal'},'letterLocked')
},30000)

it('recovers once from an empty garden after spending and composting all stock',()=>{
  const s=initialState(89)
  commit(s,{type:'sellSeeds',species:'radish',profile:common,count:s.seeds.radish})
  const price=speciesInfo.radish.seedPrice!
  while(s.coins>=price) {
    commit(s,{type:'plant',species:'radish',plot:8})
    commit(s,{type:'compost',plot:8,expectedId:plantAt(s,8).id})
  }
  expect(canRecoverGarden(s)).toBe(true)
  commit(s,{type:'emergencyRadish',plot:8})
  reject(s,{type:'emergencyRadish',plot:9},'recoveryUnavailable')
  advance(s,speciesInfo.radish.cycleSec)
  commit(s,{type:'harvest',plot:8})
  commit(s,{type:'sellReadyFruit'})
  expect(s.coins).toBeGreaterThanOrEqual(price)
})

it('cannot extract and sell a fruit twice, even across a reload or a mixed bulk trade',()=>{
  const s=initialState(67)
  commit(s,{type:'plant',plot:8,species:'radish',stock:common})
  advance(s,speciesInfo.radish.cycleSec)
  commit(s,{type:'harvest',plot:8})
  const batch=s.basket[0], units=batch.count
  const extract={type:'extractSeeds',id:batch.id,count:1} as const
  const sale={type:'sellHarvest',id:batch.id,count:units} as const
  reject(s,{type:'bulk',commands:[extract,sale]},'invalidQuantity')
  const stock=s.seeds.radish+extractionYield(batch,1).seeds
  commit(s,extract)
  const copy=parseSave(JSON.stringify(s))
  if(!copy||copy==='future')throw Error('Partial batch must reload')
  const cash=copy.coins+harvestSaleValue(copy.basket[0],units-1,copy)
  commit(copy,{...sale,count:units-1})
  expect(copy.seeds.radish).toBe(stock)
  expect(copy.coins).toBe(cash)
  expect(copy.market.goods.radish.fruit.delivered).toBe(units-1)
  reject(copy,extract,'itemChanged')
  reject(copy,sale,'itemChanged')
})

it('rules out an instant buy-resell loop at every demand phase, even with the trade bonus',()=>{
  const s=initialState(9)
  s.development.purchased.push('trade')
  for(let phase=0;phase<=market.demandPercent.length;phase++) {
    s.market.tick=phase*market.demandPeriodTicks
    for (const id of baseIds) for (const count of [1,2,5,10,50,100]) {
      // With no saturation this is the best possible selling price for the phase.
      expect(seedPackSaleValue(id,common,count,s)).toBeLessThan(speciesInfo[id].seedPrice!*count)
    }
  }
})

it('pays the same for split seed sales at one quote, including the trade bonus',()=>{
  const s=initialState(293)
  s.sold=true
  s.development.purchased.push('trade')
  s.seeds.strawberry=10
  const whole=structuredClone(s)
  const sale={type:'sellSeeds',species:'strawberry',profile:common,count:5} as const
  commit(whole,{...sale,count:10})
  commit(s,sale)
  commit(s,sale)
  expect(s.coins).toEqual(whole.coins)
  expect(s.market).toEqual(whole.market)
})
