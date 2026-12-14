import { D, P, allPlants, busy, common, random, same, type GameState, type Genome, type Plant } from './model'
import { addSeed, addStack, buy, buyPrice, capacity, createPlant, defect, extract, extractable,
  fruitPrice, ordinaryStock, protectedPlant, quantity, quickSale, resetCycle, seedCount,
  sell, sellAll, takeSeed, trait, used } from './economy'
import { assign, baseSeconds, collectProduction, withdraw } from './nursery'
import { handleOrder } from './orders'
export { protectedPlant } from './economy'

// Plot numbers are global indices into GameState.beds. Plants and inventory
// stacks, in contrast, are addressed by their stable IDs, never by list order.
export type FarmCommand =
  | { type:'buy', species:string, count:number }
  | { type:'plant', beds:number[], genome:Genome, buy?:boolean }
  | { type:'harvest', bed:number, id:number, cycle:number, confirm?:boolean }
  | { type:'harvestAll', beds?:number[] }
  | { type:'preserve'|'discard', id:number, confirm?:boolean }
  | { type:'swap', from:number, to:number }
  | { type:'store', id:number }
  | { type:'place', id:number, bed:number }
  | { type:'protect', kind:'seed'|'fruit'|'plant', id:number }
  | { type:'bedAuto', bed:number, auto:boolean, replant:string|null }
  | { type:'helperOption', option:'harvest'|'sell'|'replant'|'extract', enabled:boolean }
  | { type:'secondRegion', region:string }
  | { type:'sell', kind:'seed'|'fruit', id:number, count:number, confirm?:boolean }
  | { type:'sellAll' }
  | { type:'extract', species:string, count:number, confirm?:boolean }
  | { type:'order'|'reject'|'reserve', id:number }
  | { type:'produce', slot:number, id:number, mode:'fruit'|'seed' }
  | { type:'withdraw', slot:number }
  | { type:'collect' }
  | { type:'rescue' }

export function neighbours(s: GameState, bed:number): number[] {
  const b = s.beds[bed]
  if (!b) return []
  const width = D.regions.find(r => r.id === b.region)!.width
  const x = b.index % width
  const y = Math.floor(b.index / width)
  return [bed-width, bed-1, bed+1, bed+width].filter(i => {
    const n = s.beds[i]
    return n?.region === b.region &&
      Math.abs(n.index % width - x) + Math.abs(Math.floor(n.index / width) - y) === 1
  })
}

type Aura = 'growth' | 'regrowth' | 'fertility' | 'quality'

function targetsPlant(rule:string | string[], g: Genome) {
  const plant = P[g.species]
  return rule === 'all' || rule === 'hybrid' && plant.generation > 1 ||
    rule === 'generation3plus' && plant.generation >= 3 || Array.isArray(rule) && rule.includes(plant.family)
}

const { botany, genetics, harmony } = D.knowledge.branches

export function auras(s: GameState, bed: number, target: Genome | null = s.beds[bed]?.plant) {
  const effects: Record<Aura, number> = { growth: 0, regrowth: 0, fertility: 0, quality: 0 }
  if (!target) return effects
  for (const i of neighbours(s, bed)) {
    const source = s.beds[i].plant
    if (!source?.mature) continue
    const a = P[source.species].aura
    if (!a || !targetsPlant(a.targets, target)) continue
    const power = a.percent / 100 * (1 + trait(source, 'aura')) *
      (1 + (s.knowledge.includes(harmony[0].id) ? harmony[0].strengthBonus! : 0))
    const key = a.kind as Aura
    effects[key] = Math.max(effects[key], power)
  }
  return effects
}

export function cycleSeconds(s: GameState, bed: number, seed?: Genome) {
  const b = s.beds[bed]
  const p = seed ? {...seed, mature:false} : b?.plant
  if (!p) return 0
  const bonus = p.mature ? botany[2] : botany[0]
  const rate = 1 + (s.knowledge.includes(bonus.id) ? bonus.rateBonus! : 0)
  const aura = auras(s, bed,p)[p.mature ? 'regrowth' : 'growth']
  return baseSeconds(p) / (D.beds.speed[b.level - 1] * (1 + aura) * rate)
}

export function remaining(s: GameState, bed: number) {
  return (1 - (s.beds[bed]?.plant?.progress ?? 0)) * cycleSeconds(s, bed)
}

