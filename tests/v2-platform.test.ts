import { afterEach, describe, expect, it, vi } from 'vitest'
import { gzipSync } from 'node:zlib'
import { connectPlatform, type Mode } from '../src/v2/platform'
import { createState, D } from '../src/v2/domain/model'
import { createStorage } from '../src/v2/persistence/storage'

const key = 'wonder-garden.save.v2'
function raw(checkpoint: number, revision = 1) {
  return JSON.stringify({ schemaVersion: 1, contentVersion: D.version, revision, checkpoint,
    state: createState(checkpoint) })
}
function memory() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem(key: string, value: string) { map.set(key, value) },
    clear() { map.clear() }
  }
}
function setup(mode: Mode) {
  type Ad = { adStarted(): void; adError(): void; adFinished(): void }
  type Reward = { onRewarded(): void; onClose(shown?: boolean): void; onError(): void }
  let ad!: Ad, reward!: Reward, settings!: (s: { muteAudio: boolean }) => void
  const localStorage = memory(), data = memory()
  const events: Record<string, () => void> = {}
  const log = { pause: vi.fn(), mute: vi.fn(), warning: vi.fn() }
  const start = vi.fn(), stop = vi.fn(), ready = vi.fn()
  const crazy = {
    init: vi.fn(async () => {}), data, environment: 'crazygames',
    game: { loadingStart: vi.fn(), loadingStop: ready, gameplayStart: start, gameplayStop: stop,
      settings: { muteAudio: true },
      addSettingsChangeListener(listener: typeof settings) { settings = listener } },
    user: { systemInfo: { locale: 'ru-RU' } },
    ad: { requestAd: vi.fn((type: string, callbacks: Ad) => { ad = callbacks }) }
  }
  const player = {
    getData: vi.fn(async (): Promise<{ gardenV2?: unknown }> => ({})),
    setData: vi.fn(async (_payload: { gardenV2: string }, _flush: boolean) => {}),
    getUniqueID: vi.fn(() => 'sample')
  }
  const ya = {
    on(name: string, fn: () => void) { events[name] = fn },
    features: { LoadingAPI: { ready }, GameplayAPI: { start, stop } },
    environment: { i18n: { lang: 'ru' } },
    getPlayer: vi.fn(async () => player),
    adv: { showRewardedVideo: vi.fn((o: { callbacks: Reward }) => { reward = o.callbacks }) }
  }
  const win = Object.assign(new EventTarget(), {
    navigator: { onLine: true }, localStorage,
    YaGames: { init: vi.fn(async () => ya) }, CrazyGames: { SDK: crazy }
  })
  vi.stubGlobal('__WG_V2_HOST__', mode)
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }))
  vi.stubGlobal('window', win)
  return { win, log, localStorage, data, crazy, player, events, ready, start, stop,
    get ad() { return ad }, get reward() { return reward }, get settings() { return settings } }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('V2 SDK lifecycle', () => {
  it.each(['local', 'basic'] as const)('has no SDK or monetization in %s', async mode => {
    const m = setup(mode)
    const host = await connectPlatform(m.log)
    host.ready()
    host.gameplay(true)
    expect(await host.reward()).toBe(false)
    expect(host.language).toBe(mode === 'local' ? undefined : 'en')
    expect(host.storage()).toBe(m.localStorage)
    expect(m.win.YaGames.init).not.toHaveBeenCalled()
    expect(m.crazy.init).not.toHaveBeenCalled()
  })
  it.each(['local', 'disabled', 'uninitialized', 'offline'])('refuses simulated or missing Crazy ads (%s)', async env => {
    const m = setup('crazy')
    m.crazy.environment = env
    if (env === 'offline') m.crazy.init.mockRejectedValueOnce(Error('no connection'))
    const host = await connectPlatform(m.log)
    host.ready()
    expect(host.storage()).toBe(m.localStorage)
    expect(host.canReward).toBe(false)
    expect(await host.reward()).toBe(false)
    expect(m.log.warning).toHaveBeenCalledWith('sdk')
  })
  it('deduplicates ready and gameplay, honors mute during and after a Crazy ad, rejects concurrent rewards', async () => {
    const m = setup('crazy')
    const host = await connectPlatform(m.log)
    expect(host.language).toBe('ru')
    expect(m.log.mute).toHaveBeenLastCalledWith(true)
    host.gameplay(true)
    expect(m.start).not.toHaveBeenCalled()
    expect(await host.reward()).toBe(false)
    host.ready(); host.ready(); host.gameplay(true)
    expect(m.crazy.game.loadingStart).toHaveBeenCalledOnce()
    expect(m.ready).toHaveBeenCalledOnce()
    expect(m.start).toHaveBeenCalledOnce()
    const failed = host.reward()
    expect(m.stop).toHaveBeenCalledOnce()
    expect(await host.reward()).toBe(false)
    m.ad.adError(); m.ad.adFinished()
    expect(await failed).toBe(false)
    expect(m.log.mute).toHaveBeenLastCalledWith(true)
    m.settings({ muteAudio: false })
    expect(m.log.mute).toHaveBeenLastCalledWith(false)
    const watched = host.reward()
    expect(m.log.mute).toHaveBeenLastCalledWith(true)
    host.gameplay(false)
    m.ad.adStarted(); m.ad.adFinished(); m.ad.adFinished()
    expect(await watched).toBe(true)
    expect(m.log.mute).toHaveBeenLastCalledWith(false)
    expect(m.log.pause.mock.calls).toEqual([[true], [false], [true], [false]])
    expect(m.start).toHaveBeenCalledTimes(2)
    m.win.navigator.onLine = false
    expect(host.canReward).toBe(false)
  })
  it('times out a missing terminal callback and resumes play without rewards', async () => {
    vi.useFakeTimers()
    const m = setup('crazy')
    const host = await connectPlatform(m.log)
    host.ready(); host.gameplay(true)
    const blocked = host.reward()
    await vi.advanceTimersByTimeAsync(180_001)
    expect(await blocked).toBe(false)
    expect(m.log.warning).toHaveBeenCalledWith('sdk')
    expect(m.log.pause).toHaveBeenLastCalledWith(false)
  })
  it('keeps focus, platform, and ad pauses independent and requires onRewarded plus close', async () => {
    const m = setup('yandex')
    const host = await connectPlatform(m.log)
    expect(host.language).toBe('ru')
    host.ready(); host.ready(); host.gameplay(true)
    expect(m.ready).toHaveBeenCalledOnce()
    const accepted = host.reward()
    m.events.game_api_pause()
    m.win.dispatchEvent(new Event('blur'))
    m.reward.onRewarded(); m.reward.onRewarded(); m.reward.onClose(true)
    expect(await accepted).toBe(true)
    m.win.dispatchEvent(new Event('focus'))
    expect(m.log.pause.mock.calls).toEqual([[true]])
    m.events.game_api_resume()
    expect(m.log.pause.mock.calls).toEqual([[true], [false]])
    expect(m.start).toHaveBeenCalledTimes(2)
    expect(m.stop).toHaveBeenCalledOnce()
    const skip = host.reward()
    m.reward.onClose(true); m.reward.onRewarded()
    expect(await skip).toBe(false)
    const error = host.reward()
    m.reward.onError(); m.reward.onRewarded(); m.reward.onClose()
    expect(await error).toBe(false)
    const unavailable = host.reward()
    m.reward.onRewarded(); m.reward.onClose(false)
    expect(await unavailable).toBe(false)
  })
})

