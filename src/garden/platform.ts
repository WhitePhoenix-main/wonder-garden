import { parseSave } from '../persistence/migration'
import type { Lang } from '../game/model'

type Mode = 'local' | 'basic' | 'crazy' | 'yandex'
declare const __GARDEN_HOST__: Mode
type Store = Pick<Storage, 'getItem' | 'setItem'>
type Signal = (active:boolean) => void
type Hooks = { pause: Signal; mute: Signal; warning: (code:'sdk'|'cloud') => void }
export interface Platform {
  mode: Mode
  language?: Lang
  storage: () => Store
  ready(): void
  gameplay(active:boolean): void
  canReward: boolean
  reward(): Promise<boolean>
  flush(): void | Promise<void>
}

interface Player {
  getUniqueID(): string
  getData(keys: string[]): Promise<{garden?: unknown}>
  setData(data: {garden: string}, flush: boolean): Promise<void>
}
interface Yandex {
  features: { LoadingAPI: {ready(): void}; GameplayAPI?: {start(): void; stop(): void} }
  environment: {i18n: {lang: string}}
  on(event:'game_api_pause'|'game_api_resume', handler:()=>void): void
  getPlayer(): Promise<Player>
  adv?: {showRewardedVideo(options:{callbacks:{onRewarded():void; onClose():void; onError():void}}): void}
}
interface Crazy {
  init(): Promise<void>
  game: {
    loadingStart():void; loadingStop():void; gameplayStart():void; gameplayStop():void
    settings: {muteAudio:boolean}
    addSettingsChangeListener(handler:(value:{muteAudio:boolean})=>void):void
  }
  user?: {systemInfo?: {locale?:string}}
  data: Store
  ad?: {requestAd(kind:'rewarded', callbacks:{adStarted():void; adFinished():void; adError():void}):void}
}

const primary = 'wonder-garden.save.v1'
const backup = primary + '.backup'
const local = () => window.localStorage
const language = (code?: string):Lang => /^ru($|[-_])/i.test(code ?? '') ? 'ru' : 'en'

// Keep the game and local saves as plain JSON. Only the portal wire format
// changes. Bound both compressed input and expanded output before parsing.
const tag = 'wg:gzip:1:'
const maxRaw = 4 * 1024 * 1024
const yandexLimit = 200000
const crazySlot = 500000 // two slots plus room for settings under the SDK's 1 MiB
const size = (obj:unknown) => new TextEncoder().encode(JSON.stringify(obj)).byteLength

async function compress(raw:string) {
  if (raw.length > maxRaw || typeof DecompressionStream === 'undefined')
    throw new Error('Unsupported cloud snapshot')
  const blob = new Blob([raw])
  if (blob.size > maxRaw) throw new Error('Snapshot too large')
  const stream = blob.stream().pipeThrough(new CompressionStream('gzip'))
  const data = new Uint8Array(await new Response(stream).arrayBuffer())
  let binary = ''
  for (let i=0; i<data.length; i+=8192)
    binary += String.fromCharCode(...data.subarray(i,i+8192))
  return tag + btoa(binary)
}

async function expand(value:string, limit:number) {
  if (value.length > limit) throw new Error('Cloud payload too large')
  if (!value.startsWith(tag)) return value
  const base64 = value.slice(tag.length)
  if (base64.length % 4 || !/^[a-zA-Z0-9+/]+={0,2}$/.test(base64))
    throw new Error('Invalid compressed snapshot')
  const data = Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const decoder = new TextDecoder('utf-8',{fatal:true})
  let bytes = 0, json = ''
  try {
    for (;;) {
      const {done,value:chunk} = await reader.read()
      if (done) return json + decoder.decode()
      bytes += chunk.byteLength
      if (bytes > maxRaw) throw new Error('Expanded cloud snapshot too large')
      json += decoder.decode(chunk,{stream:true})
    }
  } finally { await reader.cancel().catch(()=>{}) }
}

function within<T>(promise:Promise<T>, ms = 7500) {
  let timer: ReturnType<typeof setTimeout>
  return Promise.race([promise,new Promise<never>((_, reject) => {
    timer = setTimeout(()=>reject(new Error('SDK timeout')),ms)
  })]).finally(()=>clearTimeout(timer))
}

function loadScript(src:string) {
  return within(new Promise<void>((resolve,reject) => {
    const script = document.createElement('script')
    script.async = true
    script.src = src
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('SDK unavailable'))
    document.head.append(script)
  }))
}

