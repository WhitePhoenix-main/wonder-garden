export type Mode = 'local' | 'basic' | 'crazy' | 'yandex'
export type Store = Pick<Storage, 'getItem' | 'setItem'>
export type Hooks = {
  pause(paused: boolean): void
  mute(muted: boolean): void
  warning(code: 'sdk' | 'cloud'): void
}
export interface Platform {
  mode: Mode
  language?: 'ru' | 'en'
  prefix: string
  storage(): Store
  flush(): Promise<void>
  ready(): void
  gameplay(active: boolean): void
  readonly canReward: boolean
  reward(): Promise<boolean>
}

export async function within<T>(work: Promise<T>, delay = 8000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([work, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(Error('SDK timeout')), delay)
    })])
  } finally { clearTimeout(timer) }
}

export async function loadScript(src: string) {
  await within(new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(Error('SDK unavailable'))
    script.src = src
    document.head.append(script)
  }))
}

export const locale = (code?: string) => /^ru($|[-_])/i.test(code ?? '') ? 'ru' : 'en'

/** Separate the player's intent from the platform pause, ad and focus signals. */
export function lifecycle(mode: Mode, hooks: Hooks) {
  let ready = false, requested = false, running = false
  let ad = false, overlay = false, background = false
  let forcedMute = false, paused = false, muted = false
  const signals: {
    loaded?(): void
    play?(active: boolean): void
    show?(resolve: (earned: boolean) => void): void
  } = {}
  function sync() {
    const blocked = overlay || ad || background
    if (paused !== blocked) {
      paused = blocked
      hooks.pause(paused)
    }
    if (muted !== (blocked || forcedMute)) {
      muted = blocked || forcedMute
      hooks.mute(muted)
    }
    const playing = ready && requested && !paused
    if (playing !== running) {
      running = playing
      try { signals.play?.(playing) } catch { hooks.warning('sdk') }
    }
  }
  const host: Platform = {
    mode, prefix: '', language: mode === 'local' ? undefined : 'en',
    storage: () => window.localStorage,
    flush: async () => {},
    ready() {
      if (ready) return
      ready = true
      try { signals.loaded?.() } catch { hooks.warning('sdk') }
      sync()
    },
    gameplay(value) { requested = value; sync() },
    get canReward() {
      return !!signals.show && window.navigator?.onLine !== false
    },
    async reward() {
      if (!ready || paused || !host.canReward || document.hidden) return false
      ad = true
      sync()
      try {
        // The native promise accepts only the first terminal callback, even
        // if a provider subsequently reports a second close or a late win.
        return await within(new Promise<boolean>(resolve => signals.show!(resolve)), 180_000)
      } catch {
        hooks.warning('sdk')
        return false
      } finally {
        ad = false
        sync()
      }
    }
  }
  return {
    host, hooks, signals,
    mute(value: boolean) { forcedMute = value; sync() },
    overlay(value: boolean) { overlay = value; sync() },
    background(value: boolean) { background = value; sync() }
  }
}
export type Connection = ReturnType<typeof lifecycle>
