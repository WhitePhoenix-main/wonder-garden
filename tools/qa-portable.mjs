// After pnpm package, exercise the offline file itself in a clean browser profile.
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const url=new URL('../../Stage07/builds/portable/index.html',import.meta.url).href
const key='wonder-garden.save.v1'
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:process.argv[2]||'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true})
 page.setDefaultTimeout(7500)
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
 const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
 const press=async id=>page.locator('button[data-id="'+id+'"]:visible').first().click()
 const file=JSON.parse(await readFile(new URL('../tests/fixtures/alpha05.json',import.meta.url),'utf8'))
 await page.goto(url)
 await press('field')
 await press('bed-8')
 await press('settings')
 const download=page.waitForEvent('download')
 await press('export')
 const raw=await readFile(await (await download).path(),'utf8')
 const saved=JSON.parse(raw)
 assert.equal(saved.plots[8].plant.species,'radish')
 await press('reset')
 await page.locator('#sheet [data-id=yes]').click()
 assert.equal((await read()).collection.length,0)
 const load=async data=>{
  await press('settings')
  const event=page.waitForEvent('filechooser')
  await press('import')
  await (await event).setFiles({name:'sample.json',mimeType:'application/json',buffer:Buffer.from(data)})
  await page.locator('#sheet [data-id=yes]').click()
  await page.locator('.cover').waitFor()
 }
 await load(raw)
 assert.equal((await read()).plots[8].plant.species,'radish')
 await load(JSON.stringify(file))
 const next=await read()
 assert.equal(next.schemaVersion,16)
 assert.equal(next.coins,file.coins)
 await page.evaluate(k=>localStorage.setItem(k,'broken'),key)
 await page.reload()
 await press('field')
 assert.equal((await read()).coins,file.coins)
 await page.evaluate(k=>localStorage.setItem(k,JSON.stringify({schemaVersion:999})),key)
 await page.reload()
 await press('field')
 await press('bed-8')
 assert.equal((await read()).schemaVersion,999)
 assert.equal(await page.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0)&&document.fonts.check('16px Nunito')),true)
 assert.deepEqual(errors,[])
 console.log(browser.version(), 'portable offline · export, reset, import, Alpha 05, backup, future protection OK')
}finally{await browser.close()}
