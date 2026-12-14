import {releaseDir,release} from './v2-output.mjs'
// Profile the real local production build. No clock overrides or state injection.
// Only count Phaser canvas frames from the test harness, never in the shipped app.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { resolve } from 'node:path'
import { mkdir, writeFile, readdir, readFile } from 'node:fs/promises'
import { cpus, platform, release as osVersion } from 'node:os'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const views = [[1366, 768], [1920, 1080], [1024, 768], [390, 844], [844, 390], [360, 640]]
const out = resolve(releaseDir)
const assets = resolve('dist-v2/local/assets')
const bundle = (await readdir(assets)).find(name => /^index-.*\.js$/.test(name))
assert.ok(bundle, 'Build the local production version first')
const sha256 = createHash('sha256').update(await readFile(resolve(assets, bundle))).digest('hex')
const server = await preview({
  configFile: resolve('vite.v2.mjs'), logLevel: 'error',
  preview: { host: '127.0.0.1', port: 5492 }
})
const url = server.resolvedUrls.local[0]
const round = value => Math.round(value * 10) / 10
const ms = 3500
const includeLate = process.argv.includes('--late')

async function heap(client) {
  const { metrics } = await client.send('Performance.getMetrics')
  const metric = name => metrics.find(m => m.name === name).value
  return {
    heapMiB: round(metric('JSHeapUsedSize') / 1048576),
    heapTotalMiB: round(metric('JSHeapTotalSize') / 1048576),
    domNodes: metric('Nodes'),
    layouts: metric('LayoutCount')
  }
}

async function sample(page, client, press) {
  // Phaser 3 CanvasRenderer.preRender clears the main canvas once per frame.
  // Capture that call only, excluding temporary textures and the UI's own rAF.
  await page.evaluate(() => {
    const canvas = document.querySelector('#world canvas')
    const ctx = canvas.getContext('2d')
    const clear = ctx.clearRect
    const times = []
    const start = performance.now()
    const tasks = []
    const observer = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) if (entry.startTime >= start) tasks.push(entry.duration)
    })
    observer.observe({ type: 'longtask' })
    ctx.clearRect = function (x, y, w, h) {
      if (x === 0 && y === 0 && w === canvas.width && h === canvas.height)
        times.push(performance.now())
      return clear.call(this, x, y, w, h)
    }
    window.endFrameSample = () => {
      delete ctx.clearRect
      observer.disconnect()
      return { times, tasks, elapsed: performance.now() - start }
    }
  })
  const then = performance.now()
  if (press) {
    for (let j = 0; j < 3; j++) {
      await press('[data-act=labels]')
      await press('[data-act=zoom][data-arg="1.25"]')
      await page.waitForTimeout(210)
      await press('[data-act=zoom][data-arg=".8"]')
      await page.waitForTimeout(220)
    }
  }
  await page.waitForTimeout(Math.max(100, ms - (performance.now() - then)))
  const { times, tasks, elapsed } = await page.evaluate(() => window.endFrameSample())
  assert.ok(times.length > 10, 'Canvas frame counter produced too few samples')
  const frames = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b)
  const p = q => round(frames[Math.ceil(frames.length * q) - 1])
  return {
    elapsedMs: round(elapsed), frames: times.length,
    fps: round(1000 * frames.length / (times.at(-1) - times[0])),
    p50FrameMs: p(.5), p95FrameMs: p(.95), slowestMs: p(1),
    longTasks: tasks.length, longestTaskMs: round(Math.max(0, ...tasks)),
    ...await heap(client)
  }
}

