import {strict as assert} from 'node:assert'
import {readFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'

const key='wonder-garden.save.v1'
const fixturePath=new URL('../tests/fixtures/stage06-mid.json',import.meta.url)

// Use the production entry, real saved plants, existing orders and two active
// greenhouse beds. Anchor the first offline checkpoint to the start of this test.
export async function testTrade(browser,url,dir='../Stage07/screens/trade') {
  const fixture=JSON.parse(await readFile(fixturePath,'utf8'))
  await mkdir(dir,{recursive:true})
  const errors=[]
  let screens=0
  for (const [width,height,lang] of [[1366,768,'ru'],[390,844,'ru'],[844,390,'en']]) {
    const mobile=width!==1366
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile})
    page.setDefaultTimeout(7500)
    page.on('pageerror',err=>errors.push(String(err)))
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
    const state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
    const sheet=page.locator('#sheet')
    const press=async el=>mobile?el.first().tap():el.first().click()
    const field=id=>press(page.locator('#world [data-id="'+id+'"]'))
    const click=id=>press(sheet.locator('[data-id="'+id+'"]'))
    const fold=id=>press(sheet.locator('[data-fold="shop-'+id+'"]>summary'))
    const snap=async (name,suffix='')=>{
      await page.locator('#sheet[data-page="'+name+'"]').waitFor()
      await page.locator('#message:empty').waitFor({state:'attached'})
      await sheet.evaluate(async el=>{
        const body=el.querySelector('.sheetBody')
        body.scrollTop=0
        await Promise.all([document.fonts.ready,...Array.from(el.querySelectorAll('img'),im=>im.decode())])
        if(body.scrollWidth>body.clientWidth+1) throw Error(el.dataset.page+' horizontal overflow')
      })
      await page.screenshot({path:join(dir,name+suffix+'-'+width+'.png'),animations:'disabled'})
      screens++
    }
    try {
      await page.addInitScript(({key,fixture,lang})=>{
        if(localStorage.getItem(key))return
        fixture.lang=lang
        fixture.passive.checkpoint=Date.now()
        localStorage.setItem(key,JSON.stringify(fixture))
      },{key,fixture,lang})
      await page.goto(url)
      await field('field')
      assert.equal((await state()).schemaVersion,16)
      assert.equal((await state()).collection.length,20)
      await field('bag')
      await snap('bag')
      await click('favoriteProfile')
      assert.deepEqual((await state()).favorites,['strawberry/rare/seedy/'])
      await fold('filters')
      await sheet.locator('#stock-fav').check()
      await click('apply-filter')
      assert.equal(await sheet.locator('.stockTile').count(),0,'one favourite remains')
      assert.equal(await sheet.locator('[data-id="plant-strawberry"]').count(),1)
      await click('reset-filter')
      await fold('filters')
      await fold('reserve')
      await click('setReserve')
      assert.equal((await state()).reserves['strawberry/rare/seedy/'],1)
      await click('setReserve')
      assert.deepEqual((await state()).reserves,{})
      await click('protectProfile')
      assert.equal(await sheet.locator('[data-id="plant-strawberry"]').count(),0)
      assert.equal((await state()).protectedProfiles.length,1)
      await click('protectProfile')
      await click('fruit')
      await snap('fruit')
      await click('stock-b12')
      const before=(await state()).seeds.radish
      await click('extractSeeds')
      assert.ok((await state()).seeds.radish>before)
      await click('market')
      await snap('market')
      await click('store')
      await snap('store')
      const stock=(await state()).seeds.clover
      await click('buy-clover')
      assert.equal((await state()).seeds.clover,stock+1)
      await click('orders')
      await snap('orders')
      const quote=await state()
      await click('fulfillOrder')
      const fulfilled=await state()
      assert.equal(fulfilled.ordersCompleted,quote.ordersCompleted+1)
      assert.equal(fulfilled.coins,quote.coins+quote.orders.find(o=>o.id===50).reward)
      assert.equal(fulfilled.basket.find(b=>b.id===20).count,2)
      await click('upgradeStall')
      assert.equal((await state()).stallLevel,4)
      await click('hold')
      assert.equal((await state()).trading.reserveOrders,true)
      await click('market')
      const offered=(await state()).coins
      await click('sellMarketFruit')
      const sold=await state()
      assert.ok(sold.coins>offered)
      assert.equal(sold.basket.find(b=>b.id===16).count,6,'protected strawberry order')
      await click('close')
      await field('helper')
      await snap('helper')
      await fold('sale')
      await click('strategy-profit')
      assert.equal((await state()).trading.strategy,'profit')
      await click('close')
      await field('nursery')
      await snap('nursery')
      await click('production')
      await snap('production')
      await click('collectProduction')
      assert.equal((await state()).passive.basket.length,0)
      await click('assign-2')
      await snap('assign')
      await click('moveProduction')
      assert.equal((await state()).passive.beds[2].plant.id,39)
      await click('assign-2')
      await click('moveProduction')
      assert.equal((await state()).passive.beds[2].plant,null)
      await click('assign-3')
      await click('assign-seed-clover')
      assert.equal((await state()).passive.beds[3].assignment.mode,'seed')
      await click('nursery')
      await click('return-41')
      await field('bed-5')
      assert.equal((await state()).plots[5].plant.id,41)
      await field('nursery')
      await click('store')
      // The first occupied bed should now be in storage.
      assert.equal((await state()).plots[4].plant,null)
      await page.reload()
      await field('field')
      const restored=await state()
      assert.equal(restored.plots[5].plant.id,41)
      assert.equal(restored.plots[4].plant,null)
      assert.equal(restored.trading.strategy,'profit')
      assert.equal(restored.passive.beds[3].assignment.species,'clover')
      assert.deepEqual(restored.favorites,['strawberry/rare/seedy/'])
      assert.equal(restored.ordersCompleted,1)
    } catch (error) {
      throw new Error('Trade QA '+width+' on '+(await sheet.getAttribute('data-page'))+' · '+error.message,{cause:error})
    } finally { await page.close() }
  }
  assert.deepEqual(errors,[])
  return {screens,scenarios:3}
}
