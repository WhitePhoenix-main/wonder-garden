import {releaseDir} from './v2-output.mjs'
// A new browser profile, real UI input and read-only inspections of persisted
// snapshots. Playwright's clock advances wall time, never resources or RNG.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { chromium } from 'playwright'
import { createServer, preview } from 'vite'
import data from '../config/content.v2.json' with {type:'json'}
import progress from '../config/progress.v2.json' with {type:'json'}

const dev = process.argv.includes('--dev')
const ending = process.argv.includes('--ending')
const forest = ending || process.argv.includes('--forest')
const valley = forest || process.argv.includes('--valley')
const inspect = process.argv.includes('--inspect')
const landscape = process.argv.includes('--landscape')
const small = process.argv.includes('--small')
const touch = landscape || small || process.argv.includes('--touch')
const lang = process.argv.includes('--en') ? 'en' : 'ru'
const key = dev ? 'wonder-garden.dev.v2' : 'wonder-garden.save.v2'
const viewport = landscape ? {width:844,height:390} : small ? {width:360,height:640}
  : touch ? {width:390,height:844} : {width:1366,height:768}
const out = resolve(releaseDir,'journey', [dev ? 'dev' : 'local',lang,viewport.width].join('-')
  + (ending ? '-ending' : forest ? '-forest' : valley ? '-valley' : ''))
await mkdir(out, {recursive:true})
const options = {configFile:resolve('vite.v2.mjs'), logLevel:'error'}
const listen = {host:'127.0.0.1', port:dev ? 5441 : 5442}
// Avoid a Vite hot reload during a multi-chapter test while other modules are being edited.
const server = dev ? await createServer({...options,server:{...listen,hmr:false,watch:null}}) :
  await preview({...options,preview:listen})
if (dev) await server.listen()
const url = server.resolvedUrls.local[0] + '?lang=' + lang
const errors = []
const captures = []
const log = []
let browser, page
const clockTime = new Date('2026-12-15T06:00:00Z')
const act = id => '[data-act="'+id+'"]'
const current = () => page.locator('#ui').evaluate(el =>
  el.querySelector('.menu') ? 'menu' : el.querySelector('section.panel')?.classList.item(1) ?? 'garden')
const envelope = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)),key)
const saved = async () => (await envelope())?.state
const delay = async seconds => {
  // Keep active frames below the game's eight-second sleep threshold.
  let left = seconds * 1000
  while (left > 0) {
    const ms = Math.min(7000,left)
    await page.clock.fastForward(ms)
    left -= ms
  }
  await page.waitForTimeout(140)
}
async function press(selector) {
  const button = page.locator(selector).first()
  const from = await current()
  if (touch) await button.tap()
  else await button.click()
  const state = await saved()
  log.push({action:selector, from, to:await current(), active:state?.active, elapsed:state?.time, coins:state?.coins})
}
const click = id => press(act(id))
const nav = id => press('nav '+act(id))
const bed = i => press('[data-bed="'+i+'"]')
async function sow(i, species, all = false) {
  await bed(i)
  if (all) await click('allBeds')
  await press('.sow-card:has(img[src*="/'+species+'-"]) ' + act('plant'))
  assert.equal((await saved()).beds[i].plant?.species,species)
}
async function markParent(index) {
  await click('inspect')
  await bed(index)
  await click('protect')
  await click('close')
}
async function snap(name) {
  await page.waitForTimeout(100)
  if (await current() === 'garden') await page.locator('#world[data-loaded="true"]').waitFor()
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map(async img => {
      try { await img.decode() }
      catch { if (img.isConnected) throw Error('Image did not load '+img.src) }
    }))
    for (const el of document.querySelectorAll('.panel,.content')) {
      if (el.scrollWidth > el.clientWidth + 2) throw Error('Horizontal overflow in '+el.className)
    }
  })
  await page.waitForTimeout(160)
  await page.screenshot({path:join(out,name+'.png'),animations:'disabled'})
  captures.push(name+'.png')
}

