import { describe, expect, it } from 'vitest'
import { D, P, common, createState, type GameState, type Genome } from '../src/v2/domain/model'
import { auras, canRescue, farm, harvestable, neighbours, protectedPlant, remaining } from '../src/v2/domain/garden'
import { addSeed, addStack, capacity, createPlant, extractable, fruitPrice, quickSale, saleValue, seedCount, total, used } from '../src/v2/domain/economy'
import { productionStatus } from '../src/v2/domain/nursery'
import { orderProgress, orderReady, refreshOrders, reserved } from '../src/v2/domain/orders'
import { advance } from '../src/v2/domain/simulation'

const radish = common('radish')
const strawberry = common('strawberry')
const sunflower = common('sunflower')
function put(s: GameState, i: number, g: Genome) {
  const p = createPlant(s, g)
  s.beds[i].plant = p
  s.beds[i].replant = g.species
  return p
}

function production(level = 2) {
  const s = createState(123)
  s.nursery = level
  s.slots = Array.from({length: D.nursery.productionBeds[level]}, () =>
    ({plant: null, species: null, remainder: 0, mode: 'fruit'}))
  return s
}

describe('V2 garden', () => {
  it('validates a whole batch before buying or consuming any seed', () => {
    const s = createState()
    const before = structuredClone(s)
    for (const beds of [[8, 8], [8, 11], [8, 40]]) {
      expect(() => farm(s, {type: 'plant', genome: radish, beds, buy: true})).toThrow()
      expect(s).toEqual(before)
    }
    for (const species of ['moonflower', 'solar_strawberry', 'blueberry']) {
      expect(() => farm(s, {type: 'buy', species, count: 1})).toThrow('locked')
    }
    farm(s, {type: 'plant', beds: [8, 9, 12], genome: radish, buy: true})
    expect(s.coins).toBe(24)
    expect(seedCount(s, radish)).toBe(0)
    expect(new Set(s.beds.flatMap(b => b.plant ? [b.plant.id] : [])).size).toBe(3)
  })

  it('honours the first maturity instant for neighbours, rejects wraparound and stacks only the strongest aura', () => {
    const s = createState()
    expect(neighbours(s, 15)).toEqual([11,14])
    expect(neighbours(s, 16)).toEqual([17,20])
    expect(neighbours(s, 3)).not.toContain(4)
    put(s, 8, sunflower)
    put(s, 13, {...sunflower, rarity: 2, traits: ['aura']})
    const berry = put(s, 9, common('blueberry'))
    advance(s, 50)
    expect(berry.progress).toBeCloseTo((40 + 10 * 1.12) / 60)
    expect(auras(s, 9).growth).toBeCloseTo(0.12)
    expect(auras(s, 8).growth).toBe(0)
    const snapshot = structuredClone(berry)
    farm(s, {type: 'swap', from: 9, to: 12})
    expect(s.beds[12].plant).toEqual(snapshot)
    s.nursery = 1
    farm(s, {type: 'store', id: berry.id})
    advance(s, 3600, true)
    expect(s.storage[0]).toEqual(snapshot)
    farm(s, {type: 'place', id: berry.id, bed: 9})
    s.beds[9].level = 5
    expect(remaining(s, 9)).toBeCloseTo((60 - 51.2) / 1.12 / 1.6)
  })

  it('locks quality in the fruit lot and rejects replaying a perennial harvest', () => {
    const s = createState()
    s.beds[9].level = 5
    const p = put(s, 9, strawberry)
    put(s, 8, common('clover'))
    advance(s, 45)
    const command = {type:'harvest' as const, bed:9, id:p.id, cycle:p.cycle}
    farm(s, command)
    expect(s.fruit[0].price).toBe(6480)
    expect(p.mature).toBe(true)
    farm(s, {type:'swap', from:8, to:12})
    advance(s, 3600)
    expect(() => farm(s, command)).toThrow('stale')
    expect(s.fruit[0].price).toBe(6480)
    for (let i=0; i<12; i++) {
      farm(s, {...command, cycle:p.cycle})
      advance(s, 25)
    }
    expect(s.fruit[1].price).toBe(6000)
    expect(s.beds[9].plant?.id).toBe(p.id)
    expect(s.leaves).toBe(10)
  })

  it('skips oversized harvests and leaves the rolled result intact while full', () => {
    const s = createState()
    const r = put(s, 8, radish)
    put(s, 9, strawberry)
    addStack(s, s.fruit, strawberry, capacity(s) - 2, fruitPrice(strawberry))
    advance(s, 30)
    const before = structuredClone(r)
    const rng = s.rng
    farm(s, {type:'harvestAll'})
    expect(used(s)).toBe(capacity(s))
    expect(s.beds[8].plant).toEqual(before)
    expect(() => farm(s, {type:'harvestAll'})).toThrow('full')
    expect(s.rng).toBe(rng)
    farm(s, {type:'sellAll'})
    farm(s, {type:'harvestAll'})
    expect(s.beds[8].plant).toBeNull()
    expect(used(s)).toBe(3)
  })

  it('saves a single-use unique genome exactly without generating a spare seed or rerolling', () => {
    const s = createState()
    const g = {...common('amber_root'), rarity: 2, traits: ['early']}
    const p = put(s, 8, g)
    advance(s, 120)
    expect(protectedPlant(s,p)).toBe(true)
    expect(harvestable(s,8)).toBe(false)
    expect(() => farm(s, {type:'harvestAll'})).toThrow('protected')
    const rng = s.rng
    farm(s, {type:'preserve', id:p.id})
    expect(s.rng).toBe(rng)
    expect(seedCount(s, g)).toBe(1)
    expect(s.firstHarvest).not.toContain(g.species)
    expect(() => farm(s, {type:'preserve', id:p.id})).toThrow('stale')
    farm(s, {type:'plant', beds:[8], genome:g})
    advance(s, 120)
    farm(s, {type:'harvest', bed:8, id:s.beds[8].plant!.id, cycle:1, confirm:true})
    expect(seedCount(s, common(g.species))).toBe(1)
    expect(seedCount(s, g)).toBe(0)
    expect(s.firstHarvest).toContain(g.species)
  })

  it('offers one emergency seed only with no recovery path', () => {
    const s = createState()
    s.coins = 0
    expect(canRescue(s)).toBe(false)
    s.seeds = []
    expect(canRescue(s)).toBe(true)
    farm(s, {type:'rescue'})
    expect(seedCount(s, radish)).toBe(1)
    s.seeds = []
    expect(canRescue(s)).toBe(false)
  })
})

