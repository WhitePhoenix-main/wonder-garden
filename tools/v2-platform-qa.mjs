// Smoke-test the actual Vite outputs with browser-only provider doubles.
// Route *all* requests locally. No SDK execution, upload or account access.
import assert from 'node:assert/strict'
import { readdir, readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { gunzipSync } from 'node:zlib'
import progress from '../config/progress.v2.json' with {type:'json'}

const root = fileURLToPath(new URL('../dist-v2/', import.meta.url))
const key = 'wonder-garden.save.v2'
const origin = 'http://wonder.test'
const crazyUrl = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'
const yandexUrl = origin + '/sdk.js'
const fake = `
{
  const q = window.qa = { calls: [], handlers: {}, data: {}, fail: true }
  const log = name => () => q.calls.push(name)
  const game = { start: log('start'), stop: log('stop') }
  window.CrazyGames = { SDK: {
    environment: 'crazygames', init: async () => { log('init')() },
    user: { systemInfo: { locale: 'ru-RU' } },
    game: {
      settings: { muteAudio: true }, addSettingsChangeListener: f => q.mute = f,
      loadingStart: log('loading'), loadingStop: log('ready'),
      gameplayStart: game.start, gameplayStop: game.stop
    },
    data: { getItem: k => q.data[k] ?? null, setItem: (k,v) => { q.data[k] = v } },
    ad: { requestAd: (kind, c) => {
      log(kind)()
      if (q.fail) c.adError()
      else { c.adStarted(); c.adFinished(); c.adFinished() }
    } }
  } }
  window.YaGames = { init: async () => {
    log('init')()
    return {
      environment: { i18n: { lang: 'ru' } },
      features: { LoadingAPI: { ready: log('ready') }, GameplayAPI: game },
      on: (name, f) => q.handlers[name] = f,
      getPlayer: async () => ({
        getUniqueID: () => 'sample',
        getData: async () => ({}),
        setData: async (value, flush) => { if (!flush) throw Error('missing flush'); q.data = value }
      }),
      adv: { showRewardedVideo: ({callbacks:c}) => {
        log('rewarded')()
        q.handlers.game_api_pause()
        if (q.fail) c.onError()
        else { c.onRewarded(); c.onRewarded(); c.onClose(true) }
        q.handlers.game_api_resume()
      } }
    }
  }}
}
`
async function checkPackage(mode) {
  const dir = join(root, mode)
  const items = await readdir(dir, { recursive: true, withFileTypes: true })
  const files = items.filter(e => e.isFile())
  let bytes = 0, js = ''
  for (const entry of items) {
    assert.match(entry.name, /^[a-zA-Z0-9._-]+$/)
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    bytes += (await stat(path)).size
    if (/\.(?:html|js)$/.test(path)) js += await readFile(path, 'utf8')
  }
  assert.ok(files.length <= 1500)
  assert.ok(bytes <= (mode === 'yandex' ? 100 : mode === 'crazy' ? 250 : 50) * 1_000_000)
  assert.equal(js.includes(crazyUrl), mode === 'crazy')
  assert.equal(js.includes('/sdk.js'), mode === 'yandex')
  assert.ok(!js.includes('wonder-garden.save.v1'))
  assert.ok(!js.includes('classic.html'))
  console.log(mode, files.length, 'files,', bytes, 'uncompressed bytes')
}

async function exercise(browser, mode, disconnected = false, coins = false) {
  const page = await browser.newPage({ viewport: { width: 907, height: 510 }, serviceWorkers: 'block' })
  page.setDefaultTimeout(12_000)
  const requests = [], errors = []
  page.on('pageerror', err => errors.push(err.message))
  const sdk = mode === 'crazy' ? crazyUrl : mode === 'yandex' ? yandexUrl : null
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.href === sdk) {
      requests.push(url.href)
      return disconnected ? route.abort() : route.fulfill({ contentType: 'text/javascript', body: fake })
    }
    if (url.origin !== origin || !/^\/embed\/[a-zA-Z0-9._/-]+$/.test(url.pathname) ||
        url.pathname.includes('..') || url.pathname.includes('//')) {
      errors.push('Unexpected request ' + url.href)
      return route.abort()
    }
    return route.fulfill({ path: join(root, mode, url.pathname.slice('/embed/'.length)) })
  })
  const button = act => page.locator('[data-act="' + act + '"]:visible').first()
  await page.goto(origin + '/embed/index.html')
  if (sdk && !disconnected) await page.waitForFunction(() => window.qa?.calls.includes('ready'))
  await button('play').click()
  if(coins){
    await button('bonus').click()
    await page.locator('.coinOffer').waitFor()
    assert.match(await page.locator('.coinOffer h2').innerText(),new RegExp('^\\+'+progress.ad.coins))
  }else await page.locator('nav [data-act="market"]').click()
  assert.deepEqual(requests, sdk ? [sdk] : [])
  if (!sdk || disconnected) {
    assert.equal(await button('reward').count(), 0)
    await page.waitForFunction(k => !!localStorage.getItem(k), key)
  } else {
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'ru')
    if (mode === 'yandex') {
      await page.evaluate(() => {
        window.qa.handlers.game_api_pause()
        window.qa.handlers.game_api_resume()
      })
    } else await page.evaluate(() => window.qa.mute({ muteAudio: false }))
    await button('reward').click()
    await page.waitForFunction(() => window.qa.calls.includes('rewarded'))
    if(coins)assert.equal(await page.locator('.coinOffer').count(),1)
    await page.evaluate(() => { window.qa.fail = false })
    await button('reward').click()
    await page.waitForFunction(k => {
      const raw = window.qa.data.gardenV2 ?? window.qa.data[k]
      return raw && (raw.startsWith('wg2:gzip:1:') || JSON.parse(raw).state.ads > 0)
    }, key)
    const { data, calls } = await page.evaluate(() => ({ data: window.qa.data, calls: window.qa.calls }))
    const payload = data.gardenV2 ?? data[key]
    const raw = payload.startsWith('wg2:gzip:1:') ?
      gunzipSync(Buffer.from(payload.slice('wg2:gzip:1:'.length), 'base64')).toString() : payload
    const { state } = JSON.parse(raw)
    assert.equal(state.ads, 1)
    assert.equal(state.seeds.find(item => item.species === 'strawberry').count, coins ? 1 : 3)
    assert.equal(state.coins,30+(coins ? progress.ad.coins : 0))
    if(coins){
      await button('bonus').click()
      assert.equal(await button('reward').count(),0)
      await button('close').click()
      await page.locator('nav [data-act="market"]').click()
      assert.equal(await button('reward').count(),0)
    }
    assert.equal(calls.filter(s => s === 'ready').length, 1)
    assert.equal(calls.filter(s => s === 'rewarded').length, 2)
    assert.ok(calls.indexOf('start') > calls.indexOf('ready'))
    assert.ok(calls.includes('stop'))
    console.log(mode, calls.join(' '))
  }
  assert.deepEqual(errors, [])
  await page.close()
  console.log(mode, disconnected ? 'blocked SDK' : 'browser',coins?'coin offer':'seeds', 'PASS')
}

const modes = process.argv.slice(2)
const browser = await chromium.launch(process.env.CHROMIUM_PATH ?
  { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' })
try {
  for (const mode of modes.length ? modes : ['local', 'basic', 'crazy', 'yandex']) {
    assert.ok(['local', 'basic', 'crazy', 'yandex'].includes(mode))
    await checkPackage(mode)
    await exercise(browser, mode)
    await exercise(browser, mode,false,true)
    if (mode === 'crazy' || mode === 'yandex'){
      await exercise(browser, mode, true)
      await exercise(browser, mode, true,true)
    }
  }
} finally { await browser.close() }
