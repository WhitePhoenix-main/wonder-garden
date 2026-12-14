import { expect, it } from 'vitest'
import { bedOffer, count, dayChange, execute, gate, newGame, nextNode, progress, tick, upgrade, type Command } from '../src/v2/application'
import { D, P, allPlants, busy, common } from '../src/v2/domain/model'
import { costToPlant, harvestable } from '../src/v2/domain/garden'
import { quickSale, total } from '../src/v2/domain/economy'
import { preview } from '../src/v2/domain/genetics'
import { orderReady } from '../src/v2/domain/orders'
import { validState } from '../src/v2/persistence/validation'
import initial from '../docs/v2/content.v2.json'
import { writeFileSync, mkdirSync } from 'node:fs'
import { createStorage } from '../src/v2/persistence/storage'
import { decorations } from '../src/v2/application'

const strategies = [
  { id: 'breeder', step: 15, seed: 11 },
  { id: 'merchant', step: 30, seed: 17 },
  { id: 'optimizer', step: 45, seed: 528 },
  { id: 'relaxed', step: 60, seed: 51 },
  { id: 'offline', step: 30, seed: 81 }
]

// All decisions below use public queries and ordinary player commands. These
// agents know the recipe graph, not the result genomes, RNG or future drops.
function run({ id, step, seed }: typeof strategies[number], budget = Infinity) {
  let s = newGame(seed)
  dayChange(s, 86400000)
  const metrics = {
    id, step, seed, sale:0, experiment:0, hybrid:0, valley:0, moonwood:0, finale:0,
    commands:0, firstCommands:0, harvestActions:0, idleVisits:0, visits:0, offline:0,
    nurseryFruit:0, orders:0, coins:0, peak:0, plots:0, grown:0, recipes:0, finalTime:0,
    projectSpending:0, upgradeSpending:0, longestIdle:0
  }
  const endVisit = Symbol('end visit')
  let spent = 0
  let idleSeconds = 0
  const act = (command: Command) => {
    if (spent >= budget) throw endVisit
    const result = execute(s,command)
    if (!result.ok) throw Error(JSON.stringify({id, time:s.active, command, error:result.error}))
    if (['upgrade','improve'].includes(command.type)) metrics.upgradeSpending += s.coins - result.state.coins
    if (['travel','expand','restore'].includes(command.type)) metrics.projectSpending += s.coins - result.state.coins
    s = result.state
    spent++
    metrics.commands++
    if (command.type === 'harvestAll') metrics.harvestActions++
    if (!metrics.sale && s.stats.sold) metrics.sale = s.active
    if (!metrics.experiment && command.type === 'experiment') metrics.experiment = s.active
    if (command.type === 'travel' || command.type === 'restore') expect(validState(s)).toBe(true)
  }
  function plant(species: string, bed: number) {
    const genome = s.seeds.find(b => b.species === species) ?? common(species)
    if (bed < 0 || costToPlant(s, genome, 1) > s.coins) return false
    if (P[species].lifecycle === 'single' && budget - spent < 2) throw endVisit
    act({type:'plant',beds:[bed],genome,buy:true})
    if (P[species].lifecycle === 'single') act({type:'protect',kind:'plant',id:s.beds[bed].plant!.id})
    return true
  }
  const empty = () => s.beds.findIndex(b => b.level && !b.plant)
  const open = (region?: string) => {
    const candidates = s.beds.flatMap((b,i) => {
      if (b.level || region && b.region !== region) return []
      const offer = bedOffer(s,i)
      return offer.issue ? [] : [{i,cost:offer.cost}]
    }).sort((a,b) => a.cost - b.cost)
    if (!candidates.length) return false
    act({type:'expand',bed:candidates[0].i})
    return true
  }
  function improve(building: 'lab'|'helper'|'basket'|'nursery', maximum: number) {
    if (s[building] < maximum && !upgrade(s,building).issue) act({type:'upgrade',building})
  }
  const optimizer = id === 'optimizer' || id === 'offline'
  const trader = id === 'merchant'
  act({type:'plant',beds:[8,9],genome:common('radish')})
  plant('strawberry',12)
  plant('sunflower',13)
  for (let visit = 0; visit < 2000; visit++) {
    tick(s,step)
    metrics.visits++
    const before = metrics.commands
    spent = 0
    try {
    if (!metrics.hybrid && s.matured.some(species => P[species].generation > 1)) {
      metrics.hybrid = s.active
      metrics.firstCommands = metrics.commands
    }
    for (const job of s.jobs) if (s.time >= job.end) act({type:'claim',id:job.id})
    if (s.beds.some((_,i) => harvestable(s,i))) act({type:'harvestAll'})
    if (s.lab === 5) {
      // Preserve whole lots for the three final projects, releasing them in
      // the same visit as restoration. A general market sale ignores them.
      for (const [i, project] of D.projects.entries()) {
        if (s.projects.includes(project.id)) continue
        const line = progress.deliveries[i]
        const stock = s.fruit.filter(b => b.species === line.species)
        const ready = total(stock) >= line.count && s.coins >= project.cost && s.matured.includes(project.species)
        if (ready && budget-spent < 1 + stock.filter(b=>b.protected).length) continue
        for (const item of stock) if (item.protected === ready) act({type:'protect',kind:'fruit',id:item.id})
        if (ready) act({type:'restore',project:project.id})
      }
    }
    if (!s.stats.orders || trader) {
      for (const order of s.orders) if (orderReady(s,order) && spent < budget/2) act({type:'order',id:order.id})
      if (trader && spent < budget/2) for (const order of s.orders) {
        if (order.lines.some(l => P[l.species].lifecycle === 'single')) act({type:'reject',id:order.id})
        if (spent >= budget/2) break
      }
    }
    if (quickSale(s)) act({type:'sellAll'})
    if (s.pending) act({type:'daily'})
    metrics.peak = Math.max(s.coins,metrics.peak)
    const science = trader ? ['trade','botany','harmony'] : ['botany','harmony','trade']
    for (const branch of science) {
      const n = nextNode(s,branch)
      if (n && s.leaves >= n.cost) act({type:'learn',branch})
    }
    for (const species of s.obtained.filter(x => P[x].generation > 1)) {
      if (allPlants(s).some(p => p.species === species)) continue
      if (empty() < 0) open()
      plant(species, empty())
    }
    for (const p of D.plants) {
      if (!p.sourceRegion || !s.regions.includes(p.sourceRegion) || allPlants(s).some(g => g.species === p.id)) continue
      if (empty() < 0) open()
      plant(p.id,empty())
    }
    if (s.regions.length < 3) {
      const next = D.regions[s.regions.length]
      if (!gate(s,next.id).issue) {
        act({type:'travel',region:next.id})
        if (s.regions.length === 2) metrics.valley = s.active
        else metrics.moonwood = s.active
      }
    }
    improve('lab',s.regions.length === 1 && !Number.isFinite(budget) ? 2 : 5)
    for (const kind of ['main','alternate']) {
      if (kind === 'alternate' && s.obtained.length < D.plants.length) continue
      for (const r of D.recipes) {
        if (s.jobs.length >= D.lab.slots[s.lab]) break
        if (r.kind !== kind || r.minLabLevel > s.lab || s.recipes.includes(r.id) || s.jobs.some(j => j.recipe === r.id)) continue
        const pool = allPlants(s)
        const ids = r.parents.map(x => pool.find(p => p.species === x && p.mature && !busy(s,p.id))?.id)
        if (!ids.every((n): n is number => n !== undefined) || preview(s,ids).issue) continue
        act({type:'experiment',ids})
      }
    }
    if (s.regions.length < 3) {
      const g = D.regions[s.regions.length].gate!
      if (count(s,g.previous) < g.previousPlotsOpen && (s.lab || s.regions.length > 1)) open(g.previous)
    }
    if (s.regions.length > 1) improve('basket',3)
    if (Number.isFinite(budget) && s.lab >= 3) {
      improve('basket',s.regions.length === 1 ? 2 : 4)
      improve('helper',s.regions.length === 1 ? 3 : 5)
      improve('nursery',s.regions.length === 1 ? 2 : 4)
      // Invest in the productive perennial collection as it becomes available.
      const desired = ['strawberry','clover','solar_strawberry','blueberry','water_lily','dewberry','shadow_violet']
      const i = s.beds.findIndex(b => b.plant && desired.includes(b.plant.species) && b.level < (optimizer ? 5 : 3))
      if (i !== -1 && !bedOffer(s,i).issue) act({type:'improve',bed:i})
    }
    if (optimizer && s.regions.length >= 2) {
      improve('helper',s.regions.length === 3 ? 5 : 3)
      if (s.helper >= 3 && s.helperOptions.sell !== (s.lab < 5)) {
        act({type:'helperOption',option:'sell',enabled:s.lab < 5})
      }
      if (id === 'optimizer') {
        const i = s.beds.findIndex(b => b.plant && ['blueberry','shadow_violet'].includes(b.plant.species) && b.level < 5)
        if (i >= 0 && !bedOffer(s,i).issue) act({type:'improve',bed:i})
      } else if (!metrics.offline) {
        improve('nursery',2)
        if (s.nursery >= 2 && s.coins >= P.strawberry.seedBuyPrice! && budget-spent >= 4) {
          if (empty() < 0) open()
          const bed = empty()
          if (plant('strawberry',bed)) {
            act({type:'produce',id:s.beds[bed].plant!.id,slot:0,mode:'fruit'})
            metrics.offline = 4*3600
            tick(s,metrics.offline,true)
            metrics.nurseryFruit = total(s.bufferFruit)
            act({type:'collect'})
            expect(validState(s)).toBe(true)
          }
        }
      }
    }
    if (s.obtained.length === 30 && s.beds.some(b => !b.level)) open()
    } catch (reason) {
      if (reason !== endVisit) throw reason
    }
    if (metrics.commands === before) {
      metrics.idleVisits++
      idleSeconds += step
      metrics.longestIdle = Math.max(metrics.longestIdle,idleSeconds)
    } else idleSeconds = 0
    if (!metrics.finale && s.projects.length === 3) metrics.finale = s.active
    if (s.projects.length === 3 && s.recipes.length === 30 && s.beds.every(b => b.level)) break
  }
  Object.assign(metrics,{orders:s.stats.orders,coins:s.coins,plots:s.beds.filter(b=>b.level).length,
    grown:s.matured.length,recipes:s.recipes.length,finalTime:s.active})
  console.info(JSON.stringify(metrics))
  expect(s.projects.slice().sort(), JSON.stringify(metrics)).toEqual(D.projects.map(d=>d.id).sort())
  expect(s.recipes.length).toBe(30)
  expect(s.matured.length).toBe(30)
  expect(s.beds.filter(b => b.level)).toHaveLength(40)
  expect(s.rescued).toBe(false)
  expect(validState(s)).toBe(true)
  if (id === 'offline') expect(metrics.nurseryFruit).toBeGreaterThan(0)
  return s
}