// Use only purchasable upgrades, earned harvests and normal navigation for
// the second and third chapters. Garden automation runs continuously.
const stages = []
async function adventure() {
  const command = (id, arg) => press(act(id)+'[data-arg="'+arg+'"]')
  const open = async i => {
    const state = await saved()
    const region = data.regions.find(r => r.id===state.region)
    const n = state.beds.filter(b=>b.region===region.id && b.level).length
    await earn(region.unlockCosts[n-region.startOpen.length])
    await bed(i)
    await command('expand',i)
    assert.equal((await saved()).beds[i].level,1)
  }
  async function earn(target) {
    const auto = (await saved()).helperOptions.sell
    if (auto && (await saved()).coins < target) await nav('lab')
    for (let n=0; n<85 && (await saved()).coins<target; n++) {
      if (!auto && await page.locator(act('quick')).isVisible()) await click('quick')
      const gap = target - (await saved()).coins
      if (gap>0) await delay(auto ? Math.min(240,Math.max(28,Math.ceil(gap/4))) : 120)
    }
    if (await current() !== 'garden') await nav('garden')
    assert.ok((await saved()).coins >= target, 'Cannot fund '+target)
  }
  async function labLevel(level) {
    await earn(data.lab.levelCosts[level])
    await nav('lab')
    await click('r-up')
    assert.equal((await saved()).lab,level)
    await nav('garden')
  }
  async function helperLevel(level) {
    await earn(data.helper.levelCosts[level])
    await press('[data-world="helper"]')
    await command('t-up','helper')
    if (level===3) await command('t-toggle','sell')
    assert.equal((await saved()).helper,level)
    if (level>=3) assert.equal((await saved()).helperOptions.sell,true)
    await nav('garden')
  }
  async function waitForGrowth(species) {
    for (let step=0; step<12; step++) {
      const state = await saved()
      const growing = species.map(id => state.beds.find(b=>b.plant?.species===id)?.plant).filter(p=>!p?.mature)
      if (!growing.length) return
      assert.ok(growing.every(Boolean),'No healthy specimen in '+species.join(','))
      const seconds = Math.max(...growing.map(p => (1-p.progress) * data.plants.find(d=>d.id===p.species).firstGrowthSec))
      await delay(Math.ceil(seconds)+8)
    }
    throw Error('Did not grow '+species.join(','))
  }
  async function cross(species,i) {
    const recipe = data.recipes.find(r=>r.result===species && r.kind==='main')
    await earn(recipe.cost)
    await waitForGrowth(recipe.parents)
    await nav('lab')
    const state = await saved()
    for (const id of recipe.parents) {
      const source = state.beds.find(b=>b.plant?.species===id)?.plant
      assert.ok(source?.mature,'No adult '+id)
      await press('.r-specimen[data-arg="'+source.id+'"]')
    }
    if (species==='solar_vine') {
      await click('r-odds')
      await snap('07-sunvine')
    }
    await click('r-start')
    assert.equal((await saved()).jobs[0]?.recipe,recipe.id)
    await delay(recipe.durationSec+2)
    await click('r-claim')
    await click('sow')
    await bed(i)
    assert.equal((await saved()).beds[i].plant.species,species)
  }
  async function travel(index) {
    const dest = data.regions[index]
    await earn(dest.gate.cost)
    await click('map')
    await snap(index===1 ? '09-valley-gate' : '13-moonwood-gate')
    await command('travel',dest.id)
    const s = await saved()
    assert.equal(s.region,dest.id)
    assert.equal(s.regions.length,index+1)
    assert.equal(s.beds.filter(b=>b.level&&b.region===dest.id).length,4)
    stages.push({id:s.region,active:s.active,inputs:log.length,coins:s.coins,
      grown:s.matured.length,recipes:s.recipes.length,helper:s.helper,lab:s.lab})
    console.log('Reached',stages.at(-1))
    await snap(index===1 ? '10-valley' : '14-moonwood')
  }
  await markParent(8)
  if (await page.locator(act('all')).isVisible()) await click('all')
  await earn(69)
  if (!(await saved()).beds[13].plant) await sow(13,'sunflower')
  if (!(await saved()).beds[13].plant.protected) await markParent(13)
  await sow(9,'clover')
  await delay(50)
  await open(4)
  await cross('honey_clover',4)
  await open(5)
  await earn(6)
  await sow(5,'radish')
  await markParent(5)
  await delay(17)
  await open(10)
  await cross('amber_root',10)
  await open(14)
  await helperLevel(2)
  await helperLevel(3)
  await labLevel(2)
  await labLevel(3)
  await cross('solar_vine',14)
  await delay(335)
  await snap('08-twilight')
  assert.ok((await saved()).matured.includes('solar_vine'))
  if (forest) await helperLevel(4)
  await travel(1)
  if (!forest) return
  await earn(392)
  await sow(21,'blueberry')
  await sow(22,'water_lily')
  await sow(25,'lavender')
  await sow(26,'amber_poppy')
  await markParent(26)
  await open(17)
  await open(18)
  await cross('dewberry',17)
  await cross('velvet_lavender',18)
  await delay(170)
  await snap('11-valley-grown')
  await nav('book')
  await snap('12-almanac')
  await nav('garden')
  await travel(2)
  if (!ending) return

  // The last chapter uses the full parent selection UI. Single-harvest hybrid
  // parents are protected by the game until another copy becomes available.
  await helperLevel(5)
  const forestNatives = data.plants.filter(p=>p.sourceRegion==='moonwood')
  await earn(forestNatives.reduce((n,p)=>n+p.seedBuyPrice,0))
  for (const [j,p] of forestNatives.entries()) await sow(28 + data.regions[2].startOpen[j],p.id)
  await labLevel(4)
  await click('map')
  await command('travel','twilight')
  for (const [i,species] of [[0,'golden_flower'],[1,'mirror_lily'],[6,'moonberry'],[2,'twilight_bell'],
    [7,'rainbow_lily'],[3,'crystal_flower'],[11,'ghost_lily'],[15,'moon_fern']]) {
    await open(i)
    await cross(species,i)
  }
  await snap('15-twilight-full')
  await click('map')
  await command('travel','moonwood')
  await open(29)
  await cross('glowing_moss',29)
  await waitForGrowth(['solar_vine','rainbow_lily','ghost_lily'])
  await labLevel(5)
  const myths = [30,31,35]
  for (const [j,project] of data.projects.entries()) {
    await open(myths[j])
    await cross(project.species,myths[j])
    await markParent(myths[j])
  }
  await waitForGrowth(data.projects.map(p=>p.species))
  assert.equal((await saved()).matured.length,30)
  await snap('16-mythical')
  await earn(data.projects.reduce((n,p)=>n+p.cost,0) + data.inventory.upgradeCosts.slice(1,3).reduce((a,b)=>a+b))
  await nav('bag')
  await command('t-tab','fruit')
  while ((await saved()).basket<3) await command('t-up','basket')
  await nav('garden')
  await press('[data-world="helper"]')
  await command('t-toggle','sell')
  assert.equal((await saved()).helperOptions.sell,false)
  await nav('garden')
  for (let i=0; i<10; i++) {
    const stock = (await saved()).fruit
    if (progress.deliveries.every(line =>
      stock.filter(item=>item.species===line.species).reduce((n,item)=>n+item.count,0) >= line.count)) break
    await delay(80)
  }
  await click('journal')
  for (const p of data.projects) await command('restore',p.id)
  await page.locator('.content .story').first().scrollIntoViewIfNeeded()
  await snap('17-restored')
  const final = await saved()
  assert.equal(final.projects.length,3)
  assert.equal(final.recipes.length,18)
  assert.ok(final.achievements.includes('a9'))
  assert.equal(final.rescued,false)
  stages.push({id:'ending',active:final.active,inputs:log.length,coins:final.coins,
    grown:final.matured.length,recipes:final.recipes.length,helper:final.helper,lab:final.lab})
  console.log('Reached',stages.at(-1))
}