// Roll once at maturity, even when the basket is full. Later changes to
// neighbours can change the quality price, never the number of items.
export function ripen(s: GameState, p: Plant, bed?: number) {
  if (p.readyAt !== null) return
  const info = P[p.species]
  p.readyAt = s.time
  p.progress = 1
  p.mature = true
  const fruitBonus = bed !== undefined && s.knowledge.includes(botany[1].id) ? botany[1].yieldBonus! : 0
  const expected = info.fruitCount * (1 + trait(p, 'fruitful') + defect(p, 'unfruitful')) * (1 + fruitBonus)
  p.yield = Math.floor(expected) + Number(random(s) < expected % 1)
  const fertile = bed !== undefined ? auras(s, bed).fertility : 0
  const seedBonus = s.knowledge.includes(genetics[1].id) ? genetics[1].seedBonus! : 0
  const chance = D.seeds.ordinaryHarvestChance * (1 + trait(p, 'seedy') + defect(p, 'sparse')) *
    (1 + fertile) * (1 + seedBonus)
  p.seed = random(s) < chance
  if (!s.matured.includes(p.species)) {
    s.matured.push(p.species)
    s.leaves += D.knowledge.firstSpecies[info.generation - 1]
  }
  const record = p.species + ':' + p.rarity
  if (!s.records.includes(record)) {
    s.records.push(record)
    s.leaves += D.knowledge.firstRarity[p.rarity]
  }
  if (p.traits.length === 3 && !p.defect) s.stats.cleanTriple = true
}

function openBed(s: GameState, index: number) {
  const b = s.beds[index]
  if (!Number.isInteger(index) || !b?.level || !s.regions.includes(b.region)) throw Error('locked')
  return b
}

export function costToPlant(s: GameState, g: Genome, count: number) {
  const missing = count - seedCount(s, g)
  return missing <= 0 ? 0 : same(g, common(g.species)) ? buyPrice(s, g.species) * missing : Infinity
}

function plant(s: GameState, beds: number[], g: Genome, allowBuy = false) {
  quantity(beds.length)
  if (new Set(beds).size !== beds.length) throw Error('invalid')
  for (const i of beds) if (openBed(s, i).plant) throw Error('occupied')
  const cost = costToPlant(s, g, beds.length)
  if (cost) {
    if (!allowBuy || !Number.isFinite(cost)) throw Error('seeds')
    buy(s, g.species, beds.length - seedCount(s, g))
  }
  const genome = takeSeed(s, g, beds.length)
  for (const i of beds) {
    s.beds[i].plant = createPlant(s, genome)
    s.beds[i].replant = genome.species
  }
  s.stats.planted += beds.length
}

function harvestBlock(s: GameState, i: number, confirm = false) {
  const p = s.beds[i]?.plant
  if (!p || p.readyAt === null) return 'notReady'
  if (P[p.species].lifecycle === 'single' && busy(s, p.id)) return 'busy'
  if (!confirm && protectedPlant(s, p)) return 'confirm'
  if (used(s) + p.yield > capacity(s)) return 'full'
  return ''
}

export const harvestable = (s: GameState, i: number) => !harvestBlock(s, i)

function harvest(s: GameState, i: number, id: number, cycle: number, confirm = false) {
  const b = openBed(s, i)
  const p = b.plant
  if (!p || p.id !== id || p.cycle !== cycle) throw Error('stale')
  const reason = harvestBlock(s, i, confirm)
  if (reason) throw Error(reason)
  const d = P[p.species]
  addStack(s, s.fruit, p, p.yield, fruitPrice(p, auras(s, i).quality))
  const first = !s.firstHarvest.includes(p.species)
  if (p.seed || first && d.generation > 1 && D.seeds.firstHybridHarvestGuaranteed) addSeed(s, common(p.species))
  if (first) s.firstHarvest.push(p.species)
  s.stats.harvested++
  if (d.lifecycle === 'single') b.plant = null
  else resetCycle(p)
}

function byDeadline(s: GameState) {
  return (a: number, b: number) =>
    (s.beds[a].plant?.readyAt ?? Infinity) - (s.beds[b].plant?.readyAt ?? Infinity) || a - b
}

function harvestAll(s: GameState, beds?: number[]) {
  const selected = beds ? [...new Set(beds)] : s.beds.map((_, i) => i)
  const candidates = selected.filter(i => s.beds[i]?.plant?.readyAt != null).sort(byDeadline(s))
  let reason = 'notReady'
  let done = false
  for (const i of candidates) {
    const block = harvestBlock(s, i)
    if (block) {
      if (block === 'full') reason = block
      else if (reason === 'notReady') reason = 'protected'
      continue
    }
    const p = s.beds[i].plant!
    harvest(s, i, p.id, p.cycle)
    done = true
  }
  if (!done) throw Error(reason)
}

export function canRescue(s: GameState) {
  return !s.rescued && s.coins < buyPrice(s, 'radish') && !s.pending &&
    !s.seeds.length && !s.fruit.length && !allPlants(s).length && !s.jobs.length &&
    !s.bufferSeeds.length && !s.bufferFruit.length && !s.slots.some(b => b.remainder > 0)
}

function store(s: GameState, id: number) {
  const b = s.beds.find(b => b.plant?.id === id)
  if (!b?.plant) throw Error('stale')
  if (s.storage.length >= D.nursery.storagePlants[s.nursery]) throw Error('storage')
  s.storage.push(b.plant)
  b.plant = null
  b.replant = null
}

