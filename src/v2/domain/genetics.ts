import { D, P, busy, random, uid, type GameState, type Genome, type Plant } from './model'
import { addSeed, profile } from './economy'

const G = D.genetics
const L = D.lab
const positive = Object.keys(G.traitStrength).sort()
const negative = Object.keys(G.defectEffect).sort()
export type LabCommand = { type: 'experiment'; ids: number[] } | { type: 'claim'; id: number }
export interface LabPreview {
  issue: string | null
  mode: 'hybrid' | 'cross' | 'clone'
  cost: number
  seconds: number
  minLevel: number
  /** Rarity probabilities in percent. */
  weights: number[]
  /** Null until the recipe is actually claimed. */
  result: string | null
  failures: number
  guarantee: number
  target: number
  inheritance: number
  defectChance: number
}

function positives(species: string) {
  const p = P[species]
  return positive.filter(t => (t !== 'rebloom' || p.regrowthSec > 0) && (t !== 'aura' || p.aura))
}

function defects(species: string, traits: string[]) {
  return negative.filter(t => (t !== 'weak_bloom' || P[species].regrowthSec > 0) &&
    !G.traitConflicts.some(([good, bad]) => bad === t && traits.includes(good)))
}

export function validGenome(g: Genome): boolean {
  if (!g || typeof g.species !== 'string' || !Object.hasOwn(P, g.species) ||
      !Number.isInteger(g.rarity) || !Array.isArray(g.traits) ||
      G.positiveSlots[g.rarity] !== g.traits.length) return false
  const allowed = positives(g.species)
  return g.traits.every((trait, i) => allowed.includes(trait) && (i === 0 || trait > g.traits[i - 1])) &&
    (g.defect === null || defects(g.species, g.traits).includes(g.defect))
}

/** Every unordered pair contributes equally, even in a three-parent recipe. */
export function hybridWeights(parents: Genome[]): number[] {
  const ranks = parents.map(p => p.rarity).sort()
  if (ranks.every(rank => rank === 0)) return [...G.hybridBaseWeights]
  const pairs = ranks.flatMap((rank, i) => ranks.slice(i + 1).map(r => G.rarityMatrix[rank][r]))
  const share = G.hybridParentWeight
  return G.hybridBaseWeights.map((weight, i) =>
    weight * (1 - share) + share * pairs.reduce((sum, row) => sum + row[i], 0) / pairs.length)
}

export function crossWeights(a: Genome, b: Genome, forced: boolean) {
  const row = G.rarityMatrix[a.rarity][b.rarity]
  const best = Math.max(a.rarity, b.rarity)
  const target = row.findIndex((weight, i) => i > best && weight > 0)
  const upper = row.slice(target).reduce((sum, w) => sum + w, 0)
  const weights = forced && target >= 0
    ? row.map((weight, i) => i < target ? 0 : weight * 100 / upper)
    : [...row]
  return { target, weights }
}

function inheritance(s: GameState, parents: Genome[]) {
  let inheritance = s.lab >= 5 ? G.labVInheritanceChance : G.inheritedTraitChance
  for (const p of parents) {
    if (p.traits.includes('stable')) {
      inheritance = Math.max(inheritance, G.traitStrength.stable[p.rarity >= 2 ? 1 : 0])
    }
  }
  const [inherit, , clean] = D.knowledge.branches.genetics
  if (s.knowledge.includes(inherit.id)) inheritance += inherit.chanceBonus!
  const defects = parents.filter(p => p.defect !== null).length
  const defectChance = G.defectChance[Math.min(defects, 2)] *
    (s.knowledge.includes(clean.id) ? clean.defectChanceMultiplier! : 1)
  return { inheritance: Math.min(0.95, inheritance), defectChance }
}

export function rollGenome(s: GameState, species: string, parents: Genome[],
  { weights, inheritance, defectChance }: Pick<LabPreview, 'weights' | 'inheritance' | 'defectChance'>): Genome {
  const roll = random(s) * 100
  let total = 0
  const rarity = weights.findIndex(weight => roll < (total += weight))
  const traits: string[] = []
  const pool = positives(species)
  const source = new Set(parents.flatMap(p => p.traits))
  const pick = (items: string[]) => items[Math.floor(random(s) * items.length)]
  while (traits.length < G.positiveSlots[rarity]) {
    const remaining = pool.filter(t => !traits.includes(t))
    const inherited = remaining.filter(t => source.has(t))
    const mutations = remaining.filter(t => !source.has(t))
    const takeInherited = inherited.length && (!mutations.length || random(s) < inheritance)
    traits.push(pick(takeInherited ? inherited : mutations))
  }
  let defect: string | null = null
  if (random(s) < defectChance) {
    const allowed = defects(species, traits)
    const inherited = allowed.filter(t => parents.some(p => p.defect === t))
    if (allowed.length) defect = pick(inherited.length ? inherited : allowed)
  }
  return { species, rarity, traits: traits.sort(), defect }
}

