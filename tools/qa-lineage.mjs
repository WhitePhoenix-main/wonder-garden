import { strict as assert } from 'node:assert'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createServer } from 'vite'

const key='wonder-garden.save.v1'
async function lineageFixture() {
  const loader=await createServer({server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom'})
  try{
    const g=await loader.ssrLoadModule('/src/garden/api.ts')
    const {parseSave}=await loader.ssrLoadModule('/src/persistence/migration.ts')
    const {validState}=await loader.ssrLoadModule('/src/persistence/validation.ts')
    const s=parseSave(await readFile(new URL('../tests/fixtures/stage06-mid.json',import.meta.url),'utf8'))
    assert(s&&s!=='future')
    const run=command=>{
      const r=g.execute(s,command)
      assert(r.ok,JSON.stringify({command,r,coins:s.coins}))
      assert(validState(s),JSON.stringify(command))
      return r
    }
    const sow=(plot,species,stock)=>run({type:'plant',plot,species,stock})
    const breed=(species,plot)=>{
      const recipeId=species+':main'
      const recipe=g.breedingRecipe(recipeId)
      const parents=[recipe.primary,...recipe.neighbors].map(id=>s.plots.find(b=>b.plant?.species===id).plant.id)
      for(let n=0;n<g.breedingTier(species).hardPity;n++){
        run({type:'startCross',recipeId,parents})
        const c=s.crosses.at(-1)
        g.advance(s,c.readyAt-g.greenhouseTime(s)+1)
        const result=run({type:'collectCross',id:c.id})
        if(result.obtained?.length){sow(plot,species,result.obtained[0]);return}
      }
      assert.fail('No seed for '+species)
    }
    sow(5,'honey_clover',g.common)
    run({type:'clear',plot:0})
    run({type:'clear',plot:1})
    breed('golden_flower',7)
    breed('crystal_flower',0)
    for(const plot of [4,12])run({type:'store',plot,expectedId:s.plots[plot].plant.id})
    assert(g.researchStatus(s,'star_orchid').available)
    // Continue solely with legal commands. Stop just before a deterministic
    // legendary result so the final parent choice, payment and planting use the UI.
    for(const item of g.letters(s).filter(a=>a.ready))run({type:'receiveLetter',id:item.id})
    run({type:'bindFolio',id:'grove'})
    for(const species of ['blueberry','moonflower','sunflower']){
      run({type:'sellSeeds',species,profile:g.common,count:s.seeds[species]-1})
    }
    const pair=s.nursery.filter(p=>p.species==='strawberry'&&p.rarity==='epic').map(p=>p.id)
    assert.equal(pair.length,2)
    const start={type:'startCross',parents:pair}
    for(let i=0;i<g.rarityGuarantee('legendary');i++){
      const preview=structuredClone(s)
      assert(g.execute(preview,start).ok)
      if(preview.crosses.at(-1).profile.rarity==='legendary')break
      run(start)
      const c=s.crosses.at(-1)
      g.advance(s,c.readyAt-g.greenhouseTime(s)+1)
      run({type:'collectCross',id:c.id})
    }
    assert(validState(s))
    return {s,g,validState,pair}
  }finally{await loader.close()}
}

export async function testLineage(browser,url,dir) {
  const {s,g,validState,pair}=await lineageFixture()
  s.passive.checkpoint=Date.now()
  await mkdir(dir,{recursive:true})
  const context=await browser.newContext({
    viewport:{width:1366,height:768},hasTouch:true,
    storageState:{cookies:[],origins:[{origin:new URL(url).origin,localStorage:[{name:key,value:JSON.stringify(s)}]}]}
  })
  const errors=[],screens=[]
  try {
    const p=await context.newPage()
    p.setDefaultTimeout(7500)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
    const state=async()=> {
      const current=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
      assert(validState(current),'Production save failed validation')
      return current
    }
    const hit=async id=> {
      const scope=await p.locator('#shade').isVisible()?'#sheet':'#world'
      const button=p.locator(scope+' [data-id="'+id+'"]').first()
      if(p.viewportSize().width<=900)await button.tap()
      else await button.click()
    }
    const snap=async (label,width,height)=>{
      await p.setViewportSize({width,height})
      await p.locator('#message:empty').waitFor({state:'attached'})
      await p.waitForTimeout(330)
      const name=label+'-'+width+'.png'
      const report=await p.evaluate(async()=>{
        await document.fonts.ready
        await Promise.all([...document.images].map(img=>img.decode()))
        const panel=document.querySelector('#sheet .sheetBody')
        return {overflow:panel.scrollWidth-panel.clientWidth,scroll:panel.scrollTop}
      })
      assert(report.overflow<2,label+' overflows by '+report.overflow)
      await p.screenshot({path:join(dir,name),animations:'disabled'})
      screens.push(name)
      return report
    }
    await p.goto(url,{waitUntil:'domcontentloaded'})
    await hit('field')
    assert.equal((await state()).planted.length,11)
    await hit('lab')
    await hit('recipe-star_orchid')
    assert.equal(await p.locator('.lab-parent').count(),3)
    assert.equal((await snap('orchid',1366,768)).scroll,0)
    await hit('alternate')
    await snap('alternate',390,844)
    await hit('study')
    await hit('parent-0')
    await snap('parents',390,844)
    await hit('pick-'+pair[0])
    await hit('parent-1')
    await hit('pick-'+pair[1])
    const offer=g.experimentQuote(s,pair)
    assert.equal(offer.issue,null)
    const odds=await p.locator('.lab-odds').innerText()
    assert(odds.includes('Легендарное')&&odds.includes('Долголетие')&&odds.includes('Стабильность'))
    await snap('inheritance',1366,900)
    await hit('inheritance')
    await p.locator('.lab-odds').scrollIntoViewIfNeeded()
    await snap('forecast',390,844)
    await hit('startCross')
    const paid=await state(), job=paid.crosses.at(-1)
    assert.deepEqual(job.parents,pair)
    assert.deepEqual(job.quote,offer.quote)
    assert.equal(job.profile.rarity,'legendary')
    assert.equal(paid.coins,s.coins-offer.quote.cost)
    assert.equal(paid.crosses.length,s.crosses.length+1)
    assert.equal(job.collected,false)
    await snap('incubation',844,390)
    await p.reload({waitUntil:'domcontentloaded'})
    await hit('field')
    await hit('lab')
    await p.locator('#sheet [data-id="collectCross"]').first().waitFor({timeout:30000})
    await hit('collectCross')
    const result=await state()
    assert.equal(result.crosses.at(-1).collected,true)
    assert.equal(g.stockCount(result,'strawberry',job.profile),1)
    await snap('legendary',1366,900)
    await snap('legendary',390,844)
    await hit('plant-gift')
    await hit('bed-4')
    const planted=await state()
    assert.equal(g.stockCount(planted,'strawberry',job.profile),0)
    assert(g.sameProfile(planted.plots[4].plant,job.profile))
    assert(planted.achievements.includes('foundLegendary'))
    await hit('book')
    await snap('almanac',1024,768)
    await hit('notes-strawberry')
    await snap('specimen',390,844)
    await hit('folios')
    await snap('herbarium',1366,768)
    await hit('bind-sun')
    const bound=await state()
    assert(bound.story.folios.includes('sun'))
    assert.equal(await p.locator('[data-id="bind-sun"]').count(),0)
    await hit('close')
    await hit('lab')
    await hit('history')
    await snap('lineage',1366,768)
    await hit('older')
    await hit('newer')
    await p.reload({waitUntil:'domcontentloaded'})
    await hit('language')
    await hit('field')
    await hit('lab')
    await hit('history')
    await snap('lineage-en',844,390)
    await hit('retry')
    await snap('inheritance-en',390,844)
    const restored=await state()
    assert.equal(restored.lang,'en')
    assert.equal(restored.story.folios.filter(id=>id==='sun').length,1)
    assert.equal(restored.crosses.at(-1).collected,true)
    assert(g.sameProfile(restored.plots[4].plant,job.profile))
    assert.deepEqual(errors,[])
    const valley=await testValley(browser,url,dir,g,s,validState)
    screens.push(...valley.screens)
    return {screens,harmony:valley.harmony,beds:valley.beds,species:valley.species,collection:restored.collection.length,profile:job.profile,history:restored.crosses.length}
  }finally{await context.close()}
}

function completedGlade(g,s,validState) {
  function run(command) {
    const result=g.execute(s,command)
    assert(result.ok,JSON.stringify({command,result,coins:s.coins}))
    return result
  }
  for(const upgrade of ['landscaping','horizons'])run({type:'buyDevelopment',upgrade})
  // Finance the trail by replanting three beds. No test-only currency or save edits.
  for(let season=0;season<160&&s.coins<13000;season++){
    for(const plot of [1,4,12])run({type:'plant',plot,species:'strawberry'})
    for(let i=0;i<g.speciesInfo.strawberry.lives;i++){
      g.advance(s,32)
      for(const plot of [1,4,12]){
        const p=s.plots[plot].plant
        run({type:'harvest',plot,expectedId:p.id,cycle:p.lives})
      }
      run({type:'sell'})
    }
    for(const plot of [1,4,12])run({type:'cleanup',plot,expectedId:s.plots[plot].plant.id})
  }
  for(const plot of [2,3])run({type:'clear',plot})
  const recipe=g.breedingRecipe('star_orchid:main')
  const parents=[recipe.primary,...recipe.neighbors].map(id=>s.plots.find(b=>b.plant?.species===id).plant.id)
  for(let i=0;i<g.breedingTier(recipe.result).hardPity;i++){
    run({type:'startCross',recipeId:recipe.id,parents})
    const c=s.crosses.at(-1)
    g.advance(s,c.readyAt-g.greenhouseTime(s)+1)
    const result=run({type:'collectCross',id:c.id})
    if(result.obtained){
      run({type:'plant',plot:1,species:c.species,stock:result.obtained[0]})
      break
    }
  }
  for(const [plot,species] of [[2,'solar_strawberry'],[3,'moonberry']]){
    run({type:'plant',plot,species,stock:g.common})
  }
  for(const plot of [4,12]){
    const p=s.nursery.find(p=>p.rarity==='epic'&&p.species==='strawberry')
    run({type:'return',plot,id:p.id})
  }
  const decors=['fountain','lantern','bench','flower_arch','sakura']
  for(const [i,{id:slot}] of g.worlds.green.decorSlots.entries()){
    if(!g.decorationAt(s,slot))run({type:'buyDecor',decor:decors[i],slot,replaceId:null})
  }
  g.advance(s,60)
  assert.equal(g.bridgeIssue(s),null)
  assert(s.coins>g.evolution.valleyCosts.reduce((a,b)=>a+b,g.evolution.bridge.cost)+500)
  assert(s.plots.every(b=>b.open&&b.plant?.lives))
  assert(validState(s))
  return s
}

async function testValley(browser,url,dir,g,s,validState) {
  const full=completedGlade(g,structuredClone(s),validState)
  full.passive.checkpoint=Date.now()
  const page=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true,storageState:{
    cookies:[],origins:[{origin:new URL(url).origin,localStorage:[{name:key,value:JSON.stringify(full)}]}]
  }})
  const errors=[],screens=[]
  try{
    page.setDefaultTimeout(7500)
    page.on('pageerror',e=>errors.push(e.message))
    const hit=async id=>{
      const scope=await page.locator('#shade').isVisible()?'#sheet':'#world'
      // The travel tab and the actual trip have the same action name.
      const buttons=page.locator(scope+' [data-id="'+id+'"]')
      const button=id==='travel'?buttons.last():buttons.first()
      if(page.viewportSize().width<=900)await button.tap()
      else await button.click()
    }
    const snap=async (label,width,height)=>{
      await page.setViewportSize({width,height})
      await page.locator('#message:empty').waitFor({state:'attached'})
      await page.waitForTimeout(330)
      const name=label+'-'+width+'.png'
      await page.evaluate(async()=>Promise.all([...document.images].map(img=>img.decode())))
      await page.screenshot({path:join(dir,name),animations:'disabled'})
      screens.push(name)
    }
    const state=async()=> {
      const current=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
      assert(validState(current))
      return current
    }
    await page.goto(url,{waitUntil:'domcontentloaded'})
    await hit('field')
    await snap('glade',1366,768)
    await snap('glade',390,844)
    await snap('glade',844,390)
    await hit('travel')
    await snap('trail',390,844)
    const before=await state()
    await hit('restoreBridge')
    const paid=await state()
    assert.equal(paid.coins,before.coins-g.evolution.bridge.cost)
    assert.equal(paid.plots.length,g.plotCount+g.valleyPlotCount)
    assert.equal(await page.locator('#sheet [data-id=restoreBridge]').count(),0)
    await hit('travel')
    assert.equal((await state()).activeIsland,'valley')
    await hit('bed-16')
    await hit('sow-moonberry')
    assert.equal((await state()).plots[16].plant.species,'moonberry')
    await snap('arrival',390,844)
    await page.setViewportSize({width:1366,height:768})
    const seeds=['sunflower','solar_strawberry','moonflower','clover','blueberry','strawberry','radish']
    for(const [i,species] of seeds.entries()){
      const id='bed-'+(17+i)
      if(i>0){ await hit(id);await hit('clear') }
      await hit(id)
      await hit('sow-'+species)
      assert.equal((await state()).plots[17+i].plant.species,species)
    }
    await snap('valley',1366,768)
    await snap('valley',390,844)
    await snap('valley',844,390)
    await hit('travel')
    await hit('travel')
    const back=await state()
    assert.equal(back.activeIsland,'green')
    assert.equal(back.plots.filter(b=>b.plant?.lives).length,24)
    assert(back.achievements.includes('valleyComplete'))
    assert.deepEqual(errors,[])
    return {screens,harmony:g.harmony(back,'green'),beds:back.plots.length,species:back.planted.length}
  }finally{await page.close()}
}
