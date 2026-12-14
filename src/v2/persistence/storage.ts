import { D, type GameState } from '../domain/model'
import { validState } from './validation'

export interface Envelope {
  schemaVersion: 1
  contentVersion: string
  revision: number
  /** UTC milliseconds at the end of the last credited interval. */
  checkpoint: number
  state: GameState
}

export type Warning = 'otherTab' | 'future' | 'damaged' | 'recovered' | 'unavailable' | 'invalid'
export const MAX_SAVE_LENGTH = 2_000_000
type Access = () => Pick<Storage, 'getItem' | 'setItem'>

function decode(raw: string | null): Envelope | 'future' | null {
  if (!raw || raw.length > MAX_SAVE_LENGTH) return null
  try {
    const data: unknown = JSON.parse(raw)
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null
    const s = data as Envelope
    if (s.schemaVersion > 1 || (s.schemaVersion === 1 && typeof s.contentVersion === 'string' &&
      s.contentVersion !== D.version)) return 'future'
    if (s.schemaVersion !== 1 || s.contentVersion !== D.version ||
      !Number.isSafeInteger(s.revision) || s.revision < 0 ||
      !Number.isSafeInteger(s.checkpoint) || s.checkpoint < 0 || s.checkpoint > 8.64e15 ||
      !validState(s.state)) return null
    return s
  } catch {
    return null
  }
}

export function parseSave(raw: string | null): Envelope | null {
  const parsed = decode(raw)
  return parsed === 'future' ? null : parsed
}

function envelope(state: GameState, revision: number, checkpoint: number): Envelope {
  return { schemaVersion: 1, contentVersion: D.version, revision, checkpoint, state }
}

/** Prefix mirrors the platform adapter's key names for Web Locks and storage events. */
export function createStorage(dev: boolean, access: Access = () => localStorage, prefix = '') {
  const key = dev ? 'wonder-garden.dev.v2' : 'wonder-garden.save.v2'
  const backupKey = key + '.backup'
  const recoveryKey = key + '.recovery'
  let observed: string | null | undefined
  let backup: string | null = null
  let revision = 0
  let checkpoint = 0
  let warning: Warning | null = null
  let release: (() => void) | undefined
  let closed = false
  let loaded = false
  let protectedSource = false
  let quarantine = false

  function external(event: StorageEvent) {
    if (event.key === null || (event.key === prefix + key && event.newValue !== observed)) warning = 'otherTab'
  }

  // Hold a single writer lease across read + simulation + checkpoint, including autosaves.
  // Unavailable locks fall back to comparing the full last-seen envelope before every write.
  async function acquire() {
    try {
      if (typeof navigator === 'undefined' || !navigator.locks) return
      await new Promise<void>((ready, reject) => {
        navigator.locks.request(prefix + key, { ifAvailable: true }, lock => {
          if (!lock) {
            warning = 'otherTab'
            return ready()
          }
          if (closed) return ready()
          return new Promise<void>(resolve => {
            release = resolve
            ready()
          })
        }).catch(reject)
      })
    } catch { /* Some storage partitions deny locks but permit localStorage. */ }
  }

  async function load(): Promise<Envelope | null> {
    if (loaded || closed) throw Error('sessionClosed')
    loaded = true
    await acquire()
    if (closed) return null
    if (typeof window !== 'undefined') window.addEventListener('storage', external)
    try {
      const store = access()
      observed = store.getItem(key)
      backup = store.getItem(backupKey)
    } catch {
      observed = undefined
      warning ??= 'unavailable'
      return null
    }
    const primary = decode(observed)
    const previous = decode(backup)
    if (primary === 'future' || previous === 'future') {
      protectedSource = true
      warning ??= 'future'
      return null
    }
    quarantine = (observed !== null && !primary) || (backup !== null && !previous)
    const current = primary ?? previous
    if (!current) {
      if (quarantine) {
        protectedSource = true
        warning ??= 'damaged'
      }
      return null
    }
    if (!primary || quarantine) warning ??= 'recovered'
    revision = current.revision
    checkpoint = current.checkpoint
    return current
  }

  function write(state: GameState, now: number, replace: boolean, floor = 0): boolean {
    if (closed || observed === undefined || warning === 'otherTab' || (protectedSource && !replace)) return false
    const next = envelope(state, Math.max(revision, floor) + 1, replace ? now : Math.max(checkpoint, now))
    let raw: string
    try {
      raw = JSON.stringify(next)
      if (!parseSave(raw)) throw Error('invalid')
    } catch {
      if (!protectedSource) warning = 'invalid'
      return false
    }
    try {
      const store = access()
      if (store.getItem(key) !== observed || store.getItem(backupKey) !== backup) {
        warning = 'otherTab'
        return false
      }
      if (protectedSource || quarantine) {
        store.setItem(recoveryKey, JSON.stringify({ primary: observed, backup }))
      }
      // Keep the exact previous garden, advancing its wall checkpoint to prevent paying
      // a recovered offline interval twice. A failed primary write leaves it authoritative.
      const prior = parseSave(observed)
      if (prior) {
        const previous = JSON.stringify({ ...prior, checkpoint: Math.max(prior.checkpoint, next.checkpoint) })
        store.setItem(backupKey, previous)
        backup = previous
      }
      store.setItem(key, raw)
      observed = raw
      revision = next.revision
      checkpoint = next.checkpoint
      protectedSource = quarantine = false
      warning = null
      if (!prior && (!parseSave(backup) || replace)) {
        try {
          store.setItem(backupKey, raw)
          backup = raw
        } catch { warning = 'unavailable' }
      }
      return true
    } catch {
      warning = 'unavailable'
      return false
    }
  }

  function save(state: GameState, now = Date.now()) {
    return write(state, now, false)
  }

  /** Caller confirms destructive replacement before invoking reset or importData. */
  function reset(state: GameState, now = Date.now()) {
    return write(state, now, true)
  }

  function importData(raw: string, now = Date.now()): GameState | null {
    const imported = parseSave(raw)
    if (!imported || !write(imported.state, now, true, imported.revision)) return null
    return imported.state
  }

  function exportData(state: GameState, now = Date.now()) {
    return protectedSource ? JSON.stringify({ primary: observed, backup }) :
      JSON.stringify(envelope(state, revision, Math.max(checkpoint, now)))
  }

  function close() {
    closed = true
    release?.()
    if (typeof window !== 'undefined') window.removeEventListener('storage', external)
  }

  return {
    load, save, reset, importData, exportData, close,
    get warning() { return warning },
    get revision() { return revision },
    get checkpoint() { return checkpoint }
  }
}
