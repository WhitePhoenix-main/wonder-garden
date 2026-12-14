import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createStorage, parseSave, MAX_SAVE_LENGTH } from '../src/v2/persistence/storage'
import { validState } from '../src/v2/persistence/validation'
import { createState, common } from '../src/v2/domain/model'
import { createPlant } from '../src/v2/domain/economy'
import { lab } from '../src/v2/domain/genetics'

const key = 'wonder-garden.save.v2'
const backup = key + '.backup'
const dev = 'wonder-garden.dev.v2'
const legacy = 'wonder-garden.save.v1'

function memory() {
  const data = new Map<string, string>([[legacy, 'unchanged']])
  const getItem = (key: string) => data.get(key) ?? null
  const setItem = (key: string, value: string) => { data.set(key, value) }
  return () => ({ getItem, setItem, data })
}

// Node 26 implements navigator.locks too. All but the lease-specific test
// exercise the lock-free fallback with fresh isolated stores.
beforeEach(() => { vi.stubGlobal('navigator', {}) })
afterEach(() => { vi.unstubAllGlobals() })

describe('V2 snapshots', () => {
  it('isolates release, dev and legacy data, advances revisions and never banks a negative time interval', async () => {
    const access = memory()
    const prod = createStorage(false, access)
    const test = createStorage(true, access)
    expect(await prod.load()).toBeNull()
    expect(await test.load()).toBeNull()
    const s = createState(123)
    expect(prod.save(s, 1000)).toBe(true)
    s.coins++
    expect(prod.save(s, 500)).toBe(true)
    expect(test.save(createState(456), 2000)).toBe(true)
    expect(parseSave(access().getItem(key))).toMatchObject({ state: s, revision: 2, checkpoint: 1000 })
    expect(parseSave(access().getItem(dev))).toMatchObject({ state: { rng: 456 }, revision: 1, checkpoint: 2000 })
    expect(access().getItem(legacy)).toBe('unchanged')
  })

  it('recovers the exact prior state without repeating offline time and retains damaged input separately', async () => {
    const access = memory()
    const prod = createStorage(false, access)
    await prod.load()
    const s = createState()
    prod.save(s, 100)
    prod.save({ ...s, coins: 40 }, 1800100)
    prod.close()
    access().setItem(key, '{')
    const next = createStorage(false, access)
    const restored = await next.load()
    expect(restored).toMatchObject({ state: s, checkpoint: 1800100 })
    expect(next.warning).toBe('recovered')
    expect(next.save(s, 1800200)).toBe(true)
    expect(JSON.parse(access().getItem(key + '.recovery')!).primary).toBe('{')
    expect(parseSave(access().getItem(backup))?.state).toEqual(s)
    expect(parseSave(access().getItem(backup))?.checkpoint).toBe(1800200)
  })

  it.each([['{', 'damaged'], ['{"schemaVersion":2}', 'future'], ['{"schemaVersion":1,"contentVersion":"9"}', 'future']])(
    'protects and exports %s until explicit replacement', async (raw, warning) => {
      const access = memory()
      access().setItem(key, raw)
      const store = createStorage(false, access)
      expect(await store.load()).toBeNull()
      const s = createState()
      expect(store.warning).toBe(warning)
      expect(store.save(s)).toBe(false)
      expect(JSON.parse(store.exportData(s))).toEqual({ primary: raw, backup: null })
      expect(access().getItem(key)).toBe(raw)
      expect(store.reset(s)).toBe(true)
      expect(parseSave(access().getItem(key))?.state).toEqual(s)
    })

  it('imports only complete valid data and preserves the local predecessor', async () => {
    const access = memory()
    const store = createStorage(false, access)
    const s = createState()
    await store.load()
    store.save(s, 100)
    const next = createState(999)
    expect(store.importData('{')).toBeNull()
    expect(store.importData(store.exportData({ ...next, coins: -1 }, 200))).toBeNull()
    expect(store.revision).toBe(1)
    expect(store.importData(store.exportData(next, 200), 350)).toEqual(next)
    expect(store.revision).toBe(2)
    expect(parseSave(access().getItem(backup))?.state).toEqual(s)
    expect(parseSave(access().getItem(key))).toMatchObject({ state: next, checkpoint: 350 })
    expect(parseSave(' '.repeat(MAX_SAVE_LENGTH + 1))).toBeNull()
  })

  it('refuses writes by stale tabs and closed sessions even without Web Locks', async () => {
    const access = memory()
    const a = createStorage(false, access)
    const b = createStorage(false, access)
    await Promise.all([a.load(), b.load()])
    expect(a.save(createState(1))).toBe(true)
    expect(b.save(createState(2))).toBe(false)
    expect(b.warning).toBe('otherTab')
    expect(b.reset(createState(2))).toBe(false)
    a.close()
    expect(a.save(createState(3))).toBe(false)
    expect(parseSave(access().getItem(key))?.state.rng).toBe(1)
  })

  it('holds a scoped Web Lock while the writer is alive', async () => {
    let owner = false
    const request = async (name: string, options: {ifAvailable: boolean}, callback: (lock: unknown) => Promise<void>) => {
      expect(name).toBe('p/' + key)
      expect(options.ifAvailable).toBe(true)
      if (owner) return callback(null)
      owner = true
      await callback({})
      owner = false
    }
    vi.stubGlobal('navigator', { locks: { request } })
    const access = memory()
    const a = createStorage(false, access, 'p/')
    const b = createStorage(false, access, 'p/')
    await a.load()
    await b.load()
    expect(b.warning).toBe('otherTab')
    expect(b.save(createState())).toBe(false)
    a.close()
    await Promise.resolve()
    expect(owner).toBe(false)
  })

  it('preserves the authoritative snapshot when setItem fails and allows memory-only export', async () => {
    const denied = createStorage(false, () => { throw Error('denied') })
    expect(await denied.load()).toBeNull()
    expect(denied.save(createState())).toBe(false)
    expect(denied.warning).toBe('unavailable')
    expect(parseSave(denied.exportData(createState()))?.state).toEqual(createState())
    const access = memory()
    const store = createStorage(false, () => ({
      ...access(), setItem(k: string, raw: string) {
        if (k === key && access().getItem(k)) throw Error('quota')
        access().setItem(k, raw)
      }
    }))
    await store.load()
    store.save(createState(1))
    expect(store.save(createState(2))).toBe(false)
    expect(store.warning).toBe('unavailable')
    expect(parseSave(access().getItem(key))?.state.rng).toBe(1)
  })

  it('validates topology, references, capacities, canonical traits and one-time rewards', () => {
    const s = createState()
    const bad = [
      { ...s, nextId: 2 }, { ...s, coins: 1.5 }, { ...s, rng: -1 }, { ...s, active: Infinity },
      { ...s, seeds: [...s.seeds, s.seeds[0]] }, { ...s, reserved: 99 }, { ...s, leaves: 1 },
      { ...s, seeds: [{ ...s.seeds[0], count: Number.MAX_SAFE_INTEGER + 1 }] },
      { ...s, seeds: [{ ...s.seeds[0], rarity: 3, traits: ['stable', 'early'] }] },
      { ...s, seeds: [{ ...s.seeds[0], rarity: 2, traits: ['rebloom'] }] },
      { ...s, seeds: [{ ...s.seeds[0], rarity: 2, traits: ['early'], defect: 'slow' }] },
      { ...s, obtained: [...s.obtained, 'solar_vine'] }, { ...s, ads: 4 }, { ...s, daily: [0, 0, 0, 8] },
      { ...s, achievements: ['a0', 'a0'] }, { ...s, records: ['radish:0'] }, { ...s, placements: { 'twilight:0': 'd0' } },
      { ...s, bufferSeeds: s.seeds }, { ...s, knowledge: ['yield'] }, { ...s, regions: ['twilight', 'moonwood'] }
    ]
    for (const item of bad) expect(validState(item)).toBe(false)
    s.beds[3].level = 1
    expect(validState(s)).toBe(false)
    s.beds[3].level = 0
    s.beds[3].plant = createPlant(s, common('radish'))
    expect(validState(s)).toBe(false)
  })

  it('requires active parents, consistent snapshots, a single deadline and possible paid outcomes', () => {
    const s = createState()
    s.lab = s.nursery = 1
    s.coins = 45
    s.leaves = 10
    s.obtained.push('sunflower')
    s.matured = ['sunflower', 'strawberry']
    s.records = s.matured.map(id => id + ':0')
    s.storage = s.matured.map(id => ({ ...createPlant(s, common(id)), mature: true,
      progress: 1, readyAt: 0, yield: 2 }))
    lab(s, { type: 'experiment', ids: s.storage.map(p => p.id) })
    expect(validState(s)).toBe(true)
    const job = s.jobs[0]
    for (const bad of [{ end: 40 }, { cost: 0 }, { parents: [4, 4] }, { weights: [1, 0, 0, 0, 0] },
      { result: common('radish') }, { snapshots: [] }, { id: s.storage[0].id }]) {
      expect(validState({ ...s, jobs: [{ ...job, ...bad }] })).toBe(false)
    }
    expect(validState({ ...s, storage: [] })).toBe(false)
    expect(validState({ ...s, storage: [], time: 20 })).toBe(true)
  })
})