// Yandex caches each player separately. Only the primary, validated game goes
// online. Keep the rotating backup and multi-tab check in createPersistence.
async function yandexSave(player:Player, host:Platform, hooks:Hooks) {
  const prefix = 'ya.' + player.getUniqueID() + '.'
  const scoped = (slot:string):Store => ({
    getItem:key=>local().getItem(prefix + slot + key),
    setItem:(key, value)=>local().setItem(prefix + slot + key,value)
  })
  const cache = scoped(''), offline = scoped('unsynced.')
  // An offline first launch must not create a newer empty garden in a
  // player's sync slot. Keep it separate until the server can be read.
  const cached = cache.getItem(primary)
  host.storage = cached !== null || cache.getItem(primary + '.backup') !== null
    ? () => cache : () => offline
  const payload = await within(player.getData(['garden']))
  const garden = typeof payload.garden === 'string'
    ? await expand(payload.garden,yandexLimit) : payload.garden
  const current = cache.getItem(primary)
  if (current !== cached) {
    host.storage = () => cache
    hooks.warning('cloud')
    return
  }
  const here = parseSave(current)
  const remote = typeof garden === 'string' ? parseSave(garden) : null
  if (here === 'future' || remote === 'future' || (garden != null && !remote)) {
    // Don't overwrite unsupported remote data with a fresh seedling.
    hooks.warning('cloud')
    return
  }
  if (remote && typeof garden === 'string' &&
    (!here || (remote.passive.checkpoint ?? 0) > (here.passive.checkpoint ?? 0))) {
    if (here && current) cache.setItem(primary + '.backup', current)
    cache.setItem(primary, garden)
  } else if (garden == null && current === null && cache.getItem(primary + '.backup') === null) {
    const unsynced = offline.getItem(primary)
    if (unsynced && parseSave(unsynced)) cache.setItem(primary,unsynced)
  }
  let pending:string|undefined
  let timer: ReturnType<typeof setTimeout>|undefined
  let next = 0
  let writing = false
  function schedule() {
    if (timer === undefined && !writing && pending !== undefined)
      timer = setTimeout(flush, Math.max(1000, next - Date.now()))
  }
  function flush() {
    clearTimeout(timer)
    timer = undefined
    if (writing || pending === undefined) return
    if (Date.now() < next) return schedule()
    const value = pending
    pending = undefined
    next = Date.now() + 4000
    writing = true
    return (async () => {
      let sending = false
      try {
        let garden = value
        if (size({garden}) > yandexLimit) {
          garden = await compress(value)
          if (size({garden}) > yandexLimit) throw new Error('Cloud quota exceeded')
        }
        // Another tab or a newer queued save can win while gzip is running.
        if (value !== cache.getItem(primary)) return
        sending = true
        await within(player.setData({garden},true))
      }
      catch {
        hooks.warning('cloud')
        if (sending) {
          pending ??= value
          next = Date.now() + 20000
        }
      } finally { writing = false; schedule() }
    })()
  }
  const mirrored: Store = {
    getItem:cache.getItem,
    setItem(key, value) {
      cache.setItem(key, value)
      if (key !== primary) return
      pending = value
      schedule()
    }
  }
  host.storage = () => mirrored
  host.flush = flush
}

// SDK Data is synchronous. Keep raw JSON for small slots and cache the
// in-flight value while packing a large slot. Never overwrite another tab,
// another account or a later write when an older compression finishes.
async function crazySave(data:Store, host:Platform, hooks:Hooks) {
  type Entry = {raw:string; wire:string|null; job?:Promise<void>}
  const slots = new Map<string,Entry>()
  for (const key of [primary,backup]) {
    const wire = data.getItem(key)
    if (wire?.startsWith(tag)) {
      const raw = await expand(wire,1048576)
      slots.set(key,{raw,wire})
    }
  }
  const storage:Store = {
    getItem(key) {
      const wire = data.getItem(key)
      const entry = slots.get(key)
      return entry && entry.wire === wire ? entry.raw : wire
    },
    setItem(key,raw) {
      if ((key !== primary && key !== backup) || size({[key]:raw}) <= crazySlot) {
        data.setItem(key,raw)
        slots.delete(key)
        return
      }
      if (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined') {
        hooks.warning('cloud')
        throw new Error('Compression unavailable')
      }
      const entry:Entry = {raw,wire:data.getItem(key)}
      slots.set(key,entry)
      entry.job = compress(raw).then(wire=>{
        if (slots.get(key) !== entry || data.getItem(key) !== entry.wire) return
        if (size({[key]:wire}) > crazySlot) throw new Error('Cloud quota exceeded')
        data.setItem(key,wire)
        entry.wire = wire
      }).catch(()=>hooks.warning('cloud'))
    }
  }
  host.storage = () => storage
  host.flush = async()=>{await Promise.all([...slots.values()].map(s=>s.job))}
}

