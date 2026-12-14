import { D, P, common, same, type GameState, type Job, type Plant, type Stack } from '../domain/model'
import { capacity, fruitPrice, total } from '../domain/economy'
import { neighbours } from '../domain/garden'
import { crossWeights, hybridWeights, terms, validGenome } from '../domain/genetics'
import { decorations, earnedAchievements, progress, tasks } from '../application'

const G = D.genetics
const N = D.nursery
const K = D.knowledge
const integer = (n: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= min && n <= max
const finite = (n: number, max = Number.MAX_SAFE_INTEGER) => Number.isFinite(n) && n >= 0 && n <= max
const flag = (value: boolean) => typeof value === 'boolean'
const object = (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value)
const unique = (ids: string[]) => Array.isArray(ids) && ids.every(id => typeof id === 'string') &&
  new Set(ids).size === ids.length
const species = (id: string) => typeof id === 'string' && Object.hasOwn(P, id)
const maxQuality = Math.max(...D.plants.map(p => p.aura?.kind === 'quality' ? p.aura.percent : 0)) / 100 *
  (1 + Math.max(...G.traitStrength.aura)) * (1 + K.branches.harmony[0].strengthBonus!)

function collection(s: GameState) {
  if (![s.regions, s.obtained, s.matured, s.records, s.recipes, s.firstHarvest, s.knowledge,
    s.projects, s.decor, s.achievements].every(unique)) return false
  if (!s.regions.includes(s.region) || !s.regions.every((id, i) => D.regions[i]?.id === id) ||
      !Object.keys(D.starter.seeds).every(id => s.obtained.includes(id))) return false
  const known = new Set(s.obtained)
  const matured = new Set(s.matured)
  if (!s.obtained.every(id => species(id) && (P[id].sourceRegion ? s.regions.includes(P[id].sourceRegion!) :
    D.recipes.some(r => r.result === id && s.recipes.includes(r.id))))) return false
  if (!s.recipes.every(id => D.recipes.some(r => r.id === id && s.lab >= r.minLabLevel &&
    known.has(r.result) && r.parents.every(p => matured.has(p))))) return false
  if (!s.matured.every(id => known.has(id) && s.records.some(key => key.startsWith(id + ':'))) ||
      !s.firstHarvest.every(id => matured.has(id))) return false
  let earned = s.matured.reduce((n, id) => n + K.firstSpecies[P[id].generation - 1], 0)
  for (const key of s.records) {
    const [id, rank] = key.split(':')
    if (!matured.has(id) || !/^[0-4]$/.test(rank) || key !== id + ':' + rank) return false
    earned += K.firstRarity[Number(rank)]
  }
  const branches = Object.values(K.branches)
  for (const id of s.knowledge) {
    const branch = branches.find(nodes => nodes.some(n => n.id === id))
    if (!branch) return false
    const index = branch.findIndex(n => n.id === id)
    if (index && !s.knowledge.includes(branch[index - 1].id)) return false
    earned -= K.branchCosts[index]
  }
  if (s.leaves !== earned) return false
  if (!s.projects.every(id => D.projects.some(p => p.id === id && matured.has(p.species))) ||
      !s.decor.every(id => decorations.some(d => d.id === id &&
        (!d.unlock || s.projects.includes(d.unlock) || s.achievements.includes(d.unlock)))) ||
      !object(s.placements) || !unique(Object.values(s.placements))) return false
  if (!Object.entries(s.placements).every(([slot, id]) => s.decor.includes(id) &&
    s.regions.some(region => slot.startsWith(region + ':') && /^[0-9]$/.test(slot.slice(region.length + 1))))) return false
  const earnedIds = earnedAchievements(s)
  return s.achievements.every(id => earnedIds.includes(id)) &&
    (!s.day || s.achievements.length === earnedIds.length)
}

function plots(s: GameState, plant: (p: Plant) => boolean) {
  if (!Array.isArray(s.beds) || s.beds.length !== D.regions.reduce((n, r) => n + r.width * r.height, 0)) return false
  let offset = 0
  for (const region of D.regions) {
    const start = s.regions.includes(region.id) ? region.startOpen : []
    const connected = new Set(start.map(i => offset + i))
    for (const index of connected) {
      if (!s.beds[index].level) return false
      for (const i of neighbours(s, index)) if (s.beds[i].level) connected.add(i)
    }
    for (let i = 0; i < region.width * region.height; i++) {
      const b = s.beds[offset + i]
      if (b.index !== i || b.region !== region.id || !integer(b.level, 0, D.beds.speed.length) ||
        !flag(b.auto) || !!b.level !== connected.has(offset + i) ||
        (b.replant !== null && (!b.level || !s.obtained.includes(b.replant))) ||
        (b.plant !== null && (!b.level || !plant(b.plant)))) return false
    }
    offset += region.width * region.height
  }
  return true
}

function experiments(s: GameState, parents: Map<number, Plant>, takeId: (id: number) => boolean) {
  if (!object(s.pity) || !Array.isArray(s.jobs) || s.jobs.length > D.lab.slots[s.lab] ||
    s.jobs.length > s.stats.experiments) return false
  for (const [key, count] of Object.entries(s.pity)) {
    const [id, rank] = key.split(':')
    if (!s.matured.includes(id) || !/^[1-4]$/.test(rank) || key !== id + ':' + rank ||
      !integer(count, 1, G.guaranteeAt[Number(rank)] - 1)) return false
  }
  const locked = new Set<number>()
  function validJob(job: Job) {
    if (!takeId(job.id) || !validGenome(job.result) || !Array.isArray(job.parents) ||
        !integer(job.parents.length, 1, 3) || new Set(job.parents).size !== job.parents.length ||
        !Array.isArray(job.snapshots) || job.snapshots.length !== job.parents.length ||
        !Array.isArray(job.weights) || job.weights.length !== G.rarities.length ||
        !job.weights.every(n => finite(n, 100)) || !job.weights[job.result.rarity]) return false
    for (const [i, id] of job.parents.entries()) {
      const sample = job.snapshots[i]
      if (!integer(id, 1, job.id - 1) || !validGenome(sample) ||
        !s.records.includes(sample.species + ':' + sample.rarity)) return false
      // Completed slots retain their snapshots even after an annual parent is harvested.
      if (job.end > s.time) {
        const p = parents.get(id)
        if (!p?.mature || locked.has(id) || !same(p, sample)) return false
        locked.add(id)
      }
    }
    const t = terms(job.snapshots, job.cost === D.lab.guidedCost)
    if (!t || t.species !== job.result.species || job.recipe !== t.recipe || t.cost !== job.cost ||
      s.lab < t.minLevel || !finite(job.end, s.time + t.seconds + 1e-6) || job.end < t.seconds) return false
    const odds = (expected: number[]) => expected.every((w, index) => Math.abs(job.weights[index] - w) < 1e-8)
    const [a, b] = job.snapshots
    if (t.mode === 'clone') return a.rarity >= G.rarities.indexOf(D.lab.cloneMinRarity) &&
      same(a, job.result) && odds(G.rarities.map((_, i) => i === a.rarity ? 100 : 0))
    if (t.mode === 'hybrid') return odds(hybridWeights(job.snapshots))
    return odds(crossWeights(a, b, false).weights) || odds(crossWeights(a, b, true).weights)
  }
  return s.jobs.every(validJob)
}

function orders(s: GameState, takeId: (id: number) => boolean) {
  if (!Array.isArray(s.orders) || !integer(s.orders.length, 1, D.orders.slotsByRegion[s.regions.length - 1]) ||
    (s.reserved !== null && !s.orders.some(o => o.id === s.reserved && o.lines.length))) return false
  return s.orders.every(o => {
    if (!takeId(o.id) || !Array.isArray(o.lines) || !finite(o.refreshAt, s.active + D.orders.refreshSec + 1e-6) ||
      !integer(o.reward)) return false
    if (!o.lines.length) return !o.reward && o.refreshAt > 0
    if (o.refreshAt || !o.reward || o.lines.length > 2) return false
    let value = 0
    for (const l of o.lines) {
      if (!s.obtained.includes(l.species) || !integer(l.count, 1, 2 * P[l.species].fruitCount) ||
        (l.rarity !== undefined && !integer(l.rarity, 0, G.rarities.length - 1)) ||
        (l.trait !== undefined && (typeof l.trait !== 'string' || !Object.hasOwn(G.traitStrength, l.trait)))) return false
      value += l.count * P[l.species].fruitPrice * G.fruitPriceMultiplier[l.rarity ?? 0]
    }
    const [low, high] = D.orders.rewardMultiplierRange
    return o.reward >= Math.round(value * low) && o.reward <= Math.round(value * high * (1 + K.branches.trade[0].rewardBonus!))
  })
}

function validate(s: GameState): boolean {
  if (!object(s) || !integer(s.rng, 0, 0xffffffff) || !integer(s.nextId, 1, Number.MAX_SAFE_INTEGER - 1) ||
      !finite(s.time) || !finite(s.active, s.time + 1e-6) || !integer(s.coins) || !integer(s.leaves) ||
      !integer(s.lab, 0, D.lab.slots.length - 1) || !integer(s.basket, 1, D.inventory.fruitCapacity.length) ||
      !integer(s.nursery, 0, N.storagePlants.length - 1) || !integer(s.helper, 0, D.helper.levelCosts.length - 1) ||
      !flag(s.rescued) || !integer(s.day) || !integer(s.pending) ||
      !finite(s.adAt, s.active + progress.ad.cooldown + 1e-6) || !integer(s.ads, 0, progress.ad.limit) ||
      !Array.isArray(s.daily) || s.daily.length !== 4 || !s.daily.every(n => integer(n)) ||
      !object(s.stats) || !flag(s.stats.cleanTriple) ||
      ![s.stats.planted, s.stats.harvested, s.stats.sold, s.stats.orders, s.stats.experiments].every(n => integer(n)) ||
      !collection(s) || s.daily[0] > s.stats.harvested || s.daily[1] > s.matured.length + s.stats.experiments ||
      s.daily[2] > s.stats.orders || s.daily[3] > 7) return false
  // Persisted daily progress and its reward flags form a single transaction.
  if (s.day && tasks(s).some(t => t.done !== (t.value >= t.amount))) return false
  const h = s.helperOptions
  if (![h.harvest, h.replant, h.sell, h.extract].every(flag) || !s.regions.includes(h.second) ||
      !finite(s.helperAt) || !['', 'full', 'protected', 'empty', 'seeds', 'working', 'idle'].includes(s.helperStatus)) return false
  const seen = new Set<number>()
  const parents = new Map<number, Plant>()
  function takeId(id: number) {
    if (!integer(id, 1, s.nextId - 1) || seen.has(id)) return false
    seen.add(id)
    return true
  }
  function stock(items: Stack[], isSeed: boolean, cap = Number.MAX_SAFE_INTEGER, buffer = false) {
    if (!Array.isArray(items) || !integer(total(items), 0, cap)) return false
    const keys = new Set<string>()
    for (const b of items) {
      if (!takeId(b.id) || !validGenome(b) || !s.obtained.includes(b.species) || !flag(b.protected) ||
          !integer(b.count, 1)) return false
      if (isSeed ? b.price !== 0 || (buffer && !same(b, common(b.species))) :
        !integer(b.price, fruitPrice(b), fruitPrice(b, maxQuality))) return false
      const key = [b.species, b.rarity, b.traits.join(','), b.defect, b.price].join(':')
      if (keys.has(key)) return false
      keys.add(key)
    }
    return true
  }
  function plant(p: Plant, parent = true) {
    if (!takeId(p.id) || !validGenome(p) || !s.obtained.includes(p.species) ||
        !integer(p.cycle, 1) || !finite(p.progress, 1) || !flag(p.protected) || !flag(p.seed) ||
        p.mature !== (p.cycle > 1 || p.readyAt !== null) ||
        (p.mature && !s.records.includes(p.species + ':' + p.rarity)) ||
        (p.cycle > 1 && !P[p.species].regrowthSec)) return false
    if (p.readyAt === null) {
      if (p.progress === 1 || p.yield !== 0 || p.seed) return false
    } else if (p.progress !== 1 || !finite(p.readyAt, s.time + 1e-6) ||
      !integer(p.yield, 1, 2 * P[p.species].fruitCount)) return false
    if (parent) parents.set(p.id, p)
    return true
  }
  return stock(s.seeds, true) && stock(s.fruit, false, capacity(s)) &&
    stock(s.bufferFruit, false, N.fruitCapacity[s.nursery], true) &&
    stock(s.bufferSeeds, true, N.seedCapacity[s.nursery], true) &&
    plots(s, plant) && Array.isArray(s.storage) && s.storage.length <= N.storagePlants[s.nursery] &&
    s.storage.every(p => plant(p)) && Array.isArray(s.slots) && s.slots.length === N.productionBeds[s.nursery] &&
    s.slots.every(slot => (slot.mode === 'seed' || slot.mode === 'fruit') && integer(slot.remainder, 0, 1) &&
      (slot.species === null || s.obtained.includes(slot.species)) &&
      (slot.plant === null || (slot.species === slot.plant.species && plant(slot.plant, false)))) &&
    orders(s, takeId) && experiments(s, parents, takeId)
}

export function validState(value: unknown): value is GameState {
  // Nested fields are untrusted JSON. Reject malformed or incomplete records without
  // changing either the in-memory session or the original storage bytes.
  try { return validate(value as GameState) } catch { return false }
}
