import { afterEach, describe, expect, it, vi } from 'vitest'
import { gzipSync } from 'node:zlib'
import { randomBytes } from 'node:crypto'
import { connectPlatform } from '../src/garden/platform'
import { createPersistence } from '../src/persistence/storage'
import { initialState } from '../src/game/state'
import { memoryStorage } from './helpers'

const key = 'wonder-garden.save.v1'
const hooks = ()=>({pause:vi.fn(), mute:vi.fn(), warning:vi.fn()})
function save(seed:number, timestamp:number) {
  const state = initialState(seed)
  state.passive.checkpoint = timestamp
  return JSON.stringify(state)
}
function crazy() {
  const data = memoryStorage()
  let ad!: {adFinished():void; adError():void}
  let settings!: (s:{muteAudio:boolean})=>void
  const sdk = {
    init:vi.fn(async()=>{}), data, user:{systemInfo:{locale:'ru-RU'}},
    game:{loadingStart:vi.fn(),loadingStop:vi.fn(),gameplayStart:vi.fn(),gameplayStop:vi.fn(),
      settings:{muteAudio:true},addSettingsChangeListener:vi.fn(cb=>{settings=cb})},
    ad:{requestAd:vi.fn((_,cb)=>{ad=cb})}
  }
  const localStorage = memoryStorage()
  vi.stubGlobal('__GARDEN_HOST__','crazy')
  vi.stubGlobal('window',{CrazyGames:{SDK:sdk},localStorage})
  return {sdk, localStorage, get ad(){return ad}, get settings(){return settings}}
}

function yandex() {
  const events:Record<string,()=>void> = {}
  let ad!: {onRewarded():void; onClose():void; onError():void}
  const player = {
    getData:vi.fn(async():Promise<{garden?:unknown}>=>({})),
    setData:vi.fn(async(_data:{garden:string}, _flush:boolean)=>{}),
    getUniqueID:vi.fn(()=>'guest')
  }
  const sdk = {
    environment:{i18n:{lang:'ru'}},
    features:{LoadingAPI:{ready:vi.fn()},GameplayAPI:{start:vi.fn(),stop:vi.fn()}},
    on:(e:string,cb:()=>void)=>{events[e]=cb},
    getPlayer:async()=>player,
    adv:{showRewardedVideo:vi.fn(({callbacks})=>{ad=callbacks})}
  }
  const localStorage = memoryStorage()
  vi.stubGlobal('__GARDEN_HOST__','yandex')
  vi.stubGlobal('window',{YaGames:{init:async()=>sdk},localStorage})
  return {sdk, player, events, localStorage,get ad(){return ad}}
}

afterEach(()=>{ vi.useRealTimers(); vi.unstubAllGlobals() })