export async function connectPlatform(hooks:Hooks):Promise<Platform> {
  const mode = __GARDEN_HOST__
  const noop = () => {}
  let ready = false, playing = false, wanted = false
  let paused = false, ad = false, blocked = false
  let onReady = noop, onPlay: Signal = noop
  let show: ((finish: Signal)=>void)|undefined
  function sync() {
    const active = ready && wanted && !blocked
    if (active !== playing) {
      playing = active
      try { onPlay(active) } catch { hooks.warning('sdk') }
    }
  }
  function suspend() {
    if (blocked === (paused || ad)) return
    blocked = paused || ad
    hooks.pause(blocked)
    sync()
  }
  const host:Platform = {
    mode,
    language: mode === 'local' ? undefined : 'en',
    storage:local, flush:noop,
    ready() {
      if (ready) return
      ready = true
      try { onReady() } catch { hooks.warning('sdk') }
      sync()
    },
    gameplay(active) { wanted = active; sync() },
    get canReward() { return !!show },
    async reward() {
      if (!ready || blocked || !show) return false
      ad = true
      suspend()
      try {
        return await within(new Promise<boolean>(resolve=>show!(resolve)),180000)
      } catch {
        hooks.warning('sdk')
        return false
      } finally {
        ad = false
        suspend()
      }
    }
  }
  // Vite folds these branches at build time. Offline and Basic carry no SDK URLs.
  try {
    if (__GARDEN_HOST__ === 'crazy') {
      const w = window as Window & {CrazyGames?:{SDK:Crazy}}
      if (!w.CrazyGames) await loadScript('https://sdk.crazygames.com/crazygames-sdk-v3.js')
      const sdk = w.CrazyGames!.SDK
      await within(sdk.init())
      const game = sdk.game
      game.loadingStart()
      onReady = () => game.loadingStop()
      onPlay = active => active ? game.gameplayStart() : game.gameplayStop()
      host.language = language(sdk.user?.systemInfo?.locale)
      hooks.mute(!!game.settings.muteAudio)
      game.addSettingsChangeListener(settings=>hooks.mute(!!settings.muteAudio))
      try {
        // Crazy's Data module handles guests, sign-in and sync as a unit.
        // On the first Basic -> Full upgrade import a pre-SDK guest garden once.
        await crazySave(sdk.data,host,hooks)
        const existing = host.storage().getItem(primary)
        const marker = primary + '.migrated'
        if (!existing && !local().getItem(marker)) {
          const value = local().getItem(primary)
          if (value && parseSave(value)) host.storage().setItem(primary,value)
        }
        local().setItem(marker,'1')
      } catch { hooks.warning('cloud') }
      if (sdk.ad?.requestAd) show = finish=>sdk.ad!.requestAd('rewarded',{
        adStarted:noop, adFinished:()=>finish(true), adError:()=>finish(false)
      })
    }
    if (__GARDEN_HOST__ === 'yandex') {
      const w = window as Window & {YaGames?:{init():Promise<Yandex>}}
      if (!w.YaGames) await loadScript('/sdk.js')
      const sdk = await within(w.YaGames!.init())
      sdk.on('game_api_pause',()=>{ paused = true; suspend() })
      sdk.on('game_api_resume',()=>{ paused = false; suspend() })
      host.language = language(sdk.environment.i18n.lang)
      onReady = () => sdk.features.LoadingAPI.ready()
      onPlay = active => active ? sdk.features.GameplayAPI?.start() : sdk.features.GameplayAPI?.stop()
      if (sdk.adv?.showRewardedVideo) show = finish => {
        let earned = false
        sdk.adv!.showRewardedVideo({callbacks:{
          onRewarded:()=>{ earned = true }, onClose:()=>finish(earned), onError:()=>finish(false)
        }})
      }
      try { await yandexSave(await within(sdk.getPlayer()),host,hooks) }
      catch { hooks.warning('cloud') }
    }
  } catch { hooks.warning('sdk') }
  return host
}
