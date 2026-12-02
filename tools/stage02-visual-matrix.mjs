import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const viewports = [
  [1366, 768], [390, 844], [844, 390],
  [1920, 1080], [1280, 720], [932, 430], [667, 375], [430, 932], [360, 640],
]

export async function stage02VisualMatrix(browser) {
  const { viewport, load, referenceFixture, fixture, newPlant, parseSave, basketCapacity,
    screenshot, evaluate, click, action, escape, drag, pinch, project, plotPosition, bed, visibility,
    canvasTap, harvestMarker, saved, send, tutorialBed, until, card, referenceDimensions, checks,
    speciesIds, speciesInfo, command, island, evolution, before, structurePosition, sharedArt,
    gardenV3, greenBridge, gardenFrame, boundGardenFocus, bridgeOnly } = browser
  const inspect = '[data-action="inspect-mode"]'
  const quick = '.quick-garden-actions > summary'
  const tallSpecies = ['star_orchid', 'golden_flower', 'crystal_flower']
  const legacy = JSON.parse(await readFile(new URL('../tests/fixtures/alpha05.json', import.meta.url), 'utf8'))
  const expectedLegacy = parseSave(JSON.stringify(legacy))

  function garden(kind) {
    const state = referenceFixture()
    state.planted = [...speciesIds]
    state.revealed = speciesIds.filter(id=>speciesInfo[id].generation>0)
    for (const [index, plot] of state.plots.entries()) {
      plot.open = true
      plot.level = kind === 'levels' ? index % 5 + 1 : 1
      if (kind === 'empty') {
        plot.plant = null
        continue
      }
      const species = tallSpecies[index % tallSpecies.length]
      const plant = newPlant(state.nextId++, species)
      const ripe = kind === 'ripe'
      const dead = kind === 'dead'
      Object.assign(plant, {
        progress: ripe ? 1 : dead ? 0 : kind === 'adult' ? .88 : .81,
        mature: true,
        readySince: ripe ? 0 : null,
        lives: dead ? 0 : plant.lives,
      })
      plot.plant = plant
    }
    assert.ok(parseSave(JSON.stringify(state)), `Invalid Stage 02 fixture: ${kind}`)
    return state
  }

  const mixed = referenceFixture()
  const large = fixture()
  large.state.coins = 987_654_321_012
  large.addFruit(basketCapacity(large.state) - 24)
  assert.ok(parseSave(JSON.stringify(large.state)))

  async function checkBridge() {
    await viewport(1366, 768, false)
    const unlocked = garden('empty')
    unlocked.coins = 10_000
    for (const [index, species] of speciesIds.entries()) unlocked.plots[index].plant = newPlant(unlocked.nextId++,species)
    for (const [index,type] of ['apiary','sakura','fountain','statue'].entries()) {
      command(unlocked,{type:'buyDecor',decor:type,slot:island.decorSlots[index].id,replaceId:null})
    }
    assert.ok(parseSave(JSON.stringify(unlocked)))
    await load(unlocked)
    await action('islands')
    const balance = (await saved()).coins
    await action('restore-bridge')
    await until(async()=> (await saved()).plots.length===24,'bridge repair saved')
    const repaired = await saved()
    assert.equal(repaired.coins, balance-evolution.bridge.cost)
    if (gardenV3) await screenshot('repair-animation-1366x768')
    await load(repaired)
    // A real reload may show the offline harvest summary before the island menu.
    const resume = '.return-report[open] button[type=submit]'
    if (await evaluate(`!!document.querySelector(${JSON.stringify(resume)})`)) await click(resume)
    await action('islands')
    await action('travel-valley')
    assert.equal((await saved()).activeIsland,'valley')
    await screenshot('repaired-valley-1366x768')
    await action('islands')
    await action('travel-green')
    assert.equal((await saved()).activeIsland,'green')
    checks.push({viewport:'1366x768',passed:['bridge repair payment, reload, Valley travel and return']})
    if (gardenV3) for (const [width,height] of viewports.slice(0,3)) {
      await viewport(width,height,width<height || height<=500)
      // Reusing the checkpoint across screen sizes can ripen a plot during
      // each reload and open the away dialog over the camera test.
      await load({...repaired,passive:{...repaired.passive,checkpoint:null}})
      await screenshot(`repaired-home-${width}x${height}`)
      const pan = ()=>drag({x:width*.78,y:height*.53},{x:width*.16,y:height*.53})
      await pan()
      await pan()
      await screenshot(`repaired-pan-${width}x${height}`)
      assert.equal((await saved()).activeIsland,'green')
      checks.push({viewport:`${width}x${height}`,passed:['repaired bridge after reload and pan']})
    }
  }
  if (gardenV3 && !before) await checkBridge()
  if (bridgeOnly) return

  let desktopSceneArt
  const sizes = gardenV3 ? [...viewports,[1672,941]] : viewports
  for (const [index, [width, height]] of sizes.entries()) {
    const mobile = width < height || height <= 500
    const main = index < 3
    const label = `${width}x${height}`
    const result = { viewport: label, passed: [], issues: [] }
    checks.push(result)
    const capture = name => screenshot(`${name}-${label}`)
    const readHud = () => evaluate(`[...document.querySelectorAll('.s05-hud :is(.stat.basket,.top-actions)')].map(e=>{
      const r=e.getBoundingClientRect()
      return [Math.round(r.left),Math.round(r.right),Math.round(r.top)]
    })`)
    async function probe(name, test) {
      try {
        await test()
        result.passed.push(name)
      } catch (error) {
        result.issues.push(`${name}: ${error.message.split('\n')[0]}`)
      }
    }

    await viewport(width, height, mobile)
    await load(mixed)
    await capture('S02-mixed')
    if (sharedArt) await probe('shared map and sprite assets across screen sizes', async () => {
      const art = await evaluate(`({
        world: [...new Set(performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname)
          .filter(path=>path.includes('/art/cozy-premium/world/')))].sort(),
        sky: getComputedStyle(document.body).backgroundImage
      })`)
      assert.match(art.sky,/s05-ref-sky\.png/)
      for (const file of ['island_green_round', 's05-ref-greenhouse', 's05-ref-stall', 's05-ref-helper', 's05-ref-bed-lock']) {
        assert.ok(art.world.some(path=>path.endsWith(`/${file}.png`)), `Missing shared sprite ${file}`)
      }
      assert.ok(art.world.every(path=>!path.includes('s05-mobile-') && !path.includes('s05-landscape-')))
      desktopSceneArt ??= art
      assert.deepEqual(art, desktopSceneArt)
    })
    if (sharedArt && main) await probe('greenhouse and market use the same world coordinates', async () => {
      for (const [id,label] of [['greenhouse','Питомник'],['stall','Рынок']]) {
        const {x,y} = structurePosition('green',island.structures.find(building=>building.id===id))
        await canvasTap(project({x,y:y-52}))
        assert.equal(await evaluate('document.querySelector("aside.context")?.getAttribute("aria-label")'),label)
        await escape()
        await action('center')
      }
    })
    const initialHud = await readHud()
    if (!before) await probe('garden icons and 44px main touch targets', async () => {
      const controls = await evaluate(`[...document.querySelectorAll(
        '.modes button, .top-actions button, .stat.basket, .garden-tools button, .camera button, .quick-garden-actions > summary')]
        .map(e=>{
          const r=e.getBoundingClientRect()
          return {width:r.width,height:r.height,action:e.dataset.action,
            icon:e.querySelector('img')?.src}
        })`)
      assert.equal(controls.length,11)
      assert.ok(controls.every(({width,height})=>width>=44 && height>=44),'Main target under 44px')
      if (gardenV3) {
        const tools = controls.filter(({action})=>['shovel','inspect-mode','center'].includes(action))
        assert.equal(tools.length,3)
        assert.ok(tools.every(tool=>tool.width===tool.height && tool.width===tools[0].width))
        assert.equal(await evaluate('!!document.querySelector(".garden-customization")'),false)
        const quickBounds = await evaluate(`document.querySelector('${quick}').getBoundingClientRect().toJSON()`)
        assert.ok(quickBounds.left>=0 && quickBounds.right<=width, 'Quick actions clipped by viewport')
        assert.equal(await evaluate('getComputedStyle(document.querySelector(".brand strong")).display!=="none"'),true)
      }
      assert.deepEqual(controls.slice(-5).map(({icon})=>new URL(icon).pathname.split('/').slice(-2).join('/')), [
        'ui/icon_menu_sprout.png', 'v1.2/icon_genetics.png', 'v1.2/icon_market.png',
        'v1.2/icon_greenhouse.png', 'v1.2/icon_islands.png',
      ])
    })
    if (gardenV3 && !main) {
      await probe('16 bed centers in the shared starting frame', async () => {
        for (let index = 0; index < 16; index++) await visibility(project(plotPosition(index)))
      })
      continue
    }
    await probe('S11 plant and S10 bed cards', async () => {
      await click(inspect)
      await bed(12)
      assert.match(await card(), /Клубника/)
      await capture('S09-plant-selected')
      await capture('S11-plant-card')
      await action('bed-tab', '[data-tab="bed"]')
      assert.match(await card(), /Улучшение/)
      await capture('S10-bed-card')
    })
    await escape()
    await action('center')
    if (gardenV3 && main) await probe('pan to the flower arch and back', async () => {
      await drag({x:width*.20,y:height*.58},{x:width*.72,y:height*.58})
      await capture('flower-arch')
      if (!before) assert.equal(await evaluate('!!document.querySelector(".garden-customization")'),false)
      await action('center')
    })
    await probe('empty bed selection and reachable seed picker', async () => {
      await click(inspect)
      await bed(10)
      assert.match(await card(), /Пустая грядка|Выберите семя/)
      await capture('S09-selected')
    })
    await escape()
    await action('center')
    await probe('S14 inspect mode', async () => {
      await click(inspect)
      assert.equal(await evaluate(`document.querySelector(${JSON.stringify(inspect)}).getAttribute('aria-pressed')`), 'true')
      await capture('S14-inspect')
    })
    await escape()
    await probe('S13 shovel mode', async () => {
      await action('shovel')
      assert.equal(await evaluate('document.querySelector("[data-action=shovel]").getAttribute("aria-pressed")'), 'true')
      await capture('S13-shovel')
    })
    await escape()
    await probe('S12 quick actions and dismissal', async () => {
      await click(quick)
      assert.ok(await evaluate('document.querySelector(".quick-garden-actions").open'))
      await capture('S12-quick-actions')
      await escape()
      if (before && await evaluate('document.querySelector(".quick-garden-actions").open')) await click(quick)
      assert.equal(await evaluate('document.querySelector(".quick-garden-actions").open'), false)
    })
    await escape()
    await action('center')
    await probe('S15–S17 bridge, locked Valley and recenter', async () => {
      const pan = () => drag({x:width*.78,y:height*.50},{x:width*.15,y:height*.50})
      await pan()
      await capture('S15-bridge')
      await pan()
      await pan()
      await capture('S16-valley-limit')
      const state = await saved()
      assert.equal(state.activeIsland, 'green')
      assert.equal(state.plots.length, 16, 'Panning must keep Flower Valley locked')
      if (gardenV3 && !before && main) {
        const viewport = {width,height}
        const {center,zoomX} = gardenFrame('green',viewport)
        const focus = boundGardenFocus('green',{x:Infinity,y:center.y},viewport,zoomX)
        await canvasTap({x:width/2+(greenBridge.x-focus.x)*zoomX,y:height/2+(greenBridge.y-8-focus.y)*zoomX})
        assert.match(await evaluate('document.querySelector(".context")?.innerText'),/мост/i)
        await escape()
      }
      await action('center')
      await visibility(project(plotPosition(14)))
      await capture('S17-recenter')
    })
    await action('center')

    await load(garden('empty'))
    await capture('S03-open')
    await probe('16 open targets in the starting frame', async () => {
      for (let index = 0; index < 16; index++) await visibility(project(plotPosition(index)))
    })
    await load(garden('tall'))
    await capture('S04-tall')
    await probe('select exact beds among tall plants', async () => {
      const indices = label==='844x390' || gardenV3 && !before && main
        ? Array.from({length:16}, (_, index)=>index) : [1, 5, 9, 13]
      for (const index of indices) {
        await action('center')
        await click(inspect)
        await bed(index)
        assert.ok((await card())?.includes(speciesInfo[tallSpecies[index % tallSpecies.length]].nameRu), `Wrong bed at index ${index}`)
        await escape()
      }
    })
    if (main) {
      referenceDimensions[label] = await evaluate(`new Promise(resolve => {
        const samples = []
        let last
        const stop = setTimeout(finish, 4500)
        function finish() {
          clearTimeout(stop)
          samples.sort((a,b)=>a-b)
          resolve({samples:samples.length, medianMs:samples[Math.floor(samples.length/2)],
            p95Ms:samples[Math.floor(samples.length*.95)], dpr:devicePixelRatio})
        }
        requestAnimationFrame(function frame(now) {
          if (last !== undefined) samples.push(now-last)
          last=now
          if (samples.length < 90) requestAnimationFrame(frame)
          else finish()
        })
      })`)
    }

    const ripe = garden('ripe')
    await load(ripe)
    await capture('S05-ripe')
    if (main) {
      await probe('ripe marker harvests its own bed exactly once', async () => {
        const index = 9
        const plant = ripe.plots[index].plant
        const target = project(harvestMarker(index, plant.species, mobile))
        await canvasTap(target)
        const state = await saved()
        assert.deepEqual(state.plots.map(plot => plot.plant.lives),
          ripe.plots.map((plot, i) => plot.plant.lives - Number(i === index)))
      })
      await load(garden('adult'))
      await capture('S06-adult')
      await load(garden('dead'))
      await capture('S07-withered')
      if (!before) await probe('withered plant persists until explicit cleanup', async () => {
        assert.equal((await saved()).plots[10].plant.lives,0)
        await bed(10)
        assert.equal((await saved()).plots[10].plant,null)
      })
      await load(garden('levels'))
      await capture('S08-levels')
    }

    await load(large.state)
    await capture('S18-large-counters')
    await probe('large counters and settings fit', async () => {
      const bounds = await evaluate(`(() => {
        const stats=document.querySelector('.s05-hud .stats')
        const settings=document.querySelector('.s05-hud .top-actions')
        return {fits: stats.getBoundingClientRect().right<=settings.getBoundingClientRect().left &&
          settings.getBoundingClientRect().right<=innerWidth,
          counters: [...stats.querySelectorAll('strong')].map(e=>[e.dataset.counter,e.scrollWidth,e.clientWidth])}
      })()`)
      assert.ok(bounds.fits && bounds.counters.every(([,scroll,width])=>scroll<=width+1),
        `Currency or storage counter overflows its space: ${JSON.stringify(bounds)}`)
      if (!before) assert.deepEqual(await readHud(), initialHud)
    })

    if (main) {
      await load(legacy)
      await capture('S20-alpha05')
      await probe('Alpha 05 migration', async () => {
        const actual = await saved()
        assert.equal(actual.schemaVersion, expectedLegacy.schemaVersion)
        assert.equal(actual.coins, expectedLegacy.coins)
        assert.deepEqual(actual.plots.map(plot => plot.level), expectedLegacy.plots.map(plot => plot.level))
      })
      await load(null)
      await capture('S19-tutorial')
      await action('tutorial-next','[data-id="welcome"]')
      await until(() => evaluate('document.querySelector(".tutorial-card")?.dataset.tutorialId==="first-plant"'), 'first tutorial step')
      await capture('S01-new-empty')
      if (!before) await probe('tutorial planting and first harvest', async () => {
        await tutorialBed()
        await action('seed','[data-seed="radish"][data-profile]')
        await until(async () => (await saved()).plots[8].plant?.readySince != null, 'tutorial harvest')
        await tutorialBed()
        assert.equal((await saved()).plots[8].plant.lives, 0)
        await tutorialBed()
        assert.equal((await saved()).plots[8].plant, null)
      })
    }
  }

  if (!before) {
    await viewport(390, 844, true, 2)
    await load(mixed)
    assert.deepEqual(await evaluate(`(() => {
      const canvas=document.querySelector('#world canvas')
      return [canvas.width,canvas.height,canvas.clientWidth,canvas.clientHeight]
    })()`), [780, 1688, 390, 844])
    await screenshot('retina-390x844')
    await pinch(project(plotPosition(10)))
    await action('center')
    await action('inspect-mode')
    await bed(12)
    assert.match(await card(), /Клубника/)
    await viewport(844, 390, true, 2)
    assert.match(await card(), /Клубника/)
    await screenshot('rotation-844x390')
    await escape()
    await send('Emulation.setSafeAreaInsetsOverride', {insets:{top:18,bottom:22,left:27,right:26}})
    await until(()=>evaluate(`(() => {
      const stats=document.querySelector('.s05-hud .stats').getBoundingClientRect()
      const settings=document.querySelector('.s05-hud .top-actions').getBoundingClientRect()
      const nav=document.querySelector('nav.modes').getBoundingClientRect()
      return stats.top>=18 && stats.left>=27 && innerWidth-settings.right>=26 && innerHeight-nav.bottom>=22
    })()`),'landscape safe-area insets')
    await screenshot('safe-area-844x390')
    await send('Emulation.setSafeAreaInsetsOverride', {insets:{}})
    await viewport(1366, 768, false)
    await load(mixed)
    const home = await screenshot('wheel-before-1366x768')
    await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:650,y:315,deltaX:0,deltaY:-140})
    assert.notEqual(await screenshot('wheel-zoom-1366x768'), home)
    checks.push({viewport:'input and DPR',passed:['DPR 2', 'touch pinch', 'orientation with plant card', 'landscape safe area', 'desktop wheel']})

    if (!gardenV3) await checkBridge()
  }
}