describe('V2 trading and automation', () => {
  it('accounts for one shared stock in duplicate lines, protects the reserve, and pays only once', () => {
    const s = createState()
    refreshOrders(s)
    const o = s.orders[0]
    o.lines.push({...o.lines[0]})
    addStack(s, s.fruit, radish, 4, fruitPrice(radish))
    expect(orderProgress(s,o)).toEqual([3,1])
    expect(orderReady(s,o)).toBe(false)
    expect(() => farm(s, {type:'order', id:o.id})).toThrow('order')
    farm(s, {type:'reserve', id:o.id})
    expect(quickSale(s)).toBe(0)
    expect(extractable(s,'radish')).toBe(0)
    expect(() => farm(s,{type:'sell',kind:'fruit',id:s.fruit[0].id,count:1})).toThrow('confirm')
    addStack(s, s.fruit, radish, 4, fruitPrice(radish))
    expect(reserved(s, s.fruit[0].id)).toBe(6)
    expect(quickSale(s)).toBe(8)
    farm(s, {type:'sellAll'})
    farm(s, {type:'order', id:o.id})
    expect(s.coins).toBe(38 + o.reward)
    expect(s.helper).toBe(1)
    expect(s.reserved).toBeNull()
    expect(() => farm(s, {type:'order', id:o.id})).toThrow('stale')
  })

  it('pauses individual order deadlines offline', () => {
    const s = createState()
    refreshOrders(s)
    farm(s,{type:'reject',id:s.orders[0].id})
    advance(s,10)
    farm(s,{type:'reject',id:s.orders[1].id})
    advance(s,86400,true)
    advance(s,50)
    expect(s.orders[0].lines.length).toBeGreaterThan(0)
    expect(s.orders[1].lines.length).toBe(0)
    advance(s,10)
    expect(s.orders[1].lines.length).toBeGreaterThan(0)
    expect(s.coins).toBe(30)
  })

  it('avoids rounding arbitrage, supports cross-lot extraction and preserves protected lots', () => {
    const s = createState()
    s.knowledge.push('sales')
    addStack(s, s.fruit, strawberry, 11, 6480)
    const batch = s.fruit[0]
    const before = s.coins
    const price = saleValue(s,batch)
    for (let i=0; i<11; i++) farm(s,{type:'sell',kind:'fruit',id:batch.id,count:1})
    expect(s.coins-before).toBe(price)
    const rare = {...strawberry, rarity:2, traits:['early']}
    addStack(s, s.fruit, strawberry, 1, fruitPrice(strawberry))
    addStack(s, s.fruit, rare, 1, fruitPrice(rare))
    addStack(s, s.fruit, strawberry, 4, 6480)
    s.fruit[2].protected = true
    expect(extractable(s,'strawberry')).toBe(1)
    expect(extractable(s,'strawberry',true)).toBe(0)
    farm(s,{type:'extract',species:'strawberry',count:1})
    expect(seedCount(s,strawberry)).toBe(2)
    expect(seedCount(s,rare)).toBe(0)
    expect(used(s)).toBe(4)
    expect(quickSale(s)).toBe(0)
  })

  it('uses the same event order for fine and coarse time and does not buy helper seeds', () => {
    const s = createState(33)
    refreshOrders(s)
    put(s,8,sunflower)
    put(s,9,strawberry)
    put(s,12,radish)
    put(s,13,common('clover'))
    s.helper = 3
    s.helperAt = 10
    s.helperOptions.replant = s.helperOptions.sell = s.helperOptions.extract = true
    const fine = structuredClone(s)
    advance(s, 300.5)
    for (let i=0; i<3005; i++) advance(fine, 0.1)
    expect(fine).toEqual(s)
    expect(s.beds[8].plant?.species).toBe('sunflower')
    expect(s.coins).toBeGreaterThan(30)
    expect(s.stats.harvested).toBeGreaterThan(15)
    s.seeds = []
    s.fruit = []
    s.beds[9].plant = null
    s.helperOptions.sell = false
    const coins = s.coins
    advance(s,10)
    expect(s.coins).toBe(coins)
    expect(s.beds[9].plant).toBeNull()
  })

  it('respects disabled beds, selected second region and all-region coverage at levels III to V', () => {
    const s = createState(71)
    s.regions = D.regions.map(r => r.id)
    for (const i of [8, 9, 21, 33]) {
      s.beds[i].level = 1
      put(s,i,strawberry)
    }
    farm(s,{type:'bedAuto',bed:9,auto:false,replant:null})
    s.helper = 3
    s.helperAt = 30
    advance(s,30)
    const cycles = () => [8,9,21,33].map(i=>s.beds[i].plant!.cycle)
    expect(cycles()).toEqual([2,1,1,1])
    s.helper = 4
    farm(s,{type:'secondRegion',region:'moonwood'})
    advance(s,10)
    expect(cycles()).toEqual([2,1,1,2])
    s.helper = 5
    advance(s,10)
    expect(cycles()).toEqual([2,1,2,2])
  })

  it('does not spend a reserved or rare lot to replant empty beds', () => {
    const s = createState()
    s.helper = 3
    s.helperAt = 10
    s.seeds = []
    s.beds[8].replant = s.beds[9].replant = radish.species
    s.helperOptions.extract = s.helperOptions.replant = s.helperOptions.sell = true
    const g = {...radish,rarity:2,traits:['early']}
    addStack(s,s.fruit,radish,5,fruitPrice(radish))
    addStack(s,s.fruit,g,4,fruitPrice(g))
    farm(s,{type:'reserve',id:s.orders[0].id})
    advance(s,10)
    expect(s.beds[8].plant?.rarity).toBe(0)
    expect(s.beds[9].plant).toBeNull()
    expect(used(s)).toBe(3)
    expect(orderReady(s,s.orders[0])).toBe(true)
    expect(s.coins).toBe(30 + Math.round(4 * fruitPrice(g) / 1000))
  })
})

