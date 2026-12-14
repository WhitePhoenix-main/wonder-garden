import {releaseDir} from './v2-output.mjs'
// pnpm build && node tools/v2-storage-qa.mjs
// node tools/v2-storage-qa.mjs --dev
// Each run owns a fresh local origin and temporary browser profiles. Only the
// fixture page writes intentionally damaged data. Gameplay uses normal inputs.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { chromium } from 'playwright'
import { createServer, preview } from 'vite'

const dev = process.argv.includes('--dev')
const key = dev ? 'wonder-garden.dev.v2' : 'wonder-garden.save.v2'
const other = dev ? 'wonder-garden.save.v2' : 'wonder-garden.dev.v2'
const legacy = 'wonder-garden.save.v1'
const options = { configFile: resolve('vite.v2.mjs'), logLevel: 'error' }
const listen = { host: '127.0.0.1', port: dev ? 5493 : 5494 }
const server = dev ? await createServer({ ...options, server: listen }) : await preview({ ...options, preview: listen })
const out = resolve(releaseDir,'storage')
const report = { build: dev ? 'dev' : 'local', browser: '', checks: [], errors: [] }
let browser

const click = (p, id) => p.locator('[data-act="' + id + '"]').first().click()
const read = (p, slot = key) => p.evaluate(k => localStorage.getItem(k), slot)
const saved = async p => JSON.parse(await read(p))
const warning = p => p.locator('.warning').innerText()
async function open(context) {
  const p = await context.newPage()
  p.setDefaultTimeout(12_000)
  p.on('pageerror', e => report.errors.push(String(e)))
  await p.goto(server.resolvedUrls.local[0] + '?lang=en')
  await p.locator('[data-act=play]').waitFor()
  return p
}

async function plant(p) {
  await p.locator('#world[data-loaded=true] [data-bed="12"]').click()
  await click(p, 'plant')
  await p.locator('[data-bed="12"].planted').waitFor()
}

async function download(p) {
  const [file] = await Promise.all([p.waitForEvent('download'), click(p, 'export')])
  assert.equal(file.suggestedFilename(), 'Wonder-Garden-2.json')
  return JSON.parse(await readFile(await file.path(), 'utf8'))
}

async function upload(p, snapshot, decision) {
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), click(p, 'import')])
  await chooser.setFiles({
    name: 'garden.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(snapshot))
  })
  await p.locator('[role=alertdialog]').waitFor()
  await click(p, decision)
}

try {
  if (dev) await server.listen()
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' })
  report.browser = browser.version()
  const profile = await browser.newContext()
  const writer = await open(profile)
  await click(writer, 'play')
  const start = await saved(writer)
  assert.equal(start.schemaVersion, 1)
  assert.equal(start.state.stats.planted, 0)

  const secondary = await open(profile)
  assert.match(await warning(secondary), /another tab/i)
  await click(secondary, 'play')
  await plant(secondary)
  const unchanged = await saved(secondary)
  assert.equal(unchanged.state.rng, start.state.rng)
  assert.equal(unchanged.state.stats.planted, 0)
  await writer.close()
  await secondary.reload()
  await click(secondary, 'play')
  assert.equal(await secondary.locator('.warning').count(), 0)
  assert.ok((await saved(secondary)).revision > start.revision)
  report.checks.push('second tab cannot write, reload after handoff')

  await secondary.goto(secondary.url() + '#backup')
  const exported = await download(secondary)
  assert.equal(exported.state.rng, start.state.rng)
  assert.equal(exported.state.stats.planted, 0)
  await click(secondary, 'close')
  await plant(secondary)
  const planted = await saved(secondary)
  assert.equal(planted.state.stats.planted, 1)
  await secondary.goto(secondary.url() + '#backup')
  await upload(secondary, exported, 'cancel')
  assert.equal((await saved(secondary)).state.stats.planted, 1)
  const bad = structuredClone(exported)
  bad.state.seeds[0].id = bad.state.seeds[1].id
  await upload(secondary, bad, 'yes')
  await secondary.locator('#toast').filter({ hasText: /invalid data/i }).waitFor()
  assert.equal((await saved(secondary)).state.stats.planted, 1)
  await upload(secondary, exported, 'yes')
  const restored = await saved(secondary)
  assert.ok(restored.revision > planted.revision)
  assert.equal(restored.state.beds[12].plant, null)
  assert.deepEqual(restored.state.seeds, exported.state.seeds)
  assert.equal(restored.state.rng, exported.state.rng)
  await secondary.close()
  report.checks.push('export, cancelled import, rejection of duplicate IDs, confirmed import')

  const fixture = await profile.newPage()
  await fixture.route('**/fixture.html', r => r.fulfill({ contentType: 'text/html', body: '<p>Storage QA fixture</p>' }))
  await fixture.goto(server.resolvedUrls.local[0] + 'fixture.html')
  const put = (raw, slot = key) => fixture.evaluate(([k, value]) => localStorage.setItem(k, value), [slot, raw])
  const backup = key + '.backup'
  const previous = JSON.parse(await read(fixture, backup))
  await put('{')
  const recovered = await open(profile)
  assert.match(await warning(recovered), /restored/i)
  await click(recovered, 'play')
  assert.deepEqual((await saved(recovered)).state.seeds, previous.state.seeds)
  assert.equal(JSON.parse(await read(recovered, key + '.recovery')).primary, '{')
  await recovered.close()
  report.checks.push('backup recovery and quarantine')

  await put('corrupted backup', backup)
  for (const [raw, message] of [
    ['{"schemaVersion":9}', /another version/i],
    [JSON.stringify(bad), /damaged/i]
  ]) {
    await put(raw)
    const guarded = await open(profile)
    assert.match(await warning(guarded), message)
    await click(guarded, 'play')
    await guarded.goto(guarded.url() + '#backup')
    assert.deepEqual(await download(guarded), { primary: raw, backup: 'corrupted backup' })
    await click(guarded, 'reset')
    await click(guarded, 'cancel')
    assert.equal(await read(guarded), raw)
    await guarded.close()
  }
  assert.equal(await read(fixture, legacy), null)
  assert.equal(await read(fixture, other), null)
  await profile.close()
  report.checks.push('future and damaged saves protected and exportable, separate namespaces')

  const denied = await browser.newContext()
  await denied.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('Denied', 'SecurityError') }
  }))
  const memory = await open(denied)
  assert.match(await warning(memory), /memory/i)
  await click(memory, 'play')
  await plant(memory)
  await memory.goto(memory.url() + '#backup')
  assert.equal((await download(memory)).state.stats.planted, 1)
  await denied.close()
  report.checks.push('storage denied, in-memory play and export')
  assert.deepEqual(report.errors, [])
  console.log(report)
} catch (error) {
  report.errors.push(String(error))
  throw error
} finally {
  await browser?.close()
  await server.close()
  await mkdir(out, { recursive: true })
  await writeFile(join(out, report.build + '.json'), JSON.stringify(report, null, 2))
}
