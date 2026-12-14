import { describe, expect, it } from 'vitest'
import { D, busy, common, createState, type GameState, type Genome } from '../src/v2/domain/model'
import { createPlant } from '../src/v2/domain/economy'
import { crossWeights, hybridWeights, lab, preview, rollGenome, validGenome } from '../src/v2/domain/genetics'
import { createStorage, parseSave } from '../src/v2/persistence/storage'

function parent(s: GameState, g: Genome) {
  const p = { ...createPlant(s, g), progress: 1, mature: true, readyAt: s.time, yield: 2 }
  s.storage.push(p)
  if (!s.obtained.includes(g.species)) s.obtained.push(g.species)
  if (!s.matured.includes(g.species)) {
    s.matured.push(g.species)
    s.leaves += 5
  }
  const record = g.species + ':' + g.rarity
  if (!s.records.includes(record)) {
    s.records.push(record)
    s.leaves += D.knowledge.firstRarity[g.rarity]
  }
  return p.id
}

function labGarden(rank = 0) {
  const s = createState(42)
  s.lab = 5
  s.nursery = 1
  s.coins = 10_000
  const g = { ...common('strawberry'), rarity: rank,
    traits: ['early', 'fruitful', 'stable'].slice(0, D.genetics.positiveSlots[rank]) }
  const ids = [parent(s, g), parent(s, g)]
  return { s, ids }
}