/** The same solver interprets offers and committed snapshots. */
export function terms(parents: Genome[], first: boolean) {
  const [a, b] = parents
  const generation = P[a.species].generation - 1
  if (parents.length === 1) {
    return {
      mode: 'clone' as const, recipe: null, species: a.species,
      minLevel: 3, cost: L.cloneCosts[generation], seconds: L.cloneDurationSec[generation]
    }
  }
  if (parents.length === 2 && a.species === b.species) {
    return {
      mode: 'cross' as const, recipe: null, species: a.species,
      minLevel: 2, cost: L.geneticsCosts[generation], seconds: L.geneticsDurationSec[generation]
    }
  }
  const signature = parents.map(p => p.species).sort().join('+')
  const recipe = D.recipes.find(r => [...r.parents].sort().join('+') === signature)
  if (!recipe) return null
  const guided = first && recipe.id === L.guidedRecipe
  return {
    mode: 'hybrid' as const, recipe: recipe.id, species: recipe.result,
    minLevel: recipe.minLabLevel, cost: guided ? L.guidedCost : recipe.cost,
    seconds: guided ? L.guidedDurationSec : recipe.durationSec
  }
}

function plan(s: GameState, ids: number[]) {
  const offer: LabPreview = {
    issue: 'parents', mode: 'hybrid', cost: 0, seconds: 0, minLevel: 1, weights: [], result: null,
    failures: 0, guarantee: 0, target: -1, inheritance: 0, defectChance: 0
  }
  if (!ids.length || ids.length > 3 || new Set(ids).size !== ids.length) return { offer }
  const sources = [...s.storage, ...s.beds.flatMap(b => b.plant ? [b.plant] : [])]
  const parents: Plant[] = []
  for (const id of [...ids].sort((a, b) => a - b)) {
    const plant = sources.find(p => p.id === id)
    if (!plant?.mature) return { offer }
    parents.push(plant)
  }
  const guided = !s.recipes.includes(L.guidedRecipe) && !s.jobs.some(j => j.recipe === L.guidedRecipe)
  const t = terms(parents, guided)
  if (!t) {
    offer.issue = 'incompatible'
    return { offer }
  }
  const { mode, minLevel, cost, seconds } = t
  Object.assign(offer, { mode, minLevel, cost, seconds })
  if (!t.recipe || s.recipes.includes(t.recipe)) offer.result = t.species
  const [a, b] = parents
  let key = ''
  if (mode === 'clone') {
    offer.weights = G.rarities.map((_, i) => i === a.rarity ? 100 : 0)
    offer.inheritance = 1
    offer.defectChance = Number(a.defect !== null)
  } else {
    Object.assign(offer, inheritance(s, parents))
    if (mode === 'hybrid') {
      offer.weights = hybridWeights(parents)
    } else {
      const { target, weights } = crossWeights(a, b, false)
      offer.weights = weights
      if (target >= 0) {
        key = a.species + ':' + target
        offer.target = target
        offer.guarantee = G.guaranteeAt[target]
        offer.failures = s.pity[key] ?? 0
        if (offer.failures + 1 >= offer.guarantee) offer.weights = crossWeights(a, b, true).weights
      }
    }
  }
  offer.issue = ids.some(id => busy(s, id)) ? 'busy'
    : s.lab < minLevel ? 'labLevel'
    : mode === 'clone' && a.rarity < G.rarities.indexOf(L.cloneMinRarity) ? 'cloneRare'
    : s.jobs.length >= L.slots[s.lab] ? 'slots'
    : s.coins < cost ? 'coins' : null
  return { offer, parents, t, key }
}

export function preview(s: GameState, ids: number[]): LabPreview {
  return plan(s, ids).offer
}

export function lab(s: GameState, c: LabCommand): void {
  if (c.type === 'claim') {
    const index = s.jobs.findIndex(j => j.id === c.id)
    const job = s.jobs[index]
    if (!job) throw Error('missing')
    if (job.end > s.time) throw Error('notReady')
    addSeed(s, job.result)
    if (job.recipe && !s.recipes.includes(job.recipe)) s.recipes.push(job.recipe)
    s.jobs.splice(index, 1)
    return
  }
  const { offer, parents, t, key } = plan(s, c.ids)
  if (offer.issue || !parents || !t) throw Error(offer.issue ?? 'parents')
  const snapshots = parents.map(profile)
  const result = t.mode === 'clone' ? profile(snapshots[0]) : rollGenome(s, t.species, snapshots, offer)
  if (key) {
    if (result.rarity >= offer.target) delete s.pity[key]
    else s.pity[key] = offer.failures + 1
  }
  s.coins -= t.cost
  s.stats.experiments++
  s.jobs.push({
    id: uid(s), parents: parents.map(p => p.id), snapshots, result,
    recipe: t.recipe, end: s.time + t.seconds, cost: t.cost, weights: offer.weights
  })
}