try {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ?
    {executablePath:process.env.CHROMIUM_PATH} : {channel:'chrome'})
  page = await browser.newPage({viewport, hasTouch:touch, isMobile:touch, deviceScaleFactor:1})
  page.setDefaultTimeout(15000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => {if (r.status()>=400) errors.push(r.status()+' '+r.url())})
  page.on('console', m => {if (m.type()==='error') errors.push(m.text())})
  page.on('request', r => {
    if (r.url().startsWith('http') && new URL(r.url()).origin !== new URL(url).origin) errors.push('External URL '+r.url())
  })
  await page.clock.install({time:clockTime})
  await page.goto(url)
  await page.locator(act('play')).waitFor()
  assert.equal(await envelope(),null)
  await click('play')
  await page.locator('.hud').waitFor()
  const initial = await saved()
  assert.equal(initial.coins,30)
  assert.equal(initial.stats.planted,0)
  await sow(12,'strawberry')
  await sow(13,'sunflower')
  await sow(8,'radish',true)
  assert.equal((await saved()).stats.planted,4)
  await snap('01-sown')
  await delay(33)
  await click('all')
  assert.equal((await saved()).stats.harvested,3)
  await nav('market')
  await press(act('t-tab')+'[data-arg="orders"]')
  await snap('02-letter')
  await press(act('t-order')+':enabled')
  const sale = (await saved()).active
  assert.equal((await saved()).helper,1)
  await click('t-quick')
  await nav('garden')
  await click('journal')
  await click('daily')
  await nav('garden')
  await delay(165)
  await click('quick')
  assert.ok((await saved()).coins >= 165)
  assert.equal((await saved()).beds[13].plant.species,'sunflower')
  await nav('lab')
  await click('r-up')
  await snap('03-parents')
  await click('r-start')
  const paid = await saved()
  assert.equal(paid.jobs.length,1)
  assert.equal(paid.jobs[0].cost,45)
  assert.equal(paid.stats.experiments,1)
  const experiment = paid.active

  // Reopen while paid work is still in flight. Its identity and committed
  // result must survive, even when the browser is immediately reloaded.
  await page.reload()
  await click('play')
  const restored = await saved()
  assert.deepEqual(restored.jobs,paid.jobs)
  assert.equal(restored.coins,paid.coins)
  await delay(23)
  await nav('lab')
  await click('r-claim')
  await snap('04-discovery')
  const discovered = await saved()
  assert.equal(discovered.jobs.length,0)
  assert.equal(discovered.seeds.filter(b => b.species==='solar_strawberry').length,1)
  assert.deepEqual(discovered.recipes,['solar_strawberry:main'])
  await click('sow')
  await bed(8)
  const child = (await saved()).beds[8].plant
  assert.equal(child.species,'solar_strawberry')
  for (const field of ['rarity','traits','defect']) assert.deepEqual(child[field], paid.jobs[0].result[field])
  assert.ok(!(await saved()).seeds.some(b => b.species===child.species))
  // The optional inspection path deliberately reserves this specimen before
  // maturity. That leaves an exact readyAt even when Leafy would harvest it.
  if (inspect) await markParent(8)
  await delay(146)
  const grown = await saved()
  assert.ok(grown.matured.includes(child.species))
  const readyAt = grown.beds[8].plant.readyAt
  if (inspect) assert.notEqual(readyAt,null)
  const hybrid = readyAt === null ? grown.active : grown.active - (grown.time-readyAt)
  const hybridInputs = log.length
  await snap('05-hybrid')
  if (inspect) {
    await bed(8)
    await click('harvest')
    if (await page.locator(act('yes')).isVisible()) await click('yes')
  } else {
    if ((await saved()).beds[8].plant.readyAt !== null) await bed(8)
    await markParent(8)
  }
  // Leave on the latest freshly harvested cycle, so an offline return must
  // credit exactly one ripening even with the active helper already unlocked.
  const before = await saved()
  assert.equal(before.beds[8].plant.protected,true)
  assert.equal(before.beds[8].plant.readyAt,null)
  await page.goto('about:blank')
  // Compare both reloads at exactly the same instant. An active Leafy can
  // otherwise harvest another, unrelated plant while a screenshot is written.
  const resumeAt=await page.evaluate(()=>Date.now()+30*60*1000)
  await page.clock.pauseAt(new Date(resumeAt))
  await page.goto(url)
  await click('play')
  const back = await saved()
  assert.ok(back.time - before.time >= 1799)
  assert.ok(back.active - before.active < 5)
  assert.equal(back.stats.experiments,1)
  assert.equal(back.coins,before.coins)
  assert.equal(back.beds[8].plant.cycle,before.beds[8].plant.cycle)
  assert.ok(back.beds[8].plant.readyAt !== null)
  const recovered = back.seeds.filter(b=>b.species===child.species)
  assert.equal(recovered.length,1)
  assert.equal(recovered[0].count,1)
  assert.equal(recovered[0].rarity,0)
  assert.deepEqual(recovered[0].traits,[])
  assert.equal(recovered[0].defect,null)
  assert.equal(await current(),'offline')
  await snap('06-welcome')
  await click('close')
  await page.reload()
  await click('play')
  const final = await saved()
  assert.equal(final.beds[8].plant.cycle,back.beds[8].plant.cycle)
  assert.equal(final.beds[8].plant.readyAt,back.beds[8].plant.readyAt)
  assert.deepEqual(final.seeds,back.seeds)
  assert.deepEqual(final.records,back.records)
  assert.deepEqual(final.recipes,back.recipes)
  assert.equal(final.active,back.active)
  await page.clock.resume()
  if (valley) await adventure()
  assert.equal(await page.evaluate(() => localStorage.getItem('wonder-garden.save.v1')),null)
  assert.deepEqual(errors,[])
  const summary = {build:dev?'dev':'local',lang,viewport,touch,browser:browser.version(),
    sale,experiment,hybrid,exact:readyAt!==null,hybridInputs,inputs:log.length,screenChanges:log.filter(a=>a.from!==a.to).length,
    offlineSeconds:back.time-before.time,activeDrift:back.active-before.active,stages,captures,errors}
  await writeFile(join(out,'report.json'),JSON.stringify({...summary,log},null,2))
  console.log(summary)
} catch (error) {
  console.error(error,errors,log.at(-1))
  if (page) {
    console.error((await page.locator('body').innerText()).slice(-1800))
    await page.screenshot({path:join(out,'failure.png')}).catch(()=>{})
  }
  process.exitCode = 1
} finally {
  await browser?.close()
  await server.close()
}
