import { D, P, busy, common, type GameState, type Genome, type Plant, type Slot } from './model'
import { addSeed, addStack, capacity, createPlant, defect, fruitPrice, ordinaryStock,
  protectedPlant, resetCycle, takeSeed, total, trait, used } from './economy'

const N = D.nursery
const ratio = D.seeds.fruitPerExtraction

export function baseSeconds(p: Genome & {mature:boolean}) {
  const d = P[p.species]
  return p.mature && d.regrowthSec
    ? d.regrowthSec * (1 + trait(p, 'rebloom') + defect(p, 'weak_bloom'))
    : d.firstGrowthSec * (1 + trait(p, 'early') + defect(p, 'slow'))
}

export function productionCycle(s: GameState, p: Plant) {
  const bonus = D.knowledge.branches.harmony[2]
  return baseSeconds(p) * N.cycleMultiplier / (1 + (s.knowledge.includes(bonus.id) ? bonus.rateBonus! : 0))
}

export function productionRemaining(s: GameState, index: number) {
  const p = s.slots[index]?.plant
  return p ? (1 - p.progress) * productionCycle(s, p) : 0
}

export function assign(s: GameState, index: number, id: number, mode: Slot['mode']) {
  const slot = s.slots[index]
  if (!slot || index >= N.productionBeds[s.nursery]) throw Error('locked')
  if (slot.plant || slot.species) throw Error('occupied')
  if (mode !== 'seed' && mode !== 'fruit') throw Error('invalid')
  if (busy(s, id)) throw Error('busy')
  const bed = s.beds.find(b => b.plant?.id === id)
  const stored = s.storage.findIndex(p => p.id === id)
  const p = bed?.plant ?? s.storage[stored]
  if (!p) throw Error('stale')
  if (protectedPlant(s, p)) throw Error('protected')
  if (bed) {
    bed.plant = null
    bed.replant = null
  } else s.storage.splice(stored, 1)
  s.slots[index] = { species: p.species, plant: p, mode, remainder: 0 }
}

export function withdraw(s: GameState, index: number) {
  const slot = s.slots[index]
  if (!slot?.species) throw Error('empty')
  if (slot.plant && s.storage.length >= N.storagePlants[s.nursery]) throw Error('storage')
  // An odd fruit stays bound to its species until withdrawal. Never combine
  // residues across crops, nor lose them when replacing an assignment.
  if (slot.remainder) {
    if (used(s) + slot.remainder > capacity(s)) throw Error('full')
    const g = common(slot.species)
    addStack(s, s.fruit, g, slot.remainder, fruitPrice(g))
  }
  if (slot.plant) s.storage.push(slot.plant)
  s.slots[index] = { plant: null, species: null, mode: 'fruit', remainder: 0 }
}

function guaranteed(s: GameState, species: string) {
  return D.seeds.firstHybridHarvestGuaranteed && P[species].generation > 1 && !s.firstHarvest.includes(species)
}

function output(s: GameState, slot: Slot) {
  const count = slot.plant!.yield
  return slot.mode === 'seed'
    ? { fruit: 0, seeds: Math.floor((count + slot.remainder) / ratio), remainder: (count + slot.remainder) % ratio }
    : { fruit: count, seeds: Number(guaranteed(s, slot.species!)), remainder: 0 }
}

function room(s: GameState, fruit: number, seeds: number) {
  return total(s.bufferFruit) + fruit <= N.fruitCapacity[s.nursery] &&
    total(s.bufferSeeds) + seeds <= N.seedCapacity[s.nursery]
}

export function productionStatus(s: GameState, index: number) {
  const slot = s.slots[index]
  if (!slot?.species) return 'idle'
  if (!slot.plant) {
    const species = slot.species
    if (!ordinaryStock(s, species)) return 'empty'
    // Second and subsequent sowings are ordinary and have deterministic base
    // output. Do not spend one more seed after the buffer fills.
    const n = P[species].fruitCount
    const feeds = slot.mode === 'fruit'
    if (!room(s, feeds ? n : 0, feeds ? Number(guaranteed(s, species)) : Math.floor((n + slot.remainder) / ratio))) return 'full'
    return 'ready'
  }
  if (protectedPlant(s, slot.plant)) return 'protected'
  if (slot.plant.readyAt === null) return 'growing'
  const {fruit, seeds} = output(s, slot)
  return room(s, fruit, seeds) ? 'ready' : 'full'
}

// Called on production deadlines in stable slot order. Harvested seeds stay in
// bufferSeeds, never becoming inputs until the owner explicitly collects them.
export function serviceProduction(s: GameState) {
  for (const [i, slot] of s.slots.entries()) {
    if (productionStatus(s, i) !== 'ready') continue
    const p = slot.plant
    if (p) {
      const out = output(s, slot)
      if (out.fruit) addStack(s, s.bufferFruit, p, out.fruit, fruitPrice(p))
      if (out.seeds) addStack(s, s.bufferSeeds, common(p.species), out.seeds, 0)
      if (!s.firstHarvest.includes(p.species)) s.firstHarvest.push(p.species)
      slot.remainder = out.remainder
      if (P[p.species].lifecycle === 'single') slot.plant = null
      else resetCycle(p)
    }
    if (!slot.plant && productionStatus(s, i) === 'ready') {
      const g = takeSeed(s, common(slot.species!), 1)
      slot.plant = createPlant(s, g)
    }
  }
}

export function collectProduction(s: GameState) {
  let space = capacity(s) - used(s)
  if (!s.bufferSeeds.length && (!space || !s.bufferFruit.length)) throw Error(space ? 'empty' : 'full')
  for (const item of s.bufferFruit) {
    const n = Math.min(space, item.count)
    if (!n) break
    addStack(s, s.fruit, item, n, item.price)
    item.count -= n
    space -= n
  }
  s.bufferFruit = s.bufferFruit.filter(b => b.count)
  for (const item of s.bufferSeeds) addSeed(s, item, item.count)
  s.bufferSeeds = []
}