describe('V2 breeding', () => {
  it.each(D.recipes)('guarantees $id without disclosing the result before collection', recipe => {
    const s = createState(42)
    s.lab = recipe.minLabLevel
    s.coins = 800
    const ids = recipe.parents.map(id => parent(s, common(id)))
    const before = structuredClone(s)
    const offer = preview(s, [...ids].reverse())
    expect(offer).toMatchObject({ issue: null, mode: 'hybrid', result: null })
    expect(s).toEqual(before)
    lab(s, { type: 'experiment', ids })
    lab(before, { type: 'experiment', ids: [...ids].reverse() })
    expect(s).toEqual(before)
    const job = s.jobs[0]
    expect(job.result.species).toBe(recipe.result)
    expect(job.end).toBe(offer.seconds)
    expect(s.coins).toBe(800 - offer.cost)
    expect(s.recipes).toEqual([])
    expect(busy(s, ids[0])).toBe(true)
    expect(() => lab(s, { type: 'claim', id: job.id })).toThrow('notReady')
    s.time = job.end
    expect(busy(s, ids[0])).toBe(false)
    lab(s, { type: 'claim', id: job.id })
    expect(() => lab(s, { type: 'claim', id: job.id })).toThrow('missing')
    expect(s.seeds.filter(b => b.species === recipe.result)).toMatchObject([{ ...job.result, count: 1 }])
    expect(preview(s, ids)).toMatchObject({ result: recipe.result, cost: recipe.cost })
  })

  it('uses the guided price and keeps the paid result, probabilities and RNG across reloads', () => {
    const s = createState(1200)
    s.lab = s.nursery = 1
    s.coins = 45
    const ids = [parent(s, common('sunflower')), parent(s, common('strawberry'))]
    expect(preview(s, ids)).toMatchObject({ cost: 45, seconds: 20, weights: D.genetics.hybridBaseWeights })
    lab(s, { type: 'experiment', ids })
    const loaded = parseSave(createStorage(true).exportData(s))!.state
    expect(loaded).toEqual(s)
    expect(loaded.jobs[0].result.rarity).toBeGreaterThan(0)
    loaded.time = 20
    loaded.storage = []
    expect(parseSave(createStorage(true).exportData(loaded))?.state).toEqual(loaded)
    lab(loaded, { type: 'claim', id: loaded.jobs[0].id })
    expect(loaded.rng).toBe(s.rng)
    expect(loaded.seeds.at(-1)).toMatchObject(s.jobs[0].result)
  })

  it('rejects invalid IDs, incompatible combinations, low lab, busy parents, full slots and low funds before RNG', () => {
    const { s, ids } = labGarden()
    const invalid = (list: number[], reason: string) => {
      const before = structuredClone(s)
      expect(() => lab(s, { type: 'experiment', ids: list })).toThrow(reason)
      expect(s).toEqual(before)
    }
    invalid([ids[0], ids[0]], 'parents')
    invalid([0, ids[1]], 'parents')
    invalid([ids[0]], 'cloneRare')
    invalid([ids[0], parent(s, common('radish'))], 'incompatible')
    s.lab = 1
    invalid(ids, 'labLevel')
    s.lab = 2
    s.coins = 0
    invalid(ids, 'coins')
    s.coins = 500
    lab(s, { type: 'experiment', ids })
    invalid(ids, 'busy')
    s.time = s.jobs[0].end
    invalid(ids, 'slots')
  })

  it.each([0, 1, 2, 3])('forces the next reachable rank after the configured misses for rank %i', rank => {
    const { s, ids } = labGarden(rank)
    const target = rank + 1
    const key = 'strawberry:' + target
    s.pity[key] = D.genetics.guaranteeAt[target] - 1
    const offer = preview(s, ids)
    expect(offer.weights.slice(0, target)).toEqual(Array(target).fill(0))
    expect(offer.weights[target]).toBe(100)
    expect(s.pity[key]).toBe(offer.guarantee - 1)
    lab(s, { type: 'experiment', ids })
    expect(s.jobs[0].result.rarity).toBe(target)
    expect(s.pity[key]).toBeUndefined()
  })

  it('leaves unrelated guarantees intact and clones a rare parent exactly without a roll', () => {
    const { s, ids } = labGarden(2)
    s.pity['strawberry:4'] = 8
    s.storage[0].defect = 'sparse'
    const before = s.rng
    lab(s, { type: 'experiment', ids: [ids[0]] })
    expect(s.rng).toBe(before)
    s.storage[0].traits.length = 0
    expect(s.jobs[0].result).toEqual({ species: 'strawberry', rarity: 2, traits: ['early'], defect: 'sparse' })
    expect(s.pity['strawberry:4']).toBe(8)
  })

  it('combines all unordered pairs, stable inheritance and clean science, independent of input order', () => {
    const { s, ids } = labGarden(2)
    s.storage[0].traits = ['stable']
    s.storage[0].defect = 'small'
    s.storage[1].defect = 'sparse'
    s.knowledge.push('inherit', 'fertility', 'clean')
    expect(preview(s, ids)).toMatchObject({ inheritance: 0.95, defectChance: 0.48 })
    const profiles = [0, 1, 3].map(rarity => ({ ...common('clover'), rarity }))
    const weights = hybridWeights(profiles)
    expect(weights).toEqual(hybridWeights([...profiles].reverse()))
    const m = D.genetics.rarityMatrix
    for (const [i, weight] of weights.entries()) {
      expect(weight).toBeCloseTo((D.genetics.hybridBaseWeights[i] + m[0][1][i] + m[0][3][i] + m[1][3][i]) / 4)
    }
  })

  it('matches every matrix row and the hybrid distribution within five binomial standard deviations', () => {
    const s = createState(0x5eed)
    const check = (parents: Genome[], weights: number[], sample: number) => {
      const counts = [0, 0, 0, 0, 0]
      let inherited = 0, flaws = 0
      for (let i = 0; i < sample; i++) {
        const child = rollGenome(s, 'radish', parents, { weights, defectChance: 0.1, inheritance: 0.8 })
        if (!validGenome(child)) throw Error('invalid child')
        counts[child.rarity]++
        flaws += Number(!!child.defect)
        if (child.rarity === 1 || child.rarity === 2) inherited += Number(child.traits.includes('early'))
      }
      const within = (value: number, p: number, n: number) =>
        expect(Math.abs(value - p * n)).toBeLessThanOrEqual(5 * Math.sqrt(n * p * (1 - p)) + 1e-8)
      counts.forEach((n, i) => within(n, weights[i] / 100, sample))
      within(flaws, 0.1, sample)
      if (parents.some(p => p.traits.includes('early'))) within(inherited, 0.8, counts[1] + counts[2])
    }
    const g = (rarity: number) => ({ ...common('radish'), rarity,
      traits: ['early', 'fruitful', 'stable'].slice(0, D.genetics.positiveSlots[rarity]) })
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) {
      const parents = [g(a), g(b)]
      const weights = crossWeights(parents[0], parents[1], false).weights
      expect(weights).toEqual(D.genetics.rarityMatrix[a][b])
      // Single inherited candidate for the separate trait probability measurement.
      check(parents.map(p => ({ ...p, traits: p.traits.slice(0, 1) })), weights, 4000)
    }
    check([g(0), common('sunflower')], D.genetics.hybridBaseWeights, 60_000)
  })
})
