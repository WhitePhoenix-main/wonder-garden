// Fresh production profile. The only direct storage access reads saved results.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({
  configFile:resolve('vite.v2.mjs'), logLevel:'error',
  preview:{host:'127.0.0.1',port:5754,strictPort:true}
})
let browser
try {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ?
    {executablePath:process.env.CHROMIUM_PATH} : {channel:'chrome'})
  const page = await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'no-preference'})
  const errors = []
  page.setDefaultTimeout(10000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type()==='error') errors.push(m.text()) })
  page.on('response', r => { if (r.status()>=400) errors.push(r.status()+' '+r.url()) })
  const button = (action, arg) => page.locator('[data-act="'+action+'"]'+
    (arg===undefined ? '' : '[data-arg="'+arg+'"]'))
  const enter = async el => {
    await el.focus()
    await page.keyboard.press('Enter')
  }
  const bed = i => page.locator('[data-bed="'+i+'"]')
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('wonder-garden.save.v2'))?.state)
  const language = () => page.locator('html').getAttribute('lang')
  const camera = () => page.locator('#targets').evaluate(el => {
    const m = new DOMMatrix(getComputedStyle(el).transform)
    return [m.a,m.d,m.e,m.f]
  })

  await page.clock.install({time:new Date('2026-12-15T06:00:00Z')})
  await page.goto(server.resolvedUrls.local[0]+'?lang=ru')
  await enter(button('play'))
  await page.locator('#world[data-loaded="true"]').waitFor()
  assert.equal((await state()).coins,30)
  await enter(button('settings'))
  assert.equal(await language(),'ru')
  await button('language').click()
  assert.equal(await language(),'en')
  assert.match(await page.locator('h1').innerText(),/Settings/)
  assert.equal(await page.locator('body.reduced').count(),0)
  await button('toggle','reduced').click()
  await page.locator('body.reduced').waitFor()
  await button('language').click()
  assert.equal(await language(),'ru')
  assert.match(await page.locator('h1').innerText(),/Настройки/)
  await page.keyboard.press('Escape')
  await page.locator('.hud').waitFor()
  const initial = await camera()
  assert.deepEqual(initial,[1,1,0,0])
  await button('zoom','1.25').click()
  assert.deepEqual((await camera()).slice(0,2),[1.25,1.25])
  await button('center').click()
  assert.deepEqual(await camera(),initial)

  await button('goal').click()
  assert.equal(await page.locator('.sow-card.suggested img[src*="radish-ripe"]').count(),1)
  await button('close').click()
  await enter(bed(12))
  await button('allBeds').click()
  await page.locator('.sow-card:has(img[src*="/radish-"]) [data-act="plant"]').click()
  const s = await state()
  assert.equal(s.stats.planted,4)
  assert.equal(s.coins,18)
  await page.locator('#targets .growth').first().waitFor()
  assert.equal(await page.locator('#targets .growth').count(),4)
  const path = [12,13,9,8]
  for (const i of path) assert.equal(s.beds[i].plant.species,'radish')
  for (let i=0;i<3;i++) await page.clock.fastForward(5500)
  await button('all').waitFor()
  await button('settings').click()
  await button('gesture').click()
  await page.locator('.mode').waitFor()
  const centers = []
  for (const i of path) {
    const b = await bed(i).boundingBox()
    centers.push([b.x+b.width/2,b.y+b.height/2])
  }
  const client=await page.context().newCDPSession(page)
  const touch=async (type,points)=>client.send('Input.dispatchTouchEvent',{
    type,touchPoints:points.map(([x,y],id)=>({x,y,id}))
  })
  await touch('touchStart',[centers[0]])
  await touch('touchStart',centers.slice(0,2))
  await touch('touchMove',[centers[0],[centers[1][0]+24,centers[1][1]]])
  await touch('touchEnd',[])
  assert.equal((await state()).stats.harvested,0)
  await button('garden').first().click()
  await button('center').click()
  await button('settings').click()
  await button('gesture').click()
  await page.mouse.move(...centers[0])
  await page.mouse.down()
  for (const [x,y] of centers.slice(1)) await page.mouse.move(x,y,{steps:10})
  await page.mouse.up()
  const done = await state()
  assert.equal(done.stats.harvested,4)
  assert.equal(done.coins,18)
  assert.ok(path.every(i => !done.beds[i].plant))
  const count = done.fruit.filter(item => item.species==='radish').reduce((n,item)=>n+item.count,0)
  assert.equal(count,12)
  await page.reload()
  await button('play').waitFor()
  assert.equal(await page.locator('body.reduced').count(),1)
  assert.deepEqual((await state()).fruit,done.fruit)
  assert.deepEqual(errors,[])
  console.log({browser:browser.version(),keyboard:['Enter','Escape'],languages:['ru','en','ru'],
    reducedAfterReload:true,zoom:[1,1.25,1],planted:s.stats.planted,oneSwipe:done.stats.harvested,
    fruit:count,coins:done.coins,errors})
} finally {
  await browser?.close()
  await server.close()
}
