import { expect, it } from 'vitest'
import { advance, execute, initialState } from '../src/game'
import { balance, breedingRecipes, plotCount, speciesInfo, valueScale } from '../src/game/config'
import { decorSlotUnlocked } from '../src/game/decor'
import { developmentDecorSlot, specialOrderLeaves } from '../src/game/development'
import { common, fruitCount, plantStats } from '../src/game/genetics'
import { productionSecondsLeft } from '../src/game/nursery'
import { catchUp } from '../src/game/offline'
import { basketCapacity, chance, cycleSeconds } from '../src/game/queries'
import { newPlant } from '../src/game/state'
import { parseSave } from '../src/persistence/migration'
import { commit, reject } from './helpers'
import oldValley from './fixtures/alpha06.json'

it('rewards maturity online and offline only once per species, even across a reload', () => {
  const state=initialState(29)
  commit(state,{type:'plant',plot:12,species:'radish'})
  commit(state,{type:'plant',plot:13,species:'radish'})
  expect(state.development.leaves).toBe(0)
  advance(state,cycleSeconds(state,12))
  expect(state.development).toEqual({leaves:5,purchased:[],claimed:['grown:radish']})
  commit(state,{type:'harvest',plot:12})
  commit(state,{type:'harvest',plot:13})
  expect(state.development.leaves).toBe(5)

  state.sold=true
  state.seeds.strawberry=1
  commit(state,{type:'cleanup',plot:12,expectedId:state.plots[12].plant!.id})
  commit(state,{type:'plant',plot:12,species:'strawberry',stock:common})
  state.passive.checkpoint=1000
  catchUp(state,1000+Math.ceil(cycleSeconds(state,12)*1000))
  expect(state.development.leaves).toBe(10)
  expect(parseSave(JSON.stringify(state))).toEqual(state)
})

it('validates purchases atomically and persists grown harvest and seed lots', () => {
  const state=initialState(67)
  const plot=12
  const radish=speciesInfo.radish
  commit(state,{type:'plant',plot,species:'radish'})
  const cycle=cycleSeconds(state,plot)
  reject(state,{type:'buyDevelopment',upgrade:'soil'},'noLeaves')
  state.development.leaves=100
  reject(state,{type:'buyDevelopment',upgrade:'harvest'},'developmentPrerequisite')
  reject(state,{type:'buyDevelopment',upgrade:'horizons'},'developmentPrerequisite')
  for (const upgrade of ['soil','harvest','seeds','breeder'] as const) {
    commit(state,{type:'buyDevelopment',upgrade})
  }
  expect(state.development.leaves).toBe(30)
  reject(state,{type:'buyDevelopment',upgrade:'soil'},'developmentPurchased')
  expect(cycleSeconds(state,plot)).toBeCloseTo(cycle/1.05)
  const hybrid=breedingRecipes.find(recipe=>recipe.result==='moonberry' && !recipe.alternate)!
  expect(chance(state,hybrid.result,hybrid.id)).toBeCloseTo(hybrid.baseChance+0.02)

  const plant=state.plots[plot].plant!
  plant.fruitRoll=0
  const unboosted=fruitCount(plantStats('radish',plant),0)
  advance(state,radish.cycleSec)
  state.rng=1850
  commit(state,{type:'harvest',plot})
  expect(state.basket[0].count).toBe(unboosted+1)
  expect(state.basket[0].lots[0].seedYield).toBe(radish.ownSeeds[1]+1)
  expect(parseSave(JSON.stringify(state))).toEqual(state)
})

it('applies sales, storage, nursery and landscaping upgrades to their gameplay paths', () => {
  const state=initialState(21)
  const capacity=basketCapacity(state)
  const plant=newPlant(1,'radish')
  const duration=productionSecondsLeft(state,plant)
  expect(decorSlotUnlocked(state,developmentDecorSlot)).toBe(false)
  state.development.leaves=85
  for (const upgrade of ['trade','storage','nursery','landscaping'] as const) {
    commit(state,{type:'buyDevelopment',upgrade})
  }
  expect(state.development.leaves).toBe(10)
  expect(basketCapacity(state)).toBe(capacity+20)
  expect(productionSecondsLeft(state,plant)).toBeCloseTo(duration/1.05)
  expect(decorSlotUnlocked(state,developmentDecorSlot)).toBe(true)
  expect(decorSlotUnlocked(state,'northwest')).toBe(false)
  state.coins=1000
  commit(state,{type:'buyDecor',decor:'bench',slot:developmentDecorSlot,replaceId:null})
  expect(parseSave(JSON.stringify(state))).toEqual(state)

  state.basket.push({id:state.nextId++,species:'radish',valueUnits:10*valueScale,count:10,profile:null,pollination:null,
    lots:[{size:10,remaining:10,seedYield:0,copyChance:0,copyPending:false,crossPending:false}]})
  const coins=state.coins
  commit(state,{type:'sell'})
  expect(state.coins-coins).toBe(103)
  state.seeds.radish=20
  const afterFruit=state.coins
  commit(state,{type:'sellSeeds',species:'radish',profile:common,count:20})
  expect(state.coins-afterFruit).toBe(41)
})

it('marks and rewards a qualifying order once per buyer while preserving normal order payouts', () => {
  const state=initialState(71)
  state.seeds.radish=10
  const offer={buyer:'collector',reward:25,requirements:[{kind:'seed',species:'radish',count:1}]} as const
  const order={...offer,requirements:[...offer.requirements],id:state.nextId++}
  state.orders.push(order)
  expect(specialOrderLeaves(state,order)).toBe(5)
  const coins=state.coins
  commit(state,{type:'fulfillOrder',id:order.id})
  expect(state.coins-coins).toBe(25)
  expect(state.development).toMatchObject({leaves:10,claimed:expect.arrayContaining(['task:firstOrder','order:collector'])})
  const repeated={...order,id:state.nextId++}
  state.orders.push(repeated)
  expect(specialOrderLeaves(state,repeated)).toBe(0)
  commit(state,{type:'fulfillOrder',id:repeated.id})
  expect(state.development.leaves).toBe(10)
})

it('credits known progress when migrating schema 14 and keeps a restored bridge available', () => {
  const state=initialState(73)
  commit(state,{type:'plant',plot:12,species:'radish'})
  advance(state,cycleSeconds(state,12))
  const {development,...legacy}=state
  expect(development.leaves).toBe(5)
  const restored=parseSave(JSON.stringify({...legacy,schemaVersion:14,balanceVersion:balance.version}))
  expect(restored).toEqual(state)
  if (!restored || restored==='future') throw Error('Expected migrated stage 05 save')
  expect(parseSave(JSON.stringify(restored))).toEqual(restored)
  expect(restored.plots).toHaveLength(plotCount)
  const valley=parseSave(JSON.stringify(oldValley))
  if (!valley || valley==='future') throw Error('Expected migrated Valley')
  const {development:priorDevelopment,...beforeDevelopment}=valley
  const migratedValley=parseSave(JSON.stringify({...beforeDevelopment,schemaVersion:14}))
  expect(priorDevelopment.purchased).toEqual(['landscaping','horizons'])
  expect(migratedValley).toEqual(valley)
  const invalid=structuredClone(restored)
  expect(execute(invalid,{type:'buyDevelopment',upgrade:'soil'})).toEqual({ok:false,reason:'noLeaves'})
  invalid.development.claimed.push('grown:radish')
  expect(parseSave(JSON.stringify(invalid))).toBeNull()
})
