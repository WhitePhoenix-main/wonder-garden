import { parseSave } from '../persistence/storage'
import { loadScript, locale, within, type Connection, type Store } from './lifecycle'
import { backup, compress, expand, primary, size } from './wire'

interface Player {
  getUniqueID(): string
  getData(keys: string[]): Promise<{ gardenV2?: unknown }>
  setData(data: { gardenV2: string }, flush: boolean): Promise<void>
}
interface Yandex {
  features: { LoadingAPI: { ready(): void }; GameplayAPI?: { start(): void; stop(): void } }
  environment: { i18n: { lang: string } }
  on(event: 'game_api_pause' | 'game_api_resume', handler: () => void): void
  getPlayer(): Promise<Player>
  adv?: { showRewardedVideo(options: { callbacks: {
    onRewarded(): void
    onClose(shown?: boolean): void
    onError(): void
  } }): void }
}

const limit = 200_000
const scoped = (prefix: string): Store => ({
  getItem: key => window.localStorage.getItem(prefix + key),
  setItem: (key, value) => window.localStorage.setItem(prefix + key, value)
})

/** Keep the mirror inside the same writer lock used for normal persistence. */
async function restore(prefix: string, operation: () => void) {
  if (!window.navigator?.locks) return operation()
  await window.navigator.locks.request(prefix + primary, { ifAvailable: true }, lock => {
    if (!lock) throw Error('Another tab owns this garden')
    operation()
  })
}

async function usePlayer(player: Player, { host, hooks }: Connection) {
  const identity = player.getUniqueID()
  if (!identity) throw Error('Missing profile')
  const prefix = 'ya.' + encodeURIComponent(identity) + '.'
  const cache = scoped(prefix), offline = scoped(prefix + 'unsynced.')
  const before = cache.getItem(primary), beforeBackup = cache.getItem(backup)
  // Keep a first session with failed cloud read separate. Its later
  // timestamp must not displace a garden on another device.
  const fresh = before === null && beforeBackup === null
  host.prefix = fresh ? prefix + 'unsynced.' : prefix
  host.storage = () => fresh ? offline : cache
  const { gardenV2 } = await within(player.getData(['gardenV2']))
  if (gardenV2 != null && typeof gardenV2 !== 'string') throw Error('Invalid remote state')
  const wire = typeof gardenV2 === 'string' ? await expand(gardenV2, limit) : null
  const remote = parseSave(wire)
  const local = parseSave(before), previous = parseSave(beforeBackup)
  if ((wire !== null && !remote) || (before !== null && !local) || (beforeBackup !== null && !previous))
    throw Error('Do not overwrite unsupported or corrupted data')
  const current = local ?? previous
  await restore(prefix, () => {
    if (cache.getItem(primary) !== before || cache.getItem(backup) !== beforeBackup ||
        player.getUniqueID() !== identity) throw Error('Save changed during sync')
    if (remote && wire && (!current || remote.checkpoint > current.checkpoint ||
        (remote.checkpoint === current.checkpoint && remote.revision > current.revision))) {
      if (before) cache.setItem(backup, before)
      cache.setItem(primary, wire)
    } else if (!remote && fresh) {
      const guest = offline.getItem(primary)
      if (guest && parseSave(guest)) cache.setItem(primary, guest)
    }
  })

  let pending: string | null = null
  let sending: Promise<void> | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let next = 0
  function schedule() {
    if (timer === undefined && !sending && pending !== null)
      timer = setTimeout(flush, Math.max(1000, next - Date.now()))
  }
  async function send(raw: string) {
    let attempted = false
    try {
      if (!parseSave(raw)) throw Error('Invalid local state')
      let gardenV2 = raw
      if (size({ gardenV2 }) > limit) gardenV2 = await compress(raw)
      if (size({ gardenV2 }) > limit) throw Error('Player storage quota')
      if (raw !== cache.getItem(primary) || player.getUniqueID() !== identity) return
      attempted = true
      await within(player.setData({ gardenV2 }, true))
    } catch {
      hooks.warning('cloud')
      if (attempted) {
        pending ??= raw
        next = Date.now() + 30_000
      }
    }
  }
  async function flush() {
    clearTimeout(timer)
    timer = undefined
    if (sending) return sending
    if (pending === null) return
    if (Date.now() < next) return schedule()
    const raw = pending
    pending = null
    next = Date.now() + 5000
    sending = send(raw).finally(() => {
      sending = null
      schedule()
    })
    return sending
  }
  const mirror: Store = {
    getItem: cache.getItem,
    setItem(key, value) {
      cache.setItem(key, value)
      if (key !== primary) return
      pending = value
      schedule()
    }
  }
  host.prefix = prefix
  host.storage = () => mirror
  host.flush = flush
}

export async function connectYandex(connection: Connection) {
  const { host, signals, hooks } = connection
  const w = window as Window & { YaGames?: { init(): Promise<Yandex> } }
  if (!w.YaGames) await loadScript('/sdk.js')
  const sdk = await within(w.YaGames!.init())
  sdk.on('game_api_pause', () => connection.overlay(true))
  sdk.on('game_api_resume', () => connection.overlay(false))
  const visibility = () => connection.background(document.hidden)
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('blur', () => connection.background(true))
  window.addEventListener('focus', visibility)
  visibility()
  host.language = locale(sdk.environment.i18n.lang)
  signals.loaded = () => sdk.features.LoadingAPI.ready()
  signals.play = active => active ? sdk.features.GameplayAPI?.start() : sdk.features.GameplayAPI?.stop()
  if (sdk.adv?.showRewardedVideo) signals.show = finish => {
    let earned = false
    sdk.adv!.showRewardedVideo({ callbacks: {
      onRewarded() { earned = true },
      onClose: shown => finish(earned && shown !== false),
      onError: () => finish(false)
    } })
  }
  try { await usePlayer(await within(sdk.getPlayer()), connection) } catch { hooks.warning('cloud') }
}
