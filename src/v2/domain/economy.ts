import { D, P, allPlants, common, same, uid, type GameState, type Genome, type Plant, type Stack } from './model'
import { reservations } from './orders'

const { genetics, knowledge: { branches: { trade } } } = D

export function quantity(n: number) {
  if (!Number.isSafeInteger(n) || n < 1) throw Error('quantity')
}

export function profile(g: Genome): Genome {
  return { species: g.species, rarity: g.rarity, traits: [...g.traits], defect: g.defect }
}

export function trait(g: Genome, id: keyof typeof genetics.traitStrength) {
  return g.traits.includes(id) ? genetics.traitStrength[id][Number(g.rarity >= 2)] : 0
}

export function defect(g: Genome, id: keyof typeof genetics.defectEffect) {
  return g.defect === id ? genetics.defectEffect[id] : 0
}

export const total = (stock: Stack[]) => stock.reduce((n, item) => n + item.count, 0)
export const used = (s: GameState) => total(s.fruit)
export const capacity = (s: GameState) => Math.round(D.inventory.fruitCapacity[s.basket - 1] *
  (1 + (s.knowledge.includes(trade[2].id) ? trade[2].capacityBonus! : 0)))

export function addStack(s: GameState, stock: Stack[], g: Genome, count: number, price: number) {
  quantity(count)
  const item = stock.find(b => b.price === price && same(b, g))
  if (item) {
    if (!Number.isSafeInteger(item.count + count)) throw Error('limit')
    item.count += count
  } else stock.push({ ...profile(g), id: uid(s), count, price, protected: false })
}

export const seedCount = (s: GameState, g: Genome) => s.seeds.find(b => same(b, g))?.count ?? 0

export function addSeed(s: GameState, g: Genome, count = 1) {
  addStack(s, s.seeds, g, count, 0)
  if (!s.obtained.includes(g.species)) s.obtained.push(g.species)
}

export function takeSeed(s: GameState, g: Genome, count: number): Genome {
  quantity(count)
  const i = s.seeds.findIndex(b => same(b, g))
  const pack = s.seeds[i]
  if (!pack || pack.count < count) throw Error('seeds')
  pack.count -= count
  if (!pack.count) s.seeds.splice(i, 1)
  return profile(pack)
}

export function createPlant(s: GameState, g: Genome): Plant {
  return { ...profile(g), id: uid(s), mature: false, cycle: 1, protected: false,
    readyAt: null, progress: 0, yield: 0, seed: false }
}

export function resetCycle(p: Plant) {
  p.cycle++
  p.progress = 0
  p.readyAt = null
  p.yield = 0
  p.seed = false
}

export function buyPrice(s: GameState, species: string) {
  const d = P[species]
  return d?.sourceRegion && s.regions.includes(d.sourceRegion) && d.seedBuyPrice ? d.seedBuyPrice : Infinity
}

export function buy(s: GameState, species: string, count: number) {
  quantity(count)
  const cost = count * buyPrice(s, species)
  if (!Number.isFinite(cost)) throw Error('locked')
  if (s.coins < cost) throw Error('coins')
  addSeed(s, common(species), count)
  s.coins -= cost
}

// When the last copy of an unusual genome or the only accessible source of a
// hybrid would vanish, require explicit consent. Fruit cannot recover a genome.
export function lastSource(s: GameState, g: Genome, except?: number) {
  const special = !same(g, common(g.species))
  if (!special && P[g.species].generation === 1) return false
  const another = (p: Stack | Plant) => p.id !== except &&
    (special ? same(p, g) : p.species === g.species)
  return !s.seeds.some(another) && !allPlants(s).some(another) && !s.bufferSeeds.some(another)
}

export function protectedPlant(s: GameState, p: Plant) {
  if (p.protected) return true
  if (P[p.species].lifecycle !== 'single') return false
  return p.species === 'sunflower' && !s.recipes.includes(D.lab.guidedRecipe) || lastSource(s, p, p.id)
}

export function ordinaryStock(s: GameState, species: string) {
  const g = common(species)
  const pack = s.seeds.find(b => same(b, g))
  return pack && !pack.protected ? pack.count : 0
}

// Price is locked at harvest in thousandths. A later trade skill only affects
// the sale itself. Subtracting rounded totals makes partial sales telescope.
export function fruitPrice(g: Genome, qualityBonus = 0) {
  return Math.round(1000 * P[g.species].fruitPrice * genetics.fruitPriceMultiplier[g.rarity] *
    (1 + trait(g, 'quality') + defect(g, 'small')) * (1 + qualityBonus))
}