describe('V2 cloud save transport', () => {
  it('migrates only validated Basic V2 once and persists the next revision in SDK Data', async () => {
    const m = setup('crazy')
    m.localStorage.setItem(key, raw(1))
    const host = await connectPlatform(m.log)
    const session = createStorage(false, host.storage, host.prefix)
    const loaded = await session.load()
    expect(loaded?.state.rng).toBe(1)
    expect(session.save(createState(2), 2)).toBe(true)
    expect(m.data.getItem(key)).toBe(raw(2, 2))
    expect(m.localStorage.getItem(key)).toBe(raw(1))
    session.close()
    m.data.clear()
    expect((await connectPlatform(m.log)).storage().getItem(key)).toBeNull()
  })
  it('packs both large Crazy slots and respects changed accounts during compression', async () => {
    const m = setup('crazy'), host = await connectPlatform(m.log)
    const first = raw(1).padEnd(500_000), next = raw(2).padEnd(505_000)
    host.storage().setItem(key, first)
    host.storage().setItem(key + '.backup', first)
    host.storage().setItem(key, next)
    expect(host.storage().getItem(key)).toBe(next)
    await host.flush()
    expect(m.data.getItem(key)).toMatch(/^wg2:gzip:1:/)
    const other = await connectPlatform(m.log)
    expect(other.storage().getItem(key)).toBe(next)
    expect(other.storage().getItem(key + '.backup')).toBe(first)
    other.storage().setItem(key, first)
    m.data.setItem(key, raw(3))
    await other.flush()
    expect(other.storage().getItem(key)).toBe(raw(3))
  })
  it('uses the newer validated Yandex save, preserves the previous one, isolates accounts and batches writes', async () => {
    vi.useFakeTimers()
    const m = setup('yandex')
    m.localStorage.setItem('ya.sample.' + key, raw(2))
    m.player.getData.mockResolvedValueOnce({ gardenV2: raw(3) })
    const host = await connectPlatform(m.log)
    expect(host.storage().getItem(key)).toBe(raw(3))
    expect(host.storage().getItem(key + '.backup')).toBe(raw(2))
    for (let i = 4; i <= 50; i++) host.storage().setItem(key, raw(i))
    await host.flush()
    expect(m.player.setData).toHaveBeenCalledOnce()
    expect(m.player.setData).toHaveBeenCalledWith({ gardenV2: raw(50) }, true)
    host.storage().setItem(key, raw(51))
    await host.flush()
    expect(m.player.setData).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(5000)
    expect(m.player.setData).toHaveBeenCalledTimes(2)
    m.player.getUniqueID.mockReturnValue('other')
    expect((await connectPlatform(m.log)).storage().getItem(key)).toBeNull()
  })
  it('protects invalid, oversized, future or unreadable Yandex cloud saves', async () => {
    for (const gardenV2 of [false, 'damaged', '{"schemaVersion":2}', 'x'.repeat(200_001),
      'wg2:gzip:1:!', 'wg2:gzip:1:' + gzipSync(raw(4).padEnd(2_000_001)).toString('base64')]) {
      const m = setup('yandex')
      m.player.getData.mockResolvedValueOnce({ gardenV2 })
      const host = await connectPlatform(m.log)
      host.storage().setItem(key, raw(5))
      await host.flush()
      expect(m.log.warning).toHaveBeenCalledWith('cloud')
      expect(m.player.setData).not.toHaveBeenCalled()
    }
  })
  it('separates unsynced Yandex progress until the server can be read', async () => {
    for (const remote of [raw(1), undefined]) {
      const m = setup('yandex')
      m.player.getData.mockRejectedValueOnce(Error('offline'))
      const host = await connectPlatform(m.log)
      host.storage().setItem(key, raw(4))
      await host.flush()
      expect(m.player.setData).not.toHaveBeenCalled()
      m.player.getData.mockResolvedValueOnce({ gardenV2: remote })
      expect((await connectPlatform(m.log)).storage().getItem(key)).toBe(remote ?? raw(4))
    }
  })
  it('keeps the newest local state across rejections, retries and competing tabs', async () => {
    vi.useFakeTimers()
    const m = setup('yandex')
    const host = await connectPlatform(m.log)
    m.player.setData.mockRejectedValueOnce(Error('offline'))
    host.storage().setItem(key, raw(10))
    await host.flush()
    expect(m.log.warning).toHaveBeenCalledWith('cloud')
    host.storage().setItem(key, raw(11))
    await vi.advanceTimersByTimeAsync(30_000)
    expect(m.player.setData).toHaveBeenLastCalledWith({ gardenV2: raw(11) }, true)
    host.storage().setItem(key, raw(12))
    m.localStorage.setItem(host.prefix + key, raw(13))
    await vi.advanceTimersByTimeAsync(5000)
    expect(m.player.setData).toHaveBeenCalledTimes(2)
  })
  it('round-trips an oversized garden within the Yandex payload budget', async () => {
    const m = setup('yandex')
    const host = await connectPlatform(m.log)
    const original = raw(500).padEnd(328_074)
    host.storage().setItem(key, original)
    await host.flush()
    const [payload] = m.player.setData.mock.calls[0]
    expect(Buffer.byteLength(JSON.stringify(payload))).toBeLessThan(200_000)
    m.localStorage.clear()
    m.player.getData.mockResolvedValueOnce(payload)
    expect((await connectPlatform(m.log)).storage().getItem(key)).toBe(original)
  })
})