async function profile(browser, width, height) {
  const touch = width <= 1024
  const page = await browser.newPage({
    viewport: { width, height }, hasTouch: touch, isMobile: touch,
    deviceScaleFactor: 1, reducedMotion: 'no-preference', serviceWorkers: 'block'
  })
  page.setDefaultTimeout(12_000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
  page.on('request', r => {
    if (!r.url().startsWith(url) && !/^(data:|blob:)/.test(r.url())) errors.push('external ' + r.url())
  })
  const client = await page.context().newCDPSession(page)
  try {
    await client.send('Performance.enable')
    await client.send('Network.setCacheDisabled', { cacheDisabled: true })
    await page.addInitScript(() => {
      // Use mutation times rather than the Playwright polling interval.
      const marks = window.loadMarks = {}
      new MutationObserver((_, observer) => {
        if (!marks.menu && document.querySelector('[data-act=play]')) marks.menu = performance.now()
        if (marks.input && document.querySelector('#world[data-loaded=true] [data-bed="12"]') &&
            document.querySelector('nav.playDock .batch [data-act=startSowing]')) {
          marks.ready = performance.now()
          observer.disconnect()
        }
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-loaded'] })
      document.addEventListener('click', event => {
        if (event.target.closest('[data-act=play]')) marks.input = performance.now()
      }, true)
    })
    const press = async selector => {
      const button = page.locator(selector).first()
      if (touch) await button.tap()
      else await button.click()
    }
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.locator('.menu .brand').waitFor()
    await page.waitForLoadState('load')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>/rc2-(evening|phone)\.webp$/.test(r.name)))
    const menu=await page.evaluate(()=>{
      const requests=performance.getEntriesByType('resource')
      const images=requests.filter(r=>r.name.endsWith('.webp'))
      return {
        bytes:requests.reduce((n,r)=>n+r.transferSize,0),
        imageBytes:images.reduce((n,r)=>n+r.encodedBodySize,0),
        images:images.map(r=>r.name.split('/').pop()),
        canvas:!!document.querySelector('#world canvas')
      }
    })
    assert.equal(menu.canvas,false)
    assert.equal(menu.images.filter(n=>/^rc2-(phone|evening)\.webp$/.test(n)).length,1)
    assert.ok(menu.images.includes(width/height<=.8?'rc2-phone.webp':'rc2-evening.webp'))
    assert.ok(!menu.images.some(n=>n.startsWith('rc2w-')||n.startsWith('rc3-')))
    assert.equal(menu.images.filter(n=>/^rc2-logo(-ru)?\.webp$/.test(n)).length,1)
    await press('[data-act=play]')
    await page.waitForFunction(() => window.loadMarks.ready)
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map(img => img.decode()))
    })
    const startup = await page.evaluate(() => ({
      ...window.loadMarks, imagesReady: performance.now(),
      fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      transfer: performance.getEntriesByType('resource').reduce((n, r) => n + r.transferSize, 0)
    }))
    await page.waitForTimeout(400)
    const idle = await sample(page, client)
    await press('[data-bed="12"]')
    await press('[data-act=allBeds]')
    await press('.sow-card:has(img[src*="plants/radish-"]) [data-act=plant]')
    await page.waitForFunction(() => document.querySelectorAll('#targets [data-bed].planted').length === 4)
    await page.waitForTimeout(250)
    const active = await sample(page, client, press)
    let late
    if (includeLate) {
      await press('[data-act=labels]')
      await page.goto(page.url()+'#backup')
      const [input] = await Promise.all([page.waitForEvent('filechooser'), press('[data-act=import]')])
      await input.setFiles(resolve('.cache/v2-end/collection.json'))
      await press('[data-act=yes]')
      await page.waitForSelector('[data-bed="28"].planted')
      await press('[data-act=map]')
      await press('[data-act=travel][data-arg=twilight]')
      await page.waitForSelector('[data-bed="0"]')
      await page.waitForTimeout(600)
      const visiblePlants = await page.locator('#targets .planted').count()
      assert.ok(visiblePlants >= 6)
      late = { visiblePlants, ...await sample(page, client, press) }
    }
    assert.deepEqual(errors, [])
    return {
      width, height, touch, menuMs: round(startup.menu), clickMs: round(startup.input),
      gardenMs: round(startup.ready), fromClickMs: round(startup.ready - startup.input),
      domImagesReadyMs: round(startup.imagesReady), fcpMs: startup.fcp == null ? null : round(startup.fcp),
      transferBytes: startup.transfer, menu, idle, active, late
    }
  } finally { await page.close() }
}