describe('V2 event-driven nursery', () => {
  it.each([2,3,4,5])('respects production caps at level %i without carrying over excess time', level => {
    const s = production(level)
    const p = put(s,8,strawberry)
    advance(s,30)
    farm(s,{type:'harvestAll'})
    farm(s,{type:'produce',id:p.id,slot:0,mode:'fruit'})
    advance(s,86400,true)
    const n = Math.floor(D.nursery.offlineHours[level] * 3600 / 150) * 2
    expect(total(s.bufferFruit)).toBe(n)
    advance(s,149)
    expect(total(s.bufferFruit)).toBe(n)
    advance(s,1)
    expect(total(s.bufferFruit)).toBe(n+2)
  })

  it.each([0, -30, 1800, 7200, 14400, 28800, 86400])('limits growth and offline production at %d seconds', seconds => {
    const s = production()
    const p = put(s, 8, strawberry)
    put(s, 9, strawberry)
    advance(s,30)
    farm(s,{type:'harvestAll'})
    farm(s,{type:'produce', slot:0, id:p.id, mode:'fruit'})
    s.helper = 3
    s.helperAt = 31
    s.helperOptions.sell = true
    advance(s, seconds, true)
    expect(s.active).toBe(30)
    expect(s.coins).toBe(30)
    expect(s.stats.harvested).toBe(2)
    expect(total(s.bufferFruit)).toBe(Math.floor(Math.max(0, Math.min(7200,seconds))/150)*2)
    expect(s.beds[9].plant?.cycle).toBe(2)
    expect(s.beds[9].plant?.progress).toBe(seconds > 0 ? 1 : 0)
  })

  it('carries one fruit per slot, never replants from buffer and accepts a partial collection', () => {
    const s = production()
    const p = put(s,8,radish)
    farm(s,{type:'produce',slot:0,id:p.id,mode:'seed'})
    advance(s,7200,true)
    expect(total(s.bufferSeeds)).toBe(4)
    expect(s.slots[0].remainder).toBe(1)
    expect(productionStatus(s,0)).toBe('empty')
    addStack(s,s.fruit,radish,capacity(s)-1,fruitPrice(radish))
    addStack(s,s.bufferFruit,strawberry,4,fruitPrice(strawberry))
    farm(s,{type:'collect'})
    expect(seedCount(s,radish)).toBe(4)
    expect(total(s.bufferFruit)).toBe(3)
    expect(used(s)).toBe(capacity(s))
    expect(() => farm(s,{type:'collect'})).toThrow('full')
  })

  it('keeps a full pending crop without consuming another seed or repeatedly rolling RNG', () => {
    const s = production()
    const p = put(s,8,radish)
    farm(s,{type:'produce',slot:0,id:p.id,mode:'fruit'})
    addStack(s,s.bufferFruit,radish,D.nursery.fruitCapacity[2],fruitPrice(radish))
    advance(s,90,true)
    expect(productionStatus(s,0)).toBe('full')
    const snapshot = structuredClone(p)
    const rng = s.rng
    advance(s,86400,true)
    expect(s.rng).toBe(rng)
    expect(s.slots[0].plant).toEqual(snapshot)
    expect(seedCount(s,radish)).toBe(2)
  })
})