function remove(s: GameState, id: number, preserve: boolean, confirm = false) {
  const b = s.beds.find(b => b.plant?.id === id)
  const i = s.storage.findIndex(p => p.id === id)
  const p = b?.plant ?? s.storage[i]
  if (!p) throw Error('stale')
  if (busy(s, id)) throw Error('busy')
  if (preserve) {
    if (!p.mature || P[p.species].lifecycle !== 'single') throw Error('notReady')
    addSeed(s, p)
  } else if (!confirm) throw Error('confirm')
  if (b) {
    b.plant = null
    b.replant = null
  } else s.storage.splice(i, 1)
}

// The caller commits this draft only on success. Queries and manual, bulk and
// automated paths intentionally share the same cost, harvest and sale logic.
export function farm(s: GameState, c: FarmCommand): void {
  switch (c.type) {
    case 'buy': return buy(s, c.species, c.count)
    case 'plant': return plant(s, c.beds, c.genome, c.buy)
    case 'harvest': return harvest(s, c.bed, c.id, c.cycle, c.confirm)
    case 'harvestAll': return harvestAll(s, c.beds)
    case 'preserve': case 'discard': return remove(s, c.id, c.type === 'preserve', c.confirm)
    case 'store': return store(s, c.id)
    case 'place': {
      const i = s.storage.findIndex(p => p.id === c.id)
      if (i < 0) throw Error('stale')
      const b = openBed(s, c.bed)
      if (b.plant) throw Error('occupied')
      b.plant = s.storage.splice(i, 1)[0]
      b.replant = b.plant.species
      return
    }
    case 'swap': {
      const a = openBed(s, c.from)
      const b = openBed(s, c.to)
      if (!a.plant || a === b) throw Error('invalid')
      ;[a.plant, b.plant] = [b.plant, a.plant]
      ;[a.replant, b.replant] = [b.replant, a.replant]
      return
    }
    case 'protect': {
      const rows = c.kind === 'plant' ? allPlants(s) : c.kind === 'fruit' ? s.fruit : s.seeds
      const item = rows.find(v => v.id === c.id)
      if (!item) throw Error('stale')
      item.protected = !item.protected
      return
    }
    case 'bedAuto': {
      const b = openBed(s, c.bed)
      if (c.replant !== null && !s.obtained.includes(c.replant)) throw Error('locked')
      b.auto = c.auto
      b.replant = c.replant
      return
    }
    case 'helperOption': {
      const level = { harvest: 1, replant: D.helper.replantMinLevel, sell: D.helper.sellMinLevel, extract: D.helper.extractMinLevel }
      if (!Object.hasOwn(level, c.option) || s.helper < level[c.option]) throw Error('locked')
      s.helperOptions[c.option] = c.enabled
      return
    }
    case 'secondRegion':
      if (s.helper < D.helper.multiRegionMinLevel || !s.regions.includes(c.region)) throw Error('locked')
      s.helperOptions.second = c.region
      return
    case 'sell': return sell(s, c.kind, c.id, c.count, c.confirm)
    case 'sellAll':
      if (!quickSale(s)) throw Error('empty')
      return sellAll(s)
    case 'extract': return extract(s, c.species, c.count, c.confirm)
    case 'order': case 'reject': case 'reserve': return handleOrder(s, c.id, c.type)
    case 'produce': return assign(s, c.slot, c.id, c.mode)
    case 'withdraw': return withdraw(s, c.slot)
    case 'collect': return collectProduction(s)
    case 'rescue':
      if (!canRescue(s)) throw Error('invalid')
      s.rescued = true
      return addSeed(s, common('radish'))
    default: throw Error('invalid')
  }
}

export function workGarden(s: GameState) {
  const {helper: level, helperOptions: opt} = s
  const {helper: rules} = D
  if (!level) return
  const eligible = s.beds.flatMap((b, i) => b.level && b.auto &&
    (b.region === s.region || level >= rules.allRegionMinLevel ||
      level >= rules.multiRegionMinLevel && b.region === opt.second) ? [i] : []).sort(byDeadline(s))
  const limit = rules.bedsPerTick[level]
  const visited = new Set<number>()
  let status = 'idle'
  if (opt.harvest) for (const i of eligible) {
    if (visited.size >= limit) break
    const p = s.beds[i].plant
    if (p?.readyAt == null) continue
    const block = harvestBlock(s, i)
    if (block) {
      if (block === 'full') status = block
      else if (status === 'idle') status = 'protected'
      continue
    }
    harvest(s, i, p.id, p.cycle)
    visited.add(i)
  }
  if (opt.replant && level >= rules.replantMinLevel) for (const i of eligible) {
    const b = s.beds[i]
    if (b.plant || !b.replant || visited.size >= limit && !visited.has(i)) continue
    const species = b.replant
    if (!ordinaryStock(s, species) && opt.extract && level >= rules.extractMinLevel &&
      !seedCount(s, common(species)) && extractable(s, species, true)) extract(s, species, 1, false, true)
    if (!ordinaryStock(s, species)) {
      if (status !== 'full') status = 'seeds'
      continue
    }
    plant(s, [i], common(species))
    visited.add(i)
  }
  const selling = opt.sell && level >= rules.sellMinLevel && quickSale(s) > 0
  if (selling) sellAll(s)
  s.helperStatus = status === 'idle' && (visited.size || selling) ? 'working' : status
}
