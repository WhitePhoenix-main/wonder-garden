import { expect, it } from 'vitest'
import { initialState } from '../src/game'
import { evolution, speciesInfo } from '../src/game/config'
import { common } from '../src/game/genetics'
import { productionCollectionPlan } from '../src/game/nursery'
import { basketCapacity } from '../src/game/queries'
import { harvestSaleValue } from '../src/game/pricing'
import { parseSave } from '../src/persistence/migration'
import { addLegacyFruit, commit, reject } from './helpers'

it('buys ordinary seed stock atomically, using the same unlock as paid planting',()=>{
  const state=initialState(29)
  state.coins=100
  reject(state,{type:'buySeeds',species:'sunflower',count:1},'seedLocked')
  reject(state,{type:'buySeeds',species:'radish',count:1.5},'invalidQuantity')
  reject(state,{type:'buySeeds',species:'radish',count:101},'noCoins')
  const startingSeeds=state.seeds.radish
  expect(commit(state,{type:'buySeeds',species:'radish',count:3})).toContain('SeedsPurchased')
  expect(state.coins).toBe(100-3*speciesInfo.radish.seedPrice!)
  expect(state.seeds.radish).toBe(startingSeeds+3)
  commit(state,{type:'buySeeds',species:'strawberry',count:1})
  expect(state.planted).not.toContain('strawberry')
  expect(parseSave(JSON.stringify(state))).toEqual(state)
})

it('rejects a stale market total and keeps the order reserve in a successful sale',()=>{
  const state=initialState(29)
  state.stallLevel=4
  state.trading.reserveOrders=true
  state.orders.push({id:state.nextId++,buyer:'merchant',requirements:[{kind:'fruit',species:'radish',count:3}],reward:evolution.orderMinReward})
  addLegacyFruit(state,7)
  const value=harvestSaleValue(state.basket[0],4,state)
  reject(state,{type:'sellMarketFruit',expectedValue:value+1},'itemChanged')
  expect(commit(state,{type:'sellMarketFruit',expectedValue:value})).toContain('Sold')
  expect(state.basket[0].count).toBe(3)
  reject(state,{type:'sellMarketFruit',expectedValue:value},'itemChanged')
})

it('collects the same whole batches the preview shows and transfers seed stock separately',()=>{
  const state=initialState(29)
  for(const count of [7,5,3]) addLegacyFruit(state,count)
  state.passive.basket=state.basket.splice(0)
  addLegacyFruit(state,basketCapacity(state)-8)
  state.passive.seeds.push({species:'radish',count:2,...common})
  const plan=productionCollectionPlan(state)
  expect(plan.toBasket.map(batch=>batch.count)).toEqual([7])
  expect(plan.retained.map(batch=>batch.count)).toEqual([5,3])
  const seeds=state.seeds.radish
  commit(state,{type:'collectProduction'})
  expect(state.passive.basket.map(batch=>batch.count)).toEqual([5,3])
  expect(state.passive.seeds).toEqual([])
  expect(state.seeds.radish).toBe(seeds+2)
})