function seedPrice(g: Genome) {
  const d = P[g.species]
  const base = d.seedBuyPrice ? Math.min(Math.floor(d.seedBuyPrice / 2), d.fruitPrice) : d.fruitPrice
  const traits = 1 + g.traits.length * D.seeds.seedTraitPrice - (g.defect ? D.seeds.seedDefectPenalty : 0)
  return base * genetics.seedPriceMultiplier[g.rarity] * traits
}

export function saleValue(s: GameState, item: Stack, count = item.count) {
  const price = item.price ? item.price / 1000 : seedPrice(item)
  const unit = price * (1 + (s.knowledge.includes(trade[1].id) ? trade[1].priceBonus! : 0))
  return Math.round(item.count * unit) - Math.round((item.count - count) * unit)
}

function credit(s: GameState, amount: number, count: number) {
  if (!Number.isSafeInteger(s.coins + amount)) throw Error('limit')
  s.coins += amount
  s.stats.sold += count
}

function freeFruit(s: GameState) {
  const locked = reservations(s)
  return s.fruit.map(b => ({ item: b, free: b.protected ? 0 : b.count - (locked.get(b.id) ?? 0) }))
}

// Keep two fruit for propagation when the last plant and seed of a hybrid
// have disappeared. Extraction is itself a recovery path, so excludes this hold.
function sellable(s: GameState) {
  const rows = freeFruit(s)
  const kept = new Map<string, number>()
  for (const { item } of rows) {
    const id = item.species
    if (!kept.has(id)) kept.set(id, lastSource(s, common(id)) ? D.seeds.fruitPerExtraction : 0)
  }
  for (const row of rows) {
    const id = row.item.species
    const hold = kept.get(id)!
    const n = Math.min(row.free, hold)
    row.free -= n
    kept.set(id, hold - n)
  }
  return rows
}

export function saleNeedsConfirmation(s: GameState, kind: 'seed' | 'fruit', b: Stack, count: number) {
  return b.protected || (kind === 'seed'
    ? count === b.count && lastSource(s, b, b.id)
    : (sellable(s).find(row => row.item.id === b.id)?.free ?? 0) < count)
}

export function sell(s: GameState, kind: 'seed' | 'fruit', id: number, count: number, confirm = false) {
  quantity(count)
  const stock = kind === 'seed' ? s.seeds : s.fruit
  const i = stock.findIndex(b => b.id === id)
  const b = stock[i]
  if (!b || b.count < count) throw Error('stale')
  if (!confirm && saleNeedsConfirmation(s, kind, b, count)) throw Error('confirm')
  credit(s, saleValue(s, b, count), count)
  b.count -= count
  if (!b.count) stock.splice(i, 1)
}

export const quickSale = (s: GameState) =>
  sellable(s).reduce((sum, {item, free}) => sum + saleValue(s, item, free), 0)

export function sellAll(s: GameState) {
  for (const { item, free } of sellable(s)) {
    if (!free) continue
    credit(s, saleValue(s, item, free), free)
    item.count -= free
  }
  s.fruit = s.fruit.filter(b => b.count)
}

export function consumeFruit(s: GameState, species: string, count: number, confirm = false, auto = false) {
  quantity(count)
  const rows = freeFruit(s).filter(({item}) => item.species === species && (!auto || !item.rarity))
    .sort((a,b) => a.item.price - b.item.price || a.item.id - b.item.id)
  if (rows.reduce((n, r) => n + r.item.count, 0) < count) throw Error('quantity')
  if (!confirm && rows.reduce((n, r) => n + r.free, 0) < count) throw Error('confirm')
  for (const {item, free} of rows) {
    const n = Math.min(count, confirm ? item.count : free)
    item.count -= n
    count -= n
    if (!count) break
  }
  s.fruit = s.fruit.filter(b => b.count)
}

export function availableFruit(s: GameState, species: string, auto = false) {
  return freeFruit(s).reduce((n, {item, free}) =>
    n + (item.species === species && (!auto || !item.rarity) ? free : 0), 0)
}

export function extractable(s: GameState, species: string, auto = false) {
  return Math.floor(availableFruit(s,species,auto) / D.seeds.fruitPerExtraction)
}

export function extract(s: GameState, species: string, count: number, confirm = false, auto = false) {
  quantity(count)
  consumeFruit(s, species, count * D.seeds.fruitPerExtraction, confirm, auto)
  addSeed(s, common(species), count)
}