describe('Stage 07 platform integrations',()=>{
  it.each(['local','basic'])('does not contact an SDK or show ads in %s',async mode=>{
    vi.stubGlobal('__GARDEN_HOST__',mode)
    const localStorage = memoryStorage()
    vi.stubGlobal('window',{localStorage})
    const h = hooks()
    const host = await connectPlatform(h)
    host.ready()
    host.gameplay(true)
    expect(host.language).toBe(mode==='local' ? undefined : 'en')
    expect(host.storage()).toBe(localStorage)
    expect(host.canReward).toBe(false)
    expect(await host.reward()).toBe(false)
    expect(h.warning).not.toHaveBeenCalled()
  })

  it('initializes Crazy before loading, respects platform mute and imports Basic only once',async()=>{
    const game = crazy(), h = hooks()
    const prior = save(9,340)
    game.localStorage.setItem(key, prior)
    const host = await connectPlatform(h)
    expect(host.language).toBe('ru')
    expect(game.sdk.game.loadingStart).toHaveBeenCalledOnce()
    expect(h.mute).toHaveBeenCalledWith(true)
    game.settings({muteAudio:false})
    expect(h.mute).toHaveBeenLastCalledWith(false)
    host.gameplay(true)
    expect(game.sdk.game.gameplayStart).not.toHaveBeenCalled()
    host.ready(); host.ready(); host.gameplay(true)
    expect(game.sdk.game.loadingStop).toHaveBeenCalledOnce()
    expect(game.sdk.game.gameplayStart).toHaveBeenCalledOnce()
    const store = createPersistence(host.storage)
    const state = store.load()
    expect(state.rng).toBe(9)
    state.coins++
    expect(store.save(state)).toBe(true)
    expect(game.sdk.data.getItem(key)).toBe(JSON.stringify(state))
    expect(game.localStorage.getItem(key)).toBe(prior)
    game.sdk.data.clear()
    expect((await connectPlatform(h)).storage().getItem(key)).toBeNull()
  })

  it('rejects duplicate, failed or never-finished Crazy requests and respects the game menu during an ad',async()=>{
    vi.useFakeTimers()
    const game = crazy(), h = hooks()
    const host = await connectPlatform(h)
    expect(await host.reward()).toBe(false)
    host.ready()
    host.gameplay(true)
    const offer = host.reward()
    expect(h.pause).toHaveBeenCalledWith(true)
    expect(game.sdk.game.gameplayStop).toHaveBeenCalledOnce()
    expect(await host.reward()).toBe(false)
    game.ad.adError()
    game.ad.adFinished()
    expect(await offer).toBe(false)
    const watched = host.reward()
    host.gameplay(false)
    game.ad.adFinished()
    expect(await watched).toBe(true)
    expect(game.sdk.game.gameplayStart).toHaveBeenCalledTimes(2)
    const missing = host.reward()
    await vi.advanceTimersByTimeAsync(180001)
    expect(await missing).toBe(false)
    expect(h.pause).toHaveBeenLastCalledWith(false)
    expect(h.warning).toHaveBeenCalledWith('sdk')
  })

  it('continues offline after an SDK failure without offering a fake reward',async()=>{
    const game = crazy(), h = hooks()
    game.sdk.init.mockRejectedValueOnce(new Error('offline'))
    const host = await connectPlatform(h)
    expect(h.warning).toHaveBeenCalledWith('sdk')
    expect(host.storage()).toBe(game.localStorage)
    expect(host.canReward).toBe(false)
  })

  it('keeps Yandex ads, system overlays and voluntary menu pauses independent',async()=>{
    const game = yandex(), h = hooks()
    const host = await connectPlatform(h)
    expect(host.language).toBe('ru')
    host.ready(); host.ready(); host.gameplay(true)
    expect(game.sdk.features.LoadingAPI.ready).toHaveBeenCalledOnce()
    const offer = host.reward()
    game.events.game_api_pause()
    game.ad.onRewarded()
    game.ad.onClose()
    expect(await offer).toBe(true)
    expect(h.pause.mock.calls).toEqual([[true]])
    expect(await host.reward()).toBe(false)
    expect(game.sdk.features.GameplayAPI.stop).toHaveBeenCalledOnce()
    game.events.game_api_resume()
    expect(h.pause.mock.calls).toEqual([[true],[false]])
    expect(game.sdk.features.GameplayAPI.start).toHaveBeenCalledTimes(2)
    const closed = host.reward()
    game.ad.onClose()
    expect(await closed).toBe(false)
    const failed = host.reward()
    game.ad.onError()
    expect(await failed).toBe(false)
  })

  it('restores a newer Yandex save, coalesces cloud writes and isolates profiles',async()=>{
    vi.useFakeTimers()
    const game = yandex(), h = hooks()
    const older = save(1,100), newer = save(2,200)
    game.localStorage.setItem('ya.guest.'+key, older)
    game.player.getData.mockResolvedValueOnce({garden:newer})
    const host = await connectPlatform(h)
    const store = createPersistence(host.storage)
    const state = store.load()
    expect(state.rng).toBe(2)
    expect(host.storage().getItem(key+'.backup')).toBe(older)
    for (let i=0;i<50;i++) {
      state.coins++
      expect(store.save(state)).toBe(true)
    }
    host.flush()
    expect(game.player.setData).toHaveBeenCalledOnce()
    expect(game.player.setData).toHaveBeenCalledWith({garden:JSON.stringify(state)},true)
    await vi.advanceTimersByTimeAsync(100)
    state.coins++
    store.save(state)
    host.flush()
    expect(game.player.setData).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(4000)
    expect(game.player.setData).toHaveBeenCalledTimes(2)
    game.player.getUniqueID.mockReturnValueOnce('other')
    expect((await connectPlatform(h)).storage().getItem(key)).toBeNull()
    expect(h.warning).not.toHaveBeenCalled()
  })

  it('retains a newer local snapshot and prevents stale Yandex writes from a background tab',async()=>{
    vi.useFakeTimers()
    const game = yandex(), h = hooks()
    const newer = save(1,200)
    game.localStorage.setItem('ya.guest.'+key,newer)
    game.player.getData.mockResolvedValueOnce({garden:save(2,100)})
    const host = await connectPlatform(h)
    expect(host.storage().getItem(key)).toBe(newer)
    host.storage().setItem(key,save(3,300))
    game.localStorage.setItem('ya.guest.'+key,save(4,400))
    await vi.advanceTimersByTimeAsync(3000)
    expect(game.player.setData).not.toHaveBeenCalled()
  })

  it.each(['broken',JSON.stringify({schemaVersion:999})])('protects invalid or future Yandex data from an accidental reset',async garden=>{
    const game = yandex(), h = hooks()
    game.player.getData.mockResolvedValueOnce({garden})
    const host = await connectPlatform(h)
    expect(h.warning).toHaveBeenCalledWith('cloud')
    host.storage().setItem(key,save(4,500))
    host.flush()
    expect(game.player.setData).not.toHaveBeenCalled()
  })

  it('uses the last good local snapshot when the cloud is inaccessible',async()=>{
    const game = yandex(), h = hooks()
    game.player.getData.mockRejectedValueOnce(new Error('offline'))
    game.localStorage.setItem('ya.guest.'+key,save(5,1000))
    const host = await connectPlatform(h)
    expect(h.warning).toHaveBeenCalledWith('cloud')
    const store = createPersistence(host.storage)
    expect(store.load().rng).toBe(5)
    expect(store.save(initialState())).toBe(true)
    host.flush()
    expect(game.player.setData).not.toHaveBeenCalled()
  })

  it('does not replace a real remote save after a first launch with a failed cloud read',async()=>{
    const game = yandex(), h = hooks()
    game.player.getData.mockRejectedValueOnce(new Error('offline'))
    const offline = await connectPlatform(h)
    offline.storage().setItem(key,save(1,500))
    game.player.getData.mockResolvedValueOnce({garden:save(2,100)})
    const online = await connectPlatform(h)
    expect(createPersistence(online.storage).load().rng).toBe(2)
    expect(game.player.setData).not.toHaveBeenCalled()
  })

  it('can recover the unsynced first session when the server holds no progress',async()=>{
    const game = yandex(), h = hooks()
    game.player.getData.mockRejectedValueOnce(new Error('offline'))
    const offline = await connectPlatform(h)
    offline.storage().setItem(key,save(1,500))
    const online = await connectPlatform(h)
    expect(createPersistence(online.storage).load().rng).toBe(1)
  })

  it('backs off after rejected cloud writes and uploads only the newest snapshot on retry',async()=>{
    vi.useFakeTimers()
    const game = yandex(), h = hooks()
    const host = await connectPlatform(h)
    game.player.setData.mockRejectedValueOnce(new Error('offline'))
    host.storage().setItem(key,save(1,100))
    host.flush()
    await vi.advanceTimersByTimeAsync(10)
    expect(h.warning).toHaveBeenCalledWith('cloud')
    host.storage().setItem(key,save(2,200))
    await vi.advanceTimersByTimeAsync(10000)
    expect(game.player.setData).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(10000)
    expect(game.player.setData).toHaveBeenLastCalledWith({garden:save(2,200)},true)
  })

  it('sends large Yandex gardens as bounded gzip and restores the exact local JSON',async()=>{
    const game = yandex(), h = hooks()
    const raw = save(19,500).padEnd(328074)
    const first = await connectPlatform(h)
    first.storage().setItem(key,raw)
    await first.flush()
    const payload = game.player.setData.mock.calls[0][0]
    expect(payload.garden.startsWith('wg:gzip:1:')).toBe(true)
    expect(Buffer.byteLength(JSON.stringify(payload))).toBeLessThan(200000)
    expect(first.storage().getItem(key)).toBe(raw)
    game.localStorage.clear()
    game.player.getData.mockResolvedValueOnce(payload)
    const second = await connectPlatform(h)
    expect(second.storage().getItem(key)).toBe(raw)
    expect(createPersistence(second.storage).load().rng).toBe(19)
    expect(h.warning).not.toHaveBeenCalled()
  })

  it('leaves oversized cloud data protected on malformed or unbounded input',async()=>{
    for (const garden of ['wg:gzip:1:!','wg:gzip:1:YWJj','x'.repeat(200001),
      'wg:gzip:1:'+gzipSync(save(11,400).padEnd(4194305)).toString('base64')]) {
      const game = yandex(), h = hooks()
      game.player.getData.mockResolvedValueOnce({garden})
      const host = await connectPlatform(h)
      expect(h.warning).toHaveBeenCalledWith('cloud')
      host.storage().setItem(key,save(3,700))
      await host.flush()
      expect(game.player.setData).not.toHaveBeenCalled()
    }
  })

  it('warns without dropping local writes when gzip or quota is unavailable',async()=>{
    for (const unavailable of [false,true]) {
      const game = yandex(), h = hooks()
      const host = await connectPlatform(h)
      if (unavailable) vi.stubGlobal('CompressionStream',undefined)
      const value = unavailable ? save(21,100).padEnd(300000) : randomBytes(230000).toString('base64')
      host.storage().setItem(key,value)
      await host.flush()
      expect(host.storage().getItem(key)).toBe(value)
      expect(game.player.setData).not.toHaveBeenCalled()
      expect(h.warning).toHaveBeenCalledWith('cloud')
    }
  })

  it('keeps both Crazy snapshots within quota, ignores stale compression and reloads the pair',async()=>{
    const game = crazy(), h = hooks(), old = save(7,300).padEnd(530000), next = save(8,600).padEnd(540000)
    const host = await connectPlatform(h)
    const store = host.storage()
    store.setItem(key,old)
    store.setItem(key+'.backup',old)
    store.setItem(key,next)
    expect(store.getItem(key)).toBe(next)
    await host.flush()
    const current = game.sdk.data.getItem(key)!, previous = game.sdk.data.getItem(key+'.backup')!
    expect(current.startsWith('wg:gzip:1:')).toBe(true)
    expect(Buffer.byteLength(JSON.stringify({current,previous}))).toBeLessThan(1048576)
    const another = await connectPlatform(h)
    expect(another.storage().getItem(key)).toBe(next)
    expect(another.storage().getItem(key+'.backup')).toBe(old)
    expect(createPersistence(another.storage).load().rng).toBe(8)
    expect(h.warning).not.toHaveBeenCalled()
  })

  it('does not send an in-flight Crazy snapshot over a changed account',async()=>{
    const game = crazy(), h = hooks()
    const host = await connectPlatform(h)
    host.storage().setItem(key,save(31,450).padEnd(550000))
    game.sdk.data.setItem(key,save(42,500))
    await host.flush()
    expect(host.storage().getItem(key)).toBe(save(42,500))
  })
})