describe('V2 controlled balance assays (isolated fixtures, not a playthrough)', () => {
  function oneHour(species: string, level: number, interval: number, neighbour?: string) {
    const s = createState(4726)
    const g = common(species)
    const d = P[species]
    s.regions = D.regions.map(r => r.id)
    s.coins = 0
    s.seeds = []
    s.firstHarvest.push(species)
    if (neighbour) {
      const n = put(s, 9, common(neighbour))
      advance(s, P[neighbour].firstGrowthSec)
      n.protected = true
    }
    const start = s.time
    put(s,8,g)
    s.beds[8].level = level
    let harvests = 0
    while (true) {
      const due = remaining(s,8)
      const delta = interval ? Math.ceil((due - 1e-6) / interval) * interval : due
      if (s.time + delta > start + 3600 + 1e-6) break
      advance(s,delta)
      const p = s.beds[8].plant!
      farm(s,{type:'harvest',bed:8,id:p.id,cycle:p.cycle,confirm:true})
      harvests++
      if (d.lifecycle === 'single' && !d.seedBuyPrice && !seedCount(s,g)) {
        farm(s,{type:'extract',species,count:1})
      }
      farm(s,{type:'sellAll'})
      if (!s.beds[8].plant) farm(s,{type:'plant',beds:[8],genome:g,buy:true})
    }
    return {harvests,coins:s.coins}
  }

  it('quantifies common-genome net yield for 30 species under three service regimes', () => {
    const rates = D.plants.map(({id}) => ({
      id, ideal:oneHour(id,1,0).coins/60, regular:oneHour(id,1,10).coins/60,
      improved:oneHour(id,5,10).coins/60
    }))
    expect(rates.every(r => r.ideal > 0 && r.regular > 0 && r.improved >= r.regular)).toBe(true)
    if (process.env.GARDEN_BALANCE === '1') console.info(JSON.stringify(rates))
  })

  it('measures auras as gains over control plots, including tick quantization', () => {
    const results = [
      ['radish','sunflower'], ['radish','star_orchid'], ['water_lily','mirror_lily'],
      ['shadow_violet','moon_fern'], ['shadow_violet','eclipse_flower'], ['amber_poppy','heart_of_forest']
    ].map(([plant,source]) => {
      const effect = (step:number) => {
        // A mature strawberry contributes no aura but consumes the same
        // two harvest rolls as the experimental neighbour.
        const bare = oneHour(plant,1,step,'strawberry')
        const aided = oneHour(plant,1,step,source)
        return {base:bare.coins, boosted:aided.coins, cycles:aided.harvests - bare.harvests}
      }
      return {plant,source,exact:effect(0),regular:effect(10)}
    })
    expect(results[0].exact.cycles).toBeGreaterThan(0)
    expect(results[2].exact.cycles).toBeGreaterThan(0)
    expect(results[3].regular.cycles).toBeGreaterThan(0)
    expect(results[4].exact.boosted).toBeGreaterThan(results[4].exact.base)
    if (process.env.GARDEN_BALANCE === '1') console.info(JSON.stringify(results))
  })
})

