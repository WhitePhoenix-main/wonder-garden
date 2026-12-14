import { parseSave } from '../persistence/storage'
import { loadScript, locale, within, type Connection, type Store } from './lifecycle'
import { backup, compress, expand, primary, size } from './wire'

interface Crazy {
  init(): Promise<void>
  environment: 'crazygames' | 'local' | 'disabled' | 'uninitialized'
  game: {
    loadingStart(): void
    loadingStop(): void
    gameplayStart(): void
    gameplayStop(): void
    settings: { muteAudio: boolean }
    addSettingsChangeListener(handler: (settings: { muteAudio: boolean }) => void): void
  }
  user?: { systemInfo?: { locale?: string } }
  data: Store
  ad?: { requestAd(kind: 'rewarded', callbacks: {
    adStarted(): void
    adFinished(): void
    adError(): void
  }): void }
}

// Reserve space for the backup and a quarantine slot within Data's 1 MiB.
const slotLimit = 330_000
type Entry = { raw: string; wire: string | null; job?: Promise<void> }

async function useData(data: Store, { host, hooks }: Connection) {
  const entries = new Map<string, Entry>()
  for (const key of [primary, backup]) {
    const wire = data.getItem(key)
    if (wire !== null) {
      const raw = await expand(wire, 1_048_576)
      if (wire !== raw) entries.set(key, { wire, raw })
    }
  }
  const store: Store = {
    getItem(key) {
      const wire = data.getItem(key)
      const entry = entries.get(key)
      return entry && entry.wire === wire ? entry.raw : wire
    },
    setItem(key, raw) {
      if (size({ [key]: raw }) <= slotLimit) {
        data.setItem(key, raw)
        entries.delete(key)
        return
      }
      // Quarantine must be durable before the original can be replaced.
      if ((key !== primary && key !== backup) || typeof CompressionStream === 'undefined' ||
          typeof DecompressionStream === 'undefined') throw Error('SDK data quota')
      const entry: Entry = { raw, wire: data.getItem(key) }
      entries.set(key, entry)
      entry.job = compress(raw).then(wire => {
        // The user can sign in or a newer autosave can win while packing.
        if (entries.get(key) !== entry || data.getItem(key) !== entry.wire) return
        if (size({ [key]: wire }) > slotLimit) throw Error('SDK data quota')
        data.setItem(key, wire)
        entry.wire = wire
      }).catch(() => {
        if (entries.get(key) === entry) hooks.warning('cloud')
      })
    }
  }
  host.storage = () => store
  host.flush = async () => { await Promise.all([...entries.values()].map(entry => entry.job)) }
  // A Basic launch has no SDK. Carry only the same game's validated V2
  // progress once, and never prefer this browser to an existing account.
  const marker = primary + '.basicImported'
  if (!window.localStorage.getItem(marker)) {
    if (store.getItem(primary) === null && store.getItem(backup) === null) {
      const raw = window.localStorage.getItem(primary) ?? window.localStorage.getItem(backup)
      if (raw !== null && parseSave(raw)) {
        store.setItem(primary, raw)
        await host.flush()
        if (data.getItem(primary) === null) return
      }
    }
    window.localStorage.setItem(marker, '1')
  }
}

export async function connectCrazy(connection: Connection) {
  const { host, signals, hooks } = connection
  const w = window as Window & { CrazyGames?: { SDK: Crazy } }
  if (!w.CrazyGames) await loadScript('https://sdk.crazygames.com/crazygames-sdk-v3.js')
  const sdk = w.CrazyGames!.SDK
  await within(sdk.init())
  // Local SDK demos simulate ads. Only the portal may grant actual rewards.
  if (sdk.environment !== 'crazygames') throw Error('Not on CrazyGames')
  const game = sdk.game
  game.loadingStart()
  signals.loaded = () => game.loadingStop()
  signals.play = active => active ? game.gameplayStart() : game.gameplayStop()
  host.language = locale(sdk.user?.systemInfo?.locale)
  connection.mute(!!game.settings.muteAudio)
  game.addSettingsChangeListener(settings => connection.mute(!!settings.muteAudio))
  try { await useData(sdk.data, connection) } catch { hooks.warning('cloud') }
  if (sdk.ad?.requestAd) signals.show = finish => sdk.ad!.requestAd('rewarded', {
    adStarted() {},
    adFinished: () => finish(true),
    adError: () => finish(false)
  })
}
