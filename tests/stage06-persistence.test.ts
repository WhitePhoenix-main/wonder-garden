import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { WG, createPersistence, parseSave, validState } from '../src/stage06/bridge'

const key = 'wonder-garden.save.v1'
const source = readFileSync('src/stage06/persistence.js', 'utf8')
  .replaceAll('import.meta.env.DEV', 'false').replaceAll('import.meta.env.BASE_URL', "'/'")

function open(data = new Map<string,string>(), stamp = 1_700_000_000_000, unavailable = false) {
  const handlers: Record<string, (event?: unknown) => void> = {}
  const noop = () => {}
  const store = {
    getItem(k: string) { if (unavailable) throw Error('denied'); return data.get(k) ?? null },
    setItem(k: string, value: string) { if (unavailable) throw Error('denied'); data.set(k, String(value)) }
  }
  const window = { localStorage: store, addEventListener: (name: string, fn: () => void) => handlers[name] = fn }
  const context = vm.createContext({
    WG, createPersistence, parseSave, validState, structuredClone, QA: false,
    window, document: { hidden: false, addEventListener: (name: string, fn: () => void) => handlers[name] = fn },
    location: {search: '', replace: noop}, URLSearchParams,
    Date: class extends Date { static now() { return stamp } },
    setInterval: noop, toast: noop, render: noop, home: noop, go: noop,
    stopGuide: noop, closePop: noop, syncAudio: noop, startGuide: noop,
    book: {}, bag: {}, pick: null, mapTab: 'valley', trail: [], scenario: 'start',
    $: () => null, fmt: String, S: WG.initialState(575)
  })
  vm.runInContext(source, context)
  return { context, data, handlers, api: context.window.Save06 }
}

describe('Stage 06 primary save integration', () => {
  it('resumes previous saves through the existing migrator and keeps the namespace', () => {
    const old = JSON.parse(readFileSync('tests/fixtures/alpha05.json', 'utf8'))
    const migrated = parseSave(JSON.stringify(old))
    expect(migrated && migrated !== 'future').toBe(true)
    const data = new Map([[key, JSON.stringify(old)], ['wg06.garden.v1', 'prototype untouched']])
    const {context, api} = open(data)
    expect(api.valid(context.S)).toBe(true)
    expect(context.S.coins).toBe((migrated as typeof context.S).coins)
    expect(context.S.schemaVersion).toBe(WG.saveVersion)
    expect(data.get('wg06.garden.v1')).toBe('prototype untouched')
    expect([...data.keys()].every(k => k.startsWith(key) || k === 'wg06.garden.v1')).toBe(true)
  })

  it('persists a paid planting and settles offline growth only once', () => {
    const first = open()
    expect(WG.execute(first.context.S, {type:'plant',plot:12,species:'radish',stock:WG.common}).ok).toBe(true)
    expect(first.api.save()).toBe(true)
    const resumed = open(first.data, 1_700_000_060_000)
    expect(resumed.api.report.ready).toBe(1)
    expect(resumed.context.S.seeds.radish).toBe(1)
    const again = open(first.data, 1_700_000_060_000)
    expect(again.api.report).toBeNull()
    expect(again.context.S.development.leaves).toBe(resumed.context.S.development.leaves)
  })

  it.each(['{"schemaVersion":999}', 'damaged'])('protects unreadable state: %s', raw => {
    const data = new Map([[key, raw], [key+'.backup', raw]])
    const loaded = open(data)
    expect(loaded.api.canPlay()).toBe(false)
    expect(loaded.api.save()).toBe(false)
    expect(data.get(key)).toBe(raw)
  })

  it('stops commands and the clock after a conflicting tab update', () => {
    const loaded = open()
    loaded.data.set(key, JSON.stringify({...loaded.context.S, coins:111}))
    loaded.handlers.storage({key, newValue:loaded.data.get(key)})
    expect(loaded.api.canPlay()).toBe(false)
    expect(loaded.api.save()).toBe(false)
    expect(JSON.parse(loaded.data.get(key)!).coins).toBe(111)
  })

  it('permits a memory-only session and export when storage is denied', () => {
    const loaded = open(new Map(), 1_700_000_000_000, true)
    expect(loaded.api.status()).toBe('unavailable')
    expect(loaded.api.canPlay()).toBe(true)
    expect(loaded.api.valid(loaded.api.parse(loaded.api.encode()))).toBe(true)
    expect(loaded.api.save()).toBe(false)
  })
})