function markdown(report) {
  const rows = report.results.map(r =>
    [r.width + '×' + r.height, r.menuMs, r.gardenMs, r.fromClickMs, r.idle.fps, r.active.fps,
      r.active.p95FrameMs, r.idle.heapMiB, r.active.heapMiB, r.active.longTasks].join(' | '))
  return [
    '# Wonder Garden 2.0 · Производительность',
    '',
    'Срез сборки ' + report.bundle + ', SHA-256 `' + report.sha256 + '`. Замер UTC ' + report.measuredAt + '.',
    '',
    'Воспроизведение в корне проекта после установки зависимостей',
    '',
    '```powershell',
    'pnpm build',
    ...(includeLate ? ['pnpm run balance:report', 'node tools/v2-perf.mjs --late'] : ['node tools/v2-perf.mjs']),
    '```',
    '',
    'Среда — Chrome ' + report.chrome + ' в режиме headless, ' + report.os + ', ' + report.cpu + '. ' +
      'Один новый контекст на размер, отключён кэш, DPR 1. При ширине до 1024 пикселей включены эмуляция мобильной вёрстки и касания. Локальный HTTP-сервер Vite Preview не моделирует загрузку с площадки.',
    '',
    '| Окно | Меню, мс | Сад, мс | От клика, мс | Покой, FPS | Действия, FPS | p95 кадра при действиях, мс | JS до, МиБ | JS после, МиБ | Долгие задачи при действиях |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...rows.map(r => '| ' + r + ' |'),
    '',
    'Сетевые размеры в байтах по Resource Timing на локальном сервере. Столбец графики учитывает тела WebP. Остальные столбцы включают ресурсы со служебными заголовками, без документа HTML. Перед входом проверены выбор единственного фона и отсутствие текстур Phaser.',
    '',
    '| Окно | WebP меню | Все ресурсы меню | До сада включительно |',
    '|---|---:|---:|---:|',
    ...report.results.map(r=>'| '+[r.width+'×'+r.height,r.menu.imageBytes,r.menu.bytes,r.transferBytes].join(' | ')+' |'),
    ...(includeLate ? [
      '',
      'Дополнительная проба с коллекцией 150/150. Штатный импорт файла, заработанного доменным сценарием, затем переход из Лунного леса в Сумеречный сад и те же действия с камерой и метками. Все земли открыты, часть грядок свободна.',
      '',
      '| Окно | Видимых посадок | FPS | p95, мс | JS, МиБ | Долгие задачи |',
      '|---|---:|---:|---:|---:|---:|',
      ...report.results.map(({width,height,late}) => '| ' + [width + '×' + height, late.visiblePlants, late.fps, late.p95FrameMs, late.heapMiB, late.longTasks].join(' | ') + ' |')
    ] : []),
    '',
    'Меню измерено от начала навигации до появления кнопки входа. Сад измерен до доступности грядок и завершения загрузки спрайтов сцены после входа. Время от клика исключает навигацию и ожидание Playwright. Полный журнал лежит в `../WonderGardenV2/'+release+'/perf.json`, включая FCP, время декодирования DOM-изображений и суммарный объём передачи ресурсов к этому моменту.',
    '',
    'Сначала измеряется открытый пустой сад с анимациями. Затем обычными командами интерфейса засеиваются четыре грядки редисом. В активном замере трижды переключаются метки, камера увеличивается и возвращается. Длительность каждого окна от 3,5 секунды. Часы, сохранения и ресурсы не подменяются.',
    '',
    'FPS считает вызовы очистки основного Canvas в Phaser CanvasRenderer.preRender за интервал между первым и последним вызовом. Это частота отрисовки сцены в Chrome. Снимки JSHeapUsedSize из Chrome Performance показывают используемую JS-кучу без принудительной сборки мусора. Память GPU, текстур и всего процесса не измерялась. Долгие задачи регистрирует PerformanceObserver для задач от 50 мс.',
    '',
    'Ориентиры составляют 60 FPS на компьютере и от 30 FPS на мобильных устройствах. Эмуляция окна на ПК не подтверждает производительность телефона. Обязательны отдельные испытания на физических устройствах, в полном саду, в iframe площадки и при длительной сессии. Параллельная нагрузка на машину и программная отрисовка могут влиять на короткие замеры.',
    ''
  ].join('\n')
}

let browser
try {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ?
    { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' })
  const report = {
    measuredAt: new Date().toISOString(), bundle, sha256, chrome: browser.version(),
    os: platform() + ' ' + osVersion(), cpu: cpus()[0]?.model, dpr: 1, results: []
  }
  for (const [width, height] of views) {
    const value = await profile(browser, width, height)
    report.results.push(value)
    console.log(width + 'x' + height, value.gardenMs, 'ms,', value.idle.fps, '/', value.active.fps, 'FPS')
  }
  await mkdir(out, { recursive: true })
  await writeFile(resolve(out, 'perf.json'), JSON.stringify(report, null, 2) + '\n')
  await writeFile(resolve('docs/v2/PERF_'+release+'.md'), markdown(report))
} finally {
  await browser?.close()
  await server.close()
}