// Optional endurance run. Start at the end of a regular campaign, then
// establish pairs of each successive rank. No changes to state outside
// ordinary commands and the simulation clock, including funding clones.
if (process.env.GARDEN_COLLECTION === '1') it('grows all 150 records and restores all decorations',()=>{
  let s=run(strategies[2],5)
  const act=(command:Command)=>{
    const r=execute(s,command)
    if(!r.ok)throw Error(JSON.stringify({command,error:r.error,clock:s.active}))
    s=r.state
  }
  const save=(tag:string)=>{
    expect(validState(s)).toBe(true)
    mkdirSync('.cache/v2-end',{recursive:true})
    writeFileSync('.cache/v2-end/'+tag+'.json',createStorage(false).exportData(s))
  }
  save('story')
  if(!s.helperOptions.sell)act({type:'helperOption',option:'sell',enabled:true})
  const money=(n:number)=>{
    for(let i=0;s.coins<n&&i<100;i++)tick(s,100)
    if(s.coins<n)throw Error('Insufficient income')
  }
  const experiment=(ids:number[])=>{
    const offer=preview(s,ids)
    money(offer.cost)
    act({type:'experiment',ids})
    const job=s.jobs.at(-1)!
    tick(s,offer.seconds+1)
    act({type:'claim',id:job.id})
  }
  for(const p of D.plants){
    const species=p.id
    const beds=()=>s.beds.flatMap(b=>b.plant?.species===species?[b.plant]:[])
    const pair=(rank:number)=>beds().filter(g=>g.rarity===rank)
    const place=(rank:number)=>{
      const pack=s.seeds.find(b=>b.species===species&&b.rarity===rank)
      const bed=s.beds.findIndex(b=>b.level&&!b.plant)
      money(p.seedBuyPrice??0)
      act({type:'plant',beds:[bed],genome:pack??common(species),buy:true})
      const planted=s.beds[bed].plant!
      if(p.lifecycle==='single')act({type:'protect',kind:'plant',id:planted.id})
      tick(s,p.firstGrowthSec*1.12+1)
    }
    if(!p.sourceRegion){
      const parents=D.recipes.find(r=>r.result===species&&r.kind==='main')!.parents
      for(let i=0;i<32&&total(s.seeds.filter(g=>g.species===species&&g.rarity===0))+pair(0).length<2;i++){
        experiment(parents.map(parent=>allPlants(s).find(g=>g.species===parent)!.id))
      }
    }
    while(pair(0).length<2)place(0)
    for(let rank=1;rank<=4;rank++){
      const count=rank===4?1:2
      for(let i=0;pair(rank).length<count&&i<24;i++){
        if(s.seeds.some(g=>g.species===species&&g.rarity===rank))place(rank)
        else if(rank>=2&&pair(rank).length)experiment([pair(rank)[0].id])
        else experiment(pair(rank-1).slice(0,2).map(g=>g.id))
      }
      expect(pair(rank).length).toBeGreaterThanOrEqual(count)
    }
    // Keep a legendary representative. Discarding lower ranks is a
    // separate, explicitly confirmed choice after checking the almanac.
    for(const g of beds().filter(g=>g.id!==pair(4)[0].id))act({type:'discard',id:g.id,confirm:true})
    expect(validState(s)).toBe(true)
  }
  for(const [i,d] of decorations.entries()){
    const region=s.regions[Math.floor(i/10)]
    if(region!==s.region)act({type:'travel',region})
    money(d.cost)
    act({type:'decorate',id:d.id,slot:i%10})
  }
  for(const branch of Object.keys(D.knowledge.branches))while(nextNode(s,branch))act({type:'learn',branch})
  expect(s.records).toHaveLength(150)
  expect(s.leaves).toBe(595)
  expect(Object.keys(s.placements)).toHaveLength(30)
  expect(s.knowledge).toHaveLength(12)
  save('collection')
  console.info(JSON.stringify({records:s.records.length,jobs:s.stats.experiments,active:s.active,decor:s.decor.length,leaves:s.leaves}))
},240000)

it.each(strategies)('V2 full story from starter resources, $id', s => { run(s) }, 30000)

// Optional experiment on configuration copies only. Never edit the checked-in
// catalog or any player state. Restore prices before the next test can run.
if (process.env.GARDEN_BALANCE === '1') {
  const settings = [
    {name:'original', valley:650, moonwood:1600, scale:[1,1,1]},
    {name:'mid', valley:2800, moonwood:9600, scale:[1.6,2.5,2.5]},
    {name:'high', valley:4800, moonwood:19600, scale:[2.2,4,2.8]},
    {name:'balanced', valley:3600, moonwood:14000, scale:[1.8,3,1.5]}
  ]
  for (const setting of settings) it.each(strategies)('V2 limited input ' + setting.name + ' $id', strategy => {
    const saved = D.regions
    try {
      D.regions = structuredClone(initial.regions)
      D.regions[1].gate!.cost = setting.valley
      D.regions[2].gate!.cost = setting.moonwood
      for (const [i,r] of D.regions.entries()) r.unlockCosts = r.unlockCosts.map((c,j) =>
        !i && j<2 ? c : Math.round(c * setting.scale[i]))
      run(strategy, 5)
    } finally { D.regions = saved }
  }, 30000)
}

